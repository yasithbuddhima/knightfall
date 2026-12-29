import { MathUtils } from 'three'
import { actionFraction, contactTime, frameAt, type Ply, type Game } from '../game/timeline'
import { coordinates } from './board'

export const heights = { p: 1.115, n: 1.53, r: 1.324, b: 1.68, k: 1.811, q: 1.631 }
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
  let stop = 1
  let fraction = stride(u)
  if (thrust) {
    const reach = Math.min(0.93, (actor.type === 'p' ? 0.776 : 0.92) / distance)
    const approach = smooth(t, takeoff, contact - 0.011)
    const advance = smooth(t, contact + 0.105, landing)
    stop = 1 - reach
    fraction = stride(approach) * stop + advance * reach
  } else if (move.isEnPassant()) {
    // Stop beside the captured pawn, then take the empty square beyond it.
    stop = 0.47
    fraction = stop * smooth(t, takeoff, contact) + (1 - stop) * smooth(t, contact + 0.043, landing)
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
    stop,
    t,
    u,
    arch,
    fraction,
    contact,
    landing,
  }
}

// Plant both feet at the clash and at the destination. Each stride is
// measured in board space, so deceleration doesn't cause skating.
export function gait(distance: number, walk: number, stop: number, heavy = false) {
  const length = heavy ? 0.477 : 0.368
  const approach = Math.max(1, Math.round((stop * distance) / length))
  const advance = stop === 1 ? 0 : Math.max(1, Math.round(((1 - stop) * distance) / length))
  const closing = walk > stop
  const count = closing ? advance : approach
  const span = closing ? 1 - stop : stop
  const steps = clamp(((closing ? walk - stop : walk) * count) / span, 0, count)
  const phase = steps + (closing ? approach : 0)
  const k = Math.min(count - 1, Math.floor(steps)),
    u = steps - k
  const leg = (i: number) => {
    const swing = (k + (closing ? approach : 0)) % 2 === i
    const start = k === 0 ? 0 : swing ? -0.5 : 0.5
    const finish = k === count - 1 ? 0 : swing ? 0.5 : -0.5
    const shift = mix(start, 1 + finish, swing ? smooth(u, 0, 1) : u) - u
    return { offset: (shift * distance * span) / count, rise: swing ? Math.sin(u * Math.PI) : 0 }
  }
  return { phase, count: approach + advance, leg }
}

// En passant is the one encounter where the attack is made across the
// direction of travel. Camera, defender, sparks and recoil share this vector.
export function impactDirection(ply: Ply) {
  const from = ply.move.isEnPassant() ? travel(ply, contactTime(ply)) : coordinates(ply.move.from)
  const to = coordinates(ply.victim?.square ?? ply.move.to)
  const dx = to.x - from.x,
    dz = to.z - from.z
  const length = Math.hypot(dx, dz)
  return { dx: dx / length, dz: dz / length }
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
    hit: impactDirection(ply),
    acting: clamp(progress / actionFraction(ply), 0, 1),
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
