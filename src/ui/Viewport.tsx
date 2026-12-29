import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { LoaderCircle } from 'lucide-react'
import { Stage, loadSky, type Shot } from '../stage/stage'
import { frameAt } from '../game/timeline'
import { Piece } from './Piece'

export function Viewport(shot: Shot) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const stage = useRef<Stage | null>(null)
  const latest = useRef(shot)
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading')

  useLayoutEffect(() => {
    latest.current = shot
    stage.current?.render(shot)
  },[shot.game, shot.time, shot.view, shot.flipped])

  useEffect(() => {
    let cancelled = false
    const target = canvas.current!
    function resize() {
      const current = stage.current
      if (!current || !target.clientWidth || !target.clientHeight) return
      const scale = Math.min(1.7, Math.max(1.25, window.devicePixelRatio), 2048/target.clientWidth)
      current.resize(Math.round(target.clientWidth*scale),Math.round(target.clientHeight*scale))
      current.render(latest.current)
    }
    const observer = new ResizeObserver(resize)
    loadSky().then(image => {
      if (cancelled) return
      stage.current = new Stage(target,image)
      resize()
      observer.observe(target)
      setStatus('ready')
    }).catch(error => {
      console.error(error)
      if (!cancelled) setStatus('failed')
    })
    return () => {
      cancelled = true
      observer.disconnect()
      stage.current?.dispose()
      stage.current = null
    }
  },[])

  const {ply,intro,outro} = frameAt(shot.game,shot.time)
  const { move, number } = ply
  return <>
    <canvas ref={canvas} aria-label={intro ? 'Starting chess position' : 'Chess position at ' + number + '. ' + move.san}/>
    {status === 'loading' && <div className="scene-notice"><LoaderCircle className="spin" aria-label="Loading scene"/></div>}
    {status === 'failed' && <div className="scene-notice" role="alert">Unable to load the 3D board. Check that WebGL 2 is enabled and reload.</div>}
    {outro ? <div className="outcome"><strong>{shot.game.result}</strong>{shot.game.ending && <span>{shot.game.ending}</span>}</div>
      : !intro && <div className="move-cue glass">
        <Piece type={move.piece} size={22} />
        {number}{move.color==='w' ? '.' : '...'} {move.san}
      </div>}
  </>
}
