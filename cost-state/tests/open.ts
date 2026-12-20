import { CARD_IDS } from '../hooks/fold'

/** Every card opened by the person, so a test not about folding sees each card's body. */
export const ALL_OPEN = Object.fromEntries(CARD_IDS.map(id => [id, false]))

/** A key's value in a test's store; the folded cards, when the test has not set them, are all open. */
export const kept = (store: Record<string, unknown>, key: string) =>
  key === 'foldedCards' && !(key in store) ? ALL_OPEN : store[key]
