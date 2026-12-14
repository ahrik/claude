import type { HeroStatus, Lang } from '../types'

/**
 * Every word the pane, the band and `/spend` show, in each language the pane speaks. English
 * is the default; the person picks another with the EN / RU / UZ control or `/spend lang`.
 *
 * A pool has the same length in every language and the same line at the same place: a line is
 * picked by a seed (`pick` in lines.ts), so switching the language keeps the same thought on
 * screen, only in other words. `{t}` is the person's title; `{n}` a count.
 */

export const LANGS = ['en', 'ru', 'uz'] as const satisfies readonly Lang[]
export const DEFAULT_LANG: Lang = 'en'

export const isLang = (v: unknown): v is Lang => typeof v === 'string' && (LANGS as readonly string[]).includes(v)

/** A stored or typed value as a language; anything else is the default. */
export const asLang = (v: unknown): Lang => (isLang(v) ? v : DEFAULT_LANG)

type Pool = readonly string[]
type Kinds<T> = Record<'scout' | 'navigator' | 'robot' | 'knight' | 'alien' | 'rogue' | 'bard' | 'monk' | 'dragon', T>

export type Dict = {
  /** The language's own name, for `/spend lang` and the control's label. */
  name: string

  // ---------- the pane, the band, /spend ----------
  title: string
  command: string
  paneShown: string
  paneHidden: string
  langSet: string
  langUsage: string
  showSpend: string
  hideSpend: string
  context: string
  /** Units of a span: seconds, minutes, hours, as suffixes. */
  unit: { s: string; m: string; h: string }
  limit: { five_hour: string; seven_day: string; spend_limit: string }

  spend: { title: string; session: string; lastRequest: string; perTurn: string; today: string }
  ctx: {
    title: string
    noData: string
    cache: string
    warm: string
    cold: string
    tokens: string
    input: string
    output: string
    cacheRead: string
    cacheWrite: string
  }
  limits: { title: string; resets: string }
  activity: { title: string; session: string; worked: string; messages: string; toolCalls: string }
  /** `{s}` a skill's name, `{w}` the settings it was turned off in, `{e}` an error's words. */
  skills: {
    title: string
    none: string
    header: string
    more: string
    empty: string
    legend: { on: string; manual: string; off: string }
    groups: { project: string; user: string; synced: string; plugin: string; other: string }
    refresh: string
    run: string
    on: string
    off: string
    turnOn: string
    turnOff: string
    turnedOn: string
    turnedOff: string
    offBy: string
    where: { policy: string; flag: string; project: string; user: string }
    badJson: string
    busy: string
    writeFailed: string
    running: string
    runFailed: string
  }
  allTime: { title: string; spent: string; sessions: string; turns: string; tools: string; outputTokens: string }
  /** A card's title folds it to one line or opens it again: the press's name, before the title. */
  fold: { collapse: string; expand: string }
  estimate: string
  unknownPrice: string

  // ---------- the guild ----------
  guild: string
  onQuest: string
  reserve: string
  envoy: string
  /** What a tool call is about, before its argument. */
  raven: string
  hire: string
  sendEnvoy: string
  statusWord: Record<HeroStatus, string>

  /** The person's titles by spend, сударь up to a king; `promo` announces a new one. */
  titles: readonly { name: string; promo: string }[]
  /** A hero's ranks by its actions, recruit up to legend. */
  ranks: readonly string[]

  wait: Pool
  waitLowMana: Pool
  think: Pool
  thinkLowMana: string
  busy: Kinds<Pool>
  done: Kinds<string>
  onStatus: Record<'pending' | 'waiting' | 'idle' | 'failed' | 'killed', Pool>
  envoyAway: Pool
  envoyBack: Pool
  busyAny: Pool
  doneAny: Pool
  idleLowMana: string

  // ---------- alarms ----------
  /** `{n}` a share in percent, `{w}` a rate-limit window's name, `{at}` the time it resets. */
  fx: {
    toastCtx: string
    barCtx: string
    notifyCtx: string
    toastLimit: string
    barLimit: string
    notifyLimit: string
    limitBack: string
    bannerCtxWarn: string
    bannerCtxCritical: string
    hintCtxWarn: string
    hintCtxCritical: string
    bannerLimit: string
    hintLimit: string
    compact: string
    fading: string
    soundOn: string
    soundOff: string
    mascotOn: string
    mascotOff: string
    notifyOn: string
    notifyOff: string
    demo: string
    usage: string
  }

  // ---------- the action buttons ----------
  /** The buttons of the Context card and the switches row; `{e}` an error's words. */
  act: {
    compact: string
    compactFocus: string
    focusHint: string
    compacting: string
    compactQueued: string
    compactSkipped: string
    compactFailed: string
    stop: string
    clear: string
    clearConfirm: string
    clearFailed: string
    sound: string
    mascot: string
    notify: string
  }

  // ---------- the update button ----------
  /** `{v}` a version, `{cmd}` the command that updates the plugin by hand. */
  update: {
    /** The button, shown only when a newer version is published. */
    button: string
    running: string
    done: string
    /** Under `done`: the new version runs once plugins reload or the session restarts. */
    restart: string
    failed: string
    /** Under `failed`: the way to update by hand. */
    byHand: string
    retry: string
  }
}

const en: Dict = {
  name: 'English',

  title: 'Spend',
  command: 'Show or hide the spend and stats pane',
  paneShown: 'Spend pane shown.',
  paneHidden: 'Spend pane hidden.',
  langSet: 'Language: English.',
  langUsage: 'Usage: /spend lang en|ru|uz',
  showSpend: 'Show spend',
  hideSpend: 'Hide spend',
  context: 'context',
  unit: { s: 's', m: 'm', h: 'h' },
  limit: { five_hour: '5 h', seven_day: '7 days', spend_limit: 'budget' },

  spend: { title: 'Spend', session: 'this session', lastRequest: 'Last request', perTurn: 'Average per turn', today: 'Today' },
  ctx: {
    title: 'Context',
    noData: 'No data until the first reply',
    cache: 'Prompt cache',
    warm: 'warm',
    cold: 'cold',
    tokens: 'tokens this session',
    input: 'In',
    output: 'Out',
    cacheRead: 'Cache rd',
    cacheWrite: 'Cache wr',
  },
  limits: { title: 'Limits', resets: 'resets' },
  activity: { title: 'Activity', session: 'session time', worked: 'Claude worked', messages: 'Messages / turns', toolCalls: 'Tool calls' },
  skills: {
    title: 'Skills',
    none: 'None used this session',
    header: 'session / all time',
    more: 'more',
    empty: 'No skills found',
    legend: { on: 'on', manual: 'by hand', off: 'off' },
    groups: { project: 'Project', user: 'Global', synced: 'claude.ai', plugin: 'Plugins', other: 'Other used' },
    refresh: 'Look up the skills again',
    run: 'Run',
    on: 'on',
    off: 'off',
    turnOn: 'Turn on',
    turnOff: 'Turn off',
    turnedOn: 'Skill {s} is on',
    turnedOff: 'Skill {s} is off',
    offBy: '{s} is turned off in the {w} settings: change it there',
    where: { policy: 'managed', flag: '--settings', project: 'project', user: 'user' },
    badJson: '.claude/settings.local.json is not valid JSON: nothing changed',
    busy: 'the file kept changing',
    writeFailed: 'Could not change .claude/settings.local.json: {e}',
    running: 'Running /{s}',
    runFailed: 'Could not run /{s}: {e}',
  },
  allTime: {
    title: 'All time',
    spent: 'Spent',
    sessions: 'Sessions today / all',
    turns: 'Turns in all',
    tools: 'Tool calls in all',
    outputTokens: 'Output tokens in all',
  },
  fold: { collapse: 'Collapse', expand: 'Expand' },
  estimate: 'An estimate from list prices, not a bill.',
  unknownPrice: ' One model has no known price.',

  guild: 'GUILD',
  onQuest: '{n} on a quest',
  reserve: '+{n} in reserve',
  envoy: 'envoy',
  raven: 'sends a raven',
  hire: 'hires for the guild',
  sendEnvoy: 'sends an envoy',
  statusWord: {
    pending: 'at the start',
    running: 'at work',
    waiting: 'waiting',
    idle: 'resting',
    completed: 'finished',
    failed: 'fell',
    killed: 'stopped',
  },

  titles: [
    { name: 'sir', promo: '' },
    { name: 'baron', promo: '🎺 You are made a baron!' },
    { name: 'count', promo: '🎺 You are raised to the rank of count!' },
    { name: 'duke', promo: '🎺 Henceforth you are a duke!' },
    { name: 'your majesty', promo: '👑 Long live the king! Your move, your majesty' },
  ],
  ranks: ['recruit', 'squire', 'knight', 'veteran', 'master', 'legend'],

  wait: [
    'Awaiting your move, {t}',
    'Your move, {t}',
    'Staff at the ready. Command me, {t}',
    'Awaiting your decision, {t}',
    'The guild awaits your orders, {t}',
    'The scroll is ready, {t}. What next?',
    'Resting by the campfire. Call me, {t}',
    'I hear and obey, {t}',
  ],
  waitLowMana: [
    'Time to /compact, {t}: my mana runs dry',
    'My head is swimming, {t}. The scroll is nearly full',
    'A couple more spells, {t}, and I am spent',
  ],
  think: ['💭 thinking…', '📜 leafing through the grimoire…', '🔮 gazing into the crystal ball…', '🧪 brewing a potion…', '✨ weaving a spell…'],
  thinkLowMana: '💭 wringing out the last drops of mana…',
  busy: {
    scout: ['sniffing around', 'prowling the back alleys'],
    navigator: ['charting a course', 'reading the stars'],
    robot: ['computing… beep', 'turning its gears'],
    knight: ['in the thick of battle', 'storming the wall'],
    alien: ['studying earthlings', 'catching a signal'],
    rogue: ['sneaking about'],
    bard: ['composing a ballad'],
    monk: ['meditating'],
    dragon: ['stoking the flames'],
  },
  done: {
    scout: 'back with a map',
    navigator: 'course charted',
    robot: 'task complete, beep-boop',
    knight: 'carried the day',
    alien: 'contact established',
    rogue: 'loot in the sack',
    bard: 'the ballad is sung',
    monk: 'enlightened',
    dragon: 'treasure under its wing',
  },
  onStatus: {
    pending: ['saddling a horse', 'sharpening a sword', 'packing a knapsack', 'taking orders'],
    waiting: ['waiting for reinforcements', 'waiting at the gates'],
    idle: ['at the tavern 🍺', 'warming by the fire', 'polishing armor'],
    failed: ['fell in battle', 'tripped over a bug', 'failed the quest'],
    killed: ['recalled from the campaign', 'sent home'],
  },
  envoyAway: ['on a far journey', 'carrying a dispatch', 'toiling in a session of its own'],
  envoyBack: ['back with a dispatch', 'at the gates with news'],
  busyAny: ['on a campaign', 'on a quest'],
  doneAny: ['back with loot', 'quest complete'],
  idleLowMana: 'spent, mana at zero',
  fx: {
    toastCtx: '🧪 Mana at {n}%: time to think of /compact',
    barCtx: '⚠ Mana {n}% · /compact',
    notifyCtx: 'Context at {n}%: Claude will soon compact the conversation by itself',
    toastLimit: '⏳ {w} limit at {n}%',
    barLimit: '⚠ {w} limit {n}% · resets {at}',
    notifyLimit: 'The {w} limit is at {n}%; it resets {at}',
    limitBack: 'The {w} limit has reset: back to the quest',
    bannerCtxWarn: 'Mana runs low: {n}%',
    bannerCtxCritical: 'Mana nearly gone: {n}%',
    hintCtxWarn: 'Time to think of /compact',
    hintCtxCritical: 'Compaction comes soon. Compact now, while you remember what matters.',
    bannerLimit: '{w} limit: {n}%',
    hintLimit: 'Resets at {at}',
    compact: 'Compact',
    fading: 'cooling',
    soundOn: 'Sounds on.',
    soundOff: 'Sounds off.',
    mascotOn: 'The mascot is back by the prompt.',
    mascotOff: 'The mascot has left the prompt.',
    notifyOn: 'Alarm notifications on.',
    notifyOff: 'Alarm notifications off.',
    demo: 'A rehearsal of every alarm, about 30 seconds.',
    usage: 'Usage: /spend [lang en|ru|uz | sound on|off | mascot on|off | notify on|off | demo]',
  },
  act: {
    compact: '🗜 Compact',
    compactFocus: '🎯 Compact with focus',
    focusHint: 'Type in the prompt box what the summary should keep, then press again.',
    compacting: '🗜 Compacting the conversation…',
    compactQueued: '🗜 Will compact as soon as Claude finishes.',
    compactSkipped: 'Compaction was skipped by another plugin.',
    compactFailed: 'Could not compact: {e}',
    stop: '⏹ Stop',
    clear: '🧹 New conversation',
    clearConfirm: '🧹 Sure? Press again',
    clearFailed: 'Could not clear: {e}',
    sound: '🔊 Sound',
    mascot: '🐾 Mascot',
    notify: '🔔 Alerts',
  },
  update: {
    button: '⟳ Update to {v}',
    running: '⟳ Updating…',
    done: '✓ Updated to {v}',
    restart: 'Run /reload-plugins or restart the session',
    failed: '⚠ Update failed',
    byHand: 'Run: {cmd}',
    retry: 'Try again',
  },
}

const ru: Dict = {
  name: 'Русский',

  title: 'Расходы',
  command: 'Открыть панель расходов и статистики',
  paneShown: 'Панель расходов открыта.',
  paneHidden: 'Панель расходов скрыта.',
  langSet: 'Язык: русский.',
  langUsage: 'Использование: /spend lang en|ru|uz',
  showSpend: 'Показать расходы',
  hideSpend: 'Скрыть расходы',
  context: 'контекст',
  unit: { s: 'с', m: 'м', h: 'ч' },
  limit: { five_hour: '5 ч', seven_day: '7 дн', spend_limit: 'бюджет' },

  spend: { title: 'Расходы', session: 'за сессию', lastRequest: 'Последний запрос', perTurn: 'В среднем за ход', today: 'Сегодня' },
  ctx: {
    title: 'Контекст',
    noData: 'Нет данных до первого ответа',
    cache: 'Кэш промпта',
    warm: 'тёплый',
    cold: 'остыл',
    tokens: 'токены за сессию',
    input: 'Вход',
    output: 'Выход',
    cacheRead: 'Кэш чт.',
    cacheWrite: 'Кэш зап.',
  },
  limits: { title: 'Лимиты', resets: 'сброс' },
  activity: {
    title: 'Активность',
    session: 'длится сессия',
    worked: 'Claude работал',
    messages: 'Сообщений / ходов',
    toolCalls: 'Вызовов инструментов',
  },
  skills: {
    title: 'Скиллы',
    none: 'В этой сессии не вызывались',
    header: 'сессия / всего',
    more: 'ещё',
    empty: 'Скиллы не найдены',
    legend: { on: 'работает', manual: 'вручную', off: 'выкл' },
    groups: { project: 'Проект', user: 'Глобальные', synced: 'claude.ai', plugin: 'Плагины', other: 'Другие вызванные' },
    refresh: 'Найти скиллы заново',
    run: 'Запустить',
    on: 'вкл',
    off: 'выкл',
    turnOn: 'Включить',
    turnOff: 'Выключить',
    turnedOn: 'Скилл {s} включён',
    turnedOff: 'Скилл {s} выключен',
    offBy: '{s} выключен в настройках ({w}): менять там',
    where: { policy: 'организации', flag: '--settings', project: 'проекта', user: 'пользователя' },
    badJson: 'В .claude/settings.local.json неверный JSON: ничего не изменено',
    busy: 'файл всё время менялся',
    writeFailed: 'Не удалось изменить .claude/settings.local.json: {e}',
    running: 'Запускаю /{s}',
    runFailed: 'Не удалось запустить /{s}: {e}',
  },
  allTime: {
    title: 'За всё время',
    spent: 'Потрачено',
    sessions: 'Сессий сегодня / всего',
    turns: 'Ходов всего',
    tools: 'Инструментов всего',
    outputTokens: 'Выход токенов всего',
  },
  fold: { collapse: 'Свернуть', expand: 'Развернуть' },
  estimate: 'Оценка по прайсу, не счёт.',
  unknownPrice: ' Есть модель без цены.',

  guild: 'ГИЛЬДИЯ',
  onQuest: '{n} на задании',
  reserve: '+{n} в резерве',
  envoy: 'гонец',
  raven: 'шлёт ворона',
  hire: 'нанимает в гильдию',
  sendEnvoy: 'отправляет гонца',
  statusWord: {
    pending: 'на старте',
    running: 'в деле',
    waiting: 'ждёт',
    idle: 'отдыхает',
    completed: 'финишировал',
    failed: 'упал',
    killed: 'остановлен',
  },

  titles: [
    { name: 'сударь', promo: '' },
    { name: 'барон', promo: '🎺 Вы пожалованы в бароны!' },
    { name: 'граф', promo: '🎺 Вы возведены в графское достоинство!' },
    { name: 'герцог', promo: '🎺 Отныне вы герцог!' },
    { name: 'ваше величество', promo: '👑 Да здравствует король! Ваш ход, ваше величество' },
  ],
  ranks: ['новобранец', 'оруженосец', 'рыцарь', 'ветеран', 'мастер', 'легенда'],

  wait: [
    'Жду вашего хода, {t}',
    'Ваш ход, {t}',
    'Посох наготове. Приказывайте, {t}',
    'Жду решения, {t}',
    'Гильдия ждёт указаний, {t}',
    'Свиток готов, {t}. Что дальше?',
    'Отдыхаю у костра. Зовите, {t}',
    'Слушаю и повинуюсь, {t}',
  ],
  waitLowMana: [
    'Пора /compact, {t}: мана на исходе',
    'Голова пухнет, {t}. Свиток почти исписан',
    'Ещё пара заклинаний, {t}, и я выдохнусь',
  ],
  think: ['💭 думает…', '📜 листает гримуар…', '🔮 глядит в хрустальный шар…', '🧪 варит зелье…', '✨ плетёт заклинание…'],
  thinkLowMana: '💭 выжимает последние капли маны…',
  busy: {
    scout: ['вынюхивает', 'рыщет по закоулкам'],
    navigator: ['прокладывает курс', 'сверяется со звёздами'],
    robot: ['вычисляет… бип', 'крутит шестерёнки'],
    knight: ['рубится', 'штурмует стену'],
    alien: ['изучает землян', 'ловит сигнал'],
    rogue: ['крадётся'],
    bard: ['сочиняет балладу'],
    monk: ['медитирует'],
    dragon: ['раздувает пламя'],
  },
  done: {
    scout: 'вернулся с картой',
    navigator: 'курс проложен',
    robot: 'задача выполнена, бип-буп',
    knight: 'одержал победу',
    alien: 'контакт установлен',
    rogue: 'добыча в мешке',
    bard: 'баллада сложена',
    monk: 'просветлён',
    dragon: 'сокровища под крылом',
  },
  onStatus: {
    pending: ['седлает коня', 'точит меч', 'собирает котомку', 'получает задание'],
    waiting: ['ждёт подкрепления', 'ждёт у ворот'],
    idle: ['в таверне 🍺', 'греется у костра', 'чистит доспехи'],
    failed: ['пал в бою', 'споткнулся о баг', 'провалил квест'],
    killed: ['отозван из похода', 'отправлен домой'],
  },
  envoyAway: ['в дальнем походе', 'везёт донесение', 'трудится в своей сессии'],
  envoyBack: ['вернулся с донесением', 'ждёт у ворот с вестями'],
  busyAny: ['в походе', 'выполняет квест'],
  doneAny: ['вернулся с добычей', 'квест выполнен'],
  idleLowMana: 'выдохся, мана на нуле',
  fx: {
    toastCtx: '🧪 Мана {n}%: пора подумать о /compact',
    barCtx: '⚠ Мана {n}% · /compact',
    notifyCtx: 'Контекст {n}%: скоро Claude сам сожмёт разговор',
    toastLimit: '⏳ Лимит {w}: {n}%',
    barLimit: '⚠ Лимит {w}: {n}% · сброс в {at}',
    notifyLimit: 'Лимит {w}: {n}%, сбросится в {at}',
    limitBack: 'Лимит {w} восстановился: снова в поход',
    bannerCtxWarn: 'Мана на исходе: {n}%',
    bannerCtxCritical: 'Мана почти иссякла: {n}%',
    hintCtxWarn: 'Пора подумать о /compact',
    hintCtxCritical: 'Скоро автосжатие. Сожми сам, пока помнишь, что важно.',
    bannerLimit: 'Лимит {w}: {n}%',
    hintLimit: 'Сбросится в {at}',
    compact: 'Сжать',
    fading: 'остывает',
    soundOn: 'Звуки включены.',
    soundOff: 'Звуки выключены.',
    mascotOn: 'Маскот снова у поля ввода.',
    mascotOff: 'Маскот ушёл от поля ввода.',
    notifyOn: 'Уведомления о тревогах включены.',
    notifyOff: 'Уведомления о тревогах выключены.',
    demo: 'Репетиция всех тревог, около 30 секунд.',
    usage: 'Использование: /spend [lang en|ru|uz | sound on|off | mascot on|off | notify on|off | demo]',
  },
  act: {
    compact: '🗜 Сжать',
    compactFocus: '🎯 Сжать с фокусом',
    focusHint: 'Напишите в поле промпта, что сохранить при сжатии, и нажмите снова.',
    compacting: '🗜 Сжимаю разговор…',
    compactQueued: '🗜 Сожму, как только Claude закончит.',
    compactSkipped: 'Сжатие отменил другой плагин.',
    compactFailed: 'Не удалось сжать: {e}',
    stop: '⏹ Стоп',
    clear: '🧹 Новый разговор',
    clearConfirm: '🧹 Точно? Нажмите ещё раз',
    clearFailed: 'Не удалось очистить: {e}',
    sound: '🔊 Звук',
    mascot: '🐾 Маскот',
    notify: '🔔 Уведомления',
  },
  update: {
    button: '⟳ Обновить до {v}',
    running: '⟳ Обновляю…',
    done: '✓ Обновлено до {v}',
    restart: 'Выполните /reload-plugins или перезапустите сессию',
    failed: '⚠ Не удалось обновить',
    byHand: 'Вручную: {cmd}',
    retry: 'Ещё раз',
  },
}

// Uzbek in the Latin script, with the official oʻ and gʻ (U+02BB) and the tutuq belgisi ʼ (U+02BC).
const uz: Dict = {
  name: 'Oʻzbekcha',

  title: 'Xarajatlar',
  command: 'Xarajatlar va statistika panelini ochish yoki yopish',
  paneShown: 'Xarajatlar paneli ochildi.',
  paneHidden: 'Xarajatlar paneli yashirildi.',
  langSet: 'Til: oʻzbekcha.',
  langUsage: 'Foydalanish: /spend lang en|ru|uz',
  showSpend: 'Xarajatlarni koʻrsatish',
  hideSpend: 'Xarajatlarni yashirish',
  context: 'kontekst',
  unit: { s: ' s', m: ' daq', h: ' soat' },
  limit: { five_hour: '5 soat', seven_day: '7 kun', spend_limit: 'byudjet' },

  spend: { title: 'Xarajatlar', session: 'sessiya uchun', lastRequest: 'Oxirgi soʻrov', perTurn: 'Bir navbatga oʻrtacha', today: 'Bugun' },
  ctx: {
    title: 'Kontekst',
    noData: 'Birinchi javobgacha maʼlumot yoʻq',
    cache: 'Prompt keshi',
    warm: 'iliq',
    cold: 'sovigan',
    tokens: 'sessiyadagi tokenlar',
    input: 'Kirish',
    output: 'Chiqish',
    cacheRead: 'Kesh oʻq.',
    cacheWrite: 'Kesh yoz.',
  },
  limits: { title: 'Limitlar', resets: 'tiklanish' },
  activity: {
    title: 'Faollik',
    session: 'sessiya davomiyligi',
    worked: 'Claude ishladi',
    messages: 'Xabarlar / navbatlar',
    toolCalls: 'Asbob chaqiruvlari',
  },
  skills: {
    title: 'Skillar',
    none: 'Bu sessiyada chaqirilmagan',
    header: 'sessiya / jami',
    more: 'yana',
    empty: 'Skillar topilmadi',
    legend: { on: 'ishlaydi', manual: 'qoʻlda', off: 'oʻchiq' },
    groups: { project: 'Loyiha', user: 'Global', synced: 'claude.ai', plugin: 'Plaginlar', other: 'Boshqa chaqirilganlar' },
    refresh: 'Skillarni qayta topish',
    run: 'Ishga tushirish',
    on: 'yoq',
    off: 'oʻch',
    turnOn: 'Yoqish',
    turnOff: 'Oʻchirish',
    turnedOn: '{s} skili yoqildi',
    turnedOff: '{s} skili oʻchirildi',
    offBy: '{s} sozlamalarda oʻchirilgan ({w}): oʻsha yerda oʻzgartiring',
    where: { policy: 'tashkilot', flag: '--settings', project: 'loyiha', user: 'foydalanuvchi' },
    badJson: '.claude/settings.local.json da JSON xato: hech narsa oʻzgarmadi',
    busy: 'fayl doim oʻzgarib turdi',
    writeFailed: '.claude/settings.local.json ni oʻzgartirib boʻlmadi: {e}',
    running: '/{s} ishga tushirilmoqda',
    runFailed: '/{s} ni ishga tushirib boʻlmadi: {e}',
  },
  allTime: {
    title: 'Hamma vaqt',
    spent: 'Sarflandi',
    sessions: 'Sessiyalar bugun / jami',
    turns: 'Jami navbatlar',
    tools: 'Jami asbob chaqiruvlari',
    outputTokens: 'Jami chiqish tokenlari',
  },
  fold: { collapse: 'Yigʻish', expand: 'Yoyish' },
  estimate: 'Narxlar boʻyicha taxmin, hisob emas.',
  unknownPrice: ' Narxi nomaʼlum model bor.',

  guild: 'GILDIYA',
  onQuest: '{n} topshiriqda',
  reserve: '+{n} zaxirada',
  envoy: 'chopar',
  raven: 'qargʻa uchirmoqda',
  hire: 'gildiyaga yollamoqda',
  sendEnvoy: 'chopar joʻnatmoqda',
  statusWord: {
    pending: 'startda',
    running: 'ishda',
    waiting: 'kutmoqda',
    idle: 'dam olmoqda',
    completed: 'marraga yetdi',
    failed: 'yiqildi',
    killed: 'toʻxtatildi',
  },

  titles: [
    { name: 'janob', promo: '' },
    { name: 'baron', promo: '🎺 Sizga baron unvoni berildi!' },
    { name: 'graf', promo: '🎺 Siz graf darajasiga koʻtarildingiz!' },
    { name: 'gersog', promo: '🎺 Bundan buyon siz gersogsiz!' },
    { name: 'oliy hazratlari', promo: '👑 Yashasin qirol! Navbat sizda, oliy hazratlari' },
  ],
  ranks: ['yangi askar', 'navkar', 'ritsar', 'faxriy', 'usta', 'afsona'],

  wait: [
    'Yurishingizni kutyapman, {t}',
    'Navbat sizda, {t}',
    'Hassa shay. Buyuring, {t}',
    'Qaroringizni kutyapman, {t}',
    'Gildiya farmoningizni kutmoqda, {t}',
    'Oʻram tayyor, {t}. Endi nima?',
    'Gulxan yonida dam olyapman. Chaqiring, {t}',
    'Bosh ustiga, {t}',
  ],
  waitLowMana: [
    '/compact vaqti keldi, {t}: mana tugayapti',
    'Boshim gʻovlab ketdi, {t}. Oʻram deyarli toʻldi',
    'Yana bir-ikki afsun, {t}, va holdan toyaman',
  ],
  think: ['💭 oʻylayapti…', '📜 sehrnomani varaqlayapti…', '🔮 billur sharga boqmoqda…', '🧪 iksir qaynatmoqda…', '✨ afsun toʻqimoqda…'],
  thinkLowMana: '💭 mananing soʻnggi tomchilarini siqmoqda…',
  busy: {
    scout: ['iz olmoqda', 'tor koʻchalarni kezmoqda'],
    navigator: ['yoʻl chizmoqda', 'yulduzlarga qarab moʻljal olmoqda'],
    robot: ['hisoblamoqda… bip', 'tishli gʻildiraklarini aylantirmoqda'],
    knight: ['jang qilmoqda', 'qalʼa devoriga hujum qilmoqda'],
    alien: ['yerliklarni oʻrganmoqda', 'signal tutmoqda'],
    rogue: ['pusib yurmoqda'],
    bard: ['doston toʻqimoqda'],
    monk: ['mulohazaga choʻmgan'],
    dragon: ['olov puflamoqda'],
  },
  done: {
    scout: 'xarita bilan qaytdi',
    navigator: 'yoʻl chizildi',
    robot: 'vazifa bajarildi, bip-bup',
    knight: 'gʻalaba qozondi',
    alien: 'aloqa oʻrnatildi',
    rogue: 'oʻlja qopda',
    bard: 'doston tayyor',
    monk: 'maʼrifatga erishdi',
    dragon: 'xazina qanoti ostida',
  },
  onStatus: {
    pending: ['otini egarlamoqda', 'qilichini charxlamoqda', 'xurjunini yigʻmoqda', 'topshiriq olmoqda'],
    waiting: ['madad kutmoqda', 'darvoza oldida kutmoqda'],
    idle: ['choyxonada 🍵', 'gulxan yonida isinmoqda', 'sovutini tozalamoqda'],
    failed: ['jangda qulab tushdi', 'bagga qoqildi', 'topshiriqni uddalay olmadi'],
    killed: ['yurishdan chaqirib olindi', 'uyiga joʻnatildi'],
  },
  envoyAway: ['uzoq safarda', 'maktub olib ketmoqda', 'oʻz sessiyasida mehnat qilmoqda'],
  envoyBack: ['maktub bilan qaytdi', 'darvoza oldida xabar bilan kutmoqda'],
  busyAny: ['safarda', 'topshiriq bajarmoqda'],
  doneAny: ['oʻlja bilan qaytdi', 'topshiriq bajarildi'],
  idleLowMana: 'holdan toydi, mana nolda',
  fx: {
    toastCtx: '🧪 Mana {n}%: /compact haqida oʻylash vaqti',
    barCtx: '⚠ Mana {n}% · /compact',
    notifyCtx: 'Kontekst {n}%: tez orada Claude suhbatni oʻzi siqadi',
    toastLimit: '⏳ {w} limiti: {n}%',
    barLimit: '⚠ {w} limiti: {n}% · {at} da tiklanadi',
    notifyLimit: '{w} limiti {n}% da; {at} da tiklanadi',
    limitBack: '{w} limiti tiklandi: yana yurishga',
    bannerCtxWarn: 'Mana tugayapti: {n}%',
    bannerCtxCritical: 'Mana deyarli tugadi: {n}%',
    hintCtxWarn: '/compact haqida oʻylash vaqti',
    hintCtxCritical: 'Tez orada avtomatik siqish. Muhimini eslab turganingizda oʻzingiz siqing.',
    bannerLimit: '{w} limiti: {n}%',
    hintLimit: '{at} da tiklanadi',
    compact: 'Siqish',
    fading: 'sovumoqda',
    soundOn: 'Ovozlar yoqildi.',
    soundOff: 'Ovozlar oʻchirildi.',
    mascotOn: 'Maskot yana kiritish maydoni yonida.',
    mascotOff: 'Maskot kiritish maydonidan ketdi.',
    notifyOn: 'Xavf bildirishnomalari yoqildi.',
    notifyOff: 'Xavf bildirishnomalari oʻchirildi.',
    demo: 'Barcha xavflarning mashqi, taxminan 30 soniya.',
    usage: 'Foydalanish: /spend [lang en|ru|uz | sound on|off | mascot on|off | notify on|off | demo]',
  },
  act: {
    compact: '🗜 Siqish',
    compactFocus: '🎯 Fokus bilan siqish',
    focusHint: 'Prompt maydoniga siqishda nima saqlanishini yozing va yana bosing.',
    compacting: '🗜 Suhbat siqilmoqda…',
    compactQueued: '🗜 Claude tugatishi bilan siqaman.',
    compactSkipped: 'Siqishni boshqa plagin bekor qildi.',
    compactFailed: 'Siqib boʻlmadi: {e}',
    stop: '⏹ Toʻxtatish',
    clear: '🧹 Yangi suhbat',
    clearConfirm: '🧹 Aniqmi? Yana bosing',
    clearFailed: 'Tozalab boʻlmadi: {e}',
    sound: '🔊 Ovoz',
    mascot: '🐾 Maskot',
    notify: '🔔 Bildirishnomalar',
  },
  update: {
    button: '⟳ {v} ga yangilash',
    running: '⟳ Yangilanmoqda…',
    done: '✓ {v} ga yangilandi',
    restart: '/reload-plugins ni bajaring yoki sessiyani qayta ishga tushiring',
    failed: '⚠ Yangilab boʻlmadi',
    byHand: 'Qoʻlda: {cmd}',
    retry: 'Yana urinish',
  },
}

export const DICTS: Record<Lang, Dict> = { en, ru, uz }

/** The words of a language. */
export const dictOf = (lang: Lang): Dict => DICTS[lang] ?? en

/** A template with `{n}` filled. */
export const fill = (text: string, n: number | string) => text.replace('{n}', String(n))

/** A tool call's words, kept as a mark until drawn: the language may change while it runs. */
export const VERB = { raven: '⟪raven⟫', hire: '⟪hire⟫', sendEnvoy: '⟪sendEnvoy⟫' } as const

/** A hero's row with its marks put in the pane's words. */
export const say = (text: string, d: Dict) =>
  text.replace(/⟪(raven|hire|sendEnvoy)⟫/g, (_, k: keyof typeof VERB) => d[k])

// ---------- the person's choice ----------

/** The store key of the choice, kept across sessions. */
export const LANG_KEY = 'lang'
