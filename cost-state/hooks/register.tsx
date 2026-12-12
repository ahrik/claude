import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, RenderInput, SessionUsage, SessionMeasureInput } from 'claude-code'

import type { Lang, SkillUse, Stats, Totals } from '../types'
import { crewAnswered, crewPrompt, crewRow, crewStart, crewTool, crewToolDone, crewTurnDone, crewWake, renderCrew } from './crew'
import { asLang, DEFAULT_LANG, DICTS, isLang, LANG_KEY, LANGS } from './i18n'
import type { Dict } from './i18n'
import { dur, kit, levelColor, money, short, tok } from './ui'

const PANE = 'cost-stats'

const zeroTotals = (): Totals => ({
  usd: 0,
  turns: 0,
  toolCalls: 0,
  outputTokens: 0,
  sessions: 0,
})

const initial: Stats = {
  startedAt: 0,
  now: 0,
  costUsd: 0,
  hasUnknownPrice: false,
  countedUsd: 0,
  turnStartUsd: 0,
  ctxWindow: 0,
  rateLimits: [],
  prompts: 0,
  turns: 0,
  turnMs: 0,
  tokens: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
  tools: {},
  toolCalls: 0,
  day: '',
  today: zeroTotals(),
  all: zeroTotals(),
  isSessionCounted: false,
}

// Change the tag when Stats changes shape: it declines what an older version stored.
const stats = atom({ plugin: 'cost-stats', key: 'stats' } as const, initial, {
  shape: 'stats-1',
})

// The language the pane speaks; read from $.store when the session starts, set by the control.
const lang = atom({ plugin: 'cost-stats', key: 'lang' } as const, DEFAULT_LANG)

/** The words of the pane's language now. */
async function dictNow($: EngineInterface) {
  return DICTS[asLang(await read($, lang).catch(() => DEFAULT_LANG))]
}

// ---------- formatting ----------

const dayOf = (ms: number) => {
  const d = new Date(ms)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

const hhmm = (iso?: string) => {
  if (!iso) return ''
  const d = new Date(iso)
  return Number.isNaN(d.getTime())
    ? ''
    : `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

const limitName = (d: Dict, kind: string) =>
  kind === 'five_hour' || kind === 'seven_day' || kind === 'spend_limit' ? d.limit[kind] : kind

// ---------- cross-session totals, kept in $.store ----------

type Delta = Partial<Totals>

const addTo = (t: Totals, d: Delta): Totals => ({
  usd: t.usd + (d.usd ?? 0),
  turns: t.turns + (d.turns ?? 0),
  toolCalls: t.toolCalls + (d.toolCalls ?? 0),
  outputTokens: t.outputTokens + (d.outputTokens ?? 0),
  sessions: t.sessions + (d.sessions ?? 0),
})

const asTotals = (v: unknown): Totals =>
  v && typeof v === 'object' ? addTo(zeroTotals(), v as Delta) : zeroTotals()


// Store writes run one at a time, so concurrent tool calls never lose a count.
let queue: Promise<unknown> = Promise.resolve()

function bump($: EngineInterface, d: Delta) {
  const run = queue.then(() => bumpNow($, d))
  queue = run.catch(() => undefined)
  return run
}

async function bumpNow($: EngineInterface, d: Delta) {
  const day = dayOf(await $.clock.now())
  const all = addTo(asTotals(await $.store.get('all')), d)
  const today = addTo(asTotals(await $.store.get(`day:${day}`)), d)
  await $.store.set('all', all)
  await $.store.set(`day:${day}`, today)
  await update($, stats, s => ({ ...s, day, all, today }))
}

async function loadTotals($: EngineInterface) {
  const day = dayOf(await $.clock.now())
  const all = asTotals(await $.store.get('all'))
  const today = asTotals(await $.store.get(`day:${day}`))
  await update($, stats, s => ({ ...s, day, all, today }))
}

/** Takes the engine's figures; adds any new cost to the cross-session totals. */
async function measure($: EngineInterface, u: SessionUsage | SessionMeasureInput) {
  const now = await $.clock.now()
  let gained = 0
  await update($, stats, s => {
    const usd: number = u.cost?.usd ?? s.costUsd
    // A drop means the ledger restarted (/clear): count from the new figure.
    gained = usd > s.countedUsd ? usd - s.countedUsd : 0
    return {
      ...s,
      now,
      startedAt: 'startedAt' in u ? u.startedAt : s.startedAt,
      costUsd: usd,
      hasUnknownPrice: u.cost?.hasUnknownPrice === true,
      countedUsd: usd,
      turnStartUsd: usd < s.turnStartUsd ? usd : s.turnStartUsd,
      ctxTokens: u.context?.tokens,
      ctxWindow: u.context?.window ?? s.ctxWindow,
      ctxPercent: u.context?.percent,
      cacheWarm: u.promptCache?.isWarm,
      cacheTtl: u.promptCache?.ttl,
      rateLimits: (u.rateLimits ?? []).map((r) => ({
        kind: r.kind,
        percentUsed: r.percentUsed,
        resetsAt: r.resetsAt,
      })),
    }
  })
  if (gained > 0) await bump($, { usd: gained })
  await showStatus($)
}

async function showStatus($: EngineInterface) {
  const s = await read($, stats)
  const d = await dictNow($)
  const ctx = s.ctxPercent === undefined ? '' : ` · ${d.context} ${s.ctxPercent}%`
  $.ui.status(`💰 ${money(s.costUsd)}${ctx}`)
}

let ticker: { cancel: () => void } | undefined

// Skills used: this session's counts, and all sessions' in $.store.
const skillsUsed = atom({ plugin: 'cost-stats', key: 'skills' } as const, {} as Record<string, SkillUse>, {
  shape: 'skills-1',
})

const SKILLS_KEY = 'skills'
let skillQueue: Promise<unknown> = Promise.resolve()

async function countSkill($: EngineInterface, name: string, from?: string) {
  const all = ((await $.store.get(SKILLS_KEY).catch(() => undefined)) ?? {}) as Record<string, number>
  const total = (all[name] ?? 0) + 1
  await $.store.set(SKILLS_KEY, { ...all, [name]: total })
  await update($, skillsUsed, used => ({
    ...used,
    [name]: { n: (used[name]?.n ?? 0) + 1, total, from },
  }))
}

// Whether the person wants the pane up; the toggle button flips it, kept across sessions.
const isPaneWanted = atom({ plugin: 'cost-stats', key: 'isPaneWanted' } as const, true)

async function setPane($: EngineInterface, isOpen: boolean) {
  await update($, isPaneWanted, () => isOpen)
  await $.store.set('isPaneWanted', isOpen)
  if (isOpen) await $.ui.open({ id: PANE, title: (await dictNow($)).title })
  else await $.ui.close({ id: PANE })
}

const isPaneUp = async ($: EngineInterface) => (await $.ui.panes()).some(pane => pane.id === PANE)

async function togglePane($: EngineInterface) {
  await setPane($, !(await isPaneUp($)))
}

// ---------- the language, kept across sessions ----------

const registerCommand = ($: EngineInterface, d: Dict) =>
  $.command.register({ name: 'spend', description: d.command, argumentHint: '[lang en|ru|uz]' }).catch(() => undefined)

/** Speaks `to` from now on, in this session and the next ones: the pane, its title, the band, `/spend`. */
async function setLang($: EngineInterface, to: Lang) {
  await update($, lang, () => to)
  await $.store.set(LANG_KEY, to)
  const d = DICTS[to]
  // An open id retitles the pane; a hidden pane stays hidden.
  if (await isPaneUp($).catch(() => false)) await $.ui.open({ id: PANE, title: d.title }).catch(() => undefined)
  await registerCommand($, d)
  await showStatus($).catch(() => undefined)
}

// ---------- hooks ----------

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const ran = await next(e)
    const spoken = asLang(await $.store.get(LANG_KEY).catch(() => undefined))
    await update($, lang, () => spoken)
    const d = DICTS[spoken]
    const wanted = (await $.store.get('isPaneWanted').catch(() => undefined)) !== false
    await update($, isPaneWanted, () => wanted)
    if (wanted) void $.ui.open({ id: PANE, title: d.title })
    await registerCommand($, d)

    const u = await $.session.usage()
    const s = await read($, stats)
    // On a fresh session (or a resumed one) the existing cost is not new spend.
    if (!s.isSessionCounted) {
      await update($, stats, x => ({
        ...x,
        countedUsd: u.cost?.usd ?? 0,
        turnStartUsd: u.cost?.usd ?? 0,
        isSessionCounted: true,
      }))
      await bump($, { sessions: 1 })
    }
    await loadTotals($)
    await measure($, u)
    await crewStart($)

    ticker?.cancel()
    ticker = $.clock.every(15_000, () => {
      void (async () => {
        const now = await $.clock.now()
        await update($, stats, x => ({ ...x, now }))
        const day = dayOf(now)
        if ((await read($, stats)).day !== day) await loadTotals($)
      })()
    })

    return ran
  })

  // `/spend` shows or hides the pane; `/spend lang ru` switches its language.
  on('command.run', { command: 'spend' }, async ($, e) => {
    const [word, arg] = e.args.trim().toLowerCase().split(/\s+/)
    if (word === 'lang') {
      if (!isLang(arg)) return { text: (await dictNow($)).langUsage }
      await setLang($, arg)
      return { text: DICTS[arg].langSet }
    }
    await togglePane($)
    const d = await dictNow($)
    return { text: (await read($, isPaneWanted)) ? d.paneShown : d.paneHidden }
  })

  // Bookkeeping hooks never stand in an event's way: if one fails, its `.catch` lets the event
  // go on (or keeps what `next` already settled to).

  // Closing the pane with its own close mark counts as hiding it.
  on('ui.close', async ($, e, next) => {
    const ran = await next(e)
    if (e.id === PANE && e.origin.kind === 'person') {
      await update($, isPaneWanted, () => false)
      await $.store.set('isPaneWanted', false)
    }
    return ran
  }).catch(($, e, next) => next(e))

  // A one-row band above the prompt: the session's cost and a button that shows or hides the pane.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) return next(e)
    const { Box, Button, Text } = $.ui.resolve(e)
    const s = await read($, stats)
    const isOpen = await read($, isPaneWanted)
    const d = await dictNow($)
    const ctx = s.ctxPercent === undefined ? '' : ` · ${d.context} ${s.ctxPercent}%`
    return (
      <Box flexDirection="row" gap={1}>
        <Button key="toggle" plain onPress={() => togglePane($)}>
          <Text color="claude">💰 {isOpen ? d.hideSpend : d.showSpend}</Text>
        </Button>
        <Text dimColor>
          {money(s.costUsd)}
          {ctx}
        </Text>
      </Box>
    )
  })

  on('skill.prompt', async ($, e, next) => {
    // Bookkeeping never holds up the skill; one write at a time keeps counts whole.
    const run = skillQueue.then(() => countSkill($, e.skill, e.pluginName))
    skillQueue = run.catch(() => undefined)
    return next(e)
  })

  on('session.measure', async ($, e, next) => {
    await measure($, e)
    return next(e)
  })

  on('prompt.submit', async ($, e, next) => {
    // Bookkeeping never holds up the prompt.
    void update($, stats, s => ({ ...s, prompts: s.prompts + 1, turnStartUsd: s.costUsd })).catch(() => undefined)
    crewPrompt($)
    return next(e)
  }).catch(($, e, next) => next(e))

  on('tool.call', async ($, e, next) => {
    // Bookkeeping never holds up the tool call.
    void update($, stats, s => ({
      ...s,
      toolCalls: s.toolCalls + 1,
      tools: { ...s.tools, [e.tool]: (s.tools[e.tool] ?? 0) + 1 },
    }))
      .then(() => bump($, { toolCalls: 1 }))
      .catch(() => undefined)
    const t = crewTool($, e as unknown as Record<string, unknown> & { agentId?: string })
    const ran = await next(e)
    crewToolDone($, t)
    if (!ran.deny) crewAnswered($, e as unknown as Record<string, unknown>, ran.result)
    return ran
  }).catch(($, e, next) => next(e))

  // The desktop app's note that a session started from this one ended a turn. Only rows the
  // model did not write or read back from a tool: a quote of that note must bring no one back.
  on('session.append', async ($, e, next) => {
    const isQuote = e.door === 'response' || e.door === 'tool-result' || e.door === 'tool-message'
    if (!e.agentId && !isQuote) crewRow($, e.message.content)
    return next(e)
  }).catch(($, e, next) => next(e))

  on('agent.spawn', async ($, e, next) => {
    const ran = await next(e)
    crewWake($)
    return ran
  }).catch(($, e, next) => next(e))

  on('turn.complete', async ($, e, next) => {
    const ran = await next(e)
    await crewTurnDone($, e.agentId).catch(() => undefined)
    const u = e.usage
    const isMain = !e.agentId
    await update($, stats, s => ({
      ...s,
      turns: s.turns + (isMain ? 1 : 0),
      turnMs: s.turnMs + (isMain ? e.durationMs : 0),
      tokens: u
        ? {
            input: s.tokens.input + u.input_tokens,
            output: s.tokens.output + u.output_tokens,
            cacheRead: s.tokens.cacheRead + u.cache_read_input_tokens,
            cacheWrite: s.tokens.cacheWrite + u.cache_creation_input_tokens,
          }
        : s.tokens,
    }))
    await bump($, { turns: isMain ? 1 : 0, outputTokens: u?.output_tokens ?? 0 })
    if (isMain) {
      const fresh = await $.session.usage()
      await measure($, fresh)
      await update($, stats, s => ({ ...s, lastTurnUsd: Math.max(0, s.costUsd - s.turnStartUsd) }))
    }
    return ran
  })

  // The terminal scrolls a Box of its own; the other surfaces scroll the whole tree, so there
  // the crew floats over it, moved to the window's bottom at each scroll. A Claude Code that
  // refuses the terminal's scrolling Box (this build does) floats the crew there too; on the
  // other surfaces a refused tree gets the older layout.
  on('ui.render', { component: 'Pane', requestId: PANE }, ($, e) =>
    drawPane($, e, e.surface === 'terminal' ? 'scroll' : 'float'),
  ).catch(($, e) => drawPane($, e, e.surface === 'terminal' ? 'float' : 'flow'))
}

/**
 * How the pane keeps the crew at its bottom:
 * - `scroll`: the stats scroll in a Box of their own, the crew under them stays put (terminal);
 * - `float`: the whole tree scrolls, the crew floats over it at the window's bottom (desktop);
 * - `flow`: the whole tree scrolls, a spacer pushes the crew down while there is room.
 */
type Layout = 'scroll' | 'float' | 'flow'

async function drawPane($: EngineInterface, e: RenderInput, layout: Layout) {
  const { Box, Button, Text, Card, Hero, Meter, Row, isTerminal } = kit($, e)
  const s = await read($, stats)
  const spoken = asLang(await read($, lang))
  const d = DICTS[spoken]
  const u = d.unit
  const cols = Math.max(20, (e.props as { bodyColumns?: number }).bodyColumns ?? e.viewport?.columns ?? 32)
  // Inside a card: its frame and padding take four columns.
  const inner = cols - 4
  const barW = Math.max(6, Math.min(24, inner - (isTerminal ? 6 : 0)))

  const scroll = (e.props as { scroll?: { offset?: number; bodyRows?: number } }).scroll
  const bodyRows = scroll?.bodyRows ?? 0
  const isPinned = layout !== 'flow' && bodyRows > 0
  // A pinned crew keeps to half the pane at most, so the stats keep room to show.
  const crew = await renderCrew($, e, d, cols, false, isPinned ? Math.floor(bodyRows / 2) : undefined)
  const skills = Object.entries(await read($, skillsUsed)).sort((a, b) => b[1].n - a[1].n)
  const topTools = Object.entries(s.tools)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
  const elapsed = s.startedAt > 0 && s.now > 0 ? s.now - s.startedAt : 0
  const ctxColor = s.ctxPercent === undefined ? 'inactive' : levelColor(s.ctxPercent)
  const Pair = ({ a, b }: { a: [string, string]; b: [string, string] }) => (
    <Box flexDirection="row">
      <Box width="50%" flexDirection="column" paddingRight={1}>
        <Row k={a[0]} v={a[1]} />
      </Box>
      <Box width="50%" flexDirection="column" paddingLeft={1}>
        <Row k={b[0]} v={b[1]} />
      </Box>
    </Box>
  )

  // The language control: the one spoken now stands out, the others are a press away.
  const langs = (
    <Box flexDirection="row" justifyContent="flex-end" gap={1}>
      {LANGS.map(l => (
        <Button key={`lang-${l}`} label={DICTS[l].name} plain onPress={() => setLang($, l)}>
          <Text color={l === spoken ? 'claude' : undefined} weight={l === spoken ? 'bold' : 'regular'} dimColor={l !== spoken}>
            {l.toUpperCase()}
          </Text>
        </Button>
      ))}
    </Box>
  )

  const statsTree = (
    <Box flexDirection="column" gap={1}>
      {langs}
      <Card icon="💰" title={d.spend.title} accent="claude">
        <Hero value={money(s.costUsd)} label={d.spend.session} color="success" />
        {s.lastTurnUsd !== undefined && <Row k={d.spend.lastRequest} v={money(s.lastTurnUsd)} />}
        {s.turns > 0 && <Row k={d.spend.perTurn} v={money(s.costUsd / s.turns)} />}
        <Row k={d.spend.today} v={money(s.today.usd)} />
      </Card>

      <Card icon="🧠" title={d.ctx.title} accent={ctxColor}>
        {s.ctxPercent === undefined ? (
          <Text dimColor>{d.ctx.noData}</Text>
        ) : (
          <>
            <Hero value={`${s.ctxPercent}%`} label={`${tok(s.ctxTokens ?? 0)} / ${tok(s.ctxWindow)}`} color={ctxColor} />
            <Meter percent={s.ctxPercent} width={barW} />
          </>
        )}
        {s.cacheWarm !== undefined && (
          <Row
            k={d.ctx.cache}
            v={s.cacheWarm ? `🔥 ${d.ctx.warm}${s.cacheTtl ? ` (${s.cacheTtl})` : ''}` : `🧊 ${d.ctx.cold}`}
            color={s.cacheWarm ? 'warning' : 'inactive'}
          />
        )}
        <Text dimColor size="caption">
          {d.ctx.tokens}
        </Text>
        <Pair a={[d.ctx.input, tok(s.tokens.input)]} b={[d.ctx.output, tok(s.tokens.output)]} />
        <Pair a={[d.ctx.cacheRead, tok(s.tokens.cacheRead)]} b={[d.ctx.cacheWrite, tok(s.tokens.cacheWrite)]} />
      </Card>

      {s.rateLimits.length > 0 && (
        <Card icon="⏳" title={d.limits.title} accent="warning">
          {s.rateLimits.map(r => (
            <Box flexDirection="column">
              <Row
                k={limitName(d, r.kind)}
                v={`${r.percentUsed}%${r.resetsAt ? ` · ${d.limits.resets} ${hhmm(r.resetsAt)}` : ''}`}
                color={levelColor(r.percentUsed)}
              />
              <Meter percent={r.percentUsed} width={barW} />
            </Box>
          ))}
        </Card>
      )}

      <Card icon="⚡" title={d.activity.title} accent="autoAccept">
        <Hero value={dur(elapsed, u)} label={d.activity.session} />
        <Row k={d.activity.worked} v={dur(s.turnMs, u)} />
        <Row k={d.activity.messages} v={`${s.prompts} / ${s.turns}`} />
        <Row k={d.activity.toolCalls} v={`${s.toolCalls}`} />
        {topTools.map(([name, n]) => (
          <Row k={`  › ${short(name.replace(/^mcp__.+?__/, ''), inner - 10)}`} v={`${n}`} />
        ))}
      </Card>

      <Card icon="📜" title={d.skills.title} accent="merged">
        {skills.length === 0 ? (
          <Text dimColor>{d.skills.none}</Text>
        ) : (
          <Box flexDirection="column">
            <Text dimColor size="caption">
              {d.skills.header}
            </Text>
            {skills.slice(0, 5).map(([name, use]) => (
              <Row k={`  › ${short(name, inner - 12)}`} v={`${use.n} / ${use.total}`} />
            ))}
            {skills.length > 5 ? (
              <Text dimColor>
                +{skills.length - 5} {d.skills.more}
              </Text>
            ) : null}
          </Box>
        )}
      </Card>

      <Card icon="🏛" title={d.allTime.title} accent="permission">
        <Row k={d.allTime.spent} v={money(s.all.usd)} />
        <Row k={d.allTime.sessions} v={`${s.today.sessions} / ${s.all.sessions}`} />
        <Row k={d.allTime.turns} v={`${s.all.turns}`} />
        <Row k={d.allTime.tools} v={`${s.all.toolCalls}`} />
        <Row k={d.allTime.outputTokens} v={tok(s.all.outputTokens)} />
      </Card>

      <Text dimColor size="caption">
        {d.estimate}
        {s.hasUnknownPrice ? d.unknownPrice : ''}
      </Text>
    </Box>
  )
  const crewRows = crew.rows + 2 // and the frame
  const crewBox = (
    <Box flexShrink={0} borderStyle="double" borderColor="claude" paddingX={1} flexDirection="column">
      {crew.tree}
    </Box>
  )

  if (layout === 'float' && isPinned) {
    const columns = (e.props as { bodyColumns?: number }).bodyColumns ?? cols
    return (
      <Box flexDirection="column" minHeight={bodyRows}>
        {statsTree}
        {/* Room under the stats, so the floating crew never covers their last rows. */}
        <Box flexShrink={0} height={crewRows} />
        <Box
          position="absolute"
          top={(scroll?.offset ?? 0) + bodyRows - crewRows}
          left={0}
          width={columns}
          height={crewRows}
          // An opaque fill, so the stats scrolled under it don't show through. The theme has no key for
          // the window's own ground ("background" is a teal accent, which the desktop doesn't paint);
          // inverseText is the nearest: black in a dark theme, white in a light one.
          backgroundColor="inverseText"
          borderStyle="double"
          borderColor="claude"
          paddingX={1}
          flexDirection="column"
        >
          {crew.tree}
        </Box>
      </Box>
    )
  }
  if (layout === 'scroll') {
    return (
      <Box flexDirection="column">
        <Box overflowY="scroll" flexDirection="column">
          {statsTree}
        </Box>
        {crewBox}
      </Box>
    )
  }
  return (
    <Box flexDirection="column" minHeight={bodyRows}>
      {statsTree}
      {/* Pushes the crew to the bottom of the pane while there is room. */}
      <Box flexGrow={1} minHeight={1} />
      {crewBox}
    </Box>
  )
}
