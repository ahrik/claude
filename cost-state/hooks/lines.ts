import type { HeroStatus } from '../types'
import type { Dict } from './i18n'
import { ENVOY, hashOf, kindOf } from './sprites'

/**
 * What the guild says: Claude's lines to the person, the heroes' status lines, the person's
 * title by the session's spend and each hero's rank by its actions, in the words of the
 * pane's language (`Dict`, i18n.ts). A line is picked by a
 * seed, not at random: the pane redraws every 400 ms while anyone works, and the same seed
 * keeps the same line on screen until the seed moves on.
 */

/** One line of a pool, always the same one for the same seed. */
export const pick = (pool: readonly string[], seed: string | number) => pool[hashOf(String(seed)) % pool.length] ?? pool[0] ?? ''

// ---------- the person's title, by the session's spend ----------

/** The spend each title starts at; its words are `Dict.titles`, in the same order. */
const TITLE_FROM = [0, 1, 5, 15, 40] as const

/** Which title the spend has reached: 0 for sir, up to the last for a king's ransom. */
export const titleIndex = (usd = 0) => TITLE_FROM.reduce<number>((at, from, i) => (usd >= from ? i : at), 0)

export const titleOf = (d: Dict, usd?: number) => (d.titles[titleIndex(usd)] ?? d.titles[0])?.name ?? ''

// ---------- a hero's rank, by its actions ----------

// Each step also adds to the hero's sprite (`spriteSvg` takes the index); the top two carry a
// mark for the terminal, which has no sprite. Its words are `Dict.ranks`, in the same order.
const RANKS = [
  { from: 0, mark: '' },
  { from: 10, mark: '' },
  { from: 30, mark: '' },
  { from: 75, mark: '' },
  { from: 150, mark: '✦' },
  { from: 300, mark: '👑' },
] as const

/** Which rank the actions have reached: 0 for a recruit, up to 5 for a legend. */
export const rankIndex = (actions: number) => RANKS.reduce<number>((at, r, i) => (actions >= r.from ? i : at), 0)

export const rankOf = (d: Dict, actions: number) => d.ranks[rankIndex(actions)] ?? d.ranks[0] ?? ''

/** The terminal's mark of a high rank, or '' below it. */
export const rankMark = (actions: number) => (RANKS[rankIndex(actions)] ?? RANKS[0]).mark

// ---------- Claude ----------

/** Past this share of the context the HP bar turns red, and the lines turn to mana. */
export const MANA_LOW = 80

type Main = { since: number; usd?: number; titled?: number; ctxPercent?: number }

const isLow = (ctxPercent?: number) => (ctxPercent ?? 0) >= MANA_LOW

/** What Claude says while it waits for the person: a promotion once, else a line with the title. */
export function waitLine(d: Dict, m: Main) {
  const at = titleIndex(m.usd)
  const promo = d.titles[at]?.promo
  if (promo && at > (m.titled ?? 0)) return promo
  return pick(isLow(m.ctxPercent) ? d.waitLowMana : d.wait, m.since).replace('{t}', titleOf(d, m.usd))
}

/** What Claude is up to between its tools. */
export const thinkLine = (d: Dict, m: Main) => (isLow(m.ctxPercent) ? d.thinkLowMana : pick(d.think, m.since))

// ---------- the other heroes ----------

type Hero = { id: string; type: string; status: HeroStatus; doing: string; ctxPercent?: number }

/**
 * A hero's second row: what its tool or its own label says while it works, else a line of its
 * status, in its kind's manner where it has one.
 */
export function heroLine(d: Dict, h: Hero) {
  const isAtWork = h.status === 'running' || h.status === 'pending' || h.status === 'waiting'
  if (isAtWork && h.doing) return h.doing
  const seed = `${h.id}:${h.status}`
  if (h.type === ENVOY) return h.status === 'running' ? pick(d.envoyAway, seed) : pick(d.envoyBack, seed)
  const kind = kindOf(h.type) as keyof Dict['busy']
  switch (h.status) {
    case 'running':
      return pick(d.busy[kind] ?? d.busyAny, seed)
    case 'completed':
      return d.done[kind] ?? pick(d.doneAny, seed)
    case 'idle':
      return isLow(h.ctxPercent) ? d.idleLowMana : pick(d.onStatus.idle, seed)
    default:
      return pick(d.onStatus[h.status], seed)
  }
}
