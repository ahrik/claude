import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'

import type { Limit, PlanLimits } from '../types'

// ---------- the week's Fable limit ----------
// The engine tells the 5-hour and 7-day windows; a subscription also keeps a week's limit for
// Fable alone, which only the account's usage endpoint tells (what /usage reads). The pane asks
// it with the session's own sign-in, held by the host: when the session starts and, at most once
// in five minutes, as a turn ends. Any failure (no claude.ai sign-in, no network, an answer
// without a Fable window) shows nothing.

/** The account's usage, as /usage reads it. */
export const USAGE_URL = 'https://api.anthropic.com/api/oauth/usage'

/** The kind the Fable window goes by among the pane's limits. */
export const FABLE_KIND = 'seven_day_fable'

/** How long an answer is kept before the endpoint is asked again. */
export const ASK_EVERY_MS = 5 * 60_000

const plan = atom({ plugin: 'cost-stats', key: 'plan' } as const, { askedAt: 0 } as PlanLimits, { shape: 'plan-1' })

type Json = null | boolean | number | string | Json[] | { [key: string]: Json }

const isObject = (v: Json | undefined): v is { [key: string]: Json } => typeof v === 'object' && v !== null && !Array.isArray(v)
const isNumber = (v: Json | undefined): v is number => typeof v === 'number' && Number.isFinite(v)

const FABLE = /fable/i

/** Whether a row of the answer's `limits` is scoped to Fable: by its `scope_key`, or its model's name or id. */
function isFableRow(row: { [key: string]: Json }) {
  const scope = isObject(row.scope) ? row.scope : {}
  const model = isObject(scope.model) ? scope.model : {}
  return [row.scope_key, model.display_name, model.id].some(v => typeof v === 'string' && FABLE.test(v))
}

/**
 * The week's Fable limit in the usage endpoint's answer, as one of the pane's limits; undefined
 * when the answer has none. The answer lists every limit of the plan in `limits`: the session's,
 * the week's for all models, and a week's scoped to a model, which is the one looked for:
 *
 *   { kind: "weekly_scoped", percent: 45, percent_precise: 44.2, resets_at: "…",
 *     scope: { model: { id: null, display_name: "Fable" } }, scope_key: "fable" }
 */
export function fableLimitOf(text: string): Limit | undefined {
  let answer: Json
  try {
    answer = JSON.parse(text) as Json
  } catch {
    return undefined
  }
  if (!isObject(answer) || !Array.isArray(answer.limits)) return undefined
  const row = answer.limits.filter(isObject).find(r => isFableRow(r) && (isNumber(r.percent_precise) || isNumber(r.percent)))
  if (!row) return undefined
  const percent = isNumber(row.percent_precise) ? row.percent_precise : (row.percent as number)
  const percentUsed = Math.max(0, Math.round(percent * 10) / 10)
  return { kind: FABLE_KIND, percentUsed, ...(typeof row.resets_at === 'string' ? { resetsAt: row.resets_at } : {}) }
}

/** The engine's windows with Fable's after them; the engine's own reading of it, if any, wins. */
export const withFable = (limits: readonly Limit[], fable?: Limit): Limit[] =>
  fable && !limits.some(r => r.kind === fable.kind) ? [...limits, fable] : [...limits]

/** What is left of a window, in percent with at most one decimal; never below nothing. */
export const leftOf = (l: Limit) => Math.max(0, Math.round((100 - l.percentUsed) * 10) / 10)

/** The Fable window last read, if any. */
export async function readFable($: EngineInterface) {
  return (await read($, plan)).fable
}

/**
 * Asks the usage endpoint, unless it was asked within the last five minutes. Never fails; an
 * answer without a Fable window, or no answer, keeps the pane as it was without one.
 *
 * @returns whether the window changed
 */
export async function askFable($: EngineInterface): Promise<boolean> {
  const now = await $.clock.now()
  let isDue = false
  await update($, plan, p => {
    isDue = p.askedAt === 0 || now - p.askedAt >= ASK_EVERY_MS || now < p.askedAt
    return isDue ? { ...p, askedAt: now } : p
  })
  if (!isDue) return false
  let fable: Limit | undefined
  try {
    const auth = await $.session.authorize()
    // Only a claude.ai sign-in has a plan's limits; an API key has none.
    if (auth?.kind !== 'bearer') return false
    const res = await $.http.fetch(USAGE_URL, { auth: auth.handle, headers: { 'anthropic-beta': 'oauth-2025-04-20' }, timeoutMs: 15_000 })
    // A failed read keeps the last window: it is still the best known.
    if (!res.ok) return false
    fable = fableLimitOf(res.text)
  } catch {
    return false
  }
  let hasChanged = false
  await update($, plan, p => {
    hasChanged = p.fable?.percentUsed !== fable?.percentUsed || p.fable?.resetsAt !== fable?.resetsAt
    return { ...p, fable }
  })
  return hasChanged
}
