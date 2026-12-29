import * as T from 'three'
import { CinemaRenderer } from './optics'
import { SoftwareRenderer } from './software'
import type { Game } from '../game/timeline'
import { actionAt } from './action'
import { buildBoard, halo } from './board'
import { direct, type View } from './camera'
import { CastLibrary, Miniature } from './miniature'
import { Effects } from './effects'

export type Shot = { game: Game; time: number; view: View; flipped: boolean }

function lightStage(scene: T.Scene) {
  scene.add(new T.HemisphereLight(0xd6ddff, 0x8778a5, 1.06))
  const main = new T.DirectionalLight(0xffdab1, 2.06)
  main.position.set(-6, 7, 2)
  main.castShadow = true
  main.shadow.mapSize.set(1024, 1024)
  Object.assign(main.shadow.camera, { left: -6.6, right: 6.6, top: 6.6, bottom: -6.6, near: 0.3, far: 24 })
  main.shadow.normalBias = 0.018
  main.shadow.bias = -0.00025
  const moon = new T.DirectionalLight(0xa1bfff, 2.58)
  moon.position.set(1, 3, -7)
  const rim = new T.DirectionalLight(0xc3aaff, 1.02)
  rim.position.set(8, 2, 2)
  scene.add(main, moon, rim)
}

export class Stage {
  private renderer: CinemaRenderer | SoftwareRenderer
  readonly software: boolean
  private scene = new T.Scene()
  private camera = new T.PerspectiveCamera(35, 1, 0.15, 65)
  private effects = new Effects()
  private table = buildBoard()
  private cast = new CastLibrary()
  private shade = halo()
  private actors = new Map<string, Miniature>()
  private sky = new T.CanvasTexture(document.createElement('canvas'))
  private width = 0
  private height = 0

  constructor(
    readonly canvas: HTMLCanvasElement,
    private backdrop: HTMLImageElement,
  ) {
    const context = canvas.getContext('webgl2', {
      antialias: true,
      alpha: false,
      failIfMajorPerformanceCaveat: true,
    })
    this.software = !context
    if (context) {
      const renderer = new T.WebGLRenderer({ canvas, context, antialias: true, alpha: false })
      renderer.shadowMap.enabled = true
      renderer.shadowMap.type = T.PCFSoftShadowMap
      this.renderer = new CinemaRenderer(renderer)
    } else {
      this.renderer = new SoftwareRenderer(canvas)
    }
    this.sky.colorSpace = T.SRGBColorSpace
    this.scene.background = this.sky
    const contact = new T.Mesh(
      new T.PlaneGeometry(15, 14),
      new T.MeshBasicMaterial({
        map: this.shade,
        transparent: true,
        color: '#05021a',
        opacity: 0.963,
        depthWrite: false,
      }),
    )
    contact.rotation.x = -Math.PI / 2
    contact.position.y = -0.59
    this.scene.add(contact, this.table.board, this.effects.root)
    lightStage(this.scene)
  }

  resize(width: number, height: number) {
    if (this.width === width && this.height === height) return
    this.renderer.setSize(width, height)
    this.width = width
    this.height = height
    // Keep the moon round and the castle visible on tall phones. Give the
    // terrace the remaining space below the skyline.
    const image = this.backdrop
    const aspect = width / height
    const sw = image.width * Math.min(1, 0.51 + aspect * 0.29)
    const sh = image.height * Math.min(1, 0.61 + 0.62 / aspect)
    const anchor = T.MathUtils.lerp(0.81, 0.5, T.MathUtils.smoothstep(aspect, 0.9, 1.4))
    const left = (image.width - sw) * anchor
    const horizon = Math.round(image.height * 0.2)
    const top = Math.round(Math.min(height * 0.42, (width / sw) * horizon))
    const sky = this.sky.image as HTMLCanvasElement
    this.sky.dispose()
    sky.width = width
    sky.height = height
    const ctx = sky.getContext('2d', { willReadFrequently: this.software })!
    ctx.drawImage(image, left, 0, sw, horizon, 0, 0, width, top)
    ctx.drawImage(image, left, horizon, sw, sh - horizon, 0, top, width, height - top)
    this.sky.needsUpdate = true
  }

  render({ game, time, view, flipped }: Shot) {
    const action = actionAt(game, time)
    const { ply } = action
    for (const model of this.actors.values()) model.root.visible = false
    for (const actor of ply.before) {
      const key = actor.color + actor.id
      let model = this.actors.get(key)
      if (!model) {
        model = new Miniature(this.cast, actor.color, this.shade)
        this.actors.set(key, model)
        this.scene.add(model.root)
      }
      model.pose(actor, action)
    }
    this.table.orient(flipped)
    this.effects.update(action, view)
    const lens = direct(this.camera, this.width, this.height, view, game, time, flipped)
    this.sky.repeat.set(lens.scale, lens.scale)
    this.sky.offset.set(lens.skyX, 1 - lens.scale - lens.skyY)
    this.renderer.render(this.scene, this.camera, lens)
  }

  dispose() {
    this.scene.traverse((child) => {
      if (child instanceof T.DirectionalLight) child.shadow.dispose()
      if (child instanceof T.InstancedMesh) child.dispose()
      if (child instanceof T.Mesh) {
        child.geometry.dispose()
        child.material.map?.dispose()
        child.material.dispose()
      }
    })
    this.cast.dispose()
    this.sky.dispose()
    this.renderer.dispose()
  }
}

export function loadSky() {
  const image = new Image()
  image.src = import.meta.env.BASE_URL + 'citadel.webp'
  return image.decode().then(() => image)
}
