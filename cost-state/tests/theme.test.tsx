import { expect, test } from 'claude-code/testing'
import type { TestBody } from 'claude-code/testing'

import { DICTS, LANGS } from '../hooks/i18n'
import { MASCOT_H, MASCOT_W, mascotFrames } from '../hooks/mascot-art'
import type { Mood } from '../hooks/mascot-art'
import { emojiOf, eyesOf, kindOf, pixels, spriteSvg } from '../hooks/sprites'
import { CYBERPUNK } from '../hooks/cyberpunk'
import { CYBERPUNK_ART, CYBERPUNK_EMOJI } from '../hooks/cyberpunk-art'
import { STAR_WARS } from '../hooks/star-wars'
import { STAR_WARS_ART, STAR_WARS_EMOJI } from '../hooks/star-wars-art'
import { STEAMPUNK } from '../hooks/steampunk'
import { STEAMPUNK_ART, STEAMPUNK_EMOJI } from '../hooks/steampunk-art'
import { asTheme, THEMES, wordsOf } from '../hooks/theme'
import { kept } from './open'

const LAID = [
  { id: 'starwars', words: STAR_WARS, art: STAR_WARS_ART, emoji: STAR_WARS_EMOJI },
  { id: 'cyberpunk', words: CYBERPUNK, art: CYBERPUNK_ART, emoji: CYBERPUNK_EMOJI },
  { id: 'steampunk', words: STEAMPUNK, art: STEAMPUNK_ART, emoji: STEAMPUNK_EMOJI },
] as const

type On = Parameters<TestBody>[1]

const PANE = {
  plugin: 'cost-stats',
  component: 'Pane',
  requestId: 'cost-stats',
  props: { title: 'Spend', isFocused: false, bodyColumns: 80, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} },
} as const

function world(on: On, store: Record<string, unknown> = {}, percent = 10) {
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.panes', () => ({ value: [] }))
  on('ui.status', () => ({ value: undefined }))
  on('ui.toast', () => ({ value: undefined }))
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
    value: { startedAt: 990_000, context: { tokens: 0, window: 200_000, percent }, rateLimits: [], cost: { usd: 0 } },
  }))
  on('session.measure', (_, e) => ({ changed: e.changed }))
  on('agent.list', () => ({ value: [] }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  return store
}

const start = { cwd: '/', surface: 'desktop', isInteractive: true } as const

for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const)
  test(`the control at the bottom puts the guild in each theme and back: ${surface}`, async ($, on) => {
    const store = world(on)
    await $.session.start(start)
    const ui = await $.ui.mount({ ...PANE, surface })
    expect((await ui.find({ type: 'Text', text: /GUILD/ }))?.text).toContain('GUILD')
    await ui.press({ key: 'theme-starwars' })
    expect(store.theme).toBe('starwars')
    expect((await ui.find({ type: 'Text', text: /SQUADRON/ }))?.text).toContain('SQUADRON')
    expect(await ui.find({ type: 'Text', text: /GUILD/ })).toBeUndefined()
    expect((await ui.find({ type: 'Text', text: /youngling/ }))?.text).toContain('youngling')
    await ui.press({ key: 'theme-cyberpunk' })
    expect(store.theme).toBe('cyberpunk')
    expect((await ui.find({ type: 'Text', text: /SYNDICATE/ }))?.text).toContain('SYNDICATE')
    expect((await ui.find({ type: 'Text', text: /rookie/ }))?.text).toContain('rookie')
    await ui.press({ key: 'theme-steampunk' })
    expect(store.theme).toBe('steampunk')
    expect((await ui.find({ type: 'Text', text: /MANUFACTORY/ }))?.text).toContain('MANUFACTORY')
    expect((await ui.find({ type: 'Text', text: /apprentice/ }))?.text).toContain('apprentice')
    await ui.press({ key: 'theme-fantasy' })
    expect(store.theme).toBe('fantasy')
    expect((await ui.find({ type: 'Text', text: /GUILD/ }))?.text).toContain('GUILD')
    await ui.unmount()
  })

test('a theme picked earlier is worn from the start, in the language spoken', async ($, on) => {
  world(on, { theme: 'starwars', lang: 'ru' })
  await $.session.start(start)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: /ЭСКАДРИЛЬЯ/ }))?.text).toBe('ЭСКАДРИЛЬЯ')
  const sprites = (await ui.findAll({ type: 'Svg' })).map(s => String(s.props.source))
  expect(sprites).toContain(spriteSvg('main', 'idle', true, 0, 'starwars'))
  await ui.press({ key: 'lang-en' })
  expect((await ui.find({ type: 'Text', text: /SQUADRON/ }))?.text).toBe('SQUADRON')
  await ui.unmount()
})

test('the alarm speaks of the Force', async ($, on) => {
  world(on, { theme: 'starwars' }, 85)
  await $.session.start(start)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: /The Force is fading/ }))?.text).toBe('The Force is fading: 85%')
  await ui.unmount()
})

test('/spend theme switches the theme; anything else there shows how to use it', async ($, on) => {
  const store = world(on)
  await $.session.start(start)
  const spend = async (args: string) =>
    (await $.command.run({ command: 'spend', args, origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 80 } })).text
  expect(await spend('theme starwars')).toBe('Theme: Star Wars.')
  expect(store.theme).toBe('starwars')
  expect(await spend('theme cyberpunk')).toBe('Theme: Cyberpunk.')
  expect(store.theme).toBe('cyberpunk')
  expect(await spend('theme steampunk')).toBe('Theme: Steampunk.')
  expect(store.theme).toBe('steampunk')
  await spend('theme starwars')
  expect(await spend('theme')).toBe(DICTS.en.theme.usage)
  expect(await spend('theme disco')).toBe(DICTS.en.theme.usage)
  expect(store.theme).toBe('starwars')
  expect(await spend('theme FANTASY')).toBe('Theme: Fantasy.')
  expect(store.theme).toBe('fantasy')
})

test('a theme says hello as it is picked, and the alarms sound in it; silent while sound is off', async ($, on) => {
  const store = world(on, { theme: 'starwars' })
  const sounds: string[] = []
  on('audio.play', (_, e) => (sounds.push(String((e as { clip: { asset?: string } }).clip.asset)), { value: undefined }))
  const spend = (args: string) =>
    $.command.run({ command: 'spend', args, origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 80 } })
  await $.session.start(start)
  await spend('theme fantasy')
  expect(sounds).toEqual([])
  await spend('sound on')
  await spend('theme starwars')
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'theme-cyberpunk' })
  await ui.press({ key: 'theme-steampunk' })
  await ui.unmount()
  expect(store.theme).toBe('steampunk')
  expect(sounds).toEqual(['fantasy', 'starwars', 'cyberpunk', 'steampunk'].map(t => `sounds/${t}/hello.wav`))
  const context = { tokens: 170_000, window: 200_000, percent: 85 }
  await $.session.measure({ context, rateLimits: [], cost: { usd: 0 }, changed: ['context'] })
  expect(sounds.at(-1)).toBe('sounds/steampunk/warn.wav')
})

test('sound left on from a session before starts the next one in silence', async ($, on) => {
  world(on, { theme: 'starwars', fxPrefs: { isSoundOn: true } })
  const sounds: unknown[] = []
  on('audio.play', (_, e) => (sounds.push(e), { value: undefined }))
  await $.session.start(start)
  expect(sounds).toEqual([])
})

test('each theme has every word of the guild, pools alike in length in each language', () => {
  const shape = (v: unknown, at = ''): string[] =>
    v && typeof v === 'object' ? Object.entries(v).flatMap(([k, x]) => shape(x, `${at}.${k}`)) : [`${at}:${typeof v}`]
  for (const [id, words, l] of LAID.flatMap(t => LANGS.map(l => [t.id, t.words, l] as const))) {
    expect(shape(words[l])).toEqual(shape(words.en))
    const d = wordsOf(l, id)
    expect(d.titles.length).toBe(DICTS[l].titles.length)
    expect(d.ranks.length).toBe(DICTS[l].ranks.length)
    // The words that are not the guild's stay the language's own.
    expect(d.fx.compact).toBe(DICTS[l].fx.compact)
    for (const line of [...d.wait, ...d.waitLowMana]) expect(line).toContain('{t}')
    for (const line of [d.fx.toastCtx, d.fx.barCtx, d.fx.bannerCtxWarn, d.fx.bannerCtxCritical]) expect(line).toContain('{n}')
    expect(d.fx.limitBack).toContain('{w}')
  }
  expect(wordsOf('ru', 'fantasy')).toBe(DICTS.ru)
  expect(asTheme('disco')).toBe('fantasy')
})

test('every theme\'s sprite is 16 by 16, each cell in a color of its own', () => {
  const RANK_LETTERS = 'bGPpRr'
  for (const { id, art: arts, emoji } of LAID) for (const [kind, art] of Object.entries(arts)) {
    for (const row of [...art.top, ...(art.body ?? []), ...Object.values(art.over ?? {})]) expect(row.length).toBe(16)
    expect(art.top.length).toBe(5)
    if (art.body) expect(art.body.length).toBe(11)
    for (const ch of RANK_LETTERS) expect(ch in art.palette).toBe(false)
    for (const row of pixels(kind, 5, id)) for (const ch of row) expect(ch === '.' || ch in art.palette || RANK_LETTERS.includes(ch)).toBe(true)
    expect(emoji[kind]).toBeDefined()
  }
  for (const { art } of LAID) expect(Object.keys(art).sort()).toEqual(Object.keys(STAR_WARS_ART).sort())
  // The same kinds as the fantasy ones: no helper is left without a sprite of its own.
  for (const type of ['main', 'Explore', 'Plan', 'general-purpose', 'claude', 'teammate', 'envoy', 'a', 'b', 'c', 'd'])
    for (const theme of THEMES) expect(emojiOf(type, theme).length).toBeGreaterThan(0)
})

test('each theme\'s mascot fits the canvas in every mood', () => {
  for (const { id } of LAID) for (const mood of ['doze', 'cast', 'sweat', 'panic', 'cheer'] as Mood[]) {
    const anim = mascotFrames(mood, 'warn', id)
    expect(anim.frames).not.toEqual(mascotFrames(mood, 'warn').frames)
    for (const f of anim.frames) {
      expect(f.length).toBe(MASCOT_H)
      for (const row of f) {
        expect(row.length).toBe(MASCOT_W)
        expect([...row].every(ch => ch === '.' || ch in anim.palette)).toBe(true)
      }
    }
  }
})

for (const theme of THEMES) test(`every hero has depth, and eyes that sit in its face, in every rank and state: ${theme}`, () => {
  const types = ['main', 'Explore', 'Plan', 'general-purpose', 'claude', 'teammate', 'envoy']
  for (let i = 0; new Set(types.map(kindOf)).size < 10 && i < 200; i++)
    if (!types.some(t => kindOf(t) === kindOf(`helper-${i}`))) types.push(`helper-${i}`)
  const states = ['pending', 'running', 'waiting', 'idle', 'completed', 'failed', 'killed'] as const
  for (const type of types) {
    const { at } = eyesOf(kindOf(type), theme)
    const rows = pixels(kindOf(type), 0, theme)
    for (const [x, y, w, h] of at)
      for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) expect(rows[y + dy]![x + dx]).not.toBe('.')
    for (let tier = 0; tier <= 5; tier++)
      for (const state of states) {
        const svg = spriteSvg(type, state, false, tier, theme)
        // The surface takes a drawing of at most 131072 characters.
        expect(svg.length < 131_072).toBe(true)
        expect(/undefined|NaN/.test(svg)).toBe(false)
        expect(spriteSvg(type, state, false, tier, theme)).toBe(svg)
      }
    // The look alone tells these apart, whatever the marks.
    expect(new Set(states.slice(0, 6).map(st => spriteSvg(type, st, false, 0, theme))).size).toBeGreaterThan(4)
  }
})
