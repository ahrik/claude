import { expect, test } from 'claude-code/testing'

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
    expect((await ui.find({ type: 'Text', text: /^\$0\.350$/ }))?.text).toBe('$0.350')
    expect((await ui.find({ type: 'Text', text: /25%/ }))?.text).toContain('25%')
    expect((await ui.find({ type: 'Text', text: /Bash/ }))?.text).toContain('Bash')
    expect((await ui.find({ type: 'Text', text: /^5м$/ }))?.text).toBe('5м')
    expect((await ui.find({ type: 'Text', text: /ЭКИПАЖ/ }))?.text).toContain('ЭКИПАЖ')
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

  // 20 rows: the crew gets 10, room for its frame, header, one hero more than Claude and the "+N" row.
  // The terminal pins it under a scrolling Box; the desktop floats it over the scrolled tree.
  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface, props: { ...PANE.props, scroll: { offset: 7, bodyRows: 20 } } })
    expect((await ui.find({ type: 'Text', text: /Claude$/ }))?.text).toContain('Claude')
    expect((await ui.find({ type: 'Text', text: /First helper/ }))?.text).toContain('First helper')
    expect(await ui.find({ type: 'Text', text: /Second helper/ })).toBeUndefined()
    expect((await ui.find({ type: 'Text', text: /^\+2 ещё$/ }))?.text).toBe('+2 ещё')
    expect((await ui.find({ type: 'Text', text: /^Сегодня$/ }))?.text).toBe('Сегодня')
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
  expect((await desk.find({ type: 'Text', text: /финишировал/ }))?.text).toContain('финишировал')
  expect((await desk.find({ type: 'Text', text: /🏆 1/ }))?.text).toContain('🏆 1')
  await desk.unmount()

  const term = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(await term.find({ type: 'Svg' })).toBeUndefined()
  expect((await term.find({ type: 'Text', text: /Claude$/ }))?.text).toBe('🧙 Claude')
  expect((await term.find({ type: 'Text', text: /Map the repo/ }))?.text).toBe('🧭 Map the repo')
  await term.unmount()
})
