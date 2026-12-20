import { expect, test } from 'claude-code/testing'

import { firstLine, isBranchName, needsConfirm, plan, questionOf } from '../hooks/actions'
import { DICTS } from '../hooks/i18n'
import type { Action, GitSnap } from '../types'
import { engine, PANE, run } from './fake'

const EN = DICTS.en

/** The git arguments of a run, past the fixed `git --no-pager -c … -c …`. */
const args = (argv: string[]) => argv.slice(6)
/** The write commands the pane ran, in order (the reads it makes to redraw left out). */
const writes = (ran: string[][]) =>
  ran.map(args).filter(a => !['rev-parse', 'status', 'for-each-ref', 'symbolic-ref', 'stash', 'log', 'rev-list', 'diff'].includes(a[0] ?? '') || (a[0] === 'stash' && a[1] !== 'list'))

const snap = (over: Partial<GitSnap>): GitSnap => ({
  at: 1,
  isRepo: true,
  ahead: 0,
  behind: 0,
  files: [],
  branches: [],
  unpushed: [],
  stashes: 0,
  warnings: [],
  ...over,
})

const steps = (a: Action, s: GitSnap) => {
  const p = plan(a, s, EN)
  return 'steps' in p ? p.steps : p.refusal
}

// ---------- what each button runs ----------

test('push: a plain push with an upstream of its own name, -u to its own name otherwise', () => {
  expect(steps({ kind: 'push' }, snap({ branch: 'feat', upstream: 'origin/feat' }))).toEqual([['push']])
  expect(steps({ kind: 'push' }, snap({ branch: 'feat' }))).toEqual([['push', '-u', 'origin', 'feat']])
  // A branch tracking main pushes to its own name, and tracks that from then on.
  expect(steps({ kind: 'push' }, snap({ branch: 'feat', upstream: 'origin/main' }))).toEqual([['push', '-u', 'origin', 'feat']])
  expect(steps({ kind: 'push' }, snap({ branch: 'feat', upstream: 'fork/feat' }))).toEqual([['push']])
  expect(steps({ kind: 'push' }, snap({ head: 'abc' }))).toBe(EN.act.detached)
})

test('pull is fast-forward only and needs an upstream', () => {
  expect(steps({ kind: 'pull' }, snap({ branch: 'feat', upstream: 'origin/feat' }))).toEqual([['pull', '--ff-only']])
  expect(steps({ kind: 'pull' }, snap({ branch: 'feat' }))).toBe(EN.act.noUpstream)
})

test('merge switches to main and merges --no-ff, only from a clean tree', () => {
  const s = snap({ branch: 'feat', mainBranch: 'main' })
  expect(steps({ kind: 'merge', branch: 'feat', into: 'main' }, s)).toEqual([
    ['switch', 'main'],
    ['merge', '--no-ff', '-m', "Merge branch 'feat'", 'feat'],
  ])
  const dirty = snap({ branch: 'feat', files: [{ path: 'a', area: 'unstaged', code: 'M' }] })
  expect(steps({ kind: 'merge', branch: 'feat', into: 'main' }, dirty)).toBe(EN.act.needClean)
  expect(steps({ kind: 'merge', branch: 'other', into: 'main' }, s)).toBe(EN.act.stale)
})

test('a new branch starts from the remote main with no upstream', () => {
  const main = { name: 'main', isCurrent: false, upstream: 'origin/main', isGone: false, ahead: 0, behind: 0, isMerged: true, at: 0 }
  expect(steps({ kind: 'create', branch: 'x' }, snap({ mainBranch: 'main', branches: [main] }))).toEqual([['switch', '-c', 'x', '--no-track', 'origin/main']])
  expect(steps({ kind: 'create', branch: 'x' }, snap({}))).toEqual([['switch', '-c', 'x', '--no-track', 'HEAD']])
})

test('delete uses -d, never the current branch; unstage works before the first commit', () => {
  expect(steps({ kind: 'delete', branch: 'old' }, snap({ branch: 'feat' }))).toEqual([['branch', '-d', 'old']])
  expect(steps({ kind: 'delete', branch: 'feat' }, snap({ branch: 'feat' }))).toBe(EN.act.isCurrent)
  expect(steps({ kind: 'unstage', paths: ['a'] }, snap({ head: 'abc' }))).toEqual([['restore', '--staged', '--', 'a']])
  expect(steps({ kind: 'unstage', paths: ['a'] }, snap({}))).toEqual([['rm', '--cached', '-q', '--', 'a']])
  expect(steps({ kind: 'stage', paths: ['-rf', 'b'] }, snap({}))).toEqual([['add', '--', '-rf', 'b']])
  expect(steps({ kind: 'commit', message: '  ' }, snap({}))).toBe(EN.act.emptyMessage)
  expect(steps({ kind: 'commit', message: ' Fix it ' }, snap({}))).toEqual([['commit', '-m', 'Fix it']])
})

test('push, merge, delete and pop ask first; the rest do not', () => {
  const asks = (['fetch', 'pull', 'push', 'stash', 'pop'] as const).filter(k => needsConfirm({ kind: k }))
  expect(asks).toEqual(['push', 'pop'])
  expect(needsConfirm({ kind: 'merge', branch: 'a', into: 'main' })).toBe(true)
  expect(needsConfirm({ kind: 'delete', branch: 'a' })).toBe(true)
  expect(needsConfirm({ kind: 'switch', branch: 'a' })).toBe(false)
  expect(questionOf({ kind: 'push' }, snap({ branch: 'main', upstream: 'origin/main' }), EN)).toBe(
    'Push main straight to origin/main? Work usually goes in a branch first.',
  )
})

test('branch names git would refuse are refused', () => {
  for (const ok of ['feat', 'git-status/actions', 'fix_1.2']) expect(isBranchName(ok)).toBe(true)
  for (const bad of ['', 'a b', '-x', 'a..b', 'a/', '/a', 'a.lock', 'a~1', 'a:b', '.hidden', 'a//b', 'a@{1}']) expect(isBranchName(bad)).toBe(false)
})

test("git's error line is what a failure shows", () => {
  expect(firstLine('To github.com:x/y\n ! [rejected] main\nerror: failed to push some refs\nhint: pull first')).toBe('error: failed to push some refs')
  expect(firstLine('\nsomething\n')).toBe('something')
})

// ---------- the buttons in the pane ----------

test('a file stages and unstages with a press, then git is read again', async ($, on) => {
  const { ran } = engine(on)
  await $.session.start({ cwd: '/repo', surface: 'desktop', isInteractive: true })
  await run($, 'refresh')
  for (const surface of ['terminal', 'desktop'] as const) {
    ran.length = 0
    const ui = await $.ui.mount({ ...PANE, surface })
    await ui.press({ key: 'stage-notes.md' })
    await ui.press({ key: 'unstage-src/staged.ts' })
    expect(writes(ran)).toEqual([
      ['add', '--', 'notes.md'],
      ['restore', '--staged', '--', 'src/staged.ts'],
    ])
    expect(ran.some(a => args(a)[0] === 'status')).toBe(true)
    expect(await ui.find({ type: 'Text', text: /Unstaged 1/ })).toBeTruthy()
    await ui.unmount()
  }
})

test('push waits for Confirm; Cancel runs nothing', async ($, on) => {
  const { ran } = engine(on)
  await $.session.start({ cwd: '/repo', surface: 'desktop', isInteractive: true })
  await run($, 'refresh')
  for (const surface of ['terminal', 'desktop'] as const) {
    ran.length = 0
    const ui = await $.ui.mount({ ...PANE, surface })
    await ui.press({ key: 'push' })
    // The branch tracks origin/main: the push goes to its own name instead.
    expect(await ui.find({ type: 'Text', text: 'Push 2 commits of feature/x to origin/feature/x?' })).toBeTruthy()
    expect(writes(ran)).toEqual([])
    await ui.press({ key: 'cancel' })
    expect(await ui.find({ type: 'Text', text: /Push 2 commits/ })).toBe(undefined)
    await ui.press({ key: 'push' })
    await ui.press({ key: 'confirm' })
    expect(writes(ran)).toEqual([['push', '-u', 'origin', 'feature/x']])
    expect(await ui.find({ type: 'Text', text: /Pushed feature\/x/ })).toBeTruthy()
    await ui.unmount()
  }
})

test("a failed step shows git's error and stops", async ($, on) => {
  const { ran } = engine(on, { fails: { fetch: 'fatal: could not read from remote repository' } })
  await $.session.start({ cwd: '/repo', surface: 'desktop', isInteractive: true })
  await run($, 'refresh')
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'fetch' })
  expect(writes(ran)).toEqual([['fetch', '--prune']])
  expect(await ui.find({ type: 'Text', text: /git fetch failed: fatal: could not read from remote repository/ })).toBeTruthy()
  await ui.unmount()
})

test('merge into main asks, then switches and merges', async ($, on) => {
  const { ran } = engine(on, { status: ['# branch.oid 1234567890', '# branch.head feature/x', '# branch.ab +0 -0', ''].join('\0') })
  await $.session.start({ cwd: '/repo', surface: 'desktop', isInteractive: true })
  await run($, 'refresh')
  ran.length = 0
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'merge' })
  expect(await ui.find({ type: 'Text', text: 'Merge feature/x into main (--no-ff) and stay on main?' })).toBeTruthy()
  await ui.press({ key: 'confirm' })
  expect(writes(ran)).toEqual([
    ['switch', 'main'],
    ['merge', '--no-ff', '-m', "Merge branch 'feature/x'", 'feature/x'],
  ])
  await ui.unmount()
})

test('a branch switches with a press; a merged one deletes after Confirm', async ($, on) => {
  const { ran } = engine(on)
  await $.session.start({ cwd: '/repo', surface: 'desktop', isInteractive: true })
  await run($, 'refresh')
  ran.length = 0
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  await ui.press({ key: 'switch-main' })
  // `old` is merged into main (rev-list counts 0): it can go. `main` itself cannot.
  expect(await ui.find({ type: 'Button', key: 'delete-main' })).toBe(undefined)
  await ui.press({ key: 'delete-old' })
  await ui.press({ key: 'confirm' })
  expect(writes(ran)).toEqual([
    ['switch', 'main'],
    ['branch', '-d', 'old'],
  ])
  await ui.unmount()
})

test('commit and new branch come from their fields; a bad name runs nothing', async ($, on) => {
  const { ran } = engine(on)
  await $.session.start({ cwd: '/repo', surface: 'desktop', isInteractive: true })
  await run($, 'refresh')
  for (const surface of ['terminal', 'desktop'] as const) {
    ran.length = 0
    const ui = await $.ui.mount({ ...PANE, surface })
    await ui.input({ key: 'commit-msg', text: 'Add the thing' })
    await ui.input({ key: 'new-branch', text: 'bad name' })
    expect(await ui.find({ type: 'Text', text: /does not take “bad name”/ })).toBeTruthy()
    await ui.input({ key: 'new-branch', text: 'git-status/next' })
    expect(writes(ran)).toEqual([
      ['commit', '-m', 'Add the thing'],
      ['switch', '-c', 'git-status/next', '--no-track', 'origin/main'],
    ])
    await ui.unmount()
  }
})

test('stash runs now, pop asks first', async ($, on) => {
  const { ran } = engine(on)
  await $.session.start({ cwd: '/repo', surface: 'desktop', isInteractive: true })
  await run($, 'refresh')
  ran.length = 0
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'stash' })
  await ui.press({ key: 'pop' })
  expect(writes(ran)).toEqual([['stash', 'push', '--include-untracked']])
  await ui.press({ key: 'confirm' })
  expect(writes(ran)).toEqual([
    ['stash', 'push', '--include-untracked'],
    ['stash', 'pop'],
  ])
  await ui.unmount()
})
