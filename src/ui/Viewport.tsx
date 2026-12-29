import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { LoaderCircle } from 'lucide-react'
import { Stage, loadSky, type Shot } from '../stage/stage'
import { frameAt } from '../game/timeline'
import { Piece } from './Piece'
import { PreviewScale } from './previewScale'

type Preview = Shot & { playing: boolean; line?: string }

function draw(stage: Stage, shot: Preview, quality: PreviewScale) {
  const { clientWidth: w, clientHeight: h } = stage.canvas
  if (!w || !h) return
  const nativeScale = stage.software
    ? shot.playing
      ? Math.min(1.5, 660 / w, Math.sqrt(280000 / (w * h)))
      : Math.min(2, 1800 / w)
    : Math.min(1.7, Math.max(1.25, window.devicePixelRatio), 2048 / w)
  const scale = nativeScale * quality.sample(shot.playing, performance.now())
  stage.resize(Math.max(1, Math.round(w * scale)), Math.max(1, Math.round(h * scale)))
  stage.render(shot)
}

export function Viewport(shot: Preview) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const stage = useRef<Stage | null>(null)
  const [quality] = useState(() => new PreviewScale())
  const latest = useRef(shot)
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading')

  useLayoutEffect(() => {
    latest.current = shot
    if (stage.current) draw(stage.current, shot, quality)
  }, [shot.game, shot.time, shot.view, shot.flipped, shot.playing])

  useEffect(() => {
    let cancelled = false
    const target = canvas.current!
    const observer = new ResizeObserver(() => {
      if (stage.current) draw(stage.current, latest.current, quality)
    })
    loadSky()
      .then((image) => {
        if (cancelled) return
        stage.current = new Stage(target, image)
        observer.observe(target)
        setStatus('ready')
      })
      .catch((error) => {
        console.error(error)
        if (!cancelled) setStatus('failed')
      })
    return () => {
      cancelled = true
      observer.disconnect()
      stage.current?.dispose()
      stage.current = null
    }
  }, [])

  const { ply, intro, outro } = frameAt(shot.game, shot.time)
  const { move, number } = ply
  return (
    <>
      <canvas
        ref={canvas}
        aria-label={intro ? 'Starting chess position' : 'Chess position at ' + number + '. ' + move.san}
      />
      {status === 'loading' && (
        <div className="scene-notice">
          <LoaderCircle className="spin" aria-label="Loading scene" />
        </div>
      )}
      {status === 'failed' && (
        <div className="scene-notice" role="alert">
          Unable to load the 3D scene. Reload to try again.
        </div>
      )}
      {shot.line && (
        <div className="narration">
          <span>{shot.line}</span>
        </div>
      )}
      {outro ? (
        <div className="outcome">
          <strong>{shot.game.result}</strong>
          {shot.game.ending && <span>{shot.game.ending}</span>}
        </div>
      ) : (
        !intro && (
          <div className={'move-cue glass' + (ply.brilliant ? ' brilliant' : '')}>
            <Piece type={move.piece} size={22} />
            {number}
            {move.color === 'w' ? '.' : '...'} {move.san}
            {ply.brilliant && <strong>!! Brilliant</strong>}
          </div>
        )
      )}
    </>
  )
}
