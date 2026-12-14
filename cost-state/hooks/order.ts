import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'

import type { CardId, CardOrder } from '../types'
import { CARD_IDS } from './fold'

/**
 * The order of the pane's cards. "⇅ Order" under the cards puts ↑ ↓ on every card's title; a press
 * moves the card past its neighbour. The order is kept in `$.store`, so every session after opens
 * the same way; the switch itself is this session's.
 */

const DEFAULT: readonly CardId[] = CARD_IDS

const fresh = (cards: CardId[] = [...DEFAULT]): CardOrder => ({ cards, isEditing: false })

const order = atom({ plugin: 'cost-stats', key: 'order' } as const, fresh(), { shape: 'order-1' })

const ORDER_KEY = 'cardOrder'

const isCard = (k: unknown): k is CardId => typeof k === 'string' && (DEFAULT as readonly string[]).includes(k)

/** A stored value as an order of every card: known ones once each, then any missing in their default place at the end. */
export const asOrder = (v: unknown): CardId[] => {
  const kept = Array.isArray(v) ? [...new Set(v.filter(isCard))] : []
  return [...kept, ...DEFAULT.filter(id => !kept.includes(id))]
}

export const isDefaultOrder = (cards: readonly CardId[]) => cards.every((id, i) => id === DEFAULT[i])

/** The order as the person left it, in this session or an earlier one. */
export async function loadOrder($: EngineInterface) {
  const kept = asOrder(await $.store.get(ORDER_KEY).catch(() => undefined))
  await update($, order, o => ({ ...o, cards: kept }))
}

export async function readOrder($: EngineInterface): Promise<CardOrder> {
  return read($, order).catch(() => fresh())
}

/** "⇅ Order": shows or hides ↑ ↓ on the cards' titles. */
export async function toggleOrdering($: EngineInterface) {
  await update($, order, o => ({ ...o, isEditing: !o.isEditing }))
}

/**
 * ↑ or ↓: the card trades places with the nearest card above or below it that is drawn now, so a
 * card that is not shown (Limits, before any limit is known) never makes a press do nothing.
 */
export async function moveCard($: EngineInterface, id: CardId, dir: -1 | 1, visible: readonly CardId[]) {
  const cards = [...(await readOrder($)).cards]
  const from = cards.indexOf(id)
  if (from < 0) return
  let to = from + dir
  while (to >= 0 && to < cards.length && !visible.includes(cards[to] as CardId)) to += dir
  if (to < 0 || to >= cards.length) return
  ;[cards[from], cards[to]] = [cards[to] as CardId, id]
  await update($, order, o => ({ ...o, cards }))
  await $.store.set(ORDER_KEY, cards)
}

/** The cards go back to where they started. */
export async function resetOrder($: EngineInterface) {
  await update($, order, o => ({ ...o, cards: [...DEFAULT] }))
  await $.store.set(ORDER_KEY, [...DEFAULT])
}
