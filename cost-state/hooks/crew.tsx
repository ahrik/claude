import { atom, read, update } from 'claude-code'
import type { AgentInfo, EngineInterface, RenderInput } from 'claude-code'

import type { Crew, Hero, HeroStatus, ThemeId } from '../types'
import { addFx, playing, readAlerts } from './alerts'
import type { Chapter } from './chapters'
import { confettiSvg, fallSvg, levelUpFx, withFx } from './fx'
import { fill, say, VERB } from './i18n'
import type { Dict } from './i18n'
import { APPLE, levelTone } from './look'
import { heroLine, rankIndex, rankMark, rankOf, thinkLine, titleIndex, waitLine } from './lines'
import { emojiOf, ENVOY, spriteSvg } from './sprites'
import { GUILD_GLYPH } from './theme'
import { kit, levelColor, short } from './ui'

const initial: Crew = {
  frame: 0,
  now: 0,
  main: { isWorking: false, since: 0, actions: 0 },
  agents: [],
}

// Change the tag when Crew changes shape: it declines what an older version stored.
const crew = atom({ plugin: 'cost-stats', key: 'crew' } as const, initial, { shape: 'crew-2' })

// ---------- look ----------

const SPIN = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏']
const STATUS_ICON: Record<HeroStatus, string> = {
  pending: '⌛',
  running: '',
  waiting: '⏳',
  idle: '💤',
  completed: '🏆',
  failed: '💥',
  killed: '☠',
}
const STATUS_COLOR: Record<HeroStatus, string> = {
  pending: 'warning',
  running: 'claude',
  waiting: 'warning',
  idle: 'suggestion',
  completed: 'success',
  failed: 'error',
  killed: 'error',
}

/** The same, in Apple's system colors, where the pane draws sprites. */
const STATUS_TONE: Record<HeroStatus, string> = {
  pending: APPLE.orange,
  running: APPLE.blue,
  waiting: APPLE.orange,
  idle: APPLE.gray,
  completed: APPLE.green,
  failed: APPLE.red,
  killed: APPLE.red,
}

const isActive = (s: HeroStatus) => s === 'running' || s === 'pending' || s === 'waiting'

/** A little race track: a moving streak while running, a full one at the finish. */
const track = (status: HeroStatus, frame: number, width: number) => {
  if (status === 'completed') return '━'.repeat(width)
  if (status === 'failed' || status === 'killed') return '━'.repeat(Math.floor(width / 2)) + '╳' + '·'.repeat(width - Math.floor(width / 2) - 1)
  if (status !== 'running') return '·'.repeat(width)
  const streak = 3
  const pos = frame % (width + streak)
  let out = ''
  for (let i = 0; i < width; i++) out += i < pos && i >= pos - streak ? '━' : i === pos ? '▶' : '·'
  return out
}

const trackColor = (status: HeroStatus) =>
  status === 'completed' ? 'success' : status === 'failed' || status === 'killed' ? 'error' : status === 'running' ? 'claude' : 'inactive'

const dur = (ms: number, u: Dict['unit']) => {
  const s = Math.max(0, Math.floor(ms / 1000))
  if (s < 60) return `${s}${u.s}`
  const m = Math.floor(s / 60)
  return m < 60 ? `${m}${u.m} ${s % 60}${u.s}` : `${Math.floor(m / 60)}${u.h} ${m % 60}${u.m}`
}

/** The desktop app's tool that starts a session of its own: its heroes are the guild's envoys. */
const START_SESSION = 'mcp__ccd_session__start_session'

const capital = (word: string) => word.charAt(0).toUpperCase() + word.slice(1)

const base = (p: string) => p.split('/').filter(Boolean).pop() ?? p

/**
 * What a tool call is doing, in a few words. Its own words are marks (`VERB`), put in the
 * pane's language when drawn: the language may change while the tool runs.
 */
const describe = (e: Record<string, unknown>) => {
  const tool = String(e.tool ?? '')
  const str = (k: string) => (typeof e[k] === 'string' ? (e[k] as string) : '')
  switch (tool) {
    case 'Bash':
      return `⌨ ${str('description') || str('command')}`
    case 'Read':
      return `📖 ${base(str('file_path'))}`
    case 'Edit':
    case 'Write':
    case 'NotebookEdit':
      return `✏️ ${base(str('file_path') || str('notebook_path'))}`
    case 'Grep':
      return `🔎 ${str('pattern')}`
    case 'Glob':
      return `🗂 ${str('pattern')}`
    case 'WebSearch':
      return `${VERB.raven}: ${str('query')}`
    case 'WebFetch':
      return `🌐 ${str('url')}`
    case 'Agent':
    case 'Task':
      return `${VERB.hire}: ${str('description')}`
    case START_SESSION:
      return str('title') ? `${VERB.sendEnvoy}: ${str('title')}` : `${VERB.sendEnvoy}`
    default:
      return `🛠 ${tool.replace(/^mcp__[^_]+(?:_[^_]+)*?__/, '')}`
  }
}

// ---------- live bookkeeping (module memory: starts over on reload) ----------

const doingOf = new Map<string, string>() // agentId -> current tool
const actionsOf = new Map<string, number>()
const endedAt = new Map<string, number>()
const KEEP_FINISHED_MS = 90_000

// ---------- envoys: sessions of their own, started from this one ----------
// `$.agent.list()` holds this process's loops alone; a session the desktop app starts runs in a
// process of its own, so the guild learns of it from what this session reads: the tool's answer
// when it starts, the app's note when it ends a turn, and a SendMessage that sends it back out.

// An envoy whose name is unknown keeps '' and is drawn as the language's word for envoy.
type Envoy = { id: string; name: string; status: HeroStatus; startTime: number; endedAt?: number }
const envoys = new Map<string, Envoy>()

// The answer reads `(session_id: local_…)`, or `(session_id: local_…, name: …)` for a named one.
const STARTED = /Started session "(.*?)" \(session_id: (local_[\w-]+)/
const BACK = /The session "(.*?)" you started \((local_[\w-]+)\) finished a turn/g

/** Every string a value holds, joined: a tool's answer or a row's blocks, whatever their shape. */
const textOf = (v: unknown): string =>
  typeof v === 'string'
    ? v
    : Array.isArray(v)
      ? v.map(textOf).join('\n')
      : v && typeof v === 'object'
        ? Object.values(v).map(textOf).join('\n')
        : ''

let ticker: { cancel: () => void } | undefined
let quietTicks = 0

async function refresh($: EngineInterface, bumpFrame: boolean) {
  const now = await $.clock.now()
  const list: AgentInfo[] = await $.agent.list().catch(() => [])
  const usage = await $.session.usage().catch(() => undefined)

  const agents: Hero[] = []
  for (const a of list) {
    const status = a.status as HeroStatus
    if (!isActive(status) && status !== 'idle') {
      const at = endedAt.get(a.id) ?? now
      endedAt.set(a.id, at)
      if (now - at > KEEP_FINISHED_MS) continue
    }
    const name = a.name ?? a.description ?? a.type
    const label = a.label.split('\n')[0]?.trim() ?? ''
    agents.push({
      id: a.id,
      name,
      type: a.type,
      status,
      // Its tool while it works, else its own label where that says more than its name.
      doing: (isActive(status) && doingOf.get(a.id)) || (label !== name ? label : ''),
      startTime: a.startTime,
      ctxPercent: a.contextWindowSize ? Math.round((a.tokenCount / a.contextWindowSize) * 100) : undefined,
      actions: actionsOf.get(a.id) ?? 0,
    })
  }
  for (const v of envoys.values()) {
    if (!isActive(v.status) && now - (v.endedAt ?? now) > KEEP_FINISHED_MS) continue
    agents.push({ id: v.id, name: v.name, type: ENVOY, status: v.status, doing: '', startTime: v.startTime, actions: 0 })
  }
  agents.sort((x, y) => Number(isActive(y.status)) - Number(isActive(x.status)) || x.startTime - y.startTime)

  let anyActive = false
  let fresh: Crew | undefined
  await update($, crew, c => {
    anyActive = c.main.isWorking || agents.some(a => isActive(a.status))
    fresh = {
      ...c,
      now,
      frame: bumpFrame ? c.frame + 1 : c.frame,
      agents,
      main: { ...c.main, ctxPercent: usage?.context.percent, usd: usage?.cost?.usd ?? c.main.usd },
    }
    return fresh
  })
  if (fresh) noticeChanges($, fresh)
  return anyActive
}

// What each hero was when last seen, to cheer a new rank and mourn a fall (module memory).
const rankSeen = new Map<string, number>()
const statusSeen = new Map<string, HeroStatus>()

/** A hero whose rank went up plays a level-up; one that failed or was stopped, a fall. */
function noticeChanges($: EngineInterface, c: Crew) {
  const heroes = [{ id: 'main', type: 'main', actions: c.main.actions, status: 'running' as HeroStatus }, ...c.agents]
  for (const h of heroes) {
    if (h.type !== ENVOY) {
      const rank = rankIndex(h.actions)
      const was = rankSeen.get(h.id)
      rankSeen.set(h.id, rank)
      if (was !== undefined && rank > was) void addFx($, { kind: 'levelUp', hero: h.id }).catch(() => undefined)
    }
    const before = statusSeen.get(h.id)
    statusSeen.set(h.id, h.status)
    const isDown = h.status === 'failed' || h.status === 'killed'
    if (before !== undefined && before !== h.status && isDown) void addFx($, { kind: 'fall', hero: h.id }).catch(() => undefined)
  }
}

/** Animates while anyone works; rests once everyone is still. */
function wake($: EngineInterface) {
  quietTicks = 0
  if (ticker) return
  ticker = $.clock.every(400, () => {
    void refresh($, true).then(active => {
      quietTicks = active ? 0 : quietTicks + 1
      if (quietTicks > 3) {
        ticker?.cancel()
        ticker = undefined
      }
    }, () => undefined)
  })
}

// ---------- hooks ----------

export async function crewStart($: EngineInterface) {
  ticker?.cancel()
  ticker = undefined
  await refresh($, false).catch(() => undefined)
  // The title the session starts with needs no fanfare; only one earned from here on does.
  await update($, crew, c => ({ ...c, main: { ...c.main, titled: c.main.titled ?? titleIndex(c.main.usd) } })).catch(
    () => undefined,
  )
}

export function crewPrompt($: EngineInterface) {
  void (async () => {
    const now = await $.clock.now()
    await update($, crew, c => ({
      ...c,
      // The title reached so far is announced by now: the next promotion is the one to cheer.
      main: { ...c.main, isWorking: true, since: now, doing: undefined, titled: titleIndex(c.main.usd) },
    }))
    wake($)
  })().catch(() => undefined)
}

/** Before a tool runs: who does what. Returns what to pass to crewToolDone. */
export function crewTool($: EngineInterface, e: Record<string, unknown> & { agentId?: string }) {
  const what = describe(e)
  const who = e.agentId
  void (async () => {
    if (who) {
      doingOf.set(who, what)
      actionsOf.set(who, (actionsOf.get(who) ?? 0) + 1)
    } else {
      await update($, crew, c => ({ ...c, main: { ...c.main, doing: what, actions: c.main.actions + 1 } }))
    }
    wake($)
  })().catch(() => undefined)
  return { who, what }
}

export function crewToolDone($: EngineInterface, t: { who?: string; what: string }) {
  if (t.who) {
    if (doingOf.get(t.who) === t.what) doingOf.delete(t.who)
    return
  }
  void update($, crew, c => (c.main.doing === t.what ? { ...c, main: { ...c.main, doing: undefined } } : c)).catch(
    () => undefined,
  )
}

/**
 * After a tool answered: a session the desktop app started joins the guild as an envoy, and one
 * sent a message goes back out. An offer the person has yet to take starts nothing.
 */
export function crewAnswered($: EngineInterface, e: Record<string, unknown>, answer: unknown) {
  void (async () => {
    const now = await $.clock.now()
    if (e.tool === START_SESSION) {
      const m = STARTED.exec(textOf(answer))
      if (!m?.[2]) return
      const name = (typeof e.title === 'string' && e.title) || m[1] || ''
      envoys.set(m[2], { id: m[2], name, status: 'running', startTime: now })
    } else if (e.tool === 'SendMessage' && typeof e.to === 'string') {
      const v = envoys.get(e.to)
      if (!v) return
      envoys.set(v.id, { ...v, status: 'running', startTime: now, endedAt: undefined })
    } else return
    wake($)
  })().catch(() => undefined)
}

/** A row of the main conversation: the app's note that an envoy ended a turn brings it back. */
export function crewRow($: EngineInterface, content: unknown) {
  const text = textOf(content)
  if (!text.includes('you started (local_')) return
  void (async () => {
    const now = await $.clock.now()
    for (const [, name, id] of text.matchAll(BACK)) {
      if (!id) continue
      const v = envoys.get(id)
      // The same note can come by two doors: the first one counts.
      if (v?.status === 'completed') continue
      // One started from a card the person pressed is heard of here first.
      envoys.set(id, { id, name: v?.name || name || '', status: 'completed', startTime: v?.startTime ?? now, endedAt: now })
    }
    wake($)
  })().catch(() => undefined)
}

export function crewWake($: EngineInterface) {
  wake($)
}

export async function crewTurnDone($: EngineInterface, agentId?: string) {
  if (!agentId) {
    await update($, crew, c => ({ ...c, main: { ...c.main, isWorking: false, doing: undefined } }))
  }
  await refresh($, false).catch(() => undefined)
}

/** A hero's sprite, or its fall, with a level-up laid over it while one plays. */
const spriteOf = (hero: Hero, isMain: boolean, isFalling: boolean, isLevelUp: boolean, theme: ThemeId) => {
  const tier = rankIndex(hero.actions)
  if (isFalling) return fallSvg(hero.type, isMain, tier, theme)
  const sprite = spriteSvg(hero.type, hero.status, isMain, tier, theme)
  return isLevelUp ? withFx(sprite, levelUpFx()) : sprite
}

/**
 * The crew section drawn at the bottom of the cost pane: a header, then each hero in a gap
 * and two rows, and the rows it takes. Off the terminal each hero is a pixel sprite in motion
 * beside its rows; the terminal shows its emoji and a little race track. Its words are `d`'s,
 * its sprites and emoji `theme`'s, its sign and home `chapter`'s.
 * `maxRows`, when given, caps the heroes shown so the section and its frame fit in it.
 */
export async function renderCrew(
  $: EngineInterface,
  e: RenderInput,
  d: Dict,
  theme: ThemeId,
  chapter: Chapter,
  cols: number,
  isWorkingNow: boolean,
  maxRows?: number,
) {
  const { Box, Text, Svg, Meter, Tile, isTerminal } = kit($, e)
  const c = await read($, crew)
  const isWorking = isWorkingNow || c.main.isWorking
  const fx = await readAlerts($).catch(() => undefined)
  const now = await $.clock.now().catch(() => c.now)
  const fxOf = (id: string) => (fx ? playing(fx, now, undefined, id).map(ev => ev.kind) : [])
  const isPromoted = fx ? playing(fx, now).some(ev => ev.kind === 'promote' || ev.kind === 'chapter') : false

  const mainHero: Hero = {
    id: 'main',
    name: 'Claude',
    type: 'main',
    status: isWorking ? 'running' : 'idle',
    doing: isWorking ? (c.main.doing ?? thinkLine(d, c.main)) : waitLine(d, c.main),
    startTime: c.main.since,
    ctxPercent: c.main.ctxPercent,
    actions: c.main.actions,
  }
  // Frame 2 + header 1 + the "+N in reserve" row 1; each hero takes 3 (a gap and two rows).
  const fit = maxRows === undefined ? 8 : Math.floor((maxRows - 4) / 3)
  const heroes = [mainHero, ...c.agents].slice(0, Math.max(1, Math.min(8, fit)))
  const extra = 1 + c.agents.length - heroes.length

  const inPlay = [mainHero, ...c.agents].filter(hero => isActive(hero.status)).length
  const done = c.agents.filter(hero => hero.status === 'completed').length
  const laneW = Math.max(6, Math.min(14, Math.floor(cols / 3)))
  const withSprites = !isTerminal && Svg !== undefined
  const hpW = withSprites ? Math.max(4, Math.min(7, Math.floor((cols - 1) / 6))) : Math.max(4, Math.min(8, Math.floor(cols / 6)))

  // Every hero is one gap and two one-line rows, so the section's height is known before drawing.
  const rows = 1 + heroes.length * 3 + (extra > 0 ? 1 : 0)
  // A promotion's or a new chapter's confetti and crown, over the header and the first hero.
  const confettiW = Math.max(10, cols - 4)
  const confetti =
    isPromoted && withSprites && Svg ? (
      <Box position="absolute" top={0} left={0} width={confettiW} height={4}>
        <Svg source={confettiSvg()} alt="🎉" width={confettiW * 7} height={Math.round((confettiW * 7 * 24) / 60)} isInteractive />
      </Box>
    ) : null
  const tree = (
    <Box flexDirection="column">
      {confetti}
      {withSprites ? (
        <Box flexDirection="row" justifyContent="space-between">
          <Box flexDirection="row" gap={1} alignItems="center" flexShrink={1}>
            <Tile icon={chapter.sign} tint="purple" glyph={GUILD_GLYPH[theme]} />
            <Box flexShrink={0}>
              <Text weight="semibold">{d.guild}</Text>
            </Box>
            <Box flexShrink={1}>
              <Text dimColor size="footnote" wrap="truncate-end">
                {chapter.name}
              </Text>
            </Box>
          </Box>
          <Box flexDirection="row" gap={1} flexShrink={0}>
            {inPlay > 0 && (
              <Text color={APPLE.blue} size="footnote">
                {fill(d.onQuest, inPlay)}
              </Text>
            )}
            {done > 0 && (
              <Text color={APPLE.green} size="footnote">
                🏆 {done}
              </Text>
            )}
          </Box>
        </Box>
      ) : (
        <Box flexDirection="row" justifyContent="space-between">
          <Box flexDirection="row" gap={1} flexShrink={1}>
            <Box flexShrink={0}>
              <Text weight="bold" color="claude">
                {chapter.sign} {d.guild}
              </Text>
            </Box>
            <Box flexShrink={1}>
              <Text dimColor wrap="truncate-end">
                {chapter.name}
              </Text>
            </Box>
          </Box>
          <Box flexDirection="row" gap={1} flexShrink={0}>
            {inPlay > 0 && <Text color="claude">⚔ {fill(d.onQuest, inPlay)}</Text>}
            {done > 0 && <Text color="success">🏆 {done}</Text>}
          </Box>
        </Box>
      )}
      {heroes.map(hero => {
        const isOn = isActive(hero.status)
        const isMain = hero.id === 'main'
        const elapsed = isOn && hero.startTime > 0 && c.now > 0 ? dur(c.now - hero.startTime, d.unit) : ''
        const stats = [hero.actions > 0 ? `⚡${hero.actions}` : '', elapsed].filter(Boolean).join(' ')
        const doing = say(isMain ? hero.doing : heroLine(d, hero), d)
        const name = hero.name || (hero.type === ENVOY ? capital(d.envoy) : hero.type)
        // An envoy's actions happen in its own session: it is named for its errand, not ranked.
        const rankName = hero.type === ENVOY ? d.envoy : rankOf(d, hero.actions)
        const plays = fxOf(hero.id)
        const isLevelUp = plays.includes('levelUp')
        const isFalling = plays.includes('fall')
        const rank = `· ${rankName}${isLevelUp ? ' ⬆' : ''}`
        const color = withSprites ? STATUS_TONE[hero.status] : STATUS_COLOR[hero.status]
        const hp =
          hero.ctxPercent === undefined ? null : (
            <Meter percent={100 - hero.ctxPercent} width={hpW} color={withSprites ? levelTone(hero.ctxPercent) : levelColor(hero.ctxPercent)} />
          )

        if (withSprites && Svg) {
          return (
            <Box flexDirection="row" gap={1}>
              {/* The sprite stands as tall as the gap and the two rows; its margins are empty, so six columns hold its 44 px. */}
              <Box flexShrink={0} width={6} height={3} justifyContent="center" alignItems="center">
                <Svg
                  source={spriteOf(hero, isMain, isFalling, isLevelUp, theme)}
                  alt={`${name}, ${rankName}: ${d.statusWord[hero.status]}`}
                  width={44}
                  height={44}
                  isInteractive
                />
              </Box>
              <Box flexDirection="column" height={3} justifyContent="flex-end" flexGrow={1} flexShrink={1}>
                <Box flexDirection="row" justifyContent="space-between" gap={1}>
                  {/* The rank gives way before the name does. */}
                  <Box flexDirection="row" gap={1} flexShrink={1}>
                    <Box flexShrink={1}>
                      <Text weight={isOn || isMain ? 'bold' : 'regular'} dimColor={!isOn && !isMain} wrap="truncate-end">
                        {name}
                      </Text>
                    </Box>
                    <Box flexShrink={1000}>
                      <Text dimColor size="footnote" wrap="truncate-end">
                        {rank}
                      </Text>
                    </Box>
                  </Box>
                  <Box flexDirection="row" gap={1} flexShrink={0} alignItems="center">
                    {hp}
                    {stats ? (
                      <Text dimColor tabular size="footnote">
                        {stats}
                      </Text>
                    ) : null}
                  </Box>
                </Box>
                {/* The dot's color is the status; the words say it, or what the hero is doing. */}
                <Box flexDirection="row" gap={1}>
                  <Box flexShrink={0}>
                    <Text color={color} size="footnote">
                      ●
                    </Text>
                  </Box>
                  <Box flexShrink={1}>
                    <Text dimColor={!isOn} size="footnote" wrap="truncate-end">
                      {short(doing, cols)}
                    </Text>
                  </Box>
                </Box>
              </Box>
            </Box>
          )
        }

        const icon = hero.status === 'running' ? (SPIN[c.frame % SPIN.length] ?? '⠋') : STATUS_ICON[hero.status]
        // No sprite here to wear the rank: a master and a legend carry a mark by it instead.
        const mark = rankMark(hero.actions)
        return (
          <Box flexDirection="column" marginTop={1}>
            <Box flexDirection="row" justifyContent="space-between">
              <Box flexDirection="row" gap={1} flexShrink={1}>
                <Box flexShrink={1}>
                  <Text bold={isOn} dimColor={!isOn && !isMain} wrap="truncate-end">
                    {emojiOf(hero.type, theme)} {name}
                  </Text>
                </Box>
                <Box flexShrink={4}>
                  <Text dimColor wrap="truncate-end">
                    {mark ? `${rank} ${mark}` : rank}
                  </Text>
                </Box>
              </Box>
              <Box flexShrink={0}>
                <Text dimColor>
                  {stats} <Text color={color}>{icon}</Text>
                </Text>
              </Box>
            </Box>
            <Box flexDirection="row">
              <Box flexShrink={0}>
                <Text color={trackColor(hero.status)}>{track(hero.status, c.frame, laneW)} </Text>
              </Box>
              <Box flexShrink={1}>
                <Text dimColor={!isOn} wrap="truncate-end">
                  {short(doing, cols)}
                </Text>
              </Box>
            </Box>
          </Box>
        )
      })}
      {extra > 0 && <Text dimColor>{fill(d.reserve, extra)}</Text>}
    </Box>
  )
  return { tree, rows }
}
