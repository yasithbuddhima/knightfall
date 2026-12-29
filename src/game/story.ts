import { scout, type Cast, type Voice } from './voices'
import { actionFraction, contactTime, type Game, type Ply } from './timeline'

// Offsets and durations in the original sound sprite, in seconds.
export const clips = {
  bowShort: [41.017, 1.543],
  drawShort: [45.861, 1.893],
  wake: [0.18, 3.94],
  fall: [4.3, 3.21],
  crown: [7.69, 3.51],
  leap: [11.38, 4.29],
  castle: [15.85, 2.62],
  answer: [18.65, 4.64],
  bishop: [23.47, 3.94],
  rook: [27.59, 4.16],
  change: [31.93, 4.317],
  give: [36.427, 4.41],
  bow: [41.017, 4.664],
  draw: [45.861, 4.41],
  boot: [50.451, 0.87],
  heel: [51.501, 0.882],
  march: [52.563, 0.733],
  blade: [53.476, 1.218],
  strike: [54.874, 1.311],
  shards: [56.365, 1.73],
  steel: [58.275, 1.22],
  crash: [59.675, 1.9],
  snort: [61.755, 1.113],
  tack: [63.048, 1.736],
  gust: [64.964, 2.495],
  air: [67.639, 20],
} as const
export type Clip = keyof typeof clips

const text = {
  bowShort: 'The king bowed.',
  drawShort: 'Neither king would bow.',
  wake: 'At moonrise, the stone began to breathe.',
  fall: 'They had never heard stone cry out.',
  crown: 'Beneath the crown, two frightened eyes.',
  leap: 'Even the horses had forgotten they could fly.',
  castle: 'The old tower came to guard the king.',
  answer: 'No one gave the order. They went back for their friend.',
  bishop: 'All this time, the bishop had been watching.',
  rook: 'They thought the towers would stand forever.',
  change: 'Beneath the new armor, the same small heart.',
  give: 'The queen saw the ending. She went anyway.',
  bow: 'The king bowed. And the stone held its breath.',
  draw: 'Neither king would bow. And morning came.',
} as const
export type Line = keyof typeof text
type Slot = { line: Line; start: number; end: number }
export type Beat = Slot & { voice: Voice; text: string }
export const impactAt = (ply: Ply) => ply.start + contactTime(ply) * (ply.end - ply.start)

// Fictional story beats follow the actual board. A queen trade alone is
// insufficient evidence of a deliberate sacrifice. Require a mating finish.
function candidates(game: Game) {
  const moments: { line: Line; at: number; weight: number }[] = []
  const put = (line: Line, at: number, weight: number) => moments.push({ line, at, weight })
  const { plies } = game
  put('wake', 0.12, 10)
  const last = plies[plies.length - 1]
  if (game.result === 'Draw') put('draw', last.end - 1.27, 9)
  else if (game.result === 'White wins' || game.result === 'Black wins')
    put('bow', last.end - (last.move.san.endsWith('#') ? 2.1 : 1.43), 9)
  for (const ply of plies) {
    const previous = plies[ply.index - 1]
    const { actor, move, victim } = ply
    const clash = impactAt(ply)
    if (victim) {
      if (!moments.some((b) => b.line === 'fall')) put('fall', clash + 0.128, 6)
      if (victim.type === 'r') put('rook', clash - 0.825, 5)
      if (previous?.victim && victim.id === previous.actor.id) put('answer', ply.start - 0.25, 4)
    }
    if (move.san.endsWith('+'))
      put('crown', ply.start + actionFraction(ply) * (ply.end - ply.start) - 0.622, 4)
    if (move.promotion) put('change', clash + 0.104, 8)
    if (ply.rook) put('castle', ply.start + 0.29, 5)
    if (actor.type === 'n' && !victim) put('leap', ply.start - 0.32, 3)
    if (actor.type === 'b' && ply.index > 10) put('bishop', ply.start - 0.587, 2)
    if (ply.sacrifice) put('give', ply.start + 0.096, 8)
  }
  return moments
}

// Narration keeps its natural speaking pitch even at 3×. Prioritize the
// turning points and leave actual silence between lines on faster replays.
export function storyFor(game: Game, speed: number, cast: Cast = []): Beat[] {
  // Reserve room for either reading before assigning speakers in playback
  // order. This keeps the timing of every scene independent of the shuffle.
  const lengthOf = (line: Line) => Math.max(clips[line][1], scout[line].clip[1])
  const beats: Slot[] = []
  for (const moment of candidates(game).sort((a, b) => b.weight - a.weight)) {
    const { at } = moment
    let { line } = moment
    if ((line === 'bow' || line === 'draw') && at + (lengthOf(line) + 0.14) * speed > game.duration + 0.182)
      line = line === 'draw' ? 'drawShort' : 'bowShort'
    if (beats.some((b) => b.line === line)) continue
    const length = lengthOf(line) * speed
    const start = Math.max(0, Math.min(at, game.duration - length - 0.14 * speed))
    const end = start + length
    if (end > game.duration || Math.abs(start - at) > 1.01) continue
    const gap = (line.startsWith('bow') || line.startsWith('draw') || line === 'give' ? 1.31 : 3.53) * speed
    if (beats.some((b) => start < b.end + gap && end > b.start - gap)) continue
    beats.push({ line, start, end })
  }
  return beats
    .sort((a, b) => a.start - b.start)
    .map((slot, i) => {
      const voice = cast[i] ?? 'narrator'
      return { ...slot, voice, text: voice === 'scout' ? scout[slot.line].text : text[slot.line] }
    })
}

export function lineAt(beats: Beat[], time: number) {
  return beats.find((b) => time >= b.start && time < b.end)?.text
}
