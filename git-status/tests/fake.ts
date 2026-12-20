import type { TestBody } from 'claude-code/testing'

/**
 * A fake repository for the tests: git's output as a repository on `feature/x` with every kind of
 * change would print it, and an engine that answers the calls the pane makes.
 */

export const PANE = {
  plugin: 'git-status',
  component: 'Pane',
  requestId: 'git-status',
  props: {
    title: 'Git',
    isFocused: false,
    bodyColumns: 44,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 60 },
    view: {},
  },
} as const

// ---------- git's output, as the fake repository answers it ----------

export const STATUS = [
  '# branch.oid 1234567890abcdef',
  '# branch.head feature/x',
  '# branch.upstream origin/main',
  '# branch.ab +2 -1',
  '1 M. N... 100644 100644 100644 aaa bbb src/staged.ts',
  '1 .M N... 100644 100644 100644 aaa bbb src/edited file.ts',
  '1 MM N... 100644 100644 100644 aaa bbb both.ts',
  '2 R. N... 100644 100644 100644 aaa bbb R100 new/name.ts',
  'old/name.ts',
  'u UU N... 100644 100644 100644 100644 aaa bbb ccc clash.ts',
  '? notes.md',
  '',
].join('\0')

export const BRANCHES = [
  'feature/x\torigin/main\tahead 2, behind 1\t*\t1700000300',
  'main\torigin/main\t\t \t1700000200',
  'old\torigin/old\tgone\t \t1700000100',
].join('\n')

export const DIFF = ['diff --git a/src/staged.ts b/src/staged.ts', 'index aaa..bbb 100644', '--- a/src/staged.ts', '+++ b/src/staged.ts', '@@ -1,2 +1,2 @@', '-const a = 1', '+const a = 2', ' const b = 3', ''].join('\n')

type Run = { exitCode: number; stdout: string; stderr: string; isStdoutTruncated: false; isStderrTruncated: false }
export const ok = (stdout: string, exitCode = 0): { value: Run } => ({
  value: { exitCode, stdout, stderr: '', isStdoutTruncated: false, isStderrTruncated: false },
})

/** Answers git as a repository on `feature/x` with every kind of change would. */
/** How the fake repository differs from the default: not a repository, another status, a command that fails. */
export type Opts = { isRepo?: boolean; status?: string; fails?: Record<string, string> }

export function fakeGit(argv: readonly string[], opts: Opts = {}) {
  const args = argv.slice(argv.indexOf('core.quotepath=false') + 1)
  const [cmd] = args
  const failure = cmd ? opts.fails?.[cmd] : undefined
  if (failure !== undefined) return { value: { exitCode: 1, stdout: '', stderr: failure, isStdoutTruncated: false, isStderrTruncated: false } }
  if (opts.isRepo === false) return { value: { exitCode: 128, stdout: '', stderr: 'fatal: not a git repository', isStdoutTruncated: false, isStderrTruncated: false } }
  if (cmd === 'rev-parse') return ok('/repo\n/repo/.git\n')
  if (cmd === 'status') return ok(opts.status ?? STATUS)
  if (cmd === 'for-each-ref') return ok(BRANCHES)
  if (cmd === 'symbolic-ref') return ok('refs/remotes/origin/main\n')
  if (cmd === 'stash') return ok('abc\ndef\n')
  if (cmd === 'log' && args.includes('-1')) return ok('1234567\t1700000300\tAdd the thing\n')
  if (cmd === 'log') return ok('1234567\t1700000300\tAdd the thing\n7654321\t1700000250\tStart it\n')
  if (cmd === 'rev-list') return ok(args.at(-1) === 'main..old' ? '0\n' : '2\n')
  // `git diff` exits 0 with a diff; only `--no-index` exits 1 for one.
  if (cmd === 'diff') return ok(DIFF, args.includes('--no-index') ? 1 : 0)
  return ok('')
}

export function engine(on: Parameters<TestBody>[1], opts: Opts = {}) {
  const store: Record<string, unknown> = {}
  const ran: string[][] = []
  on('command.register', () => ({ value: { command: 'git-status' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.panes', () => ({ value: [{ id: 'git-status', title: 'Git', isShown: true, isFocused: false, isPlaced: true }] }))
  on('clock.now', () => ({ value: 1_700_000_400_000 }))
  on('clock.every', () => ({ value: undefined }))
  on('fs.stat', () => ({ deny: 'no such file' }))
  on('store.get', (_, e) => ({ value: store[(e as { key: string }).key] }))
  on('store.set', (_, e) => {
    const { key, value } = e as { key: string; value: unknown }
    store[key] = value
    return { value: undefined }
  })
  on('process.run', (_, e) => {
    const argv = (e as { argv: readonly string[] }).argv
    ran.push([...argv])
    return fakeGit(argv, opts)
  })
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('command.run', () => ({ text: '' }))
  return { store, ran }
}

/** Types `/git-status <args>` at the prompt. */
export const run = ($: Parameters<TestBody>[0], args: string) =>
  $.command.run({ command: 'git-status', args, origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 80 } })
