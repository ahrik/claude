import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'

import type { Lang, ThemeId } from '../types'
import { CYBERPUNK } from './cyberpunk'
import { DICTS } from './i18n'
import type { Dict } from './i18n'
import type { GlyphName } from './look'
import { STAR_WARS } from './star-wars'

/**
 * The guild's theme: who its heroes are and how they speak. `fantasy` is the pane's own, the words
 * of i18n.ts and the sprites of sprites.ts; another theme lays its own over them, in every
 * language. The person picks one at the bottom of the pane or with `/spend theme`, and the choice
 * is kept in `$.store`.
 */

export const THEMES = ['fantasy', 'starwars', 'cyberpunk'] as const satisfies readonly ThemeId[]
export const DEFAULT_THEME: ThemeId = 'fantasy'

/** The guild's sign in each theme: its emoji, and the glyph on its tile where the pane draws one. */
export const SIGNS: Record<ThemeId, { emoji: string; glyph: GlyphName }> = {
  fantasy: { emoji: '🛡', glyph: 'shield' },
  starwars: { emoji: '🌌', glyph: 'sparkles' },
  cyberpunk: { emoji: '🌃', glyph: 'bolt' },
}

export const isTheme = (v: unknown): v is ThemeId => typeof v === 'string' && (THEMES as readonly string[]).includes(v)

/** A stored value as a theme; anything else is the default. */
export const asTheme = (v: unknown): ThemeId => (isTheme(v) ? v : DEFAULT_THEME)

/** The words a theme changes: the guild's, and those of the alarms that speak of mana. */
export type ThemeWords = Pick<
  Dict,
  | 'guild'
  | 'onQuest'
  | 'reserve'
  | 'envoy'
  | 'raven'
  | 'hire'
  | 'sendEnvoy'
  | 'titles'
  | 'ranks'
  | 'wait'
  | 'waitLowMana'
  | 'think'
  | 'thinkLowMana'
  | 'busy'
  | 'done'
  | 'onStatus'
  | 'envoyAway'
  | 'envoyBack'
  | 'busyAny'
  | 'doneAny'
  | 'idleLowMana'
> & { fx: Pick<Dict['fx'], 'toastCtx' | 'barCtx' | 'limitBack' | 'bannerCtxWarn' | 'bannerCtxCritical'> }

const lay = (d: Dict, w: ThemeWords): Dict => ({ ...d, ...w, fx: { ...d.fx, ...w.fx } })

const laid = (w: Record<Lang, ThemeWords>): Record<Lang, Dict> => ({
  en: lay(DICTS.en, w.en),
  ru: lay(DICTS.ru, w.ru),
  uz: lay(DICTS.uz, w.uz),
})

const THEMED: Record<ThemeId, Record<Lang, Dict>> = {
  fantasy: DICTS,
  starwars: laid(STAR_WARS),
  cyberpunk: laid(CYBERPUNK),
}

/** The words of a language, as the theme says them. */
export const wordsOf = (lang: Lang, theme: ThemeId): Dict => THEMED[theme][lang]

// ---------- the person's choice ----------

const theme = atom({ plugin: 'cost-stats', key: 'theme' } as const, DEFAULT_THEME)

const THEME_KEY = 'theme'

/** The theme as the person left it, in this session or an earlier one. */
export async function loadTheme($: EngineInterface) {
  const kept = asTheme(await $.store.get(THEME_KEY).catch(() => undefined))
  await update($, theme, () => kept)
}

export async function readTheme($: EngineInterface): Promise<ThemeId> {
  return asTheme(await read($, theme).catch(() => DEFAULT_THEME))
}

/** Puts the guild in a theme, in this session and the next ones. */
export async function setTheme($: EngineInterface, to: ThemeId) {
  await update($, theme, () => to)
  await $.store.set(THEME_KEY, to)
}
