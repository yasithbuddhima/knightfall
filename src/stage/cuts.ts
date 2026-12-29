import { actionFraction, type Actor, type Game, type Ply, type Position } from '../game/timeline'
import { coordinates } from './board'

export type Cut = {
  kind: 'establish' | 'formation' | 'track' | 'duel' | 'reaction'
  start: number
  end: number
  moves: Ply[]
  subject?: Actor
  position?: Position
}

const plans = new WeakMap<Game, Cut[]>()
const check = (p: Ply) => /[+#]$/.test(p.move.san)
const quiet = (p: Ply) => !p.sacrifice && !p.victim && !p.move.promotion && !p.rook && !check(p)

// Plan the edit once, on the game's clock. No frame history, timers or random
// cuts: playback, stepping, a backward seek and an MP4 all hit the same shots.
export function cutsFor(game: Game) {
  const plan = plans.get(game)
  if (plan) return plan
  const { plies } = game
  const firstLeap = plies.find((p) => p.actor.type === 'n')
  const opening = quiet(plies[0]) ? 1.43 : plies[0].start
  const cuts: Cut[] = [{ kind: 'establish', start: 0, end: opening, moves: [] }]
  for (let i = 0; i < plies.length; i++) {
    const first = plies[i],
      moves = [first]
    if (quiet(first) && i > 0 && first !== firstLeap) {
      // Give a sequence of replies one geography. Save isolated angles for
      // long crossings, charging horses and the lead-up to an exchange.
      const count = cuts.length % 4 === 0 ? 3 : 2
      while (moves.length < count && i + 1 < plies.length && quiet(plies[i + 1])) {
        const next = plies[i + 1]
        if (next.actor.type === 'n' && first.actor.type !== 'n') break
        if (first.actor.type === 'n' && next.actor.type !== 'n') break
        const a = coordinates(first.move.to),
          b = coordinates(next.move.to)
        if (Math.hypot(a.x - b.x, a.z - b.z) > 5.3) break
        if (plies[i + 2]?.victim?.id === next.actor.id) break
        moves.push(next)
        i++
      }
    }
    const final = moves[moves.length - 1]
    const king = check(final)
      ? final.after.find((p) => p.type === 'k' && p.color !== final.actor.color)
      : undefined
    const response =
      king || final.sacrifice ? final.start + (final.end - final.start) * actionFraction(final) : final.end
    const kind = first.victim
      ? 'duel'
      : moves.length === 1
        ? 'track'
        : cuts.length % 5 === 0 && first.actor.type !== 'n'
          ? 'establish'
          : 'formation'
    cuts.push({ kind, start: first.index === 0 ? opening : first.start, end: response, moves })
    if (final.sacrifice) {
      const queen = final.after.find((a) => a.id === final.actor.id)!
      cuts.push({
        kind: 'reaction',
        start: response,
        end: final.end,
        position: final.after,
        subject: queen,
        moves: [],
      })
    } else if (king) {
      // Cut on the king's reaction. If the king has to move, stay there
      // through the escape so the audience sees the consequence of check.
      const reply = plies[i + 1]
      const follow = reply && reply.actor.id === king.id && quiet(reply)
      cuts.push({
        kind: 'reaction',
        start: response,
        end: follow ? reply.end : final.end,
        subject: king,
        position: final.after,
        moves: follow ? [reply] : [],
      })
      if (follow) i++
    }
  }
  cuts[cuts.length - 1].end = game.duration
  plans.set(game, cuts)
  return cuts
}

export function cutAt(game: Game, time: number) {
  const plan = cutsFor(game)
  return plan.find((c) => time <= c.end) ?? plan[plan.length - 1]
}
