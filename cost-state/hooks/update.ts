import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'

import type { UpdateState } from '../types'

// ---------- a newer version of the plugin, and updating to it ----------
// The pane reads the version it runs from its own plugin.json and the published one from the
// repository's main branch, when the session starts and once an hour after. Only a newer
// published version shows the button; any failure to learn either version shows nothing.

/** The plugin as the marketplace knows it: what `claude plugin update` takes. */
export const PLUGIN_ID = 'cost-stats@my-claude-mods'

/** The published manifest: the version on the repository's main branch. */
export const REMOTE_MANIFEST = 'https://raw.githubusercontent.com/ahrik/claude/main/cost-state/.claude-plugin/plugin.json'

/** How often the published version is looked up again. */
export const CHECK_EVERY_MS = 3600_000

/** The command that updates the plugin, as a person would type it in a terminal. */
export const UPDATE_ARGV = ['claude', 'plugin', 'update', PLUGIN_ID, '--json'] as const

export const updateState = atom({ plugin: 'cost-stats', key: 'update' } as const, { state: 'idle' } as UpdateState, {
  shape: 'update-1',
})

/** The update's state now, for the pane to draw. */
export function readUpdate($: EngineInterface) {
  return read($, updateState)
}

const SEMVER = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/

/**
 * Compares two versions as semver: below 0 when `a` is older, above 0 when newer, 0 when the
 * same; NaN when either is not a version. A pre-release is older than its release; pre-release
 * labels compare as text, which is enough here.
 */
export function compareVersions(a: string, b: string): number {
  const x = SEMVER.exec(a.trim())
  const y = SEMVER.exec(b.trim())
  if (!x || !y) return NaN
  for (const i of [1, 2, 3]) {
    const d = Number(x[i]) - Number(y[i])
    if (d !== 0) return Math.sign(d)
  }
  const [p, q] = [x[4], y[4]]
  if (p === q) return 0
  if (p === undefined) return 1
  if (q === undefined) return -1
  return p < q ? -1 : 1
}

/** Whether `remote` is a newer version than `local`; false when either is unknown. */
export const isNewer = (remote?: string, local?: string) =>
  remote !== undefined && local !== undefined && compareVersions(remote, local) > 0

const versionOf = (json: string): string | undefined => {
  const v = (JSON.parse(json) as { version?: unknown }).version
  return typeof v === 'string' && SEMVER.test(v.trim()) ? v.trim() : undefined
}

/** The version this session runs: the plugin's own manifest. */
export async function localVersion($: EngineInterface) {
  return versionOf(await $.fs.read(`${$.plugin.root}/.claude-plugin/plugin.json`))
}

/** The published version; undefined on any network or parse failure. */
export async function remoteVersion($: EngineInterface) {
  try {
    const res = await $.http.fetch(REMOTE_MANIFEST, { timeoutMs: 15_000 })
    return res.ok ? versionOf(res.text) : undefined
  } catch {
    return undefined
  }
}

/**
 * Looks both versions up again. An update already run keeps its state, unless the session now
 * runs another version (a reload after it) or a version newer than the one it installed is out.
 */
export async function checkUpdate($: EngineInterface) {
  const [local, remote] = await Promise.all([localVersion($).catch(() => undefined), remoteVersion($)])
  await update($, updateState, (u): UpdateState => {
    const isStale =
      u.state !== 'running' && ((u.local !== undefined && local !== u.local) || (u.state === 'done' && isNewer(remote, u.installed)))
    return isStale ? { state: 'idle', local, remote } : { ...u, local, remote }
  })
}

let checker: { cancel: () => void } | undefined

/** Checks now, then once an hour; a reload starts over. Never fails: no button is the worst. */
export function startUpdateChecks($: EngineInterface) {
  checker?.cancel()
  checker = undefined
  void checkUpdate($).catch(() => undefined)
  try {
    checker = $.clock.every(CHECK_EVERY_MS, () => void checkUpdate($).catch(() => undefined))
  } catch {
    // No timer: the session start's look is the only one.
  }
}

/** What `claude plugin update --json` prints: one line, its last. */
type UpdateReport = { outcome?: string; updateOutcome?: string; newVersion?: string; message?: string; error?: string }

const reportOf = (stdout: string): UpdateReport | undefined => {
  const line = stdout.trim().split('\n').pop()
  if (!line) return undefined
  try {
    return JSON.parse(line) as UpdateReport
  } catch {
    return undefined
  }
}

/** One line of what went wrong, short enough for the pane. */
const oneLine = (text: string) => text.replace(/\s+/g, ' ').trim().slice(0, 160)

/**
 * Updates the plugin through Claude Code's own CLI, as `claude plugin update` in a terminal:
 * the same marketplace, scope and checks. It takes effect once the session restarts.
 */
export async function runUpdate($: EngineInterface) {
  let isBusy = false
  await update($, updateState, (u): UpdateState => {
    isBusy = u.state === 'running'
    return isBusy ? u : { ...u, state: 'running', error: undefined }
  })
  if (isBusy) return
  const { local, remote } = await read($, updateState)
  try {
    const run = await $.process.run(UPDATE_ARGV, { timeoutMs: 180_000 })
    const report = reportOf(run.stdout)
    const got = report?.newVersion
    // Updated now, or already installed by an earlier run: either way a restart brings it.
    const isDone =
      run.exitCode === 0 && report?.outcome === 'ok' && (report.updateOutcome === 'updated' || isNewer(got, local))
    if (isDone) {
      await update($, updateState, (u): UpdateState => ({ ...u, state: 'done', installed: got ?? remote, error: undefined }))
      return
    }
    const why = report?.message ?? report?.error ?? (run.stderr || run.stdout || `exit ${run.exitCode}`)
    await update($, updateState, (u): UpdateState => ({ ...u, state: 'failed', error: oneLine(why) }))
  } catch (err) {
    await update($, updateState, (u): UpdateState => ({ ...u, state: 'failed', error: oneLine(err instanceof Error ? err.message : String(err)) }))
  }
}
