import type { ClientModule } from 'claude-code'

import type { Level, ThemeId } from '../types'
import { halfBlocks, MASCOT_H, mascotFrames } from './mascot-art'
import type { Mood } from './mascot-art'

/**
 * The mascot beside the prompt, a `Client` with a frame clock of its own: the hooks module
 * hands it a mood, the context's level, the theme and its chapter, and it plays that mood's frames. It holds still
 * under reduced motion and rests while the window is out of focus. Its cells are drawn at the
 * smallest text size, so it stays small in the apps; the terminal has one size.
 */

export type MascotProps = { mood: Mood; level: Level; theme: ThemeId; chapter: number }

type State = { tick: number }

/** The clock's step; each mood's frames last a whole number of steps or near it. */
const STEP_MS = 50

const Mascot: ClientModule<MascotProps, State> = (props, surface) => {
  const { Box, Text } = surface.elements
  if (surface.state === undefined) {
    // The count lives with the timer: the surface it closes over keeps its first state.
    let tick = 0
    surface.every(STEP_MS, () => {
      if (!surface.isWindowFocused || surface.isMotionReduced) return
      tick += 1
      surface.setState({ tick })
    })
    surface.setState({ tick })
  }
  const anim = mascotFrames(props.mood, props.level, props.theme, props.chapter)
  const at = surface.isMotionReduced ? 0 : Math.floor(((surface.state?.tick ?? 0) * STEP_MS) / anim.ms) % anim.frames.length
  const rows = halfBlocks(anim.frames[at] ?? anim.frames[0] ?? [], anim.palette)
  return (
    <Box flexDirection="column" height={MASCOT_H / 2}>
      {rows.map(runs => (
        <Box flexDirection="row">
          {runs.map(r => (
            <Text size="caption" color={r.fg} backgroundColor={r.bg}>
              {r.text}
            </Text>
          ))}
        </Box>
      ))}
    </Box>
  )
}

export default Mascot
