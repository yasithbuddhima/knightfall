import { createH264MP4WorkerEncoder } from 'h264-mp4-encoder'
import { frameAt } from '../game/timeline'
import { loadSky, Stage, type Shot } from '../stage/stage'

export type Film = Omit<Shot, 'time'> & { height: number; speed: number }
const fps = 24

function captions(ctx: CanvasRenderingContext2D, shot: Shot) {
  const { width, height } = ctx.canvas
  const { game, time } = shot
  const { ply, intro, outro } = frameAt(game, time)
  ctx.save()
  ctx.scale(height / 720, height / 720)
  const w = (width * 720) / height
  ctx.textBaseline = 'middle'
  if (outro) {
    ctx.fillStyle = '#0b0a18a6'
    ctx.fillRect(0, 0, w, 720)
    ctx.textAlign = 'center'
    ctx.font = '650 50px "Inter Variable", sans-serif'
    ctx.fillStyle = '#fff'
    ctx.fillText(game.result, w / 2, game.ending ? 339 : 360)
    ctx.font = '500 23px "Inter Variable", sans-serif'
    ctx.fillText(game.ending, w / 2, 398)
  } else {
    const move = ply.number + (ply.actor.color === 'w' ? '. ' : '... ') + ply.move.san
    const label = intro ? game.white + ' vs ' + game.black : move
    ctx.font = '600 20px "Inter Variable", sans-serif'
    const box = Math.min(600, ctx.measureText(label).width + 34)
    ctx.fillStyle = '#0d0f1ce0'
    ctx.beginPath()
    ctx.roundRect(24, 648, box, 48, 11)
    ctx.fill()
    ctx.fillStyle = '#fff'
    ctx.fillText(label, 41, 673, box - 34)
  }
  ctx.restore()
}

// Step through the same timeline at exact frame times. A slow device takes
// longer to finish but never drops a move or bakes playback stalls into MP4.
export async function encodeFilm(film: Film, signal: AbortSignal, report: (n: number) => void) {
  const { height, speed, game } = film
  const width = Math.round((height * 8) / 9) * 2
  const count = Math.ceil((game.duration * fps) / speed)
  const sky = await loadSky()
  signal.throwIfAborted()
  const canvas = document.createElement('canvas')
  const stage = new Stage(canvas, sky)
  const video = document.createElement('canvas')
  video.width = width
  video.height = height
  const ctx = video.getContext('2d', { alpha: false, willReadFrequently: true })!
  let encoder: Awaited<ReturnType<typeof createH264MP4WorkerEncoder>> | undefined
  try {
    stage.resize(width, height)
    encoder = await createH264MP4WorkerEncoder({
      width,
      height,
      frameRate: fps,
      speed: 4,
      kbps: height === 480 ? 2600 : height === 720 ? 5400 : 9400,
      workers: Math.min(3, Math.max(1, navigator.hardwareConcurrency - 1 || 1)),
      maxQueuedFrames: 8,
      gpu: !stage.software,
    })
    let last = performance.now()
    for (let i = 0; i < count; i++) {
      signal.throwIfAborted()
      const shot = { ...film, time: (i * speed) / fps }
      stage.render(shot)
      ctx.drawImage(canvas, 0, 0)
      captions(ctx, shot)
      await encoder.addFrame(video)
      if (performance.now() - last > 75) {
        report((i + 1) / count)
        await new Promise((resolve) => setTimeout(resolve, 0))
        last = performance.now()
      }
    }
    signal.throwIfAborted()
    const bytes = await encoder.finalize()
    return new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'video/mp4' })
  } finally {
    encoder?.delete()
    stage.dispose()
    canvas.width = video.width = 0
  }
}
