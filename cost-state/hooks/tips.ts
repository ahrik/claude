import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'

import type { Stats, TipId, TipsState } from '../types'

/**
 * The Tips card: what to do about what the session shows, drawn from Claude Code's own docs and
 * the Anthropic Academy courses. Each tip has a rule that weighs the situation (0: not now) and
 * the pages it comes from; its words are in i18n.ts. No network and no tokens: the rules read
 * the figures the pane already has, and a few counts kept here.
 */

const DOC = 'https://code.claude.com/docs/en/'
const ACADEMY = 'https://academy.claude.com/courses/'

/** What the rules weigh: the pane's figures, the counts kept here, the skills there are and used. */
export type Situation = {
  stats: Stats
  now: number
  tips: TipsState
  /** Skills in the Skills card's list. */
  skillsKnown: number
  /** Skills used this session. */
  skillsUsed: number
}

export type Tip = {
  id: TipId
  /** How much the tip matters now; 0 when it does not apply. */
  score: (s: Situation) => number
  /** A page of the Claude Code docs. */
  doc?: string
  /** A lesson or course of Anthropic Academy. */
  lesson?: string
}

/** How long before the prompt cache expires the card says so. */
export const FADING_TIP_MS = 120_000

const avgBefore = (st: Stats) => {
  const last = st.lastTurnUsd ?? 0
  return st.turns > 1 ? (st.costUsd - last) / (st.turns - 1) : 0
}

const maxLimit = (st: Stats) => Math.max(0, ...st.rateLimits.map(r => r.percentUsed))

/** The situational tips: each shows while its situation lasts, the weightier first. */
export const TIPS: readonly Tip[] = [
  {
    id: 'ctxRewind',
    score: ({ stats }) => ((stats.ctxPercent ?? 0) >= 80 ? 90 : 0),
    doc: `${DOC}checkpointing`,
    lesson: `${ACADEMY}claude-code-in-action/steering-long-sessions`,
  },
  {
    id: 'cacheFading',
    score: ({ stats, now }) => {
      const left = (stats.cacheExpiresAt ?? 0) - now
      return stats.cacheWarm === true && left > 0 && left < FADING_TIP_MS ? 85 : 0
    },
    doc: `${DOC}prompt-caching`,
  },
  {
    id: 'ctxNotice',
    score: ({ stats }) => {
      const pct = stats.ctxPercent ?? 0
      return pct >= 50 && pct < 80 ? 70 : 0
    },
    doc: `${DOC}context-window`,
    lesson: `${ACADEMY}claude-code-101/context-management`,
  },
  {
    id: 'limitHalf',
    score: ({ stats }) => (maxLimit(stats) >= 50 ? 60 + Math.floor(maxLimit(stats) / 10) : 0),
    doc: `${DOC}costs`,
  },
  {
    id: 'cacheCold',
    score: ({ stats }) => (stats.cacheWarm === false && stats.turns > 0 && (stats.ctxPercent ?? 0) >= 30 ? 60 : 0),
    doc: `${DOC}prompt-caching`,
    lesson: `${ACADEMY}claude-code-101/context-management`,
  },
  {
    id: 'costlyTurn',
    score: ({ stats }) => {
      const last = stats.lastTurnUsd ?? 0
      return stats.turns >= 2 && last >= 0.5 && last >= 3 * avgBefore(stats) ? 55 : 0
    },
    doc: `${DOC}permission-modes#analyze-before-you-edit-with-plan-mode`,
    lesson: `${ACADEMY}claude-code-101/the-explore-plan-code-commit-workflow`,
  },
  {
    id: 'manyEdits',
    score: ({ tips }) => ((tips.lastEdits ?? 0) >= 15 ? 50 : 0),
    doc: `${DOC}common-workflows#plan-before-editing`,
    lesson: `${ACADEMY}claude-code-in-action/verification-skills`,
  },
  {
    id: 'manyReads',
    score: ({ tips }) => (tips.reads >= 25 ? 45 : 0),
    doc: `${DOC}sub-agents`,
    lesson: `${ACADEMY}claude-code-101/subagents`,
  },
  {
    id: 'modelFit',
    score: ({ stats, tips }) =>
      /opus/i.test(tips.model ?? '') && stats.turns >= 5 && stats.costUsd / stats.turns >= 0.3 && (tips.lastEdits ?? 99) <= 2 ? 45 : 0,
    doc: `${DOC}model-config`,
  },
  {
    id: 'heavyStart',
    score: ({ tips }) => ((tips.baseCtx ?? 0) >= 15 ? 40 : 0),
    doc: `${DOC}context-window`,
    lesson: `${ACADEMY}claude-code-101/the-claude-md-file`,
  },
  {
    id: 'mcpHeavy',
    score: ({ tips }) => (tips.mcp >= 20 ? 35 : 0),
    doc: `${DOC}mcp`,
    lesson: `${ACADEMY}claude-code-101/mcp`,
  },
  {
    id: 'longSession',
    score: ({ stats, now }) => (stats.turns >= 40 || (stats.startedAt > 0 && now - stats.startedAt >= 2 * 3600_000) ? 30 : 0),
    doc: `${DOC}best-practices`,
    lesson: `${ACADEMY}claude-code-in-action/steering-long-sessions`,
  },
  {
    id: 'noSkillsUsed',
    score: ({ stats, skillsKnown, skillsUsed }) => (skillsKnown > 0 && skillsUsed === 0 && stats.turns >= 10 ? 20 : 0),
    doc: `${DOC}skills`,
    lesson: `${ACADEMY}introduction-to-agent-skills`,
  },
  {
    id: 'newcomer',
    score: ({ stats }) => (stats.all.sessions > 0 && stats.all.sessions <= 3 ? 15 : 0),
    doc: `${DOC}best-practices`,
    lesson: `${ACADEMY}claude-code-101`,
  },
]

/** The tips that take turns while nothing in the session calls for one. */
export const LEARN: readonly Tip[] = [
  { id: 'learnClaudeMd', score: () => 0, doc: `${DOC}memory`, lesson: `${ACADEMY}claude-code-in-action/a-claude-md-that-follows` },
  { id: 'learnVerify', score: () => 0, doc: `${DOC}best-practices`, lesson: `${ACADEMY}claude-code-in-action/verification-skills` },
  { id: 'learnPermissions', score: () => 0, doc: `${DOC}permission-modes`, lesson: `${ACADEMY}claude-code-in-action/permission-modes` },
  { id: 'learnHooks', score: () => 0, doc: `${DOC}hooks-guide`, lesson: `${ACADEMY}claude-code-101/hooks` },
  { id: 'learnPlugins', score: () => 0, lesson: `${ACADEMY}claude-code-in-action/plugins` },
]

export const ALL_TIPS: readonly Tip[] = [...TIPS, ...LEARN]

const isTipId = (v: unknown): v is TipId => typeof v === 'string' && ALL_TIPS.some(t => t.id === v)

/**
 * The tips to show, at most `n`: the situational ones that apply, weightiest first, `page`
 * turning through them when there are more; else one of the learning tips, a new one each
 * session. Tips put away are left out.
 */
export function pickTips(s: Situation, n = 3): Tip[] {
  const away = new Set(s.tips.dismissed)
  const apt = TIPS.map(t => ({ t, w: t.score(s) }))
    .filter(x => x.w > 0 && !away.has(x.t.id))
    .sort((a, b) => b.w - a.w)
    .map(x => x.t)
  if (apt.length > 0) {
    if (apt.length <= n) return apt
    const start = (s.tips.page * n) % apt.length
    return [...apt, ...apt].slice(start, start + n)
  }
  const learn = LEARN.filter(t => !away.has(t.id))
  if (learn.length === 0) return []
  const i = (s.stats.all.sessions + s.tips.page) % learn.length
  return [learn[i] as Tip]
}

/** Whether "next" would show other tips than these. */
export function hasMore(s: Situation, n = 3): boolean {
  const away = new Set(s.tips.dismissed)
  const apt = TIPS.filter(t => !away.has(t.id) && t.score(s) > 0).length
  return apt > n || (apt === 0 && LEARN.filter(t => !away.has(t.id)).length > 1)
}

// ---------- what the card keeps ----------

const fresh = (dismissed: TipId[] = [], page = 0): TipsState => ({ reads: 0, mcp: 0, edits: 0, page, dismissed })

const tips = atom({ plugin: 'cost-stats', key: 'tips' } as const, fresh(), { shape: 'tips-1' })

const DISMISSED_KEY = 'tipsDismissed'

const asDismissed = (v: unknown): TipId[] => (Array.isArray(v) ? [...new Set(v.filter(isTipId))] : [])

export function readTips($: EngineInterface): Promise<TipsState> {
  return read($, tips).catch(() => fresh())
}

/** At the session's start: the tips put away in this session or an earlier one. */
export async function loadTips($: EngineInterface) {
  const kept = asDismissed(await $.store.get(DISMISSED_KEY).catch(() => undefined))
  await update($, tips, t => ({ ...t, dismissed: kept }))
}

/** A new conversation (/clear, a resume): its counts start again; what was put away stays. */
export async function resetTipCounts($: EngineInterface) {
  await update($, tips, t => fresh(t.dismissed, t.page))
}

const READS = new Set(['Read', 'Grep', 'Glob'])
const EDITS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit'])

/** A tool call: counts what the rules weigh. */
export async function noteTipTool($: EngineInterface, tool: string, agentId?: string) {
  const isMain = agentId === undefined
  const isRead = isMain && READS.has(tool)
  const isEdit = isMain && EDITS.has(tool)
  const isMcp = tool.startsWith('mcp__')
  if (!isRead && !isEdit && !isMcp) return
  await update($, tips, t => ({
    ...t,
    reads: t.reads + (isRead ? 1 : 0),
    edits: t.edits + (isEdit ? 1 : 0),
    mcp: t.mcp + (isMcp ? 1 : 0),
  }))
}

/** The main loop's turn began: its edits count from nothing. */
export async function noteTipTurnStart($: EngineInterface) {
  await update($, tips, t => ({ ...t, edits: 0 }))
}

/** The main loop's turn ended: its edits, the model, and the context the conversation started with. */
export async function noteTipTurnDone($: EngineInterface, ctxPercent: number | undefined, model: string | undefined) {
  await update($, tips, t => ({
    ...t,
    lastEdits: t.edits,
    edits: 0,
    model: model ?? t.model,
    baseCtx: t.baseCtx ?? ctxPercent,
  }))
}

/** "Next": the following tips of the list. */
export async function nextTips($: EngineInterface) {
  await update($, tips, t => ({ ...t, page: t.page + 1 }))
}

/** ✕: the tip is put away for good, in this session and the next ones. */
export async function dismissTip($: EngineInterface, id: TipId) {
  // Only this tip is added to what is stored: one another session put away since stays away.
  const kept = asDismissed(await $.store.get(DISMISSED_KEY).catch(() => undefined))
  const next = [...new Set([...kept, ...(await readTips($)).dismissed, id])]
  await update($, tips, t => ({ ...t, dismissed: next }))
  await $.store.set(DISMISSED_KEY, next)
}

/** Every tip put away shows again. */
export async function restoreTips($: EngineInterface) {
  await update($, tips, t => ({ ...t, dismissed: [], page: 0 }))
  await $.store.set(DISMISSED_KEY, [])
}
