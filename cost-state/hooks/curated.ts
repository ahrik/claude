import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'

import type { Curated, CuratedFreq, CuratedId, SkillEntry, SkillUse } from '../types'
import { why } from './actions'
import { configDir, installArgv, installReportOf, knownMarketplaces, oneLine, pluginsHere } from './finder'
import type { Dict } from './i18n'

/**
 * The Skills card's third-party packs: strong sets of skills from outside the marketplaces
 * Claude Code knows at first, picked by hand, each with a rating, its GitHub stars and how often
 * it is worth reaching for. A pack that is a plugin installs for this project alone; one that
 * brings a whole marketplace adds it, and 🔍 picks from it after; one that is not a plugin names
 * the command a person runs. Nothing here goes to the network: the stars are a snapshot.
 */

/** How a pack gets into a project. */
export type PackInstall =
  /** One plugin of a marketplace; `source` adds the marketplace when Claude Code does not know it yet. */
  | { kind: 'plugin'; plugin: string; marketplace: string; source: string }
  /** A marketplace of many plugins: added, and 🔍 picks the ones that fit. */
  | { kind: 'marketplace'; marketplace: string; source: string }
  /** Not a plugin: a person runs this in a terminal. */
  | { kind: 'command'; command: string }

export type CuratedPack = {
  id: CuratedId
  title: string
  /** `owner/name` on GitHub. */
  repo: string
  install: PackInstall
  /** The card's own rating, 1 to 5 in halves. */
  rating: number
  /** GitHub stars as of `STARS_AS_OF`. */
  stars: number
  freq: CuratedFreq
  /** The skills the pack brings, by name: their runs count as the pack's. */
  skills?: RegExp
}

/** The day the stars were read off GitHub. */
export const STARS_AS_OF = '2026-12-18'

const OFFICIAL = { marketplace: 'claude-plugins-official', source: 'anthropics/claude-plugins-official' }

export const CURATED: readonly CuratedPack[] = [
  {
    id: 'superpowers',
    title: 'superpowers',
    repo: 'obra/superpowers',
    install: { kind: 'plugin', plugin: 'superpowers', ...OFFICIAL },
    rating: 5,
    stars: 340_162,
    freq: 'task',
    skills: /^superpowers:/,
  },
  {
    id: 'mattpocock',
    title: 'mattpocock/skills',
    repo: 'mattpocock/skills',
    install: { kind: 'plugin', plugin: 'mattpocock-skills', ...OFFICIAL },
    rating: 5,
    stars: 351_554,
    freq: 'task',
    skills: /^mattpocock-skills:/,
  },
  {
    id: 'ponytail',
    title: 'ponytail',
    repo: 'dietrichgebert/ponytail',
    install: { kind: 'plugin', plugin: 'ponytail', marketplace: 'ponytail', source: 'DietrichGebert/ponytail' },
    rating: 4.5,
    stars: 215_787,
    freq: 'daily',
    skills: /^ponytail:/,
  },
  {
    id: 'aiFactory',
    title: 'AI Factory',
    repo: 'lee-to/ai-factory',
    install: { kind: 'command', command: 'npm install -g ai-factory && ai-factory init' },
    rating: 4,
    stars: 1_183,
    freq: 'project',
    skills: /^aif(-|$)/,
  },
  {
    id: 'uiUxProMax',
    title: 'UI/UX Pro Max',
    repo: 'nextlevelbuilder/ui-ux-pro-max-skill',
    install: { kind: 'plugin', plugin: 'ui-ux-pro-max', marketplace: 'ui-ux-pro-max-skill', source: 'nextlevelbuilder/ui-ux-pro-max-skill' },
    rating: 4,
    stars: 165_215,
    freq: 'task',
    skills: /^ui-ux-pro-max(:|$)/,
  },
  {
    id: 'specKit',
    title: 'Spec Kit',
    repo: 'github/spec-kit',
    install: { kind: 'command', command: 'uv tool install specify-cli && specify init --here --integration claude' },
    rating: 4,
    stars: 156_142,
    freq: 'project',
    skills: /^speckit[.-]/,
  },
  {
    id: 'vercel',
    title: 'Vercel agent skills',
    repo: 'vercel-labs/agent-skills',
    install: { kind: 'command', command: 'npx skills add vercel-labs/agent-skills' },
    rating: 4,
    stars: 36_077,
    freq: 'task',
    skills: /^(vercel-|deploy-to-vercel|react-best-practices|react-native-skills|react-view-transitions|composition-patterns|web-design-guidelines)/,
  },
  {
    id: 'gsd',
    title: 'GSD Core',
    repo: 'open-gsd/gsd-core',
    install: { kind: 'plugin', plugin: 'gsd-core', marketplace: 'gsd-core', source: 'open-gsd/gsd-core' },
    rating: 4,
    stars: 12_388,
    freq: 'project',
    skills: /^gsd(-core:|-)/,
  },
  {
    id: 'trailOfBits',
    title: 'Trail of Bits',
    repo: 'trailofbits/skills',
    install: { kind: 'marketplace', marketplace: 'trailofbits', source: 'trailofbits/skills' },
    rating: 4,
    stars: 9_029,
    freq: 'rare',
  },
  {
    id: 'bmad',
    title: 'BMAD Method',
    repo: 'bmad-code-org/BMAD-METHOD',
    install: { kind: 'command', command: 'npx bmad-method install -m method -t claude-code' },
    rating: 3.5,
    stars: 56_980,
    freq: 'project',
    skills: /^bmad-/,
  },
  {
    id: 'wshobson',
    title: 'wshobson/agents',
    repo: 'wshobson/agents',
    install: { kind: 'marketplace', marketplace: 'claude-code-workflows', source: 'wshobson/agents' },
    rating: 3.5,
    stars: 43_912,
    freq: 'rare',
  },
  {
    id: 'claudeSkills',
    title: 'claude-skills',
    repo: 'alirezarezvani/claude-skills',
    install: { kind: 'marketplace', marketplace: 'claude-code-skills', source: 'alirezarezvani/claude-skills' },
    rating: 3,
    stars: 31_400,
    freq: 'rare',
  },
  {
    id: 'voltagent',
    title: 'VoltAgent subagents',
    repo: 'VoltAgent/awesome-claude-code-subagents',
    install: { kind: 'marketplace', marketplace: 'voltagent-subagents', source: 'VoltAgent/awesome-claude-code-subagents' },
    rating: 3,
    stars: 27_392,
    freq: 'rare',
  },
]

/** Where to look for more, at the foot of the group. */
export const MORE = [
  { label: 'awesome-claude-code', href: 'https://github.com/hesreallyhim/awesome-claude-code' },
  { label: 'awesome-claude-skills', href: 'https://github.com/ComposioHQ/awesome-claude-skills' },
  { label: 'skills.sh', href: 'https://skills.sh' },
] as const

/** The packs best first: by rating, then by stars. */
export const sortedPacks = (packs: readonly CuratedPack[] = CURATED) => [...packs].sort((a, b) => b.rating - a.rating || b.stars - a.stars)

/** The pack's GitHub page. */
export const repoUrl = (p: CuratedPack) => `https://github.com/${p.repo}`

/** A rating as the card shows it: `★5`, `★4.5`. */
export const ratingText = (rating: number) => `★${Number.isInteger(rating) ? rating : rating.toFixed(1)}`

const curated = atom({ plugin: 'cost-stats', key: 'curated' } as const, { installed: [], shown: [], needsReload: false, plugins: [], marketplaces: [] } as Curated, {
  shape: 'curated-1',
})

export function readCurated($: EngineInterface) {
  return read($, curated)
}

// ---------- what the project has of them ----------

/** What the card needs to know of a project to mark its packs. */
export type Here = { plugins: Set<string>; marketplaces: Set<string> }

/** The plugins this project has and the marketplaces Claude Code knows, from disk. Never throws. */
export async function readHere($: EngineInterface): Promise<Here> {
  const config = await configDir($)
  if (!config) return { plugins: new Set(), marketplaces: new Set() }
  return { plugins: await pluginsHere($, config), marketplaces: await knownMarketplaces($, config) }
}

/** Looks the project's plugins and the known marketplaces up again, for the card to mark its packs. Never throws. */
export async function loadHere($: EngineInterface) {
  const here = await readHere($)
  await update($, curated, (c): Curated => ({ ...c, plugins: [...here.plugins], marketplaces: [...here.marketplaces] }))
}

/** What the card last looked up, as sets. */
export const hereOf = (c: Curated): Here => ({ plugins: new Set(c.plugins), marketplaces: new Set(c.marketplaces) })

/** The plugins (`<name>@<marketplace>`) this project has of a pack's marketplace or plugin. */
const pluginsOf = (p: CuratedPack, here: Here) => {
  const { install } = p
  if (install.kind === 'command') return []
  return [...here.plugins].filter(id =>
    install.kind === 'plugin' ? id === `${install.plugin}@${install.marketplace}` : id.endsWith(`@${install.marketplace}`),
  )
}

/** Whether a skill of this name is one the pack brings. */
const isPacks = (p: CuratedPack, here: Here, name: string) => {
  if (p.skills?.test(name)) return true
  return pluginsOf(p, here).some(id => name.startsWith(`${id.slice(0, id.lastIndexOf('@'))}:`))
}

/**
 * Whether the project has the pack: its plugin installed or turned on; for a marketplace, the
 * marketplace known; for any, one of its skills among the card's.
 */
export function isInstalled(p: CuratedPack, here: Here, skills: readonly Pick<SkillEntry, 'name'>[]): boolean {
  if (p.install.kind === 'marketplace' && here.marketplaces.has(p.install.marketplace)) return true
  if (pluginsOf(p, here).length > 0) return true
  return p.skills !== undefined && skills.some(s => p.skills?.test(s.name))
}

/** How many times the pack's skills ran: this session, and in all sessions. */
export function usesOf(p: CuratedPack, here: Here, session: Record<string, SkillUse>, allTime: Record<string, number>) {
  let n = 0
  let total = 0
  for (const [name, use] of Object.entries(session)) if (isPacks(p, here, name)) n += use.n
  for (const [name, count] of Object.entries(allTime)) if (typeof count === 'number' && isPacks(p, here, name)) total += count
  return { n, total }
}

// ---------- installing a pack ----------

/** What adds a marketplace: for this project alone, as a person would type it. */
export const marketplaceArgv = (source: string) => ['claude', 'plugin', 'marketplace', 'add', source, '--scope', 'local', '--json'] as const

const fill = (text: string, vars: Record<string, string>) => text.replace(/\{(\w+)\}/g, (all, k: string) => vars[k] ?? all)

/** The words of a run that failed: its report's, else what it printed. */
const failureOf = (run: { exitCode: number; stdout: string; stderr: string }) => {
  const report = installReportOf(run.stdout)
  return oneLine(report?.message ?? report?.error ?? (run.stderr || run.stdout || `exit ${run.exitCode}`))
}

/**
 * Installs a pack for this project alone: adds its marketplace when Claude Code does not know it,
 * then installs its plugin. A pack that is not a plugin is not run: its command shows under it.
 * Throws nothing.
 */
export async function installPack($: EngineInterface, p: CuratedPack, d: Dict) {
  const w = d.skills.curated
  const wf = d.skills.find
  const { install } = p
  if (install.kind === 'command') {
    await update($, curated, (c): Curated => (c.shown.includes(p.id) ? c : { ...c, shown: [...c.shown, p.id] }))
    $.ui.toast(fill(w.runInTerminal, { c: install.command }))
    return
  }
  let isBusy = false
  await update($, curated, (c): Curated => {
    isBusy = c.installing !== undefined || c.installed.includes(p.id)
    return isBusy ? c : { ...c, installing: p.id }
  })
  if (isBusy) return
  const done = async (isDone: boolean, needsReload = false) => {
    await update($, curated, (c): Curated => ({
      ...c,
      installing: undefined,
      ...(isDone ? { installed: [...c.installed, p.id], needsReload: c.needsReload || needsReload } : {}),
    }))
    if (isDone) await loadHere($)
  }
  try {
    const here = await readHere($)
    if (!here.marketplaces.has(install.marketplace)) {
      const added = await $.process.run(marketplaceArgv(install.source), { timeoutMs: 180_000 })
      if (added.exitCode !== 0) {
        await done(false)
        $.ui.toast(fill(w.addFailed, { s: install.source, e: failureOf(added) }))
        return
      }
    }
    if (install.kind === 'marketplace') {
      await done(true)
      $.ui.toast(fill(w.added, { s: p.title }))
      return
    }
    const id = `${install.plugin}@${install.marketplace}`
    const run = await $.process.run(installArgv(id), { timeoutMs: 180_000 })
    const report = installReportOf(run.stdout)
    if (run.exitCode === 0 && (report === undefined || report.outcome === 'ok' || report.outcome === undefined)) {
      await done(true, true)
      $.ui.toast(fill(wf.installedToast, { s: p.title }))
      return
    }
    await done(false)
    const needsYes = report?.shownCommand !== undefined || /confirm|command/i.test(report?.failureCode ?? '')
    if (needsYes) {
      $.ui.toast(fill(wf.needsTerminal, { c: installArgv(id).slice(0, -1).join(' ') }))
      return
    }
    $.ui.toast(fill(wf.installFailed, { s: p.title, e: failureOf(run) }))
  } catch (err) {
    await done(false)
    $.ui.toast(fill(wf.installFailed, { s: p.title, e: oneLine(why(err)) }))
  }
}

/** Brings the installed packs' skills into this session: `/reload-plugins`. Throws nothing. */
export async function reloadPacks($: EngineInterface, d: Dict) {
  await update($, curated, (c): Curated => ({ ...c, needsReload: false }))
  await $.command.run({ command: 'reload-plugins' }).catch(err => {
    void update($, curated, (c): Curated => ({ ...c, needsReload: true })).catch(() => undefined)
    $.ui.toast(fill(d.skills.find.reloadFailed, { e: why(err) }))
  })
}
