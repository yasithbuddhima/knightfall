import * as T from 'three'
import { Forge } from './forge'

export function coordinates(square: string) {
  return { x: square.charCodeAt(0) - 100.5, z: 4.5 - Number(square[1]) }
}

export function texture(size: number, paint: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  paint(canvas.getContext('2d',{willReadFrequently:true})!)
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  return tex
}

export function halo() {
  return texture(128, ctx => {
    const gradient = ctx.createRadialGradient(64,64,0,64,64,64)
    gradient.addColorStop(0, '#fff')
    gradient.addColorStop(.43, '#ffffffea')
    gradient.addColorStop(.68, '#ffffff77')
    gradient.addColorStop(1, '#ffffff00')
    ctx.fillStyle = gradient
    ctx.fillRect(0,0,128,128)
  })
}

function stone() {
  // A fixed grain seed keeps identical frames on every seek and export.
  return texture(512, ctx => {
    let seed = 341
    const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647
    ctx.fillStyle = '#ebebeb'
    ctx.fillRect(0,0,512,512)
    for (let i=0; i<5500; i++) {
      const size = rand() ** 4 * 64 + 1
      ctx.fillStyle = rand() < .45 ? '#19141008' : '#ffffff53'
      ctx.beginPath()
      ctx.ellipse(rand()*512,rand()*512,size,size*(rand()*.5+.05),-.4,0,Math.PI*2)
      ctx.fill()
    }
    const pixels = ctx.getImageData(0,0,512,512)
    for (let i=0; i<pixels.data.length; i+=4) {
      const v = pixels.data[i] + (rand()-.45)*19
      pixels.data[i] = pixels.data[i+1] = pixels.data[i+2] = v
    }
    ctx.putImageData(pixels,0,0)
  })
}

function buildTiles() {
  const g = new Forge()
  for (let row=0; row<8; row++) for(let col=0; col<8; col++) {
    const center = [col-3.5, -.057, row-3.5] as const
    const tint = (row+col)%2 ? '#414d68' : '#f3dfbd'
    const w = .476
    g.plate(tint,[[-w,-w],[w,-w],[w,w],[-w,w]],[...center],.076,[-Math.PI/2,0,0],.019)
  }
  const tiles = g.finish()!
  const pos = tiles.attributes.position
  const uv = []
  for (let i=0; i<pos.count; i++) uv.push(.5+pos.getX(i)/8,.5+pos.getZ(i)/8)
  tiles.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  const map = stone()
  const board = new T.Mesh(tiles,new T.MeshPhongMaterial({
    vertexColors:true, map, shininess: 18, specular: '#373448',
  }))
  board.receiveShadow = true
  return board
}

function surround() {
  const gold = '#b78549', dark = '#242034', light = '#e6b979'
  const frame = new Forge()
  frame.box('#14111f',[0,-.32,0],[8.72,.32,8.72])
  frame.box(gold,[0,-.44,0],[8.78,.052,8.78])
  frame.box('#413239',[0,-.505,0],[8.84,.092,8.84])
  frame.box(gold,[0,-.197,0],[8.777,.087,8.777])
  frame.box(dark,[0,-.126,0],[8.702,.184,8.702])
  for (const s of [-1,1]) {
    for (const d of [4.035,4.301,4.355]) {
      const w = d===4.035 ? .049 : .026
      frame.box(gold,[s*d,-.032,0],[w,.043,2*d])
      frame.box(gold,[0,-.032,s*d],[2*d,.043,w])
    }
    for (let i=-3; i<=3; i++) {
      frame.gem(gold,[s*4.16,-.026,i],[.041,.016,.041])
      frame.gem(gold,[i,-.026,s*4.16],[.041,.016,.041])
      frame.gem(gold,[s*4.36,-.33,i],[.046,.075,.123])
      frame.gem(gold,[i,-.33,s*4.36],[.123,.075,.046])
    }
    for (const t of [-1,1]) {
      const x = s*4.177, z = t*4.177
      frame.box(gold,[x,-.208,z],[.455,.431,.455])
      frame.box('#533431',[x,.01,z],[.296,.04,.296],[0,.785,0])
      frame.gem(light,[x,.036,z],[.19,.06,.19])
      frame.gem('#9267ff',[x,.088,z],[.113,.067,.113])
      frame.box(dark,[x,-.494,z],[.51,.144,.51])
      frame.box(light,[x,-.443,z],[.52,.03,.52])
    }
  }
  return new T.Mesh(frame.finish(),new T.MeshPhongMaterial({
    vertexColors:true,shininess:46,specular:'#78665d',
  }))
}

function lettering(flipped: boolean) {
  const map = texture(2048, ctx => {
    ctx.scale(2048/8.8,2048/8.8)
    ctx.translate(4.4,4.4)
    if (flipped) ctx.rotate(Math.PI)
    ctx.fillStyle = '#ffdf9f'
    ctx.font = '600 .172px Arial, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    for (let i=0; i<8; i++) {
      for (const s of [-1,1]) {
        ctx.fillText('ABCDEFGH'[flipped ? 7-i : i],i-3.5,s*4.174)
        ctx.fillText(String(flipped ? 1+i : 8-i),s*4.174,i-3.5)
      }
    }
  })
  map.anisotropy = 4
  const labels = new T.Mesh(new T.PlaneGeometry(8.8,8.8), new T.MeshBasicMaterial({
    map, transparent:true, depthWrite:false,
  }))
  labels.rotation.x = -Math.PI/2
  labels.position.y = -.008
  return labels
}

export function buildBoard() {
  const board = new T.Group()
  const white = lettering(false), black = lettering(true)
  board.add(surround(),buildTiles(),white,black)
  return { board, orient(flipped: boolean) {
    white.visible = !flipped
    black.visible = flipped
  } }
}
