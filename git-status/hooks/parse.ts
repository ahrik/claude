import type { BranchInfo, ChangeArea, CommitInfo, FileChange, GitSnap, Warning } from '../types'

/**
 * Pure readers of git's output and the rules for the warnings. Nothing here calls git or imports
 * 'claude-code', so the tests feed them text directly.
 */

/** Branches work must not go into directly. */
export const PROTECTED = ['main', 'master', 'develop'] as const

export const isProtected = (name: string | undefined) => name !== undefined && (PROTECTED as readonly string[]).includes(name)

export type StatusHead = {
  head?: string
  branch?: string
  upstream?: string
  ahead: number
  behind: number
}

/**
 * Reads `git status --porcelain=v2 --branch -z`: the `# branch.*` headers, then one entry per
 * file. A rename (`2`) carries its old path as the next NUL-separated field. A file changed both
 * in the index and in the tree counts in both areas.
 */
export function parseStatus(out: string): StatusHead & { files: FileChange[] } {
  const head: StatusHead = { ahead: 0, behind: 0 }
  const files: FileChange[] = []
  const parts = out.split('\0')
  for (let i = 0; i < parts.length; i++) {
    const line = parts[i] ?? ''
    if (line === '') continue
    if (line.startsWith('# ')) {
      const [key, ...rest] = line.slice(2).split(' ')
      const val = rest.join(' ')
      if (key === 'branch.oid') head.head = val === '(initial)' ? undefined : val.slice(0, 7)
      else if (key === 'branch.head') head.branch = val === '(detached)' ? undefined : val
      else if (key === 'branch.upstream') head.upstream = val
      else if (key === 'branch.ab') {
        const m = /^\+(\d+) -(\d+)$/.exec(val)
        if (m) {
          head.ahead = Number(m[1])
          head.behind = Number(m[2])
        }
      }
      continue
    }
    const kind = line[0]
    if (kind === '?') {
      files.push({ path: line.slice(2), area: 'untracked', code: '?' })
      continue
    }
    if (kind === '!') continue
    // `1 XY sub mH mI mW hH hI path`, `2 XY sub mH mI mW hH hI Xscore path` + NUL + old path,
    // `u XY sub m1 m2 m3 mW h1 h2 h3 path`.
    const fields = kind === '1' ? 8 : kind === '2' ? 9 : kind === 'u' ? 10 : -1
    if (fields < 0) continue
    const cut = nthSpace(line, fields)
    if (cut < 0) continue
    const path = line.slice(cut + 1)
    const xy = line.slice(2, 4)
    if (kind === 'u') {
      files.push({ path, area: 'conflict', code: 'U' })
      continue
    }
    const from = kind === '2' ? parts[++i] : undefined
    const x = xy[0] ?? '.'
    const y = xy[1] ?? '.'
    if (x !== '.') files.push({ path, from, area: 'staged', code: x })
    if (y !== '.') files.push({ path, from: x === '.' ? from : undefined, area: 'unstaged', code: y })
  }
  return { ...head, files }
}

/** Where the n-th space is (1-based), or -1. */
function nthSpace(s: string, n: number) {
  let at = -1
  for (let k = 0; k < n; k++) {
    at = s.indexOf(' ', at + 1)
    if (at < 0) return -1
  }
  return at
}

/** The format `readBranches` reads: name, upstream, track, HEAD mark, date, tab-separated. */
export const BRANCH_FORMAT = '%(refname:short)%09%(upstream:short)%09%(upstream:track,nobracket)%09%(HEAD)%09%(committerdate:unix)'

/** Reads `git for-each-ref --format=<BRANCH_FORMAT> refs/heads`. */
export function parseBranches(out: string): BranchInfo[] {
  const list: BranchInfo[] = []
  for (const line of out.split('\n')) {
    if (line.trim() === '') continue
    const [name = '', upstream = '', track = '', mark = '', at = '0'] = line.split('\t')
    const ahead = /ahead (\d+)/.exec(track)
    const behind = /behind (\d+)/.exec(track)
    list.push({
      name,
      isCurrent: mark.trim() === '*',
      upstream: upstream || undefined,
      isGone: track.includes('gone'),
      ahead: ahead ? Number(ahead[1]) : 0,
      behind: behind ? Number(behind[1]) : 0,
      isMerged: false,
      at: Number(at) || 0,
    })
  }
  return list
}

/** The format `parseCommits` reads: short hash, unix date, subject. */
export const COMMIT_FORMAT = '%h%x09%ct%x09%s'

export function parseCommits(out: string): CommitInfo[] {
  return out
    .split('\n')
    .filter(l => l.trim() !== '')
    .map(l => {
      const [hash = '', at = '0', ...subject] = l.split('\t')
      return { hash, at: Number(at) || 0, subject: subject.join('\t') }
    })
}

/**
 * Picks the branch work merges into: the remote's default (`origin/HEAD`) when it names a local
 * branch, else main, else master, else develop; undefined when there is none of them.
 */
export function pickMain(remoteHead: string | undefined, local: readonly string[]): string | undefined {
  const fromRemote = remoteHead?.trim().replace(/^refs\/remotes\/[^/]+\//, '').replace(/^[^/]+\//, '')
  if (fromRemote && local.includes(fromRemote)) return fromRemote
  return ['main', 'master', 'develop'].find(b => local.includes(b))
}

/** How many files there are in each area. */
export function countAreas(files: readonly FileChange[]): Record<ChangeArea, number> {
  const n: Record<ChangeArea, number> = { staged: 0, unstaged: 0, untracked: 0, conflict: 0 }
  for (const f of files) n[f.area]++
  return n
}

/** The warnings a snapshot raises, worst first. */
export function warningsOf(s: Omit<GitSnap, 'warnings'>): Warning[] {
  if (!s.isRepo) return []
  const w: Warning[] = []
  const n = countAreas(s.files)
  const isDirty = s.files.length > 0
  if (n.conflict > 0) w.push({ kind: 'conflicts', level: 'error', arg: String(n.conflict) })
  if (s.operation) w.push({ kind: 'operation', level: 'error', arg: s.operation })
  if (s.head !== undefined && s.branch === undefined) w.push({ kind: 'detached', level: 'warn', arg: s.head })
  if (isProtected(s.branch) && (isDirty || s.ahead > 0)) w.push({ kind: 'onProtected', level: 'error', arg: s.branch })
  const upstreamName = s.upstream?.replace(/^[^/]+\//, '')
  if (s.branch && !isProtected(s.branch) && upstreamName && isProtected(upstreamName))
    w.push({ kind: 'tracksMain', level: 'warn', arg: s.upstream })
  const current = s.branches.find(b => b.isCurrent)
  if (current?.isGone) w.push({ kind: 'goneUpstream', level: 'warn', arg: current.upstream })
  if (s.behind > 0) w.push({ kind: 'behind', level: 'warn', arg: String(s.behind) })
  if (isDirty && n.conflict === 0) w.push({ kind: 'dirty', level: 'info', arg: String(s.files.length) })
  if (s.branch && !s.upstream && !isProtected(s.branch) && s.unpushed.length > 0)
    w.push({ kind: 'noUpstream', level: 'info', arg: String(s.unpushed.length) })
  return w
}

/** A git diff cut to `max` lines, with whether it was cut. */
export function cutDiff(out: string, max: number): { lines: string[]; isCut: boolean } {
  const all = out.replace(/\n$/, '').split('\n')
  // The header lines before the first hunk say little in a pane.
  const start = all.findIndex(l => l.startsWith('@@'))
  const body = start >= 0 ? all.slice(start) : all
  return { lines: body.slice(0, max), isCut: body.length > max }
}
