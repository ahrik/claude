/**
 * Depth for the pane's pixel art: a flat map of letters drawn as a thick tile lit from the top
 * left, with a side, beveled edges, a rounded shade and soft shadows. The maps stay flat; every
 * theme and rank gets its depth from here. No import of 'claude-code': the gallery draws it too.
 */

type Palette = Record<string, string>
type Test = (x: number, y: number) => boolean

const channels = (hex: string) => {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255] as const
}

/** The light is warm and the shadow cool, so a shaded color shifts a little in hue. */
const LIGHT = '#fff4d6'
const SHADOW = '#140c2e'

/** A color moved toward the light (`k` above 0) or the shadow (below), by the share `k`. */
export const shade = (hex: string, k: number) => {
  const from = channels(hex)
  const to = channels(k > 0 ? LIGHT : SHADOW)
  const by = Math.min(1, Math.abs(k))
  return `#${from.map((v, i) => Math.round(v + (to[i]! - v) * by).toString(16).padStart(2, '0')).join('')}`
}

/** A color as gray, for a hero that is down. */
export const grey = (hex: string) => {
  const [r, g, b] = channels(hex)
  const v = Math.round((0.3 * r + 0.59 * g + 0.11 * b) * 0.7 + 30)
    .toString(16)
    .padStart(2, '0')
  return `#${v}${v}${v}`
}

const num = (n: number) => String(Math.round(n * 100) / 100)

const path = (d: string, fill: string, opacity = 1) =>
  d ? `<path d="${d}" fill="${fill}"${opacity < 1 ? ` fill-opacity="${opacity}"` : ''}/>` : ''

export type ReliefOptions = {
  /** How far the side reaches to the right, in cells, and half as far down; 0 draws none. */
  depth?: number
  /** Cells that shine or look, as eyes and lamps do: no bevel or shade falls on them. */
  isFlat?: Test
  /** Cells in the shadow of what hangs over them, as a face under a hat. */
  isShaded?: Test
  /** Drawn in gray. */
  isGrey?: boolean
}

/** A map of letters as a lit, thick piece, offset by (dx, dy); '.' and unknown letters are empty. */
export function relief(rows: readonly string[], palette: Palette, dx = 0, dy = 0, opt: ReliefOptions = {}) {
  const { depth = 1, isFlat, isShaded, isGrey = false } = opt
  const h = rows.length
  const w = Math.max(0, ...rows.map(r => r.length))
  const tone = (hex: string) => (isGrey ? grey(hex) : hex)
  const light = isGrey ? '#ffffff' : LIGHT
  const dark = isGrey ? '#000000' : SHADOW

  // One walk over the cells gathers every layer: a pane draws many of these at once.
  const grid = rows.map(r => Array.from({ length: w }, (_, x) => palette[r[x] ?? '.']))
  const faces = new Map<string, string>()
  const EDGE = 0.4
  let near = '' // the first cell of a row's piece, toward the light
  let far = '' // its last cell, away from it
  let nextToFar = ''
  let shaded = ''
  let top = ''
  let left = ''
  let bottom = ''
  let seam = '' // under another color
  for (let y = 0; y < h; y++) {
    const row = grid[y]!
    const above = grid[y - 1]
    const below = grid[y + 1]
    const Y = num(y + dy)
    const low = num(y + dy + 1 - EDGE)
    for (let x = 0; x < w; x++) {
      const color = row[x]
      if (color === undefined) continue
      const X = num(x + dx)
      if (row[x - 1] !== color) {
        let end = x + 1
        while (end < w && row[end] === color) end++
        faces.set(color, `${faces.get(color) ?? ''}M${X} ${Y}h${end - x}v1h${x - end}z`)
      }
      if (isFlat?.(x, y)) continue
      const cell = `M${X} ${Y}h1v1h-1z`
      const hasLeft = row[x - 1] !== undefined
      const hasRight = row[x + 1] !== undefined
      if (!hasLeft && hasRight) near += cell
      if (hasLeft && !hasRight) far += cell
      if (hasLeft && hasRight && row[x + 2] === undefined) nextToFar += cell
      if (isShaded?.(x, y)) shaded += cell
      if (above?.[x] === undefined) top += `M${X} ${Y}h1v${EDGE}h-1z`
      else if (above[x] !== color && !isFlat?.(x, y - 1)) seam += `M${X} ${Y}h1v${EDGE}h-1z`
      if (!hasLeft) left += `M${X} ${Y}h${EDGE}v1h-${EDGE}z`
      if (below?.[x] === undefined) bottom += `M${X} ${low}h1v${EDGE}h-1z`
    }
  }

  let out = ''
  // The side: the shape in its own darkened colors, stepped back toward the lower right.
  for (const step of depth > 0 ? [depth, depth / 2] : []) {
    out += `<g transform="translate(${step} ${step / 2})">`
    for (const [color, d] of faces) out += path(d, tone(shade(color, -0.5)))
    out += '</g>'
  }
  for (const [color, d] of faces) out += path(d, tone(color))
  // Rounded: bright toward the light, falling away from it; then what hangs over throws its shadow.
  out += path(near, light, 0.14) + path(far, dark, 0.16) + path(nextToFar, dark, 0.07) + path(shaded, dark, 0.2)
  // Beveled: a sliver of light along the upper and left edges, of shadow along the lower ones and the seams.
  return out + path(top, light, 0.55) + path(left, light, 0.3) + path(bottom, dark, 0.28) + path(seam, dark, 0.22)
}
