import type { CuratedFreq, CuratedId, HeroStatus, Lang, ThemeId, TipId } from '../types'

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
  limit: { five_hour: string; seven_day: string; seven_day_fable: string; spend_limit: string }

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
  limits: { title: string; resets: string; left: string }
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
    /** The 🔍 search for plugins that fit this project. `{e}` why it failed, `{s}` a plugin, `{c}` a command. */
    find: {
      button: string
      hint: string
      searching: string
      group: string
      stack: string
      again: string
      install: string
      installing: string
      reload: string
      empty: string
      failed: string
      noMarketplaces: string
      timedOut: string
      emptyReply: string
      badReply: string
      installedToast: string
      needsTerminal: string
      installFailed: string
      reloadFailed: string
      /** The language the model writes its reasons in, named in English for it. */
      modelLanguage: string
    }
    /** The third-party packs. `{s}` a pack, `{c}` a command, `{e}` an error's words, `{d}` a date. */
    curated: {
      group: string
      legend: string
      add: string
      adding: string
      github: string
      freq: Record<CuratedFreq, string>
      packs: Record<CuratedId, string>
      added: string
      addFailed: string
      runInTerminal: string
      more: string
    }
  }
  allTime: { title: string; spent: string; sessions: string; turns: string; tools: string; outputTokens: string }
  /** A card's title folds it to one line or opens it again: the press's name, before the title. */
  fold: { collapse: string; expand: string }
  /** "⇅ Order" under the cards: ↑ ↓ on their titles while it is on. `up` / `down` before a card's title. */
  order: { toggle: string; up: string; down: string; reset: string; resetDone: string }
  /** The guild's theme: the control's word, each theme's name, `/spend theme`'s answers; `{s}` a theme's name. */
  theme: { label: string; names: Record<ThemeId, string>; set: string; usage: string }
  /** A theme's chapter: its number `{n}`, and the toast as it opens, `{s}` its name. */
  chapter: { nth: string; opened: string }
  estimate: string
  unknownPrice: string

  // ---------- the guild ----------
  guild: string
  onQuest: string
  reserve: string
  envoy: string
  /** What a tool call is about, before its argument: its emoji and its words. */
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

  // ---------- the tips ----------
  /**
   * The Tips card: its words, and each tip's title and one or two lines. `{n}` a share in percent
   * or a count, `{w}` a rate-limit window's name, `{usd}` a sum.
   */
  tips: {
    title: string
    /** Under a tip: its page in the docs, its lesson of Anthropic Academy. */
    doc: string
    lesson: string
    /** ✕ beside a tip: the press's name, before the tip's title. */
    dismiss: string
    /** ‹ › in the card's title: the presses' names. */
    prev: string
    next: string
    restore: string
    /** When every tip was put away. */
    none: string
    restored: string
    /** A learning tip, shown while nothing in the session calls for one. */
    learn: string
    items: Record<TipId, { title: string; body: string }>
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
  limit: { five_hour: '5 h', seven_day: '7 days', seven_day_fable: 'Fable · 7 days', spend_limit: 'budget' },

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
  limits: { title: 'Limits', resets: 'resets', left: 'left' },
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
    find: {
      button: 'Find skills for this project',
      hint: "Haiku reads the project and the marketplaces' plugins: a few cents a search",
      searching: 'Looking for skills that fit this project…',
      group: 'For this project',
      stack: 'Stack',
      again: 'Search again',
      install: 'Install for this project',
      installing: 'installing…',
      reload: 'Turn them on now: /reload-plugins',
      empty: 'Nothing in the known marketplaces fits this project',
      failed: 'The search failed: {e}',
      noMarketplaces: 'No marketplace is known yet: add one with /plugin',
      timedOut: 'the model took too long',
      emptyReply: 'the model gave no answer',
      badReply: "the model's answer could not be read",
      installedToast: '{s} is installed for this project: /reload-plugins turns it on',
      needsTerminal: 'This plugin wants your yes: run {c} in a terminal',
      installFailed: 'Could not install {s}: {e}',
      reloadFailed: 'Could not run /reload-plugins: {e}',
      modelLanguage: 'English',
    },
    curated: {
      group: 'Third-party packs',
      legend: '★ rating · GitHub stars on {d} · your runs n / N',
      add: 'Install for this project',
      adding: 'installing…',
      github: 'GitHub',
      freq: { daily: 'every day', task: 'per task', project: 'per project', rare: 'now and then' },
      packs: {
        superpowers: 'A factory for big existing projects: brainstorm, plan, TDD, review',
        mattpocock: 'Skills of a strong engineer; grill-me interviews you on a task before the code',
        ponytail: 'The lazy senior dev: less code, YAGNI, no filler',
        aiFactory: 'A factory for new projects: context, specs and workflows set up for you',
        uiUxProMax: 'Design sense for UI: styles, palettes, layouts',
        gsd: 'Light spec-driven development and context engineering',
        specKit: "GitHub's spec-driven development: spec, plan, tasks",
        trailOfBits: 'Security research and audit skills, a marketplace of 48 plugins',
        vercel: "Vercel's skills for React, Next.js and the web",
        wshobson: 'Agents and workflows for many stacks, 94 plugins',
        bmad: 'A heavy agile process with roles, from idea to code',
        claudeSkills: '400+ skills across engineering, product and business',
        voltagent: '100+ subagents in 10 plugins',
      },
      added: '{s} is added: 🔍 now picks from its plugins',
      addFailed: 'Could not add the marketplace {s}: {e}',
      runInTerminal: 'Not a plugin: run {c} in a terminal',
      more: 'More:',
    },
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
  order: { toggle: '⇅ Order', up: 'Move up', down: 'Move down', reset: 'Reset order', resetDone: 'The cards are back in their first order.' },
  theme: {
    label: '🎭 Theme',
    names: { fantasy: 'Fantasy', starwars: 'Star Wars', cyberpunk: 'Cyberpunk', steampunk: 'Steampunk' },
    set: 'Theme: {s}.',
    usage: 'Usage: /spend theme fantasy|starwars|cyberpunk|steampunk',
  },
  chapter: { nth: 'Chapter {n}', opened: '📖 Chapter {n}: {s}' },
  estimate: 'An estimate from list prices, not a bill.',
  unknownPrice: ' One model has no known price.',

  guild: 'GUILD',
  onQuest: '{n} on a quest',
  reserve: '+{n} in reserve',
  envoy: 'envoy',
  raven: '🦅 sends a raven',
  hire: '📯 hires for the guild',
  sendEnvoy: '📜 sends an envoy',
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
    usage: 'Usage: /spend [lang en|ru|uz | theme fantasy|starwars|cyberpunk|steampunk | sound on|off | mascot on|off | notify on|off | tips reset | order reset | demo]',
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
  tips: {
    title: 'Tips',
    doc: '📖 Docs',
    lesson: '🎓 Lesson',
    dismiss: 'Do not show again',
    prev: 'Previous tip',
    next: 'Next tip',
    restore: 'Show hidden tips',
    none: 'Every tip is hidden. /spend tips reset brings them back.',
    restored: 'Hidden tips are back.',
    learn: 'worth knowing',
    items: {
      ctxRewind: {
        title: 'Context {n}%: drop the dead ends first',
        body: 'Press Esc twice or run /rewind to go back past a failed attempt, so it is not carried into the summary. Then /compact with a focus.',
      },
      cacheFading: {
        title: 'The prompt cache is about to expire',
        body: 'Reply now and the next request reads the cache cheaply. After it expires, the whole context is processed again at full input price.',
      },
      ctxNotice: {
        title: 'Context {n}%: new task or same one?',
        body: 'A new, unrelated task: /clear and start clean. The same task: /compact with a focus on what to keep. /context shows what fills the window.',
      },
      limitHalf: {
        title: '{w} limit at {n}%',
        body: 'The 5-hour and weekly windows are shared by all models, so switching models does not give them back. Save turns: lower /effort, /clear between tasks, check /usage.',
      },
      cacheCold: {
        title: 'The cache went cold',
        body: 'The next request pays to write the whole {n}% context again. If you are moving to another topic, /clear first is cheaper.',
      },
      costlyTurn: {
        title: 'The last request cost {usd}',
        body: 'For a big change, plan first: Shift+Tab to plan mode, and name the files and the goal. Claude reads less when it knows where to look.',
      },
      manyEdits: {
        title: '{n} edits in one turn',
        body: 'Large changes go better with a plan approved first, and a check Claude can run itself: tests, a build, a linter.',
      },
      manyReads: {
        title: '{n} file reads in the main conversation',
        body: 'Hand wide searches to a subagent (Explore): it reads in its own context and brings back only what it found.',
      },
      modelFit: {
        title: 'Opus for small changes',
        body: 'For simple, well-scoped work, sonnet or haiku is cheaper; opusplan plans with Opus and writes with Sonnet. Switch with /model. A new model starts a fresh cache.',
      },
      heavyStart: {
        title: 'The conversation starts at {n}% context',
        body: 'Run /context to see what takes the window from the start: a long CLAUDE.md (keep it under ~200 lines), MCP servers, skills.',
      },
      mcpHeavy: {
        title: '{n} MCP tool calls',
        body: 'Every connected MCP server takes context. Turn off the ones this project does not need in /mcp.',
      },
      longSession: {
        title: 'A long session',
        body: 'Unrelated tasks are cheaper and sharper in their own conversations: /clear between them, and put what Claude must remember in CLAUDE.md.',
      },
      noSkillsUsed: {
        title: 'Skills are waiting',
        body: 'A procedure you repeat (a release, a review, a deploy) can be a skill: Claude loads it only when needed. Your skills are in the Skills card below.',
      },
      newcomer: {
        title: 'New to Claude Code?',
        body: 'Claude Code 101 at Anthropic Academy: the workflow, context, CLAUDE.md, subagents, skills, MCP and hooks, in about 1.5 hours.',
      },
      learnClaudeMd: {
        title: 'A CLAUDE.md that Claude follows',
        body: 'Short and specific beats long: commands to build and test, rules Claude cannot guess. /init writes a first one, /memory edits it.',
      },
      learnVerify: {
        title: 'Give Claude a way to check itself',
        body: 'Tests, a build, a screenshot to compare: with a check to run, Claude finds its own mistakes before you do.',
      },
      learnPermissions: {
        title: 'Permission modes',
        body: 'Shift+Tab cycles through them: ask before edits, accept edits, plan mode. Pick the one that fits the task, not one for everything.',
      },
      learnHooks: {
        title: 'Hooks for what must always happen',
        body: 'Formatting after an edit, a check before a commit: a hook runs every time, where an instruction in a prompt may be forgotten. /hooks shows yours.',
      },
      learnPlugins: {
        title: 'Plugins bundle it all',
        body: 'Skills, agents, hooks and MCP servers in one package that installs with a command and updates itself, like this pane.',
      },
    },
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
  limit: { five_hour: '5 ч', seven_day: '7 дн', seven_day_fable: 'Fable · 7 дн', spend_limit: 'бюджет' },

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
  limits: { title: 'Лимиты', resets: 'сброс', left: 'осталось' },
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
    find: {
      button: 'Найти скиллы для этого проекта',
      hint: 'Haiku смотрит проект и плагины маркетплейсов: несколько центов за поиск',
      searching: 'Ищу скиллы под этот проект…',
      group: 'Для проекта',
      stack: 'Стек',
      again: 'Искать заново',
      install: 'Установить в этот проект',
      installing: 'ставлю…',
      reload: 'Включить сейчас: /reload-plugins',
      empty: 'В известных маркетплейсах ничего не подошло',
      failed: 'Поиск не удался: {e}',
      noMarketplaces: 'Ни одного маркетплейса: добавьте через /plugin',
      timedOut: 'модель не ответила вовремя',
      emptyReply: 'модель ничего не ответила',
      badReply: 'ответ модели не разобрать',
      installedToast: '{s} установлен в этот проект: /reload-plugins включит его',
      needsTerminal: 'Этому плагину нужно ваше подтверждение: выполните в терминале {c}',
      installFailed: 'Не удалось установить {s}: {e}',
      reloadFailed: 'Не удалось выполнить /reload-plugins: {e}',
      modelLanguage: 'Russian',
    },
    curated: {
      group: 'Сторонние наборы',
      legend: '★ оценка · звёзды GitHub на {d} · ваши запуски n / N',
      add: 'Установить в этот проект',
      adding: 'ставлю…',
      github: 'GitHub',
      freq: { daily: 'каждый день', task: 'на задачу', project: 'на проект', rare: 'изредка' },
      packs: {
        superpowers: 'Фабрика для больших существующих проектов: брейншторм, план, TDD, ревью',
        mattpocock: 'Скиллы сильного инженера; grill-me проводит интервью по задаче до кода',
        ponytail: 'Ленивый сеньор: меньше кода, YAGNI, без лишней воды',
        aiFactory: 'Фабрика для новых проектов: контекст, спеки и воркфлоу из коробки',
        uiUxProMax: 'Дизайн-чутьё для UI: стили, палитры, раскладки',
        gsd: 'Лёгкая разработка по спекам и инженерия контекста',
        specKit: 'Spec-driven разработка от GitHub: спека, план, задачи',
        trailOfBits: 'Аудит безопасности, маркетплейс из 48 плагинов',
        vercel: 'Скиллы Vercel для React, Next.js и веба',
        wshobson: 'Агенты и воркфлоу под разные стеки, 94 плагина',
        bmad: 'Тяжёлый agile-процесс с ролями, от идеи до кода',
        claudeSkills: '400+ скиллов: инженерия, продукт, бизнес',
        voltagent: '100+ сабагентов в 10 плагинах',
      },
      added: '{s} добавлен: 🔍 теперь подбирает и из его плагинов',
      addFailed: 'Не удалось добавить маркетплейс {s}: {e}',
      runInTerminal: 'Это не плагин: выполните в терминале {c}',
      more: 'Ещё:',
    },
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
  order: { toggle: '⇅ Порядок', up: 'Выше', down: 'Ниже', reset: 'Сбросить порядок', resetDone: 'Карточки вернулись в исходный порядок.' },
  theme: {
    label: '🎭 Тема',
    names: { fantasy: 'Фэнтези', starwars: 'Звёздные войны', cyberpunk: 'Киберпанк', steampunk: 'Стимпанк' },
    set: 'Тема: {s}.',
    usage: 'Использование: /spend theme fantasy|starwars|cyberpunk|steampunk',
  },
  chapter: { nth: 'Глава {n}', opened: '📖 Глава {n}: {s}' },
  estimate: 'Оценка по прайсу, не счёт.',
  unknownPrice: ' Есть модель без цены.',

  guild: 'ГИЛЬДИЯ',
  onQuest: '{n} на задании',
  reserve: '+{n} в резерве',
  envoy: 'гонец',
  raven: '🦅 шлёт ворона',
  hire: '📯 нанимает в гильдию',
  sendEnvoy: '📜 отправляет гонца',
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
    usage: 'Использование: /spend [lang en|ru|uz | theme fantasy|starwars|cyberpunk|steampunk | sound on|off | mascot on|off | notify on|off | tips reset | order reset | demo]',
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
  tips: {
    title: 'Советы',
    doc: '📖 Документация',
    lesson: '🎓 Урок',
    dismiss: 'Больше не показывать',
    prev: 'Предыдущий совет',
    next: 'Следующий совет',
    restore: 'Вернуть скрытые советы',
    none: 'Все советы скрыты. /spend tips reset вернёт их.',
    restored: 'Скрытые советы вернулись.',
    learn: 'полезно знать',
    items: {
      ctxRewind: {
        title: 'Контекст {n}%: сначала уберите тупики',
        body: 'Esc дважды или /rewind вернут к месту до неудачной попытки, и она не попадёт в сводку. Потом /compact с фокусом.',
      },
      cacheFading: {
        title: 'Кэш промпта вот-вот остынет',
        body: 'Ответьте сейчас — следующий запрос прочтёт кэш дёшево. После остывания весь контекст обработается заново по полной цене.',
      },
      ctxNotice: {
        title: 'Контекст {n}%: задача новая или та же?',
        body: 'Новая, несвязанная — /clear и чистый лист. Та же — /compact с фокусом на том, что сохранить. /context покажет, чем занято окно.',
      },
      limitHalf: {
        title: 'Лимит {w}: {n}%',
        body: 'Окна на 5 часов и на неделю общие для всех моделей: смена модели их не вернёт. Экономьте ходы: /effort пониже, /clear между задачами, смотрите /usage.',
      },
      cacheCold: {
        title: 'Кэш остыл',
        body: 'Следующий запрос заново оплатит запись всего контекста ({n}%). Если переходите к другой теме, дешевле сначала /clear.',
      },
      costlyTurn: {
        title: 'Последний запрос стоил {usd}',
        body: 'Для большой правки сначала план: Shift+Tab в режим планирования, назовите файлы и цель. Зная, где искать, Claude читает меньше.',
      },
      manyEdits: {
        title: '{n} правок за один ход',
        body: 'Крупные изменения лучше идут по утверждённому плану и с проверкой, которую Claude запустит сам: тесты, сборка, линтер.',
      },
      manyReads: {
        title: '{n} чтений файлов в основном разговоре',
        body: 'Широкий поиск отдайте субагенту (Explore): он читает в своём контексте и приносит только найденное.',
      },
      modelFit: {
        title: 'Opus для мелких правок',
        body: 'Для простой точечной работы дешевле sonnet или haiku; opusplan планирует на Opus, а пишет на Sonnet. Сменить — /model. Новая модель начинает кэш заново.',
      },
      heavyStart: {
        title: 'Разговор начинается с {n}% контекста',
        body: '/context покажет, что занимает окно с самого начала: длинный CLAUDE.md (держите до ~200 строк), MCP-серверы, скиллы.',
      },
      mcpHeavy: {
        title: '{n} вызовов инструментов MCP',
        body: 'Каждый подключённый MCP-сервер занимает контекст. Ненужные этому проекту отключите в /mcp.',
      },
      longSession: {
        title: 'Длинная сессия',
        body: 'Несвязанные задачи дешевле и точнее в отдельных разговорах: /clear между ними, а то, что Claude должен помнить, — в CLAUDE.md.',
      },
      noSkillsUsed: {
        title: 'Скиллы ждут',
        body: 'Повторяющуюся процедуру (релиз, ревью, деплой) можно сделать скиллом: Claude загрузит его, только когда нужно. Ваши скиллы — в карточке «Скиллы» ниже.',
      },
      newcomer: {
        title: 'Впервые в Claude Code?',
        body: 'Курс Claude Code 101 в Anthropic Academy: рабочий цикл, контекст, CLAUDE.md, субагенты, скиллы, MCP и хуки, около 1,5 часа.',
      },
      learnClaudeMd: {
        title: 'CLAUDE.md, которому Claude следует',
        body: 'Коротко и конкретно лучше, чем длинно: команды сборки и тестов, правила, которые Claude не угадает. /init напишет первый, /memory — правка.',
      },
      learnVerify: {
        title: 'Дайте Claude способ проверить себя',
        body: 'Тесты, сборка, скриншот для сравнения: с проверкой Claude находит свои ошибки раньше вас.',
      },
      learnPermissions: {
        title: 'Режимы разрешений',
        body: 'Shift+Tab перебирает их: спрашивать перед правками, принимать правки, режим планирования. Выбирайте под задачу, а не один на всё.',
      },
      learnHooks: {
        title: 'Хуки — для того, что должно быть всегда',
        body: 'Форматирование после правки, проверка перед коммитом: хук сработает каждый раз, а указание в промпте можно забыть. /hooks покажет ваши.',
      },
      learnPlugins: {
        title: 'Плагины собирают всё вместе',
        body: 'Скиллы, агенты, хуки и MCP-серверы в одном пакете: ставится одной командой и обновляется сам, как эта панель.',
      },
    },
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
  limit: { five_hour: '5 soat', seven_day: '7 kun', seven_day_fable: 'Fable · 7 kun', spend_limit: 'byudjet' },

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
  limits: { title: 'Limitlar', resets: 'tiklanish', left: 'qoldi' },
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
    find: {
      button: 'Bu loyiha uchun skillarni topish',
      hint: 'Haiku loyihani va marketpleys plaginlarini koʻradi: qidiruv bir necha sent',
      searching: 'Bu loyihaga mos skillar qidirilmoqda…',
      group: 'Loyiha uchun',
      stack: 'Stek',
      again: 'Qayta qidirish',
      install: 'Bu loyihaga oʻrnatish',
      installing: 'oʻrnatilmoqda…',
      reload: 'Hozir yoqish: /reload-plugins',
      empty: 'Maʼlum marketpleyslarda bu loyihaga mos narsa topilmadi',
      failed: 'Qidiruv bajarilmadi: {e}',
      noMarketplaces: 'Hali birorta marketpleys yoʻq: /plugin orqali qoʻshing',
      timedOut: 'model oʻz vaqtida javob bermadi',
      emptyReply: 'model javob bermadi',
      badReply: 'model javobini oʻqib boʻlmadi',
      installedToast: '{s} bu loyihaga oʻrnatildi: /reload-plugins uni yoqadi',
      needsTerminal: 'Bu plagin sizning roziligingizni soʻraydi: terminalda {c} ni bajaring',
      installFailed: '{s} ni oʻrnatib boʻlmadi: {e}',
      reloadFailed: '/reload-plugins ni bajarib boʻlmadi: {e}',
      modelLanguage: 'Uzbek (Latin script)',
    },
    curated: {
      group: 'Tashqi toʻplamlar',
      legend: '★ baho · GitHub yulduzlari {d} holatiga · sizning ishga tushirishlaringiz n / N',
      add: 'Shu loyihaga oʻrnatish',
      adding: 'oʻrnatilmoqda…',
      github: 'GitHub',
      freq: { daily: 'har kuni', task: 'har vazifada', project: 'har loyihada', rare: 'baʼzan' },
      packs: {
        superpowers: 'Katta mavjud loyihalar uchun fabrika: gʻoya, reja, TDD, koʻrib chiqish',
        mattpocock: 'Kuchli muhandis skillari; grill-me koddan oldin vazifa boʻyicha savol beradi',
        ponytail: 'Dangasa senior: kamroq kod, YAGNI, ortiqcha gapsiz',
        aiFactory: 'Yangi loyihalar uchun fabrika: kontekst, spetsifikatsiya va jarayonlar tayyor',
        uiUxProMax: 'UI uchun dizayn didi: uslublar, palitralar, joylashuvlar',
        gsd: 'Yengil spetsifikatsiyaga asoslangan ishlab chiqish va kontekst muhandisligi',
        specKit: 'GitHubʼdan spetsifikatsiyaga asoslangan ishlab chiqish: spek, reja, vazifalar',
        trailOfBits: 'Xavfsizlik auditi, 48 plaginli marketpleys',
        vercel: 'React, Next.js va veb uchun Vercel skillari',
        wshobson: 'Turli steklar uchun agentlar va jarayonlar, 94 plagin',
        bmad: 'Rollar bilan ogʻir agile jarayon, gʻoyadan kodgacha',
        claudeSkills: '400+ skill: muhandislik, mahsulot, biznes',
        voltagent: '10 plaginda 100+ subagent',
      },
      added: '{s} qoʻshildi: 🔍 endi uning plaginlaridan ham tanlaydi',
      addFailed: '{s} marketpleysini qoʻshib boʻlmadi: {e}',
      runInTerminal: 'Bu plagin emas: terminalda {c} ni bajaring',
      more: 'Yana:',
    },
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
  order: { toggle: '⇅ Tartib', up: 'Yuqoriga', down: 'Pastga', reset: 'Tartibni tiklash', resetDone: 'Kartalar dastlabki tartibiga qaytdi.' },
  theme: {
    label: '🎭 Mavzu',
    names: { fantasy: 'Fentezi', starwars: 'Yulduzli urushlar', cyberpunk: 'Kiberpank', steampunk: 'Stimpank' },
    set: 'Mavzu: {s}.',
    usage: 'Foydalanish: /spend theme fantasy|starwars|cyberpunk|steampunk',
  },
  chapter: { nth: '{n}-bob', opened: '📖 {n}-bob: {s}' },
  estimate: 'Narxlar boʻyicha taxmin, hisob emas.',
  unknownPrice: ' Narxi nomaʼlum model bor.',

  guild: 'GILDIYA',
  onQuest: '{n} topshiriqda',
  reserve: '+{n} zaxirada',
  envoy: 'chopar',
  raven: '🦅 qargʻa uchirmoqda',
  hire: '📯 gildiyaga yollamoqda',
  sendEnvoy: '📜 chopar joʻnatmoqda',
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
    usage: 'Foydalanish: /spend [lang en|ru|uz | theme fantasy|starwars|cyberpunk|steampunk | sound on|off | mascot on|off | notify on|off | tips reset | order reset | demo]',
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
  tips: {
    title: 'Maslahatlar',
    doc: '📖 Hujjatlar',
    lesson: '🎓 Dars',
    dismiss: 'Boshqa koʻrsatmaslik',
    prev: 'Oldingi maslahat',
    next: 'Keyingi maslahat',
    restore: 'Yashirilganlarni qaytarish',
    none: 'Barcha maslahatlar yashirilgan. /spend tips reset ularni qaytaradi.',
    restored: 'Yashirilgan maslahatlar qaytdi.',
    learn: 'bilish foydali',
    items: {
      ctxRewind: {
        title: 'Kontekst {n}%: avval boshi berk yoʻllarni olib tashlang',
        body: 'Esc ni ikki marta bosing yoki /rewind: muvaffaqiyatsiz urinishdan oldingi joyga qaytasiz va u xulosaga tushmaydi. Keyin fokus bilan /compact.',
      },
      cacheFading: {
        title: 'Prompt keshi sovish arafasida',
        body: 'Hozir javob bering: keyingi soʻrov keshni arzon oʻqiydi. Sovigandan soʻng butun kontekst toʻliq narxda qayta ishlanadi.',
      },
      ctxNotice: {
        title: 'Kontekst {n}%: vazifa yangimi yoki oʻshami?',
        body: 'Yangi, bogʻliq boʻlmagan vazifa: /clear va toza varaq. Oʻsha vazifa: nimani saqlashga fokus bilan /compact. /context oynani nima egallaganini koʻrsatadi.',
      },
      limitHalf: {
        title: '{w} limiti: {n}%',
        body: '5 soatlik va haftalik oynalar barcha modellar uchun umumiy: modelni almashtirish ularni qaytarmaydi. Navbatlarni tejang: /effort ni pasaytiring, vazifalar orasida /clear, /usage ni koʻring.',
      },
      cacheCold: {
        title: 'Kesh sovidi',
        body: 'Keyingi soʻrov butun kontekstni ({n}%) qayta yozish uchun toʻlaydi. Boshqa mavzuga oʻtsangiz, avval /clear arzonroq.',
      },
      costlyTurn: {
        title: 'Oxirgi soʻrov {usd} turdi',
        body: 'Katta oʻzgarish uchun avval reja: Shift+Tab bilan rejalash rejimi, fayllar va maqsadni ayting. Qayerdan izlashni bilsa, Claude kamroq oʻqiydi.',
      },
      manyEdits: {
        title: 'Bir navbatda {n} ta tahrir',
        body: 'Katta oʻzgarishlar tasdiqlangan reja va Claude oʻzi ishga tushiradigan tekshiruv bilan yaxshiroq: testlar, yigʻish, linter.',
      },
      manyReads: {
        title: 'Asosiy suhbatda {n} ta fayl oʻqildi',
        body: 'Keng qidiruvni subagentga (Explore) bering: u oʻz kontekstida oʻqiydi va faqat topganini olib keladi.',
      },
      modelFit: {
        title: 'Kichik tahrirlar uchun Opus',
        body: 'Oddiy, aniq ish uchun sonnet yoki haiku arzonroq; opusplan Opus da rejalaydi, Sonnet da yozadi. Almashtirish: /model. Yangi model keshni boshidan boshlaydi.',
      },
      heavyStart: {
        title: 'Suhbat {n}% kontekst bilan boshlanadi',
        body: '/context boshidanoq oynani nima egallashini koʻrsatadi: uzun CLAUDE.md (~200 qatordan oshirmang), MCP serverlar, skillar.',
      },
      mcpHeavy: {
        title: '{n} ta MCP vositasi chaqiruvi',
        body: 'Har bir ulangan MCP server kontekst egallaydi. Bu loyihaga keraksizlarini /mcp da oʻchiring.',
      },
      longSession: {
        title: 'Uzun sessiya',
        body: 'Bogʻliq boʻlmagan vazifalar alohida suhbatlarda arzonroq va aniqroq: ular orasida /clear, Claude eslab qolishi kerak boʻlganini CLAUDE.md ga yozing.',
      },
      noSkillsUsed: {
        title: 'Skillar kutmoqda',
        body: 'Takrorlanadigan jarayonni (reliz, koʻrib chiqish, deploy) skill qilish mumkin: Claude uni faqat kerak boʻlganda yuklaydi. Skillaringiz quyidagi «Skillar» kartasida.',
      },
      newcomer: {
        title: 'Claude Code da yangimisiz?',
        body: 'Anthropic Academy dagi Claude Code 101 kursi: ish jarayoni, kontekst, CLAUDE.md, subagentlar, skillar, MCP va hooklar, taxminan 1,5 soat.',
      },
      learnClaudeMd: {
        title: 'Claude amal qiladigan CLAUDE.md',
        body: 'Qisqa va aniq uzundan yaxshiroq: yigʻish va test buyruqlari, Claude taxmin qila olmaydigan qoidalar. /init birinchisini yozadi, /memory tahrirlaydi.',
      },
      learnVerify: {
        title: 'Claude ga oʻzini tekshirish yoʻlini bering',
        body: 'Testlar, yigʻish, solishtirish uchun skrinshot: tekshiruv boʻlsa, Claude xatolarini sizdan oldin topadi.',
      },
      learnPermissions: {
        title: 'Ruxsat rejimlari',
        body: 'Shift+Tab ularni almashtiradi: tahrirdan oldin soʻrash, tahrirlarni qabul qilish, rejalash rejimi. Hammasi uchun bittasini emas, vazifaga mosini tanlang.',
      },
      learnHooks: {
        title: 'Har doim boʻlishi kerak boʻlgan ish uchun hooklar',
        body: 'Tahrirdan keyin formatlash, commit oldidan tekshiruv: hook har safar ishlaydi, promptdagi koʻrsatma esa unutilishi mumkin. /hooks sizniklarini koʻrsatadi.',
      },
      learnPlugins: {
        title: 'Plaginlar hammasini birlashtiradi',
        body: 'Skillar, agentlar, hooklar va MCP serverlar bitta paketda: bir buyruq bilan oʻrnatiladi va oʻzi yangilanadi, xuddi shu panel kabi.',
      },
    },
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
