import type { Cast } from '../game/voices'
import { createH264MP4WorkerEncoder } from 'h264-mp4-encoder'
import { loadSounds, scoreFor } from '../audio/score'
import { lineAt } from '../game/story'
import { frameAt } from '../game/timeline'
import { loadSky, Stage, type Shot } from '../stage/stage'

export type Film = Omit<Shot, 'time'> & {
  cast: Cast
  height: number
  speed: number
  story: boolean
  sound: boolean
}
const fps = 24

function captions(ctx: CanvasRenderingContext2D, shot: Shot, line?: string) {
  const { width, height } = ctx.canvas
  const { game, time } = shot
  const { ply, intro, outro } = frameAt(game, time)
  ctx.save()
  ctx.scale(height / 720, height / 720)
  const w = (width * 720) / height
  ctx.textBaseline = 'middle'
  if (line) {
    const glow = ctx.createLinearGradient(0, 592, 0, 720)
    glow.addColorStop(0, '#05031100')
    glow.addColorStop(1, '#050311b3')
    ctx.fillStyle = glow
    ctx.fillRect(0, 592, w, 128)
  }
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
    const brilliant = !intro && ply.brilliant
    const label = intro ? game.white + ' vs ' + game.black : move + (brilliant ? '  !! Brilliant' : '')
    ctx.font = '600 20px "Inter Variable", sans-serif'
    const box = Math.min(600, ctx.measureText(label).width + 34)
    ctx.fillStyle = brilliant ? '#073432f5' : '#0d0f1ce0'
    ctx.beginPath()
    // Player names can be much longer than SAN. Give them their own line
    // even when a wide font is substituted on the viewer's device.
    const top = intro || (brilliant && line) ? 24 : 648
    ctx.roundRect(24, top, box, 48, 11)
    ctx.fill()
    ctx.fillStyle = brilliant ? '#68ffe1' : '#fff'
    ctx.fillText(label, 41, top + 25, box - 34)
  }
  if (line) {
    ctx.fillStyle = '#fff7e5'
    ctx.textAlign = 'center'
    ctx.font = 'italic 30px Georgia, serif'
    ctx.shadowColor = '#000'
    ctx.shadowOffsetY = 2
    ctx.shadowBlur = 6
    ctx.fillText(line, w / 2, 670, w - 390)
  }
  ctx.restore()
}

// Step through the same timeline at exact frame times. A slow device takes
// longer to finish but never drops a move or bakes playback stalls into MP4.
export async function encodeFilm(film: Film, signal: AbortSignal, report: (n: number) => void) {
  const { height, speed, game } = film
  const width = Math.round((height * 8) / 9) * 2
  const count = Math.ceil((game.duration * fps) / speed)
  const score = scoreFor(game, speed, film.story && film.view !== 'overview', film.cast)
  const [sky, bank] = await Promise.all([loadSky(), film.sound ? loadSounds() : undefined])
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
      captions(ctx, shot, lineAt(score.beats, shot.time))
      await encoder.addFrame(video)
      if (performance.now() - last > 75) {
        report((i + 1) / count)
        await new Promise((resolve) => setTimeout(resolve, 0))
        last = performance.now()
      }
    }
    signal.throwIfAborted()
    const bytes = await encoder.finalize()
    const movie = new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'video/mp4' })
    if (!bank) return movie
    report(1)
    const { addSound } = await import('./sound')
    return await addSound(movie, bank, score, signal)
  } finally {
    encoder?.delete()
    stage.dispose()
    canvas.width = video.width = 0
  }
}
