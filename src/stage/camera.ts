import * as T from 'three'
import type { Ply } from '../game/timeline'
import { coordinates } from './board'
import { smooth, travel } from './miniature'

export type View = 'cinematic' | 'overview'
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

export function direct(
  camera: T.PerspectiveCamera,
  width: number,
  height: number,
  view: View,
  ply: Ply,
  t: number,
  flipped: boolean,
) {
  const wide = view === 'overview'
  const distance = wide ? 24 : 17.25
  const pitch = radians(wide ? 67 : 31.5)
  const turn = (flipped ? Math.PI : 0) + radians(wide ? 0 : 17)
  camera.position.setFromSphericalCoords(distance, Math.PI / 2 - pitch, turn)
  camera.lookAt(0, 0, 0)
  const box = fit(camera, width, height, wide)
  // Save the strongest moves for the leaps and captures. On quiet plies
  // the audience can follow the piece without losing sight of the board.
  const check = /[+#]$/.test(ply.move.san)
  const close = !!(ply.victim || ply.move.promotion || ply.actor.type === 'n')
  const strength = close ? 1 : check || ply.rook ? 0.76 : 0.51
  const weight = wide ? 0 : strength * smooth(t, 0, 0.35) * (1 - smooth(t, 0.665, 1))
  if (weight > 0) {
    const path = travel(ply, t)
    const focus = new T.Vector3(path.x, 0.5 + path.y * 0.4, path.z)
    const second = check
      ? ply.after.find((a) => a.type === 'k' && a.color !== ply.actor.color)?.square
      : (ply.rook?.to ?? ply.victim?.square)
    if (second) {
      const { x, z } = coordinates(second)
      focus.lerp(new T.Vector3(x, 0.53, z), 0.47 * smooth(t, 0.18, 0.58))
    }
    const tilt =
      (ply.victim ? (path.dx * path.dz >= 0 ? -0.294 : 0.185) : ply.index % 2 ? -0.08 : 0.08) * weight
    const zoom = check || ply.rook ? 0.8 : ply.victim ? 0.518 : close ? 0.589 : 0.756
    camera.position.setFromSphericalCoords(
      distance * T.MathUtils.lerp(1, zoom, weight),
      Math.PI / 2 - pitch - weight * 0.134,
      turn + tilt,
    )
    focus.multiplyScalar(weight)
    camera.position.add(focus)
    camera.lookAt(focus)
  }
  camera.zoom = box.zoom
  const offset = 1 - weight
  camera.setViewOffset(
    width,
    height,
    (width * box.x * offset) / 2,
    (-height * box.y * offset) / 2,
    width,
    height,
  )
}
