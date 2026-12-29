import * as T from 'three'
import type { Color, PieceSymbol } from 'chess.js'
import { contactTime, type Actor, type Ply } from '../game/timeline'
import { coordinates } from './board'
import { sculpt, type Cast } from './cast'

const pi = Math.PI
export const smooth = (v: number, from: number, to: number) => T.MathUtils.smoothstep(v, from, to)
const pulse = (v: number, from: number, to: number) => Math.sin(pi * smooth(v, from, to))

// The center of the moving miniature follows the same curve the camera uses.
export function travel(ply: Ply, progress: number) {
  const { actor, move, victim } = ply
  const start = coordinates(move.from),
    end = coordinates(move.to)
  const impact = move.promotion ? 0.58 : 0.67
  const u = smooth(progress, 0.18, impact)
  let stride = actor.type === 'r' ? u * u : actor.type === 'q' ? Math.sin((u * pi) / 2) : u
  const dx = end.x - start.x,
    dz = end.z - start.z
  const d = Math.hypot(dx, dz)
  const arch = Math.sin(pi * u)
  const curve = actor.type === 'q' || actor.type === 'n' ? 0.145 * arch : 0
  if (victim && actor.type !== 'n' && !move.isEnPassant()) {
    const contact = contactTime(ply)
    const reach = 0.793 / d
    const approach = smooth(progress, 0.136, contact)
    const advance = smooth(progress, contact + 0.042, impact + 0.058)
    stride = (actor.type === 'r' ? approach * approach : approach) * (1 - reach) + advance * reach
  }
  return {
    x: start.x + dx * stride + (dz / d) * curve,
    z:
      start.z +
      dz * stride -
      (dx / d) * curve +
      (ply.rook ? 0.228 * pulse(progress, 0.25, 0.86) * Math.sign(-start.z) : 0),
    y: actor.type === 'n' ? 1.15 * arch : actor.type === 'b' ? 0.24 * arch : 0.045 * arch,
    dx,
    dz,
    u,
    impact,
    arch,
  }
}

export class CastLibrary {
  private shapes = new Map<string, Cast>()
  readonly materials = {
    w: new T.MeshPhongMaterial({ vertexColors: true, specular: '#8e795c', shininess: 33 }),
    b: new T.MeshPhongMaterial({ vertexColors: true, specular: '#68638f', shininess: 29 }),
  }

  get(color: Color, role: PieceSymbol) {
    const key = color + role
    if (!this.shapes.has(key)) this.shapes.set(key, sculpt(color, role))
    return this.shapes.get(key)!
  }

  dispose() {
    this.shapes.forEach((model) => Object.values(model).forEach((g) => g?.dispose()))
    Object.values(this.materials).forEach((mat) => mat.dispose())
  }
}

export class Miniature {
  readonly root = new T.Group()
  private figure = new T.Group()
  private body = new T.Group()
  private head = new T.Group()
  private arm = new T.Group()
  private boots = new T.Group()
  private shadow: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>
  private role?: PieceSymbol

  constructor(
    private library: CastLibrary,
    private color: Color,
    shade: T.Texture,
  ) {
    this.shadow = new T.Mesh(
      new T.PlaneGeometry(1, 1),
      new T.MeshBasicMaterial({
        color: 0x10071b,
        transparent: true,
        depthWrite: false,
        map: shade,
      }),
    )
    this.shadow.rotation.x = -pi / 2
    this.shadow.position.y = 0.009
    this.root.add(this.shadow, this.figure)
  }

  private dress(role: PieceSymbol) {
    if (this.role === role) return
    this.role = role
    const shape = this.library.get(this.color, role)
    const material = this.library.materials[this.color]
    this.figure.clear()
    this.body.clear()
    this.head.clear()
    this.arm.clear()
    this.boots.clear()
    const mount = (parent: T.Group, geo: T.BufferGeometry, x = 0, y = 0, z = 0) => {
      const part = new T.Mesh(geo, material)
      part.position.set(x, y, z)
      part.castShadow = true
      parent.add(part)
    }
    mount(this.figure, shape.foot)
    mount(this.body, shape.body, 0, -0.2)
    this.figure.add(this.body, this.boots)
    this.body.add(this.head, this.arm)
    const neck = role === 'p' ? 0.62 : role === 'r' ? 0.81 : 0.967
    this.head.position.y = neck - 0.2
    mount(this.head, shape.head, 0, -neck)
    if (shape.weapon) {
      const hand = role === 'p' ? 0.383 : role === 'r' ? 0.526 : 0.69
      this.arm.position.set(0.24, hand - 0.2, 0.18)
      mount(this.arm, shape.weapon, -0.24, -hand, -0.18)
    }
    if (shape.boot) for (const s of [-1, 1]) mount(this.boots, shape.boot, s * 0.095)
  }

  pose(actor: Actor, ply: Ply, progress: number, seconds: number, active: boolean) {
    const isMover = active && actor === ply.actor
    const taken = active && actor === ply.victim
    const castling = active && ply.rook?.actor === actor
    const t = isMover || castling ? progress : 0
    const { move } = ply
    const path = travel(ply, t)
    const contact = contactTime(ply)
    const vanish = taken ? smooth(progress, contact, contact + 0.146) : 0
    this.root.visible = vanish < 1
    if (!this.root.visible) return
    const upgrade = isMover && move.promotion && t >= 0.73
    const type = upgrade ? move.promotion! : actor.type
    this.dress(type)
    const turn = this.color === 'w' ? pi : 0
    let { x, z } = coordinates(actor.square)
    let y = 0
    if (isMover) {
      x = path.x
      z = path.z
      y = path.y
    } else if (castling && ply.rook) {
      const f = smooth(t, 0.34, 0.79)
      x = T.MathUtils.lerp(x, coordinates(ply.rook.to).x, f)
      // The rook passes behind the king along the brass frame.
      const pass = pulse(t, 0.31, 0.803)
      z += pass * (turn ? 0.546 : -0.546)
      y = 0.08 * pass
    }
    this.root.position.set(x, 0, z)
    this.shadow.scale.setScalar((type === 'p' ? 0.97 : 1.1) * (1 - vanish))
    this.shadow.material.opacity = (0.78 - y * 0.39) * (1 - vanish)
    const phase = actor.id.charCodeAt(0) * 2.57 + Number(actor.id[1])
    const rhythm = { p: 2.49, n: 1.58, r: 1.24, b: 1.8, q: 2.01, k: 1.54 }[type]
    const idle = Math.sin(seconds * rhythm + phase)
    const boost = move.promotion && isMover ? 1 - pulse(t, 0.63, 0.83) * 0.99 : 1
    const crouch = pulse(t, 0.02, 0.29)
    const rebound = pulse(t, path.impact - 0.062, path.impact + 0.135)
    const impact = pulse(t, contact - 0.112, contact + 0.112)
    const attack = ply.victim ? impact : 0
    const checked =
      actor.type === 'k' && /[+#]$/.test(move.san) && actor.color !== move.color && active
        ? pulse(progress, 0.593, 1)
        : 0
    const scale = (1 - vanish) * boost
    this.figure.scale.set(scale, scale * (1 - 0.08 * crouch - 0.1 * rebound), scale)
    this.figure.position.y = y + vanish * (type === 'b' || type === 'q' ? 1.17 : 0.544)
    if (taken) {
      const d = Math.hypot(path.dx, path.dz)
      this.figure.position.x = (vanish * 0.28 * path.dx) / d
      this.figure.position.z = (vanish * 0.28 * path.dz) / d
    } else {
      this.figure.position.x = this.figure.position.z = 0
    }
    const facing = castling && ply.rook ? Math.atan2(-path.dx, 0) : Math.atan2(path.dx, path.dz)
    // Use fixed endpoints, so a knight crossing the middle files can change
    // its resting direction without a visible snap during the jump.
    const rest = (file: number) =>
      turn +
      (type === 'n'
        ? file < 0
          ? turn
            ? -1.18
            : 1.2
          : turn
            ? 1.87
            : -1.1
        : -0.062 * file * (turn ? -1 : 1))
    const from = rest(coordinates(actor.square).x)
    const to = rest(x)
    const angle = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a))
    this.figure.rotation.y =
      from +
      angle(from, facing) * smooth(t, 0.018, 0.245) +
      angle(facing, to) * smooth(t, 0.717, 0.955) +
      vanish * 1.8

    const stride = Math.sin(path.u * 4 * pi)
    const march = type === 'p' || type === 'k' ? stride : 0
    const lean = { p: 0.12, k: 0.05, q: 0.115, n: -0.26, r: 0.225, b: -0.1 }[type]
    this.body.position.y = 0.2 + idle * 0.008 + Math.abs(march) * 0.052
    this.body.rotation.set(
      path.arch * lean + attack * 0.283 - crouch * 0.123 - checked * 0.156 + rebound * 0.156 - vanish * 1.34,
      type === 'q' ? path.arch * 1.51 : march * 0.092,
      0.078 * march + (type === 'b' ? path.arch * 0.161 : 0),
    )
    this.head.rotation.x =
      (type === 'n' ? 0.092 : -0.029) * idle +
      0.087 * rebound -
      checked * 0.192 +
      (type === 'n' ? path.arch * 0.385 : 0)
    this.head.rotation.y = Math.sin(seconds * 1.45 + phase) * 0.103 - 0.126 * attack
    const sweep = { p: 1.33, n: 0, r: 1.77, b: 0.837, q: 1.323, k: 0.645 }[type]
    this.arm.rotation.x = idle * 0.055 + attack * sweep - crouch * 0.412 + march * 0.21
    this.arm.rotation.z = -0.205 * path.arch - attack * 0.445
    this.boots.children.forEach((boot, i) => {
      const step = march * (i ? 1 : -1)
      boot.position.y = Math.max(0, step) * 0.063
      boot.position.z = step * 0.081
    })
  }
}
