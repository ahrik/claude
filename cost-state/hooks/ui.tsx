import type { Color, ElementConstructor, EngineInterface, LinkProps, RenderChildren, RenderInput, SvgProps } from 'claude-code'

import { APPLE, capsuleSvg, chevronSvg, levelTone, SURFACE, tileSvg } from './look'
import type { GlyphName, Tint } from './look'

// ---------- formatting ----------

/** Dollars to the cent everywhere, so figures side by side read alike; a few mills read as under a cent. */
export const money = (usd: number) =>
  usd >= 100 ? `$${usd.toFixed(0)}` : usd > 0 && usd < 0.005 ? '<$0.01' : `$${usd.toFixed(2)}`

export const tok = (n: number) =>
  n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}M` : n >= 1000 ? `${(n / 1000).toFixed(1)}k` : `${n}`

/** The suffixes of a span's seconds, minutes and hours, in the pane's language. */
export type Units = { s: string; m: string; h: string }

/** A span in minutes and hours, as the stats show it. */
export const dur = (ms: number, u: Units) => {
  const m = Math.floor(ms / 60_000)
  if (m < 1) return `${Math.max(0, Math.floor(ms / 1000))}${u.s}`
  const h = Math.floor(m / 60)
  return h > 0 ? `${h}${u.h} ${m % 60}${u.m}` : `${m}${u.m}`
}

export const short = (text: string, n: number) => {
  const one = text.replace(/\s+/g, ' ').trim()
  return one.length > n ? one.slice(0, Math.max(1, n - 1)) + '…' : one
}

export const bar = (percent: number, width: number) => {
  const full = Math.round((clamp(percent) / 100) * width)
  return '█'.repeat(full) + '░'.repeat(Math.max(0, width - full))
}

const clamp = (percent: number) => Math.min(100, Math.max(0, percent))

/** Green while there is room, amber past half, red near the end. */
export const levelColor = (percent: number): Color =>
  percent >= 80 ? 'error' : percent >= 50 ? 'warning' : 'success'

// ---------- elements ----------

type Kids = { children?: RenderChildren }

/** A card that folds: its address, whether it is folded now, what a press on its title does. */
export type Fold = { id: string; isFolded: boolean; label: string; onToggle: () => unknown }

/**
 * The pane's building blocks for one drawing, on the surface it is drawn on: the terminal
 * gets text bars and plain frames, the others filled bars, a soft card fill and big figures.
 */
export function kit($: EngineInterface, e: RenderInput) {
  const els = $.ui.resolve(e)
  const { Box, Button, Text } = els
  const Svg = (els as { Svg?: ElementConstructor<SvgProps> }).Svg
  const Link = (els as { Link?: ElementConstructor<LinkProps> }).Link
  const isTerminal = e.surface === 'terminal'

  /** About how many CSS pixels a column of the pane is, to size a drawing to its cells. */
  const PX = 7

  /**
   * A level as a bar: block characters on the terminal; elsewhere a capsule with round ends on a
   * gray track, as Apple draws one, or filled Boxes where the surface draws no Svg.
   */
  const Meter = ({ percent, width, color }: { percent: number; width: number; color?: Color }) => {
    if (isTerminal) return <Text color={color ?? levelColor(percent)}>{bar(percent, width)}</Text>
    const fill = color ?? levelTone(percent)
    if (Svg)
      return (
        <Box flexDirection="row" height={1} width={width} alignItems="center">
          {/* No width: the drawing takes the Box's, so the bar fills its cells whatever a cell measures. */}
          <Svg source={capsuleSvg(percent, fill)} alt={`${Math.round(clamp(percent))}%`} height={6} />
        </Box>
      )
    const full = Math.round((clamp(percent) / 100) * width)
    return (
      <Box flexDirection="row" height={1} width={width} alignItems="center">
        {full > 0 && <Box width={full} height={0.4} backgroundColor={fill} />}
        {full < width && <Box width={width - full} height={0.4} backgroundColor={SURFACE.track} />}
      </Box>
    )
  }

  /** A section's icon: a tinted tile with a white glyph off the terminal, the emoji on it. */
  const Tile = ({ icon, tint, glyph }: { icon: string; tint: Tint; glyph: GlyphName }) =>
    isTerminal || !Svg ? (
      <Text>{icon}</Text>
    ) : (
      <Box flexShrink={0} width={2} height={1} justifyContent="center" alignItems="center">
        <Svg source={tileSvg(tint, glyph)} alt={icon} width={16} height={16} />
      </Box>
    )

  const Row = ({ k, v, color }: { k: string; v: string; color?: Color }) => (
    <Box flexDirection="row" justifyContent="space-between">
      <Text dimColor wrap="truncate-end">
        {k}
      </Text>
      <Box flexShrink={0}>
        <Text tabular color={color}>
          {v}
        </Text>
      </Box>
    </Box>
  )

  /** The figure a section is about, big, with what it counts beside it. */
  const Hero = ({ value, label, color }: { value: string; label: string; color?: Color }) => (
    <Box flexDirection="row" justifyContent="space-between" alignItems="flex-end">
      <Text size={isTerminal ? 'heading' : 'title'} weight={isTerminal ? 'bold' : 'semibold'} tabular color={isTerminal ? color : undefined}>
        {value}
      </Text>
      <Text dimColor size="footnote">
        {label}
      </Text>
    </Box>
  )

  /**
   * A section. On the terminal: a rounded frame in its accent, its icon and title on top. Elsewhere,
   * as in an Apple settings list: a tinted icon tile and the title in small gray words above a card
   * of soft fill with no colored edge. With `fold`, a press on the title folds it to that one line,
   * `summary` beside the title in place of its body. `aside` sits at the title's right end: the
   * card's own controls; folded, in the summary's place.
   */
  const Card = ({
    icon,
    title,
    accent,
    tint = 'gray',
    glyph = 'chart',
    fold,
    summary,
    aside,
    children,
  }: Kids & {
    icon: string
    title: string
    accent: Color
    tint?: Tint
    glyph?: GlyphName
    fold?: Fold
    summary?: RenderChildren
    aside?: RenderChildren
  }) => {
    const isFolded = fold?.isFolded === true
    const label = isTerminal ? (
      <>
        <Text>{icon} </Text>
        <Text weight="bold" color={accent}>
          {title}
        </Text>
      </>
    ) : (
      <Box flexDirection="row" gap={1} alignItems="center">
        <Tile icon={icon} tint={tint} glyph={glyph} />
        <Text weight="semibold" dimColor={!isFolded}>
          {title}
        </Text>
        {/* The fold's chevron right after the title, on its line. */}
        {fold ? (
          Svg ? (
            <Box flexShrink={0} width={1} height={1} justifyContent="center" alignItems="center">
              <Svg source={chevronSvg(!isFolded)} alt={isFolded ? '›' : '⌄'} width={12} height={12} />
            </Box>
          ) : (
            <Text dimColor>{isFolded ? '›' : '⌄'}</Text>
          )
        ) : null}
      </Box>
    )
    const head = fold ? (
      <Button key={`fold-${fold.id}`} label={`${fold.label} ${title}`} plain onPress={fold.onToggle}>
        {isTerminal ? <Text dimColor>{isFolded ? '▸' : '▾'} </Text> : null}
        {label}
      </Button>
    ) : isTerminal ? (
      <Box flexDirection="row" gap={1}>
        <Text>{icon}</Text>
        <Text weight="bold" color={accent}>
          {title}
        </Text>
      </Box>
    ) : (
      label
    )
    const top = isFolded ? (
      <Box flexDirection="row" justifyContent="space-between" gap={1}>
        <Box flexShrink={0}>{head}</Box>
        {aside ? (
          <Box flexDirection="row" flexShrink={0} gap={1}>
            {aside}
          </Box>
        ) : (
          <Box flexDirection="row" flexShrink={1} justifyContent="flex-end" overflow="hidden">
            {summary}
          </Box>
        )}
      </Box>
    ) : aside ? (
      <Box flexDirection="row" justifyContent="space-between" gap={1}>
        <Box flexShrink={1}>{head}</Box>
        <Box flexDirection="row" flexShrink={0} gap={1} alignItems="center">
          {aside}
        </Box>
      </Box>
    ) : (
      head
    )
    if (isTerminal)
      return (
        <Box flexDirection="column" borderStyle="round" borderColor={accent} paddingX={1}>
          {top}
          {isFolded ? null : children}
        </Box>
      )
    // Folded, the title and its summary sit in the card itself, one quiet line.
    if (isFolded)
      return (
        <Box flexDirection="column" borderStyle="round" borderColor={SURFACE.edge} backgroundColor={SURFACE.card} paddingX={1}>
          {top}
        </Box>
      )
    return (
      <Box flexDirection="column">
        <Box flexDirection="column" paddingX={1}>
          {top}
        </Box>
        <Box flexDirection="column" borderStyle="round" borderColor={SURFACE.edge} backgroundColor={SURFACE.card} paddingX={1}>
          {children}
        </Box>
      </Box>
    )
  }

  /** A share as an activity ring: the drawing is the caller's (see `ringSvg`), sized to `cells`. */
  const Ring = ({ source, alt, cells }: { source: string; alt: string; cells: number }) =>
    Svg ? (
      <Box flexShrink={0} width={cells} height={Math.ceil((cells * PX) / 16)} justifyContent="center" alignItems="center">
        <Svg source={source} alt={alt} width={cells * PX - 2} height={cells * PX - 2} isInteractive />
      </Box>
    ) : null

  return { Box, Button, Text, Svg, Link, isTerminal, Meter, Row, Hero, Card, Tile, Ring, APPLE }
}
