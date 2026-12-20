import { expect, mock, test } from 'claude-code/testing'
import type { TestBody } from 'claude-code/testing'

import type { Stats, TipsState } from '../types'
import { DICTS, LANGS } from '../hooks/i18n'
import { ALL_TIPS, LEARN, pickTip, tipRing, TIPS } from '../hooks/tips'
import type { Situation } from '../hooks/tips'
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
    scroll: { offset: 0, bodyRows: 80 },
    view: {},
  },
} as const

const EN = DICTS.en.tips

// ---------- the rules ----------

const totals = { usd: 0, turns: 0, toolCalls: 0, outputTokens: 0, sessions: 10 }

const stats = (patch: Partial<Stats> = {}): Stats => ({
  startedAt: 1_000_000,
  now: 1_000_000,
  costUsd: 0,
  hasUnknownPrice: false,
  countedUsd: 0,
  turnStartUsd: 0,
  ctxWindow: 200_000,
  rateLimits: [],
  prompts: 0,
  turns: 0,
  turnMs: 0,
  tokens: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
  tools: {},
  toolCalls: 0,
  day: '',
  today: totals,
  all: totals,
  isSessionCounted: true,
  ...patch,
})

const counts = (patch: Partial<TipsState> = {}): TipsState => ({ reads: 0, mcp: 0, edits: 0, page: 0, dismissed: [], ...patch })

const sit = (s: Partial<Stats> = {}, t: Partial<TipsState> = {}, more: Partial<Situation> = {}): Situation => ({
  stats: stats(s),
  now: 1_000_000,
  tips: counts(t),
  skillsKnown: 0,
  skillsUsed: 0,
  ...more,
})

/** The situational tips that apply, in the ring's order. */
const ids = (x: Situation) => tipRing(x).filter(t => TIPS.includes(t)).map(t => t.id)

const LEARN_IDS = LEARN.map(t => t.id)

test('each rule speaks in its situation, and only there', () => {
  expect(ids(sit({ ctxPercent: 62 }))).toEqual(['ctxNotice'])
  expect(ids(sit({ ctxPercent: 85 }))).toEqual(['ctxRewind'])
  expect(ids(sit({}, { reads: 25 }))).toEqual(['manyReads'])
  expect(ids(sit({}, { reads: 24 }))).not.toContain('manyReads')
  expect(ids(sit({}, { lastEdits: 15 }))).toEqual(['manyEdits'])
  expect(ids(sit({}, { mcp: 20 }))).toEqual(['mcpHeavy'])
  expect(ids(sit({}, { baseCtx: 18 }))).toEqual(['heavyStart'])
  expect(ids(sit({ rateLimits: [{ kind: 'five_hour', percentUsed: 55 }] }))).toEqual(['limitHalf'])
  expect(ids(sit({ cacheWarm: true, cacheExpiresAt: 1_000_000 + 60_000 }))).toEqual(['cacheFading'])
  expect(ids(sit({ cacheWarm: true, cacheExpiresAt: 1_000_000 + 5 * 60_000 }))).not.toContain('cacheFading')
  expect(ids(sit({ cacheWarm: false, turns: 3, ctxPercent: 35 }))).toContain('cacheCold')
  // $0.60 after two turns of $0.10: a costly request.
  expect(ids(sit({ turns: 3, costUsd: 0.8, lastTurnUsd: 0.6 }))).toContain('costlyTurn')
  expect(ids(sit({ turns: 3, costUsd: 1.8, lastTurnUsd: 0.6 }))).not.toContain('costlyTurn')
  expect(ids(sit({ turns: 6, costUsd: 3 }, { model: 'claude-opus-5-5', lastEdits: 1 }))).toContain('modelFit')
  expect(ids(sit({ turns: 6, costUsd: 3 }, { model: 'claude-sonnet-5-5', lastEdits: 1 }))).not.toContain('modelFit')
  expect(ids(sit({ turns: 40 }))).toContain('longSession')
  expect(ids(sit({ turns: 10 }, {}, { skillsKnown: 4, skillsUsed: 0 }))).toContain('noSkillsUsed')
  expect(ids(sit({ all: { ...totals, sessions: 2 } }))).toContain('newcomer')
})

test('the ring: the tips that apply, weightiest first, then the learning ones; ‹ › turn it both ways', () => {
  const busy = sit({ ctxPercent: 85, cacheWarm: true, cacheExpiresAt: 1_060_000, rateLimits: [{ kind: 'five_hour', percentUsed: 70 }] }, { reads: 30, mcp: 25 })
  const ring = tipRing(busy).map(t => t.id)
  expect(ring.slice(0, 5)).toEqual(['ctxRewind', 'cacheFading', 'limitHalf', 'manyReads', 'mcpHeavy'])
  expect(ring.slice(5).sort()).toEqual([...LEARN_IDS].sort())
  const at = (page: number) => pickTip({ ...busy, tips: { ...busy.tips, page } })
  expect(at(0)).toMatchObject({ i: 0, n: ring.length })
  expect(at(0)?.tip.id).toBe('ctxRewind')
  expect(at(1)?.tip.id).toBe('cacheFading')
  // Back from the first is the last; past the last is the first again.
  expect(at(-1)?.tip.id).toBe(ring[ring.length - 1])
  expect(at(-1)?.i).toBe(ring.length - 1)
  expect(at(ring.length)?.tip.id).toBe('ctxRewind')
  expect(at(-ring.length - 1)?.tip.id).toBe(ring[ring.length - 1])
  // A tip put away is left out.
  expect(tipRing({ ...busy, tips: { ...busy.tips, dismissed: ['cacheFading'] } }).map(t => t.id)).not.toContain('cacheFading')
})

test('with nothing to say, a learning tip shows first, another each session; none once all are put away', () => {
  const a = pickTip(sit({ all: { ...totals, sessions: 10 } }))
  const b = pickTip(sit({ all: { ...totals, sessions: 11 } }))
  expect(a?.n).toBe(LEARN.length)
  expect(LEARN_IDS).toContain(a?.tip.id)
  expect(b?.tip.id).not.toBe(a?.tip.id)
  expect(pickTip(sit({}, { dismissed: LEARN_IDS }))).toBeUndefined()
  // Every learning tip is a press of › away.
  const seen = new Set(LEARN.map((_, page) => pickTip(sit({ all: { ...totals, sessions: 10 } }, { page }))?.tip.id))
  expect(seen.size).toBe(LEARN.length)
})

test('every tip links to an official page, and every language words every tip', () => {
  for (const tip of ALL_TIPS) {
    expect(tip.doc ?? tip.lesson).toBeDefined()
    for (const url of [tip.doc, tip.lesson]) if (url) expect(url).toMatch(/^https:\/\/(code\.claude\.com\/docs\/en\/|academy\.claude\.com\/courses\/)/)
  }
  for (const lang of LANGS) {
    const t = DICTS[lang].tips
    for (const tip of ALL_TIPS) {
      expect(t.items[tip.id].title.length).toBeGreaterThan(0)
      expect(t.items[tip.id].body.length).toBeGreaterThan(0)
    }
    expect(Object.keys(t.items).sort()).toEqual(ALL_TIPS.map(x => x.id).sort())
  }
  expect(TIPS.length + LEARN.length).toBe(ALL_TIPS.length)
})

// ---------- the card ----------

/** A session whose context share and store the test sets. */
function world(on: On, ctx: { percent: number }, store: Record<string, unknown> = {}) {
  mock.clock(on, { now: 1_000_000 })
  on('store.get', (_, e) => ({ value: kept(store, (e as { key: string }).key) }))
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
    value: { startedAt: 990_000, context: { tokens: 0, window: 200_000, percent: ctx.percent }, rateLimits: [], cost: { usd: 0.4 } },
  }))
  on('session.measure', (_, e) => ({ changed: e.changed }))
  on('session.model', () => ({ value: 'claude-opus-5-5' }))
  on('agent.list', () => ({ value: [] }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('tool.call', () => ({ result: {} }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  return { store }
}

const turn = { answer: '', durationMs: 1000, isAborted: false, turnId: 't1', reason: 'answer' } as const

test('the card says what the context calls for, with its docs page and lesson', async ($, on) => {
  world(on, { percent: 62 })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount(PANE)
  expect((await ui.find({ type: 'Button', key: 'fold-tips' }))?.props.label).toBe(`${DICTS.en.fold.collapse} ${EN.title}`)
  expect((await ui.find({ type: 'Text', text: /^Context 62%: new task or same one\?$/ }))?.text).toBeDefined()
  const hrefs = (await ui.findAll({ type: 'Link' })).map(l => l.props.href)
  expect(hrefs).toContain('https://code.claude.com/docs/en/context-window')
  expect(hrefs).toContain('https://academy.claude.com/courses/claude-code-101/context-management')
  await ui.unmount()
})

test('reads of the main loop count, and the card tells to hand wide searches to a subagent', async ($, on) => {
  world(on, { percent: 10 })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.turn.start({ text: 'look around', turnId: 't1' })
  for (let i = 0; i < 26; i++) await $.tool.call({ tool: 'Read', file_path: `/f${i}` })
  await $.turn.complete(turn)
  const ui = await $.ui.mount(PANE)
  expect((await ui.find({ type: 'Text', text: /^26 file reads in the main conversation$/ }))?.text).toBeDefined()
  expect((await ui.findAll({ type: 'Link' })).map(l => l.props.href)).toContain('https://code.claude.com/docs/en/sub-agents')
  await ui.unmount()
})

test('✕ puts a tip away for good; the next session keeps it away; /spend tips reset brings it back', async ($, on) => {
  const w = world(on, { percent: 62 })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  let ui = await $.ui.mount(PANE)
  await ui.press({ key: 'tip-dismiss-ctxNotice' })
  expect(w.store.tipsDismissed).toEqual(['ctxNotice'])
  expect(await ui.find({ type: 'Text', text: /new task or same one/ })).toBeUndefined()
  expect((await ui.find({ type: 'Button', key: 'tips-restore' }))?.props.label).toBe(EN.restore)
  await ui.unmount()

  // Another session, as this one left the store.
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  ui = await $.ui.mount(PANE)
  expect(await ui.find({ type: 'Text', text: /new task or same one/ })).toBeUndefined()
  const res = await $.command.run({ command: 'spend', args: 'tips reset', origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 80 } })
  expect(res.text).toBe(EN.restored)
  expect(w.store.tipsDismissed).toEqual([])
  await ui.unmount()
  ui = await $.ui.mount(PANE)
  expect((await ui.find({ type: 'Text', text: /new task or same one/ }))?.text).toBeDefined()
  await ui.unmount()
})

test('folded, the card keeps the first tip on its line; in Russian it speaks Russian', async ($, on) => {
  world(on, { percent: 62 }, { foldedCards: { tips: true }, lang: 'ru' })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount(PANE)
  expect((await ui.find({ type: 'Button', key: 'fold-tips' }))?.props.label).toBe(`${DICTS.ru.fold.expand} ${DICTS.ru.tips.title}`)
  expect((await ui.find({ type: 'Text', text: /^Контекст 62%/ }))?.text).toBeDefined()
  // The tip's own links go with its body; the Skills card's links to GitHub stay.
  const links = (await ui.findAll({ type: 'Link' })).map(l => String(l.props.label))
  expect(links).not.toContain(DICTS.ru.tips.doc)
  expect(links).not.toContain(DICTS.ru.tips.lesson)
  await ui.unmount()
})

test('‹ › in the title turn through the tips one at a time, with where the card is in them', async ($, on) => {
  world(on, { percent: 62 })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount(PANE)
  expect((await ui.find({ type: 'Button', key: 'tips-next' }))?.props.label).toBe(EN.next)
  expect((await ui.find({ type: 'Button', key: 'tips-prev' }))?.props.label).toBe(EN.prev)
  const counter = async () => (await ui.find({ type: 'Text', text: /^\d+\/\d+$/ }))?.text
  const first = await counter()
  expect(first).toMatch(/^1\/\d+$/)
  const n = Number(first?.split('/')[1])
  expect(n).toBeGreaterThan(1)
  expect((await ui.find({ type: 'Text', text: /new task or same one/ }))?.text).toBeDefined()
  // One tip at a time: a single ✕.
  expect((await ui.findAll({ type: 'Button' })).filter(b => b.key?.startsWith('tip-dismiss-'))).toHaveLength(1)

  await ui.press({ key: 'tips-next' })
  expect(await counter()).toBe(`2/${n}`)
  expect(await ui.find({ type: 'Text', text: /new task or same one/ })).toBeUndefined()
  await ui.press({ key: 'tips-prev' })
  await ui.press({ key: 'tips-prev' })
  expect(await counter()).toBe(`${n}/${n}`)
  await ui.press({ key: 'tips-next' })
  expect(await counter()).toBe(`1/${n}`)
  expect((await ui.find({ type: 'Text', text: /new task or same one/ }))?.text).toBeDefined()
  await ui.unmount()
})
