import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'

import type { CardId, Folded } from '../types'

/**
 * Which of the pane's cards are folded to their one line. Until the person presses a card's title,
 * only Context and Limits are open; a press folds or unfolds the card, and the choice is kept in
 * `$.store`, so every session after opens the same way.
 */

/** Every card, in the pane's first order. */
export const CARD_IDS = ['ctx', 'limits', 'skills', 'tips', 'spend', 'activity', 'allTime'] as const satisfies readonly CardId[]

/** The cards open until the person folds them; the rest start folded. */
const OPEN_BY_DEFAULT: readonly CardId[] = ['ctx', 'limits']

/** What the person chose per card: true folded, false open; a card not in it is as by default. */
type Choices = Partial<Record<CardId, boolean>>

/** The cards folded, given the person's choices. */
const resolve = (c: Choices): Folded => {
  const out: Folded = {}
  for (const id of CARD_IDS) if (c[id] ?? !OPEN_BY_DEFAULT.includes(id)) out[id] = true
  return out
}

const folded = atom({ plugin: 'cost-stats', key: 'folded' } as const, resolve({}), { shape: 'folded-1' })

const FOLDED_KEY = 'foldedCards'

const isCard = (k: string): k is CardId => (CARD_IDS as readonly string[]).includes(k)

/** A stored value as the person's choices: anything else counts as none made. */
const asChoices = (v: unknown): Choices => {
  if (!v || typeof v !== 'object') return {}
  const out: Choices = {}
  for (const [k, x] of Object.entries(v as Record<string, unknown>)) if (isCard(k) && typeof x === 'boolean') out[k] = x
  return out
}

/** The folded cards as the person left them, in this session or an earlier one. */
export async function loadFolded($: EngineInterface) {
  const kept = resolve(asChoices(await $.store.get(FOLDED_KEY).catch(() => undefined)))
  await update($, folded, () => kept)
}

export async function readFolded($: EngineInterface): Promise<Folded> {
  return read($, folded).catch(() => resolve({}))
}

/** Folds a card to its line, or opens it again; kept for the sessions after. */
export async function toggleFold($: EngineInterface, id: CardId) {
  const isFolded = (await readFolded($))[id] === true
  // Only this card changes in what is stored: a card another session folded since stays folded.
  const next: Choices = { ...asChoices(await $.store.get(FOLDED_KEY).catch(() => undefined)), [id]: !isFolded }
  await update($, folded, () => resolve(next))
  await $.store.set(FOLDED_KEY, next)
}
