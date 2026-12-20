import { expect, test } from 'claude-code/testing'

import { DICTS } from '../hooks/i18n'
import { cutDiff, parseBranches, parseCommits, parseStatus, pickMain, warningsOf } from '../hooks/parse'
import type { GitSnap } from '../types'
import { BRANCHES, DIFF, engine, PANE, run, STATUS } from './fake'

const EN = DICTS.en
const RU = DICTS.ru

// ---------- the readers ----------

test('git status is read into areas, a rename keeps its old path', () => {
  const st = parseStatus(STATUS)
  expect(st.branch).toBe('feature/x')
  expect(st.head).toBe('1234567')
  expect(st.upstream).toBe('origin/main')
  expect(st.ahead).toBe(2)
  expect(st.behind).toBe(1)
  expect(st.files).toEqual([
    { path: 'src/staged.ts', from: undefined, area: 'staged', code: 'M' },
    { path: 'src/edited file.ts', from: undefined, area: 'unstaged', code: 'M' },
    { path: 'both.ts', from: undefined, area: 'staged', code: 'M' },
    { path: 'both.ts', from: undefined, area: 'unstaged', code: 'M' },
    { path: 'new/name.ts', from: 'old/name.ts', area: 'staged', code: 'R' },
    { path: 'clash.ts', area: 'conflict', code: 'U' },
    { path: 'notes.md', area: 'untracked', code: '?' },
  ])
})

test('a detached HEAD and a fresh repository read as such', () => {
  expect(parseStatus('# branch.oid abcdef1234\0# branch.head (detached)\0').branch).toBe(undefined)
  const fresh = parseStatus('# branch.oid (initial)\0# branch.head main\0')
  expect(fresh.head).toBe(undefined)
  expect(fresh.branch).toBe('main')
})

test('branches, commits and the main branch are read', () => {
  const b = parseBranches(BRANCHES)
  expect(b.map(x => x.name)).toEqual(['feature/x', 'main', 'old'])
  expect(b[0]).toMatchObject({ isCurrent: true, ahead: 2, behind: 1, upstream: 'origin/main' })
  expect(b[2]).toMatchObject({ isGone: true, isCurrent: false })
  expect(parseCommits('abc\t1\tfix: a\tb\n')).toEqual([{ hash: 'abc', at: 1, subject: 'fix: a\tb' }])
  expect(pickMain('refs/remotes/origin/trunk\n', ['trunk', 'main'])).toBe('trunk')
  expect(pickMain(undefined, ['dev', 'master'])).toBe('master')
  expect(pickMain(undefined, ['dev'])).toBe(undefined)
})

test('a diff loses its header and is cut', () => {
  const { lines, isCut } = cutDiff(DIFF, 2)
  expect(lines).toEqual(['@@ -1,2 +1,2 @@', '-const a = 1'])
  expect(isCut).toBe(true)
})

const base = (over: Partial<GitSnap>): Omit<GitSnap, 'warnings'> => ({
  at: 1,
  isRepo: true,
  ahead: 0,
  behind: 0,
  files: [],
  branches: [],
  unpushed: [],
  stashes: 0,
  ...over,
})

test('work straight on main is an error; a clean main is fine', () => {
  const dirty = warningsOf(base({ branch: 'main', head: 'abc', files: [{ path: 'a', area: 'unstaged', code: 'M' }] }))
  expect(dirty.map(w => w.kind)).toEqual(['onProtected', 'dirty'])
  expect(dirty[0]?.level).toBe('error')
  expect(warningsOf(base({ branch: 'develop', head: 'abc', ahead: 1 })).map(w => w.kind)).toEqual(['onProtected'])
  expect(warningsOf(base({ branch: 'main', head: 'abc' }))).toEqual([])
})

test('a branch that tracks main, a gone upstream, a detached HEAD and no upstream are told', () => {
  expect(warningsOf(base({ branch: 'feat', head: 'a', upstream: 'origin/main' })).map(w => w.kind)).toEqual(['tracksMain'])
  expect(warningsOf(base({ head: 'abc1234' })).map(w => w.kind)).toEqual(['detached'])
  const gone = base({ branch: 'feat', head: 'a', upstream: 'origin/feat', branches: [{ name: 'feat', isCurrent: true, upstream: 'origin/feat', isGone: true, ahead: 0, behind: 0, isMerged: false, at: 0 }] })
  expect(warningsOf(gone).map(w => w.kind)).toEqual(['goneUpstream'])
  const local = base({ branch: 'feat', head: 'a', unpushed: [{ hash: 'a', subject: 's', at: 0 }] })
  expect(warningsOf(local)).toEqual([{ kind: 'noUpstream', level: 'info', arg: '1' }])
})

test('not a repository raises nothing', () => {
  expect(warningsOf(base({ isRepo: false }))).toEqual([])
})

test('every language has every word', () => {
  const keys = (o: object): string[] => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? keys(v).map(x => `${k}.${x}`) : [k]))
  for (const d of Object.values(DICTS)) expect(keys(d).sort()).toEqual(keys(EN).sort())
})

// ---------- the pane ----------

test('the pane shows the branch, warnings, files and branches on every surface', async ($, on) => {
  engine(on)
  await $.session.start({ cwd: '/repo', surface: 'desktop', isInteractive: true })
  await run($, 'refresh')

  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    expect((await ui.find({ type: 'Text', text: /^feature\/x$/ }))?.text).toBe('feature/x')
    expect(await ui.find({ type: 'Text', text: /origin\/main · ↑2 ↓1/ })).toBeTruthy()
    // The branch tracks main: a push would land there.
    expect(await ui.find({ type: 'Text', text: /tracks origin\/main/ })).toBeTruthy()
    expect(await ui.find({ type: 'Text', text: /1 files in conflict/ })).toBeTruthy()
    expect(await ui.find({ type: 'Text', text: /new\/name\.ts/ })).toBeTruthy()
    expect(await ui.find({ type: 'Text', text: /^src\/edited file\.ts$/ })).toBeTruthy()
    expect(await ui.find({ type: 'Text', text: /2 not in main/ })).toBeTruthy()
    expect(await ui.find({ type: 'Text', text: /merged/ })).toBe(undefined)
    expect(await ui.find({ type: 'Text', text: EN.gone })).toBeTruthy()
    expect(await ui.find({ type: 'Text', text: /Start it/ })).toBeTruthy()
    await ui.unmount()
  }
})

test('a press on a file opens its diff, a second press closes it', async ($, on) => {
  const { ran } = engine(on)
  await $.session.start({ cwd: '/repo', surface: 'desktop', isInteractive: true })
  await run($, 'refresh')

  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    await ui.press({ key: 'file-staged-src/staged.ts' })
    expect((await ui.find({ type: 'Text', text: /^\+const a = 2$/ }))?.text).toBe('+const a = 2')
    expect(await ui.find({ type: 'Text', text: /^diff --git/ })).toBe(undefined)
    // The diff is read from the repository's top, against HEAD.
    const call = ran.findLast(a => a.includes('diff'))
    expect(call?.slice(-4)).toEqual(['diff', 'HEAD', '--', 'src/staged.ts'])
    await ui.press({ key: 'file-staged-src/staged.ts' })
    expect(await ui.find({ type: 'Text', text: /const a = 2/ })).toBe(undefined)
    await ui.unmount()
  }
})

test('a clean tree on main says so and warns of nothing', async ($, on) => {
  engine(on, { status: ['# branch.oid 1234567890', '# branch.head main', '# branch.upstream origin/main', '# branch.ab +0 -0', ''].join('\0') })
  await $.session.start({ cwd: '/repo', surface: 'desktop', isInteractive: true })
  await run($, 'refresh')
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: new RegExp(EN.clean) })).toBeTruthy()
  expect(await ui.find({ type: 'Text', text: EN.warnings })).toBe(undefined)
  expect(await ui.find({ type: 'Text', text: /origin\/main · in sync/ })).toBeTruthy()
  await ui.unmount()
})

test('outside a repository the pane says so', async ($, on) => {
  engine(on, { isRepo: false })
  await $.session.start({ cwd: '/tmp', surface: 'desktop', isInteractive: true })
  await run($, 'refresh')
  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    expect((await ui.find({ type: 'Text', text: EN.notRepo }))?.text).toBe(EN.notRepo)
    await ui.unmount()
  }
})

test('the language switches and is kept', async ($, on) => {
  const { store } = engine(on)
  await $.session.start({ cwd: '/repo', surface: 'desktop', isInteractive: true })
  await run($, 'lang ru')
  expect(store.lang).toBe('ru')
  await run($, 'refresh')
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: RU.branch })).toBeTruthy()
  expect(await ui.find({ type: 'Text', text: /Файлов в конфликте: 1/ })).toBeTruthy()
  await ui.press({ key: 'lang-uz' })
  expect(store.lang).toBe('uz')
  await ui.unmount()
})
