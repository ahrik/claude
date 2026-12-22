import type { Level, ThemeId } from '../types'
import { relief } from './relief'
import { SPRITE_BOX, spriteParts } from './sprites'

/**
 * The pane's alarms and celebrations as pixel SVG, in the guild's own look: a mana flask and a
 * mana vial for the context, an hourglass for each rate limit, a rune for the alarm banner, the
 * prompt cache's flame (and the frost when it goes cold), and one-shot bursts for the guild:
 * a level-up, a fall, a promotion's confetti and crown, a spill of coins.
 *
 * Every drawing moves by SMIL alone, so the pane needs no redraw for it; a one-shot plays once
 * as it mounts and ends invisible (`fill="freeze"`). No import of 'claude-code': the gallery
 * script draws these too.
 */

// ---------- levels ----------

export type { Level }

export const LEVELS: readonly Level[] = ['calm', 'notice', 'warn', 'critical']

/** The share of the context used at which each level starts: notice, warn, critical. */
export const CTX_AT = [50, 80, 92] as const

/** The share of a rate-limit window used at which each level starts. */
export const LIMIT_AT = [50, 80, 90] as const

export const levelOf = (pct: number, at: readonly [number, number, number]): Level =>
  pct >= at[2] ? 'critical' : pct >= at[1] ? 'warn' : pct >= at[0] ? 'notice' : 'calm'

export const levelRank = (level: Level) => LEVELS.indexOf(level)

// ---------- drawing helpers ----------

type Palette = Record<string, string>

/** One rect per run of a color along a row, offset by (dx, dy); '.' and unknown letters are empty. */
export const cells = (rows: readonly string[], pal: Palette, dx = 0, dy = 0) => {
  let out = ''
  rows.forEach((row, y) => {
    let x = 0
    while (x < row.length) {
      const ch = row[x]!
      let end = x + 1
      while (end < row.length && row[end] === ch) end++
      const color = pal[ch]
      if (ch !== '.' && color) out += `<rect x="${x + dx}" y="${y + dy}" width="${end - x}" height="1" fill="${color}"/>`
      x = end
    }
  })
  return out
}

const rect = (x: number, y: number, w: number, h: number, fill: string, inner = '', extra = '') =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"${extra}>${inner}</rect>`

const doc = (w: number, h: number, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges">${body}</svg>`

/** The body of an SVG document, to wrap or stack in another. */
const innerOf = (svg: string) => svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')

const forever = 'repeatCount="indefinite"'

/** `n` frames shown in turn, each for `dur / n`: a pixel animation's flip-book. */
const flipbook = (frames: readonly string[], dur: number) =>
  frames
    .map((frame, i) => {
      const values = frames.map((_, j) => (j === i ? 1 : 0)).join(';')
      const times = frames.map((_, j) => (j / frames.length).toFixed(3)).join(';')
      return (
        `<g opacity="${i === 0 ? 1 : 0}"><animate attributeName="opacity" values="${values}" keyTimes="${times}" ` +
        `calcMode="discrete" dur="${dur}s" ${forever}/>${frame}</g>`
      )
    })
    .join('')

const pulse = (from: number, to: number, dur: number) =>
  `<animate attributeName="opacity" values="${from};${to};${from}" dur="${dur}s" ${forever}/>`

/** A short tremble, then stillness: what a critical drawing does every `every` seconds. */
const shake = (every = 1.2, amp = 1) =>
  `<animateTransform attributeName="transform" type="translate" values="0 0;-${amp} 0;${amp} 0;-${amp} 0;${amp} 0;0 0;0 0" ` +
  `keyTimes="0;0.07;0.14;0.21;0.28;0.35;1" dur="${every}s" ${forever}/>`

/** Whether a cell of a pixel map lies within its shape: between the first and last drawn cell of its row. */
const within = (rows: readonly string[], dx: number, dy: number) => (x: number, y: number) => {
  const row = rows[y - dy]
  if (!row) return false
  const a = row.search(/[^.]/)
  const b = row.length - 1 - [...row].reverse().join('').search(/[^.]/)
  return a >= 0 && x - dx >= a && x - dx <= b
}

/**
 * A glow hugging a shape's outline, two cells deep and fading outward, breathing: the shape
 * itself stays clear of it, so its glass and contents read as they are.
 */
const halo = (isIn: (x: number, y: number) => boolean, w: number, h: number, color: string, dur: number) => {
  const near = (x: number, y: number, test: (x: number, y: number) => boolean) =>
    test(x - 1, y) || test(x + 1, y) || test(x, y - 1) || test(x, y + 1)
  const first = (x: number, y: number) => !isIn(x, y) && near(x, y, isIn)
  let inner = ''
  let outer = ''
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (first(x, y)) inner += rect(x, y, 1, 1, color)
      else if (!isIn(x, y) && near(x, y, first)) outer += rect(x, y, 1, 1, color)
    }
  return `<g>${pulse(1, 0.25, dur)}<g opacity="0.75">${inner}</g><g opacity="0.3">${outer}</g></g>`
}

/** A tiny seeded random, so a drawing comes out the same every time it is built. */
const rng = (seed: number) => () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return seed / 2 ** 32
}

// ---------- colors ----------

/** Mana by level: its body, its bright surface, its depth. Blue while calm, then the pane's amber and red. */
const MANA: Record<Level, [string, string, string]> = {
  calm: ['#4f8cff', '#9cc0ff', '#2f5fcf'],
  notice: ['#e0a03a', '#ffd27a', '#a8742a'],
  warn: ['#e5534b', '#ff9a8f', '#a3302a'],
  critical: ['#ff2d2d', '#ffc0b8', '#9e1010'],
}

const SAND: Record<Level, string> = { calm: '#e8c170', notice: '#e0a03a', warn: '#e5534b', critical: '#ff3b3b' }

const GLASS = '#cfe0ff'
const CORK = '#8b5a2b'
const CORK_DARK = '#5e3b1a'
const WOOD = '#8b5a2b'
const GOLD = '#ffd84a'
const ALARM: Record<Level, string> = { calm: '#7aa2f7', notice: '#e0a03a', warn: '#e5534b', critical: '#ff2d2d' }

/** How fast things move at each level, as a multiple of the calm pace. */
const PACE: Record<Level, number> = { calm: 1, notice: 1, warn: 1.6, critical: 2.6 }

// ---------- the mana flask (context, upright) ----------

const FLASK = [
  '......KKKK......',
  '......kkkk......',
  '.....GGGGGG.....',
  '......G..G......',
  '......G..G......',
  '.....G....G.....',
  '....G......G....',
  '...G........G...',
  '..G..........G..',
  '.G............G.',
  '.G............G.',
  'G..............G',
  'G..............G',
  'G..............G',
  'G..............G',
  'G..............G',
  '.G............G.',
  '.G............G.',
  '..G..........G..',
  '...GGGGGGGGGG...',
]

/** The cells inside the glass of a row: between its first and last wall. */
const insideOf = (rows: readonly string[], y: number) => {
  const row = rows[y] ?? ''
  const a = row.indexOf('G')
  const b = row.lastIndexOf('G')
  const out: number[] = []
  if (a < 0 || b <= a) return out
  for (let x = a + 1; x < b; x++) if (row[x] === '.') out.push(x)
  return out
}

/** Rows of the flask the mana can stand in, bottom first: 18 up to 5 (its neck stays empty). */
const FLASK_TOP = 5
const FLASK_BOTTOM = 18
const FLASK_ROWS = FLASK_BOTTOM - FLASK_TOP + 1

/** The first row the mana fills when `free`% of the context is left. */
const flaskSurface = (free: number) => {
  let rows = Math.round((Math.max(0, Math.min(100, free)) / 100) * FLASK_ROWS)
  if (free > 0 && rows === 0) rows = 1
  return FLASK_BOTTOM + 1 - rows
}

export type FlaskOptions = {
  /** The share used before a compaction: the mana pours back from there, once. */
  from?: number
}

/**
 * A potion flask of mana, 18×24 units: the mana is the context still free, so it drains as the
 * context fills. Calm: blue, a lapping surface and bubbles. Notice: amber. Warn: red, a red
 * glow breathing behind it. Critical: it trembles, the glass cracks and drips.
 * `from` pours the mana back up from an older level, as after a compaction.
 */
export function flaskSvg(pct: number, opt: FlaskOptions = {}) {
  const level = levelOf(pct, CTX_AT)
  const [body, top, deep] = MANA[level]
  const pace = PACE[level]
  const surface = flaskSurface(100 - pct)
  const fromSurface = opt.from !== undefined ? flaskSurface(100 - opt.from) : surface
  const dx = 1

  // The glass, its empty inside faintly tinted, the cork.
  const glass = cells(FLASK, { G: GLASS, K: CORK, k: CORK_DARK }, dx, 0)
  let tint = ''
  for (let y = 3; y <= FLASK_BOTTOM; y++) for (const x of insideOf(FLASK, y)) tint += rect(x + dx, y, 1, 1, GLASS)

  // The mana: every inside cell, clipped to its level (the clip rises once when it pours back).
  let mana = ''
  for (let y = FLASK_TOP; y <= FLASK_BOTTOM; y++)
    for (const x of insideOf(FLASK, y)) mana += rect(x + dx, y, 1, 1, y >= FLASK_BOTTOM - 1 ? deep : body)
  const refill =
    fromSurface !== surface
      ? `<animate attributeName="y" values="${fromSurface};${fromSurface};${surface}" keyTimes="0;0.15;1" dur="1.6s" fill="freeze"/>`
      : ''
  const clip = `<clipPath id="mana"><rect x="0" y="${surface}" width="18" height="24">${refill}</rect></clipPath>`

  // The surface laps: two frames of its row, the bright pixels swapping places.
  let lap = ''
  if (surface <= FLASK_BOTTOM) {
    const xs = insideOf(FLASK, surface)
    const frame = (odd: number) => xs.map(x => rect(x + dx, surface, 1, 1, (x + odd) % 2 ? top : body)).join('')
    const move =
      fromSurface !== surface
        ? `<animateTransform attributeName="transform" type="translate" values="0 ${fromSurface - surface};0 ${fromSurface - surface};0 0" keyTimes="0;0.15;1" dur="1.6s" fill="freeze"/>`
        : ''
    lap = `<g>${move}${flipbook([frame(0), frame(1)], 0.9 / pace)}</g>`
  }

  // Bubbles rise from the bottom to the surface while there is mana enough to hold them.
  let bubbles = ''
  if (FLASK_BOTTOM - surface >= 2) {
    const dur = 2.2 / pace
    ;[6, 9, 11].forEach((x, i) => {
      bubbles +=
        `<rect x="${x + dx}" y="${FLASK_BOTTOM}" width="1" height="1" fill="${top}" opacity="0">` +
        `<animate attributeName="y" values="${FLASK_BOTTOM};${surface + 1}" dur="${dur}s" begin="${(i * dur) / 3}s" ${forever}/>` +
        `<animate attributeName="opacity" values="0;0.9;0.9;0" keyTimes="0;0.1;0.8;1" dur="${dur}s" begin="${(i * dur) / 3}s" ${forever}/>` +
        `</rect>`
    })
  }

  // A glint on the glass.
  const shine = `<g opacity="0.55">${rect(3 + dx, 10, 1, 3, '#ffffff')}${rect(4 + dx, 9, 1, 1, '#ffffff')}</g>`

  // Warn and up: a glow behind; critical: cracks, a drip, a tremble.
  const glow = levelRank(level) >= 2 ? halo(within(FLASK, dx, 0), 18, 22, body, 1.4 / pace) : ''
  let crack = ''
  let drip = ''
  if (level === 'critical') {
    crack = cells(['..c', '.c.', '.cc', 'c..'], { c: '#2a0d0d' }, 12 + dx, 11)
    drip =
      `<rect x="${8 + dx}" y="20" width="1" height="1" fill="${body}" opacity="0">` +
      `<animate attributeName="y" values="20;23.5" dur="0.9s" ${forever}/>` +
      `<animate attributeName="opacity" values="1;1;0" keyTimes="0;0.8;1" dur="0.9s" ${forever}/></rect>`
  }

  // Poured back: blue sparks rise around the flask, once.
  let sparks = ''
  if (fromSurface !== surface) {
    const r = rng(7)
    for (let i = 0; i < 8; i++) {
      const x = Math.floor(2 + r() * 14)
      const y = Math.floor(10 + r() * 8)
      const begin = (0.2 + r() * 1.2).toFixed(2)
      sparks +=
        `<rect x="${x}" y="${y}" width="1" height="1" fill="#9cc0ff" opacity="0">` +
        `<animate attributeName="y" values="${y};${y - 8}" dur="0.9s" begin="${begin}s" fill="freeze"/>` +
        `<animate attributeName="opacity" values="0;1;0" dur="0.9s" begin="${begin}s" fill="freeze"/></rect>`
    }
  }

  return doc(
    18,
    24,
    `<defs>${clip}</defs>${glow}<g>${level === 'critical' ? shake(1.1) : ''}` +
      `<g opacity="0.1">${tint}</g><g clip-path="url(#mana)">${mana}</g>${lap}${bubbles}${glass}${shine}${crack}</g>${drip}${sparks}`,
  )
}

// ---------- the mana vial (context, lying: a bar's place) ----------

const VIAL_W = 64
const VIAL_IN = { x0: 4, x1: 60, y0: 2, y1: 5 }

/**
 * A vial of mana lying on its side, 64×8 units, to stand where a plain bar would: the mana
 * is the context still free. A glint runs along it; warn turns its glass red and breathing;
 * critical trembles and drips from its cork.
 */
export function vialSvg(pct: number) {
  const level = levelOf(pct, CTX_AT)
  const [body, top, deep] = MANA[level]
  const pace = PACE[level]
  const width = VIAL_IN.x1 - VIAL_IN.x0 + 1
  const free = Math.max(0, Math.min(100, 100 - pct))
  let fill = Math.round((free / 100) * width)
  if (free > 0 && fill === 0) fill = 1

  const glassColor = levelRank(level) >= 2 ? body : GLASS
  const glassPulse = levelRank(level) >= 2 ? `<animate attributeName="fill" values="${GLASS};${body};${GLASS}" dur="${1.4 / pace}s" ${forever}/>` : ''
  const glass =
    `<g fill="${glassColor}">${glassPulse}` +
    `<rect x="3" y="1" width="58" height="1"/><rect x="3" y="6" width="58" height="1"/>` +
    `<rect x="3" y="2" width="1" height="4"/><rect x="61" y="2" width="1" height="4"/>` +
    `<rect x="62" y="3" width="1" height="2"/></g>`
  const cork = rect(0, 2, 3, 4, CORK) + rect(2, 2, 1, 4, CORK_DARK)
  const tint = `<rect x="${VIAL_IN.x0}" y="2" width="${width}" height="4" fill="${GLASS}" opacity="0.1"/>`

  let mana = ''
  if (fill > 0) {
    mana =
      rect(VIAL_IN.x0, 2, fill, 1, top) +
      rect(VIAL_IN.x0, 3, fill, 2, body) +
      rect(VIAL_IN.x0, 5, fill, 1, deep) +
      // Its end laps: one pixel on, then off.
      `<g>${flipbook([rect(VIAL_IN.x0 + fill, 3, 1, 2, body), rect(VIAL_IN.x0 + fill, 4, 1, 2, body)], 0.8 / pace)}</g>`
    // A glint runs along the mana.
    if (fill >= 4) {
      const dur = (Math.max(1.2, fill / 20) / pace).toFixed(2)
      mana +=
        `<rect x="${VIAL_IN.x0}" y="3" width="3" height="1" fill="#ffffff" opacity="0.6">` +
        `<animate attributeName="x" values="${VIAL_IN.x0 - 3};${VIAL_IN.x0 + fill}" dur="${dur}s" ${forever}/></rect>`
    }
  }
  const clip = `<clipPath id="in"><rect x="${VIAL_IN.x0}" y="2" width="${fill + 1}" height="4"/></clipPath>`

  let drip = ''
  if (level === 'critical')
    drip =
      `<rect x="1" y="6" width="1" height="1" fill="${body}" opacity="0">` +
      `<animate attributeName="y" values="6;8" dur="0.8s" ${forever}/>` +
      `<animate attributeName="opacity" values="1;1;0" keyTimes="0;0.7;1" dur="0.8s" ${forever}/></rect>`

  return doc(
    VIAL_W,
    8,
    `<defs>${clip}</defs><g>${level === 'critical' ? shake(1.1, 0.5) : ''}${tint}<g clip-path="url(#in)">${mana}</g>${glass}${cork}</g>${drip}`,
  )
}

// ---------- the hourglass (a rate limit) ----------

const GLASS_HOUR = [
  'WWWWWWWWWWWW',
  '.G........G.',
  '.G........G.',
  '..G......G..',
  '...G....G...',
  '....G..G....',
  '....G..G....',
  '...G....G...',
  '..G......G..',
  '.G........G.',
  '.G........G.',
  'WWWWWWWWWWWW',
]

/** The sand's cells in a chamber, in the order sand settles: lowest row first, from the middle out. */
const settle = (rows: readonly number[], fromBottom: boolean) => {
  const order = fromBottom ? [...rows].sort((a, b) => b - a) : rows
  const out: [number, number][] = []
  for (const y of order) {
    const xs = insideOf(GLASS_HOUR, y).sort((a, b) => Math.abs(a - 5.5) - Math.abs(b - 5.5))
    for (const x of xs) out.push([x, y])
  }
  return out
}

const TOP_CHAMBER = settle([1, 2, 3, 4, 5], true)
const BOTTOM_CHAMBER = settle([6, 7, 8, 9, 10], true)

/**
 * An hourglass for a rate-limit window, 14×14 units: the sand below is the share used, the
 * sand above what is left, a thin stream between. Warn reddens the sand and quickens it;
 * critical trembles, with the last grains blinking.
 */
export function hourglassSvg(pct: number) {
  const level = levelOf(pct, LIMIT_AT)
  const sand = SAND[level]
  const pace = PACE[level]
  const used = Math.max(0, Math.min(100, pct))
  const below = Math.round((used / 100) * BOTTOM_CHAMBER.length)
  const above = TOP_CHAMBER.length - Math.round((used / 100) * TOP_CHAMBER.length)
  const dx = 1
  const dy = 1

  const frame = cells(GLASS_HOUR, { W: WOOD, G: GLASS }, dx, dy)
  const grains = (list: [number, number][]) => list.map(([x, y]) => rect(x + dx, y + dy, 1, 1, sand)).join('')
  const top = grains(TOP_CHAMBER.slice(0, above))
  const bottom = grains(BOTTOM_CHAMBER.slice(0, below))
  const topBlink = level === 'critical' ? pulse(1, 0.3, 0.6) : ''

  // The stream: grains falling from the neck to the heap, while there is sand above.
  let stream = ''
  if (above > 0 && below < BOTTOM_CHAMBER.length) {
    const heapTop = below > 0 ? Math.min(...BOTTOM_CHAMBER.slice(0, below).map(([, y]) => y)) : 11
    const dur = 0.7 / pace
    for (let i = 0; i < 3; i++)
      stream +=
        `<rect x="${5 + dx}" y="${6 + dy}" width="1" height="1" fill="${sand}">` +
        `<animate attributeName="y" values="${6 + dy};${heapTop - 1 + dy}" dur="${dur}s" begin="${(i * dur) / 3}s" ${forever}/></rect>`
  }

  const glow = levelRank(level) >= 2 ? halo(within(GLASS_HOUR, dx, dy), 14, 14, sand, 1.4 / pace) : ''
  return doc(14, 14, `${glow}<g>${level === 'critical' ? shake(1.2) : ''}<g>${topBlink}${top}</g>${bottom}${stream}${frame}</g>`)
}

// ---------- the alarm rune (the banner's mark) ----------

const RUNE = [
  '.....SS.....',
  '....SSSS....',
  '...SSRRSS...',
  '..SSSRRSSS..',
  '.SSSSRRSSSS.',
  'SSSSSRRSSSSS',
  'SSSSSRRSSSSS',
  '.SSSSRRSSSS.',
  '..SSSSSSSS..',
  '...SSRRSS...',
  '....SRRS....',
  '.....SS.....',
]

/**
 * A rune stone with a glowing `!`, 16×16 units: the mark of the pane's alarm banner. Its mark
 * breathes in the level's color; critical adds flashing rays and a tremble.
 */
export function runeSvg(level: Level) {
  const color = ALARM[level]
  const pace = PACE[level]
  const isMark = (x: number, y: number) => RUNE[y]?.[x] === 'R'
  const stone = relief(RUNE, { S: '#4a4468', R: '#241f38' }, 2, 2, { isFlat: isMark })
  const mark = `<g>${pulse(1, 0.35, 1.2 / pace)}${cells(RUNE, { R: color }, 2, 2)}</g>`
  let rays = ''
  if (levelRank(level) >= 2) {
    const spots: [number, number][] = [[7, 0], [8, 0], [0, 7], [0, 8], [15, 7], [15, 8], [7, 15], [8, 15], [2, 2], [13, 2], [2, 13], [13, 13]]
    rays = `<g fill="${color}" opacity="0">${`<animate attributeName="opacity" values="0;1;0" dur="${0.9 / pace}s" ${forever}/>`}${spots
      .map(([x, y]) => `<rect x="${x}" y="${y}" width="1" height="1"/>`)
      .join('')}</g>`
  }
  return doc(16, 16, `${rays}<g>${level === 'critical' ? shake(1) : ''}${stone}${mark}</g>`)
}

// ---------- the prompt cache: a flame while warm, embers as it fades, frost when cold ----------

const FLAME_FRAMES = [
  ['...R....', '...RR...', '..ROR...', '..ROOR..', '.ROYOR..', '.ROYYOR.', 'ROYWYYOR', 'ROYWWYOR', '.ROYYOR.', '..RRRR..'],
  ['....R...', '...RR...', '...ROR..', '..ROOR..', '..ROYOR.', '.ROYYOR.', 'ROYYWYOR', 'ROYWWYOR', '.ROYYOR.', '..RRRR..'],
  ['..R.....', '..RR....', '..ROR...', '.ROOR...', '.ROYOR..', '.ROYYOR.', 'ROYWYYOR', 'ROYWWYOR', '.ROYYOR.', '..RRRR..'],
]
const FLAME: Palette = { R: '#e5534b', O: '#ff9a3d', Y: '#ffd84a', W: '#fff3b0' }

const SNOWFLAKE = ['....I....', '.I..I..I.', '..I.I.I..', '...III...', 'IIIIwIIII', '...III...', '..I.I.I..', '.I..I..I.', '....I....']
const ICE: Palette = { I: '#a8d8ff', w: '#ffffff' }

export type CacheState = 'warm' | 'fading' | 'cold'

/**
 * The prompt cache, 10×10 units: a flickering flame while warm, embers and a curl of smoke in
 * its last minute, a frost crystal once cold. `isFreezing` plays the change to cold once: the
 * flame dies and the frost grows from its heart outward.
 */
export function cacheSvg(state: CacheState, isFreezing = false) {
  // A flame is light, not a thing: no side, only a glow from its heart.
  const heart = `<ellipse cx="5" cy="7" rx="2.6" ry="2.4" fill="#fff3b0" fill-opacity="0.22" shape-rendering="geometricPrecision">${pulse(1, 0.4, 0.9)}</ellipse>`
  const flame = flipbook(FLAME_FRAMES.map(f => cells(f, FLAME, 1, 0)), 0.45) + heart
  if (state === 'warm') return doc(10, 10, flame)
  if (state === 'fading') {
    const embers = relief(['...R....', '..ROR.R.', '.ROYOROR', 'ROYWYYOR', '.RRRRRR.'], FLAME, 1, 5, { depth: 0.5 })
    const smoke =
      `<rect x="4" y="6" width="1" height="1" fill="#9aa4b1" opacity="0">` +
      `<animate attributeName="y" values="6;0" dur="1.8s" ${forever}/>` +
      `<animate attributeName="opacity" values="0;0.7;0" dur="1.8s" ${forever}/></rect>`
    return doc(10, 10, `<g>${pulse(1, 0.45, 1.3)}${embers}</g>${smoke}`)
  }
  // Cold: the crystal, its tips glinting.
  const glint = `<g fill="#ffffff" opacity="0">${pulse(0, 1, 2.4)}<rect x="1" y="1" width="1" height="1"/><rect x="8" y="8" width="1" height="1"/></g>`
  if (!isFreezing) return doc(10, 10, relief(SNOWFLAKE, ICE, 0.5, 0.5, { depth: 0.5 }) + glint)
  // Freezing: the flame fades, the crystal grows ring by ring from its heart, a frost ring spreads.
  const dying = `<g>${`<animate attributeName="opacity" values="1;0" dur="0.35s" fill="freeze"/>`}${flame}</g>`
  let grow = ''
  SNOWFLAKE.forEach((row, y) =>
    row.split('').forEach((ch, x) => {
      const color = ICE[ch]
      if (!color) return
      const ring = Math.max(Math.abs(x - 4), Math.abs(y - 4))
      grow +=
        `<rect x="${x + 0.5}" y="${y + 0.5}" width="1" height="1" fill="${color}" opacity="0">` +
        `<set attributeName="opacity" to="1" begin="${(0.3 + ring * 0.09).toFixed(2)}s" fill="freeze"/></rect>`
    }),
  )
  const ring =
    `<rect x="5" y="5" width="0" height="0" fill="none" stroke="#a8d8ff" stroke-width="0.6" opacity="0">` +
    `<animate attributeName="x" values="5;0" begin="0.3s" dur="0.6s" fill="freeze"/><animate attributeName="y" values="5;0" begin="0.3s" dur="0.6s" fill="freeze"/>` +
    `<animate attributeName="width" values="0;10" begin="0.3s" dur="0.6s" fill="freeze"/><animate attributeName="height" values="0;10" begin="0.3s" dur="0.6s" fill="freeze"/>` +
    `<animate attributeName="opacity" values="1;0" begin="0.3s" dur="0.6s" fill="freeze"/></rect>`
  // Grown, it is the crystal the cold cache shows from then on, its depth and all.
  const whole = `<g opacity="0"><set attributeName="opacity" to="1" begin="0.75s" fill="freeze"/>${relief(SNOWFLAKE, ICE, 0.5, 0.5, { depth: 0.5 })}</g>`
  return doc(10, 10, dying + grow + whole + ring + glint)
}

// ---------- one-shots for the guild's sprites (in the sprites' own units) ----------

/**
 * A level-up laid over a hero's sprite: a white flash, two gold rings spreading out, gold
 * sparks rising. About 1.4 s, then gone.
 */
export function levelUpFx() {
  const flash =
    `<rect x="0" y="0" width="18" height="18" fill="#ffffff" opacity="0">` +
    `<animate attributeName="opacity" values="0;0.55;0" dur="0.35s" fill="freeze"/></rect>`
  const ring = (begin: number) =>
    `<rect x="9" y="10" width="0" height="0" fill="none" stroke="${GOLD}" stroke-width="1" opacity="0">` +
    `<animate attributeName="x" values="9;0.5" begin="${begin}s" dur="0.8s" fill="freeze"/>` +
    `<animate attributeName="y" values="10;1.5" begin="${begin}s" dur="0.8s" fill="freeze"/>` +
    `<animate attributeName="width" values="0;17" begin="${begin}s" dur="0.8s" fill="freeze"/>` +
    `<animate attributeName="height" values="0;16" begin="${begin}s" dur="0.8s" fill="freeze"/>` +
    `<animate attributeName="opacity" values="1;0" begin="${begin}s" dur="0.8s" fill="freeze"/></rect>`
  let sparks = ''
  ;[2, 6, 12, 15].forEach((x, i) => {
    const begin = (0.15 + i * 0.12).toFixed(2)
    sparks +=
      `<rect x="${x}" y="16" width="1" height="1" fill="${GOLD}" opacity="0">` +
      `<animate attributeName="y" values="16;0" begin="${begin}s" dur="0.9s" fill="freeze"/>` +
      `<animate attributeName="opacity" values="1;1;0" keyTimes="0;0.6;1" begin="${begin}s" dur="0.9s" fill="freeze"/></rect>`
  })
  // An arrow up, rising out of the hero.
  const arrow =
    `<g fill="${GOLD}" opacity="0">` +
    `<animateTransform attributeName="transform" type="translate" values="0 6;0 -2" begin="0.2s" dur="1s" fill="freeze"/>` +
    `<animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.15;0.7;1" begin="0.2s" dur="1s" fill="freeze"/>` +
    `<rect x="8" y="2" width="2" height="1"/><rect x="7" y="3" width="4" height="1"/><rect x="6" y="4" width="6" height="1"/>` +
    `<rect x="8" y="5" width="2" height="2"/></g>`
  return flash + ring(0.05) + ring(0.35) + sparks + arrow
}

/** A sprite with a one-shot laid over it: the sprite's own SVG, the overlay last. */
export const withFx = (sprite: string, overlay: string) => sprite.replace(/<\/svg>$/, `${overlay}</svg>`)

const GHOST = ['.www.', 'wkwkw', 'wwwww', 'wwwww', 'wwwww', 'w.w.w']

/**
 * A hero's fall: its sprite tips over, and a little ghost rises out of it and floats away.
 * Takes the type and rank as `spriteSvg` does; about 2 s, then the sprite lies still.
 */
export function fallSvg(type: string, isMain: boolean, tier = 0, theme: ThemeId = 'fantasy') {
  const { ground, hero, extra } = spriteParts(type, 'failed', isMain, tier, theme)
  // It turns about its right foot and slides back, to lie along its stand.
  const spline = 'calcMode="spline" keyTimes="0;1" keySplines="0.5 0 1 1" dur="0.55s" fill="freeze"'
  const slide = `<animateTransform attributeName="transform" type="translate" values="0 0;-12 0" ${spline}/>`
  const tip = `<animateTransform attributeName="transform" type="rotate" values="0 14 18;80 14 18" ${spline}/>`
  const ghost =
    `<g opacity="0">` +
    `<animateTransform attributeName="transform" type="translate" values="7 10;6 4;8 -2;7 -8" begin="0.5s" dur="1.6s" fill="freeze"/>` +
    `<animate attributeName="opacity" values="0;0.85;0.85;0" keyTimes="0;0.15;0.7;1" begin="0.5s" dur="1.6s" fill="freeze"/>` +
    `${cells(GHOST, { w: '#f0f4ff', k: '#2a2f3a' })}</g>`
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${SPRITE_BOX}" shape-rendering="crispEdges">` +
    `${ground}<g>${slide}<g>${tip}${hero}</g></g>${extra}${ghost}</svg>`
  )
}

const CROWN = ['G.G.G', 'GGGGG', 'GRGBG', 'GGGGG']

/**
 * A promotion's confetti over the guild's header, `w`×`h` units: a crown pops up in the middle
 * and a burst of confetti flies up and rains down. About 2.6 s, then gone.
 */
export function confettiSvg(w = 60, h = 24, seed = 1) {
  const r = rng(seed)
  const colors = [GOLD, '#e5534b', '#7aa2f7', '#7fd36b', '#ffffff', '#d97757']
  const cx = w / 2
  let bits = ''
  for (let i = 0; i < 40; i++) {
    const dx = (r() - 0.5) * w * 0.9
    const up = 3 + r() * (h * 0.4)
    const y0 = h * 0.55
    const dur = (1.6 + r() * 1).toFixed(2)
    const begin = (r() * 0.25).toFixed(2)
    const color = colors[i % colors.length]!
    const tall = r() < 0.5 ? 2 : 1
    bits +=
      `<rect x="${cx}" y="${y0}" width="1" height="${tall}" fill="${color}" opacity="0">` +
      `<animate attributeName="x" values="${cx};${(cx + dx * 0.6).toFixed(1)};${(cx + dx).toFixed(1)}" keyTimes="0;0.25;1" begin="${begin}s" dur="${dur}s" fill="freeze"/>` +
      `<animate attributeName="y" values="${y0};${(y0 - up).toFixed(1)};${h + 2}" keyTimes="0;0.25;1" begin="${begin}s" dur="${dur}s" fill="freeze"/>` +
      `<animate attributeName="opacity" values="1;1;0" keyTimes="0;0.85;1" begin="${begin}s" dur="${dur}s" fill="freeze"/>` +
      `<animate attributeName="height" values="${tall};${3 - tall};${tall}" dur="0.3s" ${forever}/></rect>`
  }
  const crown =
    `<g transform="translate(${cx} ${h * 0.45})"><g opacity="1">` +
    `<animateTransform attributeName="transform" type="scale" values="0;1.4;1;1" keyTimes="0;0.15;0.25;1" dur="2.6s" fill="freeze"/>` +
    `<animate attributeName="opacity" values="1;1;0" keyTimes="0;0.8;1" dur="2.6s" fill="freeze"/>` +
    `${relief(CROWN, { G: GOLD, R: '#e5534b', B: '#7aa2f7' }, -2.5, -2)}</g></g>`
  return doc(w, h, bits + crown)
}

/**
 * Coins spilling out of the purse, `w`×`h` units: for a costly request, over the spend's big
 * figure. They fly up from the bottom middle, spin and fall away. About 1.5 s, then gone.
 */
export function coinsSvg(w = 40, h = 20, seed = 3) {
  const r = rng(seed)
  let coins = ''
  for (let i = 0; i < 9; i++) {
    const x0 = w / 2 - 1
    const y0 = h - 3
    const dx = (r() - 0.5) * w * 0.8
    const up = h * (0.35 + r() * 0.4)
    const begin = (i * 0.05).toFixed(2)
    const dur = (1 + r() * 0.4).toFixed(2)
    const path = [0, 0.25, 0.5, 0.75, 1]
      .map(t => `${(x0 + dx * t).toFixed(1)} ${(y0 - 4 * up * t * (1 - t) + t * t * 6).toFixed(1)}`)
      .join(';')
    // A coin spins: wide, then a sliver, then wide.
    const spin = flipbook([relief(['GY', 'Gg'], { G: GOLD, Y: '#fff3b0', g: '#d4a017' }, 0, 0, { depth: 0.5 }), relief(['Y', 'g'], { Y: '#fff3b0', g: '#d4a017' }, 0.5, 0, { depth: 0.5 })], 0.3)
    coins +=
      `<g opacity="0"><animateTransform attributeName="transform" type="translate" values="${path}" begin="${begin}s" dur="${dur}s" fill="freeze"/>` +
      `<animate attributeName="opacity" values="1;1;0" keyTimes="0;0.8;1" begin="${begin}s" dur="${dur}s" fill="freeze"/>${spin}</g>`
  }
  return doc(w, h, coins)
}
