import { MathUtils } from 'three'
import { actionFraction, contactTime, frameAt, type Ply, type Game } from '../game/timeline'
import { coordinates } from './board'

export const { smoothstep: smooth, lerp: mix, clamp } = MathUtils
export const pulse = (v: number, from: number, to: number) => Math.sin(Math.PI * smooth(v, from, to))
export const angle = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a))

export function movementTime(ply: Ply) {
  return actionFraction(ply) * (ply.move.promotion ? 0.68 : 1)
}

// Both the director and the actors sample this curve. At contact a fighter
// must still be at weapon range. The last step comes after the opponent falls.
export function travel(ply: Ply, progress: number) {
  const { actor, move, victim } = ply
  const start = coordinates(move.from)
  const end = coordinates(move.to)
  const dx = end.x - start.x,
    dz = end.z - start.z
  const distance = Math.hypot(dx, dz)
  const t = clamp(progress / movementTime(ply), 0, 1)
  const contact = contactTime(ply) / movementTime(ply)
  const leap = actor.type === 'n'
  const thrust = victim && !move.isEnPassant() && !leap
  const takeoff = leap ? 0.21 : thrust ? 0.105 : 0.155
  const landing = leap && victim ? 0.638 : victim ? 0.828 : 0.72
  const u = smooth(t, takeoff, landing)
  const arch = Math.sin(Math.PI * u)
  const stride = (p: number) => {
    if (actor.type === 'r') return p * p * (1.75 - 0.75 * p)
    if (actor.type === 'q') return p * (1.43 - 0.43 * p)
    return p
  }
  let fraction = stride(u)
  if (thrust) {
    const reach = Math.min(0.93, (actor.type === 'p' ? 0.776 : 0.92) / distance)
    const approach = smooth(t, takeoff, contact - 0.011)
    const advance = smooth(t, contact + 0.105, landing)
    fraction = stride(approach) * (1 - reach) + advance * reach
  } else if (move.isEnPassant()) {
    // Stop beside the captured pawn, then take the empty square beyond it.
    fraction = 0.47 * smooth(t, takeoff, contact) + 0.53 * smooth(t, contact + 0.043, landing)
  }
  const curve = leap ? 0.17 * arch : actor.type === 'q' ? -0.097 * arch : 0
  const lift = leap
    ? 1.26 * Math.max(0, 1 - (2 * clamp((t - takeoff) / (landing - takeoff), 0, 1) - 1) ** 2)
    : actor.type === 'b'
      ? 0.251 * arch
      : actor.type === 'q'
        ? 0.075 * arch
        : 0
  return {
    x: start.x + dx * fraction + (dz / distance) * curve,
    z:
      start.z +
      dz * fraction -
      (dx / distance) * curve +
      (ply.rook ? 0.246 * pulse(t, 0.16, 0.76) * Math.sign(-start.z) : 0),
    y: lift,
    dx,
    dz,
    distance,
    t,
    u,
    arch,
    fraction,
    contact,
    landing,
  }
}

export function actionAt(game: Game, seconds: number) {
  const frame = frameAt(game, seconds)
  const { ply, progress } = frame
  const path = travel(ply, progress)
  const elapsed = seconds - ply.start
  const sinceImpact = elapsed - contactTime(ply) * (ply.end - ply.start)
  const check = /[+#]$/.test(ply.move.san)
  const mate = ply.move.san.endsWith('#')
  const last = ply.index === game.plies.length - 1
  const loser = last
    ? game.result === 'White wins'
      ? 'b'
      : game.result === 'Black wins'
        ? 'w'
        : undefined
    : undefined
  const previous = game.plies[ply.index - 1]
  const next = game.plies[ply.index + 1]
  const attention = coordinates((previous ?? ply).move.to)
  const incoming = coordinates(ply.move.from)
  const focal = coordinates(ply.move.to)
  return {
    ...frame,
    seconds,
    elapsed,
    sinceImpact,
    path,
    check,
    mate,
    loser,
    last,
    previous,
    next,
    attention,
    incoming,
    focal,
  }
}
export type Action = ReturnType<typeof actionAt>
