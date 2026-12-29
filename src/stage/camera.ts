import * as T from 'three'
import { actionFraction, contactTime, type Game, type Ply } from '../game/timeline'
import { coordinates } from './board'
import { distance as playerDistance, pitch as playerPitch, playerShot } from './playerCamera'
import { heights, clamp, impactDirection, mix, movementTime, smooth, travel } from './action'
import { cutAt, type Cut } from './cuts'

export type Lens = { distance: number; aperture: number; skyX: number; skyY: number; scale: number }
export type View = 'pov' | 'fixed' | 'cinematic' | 'overview'
const radians = T.MathUtils.degToRad

/** Project the edges of the plinth and the back ranks, then fit the board
 * inside the shot. This also handles tall viewports and the 16:9 film crop. */
function fit(camera: T.PerspectiveCamera, width: number, height: number, wide: boolean) {
  camera.clearViewOffset()
  camera.aspect = width / height
  camera.zoom = 1
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
  const bounds = new T.Box3()
  for (const i of [-1, 1])
    for (const j of [-1, 1]) {
      bounds.expandByPoint(new T.Vector3(i * 4.45, -0.56, j * 4.45).project(camera))
      bounds.expandByPoint(new T.Vector3(i * 4.45, 0.05, j * 4.45).project(camera))
      bounds.expandByPoint(new T.Vector3(i * 3.5, 1.52, j * 3.5).project(camera))
      bounds.expandByPoint(new T.Vector3(i * 0.5, 1.82, j * 3.5).project(camera))
    }
  const size = bounds.getSize(new T.Vector3())
  const center = bounds.getCenter(new T.Vector3())
  const zoom = Math.min(1.91 / size.x, (wide ? 1.82 : 1.63) / size.y)
  return { zoom, x: center.x * zoom, y: center.y * zoom + (wide ? 0.025 : 0.114) }
}

const boardPoint = (square: string, y = 0) => {
  const { x, z } = coordinates(square)
  return new T.Vector3(x, y, z)
}
const axis = (yaw: number) => new T.Vector3(Math.sin(yaw), 0, Math.cos(yaw))
const side = (yaw: number) => new T.Vector3(Math.cos(yaw), 0, -Math.sin(yaw))
const normalized = (seconds: number, cut: Cut) => clamp((seconds - cut.start) / (cut.end - cut.start), 0, 1)

function sightLines(cut: Cut) {
  const lines = []
  for (const ply of cut.moves) {
    const others = ply.before.filter((a) => a !== ply.actor && a !== ply.victim && a !== ply.rook?.actor)
    const origin = boardPoint(ply.move.from)
    const dest = boardPoint(ply.move.to)
    const spots = [origin, dest]
    if (ply.actor.type !== 'n') spots.push(origin.clone().lerp(dest, 0.5))
    if (ply.victim) spots.push(boardPoint(ply.victim.square))
    for (const target of spots)
      for (const a of others)
        lines.push({
          offset: boardPoint(a.square).sub(target),
          height: heights[a.type],
          priority: target === dest ? 1.5 : 0.78,
        })
  }
  if (cut.subject) {
    for (const a of cut.position!)
      if (a !== cut.subject) {
        lines.push({
          offset: boardPoint(a.square).sub(boardPoint(cut.subject.square)),
          height: heights[a.type],
          priority: 1.24,
        })
      }
  }
  return lines
}

// Try camera positions along one side of the action axis. Prefer the low
// seats where both faces are visible. Move up when a nearer file blocks them.
function findLens(cut: Cut, flipped: boolean) {
  const lines = sightLines(cut)
  const seed = cut.moves[0]?.index ?? cut.start
  const ply = cut.moves[0]
  const face = cut.subject?.color ?? ply.actor.color
  const front = (face === 'w') !== flipped ? 147 : 33
  const formation = cut.kind === 'formation'
  const reaction = cut.kind === 'reaction'
  const duel = cut.kind === 'duel'
  const hero = ply?.index === 0 && !duel
  const wantedPitch = ply?.rook
    ? 36
    : hero
      ? 6
      : formation
        ? seed % 3 === 0
          ? 18
          : 32
        : reaction
          ? 5
          : duel
            ? 8
            : 9 + (seed % 4) * 4
  const wantedYaw = ply?.rook
    ? 24
    : reaction || hero
      ? front
      : formation
        ? seed % 3 === 0
          ? 78
          : 39
        : seed % 2
          ? 66
          : 111
  const stride = ply ? impactDirection(ply) : null
  let best = { score: Infinity, pitch: 0, yaw: 0 }
  for (let deg = 12; deg <= 168; deg += 6) {
    const yaw = radians(deg) + (flipped ? Math.PI : 0)
    const direction = axis(yaw),
      right = side(yaw)
    const bias = Math.abs(wantedYaw - deg) / (reaction || hero ? 42 : 104)
    const length = stride ? Math.abs(stride.dx * direction.x + stride.dz * direction.z) : 0
    const profile = duel ? length * length * 5.42 : !formation && !reaction ? length * length * 0.815 : 0
    for (const high of [5, 9, 14, 19, 25, 32, 40, 48, 55]) {
      const pitch = radians(high)
      let score = bias + profile + Math.abs(wantedPitch - high) / (formation ? 14 : 20)
      if (score >= best.score) continue
      for (const { offset, height, priority } of lines) {
        const depth = direction.dot(offset)
        if (depth < 0.08) {
          // Avoid merging a face immediately behind the clash into the
          // silhouette of a fighter, even though it cannot block the shot.
          if (duel && depth < -0.15 && depth > -1.58) {
            const separation = Math.hypot(right.dot(offset), depth * Math.sin(pitch))
            score += 0.73 * (1 - smooth(separation, 0.169, 0.682))
          }
          continue
        }
        const visible = height - depth * Math.tan(pitch)
        if (visible <= 0.18) continue
        const lateral = Math.abs(right.dot(offset))
        if (lateral > 0.725) continue
        score += priority * (1 - smooth(lateral, 0.14, 0.725)) * smooth(visible, 0.18, 0.895) * 3.42
      }
      if (score < best.score) best = { pitch, yaw, score }
    }
  }
  return best
}

function center(cut: Cut) {
  const bounds = new T.Box3()
  for (const ply of cut.moves) {
    bounds.expandByPoint(boardPoint(ply.move.from))
    bounds.expandByPoint(boardPoint(ply.move.to, heights[ply.actor.type]))
    if (ply.rook) bounds.expandByPoint(boardPoint(ply.rook.actor.square, 1.3))
  }
  return bounds.getCenter(new T.Vector3())
}

function moveProgress(ply: Ply, seconds: number) {
  return clamp((seconds - ply.start) / (ply.end - ply.start), 0, 1)
}

function follow(ply: Ply, seconds: number) {
  const t = moveProgress(ply, seconds) / movementTime(ply)
  // Use a separate, slower arc for the lens. Lead the subject into open
  // space, let it overtake us and coast a little after it stops.
  const from = boardPoint(ply.move.from)
  const to = boardPoint(ply.move.to)
  const length = from.distanceTo(to)
  const duel = !!ply.victim
  const leap = ply.actor.type === 'n'
  const lead = Math.min(duel ? 0.465 : 0.343, (duel ? 0.794 : 0.655) / length)
  const glide = smooth(t, leap ? 0.145 : 0.068, duel && !leap ? 0.633 : 0.853)
  const center = from.lerp(to, mix(lead, 1 - 0.5 * lead, glide))
  center.y = heights[ply.actor.type] * 0.5
  if (duel) center.y = mix(center.y, heights[ply.victim!.type] * 0.5, 0.44 * (1 - smooth(t, 0.58, 0.92)))
  if (leap) center.y += 0.738 * smooth(t, 0.089, 0.439) * (1 - smooth(t, 0.47, 0.827))
  if (ply.move.promotion) center.y += 0.251 * smooth(t, 0.841, 1.22)
  if (ply.rook) center.lerp(boardPoint(ply.rook.actor.square, 0.725), 0.372 - 0.178 * glide)
  return center
}
function compose(cut: Cut, flipped: boolean) {
  const lens = findLens(cut, flipped)
  const formation = cut.kind === 'formation'
  const reaction = cut.kind === 'reaction'
  const duel = cut.kind === 'duel'
  const middle = center(cut)
  const first = cut.moves[0]
  const sign = (first?.index ?? 0) % 3 === 1 ? -1 : 1
  const duration = cut.end - cut.start
  const travelAngle = sign * radians(Math.min(duration * 1.45, formation ? 11 : 6.7))
  const base = formation ? 16.9 : reaction ? 12.8 : duel ? 11.72 : 13.24
  function cameraAt(time: number) {
    const s = normalized(time, cut)
    const glide = s * 0.55 + smooth(s, 0, 1) * 0.45
    let focus: T.Vector3
    if (reaction) {
      focus = boardPoint(cut.subject!.square, 0.937)
      if (first) focus.lerp(follow(first, time), smooth(time, first.start - 0.25, first.start + 0.972))
      else focus.y -= 0.21 * smooth(s, 0.18, 0.82)
    } else if (formation) {
      const begin = boardPoint(first.move.from, middle.y)
      const end = boardPoint(cut.moves[cut.moves.length - 1].move.to, middle.y)
      focus = middle.clone().lerp(begin.lerp(end, glide), 0.212)
      if (cut.moves.some((m) => m.actor.type === 'n')) focus.y += 0.514
    } else focus = follow(first, time)

    const drift = Math.sin(time * 1.313 + 3) * 0.008 + Math.sin(time * 2.89) * 0.003
    focus.y += drift
    let jolt = 0
    if (first && duel) {
      const age = time - (first.start + contactTime(first) * (first.end - first.start))
      if (age > 0) jolt = Math.sin(age * 29.4) * Math.exp(-age * 12) * 0.055
    }
    focus.y += jolt
    focus.addScaledVector(side(lens.yaw), (0.5 - glide) * sign * (formation ? 0.31 : 0.127))
    const yaw = lens.yaw + (glide - 0.5) * travelAngle
    const pitch =
      lens.pitch + radians((0.5 - glide) * (formation ? 4.6 : 1.95)) + 0.0018 * Math.sin(time * 1.73)
    const distance = base * (1 - (glide - 0.5) * (reaction ? 0.184 : duel ? 0.145 : 0.097))
    return { focus, yaw, pitch, distance }
  }
  // Reserve headroom for every key pose once, then lock the lens. Refitting
  // on each frame would create a distracting pulse on every step and jump.
  let spanY = formation ? 3.964 : reaction ? 2.506 : duel ? 2.213 : first?.index === 0 ? 2.31 : 3.167
  let spanX = 0
  function include(position: T.Vector3, height: number, time: number) {
    const { focus, distance, yaw, pitch } = cameraAt(time)
    const offset = position.clone().sub(focus)
    const toward = axis(yaw).dot(offset)
    const lateral = Math.abs(side(yaw).dot(offset))
    for (const h of [0, height]) {
      const y = offset.y + h
      const depth = distance - toward * Math.cos(pitch) - y * Math.sin(pitch)
      const scale = base / depth
      const vertical = Math.abs(y * Math.cos(pitch) - toward * Math.sin(pitch))
      spanY = Math.max(spanY, (2 * (vertical + 0.121) * scale) / 0.858)
      spanX = Math.max(spanX, (2 * (lateral + 0.391) * scale) / 0.916)
    }
  }
  if (cut.subject) include(boardPoint(cut.subject.square), heights.k, cut.start)
  if (cut.subject && !first) include(boardPoint(cut.subject.square), heights.k, cut.end)
  for (const ply of cut.moves) {
    for (let i = 0; i <= 28; i++) {
      const t = i / 28
      const time = mix(ply.start, ply.end, t)
      if (time > cut.end) break
      const pos = travel(ply, t)
      const type =
        t >= actionFraction(ply) * 0.731 && ply.move.promotion ? ply.move.promotion : ply.actor.type
      include(new T.Vector3(pos.x, pos.y, pos.z), heights[type], time)
      if (ply.victim && t <= contactTime(ply) + 0.039 && pos.distance * (1 - pos.fraction) < 1.975) {
        include(boardPoint(ply.victim.square), heights[ply.victim.type], time)
      }
    }
    if (ply.victim) {
      // On a phone leave the defender room to fall sideways. The helmet
      // travels beyond the square even when both players fit at contact.
      const at = ply.start + contactTime(ply) * (ply.end - ply.start) + 0.307
      const { yaw, focus } = cameraAt(at)
      const fall = boardPoint(ply.victim.square)
      const { dx, dz } = impactDirection(ply)
      const push = new T.Vector3(dx, 0, dz)
      fall.addScaledVector(push, 0.37 + 0.86 * heights[ply.victim.type])
      const extent = Math.abs(side(yaw).dot(fall.sub(focus))) + 0.347
      spanX = Math.max(spanX, Math.min(2.15 * extent, 1.72 * spanY))
    }
    if (ply.rook) {
      include(boardPoint(ply.rook.actor.square), heights.r, ply.start)
      include(boardPoint(ply.rook.to), heights.r, ply.end)
    }
  }
  return { cameraAt, spanX, spanY, base }
}

const rails = [new WeakMap<Cut, ReturnType<typeof compose>>(), new WeakMap<Cut, ReturnType<typeof compose>>()]

export function direct(
  camera: T.PerspectiveCamera,
  width: number,
  height: number,
  view: View,
  game: Game,
  time: number,
  flipped: boolean,
): Lens {
  if (view === 'pov' || view === 'fixed') {
    camera.position.setFromSphericalCoords(22, radians(41), flipped ? Math.PI : 0)
    camera.lookAt(0, 0, 0)
    const box = fit(camera, width, height, false)
    const last = game.plies[game.plies.length - 1]
    const push =
      view === 'fixed'
        ? 0
        : smooth(time, 0.48, game.plies[0].start + 0.22) * (1 - smooth(time, last.end, game.duration - 0.25))
    if (push > 0) {
      const { center, span } = playerShot(game, time, camera.aspect)
      center.multiplyScalar(push)
      const arm = mix(22, playerDistance, push)
      camera.position
        .setFromSphericalCoords(arm, mix(radians(41), Math.PI / 2 - playerPitch, push), flipped ? Math.PI : 0)
        .add(center)
      camera.lookAt(center)
      const zoom = (2 * playerDistance * Math.tan(radians(camera.fov) / 2)) / span
      camera.zoom = box.zoom * Math.pow(zoom / box.zoom, push)
    } else camera.zoom = box.zoom
    camera.setViewOffset(
      width,
      height,
      (width * box.x * (1 - push)) / 2,
      (-height * (box.y - 0.065) * (1 - push)) / 2,
      width,
      height,
    )
    return { distance: mix(22, playerDistance, push), aperture: 0.58 * push, skyX: 0, skyY: 0, scale: 1 }
  }
  const cut = cutAt(game, time)
  const wide = view === 'overview'
  if (wide || cut.kind === 'establish') {
    const glide = wide ? 0 : normalized(time, cut) - 0.5
    const turn = (flipped ? Math.PI : 0) + radians(wide ? 0 : 19 - 14 * glide)
    const pitch = radians(wide ? 67 : 31.2 - 4.2 * glide)
    camera.position.setFromSphericalCoords(wide ? 24 : 17.25, Math.PI / 2 - pitch, turn)
    camera.lookAt(0, 0, 0)
    const box = fit(camera, width, height, wide)
    camera.zoom = box.zoom * (1 + glide * 0.071)
    camera.setViewOffset(width, height, (width * box.x) / 2, (-height * box.y) / 2, width, height)
    return { distance: 0, aperture: 0, skyX: 0, skyY: 0, scale: 1 }
  }
  const cache = rails[Number(flipped)]
  if (!cache.has(cut)) cache.set(cut, compose(cut, flipped))
  const { cameraAt, spanX, spanY, base } = cache.get(cut)!
  const { focus, yaw, pitch, distance } = cameraAt(time)
  camera.clearViewOffset()
  camera.aspect = width / height
  camera.position.setFromSphericalCoords(distance, Math.PI / 2 - pitch, yaw).add(focus)
  camera.lookAt(focus)
  camera.zoom = (2 * base * Math.tan(radians(camera.fov) / 2)) / Math.max(spanX / camera.aspect, spanY)
  camera.updateProjectionMatrix()
  // The opening and a king's reaction begin before the move clock. Hold
  // the same focal plane through anticipation and through the final pose.
  const ply = cut.moves.find((p) => p.end >= time) ?? cut.moves.at(-1)
  let sharp = focus
  if (ply) {
    const pos = travel(ply, moveProgress(ply, time))
    sharp = new T.Vector3(pos.x, pos.y + heights[ply.actor.type] * 0.661, pos.z)
    if (ply.victim)
      sharp.lerp(
        boardPoint(ply.victim.square, heights[ply.victim.type] * 0.62),
        0.451 * smooth(pos.t, 0.22, 0.386) * (1 - smooth(pos.t, 0.484, 0.687)),
      )
  }
  // Pull focus gradually between actors when there's no edit.
  if (cut.kind === 'formation') {
    for (let i = 1; i < cut.moves.length; i++) {
      const p = cut.moves[i],
        last = cut.moves[i - 1]
      if (Math.abs(time - p.start) < 0.37) {
        const prev = time < p.start ? sharp : boardPoint(last.move.to, heights[last.actor.type] * 0.661)
        const next = time < p.start ? boardPoint(p.move.from, heights[p.actor.type] * 0.661) : sharp
        sharp = prev.lerp(next, smooth(time, p.start - 0.37, p.start + 0.37))
      }
    }
  }
  const depth = sharp.clone().sub(camera.position).dot(camera.getWorldDirection(new T.Vector3()))
  const scale = cut.kind === 'formation' ? 0.82 : 0.63
  const skyX = (1 - scale) * (0.5 - 0.49 * Math.cos(yaw))
  const skyY = (1 - scale) * smooth(pitch, 0.074, 0.658) * 0.813
  return { distance: depth, aperture: cut.kind === 'formation' ? 0.56 : 1, skyX, skyY, scale }
}
