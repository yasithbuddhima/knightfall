import * as T from 'three'
import type { View } from './camera'
import { coordinates } from './board'
import { smooth, clamp, pulse, type Action } from './action'

function marker(opacity: number) {
  const mesh = new T.Mesh(
    new T.PlaneGeometry(0.96, 0.96),
    new T.MeshBasicMaterial({
      color: 0x9461ff,
      transparent: true,
      opacity,
      depthWrite: false,
    }),
  )
  mesh.rotation.x = -Math.PI / 2
  const rim = new T.Mesh(
    new T.RingGeometry(0.643, 0.674, 4, 1, Math.PI / 4),
    new T.MeshBasicMaterial({
      color: 0xe6cbff,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
    }),
  )
  rim.position.z = 0.002
  mesh.add(rim)
  return mesh
}

const tau = Math.PI * 2
const noise = (v: number) => (((Math.sin(v * 432.13) * 9137.23) % 1) + 1) % 1
function cluster(tint: number, count: number) {
  const mesh = new T.InstancedMesh(
    new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial({ color: tint }),
    count,
  )
  mesh.frustumCulled = false
  return mesh
}

export class Effects {
  readonly root = new T.Group()
  private origin = marker(0.48)
  private destination = marker(0.83)
  private ring = new T.Mesh(
    new T.RingGeometry(0.407, 0.422, 64),
    new T.MeshBasicMaterial({ color: 0xfff7d4, transparent: true, depthWrite: false }),
  )
  private sparks = cluster(0xffd582, 44)
  private dust = cluster(0xffedc0, 52)
  private chips = cluster(0xbeab95, 23)
  private magic = cluster(0x91edff, 36)
  private light = new T.PointLight(0xffbb52, 1, 2.56, 2)
  private fleck = new T.Object3D()

  constructor() {
    this.ring.rotation.x = -Math.PI / 2
    this.root.add(
      this.origin,
      this.destination,
      this.ring,
      this.sparks,
      this.dust,
      this.magic,
      this.chips,
      this.light,
    )
  }

  update(scene: Action, view: View) {
    const { ply, intro, path, progress, seconds, sinceImpact } = scene
    const cinematic = view === 'cinematic'
    const bright = ply.actor.color === 'w'
    const a = scene.incoming,
      b = scene.focal
    const c = ply.victim ? coordinates(ply.victim.square) : b
    const magic = ply.actor.type === 'b' || ply.actor.type === 'q'
    const leap = ply.actor.type === 'n'
    const strike = !!ply.victim
    const flare = !!ply.move.promotion && scene.acting > 0.607
    const age = flare ? (scene.acting - 0.731) * (ply.end - ply.start - ply.hold) : sinceImpact
    const hot = smooth(age, -0.165, 0.049) * (1 - smooth(age, 0.06, 0.372))
    const brilliant = ply.brilliant && !intro
    this.origin.material.color.set(brilliant ? 0x15ceb0 : 0x9461ff)
    this.destination.material.color.copy(this.origin.material.color)
    this.origin.visible = !intro && !cinematic
    this.destination.visible = this.origin.visible || brilliant
    this.origin.position.set(a.x, 0.005, a.z)
    this.destination.position.set(b.x, 0.005, b.z)
    this.ring.visible = !intro
    this.ring.material.color.set(brilliant ? 0x75ffe0 : !cinematic ? 0xfff7d4 : bright ? 0xffdc86 : 0xd2b0ff)
    this.ring.material.opacity = cinematic ? 0.55 * pulse(progress, 0, 1) + hot * 0.21 : 1
    this.ring.position.set(cinematic ? path.x : b.x, 0.015, cinematic ? path.z : b.z)
    this.ring.scale.setScalar(1 + (brilliant ? 0.92 : strike ? 0.535 : 0.16) * hot)
    this.light.position.set(path.x, 0.742 + path.y, path.z)
    this.light.color.set(
      brilliant ? 0x57ffdb : hot > 0.212 && strike ? 0xffb34b : bright ? 0xffdb8c : 0xb588ff,
    )
    this.light.intensity = intro
      ? 0
      : cinematic
        ? 0.279 * path.arch + hot * (strike ? 4.47 : 1.54)
        : 1.5 + hot * 3.2

    const shard = this.fleck
    // Low drifting embers catch the light between the two ranks.
    this.dust.visible = view !== 'overview'
    if (this.dust.visible) {
      for (let i = 0; i < this.dust.count; i++) {
        const phase = (seconds * (0.103 + noise(i) * 0.14) + noise(i + 12)) % 1
        const s = 0.012 * (0.51 + noise(i + 2)) * Math.sin(phase * Math.PI)
        shard.position.set(
          9.15 * (noise(i * 5 + 1) - 0.5) + Math.sin(seconds * 0.53 + i) * 0.257,
          0.02 + phase * 2.41,
          9.45 * (noise(i * 7) - 0.5) + Math.cos(seconds * 0.867 + i) * 0.17,
        )
        shard.scale.set(s, s * 1.43, s)
        shard.rotation.set(phase, 0, i)
        shard.updateMatrix()
        this.dust.setMatrixAt(i, shard.matrix)
      }
      this.dust.instanceMatrix.needsUpdate = true
    }

    this.magic.visible = (magic || flare || brilliant) && !intro && progress < 1
    if (this.magic.visible) {
      this.magic.material.color.set(brilliant ? 0x68ffe1 : bright ? 0x82e2ff : 0xf0a8ff)
      for (let i = 0; i < this.magic.count; i++) {
        const cycle = (seconds * 0.834 + noise(i + 31)) % 1
        const turn = cycle * tau + i * 2.4
        const dist = (brilliant ? 0.46 : flare ? 0.35 : 0.264) + 0.161 * cycle
        const s =
          (brilliant
            ? 0.04 * pulse(progress, 0, 1)
            : flare
              ? 0.042 * pulse(scene.acting, 0.593, 1)
              : 0.021 * path.arch) * Math.sin(cycle * Math.PI)
        shard.position.set(
          path.x + Math.sin(turn) * dist,
          (flare || brilliant ? 1.86 : 0.857) * cycle,
          path.z + Math.cos(turn) * dist,
        )
        shard.scale.set(s, s * 2.6, s)
        shard.rotation.set(0, turn, 0.47)
        shard.updateMatrix()
        this.magic.setMatrixAt(i, shard.matrix)
      }
      this.magic.instanceMatrix.needsUpdate = true
    }

    // Hot slivers fly from the contact point. The larger stone chips follow
    // the captured piece with a short delay and bounce once on the board.
    this.sparks.visible = !intro && (strike || leap || flare) && age >= 0 && age < 0.89
    this.chips.visible = this.sparks.visible && strike && !flare
    if (!this.sparks.visible) return
    const { dx, dz } = scene.hit
    this.chips.material.color.set(bright ? 0x75629d : 0xe8c697)
    this.sparks.material.color.set(magic && !bright ? 0xf1a1ff : 0xffd58b)
    for (const cloud of [this.sparks, this.chips]) {
      if (!cloud.visible) continue
      const chips = cloud === this.chips
      const center = flare ? b : c
      for (let i = 0; i < cloud.count; i++) {
        const seed = i + ply.index * 39
        const turn = noise(seed) * tau
        const u = clamp(
          (age - (chips ? 0.112 : 0.064) * noise(seed + 7)) /
            (chips ? 0.768 : 0.394 + 0.43 * noise(seed + 5)),
          0,
          1,
        )
        const origin = flare ? 0.5 : !strike ? 0.04 : chips ? 0.374 : ply.actor.type === 'p' ? 0.56 : 0.86
        const arc = u * (1 - u) * (0.76 + noise(seed + 23) * (strike ? 2.3 : 1.46))
        const height = origin * (1 - u) + arc
        const dist = (0.211 + noise(seed + 21) * 0.693) * u
        const along = chips ? 0.131 + dist * 0.68 : strike && !flare ? -0.337 + dist * 0.35 : 0
        const size =
          (chips ? 0.059 : 0.018) *
          (strike || flare ? 1 : 0.546) *
          (0.413 + noise(seed + 12)) *
          smooth(u, 0, 0.092) *
          (1 - smooth(u, 0.39, 1))
        const floor = 0.011 + (chips ? Math.abs(Math.sin((u - 0.73) * 12)) * 0.128 : 0)
        shard.position.set(
          center.x + dx * along + dist * Math.cos(turn),
          chips ? floor + Math.max(0, height - 0.45 * u) : height,
          center.z + dz * along + dist * Math.sin(turn),
        )
        shard.rotation.set(0, turn, 0)
        shard.rotateX(chips ? turn + u * 8 : u * 2.39)
        shard.scale.set(size, size * (chips ? 1.27 : 2.913), size * 0.69)
        shard.updateMatrix()
        cloud.setMatrixAt(i, shard.matrix)
      }
      cloud.instanceMatrix.needsUpdate = true
    }
  }
}
