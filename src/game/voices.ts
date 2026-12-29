import type { Line } from './story'

// A second reading for every story event. The offsets and lengths refer to
// public/scout.mp3. Select the words and the recording as one unit.
export const scout = {
  wake: {
    text: 'Did you see that? The statues moved.',
    clip: [0.09, 3.44],
  },
  fall: {
    text: 'One of them was already gone.',
    clip: [4.08, 3.64],
  },
  crown: {
    text: 'The king was in their sights.',
    clip: [8.1, 3.51],
  },
  leap: {
    text: 'For a moment, the horse had wings.',
    clip: [12.1, 3.62],
  },
  castle: {
    text: 'The rook hurried to the king’s side.',
    clip: [16.1, 3.64],
  },
  answer: {
    text: 'They came straight back for their friend.',
    clip: [20.11, 3.61],
  },
  bishop: {
    text: 'How long had the bishop been waiting?',
    clip: [24.1, 3.61],
  },
  rook: {
    text: 'A tower fell. The ground shook.',
    clip: [28.1, 3.51],
  },
  change: {
    text: 'Look who made it to the other side.',
    clip: [32.1, 3.54],
  },
  give: {
    text: 'The queen took one last look back.',
    clip: [36.12, 3.42],
  },
  bow: {
    text: 'The king bowed. No one dared to cheer.',
    clip: [40.11, 3.53],
  },
  draw: {
    text: 'The sun came up on two tired armies.',
    clip: [44.1, 3.53],
  },
  bowShort: {
    text: 'It was over.',
    clip: [48.06, 2.07],
  },
  drawShort: {
    text: 'Neither side won.',
    clip: [50.53, 2.16],
  },
} as const satisfies Record<Line, { text: string; clip: readonly [number, number] }>

export type Voice = 'narrator' | 'scout'
export type Cast = readonly Voice[]

// Each pair of story moments gets both voices in random order. On Replay
// swap the opening narrator too, even if a very short game has only one line.
export function shuffleVoices(previous?: Cast, random = Math.random): Cast {
  const cast: Voice[] = []
  for (let i = 0; i < Object.keys(scout).length; i += 2) {
    const scoutFirst = i === 0 && previous?.length ? previous[0] === 'narrator' : random() < 0.5
    if (scoutFirst) cast.push('scout', 'narrator')
    else cast.push('narrator', 'scout')
  }
  return cast
}
