import type { Color, ElementConstructor, EngineInterface, LinkProps, RenderChildren, RenderInput, SvgProps } from 'claude-code'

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

  /** A level as a bar: filled Boxes where the surface paints them, block characters on the terminal. */
  const Meter = ({ percent, width, color }: { percent: number; width: number; color?: Color }) => {
    const fill = color ?? levelColor(percent)
    if (isTerminal) return <Text color={fill}>{bar(percent, width)}</Text>
    const full = Math.round((clamp(percent) / 100) * width)
    return (
      <Box flexDirection="row" height={1} width={width} alignItems="center">
        {full > 0 && <Box width={full} height={0.5} backgroundColor={fill} />}
        {full < width && <Box width={width - full} height={0.5} backgroundColor="subtle" />}
      </Box>
    )
  }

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
      <Text size="heading" weight="bold" tabular color={color}>
        {value}
      </Text>
      <Text dimColor size="footnote">
        {label}
      </Text>
    </Box>
  )

  /**
   * A section: a rounded frame in its accent, its icon and title on top. With `fold`, a press on
   * the title folds it to that one line, `summary` beside the title in place of its body. `aside`
   * sits at the title's right end: the card's own controls; folded, in the summary's place.
   */
  const Card = ({
    icon,
    title,
    accent,
    fold,
    summary,
    aside,
    children,
  }: Kids & { icon: string; title: string; accent: Color; fold?: Fold; summary?: RenderChildren; aside?: RenderChildren }) => {
    const isFolded = fold?.isFolded === true
    const head = fold ? (
      <Button key={`fold-${fold.id}`} label={`${fold.label} ${title}`} plain onPress={fold.onToggle}>
        <Text dimColor>{isFolded ? '▸' : '▾'} </Text>
        <Text>{icon} </Text>
        <Text weight="bold" color={accent}>
          {title}
        </Text>
      </Button>
    ) : (
      <Box flexDirection="row" gap={1}>
        <Text>{icon}</Text>
        <Text weight="bold" color={accent}>
          {title}
        </Text>
      </Box>
    )
    return (
      <Box
        flexDirection="column"
        borderStyle="round"
        borderColor={accent}
        backgroundColor={isTerminal ? undefined : 'rgba(127, 127, 127, 0.07)'}
        paddingX={1}
      >
        {isFolded ? (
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
            <Box flexDirection="row" flexShrink={0} gap={1}>
              {aside}
            </Box>
          </Box>
        ) : (
          head
        )}
        {isFolded ? null : children}
      </Box>
    )
  }

  return { Box, Button, Text, Svg, Link, isTerminal, Meter, Row, Hero, Card }
}
