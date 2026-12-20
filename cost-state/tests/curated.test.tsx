import { expect, test } from 'claude-code/testing'
import { mock } from 'claude-code/testing'
import type { TestBody } from 'claude-code/testing'

import { CURATED, isInstalled, marketplaceArgv, ratingText, sortedPacks, STARS_AS_OF, usesOf } from '../hooks/curated'
import type { Here } from '../hooks/curated'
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
    scroll: { offset: 0, bodyRows: 200 },
    view: {},
  },
} as const

const EN = DICTS.en.skills.curated
const FIND = DICTS.en.skills.find
const HOME = '/home/me'
const PROJECT = '/proj'
const PLUGINS = `${HOME}/.claude/plugins`

type Run = { exitCode: number; stdout: string; stderr?: string }

const ok = (command: string): Run => ({ exitCode: 0, stdout: `${JSON.stringify({ command, outcome: 'ok' })}\n` })

/**
 * A project with ponytail installed for the person, the official marketplace and Trail of Bits
 * known, and runs of superpowers' skills in earlier sessions. What the card runs and toasts is
 * recorded; `run` answers each command line.
 */
function world(on: On, opts: { lang?: string; run?: (argv: readonly string[]) => Run } = {}) {
  mock.clock(on, { now: 1_000_000 })
  const store: Record<string, unknown> = { skills: { 'superpowers:brainstorming': 3, 'superpowers:writing-plans': 2, 'other:x': 9 } }
  if (opts.lang) store.lang = opts.lang
  on('store.get', (_, e) => ({ value: kept(store, (e as { key: string }).key) }))
  on('store.set', (_, e) => {
    const { key, value } = e as { key: string; value: unknown }
    store[key] = value
    return { value: undefined }
  })
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.panes', () => ({ value: [] }))
  on('ui.status', () => ({ value: undefined }))
  on('command.register', () => ({ value: { command: 'spend' } }))
  on('agent.list', () => ({ value: [] }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.measure', (_, e) => ({ changed: e.changed }))
  on('session.cwd', () => ({ value: PROJECT }))
  on('session.root', () => ({ value: PROJECT }))
  on('http.fetch', () => {
    throw new Error('offline')
  })
  on('env.get', (_, e) => ({ value: (e as { name: string }).name === 'HOME' ? HOME : undefined }))
  on('session.usage', () => ({ value: { startedAt: 990_000, rateLimits: [], cost: { usd: 0.1 } } as never }))
  on('command.list', () => ({ value: [] }))
  on('settings.read', () => ({ value: {} }))
  on('fs.list', () => ({ value: [] }))
  on('fs.stat', (_, e) => {
    throw new Error(`$.fs.stat: ${(e as { path: string }).path} failed: ENOENT`)
  })

  const files: Record<string, string> = {
    [`${PLUGINS}/installed_plugins.json`]: JSON.stringify({
      version: 2,
      plugins: { 'ponytail@ponytail': [{ scope: 'user' }], 'gsd-core@gsd-core': [{ scope: 'project', projectPath: '/elsewhere' }] },
    }),
    [`${PLUGINS}/known_marketplaces.json`]: JSON.stringify({
      'claude-plugins-official': { source: { source: 'github', repo: 'anthropics/claude-plugins-official' } },
      ponytail: { source: { source: 'github', repo: 'DietrichGebert/ponytail' } },
      trailofbits: { source: { source: 'github', repo: 'trailofbits/skills' } },
    }),
  }
  on('fs.read', (_, e) => {
    const path = (e as { path: string }).path
    const text = files[path]
    if (text === undefined) throw new Error(`$.fs.read: ${path} failed: ENOENT`)
    return { value: text }
  })

  const runs: (readonly string[])[] = []
  on('process.run', (_, e) => {
    const argv = (e as { argv: readonly string[] }).argv
    runs.push(argv)
    const r = opts.run?.(argv) ?? ok(argv[2] === 'marketplace' ? 'marketplace add' : 'install')
    return { value: { stderr: '', isStdoutTruncated: false, isStderrTruncated: false, ...r } }
  })
  const commands: string[] = []
  on('command.run', (_, e) => (commands.push(e.command), { text: '' }))
  const toasts: string[] = []
  on('ui.toast', (_, e) => (toasts.push(String((e as { text?: string }).text)), { value: undefined }))
  return { runs, commands, toasts }
}

async function open($: Parameters<TestBody>[0]) {
  await $.session.start({ cwd: PROJECT, surface: 'desktop', isInteractive: true })
  return $.ui.mount(PANE)
}

type Mounted = Awaited<ReturnType<typeof open>>
const texts = async (ui: Mounted) => (await ui.findAll({ type: 'Text' })).map(t => t.text)

const pack = (id: string) => CURATED.find(p => p.id === id)!

test('the packs come best first, each rated, with its stars, how often and words in every language', () => {
  const sorted = sortedPacks()
  expect(sorted.map(p => p.id).slice(0, 3)).toEqual(['mattpocock', 'superpowers', 'ponytail'])
  for (let i = 1; i < sorted.length; i++) {
    const [a, b] = [sorted[i - 1]!, sorted[i]!]
    expect(a.rating > b.rating || (a.rating === b.rating && a.stars >= b.stars)).toBe(true)
  }
  expect(new Set(CURATED.map(p => p.id)).size).toBe(CURATED.length)
  for (const p of CURATED) {
    expect(p.rating >= 1 && p.rating <= 5).toBe(true)
    expect(p.repo).toMatch(/^[\w.-]+\/[\w.-]+$/)
    for (const lang of LANGS) {
      expect(DICTS[lang].skills.curated.packs[p.id].length).toBeGreaterThan(0)
      expect(DICTS[lang].skills.curated.freq[p.freq].length).toBeGreaterThan(0)
    }
  }
  // The four the person named are all there.
  for (const id of ['superpowers', 'mattpocock', 'ponytail', 'aiFactory']) expect(CURATED.some(p => p.id === id)).toBe(true)
  expect(ratingText(5)).toBe('★5')
  expect(ratingText(4.5)).toBe('★4.5')
  expect(STARS_AS_OF).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  expect(marketplaceArgv('a/b')).toEqual(['claude', 'plugin', 'marketplace', 'add', 'a/b', '--scope', 'local', '--json'])
})

test("a pack is had by its plugin, its marketplace or its skills; its runs count its skills'", () => {
  const here: Here = { plugins: new Set(['ponytail@ponytail', 'differential-review@trailofbits']), marketplaces: new Set(['trailofbits']) }
  expect(isInstalled(pack('ponytail'), here, [])).toBe(true)
  expect(isInstalled(pack('superpowers'), here, [])).toBe(false)
  expect(isInstalled(pack('superpowers'), here, [{ name: 'superpowers:brainstorming' }])).toBe(true)
  expect(isInstalled(pack('aiFactory'), here, [{ name: 'aif-plan' }])).toBe(true)
  expect(isInstalled(pack('aiFactory'), here, [{ name: 'aifoo' }])).toBe(false)
  expect(isInstalled(pack('trailOfBits'), here, [])).toBe(true)
  expect(isInstalled(pack('wshobson'), here, [])).toBe(false)

  const session = { 'superpowers:brainstorming': { n: 2, total: 5 }, 'differential-review:review': { n: 1, total: 4 } }
  const allTime = { 'superpowers:brainstorming': 5, 'superpowers:tdd': 1, 'differential-review:review': 4, 'aif-plan': 7 }
  expect(usesOf(pack('superpowers'), here, session, allTime)).toEqual({ n: 2, total: 6 })
  // A marketplace's runs are those of its plugins the project has.
  expect(usesOf(pack('trailOfBits'), here, session, allTime)).toEqual({ n: 1, total: 4 })
  expect(usesOf(pack('aiFactory'), here, session, allTime)).toEqual({ n: 0, total: 7 })
})

test('the group lists every pack with its rating and stars; what the project has is ticked', async ($, on) => {
  world(on)
  const ui = await open($)
  await ui.redraw()
  const t = await texts(ui)
  expect(t).toContain(EN.group)
  expect(t).toContain(EN.legend.replace('{d}', STARS_AS_OF.split('-').reverse().join('.')))
  expect(t).toContain('★4.5')
  expect(t).toContain('340.2k')
  expect(t.some(x => x.startsWith(`${EN.freq.daily} · ${EN.packs.ponytail}`))).toBe(true)
  // Ponytail is installed for the person and Trail of Bits' marketplace is known: no +.
  expect(await ui.find({ type: 'Button', key: 'curated-install-ponytail' })).toBeUndefined()
  expect(await ui.find({ type: 'Button', key: 'curated-install-trailOfBits' })).toBeUndefined()
  // Installed for another project only: + stays.
  expect(await ui.find({ type: 'Button', key: 'curated-install-gsd' })).toBeDefined()
  expect(await ui.find({ type: 'Button', key: 'curated-install-superpowers' })).toBeDefined()
  // Superpowers ran 5 times before; none this session.
  expect(t).toContain('0 / 5')
  const links = (await ui.findAll({ type: 'Link' })).map(l => String(l.props.href))
  expect(links).toContain('https://github.com/obra/superpowers')
  expect(links).toContain('https://skills.sh')
  await ui.unmount()
})

test('+ adds an unknown marketplace, then installs the plugin for this project alone', async ($, on) => {
  const w = world(on)
  const ui = await open($)
  await ui.press({ key: 'curated-install-uiUxProMax' })
  await ui.redraw()
  expect(w.runs).toEqual([
    ['claude', 'plugin', 'marketplace', 'add', 'nextlevelbuilder/ui-ux-pro-max-skill', '--scope', 'local', '--json'],
    ['claude', 'plugin', 'install', 'ui-ux-pro-max@ui-ux-pro-max-skill', '--scope', 'local', '--json'],
  ])
  expect(w.toasts).toContain(FIND.installedToast.replace('{s}', 'UI/UX Pro Max'))
  expect(await ui.find({ type: 'Button', key: 'curated-install-uiUxProMax' })).toBeUndefined()
  await ui.press({ key: 'curated-reload' })
  await ui.redraw()
  expect(w.commands).toContain('reload-plugins')
  expect(await ui.find({ type: 'Button', key: 'curated-reload' })).toBeUndefined()
  await ui.unmount()
})

test('a known marketplace is not added again', async ($, on) => {
  const w = world(on)
  const ui = await open($)
  await ui.press({ key: 'curated-install-superpowers' })
  expect(w.runs).toEqual([['claude', 'plugin', 'install', 'superpowers@claude-plugins-official', '--scope', 'local', '--json']])
  await ui.unmount()
})

test('a pack of many plugins only adds its marketplace, for 🔍 to pick from', async ($, on) => {
  const w = world(on)
  const ui = await open($)
  await ui.press({ key: 'curated-install-wshobson' })
  await ui.redraw()
  expect(w.runs).toEqual([['claude', 'plugin', 'marketplace', 'add', 'wshobson/agents', '--scope', 'local', '--json']])
  expect(w.toasts).toContain(EN.added.replace('{s}', 'wshobson/agents'))
  expect(await ui.find({ type: 'Button', key: 'curated-reload' })).toBeUndefined()
  await ui.unmount()
})

test('a pack that is not a plugin runs nothing: its command shows for a terminal', async ($, on) => {
  const w = world(on)
  const ui = await open($)
  await ui.press({ key: 'curated-install-aiFactory' })
  await ui.redraw()
  const command = 'npm install -g ai-factory && ai-factory init'
  expect(w.runs).toEqual([])
  expect(w.toasts).toContain(EN.runInTerminal.replace('{c}', command))
  expect(await texts(ui)).toContain(`$ ${command}`)
  await ui.unmount()
})

test('a marketplace that cannot be added says why, and nothing is installed', async ($, on) => {
  const w = world(on, {
    run: argv => (argv[2] === 'marketplace' ? { exitCode: 1, stdout: '', stderr: 'repository not found' } : ok('install')),
  })
  const ui = await open($)
  await ui.press({ key: 'curated-install-gsd' })
  await ui.redraw()
  expect(w.runs.length).toBe(1)
  expect(w.toasts).toContain(EN.addFailed.replace('{s}', 'open-gsd/gsd-core').replace('{e}', 'repository not found'))
  expect(await ui.find({ type: 'Button', key: 'curated-install-gsd' })).toBeDefined()
  await ui.unmount()
})

test('a plugin that wants a yes is left to the person', async ($, on) => {
  const w = world(on, {
    run: () => ({ exitCode: 1, stdout: `${JSON.stringify({ command: 'install', outcome: 'failed', shownCommand: { sha256: 'abc', argv: ['npx', 'x'] } })}\n` }),
  })
  const ui = await open($)
  await ui.press({ key: 'curated-install-mattpocock' })
  expect(w.toasts).toContain(FIND.needsTerminal.replace('{c}', 'claude plugin install mattpocock-skills@claude-plugins-official --scope local'))
  expect(w.runs[0]).not.toContain('-y')
  await ui.unmount()
})

test('in Russian the group speaks Russian', async ($, on) => {
  world(on, { lang: 'ru' })
  const ui = await open($)
  await ui.redraw()
  const ru = DICTS.ru.skills.curated
  const t = await texts(ui)
  expect(t).toContain(ru.group)
  expect(t.some(x => x.startsWith(`${ru.freq.task} · ${ru.packs.mattpocock}`))).toBe(true)
  await ui.unmount()
})
