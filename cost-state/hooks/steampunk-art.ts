import type { Art } from './sprites'

/**
 * The guild's sprites in the steampunk theme, one for each kind of `sprites.ts`, on the same
 * 16×16 grid, so ranks, poses and falls dress them as they do the fantasy ones. Brass, copper
 * and leather, lit by a teal glass and the fire of a boiler.
 */

const SKIN = '#f5cfa5'
const BOOT = '#3a2618'
const BRASS = '#e0b04a'
const COPPER = '#c87941'
const GLASS = '#7fe0d8'
const FIRE = '#ff8a2a'

export const STEAMPUNK_ART: Record<string, Art> = {
  // Claude: an inventor in a top hat and goggles, a coat of the house orange, a wrench at hand.
  wizard: {
    top: ['.....HHHHHH.....', '.....HHHHHH.....', '.....HHHHHH.....', '.....AAAAAA.....', '...hhhhhhhhhh...'],
    over: {
      6: '....ALLAALLA....',
      7: '.....WWWWWW..M.M',
      8: '.............MMM',
      9: '.......WW.....M.',
      10: '.......AA.....M.',
      11: '..............M.',
      12: '.......AA.....M.',
    },
    eyes: { at: [[6, 6, 1, 1], [9, 6, 1, 1]], under: 'L', color: BOOT },
    palette: { H: '#7a4f34', h: '#5c3822', A: BRASS, L: GLASS, W: '#ececec', S: SKIN, K: BOOT, C: '#d97757', c: '#a14f33', M: '#aab3bd' },
  },
  // Explore: a clockwork owl, a gear turning in its chest.
  scout: {
    top: ['................', '...H........H...', '...HH......HH...', '...HHHHHHHHHH...', '...HLLLHHLLLH...'],
    body: [
      '...HLKLHHLKLH...',
      '...HLLLAALLLH...',
      '...HHHHAAHHHH...',
      '....HHHHHHHH....',
      '..hhHCCCCCCHhh..',
      '..hhHCCCCCCHhh..',
      '..hhHCCCCCCHhh..',
      '..hhHCCCCCCHhh..',
      '...hHHCCCCHHh...',
      '.....HHHHHH.....',
      '.....AA..AA.....',
    ],
    over: { 10: '......M..M......', 11: '.....MMLLMM.....', 12: '......M..M......' },
    eyes: { at: [[5, 5, 1, 1], [10, 5, 1, 1]], under: 'L' },
    palette: { H: '#a8743f', h: '#7a4f2a', L: GLASS, K: BOOT, A: FIRE, C: '#5f3f26', M: BRASS },
  },
  // Plan: an airship captain with a monocle, a white beard and a chart.
  navigator: {
    top: ['................', '................', '....HHHHHHHH....', '...HHHHAAHHHH...', '....hhhhhhhhh...'],
    over: {
      5: '........AAA.....',
      6: '........ALA.....',
      7: '.....WWWWWW.....',
      8: '......WWWW......',
      10: 'MMM..A....A.....',
      11: 'MmM..A....A.....',
      12: 'MMM..A....A.....',
    },
    eyes: { at: [[6, 6, 1, 1]], under: 'S' },
    palette: { H: '#3a5a80', h: '#24384f', A: BRASS, L: GLASS, W: '#eef1f4', S: SKIN, K: BOOT, C: '#3f6488', c: '#2a4560', M: '#f1e3b5', m: '#c25b4a' },
  },
  // general-purpose: an automaton with a boiler for a belly and a chimney on its head.
  robot: {
    top: ['.........W.W....', '.........AA.....', '.........AA.....', '....HHHHHHHH....', '...HHHHHHHHHH...'],
    over: {
      5: '...HhEEhhEEhH...',
      6: '...HhEEhhEEhH...',
      7: '...HHHHHHHHHH...',
      8: '....hMhMMhMh....',
      10: '......MMMM......',
      11: '.....MFFFFM.....',
      12: '......MMMM......',
    },
    eyes: { at: [[5, 5, 2, 2], [9, 5, 2, 2]], under: 'M', isLamp: true },
    palette: { H: BRASS, h: '#8a6a2a', A: COPPER, W: '#e6ebf0', E: GLASS, M: '#4a3a2a', F: FIRE, S: BRASS, K: '#5a4526', C: '#b98a3a', c: '#8a6a2a' },
  },
  // claude: a guard in a copper diving helmet, a harpoon in hand.
  knight: {
    top: ['................', '.....HHHHHH.....', '....HHHHHHHH....', '...HHhhhhhhHH.M.', '...HhVVVVVVhHMMM'],
    over: {
      5: '...HhVKVVKVhH.M.',
      6: '...HhVVVVVVhH.B.',
      7: '...HHhhhhhhHH.B.',
      8: '....HHHHHHHH..B.',
      9: '..............B.',
      10: '.......AA.....B.',
      11: '..............B.',
      12: '..............B.',
      13: '..............B.',
    },
    eyes: { at: [[6, 5, 1, 1], [9, 5, 1, 1]], under: 'V' },
    palette: { H: COPPER, h: '#8a4e26', V: GLASS, A: BRASS, M: '#d5dde4', B: '#8b5a2b', S: '#8a4e26', K: BOOT, C: '#4f7a78', c: '#355452' },
  },
  // teammate: a spirit of ether, bright-eyed in its flask.
  alien: {
    top: ['......AAAA......', '......VVVV......', '......VEEV......', '.....VEEEEV.....', '....VEEEEEEV....'],
    body: [
      '...VEEEEEEEEV...',
      '..VEEWWEEWWEEV..',
      '..VEEWKEEWKEEV..',
      '..VEEEEEEEEEEV..',
      '..VEEEEKKEEEEV..',
      '..VEEEEEEEEEEV..',
      '..VeeEEEEEEeeV..',
      '...VeeeeeeeeV...',
      '....VVVVVVVV....',
      '...AAAAAAAAAA...',
      '...AA......AA...',
    ],
    eyes: { at: [[6, 7, 1, 1], [10, 7, 1, 1]], under: 'W' },
    palette: { A: BRASS, V: '#cfe8ee', E: '#a87bf0', e: '#7a4fd0', W: '#ffffff', K: '#2a1f3a' },
  },
  // A gentleman thief: a bowler, a black mask, a skeleton key.
  rogue: {
    top: ['................', '......HHHH......', '....HHHHHHHH....', '....DDDDDDDD....', '..hhhhhhhhhhhh..'],
    over: {
      6: '....MMWMMWMM....',
      8: '....DDDDDDDD....',
      9: '......DD........',
      10: '............AAA.',
      11: '............A.A.',
      12: '............AAA.',
      13: '.............A..',
      14: '.............AA.',
    },
    eyes: { at: [[6, 6, 1, 1], [9, 6, 1, 1]], under: 'M' },
    palette: { H: '#5f7a68', h: '#435848', D: '#c8443a', M: '#221c1a', W: '#ffffff', S: SKIN, K: BOOT, C: '#4f6b5a', c: '#374d40', A: BRASS },
  },
  // Envoys: an air courier in a leather cap and goggles, a red scarf in the wind, a letter.
  bard: {
    top: ['................', '................', '.....HHHHHH.....', '....ALLAALLA....', '....HHHHHHHH....'],
    over: {
      5: '....H......H....',
      6: '....H......H....',
      7: '....H......H....',
      8: '.DD.DDDDDDDD....',
      9: '..DDDD..........',
      10: '............WWWW',
      11: '............WDDW',
      12: '............WWWW',
    },
    palette: { H: '#8a5a34', A: BRASS, L: GLASS, D: '#d9443a', W: '#f6ecd2', S: SKIN, K: BOOT, C: '#b98a4f', c: '#8a6436' },
  },
  // An alchemist behind a beaked mask, a flask of something violet.
  monk: {
    top: ['................', '......HHHH......', '.....HHHHHH.....', '.....DDDDDD.....', '..HHHHHHHHHHHH..'],
    over: {
      5: '....MMMMMMMM....',
      6: '....MLLMMLLM....',
      7: '.....MMMMMMMM...',
      8: '......mmmMMMM...',
      10: '.............V..',
      11: '............VFV.',
      12: '............FFF.',
    },
    eyes: { at: [[6, 6, 1, 1], [9, 6, 1, 1]], under: 'L', color: BOOT },
    palette: { H: '#6a5680', D: BRASS, M: '#e8dcc0', m: '#b8a880', L: GLASS, V: '#cfe8ee', F: '#c05cff', S: '#8a6a4a', K: BOOT, C: '#5f4f78', c: '#443858' },
  },
  // A locomotive golem: a lamp for a face, a firebox in the chest, a cowcatcher for feet.
  dragon: {
    top: ['......W..W......', '......MMMM......', '.......MM.......', '....HHHHHHHH....', '...HHAAAAAAHH...'],
    body: [
      '...HAYYYYYYAH...',
      '...HAYYWWYYAH...',
      '...HHAAAAAAHH...',
      '.CCCCHHHHHHCCCC.',
      '.CCCCCCCCCCCCCC.',
      '.CCcCCFFFFCCcCC.',
      '.cc.CFFFFFFC.cc.',
      '.cc.CCFFFFCC.cc.',
      '.AA..cccccc..AA.',
      '....MMMMMMMM....',
      '...MM.MMMM.MM...',
    ],
    eyes: { at: [[5, 5, 6, 2]], under: 'A', isLamp: true },
    palette: { W: '#e6ebf0', M: '#7d8794', H: '#5f6a6a', A: BRASS, Y: '#ffe48a', C: '#a8443a', c: '#74302a', F: FIRE },
    cape: ['#2f8f8a', '#1f5f5c'],
  },
}

/** The terminal's stand-in for each sprite. */
export const STEAMPUNK_EMOJI: Record<string, string> = {
  wizard: '🎩',
  scout: '🦉',
  navigator: '🧭',
  robot: '🤖',
  knight: '🤿',
  alien: '🔮',
  rogue: '🔑',
  bard: '📯',
  monk: '🧪',
  dragon: '🚂',
}
