import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'

import type { Finder, FinderPick } from '../types'
import { why } from './actions'
import type { Dict } from './i18n'

/**
 * The Skills card's 🔍: plugins that fit this project. The card reads what the project is made
 * of (its file names and manifests) and the catalogs of the marketplaces Claude Code knows,
 * which lie on disk, and Haiku picks the plugins that fit. A pick is installed for this project
 * alone, as `claude plugin install <id> --scope local` in a terminal.
 */

const finder = atom(
  { plugin: 'cost-stats', key: 'finder' } as const,
  { state: 'idle', stack: [], picks: [], installed: [], needsReload: false } as Finder,
  { shape: 'finder-1' },
)

export function readFinder($: EngineInterface) {
  return read($, finder)
}

/** The model that picks: quick and cheap, a few cents a search at most. */
export const FINDER_MODEL = 'haiku'

/** At most this many picks, and this many names of the stack. */
export const MAX_PICKS = 8
const MAX_STACK = 8

const fill = (text: string, vars: Record<string, string>) => text.replace(/\{(\w+)\}/g, (all, k: string) => vars[k] ?? all)

/** A folder's path without the slash at its end. */
const trimPath = (p: string) => p.replace(/\/+$/, '')

/** One line of what went wrong, short enough for the pane. */
export const oneLine = (text: string) => text.replace(/\s+/g, ' ').trim().slice(0, 160)

// ---------- what the project is made of ----------

/** Folders that tell nothing of the stack and may hold thousands of files. */
const SKIP_DIRS = new Set([
  'node_modules',
  'vendor',
  'dist',
  'build',
  'out',
  'target',
  'coverage',
  'venv',
  'env',
  '__pycache__',
  'Pods',
  'DerivedData',
  'tmp',
  'temp',
  'logs',
])

/** The hidden folders worth a look: CI, Claude Code's own and a plugin's manifest. */
const HIDDEN_DIRS = new Set(['.github', '.gitlab', '.circleci', '.claude', '.claude-plugin', '.devcontainer'])

/** The manifests whose content names the dependencies; the others count by their name alone. */
const MANIFEST =
  /^(package\.json|pyproject\.toml|requirements[\w.-]*\.txt|Pipfile|setup\.cfg|go\.mod|Cargo\.toml|Gemfile|composer\.json|pom\.xml|build\.gradle(\.kts)?|Package\.swift|Podfile|pubspec\.yaml|mix\.exs|deno\.jsonc?|[\w.-]+\.csproj|docker-compose[\w.-]*\.ya?ml|compose\.ya?ml|schema\.prisma|plugin\.json)$/

const MAX_ROOT_ENTRIES = 200
const MAX_SUBDIRS = 15
const MAX_SUBDIR_ENTRIES = 100
const MAX_MANIFESTS = 20
const SNIPPET = 1200
const MAX_FACTS = 14_000

/** A package.json's name and its dependencies' names: the rest is noise for this. */
function packageJsonFacts(text: string): string {
  try {
    const pkg = JSON.parse(text) as Record<string, unknown>
    const names = (k: string) => Object.keys((pkg[k] && typeof pkg[k] === 'object' ? pkg[k] : {}) as object)
    const lines = [
      typeof pkg.name === 'string' ? `name: ${pkg.name}` : '',
      `dependencies: ${names('dependencies').join(', ')}`,
      `devDependencies: ${names('devDependencies').join(', ')}`,
      names('peerDependencies').length > 0 ? `peerDependencies: ${names('peerDependencies').join(', ')}` : '',
    ]
    return lines.filter(Boolean).join('\n').slice(0, SNIPPET)
  } catch {
    return text.slice(0, SNIPPET)
  }
}

type Listed = { name: string; kind: 'file' | 'dir' | 'other' }

async function listOf($: EngineInterface, dir: string, max: number): Promise<Listed[]> {
  return ((await $.fs.list(dir).catch(() => [])) as Listed[]).slice(0, max)
}

const extOf = (name: string) => {
  const i = name.lastIndexOf('.')
  return i > 0 ? name.slice(i).toLowerCase() : ''
}

/**
 * What the project is made of, as text for the model: its file and folder names, how many files
 * of each kind, and the head of each manifest. The project's top folder and the folders right
 * under it, so a monorepo's packages count too. Never throws.
 */
export async function projectFacts($: EngineInterface): Promise<string> {
  const base = trimPath(await $.session.cwd().catch(() => '.')) || '.'
  const at = (path: string) => `${base}/${path}`
  const root = await listOf($, base, MAX_ROOT_ENTRIES)
  const isLooked = (e: Listed) => e.kind === 'dir' && !SKIP_DIRS.has(e.name) && (!e.name.startsWith('.') || HIDDEN_DIRS.has(e.name))
  const subdirs = root.filter(isLooked).slice(0, MAX_SUBDIRS)

  const files: string[] = []
  const exts = new Map<string, number>()
  const manifests: string[] = []
  const note = (path: string, e: Listed) => {
    if (e.kind !== 'file') return
    files.push(path)
    const ext = extOf(e.name)
    if (ext) exts.set(ext, (exts.get(ext) ?? 0) + 1)
    if (MANIFEST.test(e.name) && manifests.length < MAX_MANIFESTS) manifests.push(path)
  }
  for (const e of root) note(e.name, e)
  const dirsSeen: string[] = []
  for (const dir of subdirs) {
    const inner = await listOf($, at(dir.name), MAX_SUBDIR_ENTRIES)
    dirsSeen.push(`${dir.name}/ (${inner.map(x => (x.kind === 'dir' ? `${x.name}/` : x.name)).slice(0, 30).join(', ')})`)
    for (const e of inner) note(`${dir.name}/${e.name}`, e)
  }

  const parts: string[] = []
  parts.push(`Top-level files: ${root.filter(e => e.kind === 'file').map(e => e.name).join(', ') || 'none'}`)
  if (dirsSeen.length > 0) parts.push(`Folders and what they hold:\n${dirsSeen.join('\n')}`)
  const byCount = [...exts].sort((a, b) => b[1] - a[1]).slice(0, 15)
  if (byCount.length > 0) parts.push(`Files by extension: ${byCount.map(([x, n]) => `${x} ${n}`).join(', ')}`)
  for (const path of manifests) {
    const text = await $.fs.read(at(path), { length: 16_384 }).catch(() => undefined)
    if (typeof text !== 'string' || text.trim() === '') continue
    const body = path.endsWith('package.json') ? packageJsonFacts(text) : text.slice(0, SNIPPET)
    parts.push(`--- ${path} ---\n${body.trim()}`)
  }
  return parts.join('\n\n').slice(0, MAX_FACTS)
}

// ---------- the marketplaces' catalogs ----------

/** One plugin a marketplace offers. */
export type Offer = { id: string; name: string; marketplace: string; description: string; category?: string }

export type Json = Record<string, unknown>

export const objectOf = (v: unknown): Json => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Json) : {})

export async function readJson($: EngineInterface, path: string): Promise<Json | undefined> {
  const text = await $.fs.read(path).catch(() => undefined)
  if (typeof text !== 'string') return undefined
  try {
    const v = JSON.parse(text) as unknown
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Json) : undefined
  } catch {
    return undefined
  }
}

/** Claude Code's own folder: `CLAUDE_CONFIG_DIR`, else `~/.claude`. */
export async function configDir($: EngineInterface): Promise<string | undefined> {
  const dir = await $.env.get('CLAUDE_CONFIG_DIR').catch(() => undefined)
  if (dir) return dir.replace(/\/+$/, '')
  const home = await $.env.get('HOME').catch(() => undefined)
  return home ? `${home}/.claude` : undefined
}

const DESCRIPTION = 200


/**
 * The plugins the known marketplaces offer, less those this project already has: installed
 * for the person (`user`) or for this project, or enabled in its settings. Never throws.
 */
/**
 * The plugins (`<name>@<marketplace>`) this project already has: installed for the person
 * (`user`) or for this project, or enabled in its settings. Never throws.
 */
export async function pluginsHere($: EngineInterface, config: string): Promise<Set<string>> {
  const here = new Set<string>()
  for (const p of [await $.session.cwd().catch(() => ''), await $.session.root().catch(() => '')]) if (p) here.add(trimPath(p))
  const has = new Set<string>()
  const installed = objectOf(objectOf(await readJson($, `${config}/plugins/installed_plugins.json`)).plugins)
  for (const [id, records] of Object.entries(installed)) {
    const list = Array.isArray(records) ? records : []
    const isHere = list.some(r => {
      const rec = objectOf(r)
      return rec.scope === 'user' || (typeof rec.projectPath === 'string' && here.has(trimPath(rec.projectPath)))
    })
    if (isHere) has.add(id)
  }
  const settings = objectOf(await $.settings.read().catch(() => ({})))
  for (const [id, isOn] of Object.entries(objectOf(settings.enabledPlugins))) if (isOn === true) has.add(id)
  return has
}

/** The marketplaces Claude Code knows: its own list, and those the settings declare. Never throws. */
export async function knownMarketplaces($: EngineInterface, config: string): Promise<Set<string>> {
  const known = new Set(Object.keys(objectOf(await readJson($, `${config}/plugins/known_marketplaces.json`))))
  const settings = objectOf(await $.settings.read().catch(() => ({})))
  for (const name of Object.keys(objectOf(settings.extraKnownMarketplaces))) known.add(name)
  return known
}

export async function marketplaceOffers($: EngineInterface): Promise<Offer[]> {
  const config = await configDir($)
  if (!config) return []
  const known = objectOf(await readJson($, `${config}/plugins/known_marketplaces.json`))
  const has = await pluginsHere($, config)

  const offers: Offer[] = []
  for (const [marketplace, entry] of Object.entries(known)) {
    const at = objectOf(entry).installLocation
    const dir = typeof at === 'string' && at ? trimPath(at) : `${config}/plugins/marketplaces/${marketplace}`
    const plugins = (await readJson($, `${dir}/.claude-plugin/marketplace.json`))?.plugins
    if (!Array.isArray(plugins)) continue
    for (const raw of plugins) {
      const p = objectOf(raw)
      if (typeof p.name !== 'string' || !p.name) continue
      const id = `${p.name}@${marketplace}`
      if (has.has(id)) continue
      const description = typeof p.description === 'string' ? p.description.replace(/\s+/g, ' ').trim().slice(0, DESCRIPTION) : ''
      offers.push({ id, name: p.name, marketplace, description, ...(typeof p.category === 'string' ? { category: p.category } : {}) })
    }
  }
  return offers
}

// ---------- Haiku picks ----------

/** The shape of the model's answer. */
export const ANSWER_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['stack', 'picks'],
  properties: {
    stack: { type: 'array', items: { type: 'string' } },
    picks: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['id', 'why'],
        properties: { id: { type: 'string' }, why: { type: 'string' } },
      },
    },
  },
} as const

const SYSTEM = 'You match a software project to Claude Code plugins that would help someone work on it. You answer with JSON only.'

const catalogText = (offers: readonly Offer[]) =>
  `The plugins you may pick from, one per line as "id | category | description":\n${offers
    .map(o => `${o.id} | ${o.category ?? '-'} | ${o.description || '-'}`)
    .join('\n')}`

const taskText = (facts: string, language: string) => `The project:

${facts}

Name the project's stack: its languages, frameworks, databases, platforms and tools, at most ${MAX_STACK} short names, most important first.
Then pick at most ${MAX_PICKS} plugins from the list above that would help work on THIS project, best first. Pick a plugin only when it fits the stack or what the project is; skip ones for tools, services or fields the project does not use. Fewer picks, or none, is fine. Use each id exactly as the list writes it.
For each pick write one short sentence in ${language}, at most 15 words, on why it fits this project.

Answer with JSON only, in this shape: {"stack": ["..."], "picks": [{"id": "name@marketplace", "why": "..."}]}`

type Answer = { stack: string[]; picks: { id: string; why: string }[] }

/** The model's JSON, also when it wrapped it in prose or a code fence. */
export function answerOf(text: string): Answer | undefined {
  const tryParse = (t: string) => {
    try {
      return JSON.parse(t) as unknown
    } catch {
      return undefined
    }
  }
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  const v = objectOf(tryParse(text.trim()) ?? (start >= 0 && end > start ? tryParse(text.slice(start, end + 1)) : undefined))
  if (!Array.isArray(v.picks)) return undefined
  const stack = (Array.isArray(v.stack) ? v.stack : []).filter((x): x is string => typeof x === 'string')
  const picks = v.picks
    .map(objectOf)
    .filter(p => typeof p.id === 'string')
    .map(p => ({ id: String(p.id).trim(), why: typeof p.why === 'string' ? p.why.trim() : '' }))
  return { stack, picks }
}

/** The picks that the catalog really offers, each once, at most `MAX_PICKS`. */
export function picksOf(answer: Answer, offers: readonly Offer[]): FinderPick[] {
  const byId = new Map(offers.map(o => [o.id, o]))
  const out: FinderPick[] = []
  for (const p of answer.picks) {
    const o = byId.get(p.id)
    if (!o || out.some(x => x.id === o.id)) continue
    out.push({ id: o.id, name: o.name, marketplace: o.marketplace, description: o.description, why: p.why })
    if (out.length >= MAX_PICKS) break
  }
  return out
}

/** Looks for plugins that fit this project; the card shows what comes of it. Throws nothing. */
export async function findForProject($: EngineInterface, d: Dict) {
  const w = d.skills.find
  let isBusy = false
  await update($, finder, (f): Finder => {
    isBusy = f.state === 'running'
    return isBusy ? f : { ...f, state: 'running', error: undefined }
  })
  if (isBusy) return
  const fail = (error: string) => update($, finder, (f): Finder => ({ ...f, state: 'failed', error: oneLine(error) }))
  try {
    const offers = await marketplaceOffers($)
    if (offers.length === 0) {
      await fail(w.noMarketplaces)
      return
    }
    const facts = await projectFacts($)
    const r = await $.model.complete({
      model: FINDER_MODEL,
      system: SYSTEM,
      // The catalog first and cached: a second search within minutes reads it cheaply.
      prompt: [{ text: catalogText(offers), cache: true }, { text: taskText(facts, w.modelLanguage) }],
      schema: ANSWER_SCHEMA as unknown as Record<string, unknown>,
      effort: 'low',
      maxTokens: 1500,
      timeoutMs: 60_000,
    })
    if (!r.isAnswered) {
      const reason = r.reason === 'api-error' ? `${r.status ?? ''} ${String(r.error)}`.trim() : r.reason === 'aborted' ? w.timedOut : w.emptyReply
      await fail(reason)
      return
    }
    const answer = answerOf(r.text)
    if (!answer) {
      await fail(w.badReply)
      return
    }
    const stack = [...new Set(answer.stack.map(s => s.trim()).filter(s => s && s.length <= 40))].slice(0, MAX_STACK)
    const picks = picksOf(answer, offers)
    await update($, finder, (f): Finder => ({ ...f, state: 'done', stack, picks, error: undefined }))
  } catch (err) {
    await fail(why(err))
  }
}

// ---------- installing a pick ----------

/** What installs a pick: for this project alone, as a person would type it in a terminal. */
export const installArgv = (id: string) => ['claude', 'plugin', 'install', id, '--scope', 'local', '--json'] as const

/** What `claude plugin install --json` prints: a line of its own among the others. */
type InstallReport = { command?: string; outcome?: string; message?: string; error?: string; failureCode?: string; shownCommand?: unknown }

export function installReportOf(stdout: string): InstallReport | undefined {
  for (const line of stdout.split('\n').reverse()) {
    const t = line.trim()
    if (!t.startsWith('{')) continue
    try {
      const v = JSON.parse(t) as InstallReport
      if (v && typeof v === 'object' && (v.command === 'install' || v.outcome !== undefined)) return v
    } catch {
      // Not the report: go on.
    }
  }
  return undefined
}

/**
 * Installs a pick for this project alone, through Claude Code's own CLI. A plugin that installs
 * by running a command of its marketplace wants a person's yes, which the card does not give:
 * the person is told the command to type instead. Throws nothing.
 */
export async function installPick($: EngineInterface, pick: FinderPick, d: Dict) {
  const w = d.skills.find
  let isBusy = false
  await update($, finder, (f): Finder => {
    isBusy = f.installing !== undefined || f.installed.includes(pick.id)
    return isBusy ? f : { ...f, installing: pick.id }
  })
  if (isBusy) return
  const done = (installed: boolean) =>
    update($, finder, (f): Finder => ({
      ...f,
      installing: undefined,
      ...(installed ? { installed: [...f.installed, pick.id], needsReload: true } : {}),
    }))
  const command = installArgv(pick.id).slice(0, -1).join(' ')
  try {
    const run = await $.process.run(installArgv(pick.id), { timeoutMs: 180_000 })
    const report = installReportOf(run.stdout)
    if (run.exitCode === 0 && (report === undefined || report.outcome === 'ok' || report.outcome === undefined)) {
      await done(true)
      $.ui.toast(fill(w.installedToast, { s: pick.name }))
      return
    }
    await done(false)
    const needsYes = report?.shownCommand !== undefined || /confirm|command/i.test(report?.failureCode ?? '')
    if (needsYes) {
      $.ui.toast(fill(w.needsTerminal, { c: command }))
      return
    }
    const reason = report?.message ?? report?.error ?? (run.stderr || run.stdout || `exit ${run.exitCode}`)
    $.ui.toast(fill(w.installFailed, { s: pick.name, e: oneLine(reason) }))
  } catch (err) {
    await done(false)
    $.ui.toast(fill(w.installFailed, { s: pick.name, e: oneLine(why(err)) }))
  }
}

/** Brings the installed picks' skills into this session: `/reload-plugins`. Throws nothing. */
export async function reloadPlugins($: EngineInterface, d: Dict) {
  await update($, finder, (f): Finder => ({ ...f, needsReload: false }))
  // The reload starts the session's plugins again, this one too: its start looks the skills up anew.
  await $.command.run({ command: 'reload-plugins' }).catch(err => {
    void update($, finder, (f): Finder => ({ ...f, needsReload: true })).catch(() => undefined)
    $.ui.toast(fill(d.skills.find.reloadFailed, { e: why(err) }))
  })
}
