import { expect, mock, test } from 'claude-code/testing'
import type { TestBody } from 'claude-code/testing'
import type { SessionMeasureInput, SessionUsage } from 'claude-code'

import { ASK_EVERY_MS, FABLE_KIND, fableLimitOf, USAGE_URL, withFable } from '../hooks/plan'

type On = Parameters<TestBody>[1]

const PANE = {
  plugin: 'cost-stats',
  component: 'Pane',
  requestId: 'cost-stats',
  surface: 'terminal',
  props: {
    title: 'Spend',
    isFocused: false,
    bodyColumns: 44,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 80 },
    view: {},
  },
} as const

const RESETS = '2026-12-21T09:00:00+00:00'
const window = (utilization: number) => ({ utilization, resets_at: RESETS })

/** What the account answers; a test changes it. `undefined` is no network. */
type Account = { answer?: unknown; status?: number; kind?: 'bearer' | 'api-key' | null; asked: { url: string; auth?: string }[] }

/** A session on a subscription whose engine tells the 5-hour and 7-day windows. */
function world(on: On, acc: Account, opts: { lang?: string } = {}) {
  const clock = mock.clock(on, { now: 1_000_000 })
  const store: Record<string, unknown> = opts.lang ? { lang: opts.lang } : {}
  on('store.get', (_, e) => ({ value: store[(e as { key: string }).key] }))
  on('store.set', (_, e) => {
    const { key, value } = e as { key: string; value: unknown }
    store[key] = value
    return { value: undefined }
  })
  const toasts: string[] = []
  on('ui.toast', (_, e) => (toasts.push(String((e as { text?: string }).text)), { value: undefined }))
  on('ui.notify', () => ({ value: { isSent: true, channel: 'client' } }))
  on('ui.cancelNotify', () => ({ value: { isSent: true } }))
  on('audio.play', () => ({ value: undefined }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.panes', () => ({ value: [] }))
  on('ui.status', () => ({ value: undefined }))
  on('command.register', () => ({ value: { command: 'spend' } }))
  on('agent.list', () => ({ value: [] }))
  on('fs.read', () => {
    throw new Error('no file')
  })
  const usage = (): SessionUsage => ({
    startedAt: 900_000,
    context: { tokens: 20_000, window: 200_000, percent: 10 },
    rateLimits: [
      { kind: 'five_hour', percentUsed: 12, resetsAt: '2026-12-18T18:00:00' },
      { kind: 'seven_day', percentUsed: 30, resetsAt: RESETS },
    ],
    cost: { usd: 0.1 },
  })
  on('session.usage', () => ({ value: usage() }))
  on('session.model', () => ({ value: 'claude-fable-5-2' as never }))
  on('session.measure', (_, e) => ({ changed: e.changed }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('turn.complete', () => ({ text: '' }))
  on('session.authorize', () => ({ value: acc.kind === null ? null : { handle: 'h-1', kind: acc.kind ?? 'bearer' } }))
  on('http.fetch', (_, e) => {
    const { url, init } = e as { url: string; init?: { auth?: string } }
    if (url !== USAGE_URL) throw new Error('offline')
    acc.asked.push({ url, auth: init?.auth })
    if (acc.answer === undefined) throw new Error('offline')
    const status = acc.status ?? 200
    return { value: { status, ok: status === 200, headers: {}, text: typeof acc.answer === 'string' ? acc.answer : JSON.stringify(acc.answer) } }
  })
  return { clock, toasts, usage }
}

const measure = (u: SessionUsage): SessionMeasureInput => ({ ...u, changed: ['rateLimits'] })
const turnDone = { answer: '', durationMs: 1000, isAborted: false, turnId: 't', reason: 'answer' } as const

/** Lets the look that never holds up the start finish. */
const settle = async () => {
  for (let i = 0; i < 5000; i++) await Promise.resolve()
}

test("Fable's window is found by its key, by its own words, or by the list of models counted apart", () => {
  expect(fableLimitOf(JSON.stringify({ five_hour: window(5), seven_day: window(30), seven_day_fable: window(41.26) }))).toEqual({
    kind: FABLE_KIND,
    percentUsed: 41.3,
    resetsAt: RESETS,
  })
  // A row of a per-model list.
  expect(fableLimitOf(JSON.stringify({ seven_day: window(30), models: [{ model: 'claude-opus-5-5', ...window(9) }, { model: 'claude-fable-5-2', ...window(64) }] }))?.percentUsed).toBe(64)
  // A window under a key that names Fable.
  expect(fableLimitOf(JSON.stringify({ per_model: { fable: { seven_day: { utilization: 7 } } } }))).toEqual({ kind: FABLE_KIND, percentUsed: 7 })
  // The week's window of the models counted apart, Fable listed among them.
  expect(fableLimitOf(JSON.stringify({ seven_day_overage_included: window(22), overage_included_models: ['claude-fable-5-2'] }))?.percentUsed).toBe(22)
  expect(fableLimitOf(JSON.stringify({ seven_day_overage_included: window(22), overage_included_models: ['claude-opus-5-5'] }))).toBeUndefined()

  // No Fable window: nothing, whatever else is there.
  expect(fableLimitOf(JSON.stringify({ five_hour: window(5), seven_day: window(30), seven_day_opus: window(50), seven_day_sonnet: null }))).toBeUndefined()
  expect(fableLimitOf(JSON.stringify({ seven_day_fable: null }))).toBeUndefined()
  expect(fableLimitOf(JSON.stringify({ seven_day_fable: { utilization: '41' } }))).toBeUndefined()
  expect(fableLimitOf('<html>502</html>')).toBeUndefined()
  expect(fableLimitOf('[]')).toBeUndefined()
})

test("the engine's own reading of the window wins; without one Fable's goes last", () => {
  const five = { kind: 'five_hour', percentUsed: 12 }
  const fable = { kind: FABLE_KIND, percentUsed: 41 }
  expect(withFable([five], fable)).toEqual([five, fable])
  expect(withFable([five], undefined)).toEqual([five])
  expect(withFable([five, { kind: FABLE_KIND, percentUsed: 50 }], fable)).toEqual([five, { kind: FABLE_KIND, percentUsed: 50 }])
})

test('the Limits card shows the week of Fable under the 5-hour and 7-day windows, asked with the session sign-in', async ($, on) => {
  const acc: Account = { answer: { five_hour: window(12), seven_day: window(30), seven_day_fable: window(41) }, asked: [] }
  const w = world(on, acc)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await settle()
  expect(acc.asked).toEqual([{ url: USAGE_URL, auth: 'h-1' }])
  await $.session.measure(measure(w.usage()))

  const pane = await $.ui.mount(PANE)
  const texts = (await pane.findAll({ type: 'Text' })).map(t => t.text)
  const at = (word: string) => texts.findIndex(t => t === word)
  expect(at('Fable · 7 days')).toBeGreaterThan(at('7 days'))
  expect(at('7 days')).toBeGreaterThan(at('5 h'))
  expect(texts.some(t => /^41% · resets \d\d:\d\d$/.test(t ?? ''))).toBe(true)
  await pane.unmount()
})

test('the week of Fable is asked again as a turn ends, five minutes apart at the least; a failed read keeps the last', async ($, on) => {
  const acc: Account = { answer: { seven_day_fable: window(41) }, asked: [] }
  const w = world(on, acc)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await settle()

  acc.answer = { seven_day_fable: window(55) }
  await $.turn.complete(turnDone)
  await settle()
  expect(acc.asked).toHaveLength(1)

  await w.clock.advance(ASK_EVERY_MS)
  await $.turn.complete(turnDone)
  await settle()
  expect(acc.asked).toHaveLength(2)
  const pane = await $.ui.mount(PANE)
  expect(await pane.find({ type: 'Text', text: /^55% · resets/ })).toBeDefined()
  await pane.unmount()

  // No network: the 55% stays.
  acc.answer = undefined
  await w.clock.advance(ASK_EVERY_MS)
  await $.turn.complete(turnDone)
  await settle()
  expect(acc.asked).toHaveLength(3)
  const kept = await $.ui.mount(PANE)
  expect(await kept.find({ type: 'Text', text: /^55% · resets/ })).toBeDefined()
  await kept.unmount()
})

test('the week of Fable nearly spent raises the alarm like any other window, in the language of the pane', async ($, on) => {
  const acc: Account = { answer: { seven_day_fable: window(93) }, asked: [] }
  const w = world(on, acc, { lang: 'ru' })
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await settle()
  expect(w.toasts.filter(t => t.includes('Fable · 7 дн') && t.includes('93%'))).toHaveLength(1)
  const pane = await $.ui.mount(PANE)
  expect(await pane.find({ type: 'Text', text: 'Fable · 7 дн' })).toBeDefined()
  await pane.unmount()
})

test('without a claude.ai sign-in, or with an answer that has no Fable window, the card stays as it was', async ($, on) => {
  const acc: Account = { answer: { seven_day_fable: window(41) }, kind: 'api-key', asked: [] }
  const w = world(on, acc)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await settle()
  expect(acc.asked).toHaveLength(0)

  acc.kind = 'bearer'
  acc.answer = { five_hour: window(12), seven_day: window(30), seven_day_opus: window(50) }
  await w.clock.advance(ASK_EVERY_MS)
  await $.turn.complete(turnDone)
  await settle()
  expect(acc.asked).toHaveLength(1)
  const pane = await $.ui.mount(PANE)
  expect(await pane.find({ type: 'Text', text: '7 days' })).toBeDefined()
  expect(await pane.find({ type: 'Text', text: /Fable/ })).toBeUndefined()
  await pane.unmount()
})
