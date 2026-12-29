import * as T from 'three'
import type { Color, PieceSymbol } from 'chess.js'
import type { Actor } from '../game/timeline'
import { coordinates } from './board'
import { sculpt, type Cast } from './cast'
import { angle, gait, clamp, mix, pulse, smooth, type Action } from './action'

const pi = Math.PI

const anatomy = {
  // neck, eyes, shoulder height and width, hand height and width
  p: [0.62, 0.77, 0.545, 0.166, 0.383, 0.223],
  r: [0.79, 0.943, 0.716, 0.261, 0.526, 0.322],
  n: [1.01, 1.14, 0.58, 0.14, 0, 0],
  k: [0.965, 1.116, 0.86, 0.224, 0.69, 0.3],
  q: [0.965, 1.116, 0.86, 0.224, 0.69, 0.282],
  b: [0.965, 1.116, 0.86, 0.224, 0.69, 0.3],
}

export class CastLibrary {
  private shapes = new Map<string, Cast>()
  readonly materials = {
    w: new T.MeshPhongMaterial({ vertexColors: true, specular: '#8e795c', shininess: 33 }),
    b: new T.MeshPhongMaterial({ vertexColors: true, specular: '#68638f', shininess: 29 }),
    wEyes: new T.MeshBasicMaterial({ color: '#ffe892' }),
    bEyes: new T.MeshBasicMaterial({ color: '#ff82f9' }),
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

function stance(actor: Actor, square: string) {
  const { x, z } = coordinates(square)
  const front = actor.color === 'w' ? pi : 0
  if (actor.type === 'n') return front + (x > 0 ? -1 : 1) * (actor.color === 'w' ? -1 : 1) * 1.09
  return front + clamp(angle(front, Math.atan2(-x, -z)), -0.41, 0.41) * Math.min(1, Math.abs(x) / 2)
}

function look(actor: Actor, square: string, target: { x: number; z: number }) {
  const { x, z } = coordinates(square)
  if (x === target.x && z === target.z) return 0
  const a = angle(stance(actor, square), Math.atan2(target.x - x, target.z - z))
  return clamp(a, -0.83, 0.83) * (1 - smooth(Math.abs(a), 2.21, pi))
}

export class Miniature {
  readonly root = new T.Group()
  private figure = new T.Group()
  private body = new T.Group()
  private head = new T.Group()
  private eyes = new T.Group()
  private sword = new T.Group()
  private left = new T.Group()
  private right = new T.Group()
  private cape = new T.Group()
  private legs = new T.Group()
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
    const [neck, eye, shoulder, width, hand, grip] = anatomy[role]
    for (const group of [
      this.figure,
      this.body,
      this.head,
      this.eyes,
      this.left,
      this.right,
      this.cape,
      this.sword,
      this.legs,
    ])
      group.clear()
    const mount = (parent: T.Group, geo: T.BufferGeometry, x = 0, y = 0, z = 0) => {
      const mat = this.library.materials
      const part = new T.Mesh(
        geo,
        parent === this.eyes ? (this.color === 'w' ? mat.wEyes : mat.bEyes) : mat[this.color],
      )
      part.position.set(-x, -y, -z)
      part.castShadow = parent !== this.eyes
      parent.add(part)
    }
    this.figure.add(this.body, this.legs)
    this.body.add(this.head, this.right, this.left, this.cape)
    this.head.add(this.eyes)
    this.right.add(this.sword)
    mount(this.body, shape.body, 0, 0.32)
    this.head.position.set(0, neck - 0.32, role === 'n' ? 0.02 : 0)
    mount(this.head, shape.head, 0, neck, this.head.position.z)
    this.eyes.position.set(0, eye - neck, -this.head.position.z)
    mount(this.eyes, shape.eyes, 0, eye)
    const back = role === 'n' ? -0.42 : -0.125
    this.cape.position.set(0, shoulder - 0.32, back)
    mount(this.cape, shape.mantle, 0, shoulder, back)
    if (shape.weapon && shape.left && shape.right) {
      this.left.position.set(-width, shoulder - 0.32, 0)
      this.right.position.set(width, shoulder - 0.32, 0)
      this.sword.position.set(grip - width, hand - shoulder, 0.18)
      mount(this.left, shape.left, -width, shoulder)
      mount(this.right, shape.right, width, shoulder)
      mount(this.sword, shape.weapon, grip, hand, 0.18)
    }
    for (let i = 0; i < (role === 'n' ? 4 : 2); i++) {
      const leg = new T.Group()
      mount(leg, shape.boot, 0, role === 'n' ? 0.386 : 0.31)
      this.legs.add(leg)
    }
  }

  pose(actor: Actor, scene: Action) {
    const { ply, path, seconds, progress, sinceImpact, elapsed, check, mate } = scene
    const { move } = ply
    const moving = actor === ply.actor
    const taken = actor === ply.victim
    const castling = ply.rook?.actor === actor
    const active = moving || castling
    const t = active ? path.t : 0
    const after = active ? ply.after.find((a) => a.id === actor.id)! : actor
    const promoted = moving && move.promotion && progress >= 0.731
    const type = promoted ? move.promotion! : actor.type
    const horse = type === 'n'
    const fall = taken ? clamp(sinceImpact / 0.86, 0, 1) : 0
    this.root.visible = fall < 1
    if (!this.root.visible) return
    this.dress(type)
    const home = coordinates(actor.square)
    let { x, z } = home
    let y = 0
    let distance = path.distance
    let walk = moving ? path.fraction : 0
    const direction = actor.color === 'w' ? 1 : -1
    if (moving) {
      x = path.x
      z = path.z
      y = path.y
    } else if (castling && ply.rook) {
      walk = smooth(t, 0.27, 0.82)
      const end = coordinates(ply.rook.to)
      x = mix(x, end.x, walk)
      distance = Math.abs(end.x - home.x)
      z += pulse(t, 0.21, 0.89) * direction * 0.57
    }

    const seed = actor.id.charCodeAt(0) * 2.581 + Number(actor.id[1]) * 4.793
    const rhythm = { p: 2.51, n: 1.74, r: 1.322, b: 1.21, q: 1.83, k: 1.48 }[type]
    const breath = Math.sin(seconds * rhythm + seed)
    const fidget = Math.sin(seconds * 0.842 + seed * 4.67)
    const curious = pulse((seconds + seed) % 7.5, 0.3, 2.41) * (Math.sin(seed) > 0 ? 1 : -1)
    const awakening = moving && ply.index === 0
    const wake = awakening
      ? smooth(seconds, 1.645, 2.503)
      : smooth(seconds, 0.24 + (seed % 1) * 0.82, 1.85 + (seed % 1) * 0.58)
    const blink = 1 - pulse((seconds + seed) % (3.64 + 0.85 * Math.sin(seed)), 0.022, 0.218)
    const focus = Math.hypot(home.x - scene.focal.x, home.z - scene.focal.z)
    const nearby = active || taken ? 0 : 1 - smooth(focus, 0.98, 3.4)
    const alert = smooth(elapsed, 0.065 + 0.045 * (seed % 3), 0.623) * (1 - smooth(path.t, 0.765, 1))
    const dodge =
      nearby *
      pulse(sinceImpact - focus * 0.047, -0.12, 0.419) *
      (ply.victim ? 1 : horse ? 0.34 : 0.11) *
      (1 - smooth(progress, 0.84, 1))
    const guard = taken ? smooth(path.t, 0.066, path.contact - 0.092) * (1 - smooth(fall, 0, 0.24)) : 0
    const threatened = type === 'k' && actor.color !== ply.actor.color && check
    const worry = threatened ? smooth(sinceImpact, -0.149, 0.47) : 0
    const relief =
      type === 'k' && actor.color === ply.actor.color && /[+#]$/.test(scene.previous?.move.san ?? '')
        ? 1 - smooth(elapsed, 0.065, 0.525)
        : 0
    const checked = worry + relief
    const goodbye = ply.sacrifice && moving ? smooth(seconds, ply.end - ply.hold, ply.end) : 0
    const nod = Math.sin(pi * goodbye)
    const witness =
      ply.sacrifice && !moving && actor.color === ply.actor.color
        ? pulse(seconds, ply.end - ply.hold * 0.847, ply.end)
        : 0
    const commanded =
      type === 'k' && actor.color === ply.actor.color && !active && (check || !!ply.victim || !scene.previous)
    const order = commanded ? pulse(path.t, 0, 0.532) : 0
    const finish = scene.loser
      ? smooth(seconds, ply.end - (mate ? 2.1 : 0.35), ply.end + (mate ? 0 : 1.23))
      : 0
    const bow = scene.loser === this.color ? finish * (type === 'k' ? 1 : 0.48) : 0
    const salute = scene.loser !== this.color ? finish : 0
    const flinch = guard * 0.18 + nearby * alert * 0.1 + dodge * 0.224
    const shatter = smooth(fall, 0.39, 1)
    const recoil = 1 - (1 - fall) ** 3
    const transform = moving && move.promotion ? 1 - pulse(progress, 0.634, 0.828) * 0.98 : 1
    const size = (1 - shatter) * transform
    const retreat = Math.atan2(home.x - scene.incoming.x, home.z - scene.incoming.z)
    const travelYaw = castling ? Math.atan2(-path.dx, 0) : Math.atan2(path.dx, path.dz)
    const from = stance(actor, actor.square)
    const to = stance(after, after.square)
    let facing = travelYaw
    if (moving && move.isEnPassant()) {
      const target = coordinates(ply.victim!.square)
      facing += angle(facing, Math.atan2(target.x - x, target.z - z)) * pulse(t, 0.285, 0.679)
    }
    const face = smooth(t, 0.023, horse ? 0.282 : 0.214)
    const settle = smooth(t, horse ? 0.633 : 0.744, 0.994)
    let yaw = from + angle(from, facing) * face + angle(facing, to) * settle
    if (taken) yaw = from + angle(from, retreat + pi) * smooth(path.t, 0.017, 0.31) + recoil * 0.573
    const turn = look(actor, actor.square, scene.attention)
    const toward = look(after, after.square, scene.focal)
    const sight = mix(turn, toward, smooth(elapsed, 0.093 + 0.09 * (seed % 2), 0.85 + 0.12 * (seed % 2)))
    const following = active ? mix(turn * (1 - face), toward, settle) : taken ? turn * (1 - guard) : sight
    const tracking = following * (horse ? 0.7 : 1) * (1 - 0.7 * bow) * wake
    this.root.position.set(x, 0, z)
    this.shadow.scale.setScalar((type === 'p' ? 0.84 : 1.07) * (1 - shatter))
    this.shadow.material.opacity = (0.83 - y * 0.42) * (1 - shatter)
    this.figure.position.set(
      Math.sin(retreat) * recoil * 0.486,
      y + fall * (1 - fall) * 0.43,
      Math.cos(retreat) * recoil * 0.486,
    )
    this.figure.rotation.set(0, yaw + tracking * 0.25 - 1.048 * nod, 0)
    this.figure.scale.setScalar(size)

    // Shoulder and wrist move independently. A guard can intercept the
    // incoming blade as the attacker winds up, then buckle on the blow.
    const contact = path.contact
    const attacking = moving && !!ply.victim
    const windup = attacking ? pulse(t, contact - 0.34, contact) : 0
    const hit = attacking
      ? smooth(t, contact - 0.128, contact + 0.022) * (1 - smooth(t, contact + 0.048, contact + 0.273))
      : 0
    const ready = pulse(t, 0.016, horse ? 0.323 : 0.267)
    const landing = pulse(t, path.landing - 0.048, path.landing + 0.163)
    const run = active ? Math.sin(Math.PI * walk) : 0
    const leap = horse && moving ? path.y / 1.26 : 0
    const feet = gait(distance, walk, castling ? 1 : path.stop, type === 'r')
    const stepping = type === 'p' || type === 'r' || type === 'k'
    const stride = stepping ? Math.sin(feet.phase * pi) : 0
    const lean = { p: 0.14, r: 0.227, b: -0.11, k: 0.063, n: -0.11, q: 0.119 }[type]
    const load = ready * (horse ? 0.102 : 0.038) + landing * (horse ? 0.09 : 0.035)
    const lifted = horse ? pulse(t, 0.065, 0.449) : 0
    const spell = type === 'b' ? pulse(t, 0.016, 0.934) : 0
    const flourish = type === 'q' ? pulse(t, 0.024, 0.821) : 0
    const height =
      0.32 +
      breath * 0.012 +
      Math.abs(stride) * 0.047 -
      load -
      0.056 * guard -
      0.047 * dodge -
      0.099 * bow -
      0.132 * recoil
    this.body.position.set(stride * 0.026, height, 0.041 * run - 0.053 * flinch)
    this.body.rotation.set(
      run * lean +
        hit * 0.296 +
        landing * 0.26 -
        0.155 * ready -
        0.36 * lifted -
        0.133 * windup -
        0.133 * checked +
        bow * 0.533 -
        flinch * 0.69 -
        recoil * 1.25,
      0.118 * stride - 0.41 * flourish + 0.403 * windup - 0.247 * hit - 0.195 * guard + 0.036 * fidget,
      0.074 * stride + spell * 0.141 - 0.093 * hit + 0.058 * curious - 0.113 * dodge + 0.382 * recoil,
    )
    this.head.rotation.set(
      (horse ? 0.113 : -0.035) * breath +
        0.05 * fidget +
        (awakening ? 0.49 : 0.28) * (1 - wake) +
        0.271 * nod +
        0.156 * witness +
        0.23 * bow +
        0.152 * ready +
        0.143 * landing +
        0.344 * leap -
        0.215 * guard -
        0.209 * checked -
        0.106 * salute -
        0.317 * dodge -
        0.293 * recoil,
      tracking * 0.73 -
        0.371 * nod +
        curious * 0.21 +
        0.066 * fidget -
        0.291 * windup +
        0.313 * hit +
        0.275 * flourish,
      -curious * 0.092 + 0.132 * guard + 0.083 * bow - recoil * 0.364,
    )
    this.eyes.scale.y = Math.max(
      0.001,
      blink *
        wake *
        (1 - smooth(nod, 0.813, 0.985)) *
        (1 + 0.393 * guard + 0.328 * checked - 0.801 * bow) *
        (1 - smooth(fall, 0.01, 0.29)),
    )
    this.cape.rotation.set(
      0.084 + 0.042 * breath + 0.531 * run + 0.178 * landing + 0.24 * hit + 0.163 * spell,
      0.117 * fidget + 0.29 * stride,
      0.09 * breath + 0.27 * flourish,
    )
    const sweep = { p: 1.18, r: 1.751, n: 0, k: 0.813, q: 1.557, b: 0.88 }[type]
    const raise =
      1.177 * windup +
      0.47 * nod +
      0.352 * guard +
      0.184 * alert * nearby +
      0.822 * order +
      0.466 * spell +
      0.417 * salute
    const pitch = -raise - 0.192 * run + 0.216 * stride - 0.056 * breath - 0.364 * hit + 0.51 * bow
    this.right.rotation.set(
      pitch,
      0.071 * fidget + 0.305 * windup - 0.282 * hit,
      0.093 + 0.228 * windup + 0.136 * spell + 0.54 * recoil + 0.16 * salute,
    )
    this.left.rotation.set(
      -0.071 -
        0.961 * guard -
        0.432 * alert * nearby -
        0.517 * checked -
        0.722 * dodge -
        0.371 * hit -
        0.244 * run -
        0.25 * stride +
        0.057 * breath -
        0.544 * order,
      0.49 * guard + 0.247 * hit,
      -0.106 - 0.791 * spell - 0.452 * flourish - 0.53 * recoil - 0.18 * guard,
    )
    this.sword.rotation.set(
      -pitch +
        hit * sweep -
        0.421 * windup -
        0.349 * ready +
        0.389 * order +
        0.288 * nod +
        0.581 * spell +
        0.158 * stride +
        0.512 * guard +
        0.884 * bow +
        0.054 * breath,
      0.15 * stride - 0.284 * hit,
      0.067 + 0.916 * nod - 0.38 * flourish - 0.413 * windup + 0.296 * hit + 0.207 * guard + 0.073 * fidget,
    )

    for (let i = 0; i < this.legs.children.length; i++) {
      const foot = this.legs.children[i]
      const side = i % 2 ? 1 : -1
      if (horse) {
        const fore = i < 2
        const paw = pulse((seconds + seed) % 6.15, 0.177, 0.734) * (i === 1 ? 1 : 0)
        const lift = fore ? lifted + 0.275 * leap : leap
        foot.position.set(
          side * 0.132,
          0.386 + 0.097 * lift - load * 0.36 + 0.056 * paw,
          fore ? 0.166 : -0.304,
        )
        foot.rotation.x =
          (fore ? -1 : 1) * lift * (0.778 + 0.232 * side) - 0.429 * paw + 0.26 * landing + recoil
      } else {
        const { offset, rise } = stepping ? feet.leg(i) : { offset: 0, rise: 0 }
        const bend = Math.asin(clamp(-offset / 0.31, -0.85, 0.85))
        foot.position.set(
          side * (type === 'r' ? 0.143 : 0.099),
          0.31 * Math.cos(bend) + 0.089 * rise,
          side * 0.026,
        )
        foot.rotation.x = bend + 0.11 * guard * side + recoil * 0.526
      }
    }
    // After the shield gives way, the helmet and weapon tumble at different
    // speeds. Animate from the rig's bind pose every time so scrubbing works.
    const [neck, , shoulder, width, hand, grip] = anatomy[type]
    const scatter = Math.sin(fall * pi)
    this.head.position.set(0.114 * recoil, neck - 0.32 + 0.25 * scatter, (horse ? 0.02 : 0) - 0.248 * scatter)
    this.sword.position.set(
      grip - width + 0.274 * scatter,
      hand - shoulder + 0.22 * scatter,
      0.18 + 0.28 * scatter,
    )
    this.sword.rotation.z += fall * 5.9
  }
}
