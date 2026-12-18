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
type Window = { utilization: number; resets_at?: Json }

const isObject = (v: Json | undefined): v is { [key: string]: Json } => typeof v === 'object' && v !== null && !Array.isArray(v)
const isWindow = (v: Json | undefined): v is { [key: string]: Json } & Window =>
  isObject(v) && typeof v.utilization === 'number' && Number.isFinite(v.utilization)

const FABLE = /fable/i

/** Whether a window says it is Fable's in one of its own words (`model`, `name`, a label). */
const namesFable = (w: { [key: string]: Json }) => Object.values(w).some(v => typeof v === 'string' && FABLE.test(v))

/** The first window under a key that names Fable, or that names it itself; four levels deep at most. */
function findFable(v: Json, key: string, depth: number): Window | undefined {
  if (isWindow(v) && (FABLE.test(key) || namesFable(v))) return v
  if (depth >= 4) return undefined
  const below: [string, Json][] = Array.isArray(v) ? v.map(x => [key, x]) : isObject(v) ? Object.entries(v) : []
  for (const [k, x] of below) {
    const found = findFable(x, FABLE.test(key) ? key : k, depth + 1)
    if (found) return found
  }
  return undefined
}

/** Whether a list of names anywhere in the answer has Fable in it. */
const listsFable = (v: Json, depth = 0): boolean =>
  Array.isArray(v)
    ? v.some(x => (typeof x === 'string' ? FABLE.test(x) : depth < 4 && listsFable(x, depth + 1)))
    : isObject(v) && depth < 4 && Object.values(v).some(x => listsFable(x, depth + 1))

/**
 * The week's Fable window in the usage endpoint's answer, as one of the pane's limits; undefined
 * when the answer has none. It is the window whose key or own words name Fable; failing that,
 * the week's window of the models counted apart, when the answer lists Fable among them.
 */
export function fableLimitOf(text: string): Limit | undefined {
  let answer: Json
  try {
    answer = JSON.parse(text) as Json
  } catch {
    return undefined
  }
  if (!isObject(answer)) return undefined
  const apart = answer.seven_day_overage_included
  const w = findFable(answer, '', 0) ?? (isWindow(apart) && listsFable(answer) ? apart : undefined)
  if (!w) return undefined
  const percentUsed = Math.max(0, Math.round(w.utilization * 10) / 10)
  return { kind: FABLE_KIND, percentUsed, ...(typeof w.resets_at === 'string' ? { resetsAt: w.resets_at } : {}) }
}

/** The engine's windows with Fable's after them; the engine's own reading of it, if any, wins. */
export const withFable = (limits: readonly Limit[], fable?: Limit): Limit[] =>
  fable && !limits.some(r => r.kind === fable.kind) ? [...limits, fable] : [...limits]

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
