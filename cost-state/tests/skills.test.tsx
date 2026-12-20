import { expect, mock, test } from 'claude-code/testing'
import type { TestBody } from 'claude-code/testing'

import { DICTS } from '../hooks/i18n'
import { frontmatterOf, LOCAL_SETTINGS, withSkill } from '../hooks/skills'
import { kept } from './open'

type On = Parameters<TestBody>[1]

const PANE = {
  plugin: 'cost-stats',
  component: 'Pane',
  requestId: 'cost-stats',
  surface: 'desktop',
  props: {
    title: 'Spend',
    isFocused: false,
    bodyColumns: 60,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 120 },
    view: {},
  },
} as const

const EN = DICTS.en.skills
const HOME = '/home/me'

type Settings = Record<string, unknown>

const skillMd = (name: string, extra = '') => `---\nname: ${name}\ndescription: Does ${name}.\n${extra}---\n\nBody.\n`

/**
 * A session with skills on disk, in Claude's context and in the `/` menu, and settings files
 * the card reads and writes; what it writes, runs and toasts is recorded.
 */
function world(on: On, opts: { local?: string; project?: Settings; conflicts?: number } = {}) {
  const clock = mock.clock(on, { now: 1_000_000 })
  const store: Record<string, unknown> = {}
  on('store.get', (_, e) => ({ value: kept(store, (e as { key: string }).key) }))
  on('store.set', (_, e) => {
    const { key, value } = e as { key: string; value: unknown }
    store[key] = value
    return { value: undefined }
  })
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.panes', () => ({ value: [] }))
  on('ui.status', () => ({ value: undefined }))
  on('command.register', () => ({ value: { command: 'spend' } }))
  on('agent.list', () => ({ value: [] }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.measure', (_, e) => ({ changed: e.changed }))
  on('http.fetch', () => {
    throw new Error('offline')
  })

  const files: Record<string, string> = {
    '.claude/skills/deploy/SKILL.md': skillMd('deploy'),
    [`${HOME}/.claude/skills/notes/SKILL.md`]: skillMd('notes', 'disable-model-invocation: true\n'),
    [`${HOME}/.claude/skills/old/SKILL.md`]: skillMd('old'),
  }
  const dirs: Record<string, string[]> = {
    '.claude/skills': ['deploy'],
    [`${HOME}/.claude/skills`]: ['notes', 'old', 'synced'],
  }
  const local = { text: opts.local ?? JSON.stringify({ model: 'opus', skillOverrides: { old: 'off' } }), version: 1, exists: true }
  let conflicts = opts.conflicts ?? 0
  const writes: { text: string; ifVersion?: number }[] = []

  // $.fs hands the hooks absolute paths: the project's are read from where `.claude/` starts.
  const rel = (path: string) => (path.startsWith(HOME) ? path : path.replace(/^.*?\/(?=\.claude\/)/, ''))
  on('env.get', (_, e) => ({ value: (e as { name: string }).name === 'HOME' ? HOME : undefined }))
  on('fs.list', (_, e) => {
    const path = rel((e as { path: string }).path)
    const names = dirs[path]
    if (!names) throw new Error(`$.fs.list: ${path} failed: ENOENT`)
    return { value: names.map(name => ({ name, kind: 'dir' as const, size: 0, mtimeMs: 0, isLink: false })) }
  })
  on('fs.stat', (_, e) => {
    const path = rel((e as { path: string }).path)
    if (path !== LOCAL_SETTINGS || !local.exists) throw new Error(`$.fs.stat: ${path} failed: ENOENT`)
    return { value: { kind: 'file' as const, size: local.text.length, mtimeMs: 0, isLink: false, version: local.version } }
  })
  on('fs.read', (_, e) => {
    const path = rel((e as { path: string }).path)
    if (path === LOCAL_SETTINGS) return { value: local.text }
    const text = files[path]
    if (text === undefined) throw new Error(`$.fs.read: ${path} failed: ENOENT`)
    return { value: text }
  })
  on('fs.write', (_, e) => {
    const { text, ifVersion } = e as { path: string; text: string; ifVersion?: number }
    const path = rel((e as { path: string }).path)
    if (path !== LOCAL_SETTINGS) throw new Error(`unexpected write: ${path}`)
    writes.push({ text, ifVersion })
    if (conflicts > 0) {
      conflicts--
      local.version++
      return { value: { isSet: false, version: local.version } }
    }
    if (ifVersion !== undefined && ifVersion !== (local.exists ? local.version : 0)) return { value: { isSet: false, version: local.version } }
    local.text = text
    local.exists = true
    local.version++
    return { value: { isSet: true, version: local.version } }
  })

  const project: Settings = opts.project ?? { permissions: { deny: ['Skill(design:handoff)'] } }
  const localSettings = (): Settings => {
    try {
      return JSON.parse(local.text) as Settings
    } catch {
      return {}
    }
  }
  const sources = (): Record<string, Settings> => ({ user: {}, project, local: localSettings(), flag: {}, policy: {} })
  const merged = (): Settings => {
    const s = sources()
    const overrides = { ...(s.project?.skillOverrides as object), ...(s.local?.skillOverrides as object) }
    const deny = [s.project, s.local].flatMap(x => ((x?.permissions as { deny?: string[] } | undefined)?.deny ?? []))
    return { skillOverrides: overrides, permissions: { deny } }
  }
  on('settings.read', (_, e) => {
    const { source } = e as { source?: string }
    return { value: source ? (sources()[source] ?? {}) : merged() }
  })

  on('session.usage', () => ({
    value: {
      startedAt: 990_000,
      context: {
        tokens: 20_000,
        window: 200_000,
        percent: 10,
        // Only the skills of the breakdown matter here.
        breakdown: {
          skills: {
            totalSkills: 6,
            includedSkills: 6,
            tokens: 600,
            skillFrontmatter: [
              { name: 'deploy', source: 'projectSettings', tokens: 100 },
              { name: 'ux-copy', source: 'plugin', pluginName: 'design', tokens: 100 },
              { name: 'design:handoff', source: 'plugin', pluginName: 'design', tokens: 100 },
              { name: 'anthropic-skills:pdf', source: 'syncedSkills', tokens: 100 },
              { name: 'loop', source: 'built-in', tokens: 100 },
              { name: 'remote', source: 'mcp', tokens: 100 },
            ],
          },
        } as never,
      },
      rateLimits: [],
      cost: { usd: 0.2 },
    },
  }))
  on('command.list', () => ({
    value: [
      { name: 'spend', description: 'The pane', source: 'plugin' as const, plugin: 'cost-stats' },
      { name: 'design:sketch', description: 'By hand', source: 'plugin' as const, plugin: 'design' },
      { name: 'design:ux-copy', description: 'Copy', source: 'plugin' as const, plugin: 'design' },
      { name: 'clear', description: 'New conversation', source: 'builtin' as const },
    ],
  }))
  const commands: string[] = []
  on('command.run', (_, e) => (commands.push(e.command), { text: '' }))
  const toasts: string[] = []
  on('ui.toast', (_, e) => (toasts.push(String((e as { text?: string }).text)), { value: undefined }))

  return { clock, store, local, writes, commands, toasts }
}

/** Starts the session and draws the pane once the skills are looked up. */
async function open($: Parameters<TestBody>[0]) {
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount(PANE)
  await ui.press({ key: 'skills-refresh' })
  await ui.redraw()
  return ui
}

const texts = async (ui: Awaited<ReturnType<typeof open>>) => (await ui.findAll({ type: 'Text' })).map(t => t.text)

test("a SKILL.md's frontmatter is read line by line", () => {
  expect(frontmatterOf(skillMd('a', 'disable-model-invocation: true\nuser-invocable: "false"\n'))).toEqual({
    name: 'a',
    description: 'Does a.',
    'disable-model-invocation': 'true',
    'user-invocable': 'false',
  })
  expect(frontmatterOf('no frontmatter')).toEqual({})
})

test('turning a skill off and on changes only its own key', () => {
  const base = { model: 'opus', permissions: { allow: ['Bash(ls)'] } }
  const off = withSkill(base, { name: 'deploy', scope: 'project' }, false)
  expect(off).toEqual({ ...base, skillOverrides: { deploy: 'off' } })
  expect(withSkill(off, { name: 'deploy', scope: 'project' }, true)).toEqual(base)

  const plugin = withSkill(base, { name: 'design:ux-copy', scope: 'plugin' }, false)
  expect(plugin).toEqual({ model: 'opus', permissions: { allow: ['Bash(ls)'], deny: ['Skill(design:ux-copy)'] } })
  expect(withSkill(plugin, { name: 'design:ux-copy', scope: 'plugin' }, true)).toEqual(base)
  // Twice off is one rule.
  expect(withSkill(plugin, { name: 'design:ux-copy', scope: 'plugin' }, false)).toEqual(plugin)
  expect(withSkill({}, { name: 'x', scope: 'plugin' }, true)).toEqual({})
})

test('the card lists the project, global, claude.ai and plugin skills with what each can do', async ($, on) => {
  world(on)
  const ui = await open($)
  const t = await texts(ui)
  for (const title of [EN.groups.project, EN.groups.user, EN.groups.synced, EN.groups.plugin]) expect(t).toContain(title)
  // The built-in and MCP skills are not the card's to switch.
  expect(t.some(x => /^loop$|^remote$/.test(x))).toBe(false)

  // On: run and a lit switch.
  expect((await ui.find({ type: 'Button', key: 'skill-run-deploy' }))?.props.label).toBe(`${EN.run} /deploy`)
  expect((await ui.find({ type: 'Button', key: 'skill-toggle-deploy' }))?.props.label).toBe(`${EN.turnOff} deploy`)
  // By hand only: still runs.
  expect(await ui.find({ type: 'Button', key: 'skill-run-notes' })).toBeDefined()
  expect(t).toContain('◐')
  // Off: no run, the switch turns it on.
  expect(await ui.find({ type: 'Button', key: 'skill-run-old' })).toBeUndefined()
  expect((await ui.find({ type: 'Button', key: 'skill-toggle-old' }))?.props.label).toBe(`${EN.turnOn} old`)
  expect(await ui.find({ type: 'Button', key: 'skill-run-anthropic-skills:pdf' })).toBeDefined()

  // The plugins' group opens on a press, a group for each plugin within.
  expect(await ui.find({ type: 'Button', key: 'skill-toggle-design:ux-copy' })).toBeUndefined()
  await ui.press({ key: 'skill-group-plugin' })
  await ui.redraw()
  expect(await ui.find({ type: 'Button', key: 'skill-group-plugin:design' })).toBeDefined()
  expect(await ui.find({ type: 'Button', key: 'skill-run-design:ux-copy' })).toBeDefined()
  // Kept from Claude, in the `/` menu alone.
  expect(await ui.find({ type: 'Button', key: 'skill-run-design:sketch' })).toBeDefined()
  // A plugin's own command is not a skill.
  expect(await ui.find({ type: 'Button', key: 'skill-toggle-spend' })).toBeUndefined()
  // Turned off in the project's settings: the switch is dim.
  expect((await ui.find({ type: 'Button', key: 'skill-toggle-design:handoff' }))?.props.dimColor).toBe(true)
  await ui.unmount()

  // A narrow pane on the terminal: the same rows and buttons.
  const narrow = await $.ui.mount({ ...PANE, surface: 'terminal', props: { ...PANE.props, bodyColumns: 32 } })
  expect(await narrow.find({ type: 'Button', key: 'skill-run-deploy' })).toBeDefined()
  expect(await narrow.find({ type: 'Button', key: 'skill-toggle-design:sketch' })).toBeDefined()
  await narrow.unmount()
})

test('a skill turned off and on again goes into .claude/settings.local.json, the rest of it kept', async ($, on) => {
  const w = world(on)
  const ui = await open($)
  await ui.press({ key: 'skill-toggle-deploy' })
  await ui.redraw()
  expect(JSON.parse(w.local.text)).toEqual({ model: 'opus', skillOverrides: { old: 'off', deploy: 'off' } })
  expect(w.toasts).toContain(EN.turnedOff.replace('{s}', 'deploy'))
  expect(await ui.find({ type: 'Button', key: 'skill-run-deploy' })).toBeUndefined()
  await w.clock.advance(2000)

  await ui.press({ key: 'skill-toggle-old' })
  await ui.press({ key: 'skill-toggle-deploy' })
  await ui.redraw()
  // Nothing left off: the key goes.
  expect(JSON.parse(w.local.text)).toEqual({ model: 'opus' })
  expect(await ui.find({ type: 'Button', key: 'skill-run-old' })).toBeDefined()
  expect(w.local.text.endsWith('}\n')).toBe(true)
  await ui.unmount()
})

test("a plugin's skill is turned off by a deny rule; one turned off elsewhere is not the card's", async ($, on) => {
  const w = world(on, { local: JSON.stringify({ permissions: { allow: ['Bash(ls)'] } }) })
  const ui = await open($)
  await ui.press({ key: 'skill-group-plugin' })
  await ui.redraw()
  await ui.press({ key: 'skill-toggle-design:ux-copy' })
  expect(JSON.parse(w.local.text)).toEqual({ permissions: { allow: ['Bash(ls)'], deny: ['Skill(design:ux-copy)'] } })

  const before = w.writes.length
  await ui.press({ key: 'skill-toggle-design:handoff' })
  expect(w.writes.length).toBe(before)
  expect(w.toasts).toContain(EN.offBy.replace('{s}', 'design:handoff').replace('{w}', EN.where.project))
  await ui.unmount()
})

test('a settings file that is not JSON is left alone', async ($, on) => {
  const w = world(on, { local: '{ "model": ' })
  const ui = await open($)
  await ui.press({ key: 'skill-toggle-deploy' })
  expect(w.writes).toEqual([])
  expect(w.toasts).toContain(EN.badJson)
  expect(w.local.text).toBe('{ "model": ')
  await ui.unmount()
})

test('a write that meets another change reads the file again and tries once more', async ($, on) => {
  const w = world(on, { conflicts: 1 })
  const ui = await open($)
  await ui.press({ key: 'skill-toggle-deploy' })
  expect(w.writes.length).toBe(2)
  expect(w.writes[1]?.ifVersion).toBe(2)
  expect(JSON.parse(w.local.text).skillOverrides).toEqual({ old: 'off', deploy: 'off' })
  await ui.unmount()
})

test('a file that keeps changing is given up on, and the person told', async ($, on) => {
  const w = world(on, { conflicts: 5 })
  const ui = await open($)
  await ui.press({ key: 'skill-toggle-deploy' })
  expect(w.writes.length).toBe(2)
  expect(w.toasts).toContain(EN.writeFailed.replace('{e}', EN.busy))
  await ui.unmount()
})

test('▶ runs the skill as if typed', async ($, on) => {
  const w = world(on)
  const ui = await open($)
  await ui.press({ key: 'skill-run-deploy' })
  expect(w.commands).toEqual(['deploy'])
  expect(w.toasts).toContain(EN.running.replace('{s}', 'deploy'))
  await ui.unmount()
})
