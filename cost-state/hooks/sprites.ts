import type { HeroStatus, ThemeId } from '../types'
import { CYBERPUNK_ART, CYBERPUNK_EMOJI } from './cyberpunk-art'
import { grey, relief, shade } from './relief'
import { STAR_WARS_ART, STAR_WARS_EMOJI } from './star-wars-art'
import { STEAMPUNK_ART, STEAMPUNK_EMOJI } from './steampunk-art'

/**
 * Pixel heroes for the crew: 16×16 sprites built from one body and a head of each kind's own,
 * given depth by `relief` and drawn as SVG on a small stand, with a pose for the hero's status (SMIL, so it moves with no redraw).
 * A hero's rank adds to its look, one piece a step: a belt, pauldrons, a cape, an aura, and
 * gold for a legend. The terminal has no Svg: it shows the emoji in `EMOJI` instead.
 */

/**
 * Where a hero looks from: each eye as `[x, y, width, height]` in the sprite's cells, and the
 * letter seen where one is shut or has moved. A lamp, visor or lens flickers where an eye blinks.
 */
export type Eyes = {
  at: [number, number, number, number][]
  under: string
  /** The eyes' own color, where the rows below draw none. */
  color?: string
  isLamp?: boolean
}

export type Art = {
  /** Rows 0–4: the hat, hood or helmet. */
  top: string[]
  /** Rows 5–15, for one that is not built like the others: else the shared body. */
  body?: string[]
  /** Rows drawn over the rest, by row: '.' leaves what is under it. */
  over?: Record<number, string>
  palette: Record<string, string>
  /** The eyes, for one whose face is not the shared body's. */
  eyes?: Eyes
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

/** The shared body's eyes. */
const EYES: Eyes = { at: [[6, 6, 1, 1], [9, 6, 1, 1]], under: 'S' }

export const eyesOf = (kind: string, theme: ThemeId = 'fantasy') => artOf(kind, theme).eyes ?? EYES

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
    eyes: { at: [[6, 4, 1, 1], [9, 4, 1, 1]], under: 'h', isLamp: true },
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
    eyes: { at: [[5, 6, 2, 1], [9, 6, 2, 1]], under: 'S' },
    palette: { H: '#7fd36b', A: '#ffd84a', S: '#7fd36b', K: '#14210f', C: '#6a4fb0', c: '#4b3780' },
  },
  rogue: {
    top: ['................', '......HHHH......', '.....HHHHHH.....', '....HHHHHHHH....', '....HhhhhhhH....'],
    over: { 5: '....H......H....', 6: '....HMMMMMMH....', 11: '.............SL.', 12: '..............L.' },
    eyes: { at: [[6, 6, 1, 1], [9, 6, 1, 1]], under: 'M', color: '#f4f4f4' },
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
export const pixels = (kind: string, tier = 0, theme: ThemeId = 'fantasy', hasCape = tier >= 3) => {
  const art = artOf(kind, theme)
  const rows = [...art.top, ...(art.body ?? BODY)].map(r => r.padEnd(16, '.').slice(0, 16).split(''))
  if (tier >= 1) paint(rows, BELT)
  if (tier >= 2) paint(rows, PAULDRONS)
  paint(rows, art.over ?? {})
  if (hasCape) paint(rows, CAPE, true)
  return rows.map(r => r.join(''))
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

/** The stand's top by rank: stone, wood, steel, crimson, the master's blue, a legend's gold. */
const STAND = ['#6b6f78', '#8b5a2b', '#9aa4b1', '#a8323a', '#4f6fc4', '#e0a92e']

/** The stand under the hero's feet: a low round block. */
const stand = (tier: number, isGrey: boolean) => {
  const top = STAND[Math.min(tier, STAND.length - 1)]!
  const palette = { l: shade(top, 0.4), t: top, s: shade(top, -0.45), d: shade(top, -0.62) }
  return rects(['..llllllllllll..', 'lttttttttttttttt', '.sssssssssdddddd'], palette, 1, 17, isGrey)
}

/** The hero's shadow on its stand; it draws in as the hero leaps. */
const shadow = (isLeaping: boolean) =>
  `<ellipse cx="9.5" cy="18" rx="5.5" ry="0.8" fill="#000" fill-opacity="0.35">` +
  (isLeaping ? '<animate attributeName="rx" values="5.5;4;5.5" dur="0.45s" repeatCount="indefinite"/>' : '') +
  '</ellipse>'

/** A hero on the shared body throws up each hand that holds nothing. */
const cheering = (rows: readonly string[]) => {
  const grid = rows.map(r => r.split(''))
  const at = (x: number, y: number) => grid[y]?.[x] ?? '.'
  for (const [hand, out] of [[2, 1], [13, 14]] as const) {
    const isFree = at(hand, 11) === 'S' && at(out, 11) === '.' && [8, 9].every(y => at(hand, y) === '.')
    if (!isFree) continue
    grid[11]![hand] = '.'
    grid[10]![hand] = 'C'
    grid[9]![hand] = 'C'
    grid[8]![hand] = 'S'
  }
  return grid.map(r => r.join(''))
}

const forever = 'repeatCount="indefinite"'

/** The eyes over the face, at (1, 2) as the sprite is: how a hero looks tells its state. */
const look = (art: Art, front: readonly string[], status: HeroStatus) => {
  const eyes = art.eyes ?? EYES
  const colorAt = (x: number, y: number) => eyes.color ?? art.palette[front[y]?.[x] ?? '.'] ?? '#000000'
  const open = eyes.at
    .map(([x, y, w, h]) =>
      Array.from({ length: h }, (_, dy) =>
        Array.from({ length: w }, (_, dx) => `<rect x="${x + dx + 1}" y="${y + dy + 2}" width="1" height="1" fill="${colorAt(x + dx, y + dy)}"/>`).join(''),
      ).join(''),
    )
    .join('')
  if (eyes.isLamp) {
    // A lamp burns low asleep, flickers at work, swells as it waits, and is out when the hero is down.
    switch (status) {
      case 'failed':
      case 'killed':
        return ''
      case 'idle':
        return `<g opacity="0.3">${open}</g>`
      case 'running':
        return `<g><animate attributeName="opacity" values="1;0.55;1;0.8;1;1" keyTimes="0;0.06;0.12;0.18;0.24;1" dur="1.9s" ${forever}/>${open}</g>`
      case 'completed':
        return `<g>${open}</g>`
      default:
        return `<g><animate attributeName="opacity" values="1;0.4;1" dur="1.4s" ${forever}/>${open}</g>`
    }
  }
  /** A line drawn in place of each eye, around its middle. */
  const lines = (d: string) =>
    eyes.at
      .map(
        ([x, y, w, h]) =>
          `<path transform="translate(${x + 1 + w / 2} ${y + 2 + h / 2})" d="${d}" fill="none" stroke="${status === 'failed' || status === 'killed' ? grey(colorAt(x, y)) : colorAt(x, y)}" stroke-width="0.5" shape-rendering="geometricPrecision"/>`,
      )
      .join('')
  switch (status) {
    case 'failed':
    case 'killed':
      return lines('M-.7-.7L.7.7M.7-.7L-.7.7')
    case 'idle':
      return lines('M-.7.2H.7')
    case 'completed':
      return lines('M-.8.4L0-.5L.8.4')
    case 'running':
      // A glance to one side and the other, and a blink between them.
      return (
        `<g><animateTransform attributeName="transform" type="translate" values="0 0;0.5 0;0 0;-0.5 0" keyTimes="0;0.3;0.5;0.8" calcMode="discrete" dur="3.2s" ${forever}/>` +
        `<animate attributeName="opacity" values="1;0;1" keyTimes="0;0.5;0.55" calcMode="discrete" dur="3.2s" ${forever}/>${open}</g>`
      )
    default:
      // Eyes up, on whoever is to answer.
      return (
        `<g transform="translate(0 -0.5)"><animate attributeName="opacity" values="1;0;1" keyTimes="0;0.6;0.65" calcMode="discrete" dur="2.8s" ${forever}/>` +
        `${open}</g>`
      )
  }
}

/** The sprite with depth: the cape a piece of its own behind the hero, whose shadow falls on it. */
const figure = (kind: string, status: HeroStatus, tier: number, theme: ThemeId) => {
  const art = artOf(kind, theme)
  const isGrey = status === 'failed' || status === 'killed'
  const palette = rankPalette(art, tier)
  const plain = pixels(kind, tier, theme, false)
  const front = status === 'completed' && !art.body ? cheering(plain) : plain
  const at = (x: number, y: number) => front[y]?.[x] ?? '.'
  const eyes = art.eyes ?? EYES
  const isEye = (x: number, y: number) => eyes.at.some(([ex, ey, w, h]) => x >= ex && x < ex + w && y >= ey && y < ey + h)
  const face = front.map((row, y) => [...row].map((ch, x) => (isEye(x, y) ? eyes.under : ch)).join(''))
  // What looks or shines keeps its plain color: the eyes, and the glass and mask about them.
  const isFlat = (x: number, y: number) => isEye(x, y) || (y === 6 && 'KEVLM'.includes(at(x, y)) && x > 3 && x < 12)
  // A hat or hood shades the brow; a head on the shared body, the chest.
  const isShaded = (x: number, y: number) =>
    (y === 5 && at(x, y) !== at(x, 4) && at(x, 4) !== '.') || (y === 9 && !art.body && x > 4 && x < 11)
  const hero = relief(face, palette, 1, 2, { isFlat, isShaded, isGrey }) + look(art, front, status)
  if (tier < 3) return hero
  const cape = pixels(kind, tier, theme).map((row, y) => [...row].map((ch, x) => (at(x, y) === '.' ? ch : '.')).join(''))
  return relief(cape, palette, 1, 2, { depth: 0.5, isGrey }) + hero
}

/** The sprites' view: the 18×18 field with a cell to its left and right and two below. */
export const SPRITE_BOX = '-1 0 20 20'

// The pane asks for the same few drawings at every tick while anyone works.
const drawn = new Map<string, string>()

/**
 * The hero as an SVG document: the sprite at (1, 2) of an 18×18 field, room above it for a mark,
 * and a margin around the field for its depth and its stand.
 * Running it leaps, looks about and throws sparks; idle it sleeps; waiting it looks up and sways;
 * done it cheers under a star; down it is gray, its eyes crossed.
 * `tier` is the hero's rank, 0 for a recruit up to 5 for a legend: each step adds to the look.
 */
export function spriteSvg(type: string, status: HeroStatus, isMain: boolean, tier = 0, theme: ThemeId = 'fantasy') {
  const key = [kindOf(type), status, isMain, tier, theme].join(':')
  const kept = drawn.get(key)
  if (kept) return kept
  const { ground, hero, extra } = spriteParts(type, status, isMain, tier, theme)
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${SPRITE_BOX}" shape-rendering="crispEdges">${ground}${hero}${extra}</svg>`
  drawn.set(key, svg)
  return svg
}

/** What `spriteSvg` stacks: the stand and the shadow on it, the hero in its pose, the marks over it. */
export function spriteParts(type: string, status: HeroStatus, isMain: boolean, tier = 0, theme: ThemeId = 'fantasy') {
  const kind = kindOf(type)
  const isDown = status === 'failed' || status === 'killed'
  // A master's aura and a legend's glow sit behind the sprite, in its group: they move with it.
  const light =
    (tier >= 4 ? aura(tier >= 5 ? AURA_GOLD : AURA, isDown) : '') +
    (tier >= 5 ? glow(pixels(kind, tier, theme), GLOW, isDown) : '')
  let body = light + figure(kind, status, tier, theme)
  const ground = stand(tier, isDown) + shadow(status === 'running')

  let move = ''
  let extra = ''
  const shift = (values: string, dur: string) =>
    `<animateTransform attributeName="transform" type="translate" values="${values}" dur="${dur}" ${forever}/>`
  switch (status) {
    case 'running':
      move = shift('0 0;0 -1;0 0', '0.45s')
      // Squashed on landing and stretched in the leap, from the feet up.
      body =
        `<g transform="translate(9 18)"><g><animateTransform attributeName="transform" type="scale" values="1.04 0.95;0.98 1.03;1.04 0.95" dur="0.45s" ${forever}/>` +
        `<g transform="translate(-9 -18)">${body}</g></g></g>`
      extra =
        mark(['#'], '#ffd84a', 0, 4, blink('0.6s')) +
        mark(['#'], '#ffd84a', 17, 7, blink('0.6s', '0.3s')) +
        mark(['#'], '#ffffff', 16, 1, blink('0.9s', '0.15s'))
      break
    case 'idle':
      move = shift('0 0;0 0.5;0 0', '2.6s')
      if (isMain) extra = mark(Z, '#7aa2f7', 14, 0, blink('2.6s'))
      break
    case 'pending':
    case 'waiting':
      move = shift('-0.4 0;0.4 0;-0.4 0', '1.8s')
      break
    case 'completed':
      move = `<animateTransform attributeName="transform" type="translate" values="0 0;0 -1;0 0;0 0" keyTimes="0;0.12;0.24;1" dur="1.8s" ${forever}/>`
      extra = mark(STAR, '#ffd84a', 15, 0, blink('1.8s'))
      break
    default:
      body = `<g transform="rotate(-6 9 18)">${body}</g>`
      extra = mark(X, '#e5534b', 15, 0)
  }
  return { ground, hero: `<g${isDown ? ' opacity="0.75"' : ''}>${move}${body}</g>`, extra }
}
