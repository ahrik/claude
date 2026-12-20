import { expect, mock, test } from 'claude-code/testing'
import type { TestBody } from 'claude-code/testing'

import { CARD_IDS } from '../hooks/fold'
import { DICTS, LANGS } from '../hooks/i18n'
import { asOrder } from '../hooks/order'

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

/** A session with a store the test can seed, as an earlier session left it; `limits` false: none known yet. */
function world(on: On, store: Record<string, unknown> = {}, limits = true) {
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
  on('ui.toast', () => ({ value: undefined }))
  on('command.register', () => ({ value: { command: 'spend' } }))
  on('session.usage', () => ({
    value: {
      startedAt: 1_000_000 - 7 * 60_000,
      context: { tokens: 84_000, window: 200_000, percent: 42 },
      rateLimits: limits ? [{ kind: 'five_hour', percentUsed: 30 }] : [],
      cost: { usd: 8.29 },
    },
  }))
  on('session.measure', (_, e) => ({ changed: e.changed }))
  on('agent.list', () => ({ value: [] }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  return { store }
}

type Mounted = Awaited<ReturnType<Parameters<TestBody>[0]['ui']['mount']>>

/** The keys of the Buttons drawn, top first, that start with `prefix`. */
const keys = async (ui: Mounted, prefix: string) =>
  (await ui.findAll({ type: 'Button' })).map(b => b.key ?? '').filter(k => k.startsWith(prefix))

/** The cards as drawn, top first, by their titles' fold buttons. */
const drawn = async (ui: Mounted) => (await keys(ui, 'fold-')).map(k => k.slice('fold-'.length))

/** The ↑ ↓ drawn now. */
const arrows = async (ui: Mounted) => [...(await keys(ui, 'order-up-')), ...(await keys(ui, 'order-down-'))]

const start = ($: Parameters<TestBody>[0]) => $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

test('the cards start as Context, Limits, Skills, Tips, Spend, Activity, All time', async ($, on) => {
  world(on)
  await start($)
  const ui = await $.ui.mount(PANE)
  expect(await drawn(ui)).toEqual(['ctx', 'limits', 'skills', 'tips', 'spend', 'activity', 'allTime'])
  await ui.unmount()
})

test('"⇅ Order" puts ↑ ↓ on the cards; a press moves a card, and the order is kept', async ($, on) => {
  const w = world(on)
  await start($)
  let ui = await $.ui.mount(PANE)
  expect(await drawn(ui)).toEqual([...CARD_IDS])
  expect(await arrows(ui)).toEqual([])

  await ui.press({ key: 'order-toggle' })
  // The first card has no ↑, the last no ↓.
  expect(await ui.find({ type: 'Button', key: 'order-up-ctx' })).toBeUndefined()
  expect((await ui.find({ type: 'Button', key: 'order-down-ctx' }))?.props.label).toBe(`${EN.order.down}: ${EN.ctx.title}`)
  expect(await ui.find({ type: 'Button', key: 'order-down-allTime' })).toBeUndefined()
  // While ordering, the tips' arrows make way for ↑ ↓.
  expect(await ui.find({ type: 'Button', key: 'tips-next' })).toBeUndefined()
  expect(await ui.find({ type: 'Button', key: 'order-reset' })).toBeUndefined()

  await ui.press({ key: 'order-down-ctx' })
  expect(await drawn(ui)).toEqual(['limits', 'ctx', 'skills', 'tips', 'spend', 'activity', 'allTime'])
  await ui.press({ key: 'order-up-allTime' })
  const moved = ['limits', 'ctx', 'skills', 'tips', 'spend', 'allTime', 'activity']
  expect(await drawn(ui)).toEqual(moved)
  expect(w.store.cardOrder).toEqual(moved)
  expect(await ui.find({ type: 'Button', key: 'order-reset' })).toBeDefined()

  await ui.press({ key: 'order-toggle' })
  expect(await arrows(ui)).toEqual([])
  await ui.unmount()

  // Another session, as this one left the store: the order holds, the switch is off.
  await start($)
  ui = await $.ui.mount(PANE)
  expect(await drawn(ui)).toEqual(moved)
  expect(await arrows(ui)).toEqual([])
  await ui.unmount()
})

test('"Reset order" and /spend order reset put the cards back', async ($, on) => {
  const w = world(on, { cardOrder: ['allTime', 'skills', 'activity', 'limits', 'tips', 'ctx', 'spend'] })
  await start($)
  const ui = await $.ui.mount(PANE)
  expect((await drawn(ui))[0]).toBe('allTime')
  await ui.press({ key: 'order-toggle' })
  await ui.press({ key: 'order-reset' })
  expect(await drawn(ui)).toEqual([...CARD_IDS])
  expect(w.store.cardOrder).toEqual([...CARD_IDS])

  w.store.cardOrder = ['tips']
  await start($)
  expect(await drawn(ui)).toEqual(['tips', 'ctx', 'limits', 'skills', 'spend', 'activity', 'allTime'])
  const res = await $.command.run({ command: 'spend', args: 'order reset', origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 80 } })
  expect(res.text).toBe(EN.order.resetDone)
  expect(await drawn(ui)).toEqual([...CARD_IDS])
  await ui.unmount()
})

test('a card moves past one that is not drawn, never stuck behind it', async ($, on) => {
  const w = world(on, {}, false)
  await start($)
  const ui = await $.ui.mount(PANE)
  expect(await drawn(ui)).toEqual(['ctx', 'skills', 'tips', 'spend', 'activity', 'allTime'])
  await ui.press({ key: 'order-toggle' })
  await ui.press({ key: 'order-up-skills' })
  expect(await drawn(ui)).toEqual(['skills', 'ctx', 'tips', 'spend', 'activity', 'allTime'])
  expect(w.store.cardOrder).toEqual(['skills', 'limits', 'ctx', 'tips', 'spend', 'activity', 'allTime'])
  await ui.unmount()
})

test('folded cards take ↑ ↓ in their summary\'s place while ordering', async ($, on) => {
  world(on, { foldedCards: { spend: true } })
  await start($)
  const ui = await $.ui.mount(PANE)
  expect((await ui.find({ type: 'Text', text: /^\$8\.29$/ }))?.text).toBe('$8.29')
  await ui.press({ key: 'order-toggle' })
  expect(await ui.find({ type: 'Text', text: /^\$8\.29$/ })).toBeUndefined()
  expect(await ui.find({ type: 'Button', key: 'order-down-spend' })).toBeDefined()
  await ui.unmount()
})

test('a stored value of another shape keeps what it can, the rest in place', () => {
  expect(asOrder(undefined)).toEqual([...CARD_IDS])
  expect(asOrder('tips')).toEqual([...CARD_IDS])
  expect(asOrder(['skills', 'nonsense', 'skills', 3, 'spend'])).toEqual(['skills', 'spend', 'ctx', 'limits', 'tips', 'activity', 'allTime'])
})

test('every language names the order switch and its presses', () => {
  for (const l of LANGS) for (const w of Object.values(DICTS[l].order)) expect(w.length).toBeGreaterThan(0)
})
