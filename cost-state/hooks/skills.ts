import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'

import type { Catalog, SkillEntry, SkillScope, SkillState } from '../types'
import { why } from './actions'
import type { Dict } from './i18n'

/**
 * The Skills card's list: every skill of this project's `.claude/skills`, the person's
 * `~/.claude/skills`, claude.ai and the enabled plugins, with what each can do now. A skill is
 * turned off or on again in `.claude/settings.local.json`, the file `/skills` writes:
 * `skillOverrides` for a skill of the person's, the project's or claude.ai, a `Skill(...)` deny
 * rule for a plugin's (`skillOverrides` does not reach those).
 */

const catalog = atom({ plugin: 'cost-stats', key: 'catalog' } as const, { skills: [], isLoaded: false, open: {} } as Catalog, {
  shape: 'catalog-1',
})

/** The settings file the card writes, as `/skills` does. */
export const LOCAL_SETTINGS = '.claude/settings.local.json'

/** The groups of the card, in its order; `other` holds skills used this session that the list has not. */
export const GROUPS = ['project', 'user', 'synced', 'plugin'] as const satisfies readonly SkillScope[]

/** The groups closed until the person opens them: the plugins bring dozens of skills. */
const CLOSED_AT_FIRST = new Set(['plugin'])

export function readCatalog($: EngineInterface) {
  return read($, catalog)
}

export const isGroupOpen = (c: Catalog, id: string) => c.open[id] ?? !CLOSED_AT_FIRST.has(id)

export async function toggleGroup($: EngineInterface, id: string) {
  await update($, catalog, c => ({ ...c, open: { ...c.open, [id]: !isGroupOpen(c, id) } }))
}

// ---------- reading the skills ----------

type Draft = { name: string; scope: SkillScope; plugin?: string; isManual: boolean }

const YES = new Set(['true', 'yes', 'on', '1'])

/** The few keys of a SKILL.md's frontmatter the card needs, read line by line. */
export function frontmatterOf(text: string): Record<string, string> {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/)
  if (lines[0]?.trim() !== '---') return {}
  const out: Record<string, string> = {}
  for (const line of lines.slice(1)) {
    if (line.trim() === '---') break
    const m = /^([A-Za-z][\w-]*):\s*(.*)$/.exec(line)
    if (!m || m[1] === undefined) continue
    out[m[1]] = (m[2] ?? '').trim().replace(/^(["'])(.*)\1$/, '$2')
  }
  return out
}

/** The skills of one `skills` folder: a folder with a SKILL.md each, a link to one too. */
async function skillsIn($: EngineInterface, dir: string, scope: SkillScope): Promise<Draft[]> {
  const entries = await $.fs.list(dir).catch(() => [])
  const out: Draft[] = []
  for (const e of entries) {
    if (e.name.startsWith('.') || e.name === 'synced') continue
    if (e.kind === 'file') continue
    const file = `${dir}/${e.name}/SKILL.md`
    // The head of the file is enough for its frontmatter.
    const text = await $.fs.read(file, { length: 8192 }).catch(() => undefined)
    if (typeof text !== 'string') continue
    const fm = frontmatterOf(text)
    const isManual = YES.has((fm['disable-model-invocation'] ?? '').toLowerCase()) || (fm['user-invocable'] ?? '').toLowerCase() === 'false'
    out.push({ name: fm.name || e.name, scope, isManual })
  }
  return out
}

const SOURCE_SCOPE: Record<string, SkillScope> = {
  projectSettings: 'project',
  userSettings: 'user',
  syncedSkills: 'synced',
  plugin: 'plugin',
}

/** A plugin skill's name as `/` runs it: `<plugin>:<skill>`. */
const fullName = (name: string, plugin?: string) => (plugin && !name.includes(':') ? `${plugin}:${name}` : name)

type Settings = Record<string, unknown>

const objectOf = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {})

const overridesOf = (s: Settings) => objectOf(s.skillOverrides)

const denyOf = (s: Settings): string[] => {
  const deny = objectOf(s.permissions).deny
  return Array.isArray(deny) ? deny.filter((x): x is string => typeof x === 'string') : []
}

/** The settings sources that can turn a skill off, highest precedence first. */
const SOURCES = ['policy', 'flag', 'local', 'project', 'user'] as const

/** A skill turned off here (`expected`) that the settings have not caught up with yet. */
const expected = new Map<string, boolean>()

/** Looks up every skill and what it can do now; never throws. */
export async function loadCatalog($: EngineInterface) {
  const drafts = new Map<string, Draft>()
  const add = (dr: Draft) => {
    const had = drafts.get(dr.name)
    drafts.set(dr.name, had ? { ...had, ...dr, isManual: had.isManual || dr.isManual } : dr)
  }

  // On disk: the project's first, so the person's own one of the same name wins, as it does in Claude Code.
  for (const dr of await skillsIn($, '.claude/skills', 'project')) add(dr)
  const home = await $.env.get('HOME').catch(() => undefined)
  if (home) for (const dr of await skillsIn($, `${home}/.claude/skills`, 'user')) add(dr)

  // What Claude's context lists: the plugins' and claude.ai's skills with the files'.
  const usage = await $.session.usage({ breakdown: 'summary' }).catch(() => undefined)
  for (const sk of usage?.context?.breakdown?.skills?.skillFrontmatter ?? []) {
    const scope = SOURCE_SCOPE[sk.source]
    if (!scope) continue
    const name = fullName(sk.name, sk.pluginName)
    if (!drafts.has(name)) add({ name, scope, plugin: sk.pluginName, isManual: false })
  }

  // A plugin's skill kept from Claude is in the `/` menu alone.
  const commands = await $.command.list().catch(() => [])
  for (const c of commands) {
    if (c.source !== 'plugin' || !c.plugin || !c.name.includes(':') || drafts.has(c.name)) continue
    add({ name: c.name, scope: 'plugin', plugin: c.plugin, isManual: true })
  }

  // What the settings turned off, and where.
  const merged = ((await $.settings.read().catch(() => ({}))) ?? {}) as Settings
  const bySource = new Map<string, Settings>()
  for (const source of SOURCES) bySource.set(source, ((await $.settings.read({ source }).catch(() => ({}))) ?? {}) as Settings)

  const skills: SkillEntry[] = []
  for (const dr of drafts.values()) {
    const plugin = dr.plugin ?? (dr.scope === 'plugin' ? dr.name.split(':')[0] : undefined)
    const isPlugin = dr.scope === 'plugin'
    const rule = `Skill(${dr.name})`
    const override = overridesOf(merged)[dr.name]
    const isOffHere = (s: Settings) => (isPlugin ? denyOf(s).includes(rule) : overridesOf(s)[dr.name] === 'off')
    let isOff = isPlugin ? denyOf(merged).includes(rule) : override === 'off'
    const offBy = isOff ? SOURCES.find(source => source !== 'local' && isOffHere(bySource.get(source) ?? {})) : undefined
    // Just written by the card: shown as asked until the settings agree.
    const want = expected.get(dr.name)
    if (want !== undefined) {
      if (want === !isOff) expected.delete(dr.name)
      else if (!offBy) isOff = !want
    }
    const state: SkillState = isOff ? 'off' : dr.isManual || override === 'user-invocable-only' ? 'manual' : 'on'
    skills.push({ name: dr.name, scope: dr.scope, ...(plugin ? { plugin } : {}), state, canToggle: !offBy, ...(offBy ? { offBy } : {}) })
  }
  skills.sort((a, b) => a.name.localeCompare(b.name))
  await update($, catalog, c => ({ ...c, skills, isLoaded: true }))
}

// ---------- turning a skill off and on ----------

const fill = (text: string, vars: Record<string, string>) => text.replace(/\{(\w+)\}/g, (all, k: string) => vars[k] ?? all)

/** The settings object with the skill turned off or on; the other keys as they were. */
export function withSkill(settings: Settings, entry: Pick<SkillEntry, 'name' | 'scope'>, isOn: boolean): Settings {
  const out: Settings = { ...settings }
  if (entry.scope === 'plugin') {
    const rule = `Skill(${entry.name})`
    const permissions = { ...objectOf(out.permissions) }
    const deny = denyOf(out).filter(r => r !== rule)
    if (!isOn) deny.push(rule)
    if (deny.length > 0) permissions.deny = deny
    else delete permissions.deny
    if (Object.keys(permissions).length > 0) out.permissions = permissions
    else delete out.permissions
    return out
  }
  const overrides = { ...overridesOf(out) }
  if (isOn) delete overrides[entry.name]
  else overrides[entry.name] = 'off'
  if (Object.keys(overrides).length > 0) out.skillOverrides = overrides
  else delete out.skillOverrides
  return out
}

/** How many times a write that met another writer's change is tried again. */
const WRITE_TRIES = 2

/** Turns a skill off, or on again, in `.claude/settings.local.json`; says how it went. Throws nothing. */
export async function setSkillOn($: EngineInterface, entry: SkillEntry, isOn: boolean, d: Dict) {
  const w = d.skills
  if (!entry.canToggle) {
    $.ui.toast(fill(w.offBy, { s: entry.name, w: w.where[entry.offBy as keyof typeof w.where] ?? entry.offBy ?? '' }))
    return
  }
  try {
    for (let left = WRITE_TRIES; left > 0; left--) {
      const stat = await $.fs.stat(LOCAL_SETTINGS).catch(err => {
        if (/ENOENT/.test(String(err))) return undefined
        throw err
      })
      const text = stat ? await $.fs.read(LOCAL_SETTINGS) : ''
      let settings: Settings = {}
      if (typeof text === 'string' && text.trim() !== '') {
        let parsed: unknown
        try {
          parsed = JSON.parse(text)
        } catch {
          parsed = undefined
        }
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          $.ui.toast(w.badJson)
          return
        }
        settings = parsed as Settings
      }
      const next = `${JSON.stringify(withSkill(settings, entry, isOn), null, 2)}\n`
      const r = await $.fs.write(LOCAL_SETTINGS, next, { ifVersion: stat?.version ?? 0 })
      if (r.isSet) {
        expected.set(entry.name, isOn)
        await update($, catalog, c => ({
          ...c,
          skills: c.skills.map((s): SkillEntry => (s.name === entry.name ? { ...s, state: isOn ? (s.state === 'off' ? 'on' : s.state) : 'off' } : s)),
        }))
        $.ui.toast(fill(isOn ? w.turnedOn : w.turnedOff, { s: entry.name }))
        // The engine reads the file again on its own; the list follows a moment later.
        $.clock.after(1500, () => void loadCatalog($).catch(() => undefined))
        return
      }
    }
    $.ui.toast(fill(w.writeFailed, { e: w.busy }))
  } catch (err) {
    $.ui.toast(fill(w.writeFailed, { e: why(err) }))
  }
}

/** Runs a skill as if the person typed `/name`. Throws nothing. */
export async function runSkill($: EngineInterface, name: string, d: Dict) {
  $.ui.toast(fill(d.skills.running, { s: name }))
  await $.command.run({ command: name }).catch(err => $.ui.toast(fill(d.skills.runFailed, { s: name, e: why(err) })))
}
