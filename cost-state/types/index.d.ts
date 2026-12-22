/** The language the pane speaks: English by default, or Russian, or Uzbek (Latin script). */
export type Lang = 'en' | 'ru' | 'uz'

/** The guild's theme: its own fantasy, Star Wars, cyberpunk, or steampunk. */
export type ThemeId = 'fantasy' | 'starwars' | 'cyberpunk' | 'steampunk'

/** The experience earned in each theme, across sessions: it opens the theme's chapters. */
export type ThemeXp = Record<ThemeId, number>

export type Totals = {
  usd: number
  turns: number
  toolCalls: number
  outputTokens: number
  sessions: number
}

export type SkillUse = {
  /** Uses this session. */
  n: number
  /** Uses across all sessions, as of the last use. */
  total: number
  /** The plugin the skill comes from, if any. */
  from?: string
}

export type Limit = { kind: string; percentUsed: number; resetsAt?: string }

/** What the account's usage endpoint told beyond the engine's windows. */
export type PlanLimits = {
  /** When the endpoint was last asked, in `$.clock.now()`'s ms; 0 before the first time. */
  askedAt: number
  /** The week's limit for Fable alone, where the plan has one. */
  fable?: Limit
}

export type Stats = {
  startedAt: number
  now: number
  costUsd: number
  hasUnknownPrice: boolean
  /** Cost already added to the cross-session totals. */
  countedUsd: number
  turnStartUsd: number
  lastTurnUsd?: number
  ctxTokens?: number
  ctxWindow: number
  ctxPercent?: number
  cacheWarm?: boolean
  cacheTtl?: string
  /** When the prompt cache expires unless a request reads it first, in `$.clock.now()`'s ms. */
  cacheExpiresAt?: number
  rateLimits: Limit[]
  prompts: number
  turns: number
  turnMs: number
  tokens: { input: number; output: number; cacheRead: number; cacheWrite: number }
  tools: Record<string, number>
  toolCalls: number
  day: string
  today: Totals
  all: Totals
  isSessionCounted: boolean
}

export type HeroStatus = 'pending' | 'running' | 'waiting' | 'idle' | 'completed' | 'failed' | 'killed'

export type Hero = {
  id: string
  name: string
  type: string
  status: HeroStatus
  doing: string
  startTime: number
  ctxPercent?: number
  actions: number
}

export type Crew = {
  frame: number
  now: number
  main: {
    isWorking: boolean
    since: number
    doing?: string
    actions: number
    ctxPercent?: number
    /** The session's spend so far, for the person's title. */
    usd?: number
    /** The title already announced: a higher one earns a promotion line. */
    titled?: number
  }
  agents: Hero[]
}

/** How alarming a figure is: calm, notice (50%), warn (80%), critical (92% of the context, 90% of a limit). */
export type Level = 'calm' | 'notice' | 'warn' | 'critical'

/** A one-shot animation: it plays once as it mounts and is drawn for its few seconds. */
export type FxKind = 'levelUp' | 'fall' | 'promote' | 'coins' | 'freeze' | 'restore' | 'chapter'

export type FxEvent = {
  id: string
  kind: FxKind
  at: number
  /** The hero it happens to: 'main' for Claude, else an agent's id. */
  hero?: string
  /** `restore`: the share of the context used before the mana came back. */
  from?: number
}

export type Alerts = {
  /** The context's level last announced; it falls back only 5 points below its threshold. */
  ctx: Level
  /** Each rate-limit window's level last announced, by its kind. */
  limits: Record<string, Level>
  /** The title reached by the session's spend, once known: a higher one is cheered. */
  title?: number
  events: FxEvent[]
}

/** What the person turned on or off: the sound (off at first), the mascot and the notifications (on). */
export type FxPrefs = { isSoundOn: boolean; isMascotOn: boolean; isNotifyOn: boolean }

/** A newer published version and an update to it, run from the pane's button. */
export type UpdateState = {
  /** `idle` until the button is pressed; `running` while `claude plugin update` runs; then `done` or `failed`. */
  state: 'idle' | 'running' | 'done' | 'failed'
  /** The version this session runs, from the plugin's own manifest. */
  local?: string
  /** The version published on the repository's main branch, last looked up. */
  remote?: string
  /** `done`: the version now installed, used once the session restarts. */
  installed?: string
  /** `failed`: one line of why. */
  error?: string
}

/** What the pane's action buttons hold between presses: the running turn, a compaction waiting on its end, an armed clear. */
export type Actions = {
  /** The main loop's running turn, from its `turn.start` to its `turn.complete`. */
  turnId?: string
  /** A compaction asked for while a turn ran: done once the turn ends. */
  pending?: { instructions?: string }
  /** The first press of "new conversation" arms it; a second within a few seconds runs `/clear`. */
  isClearArmed: boolean
}

/** The pane's cards, each of which folds to one line. */
export type CardId = 'spend' | 'ctx' | 'tips' | 'limits' | 'activity' | 'skills' | 'allTime'

/** The cards folded to their line: kept across sessions. */
export type Folded = Partial<Record<CardId, true>>

/** The cards in the order the person set them, and whether ↑ ↓ show on their titles now. */
export type CardOrder = {
  /** Every card, top first: kept across sessions. */
  cards: CardId[]
  /** The "⇅ Order" switch: this session only. */
  isEditing: boolean
}

/** Where a skill comes from: this project's `.claude/skills`, the person's `~/.claude/skills`, claude.ai, a plugin. */
export type SkillScope = 'project' | 'user' | 'synced' | 'plugin'

/**
 * What a skill can do now: `on`, Claude sees it and may use it; `manual`, only the person runs
 * it (`/name`); `off`, neither.
 */
export type SkillState = 'on' | 'manual' | 'off'

/** One skill of the Skills card's list. */
export type SkillEntry = {
  /** The name `/name` runs it by: `<plugin>:<skill>` for a plugin's. */
  name: string
  scope: SkillScope
  /** The plugin it comes with, for a plugin's. */
  plugin?: string
  state: SkillState
  /**
   * Whether the card may turn it off or on: false when a settings file other than
   * `.claude/settings.local.json` turned it off, or its own file keeps it from Claude.
   */
  canToggle: boolean
  /** The settings that turned it off, when not `.claude/settings.local.json`: `project`, `user`, `policy`. */
  offBy?: string
}

/** The skills the Skills card lists, and which of its groups are open. */
export type Catalog = {
  skills: SkillEntry[]
  /** Whether the list was looked up at least once. */
  isLoaded: boolean
  /** The groups opened or closed by a press on their title; a plugin's group is `plugin:<name>`. */
  open: Record<string, boolean>
}

/** A plugin of a marketplace that the Skills card's 🔍 found for this project. */
export type FinderPick = {
  /** `<name>@<marketplace>`, what `claude plugin install` takes. */
  id: string
  name: string
  marketplace: string
  /** The marketplace's own words about it. */
  description: string
  /** Why it fits this project, in the pane's language. */
  why: string
}

/** The Skills card's search for plugins that fit this project, and what came of it. */
export type Finder = {
  state: 'idle' | 'running' | 'done' | 'failed'
  /** The project's languages, frameworks and tools, as the model named them. */
  stack: string[]
  picks: FinderPick[]
  /** Why the search failed, short. */
  error?: string
  /** The pick being installed now. */
  installing?: string
  /** The picks installed from the card in this session. */
  installed: string[]
  /** A pick was installed: `/reload-plugins` brings its skills into this session. */
  needsReload: boolean
}

/** A third-party pack of skills the Skills card offers, picked by hand. */
export type CuratedId =
  | 'superpowers'
  | 'mattpocock'
  | 'ponytail'
  | 'aiFactory'
  | 'uiUxProMax'
  | 'gsd'
  | 'specKit'
  | 'trailOfBits'
  | 'vercel'
  | 'wshobson'
  | 'bmad'
  | 'claudeSkills'
  | 'voltagent'

/** How often a pack is worth reaching for. */
export type CuratedFreq = 'daily' | 'task' | 'project' | 'rare'

/** The Skills card's third-party packs: what is being installed, and what came of it this session. */
export type Curated = {
  /** The pack being installed now. */
  installing?: CuratedId
  /** The packs installed or added from the card in this session. */
  installed: CuratedId[]
  /** The packs whose install command is shown under them: not plugins, a person runs it. */
  shown: CuratedId[]
  /** A plugin was installed: `/reload-plugins` brings its skills into this session. */
  needsReload: boolean
  /** The plugins (`<name>@<marketplace>`) this project has, as last looked up. */
  plugins: string[]
  /** The marketplaces Claude Code knows, as last looked up. */
  marketplaces: string[]
}

/**
 * A tip of the Tips card. The situational ones show while their situation lasts; the `learn*`
 * ones take turns when nothing in the session calls for a tip.
 */
export type TipId =
  | 'ctxNotice'
  | 'ctxRewind'
  | 'cacheFading'
  | 'cacheCold'
  | 'costlyTurn'
  | 'manyEdits'
  | 'manyReads'
  | 'heavyStart'
  | 'mcpHeavy'
  | 'limitHalf'
  | 'modelFit'
  | 'longSession'
  | 'noSkillsUsed'
  | 'newcomer'
  | 'learnClaudeMd'
  | 'learnHooks'
  | 'learnPermissions'
  | 'learnPlugins'
  | 'learnVerify'

/** What the Tips card counts in this conversation, and the tips the person put away for good. */
export type TipsState = {
  /** Read, Grep and Glob calls of the main loop, its helpers' left out. */
  reads: number
  /** Calls of an MCP server's tools, helpers' included. */
  mcp: number
  /** Edit, Write and NotebookEdit calls of the main loop's running turn. */
  edits: number
  /** The same, in the main loop's last finished turn. */
  lastEdits?: number
  /** How full the context was after the conversation's first reply: what it starts with. */
  baseCtx?: number
  /** The model of the last finished turn. */
  model?: string
  /** How far ‹ › turned the ring of tips, forward or back: which one shows. */
  page: number
  /** Tips put away with ✕: kept across sessions. */
  dismissed: TipId[]
}

declare module 'claude-code' {
  interface PluginState {
    'cost-stats': { stats: Shaped<Stats>; crew: Shaped<Crew>; isPaneWanted: boolean; skills: Shaped<Record<string, SkillUse>>; lang: Lang; theme: ThemeId; themeXp: Shaped<ThemeXp>; alerts: Shaped<Alerts>; prefs: Shaped<FxPrefs>; update: Shaped<UpdateState>; actions: Shaped<Actions>; folded: Shaped<Folded>; order: Shaped<CardOrder>; catalog: Shaped<Catalog>; tips: Shaped<TipsState>; finder: Shaped<Finder>; curated: Shaped<Curated>; plan: Shaped<PlanLimits> }
  }
}
