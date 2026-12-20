import type { Action, GitSnap } from '../types'
import type { Dict } from './i18n'
import { fill } from './i18n'
import { isProtected } from './parse'

/**
 * What each button runs, and which of them wait for a Confirm. Pure: the argv lists are built
 * here and run by register.tsx, so the tests check them without git.
 */

/** Actions that change the remote or the main branch, or drop something: they wait for a Confirm. */
const ASKS: ReadonlySet<Action['kind']> = new Set(['push', 'merge', 'delete', 'pop'])

export const needsConfirm = (a: Action) => ASKS.has(a.kind)

/** The remote a branch pushes to: its upstream's, else origin. */
export const remoteOf = (s: GitSnap) => s.upstream?.split('/')[0] || 'origin'

/** Whether the upstream is a branch of another name, such as a feature branch tracking main. */
export const isUpstreamElsewhere = (s: GitSnap) => !!s.branch && !!s.upstream && s.upstream.slice(remoteOf(s).length + 1) !== s.branch

/**
 * The git commands an action runs, in order; each runs only when the one before it succeeded.
 * A refusal, in the pane's words, when the action cannot run in this state.
 */
export function plan(a: Action, s: GitSnap, d: Dict): { steps: string[][] } | { refusal: string } {
  const dirty = s.files.length > 0
  switch (a.kind) {
    case 'fetch':
      return { steps: [['fetch', '--prune']] }
    case 'pull':
      if (!s.upstream) return { refusal: d.act.noUpstream }
      // Fast-forward only: no merge commit made behind the person's back.
      return { steps: [['pull', '--ff-only']] }
    case 'push': {
      if (!s.branch) return { refusal: d.act.detached }
      // No upstream, or one under another name (a branch tracking main): push to its own name and track that.
      if (!s.upstream || isUpstreamElsewhere(s)) return { steps: [['push', '-u', remoteOf(s), s.branch]] }
      return { steps: [['push']] }
    }
    case 'merge':
      if (dirty) return { refusal: d.act.needClean }
      if (s.branch !== a.branch) return { refusal: d.act.stale }
      return { steps: [['switch', a.into], ['merge', '--no-ff', '-m', `Merge branch '${a.branch}'`, a.branch]] }
    case 'switch':
      return { steps: [['switch', a.branch]] }
    case 'create': {
      // From the remote's main when there is one, with no upstream: a later push sets its own.
      const from = s.mainBranch ? (s.branches.find(b => b.name === s.mainBranch)?.upstream ?? s.mainBranch) : 'HEAD'
      return { steps: [['switch', '-c', a.branch, '--no-track', from]] }
    }
    case 'delete':
      if (a.branch === s.branch) return { refusal: d.act.isCurrent }
      // -d, not -D: git itself refuses a branch that is not merged.
      return { steps: [['branch', '-d', a.branch]] }
    case 'stage':
      return { steps: [['add', '--', ...a.paths]] }
    case 'unstage':
      // With no commit yet there is no HEAD to restore from: take the files out of the index.
      return { steps: [s.head ? ['restore', '--staged', '--', ...a.paths] : ['rm', '--cached', '-q', '--', ...a.paths]] }
    case 'stash':
      return { steps: [['stash', 'push', '--include-untracked']] }
    case 'pop':
      return { steps: [['stash', 'pop']] }
    case 'commit': {
      const message = a.message.trim()
      if (!message) return { refusal: d.act.emptyMessage }
      return { steps: [['commit', '-m', message]] }
    }
  }
}

/** The question a Confirm asks, naming what will happen. */
export function questionOf(a: Action, s: GitSnap, d: Dict): string {
  switch (a.kind) {
    case 'push': {
      const to = !s.upstream || isUpstreamElsewhere(s) ? `${remoteOf(s)}/${s.branch ?? ''}` : s.upstream
      const n = s.unpushed.length
      return fill(isProtected(s.branch) ? d.ask.pushProtected : d.ask.push, { b: s.branch, x: to, n })
    }
    case 'merge':
      return fill(d.ask.merge, { b: a.branch, x: a.into })
    case 'delete':
      return fill(d.ask.delete, { b: a.branch })
    case 'pop':
      return d.ask.pop
    default:
      return ''
  }
}

/** A branch name git would take: no spaces, no `..`, no leading dash, nothing git forbids in a ref. */
export function isBranchName(name: string) {
  return (
    name.length > 0 &&
    name.length <= 200 &&
    !/[\s~^:?*[\\\x00-\x1f\x7f]/.test(name) &&
    !name.includes('..') &&
    !name.includes('@{') &&
    !name.startsWith('-') &&
    !name.startsWith('/') &&
    !name.endsWith('/') &&
    !name.endsWith('.') &&
    !name.endsWith('.lock') &&
    !name.split('/').some(part => part === '' || part.startsWith('.'))
  )
}

/** Git's own words for a failure, one line. */
export function firstLine(text: string) {
  const lines = text
    .split('\n')
    .map(l => l.trim())
    .filter(Boolean)
  // Git's "error:"/"fatal:" lines say what went wrong; hints come after them.
  return lines.find(l => /^(error|fatal):/i.test(l)) ?? lines[0] ?? ''
}
