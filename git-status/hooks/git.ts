import type { EngineInterface } from 'claude-code'

import type { BranchInfo, GitSnap, OpenDiff } from '../types'
import { BRANCH_FORMAT, COMMIT_FORMAT, cutDiff, parseBranches, parseCommits, parseStatus, pickMain, warningsOf } from './parse'

/** At most this many branches are asked how far they are from main: one `rev-list` each. */
const MAX_BRANCHES = 20
/** At most this many unpushed commits are listed. */
const MAX_COMMITS = 15
/** At most this many lines of a file's diff are shown. */
export const MAX_DIFF_LINES = 80

export type Run = { exitCode: number; stdout: string; stderr: string }

/** Runs git in the session's folder (or `cwd`); never rejects, a failure reads as a non-zero exit. */
export async function git($: EngineInterface, args: string[], cwd?: string, timeoutMs = 10_000): Promise<Run> {
  try {
    // No pager, no colors, no prompts for credentials, and no locks taken for a mere look.
    return await $.process.run(['git', '--no-pager', '-c', 'color.ui=false', '-c', 'core.quotepath=false', ...args], {
      cwd,
      timeoutMs,
      env: { GIT_OPTIONAL_LOCKS: '0', GIT_TERMINAL_PROMPT: '0', LC_ALL: 'C' },
    })
  } catch (err) {
    return { exitCode: -1, stdout: '', stderr: err instanceof Error ? err.message : String(err) }
  }
}

export const emptySnap = (): GitSnap => ({
  at: 0,
  isRepo: false,
  ahead: 0,
  behind: 0,
  files: [],
  branches: [],
  unpushed: [],
  stashes: 0,
  warnings: [],
})

/** What is in progress in the repository, by the files git leaves in its folder. */
async function operationOf($: EngineInterface, gitDir: string): Promise<string | undefined> {
  const marks: [string, string][] = [
    ['rebase-merge', 'rebase'],
    ['rebase-apply', 'rebase'],
    ['MERGE_HEAD', 'merge'],
    ['CHERRY_PICK_HEAD', 'cherry-pick'],
    ['REVERT_HEAD', 'revert'],
    ['BISECT_LOG', 'bisect'],
  ]
  for (const [file, name] of marks) {
    const found = await $.fs.stat(`${gitDir}/${file}`).catch(() => undefined)
    if (found) return name
  }
  return undefined
}

/** Reads the whole state of the repository the session runs in. */
export async function readSnap($: EngineInterface, now: number): Promise<GitSnap> {
  const top = await git($, ['rev-parse', '--show-toplevel', '--absolute-git-dir'])
  if (top.exitCode !== 0) return { ...emptySnap(), at: now, error: notRepo(top.stderr) }
  const [root, gitDir] = top.stdout.trim().split('\n')

  const [status, refs, remoteHead, stash, last] = await Promise.all([
    git($, ['status', '--porcelain=v2', '--branch', '-z', '--untracked-files=all']),
    git($, ['for-each-ref', `--format=${BRANCH_FORMAT}`, '--sort=-committerdate', 'refs/heads']),
    git($, ['symbolic-ref', '--quiet', 'refs/remotes/origin/HEAD']),
    git($, ['stash', 'list', '--format=%h']),
    git($, ['log', '-1', `--format=${COMMIT_FORMAT}`]),
  ])
  const st = parseStatus(status.stdout)
  const branches = parseBranches(refs.stdout)
  const mainBranch = pickMain(remoteHead.exitCode === 0 ? remoteHead.stdout : undefined, branches.map(b => b.name))

  await Promise.all(branches.slice(0, MAX_BRANCHES).map(b => measureAgainstMain($, b, mainBranch)))

  // What is not pushed: past the upstream; with no upstream, what main does not have.
  const base = st.upstream ? '@{upstream}' : mainBranch && st.branch !== mainBranch ? mainBranch : undefined
  const unpushedRun = st.head && base ? await git($, ['log', `--format=${COMMIT_FORMAT}`, `-n${MAX_COMMITS}`, `${base}..HEAD`]) : undefined

  const snap: Omit<GitSnap, 'warnings'> = {
    at: now,
    isRepo: true,
    root,
    branch: st.branch,
    head: st.head,
    upstream: st.upstream,
    ahead: st.ahead,
    behind: st.behind,
    mainBranch,
    files: st.files,
    branches,
    unpushed: unpushedRun?.exitCode === 0 ? parseCommits(unpushedRun.stdout) : [],
    lastCommit: last.exitCode === 0 ? parseCommits(last.stdout)[0] : undefined,
    stashes: stash.exitCode === 0 ? stash.stdout.split('\n').filter(Boolean).length : 0,
    operation: gitDir ? await operationOf($, gitDir) : undefined,
    error: status.exitCode !== 0 ? status.stderr.trim() || undefined : undefined,
  }
  return { ...snap, warnings: warningsOf(snap) }
}

async function measureAgainstMain($: EngineInterface, b: BranchInfo, main: string | undefined) {
  if (!main || b.name === main) {
    b.isMerged = b.name === main
    return
  }
  const r = await git($, ['rev-list', '--count', `${main}..${b.name}`])
  if (r.exitCode !== 0) return
  b.aheadOfMain = Number(r.stdout.trim()) || 0
  b.isMerged = b.aheadOfMain === 0
}

const notRepo = (stderr: string) => (/not a git repository/i.test(stderr) ? undefined : stderr.trim() || undefined)

/**
 * A file's diff against HEAD (both its staged and its unstaged change); a new file's whole text,
 * as a diff from nothing.
 */
export async function readDiff($: EngineInterface, root: string | undefined, path: string, isUntracked: boolean): Promise<OpenDiff> {
  // `git status` names paths from the repository's top, whatever folder the session is in.
  const r = isUntracked
    ? await git($, ['diff', '--no-index', '--', '/dev/null', path], root)
    : await git($, ['diff', 'HEAD', '--', path], root).then(async x =>
        // A repository with no commit yet has no HEAD: the index is all there is.
        x.exitCode === 0 ? x : git($, ['diff', '--cached', '--', path], root),
      )
  const { lines, isCut } = cutDiff(r.stdout, MAX_DIFF_LINES)
  return { path, lines, isCut }
}
