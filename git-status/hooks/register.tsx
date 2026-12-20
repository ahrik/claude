import { atom, read, update } from 'claude-code'
import type { Color, EngineInterface, Register, RenderInput } from 'claude-code'

import type { Action, ActionResult, BranchInfo, ChangeArea, Drafts, FileChange, GitSnap, Lang, OpenDiff, Pending, Warning } from '../types'
import { firstLine, isBranchName, needsConfirm, plan, questionOf } from './actions'
import { emptySnap, git, MAX_DIFF_LINES, readDiff, readSnap } from './git'
import { agoText, asLang, DEFAULT_LANG, DICTS, fill, isLang, LANG_KEY, LANGS } from './i18n'
import type { Dict } from './i18n'
import { SURFACE } from './look'
import type { Tint } from './look'
import { countAreas } from './parse'
import { kit } from './ui'

const PANE = 'git-status'
const COMMAND = 'git-status'

/** Tools whose calls may change what git sees: after one, the pane reads git again. */
const CHANGING_TOOLS = new Set(['Bash', 'Edit', 'Write', 'MultiEdit', 'NotebookEdit'])
/** How long after a changing call the pane waits before it reads git, so a run of edits reads once. */
const SETTLE_MS = 700
/** How often the pane reads git while it is up, for changes made outside the session. */
const EVERY_MS = 20_000
/** Files listed in each area before the rest fold into "+N more". */
const MAX_FILES = 25
/** Branches listed before the rest fold into "+N more branches". */
const MAX_BRANCHES = 8

// Change a tag when its value changes shape: it declines what an older version stored.
const snap = atom({ plugin: 'git-status', key: 'snap' } as const, emptySnap(), { shape: 'snap-1' })
const diff = atom({ plugin: 'git-status', key: 'diff' } as const, null as OpenDiff | null, { shape: 'diff-1' })
const lang = atom({ plugin: 'git-status', key: 'lang' } as const, DEFAULT_LANG)
const isPaneWanted = atom({ plugin: 'git-status', key: 'isPaneWanted' } as const, true)
const isBusy = atom({ plugin: 'git-status', key: 'isBusy' } as const, false)
const pending = atom({ plugin: 'git-status', key: 'pending' } as const, null as Pending | null, { shape: 'pending-1' })
const result = atom({ plugin: 'git-status', key: 'result' } as const, null as ActionResult | null, { shape: 'result-1' })
/** The git command an action is running now, or ''. */
const running = atom({ plugin: 'git-status', key: 'running' } as const, '')

const drafts = atom({ plugin: 'git-status', key: 'drafts' } as const, { commit: '', branch: '' } as Drafts, { shape: 'drafts-1' })

/** How long a success stays in the pane. */
const RESULT_MS = 15_000
/** Network steps get longer than a look at the repository. */
const NETWORK_MS = 120_000

async function dictNow($: EngineInterface) {
  return DICTS[asLang(await read($, lang).catch(() => DEFAULT_LANG))]
}

// ---------- reading git, one read at a time ----------

let inFlight: Promise<void> | undefined
let isAgain = false

/** Reads git now; a call while a read runs asks for one more read after it, not a second one beside it. */
function refresh($: EngineInterface): Promise<void> {
  if (inFlight) {
    isAgain = true
    return inFlight
  }
  inFlight = (async () => {
    await update($, isBusy, () => true)
    try {
      do {
        isAgain = false
        const s = await readSnap($, await $.clock.now())
        await update($, snap, () => s)
        await rereadDiff($, s)
      } while (isAgain)
    } finally {
      await update($, isBusy, () => false).catch(() => undefined)
    }
  })().finally(() => {
    inFlight = undefined
  })
  return inFlight
}

/** An open diff follows its file: read again while it is changed, closed once it is not. */
async function rereadDiff($: EngineInterface, s: GitSnap) {
  const open = await read($, diff)
  if (!open) return
  const f = s.files.find(x => x.path === open.path)
  if (!f) return void (await update($, diff, () => null))
  const fresh = await readDiff($, s.root, f.path, f.area === 'untracked')
  await update($, diff, () => fresh)
}

let settle: { cancel: () => void } | undefined

/** Reads git a moment from now, once for a run of calls. */
function soon($: EngineInterface) {
  settle?.cancel()
  settle = $.clock.after(SETTLE_MS, () => void refresh($).catch(() => undefined))
}

async function toggleDiff($: EngineInterface, f: FileChange) {
  const open = await read($, diff)
  if (open?.path === f.path) return update($, diff, () => null)
  const s = await read($, snap)
  const fresh = await readDiff($, s.root, f.path, f.area === 'untracked')
  await update($, diff, () => fresh)
}

// ---------- actions ----------

/** A press on an action's button: a safe one runs now, the others wait for Confirm in the pane. */
async function ask($: EngineInterface, a: Action) {
  if (await read($, running)) return
  const s = await read($, snap)
  const d = await dictNow($)
  if (needsConfirm(a)) {
    const p = plan(a, s, d)
    if ('refusal' in p) return say($, a, false, p.refusal)
    return update($, pending, () => ({ action: a, question: questionOf(a, s, d) }))
  }
  await act($, a)
}

async function confirm($: EngineInterface) {
  const p = await read($, pending)
  await update($, pending, () => null)
  if (p) await act($, p.action)
}

async function say($: EngineInterface, a: Action, isOk: boolean, text: string) {
  const at = await $.clock.now().catch(() => 0)
  await update($, result, () => ({ kind: a.kind, isOk, text, at }))
  // A success fades after a while; a failure stays until the next action.
  if (isOk) $.clock.after(RESULT_MS, () => void update($, result, r => (r?.at === at ? null : r)).catch(() => undefined))
}

/** Runs an action's git steps in order, stopping at the first that fails, then reads git again. */
async function act($: EngineInterface, a: Action) {
  if (await read($, running)) return
  const d = await dictNow($)
  const s = await read($, snap)
  if (a.kind === 'create' && !isBranchName(a.branch)) return say($, a, false, fill(d.act.badName, { b: a.branch }))
  const p = plan(a, s, d)
  if ('refusal' in p) return say($, a, false, p.refusal)
  await update($, result, () => null)
  try {
    for (const step of p.steps) {
      await update($, running, () => step[0] ?? 'git')
      const isNetwork = ['fetch', 'pull', 'push'].includes(step[0] ?? '')
      const r = await git($, step, s.root, isNetwork ? NETWORK_MS : 30_000)
      if (r.exitCode !== 0)
        return await say($, a, false, fill(d.act.failed, { x: step[0], e: firstLine(r.stderr || r.stdout) || `exit ${r.exitCode}` }))
    }
    const branch = 'branch' in a ? a.branch : s.branch
    const n = 'paths' in a ? a.paths.length : undefined
    await say($, a, true, fill(d.act.done[a.kind], { b: branch, x: 'into' in a ? a.into : undefined, n }))
    if (a.kind === 'commit') await update($, drafts, x => ({ ...x, commit: '' }))
    if (a.kind === 'create') await update($, drafts, x => ({ ...x, branch: '' }))
  } finally {
    await update($, running, () => '').catch(() => undefined)
    await refresh($).catch(() => undefined)
  }
}

// ---------- the pane and the language ----------

const isPaneUp = async ($: EngineInterface) => (await $.ui.panes()).some(p => p.id === PANE)

async function setPane($: EngineInterface, isOpen: boolean) {
  await update($, isPaneWanted, () => isOpen)
  await $.store.set('isPaneWanted', isOpen)
  if (isOpen) {
    await $.ui.open({ id: PANE, title: (await dictNow($)).title })
    void refresh($).catch(() => undefined)
  } else await $.ui.close({ id: PANE })
}

const registerCommand = ($: EngineInterface, d: Dict) =>
  $.command.register({ name: COMMAND, description: d.command, argumentHint: '[lang en|ru|uz | refresh]' }).catch(() => undefined)

async function setLang($: EngineInterface, to: Lang) {
  await update($, lang, () => to)
  await $.store.set(LANG_KEY, to)
  const d = DICTS[to]
  if (await isPaneUp($).catch(() => false)) await $.ui.open({ id: PANE, title: d.title }).catch(() => undefined)
  await registerCommand($, d)
}

let ticker: { cancel: () => void } | undefined

// ---------- hooks ----------

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const ran = await next(e)
    const spoken = asLang(await $.store.get(LANG_KEY).catch(() => undefined))
    await update($, lang, () => spoken)
    const wanted = (await $.store.get('isPaneWanted').catch(() => undefined)) !== false
    await update($, isPaneWanted, () => wanted)
    if (wanted) void $.ui.open({ id: PANE, title: DICTS[spoken].title })
    await registerCommand($, DICTS[spoken])
    // The first read never holds up the start.
    void refresh($).catch(() => undefined)

    ticker?.cancel()
    ticker = $.clock.every(EVERY_MS, () => {
      void (async () => {
        if (await read($, isPaneWanted)) await refresh($)
      })().catch(() => undefined)
    })
    return ran
  })

  // `/git-status` shows or hides the pane; `lang ru` switches its language; `refresh` reads git now.
  on('command.run', { command: COMMAND }, async ($, e) => {
    const [word, arg] = e.args.trim().toLowerCase().split(/\s+/)
    if (word === 'lang') {
      if (!isLang(arg)) return { text: (await dictNow($)).usage }
      await setLang($, arg)
      return { text: DICTS[arg].langSet }
    }
    const d = await dictNow($)
    if (word === 'refresh') {
      await refresh($)
      return { text: d.refreshed }
    }
    if (word) return { text: d.usage }
    const isOpen = !(await isPaneUp($))
    await setPane($, isOpen)
    return { text: isOpen ? d.paneShown : d.paneHidden }
  })

  // Closing the pane with its own close mark counts as hiding it, in the sessions after too.
  on('ui.close', async ($, e, next) => {
    const ran = await next(e)
    if (e.id === PANE && e.origin.kind === 'person') {
      await update($, isPaneWanted, () => false)
      await $.store.set('isPaneWanted', false)
    }
    return ran
  }).catch(($, e, next) => next(e))

  // A call that may have changed files or refs: read git again once it is done.
  on('tool.call', async ($, e, next) => {
    const ran = await next(e)
    if (CHANGING_TOOLS.has(e.tool)) soon($)
    return ran
  }).catch(($, e, next) => next(e))

  on('turn.complete', async ($, e, next) => {
    const ran = await next(e)
    soon($)
    return ran
  }).catch(($, e, next) => next(e))

  on('ui.render', { component: 'Pane', requestId: PANE }, ($, e) => drawPane($, e))
}

// ---------- drawing ----------

const AREAS: ChangeArea[] = ['conflict', 'staged', 'unstaged', 'untracked']

const AREA_TONE: Record<ChangeArea, [Color, Tint]> = {
  conflict: ['error', 'red'],
  staged: ['success', 'green'],
  unstaged: ['warning', 'orange'],
  untracked: ['inactive', 'gray'],
}

const LEVEL_TONE: Record<Warning['level'], [Color, Tint, string]> = {
  error: ['error', 'red', '⛔'],
  warn: ['warning', 'orange', '⚠'],
  info: ['suggestion', 'blue', 'ℹ'],
}

async function drawPane($: EngineInterface, e: RenderInput) {
  const { Box, Button, Text, isTerminal, tone, Row, Card } = kit($, e)
  const { Input } = $.ui.resolve(e)
  const s = await read($, snap)
  const asking = await read($, pending)
  const done = await read($, result)
  const doing = await read($, running)
  const draft = await read($, drafts)
  /** A button that runs an action: a press away, or a Confirm away for those that ask. */
  const ActBtn = ({ k, label, action }: { k: string; label: string; action: Action }) => (
    <Button key={k} label={label} onPress={() => void ask($, action).catch(() => undefined)} />
  )
  /** A small text button inside a row: a file's stage mark, a branch's delete. */
  const Small = ({ k, label, mark, color, action }: { k: string; label: string; mark: string; color?: Color; action: Action }) => (
    <Button key={k} label={label} plain onPress={() => void ask($, action).catch(() => undefined)}>
      <Text color={color ?? tone('claude', 'blue')} size="footnote">
        {mark}
      </Text>
    </Button>
  )
  const open = await read($, diff)
  const busy = await read($, isBusy)
  const spoken = asLang(await read($, lang))
  const d = DICTS[spoken]
  const now = await $.clock.now().catch(() => s.at)

  // ---- the top row: when git was read, the refresh button, the languages
  const refreshBtn = (
    <Button key="refresh" label={d.refresh} plain onPress={() => void refresh($).catch(() => undefined)}>
      <Text color={tone('claude', 'blue')}>{busy ? '…' : '↻'}</Text>
    </Button>
  )
  const langButtons = isTerminal ? (
    LANGS.map(l => (
      <Button key={`lang-${l}`} label={DICTS[l].name} plain onPress={() => setLang($, l)}>
        <Text color={l === spoken ? 'claude' : undefined} weight={l === spoken ? 'bold' : 'regular'} dimColor={l !== spoken}>
          {l.toUpperCase()}
        </Text>
      </Button>
    ))
  ) : (
    <Box flexDirection="row" borderStyle="round" borderColor={SURFACE.segment} backgroundColor={SURFACE.segment}>
      {LANGS.map(l => (
        <Box paddingX={1} backgroundColor={l === spoken ? SURFACE.selected : undefined}>
          <Button key={`lang-${l}`} label={DICTS[l].name} plain onPress={() => setLang($, l)}>
            <Text weight={l === spoken ? 'semibold' : 'regular'} dimColor={l !== spoken} size="footnote">
              {l.toUpperCase()}
            </Text>
          </Button>
        </Box>
      ))}
    </Box>
  )
  const top = (
    <Box flexDirection="row" justifyContent="space-between" alignItems="center" gap={1}>
      <Box flexDirection="row" gap={1} flexShrink={1}>
        {refreshBtn}
        <Text dimColor size="footnote" wrap="truncate-end">
          {s.at === 0 ? d.reading : fill(d.updated, { x: agoText(d, now - s.at) })}
        </Text>
      </Box>
      <Box flexDirection="row" gap={1} flexShrink={0}>
        {langButtons}
      </Box>
    </Box>
  )

  // ---- what an action is doing, how the last one went, or the Confirm it waits for
  const strip = asking ? (
    <Box flexDirection="column" borderStyle="round" borderColor={tone('warning', 'orange')} backgroundColor={isTerminal ? undefined : 'rgba(255, 159, 10, 0.12)'} paddingX={1}>
      <Text wrap="wrap" weight={isTerminal ? 'bold' : 'semibold'}>
        {asking.question}
      </Text>
      <Box flexDirection="row" gap={1} justifyContent="flex-end">
        <Button key="cancel" label={d.act.cancel} onPress={() => void update($, pending, () => null).catch(() => undefined)} />
        <Button key="confirm" label={d.act.confirm} onPress={() => void confirm($).catch(() => undefined)} />
      </Box>
    </Box>
  ) : doing ? (
    <Text dimColor>{fill(d.act.running, { x: doing })}</Text>
  ) : done ? (
    <Text wrap="wrap" color={done.isOk ? tone('success', 'green') : tone('error', 'red')}>
      {done.isOk ? '✓' : '✗'} {done.text}
    </Text>
  ) : null

  if (!s.isRepo)
    return (
      <Box flexDirection="column" gap={1}>
        {top}
        {s.at === 0 ? null : (
          <Card icon="🌿" title={d.notRepo} accent="inactive" tint="gray" glyph="branch">
            <Text dimColor wrap="wrap">
              {s.error ? fill(d.failed, { x: s.error }) : d.notRepoHint}
            </Text>
          </Card>
        )}
      </Box>
    )

  // ---- warnings
  const warnings =
    s.warnings.length === 0 ? null : (
      <Card icon="⚠" title={d.warnings} accent={worstTone(s.warnings)} tint={s.warnings.some(w => w.level === 'error') ? 'red' : 'orange'} glyph="alert">
        {s.warnings.map(w => {
          const [term, tint, mark] = LEVEL_TONE[w.level]
          return (
            <Box flexDirection="row" gap={1}>
              <Text color={tone(term, tint)}>{mark}</Text>
              <Text wrap="wrap" color={w.level === 'info' ? undefined : tone(term, tint)}>
                {fill(d.warning[w.kind], { n: w.arg, x: w.arg })}
              </Text>
            </Box>
          )
        })}
      </Card>
    )

  // ---- the branch
  const sync =
    !s.upstream
      ? d.noUpstream
      : s.ahead === 0 && s.behind === 0
        ? `${s.upstream} · ${d.inSync}`
        : `${s.upstream} · ${[s.ahead > 0 ? `↑${s.ahead}` : '', s.behind > 0 ? `↓${s.behind}` : ''].filter(Boolean).join(' ')}`
  const branchCard = (
    <Card icon="🌿" title={d.branch} accent="claude" tint="indigo" glyph="branch">
      <Text size={isTerminal ? 'heading' : 'title'} weight={isTerminal ? 'bold' : 'semibold'} wrap="truncate-end" color={isTerminal ? 'claude' : undefined}>
        {s.branch ?? `${d.detached} ${s.head ?? ''}`}
      </Text>
      <Row k={d.upstream} v={sync} color={s.behind > 0 ? tone('warning', 'orange') : undefined} />
      {s.lastCommit ? <Row k={d.lastCommit} v={`${s.lastCommit.hash} ${s.lastCommit.subject}`} /> : null}
      {s.mainBranch && s.mainBranch !== s.branch ? <Row k={d.mainIs} v={s.mainBranch} /> : null}
      {s.stashes > 0 ? <Row k={d.stashes} v={String(s.stashes)} /> : null}
      <Box flexDirection="row" gap={1} flexWrap="wrap" marginTop={1}>
        <ActBtn k="fetch" label={d.act.fetch} action={{ kind: 'fetch' }} />
        {s.upstream ? <ActBtn k="pull" label={s.behind > 0 ? `${d.act.pull} ↓${s.behind}` : d.act.pull} action={{ kind: 'pull' }} /> : null}
        {s.branch ? <ActBtn k="push" label={s.ahead > 0 ? `${d.act.push} ↑${s.ahead}` : d.act.push} action={{ kind: 'push' }} /> : null}
        {canMerge(s) && s.branch && s.mainBranch ? (
          <ActBtn k="merge" label={fill(d.act.merge, { x: s.mainBranch })} action={{ kind: 'merge', branch: s.branch, into: s.mainBranch }} />
        ) : null}
      </Box>
    </Card>
  )

  // ---- the changed files, by area, each a press away from its diff
  const n = countAreas(s.files)
  const summary = AREAS.filter(a => n[a] > 0).map(a => {
    const [term, tint] = AREA_TONE[a]
    return (
      <Text color={tone(term, tint)} size="footnote">
        {`${d.area[a]} ${n[a]}`}
      </Text>
    )
  })
  const fileRow = (f: FileChange) => {
    const [term, tint] = AREA_TONE[f.area]
    const isOpen = open?.path === f.path
    return (
      <Box flexDirection="column">
        <Box flexDirection="row" justifyContent="space-between" gap={1}>
          <Box flexShrink={1}>
            <Button key={`file-${f.area}-${f.path}`} label={`${isOpen ? d.hideDiff : d.showDiff} ${f.path}`} plain onPress={() => void toggleDiff($, f).catch(() => undefined)}>
              <Box flexDirection="row" gap={1}>
                <Text dimColor>{isOpen ? '▾' : '▸'}</Text>
                <Text color={tone(term, tint)} weight="bold">
                  {f.code}
                </Text>
                <Text wrap="truncate-start">{f.from ? `${f.from} → ${f.path}` : f.path}</Text>
              </Box>
            </Button>
          </Box>
          <Box flexShrink={0}>
            {f.area === 'staged' ? (
              <Small k={`unstage-${f.path}`} label={`${d.act.unstage} ${f.path}`} mark="−" action={{ kind: 'unstage', paths: [f.path] }} />
            ) : (
              <Small k={`stage-${f.path}`} label={`${d.act.stage} ${f.path}`} mark="+" action={{ kind: 'stage', paths: [f.path] }} />
            )}
          </Box>
        </Box>
        {isOpen && open ? diffView(open) : null}
      </Box>
    )
  }
  const diffView = (o: OpenDiff) => (
    <Box flexDirection="column" mono paddingLeft={2}>
      {o.lines.length === 0 ? <Text dimColor>{d.noDiff}</Text> : null}
      {o.lines.map(l => (
        <Text
          wrap="truncate-end"
          size="footnote"
          color={l.startsWith('+') ? tone('success', 'green') : l.startsWith('-') ? tone('error', 'red') : l.startsWith('@@') ? tone('suggestion', 'teal') : undefined}
          dimColor={!l.startsWith('+') && !l.startsWith('-') && !l.startsWith('@@')}
        >
          {l === '' ? ' ' : l}
        </Text>
      ))}
      {o.isCut ? <Text dimColor>{fill(d.diffCut, { n: MAX_DIFF_LINES })}</Text> : null}
    </Box>
  )
  // A file both staged and changed again shows once, in its first area: its diff is against HEAD.
  const seen = new Set<string>()
  const changesCard = (
    <Card
      icon="📄"
      title={d.changes}
      accent={s.files.length > 0 ? 'warning' : 'success'}
      tint="orange"
      glyph="file"
      aside={
        <Box flexDirection="row" gap={1}>
          {s.files.length > 0 ? <Small k="stash" label={d.act.stash} mark={d.act.stash} action={{ kind: 'stash' }} /> : null}
          {s.stashes > 0 ? <Small k="pop" label={d.act.pop} mark={d.act.pop} action={{ kind: 'pop' }} /> : null}
        </Box>
      }
    >
      {s.files.length === 0 ? (
        <Text color={tone('success', 'green')}>✓ {d.clean}</Text>
      ) : (
        <Box flexDirection="column">
          <Box flexDirection="row" gap={2} flexWrap="wrap">
            {summary}
          </Box>
          {AREAS.filter(a => n[a] > 0).flatMap(a => {
            const list = s.files.filter(f => f.area === a && !seen.has(f.path))
            for (const f of list) seen.add(f.path)
            if (list.length === 0) return []
            return [
              <Box flexDirection="column">
                <Box flexDirection="row" justifyContent="space-between" gap={1}>
                  <Text dimColor size="footnote">
                    {d.area[a]}
                  </Text>
                  {list.length > 1 ? (
                    a === 'staged' ? (
                      <Small k="unstage-all" label={d.act.unstageAll} mark={d.act.unstageAll} action={{ kind: 'unstage', paths: list.map(f => f.path) }} />
                    ) : (
                      <Small k={`stage-all-${a}`} label={`${d.act.stageAll}: ${d.area[a]}`} mark={d.act.stageAll} action={{ kind: 'stage', paths: list.map(f => f.path) }} />
                    )
                  ) : null}
                </Box>
                {list.slice(0, MAX_FILES).map(fileRow)}
                {list.length > MAX_FILES ? <Text dimColor>{fill(d.more, { n: list.length - MAX_FILES })}</Text> : null}
              </Box>,
            ]
          })}
          {n.staged > 0 ? (
            <Box marginTop={1}>
              <Input
                key="commit-msg"
                placeholder={d.act.commitHint}
                value={draft.commit}
                submitLabel={d.act.commit}
                onInput={v => void update($, drafts, x => ({ ...x, commit: v })).catch(() => undefined)}
                onSubmit={v => void act($, { kind: 'commit', message: v }).catch(() => undefined)}
              />
            </Box>
          ) : null}
        </Box>
      )}
    </Card>
  )

  // ---- local branches and what is not pushed
  const ordered = [...s.branches].sort((a, b) => Number(b.isCurrent) - Number(a.isCurrent) || b.at - a.at)
  const main = s.mainBranch ?? 'main'
  const branchesCard = (
    <Card icon="🌳" title={d.branches} accent="suggestion" tint="teal" glyph="tree">
      {ordered.slice(0, MAX_BRANCHES).map(b => {
        const state = b.isGone
          ? { text: d.gone, color: tone('warning', 'orange') }
          : b.name === s.mainBranch
            ? { text: b.ahead || b.behind ? arrows(b.ahead, b.behind) : '', color: undefined }
            : b.isMerged
              ? { text: `✓ ${d.merged}`, color: tone('success', 'green') }
              : b.aheadOfMain !== undefined
                ? { text: fill(d.notMerged, { n: b.aheadOfMain, b: main }), color: tone('warning', 'orange') }
                : { text: '', color: undefined }
        const track = b.upstream ? arrows(b.ahead, b.behind) : '∅'
        return (
          <Box flexDirection="row" justifyContent="space-between" gap={1}>
            {b.isCurrent ? (
              <Box flexDirection="row" gap={1} flexShrink={1}>
                <Text color={tone('claude', 'indigo')}>●</Text>
                <Text weight="bold" wrap="truncate-end">
                  {b.name}
                </Text>
                {track && b.name !== s.mainBranch ? <Text dimColor>{track}</Text> : null}
              </Box>
            ) : (
              <Box flexShrink={1}>
                <Button key={`switch-${b.name}`} label={`${d.act.switchTo} ${b.name}`} plain onPress={() => void ask($, { kind: 'switch', branch: b.name }).catch(() => undefined)}>
                  <Box flexDirection="row" gap={1}>
                    <Text>○</Text>
                    <Text wrap="truncate-end">{b.name}</Text>
                    {track && b.name !== s.mainBranch ? <Text dimColor>{track}</Text> : null}
                  </Box>
                </Button>
              </Box>
            )}
            <Box flexDirection="row" flexShrink={0} gap={1}>
              <Text color={state.color} size="footnote">
                {state.text}
              </Text>
              {isDeletable(b, s) ? (
                <Small k={`delete-${b.name}`} label={`${d.act.delete} ${b.name}`} mark="✕" color={tone('error', 'red')} action={{ kind: 'delete', branch: b.name }} />
              ) : null}
            </Box>
          </Box>
        )
      })}
      {ordered.length > MAX_BRANCHES ? <Text dimColor>{fill(d.moreBranches, { n: ordered.length - MAX_BRANCHES })}</Text> : null}
      <Box marginTop={1}>
        <Input
          key="new-branch"
          label={`${d.act.newBranch}:`}
          placeholder={fill(d.act.newBranchHint, { b: s.mainBranch ?? 'HEAD' })}
          value={draft.branch}
          submitLabel={d.act.create}
          onInput={v => void update($, drafts, x => ({ ...x, branch: v })).catch(() => undefined)}
          onSubmit={v => void act($, { kind: 'create', branch: v.trim() }).catch(() => undefined)}
        />
      </Box>
      <Box flexDirection="column" marginTop={1}>
        <Text dimColor size="footnote">
          {s.upstream ? `${d.unpushed} (${s.upstream})` : fill(d.notInMain, { b: main })}
        </Text>
        {s.unpushed.length === 0 ? (
          <Text color={tone('success', 'green')}>✓ {d.noUnpushed}</Text>
        ) : (
          s.unpushed.map(c => (
            <Box flexDirection="row" gap={1}>
              <Text color={tone('warning', 'yellow')} mono>
                {c.hash}
              </Text>
              <Text wrap="truncate-end">{c.subject}</Text>
            </Box>
          ))
        )}
      </Box>
    </Card>
  )

  return (
    <Box flexDirection="column" gap={1}>
      {top}
      {strip}
      {warnings}
      {branchCard}
      {changesCard}
      {branchesCard}
    </Box>
  )
}

/** The current branch has commits main does not: it can be merged there. */
const canMerge = (s: GitSnap) => {
  const cur = s.branches.find(b => b.isCurrent)
  return !!cur && !!s.mainBranch && cur.name !== s.mainBranch && (cur.aheadOfMain ?? 0) > 0
}

/**
 * A branch that is merged into main, not main itself, not checked out, and with nothing its
 * upstream lacks: `git branch -d` would take it (it refuses one ahead of its upstream).
 */
const isDeletable = (b: BranchInfo, s: GitSnap) => b.isMerged && !b.isCurrent && b.name !== s.mainBranch && b.ahead === 0

const arrows = (ahead: number, behind: number) =>
  ahead === 0 && behind === 0 ? '=' : [ahead > 0 ? `↑${ahead}` : '', behind > 0 ? `↓${behind}` : ''].filter(Boolean).join(' ')

const worstTone = (w: readonly Warning[]): Color =>
  w.some(x => x.level === 'error') ? 'error' : w.some(x => x.level === 'warn') ? 'warning' : 'suggestion'
