import { expect, mock, test } from 'claude-code/testing'
import type { TestBody } from 'claude-code/testing'

import { answerOf, FINDER_MODEL, installArgv, installReportOf, MAX_PICKS, picksOf } from '../hooks/finder'
import { DICTS } from '../hooks/i18n'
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
    scroll: { offset: 0, bodyRows: 160 },
    view: {},
  },
} as const

const EN = DICTS.en.skills.find
const HOME = '/home/me'
const PROJECT = '/proj'
const PLUGINS = `${HOME}/.claude/plugins`

type Entry = { name: string; kind: 'file' | 'dir' }
const file = (name: string): Entry => ({ name, kind: 'file' })
const dir = (name: string): Entry => ({ name, kind: 'dir' })

const usage = { input_tokens: 9000, output_tokens: 120, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 }

type Model = { text?: string; fail?: { reason: 'api-error'; status: number; error: 'overloaded' } }
type Run = { exitCode: number; stdout: string; stderr?: string }

/**
 * A project with a package.json, a Dockerfile and a src folder, two known marketplaces, a plugin
 * already installed for the project, and a model and a CLI whose answers a test sets. What the
 * card lists, asks, runs and toasts is recorded.
 */
function world(on: On, opts: { lang?: string; model?: Model; run?: Run; marketplaces?: boolean } = {}) {
  mock.clock(on, { now: 1_000_000 })
  const store: Record<string, unknown> = opts.lang ? { lang: opts.lang } : {}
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
  on('settings.read', (_, e) => ({
    value: (e as { source?: string }).source ? {} : { enabledPlugins: { 'docker-helper@extra': false, 'enabled@official': true } },
  }))

  const dirs: Record<string, Entry[]> = {
    '.': [file('package.json'), file('Dockerfile'), file('README.md'), dir('src'), dir('node_modules'), dir('.git'), dir('.github')],
    src: [file('index.ts'), file('app.tsx'), file('db.ts')],
    '.github': [dir('workflows')],
    node_modules: [dir('react')],
    '.git': [file('HEAD')],
    [`${HOME}/.claude/skills`]: [],
    '.claude/skills': [],
  }
  const official = {
    name: 'official',
    plugins: [
      { name: 'react-kit', category: 'development', description: 'React components and hooks, done well.' },
      { name: 'prisma', category: 'database', description: 'Prisma schema, migrations and queries.' },
      { name: 'figma', category: 'design', description: 'Figma designs into code.' },
      { name: 'already', category: 'development', description: 'Installed for this project already.' },
      { name: 'enabled', category: 'development', description: 'Turned on in the settings already.' },
    ],
  }
  const extra = { name: 'extra', plugins: [{ name: 'docker-helper', description: 'Dockerfiles and compose files.' }, { description: 'no name' }] }
  const files: Record<string, string> = {
    'package.json': JSON.stringify({
      name: 'shop',
      scripts: { build: 'tsc' },
      dependencies: { react: '^19.0.0', '@prisma/client': '^6.0.0' },
      devDependencies: { typescript: '^5.0.0' },
    }),
    [`${PLUGINS}/installed_plugins.json`]: JSON.stringify({
      version: 2,
      plugins: {
        'already@official': [{ scope: 'project', projectPath: `${PROJECT}/` }],
        'figma@official': [{ scope: 'project', projectPath: '/elsewhere' }],
      },
    }),
  }
  if (opts.marketplaces !== false) {
    files[`${PLUGINS}/known_marketplaces.json`] = JSON.stringify({
      official: { source: { source: 'github', repo: 'x/official' }, installLocation: `${PLUGINS}/marketplaces/official` },
      extra: { source: { source: 'github', repo: 'x/extra' } },
    })
    files[`${PLUGINS}/marketplaces/official/.claude-plugin/marketplace.json`] = JSON.stringify(official)
    files[`${PLUGINS}/marketplaces/extra/.claude-plugin/marketplace.json`] = JSON.stringify(extra)
  }

  // $.fs hands the hooks absolute paths: the project's are read relative to it.
  const rel = (path: string) => {
    if (path.startsWith(HOME)) return path
    const p = path.startsWith(PROJECT) ? path.slice(PROJECT.length) : path
    const r = p.replace(/^\/+/, '').replace(/^\.\//, '').replace(/\/+$/, '')
    return r === '' ? '.' : r
  }
  const listed: string[] = []
  on('fs.list', (_, e) => {
    const path = rel((e as { path: string }).path)
    listed.push(path)
    const entries = dirs[path]
    if (!entries) throw new Error(`$.fs.list: ${path} failed: ENOENT`)
    return { value: entries.map(x => ({ ...x, size: 10, mtimeMs: 0, isLink: false })) }
  })
  on('fs.stat', (_, e) => {
    throw new Error(`$.fs.stat: ${(e as { path: string }).path} failed: ENOENT`)
  })
  on('fs.read', (_, e) => {
    const path = rel((e as { path: string }).path)
    const text = files[path]
    if (text === undefined) throw new Error(`$.fs.read: ${path} failed: ENOENT`)
    return { value: text }
  })

  const asked: { model: string; system?: string; prompt: string; promptBlocks?: readonly { text: string; cache?: true }[]; schema?: unknown }[] = []
  const model = opts.model ?? {
    text: JSON.stringify({
      stack: ['TypeScript', 'React', 'Prisma', 'Docker'],
      picks: [
        { id: 'react-kit@official', why: 'The project is built on React.' },
        { id: 'made-up@official', why: 'Not in any catalog.' },
        { id: 'already@official', why: 'Installed already.' },
        { id: 'docker-helper@extra', why: 'There is a Dockerfile.' },
        { id: 'react-kit@official', why: 'Twice.' },
      ],
    }),
  }
  on('model.complete', (_, e) => {
    asked.push(e as never)
    if (model.fail) return { value: { isAnswered: false, ...model.fail, usage } }
    return { value: { isAnswered: true, text: model.text ?? '', usage, isSchemaApplied: true } }
  })

  const runs: (readonly string[])[] = []
  const run = opts.run ?? {
    exitCode: 0,
    stdout: `${JSON.stringify({ command: 'install', outcome: 'ok', plugin: 'react-kit@official', scope: 'local' })}\n✔ Installed\n`,
  }
  on('process.run', (_, e) => {
    runs.push((e as { argv: readonly string[] }).argv)
    return { value: { stderr: '', isStdoutTruncated: false, isStderrTruncated: false, ...run } }
  })

  const commands: string[] = []
  on('command.run', (_, e) => (commands.push(e.command), { text: '' }))
  const toasts: string[] = []
  on('ui.toast', (_, e) => (toasts.push(String((e as { text?: string }).text)), { value: undefined }))

  return { asked, runs, commands, toasts, listed }
}

async function open($: Parameters<TestBody>[0], surface: 'terminal' | 'desktop' = 'desktop') {
  await $.session.start({ cwd: PROJECT, surface, isInteractive: true })
  return $.ui.mount({ ...PANE, surface })
}

type Mounted = Awaited<ReturnType<typeof open>>
const texts = async (ui: Mounted) => (await ui.findAll({ type: 'Text' })).map(t => t.text)
const has = async (ui: Mounted, re: RegExp) => (await texts(ui)).some(t => re.test(t))

test("the model's answer is read, also out of a code fence; only the catalog's own picks stay", () => {
  const offers = [
    { id: 'a@m', name: 'a', marketplace: 'm', description: 'A' },
    { id: 'b@m', name: 'b', marketplace: 'm', description: 'B' },
  ]
  const fenced = 'Here:\n```json\n{"stack":["Go"],"picks":[{"id":"b@m","why":"fits"},{"id":"zz@m","why":"x"},{"id":"b@m","why":"again"}]}\n```'
  const answer = answerOf(fenced)
  expect(answer?.stack).toEqual(['Go'])
  expect(picksOf(answer!, offers)).toEqual([{ id: 'b@m', name: 'b', marketplace: 'm', description: 'B', why: 'fits' }])
  expect(answerOf('no json here')).toBeUndefined()
  expect(answerOf('{"stack":[]}')).toBeUndefined()
  const many = { stack: [], picks: Array.from({ length: 12 }, () => ({ id: 'a@m', why: '' })).concat(offers.map(o => ({ id: o.id, why: '' }))) }
  expect(picksOf(many, offers).length).toBeLessThanOrEqual(MAX_PICKS)
})

test('the install command is the one a person types, for this project alone; its report is found among the lines', () => {
  expect(installArgv('x@m')).toEqual(['claude', 'plugin', 'install', 'x@m', '--scope', 'local', '--json'])
  expect(installReportOf('{"command":"install","outcome":"failed","message":"nope"}\n✘ Failed\n')?.message).toBe('nope')
  expect(installReportOf('plain words only')).toBeUndefined()
})

test('🔍 asks Haiku with the project and the catalogs, and the card shows the stack and the picks', async ($, on) => {
  const w = world(on)
  for (const surface of ['terminal', 'desktop'] as const) {
    w.asked.length = 0
    const ui = await open($, surface)
    // Before the first search the button says what it costs; after it, the results stay for the session.
    expect(await has(ui, new RegExp(EN.hint))).toBe(surface === 'terminal')
    await ui.press({ key: 'skills-find' })
    await ui.redraw()

    expect(w.asked.length).toBe(1)
    const ask = w.asked[0]!
    expect(ask.model).toBe(FINDER_MODEL)
    expect(ask.schema).toBeDefined()
    // The catalog first, marked for the cache; then the project.
    const [catalog, task] = ask.promptBlocks ?? []
    expect(catalog?.cache).toBe(true)
    expect(ask.prompt).toBe(`${catalog?.text}${task?.text}`)
    // The catalog: both marketplaces, less what this project has; a nameless entry is left out.
    for (const id of ['react-kit@official', 'prisma@official', 'figma@official', 'docker-helper@extra']) expect(catalog?.text).toContain(id)
    expect(catalog?.text).not.toContain('already@official')
    expect(catalog?.text).not.toContain('enabled@official')
    expect(catalog?.text).not.toContain('no name')
    // The project: its files, kinds of file and the dependencies' names, in the pane's language.
    for (const word of ['Dockerfile', 'package.json', 'react', '@prisma/client', 'typescript', '.tsx', 'src/', 'English']) expect(task?.text).toContain(word)
    expect(task?.text).not.toContain('"build"')
    // Dependencies and the git folder are not looked into.
    expect(w.listed).not.toContain('node_modules')
    expect(w.listed).not.toContain('.git')
    expect(w.listed).toContain('.github')

    const t = await texts(ui)
    expect(t).toContain(`${EN.stack}: TypeScript · React · Prisma · Docker`)
    expect(t).toContain('The project is built on React.')
    expect(await ui.find({ type: 'Button', key: 'finder-install-react-kit@official' })).toBeDefined()
    expect(await ui.find({ type: 'Button', key: 'finder-install-docker-helper@extra' })).toBeDefined()
    // Made up by the model, or installed already: not shown.
    expect(await ui.find({ type: 'Button', key: 'finder-install-made-up@official' })).toBeUndefined()
    expect(await ui.find({ type: 'Button', key: 'finder-install-already@official' })).toBeUndefined()
    // A marketplace other than the official one is named beside the plugin.
    expect(t).toContain('@extra')
    expect((await ui.find({ type: 'Button', key: 'skills-find' }))?.props.label).toBe(EN.button)
    await ui.unmount()
  }
})

test('+ installs a pick for this project alone; /reload-plugins brings it in', async ($, on) => {
  const w = world(on)
  const ui = await open($)
  await ui.press({ key: 'skills-find' })
  await ui.press({ key: 'finder-install-react-kit@official' })
  await ui.redraw()
  expect(w.runs).toEqual([['claude', 'plugin', 'install', 'react-kit@official', '--scope', 'local', '--json']])
  expect(w.toasts).toContain(EN.installedToast.replace('{s}', 'react-kit'))
  expect(await ui.find({ type: 'Button', key: 'finder-install-react-kit@official' })).toBeUndefined()
  expect(await texts(ui)).toContain('✓ ')
  // Pressed again, nothing runs twice.
  expect(await ui.find({ type: 'Button', key: 'finder-install-docker-helper@extra' })).toBeDefined()

  await ui.press({ key: 'finder-reload' })
  await ui.redraw()
  expect(w.commands).toContain('reload-plugins')
  expect(await ui.find({ type: 'Button', key: 'finder-reload' })).toBeUndefined()
  await ui.unmount()
})

test('an install that fails says why; one that wants a yes names the command for a terminal', async ($, on) => {
  const failed = world(on, {
    run: { exitCode: 1, stdout: `${JSON.stringify({ command: 'install', outcome: 'failed', message: 'Plugin "react-kit" not found', failureCode: 'not_found' })}\n` },
  })
  const ui = await open($)
  await ui.press({ key: 'skills-find' })
  await ui.press({ key: 'finder-install-react-kit@official' })
  await ui.redraw()
  expect(failed.toasts).toContain(EN.installFailed.replace('{s}', 'react-kit').replace('{e}', 'Plugin "react-kit" not found'))
  expect(await ui.find({ type: 'Button', key: 'finder-install-react-kit@official' })).toBeDefined()
  expect(await ui.find({ type: 'Button', key: 'finder-reload' })).toBeUndefined()
  await ui.unmount()
})

test('a plugin that installs by running a command is left to the person', async ($, on) => {
  const w = world(on, {
    run: { exitCode: 1, stdout: `${JSON.stringify({ command: 'install', outcome: 'failed', shownCommand: { sha256: 'abc', argv: ['npx', 'x'] } })}\n` },
  })
  const ui = await open($)
  await ui.press({ key: 'skills-find' })
  await ui.press({ key: 'finder-install-docker-helper@extra' })
  expect(w.toasts).toContain(EN.needsTerminal.replace('{c}', 'claude plugin install docker-helper@extra --scope local'))
  // No `-y`: the card never says yes for the person.
  expect(w.runs[0]).not.toContain('-y')
  await ui.unmount()
})

test('a model that fails, or finds nothing, says so; the search can run again', async ($, on) => {
  const w = world(on, { model: { fail: { reason: 'api-error', status: 529, error: 'overloaded' } } })
  const ui = await open($)
  await ui.press({ key: 'skills-find' })
  await ui.redraw()
  expect(await texts(ui)).toContain(EN.failed.replace('{e}', '529 overloaded'))
  expect((await ui.find({ type: 'Button', key: 'skills-find' }))?.props.label).toBe(EN.button)
  await ui.press({ key: 'skills-find' })
  expect(w.asked.length).toBe(2)
  await ui.unmount()
})

test('nothing that fits is said plainly', async ($, on) => {
  world(on, { model: { text: '{"stack":["Fortran"],"picks":[]}' } })
  const ui = await open($)
  await ui.press({ key: 'skills-find' })
  await ui.redraw()
  const t = await texts(ui)
  expect(t).toContain(EN.empty)
  expect(t).toContain(`${EN.stack}: Fortran`)
  await ui.unmount()
})

test('with no marketplace known, the model is not asked', async ($, on) => {
  const w = world(on, { marketplaces: false })
  const ui = await open($)
  await ui.press({ key: 'skills-find' })
  await ui.redraw()
  expect(w.asked).toEqual([])
  expect(await texts(ui)).toContain(EN.failed.replace('{e}', EN.noMarketplaces))
  await ui.unmount()
})

test('in Russian the reasons are asked for in Russian and the card speaks Russian', async ($, on) => {
  const w = world(on, { lang: 'ru' })
  const RU = DICTS.ru.skills.find
  const ui = await open($)
  expect((await ui.find({ type: 'Button', key: 'skills-find' }))?.props.label).toBe(RU.button)
  await ui.press({ key: 'skills-find' })
  await ui.redraw()
  expect(w.asked[0]?.prompt).toContain('in Russian')
  expect(await texts(ui)).toContain(`${RU.stack}: TypeScript · React · Prisma · Docker`)
  await ui.unmount()
})
