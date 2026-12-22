import type { ThemeId } from '../types'
import type { Level } from './fx'
import { shade } from './relief'

/**
 * The mascot beside the prompt: a little wizard, Claude's own sprite made small, drawn in text
 * with half blocks (`▀▄`), two pixels a cell, so it needs no Svg. Each mood is a few frames
 * played in turn: dozing, casting while Claude works, sweating as the mana runs low,
 * panicking when it is nearly gone, cheering at good news.
 */

export type Mood = 'doze' | 'cast' | 'sweat' | 'panic' | 'cheer'

/** The canvas: 10 pixels wide and tall, 10 columns and 5 rows of text. */
export const MASCOT_W = 10
export const MASCOT_H = 10

const WIZARD = [
  '...A....',
  '..HHH...',
  '.hhhhh..',
  '.SESES.O',
  '.WWWWW.B',
  'CCWWWCCB',
  'CCCWCCCB',
  '.CCCCC.B',
  '.K...K.B',
]

/** The Star Wars theme's: a hooded Jedi, the eyes where the wizard's are, a saber for the staff. */
const JEDI = [
  '.......O',
  '..HHH..O',
  '.HHHHH.O',
  '.HESEH.O',
  '.HSSSH.O',
  'CCCcCCCB',
  'CCCcCCCB',
  '.CCcCC..',
  '.K...K..',
]

/** The cyberpunk theme's: a runner with bright hair and a visor, a blade of light in hand. */
const RUNNER = [
  '.......O',
  '..HHHH.O',
  '.HHHHH.O',
  '.SVVVV.O',
  '.SSSSS.O',
  'CCCyCCCB',
  'CCCyCCCB',
  '.CCyCC..',
  '.K...K..',
]

/** The steampunk theme's: an inventor in a top hat and goggles, a lamp on the cane. */
const INVENTOR = [
  '..HHH...',
  '..yyy...',
  '.hhhhh.O',
  '.yEyEy.O',
  '.SSSSS.B',
  'CCCyCCCB',
  'CCCyCCCB',
  '.CCyCC.B',
  '.K...K.B',
]

const BASE: Record<string, string> = {
  A: '#ffd84a',
  H: '#d97757',
  h: '#b5603f',
  S: '#f5cfa5',
  E: '#2a1f1a',
  W: '#ececec',
  C: '#d97757',
  c: '#a14f33',
  K: '#2a1f1a',
  B: '#8b5a2b',
  g: '#ffd84a', // gold sparks
  d: '#7ad7ff', // a drop of sweat
  r: '#ff3b3b', // the alarm's red
  z: '#7aa2f7', // sleep
  x: '#ffffff', // white
}

/** A cell to change: `[x, y, letter]`, in the body's own coordinates. */
type Cell = [number, number, string]

/** The colors of what the chapters add: the hem's trim, the belt, the cape, the staff's or hilt's shine. */
type Attire = Record<'t' | 'l' | 'm' | 's', string>

/** What each chapter after the first adds, over those before it; the staff and the hilts share column 7. */
const PIECES: readonly Cell[][] = [
  [[1, 7, 't'], [2, 7, 't'], [3, 7, 't'], [4, 7, 't'], [5, 7, 't']],
  [[1, 6, 'l'], [2, 6, 'l'], [3, 6, 's'], [4, 6, 'l'], [5, 6, 'l']],
  [[0, 7, 'm'], [6, 7, 'm'], [0, 8, 'm'], [6, 8, 'm']],
  [[7, 5, 's'], [7, 6, 's'], [6, 4, 's']],
]

/**
 * Each theme's mascot: its body, the colors it wears that the wizard does not, and the cell that
 * glints as it casts (the hat's star, the blade's tip or the lamp), and its attire's colors.
 */
type Look = { body: readonly string[]; colors: Record<string, string>; glint: Cell; attire: Attire }

const LOOKS: Record<ThemeId, Look> = {
  fantasy: { body: WIZARD, colors: {}, glint: [3, 0, 'x'], attire: { t: '#ffd84a', l: '#5a3420', m: '#7a5bd0', s: '#ffd84a' } },
  starwars: { body: JEDI, colors: { H: '#7a5230', B: '#9aa4b1' }, glint: [7, 0, 'x'], attire: { t: '#f5e6c0', l: '#51351d', m: '#5a7a9a', s: '#ffd84a' } },
  cyberpunk: { body: RUNNER, colors: { H: '#ff4fd8', V: '#5ee0ff', y: '#e8ff3b', K: '#3a3448', B: '#8792a6' }, glint: [7, 0, 'x'], attire: { t: '#5ee0ff', l: '#3a3448', m: '#8a3fd0', s: '#e8ff3b' } },
  steampunk: { body: INVENTOR, colors: { H: '#8a5a3a', h: '#6b4228', y: '#e0b04a', K: '#4a3020' }, glint: [7, 2, 'x'], attire: { t: '#7fe0d8', l: '#4a2c1a', m: '#2f8f8a', s: '#ffd84a' } },
}

/** The orb atop the staff, the blade in the hand or the lamp on the cane, in the mana's color by level. */
const ORB: Record<Level, [string, string]> = {
  calm: ['#4f8cff', '#9cc0ff'],
  notice: ['#e0a03a', '#ffd27a'],
  warn: ['#e5534b', '#ff9a8f'],
  critical: ['#ff2d2d', '#ffffff'],
}

type Grid = string[][]

const blank = (): Grid => Array.from({ length: MASCOT_H }, () => Array.from({ length: MASCOT_W }, () => '.'))

/** Lays rows on the grid at (x, y); '.' leaves what is under it. */
const lay = (grid: Grid, rows: readonly string[], x: number, y: number) => {
  rows.forEach((row, dy) =>
    row.split('').forEach((ch, dx) => {
      const line = grid[y + dy]
      if (ch !== '.' && line && x + dx >= 0 && x + dx < MASCOT_W) line[x + dx] = ch
    }),
  )
  return grid
}

/** A body with a few cells changed: `[x, y, letter]`, in the body's own coordinates. */
const dressed = (body: readonly string[], changes: readonly [number, number, string][]) => {
  const rows = body.map(r => r.split(''))
  for (const [x, y, ch] of changes) if (rows[y]) rows[y]![x] = ch
  return rows.map(r => r.join(''))
}

/** A letter's lit and shaded doubles, out of the way of the letters the art uses. */
const LIT = 0x100
const DIM = 0x200
const toned = (ch: string, tone: number) => String.fromCharCode(ch.charCodeAt(0) + tone)

/** What keeps its plain color: the eyes, and all that is held in column 7. */
const PLAIN = 'EVcx'

/** The body lit from the left: its first cell of a row bright, its last one dark, the brow in the hat's shade. */
const lit = (body: readonly string[]) =>
  body.map((row, y) =>
    [...row]
      .map((ch, x) => {
        if (ch === '.' || x > 6 || PLAIN.includes(ch)) return ch
        const isIn = (at: number) => at >= 0 && at <= 6 && (row[at] ?? '.') !== '.'
        if (isIn(x - 1) && !isIn(x + 1)) return toned(ch, DIM)
        if (!isIn(x - 1) && isIn(x + 1)) return toned(ch, LIT)
        return y === 3 && ch === 'S' ? toned(ch, DIM) : ch
      })
      .join(''),
  )

/** A palette with every letter's lit and shaded doubles. */
const withTones = (palette: Record<string, string>) => {
  const all = { ...palette }
  for (const [ch, color] of Object.entries(palette)) {
    all[toned(ch, LIT)] = shade(color, 0.28)
    all[toned(ch, DIM)] = shade(color, -0.28)
  }
  return all
}

/** One frame: the wizard at an offset from its resting place (1, 1), and extras on the canvas. */
const frame = (body: readonly string[], dx = 0, dy = 0, extras: [readonly string[], number, number][] = []) => {
  const grid = lay(blank(), lit(body), 1 + dx, 1 + dy)
  for (const [rows, x, y] of extras) lay(grid, rows, x, y)
  return grid.map(r => r.join(''))
}

const CLOSED_EYES: [number, number, string][] = [
  [2, 3, 'c'],
  [4, 3, 'c'],
]
const WIDE_EYES: [number, number, string][] = [
  [2, 3, 'x'],
  [4, 3, 'x'],
  [2, 2, 'E'],
  [4, 2, 'E'],
]
/** The orb bright: `o` is drawn in the orb's second color. */
const ORB_BRIGHT: [number, number, string] = [7, 3, 'o']

export type MascotAnim = { frames: string[][]; ms: number; palette: Record<string, string> }

/** The frames of a mood and how long each shows; the orb, blade or lamp takes the
 * context's level, and each `chapter` past the first (0) adds to the attire. */
export function mascotFrames(mood: Mood, level: Level = 'calm', theme: ThemeId = 'fantasy', chapter = 0): MascotAnim {
  const key = [mood, level, theme, chapter].join(':')
  const kept = played.get(key)
  if (kept) return kept
  const anim = animate(mood, level, theme, chapter)
  played.set(key, anim)
  return anim
}

// The mascot asks for its frames at every step of its clock.
const played = new Map<string, MascotAnim>()

const animate = (mood: Mood, level: Level, theme: ThemeId, chapter: number): MascotAnim => {
  const { body, colors, glint, attire } = LOOKS[theme]
  const base = dressed(body, PIECES.slice(0, chapter).flat())
  const wizard = (changes: readonly [number, number, string][] = []) => dressed(base, changes)
  const [orb, glow] = ORB[level]
  const palette = withTones({ ...BASE, ...colors, ...attire, O: orb, o: glow })
  switch (mood) {
    case 'doze': {
      const body = wizard(CLOSED_EYES)
      return {
        ms: 600,
        palette,
        frames: [
          frame(body),
          frame(body, 0, 0, [[['z'], 8, 2]]),
          frame(body, 0, 0, [[['zz', '.z', 'zz'], 7, 0]]),
        ],
      }
    }
    case 'cast': {
      const sparks = [
        [['g'], 7, 3],
        [['g'], 9, 5],
        [['g'], 9, 3],
        [['g'], 7, 5],
      ] as const
      // Six rounds of sparks: a blink in the third, a glance aside in the fourth and fifth.
      const hasEyes = base[3]![2] === 'E'
      const under = base[3]![3]!
      const aside: Cell[] = hasEyes ? [[2, 3, under], [3, 3, 'E'], [4, 3, under], [5, 3, 'E']] : []
      const round = (eyes: readonly Cell[]) =>
        sparks.map(([rows, x, y], i) => frame(wizard([...(i % 2 ? [ORB_BRIGHT] : [glint]), ...eyes]), 0, 0, [[rows, x, y]]))
      const [ahead, shut, away] = [round([]), round(CLOSED_EYES), round(aside)]
      return {
        ms: 150,
        palette,
        frames: Array.from({ length: 24 }, (_, i) => (i === 9 ? shut : i >= 13 && i <= 18 ? away : ahead)[i % 4]!),
      }
    }
    case 'sweat': {
      const drop = (y: number): [readonly string[], number, number][] => (y < 0 ? [] : [[['d'], 1, y]])
      return {
        ms: 220,
        palette,
        frames: [3, 4, 5, -1].map((y, i) => frame(wizard(i % 2 ? [ORB_BRIGHT] : []), 0, 0, drop(y))),
      }
    }
    case 'panic': {
      const bang: [readonly string[], number, number] = [['r', 'r', '.', 'r'], 0, 1]
      return {
        ms: 110,
        palette,
        frames: [-1, 1, -1, 1].map((dx, i) =>
          frame(wizard([...WIDE_EYES, ...(i % 2 ? [ORB_BRIGHT] : [])]), dx, 0, i < 2 ? [bang] : []),
        ),
      }
    }
    case 'cheer': {
      const up: [number, number, string][] = [
        [0, 4, 'C'],
        [0, 3, 'C'],
        [0, 2, 'S'],
        ORB_BRIGHT,
      ]
      return {
        ms: 120,
        palette,
        frames: [0, -1, -1, -1, 0].map((dy, i) =>
          frame(wizard(dy < 0 ? up : []), 0, dy, i === 2 ? [[['g.g', '...', 'g.g'], 7, 0]] : i === 1 ? [[['g'], 0, 0]] : []),
        ),
      }
    }
  }
}

/** A run of text cells drawn alike: the characters, their color and the cell's ground. */
export type Run = { text: string; fg?: string; bg?: string }

/**
 * A frame as rows of text, two pixels a cell: `▀` in the upper pixel's color over the lower's
 * ground, `▄` where only the lower one is set, a space where neither is. Cells drawn alike are
 * joined into one run.
 */
export function halfBlocks(rows: readonly string[], palette: Record<string, string>): Run[][] {
  const out: Run[][] = []
  for (let y = 0; y < rows.length; y += 2) {
    const runs: Run[] = []
    const upper = rows[y] ?? ''
    const lower = rows[y + 1] ?? ''
    for (let x = 0; x < Math.max(upper.length, lower.length); x++) {
      const a = palette[upper[x] ?? '.']
      const b = palette[lower[x] ?? '.']
      const cell: Run =
        a && b ? (a === b ? { text: '█', fg: a } : { text: '▀', fg: a, bg: b }) : a ? { text: '▀', fg: a } : b ? { text: '▄', fg: b } : { text: ' ' }
      const last = runs[runs.length - 1]
      if (last && last.fg === cell.fg && last.bg === cell.bg) last.text += cell.text
      else runs.push(cell)
    }
    out.push(runs)
  }
  return out
}

/** The mood for what the session is doing and how much mana is left. */
export function moodOf(o: { isWorking: boolean; level: Level; isCheering?: boolean }): Mood {
  if (o.isCheering) return 'cheer'
  if (o.level === 'critical') return 'panic'
  if (o.level === 'warn') return 'sweat'
  return o.isWorking ? 'cast' : 'doze'
}
