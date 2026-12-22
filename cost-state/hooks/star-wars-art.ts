import type { Art } from './sprites'

/**
 * The guild's sprites in the Star Wars theme, one for each kind of `sprites.ts`, on the same
 * 16×16 grid, so ranks, poses and falls dress them as they do the fantasy ones.
 */

const SKIN = '#f5cfa5'
const BOOT = '#2a1f1a'

/** A saber's blade up the right side, from over the head down to its hilt in the hand. */
const SABER = {
  2: '..............L.',
  3: '..............L.',
  4: '..............L.',
  8: '..............L.',
  9: '..............L.',
  10: '..............B.',
  11: '..............B.',
  12: '..............B.',
}

export const STAR_WARS_ART: Record<string, Art> = {
  // Claude: a Jedi master, the robe in the house orange, a blue lightsaber.
  wizard: {
    top: ['................', '.....HHHHHH.....', '....HHHHHHHH....', '...HHHHHHHHHH...', '...HHhhhhhhHH...'],
    over: {
      ...SABER,
      5: '...HH......HH.L.',
      6: '...HH......HH.L.',
      7: '...HHWWWWWWHH.L.',
      8: '......WWWW....L.',
      9: '.......WW.....L.',
    },
    palette: { H: '#7a5230', h: '#51351d', S: SKIN, K: BOOT, C: '#d97757', c: '#a14f33', W: '#ececec', L: '#5ab4ff', B: '#9aa4b1' },
  },
  // Explore: an astromech droid, blue and white, on three legs.
  scout: {
    top: ['................', '......WWWW......', '....WWWWWWWW....', '...WWDDWWEEWW...', '...WWWWWWEEWW...'],
    body: [
      '...DDDDDDDDDD...',
      '...WWWWWWWWWW...',
      '.WWWDDWWWWDDWWW.',
      '.WWWDDWWWWDDWWW.',
      '.WWWWWWWWWWWWWW.',
      '.WWWWWDDDDWWWWW.',
      '.WWWWWWWWWWWWWW.',
      '.WW.WWWWWWWW.WW.',
      '.WW..wwwwww..WW.',
      '.WW...wwww...WW.',
      '.KK....KK....KK.',
    ],
    eyes: { at: [[9, 3, 2, 2]], under: 'W' },
    palette: { W: '#e6ebf0', w: '#9aa5b1', D: '#2f62c9', E: '#14202e', K: '#5c6672' },
  },
  // Plan: a pilot in an orange flight suit and a white helmet.
  navigator: {
    top: ['................', '.....HHHHHH.....', '....HHMHHMHH....', '....HHHHHHHH....', '....HVVVVVVH....'],
    over: { 5: '....HVVVVVVH....', 6: '....H......H....', 7: '....HH....HH....', 10: '.....WWWWWW.....' },
    palette: { H: '#eef1f4', M: '#c8372d', V: '#e0a03a', S: SKIN, K: BOOT, C: '#e8762b', c: '#b3541a', W: '#eef1f4' },
  },
  // general-purpose: a golden protocol droid.
  robot: {
    top: ['................', '.....HHHHHH.....', '....HHHHHHHH....', '....HHHHHHHH....', '....HEEHHEEH....'],
    over: {
      5: '....HEEHHEEH....',
      6: '....HHHHHHHH....',
      7: '.....HMMMMH.....',
      8: '......hhhh......',
      12: '...CCWMWWMWCC...',
    },
    eyes: { at: [[5, 4, 2, 2], [9, 4, 2, 2]], under: 'M', isLamp: true },
    palette: { H: '#e0b13a', h: '#a87c1e', E: '#fff3b0', M: '#5a430f', S: '#e0b13a', K: '#6b4f14', C: '#d4a017', c: '#97701a', W: '#c9d1d9' },
  },
  // claude: a trooper in white armor with a blaster.
  knight: {
    top: ['................', '.....HHHHHH.....', '....HHHHHHHH....', '....HMMMMMMH....', '....HEEHHEEH....'],
    over: {
      5: '....HEEHHEEH....',
      6: '....HHHMMHHH....',
      7: '....hHMMMMHh....',
      8: '.....MMMMMM.....',
      11: '............BBBB',
      12: '.............B..',
    },
    eyes: { at: [[5, 4, 2, 2], [9, 4, 2, 2]], under: 'M', isLamp: true },
    palette: { H: '#f2f5f8', h: '#b9c2cc', M: '#4a525e', E: '#14181e', S: '#4a525e', K: '#c9d1d9', C: '#e9edf1', c: '#aab3bd', B: '#6b7682' },
  },
  // teammate: a small green elder with long ears and a cane.
  alien: {
    top: ['................', '................', '......w..w......', '.....SSSSSS.....', 'SSS.SSSSSSSS.SSS'],
    over: {
      5: '.sSSSSSSSSSSSSs.',
      6: '...SSKKSSKKSS...',
      7: '.....SSssSS.....',
      11: '..............B.',
      12: '..............B.',
      13: '..............B.',
      14: '..............B.',
    },
    eyes: { at: [[5, 6, 2, 1], [9, 6, 2, 1]], under: 'S' },
    palette: { S: '#7fb35a', s: '#5c8a3e', w: '#e6e6dc', K: '#1d2a14', C: '#b59a6a', c: '#8a7247', B: '#8b5a2b' },
  },
  // A bounty hunter: a T-shaped visor, an antenna, a blaster.
  rogue: {
    top: ['............A...', '.....HHHHHH.A...', '....HHHHHHHHA...', '....HhhhhhhH....', '....HVVVVVVH....'],
    over: {
      5: '....HHHVVHHH....',
      6: '....HHHVVHHH....',
      7: '....HHHVVHHH....',
      8: '.....hhhhhh.....',
      11: '............BBBB',
      12: '.............B..',
    },
    eyes: { at: [[6, 4, 1, 1], [9, 4, 1, 1]], under: 'V', color: '#8fa3b5' },
    palette: { H: '#5f7f5a', h: '#a8443a', V: '#12161b', A: '#9aa4b1', S: '#b98a52', K: BOOT, C: '#7d8794', c: '#545c66', B: '#6b7682' },
  },
  // Envoys: a princess in white, side buns, the plans in her hand.
  bard: {
    top: ['................', '......HHHH......', '.....HHHHHH.....', '....HHHHHHHH....', '..HHHHSSSSHHHH..'],
    over: {
      5: '..HHH......HHH..',
      6: '..HHH......HHH..',
      11: '.............DDD',
      12: '.............DDD',
      14: '...CCCCCCCCCC...',
      15: '...cccccccccc...',
    },
    palette: { H: '#6b4528', S: SKIN, K: BOOT, C: '#f4f4f0', c: '#c9ccd0', D: '#5ee0ff' },
  },
  // A tall furry co-pilot with a bandolier.
  monk: {
    top: ['................', '.....HHHHHH.....', '....HHHHHHHH....', '...HHHHHHHHHH...', '...HHhhhhhhHH...'],
    over: {
      5: '...HSSSSSSSSH...',
      6: '...HSSKSSKSSH...',
      7: '...HSSKKKKSSH...',
      8: '....HHWWWWHH....',
      9: '....WW..........',
      10: '......WW........',
      11: '........WW......',
      12: '..........WW....',
    },
    palette: { H: '#7a4d2c', h: '#5a361d', S: '#a87548', K: '#1d120a', W: '#d9d2c0', C: '#8a5a34', c: '#5a361d' },
  },
  // A dark lord: a flared black helmet, a chest panel, a red lightsaber.
  dragon: {
    top: ['................', '.....HHHHHH.....', '....HHhHHhHH....', '...HHHHHHHHHH...', '...HEEEHHEEEH...'],
    over: {
      ...SABER,
      5: '..HHHEEHHEEHHHL.',
      6: '..HHHHMMMMHHHHL.',
      7: '..HHHMMMMMMHHHL.',
      8: '...HHHMMMMHHH.L.',
      11: '.....MDMLMM...B.',
    },
    eyes: { at: [[4, 4, 3, 1], [9, 4, 3, 1], [5, 5, 2, 1], [9, 5, 2, 1]], under: 'h', isLamp: true },
    palette: { H: '#3a404c', h: '#5c6472', E: '#a82a2a', M: '#7d8794', D: '#7fd36b', L: '#ff3b3b', S: '#4a505c', K: '#1d2026', C: '#323743', c: '#20242c', B: '#9aa4b1' },
    cape: ['#5a1a22', '#3a1016'],
  },
}

/** The terminal's stand-in for each sprite. */
export const STAR_WARS_EMOJI: Record<string, string> = {
  wizard: '🧘',
  scout: '📡',
  navigator: '🚀',
  robot: '🤖',
  knight: '🪖',
  alien: '👽',
  rogue: '🎯',
  bard: '👸',
  monk: '🐻',
  dragon: '🌑',
}
