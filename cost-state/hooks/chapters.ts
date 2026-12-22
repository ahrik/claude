import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'

import type { Lang, ThemeId, ThemeXp } from '../types'

/**
 * A theme's chapters: how it grows with the work done in it. The theme worn earns experience, a
 * point a tool call and five a finished turn of the main loop (money earns none), kept in
 * `$.store` for each theme on its own. Each chapter gives the guild a new home and sign, a few
 * more lines to say, and the mascot a new piece of attire (mascot-art.ts). None is ever lost.
 */

/** The experience each chapter starts at. */
export const CHAPTER_FROM = [0, 100, 500, 1500, 5000] as const

export const XP = { tool: 1, turn: 5 } as const

/** Which chapter the experience has reached: 0 for the first, up to 4 for the last. */
export const chapterIndex = (xp: number) => CHAPTER_FROM.reduce<number>((at, from, i) => (xp >= from ? i : at), 0)

/** The experience the next chapter starts at; none past the last. */
export const nextChapterAt = (xp: number): number | undefined => CHAPTER_FROM[chapterIndex(xp) + 1]

/** The guild's sign in each chapter. */
const SIGNS: Record<ThemeId, readonly string[]> = {
  fantasy: ['🛡', '🏰', '🤴', '🔮', '🐲'],
  starwars: ['🌌', '🪐', '🚀', '🏛', '🌟'],
  cyberpunk: ['🌃', '📡', '🏙', '🧠', '👑'],
  steampunk: ['🔧', '🏭', '🎈', '🔭', '🕰'],
}

/** A chapter's name, and what it adds to the lines of `Dict.wait` and `Dict.think`; the first adds none. */
type Words = { name: string; wait: readonly string[]; think: readonly string[] }

const first = (name: string): Words => ({ name, wait: [], think: [] })
const later = (name: string, wait1: string, wait2: string, think: string): Words => ({ name, wait: [wait1, wait2], think: [think] })

/** As in i18n.ts, the same line stands at the same place in each language. */
export const CHAPTERS: Record<ThemeId, Record<Lang, readonly Words[]>> = {
  fantasy: {
    en: [
      first('Roadside tavern'),
      later('A castle of our own', 'The gates are open, {t}', 'The banner is up over the tower, {t}', '🏰 pacing the castle walls…'),
      later('The royal court', 'The court falls silent, {t}. Speak', 'The heralds await your word, {t}', '🎺 consulting the royal council…'),
      later('The tower of mages', 'The runes are aligned, {t}', 'The whole tower is listening, {t}', '🌙 reading the runes by moonlight…'),
      later('The age of legends', 'The bards already sing of this, {t}', 'Even the dragons await your word, {t}', '🐲 asking an old dragon…'),
    ],
    ru: [
      first('Таверна у дороги'),
      later('Свой замок', 'Ворота открыты, {t}', 'Знамя над башней поднято, {t}', '🏰 обходит стены замка…'),
      later('Королевский двор', 'Двор затих, {t}. Говорите', 'Герольды ждут вашего слова, {t}', '🎺 совещается с королевским советом…'),
      later('Башня магов', 'Руны сошлись, {t}', 'Вся башня слушает вас, {t}', '🌙 читает руны при луне…'),
      later('Век легенд', 'Об этом уже поют барды, {t}', 'Даже драконы ждут вашего слова, {t}', '🐲 спрашивает старого дракона…'),
    ],
    uz: [
      first('Yoʻl boʻyidagi taverna'),
      later('Oʻz qalʼamiz', 'Darvozalar ochiq, {t}', 'Minora uzra bayroq koʻtarildi, {t}', '🏰 qalʼa devorlarini aylanmoqda…'),
      later('Qirol saroyi', 'Saroy jim, {t}. Soʻzlang', 'Jarchilar soʻzingizni kutmoqda, {t}', '🎺 qirol kengashi bilan maslahatlashmoqda…'),
      later('Sehrgarlar minorasi', 'Runalar mos keldi, {t}', 'Butun minora sizni tinglamoqda, {t}', '🌙 oy nurida runalarni oʻqimoqda…'),
      later('Afsonalar asri', 'Baxshilar buni allaqachon kuylamoqda, {t}', 'Hatto ajdarlar ham soʻzingizni kutmoqda, {t}', '🐲 keksa ajdardan soʻramoqda…'),
    ],
  },
  starwars: {
    en: [
      first('A distant outpost'),
      later('The hidden base', 'The base is on alert, {t}', 'The shields are up, {t}', '🪐 studying the star charts…'),
      later('The fleet', 'The fleet is in formation, {t}', 'All wings report in, {t}', '🚀 talking to the flagship…'),
      later('The council of masters', 'The council is listening, {t}', 'The masters await your word, {t}', '🏛 asking the council…'),
      later('Balance of the Force', 'There is balance in the Force, {t}', 'The whole galaxy awaits your word, {t}', '🌟 hearing the voices of old masters…'),
    ],
    ru: [
      first('Дальняя застава'),
      later('Тайная база', 'База в готовности, {t}', 'Щиты подняты, {t}', '🪐 изучает звёздные карты…'),
      later('Флот', 'Флот построен, {t}', 'Все звенья на связи, {t}', '🚀 говорит с флагманом…'),
      later('Совет мастеров', 'Совет слушает вас, {t}', 'Мастера ждут вашего слова, {t}', '🏛 спрашивает совет…'),
      later('Равновесие Силы', 'Сила в равновесии, {t}', 'Вся галактика ждёт вашего слова, {t}', '🌟 слышит голоса старых мастеров…'),
    ],
    uz: [
      first('Olis istehkom'),
      later('Maxfiy baza', 'Baza shay, {t}', 'Qalqonlar koʻtarildi, {t}', '🪐 yulduz xaritalarini oʻrganmoqda…'),
      later('Flot', 'Flot saf tortdi, {t}', 'Barcha guruhlar aloqada, {t}', '🚀 flagman bilan gaplashmoqda…'),
      later('Ustozlar kengashi', 'Kengash sizni tinglamoqda, {t}', 'Ustozlar soʻzingizni kutmoqda, {t}', '🏛 kengashdan soʻramoqda…'),
      later('Kuch muvozanati', 'Kuch muvozanatda, {t}', 'Butun galaktika soʻzingizni kutmoqda, {t}', '🌟 qadimgi ustozlar ovozini eshitmoqda…'),
    ],
  },
  cyberpunk: {
    en: [
      first('Neon basement'),
      later('A channel of our own', 'Our frequency is clear, {t}', 'The whole block is tuned in, {t}', '📡 sweeping the frequencies…'),
      later('Skyscraper rooftop', 'The city is at our feet, {t}', 'The drones are circling, {t}. Your word', '🏙 watching the city lights…'),
      later('The corporate core', 'The core is open, {t}', 'Their servers work for us now, {t}', '🧠 thinking on a borrowed mainframe…'),
      later('The city is ours', 'Every screen awaits your word, {t}', 'The city does not sleep, {t}. Neither do I', '👑 asking the whole city at once…'),
    ],
    ru: [
      first('Подвал с неоном'),
      later('Своя частота', 'Наша частота чиста, {t}', 'Весь квартал на нашей волне, {t}', '📡 прослушивает частоты…'),
      later('Крыша небоскрёба', 'Город у наших ног, {t}', 'Дроны кружат, {t}. Ваше слово', '🏙 смотрит на огни города…'),
      later('Ядро корпорации', 'Ядро открыто, {t}', 'Их серверы теперь работают на нас, {t}', '🧠 думает на чужом мейнфрейме…'),
      later('Город наш', 'Все экраны ждут вашего слова, {t}', 'Город не спит, {t}. Я тоже', '👑 спрашивает сразу весь город…'),
    ],
    uz: [
      first('Neonli yertoʻla'),
      later('Oʻz toʻlqinimiz', 'Toʻlqinimiz toza, {t}', 'Butun mahalla bizni tinglamoqda, {t}', '📡 toʻlqinlarni tinglamoqda…'),
      later('Osmonoʻpar tomi', 'Shahar oyogʻimiz ostida, {t}', 'Dronlar aylanmoqda, {t}. Soʻz sizda', '🏙 shahar chiroqlariga qaramoqda…'),
      later('Korporatsiya yadrosi', 'Yadro ochiq, {t}', 'Ularning serverlari endi bizga ishlaydi, {t}', '🧠 begona meynfreymda oʻylamoqda…'),
      later('Shahar bizniki', 'Barcha ekranlar soʻzingizni kutmoqda, {t}', 'Shahar uxlamaydi, {t}. Men ham', '👑 butun shahardan birdan soʻramoqda…'),
    ],
  },
  steampunk: {
    en: [
      first('A workshop in the attic'),
      later('A factory of our own', 'The chimneys are smoking, {t}', 'Every machine is running, {t}', '🏭 walking the workshop floor…'),
      later('The airship', 'We are above the clouds, {t}', 'The wind is fair, {t}. Your heading?', '🎈 checking the wind and the ballast…'),
      later('The Academy of Sciences', 'The academy is listening, {t}', 'The professors have laid down their chalk, {t}', '🔭 arguing with the professors…'),
      later('The clockwork city', 'The whole city ticks in time with you, {t}', 'The great clock awaits your word, {t}', '🕰 listening to the great clock…'),
    ],
    ru: [
      first('Мастерская на чердаке'),
      later('Своя фабрика', 'Трубы дымят, {t}', 'Все станки на ходу, {t}', '🏭 обходит цех…'),
      later('Дирижабль', 'Мы над облаками, {t}', 'Ветер попутный, {t}. Какой курс?', '🎈 проверяет ветер и балласт…'),
      later('Академия наук', 'Академия слушает вас, {t}', 'Профессора отложили мел, {t}', '🔭 спорит с профессорами…'),
      later('Заводной город', 'Весь город тикает с вами в такт, {t}', 'Главные часы ждут вашего слова, {t}', '🕰 слушает главные часы…'),
    ],
    uz: [
      first('Chordoqdagi ustaxona'),
      later('Oʻz fabrikamiz', 'Moʻrilar tutamoqda, {t}', 'Barcha dastgohlar ishlayapti, {t}', '🏭 sexni aylanmoqda…'),
      later('Dirijabl', 'Bulutlar ustidamiz, {t}', 'Shamol yoʻldosh, {t}. Qayoqqa?', '🎈 shamol va ballastni tekshirmoqda…'),
      later('Fanlar akademiyasi', 'Akademiya sizni tinglamoqda, {t}', 'Professorlar boʻrni qoʻydi, {t}', '🔭 professorlar bilan bahslashmoqda…'),
      later('Mexanik shahar', 'Butun shahar siz bilan bir maromda chiqillamoqda, {t}', 'Bosh soat soʻzingizni kutmoqda, {t}', '🕰 bosh soatni tinglamoqda…'),
    ],
  },
}

export type Chapter = { name: string; sign: string }

/** A chapter's name in a language, and the guild's sign in it. */
export const chapterOf = (theme: ThemeId, lang: Lang, chapter: number): Chapter => ({
  name: CHAPTERS[theme][lang][chapter]?.name ?? '',
  sign: SIGNS[theme][chapter] ?? SIGNS[theme][0] ?? '',
})

// ---------- the experience, kept in $.store ----------

const none = (): ThemeXp => ({ fantasy: 0, starwars: 0, cyberpunk: 0, steampunk: 0 })

const themeXp = atom({ plugin: 'cost-stats', key: 'themeXp' } as const, none(), { shape: 'theme-xp-1' })

const XP_KEY = 'themeXp'

/** A stored value as each theme's experience; anything that is not a count is none. */
export const asXp = (v: unknown): ThemeXp => {
  const kept = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>
  const count = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) && x > 0 ? Math.floor(x) : 0)
  return { fantasy: count(kept.fantasy), starwars: count(kept.starwars), cyberpunk: count(kept.cyberpunk), steampunk: count(kept.steampunk) }
}

export async function loadXp($: EngineInterface) {
  const kept = asXp(await $.store.get(XP_KEY).catch(() => undefined))
  await update($, themeXp, () => kept)
}

export async function readXp($: EngineInterface): Promise<ThemeXp> {
  return read($, themeXp).catch(none)
}

// Store writes run one at a time, so tool calls side by side never lose a point.
let queue: Promise<unknown> = Promise.resolve()

/** Gives a theme experience; answers with the chapter it opened, or undefined when it opened none. */
export function gainXp($: EngineInterface, theme: ThemeId, points: number): Promise<number | undefined> {
  const run = queue.then(async () => {
    // A store that cannot be read is left alone: counting from nothing would wipe what it holds.
    const was = asXp(await $.store.get(XP_KEY))
    const now = { ...was, [theme]: was[theme] + points }
    await $.store.set(XP_KEY, now)
    await update($, themeXp, () => now)
    const reached = chapterIndex(now[theme])
    return reached > chapterIndex(was[theme]) ? reached : undefined
  })
  queue = run.catch(() => undefined)
  return run
}
