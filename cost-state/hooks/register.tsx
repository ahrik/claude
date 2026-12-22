import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, RenderChildren, RenderInput, SessionUsage, SessionMeasureInput } from 'claude-code'

import type { CardId, FinderPick, FxPrefs, Lang, SkillEntry, SkillScope, SkillUse, Stats, ThemeId, TipId, Totals } from '../types'
import { addFx, checkAlerts, checkTurnCost, greet, loadPrefs, noteSurface, playing, readAlerts, readPrefs, resetWhen, setPref } from './alerts'
import type { Before } from './alerts'
import { CHAPTER_FROM, chapterIndex, chapterOf, gainXp, loadXp, nextChapterAt, readXp, XP } from './chapters'
import { compactNow, compactWithFocus, noteTurnDone, noteTurnStart, pressClear, readActions, stopTurn } from './actions'
import { crewAnswered, crewPrompt, crewRow, crewStart, crewTool, crewToolDone, crewTurnDone, crewWake, renderCrew } from './crew'
import { loadFolded, readFolded, toggleFold } from './fold'
import { askFable, FABLE_KIND, leftOf, readFable, withFable } from './plan'
import { isDefaultOrder, loadOrder, moveCard, readOrder, resetOrder, toggleOrdering } from './order'
import { cacheSvg, coinsSvg, CTX_AT, levelOf, levelRank, LIMIT_AT, runeSvg } from './fx'
import { APPLE, levelTone, ringSvg, SURFACE } from './look'
import type { Level } from './fx'
import { moodOf, MASCOT_H, MASCOT_W } from './mascot-art'
import { asLang, DEFAULT_LANG, DICTS, fill, isLang, LANG_KEY, LANGS } from './i18n'
import { isTheme, loadTheme, readTheme, setTheme, THEMES, wordsOf } from './theme'
import { GROUPS, isGroupOpen, loadCatalog, readCatalog, runSkill, setSkillOn, toggleGroup } from './skills'
import { findForProject, installPick, readFinder, reloadPlugins } from './finder'
import { hereOf, installPack, isInstalled, loadHere, MORE, ratingText, readCurated, reloadPacks, repoUrl, sortedPacks, STARS_AS_OF, usesOf } from './curated'
import type { CuratedPack } from './curated'
import type { Dict } from './i18n'
import { dur, kit, levelColor, money, short, tok } from './ui'
import type { Fold } from './ui'
import { dismissTip, LEARN, loadTips, nextTips, noteTipTool, noteTipTurnDone, noteTipTurnStart, pickTip, prevTips, readTips, resetTipCounts, restoreTips } from './tips'
import type { Situation } from './tips'
import { isNewer, PLUGIN_ID, readUpdate, runUpdate, startUpdateChecks } from './update'

const PANE = 'cost-stats'

const zeroTotals = (): Totals => ({
  usd: 0,
  turns: 0,
  toolCalls: 0,
  outputTokens: 0,
  sessions: 0,
})

const initial: Stats = {
  startedAt: 0,
  now: 0,
  costUsd: 0,
  hasUnknownPrice: false,
  countedUsd: 0,
  turnStartUsd: 0,
  ctxWindow: 0,
  rateLimits: [],
  prompts: 0,
  turns: 0,
  turnMs: 0,
  tokens: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
  tools: {},
  toolCalls: 0,
  day: '',
  today: zeroTotals(),
  all: zeroTotals(),
  isSessionCounted: false,
}

// Change the tag when Stats changes shape: it declines what an older version stored.
const stats = atom({ plugin: 'cost-stats', key: 'stats' } as const, initial, {
  shape: 'stats-1',
})

// The language the pane speaks; read from $.store when the session starts, set by the control.
const lang = atom({ plugin: 'cost-stats', key: 'lang' } as const, DEFAULT_LANG)

/** The words of the pane's language now, as the guild's theme says them in its chapter. */
async function dictNow($: EngineInterface) {
  const theme = await readTheme($)
  return wordsOf(asLang(await read($, lang).catch(() => DEFAULT_LANG)), theme, chapterIndex((await readXp($))[theme]))
}

/** A chapter opens: confetti, a cheering mascot, a sound of its own, and its name in a toast. */
async function openChapter($: EngineInterface, theme: ThemeId, chapter: number) {
  const { name } = chapterOf(theme, asLang(await read($, lang).catch(() => DEFAULT_LANG)), chapter)
  $.ui.toast(fill((await dictNow($)).chapter.opened, chapter + 1).replace('{s}', name))
  await addFx($, { kind: 'chapter', hero: 'main' })
}

/** The person picks a theme: it is put on, and says hello if sound is on. */
async function pickTheme($: EngineInterface, to: ThemeId) {
  await setTheme($, to)
  await greet($)
}

/** The person turns a switch; sound, once on, is heard at once. */
async function turnSwitch($: EngineInterface, key: keyof FxPrefs, value: boolean) {
  await setPref($, key, value)
  if (key === 'isSoundOn' && value) await greet($)
}

/** The theme worn now earns experience; never holds anything up, never fails. */
function earn($: EngineInterface, points: number) {
  void (async () => {
    const theme = await readTheme($)
    const opened = await gainXp($, theme, points)
    if (opened !== undefined) await openChapter($, theme, opened)
  })().catch(() => undefined)
}

// ---------- formatting ----------

const dayOf = (ms: number) => {
  const d = new Date(ms)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

const limitName = (d: Dict, kind: string) =>
  kind === 'five_hour' || kind === 'seven_day' || kind === 'seven_day_fable' || kind === 'spend_limit' ? d.limit[kind] : kind

// ---------- cross-session totals, kept in $.store ----------

type Delta = Partial<Totals>

const addTo = (t: Totals, d: Delta): Totals => ({
  usd: t.usd + (d.usd ?? 0),
  turns: t.turns + (d.turns ?? 0),
  toolCalls: t.toolCalls + (d.toolCalls ?? 0),
  outputTokens: t.outputTokens + (d.outputTokens ?? 0),
  sessions: t.sessions + (d.sessions ?? 0),
})

const asTotals = (v: unknown): Totals =>
  v && typeof v === 'object' ? addTo(zeroTotals(), v as Delta) : zeroTotals()


// Store writes run one at a time, so concurrent tool calls never lose a count.
let queue: Promise<unknown> = Promise.resolve()

function bump($: EngineInterface, d: Delta) {
  const run = queue.then(() => bumpNow($, d))
  queue = run.catch(() => undefined)
  return run
}

async function bumpNow($: EngineInterface, d: Delta) {
  const day = dayOf(await $.clock.now())
  const all = addTo(asTotals(await $.store.get('all')), d)
  const today = addTo(asTotals(await $.store.get(`day:${day}`)), d)
  await $.store.set('all', all)
  await $.store.set(`day:${day}`, today)
  await update($, stats, s => ({ ...s, day, all, today }))
}

async function loadTotals($: EngineInterface) {
  const day = dayOf(await $.clock.now())
  const all = asTotals(await $.store.get('all'))
  const today = asTotals(await $.store.get(`day:${day}`))
  await update($, stats, s => ({ ...s, day, all, today }))
}

/** Takes the engine's figures; adds any new cost to the cross-session totals. */
async function measure($: EngineInterface, u: SessionUsage | SessionMeasureInput) {
  const now = await $.clock.now()
  const fable = await readFable($).catch(() => undefined)
  let gained = 0
  let before: Before = {}
  await update($, stats, s => {
    before = { ctxPercent: s.ctxPercent, cacheWarm: s.cacheWarm }
    const usd: number = u.cost?.usd ?? s.costUsd
    // A drop means the ledger restarted (/clear): count from the new figure.
    gained = usd > s.countedUsd ? usd - s.countedUsd : 0
    return {
      ...s,
      now,
      startedAt: 'startedAt' in u ? u.startedAt : s.startedAt,
      costUsd: usd,
      hasUnknownPrice: u.cost?.hasUnknownPrice === true,
      countedUsd: usd,
      turnStartUsd: usd < s.turnStartUsd ? usd : s.turnStartUsd,
      ctxTokens: u.context?.tokens,
      ctxWindow: u.context?.window ?? s.ctxWindow,
      ctxPercent: u.context?.percent,
      cacheWarm: u.promptCache?.isWarm,
      cacheTtl: u.promptCache?.ttl,
      cacheExpiresAt: u.promptCache?.expiresAt,
      // The engine's windows, then the week's Fable limit the usage endpoint told.
      rateLimits: withFable(
        (u.rateLimits ?? []).map((r) => ({
          kind: r.kind,
          percentUsed: r.percentUsed,
          resetsAt: r.resetsAt,
        })),
        fable,
      ),
    }
  })
  if (gained > 0) await bump($, { usd: gained })
  await showStatus($)
  await checkAlerts($, await read($, stats), before, await dictNow($)).catch(() => undefined)
  await armCache($).catch(() => undefined)
}

/**
 * Asks the account for the week's Fable limit (at most once in five minutes) and, when it moved,
 * puts it among the limits and lets the alarms look at it. Never holds anything up, never fails.
 */
function refreshFable($: EngineInterface) {
  void (async () => {
    if (!(await askFable($))) return
    const fable = await readFable($)
    await update($, stats, s => ({ ...s, rateLimits: withFable(s.rateLimits.filter(l => l.kind !== FABLE_KIND), fable) }))
    await checkAlerts($, await read($, stats), {}, await dictNow($))
  })().catch(() => undefined)
}

// ---------- the prompt cache's last minute and its going cold ----------
// Nothing is measured as the cache expires, so timers redraw the pane at its last minute
// (the flame turns to embers) and at its end (frost).

let cacheTimers: { cancel: () => void }[] = []

/** How long before the cache expires its flame dies down to embers. */
const FADING_MS = 60_000

async function armCache($: EngineInterface) {
  for (const t of cacheTimers) t?.cancel?.()
  cacheTimers = []
  const s = await read($, stats)
  const at = s.cacheExpiresAt
  if (!s.cacheWarm || at === undefined) return
  const now = await $.clock.now()
  const redraw = () => void $.clock.now().then(t => update($, stats, x => ({ ...x, now: t }))).catch(() => undefined)
  if (at - FADING_MS > now) cacheTimers.push($.clock.after(at - FADING_MS - now, redraw))
  if (at > now) cacheTimers.push($.clock.after(at - now + 200, () => void coolDown($).catch(() => undefined)))
}

async function coolDown($: EngineInterface) {
  const s = await read($, stats)
  const now = await $.clock.now()
  if (!s.cacheWarm || (s.cacheExpiresAt ?? Infinity) > now) return
  await update($, stats, x => ({ ...x, now, cacheWarm: false }))
  await checkAlerts($, await read($, stats), { ctxPercent: s.ctxPercent, cacheWarm: true }, await dictNow($))
}

type CacheState = 'warm' | 'fading' | 'cold'

const cacheStateOf = (s: Stats, now: number): CacheState =>
  !s.cacheWarm ? 'cold' : s.cacheExpiresAt !== undefined && s.cacheExpiresAt - now < FADING_MS ? 'fading' : 'warm'

// ---------- a rehearsal of every alarm: /spend demo ----------

let rehearsal = 0

/** About 30 seconds of made-up figures climbing to every alarm, then the real ones again. */
async function rehearse($: EngineInterface) {
  const run = ++rehearsal
  const d = await dictNow($)
  const now = await $.clock.now()
  const resetsAt = new Date(now + 2 * 3600_000).toISOString()
  const fake = async (patch: Partial<Stats>) => {
    if (run !== rehearsal) return false
    const s = await read($, stats)
    await update($, stats, x => ({ ...x, ...patch }))
    await checkAlerts($, await read($, stats), { ctxPercent: s.ctxPercent, cacheWarm: s.cacheWarm }, d, { isRehearsal: true })
    return true
  }
  const wait = () => $.clock.sleep(2500)
  const limit = (percentUsed: number) => [{ kind: 'five_hour', percentUsed, resetsAt }]
  const steps: (() => Promise<unknown>)[] = [
    () => fake({ ctxPercent: 35, rateLimits: limit(30), cacheWarm: true, cacheExpiresAt: now + 10 * 60_000 }),
    () => fake({ ctxPercent: 62, rateLimits: limit(55) }),
    () => fake({ ctxPercent: 84, rateLimits: limit(82) }),
    () => fake({ ctxPercent: 95, rateLimits: limit(93) }),
    async () => fake({ cacheExpiresAt: (await $.clock.now()) + 30_000 }),
    () => fake({ cacheWarm: false }),
    () => addFx($, { kind: 'coins' }),
    () => addFx($, { kind: 'levelUp', hero: 'main' }),
    () => addFx($, { kind: 'promote', hero: 'main' }),
    // The next chapter's opening, or the last one's again; no experience is earned.
    async () => {
      const theme = await readTheme($)
      await openChapter($, theme, Math.min(chapterIndex((await readXp($))[theme]) + 1, CHAPTER_FROM.length - 1))
    },
    () => fake({ ctxPercent: 18, rateLimits: limit(10) }),
  ]
  for (const step of steps) {
    if (run !== rehearsal) return
    await step()
    await wait()
  }
  if (run !== rehearsal) return
  // The real figures again: what the rehearsal raised falls away with them.
  const s = await read($, stats)
  const u = await $.session.usage()
  await update($, stats, x => ({ ...x, rateLimits: [], ctxPercent: undefined }))
  await checkAlerts($, { ...s, ctxPercent: 0, rateLimits: s.rateLimits.map(r => ({ ...r, percentUsed: 0 })) }, {}, d, { isRehearsal: true })
  await measure($, u)
}

async function showStatus($: EngineInterface) {
  const s = await read($, stats)
  const d = await dictNow($)
  const ctx = s.ctxPercent === undefined ? '' : ` · ${d.context} ${s.ctxPercent}%`
  $.ui.status(`💰 ${money(s.costUsd)}${ctx}`)
}

let ticker: { cancel: () => void } | undefined

/** Whether a survey of Claude Code's stands above the prompt: the mascot steps aside for it. */
let isSurveyUp = false

/** Columns the pane takes docked at the terminal's right, its rule included; 0 when it is not docked there. */
let dockCols = 0

/** Notes where the pane stands; a change draws the mascot again, clear of it. */
function setDock($: EngineInterface, cols: number) {
  if (cols === dockCols) return
  dockCols = cols
  $.ui.invalidate('ui.render')
}

// Skills used: this session's counts, and all sessions' in $.store.
const skillsUsed = atom({ plugin: 'cost-stats', key: 'skills' } as const, {} as Record<string, SkillUse>, {
  shape: 'skills-1',
})

const SKILLS_KEY = 'skills'
let skillQueue: Promise<unknown> = Promise.resolve()

async function countSkill($: EngineInterface, name: string, from?: string) {
  const all = ((await $.store.get(SKILLS_KEY).catch(() => undefined)) ?? {}) as Record<string, number>
  const total = (all[name] ?? 0) + 1
  await $.store.set(SKILLS_KEY, { ...all, [name]: total })
  await update($, skillsUsed, used => ({
    ...used,
    [name]: { n: (used[name]?.n ?? 0) + 1, total, from },
  }))
}

// Whether the person wants the pane up; the toggle button flips it, kept across sessions.
const isPaneWanted = atom({ plugin: 'cost-stats', key: 'isPaneWanted' } as const, true)

async function setPane($: EngineInterface, isOpen: boolean) {
  await update($, isPaneWanted, () => isOpen)
  await $.store.set('isPaneWanted', isOpen)
  if (isOpen) await $.ui.open({ id: PANE, title: (await dictNow($)).title })
  else await $.ui.close({ id: PANE })
}

const isPaneUp = async ($: EngineInterface) => (await $.ui.panes()).some(pane => pane.id === PANE)

async function togglePane($: EngineInterface) {
  await setPane($, !(await isPaneUp($)))
}

// ---------- the language, kept across sessions ----------

const registerCommand = ($: EngineInterface, d: Dict) =>
  $.command.register({ name: 'spend', description: d.command, argumentHint: '[lang en|ru|uz | theme fantasy|starwars|cyberpunk|steampunk | sound|mascot|notify on|off | tips reset | order reset | demo]' }).catch(() => undefined)

/** Speaks `to` from now on, in this session and the next ones: the pane, its title, the band, `/spend`. */
async function setLang($: EngineInterface, to: Lang) {
  await update($, lang, () => to)
  await $.store.set(LANG_KEY, to)
  const d = DICTS[to]
  // An open id retitles the pane; a hidden pane stays hidden.
  if (await isPaneUp($).catch(() => false)) await $.ui.open({ id: PANE, title: d.title }).catch(() => undefined)
  await registerCommand($, d)
  await showStatus($).catch(() => undefined)
}

/** Counts the session once and loads its figures: at its start, and after a /clear or a resume swaps it. */
async function bindSession($: EngineInterface) {
  const u = await $.session.usage()
  const s = await read($, stats)
  // On a fresh session (or a resumed one) the existing cost is not new spend.
  if (!s.isSessionCounted) {
    await update($, stats, x => ({
      ...x,
      countedUsd: u.cost?.usd ?? 0,
      turnStartUsd: u.cost?.usd ?? 0,
      isSessionCounted: true,
    }))
    await bump($, { sessions: 1 })
  }
  await loadTotals($)
  await measure($, u)
}

// ---------- hooks ----------

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const ran = await next(e)
    noteSurface(e.surface ?? '')
    const spoken = asLang(await $.store.get(LANG_KEY).catch(() => undefined))
    await update($, lang, () => spoken)
    const d = DICTS[spoken]
    const wanted = (await $.store.get('isPaneWanted').catch(() => undefined)) !== false
    await update($, isPaneWanted, () => wanted)
    await loadTheme($).catch(() => undefined)
    await loadXp($).catch(() => undefined)
    await loadPrefs($).catch(() => undefined)
    await loadFolded($).catch(() => undefined)
    await loadOrder($).catch(() => undefined)
    await loadTips($).catch(() => undefined)
    if (wanted) void $.ui.open({ id: PANE, title: d.title })
    await registerCommand($, d)

    await bindSession($)
    await crewStart($)
    // The skills list never holds up the start.
    void loadCatalog($).catch(() => undefined)
    void loadHere($).catch(() => undefined)
    // A newer published version shows a button in the pane; the look never holds up the start.
    startUpdateChecks($)
    // The week's Fable limit comes from the account, not the engine; the look never holds up the start.
    refreshFable($)

    ticker?.cancel()
    ticker = $.clock.every(15_000, () => {
      void (async () => {
        const now = await $.clock.now()
        await update($, stats, x => ({ ...x, now }))
        const day = dayOf(now)
        if ((await read($, stats)).day !== day) await loadTotals($)
      })()
    })

    return ran
  })

  // `/spend` shows or hides the pane; `/spend lang ru` switches its language, `/spend theme starwars` the guild's theme.
  on('command.run', { command: 'spend' }, async ($, e) => {
    const [word, arg] = e.args.trim().toLowerCase().split(/\s+/)
    if (word === 'lang') {
      if (!isLang(arg)) return { text: (await dictNow($)).langUsage }
      await setLang($, arg)
      return { text: DICTS[arg].langSet }
    }
    const d = await dictNow($)
    if (word === 'theme') {
      if (!isTheme(arg)) return { text: d.theme.usage }
      await pickTheme($, arg)
      return { text: d.theme.set.replace('{s}', d.theme.names[arg]) }
    }
    const SWITCH = { sound: 'isSoundOn', mascot: 'isMascotOn', notify: 'isNotifyOn' } as const
    if (word === 'sound' || word === 'mascot' || word === 'notify') {
      if (arg !== 'on' && arg !== 'off') return { text: d.fx.usage }
      await turnSwitch($, SWITCH[word], arg === 'on')
      return { text: d.fx[`${word}${arg === 'on' ? 'On' : 'Off'}`] }
    }
    if (word === 'tips') {
      if (arg !== 'reset') return { text: d.fx.usage }
      await restoreTips($)
      return { text: d.tips.restored }
    }
    if (word === 'order') {
      if (arg !== 'reset') return { text: d.fx.usage }
      await resetOrder($)
      return { text: d.order.resetDone }
    }
    if (word === 'demo') {
      void rehearse($).catch(() => undefined)
      return { text: d.fx.demo }
    }
    if (word) return { text: d.fx.usage }
    await togglePane($)
    return { text: (await read($, isPaneWanted)) ? d.paneShown : d.paneHidden }
  })

  // Bookkeeping hooks never stand in an event's way: if one fails, its `.catch` lets the event
  // go on (or keeps what `next` already settled to).

  // Closing the pane with its own close mark counts as hiding it.
  on('ui.close', async ($, e, next) => {
    const ran = await next(e)
    if (e.id === PANE) setDock($, 0)
    if (e.id === PANE && e.origin.kind === 'person') {
      await update($, isPaneWanted, () => false)
      await $.store.set('isPaneWanted', false)
    }
    return ran
  }).catch(($, e, next) => next(e))

  // A one-row band above the prompt: the session's cost and a button that shows or hides the pane.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey !== isSurveyUp) {
      isSurveyUp = e.props.hasSurvey
      $.ui.invalidate('ui.render')
    }
    if (e.props.hasSurvey) return next(e)
    const { Box, Button, Text } = $.ui.resolve(e)
    const s = await read($, stats)
    const isOpen = await read($, isPaneWanted)
    const d = await dictNow($)
    const ctx = s.ctxPercent === undefined ? '' : ` · ${d.context} ${s.ctxPercent}%`
    return (
      <Box flexDirection="row" gap={1}>
        <Button key="toggle" plain onPress={() => togglePane($)}>
          <Text color="claude">💰 {isOpen ? d.hideSpend : d.showSpend}</Text>
        </Button>
        <Text dimColor={s.ctxPercent === undefined || s.ctxPercent < CTX_AT[1]} color={s.ctxPercent === undefined ? undefined : levelColor(s.ctxPercent)}>
          {money(s.costUsd)}
          {ctx}
        </Text>
      </Box>
    )
  })

  on('skill.prompt', async ($, e, next) => {
    // Bookkeeping never holds up the skill; one write at a time keeps counts whole.
    const run = skillQueue.then(() => countSkill($, e.skill, e.pluginName))
    skillQueue = run.catch(() => undefined)
    return next(e)
  })

  on('session.measure', async ($, e, next) => {
    await measure($, e)
    return next(e)
  })

  on('prompt.submit', async ($, e, next) => {
    // Bookkeeping never holds up the prompt.
    void update($, stats, s => ({ ...s, prompts: s.prompts + 1, turnStartUsd: s.costUsd })).catch(() => undefined)
    crewPrompt($)
    return next(e)
  }).catch(($, e, next) => next(e))

  on('tool.call', async ($, e, next) => {
    // Bookkeeping never holds up the tool call.
    void update($, stats, s => ({
      ...s,
      toolCalls: s.toolCalls + 1,
      tools: { ...s.tools, [e.tool]: (s.tools[e.tool] ?? 0) + 1 },
    }))
      .then(() => bump($, { toolCalls: 1 }))
      .catch(() => undefined)
    earn($, XP.tool)
    void noteTipTool($, e.tool, (e as { agentId?: string }).agentId).catch(() => undefined)
    const t = crewTool($, e as unknown as Record<string, unknown> & { agentId?: string })
    const ran = await next(e)
    crewToolDone($, t)
    if (!ran.deny) crewAnswered($, e as unknown as Record<string, unknown>, ran.result)
    return ran
  }).catch(($, e, next) => next(e))

  // The desktop app's note that a session started from this one ended a turn. Only rows the
  // model did not write or read back from a tool: a quote of that note must bring no one back.
  on('session.append', async ($, e, next) => {
    const isQuote = e.door === 'response' || e.door === 'tool-result' || e.door === 'tool-message'
    if (!e.agentId && !isQuote) crewRow($, e.message.content)
    return next(e)
  }).catch(($, e, next) => next(e))

  on('agent.spawn', async ($, e, next) => {
    const ran = await next(e)
    crewWake($)
    return ran
  }).catch(($, e, next) => next(e))

  // A /clear, a resume, a branch or a rewind binds another session, and no session.start fires
  // for it: its figures start from nothing, so they are loaded again, the totals with them.
  on('session.load', async ($, e, next) => {
    const ran = await next(e)
    if (!ran.skip) await resetTipCounts($).catch(() => undefined)
    if (!ran.skip) await bindSession($).catch(() => undefined)
    if (!ran.skip) void loadCatalog($).catch(() => undefined)
    if (!ran.skip) void loadHere($).catch(() => undefined)
    return ran
  }).catch(($, e, next) => next(e))

  // The main loop's turn: the stop button shows while it runs.
  on('turn.start', async ($, e, next) => {
    if (e.agentId === undefined) await noteTurnStart($, e.turnId).catch(() => undefined)
    if (e.agentId === undefined) await noteTipTurnStart($).catch(() => undefined)
    return next(e)
  }).catch(($, e, next) => next(e))

  on('turn.complete', async ($, e, next) => {
    const ran = await next(e)
    // A compaction asked for during the turn runs now; never holds up the turn's end.
    if (!e.agentId) void dictNow($).then(d => noteTurnDone($, d)).catch(() => undefined)
    await crewTurnDone($, e.agentId).catch(() => undefined)
    const u = e.usage
    const isMain = !e.agentId
    await update($, stats, s => ({
      ...s,
      turns: s.turns + (isMain ? 1 : 0),
      turnMs: s.turnMs + (isMain ? e.durationMs : 0),
      tokens: u
        ? {
            input: s.tokens.input + u.input_tokens,
            output: s.tokens.output + u.output_tokens,
            cacheRead: s.tokens.cacheRead + u.cache_read_input_tokens,
            cacheWrite: s.tokens.cacheWrite + u.cache_creation_input_tokens,
          }
        : s.tokens,
    }))
    await bump($, { turns: isMain ? 1 : 0, outputTokens: u?.output_tokens ?? 0 })
    if (isMain) earn($, XP.turn)
    if (isMain) {
      const fresh = await $.session.usage()
      await measure($, fresh)
      await update($, stats, s => ({ ...s, lastTurnUsd: Math.max(0, s.costUsd - s.turnStartUsd) }))
      await checkTurnCost($, await read($, stats)).catch(() => undefined)
      refreshFable($)
      const model = await $.session.model().catch(() => undefined)
      await noteTipTurnDone($, (await read($, stats)).ctxPercent, model).catch(() => undefined)
    }
    return ran
  })

  // The mascot floats above the prompt's right end, a Client playing its own frames.
  on('ui.render', { component: 'BesidePrompt' }, async ($, e, next) => {
    const p = await readPrefs($)
    const room = e.props as { floatRows?: number; floatColumns?: number; isWorking?: boolean }
    const els = $.ui.resolve(e)
    // On the terminal a docked pane covers the right of what is above the prompt, wider than a
    // float may reach: the mascot waits until the pane is hidden.
    const isCovered = (e.surface === 'terminal' && dockCols > 0) || isSurveyUp
    if (!p.isMascotOn || isCovered || !('Client' in els) || (room.floatRows ?? 0) < MASCOT_H / 2 || (room.floatColumns ?? 0) < MASCOT_W + 2) return next(e)
    const { Box, Client } = els
    const a = await readAlerts($)
    const now = await $.clock.now().catch(() => 0)
    const isCheering = playing(a, now).some(ev => ev.kind === 'promote' || ev.kind === 'chapter' || ev.kind === 'restore' || (ev.kind === 'levelUp' && ev.hero === 'main'))
    const mood = moodOf({ isWorking: room.isWorking === true, level: a.ctx, isCheering })
    const theme = await readTheme($)
    const chapter = chapterIndex((await readXp($))[theme])
    return (
      <Box position="absolute" anchor="above" right={1} width={MASCOT_W} height={MASCOT_H / 2}>
        <Client key="mascot" module="./mascot.tsx" props={{ mood, level: a.ctx, theme, chapter }} width={MASCOT_W} height={MASCOT_H / 2} />
      </Box>
    )
  }).catch(($, e, next) => next(e))

  // The terminal scrolls a Box of its own; the other surfaces scroll the whole tree, so there
  // the crew floats over it, moved to the window's bottom at each scroll. A Claude Code that
  // refuses the terminal's scrolling Box (this build does) floats the crew there too; on the
  // other surfaces a refused tree gets the older layout.
  on('ui.render', { component: 'Pane', requestId: PANE }, ($, e) =>
    drawPane($, e, e.surface === 'terminal' ? 'scroll' : 'float'),
  ).catch(($, e) => drawPane($, e, e.surface === 'terminal' ? 'float' : 'flow'))
}

/**
 * How the pane keeps the crew at its bottom:
 * - `scroll`: the stats scroll in a Box of their own, the crew under them stays put (terminal);
 * - `float`: the whole tree scrolls, the crew floats over it at the window's bottom (desktop);
 * - `flow`: the whole tree scrolls, a spacer pushes the crew down while there is room.
 */
type Layout = 'scroll' | 'float' | 'flow'

async function drawPane($: EngineInterface, e: RenderInput, layout: Layout) {
  const { Box, Button, Text, Svg, Link, Card, Hero, Meter, Ring, Row, isTerminal } = kit($, e)
  const s = await read($, stats)
  const a = await readAlerts($)
  const act = await readActions($)
  const p = await readPrefs($)
  const now = await $.clock.now().catch(() => s.now)
  const isDrawn = !isTerminal && Svg !== undefined
  const spoken = asLang(await read($, lang))
  const theme = await readTheme($)
  const xp = (await readXp($))[theme]
  const chapterAt = chapterIndex(xp)
  const chapter = chapterOf(theme, spoken, chapterAt)
  const d = wordsOf(spoken, theme, chapterAt)
  const u = d.unit
  const cols = Math.max(20, (e.props as { bodyColumns?: number }).bodyColumns ?? e.viewport?.columns ?? 32)
  const placement = (e.props as { placement?: string }).placement
  if (e.surface === 'terminal') setDock($, placement === 'dock' ? cols + 1 : 0)
  // Inside a card: its frame and padding take four columns.
  const inner = cols - 4
  const barW = Math.max(6, Math.min(24, inner - (isTerminal ? 6 : 0)))

  const scroll = (e.props as { scroll?: { offset?: number; bodyRows?: number } }).scroll
  const bodyRows = scroll?.bodyRows ?? 0
  const isPinned = layout !== 'flow' && bodyRows > 0
  // A pinned crew keeps to half the pane at most, so the stats keep room to show.
  const crew = await renderCrew($, e, d, theme, chapter, cols, false, isPinned ? Math.floor(bodyRows / 2) : undefined)
  const skills = Object.entries(await read($, skillsUsed)).sort((a, b) => b[1].n - a[1].n)
  const topSkill = skills[0]
  const topTools = Object.entries(s.tools)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
  const elapsed = s.startedAt > 0 && s.now > 0 ? s.now - s.startedAt : 0
  const ctxColor = s.ctxPercent === undefined ? 'inactive' : levelColor(s.ctxPercent)
  const Pair = ({ a, b }: { a: [string, string]; b: [string, string] }) =>
    isDrawn ? (
      <Row k={`${a[0]} · ${b[0]}`} v={`${a[1]} · ${b[1]}`} />
    ) : (
    <Box flexDirection="row">
      <Box width="50%" flexDirection="column" paddingRight={1}>
        <Row k={a[0]} v={a[1]} />
      </Box>
      <Box width="50%" flexDirection="column" paddingLeft={1}>
        <Row k={b[0]} v={b[1]} />
      </Box>
    </Box>
    )

  // A card folded by a press on its title stays folded in the sessions after.
  const folded = await readFolded($)
  const foldOf = (id: CardId): Fold => ({
    id,
    isFolded: folded[id] === true,
    label: folded[id] ? d.fold.expand : d.fold.collapse,
    onToggle: () => void toggleFold($, id).catch(() => undefined),
  })

  // The cards in the order the person set; while "⇅ Order" is on, ↑ ↓ on each title move it.
  const ord = await readOrder($)
  const shownCards = ord.cards.filter(id => id !== 'limits' || s.rateLimits.length > 0)
  const asideOf = (id: CardId, title: string, own?: RenderChildren): RenderChildren | undefined => {
    if (!ord.isEditing) return folded[id] ? undefined : own
    const k = shownCards.indexOf(id)
    return (
      <>
        {k > 0 ? (
          <Button key={`order-up-${id}`} label={`${d.order.up}: ${title}`} plain onPress={() => void moveCard($, id, -1, shownCards).catch(() => undefined)}>
            <Text color="claude">↑</Text>
          </Button>
        ) : null}
        {k < shownCards.length - 1 ? (
          <Button key={`order-down-${id}`} label={`${d.order.down}: ${title}`} plain onPress={() => void moveCard($, id, 1, shownCards).catch(() => undefined)}>
            <Text color="claude">↓</Text>
          </Button>
        ) : null}
      </>
    )
  }

  const fill = (text: string, vars: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (all, k: string) => (k in vars ? String(vars[k]) : all))

  // The update button, left of the languages: only while a newer version is published.
  const upd = await readUpdate($).catch(() => undefined)
  const updateBox =
    !upd || !isNewer(upd.remote, upd.local) ? null : (
      <Box flexDirection="column" flexGrow={1} flexShrink={1}>
        {upd.state === 'idle' ? (
          <Button key="update" label={fill(d.update.button, { v: upd.remote ?? '' })} plain onPress={() => runUpdate($)}>
            <Text color={isTerminal ? 'claude' : APPLE.blue} weight={isTerminal ? 'bold' : 'semibold'} wrap="truncate-end">
              {fill(d.update.button, { v: upd.remote ?? '' })}
            </Text>
          </Button>
        ) : upd.state === 'running' ? (
          <Text dimColor wrap="truncate-end">
            {d.update.running}
          </Text>
        ) : upd.state === 'done' ? (
          <>
            <Text color={isTerminal ? 'success' : APPLE.green} weight={isTerminal ? 'bold' : 'semibold'} wrap="truncate-end">
              {fill(d.update.done, { v: upd.installed ?? upd.remote ?? '' })}
            </Text>
            <Text dimColor size="footnote">
              {d.update.restart}
            </Text>
          </>
        ) : (
          <>
            <Button key="update" label={d.update.retry} plain onPress={() => runUpdate($)}>
              <Text color={isTerminal ? 'error' : APPLE.red} weight={isTerminal ? 'bold' : 'semibold'} wrap="truncate-end">
                {d.update.failed}
              </Text>
            </Button>
            <Text dimColor size="footnote" wrap="truncate-end">
              {upd.error ?? ''}
            </Text>
            <Text dimColor size="footnote">
              {fill(d.update.byHand, { cmd: `claude plugin update ${PLUGIN_ID}` })}
            </Text>
          </>
        )}
      </Box>
    )

  // The language control: the one spoken now stands out, the others are a press away.
  const langPlain = LANGS.map(l => (
    <Button key={`lang-${l}`} label={DICTS[l].name} plain onPress={() => setLang($, l)}>
      <Text color={l === spoken ? 'claude' : undefined} weight={l === spoken ? 'bold' : 'regular'} dimColor={l !== spoken}>
        {l.toUpperCase()}
      </Text>
    </Button>
  ))
  // Off the terminal, a segmented control: a gray track, the language spoken now on a lighter segment.
  const langButtons = isTerminal
    ? langPlain
    : [
        <Box flexDirection="row" borderStyle="round" borderColor={SURFACE.segment} backgroundColor={SURFACE.segment}>
          {LANGS.map(l => (
            <Box paddingX={1} backgroundColor={l === spoken ? SURFACE.selected : undefined}>
              <Button key={`lang-${l}`} label={DICTS[l].name} plain onPress={() => setLang($, l)}>
                <Text weight={l === spoken ? 'semibold' : 'regular'} dimColor={l !== spoken} size="footnote">
                  {l.toUpperCase()}
                </Text>
              </Button>
            </Box>
          ))}
        </Box>,
      ]
  const langs =
    updateBox === null ? (
      <Box flexDirection="row" justifyContent="flex-end" gap={1}>
        {langButtons}
      </Box>
    ) : (
      <Box flexDirection="row" justifyContent="space-between" alignItems="flex-start" gap={1}>
        {updateBox}
        <Box flexDirection="row" flexShrink={0} gap={1}>
          {langButtons}
        </Box>
      </Box>
    )

  // The alarm banner: the context at warn and up, else the worst rate limit there.
  const worstLimit = s.rateLimits
    .map(r => ({ r, level: a.limits[r.kind] ?? levelOf(r.percentUsed, LIMIT_AT) }))
    .sort((x, y) => levelRank(y.level) - levelRank(x.level))[0]
  const ctxAlarm = s.ctxPercent !== undefined && levelRank(a.ctx) >= 2
  const limitAlarm = worstLimit && levelRank(worstLimit.level) >= 2 ? worstLimit : undefined
  const bannerLevel: Level | undefined = ctxAlarm ? a.ctx : limitAlarm?.level
  const banner =
    bannerLevel === undefined ? null : (
      <Box
        flexDirection="row"
        gap={1}
        alignItems="center"
        borderStyle="round"
        borderColor={isTerminal ? 'error' : 'rgba(255, 69, 58, 0.35)'}
        backgroundColor={isTerminal ? undefined : bannerLevel === 'critical' ? 'rgba(255, 69, 58, 0.18)' : 'rgba(255, 69, 58, 0.10)'}
        paddingX={1}
      >
        {isDrawn && Svg ? (
          <Box flexShrink={0} width={4} height={2} justifyContent="center" alignItems="center">
            <Svg source={runeSvg(bannerLevel)} alt="⚠" width={28} height={28} isInteractive />
          </Box>
        ) : (
          <Text color="error">⚠</Text>
        )}
        <Box flexDirection="column" flexGrow={1} flexShrink={1}>
          <Text weight={isTerminal ? 'bold' : 'semibold'} color={isTerminal ? 'error' : APPLE.red} wrap="truncate-end">
            {ctxAlarm
              ? fill(a.ctx === 'critical' ? d.fx.bannerCtxCritical : d.fx.bannerCtxWarn, { n: s.ctxPercent ?? 0 })
              : fill(d.fx.bannerLimit, { w: limitName(d, limitAlarm?.r.kind ?? ''), n: limitAlarm?.r.percentUsed ?? 0 })}
          </Text>
          <Text dimColor size="footnote">
            {ctxAlarm
              ? a.ctx === 'critical'
                ? d.fx.hintCtxCritical
                : d.fx.hintCtxWarn
              : fill(d.fx.hintLimit, { at: resetWhen(limitAlarm?.r.resetsAt) || '—' })}
          </Text>
        </Box>
        {ctxAlarm ? (
          <Box flexShrink={0}>
            <Button key="compact" label={d.fx.compact} onPress={() => void compactNow($, d).catch(() => undefined)} />
          </Box>
        ) : null}
      </Box>
    )

  // The context: an activity ring by the big figure, its arc the share used; a bar on the terminal.
  const restoring = playing(a, now, 'restore')[0]
  const ctxFigure =
    s.ctxPercent === undefined ? null : isDrawn ? (
      <Box flexDirection="row" gap={1} alignItems="center">
        <Ring
          source={ringSvg(s.ctxPercent, restoring?.from !== undefined ? { from: restoring.from } : {})}
          alt={`${s.ctxPercent}%`}
          cells={7}
        />
        <Box flexDirection="column" flexGrow={1} flexShrink={1}>
          <Text size="title" weight="semibold" tabular>
            {`${s.ctxPercent}%`}
          </Text>
          <Text dimColor size="footnote" tabular wrap="truncate-end">
            {`${tok(s.ctxTokens ?? 0)} / ${tok(s.ctxWindow)}`}
          </Text>
        </Box>
      </Box>
    ) : (
      <>
        <Hero value={`${s.ctxPercent}%`} label={`${tok(s.ctxTokens ?? 0)} / ${tok(s.ctxWindow)}`} color={ctxColor} />
        <Meter percent={s.ctxPercent} width={barW} />
      </>
    )

  // The prompt cache: a flame, embers in its last minute, frost once cold.
  const cache = s.cacheWarm === undefined ? 'none' : cacheStateOf(s, now)
  const isFreezing = playing(a, now, 'freeze').length > 0
  const cacheWords =
    cache === 'warm' ? `${d.ctx.warm}${s.cacheTtl ? ` (${s.cacheTtl})` : ''}` : cache === 'fading' ? d.fx.fading : d.ctx.cold
  const cacheColor = isTerminal
    ? cache === 'warm' ? 'warning' : cache === 'fading' ? 'error' : 'inactive'
    : cache === 'warm' ? APPLE.orange : cache === 'fading' ? APPLE.red : APPLE.blue
  const cacheRow =
    cache === 'none' ? null : isDrawn && Svg ? (
      <Box flexDirection="row" justifyContent="space-between">
        <Text dimColor wrap="truncate-end">
          {d.ctx.cache}
        </Text>
        <Box flexDirection="row" gap={1} flexShrink={0} alignItems="center">
          <Box width={2} height={1} justifyContent="center" alignItems="center">
            <Svg source={cacheSvg(cache, isFreezing)} alt={cacheWords} width={16} height={16} isInteractive />
          </Box>
          <Text tabular color={cacheColor}>
            {cacheWords}
          </Text>
        </Box>
      </Box>
    ) : (
      <Row k={d.ctx.cache} v={`${cache === 'warm' ? '🔥' : cache === 'fading' ? '🪵' : '🧊'} ${cacheWords}`} color={cacheColor} />
    )

  // What the person can do about the context: compact (now, or after the turn), compact with the
  // prompt box's draft as the focus, stop the running turn, start a new conversation.
  const actionsRow = (
    <Box flexDirection="row" gap={1} flexWrap="wrap">
      <Button key="act-compact" label={d.act.compact} variant={levelRank(a.ctx) >= 2 ? 'primary' : undefined} onPress={() => void compactNow($, d).catch(() => undefined)} />
      <Button key="act-compact-focus" label={d.act.compactFocus} onPress={() => void compactWithFocus($, d).catch(() => undefined)} />
      {act.turnId !== undefined ? <Button key="act-stop" label={d.act.stop} onPress={() => void stopTurn($).catch(() => undefined)} /> : null}
      <Button
        key="act-clear"
        label={act.isClearArmed ? d.act.clearConfirm : d.act.clear}
        variant={act.isClearArmed ? 'primary' : undefined}
        dimColor={!act.isClearArmed}
        onPress={() => void pressClear($, d).catch(() => undefined)}
      />
    </Box>
  )

  // The alarms' switches: sound, the mascot, the notifications; dim when off.
  const SWITCHES = [
    ['isSoundOn', d.act.sound],
    ['isMascotOn', d.act.mascot],
    ['isNotifyOn', d.act.notify],
  ] as const
  const switchesRow = (
    <Box flexDirection="row" gap={2} flexWrap="wrap">
      {SWITCHES.map(([key, label]) => (
        <Button key={`switch-${key}`} label={label} plain dimColor={!p[key]} onPress={() => void turnSwitch($, key, !p[key]).catch(() => undefined)}>
          <Text dimColor={!p[key]} strikethrough={!p[key]}>
            {label}
          </Text>
        </Button>
      ))}
      <Button key="order-toggle" label={d.order.toggle} plain dimColor={!ord.isEditing} onPress={() => void toggleOrdering($).catch(() => undefined)}>
        <Text color={ord.isEditing ? 'claude' : undefined} dimColor={!ord.isEditing}>
          {d.order.toggle}
        </Text>
      </Button>
      {ord.isEditing && !isDefaultOrder(ord.cards) ? (
        <Button key="order-reset" label={d.order.reset} plain onPress={() => void resetOrder($).catch(() => undefined)}>
          <Text dimColor>{d.order.reset}</Text>
        </Button>
      ) : null}
    </Box>
  )

  // The guild's theme: the one worn now stands out, the others are a press away.
  const themeRow = (
    <Box flexDirection="row" gap={isTerminal ? 2 : 1} flexWrap="wrap" alignItems="center">
      <Text dimColor>{d.theme.label}</Text>
      <Box flexDirection="row" flexWrap="wrap" flexShrink={1} gap={isTerminal ? 2 : 0} {...(isTerminal ? {} : ({ borderStyle: 'round', borderColor: SURFACE.segment, backgroundColor: SURFACE.segment } as const))}>
        {THEMES.map(t => (
          <Box paddingX={isTerminal ? 0 : 1} backgroundColor={!isTerminal && t === theme ? SURFACE.selected : undefined}>
            <Button key={`theme-${t}`} label={`${d.theme.label}: ${d.theme.names[t]}`} plain onPress={() => void pickTheme($, t).catch(() => undefined)}>
              <Text
                color={isTerminal && t === theme ? 'claude' : undefined}
                weight={t === theme ? (isTerminal ? 'bold' : 'semibold') : 'regular'}
                dimColor={t !== theme}
                size={isTerminal ? undefined : 'footnote'}
              >
                {d.theme.names[t]}
              </Text>
            </Button>
          </Box>
        ))}
      </Box>
    </Box>
  )

  // The theme's chapter, and how far the next one is.
  const nextAt = nextChapterAt(xp)
  const chapterFrom = CHAPTER_FROM[chapterAt] ?? 0
  const chapterRow = (
    <Box flexDirection="row" gap={1} alignItems="center">
      <Box flexShrink={1}>
        <Text dimColor size={isTerminal ? undefined : 'footnote'} wrap="truncate-end">
          {`${chapter.sign} ${fill(d.chapter.nth, { n: chapterAt + 1 })} · ${chapter.name}`}
        </Text>
      </Box>
      {nextAt === undefined ? null : (
        <Box flexDirection="row" flexShrink={0} gap={1} alignItems="center">
          <Meter percent={((xp - chapterFrom) / (nextAt - chapterFrom)) * 100} width={6} color={isTerminal ? 'claude' : APPLE.purple} />
          <Text dimColor tabular size={isTerminal ? undefined : 'footnote'}>
            {`${xp}/${nextAt}`}
          </Text>
        </Box>
      )}
    </Box>
  )

  // The skills: every one there is, grouped by where it comes from, with what it can do now; a
  // press on ▶ runs it, on its switch turns it off or on in .claude/settings.local.json.
  const cat = await readCatalog($)
  const ws = d.skills
  const used: Record<string, SkillUse> = Object.fromEntries(skills)
  const listed = new Set(cat.skills.map(sk => sk.name))
  const others = skills.filter(([name]) => !listed.has(name))
  const tally = { on: 0, manual: 0, off: 0 }
  for (const sk of cat.skills) tally[sk.state]++
  const DOT = { on: '●', manual: '◐', off: '○' } as const
  const DOT_COLOR = { on: 'success', manual: 'warning', off: 'inactive' } as const
  const nameW = Math.max(6, inner - 16)
  const groupHead = (id: string, title: string, n: number) => {
    const isOpen = isGroupOpen(cat, id)
    return (
      <Button key={`skill-group-${id}`} label={`${isOpen ? d.fold.collapse : d.fold.expand} ${title}`} plain onPress={() => toggleGroup($, id).catch(() => undefined)}>
        <Text dimColor>{isOpen ? '▾' : '▸'} </Text>
        <Text weight="bold">{title}</Text>
        <Text dimColor>{` ${n}`}</Text>
      </Button>
    )
  }
  const skillRow = (sk: SkillEntry, label: string) => {
    const use = used[sk.name]
    const isOff = sk.state === 'off'
    return (
      <Box flexDirection="row" justifyContent="space-between" gap={1}>
        <Box flexDirection="row" flexShrink={1} gap={1}>
          <Text color={DOT_COLOR[sk.state]}>{DOT[sk.state]}</Text>
          <Text wrap="truncate-end" dimColor={isOff} strikethrough={isOff}>
            {label}
          </Text>
        </Box>
        <Box flexDirection="row" flexShrink={0} gap={1}>
          {use ? (
            <Text tabular dimColor>
              {`${use.n} / ${use.total}`}
            </Text>
          ) : null}
          {isOff ? null : (
            <Button key={`skill-run-${sk.name}`} label={`${ws.run} /${sk.name}`} plain onPress={() => runSkill($, sk.name, d).catch(() => undefined)}>
              <Text color="claude">▶</Text>
            </Button>
          )}
          <Button
            key={`skill-toggle-${sk.name}`}
            label={`${isOff ? ws.turnOn : ws.turnOff} ${sk.name}`}
            plain
            dimColor={!sk.canToggle}
            onPress={() => setSkillOn($, sk, isOff, d).catch(() => undefined)}
          >
            <Text color={isOff ? undefined : 'success'} dimColor={isOff || !sk.canToggle}>
              {isOff ? ws.off : ws.on}
            </Text>
          </Button>
        </Box>
      </Box>
    )
  }
  const groupOf = (g: SkillScope) => {
    const list = cat.skills.filter(sk => sk.scope === g)
    if (list.length === 0) return null
    const isOpen = isGroupOpen(cat, g)
    if (!isOpen || g !== 'plugin')
      return (
        <Box flexDirection="column">
          {groupHead(g, ws.groups[g], list.length)}
          {isOpen ? list.map(sk => skillRow(sk, short(sk.name, nameW))) : null}
        </Box>
      )
    // The plugins' skills, a group of their own for each plugin.
    const plugins = [...new Set(list.map(sk => sk.plugin ?? ''))].sort()
    return (
      <Box flexDirection="column">
        {groupHead(g, ws.groups[g], list.length)}
        {plugins.map(pl => {
          const mine = list.filter(sk => (sk.plugin ?? '') === pl)
          const id = `plugin:${pl}`
          return (
            <Box flexDirection="column" paddingLeft={1}>
              {groupHead(id, pl, mine.length)}
              {isGroupOpen(cat, id) ? mine.map(sk => skillRow(sk, short(sk.name.startsWith(`${pl}:`) ? sk.name.slice(pl.length + 1) : sk.name, nameW - 1))) : null}
            </Box>
          )
        })}
      </Box>
    )
  }
  // 🔍: plugins of the known marketplaces that fit this project, picked by Haiku; + installs one
  // for this project alone, /reload-plugins brings its skills in.
  const fnd = await readFinder($)
  const wf = ws.find
  const findButton = (label: string) =>
    fnd.state === 'running' ? (
      <Text dimColor wrap="truncate-end">{`🔍 ${wf.searching}`}</Text>
    ) : (
      <Button key="skills-find" label={wf.button} plain onPress={() => findForProject($, d).catch(() => undefined)}>
        <Text color="claude" wrap="truncate-end">{`🔍 ${label}`}</Text>
      </Button>
    )
  const pickRow = (p: FinderPick) => {
    const isInstalled = fnd.installed.includes(p.id)
    const isInstalling = fnd.installing === p.id
    const where = p.marketplace === 'claude-plugins-official' ? '' : `@${p.marketplace}`
    return (
      <Box flexDirection="column">
        <Box flexDirection="row" justifyContent="space-between" gap={1}>
          <Box flexDirection="row" flexShrink={1}>
            <Text color={isInstalled ? 'success' : 'claude'}>{isInstalled ? '✓ ' : '◇ '}</Text>
            <Text wrap="truncate-end">{short(p.name, nameW)}</Text>
            {where ? (
              <Text dimColor wrap="truncate-end">
                {where}
              </Text>
            ) : null}
          </Box>
          <Box flexDirection="row" flexShrink={0}>
            {isInstalled ? null : isInstalling ? (
              <Text dimColor>{wf.installing}</Text>
            ) : (
              <Button key={`finder-install-${p.id}`} label={`${wf.install}: ${p.id}`} plain dimColor={fnd.installing !== undefined} onPress={() => installPick($, p, d).catch(() => undefined)}>
                <Text color="claude">+</Text>
              </Button>
            )}
          </Box>
        </Box>
        {p.why ? (
          <Box paddingLeft={2}>
            <Text dimColor size="caption">
              {p.why}
            </Text>
          </Box>
        ) : null}
      </Box>
    )
  }
  const finderPart =
    fnd.state === 'idle' || (fnd.state === 'running' && fnd.picks.length === 0 && fnd.error === undefined) ? (
      <Box flexDirection="column">
        {findButton(wf.button)}
        {fnd.state === 'idle' ? (
          <Text dimColor size="caption">
            {wf.hint}
          </Text>
        ) : null}
      </Box>
    ) : (
      <Box flexDirection="column">
        {groupHead('finder', wf.group, fnd.picks.length)}
        {isGroupOpen(cat, 'finder') ? (
          <Box flexDirection="column">
            {fnd.stack.length > 0 ? (
              <Text dimColor size="caption">
                {`${wf.stack}: ${fnd.stack.join(' · ')}`}
              </Text>
            ) : null}
            {fnd.state === 'failed' && fnd.error ? <Text color="warning">{wf.failed.replace('{e}', fnd.error)}</Text> : null}
            {fnd.state === 'done' && fnd.picks.length === 0 ? <Text dimColor>{wf.empty}</Text> : null}
            {fnd.picks.map(pickRow)}
            {fnd.needsReload ? (
              <Button key="finder-reload" label={wf.reload} plain onPress={() => reloadPlugins($, d).catch(() => undefined)}>
                <Text color="success">{`⟳ ${wf.reload}`}</Text>
              </Button>
            ) : null}
            {findButton(wf.again)}
          </Box>
        ) : null}
      </Box>
    )
  // The third-party packs, picked by hand: a rating, GitHub stars, how often each is worth
  // reaching for and how often you ran it; + installs it for this project alone.
  const cur = await readCurated($)
  const wc = ws.curated
  const here = hereOf(cur)
  const allTime = ((await $.store.get(SKILLS_KEY).catch(() => undefined)) ?? {}) as Record<string, number>
  const starsAsOf = STARS_AS_OF.split('-').reverse().join('.')
  const packRow = (pk: CuratedPack) => {
    const isHad = cur.installed.includes(pk.id) || isInstalled(pk, here, cat.skills)
    const isInstalling = cur.installing === pk.id
    const runs = usesOf(pk, here, used, allTime)
    const command = pk.install.kind === 'command' && cur.shown.includes(pk.id) ? pk.install.command : undefined
    const about = `${wc.freq[pk.freq]} · ${wc.packs[pk.id]}`
    return (
      <Box flexDirection="column">
        <Box flexDirection="row" justifyContent="space-between" gap={1}>
          <Box flexDirection="row" flexShrink={1}>
            <Text color={isHad ? 'success' : 'claude'}>{isHad ? '✓ ' : '◇ '}</Text>
            <Text wrap="truncate-end">{short(pk.title, Math.max(6, nameW - 14))}</Text>
          </Box>
          <Box flexDirection="row" flexShrink={0} gap={1}>
            <Text color="warning">{ratingText(pk.rating)}</Text>
            <Text tabular dimColor>
              {tok(pk.stars)}
            </Text>
            {runs.total > 0 ? (
              <Text tabular dimColor>
                {`${runs.n} / ${runs.total}`}
              </Text>
            ) : null}
            {isHad ? null : isInstalling ? (
              <Text dimColor>{wc.adding}</Text>
            ) : (
              <Button key={`curated-install-${pk.id}`} label={`${wc.add}: ${pk.title}`} plain dimColor={cur.installing !== undefined} onPress={() => installPack($, pk, d).catch(() => undefined)}>
                <Text color="claude">+</Text>
              </Button>
            )}
          </Box>
        </Box>
        <Box paddingLeft={2}>
          <Text dimColor size="caption">
            {about}
            {'  '}
            {Link ? <Link href={repoUrl(pk)} label={wc.github} /> : null}
          </Text>
        </Box>
        {command ? (
          <Box paddingLeft={2}>
            <Text size="caption">{`$ ${command}`}</Text>
          </Box>
        ) : null}
      </Box>
    )
  }
  const curatedPart = (
    <Box flexDirection="column">
      {groupHead('curated', wc.group, sortedPacks().length)}
      {isGroupOpen(cat, 'curated') ? (
        <Box flexDirection="column">
          <Text dimColor size="caption">
            {wc.legend.replace('{d}', starsAsOf)}
          </Text>
          {sortedPacks().map(packRow)}
          {cur.needsReload ? (
            <Button key="curated-reload" label={ws.find.reload} plain onPress={() => reloadPacks($, d).catch(() => undefined)}>
              <Text color="success">{`⟳ ${ws.find.reload}`}</Text>
            </Button>
          ) : null}
          {Link ? (
            <Text dimColor size="caption">
              {`${wc.more} `}
              {MORE.flatMap((m, i) => (i > 0 ? [' · ', <Link href={m.href} label={m.label} />] : [<Link href={m.href} label={m.label} />]))}
            </Text>
          ) : (
            <Text dimColor size="caption">{`${wc.more} ${MORE.map(m => m.href).join(' · ')}`}</Text>
          )}
        </Box>
      ) : null}
    </Box>
  )
  const skillsBody = (
    <Box flexDirection="column">
      <Box flexDirection="row" justifyContent="space-between" gap={1}>
        <Text dimColor size="caption" wrap="truncate-end">
          <Text color="success">●</Text>
          {` ${ws.legend.on}  `}
          <Text color="warning">◐</Text>
          {` ${ws.legend.manual}  `}
          <Text>○</Text>
          {` ${ws.legend.off}`}
        </Text>
        <Button key="skills-refresh" label={ws.refresh} plain onPress={() => void Promise.all([loadCatalog($), loadHere($)]).catch(() => undefined)}>
          <Text color="claude">↻</Text>
        </Button>
      </Box>
      {skills.length > 0 ? (
        <Text dimColor size="caption">
          {`n / N: ${ws.header}`}
        </Text>
      ) : (
        <Text dimColor>{ws.none}</Text>
      )}
      {finderPart}
      {curatedPart}
      {cat.isLoaded && cat.skills.length === 0 ? <Text dimColor>{ws.empty}</Text> : null}
      {GROUPS.map(groupOf)}
      {others.length > 0 ? (
        <Box flexDirection="column">
          {groupHead('other', ws.groups.other, others.length)}
          {isGroupOpen(cat, 'other') ? others.map(([name, use]) => <Row k={`  › ${short(name, inner - 12)}`} v={`${use.n} / ${use.total}`} />) : null}
        </Box>
      ) : null}
    </Box>
  )

  // The tips: what to do about what the figures show, with the docs page and the Academy lesson
  // each comes from. One at a time: ‹ › in the title turn through all of them; ✕ puts one away for good.
  const tipState = await readTips($)
  const sit: Situation = { stats: s, now, tips: tipState, skillsKnown: cat.skills.length, skillsUsed: skills.length }
  const shown = pickTip(sit)
  const isLearning = shown !== undefined && LEARN.some(t => t.id === shown.tip.id)
  /** A window's share as the card words it: what is used, but for Fable's week what is left of it. */
  const shareOf = (l: Stats['rateLimits'][number]) => (l.kind === FABLE_KIND ? `${d.limits.left} ${leftOf(l)}%` : `${l.percentUsed}%`)
  const worstPct = [...s.rateLimits].sort((x, y) => y.percentUsed - x.percentUsed)[0]
  const tipN: Partial<Record<TipId, number>> = {
    heavyStart: tipState.baseCtx ?? 0,
    manyEdits: tipState.lastEdits ?? 0,
    manyReads: tipState.reads,
    mcpHeavy: tipState.mcp,
    limitHalf: worstPct?.percentUsed ?? 0,
  }
  const tipText = (id: TipId, text: string) =>
    fill(text, { n: tipN[id] ?? s.ctxPercent ?? 0, w: limitName(d, worstPct?.kind ?? ''), usd: money(s.lastTurnUsd ?? 0) })
  const tipLink = (href: string, label: string) =>
    Link ? <Link href={href} label={label} /> : `${label}: ${href}`
  const tipView = (() => {
    if (shown === undefined) return <Text dimColor>{d.tips.none}</Text>
    const { tip } = shown
    const words = d.tips.items[tip.id]
    const title = tipText(tip.id, words.title)
    return (
      <Box flexDirection="column">
        {isLearning ? (
          <Text dimColor size="caption">
            {`💡 ${d.tips.learn}`}
          </Text>
        ) : null}
        <Box flexDirection="row" justifyContent="space-between" gap={1}>
          <Box flexShrink={1}>
            <Text weight="bold">{title}</Text>
          </Box>
          <Box flexShrink={0}>
            <Button key={`tip-dismiss-${tip.id}`} label={`${d.tips.dismiss}: ${title}`} plain onPress={() => void dismissTip($, tip.id).catch(() => undefined)}>
              <Text dimColor>✕</Text>
            </Button>
          </Box>
        </Box>
        <Text dimColor>{tipText(tip.id, words.body)}</Text>
        {tip.doc || tip.lesson ? (
          <Text size="footnote">
            {tip.doc ? tipLink(tip.doc, d.tips.doc) : null}
            {tip.doc && tip.lesson ? '   ' : null}
            {tip.lesson ? tipLink(tip.lesson, d.tips.lesson) : null}
          </Text>
        ) : null}
      </Box>
    )
  })()
  const tipsBody = (
    <Box flexDirection="column" gap={1}>
      {tipView}
      {tipState.dismissed.length > 0 ? (
        <Box flexDirection="row" justifyContent="flex-end">
          <Button key="tips-restore" label={d.tips.restore} plain onPress={() => void restoreTips($).catch(() => undefined)}>
            <Text dimColor>{`${d.tips.restore} (${tipState.dismissed.length})`}</Text>
          </Button>
        </Box>
      ) : null}
    </Box>
  )
  // ‹ 2/9 › at the title's end, while there is another tip to turn to.
  const tipArrows =
    shown !== undefined && shown.n > 1 ? (
      // One row: ‹ on the left of where the card is in the tips, › on its right.
      <Box flexDirection="row" gap={1} alignItems="center" flexShrink={0}>
        <Button key="tips-prev" label={d.tips.prev} plain onPress={() => void prevTips($).catch(() => undefined)}>
          <Text color={isTerminal ? 'suggestion' : APPLE.blue}>‹</Text>
        </Button>
        <Text dimColor tabular>{`${shown.i + 1}/${shown.n}`}</Text>
        <Button key="tips-next" label={d.tips.next} plain onPress={() => void nextTips($).catch(() => undefined)}>
          <Text color={isTerminal ? 'suggestion' : APPLE.blue}>›</Text>
        </Button>
      </Box>
    ) : undefined

  // A costly request: coins spill over the spend's figure.
  const isSpilling = playing(a, now, 'coins').length > 0

  // The cards, drawn in the order the person set (see shownCards).
  const cards: Record<CardId, RenderChildren> = {
    spend: (
      <Card
        icon="💰"
        tint="green"
        glyph="dollar"
        title={d.spend.title}
        accent="claude"
        fold={foldOf('spend')}
        aside={asideOf('spend', d.spend.title)}
        summary={
          <Text tabular wrap="truncate-end">
            <Text weight="bold" color={isTerminal ? 'success' : undefined}>
              {money(s.costUsd)}
            </Text>
            <Text dimColor>{` · ${d.spend.today.toLowerCase()} ${money(s.today.usd)}`}</Text>
          </Text>
        }
      >
        <Hero value={money(s.costUsd)} label={d.spend.session} color="success" />
        {isSpilling && isDrawn && Svg ? (
          <Box position="absolute" top={0} left={2} width={18} height={4}>
            <Svg source={coinsSvg()} alt="🪙" width={126} height={63} isInteractive />
          </Box>
        ) : null}
        {s.lastTurnUsd !== undefined && <Row k={d.spend.lastRequest} v={money(s.lastTurnUsd)} />}
        {s.turns > 0 && <Row k={d.spend.perTurn} v={money(s.costUsd / s.turns)} />}
        <Row k={d.spend.today} v={money(s.today.usd)} />
      </Card>
    ),
    ctx: (
      <Card
        icon="🧠"
        tint="indigo"
        glyph="gauge"
        title={d.ctx.title}
        accent={ctxColor}
        fold={foldOf('ctx')}
        aside={asideOf('ctx', d.ctx.title)}
        summary={
          s.ctxPercent === undefined ? (
            <Text dimColor>—</Text>
          ) : (
            <Text tabular weight="bold" color={isTerminal ? ctxColor : levelTone(s.ctxPercent)}>
              {`${s.ctxPercent}%${cache === 'none' ? '' : ` · ${cache === 'warm' ? '🔥' : cache === 'fading' ? '🪵' : '🧊'}`}`}
            </Text>
          )
        }
      >
        {s.ctxPercent === undefined ? <Text dimColor>{d.ctx.noData}</Text> : ctxFigure}
        {actionsRow}
        {cacheRow}
        <Text dimColor size="caption">
          {d.ctx.tokens}
        </Text>
        <Pair a={[d.ctx.input, tok(s.tokens.input)]} b={[d.ctx.output, tok(s.tokens.output)]} />
        <Pair a={[d.ctx.cacheRead, tok(s.tokens.cacheRead)]} b={[d.ctx.cacheWrite, tok(s.tokens.cacheWrite)]} />
      </Card>
    ),
    tips: (
      <Card
        icon="💡"
        tint="yellow"
        glyph="bulb"
        title={d.tips.title}
        accent="suggestion"
        fold={foldOf('tips')}
        aside={asideOf('tips', d.tips.title, tipArrows)}
        summary={
          <Text dimColor wrap="truncate-end">
            {shown ? short(tipText(shown.tip.id, d.tips.items[shown.tip.id].title), Math.max(8, inner - 14)) : '—'}
          </Text>
        }
      >
        {tipsBody}
      </Card>
    ),
    limits:
      s.rateLimits.length === 0 ? null : (
        <Card
          icon="⏳"
          tint="orange"
          glyph="hourglass"
          title={d.limits.title}
          accent={levelColor(Math.max(...s.rateLimits.map(r => r.percentUsed)))}
          fold={foldOf('limits')}
          aside={asideOf('limits', d.limits.title)}
          summary={
            <Text tabular wrap="truncate-end">
              {s.rateLimits.map((r, i) => (
                <Text color={isTerminal ? levelColor(r.percentUsed) : levelTone(r.percentUsed)}>{`${i > 0 ? ' · ' : ''}${limitName(d, r.kind)} ${shareOf(r)}`}</Text>
              ))}
            </Text>
          }
        >
          {s.rateLimits.map(r => {
            const tone = isTerminal ? levelColor(r.percentUsed) : levelTone(r.percentUsed)
            // Fable's bar is what is left of its week, in the colour of what is used.
            const filled = r.kind === FABLE_KIND ? leftOf(r) : r.percentUsed
            const when = resetWhen(r.resetsAt)
            // The day and the hour the window resets, on a line of its own: it is too long for the row.
            const resets = when ? (
              <Text dimColor size="footnote" wrap="truncate-end">
                {`${d.limits.resets} ${when}`}
              </Text>
            ) : null
            return (
              <Box flexDirection="column">
                {isTerminal ? (
                  <Row k={limitName(d, r.kind)} v={shareOf(r)} color={tone} />
                ) : (
                  <Row k={limitName(d, r.kind)} v={shareOf(r)} />
                )}
                <Meter percent={filled} width={isTerminal ? barW : Math.max(6, inner)} color={tone} />
                {resets}
              </Box>
            )
          })}
        </Card>
      ),
    activity: (
      <Card
        icon="⚡"
        tint="blue"
        glyph="bolt"
        title={d.activity.title}
        accent="autoAccept"
        fold={foldOf('activity')}
        aside={asideOf('activity', d.activity.title)}
        summary={
          <Text tabular wrap="truncate-end">
            <Text weight="bold">{dur(elapsed, u)}</Text>
            <Text dimColor>{` · 🔧 ${s.toolCalls}`}</Text>
          </Text>
        }
      >
        <Hero value={dur(elapsed, u)} label={d.activity.session} />
        <Row k={d.activity.worked} v={dur(s.turnMs, u)} />
        <Row k={d.activity.messages} v={`${s.prompts} / ${s.turns}`} />
        <Row k={d.activity.toolCalls} v={`${s.toolCalls}`} />
        {topTools.map(([name, n]) => (
          <Row k={`  › ${short(name.replace(/^mcp__.+?__/, ''), inner - 10)}`} v={`${n}`} />
        ))}
      </Card>
    ),
    skills: (
      <Card
        icon="📜"
        tint="purple"
        glyph="sparkles"
        title={d.skills.title}
        accent="merged"
        fold={foldOf('skills')}
        aside={asideOf('skills', d.skills.title)}
        summary={
          <Text tabular dimColor wrap="truncate-end">
            {cat.skills.length > 0 ? <Text color="success">{`● ${tally.on}`}</Text> : null}
            {tally.manual > 0 ? <Text color="warning">{` ◐ ${tally.manual}`}</Text> : null}
            {tally.off > 0 ? <Text>{` ○ ${tally.off}`}</Text> : null}
            {topSkill === undefined
              ? cat.skills.length > 0
                ? ''
                : '—'
              : `${cat.skills.length > 0 ? ' · ' : ''}${short(topSkill[0], Math.max(6, inner - 30))} ${topSkill[1].n}`}
          </Text>
        }
      >
        {skillsBody}
      </Card>
    ),
    allTime: (
      <Card
        icon="🏛"
        tint="gray"
        glyph="chart"
        title={d.allTime.title}
        accent="permission"
        fold={foldOf('allTime')}
        aside={asideOf('allTime', d.allTime.title)}
        summary={
          <Text tabular weight="bold">
            {money(s.all.usd)}
          </Text>
        }
      >
        <Row k={d.allTime.spent} v={money(s.all.usd)} />
        <Row k={d.allTime.sessions} v={`${s.today.sessions} / ${s.all.sessions}`} />
        <Row k={d.allTime.turns} v={`${s.all.turns}`} />
        <Row k={d.allTime.tools} v={`${s.all.toolCalls}`} />
        <Row k={d.allTime.outputTokens} v={tok(s.all.outputTokens)} />
      </Card>
    ),
  }

  const statsTree = (
    <Box flexDirection="column" gap={1}>
      {langs}
      {banner}
      {shownCards.map(id => cards[id])}

      {switchesRow}
      {themeRow}
      {chapterRow}

      <Box flexDirection="row" justifyContent={isTerminal ? 'flex-start' : 'center'}>
        <Text dimColor size="caption">
          {d.estimate}
          {s.hasUnknownPrice ? d.unknownPrice : ''}
        </Text>
      </Box>
    </Box>
  )
  const crewRows = crew.rows + 2 // and the frame
  // The guild's frame: Claude's double line on the terminal, a card like the others elsewhere.
  const crewFrame = isTerminal
    ? ({ borderStyle: 'double', borderColor: 'claude' } as const)
    : ({ borderStyle: 'round', borderColor: SURFACE.edge } as const)
  const crewBox = (
    <Box flexShrink={0} {...crewFrame} backgroundColor={isTerminal ? undefined : SURFACE.card} paddingX={1} flexDirection="column">
      {crew.tree}
    </Box>
  )

  if (layout === 'float' && isPinned) {
    const columns = (e.props as { bodyColumns?: number }).bodyColumns ?? cols
    return (
      <Box flexDirection="column" minHeight={bodyRows}>
        {statsTree}
        {/* Room under the stats, so the floating crew never covers their last rows. */}
        <Box flexShrink={0} height={crewRows} />
        <Box
          position="absolute"
          top={(scroll?.offset ?? 0) + bodyRows - crewRows}
          left={0}
          width={columns}
          height={crewRows}
          // An opaque fill, so the stats scrolled under it don't show through. The theme has no key for
          // the window's own ground ("background" is a teal accent, which the desktop doesn't paint);
          // inverseText is the nearest: black in a dark theme, white in a light one.
          backgroundColor="inverseText"
          {...crewFrame}
          paddingX={1}
          flexDirection="column"
        >
          {crew.tree}
        </Box>
      </Box>
    )
  }
  if (layout === 'scroll') {
    return (
      <Box flexDirection="column">
        <Box overflowY="scroll" flexDirection="column">
          {statsTree}
        </Box>
        {crewBox}
      </Box>
    )
  }
  return (
    <Box flexDirection="column" minHeight={bodyRows}>
      {statsTree}
      {/* Pushes the crew to the bottom of the pane while there is room. */}
      <Box flexGrow={1} minHeight={1} />
      {crewBox}
    </Box>
  )
}
