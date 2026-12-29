import * as T from 'three'
import { SoftwareLens } from './optics'
import type { Lens } from './camera'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// On machines without a GPU, a small depth-buffer renderer can be faster than
// emulating a WebGL driver. This path consumes the exact same meshes, poses,
// projection and textures as the GPU viewer. It only needs opaque miniatures,
// a textured board and the transparent planes used by the stage.
type Triangles = {
  vertices: Float32Array
  indices: ArrayLike<number>
  screen: Float32Array
}
type Pixels = { width: number; height: number; data: Uint8ClampedArray }

const models = new WeakMap<T.BufferGeometry, Triangles>()
const images = new WeakMap<T.Texture, Pixels>()

function pixels(map: T.Texture) {
  let tex = images.get(map)
  if (!tex) {
    const canvas = map.image as HTMLCanvasElement
    tex = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height)
    images.set(map, tex)
  }
  return tex
}

function model(source: T.BufferGeometry) {
  let cached = models.get(source)
  if (cached) return cached
  const g = source.index ? source : mergeVertices(source)
  const { position, normal, color, uv } = g.attributes
  const vertices = new Float32Array(position.count * 11)
  for (let i = 0; i < position.count; i++) {
    const j = i * 11
    vertices[j] = position.getX(i)
    vertices[j + 1] = position.getY(i)
    vertices[j + 2] = position.getZ(i)
    vertices[j + 3] = normal.getX(i)
    vertices[j + 4] = normal.getY(i)
    vertices[j + 5] = normal.getZ(i)
    vertices[j + 6] = color ? color.getX(i) : 1
    vertices[j + 7] = color ? color.getY(i) : 1
    vertices[j + 8] = color ? color.getZ(i) : 1
    vertices[j + 9] = uv ? uv.getX(i) : 0
    vertices[j + 10] = uv ? 1 - uv.getY(i) : 0
  }
  cached = { vertices, indices: g.index!.array, screen: new Float32Array(position.count * 8) }
  models.set(source, cached)
  return cached
}

const srgb = Uint8Array.from({ length: 4096 }, (_, i) => Math.round(255 * (i / 4095) ** 0.4545))
const tone = (linear: number) => srgb[Math.min(4095, Math.max(0, Math.floor(linear * 4095)))]

export class SoftwareRenderer {
  private optics = new SoftwareLens()
  private ctx: CanvasRenderingContext2D
  private frame!: ImageData
  private background!: ImageData
  private depth!: Float32Array
  private frustum = new T.Frustum()
  private view = new T.Matrix4()
  private proj = new T.Matrix4()
  private normalMatrix = new T.Matrix3()
  private position = new T.Vector3()
  private eye = new T.Vector3()
  private modelMatrix = new T.Matrix4()
  private instance = new T.Matrix4()

  constructor(canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: true })!
  }

  setSize(width: number, height: number) {
    this.ctx.canvas.width = width
    this.ctx.canvas.height = height
    this.frame = this.ctx.createImageData(width, height)
    this.depth = new Float32Array(width * height)
  }

  private clear(sky: T.Texture, lens: Lens) {
    const { width, height } = this.frame
    if (width !== this.background?.width || height !== this.background?.height) {
      const image = sky.image as HTMLCanvasElement
      this.background = image.getContext('2d')!.getImageData(0, 0, width, height)
    }
    if (lens.scale === 1) this.frame.data.set(this.background.data)
    else {
      this.ctx.drawImage(
        sky.image as HTMLCanvasElement,
        width * lens.skyX,
        height * lens.skyY,
        width * lens.scale,
        height * lens.scale,
        0,
        0,
        width,
        height,
      )
      this.frame = this.ctx.getImageData(0, 0, width, height)
    }
    this.depth.fill(0)
  }

  private project(data: Triangles, matrix: T.Matrix4, material: T.MeshBasicMaterial | T.MeshPhongMaterial) {
    const { width, height } = this.frame
    const { vertices: v, screen: s } = data
    const m = this.proj.multiplyMatrices(this.view, matrix).elements
    const n = this.normalMatrix.getNormalMatrix(matrix).elements
    const lit = material instanceof T.MeshPhongMaterial
    const spec = lit ? material.specular.r : 0
    const tint = material.color
    const eye = this.eye.clone().sub(this.position.setFromMatrixPosition(matrix)).normalize()
    const half = eye.add(new T.Vector3(-0.636, 0.742, 0.212)).normalize()

    for (let i = 0, j = 0; i < v.length; i += 11, j += 8) {
      const x = v[i],
        y = v[i + 1],
        z = v[i + 2]
      const depth = 1 / (m[3] * x + m[7] * y + m[11] * z + m[15])
      s[j] = (1 + (m[0] * x + m[4] * y + m[8] * z + m[12]) * depth) * width * 0.5
      s[j + 1] = (1 - (m[1] * x + m[5] * y + m[9] * z + m[13]) * depth) * height * 0.5
      s[j + 2] = depth
      if (lit) {
        const a = v[i + 3],
          b = v[i + 4],
          c = v[i + 5]
        let nx = n[0] * a + n[3] * b + n[6] * c,
          ny = n[1] * a + n[4] * b + n[7] * c,
          nz = n[2] * a + n[5] * b + n[8] * c
        const len = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz || 1)
        nx *= len
        ny *= len
        nz *= len
        const key = Math.max(0, -0.636 * nx + 0.742 * ny + 0.212 * nz)
        const rim = Math.max(0, 0.13 * nx + 0.39 * ny - 0.91 * nz)
        const side = Math.max(0, 0.94 * nx + 0.236 * ny + 0.236 * nz)
        let shine = Math.max(0, nx * half.x + ny * half.y + nz * half.z)
        shine *= shine
        shine *= shine
        shine *= shine
        shine *= shine
        shine = shine * shine * spec * 2.7
        s[j + 3] = tone((0.153 + 0.084 * ny + 0.682 * key + 0.313 * rim + 0.171 * side) * v[i + 6] + shine)
        s[j + 4] = tone(
          (0.149 + 0.093 * ny + 0.48 * key + 0.424 * rim + 0.127 * side) * v[i + 7] + shine * 0.75,
        )
        s[j + 5] = tone(
          (0.224 + 0.103 * ny + 0.284 * key + 0.831 * rim + 0.322 * side) * v[i + 8] + shine * 0.55,
        )
      } else {
        s[j + 3] = tone(tint.r)
        s[j + 4] = tone(tint.g)
        s[j + 5] = tone(tint.b)
      }
      s[j + 6] = v[i + 9] * depth
      s[j + 7] = v[i + 10] * depth
    }
  }

  private draw(data: Triangles, tex: Pixels | null, opacity: number, opaque: boolean) {
    const { width, height, data: dst } = this.frame
    const { indices, screen: v } = data
    const zbuf = this.depth
    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i] * 8,
        b = indices[i + 1] * 8,
        c = indices[i + 2] * 8
      const x0 = v[a],
        y0 = v[a + 1],
        x1 = v[b],
        y1 = v[b + 1],
        x2 = v[c],
        y2 = v[c + 1]
      const dx1 = x1 - x0,
        dy1 = y1 - y0,
        dx2 = x2 - x0,
        dy2 = y2 - y0
      const area = dy1 * dx2 - dx1 * dy2
      if (area <= 0.004) continue
      const left = Math.max(0, Math.ceil(Math.min(x0, x1, x2) - 0.5))
      const right = Math.min(width - 1, Math.floor(Math.max(x0, x1, x2) - 0.5))
      const top = Math.max(0, Math.ceil(Math.min(y0, y1, y2) - 0.5))
      const bottom = Math.min(height - 1, Math.floor(Math.max(y0, y1, y2) - 0.5))
      if (right < left || bottom < top) continue
      const db = -dy2 / area,
        dc = dy1 / area
      const span = right - left > 36
      const ab = dx1 / dy1,
        ac = dx2 / dy2,
        bc = (x2 - x1) / (y2 - y1)
      for (let y = top; y <= bottom; y++) {
        let start = left,
          end = right
        // On broad triangles, intersect this scanline with the edges.
        // This skips most of the bounding box of a long, thin brass rail.
        if (span) {
          const row = y + 0.5
          const edgeAB = y0 > row !== y1 > row
          const edgeAC = y0 > row !== y2 > row
          const first = edgeAB ? x0 + (row - y0) * ab : x1 + (row - y1) * bc
          const last = edgeAC ? x0 + (row - y0) * ac : x1 + (row - y1) * bc
          start = Math.max(left, Math.floor(Math.min(first, last) - 0.5))
          end = Math.min(right, Math.ceil(Math.max(first, last) - 0.5))
        }
        let wb = (start + 0.5 - x0) * db + ((y + 0.5 - y0) * dx2) / area
        let wc = (start + 0.5 - x0) * dc - ((y + 0.5 - y0) * dx1) / area
        for (let x = start; x <= end; x++, wb += db, wc += dc) {
          const wa = 1 - wb - wc
          if (wb < 0 || wc < 0 || wa < 0) continue
          const pos = y * width + x
          const depth = wa * v[a + 2] + wb * v[b + 2] + wc * v[c + 2]
          if (depth < zbuf[pos]) continue
          let r = wa * v[a + 3] + wb * v[b + 3] + wc * v[c + 3]
          let g = wa * v[a + 4] + wb * v[b + 4] + wc * v[c + 4]
          let blue = wa * v[a + 5] + wb * v[b + 5] + wc * v[c + 5]
          let alpha = opacity
          if (tex) {
            const u = (wa * v[a + 6] + wb * v[b + 6] + wc * v[c + 6]) / depth
            const t = (wa * v[a + 7] + wb * v[b + 7] + wc * v[c + 7]) / depth
            const k =
              (Math.min(tex.width - 1, Math.max(0, Math.floor(u * tex.width))) +
                Math.min(tex.height - 1, Math.max(0, Math.floor(t * tex.height))) * tex.width) *
              4
            r *= tex.data[k] / 255
            g *= tex.data[k + 1] / 255
            blue *= tex.data[k + 2] / 255
            alpha *= tex.data[k + 3] / 255
          }
          const f = pos * 4
          if (opaque) {
            zbuf[pos] = depth
            dst[f] = r
            dst[f + 1] = g
            dst[f + 2] = blue
          } else if (alpha > 0) {
            dst[f] = r * alpha + dst[f] * (1 - alpha)
            dst[f + 1] = g * alpha + dst[f + 1] * (1 - alpha)
            dst[f + 2] = blue * alpha + dst[f + 2] * (1 - alpha)
          }
        }
      }
    }
  }

  render(scene: T.Scene, camera: T.PerspectiveCamera, lens: Lens) {
    this.clear(scene.background as T.Texture, lens)
    camera.updateMatrixWorld()
    scene.updateMatrixWorld()
    this.view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    this.frustum.setFromProjectionMatrix(this.view)
    this.eye.copy(camera.position)
    const overlays: T.Mesh[] = []
    const opaque: T.Mesh[] = []
    const drawMesh = (mesh: T.Mesh) => {
      const mat = mesh.material as T.MeshPhongMaterial
      const data = model(mesh.geometry)
      const map = mat.map ? pixels(mat.map) : null
      const instances = mesh instanceof T.InstancedMesh ? mesh.count : 1
      for (let i = 0; i < instances; i++) {
        let matrix = mesh.matrixWorld
        if (mesh instanceof T.InstancedMesh) {
          mesh.getMatrixAt(i, this.instance)
          matrix = this.modelMatrix.multiplyMatrices(matrix, this.instance)
        }
        this.project(data, matrix, mat)
        this.draw(data, map, mat.opacity, mat.depthWrite)
      }
    }
    scene.traverseVisible((obj) => {
      if (obj instanceof T.Mesh && (!obj.frustumCulled || this.frustum.intersectsObject(obj))) {
        if (obj.material.transparent) overlays.push(obj)
        else opaque.push(obj)
      }
    })
    // Draw near surfaces first so depth testing rejects hidden fragments.
    opaque.sort((a, b) => Number(b.castShadow) - Number(a.castShadow))
    opaque.forEach(drawMesh)
    overlays.forEach(drawMesh)
    this.ctx.putImageData(this.frame, 0, 0)
    this.optics.expose(this.ctx, lens, this.frame, this.depth)
  }

  dispose() {
    /* Buffers follow the lifetime of this renderer. */
  }
}
