/** The language the pane speaks: English by default, or Russian, or Uzbek (Latin script). */
export type Lang = 'en' | 'ru' | 'uz'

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

declare module 'claude-code' {
  interface PluginState {
    'cost-stats': { stats: Shaped<Stats>; crew: Shaped<Crew>; isPaneWanted: boolean; skills: Shaped<Record<string, SkillUse>>; lang: Lang }
  }
}
