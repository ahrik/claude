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

test('a press on a card title folds it to one line of what matters, and keeps that', async ($, on) => {
  const w = world(on)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount(PANE)
  expect((await ui.find({ type: 'Button', key: 'fold-spend' }))?.props.label).toBe(`${EN.fold.collapse} ${EN.spend.title}`)
  expect((await ui.find({ type: 'Text', text: /^Today$/ }))?.text).toBe('Today')

  await ui.press({ key: 'fold-spend' })
  expect(w.store.foldedCards).toEqual({ spend: true })
  // The body is gone; the session's spend and today's stay on the title's line.
  expect(await ui.find({ type: 'Text', text: /^Today$/ })).toBeUndefined()
  expect((await ui.find({ type: 'Text', text: /^\$8\.29$/ }))?.text).toBe('$8.29')
  expect((await ui.find({ type: 'Text', text: /· today/ }))?.text).toContain('· today')
  expect((await ui.find({ type: 'Button', key: 'fold-spend' }))?.props.label).toBe(`${EN.fold.expand} ${EN.spend.title}`)
  // The other cards stay open.
  expect((await ui.find({ type: 'Text', text: /^Claude worked$/ }))?.text).toBe('Claude worked')

  await ui.press({ key: 'fold-spend' })
  expect(w.store.foldedCards).toEqual({})
  expect((await ui.find({ type: 'Text', text: /^Today$/ }))?.text).toBe('Today')
  await ui.unmount()
})

test('a session after opens with the cards folded as they were left', async ($, on) => {
  const w = world(on, { foldedCards: { ctx: true, limits: true } })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount(PANE)
  expect(await ui.find({ type: 'Text', text: /^Cache$/ })).toBeUndefined()
  expect((await ui.find({ type: 'Text', text: /^42%/ }))?.text).toContain('42%')
  expect((await ui.find({ type: 'Text', text: /5 h 30%/ }))?.text).toContain('5 h 30%')
  // Opening one keeps the other folded in what is stored.
  await ui.press({ key: 'fold-ctx' })
  expect(w.store.foldedCards).toEqual({ limits: true })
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

test('a stored value of another shape folds nothing', async ($, on) => {
  world(on, { foldedCards: { spend: 'yes', nonsense: true } })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount(PANE)
  expect((await ui.find({ type: 'Text', text: /^Today$/ }))?.text).toBe('Today')
  await ui.unmount()
})

test('every language names the fold and unfold', () => {
  for (const l of LANGS) {
    expect(DICTS[l].fold.collapse.length).toBeGreaterThan(0)
    expect(DICTS[l].fold.expand.length).toBeGreaterThan(0)
  }
})
