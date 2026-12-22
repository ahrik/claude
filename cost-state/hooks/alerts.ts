import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'

import type { Alerts, FxEvent, FxKind, FxPrefs, Level, Stats } from '../types'
import { CTX_AT, levelOf, levelRank, LIMIT_AT } from './fx'
import type { Dict } from './i18n'
import { titleIndex } from './lines'
import { readTheme } from './theme'

/**
 * The pane's alarms: how alarming the context and each rate limit are, said once as they climb
 * (a toast at warn; a line on the bar, a notification and a sound at critical) and taken back
 * as they fall; and the one-shot animations the guild and the cards play: a level-up, a fall,
 * a promotion, a theme's new chapter, a costly request, the cache going cold, the mana coming back.
 */


const alerts = atom({ plugin: 'cost-stats', key: 'alerts' } as const, { ctx: 'calm', limits: {}, events: [] } as Alerts, {
  shape: 'alerts-1',
})

const DEFAULT_PREFS: FxPrefs = { isSoundOn: false, isMascotOn: true, isNotifyOn: true }

const prefs = atom({ plugin: 'cost-stats', key: 'prefs' } as const, DEFAULT_PREFS, { shape: 'prefs-1' })

const PREFS_KEY = 'fxPrefs'

/** The person's choices, kept across sessions. */
export async function loadPrefs($: EngineInterface) {
  const kept = (await $.store.get(PREFS_KEY).catch(() => undefined)) as Partial<FxPrefs> | undefined
  const merged = { ...DEFAULT_PREFS, ...(kept && typeof kept === 'object' ? kept : {}) }
  await update($, prefs, () => merged)
}

export async function setPref($: EngineInterface, key: keyof FxPrefs, value: boolean) {
  const next = { ...(await read($, prefs)), [key]: value }
  await update($, prefs, () => next)
  await $.store.set(PREFS_KEY, next)
}

// ---------- one-shots ----------

/** How long each one-shot is drawn, a little past its animation. */
export const FX_MS: Record<FxKind, number> = {
  levelUp: 1800,
  fall: 2600,
  promote: 3000,
  coins: 1800,
  freeze: 1600,
  restore: 2200,
  chapter: 3000,
}

const CUE: Record<FxKind, string> = {
  levelUp: 'levelup',
  fall: 'fall',
  promote: 'fanfare',
  coins: 'coins',
  freeze: 'freeze',
  restore: 'restore',
  chapter: 'chapter',
}

/** The one-shots still playing at `now`, of a kind and for a hero when given. */
export const playing = (a: Alerts, now: number, kind?: FxKind, hero?: string) =>
  a.events.filter(
    ev => now - ev.at < FX_MS[ev.kind] && (kind === undefined || ev.kind === kind) && (hero === undefined || ev.hero === hero),
  )

/** Plays a one-shot: it is drawn for its time, then the drawing goes back to what it was. */
export async function addFx($: EngineInterface, ev: { kind: FxKind; hero?: string; from?: number }) {
  const now = await $.clock.now()
  const event: FxEvent = { ...ev, id: `${ev.kind}:${ev.hero ?? ''}:${now}`, at: now }
  await update($, alerts, a => ({ ...a, events: [...a.events.filter(x => now - x.at < 10_000), event] }))
  // A write once it is over redraws the pane and the mascot without it.
  try {
    $.clock.after(FX_MS[ev.kind] + 50, () => {
      void $.clock
        .now()
        .then(t => update($, alerts, a => ({ ...a, events: a.events.filter(x => t - x.at < FX_MS[x.kind]) })))
        .catch(() => undefined)
    })
  } catch {
    // No timer: the one-shot ends at the next redraw past its time.
  }
  await cue($, CUE[ev.kind])
}

// ---------- sound ----------

const SOUND_GAP_MS = 30_000
let lastSoundAt = -Infinity
let lastUrgency = 0

/** How urgent a cue is: a more urgent one is not held back by a milder one just played. */
const URGENCY: Record<string, number> = { critical: 2, warn: 1 }

/** Plays a cue as the theme worn sounds it: every theme has each of them, `sounds/<theme>/<name>.wav`. */
async function play($: EngineInterface, name: string) {
  const theme = await readTheme($)
  void $.audio.play({ asset: `sounds/${theme}/${name}.wav` }).catch(() => undefined)
}

/**
 * The theme's hello, when sound is on: the answer to a press or a command that picks the theme or
 * turns sound on. It stands outside the 30 s, so it is always heard and never holds an alarm back.
 */
export async function greet($: EngineInterface) {
  if ((await read($, prefs).catch(() => DEFAULT_PREFS)).isSoundOn) await play($, 'hello')
}

/**
 * A short cue, when the person turned sound on: no more than one each 30 s, unless it is more
 * urgent than the last (the alarm at critical right after the bell at warn).
 */
export async function cue($: EngineInterface, name: string) {
  if (!(await read($, prefs).catch(() => DEFAULT_PREFS)).isSoundOn) return
  const now = await $.clock.now()
  const urgency = URGENCY[name] ?? 0
  if (now - lastSoundAt < SOUND_GAP_MS && urgency <= lastUrgency) return
  lastSoundAt = now
  lastUrgency = urgency
  await play($, name)
}

// ---------- levels ----------

const HYSTERESIS = 5

/**
 * The level a figure stands at, given the one announced: it rises at once, and falls only
 * once the figure is 5 points under the threshold, so a figure on the edge does not flicker.
 */
export function settle(announced: Level, pct: number, at: readonly [number, number, number]): Level {
  const now = levelOf(pct, at)
  if (levelRank(now) >= levelRank(announced)) return now
  const held = levelOf(pct + HYSTERESIS, at)
  return levelRank(held) < levelRank(announced) ? held : announced
}

const fmt = (text: string, vars: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (all, k: string) => (k in vars ? String(vars[k]) : all))

/** A time of day, `18:00`, from an ISO time; '' when there is none. */
/** When a window resets, in local time and in full: `22.12.2026 10:00`; empty when unknown. */
export const resetWhen = (iso?: string) => {
  if (!iso) return ''
  const t = new Date(iso)
  if (Number.isNaN(t.getTime())) return ''
  const two = (n: number) => String(n).padStart(2, '0')
  return `${two(t.getDate())}.${two(t.getMonth() + 1)}.${t.getFullYear()} ${two(t.getHours())}:${two(t.getMinutes())}`
}

const limitName = (d: Dict, kind: string) =>
  kind === 'five_hour' || kind === 'seven_day' || kind === 'seven_day_fable' || kind === 'spend_limit' ? d.limit[kind] : kind

/** A line on the bar lasts a minute at most: each measure while critical puts it back up. */
const HOLD_MS = 60_000

async function notify($: EngineInterface, text: string, key: string, extra: { at?: number; untilBack?: boolean } = {}) {
  if (!(await read($, prefs)).isNotifyOn) return
  void $.ui.notify(text, { title: 'cost-stats', key, ...extra }).catch(() => undefined)
}

/** The one line on the bar: the bar keeps one line a plugin, so every critical alarm shares it. */
const BAR_KEY = 'alarm'

/**
 * Whether the host draws Claude Code's bar: the terminal does. The desktop and other headless
 * hosts are sent each line as a notice of its own and no removal, so there a line goes out
 * once, as an alarm turns critical, never kept fresh.
 */
let hasBar = true

/** Notes which surface the session runs on, at its start. */
export function noteSurface(surface: string) {
  hasBar = surface === 'terminal'
}

/** A critical alarm over: its notification, if still unread, goes. */
function unnotify($: EngineInterface, key: string) {
  void $.ui.cancelNotify(key).catch(() => undefined)
}

/** What the figures were before this measure, to tell a climb, a drop or a change. */
export type Before = { ctxPercent?: number; cacheWarm?: boolean }

/**
 * Weighs the figures as they stand: announces a level each figure climbs to, takes back what
 * a fall leaves behind, and plays the one-shots a change earns. `d` speaks the pane's language.
 */
export async function checkAlerts($: EngineInterface, s: Stats, before: Before, d: Dict, opt: { isRehearsal?: boolean } = {}) {
  const a = await read($, alerts)
  let ctx = a.ctx
  const limits = { ...a.limits }
  let title = a.title
  // What rose to warn in this look: said in one toast, as a newer toast would hide an older one unseen.
  const said: string[] = []
  // What stands critical now: one line on the bar.
  const bar: string[] = []
  // Whether one of them has just turned critical.
  let isNewlyCritical = false

  // The context.
  if (s.ctxPercent !== undefined) {
    const pct = s.ctxPercent
    const was = a.ctx
    ctx = settle(was, pct, CTX_AT)
    if (levelRank(ctx) > levelRank(was)) {
      if (ctx === 'warn') {
        said.push(fmt(d.fx.toastCtx, { n: pct }))
        await cue($, 'warn')
      } else if (ctx === 'critical') {
        await notify($, fmt(d.fx.notifyCtx, { n: pct }), 'ctx')
        await cue($, 'critical')
      }
    }
    // The line on the bar holds while critical, its figure kept fresh.
    if (ctx === 'critical') bar.push(fmt(d.fx.barCtx, { n: pct }))
    if (ctx === 'critical' && was !== 'critical') isNewlyCritical = true
    else if (was === 'critical') unnotify($, 'ctx')
    // A big drop is the mana coming back: a compaction, or a /clear.
    const prior = before.ctxPercent
    if (prior !== undefined && prior >= CTX_AT[0] && prior - pct >= 20) await addFx($, { kind: 'restore', hero: 'main', from: prior })
  }

  // Each rate-limit window.
  for (const r of s.rateLimits) {
    const pct = r.percentUsed
    const was = a.limits[r.kind] ?? 'calm'
    const now = settle(was, pct, LIMIT_AT)
    limits[r.kind] = now
    const w = limitName(d, r.kind)
    const at = resetWhen(r.resetsAt)
    const key = `limit-${r.kind}`
    if (levelRank(now) > levelRank(was)) {
      if (now === 'warn') {
        said.push(fmt(d.fx.toastLimit, { w, n: pct }))
        await cue($, 'warn')
      } else if (now === 'critical') {
        await notify($, fmt(d.fx.notifyLimit, { w, n: pct, at }), key)
        await cue($, 'critical')
        // Said when the window resets, to someone who has left the session by then.
        const resets = r.resetsAt ? new Date(r.resetsAt).getTime() : NaN
        const ahead = resets - (await $.clock.now())
        if (!opt.isRehearsal && ahead > 0 && ahead < 7 * 24 * 3600 * 1000)
          await notify($, fmt(d.fx.limitBack, { w }), `back-${r.kind}`, { at: resets, untilBack: true })
      }
    }
    if (now === 'critical') bar.push(fmt(d.fx.barLimit, { w, n: pct, at }))
    if (now === 'critical' && was !== 'critical') isNewlyCritical = true
    else if (was === 'critical') unnotify($, key)
  }

  if (said.length > 0) $.ui.toast(said.join(' · '))
  const wasBarred = a.ctx === 'critical' || Object.values(a.limits).some(l => l === 'critical')
  if (bar.length > 0 && (hasBar || isNewlyCritical)) $.ui.toast(bar.join('   '), { place: 'bar', key: BAR_KEY, timeoutMs: HOLD_MS })
  else if (bar.length === 0 && wasBarred && hasBar) $.ui.toast(undefined, { place: 'bar', key: BAR_KEY })

  // The prompt cache went cold.
  if (before.cacheWarm === true && s.cacheWarm === false) await addFx($, { kind: 'freeze' })

  // A title earned while the person watches; the one the session starts with is no news.
  const reached = titleIndex(s.costUsd)
  if (title === undefined) title = reached
  else if (reached > title) {
    title = reached
    await addFx($, { kind: 'promote', hero: 'main' })
  }

  await update($, alerts, x => ({ ...x, ctx, limits, title }))
}

/** After a turn: a request that cost $0.50 or more and three times the turns before it spills coins. */
export async function checkTurnCost($: EngineInterface, s: Stats) {
  const last = s.lastTurnUsd ?? 0
  if (s.turns < 2 || last < 0.5) return
  const before = (s.costUsd - last) / (s.turns - 1)
  if (last >= 3 * before) await addFx($, { kind: 'coins' })
}

/** The alarms as they stand: their levels and the one-shots of late. */
export function readAlerts($: EngineInterface) {
  return read($, alerts)
}

/** The person's choices: sound, mascot, notifications. */
export function readPrefs($: EngineInterface) {
  return read($, prefs)
}
