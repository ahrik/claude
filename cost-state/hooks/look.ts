import type { Level } from '../types'
import { CTX_AT, levelOf } from './fx'
import { shade } from './relief'

/**
 * The pane's look off the terminal, after Apple's: the system colors, the tinted icon tiles of a
 * settings list, an activity ring for the context and capsule bars for the levels. No import of
 * 'claude-code', so a gallery script can draw these too.
 */

/**
 * Apple's system colors. The surface does not say whether its theme is dark or light, so these are
 * the dark-appearance values, which still read on a light ground.
 */
export const APPLE = {
  green: '#30D158',
  orange: '#FF9F0A',
  red: '#FF453A',
  blue: '#0A84FF',
  indigo: '#5E5CE6',
  purple: '#BF5AF2',
  yellow: '#FFD60A',
  teal: '#40C8E0',
  gray: '#8E8E93',
} as const

export type Tint = keyof typeof APPLE

/** A card's soft fill and its all-but-invisible edge, the track under a bar, a selected segment. */
export const SURFACE = {
  card: 'rgba(127, 127, 127, 0.09)',
  edge: 'rgba(127, 127, 127, 0.16)',
  track: 'rgba(120, 120, 128, 0.28)',
  segment: 'rgba(120, 120, 128, 0.16)',
  selected: 'rgba(127, 127, 127, 0.30)',
} as const

/** Green while there is room, orange past half, red near the end: the hex of `levelColor`. */
export const levelTone = (percent: number) => (percent >= 80 ? APPLE.red : percent >= 50 ? APPLE.orange : APPLE.green)

// ---------- icon tiles ----------

/** A white glyph on a 20×20 grid: stroked lines, or a filled shape. */
type Glyph = { d: string; isFilled?: boolean }

export const GLYPHS = {
  dollar: {
    d: 'M12.6 6.6c-.6-.8-1.6-1.3-2.7-1.3-1.5 0-2.7.8-2.7 2.1 0 2.9 5.6 1.6 5.6 4.6 0 1.3-1.2 2.3-2.8 2.3-1.1 0-2.2-.5-2.8-1.3M10 3.6v12.8',
  },
  gauge: { d: 'M4.4 14a6.2 6.2 0 1 1 11.2 0M10 10.6l2.8-3' },
  bulb: { d: 'M8 15.2h4M8.6 17.2h2.8M10 3a4.6 4.6 0 0 0-2.7 8.3c.4.3.7.8.7 1.3v.6h4v-.6c0-.5.3-1 .7-1.3A4.6 4.6 0 0 0 10 3z' },
  hourglass: {
    d: 'M6.4 3.5h7.2M6.4 16.5h7.2M7.5 3.5v2.1c0 1.4 2.5 2.9 2.5 4.4s-2.5 3-2.5 4.4v2.1M12.5 3.5v2.1c0 1.4-2.5 2.9-2.5 4.4s2.5 3 2.5 4.4v2.1',
  },
  bolt: { d: 'M11.2 2.6 4.9 11.1h4.4l-1 6.3 6.8-8.5H10.7z', isFilled: true },
  sparkles: { d: 'M9 3.2l1.5 4.3 4.3 1.5-4.3 1.5L9 14.8l-1.5-4.3L3.2 9l4.3-1.5zM15 12.6l.7 1.7 1.7.7-1.7.7-.7 1.7-.7-1.7-1.7-.7 1.7-.7z', isFilled: true },
  gear: {
    d: 'M10 6.2a3.8 3.8 0 1 0 0 7.6 3.8 3.8 0 0 0 0-7.6M10 3.4v2.8M10 13.8v2.8M3.4 10h2.8M13.8 10h2.8M5.3 5.3l2 2M12.7 12.7l2 2M14.7 5.3l-2 2M7.3 12.7l-2 2',
  },
  chart: { d: 'M5 16v-5M10 16V4.5M15 16V8' },
  shield: { d: 'M10 3.2l5.6 2v4.4c0 3.4-2.3 6-5.6 7.6-3.3-1.6-5.6-4.2-5.6-7.6V5.2z' },
} as const satisfies Record<string, Glyph>

export type GlyphName = keyof typeof GLYPHS

/**
 * A rounded key in a system color with a white glyph: a settings list's icon, lit from the top
 * left. Its lower edge is its side, and the glyph throws a shadow on its face.
 */
export function tileSvg(tint: Tint, glyph: GlyphName) {
  const g: Glyph = GLYPHS[glyph]
  const color = APPLE[tint]
  const id = `tile-${tint}`
  const paint = (ink: string) =>
    g.isFilled ? `fill="${ink}"` : `fill="none" stroke="${ink}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"`
  // Drawn a little smaller, in the middle of the face above the side.
  const mark = (ink: string, dx: number, dy: number, opacity = 1) =>
    `<path transform="translate(${0.8 + dx} ${0.1 + dy}) scale(0.92)" d="${g.d}" ${paint(ink)} opacity="${opacity}"/>`
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20">` +
    `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${shade(color, 0.3)}"/>` +
    `<stop offset="0.5" stop-color="${color}"/><stop offset="1" stop-color="${shade(color, -0.18)}"/></linearGradient></defs>` +
    `<rect y="1.5" width="20" height="18.5" rx="5" fill="${shade(color, -0.45)}"/>` +
    `<rect width="20" height="18.2" rx="5" fill="url(#${id})"/>` +
    `<path d="M1 5a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4" fill="none" stroke="#fff" stroke-opacity="0.5" stroke-width="0.9" stroke-linecap="round"/>` +
    `${mark(shade(color, -0.7), 0.7, 0.9, 0.55)}${mark('#fff', 0, 0)}</svg>`
  )
}

/**
 * A fold's chevron, 12×12 units, drawn so it sits in the middle of the title's line whatever the
 * font: pointing down while the card is open, right while it is folded.
 */
export function chevronSvg(isOpen: boolean) {
  const d = isOpen ? 'M3 4.5l3 3 3-3' : 'M4.5 3l3 3-3 3'
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 12 12"><path d="${d}" fill="none" stroke="${APPLE.gray}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`
}

// ---------- the context ring ----------

const RING_R = 15
const RING_C = 2 * Math.PI * RING_R

const dash = (pct: number) => {
  const on = (Math.max(0, Math.min(100, pct)) / 100) * RING_C
  return `${on.toFixed(2)} ${RING_C.toFixed(2)}`
}

/** How fast a level breathes: calm and notice hold still, warn breathes, critical pulses. */
const BREATH: Record<Level, number | undefined> = { calm: undefined, notice: undefined, warn: 1.6, critical: 0.8 }

export type RingOptions = {
  /** The share used before a compaction: the ring winds back from there, once. */
  from?: number
}

/**
 * An activity ring, 40×40 units: the arc is the share of the context used, from twelve o'clock,
 * green, then orange past half, red near the end. Warn breathes, critical pulses; `from` winds
 * the arc back down from an older share, as after a compaction.
 */
export function ringSvg(pct: number, opt: RingOptions = {}) {
  const level = levelOf(pct, CTX_AT)
  const color = levelTone(pct)
  const breath = BREATH[level]
  const wind =
    opt.from !== undefined && opt.from !== pct
      ? `<animate attributeName="stroke-dasharray" values="${dash(opt.from)};${dash(opt.from)};${dash(pct)}" keyTimes="0;0.15;1" dur="1.6s" fill="freeze"/>`
      : ''
  const pulse = breath ? `<animate attributeName="opacity" values="1;0.45;1" dur="${breath}s" repeatCount="indefinite"/>` : ''
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40">` +
    `<circle cx="20" cy="20" r="${RING_R}" fill="none" stroke="${color}" stroke-opacity="0.22" stroke-width="5.5"/>` +
    `<circle cx="20" cy="20" r="${RING_R}" fill="none" stroke="${color}" stroke-width="5.5" stroke-linecap="round" ` +
    `stroke-dasharray="${dash(pct)}" transform="rotate(-90 20 20)">${wind}${pulse}</circle>` +
    `</svg>`
  )
}

// ---------- capsule bars ----------

/**
 * A level as a capsule 6 units high: a gray track, the filled share in `color` with round ends.
 * It has no viewBox: drawn as wide as the cells it is given, its ends stay round at any width.
 */
export function capsuleSvg(pct: number, color: string) {
  const share = Math.max(0, Math.min(100, pct))
  // A sliver under the capsule's own roundness still shows as a dot.
  const fill = share <= 0 ? '' : `<rect width="${share.toFixed(1)}%" height="6" rx="3" fill="${color}"/><rect width="6" height="6" rx="3" fill="${color}"/>`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="2000" height="6"><rect width="100%" height="6" rx="3" fill="${SURFACE.track}"/>${fill}</svg>`
}
