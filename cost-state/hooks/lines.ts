import type { HeroStatus } from '../types'
import { ENVOY, hashOf, kindOf } from './sprites'

/**
 * What the guild says: Claude's lines to the person, the heroes' status lines, the person's
 * title by the session's spend and each hero's rank by its actions. A line is picked by a
 * seed, not at random: the pane redraws every 400 ms while anyone works, and the same seed
 * keeps the same line on screen until the seed moves on.
 */

/** One line of a pool, always the same one for the same seed. */
export const pick = (pool: readonly string[], seed: string | number) => pool[hashOf(String(seed)) % pool.length] ?? pool[0] ?? ''

// ---------- the person's title, by the session's spend ----------

const TITLES = [
  { from: 0, name: 'сударь', promo: '' },
  { from: 1, name: 'барон', promo: '🎺 Вы пожалованы в бароны!' },
  { from: 5, name: 'граф', promo: '🎺 Вы возведены в графское достоинство!' },
  { from: 15, name: 'герцог', promo: '🎺 Отныне вы герцог!' },
  { from: 40, name: 'ваше величество', promo: '👑 Да здравствует король! Ваш ход, ваше величество' },
] as const

/** Which title the spend has reached: 0 for сударь, up to the last for a king's ransom. */
export const titleIndex = (usd = 0) => TITLES.reduce((at, t, i) => (usd >= t.from ? i : at), 0)

export const titleOf = (usd?: number) => (TITLES[titleIndex(usd)] ?? TITLES[0]).name

// ---------- a hero's rank, by its actions ----------

// Each step also adds to the hero's sprite (`spriteSvg` takes the index); the top two carry a
// mark for the terminal, which has no sprite.
const RANKS = [
  { from: 0, name: 'новобранец', mark: '' },
  { from: 10, name: 'оруженосец', mark: '' },
  { from: 30, name: 'рыцарь', mark: '' },
  { from: 75, name: 'ветеран', mark: '' },
  { from: 150, name: 'мастер', mark: '✦' },
  { from: 300, name: 'легенда', mark: '👑' },
] as const

/** Which rank the actions have reached: 0 for a recruit, up to 5 for a legend. */
export const rankIndex = (actions: number) => RANKS.reduce((at, r, i) => (actions >= r.from ? i : at), 0)

export const rankOf = (actions: number) => (RANKS[rankIndex(actions)] ?? RANKS[0]).name

/** The terminal's mark of a high rank, or '' below it. */
export const rankMark = (actions: number) => (RANKS[rankIndex(actions)] ?? RANKS[0]).mark

// ---------- Claude ----------

/** Past this share of the context the HP bar turns red, and the lines turn to mana. */
export const MANA_LOW = 80

export const WAIT = [
  'Жду вашего хода, {t}',
  'Ваш ход, {t}',
  'Посох наготове. Приказывайте, {t}',
  'Жду решения, {t}',
  'Гильдия ждёт указаний, {t}',
  'Свиток готов, {t}. Что дальше?',
  'Отдыхаю у костра. Зовите, {t}',
  'Слушаю и повинуюсь, {t}',
] as const

export const WAIT_LOW_MANA = [
  'Пора /compact, {t}: мана на исходе',
  'Голова пухнет, {t}. Свиток почти исписан',
  'Ещё пара заклинаний, {t}, и я выдохнусь',
] as const

export const THINK = ['💭 думает…', '📜 листает гримуар…', '🔮 глядит в хрустальный шар…', '🧪 варит зелье…', '✨ плетёт заклинание…'] as const

const THINK_LOW_MANA = '💭 выжимает последние капли маны…'

type Main = { since: number; usd?: number; titled?: number; ctxPercent?: number }

const isLow = (ctxPercent?: number) => (ctxPercent ?? 0) >= MANA_LOW

/** What Claude says while it waits for the person: a promotion once, else a line with the title. */
export function waitLine(m: Main) {
  const at = titleIndex(m.usd)
  const promo = TITLES[at]?.promo
  if (promo && at > (m.titled ?? 0)) return promo
  return pick(isLow(m.ctxPercent) ? WAIT_LOW_MANA : WAIT, m.since).replace('{t}', titleOf(m.usd))
}

/** What Claude is up to between its tools. */
export const thinkLine = (m: Main) => (isLow(m.ctxPercent) ? THINK_LOW_MANA : pick(THINK, m.since))

// ---------- the other heroes ----------

/** At work with no tool running, by the sprite the hero wears. */
const BUSY: Record<string, readonly string[]> = {
  scout: ['вынюхивает', 'рыщет по закоулкам'],
  navigator: ['прокладывает курс', 'сверяется со звёздами'],
  robot: ['вычисляет… бип', 'крутит шестерёнки'],
  knight: ['рубится', 'штурмует стену'],
  alien: ['изучает землян', 'ловит сигнал'],
  rogue: ['крадётся'],
  bard: ['сочиняет балладу'],
  monk: ['медитирует'],
  dragon: ['раздувает пламя'],
}

/** Back from the quest, by the sprite the hero wears. */
export const DONE: Record<string, string> = {
  scout: 'вернулся с картой',
  navigator: 'курс проложен',
  robot: 'задача выполнена, бип-буп',
  knight: 'одержал победу',
  alien: 'контакт установлен',
  rogue: 'добыча в мешке',
  bard: 'баллада сложена',
  monk: 'просветлён',
  dragon: 'сокровища под крылом',
}

const ON_STATUS: Record<Exclude<HeroStatus, 'running' | 'completed'>, readonly string[]> = {
  pending: ['седлает коня', 'точит меч', 'собирает котомку', 'получает задание'],
  waiting: ['ждёт подкрепления', 'ждёт у ворот'],
  idle: ['в таверне 🍺', 'греется у костра', 'чистит доспехи'],
  failed: ['пал в бою', 'споткнулся о баг', 'провалил квест'],
  killed: ['отозван из похода', 'отправлен домой'],
}

/** A session of its own: the guild hears of it only when it leaves and when it is back. */
const ENVOY_AWAY = ['в дальнем походе', 'везёт донесение', 'трудится в своей сессии'] as const
const ENVOY_BACK = ['вернулся с донесением', 'ждёт у ворот с вестями'] as const

const BUSY_ANY = ['в походе', 'выполняет квест'] as const
const DONE_ANY = ['вернулся с добычей', 'квест выполнен'] as const
const IDLE_LOW_MANA = 'выдохся, мана на нуле'

type Hero = { id: string; type: string; status: HeroStatus; doing: string; ctxPercent?: number }

/**
 * A hero's second row: what its tool or its own label says while it works, else a line of its
 * status, in its kind's manner where it has one.
 */
export function heroLine(h: Hero) {
  const isAtWork = h.status === 'running' || h.status === 'pending' || h.status === 'waiting'
  if (isAtWork && h.doing) return h.doing
  const seed = `${h.id}:${h.status}`
  if (h.type === ENVOY) return h.status === 'running' ? pick(ENVOY_AWAY, seed) : pick(ENVOY_BACK, seed)
  const kind = kindOf(h.type)
  switch (h.status) {
    case 'running':
      return pick(BUSY[kind] ?? BUSY_ANY, seed)
    case 'completed':
      return DONE[kind] ?? pick(DONE_ANY, seed)
    case 'idle':
      return isLow(h.ctxPercent) ? IDLE_LOW_MANA : pick(ON_STATUS.idle, seed)
    default:
      return pick(ON_STATUS[h.status], seed)
  }
}
