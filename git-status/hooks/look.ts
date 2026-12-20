/**
 * The pane's look off the terminal, as cost-stats draws its own: Apple's system colors, the tinted
 * icon tiles of a settings list, a card of soft fill. No import of 'claude-code'.
 */

/** Apple's system colors, the dark-appearance values, which still read on a light ground. */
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

export const SURFACE = {
  card: 'rgba(127, 127, 127, 0.09)',
  edge: 'rgba(127, 127, 127, 0.16)',
  segment: 'rgba(120, 120, 128, 0.16)',
  selected: 'rgba(127, 127, 127, 0.30)',
  added: 'rgba(48, 209, 88, 0.12)',
  removed: 'rgba(255, 69, 58, 0.12)',
} as const

/** A white glyph on a 20×20 grid: stroked lines, or a filled shape. */
type Glyph = { d: string; isFilled?: boolean }

export const GLYPHS = {
  // A branch: two commits on a line and one off it.
  branch: { d: 'M6.5 4v12M6.5 12.5c0-3 7-2.5 7-6.5M6.5 4.6a1.6 1.6 0 1 0 0-.1zM13.5 6a1.6 1.6 0 1 0 0-.1zM6.5 16a1.6 1.6 0 1 0 0-.1z' },
  // A page with a folded corner.
  file: { d: 'M6 3.5h5.5L14.5 6.5v10H6zM11.5 3.5v3h3' },
  // Three branches fanned out.
  tree: { d: 'M10 16V9M10 9 5.5 4.5M10 9l4.5-4.5M10 9V3.5' },
  // A warning triangle.
  alert: { d: 'M10 3.5 17 16H3zM10 8.5v3.5M10 14.1v.1' },
} as const satisfies Record<string, Glyph>

export type GlyphName = keyof typeof GLYPHS

/** A rounded square in a system color with a white glyph: a settings list's icon. */
export function tileSvg(tint: Tint, glyph: GlyphName) {
  const g: Glyph = GLYPHS[glyph]
  const mark = g.isFilled
    ? `<path d="${g.d}" fill="#fff"/>`
    : `<path d="${g.d}" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><rect width="20" height="20" rx="5" fill="${APPLE[tint]}"/>${mark}</svg>`
}
