import type { HeroStatus, ThemeId } from '../types'
import { CYBERPUNK_ART, CYBERPUNK_EMOJI } from './cyberpunk-art'
import { STAR_WARS_ART, STAR_WARS_EMOJI } from './star-wars-art'
import { STEAMPUNK_ART, STEAMPUNK_EMOJI } from './steampunk-art'

/**
 * Pixel heroes for the crew: 16×16 sprites built from one body and a head of each kind's own,
 * drawn as SVG with a pose for the hero's status (SMIL, so it moves with no redraw).
 * A hero's rank adds to its look, one piece a step: a belt, pauldrons, a cape, an aura, and
 * gold for a legend. The terminal has no Svg: it shows the emoji in `EMOJI` instead.
 */

export type Art = {
  /** Rows 0–4: the hat, hood or helmet. */
  top: string[]
  /** Rows 5–15, for one that is not built like the others: else the shared body. */
  body?: string[]
  /** Rows drawn over the rest, by row: '.' leaves what is under it. */
  over?: Record<number, string>
  palette: Record<string, string>
  /** The cape's colors, light and dark, where the usual crimson would melt into the hero. */
  cape?: [string, string]
}

const BODY = [
  '.....SSSSSS.....',
  '.....SKSSKS.....',
  '.....SSSSSS.....',
  '......SSSS......',
  '....CCCCCCCC....',
  '...CCCCCCCCCC...',
  '..SCCCCCCCCCCS..',
  '...CCcCCCCcCC...',
  '...CCCCCCCCCC...',
  '....cc....cc....',
  '....KK....KK....',
]

const SKIN = '#f5cfa5'
const BOOT = '#2a1f1a'

const ART: Record<string, Art> = {
  // Claude: a wizard in the house orange, a staff with a star.
  wizard: {
    top: ['.......HH.......', '......HHHH......', '.....HHAHHH.....', '....HHHHHHHH....', '..hhhhhhhhhhhh..'],
    over: {
      3: '..............AA',
      4: '..............AA',
      5: '..............B.',
      6: '..............B.',
      7: '..............B.',
      8: '.....WWWWWW...B.',
      9: '......WWWW....B.',
      10: '.......WW.....B.',
      11: '..............B.',
      12: '..............B.',
      13: '..............B.',
    },
    palette: { H: '#d97757', h: '#b5603f', A: '#ffd84a', S: SKIN, K: BOOT, C: '#d97757', c: '#a14f33', W: '#ececec', B: '#8b5a2b' },
  },
  // Explore: a scout in a green hood with a spyglass.
  scout: {
    top: ['................', '................', '.....HHHHHH.....', '....HHHHHHHH....', '....HhhhhhhH....'],
    over: {
      5: '....H......H....',
      6: '....H......H....',
      7: '....H......H....',
      10: '............LLAA',
    },
    palette: { H: '#4f8f4f', h: '#35663a', S: SKIN, K: BOOT, C: '#6b8e4e', c: '#4a6536', L: '#8a6a3a', A: '#c9d1d9' },
  },
  // Plan: a navigator in a tricorn with a map.
  navigator: {
    top: ['................', '................', '...hHHHHHHHHh...', '..hHHHAAHHHHHh..', '.hhhhhhhhhhhhhh.'],
    over: { 10: 'MM..............', 11: 'Mm..............', 12: 'MM..............' },
    palette: { H: '#2f4f7f', h: '#1f3557', A: '#ffd84a', S: SKIN, K: BOOT, C: '#3d6ea8', c: '#2a4f7a', M: '#f1e3b5', m: '#c25b4a' },
  },
  // general-purpose: a robot.
  robot: {
    top: ['.......AA.......', '........H.......', '....HHHHHHHH....', '....HhhhhhhH....', '....HhEhhEhH....'],
    over: {
      5: '....HhhhhhhH....',
      6: '....HhMMMMhH....',
      7: '....HHHHHHHH....',
      8: '......HHHH......',
    },
    palette: { H: '#9aa4b1', h: '#5c6672', E: '#5ee0ff', M: '#2a2f36', A: '#ff5d5d', S: '#9aa4b1', K: '#3a3f46', C: '#7d8794', c: '#545c66' },
  },
  // claude: a knight with a sword.
  knight: {
    top: ['.......AA.......', '.....HHAHH......', '....HHHHHHHH....', '....HhhhhhhH....', '....HHHHHHHH....'],
    over: {
      5: '....H......H..L.',
      6: '....H......H..L.',
      7: '..............L.',
      8: '..............L.',
      9: '..............L.',
      10: '..............L.',
      11: '.............AAA',
      12: '..............B.',
    },
    palette: { H: '#b8c2cc', h: '#6b7682', A: '#d94a4a', S: SKIN, K: BOOT, C: '#8f9aa6', c: '#5f6a75', L: '#e6edf3', B: '#6b4a2b' },
  },
  // teammate: a green visitor with antennae.
  alien: {
    top: ['....A......A....', '.....H....H.....', '......HHHH......', '.....HHHHHH.....', '....HHHHHHHH....'],
    over: { 6: '.....KKSSKK.....' },
    palette: { H: '#7fd36b', A: '#ffd84a', S: '#7fd36b', K: '#14210f', C: '#6a4fb0', c: '#4b3780' },
  },
  rogue: {
    top: ['................', '......HHHH......', '.....HHHHHH.....', '....HHHHHHHH....', '....HhhhhhhH....'],
    over: { 5: '....H......H....', 6: '....HMMMMMMH....', 11: '.............SL.', 12: '..............L.' },
    palette: { H: '#5b3f8c', h: '#3c2a5e', M: '#2a1f3a', S: SKIN, K: BOOT, C: '#4a3570', c: '#33244f', L: '#d9dee5' },
  },
  bard: {
    top: ['..........A.....', '.........A......', '....HHHHHHHH....', '...HHHHHHHHHH...', '....hhhhhhhh....'],
    over: { 10: '.............LL.', 11: '............LLLL', 12: '.............LL.' },
    palette: { H: '#c0392b', h: '#8e2a20', A: '#f4f4f4', S: SKIN, K: BOOT, C: '#e0a03a', c: '#a8742a', L: '#8b5a2b' },
  },
  monk: {
    top: ['................', '................', '......SSSS......', '....SSSSSSSS....', '....HHHHHHHH....'],
    over: { 11: '..............B.', 12: '..............B.', 13: '..............B.' },
    palette: { H: '#d94a4a', S: SKIN, K: BOOT, C: '#e08a2e', c: '#b06a1e', B: '#8b5a2b' },
  },
  dragon: {
    top: ['................', '....A......A....', '....AA....AA....', '.....SSSSSS.....', '....SSSSSSSS....'],
    over: { 6: '.....SESSES.....', 12: '.............SS.', 13: '..............SS' },
    palette: { A: '#f1e3b5', S: '#d9534f', E: '#ffd84a', K: '#5a1f1d', C: '#b33c38', c: '#7f2826' },
    cape: ['#e0a03a', '#a8742a'],
  },
}

/** The type of a hero that is a session of its own, started from this one: a guild envoy. */
export const ENVOY = 'envoy'

/** Which sprite each agent type wears. */
const KIND: Record<string, string> = {
  main: 'wizard',
  Explore: 'scout',
  Plan: 'navigator',
  'general-purpose': 'robot',
  claude: 'knight',
  teammate: 'alien',
  [ENVOY]: 'bard',
}
const SPARE = ['rogue', 'bard', 'monk', 'dragon']

/** The terminal's stand-in for each sprite. */
const EMOJI: Record<string, string> = {
  wizard: '🧙',
  scout: '🔭',
  navigator: '🧭',
  robot: '🤖',
  knight: '🛡',
  alien: '👾',
  rogue: '🥷',
  bard: '🎻',
  monk: '🧘',
  dragon: '🐉',
}

/** A string's stable number: the same text always gives the same one. */
export const hashOf = (text: string) => {
  let hash = 0
  for (const c of text) hash = (hash * 31 + c.charCodeAt(0)) | 0
  return Math.abs(hash)
}

/** The sprite an agent type wears; an unknown type always gets the same spare one. */
export const kindOf = (type: string) => KIND[type] ?? SPARE[hashOf(type) % SPARE.length] ?? 'robot'

/** Each theme's sprites and their emoji, by the same kinds. */
const LOOKS: Record<ThemeId, { art: Record<string, Art>; emoji: Record<string, string> }> = {
  fantasy: { art: ART, emoji: EMOJI },
  starwars: { art: STAR_WARS_ART, emoji: STAR_WARS_EMOJI },
  cyberpunk: { art: CYBERPUNK_ART, emoji: CYBERPUNK_EMOJI },
  steampunk: { art: STEAMPUNK_ART, emoji: STEAMPUNK_EMOJI },
}

const artOf = (kind: string, theme: ThemeId) => LOOKS[theme].art[kind] ?? LOOKS[theme].art.robot!

export const emojiOf = (type: string, theme: ThemeId = 'fantasy') => LOOKS[theme].emoji[kindOf(type)] ?? '🤖'

// ---------- what a rank adds: each step keeps the ones below it ----------
// Their letters are ones no hero's palette uses.

/** Squire: a leather belt with a gold buckle, between the hands. */
const BELT = { 11: '...bbbbGGbbbb...' }

/** Knight: steel pauldrons, a pixel wider than the shoulders. */
const PAULDRONS = { 9: '...PPP....PPP...', 10: '..pPp......pPp..' }

/** Veteran: a cape behind the hero, seen only where nothing else is. */
const CAPE = {
  11: '.RRRRRRRRRRRRRR.',
  12: '.RRRRRRRRRRRRRR.',
  13: '.RRRRRRRRRRRRRR.',
  14: '.rrrrrrrrrrrrrr.',
}

const RANK_COLORS: Record<string, string> = {
  b: '#4a2f1b',
  G: '#ffd84a',
  P: '#e6edf3',
  p: '#56606b',
  R: '#b3262d',
  r: '#7a1a1f',
}

/** Legend: the steel turns to gold. */
const GILDED: Record<string, string> = { P: '#ffe27a', p: '#d4a017' }

/** Master: the aura behind the hero; a legend's burns gold, and so does its outline. */
const AURA = '#7aa2f7'
const AURA_GOLD = '#ffd84a'
const GLOW = '#ffc83d'

const rankPalette = (art: Art, tier: number) => ({
  ...art.palette,
  ...RANK_COLORS,
  ...(art.cape ? { R: art.cape[0], r: art.cape[1] } : {}),
  ...(tier >= 5 ? GILDED : {}),
})

/** Lays a layer over the rows; one laid `under` fills only what is still empty. */
const paint = (rows: string[][], layer: Record<number, string>, isUnder = false) => {
  for (const [at, line] of Object.entries(layer)) {
    const row = rows[Number(at)]
    if (!row) continue
    line.split('').forEach((ch, x) => {
      if (ch !== '.' && x < 16 && (!isUnder || row[x] === '.')) row[x] = ch
    })
  }
}

/**
 * The 16 rows of a sprite: its head over the shared body, its rank's armor over both, its own
 * extras (staff, beard, weapon) over that, and a veteran's cape behind it all.
 */
export const pixels = (kind: string, tier = 0, theme: ThemeId = 'fantasy') => {
  const art = artOf(kind, theme)
  const rows = [...art.top, ...(art.body ?? BODY)].map(r => r.padEnd(16, '.').slice(0, 16).split(''))
  if (tier >= 1) paint(rows, BELT)
  if (tier >= 2) paint(rows, PAULDRONS)
  paint(rows, art.over ?? {})
  if (tier >= 3) paint(rows, CAPE, true)
  return rows.map(r => r.join(''))
}

const grey = (hex: string) => {
  const n = parseInt(hex.slice(1), 16)
  const y = Math.round(0.3 * ((n >> 16) & 255) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255))
  const v = Math.round(y * 0.7 + 30)
    .toString(16)
    .padStart(2, '0')
  return `#${v}${v}${v}`
}

/** One rect per run of a color along a row, offset by (dx, dy). */
const rects = (rows: string[], palette: Record<string, string>, dx: number, dy: number, isGrey: boolean) => {
  let out = ''
  rows.forEach((row, y) => {
    let x = 0
    while (x < row.length) {
      const ch = row[x]!
      let end = x + 1
      while (end < row.length && row[end] === ch) end++
      const color = palette[ch]
      if (ch !== '.' && color) {
        out += `<rect x="${x + dx}" y="${y + dy}" width="${end - x}" height="1" fill="${isGrey ? grey(color) : color}"/>`
      }
      x = end
    }
  })
  return out
}

/** A small mark in the corner above the head: z for sleep, a star for the finish, x for a fall. */
const mark = (shape: string[], color: string, x: number, y: number, anim = '') =>
  `<g fill="${color}">${anim}${rects(shape, { '#': color }, x, y, false)}</g>`

const Z = ['###', '..#', '.#.', '#..', '###']
const STAR = ['.#.', '###', '.#.']
const X = ['#.#', '.#.', '#.#']

const blink = (dur: string, begin = '0s') =>
  `<animate attributeName="opacity" values="1;0.15;1" dur="${dur}" begin="${begin}" repeatCount="indefinite"/>`

/** The cells the status marks and sparks use: an aura or a glow keeps out of them. */
const isMarkCell = (x: number, y: number) => (x >= 14 && y <= 4) || (x === 0 && y === 4) || (x === 17 && y === 7)

/** An 18×18 sheet with '#' where `at` holds, the marks' cells left clear. */
const sheet = (at: (x: number, y: number) => boolean) =>
  Array.from({ length: 18 }, (_, y) =>
    Array.from({ length: 18 }, (_, x) => (at(x, y) && !isMarkCell(x, y) ? '#' : '.')).join(''),
  )

/** A soft disk of light behind the hero, breathing; small enough to stay clear of the marks' corner. */
const aura = (color: string, isGrey: boolean) =>
  `<g opacity="0.45"><animate attributeName="opacity" values="0.45;0.2;0.45" dur="2.4s" repeatCount="indefinite"/>` +
  `${rects(sheet((x, y) => (x + 0.5 - 9) ** 2 + (y + 0.5 - 10.5) ** 2 <= 60), { '#': color }, 0, 0, isGrey)}</g>`

/** A one-pixel line of light around the sprite's outline, pulsing. */
const glow = (sprite: string[], color: string, isGrey: boolean) => {
  const isFilled = (x: number, y: number) => (sprite[y - 2]?.[x - 1] ?? '.') !== '.'
  const ring = sheet(
    (x, y) => !isFilled(x, y) && (isFilled(x - 1, y) || isFilled(x + 1, y) || isFilled(x, y - 1) || isFilled(x, y + 1)),
  )
  return (
    `<g><animate attributeName="opacity" values="1;0.35;1" dur="1.6s" repeatCount="indefinite"/>` +
    `${rects(ring, { '#': color }, 0, 0, isGrey)}</g>`
  )
}

/**
 * The hero as an SVG document, 18×18 units: the sprite at (1, 2), room above it for a mark.
 * Running bounces with sparks; idle breathes and sleeps; waiting pulses; done holds a star.
 * `tier` is the hero's rank, 0 for a recruit up to 5 for a legend: each step adds to the look.
 */
export function spriteSvg(type: string, status: HeroStatus, isMain: boolean, tier = 0, theme: ThemeId = 'fantasy') {
  const kind = kindOf(type)
  const art = artOf(kind, theme)
  const isDown = status === 'failed' || status === 'killed'
  const sprite = pixels(kind, tier, theme)
  // A master's aura and a legend's glow sit behind the sprite, in its group: they move with it.
  const light =
    (tier >= 4 ? aura(tier >= 5 ? AURA_GOLD : AURA, isDown) : '') + (tier >= 5 ? glow(sprite, GLOW, isDown) : '')
  const body = light + rects(sprite, rankPalette(art, tier), 1, 2, isDown)

  let move = ''
  let extra = ''
  let opacity = ''
  switch (status) {
    case 'running':
      move = '<animateTransform attributeName="transform" type="translate" values="0 0;0 -1;0 0" dur="0.45s" repeatCount="indefinite"/>'
      extra =
        mark(['#'], '#ffd84a', 0, 4, blink('0.6s')) +
        mark(['#'], '#ffd84a', 17, 7, blink('0.6s', '0.3s')) +
        mark(['#'], '#ffffff', 16, 1, blink('0.9s', '0.15s'))
      break
    case 'idle':
      move = '<animateTransform attributeName="transform" type="translate" values="0 0;0 0.5;0 0" dur="2.6s" repeatCount="indefinite"/>'
      if (isMain) extra = mark(Z, '#7aa2f7', 14, 0, blink('2.6s'))
      break
    case 'pending':
    case 'waiting':
      opacity = '<animate attributeName="opacity" values="1;0.45;1" dur="1.4s" repeatCount="indefinite"/>'
      break
    case 'completed':
      extra = mark(STAR, '#ffd84a', 15, 0, blink('1.8s'))
      break
    default:
      extra = mark(X, '#e5534b', 15, 0)
  }

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 18 18" shape-rendering="crispEdges">` +
    `<g${isDown ? ' opacity="0.6"' : ''}>${opacity}${move}${body}</g>${extra}</svg>`
  )
}
