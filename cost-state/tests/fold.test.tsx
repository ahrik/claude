import { expect, mock, test } from 'claude-code/testing'
import type { TestBody } from 'claude-code/testing'

import { CARD_IDS } from '../hooks/fold'
import { DICTS, LANGS } from '../hooks/i18n'

type On = Parameters<TestBody>[1]

const PANE = {
  plugin: 'cost-stats',
  component: 'Pane',
  requestId: 'cost-stats',
  surface: 'desktop',
  props: {
    title: 'Spend',
    isFocused: false,
    bodyColumns: 40,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 60 },
    view: {},
  },
} as const

const EN = DICTS.en

/** A session with a store the test can seed, as an earlier session left it. */
function world(on: On, store: Record<string, unknown> = {}) {
  mock.clock(on, { now: 1_000_000 })
  on('store.get', (_, e) => ({ value: store[(e as { key: string }).key] }))
  on('store.set', (_, e) => {
    const { key, value } = e as { key: string; value: unknown }
    store[key] = value
    return { value: undefined }
  })
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.panes', () => ({ value: [] }))
  on('ui.status', () => ({ value: undefined }))
  on('command.register', () => ({ value: { command: 'spend' } }))
  on('session.usage', () => ({
    value: {
      startedAt: 1_000_000 - 7 * 60_000,
      context: { tokens: 84_000, window: 200_000, percent: 42 },
      rateLimits: [{ kind: 'five_hour', percentUsed: 30 }],
      cost: { usd: 8.29 },
    },
  }))
  on('session.measure', (_, e) => ({ changed: e.changed }))
  on('agent.list', () => ({ value: [] }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  return { store }
}

test('until a press, only Context and Limits are open; the other cards start folded', async ($, on) => {
  world(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount(PANE)
  for (const id of CARD_IDS) {
    const label = (await ui.find({ type: 'Button', key: `fold-${id}` }))?.props.label
    expect(label).toContain(id === 'ctx' || id === 'limits' ? EN.fold.collapse : EN.fold.expand)
  }
  expect((await ui.find({ type: 'Text', text: /^tokens this session$/ }))?.text).toBe('tokens this session')
  expect(await ui.find({ type: 'Text', text: /^Today$/ })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: /^Claude worked$/ })).toBeUndefined()
  await ui.unmount()
})

test('a press on a card title opens it or folds it to one line of what matters, and keeps that', async ($, on) => {
  const w = world(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount(PANE)
  expect((await ui.find({ type: 'Button', key: 'fold-spend' }))?.props.label).toBe(`${EN.fold.expand} ${EN.spend.title}`)

  await ui.press({ key: 'fold-spend' })
  expect(w.store.foldedCards).toEqual({ spend: false })
  expect((await ui.find({ type: 'Text', text: /^Today$/ }))?.text).toBe('Today')
  expect((await ui.find({ type: 'Button', key: 'fold-spend' }))?.props.label).toBe(`${EN.fold.collapse} ${EN.spend.title}`)

  await ui.press({ key: 'fold-spend' })
  expect(w.store.foldedCards).toEqual({ spend: true })
  // The body is gone; the session's spend and today's stay on the title's line.
  expect(await ui.find({ type: 'Text', text: /^Today$/ })).toBeUndefined()
  expect((await ui.find({ type: 'Text', text: /^\$8\.29$/ }))?.text).toBe('$8.29')
  expect((await ui.find({ type: 'Text', text: /· today/ }))?.text).toContain('· today')
  // The other cards stay as they were.
  expect((await ui.find({ type: 'Text', text: /^tokens this session$/ }))?.text).toBe('tokens this session')
  await ui.unmount()
})

test('a session after opens with the cards folded and opened as they were left', async ($, on) => {
  const w = world(on, { foldedCards: { ctx: true, limits: true, spend: false } })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount(PANE)
  expect(await ui.find({ type: 'Text', text: /^tokens this session$/ })).toBeUndefined()
  expect((await ui.find({ type: 'Text', text: /^42%/ }))?.text).toContain('42%')
  expect((await ui.find({ type: 'Text', text: /5 h 30%/ }))?.text).toContain('5 h 30%')
  expect((await ui.find({ type: 'Text', text: /^Today$/ }))?.text).toBe('Today')
  // A card the person never pressed stays as by default.
  expect(await ui.find({ type: 'Text', text: /^Claude worked$/ })).toBeUndefined()
  // Opening one keeps the others as they were in what is stored.
  await ui.press({ key: 'fold-ctx' })
  expect(w.store.foldedCards).toEqual({ ctx: false, limits: true, spend: false })
  await ui.unmount()
})

test('every card folds on every surface', async ($, on) => {
  world(on, { foldedCards: Object.fromEntries(CARD_IDS.map(id => [id, true])) })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    for (const id of CARD_IDS) expect((await ui.find({ type: 'Button', key: `fold-${id}` }))?.props.label).toContain(EN.fold.expand)
    expect((await ui.find({ type: 'Text', text: /^\$8\.29$/ }))?.text).toBe('$8.29')
    expect(await ui.find({ type: 'Text', text: /^Claude worked$/ })).toBeUndefined()
    await ui.unmount()
  }
})

test('a stored value of another shape leaves the cards as by default', async ($, on) => {
  world(on, { foldedCards: { spend: 'yes', ctx: 1, nonsense: true } })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount(PANE)
  expect(await ui.find({ type: 'Text', text: /^Today$/ })).toBeUndefined()
  expect((await ui.find({ type: 'Text', text: /^tokens this session$/ }))?.text).toBe('tokens this session')
  await ui.unmount()
})

test('every language names the fold and unfold', () => {
  for (const l of LANGS) {
    expect(DICTS[l].fold.collapse.length).toBeGreaterThan(0)
    expect(DICTS[l].fold.expand.length).toBeGreaterThan(0)
  }
})
