import { expect, mock, test } from 'claude-code/testing'
import type { TestBody } from 'claude-code/testing'

import { CLEAR_ARMED_MS, why } from '../hooks/actions'
import { DICTS, LANGS } from '../hooks/i18n'
import { kept } from './open'

type On = Parameters<TestBody>[1]

const PANE = {
  plugin: 'cost-stats',
  component: 'Pane',
  requestId: 'cost-stats',
  surface: 'desktop',
  props: {
    title: 'Spend',
    isFocused: false,
    bodyColumns: 60,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 60 },
    view: {},
  },
} as const

const EN = DICTS.en.act

/** A session whose compactions, clears, stops, toasts and prompt box are recorded. */
function world(on: On, draft = '') {
  const clock = mock.clock(on, { now: 1_000_000 })
  const store: Record<string, unknown> = {}
  on('store.get', (_, e) => ({ value: kept(store, (e as { key: string }).key) }))
  on('store.set', (_, e) => {
    const { key, value } = e as { key: string; value: unknown }
    store[key] = value
    return { value: undefined }
  })
  const compacts: (string | undefined)[] = []
  const commands: string[] = []
  const aborts: string[] = []
  const toasts: string[] = []
  const sounds: string[] = []
  const box = { text: draft }
  on('audio.play', (_, e) => (sounds.push(String((e as { clip: { asset?: string } }).clip.asset)), { value: undefined }))
  on('ui.toast', (_, e) => (toasts.push(String((e as { text?: string }).text)), { value: undefined }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.panes', () => ({ value: [] }))
  on('ui.status', () => ({ value: undefined }))
  on('command.register', () => ({ value: { command: 'spend' } }))
  on('session.usage', () => ({
    value: { startedAt: 990_000, context: { tokens: 20_000, window: 200_000, percent: 10 }, rateLimits: [], cost: { usd: 0.2 } },
  }))
  on('session.measure', (_, e) => ({ changed: e.changed }))
  on('agent.list', () => ({ value: [] }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  on('session.compact', (_, e) => {
    compacts.push(e.instructions)
    return { messages: [{ role: 'user', text: 'summary', toolUses: [] }] } as never
  })
  on('command.run', (_, e) => (commands.push(e.command), { text: '' }))
  on('turn.abort', (_, e) => (aborts.push((e as { turnId: string }).turnId), { value: undefined }))
  on('prompt.read', () => ({ value: { text: box.text, cursor: box.text.length } }))
  on('prompt.fill', (_, e) => ((box.text = e.text), { isFilled: true }) as never)
  return { clock, store, compacts, commands, aborts, toasts, sounds, box }
}

const turn = { answer: '', durationMs: 1000, isAborted: false, turnId: 't1', reason: 'answer' } as const

test('the Context card holds the compact, focus and new-conversation buttons; stop only while Claude works', async ($, on) => {
  world(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  let ui = await $.ui.mount(PANE)
  expect((await ui.find({ type: 'Button', key: 'act-compact' }))?.props.label).toBe(EN.compact)
  expect((await ui.find({ type: 'Button', key: 'act-compact-focus' }))?.props.label).toBe(EN.compactFocus)
  expect((await ui.find({ type: 'Button', key: 'act-clear' }))?.props.label).toBe(EN.clear)
  expect(await ui.find({ type: 'Button', key: 'act-stop' })).toBeUndefined()
  await ui.unmount()

  await $.turn.start({ text: 'go', turnId: 't1' })
  ui = await $.ui.mount(PANE)
  expect((await ui.find({ type: 'Button', key: 'act-stop' }))?.props.label).toBe(EN.stop)
  await ui.unmount()

  await $.turn.complete(turn)
  ui = await $.ui.mount(PANE)
  expect(await ui.find({ type: 'Button', key: 'act-stop' })).toBeUndefined()
  await ui.unmount()
})

test('compact runs at once between turns', async ($, on) => {
  const w = world(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount(PANE)
  await ui.press({ key: 'act-compact' })
  expect(w.compacts).toEqual([undefined])
  await ui.unmount()
})

test('compact pressed during a turn waits for its end', async ($, on) => {
  const w = world(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.turn.start({ text: 'go', turnId: 't1' })
  const ui = await $.ui.mount(PANE)
  await ui.press({ key: 'act-compact' })
  expect(w.compacts).toEqual([])
  expect(w.toasts).toContain(EN.compactQueued)
  await $.turn.complete(turn)
  await w.clock.advance(1500)
  expect(w.compacts).toEqual([undefined])
  await ui.unmount()
})

test('compact with focus takes the prompt box as the instructions and empties it', async ($, on) => {
  const w = world(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount(PANE)
  // An empty box: a hint, no compaction.
  await ui.press({ key: 'act-compact-focus' })
  expect(w.compacts).toEqual([])
  expect(w.toasts).toContain(EN.focusHint)

  w.box.text = '  keep the plan and the open tasks  '
  await ui.press({ key: 'act-compact-focus' })
  expect(w.compacts).toEqual(['keep the plan and the open tasks'])
  expect(w.box.text).toBe('')
  await ui.unmount()
})

test('stop aborts the running turn', async ($, on) => {
  const w = world(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.turn.start({ text: 'go', turnId: 't1' })
  const ui = await $.ui.mount(PANE)
  await ui.press({ key: 'act-stop' })
  expect(w.aborts).toEqual(['t1'])
  await ui.unmount()
})

test('a new conversation takes a second press, and the first one wears off', async ($, on) => {
  const w = world(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount(PANE)
  await ui.press({ key: 'act-clear' })
  expect(w.commands).toEqual([])
  expect((await ui.find({ type: 'Button', key: 'act-clear' }))?.props.label).toBe(EN.clearConfirm)

  // Left alone, it disarms.
  await w.clock.advance(CLEAR_ARMED_MS + 100)
  expect((await ui.find({ type: 'Button', key: 'act-clear' }))?.props.label).toBe(EN.clear)
  await ui.press({ key: 'act-clear' })
  expect(w.commands).toEqual([])

  await ui.press({ key: 'act-clear' })
  expect(w.commands).toEqual(['clear'])
  expect((await ui.find({ type: 'Button', key: 'act-clear' }))?.props.label).toBe(EN.clear)
  await ui.unmount()
})

test('the switches turn sound, mascot and alerts on and off, and keep the choice', async ($, on) => {
  const w = world(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount(PANE)
  // Sound starts off, the mascot and the alerts on.
  expect((await ui.find({ type: 'Button', key: 'switch-isSoundOn' }))?.props.dimColor).toBe(true)
  expect((await ui.find({ type: 'Button', key: 'switch-isMascotOn' }))?.props.dimColor).toBe(false)
  await ui.press({ key: 'switch-isSoundOn' })
  await ui.press({ key: 'switch-isNotifyOn' })
  // Sound is heard as it turns on; the other switches say nothing, nor does sound going off.
  expect(w.sounds).toEqual(['sounds/fantasy/hello.wav'])
  expect(w.store.fxPrefs).toEqual({ isSoundOn: true, isMascotOn: true, isNotifyOn: false })
  expect((await ui.find({ type: 'Button', key: 'switch-isSoundOn' }))?.props.dimColor).toBe(false)
  expect((await ui.find({ type: 'Button', key: 'switch-isNotifyOn' }))?.props.dimColor).toBe(true)
  await ui.press({ key: 'switch-isMascotOn' })
  await ui.press({ key: 'switch-isSoundOn' })
  expect(w.sounds).toHaveLength(1)
  await ui.unmount()
})

test("an error's words come without the engine's plugin and call ahead of them", () => {
  expect(why(new Error('cost-stats: $.session.compact: No messages to compact'))).toBe('No messages to compact')
  expect(why(new Error('$.command.run: busy'))).toBe('busy')
  expect(why('plain words')).toBe('plain words')
})

test('every language names every action', () => {
  const keys = Object.keys(EN).sort()
  for (const l of LANGS) {
    expect(Object.keys(DICTS[l].act).sort()).toEqual(keys)
    for (const k of keys) expect(DICTS[l].act[k as keyof typeof EN].length).toBeGreaterThan(0)
  }
})
