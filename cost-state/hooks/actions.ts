import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'

import type { Actions } from '../types'
import type { Dict } from './i18n'

/**
 * What the pane's action buttons do: compact the conversation (now, or once Claude's turn ends),
 * compact with the prompt box's draft as the summary's focus, stop the running turn, and start a
 * new conversation after a second press.
 */

const actions = atom({ plugin: 'cost-stats', key: 'actions' } as const, { isClearArmed: false } as Actions, {
  shape: 'actions-1',
})

/** How long a first press of "new conversation" waits for the second. */
export const CLEAR_ARMED_MS = 5000

/** How often a compaction waiting on a turn's end is tried, and how far apart. */
const RETRIES = 5
const RETRY_MS = 1000

export function readActions($: EngineInterface) {
  return read($, actions)
}

const fmt = (text: string, vars: Record<string, string>) => text.replace(/\{(\w+)\}/g, (all, k: string) => vars[k] ?? all)

/** An error's own words, without the `plugin: $.noun.call:` the engine puts ahead of them. */
export const why = (err: unknown) => (err instanceof Error ? err.message : String(err)).replace(/^(?:[\w-]+: )?\$\.[\w.]+: /, '')

/** Compacts now; tells the person when a hook vetoed it or it failed. Throws nothing. */
async function compactOnce($: EngineInterface, d: Dict, instructions?: string) {
  $.ui.toast(d.act.compacting)
  const r = await $.session.compact(instructions ? { instructions } : undefined)
  if ('skip' in r && r.skip) $.ui.toast(d.act.compactSkipped)
}

/** Compacts the conversation, or, while Claude's turn runs, once it ends. */
export async function compactNow($: EngineInterface, d: Dict, instructions?: string) {
  const a = await read($, actions)
  if (a.turnId !== undefined) {
    await update($, actions, x => ({ ...x, pending: { instructions } }))
    $.ui.toast(d.act.compactQueued)
    return
  }
  await compactOnce($, d, instructions).catch(err => $.ui.toast(fmt(d.act.compactFailed, { e: why(err) })))
}

/** Compacts with the prompt box's draft as what the summary keeps, and empties the box. */
export async function compactWithFocus($: EngineInterface, d: Dict) {
  const box = await $.prompt.read()
  const text = box.text.trim()
  if (!text) {
    $.ui.toast(d.act.focusHint)
    return
  }
  await $.prompt.fill({ text: '', mode: 'replace' }).catch(() => undefined)
  await compactNow($, d, text)
}

/** Stops the main loop's running turn, if there is one. */
export async function stopTurn($: EngineInterface) {
  const { turnId } = await read($, actions)
  if (turnId === undefined) return
  await $.turn.abort({ turnId }).catch(() => undefined)
}

let disarm: { cancel: () => void } | undefined

/** The first press arms "new conversation" for a few seconds; the second runs `/clear`. */
export async function pressClear($: EngineInterface, d: Dict) {
  disarm?.cancel()
  disarm = undefined
  const { isClearArmed } = await read($, actions)
  if (!isClearArmed) {
    await update($, actions, x => ({ ...x, isClearArmed: true }))
    disarm = $.clock.after(CLEAR_ARMED_MS, () => void update($, actions, x => ({ ...x, isClearArmed: false })).catch(() => undefined))
    return
  }
  await update($, actions, x => ({ ...x, isClearArmed: false }))
  await $.command.run({ command: 'clear' }).catch(err => $.ui.toast(fmt(d.act.clearFailed, { e: why(err) })))
}

/** The main loop's turn began: the stop button shows. */
export async function noteTurnStart($: EngineInterface, turnId: string) {
  await update($, actions, x => ({ ...x, turnId }))
}

/**
 * The main loop's turn ended: the stop button goes, and a compaction asked for meanwhile runs.
 * The engine may still count the turn as running while its hooks finish, so a refused
 * compaction is tried again a few times.
 */
export async function noteTurnDone($: EngineInterface, d: Dict) {
  let pending: Actions['pending']
  await update($, actions, x => {
    pending = x.pending
    return { ...x, turnId: undefined, pending: undefined }
  })
  if (!pending) return
  const instructions = pending.instructions
  const attempt = (left: number) => {
    $.clock.after(RETRY_MS, () => {
      void (async () => {
        // A new turn began meanwhile: wait for its end instead.
        if ((await read($, actions)).turnId !== undefined) {
          await update($, actions, x => ({ ...x, pending: { instructions } }))
          return
        }
        try {
          await compactOnce($, d, instructions)
        } catch (err) {
          if (left > 1) attempt(left - 1)
          else $.ui.toast(fmt(d.act.compactFailed, { e: why(err) }))
        }
      })().catch(() => undefined)
    })
  }
  attempt(RETRIES)
}
