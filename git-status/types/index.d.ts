/** The language the pane speaks: English by default, or Russian, or Uzbek (Latin script). */
export type Lang = 'en' | 'ru' | 'uz'

/** Where a change sits: in the index, in the working tree, not tracked, or in a conflict. */
export type ChangeArea = 'staged' | 'unstaged' | 'untracked' | 'conflict'

/** One changed file, as `git status` tells it. */
export type FileChange = {
  path: string
  /** The path before a rename or a copy. */
  from?: string
  area: ChangeArea
  /** Git's one-letter code: M, A, D, R, C, T, U or ?. */
  code: string
}

/** A local branch. */
export type BranchInfo = {
  name: string
  isCurrent: boolean
  upstream?: string
  /** Whether the upstream is gone on the remote. */
  isGone: boolean
  ahead: number
  behind: number
  /** Commits on the branch that the main branch does not have; undefined for main itself. */
  aheadOfMain?: number
  /** Whether everything on the branch is in the main branch. */
  isMerged: boolean
  /** Last commit time, unix seconds. */
  at: number
}

/** A commit, short. */
export type CommitInfo = { hash: string; subject: string; at: number }

export type WarningKind =
  | 'onProtected'
  | 'dirty'
  | 'tracksMain'
  | 'conflicts'
  | 'detached'
  | 'behind'
  | 'operation'
  | 'goneUpstream'
  | 'noUpstream'

export type Warning = { kind: WarningKind; level: 'info' | 'warn' | 'error'; arg?: string }

/** Everything the pane shows, read from git in one go. */
export type GitSnap = {
  /** Unix ms when it was read; 0 before the first read. */
  at: number
  isRepo: boolean
  /** The repository's top folder. */
  root?: string
  /** The current branch; undefined when HEAD is detached. */
  branch?: string
  /** HEAD's short hash. */
  head?: string
  upstream?: string
  ahead: number
  behind: number
  /** The branch work merges into: main, master or the remote's default. */
  mainBranch?: string
  files: FileChange[]
  branches: BranchInfo[]
  /** Commits on the current branch not yet pushed (or, with no upstream, not in main). */
  unpushed: CommitInfo[]
  lastCommit?: CommitInfo
  stashes: number
  /** A merge, rebase, cherry-pick, revert or bisect in progress. */
  operation?: string
  warnings: Warning[]
  error?: string
}

/** The diff of one file the person opened in the pane. */
export type OpenDiff = { path: string; lines: string[]; isCut: boolean }

declare module 'claude-code' {
  interface PluginState {
    'git-status': { snap: Shaped<GitSnap>; lang: Lang; isPaneWanted: boolean; diff: Shaped<OpenDiff | null>; isBusy: boolean }
  }
}
