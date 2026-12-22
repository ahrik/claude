import { expect, test } from 'claude-code/testing'
import type { TestBody } from 'claude-code/testing'

import type { ThemeId } from '../types'
import { asXp, CHAPTER_FROM, chapterIndex, chapterOf, CHAPTERS, nextChapterAt } from '../hooks/chapters'
import { LANGS } from '../hooks/i18n'
import { MASCOT_H, MASCOT_W, mascotFrames } from '../hooks/mascot-art'
import type { Mood } from '../hooks/mascot-art'
import { THEMES, wordsOf } from '../hooks/theme'
import { kept } from './open'

type On = Parameters<TestBody>[1]

const PANE = {
  plugin: 'cost-stats',
  component: 'Pane',
  requestId: 'cost-stats',
  props: { title: 'Spend', isFocused: false, bodyColumns: 80, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} },
} as const

function world(on: On, store: Record<string, unknown> = {}) {
  const toasts: string[] = []
  const sounds: string[] = []
  on('audio.play', (_, e) => (sounds.push(String((e as { clip: { asset?: string } }).clip.asset)), { value: undefined }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.panes', () => ({ value: [] }))
  on('ui.status', () => ({ value: undefined }))
  on('ui.toast', (_, e) => (toasts.push(String((e as { text?: string }).text ?? '')), { value: undefined }))
  on('clock.now', () => ({ value: 1_000_000 }))
  on('clock.every', () => ({ value: undefined }))
  on('clock.after', () => ({ value: undefined }))
  on('store.get', (_, e) => ({ value: kept(store, (e as { key: string }).key) }))
  on('store.set', (_, e) => {
    const { key, value } = e as { key: string; value: unknown }
    store[key] = value
    return { value: undefined }
  })
  on('command.register', () => ({ value: { command: 'spend' } }))
  on('session.usage', () => ({
    value: { startedAt: 990_000, context: { tokens: 0, window: 200_000, percent: 10 }, rateLimits: [], cost: { usd: 0 } },
  }))
  on('session.measure', (_, e) => ({ changed: e.changed }))
  on('agent.list', () => ({ value: [] }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('tool.call', () => ({ result: {} }))
  return { store, toasts, sounds }
}

declare const setTimeout: (run: () => void, ms: number) => unknown

const start = { cwd: '/', surface: 'desktop', isInteractive: true } as const
const settle = () => new Promise<void>(done => setTimeout(done, 50))
const xpOf = (store: Record<string, unknown>) => asXp(store.themeXp)

test('a chapter opens at its threshold and not a point before', () => {
  CHAPTER_FROM.forEach((from, i) => {
    expect(chapterIndex(from)).toBe(i)
    if (i > 0) expect(chapterIndex(from - 1)).toBe(i - 1)
    expect(nextChapterAt(from)).toBe(CHAPTER_FROM[i + 1])
  })
  expect(chapterIndex(1_000_000)).toBe(4)
})

test('what the store holds is read as counts; anything else is none', () => {
  const none = { fantasy: 0, starwars: 0, cyberpunk: 0, steampunk: 0 }
  for (const bad of [undefined, null, 'x', 7, [], { fantasy: 'many', starwars: -3, cyberpunk: NaN }]) expect(asXp(bad)).toEqual(none)
  expect(asXp({ fantasy: 12.7, disco: 5 })).toEqual({ ...none, fantasy: 12 })
})

test('each theme has five chapters, their lines alike in number in each language', () => {
  for (const theme of THEMES)
    for (const l of LANGS) {
      const own = CHAPTERS[theme][l]
      expect(own.length).toBe(CHAPTER_FROM.length)
      expect(own.map(c => [c.wait.length, c.think.length])).toEqual([[0, 0], [2, 1], [2, 1], [2, 1], [2, 1]])
      for (const line of own.flatMap(c => c.wait)) expect(line).toContain('{t}')
      expect(new Set(CHAPTER_FROM.map((_, i) => chapterOf(theme, l, i).sign)).size).toBe(5)
      const base = wordsOf(l, theme)
      CHAPTER_FROM.forEach((_, i) => {
        const d = wordsOf(l, theme, i)
        expect(d.wait.length).toBe(base.wait.length + 2 * i)
        expect(d.think.length).toBe(base.think.length + i)
        expect(wordsOf(l, theme, i)).toBe(d)
      })
    }
})

test('every chapter adds to the mascot, which keeps to its canvas in every mood', () => {
  for (const theme of THEMES)
    for (const mood of ['doze', 'cast', 'sweat', 'panic', 'cheer'] as Mood[]) {
      const looks = CHAPTER_FROM.map((_, i) => mascotFrames(mood, 'warn', theme, i))
      expect(new Set(looks.map(a => JSON.stringify(a.frames))).size).toBe(5)
      expect(looks[0]).toEqual(mascotFrames(mood, 'warn', theme))
      for (const a of looks)
        for (const f of a.frames) {
          expect(f.length).toBe(MASCOT_H)
          for (const row of f) {
            expect(row.length).toBe(MASCOT_W)
            for (const ch of row) expect(ch === '.' || ch in a.palette).toBe(true)
          }
        }
    }
})

const turn = { answer: '', durationMs: 1000, isAborted: false, turnId: 't', reason: 'answer' } as const

test('the theme worn earns a point a tool and five a turn of the main loop, none lost side by side', async ($, on) => {
  const { store } = world(on)
  on('turn.complete', () => ({ text: '' }))
  await $.session.start(start)
  const calls: Promise<unknown>[] = []
  for (let i = 0; i < 20; i++) calls.push($.tool.call({ tool: 'Bash', command: 'ls' }))
  await Promise.all(calls)
  await settle()
  expect(xpOf(store)).toEqual({ fantasy: 20, starwars: 0, cyberpunk: 0, steampunk: 0 })
  await $.turn.complete(turn)
  await settle()
  expect(xpOf(store).fantasy).toBe(25)
  // A helper's turn is not the main loop's.
  await $.turn.complete({ ...turn, agentId: 'a1' })
  await $.command.run({ command: 'spend', args: 'theme cyberpunk', origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 80 } })
  await $.tool.call({ tool: 'Bash', command: 'ls' })
  await settle()
  expect(xpOf(store)).toEqual({ fantasy: 25, starwars: 0, cyberpunk: 1, steampunk: 0 })
})

test('a new chapter is cheered once, and the pane moves into it', async ($, on) => {
  const { store, toasts, sounds } = world(on, { fxPrefs: { isSoundOn: true }, theme: 'cyberpunk', themeXp: { fantasy: 600, cyberpunk: 98 } })
  await $.session.start(start)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: /Chapter 1/ }))?.text).toContain('Neon basement')
  expect((await ui.find({ type: 'Text', text: /98\/100/ }))?.text).toBe('98/100')
  const said = () => toasts.filter(t => t.includes('📖'))
  await $.tool.call({ tool: 'Bash', command: 'ls' })
  await settle()
  expect(said()).toEqual([])
  for (let i = 0; i < 3; i++) await $.tool.call({ tool: 'Bash', command: 'ls' })
  await settle()
  expect(said()).toEqual(['📖 Chapter 2: A channel of our own'])
  expect(sounds).toEqual(['sounds/cyberpunk/chapter.wav'])
  expect((await ui.find({ type: 'Text', text: /Chapter 2/ }))?.text).toContain('A channel of our own')
  expect((await ui.find({ type: 'Text', text: /102\/500/ }))?.text).toBe('102/500')
  expect((await ui.findAll({ type: 'Svg' })).some(s => s.props.alt === '🎉')).toBe(true)
  // Another theme stands at a chapter of its own; putting it on is no news.
  await ui.press({ key: 'theme-fantasy' })
  expect((await ui.find({ type: 'Text', text: /Chapter 3/ }))?.text).toContain('The royal court')
  expect(said().length).toBe(1)
  expect(xpOf(store)).toEqual({ fantasy: 600, starwars: 0, cyberpunk: 102, steampunk: 0 })
  await ui.unmount()
})

for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const)
  test(`the last chapter, kept from sessions before, shows with no count: ${surface}`, async ($, on) => {
    const { toasts } = world(on, { lang: 'ru', theme: 'starwars' satisfies ThemeId, themeXp: { starwars: 5000 } })
    await $.session.start(start)
    const ui = await $.ui.mount({ ...PANE, surface })
    expect((await ui.find({ type: 'Text', text: /Глава 5/ }))?.text).toBe('🌟 Глава 5 · Равновесие Силы')
    expect((await ui.find({ type: 'Text', text: /^Равновесие Силы$/ }))?.text).toBe('Равновесие Силы')
    expect(await ui.find({ type: 'Text', text: /5000/ })).toBeUndefined()
    expect(toasts.filter(t => t.includes('📖'))).toEqual([])
    await ui.unmount()
  })
