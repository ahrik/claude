import type { Color, ElementConstructor, EngineInterface, RenderChildren, RenderInput, SvgProps } from 'claude-code'

import { APPLE, SURFACE, tileSvg } from './look'
import type { GlyphName, Tint } from './look'

type Kids = { children?: RenderChildren }

/**
 * The pane's building blocks for one drawing, on the surface it is drawn on: the terminal gets
 * plain frames in an accent color, the others an Apple settings list: a tinted tile, the title in
 * small gray words, a card of soft fill.
 */
export function kit($: EngineInterface, e: RenderInput) {
  const els = $.ui.resolve(e)
  const { Box, Button, Text } = els
  const Svg = (els as { Svg?: ElementConstructor<SvgProps> }).Svg
  const isTerminal = e.surface === 'terminal'

  /** A color for the terminal's palette, or Apple's hex elsewhere. */
  const tone = (term: Color, tint: Tint): Color => (isTerminal ? term : APPLE[tint])

  const Tile = ({ icon, tint, glyph }: { icon: string; tint: Tint; glyph: GlyphName }) =>
    isTerminal || !Svg ? (
      <Text>{icon}</Text>
    ) : (
      <Box flexShrink={0} width={2} height={1} justifyContent="center" alignItems="center">
        <Svg source={tileSvg(tint, glyph)} alt={icon} width={16} height={16} />
      </Box>
    )

  const Row = ({ k, v, color }: { k: string; v: string; color?: Color }) => (
    <Box flexDirection="row" justifyContent="space-between" gap={1}>
      <Text dimColor wrap="truncate-end">
        {k}
      </Text>
      <Box flexShrink={1}>
        <Text tabular color={color} wrap="truncate-start">
          {v}
        </Text>
      </Box>
    </Box>
  )

  const Card = ({
    icon,
    title,
    accent,
    tint,
    glyph,
    aside,
    children,
  }: Kids & { icon: string; title: string; accent: Color; tint: Tint; glyph: GlyphName; aside?: RenderChildren }) => {
    const head = (
      <Box flexDirection="row" justifyContent="space-between" gap={1}>
        <Box flexDirection="row" gap={1} alignItems="center" flexShrink={1}>
          <Tile icon={icon} tint={tint} glyph={glyph} />
          <Text weight={isTerminal ? 'bold' : 'semibold'} color={isTerminal ? accent : undefined} dimColor={!isTerminal}>
            {title}
          </Text>
        </Box>
        {aside ? (
          <Box flexDirection="row" flexShrink={0} gap={1}>
            {aside}
          </Box>
        ) : null}
      </Box>
    )
    if (isTerminal)
      return (
        <Box flexDirection="column" borderStyle="round" borderColor={accent} paddingX={1}>
          {head}
          {children}
        </Box>
      )
    return (
      <Box flexDirection="column">
        <Box flexDirection="column" paddingX={1}>
          {head}
        </Box>
        <Box flexDirection="column" borderStyle="round" borderColor={SURFACE.edge} backgroundColor={SURFACE.card} paddingX={1}>
          {children}
        </Box>
      </Box>
    )
  }

  return { Box, Button, Text, Svg, isTerminal, tone, Tile, Row, Card }
}
