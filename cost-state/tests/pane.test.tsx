import { expect, test } from 'claude-code/testing'
import type { TestBody } from 'claude-code/testing'

import { DONE, rankIndex, rankMark, WAIT, WAIT_LOW_MANA } from '../hooks/lines'
import { kindOf, spriteSvg } from '../hooks/sprites'

const PANE = {
  plugin: 'cost-stats',
  component: 'Pane',
  requestId: 'cost-stats',
  props: {
    title: 'Расходы',
    isFocused: false,
    bodyColumns: 36,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 40 },
    view: {},
  },
} as const

test('the pane shows cost, context and tool counts on every surface', async ($, on) => {
  const store: Record<string, unknown> = {}
  let usd = 0.1
  on('command.register', () => ({ value: { command: 'spend' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.status', () => ({ value: undefined }))
  on('clock.now', () => ({ value: 1_000_000 }))
  on('clock.every', () => ({ value: undefined }))
  on('store.get', (_, e) => ({ value: store[(e as { key: string }).key] }))
  on('store.set', (_, e) => {
    const { key, value } = e as { key: string; value: unknown }
    store[key] = value
    return { value: undefined }
  })
  on('session.usage', () => ({
    value: {
      startedAt: 1_000_000 - 5 * 60_000,
      context: { tokens: 50_000, window: 200_000, percent: 25 },
      rateLimits: [{ kind: 'five_hour', percentUsed: 40 }],
      cost: { usd },
    },
  }))
  on('agent.list', () => ({
    value: [
      {
        id: 'a1', description: 'Find auth code', type: 'Explore', status: 'running',
        kind: 'local_agent', taskStatus: 'running', label: 'Searching', startTime: 990_000,
        cwd: '/', tokenCount: 1000, tokenSamples: [], contextWindowSize: 200_000, hasRow: true,
      },
    ],
  }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('tool.call', () => ({ result: {} }))
  on('session.measure', (_, e) => ({ changed: e.changed }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.tool.call({ tool: 'Bash', command: 'ls' })
  await $.tool.call({ tool: 'Bash', command: 'pwd' })
  usd = 0.35
  await $.session.measure({
    context: { tokens: 50_000, window: 200_000, percent: 25 },
    rateLimits: [{ kind: 'five_hour', percentUsed: 40 }],
    cost: { usd },
    changed: ['cost'],
  })

  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    expect((await ui.find({ type: 'Text', text: /^\$0\.35$/ }))?.text).toBe('$0.35')
    expect((await ui.find({ type: 'Text', text: /25%/ }))?.text).toContain('25%')
    expect((await ui.find({ type: 'Text', text: /Bash/ }))?.text).toContain('Bash')
    expect((await ui.find({ type: 'Text', text: /^5м$/ }))?.text).toBe('5м')
    expect((await ui.find({ type: 'Text', text: /ГИЛЬДИЯ/ }))?.text).toContain('ГИЛЬДИЯ')
    expect((await ui.find({ type: 'Text', text: /Claude$/ }))?.text).toContain('Claude')
    expect((await ui.find({ type: 'Text', text: /Find auth code/ }))?.text).toContain('Find auth code')
    await ui.unmount()
  }
  // Only the new spend since the session began counts toward the totals.
  expect(Math.round((store.all as { usd: number }).usd * 1000)).toBe(250)
  expect((store.all as { toolCalls: number }).toolCalls).toBe(2)
  expect((store.all as { sessions: number }).sessions).toBe(1)
})

test('the band above the prompt shows the cost and toggles the pane', async ($, on) => {
  const opened: string[] = []
  const closed: string[] = []
  let isUp = true
  const store: Record<string, unknown> = {}
  on('ui.open', (_, e) => (opened.push((e as { id: string }).id), (isUp = true), { value: { isPlaced: true } }))
  on('ui.close', (_, e) => (closed.push((e as { id: string }).id), (isUp = false), { value: undefined }))
  on('ui.panes', () => ({ value: isUp ? [{ id: 'cost-stats', title: 'Расходы', isShown: true, isFocused: false, isPlaced: true }] : [] }))
  on('store.get', (_, e) => ({ value: store[(e as { key: string }).key] }))
  on('store.set', (_, e) => {
    const { key, value } = e as { key: string; value: unknown }
    store[key] = value
    return { value: undefined }
  })

  const ui = await $.ui.mount({
    plugin: 'cost-stats',
    component: 'AbovePrompt',
    requestId: 'cost-stats',
    surface: 'desktop',
    props: {
      hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 4, bodyColumns: 80,
      scroll: { offset: 0, bodyRows: 4 }, view: {},
    },
  })
  expect((await ui.find({ type: 'Text', text: /💰/ }))?.text).toContain('Скрыть')
  await ui.press({ key: 'toggle' })
  expect(closed).toEqual(['cost-stats'])
  expect(store.isPaneWanted).toBe(false)
  expect((await ui.find({ type: 'Text', text: /💰/ }))?.text).toContain('Показать')
  await ui.press({ key: 'toggle' })
  expect(opened).toEqual(['cost-stats'])
  expect(store.isPaneWanted).toBe(true)
  await ui.unmount()
})

test('the pane lists the skills used, this session and in all', async ($, on) => {
  const store: Record<string, unknown> = { skills: { 'code-review': 4 } }
  on('store.get', (_, e) => ({ value: store[(e as { key: string }).key] }))
  on('store.set', (_, e) => {
    const { key, value } = e as { key: string; value: unknown }
    store[key] = value
    return { value: undefined }
  })
  on('skill.prompt', () => ({ text: 'prompt' }))
  const ask = { text: 'x', frontmatter: {}, source: 'userSettings' } as const
  await $.skill.prompt({ ...ask, skill: 'code-review' })
  await $.skill.prompt({ ...ask, skill: 'plugin-authoring' })
  await $.skill.prompt({ ...ask, skill: 'plugin-authoring' })

  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: /^Скиллы$/ }))?.text).toBe('Скиллы')
  expect((await ui.find({ type: 'Text', text: /plugin-authoring/ }))?.text).toContain('plugin-authoring')
  expect((await ui.find({ type: 'Text', text: /^2 \/ 2$/ }))?.text).toBe('2 / 2')
  expect((await ui.find({ type: 'Text', text: /^1 \/ 5$/ }))?.text).toBe('1 / 5')
  await ui.unmount()
})

test('in a short pane the pinned crew keeps to half its rows, on the terminal and the desktop', async ($, on) => {
  const agent = (id: string, description: string) => ({
    id, description, type: 'Explore', status: 'running' as const, kind: 'local_agent' as const, taskStatus: 'running' as const,
    label: description, startTime: 990_000, cwd: '/', tokenCount: 1000, tokenSamples: [],
    contextWindowSize: 200_000, hasRow: true,
  })
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.status', () => ({ value: undefined }))
  on('clock.now', () => ({ value: 1_000_000 }))
  on('clock.every', () => ({ value: undefined }))
  on('store.get', () => ({ value: undefined }))
  on('store.set', () => ({ value: undefined }))
  on('command.register', () => ({ value: { command: 'spend' } }))
  on('session.usage', () => ({ value: { startedAt: 990_000, context: { tokens: 0, window: 200_000, percent: 0 }, rateLimits: [], cost: { usd: 0 } } }))
  on('agent.list', () => ({ value: [agent('a1', 'First helper'), agent('a2', 'Second helper'), agent('a3', 'Third helper')] }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  // 20 rows: the guild gets 10, room for its frame, header, one hero more than Claude and the "+N" row.
  // The terminal pins it under a scrolling Box; the desktop floats it over the scrolled tree.
  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface, props: { ...PANE.props, scroll: { offset: 7, bodyRows: 20 } } })
    expect((await ui.find({ type: 'Text', text: /Claude$/ }))?.text).toContain('Claude')
    expect((await ui.find({ type: 'Text', text: /First helper/ }))?.text).toContain('First helper')
    expect(await ui.find({ type: 'Text', text: /Second helper/ })).toBeUndefined()
    expect((await ui.find({ type: 'Text', text: /^\+2 в резерве$/ }))?.text).toBe('+2 в резерве')
    expect((await ui.find({ type: 'Text', text: /^Сегодня$/ }))?.text).toBe('Сегодня')
    if (surface === 'desktop') {
      // The floating crew is filled opaque, or the stats scrolled under it show through.
      const floating = (await ui.findAll({ type: 'Box' })).filter(b => b.props.position === 'absolute')
      expect(floating).toHaveLength(1)
      expect(floating[0]!.props.backgroundColor).toBe('inverseText')
    }
    await ui.unmount()
  }
})

test('the crew wears pixel sprites off the terminal and emoji on it', async ($, on) => {
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.status', () => ({ value: undefined }))
  on('clock.now', () => ({ value: 1_000_000 }))
  on('clock.every', () => ({ value: undefined }))
  on('store.get', () => ({ value: undefined }))
  on('store.set', () => ({ value: undefined }))
  on('command.register', () => ({ value: { command: 'spend' } }))
  on('session.usage', () => ({ value: { startedAt: 990_000, context: { tokens: 0, window: 200_000, percent: 0 }, rateLimits: [], cost: { usd: 0 } } }))
  on('agent.list', () => ({
    value: [
      {
        id: 'a1', description: 'Map the repo', type: 'Plan', status: 'completed', kind: 'local_agent',
        taskStatus: 'completed', label: 'Done', startTime: 990_000, cwd: '/', tokenCount: 1000,
        tokenSamples: [], contextWindowSize: 200_000, hasRow: true,
      },
    ],
  }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  const desk = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const sprites = await desk.findAll({ type: 'Svg' })
  expect(sprites).toHaveLength(2)
  expect(JSON.stringify(sprites[0])).toContain('Claude')
  expect(JSON.stringify(sprites[0])).toContain('<rect')
  // A Plan agent wears the navigator, and a navigator back from its quest says so its own way.
  expect((await desk.find({ type: 'Text', text: new RegExp(DONE.navigator!) }))?.text).toBe(DONE.navigator)
  expect((await desk.find({ type: 'Text', text: /🏆 1/ }))?.text).toContain('🏆 1')
  await desk.unmount()

  const term = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(await term.find({ type: 'Svg' })).toBeUndefined()
  expect((await term.find({ type: 'Text', text: /Claude$/ }))?.text).toBe('🧙 Claude')
  expect((await term.find({ type: 'Text', text: /Map the repo/ }))?.text).toBe('🧭 Map the repo')
  await term.unmount()
})

// ---------- the guild's lines ----------

type On = Parameters<TestBody>[1]

/**
 * A quiet session with no agents: the spend and the context come from `usage`; a tool answers
 * with `answer`'s text where it gives one, else with nothing.
 */
function guild(
  on: On,
  usage: () => { usd: number; percent: number },
  answer?: (call: Record<string, unknown>) => string | undefined,
) {
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.status', () => ({ value: undefined }))
  on('clock.now', () => ({ value: 1_000_000 }))
  on('clock.every', () => ({ value: undefined }))
  on('store.get', () => ({ value: undefined }))
  on('store.set', () => ({ value: undefined }))
  on('command.register', () => ({ value: { command: 'spend' } }))
  on('session.usage', () => {
    const { usd, percent } = usage()
    return { value: { startedAt: 990_000, context: { tokens: 0, window: 200_000, percent }, rateLimits: [], cost: { usd } } }
  })
  on('session.measure', (_, e) => ({ changed: e.changed }))
  on('agent.list', () => ({ value: [] }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('tool.call', (_, e) => {
    const text = answer?.(e as unknown as Record<string, unknown>)
    return { result: text === undefined ? {} : [{ type: 'text', text }] }
  })
  on('session.append', (_, e, next) => next(e))
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('turn.complete', () => ({ text: '' }))
}

const WIDE = { ...PANE, surface: 'desktop', props: { ...PANE.props, bodyColumns: 80 } } as const
const turn = { answer: '', durationMs: 1000, isAborted: false, turnId: 't', reason: 'answer' } as const
const ask = (text: string) => ({ text, wait: false, origin: { kind: 'composer' } }) as const

test('Claude names the person by the spend, and a higher title is announced once', async ($, on) => {
  let usd = 0.5
  guild(on, () => ({ usd, percent: 10 }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  let ui = await $.ui.mount(WIDE)
  const first = (await ui.find({ type: 'Text', text: /сударь/ }))?.text
  expect(WAIT.map(line => line.replace('{t}', 'сударь'))).toContain(first)
  await ui.unmount()
  // The same wait keeps the same line, however often the pane redraws.
  ui = await $.ui.mount(WIDE)
  expect((await ui.find({ type: 'Text', text: /сударь/ }))?.text).toBe(first)
  await ui.unmount()

  await $.prompt.submit(ask('go'))
  usd = 7
  await $.turn.complete(turn)
  ui = await $.ui.mount(WIDE)
  expect((await ui.find({ type: 'Text', text: /графское/ }))?.text).toBe('🎺 Вы возведены в графское достоинство!')
  await ui.unmount()

  await $.prompt.submit(ask('again'))
  await $.turn.complete(turn)
  ui = await $.ui.mount(WIDE)
  expect(await ui.find({ type: 'Text', text: /графское/ })).toBeUndefined()
  expect(WAIT.map(line => line.replace('{t}', 'граф'))).toContain((await ui.find({ type: 'Text', text: /граф/ }))?.text)
  await ui.unmount()
})

test("a hero's rank grows with its actions, and its sprite with it", async ($, on) => {
  guild(on, () => ({ usd: 0, percent: 10 }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const term = await $.ui.mount({ ...WIDE, surface: 'terminal' })
  expect((await term.find({ type: 'Text', text: /новобранец/ }))?.text).toBe('· новобранец')
  await term.unmount()

  /** Claude's sprite as the desktop pane draws it now. */
  const look = async () => {
    const ui = await $.ui.mount(WIDE)
    const source = (await ui.findAll({ type: 'Svg' }))[0]?.props.source
    await ui.unmount()
    return source
  }
  const recruit = await look()
  expect(recruit).toContain('<rect')

  for (let i = 0; i < 12; i++) await $.tool.call({ tool: 'Bash', command: 'ls' })
  const desk = await $.ui.mount(WIDE)
  expect((await desk.find({ type: 'Text', text: /оруженосец/ }))?.text).toBe('· оруженосец')
  await desk.unmount()
  // A new rank dresses the hero anew; another action within the same rank changes nothing.
  const squire = await look()
  expect(squire).not.toBe(recruit)
  await $.tool.call({ tool: 'Bash', command: 'ls' })
  expect(await look()).toBe(squire)
})

test('each rank gives every hero a look of its own, and one rank always the same look', async () => {
  // The six types the guild knows, then unknown ones until every spare sprite is worn too.
  const types = ['main', 'Explore', 'Plan', 'general-purpose', 'claude', 'teammate']
  for (let i = 0; new Set(types.map(kindOf)).size < 10 && i < 200; i++) {
    const type = `helper-${i}`
    if (!types.some(t => kindOf(t) === kindOf(type))) types.push(type)
  }
  expect(new Set(types.map(kindOf)).size).toBe(10)

  const firstOfEach = [0, 10, 30, 75, 150, 300]
  const lastOfEach = [9, 29, 74, 149, 299, 10_000]
  for (const type of types) {
    const isMain = type === 'main'
    for (const status of ['idle', 'running', 'failed'] as const) {
      const looks = firstOfEach.map(n => spriteSvg(type, status, isMain, rankIndex(n)))
      expect(new Set(looks).size).toBe(firstOfEach.length)
      lastOfEach.forEach((n, i) => expect(spriteSvg(type, status, isMain, rankIndex(n))).toBe(looks[i]))
    }
  }
  // No sprite in the terminal: a master and a legend carry a mark there instead.
  expect([0, 75, 150, 300].map(rankMark)).toEqual(['', '', '✦', '👑'])
})

test('with the context near full, Claude speaks of its mana', async ($, on) => {
  guild(on, () => ({ usd: 2, percent: 85 }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount(WIDE)
  const line = (await ui.find({ type: 'Text', text: /барон/ }))?.text
  expect(WAIT_LOW_MANA.map(l => l.replace('{t}', 'барон'))).toContain(line)
  await ui.unmount()
})

test('a session started from this one joins the guild as an envoy, comes back and goes out again', async ($, on) => {
  const START = 'mcp__ccd_session__start_session'
  guild(on, () => ({ usd: 0, percent: 10 }), call =>
    call.tool !== START
      ? undefined
      : call.proposal_id
        ? 'Started session "Облик по рангу" (session_id: local_e1, name: rank-look). It runs on its own; you get a note here when its turn ends.'
        : 'The user chose "New session" (task_id: task_1). Write its brief now: call start_session once more with proposal_id.',
  )
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  /** The guild's text as the desktop pane draws it now. */
  const guildText = async () => {
    const ui = await $.ui.mount(WIDE)
    const texts = (await ui.findAll({ type: 'Text' })).map(t => t.text).join(' | ')
    const sprites = (await ui.findAll({ type: 'Svg' })).length
    await ui.unmount()
    return { texts, sprites }
  }

  // An offer the person has yet to take starts no one.
  await $.prompt.submit(ask('go'))
  await $.tool.call({ tool: START, initiation: 'offer', title: 'Облик по рангу' })
  await $.turn.complete(turn)
  expect((await guildText()).sprites).toBe(1)

  await $.prompt.submit(ask('start it'))
  await $.tool.call({ tool: START, proposal_id: 'task_1', prompt: 'do it' })
  await $.turn.complete(turn)
  let g = await guildText()
  expect(g.sprites).toBe(2)
  expect(g.texts).toContain('Облик по рангу')
  expect(g.texts).toContain('· гонец')
  expect(g.texts).toContain('⚔ 1 на задании')

  const note = 'The session "Облик по рангу" you started (local_e1) finished a turn. It reported: "done".'
  const row = (text: string) => ({ type: 'user' as const, role: 'user' as const, content: [{ type: 'text' as const, text }] })
  // A quote of the app's note, read back from a tool, brings no one back.
  await $.session.append({ message: row(note), door: 'tool-result', origin: { kind: 'tool', tool: 'Bash' }, uuid: 'r1' })
  await $.turn.complete(turn)
  expect((await guildText()).texts).toContain('⚔ 1 на задании')
  // The app's own note that it ended a turn brings it back.
  await $.session.append({ message: row(note), door: 'delivery', origin: { kind: 'task-notification' }, uuid: 'r2' })
  await $.turn.complete(turn)
  g = await guildText()
  expect(g.texts).toContain('🏆 1')
  expect(g.texts).not.toContain('на задании')

  await $.prompt.submit(ask('one more thing'))
  await $.tool.call({ tool: 'SendMessage', to: 'local_e1', message: 'и ещё' })
  await $.turn.complete(turn)
  g = await guildText()
  expect(g.texts).toContain('⚔ 1 на задании')
})
