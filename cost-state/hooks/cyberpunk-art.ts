import type { Art } from './sprites'

/**
 * The guild's sprites in the cyberpunk theme, one for each kind of `sprites.ts`, on the same
 * 16×16 grid, so ranks, poses and falls dress them as they do the fantasy ones. Dark cloth,
 * lit by cyan, magenta and acid yellow.
 */

const SKIN = '#f5cfa5'
const BOOT = '#2a2433'
const CYAN = '#5ee0ff'
const MAGENTA = '#ff4fd8'
const ACID = '#e8ff3b'

export const CYBERPUNK_ART: Record<string, Art> = {
  // Claude: a netrunner in a jacket of the house orange, a cyan visor, a screen of light at hand.
  wizard: {
    top: ['................', '......HHHHHH....', '....HHHHHHHH....', '....HHhHHhHH....', '....HHSSSSHH....'],
    over: {
      6: '....VVVVVVVV....',
      8: '....A.SSSS.A....',
      9: '....CAJJJJAC.LLL',
      10: '......JJJJ...LlL',
      11: '.............LLL',
      12: '.......AA.......',
    },
    eyes: { at: [[4, 6, 8, 1]], under: 'J', isLamp: true },
    palette: { H: MAGENTA, h: '#b02f96', V: CYAN, A: ACID, S: SKIN, K: BOOT, C: '#d97757', c: '#a14f33', J: '#3a3448', L: CYAN, l: '#1f6f8a' },
  },
  // Explore: a flying drone with one wide eye.
  scout: {
    top: ['................', '.LLLL......LLLL.', '...K........K...', '...KK......KK...', '....HHHHHHHH....'],
    body: [
      '...HHHHHHHHHH...',
      '..HHHhhhhhhHHH..',
      '..HHhEEEEEEhHH..',
      '..HHhEEWWEEhHH..',
      '..HHhEEEEEEhHH..',
      '..HHHhhhhhhHHH..',
      '...MMMMMMMMMM...',
      '....HHHHHHHH....',
      '.....K....K.....',
      '......L..L......',
      '................',
    ],
    eyes: { at: [[7, 8, 2, 1]], under: 'E' },
    palette: { H: '#8792a6', h: '#4a5266', E: MAGENTA, W: '#ffffff', M: ACID, K: '#6b7486', L: CYAN },
  },
  // Plan: a fixer in dark glasses and a violet coat, a map of light in hand.
  navigator: {
    top: ['................', '................', '....HHHHHHHH....', '...HHHHHHHHH....', '....HHSSSSSH....'],
    over: {
      6: '.....VVVVVV.....',
      9: '......WWWW......',
      10: 'LLL...WTTW......',
      11: 'LlL....TT.......',
      12: 'LLL....TT.......',
    },
    eyes: { at: [[6, 6, 1, 1], [9, 6, 1, 1]], under: 'V', color: '#c9d1d9' },
    palette: { H: '#c9d1d9', V: '#20242e', S: SKIN, K: BOOT, C: '#6f56a8', c: '#4b3780', W: '#eef1f4', T: MAGENTA, L: ACID, l: '#8a9a1c' },
  },
  // general-purpose: an android, half its face open to the steel.
  robot: {
    top: ['................', '.....HHHHHH.....', '....HHHHHHHH....', '....HHHHHHhh....', '....HHHHHHhh....'],
    over: {
      5: '....HHHHHhhh....',
      6: '....HEEHHXXh....',
      7: '.....HHHHhh.....',
      8: '......hMMh......',
      10: '......LLLL......',
      11: '.......LL.......',
    },
    eyes: { at: [[5, 6, 2, 1], [9, 6, 2, 1]], under: 'M', isLamp: true },
    palette: { H: '#eef1f4', h: '#8792a6', E: CYAN, X: '#ff3b5c', M: '#4a5266', L: CYAN, S: '#eef1f4', K: '#6b7486', C: '#c3ccd6', c: '#8792a6' },
  },
  // claude: a street samurai, a neon crest on the helmet, a katana of light.
  knight: {
    top: ['...A........A...', '....A.HHHH.A....', '....HHHHHHHH....', '...HHHHHHHHHH...', '..hhHHHHHHHHhh..'],
    over: {
      5: '..hh........hhL.',
      6: '..h..EESSEE.h.L.',
      7: '.....MMMMMM...L.',
      8: '......MMMM....L.',
      9: '..............L.',
      10: '..............L.',
      11: '.............AAA',
      12: '..............B.',
    },
    eyes: { at: [[5, 6, 2, 1], [9, 6, 2, 1]], under: 'h', isLamp: true },
    palette: { H: '#5a6480', h: '#414960', A: ACID, E: CYAN, M: '#c8372d', S: SKIN, K: BOOT, C: '#5a6480', c: '#414960', L: MAGENTA, B: '#8792a6' },
  },
  // teammate: a stray AI, a hologram that flickers over its projector.
  alien: {
    top: ['................', '....HHHHHHH.....', '.....HHHHHHH....', '....HHHHHHHH....', '...HHHHHHHH.....'],
    body: [
      '....HHHHHHHH....',
      '....HWWHHWWH....',
      '.....HHHHHHHH...',
      '......HHHH......',
      '....CCCCCCCC....',
      '...CCCCCCCCCC...',
      '..H.CCCCCCCCC.H.',
      '...cCCcCCcCCc...',
      '....c.CC.Cc.....',
      '.....c..c.......',
      '...LLLLLLLLLL...',
    ],
    eyes: { at: [[5, 6, 2, 1], [9, 6, 2, 1]], under: 'C' },
    palette: { H: CYAN, W: '#ffffff', C: '#2f9fd0', c: MAGENTA, L: '#6b7486' },
  },
  // A hacker: a deep hood, a grin of light on the mask, a deck on the arm.
  rogue: {
    top: ['................', '......HHHH......', '....HHHHHHHH....', '...HHHHHHHHHH...', '...HHhhhhhhHH...'],
    over: {
      5: '...HhKKKKKKhH...',
      6: '...HhLKKKKLhH...',
      7: '...HhKLLLLKhH...',
      8: '....HHKKKKHH....',
      11: '............DDDD',
      12: '............DdDD',
    },
    eyes: { at: [[6, 5, 1, 1], [9, 5, 1, 1]], under: 'K', color: '#5dff8f' },
    palette: { H: '#5b6275', h: '#3d4354', K: '#191c24', L: '#5dff8f', S: '#5b6275', C: '#4e5568', c: '#363c4c', D: '#8792a6', d: '#5dff8f' },
  },
  // Envoys: a courier in a cap and headphones, a data chip in hand.
  bard: {
    top: ['................', '................', '.....HHHHHH.....', '....HHHHHHHH....', '....HHHHHHHHHH..'],
    over: {
      5: '...M........M...',
      6: '...M........M...',
      9: '.....Y....Y.....',
      10: '......Y..Y...DDD',
      11: '.............DdD',
      12: '.............DDD',
    },
    palette: { H: ACID, M: MAGENTA, S: SKIN, K: BOOT, C: '#2f8f8a', c: '#1f5f5c', Y: ACID, D: CYAN, d: '#14506a' },
  },
  // A street surgeon: a lens for an eye, a white coat, a claw for a hand.
  monk: {
    top: ['................', '................', '......SSSS......', '....SSSSSSSS....', '....MMMMMMMM....'],
    over: {
      6: '....LLL.........',
      7: '.....WWWWWW.....',
      8: '.....WWWWWW.....',
      10: '.......XX.......',
      11: '......XXXX..AAA.',
      12: '.......XX....A.A',
      13: '.............A.A',
    },
    eyes: { at: [[9, 6, 1, 1]], under: 'S' },
    palette: { M: '#4a5266', L: '#5dff8f', W: '#9fd8e0', S: '#b98a62', K: BOOT, C: '#e6ebf0', c: '#aab3bd', X: '#ff3b5c', A: '#8792a6' },
  },
  // A corporate mech: a slit of red light, wide shoulders, a reactor in the chest.
  dragon: {
    top: ['................', '....A......A....', '....HHHHHHHH....', '...HHHHHHHHHH...', '...HEEEEEEEEH...'],
    body: [
      '...HHHHHHHHHH...',
      '....hMMMMMMh....',
      '.CCCC.hhhh.CCCC.',
      '.CCCCCCCCCCCCCC.',
      '.CCcCCCCCCCCcCC.',
      '.cc.CCLLLLCC.cc.',
      '.cc.CCLLLLCC.cc.',
      '.MM..cccccc..MM.',
      '.MM..CC..CC..MM.',
      '....CCC..CCC....',
      '....KKK..KKK....',
    ],
    eyes: { at: [[4, 4, 8, 1]], under: 'h', isLamp: true },
    palette: { A: ACID, H: '#6b7486', h: '#4a5266', E: '#ff3b5c', M: '#8792a6', C: '#7a4a5c', c: '#573343', L: ACID, K: '#4a5266' },
    cape: ['#2f9fd0', '#1f6f8a'],
  },
}

/** The terminal's stand-in for each sprite. */
export const CYBERPUNK_EMOJI: Record<string, string> = {
  wizard: '😎',
  scout: '🛸',
  navigator: '💼',
  robot: '🤖',
  knight: '🥷',
  alien: '👻',
  rogue: '💻',
  bard: '🛵',
  monk: '💉',
  dragon: '🦾',
}
