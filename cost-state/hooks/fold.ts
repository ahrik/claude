import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'

import type { CardId, Folded } from '../types'

/**
 * Which of the pane's cards the person folded to their one line. A press on a card's title folds
 * or unfolds it; the choice is kept in `$.store`, so every session after opens the same way.
 */

export const CARD_IDS = ['spend', 'ctx', 'tips', 'limits', 'activity', 'skills', 'allTime'] as const satisfies readonly CardId[]

const folded = atom({ plugin: 'cost-stats', key: 'folded' } as const, {} as Folded, { shape: 'folded-1' })

const FOLDED_KEY = 'foldedCards'

const isCard = (k: string): k is CardId => (CARD_IDS as readonly string[]).includes(k)

/** A stored value as the folded cards: anything else counts as none folded. */
const asFolded = (v: unknown): Folded => {
  if (!v || typeof v !== 'object') return {}
  const out: Folded = {}
  for (const [k, x] of Object.entries(v as Record<string, unknown>)) if (isCard(k) && x === true) out[k] = true
  return out
}

/** The folded cards as the person left them, in this session or an earlier one. */
export async function loadFolded($: EngineInterface) {
  const kept = asFolded(await $.store.get(FOLDED_KEY).catch(() => undefined))
  await update($, folded, () => kept)
}

export async function readFolded($: EngineInterface): Promise<Folded> {
  return read($, folded).catch(() => ({}))
}

/** Folds a card to its line, or opens it again; kept for the sessions after. */
export async function toggleFold($: EngineInterface, id: CardId) {
  const isFolded = (await readFolded($))[id] === true
  // Only this card changes in what is stored: a card another session folded since stays folded.
  const next: Folded = { ...asFolded(await $.store.get(FOLDED_KEY).catch(() => undefined)) }
  if (isFolded) delete next[id]
  else next[id] = true
  await update($, folded, () => next)
  await $.store.set(FOLDED_KEY, next)
}
