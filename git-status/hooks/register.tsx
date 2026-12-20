import { atom, read, update } from 'claude-code'
import type { Color, EngineInterface, Register, RenderInput } from 'claude-code'

import type { ChangeArea, FileChange, GitSnap, Lang, OpenDiff, Warning } from '../types'
import { emptySnap, MAX_DIFF_LINES, readDiff, readSnap } from './git'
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
  const s = await read($, snap)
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
        <Button key={`file-${f.area}-${f.path}`} label={`${isOpen ? d.hideDiff : d.showDiff} ${f.path}`} plain onPress={() => void toggleDiff($, f).catch(() => undefined)}>
          <Box flexDirection="row" gap={1}>
            <Text dimColor>{isOpen ? '▾' : '▸'}</Text>
            <Text color={tone(term, tint)} weight="bold">
              {f.code}
            </Text>
            <Text wrap="truncate-start">{f.from ? `${f.from} → ${f.path}` : f.path}</Text>
          </Box>
        </Button>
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
    <Card icon="📄" title={d.changes} accent={s.files.length > 0 ? 'warning' : 'success'} tint="orange" glyph="file">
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
                <Text dimColor size="footnote">
                  {d.area[a]}
                </Text>
                {list.slice(0, MAX_FILES).map(fileRow)}
                {list.length > MAX_FILES ? <Text dimColor>{fill(d.more, { n: list.length - MAX_FILES })}</Text> : null}
              </Box>,
            ]
          })}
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
            <Box flexDirection="row" gap={1} flexShrink={1}>
              <Text color={b.isCurrent ? tone('claude', 'indigo') : undefined}>{b.isCurrent ? '●' : '○'}</Text>
              <Text weight={b.isCurrent ? 'bold' : 'regular'} wrap="truncate-end">
                {b.name}
              </Text>
              {track && b.name !== s.mainBranch ? <Text dimColor>{track}</Text> : null}
            </Box>
            <Box flexShrink={0}>
              <Text color={state.color} size="footnote">
                {state.text}
              </Text>
            </Box>
          </Box>
        )
      })}
      {ordered.length > MAX_BRANCHES ? <Text dimColor>{fill(d.moreBranches, { n: ordered.length - MAX_BRANCHES })}</Text> : null}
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
      {warnings}
      {branchCard}
      {changesCard}
      {branchesCard}
    </Box>
  )
}

const arrows = (ahead: number, behind: number) =>
  ahead === 0 && behind === 0 ? '=' : [ahead > 0 ? `↑${ahead}` : '', behind > 0 ? `↓${behind}` : ''].filter(Boolean).join(' ')

const worstTone = (w: readonly Warning[]): Color =>
  w.some(x => x.level === 'error') ? 'error' : w.some(x => x.level === 'warn') ? 'warning' : 'suggestion'
