import * as T from 'three'
import { contactTime, type Ply } from '../game/timeline'
import { coordinates } from './board'
import { smooth } from './miniature'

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

export class Effects {
  readonly root = new T.Group()
  private origin = marker(0.48)
  private destination = marker(0.83)
  private ring = new T.Mesh(
    new T.RingGeometry(0.387, 0.413, 48),
    new T.MeshBasicMaterial({ color: 0xfff7d4, transparent: true, depthWrite: false }),
  )
  private sparks = new T.InstancedMesh(
    new T.OctahedronGeometry(0.033),
    new T.MeshBasicMaterial({ color: 0xffce73 }),
    36,
  )
  private light = new T.PointLight(0xb58aff, 1, 2.3, 2)

  constructor() {
    this.ring.rotation.x = -Math.PI / 2
    this.sparks.frustumCulled = false
    this.root.add(this.origin, this.destination, this.ring, this.sparks, this.light)
  }

  update(ply: Ply, t: number, intro: boolean) {
    this.root.visible = !intro
    if (intro) return
    const a = coordinates(ply.move.from),
      b = coordinates(ply.move.to)
    this.origin.position.set(a.x, 0.005, a.z)
    this.destination.position.set(b.x, 0.005, b.z)
    this.ring.position.set(b.x, 0.015, b.z)
    const at = ply.move.promotion && t > 0.603 ? 0.731 : contactTime(ply)
    const flaring = smooth(t, at - 0.08, at + 0.019) * (1 - smooth(t, at + 0.02, at + 0.207))
    this.light.position.set(b.x, 0.791, b.z)
    this.light.intensity = 1.5 + flaring * 3.2
    this.ring.scale.setScalar(1 + flaring * 0.182)
    const center = ply.victim && !ply.move.promotion ? coordinates(ply.victim.square) : b
    const explosion = ply.victim || ply.move.promotion
    const u = (t - at) / 0.264
    this.sparks.visible = u >= 0 && u < 1
    if (!this.sparks.visible) return
    const matrix = new T.Matrix4()
    for (let i = 0; i < this.sparks.count; i++) {
      const angle = i * 2.4
      const dist = 0.241 + u * (0.26 + (i % 5) / 12)
      const scale = (1 - u) * (explosion ? 1.8 : 0.926)
      matrix.makeScale(scale, scale * 1.493, scale)
      matrix.setPosition(
        center.x + Math.cos(angle) * dist,
        0.014 + Math.sin(Math.PI * u) * (0.143 + (i % 7) * 0.062) * (explosion ? 2.8 : 1),
        center.z + Math.sin(angle) * dist,
      )
      this.sparks.setMatrixAt(i, matrix)
    }
    this.sparks.instanceMatrix.needsUpdate = true
  }
}
