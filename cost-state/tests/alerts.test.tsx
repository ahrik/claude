import { expect, mock, test } from 'claude-code/testing'
import type { TestBody } from 'claude-code/testing'
import type { SessionMeasureInput, SessionUsage } from 'claude-code'

import { settle } from '../hooks/alerts'
import { CTX_AT, cacheSvg, levelOf } from '../hooks/fx'
import { APPLE, ringSvg } from '../hooks/look'
import { halfBlocks, MASCOT_H, MASCOT_W, mascotFrames } from '../hooks/mascot-art'
import type { Mood } from '../hooks/mascot-art'
import { kept } from './open'

type Kit = Parameters<TestBody>[0]
type On = Parameters<TestBody>[1]

const PANE = {
  plugin: 'cost-stats',
  component: 'Pane',
  requestId: 'cost-stats',
  props: {
    title: 'Spend',
    isFocused: false,
    bodyColumns: 44,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 60 },
    view: {},
  },
} as const

const BESIDE = {
  plugin: 'cost-stats',
  component: 'BesidePrompt',
  requestId: 'cost-stats',
  props: { maxColumns: 20, floatRows: 12, floatColumns: 60, isWorking: false as boolean, view: {} },
} as const

/** The figures the session reports; a test changes them, then measures. */
type Figures = { ctx: number; limit?: number; usd: number; warm?: boolean; expiresAt?: number }

/** A session with every channel the alarms speak through recorded. */
function world(on: On, fig: Figures, now = 1_000_000) {
  const clock = mock.clock(on, { now })
  const store: Record<string, unknown> = {}
  on('store.get', (_, e) => ({ value: kept(store, (e as { key: string }).key) }))
  on('store.set', (_, e) => {
    const { key, value } = e as { key: string; value: unknown }
    store[key] = value
    return { value: undefined }
  })
  const toasts: { text: string; key?: string; place?: string; isRemoval?: true }[] = []
  const notes: { text: string; key?: string; at?: number }[] = []
  const cancels: string[] = []
  const sounds: string[] = []
  on('ui.toast', (_, e) => (toasts.push(e as (typeof toasts)[number]), { value: undefined }))
  on('ui.notify', (_, e) => (notes.push(e as (typeof notes)[number]), { value: { isSent: true, channel: 'client' } }))
  on('ui.cancelNotify', (_, e) => (cancels.push((e as { key: string }).key), { value: { isSent: true } }))
  on('audio.play', (_, e) => (sounds.push(String((e as { clip: { asset?: string } }).clip.asset)), { value: undefined }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.panes', () => ({ value: [] }))
  on('ui.status', () => ({ value: undefined }))
  on('command.register', () => ({ value: { command: 'spend' } }))
  const usage = (): SessionUsage => ({
    startedAt: 900_000,
    context: { tokens: fig.ctx * 2000, window: 200_000, percent: fig.ctx },
    rateLimits: fig.limit === undefined ? [] : [{ kind: 'five_hour', percentUsed: fig.limit, resetsAt: '2026-12-13T18:00:00' }],
    cost: { usd: fig.usd },
    ...(fig.warm === undefined ? {} : { promptCache: { isWarm: fig.warm, ttl: '5m' as const, expiresAt: fig.expiresAt } }),
  })
  on('session.usage', () => ({ value: usage() }))
  on('session.measure', (_, e) => ({ changed: e.changed }))
  on('agent.list', () => ({ value: [] }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('tool.call', () => ({ result: {} }))
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('turn.complete', () => ({ text: '' }))
  on('command.run', () => ({ text: '' }))
  return { clock, toasts, notes, cancels, sounds, usage }
}

const measure = (u: SessionUsage): SessionMeasureInput => ({ ...u, changed: ['context'] })

/** `/spend` with its words, as typed at the prompt. */
const spend = ($: Kit, args: string) =>
  $.command.run({ command: 'spend', args, origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 80 } })

test('a level climbs at once and falls back only 5 points under its threshold', () => {
  expect(settle('calm', 85, CTX_AT)).toBe('warn')
  expect(settle('warn', 93, CTX_AT)).toBe('critical')
  expect(settle('warn', 77, CTX_AT)).toBe('warn')
  expect(settle('warn', 74, CTX_AT)).toBe('notice')
  expect(settle('critical', 88, CTX_AT)).toBe('critical')
  expect(settle('critical', 40, CTX_AT)).toBe('calm')
  expect(levelOf(50, CTX_AT)).toBe('notice')
})

test('in the terminal the context climbing to warn toasts once; critical raises a bar line and a notification, a fall takes them back', async ($, on) => {
  const fig: Figures = { ctx: 30, usd: 0 }
  const w = world(on, fig)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  fig.ctx = 84
  await $.session.measure(measure(w.usage()))
  fig.ctx = 86
  await $.session.measure(measure(w.usage()))
  const plain = w.toasts.filter(t => !t.place)
  expect(plain).toHaveLength(1)
  expect(plain[0]?.text).toContain('84%')
  expect(w.notes).toHaveLength(0)

  fig.ctx = 94
  await $.session.measure(measure(w.usage()))
  expect(w.toasts.some(t => t.place === 'bar' && t.key === 'alarm' && t.text.includes('94%'))).toBe(true)
  expect(w.notes.map(n => n.key)).toEqual(['ctx'])

  // The pane wears it: a banner with a rune, the ring pulsing red, and a button to compact.
  const desk = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await desk.find({ type: 'Text', text: /Mana nearly gone: 94%/ }))?.text).toBe('Mana nearly gone: 94%')
  expect(await desk.find({ type: 'Button', key: 'compact' })).toBeDefined()
  const sources = (await desk.findAll({ type: 'Svg' })).map(s => String(s.props.source))
  expect(sources).toContain(ringSvg(94))
  expect(ringSvg(94)).toContain(APPLE.red)
  expect(ringSvg(94)).toContain('repeatCount="indefinite"')
  await desk.unmount()
  // The terminal has no drawings: the banner speaks in words.
  const term = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(await term.find({ type: 'Svg' })).toBeUndefined()
  expect((await term.find({ type: 'Text', text: /^⚠$/ }))?.text).toBe('⚠')
  await term.unmount()

  // A compaction: the bar line and the notification are taken back, the ring winds back down.
  fig.ctx = 20
  await $.session.measure(measure(w.usage()))
  expect(w.toasts.some(t => t.key === 'alarm' && t.isRemoval)).toBe(true)
  expect(w.cancels).toContain('ctx')
  const back = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const after = (await back.findAll({ type: 'Svg' })).map(s => String(s.props.source))
  expect(after).toContain(ringSvg(20, { from: 94 }))
  expect(await back.find({ type: 'Text', text: /Mana nearly gone/ })).toBeUndefined()
  await back.unmount()
  // No sound: it waits for the person to turn it on.
  expect(w.sounds).toHaveLength(0)
})

test('off the terminal the bar line goes out once, as the alarm turns critical, and is not kept fresh', async ($, on) => {
  const fig: Figures = { ctx: 30, usd: 0 }
  const w = world(on, fig)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const lines = () => w.toasts.filter(t => t.place === 'bar')
  fig.ctx = 94
  await $.session.measure(measure(w.usage()))
  fig.ctx = 96
  await $.session.measure(measure(w.usage()))
  expect(lines().map(t => t.text)).toEqual(['⚠ Mana 94% · /compact'])
  // The desktop is sent no removal: the fall sends nothing on the bar, the notification is taken back.
  fig.ctx = 20
  await $.session.measure(measure(w.usage()))
  expect(lines()).toHaveLength(1)
  expect(w.cancels).toContain('ctx')
})

test('a rate limit at critical notifies now and books a note for when it resets', async ($, on) => {
  const fig: Figures = { ctx: 10, limit: 40, usd: 0 }
  // The morning of the day the window resets.
  const w = world(on, fig, new Date('2026-12-13T09:00:00').getTime())
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  fig.limit = 91
  await $.session.measure(measure(w.usage()))
  expect(w.notes.map(n => n.key)).toEqual(['limit-five_hour', 'back-five_hour'])
  expect(w.notes[1]?.at).toBe(new Date('2026-12-13T18:00:00').getTime())
  const desk = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await desk.find({ type: 'Text', text: /5 h limit: 91%/ }))?.text).toBe('5 h limit: 91%')
  // Its bar turns red.
  const bars = (await desk.findAll({ type: 'Svg' })).map(s => String(s.props.source)).filter(src => src.includes('rx="3"'))
  expect(bars.some(src => src.includes(`fill="${APPLE.red}"`))).toBe(true)
  await desk.unmount()
  // The bar keeps one line a plugin: the context and the limit share it.
  fig.ctx = 95
  await $.session.measure(measure(w.usage()))
  const line = w.toasts.filter(t => t.place === 'bar').at(-1)
  expect(line?.key).toBe('alarm')
  expect(line?.text).toContain('95%')
  expect(line?.text).toContain('91%')
})

test('sound plays once the person turns it on, at most once each 30 seconds unless more urgent', async ($, on) => {
  const fig: Figures = { ctx: 30, usd: 0 }
  const w = world(on, fig)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const said = await spend($, 'sound on')
  expect(said.text).toBe('Sounds on.')
  // The theme says hello at once, and holds nothing after it back.
  expect(w.sounds).toEqual(['sounds/fantasy/hello.wav'])
  // The bell at warn, then the alarm at critical at once: the more urgent one is not held back.
  fig.ctx = 85
  await $.session.measure(measure(w.usage()))
  fig.ctx = 95
  await $.session.measure(measure(w.usage()))
  expect(w.sounds).toEqual(['hello', 'warn', 'critical'].map(n => `sounds/fantasy/${n}.wav`))
  // Within the 30 seconds the mana's return and the same alarm again are held back.
  fig.ctx = 50
  await $.session.measure(measure(w.usage()))
  fig.ctx = 95
  await $.session.measure(measure(w.usage()))
  expect(w.sounds).toHaveLength(3)
  // 30 seconds on, the mana's return sounds, and the more urgent alarm right after it.
  await w.clock.advance(31_000)
  fig.ctx = 50
  await $.session.measure(measure(w.usage()))
  fig.ctx = 96
  await $.session.measure(measure(w.usage()))
  expect(w.sounds).toEqual(['hello', 'warn', 'critical', 'restore', 'critical'].map(n => `sounds/fantasy/${n}.wav`))
  expect((await spend($, 'sound maybe')).text).toContain('Usage: /spend')
})

test('the prompt cache dies down to embers in its last minute and frosts over once cold', async ($, on) => {
  const fig: Figures = { ctx: 30, usd: 0, warm: true, expiresAt: 1_000_000 + 5 * 60_000 }
  const w = world(on, fig)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const look = async () => {
    const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
    const all = (await ui.findAll({ type: 'Svg' })).map(s => String(s.props.source))
    const words = (await ui.findAll({ type: 'Text' })).map(t => t.text)
    await ui.unmount()
    return { all, words }
  }
  expect((await look()).all).toContain(cacheSvg('warm'))
  await w.clock.advance(4 * 60_000 + 10_000)
  let now = await look()
  expect(now.all).toContain(cacheSvg('fading'))
  expect(now.words).toContain('cooling')
  // A second past its end: the frost grows.
  await w.clock.advance(51_000)
  now = await look()
  expect(now.all).toContain(cacheSvg('cold', true))
  await w.clock.advance(5_000)
  expect((await look()).all).toContain(cacheSvg('cold'))
})

test('the mascot floats by the prompt, takes the mana\'s mood, and leaves when asked', async ($, on) => {
  const fig: Figures = { ctx: 30, usd: 0 }
  const w = world(on, fig)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const mascot = async (props: { isWorking?: boolean; floatRows?: number } = {}, surface: 'desktop' | 'terminal' | 'vscode' = 'desktop') => {
    const ui = await $.ui.mount({ ...BESIDE, surface, props: { ...BESIDE.props, ...props } })
    const client = await ui.find({ type: 'Client' })
    await ui.unmount()
    return client?.props as { module?: string; props?: { mood: Mood } } | undefined
  }
  expect(await mascot()).toMatchObject({ module: 'hooks/mascot.tsx', props: { mood: 'doze' } })
  expect((await mascot({ isWorking: true }, 'terminal'))?.props?.mood).toBe('cast')
  fig.ctx = 85
  await $.session.measure(measure(w.usage()))
  expect((await mascot())?.props?.mood).toBe('sweat')
  fig.ctx = 95
  await $.session.measure(measure(w.usage()))
  expect((await mascot())?.props?.mood).toBe('panic')
  // On the terminal the docked pane covers where it would float: it waits for the pane to hide.
  const dock = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(await mascot({}, 'terminal')).toBeUndefined()
  expect(await mascot()).toBeDefined()
  await dock.unmount()
  // A survey of Claude Code's above the prompt: the mascot steps aside until it is answered.
  const band = (hasSurvey: boolean) =>
    $.ui.mount({
      plugin: 'cost-stats', component: 'AbovePrompt', requestId: 'cost-stats', surface: 'desktop',
      props: { hasSurvey, isCollapsed: false, isWorking: false, maxRows: 4, bodyColumns: 80, scroll: { offset: 0, bodyRows: 4 }, view: {} },
    })
  await (await band(true)).unmount()
  expect(await mascot()).toBeUndefined()
  await (await band(false)).unmount()
  expect(await mascot()).toBeDefined()
  // No room above the prompt, or no Client on the surface: no mascot.
  expect(await mascot({ floatRows: 3 })).toBeUndefined()
  expect(await mascot({}, 'vscode')).toBeUndefined()
  expect((await spend($, 'mascot off')).text).toBe('The mascot has left the prompt.')
  expect(await mascot()).toBeUndefined()
})

test('a costly request spills coins over the spend', async ($, on) => {
  const fig: Figures = { ctx: 10, usd: 0.1 }
  const w = world(on, fig)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ask = (text: string) => ({ text, wait: false, origin: { kind: 'composer' } }) as const
  const turn = { answer: '', durationMs: 1000, isAborted: false, turnId: 't', reason: 'answer' } as const
  await $.prompt.submit(ask('a'))
  fig.usd = 0.2
  await $.turn.complete(turn)
  await $.prompt.submit(ask('b'))
  fig.usd = 1.4
  await $.turn.complete(turn)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await ui.findAll({ type: 'Svg' })).some(s => String(s.props.alt) === '🪙')).toBe(true)
  await ui.unmount()
  await w.clock.advance(5_000)
  const later = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await later.findAll({ type: 'Svg' })).some(s => String(s.props.alt) === '🪙')).toBe(false)
  await later.unmount()
})

test('every mood of the mascot is 14 columns by 7 rows in every frame', () => {
  for (const mood of ['doze', 'cast', 'sweat', 'panic', 'cheer'] as const) {
    const anim = mascotFrames(mood, 'critical')
    expect(anim.frames.length).toBeGreaterThan(1)
    for (const frame of anim.frames) {
      const rows = halfBlocks(frame, anim.palette)
      expect(rows).toHaveLength(MASCOT_H / 2)
      for (const runs of rows) expect(runs.map(r => r.text).join('').length).toBe(MASCOT_W)
    }
  }
})

test('the mascot plays its frames on its own clock, and holds still for reduced motion', async ($, on) => {
  const fig: Figures = { ctx: 95, usd: 0 }
  world(on, fig)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...BESIDE, surface: 'desktop' })
  const frame = async () => (await ui.findAll({ type: 'Text', in: 'mascot' })).map(t => t.text).join('')
  const first = await frame()
  expect(first).toContain('▀')
  // Panic changes frame every 110 ms.
  await ui.advance(240)
  const second = await frame()
  expect(second).not.toBe(first)
  await ui.setMotionReduced(true)
  const still = await frame()
  await ui.advance(500)
  expect(await frame()).toBe(still)
  await ui.unmount()
})

test('/spend demo rehearses every alarm, then gives the real figures back', async ($, on) => {
  const fig: Figures = { ctx: 12, usd: 0 }
  const w = world(on, fig)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  expect((await spend($, 'demo')).text).toContain('rehearsal')
  await w.clock.advance(12_000)
  // Halfway: the mana is near gone, the banner and the bar line are up.
  const mid = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await mid.find({ type: 'Text', text: /Mana nearly gone: 95%/ }))?.text).toBe('Mana nearly gone: 95%')
  await mid.unmount()
  expect(w.toasts.some(t => t.place === 'bar' && t.key === 'alarm')).toBe(true)
  // A rehearsal books no note for a reset that is not real.
  expect(w.notes.some(n => n.key?.startsWith('back-'))).toBe(false)
  await w.clock.advance(30_000)
  const end = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await end.find({ type: 'Text', text: /Mana nearly gone|Mana runs low/ })).toBeUndefined()
  expect((await end.find({ type: 'Text', text: /^12%$/ }))?.text).toBe('12%')
  await end.unmount()
  expect(w.toasts.some(t => t.key === 'alarm' && t.isRemoval)).toBe(true)
})
