import * as T from 'three'
import { Forge } from './forge'

export function coordinates(square: string) {
  return { x: square.charCodeAt(0) - 100.5, z: 4.5 - Number(square[1]) }
}

export function texture(size: number, paint: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  paint(canvas.getContext('2d', { willReadFrequently: true })!)
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  return tex
}

export function halo() {
  return texture(128, (ctx) => {
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    gradient.addColorStop(0, '#fff')
    gradient.addColorStop(0.43, '#ffffffea')
    gradient.addColorStop(0.68, '#ffffff77')
    gradient.addColorStop(1, '#ffffff00')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 128, 128)
  })
}

function stone() {
  // A fixed grain seed keeps identical frames on every seek and export.
  return texture(512, (ctx) => {
    let seed = 341
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    ctx.fillStyle = '#ebebeb'
    ctx.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 5500; i++) {
      const size = rand() ** 4 * 64 + 1
      ctx.fillStyle = rand() < 0.45 ? '#19141008' : '#ffffff53'
      ctx.beginPath()
      ctx.ellipse(rand() * 512, rand() * 512, size, size * (rand() * 0.5 + 0.05), -0.4, 0, Math.PI * 2)
      ctx.fill()
    }
    const pixels = ctx.getImageData(0, 0, 512, 512)
    for (let i = 0; i < pixels.data.length; i += 4) {
      const v = pixels.data[i] + (rand() - 0.45) * 19
      pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = v
    }
    ctx.putImageData(pixels, 0, 0)
  })
}

function buildTiles() {
  const g = new Forge()
  for (let row = 0; row < 8; row++)
    for (let col = 0; col < 8; col++) {
      const center = [col - 3.5, -0.057, row - 3.5] as const
      const tint = (row + col) % 2 ? '#414d68' : '#f3dfbd'
      const w = 0.476
      g.plate(
        tint,
        [
          [-w, -w],
          [w, -w],
          [w, w],
          [-w, w],
        ],
        [...center],
        0.076,
        [-Math.PI / 2, 0, 0],
        0.019,
      )
    }
  const tiles = g.finish()!
  const pos = tiles.attributes.position
  const uv = []
  for (let i = 0; i < pos.count; i++) uv.push(0.5 + pos.getX(i) / 8, 0.5 + pos.getZ(i) / 8)
  tiles.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  const map = stone()
  const board = new T.Mesh(
    tiles,
    new T.MeshPhongMaterial({
      vertexColors: true,
      map,
      shininess: 18,
      specular: '#373448',
    }),
  )
  board.receiveShadow = true
  return board
}

// Leave the hidden center out of stacked plinth layers and the lettering
// decal. In a close-up it would otherwise cover the entire frame five times.
function border(size: number, opening: number) {
  const a = size / 2,
    b = opening / 2
  const shape = new T.Shape()
  shape.moveTo(-a, -a).lineTo(-a, a).lineTo(a, a).lineTo(a, -a).closePath()
  const hole = new T.Path()
  hole.moveTo(-b, -b).lineTo(b, -b).lineTo(b, b).lineTo(-b, b).closePath()
  shape.holes.push(hole)
  return shape
}

function surround() {
  const gold = '#b78549',
    dark = '#242034',
    light = '#e6b979'
  const frame = new Forge()
  function rail(color: string, y: number, size: number, depth: number) {
    const g = new T.ExtrudeGeometry(border(size, 8.64), { depth, bevelEnabled: false })
    frame.add(g, color, [0, y - depth / 2, 0], [-Math.PI / 2, 0, 0])
  }
  rail('#14111f', -0.32, 8.72, 0.32)
  rail(gold, -0.44, 8.78, 0.052)
  rail('#413239', -0.505, 8.84, 0.092)
  rail(gold, -0.197, 8.777, 0.087)
  frame.box(dark, [0, -0.126, 0], [8.702, 0.184, 8.702])
  for (const s of [-1, 1]) {
    for (const d of [4.035, 4.301, 4.355]) {
      const w = d === 4.035 ? 0.049 : 0.026
      frame.box(gold, [s * d, -0.032, 0], [w, 0.043, 2 * d])
      frame.box(gold, [0, -0.032, s * d], [2 * d, 0.043, w])
    }
    for (let i = -3; i <= 3; i++) {
      frame.gem(gold, [s * 4.16, -0.026, i], [0.041, 0.016, 0.041])
      frame.gem(gold, [i, -0.026, s * 4.16], [0.041, 0.016, 0.041])
      frame.gem(gold, [s * 4.36, -0.33, i], [0.046, 0.075, 0.123])
      frame.gem(gold, [i, -0.33, s * 4.36], [0.123, 0.075, 0.046])
    }
    for (const t of [-1, 1]) {
      const x = s * 4.177,
        z = t * 4.177
      frame.box(gold, [x, -0.208, z], [0.455, 0.431, 0.455])
      frame.box('#533431', [x, 0.01, z], [0.296, 0.04, 0.296], [0, 0.785, 0])
      frame.gem(light, [x, 0.036, z], [0.19, 0.06, 0.19])
      frame.gem('#9267ff', [x, 0.088, z], [0.113, 0.067, 0.113])
      frame.box(dark, [x, -0.494, z], [0.51, 0.144, 0.51])
      frame.box(light, [x, -0.443, z], [0.52, 0.03, 0.52])
    }
  }
  return new T.Mesh(
    frame.finish(),
    new T.MeshPhongMaterial({
      vertexColors: true,
      shininess: 46,
      specular: '#78665d',
    }),
  )
}

function lettering(flipped: boolean) {
  const map = texture(2048, (ctx) => {
    ctx.scale(2048 / 8.8, 2048 / 8.8)
    ctx.translate(4.4, 4.4)
    if (flipped) ctx.rotate(Math.PI)
    ctx.fillStyle = '#ffdf9f'
    ctx.font = '600 .172px Arial, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    for (let i = 0; i < 8; i++) {
      for (const s of [-1, 1]) {
        ctx.fillText('ABCDEFGH'[flipped ? 7 - i : i], i - 3.5, s * 4.174)
        ctx.fillText(String(flipped ? 1 + i : 8 - i), s * 4.174, i - 3.5)
      }
    }
  })
  map.anisotropy = 4
  const geometry = new T.ShapeGeometry(border(8.8, 8.03))
  const { position, uv } = geometry.attributes
  for (let i = 0; i < position.count; i++)
    uv.setXY(i, 0.5 + position.getX(i) / 8.8, 0.5 + position.getY(i) / 8.8)
  const labels = new T.Mesh(
    geometry,
    new T.MeshBasicMaterial({
      map,
      transparent: true,
      depthWrite: false,
    }),
  )
  labels.rotation.x = -Math.PI / 2
  labels.position.y = -0.008
  return labels
}

export function buildBoard() {
  const board = new T.Group()
  const white = lettering(false),
    black = lettering(true)
  board.add(buildTiles(), surround(), white, black)
  return {
    board,
    orient(flipped: boolean) {
      white.visible = !flipped
      black.visible = flipped
    },
  }
}
