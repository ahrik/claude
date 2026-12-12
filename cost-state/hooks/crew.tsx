import { atom, read, update } from 'claude-code'
import type { AgentInfo, EngineInterface, RenderInput } from 'claude-code'

import type { Crew, Hero, HeroStatus } from '../types'

const initial: Crew = {
  frame: 0,
  now: 0,
  main: { isWorking: false, since: 0, actions: 0 },
  agents: [],
}

// Change the tag when Crew changes shape: it declines what an older version stored.
const crew = atom({ plugin: 'cost-stats', key: 'crew' } as const, initial, { shape: 'crew-1' })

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
const STATUS_WORD: Record<HeroStatus, string> = {
  pending: 'на старте',
  running: 'в деле',
  waiting: 'ждёт',
  idle: 'отдыхает',
  completed: 'финишировал',
  failed: 'упал',
  killed: 'остановлен',
}
const SPRITES: Record<string, string> = {
  main: '🧙',
  Explore: '🔭',
  Plan: '🧭',
  'general-purpose': '🤖',
  claude: '🦾',
  teammate: '👾',
}
const SPARE = ['🦊', '🐙', '🦉', '🐝', '🦄', '🐉', '🐢', '🦖']

const sprite = (type: string) => {
  const known = SPRITES[type]
  if (known) return known
  let hash = 0
  for (const c of type) hash = (hash * 31 + c.charCodeAt(0)) | 0
  return SPARE[Math.abs(hash) % SPARE.length] ?? '🤖'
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

const dur = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000))
  if (s < 60) return `${s}с`
  const m = Math.floor(s / 60)
  return m < 60 ? `${m}м ${s % 60}с` : `${Math.floor(m / 60)}ч ${m % 60}м`
}

const short = (text: string, n: number) => {
  const one = text.replace(/\s+/g, ' ').trim()
  return one.length > n ? one.slice(0, Math.max(1, n - 1)) + '…' : one
}

const base = (p: string) => p.split('/').filter(Boolean).pop() ?? p

/** What a tool call is doing, in a few words. */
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
      return `🌐 ${str('query')}`
    case 'WebFetch':
      return `🌐 ${str('url')}`
    case 'Agent':
    case 'Task':
      return `📣 зовёт: ${str('description')}`
    default:
      return `🛠 ${tool.replace(/^mcp__[^_]+(?:_[^_]+)*?__/, '')}`
  }
}

// ---------- live bookkeeping (module memory: starts over on reload) ----------

const doingOf = new Map<string, string>() // agentId -> current tool
const actionsOf = new Map<string, number>()
const endedAt = new Map<string, number>()
const KEEP_FINISHED_MS = 90_000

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
    agents.push({
      id: a.id,
      name: a.name ?? a.description ?? a.type,
      type: a.type,
      status,
      doing: (isActive(status) && doingOf.get(a.id)) || a.label.split('\n')[0] || a.description,
      startTime: a.startTime,
      ctxPercent: a.contextWindowSize ? Math.round((a.tokenCount / a.contextWindowSize) * 100) : undefined,
      actions: actionsOf.get(a.id) ?? 0,
    })
  }
  agents.sort((x, y) => Number(isActive(y.status)) - Number(isActive(x.status)) || x.startTime - y.startTime)

  let anyActive = false
  await update($, crew, c => {
    anyActive = c.main.isWorking || agents.some(a => isActive(a.status))
    return {
      ...c,
      now,
      frame: bumpFrame ? c.frame + 1 : c.frame,
      agents,
      main: { ...c.main, ctxPercent: usage?.context.percent },
    }
  })
  return anyActive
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
}

export function crewPrompt($: EngineInterface) {
  void (async () => {
    const now = await $.clock.now()
    await update($, crew, c => ({ ...c, main: { ...c.main, isWorking: true, since: now, doing: undefined } }))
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

export function crewWake($: EngineInterface) {
  wake($)
}

export async function crewTurnDone($: EngineInterface, agentId?: string) {
  if (!agentId) {
    await update($, crew, c => ({ ...c, main: { ...c.main, isWorking: false, doing: undefined } }))
  }
  await refresh($, false).catch(() => undefined)
}

/**
 * The crew section drawn at the bottom of the cost pane: two rows a hero, and the rows
 * it takes. `maxRows`, when given, caps the heroes shown so the section and its frame fit in it.
 */
export async function renderCrew(
  $: EngineInterface,
  e: RenderInput,
  cols: number,
  isWorkingNow: boolean,
  maxRows?: number,
) {
  const { Box, Text } = $.ui.resolve(e)
  const c = await read($, crew)
  const isWorking = isWorkingNow || c.main.isWorking

  const mainHero: Hero = {
    id: 'main',
    name: 'Claude',
    type: 'main',
    status: isWorking ? 'running' : 'idle',
    doing: isWorking ? (c.main.doing ?? '💭 думает…') : 'ждёт твоего хода',
    startTime: c.main.since,
    ctxPercent: c.main.ctxPercent,
    actions: c.main.actions,
  }
  // Frame 2 + header 1 + the "+N ещё" row 1; each hero takes 3 (a gap and two rows).
  const fit = maxRows === undefined ? 8 : Math.floor((maxRows - 4) / 3)
  const heroes = [mainHero, ...c.agents].slice(0, Math.max(1, Math.min(8, fit)))
  const extra = 1 + c.agents.length - heroes.length

  const inPlay = [mainHero, ...c.agents].filter(hero => isActive(hero.status)).length
  const done = c.agents.filter(hero => hero.status === 'completed').length
  const laneW = Math.max(6, Math.min(14, Math.floor(cols / 3)))

  // Every hero is one gap and two one-line rows, so the section's height is known before drawing.
  const rows = 1 + heroes.length * 3 + (extra > 0 ? 1 : 0)
  const tree = (
    <Box flexDirection="column">
      <Box flexDirection="row" justifyContent="space-between">
        <Text bold color="claude">
          🎮 ЭКИПАЖ
        </Text>
        <Text>
          <Text color="claude">⚔ {inPlay}</Text>
          {done > 0 ? <Text color="success"> 🏆 {done}</Text> : ''}
        </Text>
      </Box>
      {heroes.map(hero => {
        const isOn = isActive(hero.status)
        const icon = hero.status === 'running' ? (SPIN[c.frame % SPIN.length] ?? '⠋') : STATUS_ICON[hero.status]
        const elapsed = isOn && hero.startTime > 0 && c.now > 0 ? dur(c.now - hero.startTime) : ''
        const stats = [hero.actions > 0 ? `⚡${hero.actions}` : '', elapsed].filter(Boolean).join(' ')
        const doing = isOn || hero.status === 'idle' ? hero.doing : STATUS_WORD[hero.status]
        return (
          <Box flexDirection="column" marginTop={1}>
            <Box flexDirection="row" justifyContent="space-between">
              <Box flexShrink={1}>
                <Text bold={isOn} dimColor={!isOn && hero.id !== 'main'} wrap="truncate-end">
                  {sprite(hero.type)} {hero.name}
                </Text>
              </Box>
              <Box flexShrink={0}>
                <Text dimColor>
                  {stats} <Text color="claude">{icon}</Text>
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
      {extra > 0 && <Text dimColor>+{extra} ещё</Text>}
    </Box>
  )
  return { tree, rows }
}
