import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export type Point = [number, number, number]
type Pair = [number, number]
const origin: Point = [0, 0, 0]

/** Build the rigid parts of a miniature once. Vertex colors let all the metal
 * bands, gems and armor plates in a moving part share a single draw call. */
export class Forge {
  private parts: T.BufferGeometry[] = []

  add(g: T.BufferGeometry, tint: string, at: Point, rotation: Point = origin) {
    // Preserve shared vertices when batching. Expanding every primitive to
    // triangle soup costs GPU work and makes software playback rebuild the
    // index on the very first frame of a shot.
    if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i))
    g.deleteAttribute('uv')
    g.rotateX(rotation[0])
    g.rotateY(rotation[1])
    g.rotateZ(rotation[2])
    g.translate(...at)
    const colors = new Float32Array(g.attributes.position.count * 3)
    const c = new T.Color(tint)
    for (let i = 0; i < colors.length; i += 3) c.toArray(colors, i)
    g.setAttribute('color', new T.BufferAttribute(colors, 3))
    this.parts.push(g)
    return this
  }

  box(tint: string, at: Point, size: Point, rotation?: Point) {
    return this.add(new T.BoxGeometry(...size), tint, at, rotation)
  }

  oval(tint: string, at: Point, radius: Point, rotation?: Point, detail = 12) {
    return this.add(
      new T.SphereGeometry(1, detail, Math.ceil(detail * 0.67)).scale(...radius),
      tint,
      at,
      rotation,
    )
  }

  gem(tint: string, at: Point, radius: Point, rotation?: Point) {
    return this.add(new T.OctahedronGeometry(1).scale(...radius), tint, at, rotation)
  }

  // Lathe a profile of [radius, height] pairs, bottom to top.
  turn(tint: string, profile: Pair[], at: Point = origin, sides = 24, depth = 1) {
    const points = profile.map(([r, h]) => new T.Vector2(r, h))
    return this.add(new T.LatheGeometry(points, sides).scale(1, 1, depth), tint, at)
  }

  band(tint: string, y: number, bottom: number, top: number, height: number, at: Point = origin, sides = 20) {
    return this.add(new T.CylinderGeometry(top, bottom, height, sides), tint, [at[0], at[1] + y, at[2]])
  }

  rod(tint: string, a: Point, b: Point, r: number, tip = r, sides = 8) {
    const start = new T.Vector3(...a)
    const end = new T.Vector3(...b)
    const g = new T.CylinderGeometry(tip, r, start.distanceTo(end), sides)
    const axis = end.clone().sub(start).normalize()
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), axis))
    return this.add(g, tint, start.lerp(end, 0.5).toArray())
  }

  curl(tint: string, path: Point[], radius: number, detail = 10) {
    const curve = new T.CatmullRomCurve3(path.map((p) => new T.Vector3(...p)))
    return this.add(new T.TubeGeometry(curve, detail, radius, 6, false), tint, origin)
  }

  plate(tint: string, path: Pair[], at: Point, thickness = 0.03, rotation?: Point, bevel = 0.012) {
    const shape = new T.Shape(path.map(([x, y]) => new T.Vector2(x, y)))
    const g = new T.ExtrudeGeometry(shape, {
      depth: thickness,
      bevelEnabled: !!bevel,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 1,
    })
    g.translate(0, 0, -thickness / 2)
    return this.add(g, tint, at, rotation)
  }

  finish() {
    if (!this.parts.length) return undefined
    const g = mergeGeometries(this.parts)
    this.parts.forEach((p) => p.dispose())
    this.parts = []
    return g
  }
}
