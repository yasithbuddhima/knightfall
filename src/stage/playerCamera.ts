import { MathUtils, Vector3 } from 'three'
import { contactTime, frameAt, type Game } from '../game/timeline'
import { heights, smooth, travel } from './action'
import { coordinates } from './board'

// The camera slides parallel to the board. The only yaw change is a manual
// seat flip. Plan coverage for both seats so changing sides keeps the zoom.
export const pitch = MathUtils.degToRad(44)
export const distance = 18
const hz = 12
const sine = Math.sin(pitch),
  cosine = Math.cos(pitch)
const point = (square: string, y: number) => {
  const { x, z } = coordinates(square)
  return new Vector3(x, y, z)
}

function subjects(game: Game, time: number) {
  const { ply, progress } = frameAt(game, time)
  const { move, victim, rook } = ply
  const pos = travel(ply, progress)
  const height = heights[move.promotion && pos.t === 1 ? move.promotion : ply.actor.type]
  const feet = new Vector3(pos.x, pos.y, pos.z)
  const head = feet.clone().add(new Vector3(0, height, 0))
  const target = feet.clone().lerp(head, 0.55)
  const bounds = [feet, head]
  if (victim) {
    const age = (progress - contactTime(ply)) * (ply.end - ply.start)
    const near = 1 - smooth(pos.distance * (1 - pos.fraction), 1, 2.25)
    if (near > 0 && age < 0.44) {
      const other = point(victim.square, 0)
      bounds.push(other, point(victim.square, heights[victim.type]))
      target.lerp(point(victim.square, heights[victim.type] / 2), 0.44 * near * (1 - smooth(age, 0, 0.44)))
    }
  }
  if (rook) {
    const mate = point(rook.actor.square, 0).lerp(point(rook.to, 0), smooth(pos.t, 0.27, 0.82))
    mate.z += Math.sin(Math.PI * smooth(pos.t, 0.21, 0.89)) * (ply.actor.color === 'w' ? 0.57 : -0.57)
    bounds.push(mate.clone(), mate.clone().setY(heights.r))
    target.lerp(mate.setY(heights.r / 2), 0.5)
  }
  // Let the attacking piece finish its gesture before following the threat.
  if (ply.hold && !ply.sacrifice && time > ply.end - ply.hold) {
    const king = ply.after.find((a) => a.type === 'k' && a.color !== ply.actor.color)
    if (king) {
      const reaction = smooth(time, ply.end - ply.hold, ply.end - ply.hold * 0.52)
      target.lerp(point(king.square, 0.95), reaction)
      if (reaction > 0.5) bounds.splice(0, 2, point(king.square, 0), point(king.square, heights.k))
    }
  }
  return { target, bounds }
}

// Sample ahead as well as behind. A reply on the other wing starts a pan
// while the first actor settles. Caching by game time keeps a seek identical
// to ordinary playback and makes the path independent of the frame rate.
function makePath(game: Game) {
  const actors = new Map<number, ReturnType<typeof subjects>>()
  function at(i: number) {
    if (!actors.has(i)) actors.set(i, subjects(game, i / hz))
    return actors.get(i)!
  }
  function compose(i: number) {
    const center = new Vector3()
    let sum = 0
    for (let j = -hz; j <= hz; j++) {
      const weight = 1 + Math.cos((Math.PI * j) / hz)
      center.addScaledVector(at(i + j).target, weight)
      sum += weight
    }
    center.divideScalar(sum)
    let w = 3.25,
      h = 3.38
    for (const pos of at(i).bounds) {
      const dy = Math.abs(pos.y - center.y),
        dz = Math.abs(pos.z - center.z)
      const scale = distance / (distance - dz * cosine - dy * sine)
      w = Math.max(w, (2 * (Math.abs(pos.x - center.x) + 0.58) * scale) / 0.89)
      h = Math.max(h, (2 * (dy * cosine + dz * sine + 0.31) * scale) / 0.79)
    }
    return { center, w, h }
  }
  const frames = new Map<number, ReturnType<typeof compose>>()
  function frame(i: number) {
    if (!frames.has(i)) frames.set(i, compose(i))
    return frames.get(i)!
  }
  // Anticipate wide shots and limit the zoom rate. Smooth the envelope
  // instead of fitting the lens to each footstep or jump.
  const keys = new Map<number, ReturnType<typeof compose>>()
  function key(i: number) {
    if (!keys.has(i)) {
      const { center } = frame(i)
      let w = 0,
        h = 0
      for (let j = -2 * hz; j <= 2 * hz; j++) {
        const other = frame(i + j)
        const weight = Math.exp((-0.56 * Math.abs(j)) / hz)
        w = Math.max(w, other.w * weight)
        h = Math.max(h, other.h * weight)
      }
      keys.set(i, { center, w, h })
    }
    return keys.get(i)!
  }
  return (time: number, aspect: number) => {
    const tick = time * hz
    const center = new Vector3()
    let span = 0,
      total = 0
    for (let i = Math.floor(tick) - 5; i <= Math.ceil(tick) + 5; i++) {
      const k = key(i)
      const delta = Math.abs(i - tick)
      const weight = 1 + Math.cos((Math.PI * delta) / 6)
      const positionWeight =
        delta < 1 ? (4 - 6 * delta ** 2 + 3 * delta ** 3) / 6 : Math.max(0, 2 - delta) ** 3 / 6
      center.addScaledVector(k.center, positionWeight)
      span += weight * Math.max(k.w / aspect, k.h)
      total += weight
    }
    return { center, span: (1.06 * span) / total }
  }
}

const paths = new WeakMap<Game, ReturnType<typeof makePath>>()
export function playerShot(game: Game, time: number, aspect: number) {
  if (!paths.has(game)) paths.set(game, makePath(game))
  return paths.get(game)!(time, aspect)
}
