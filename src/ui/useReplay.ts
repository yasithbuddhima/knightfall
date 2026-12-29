import { useCallback, useEffect, useState } from 'react'
import { shuffleVoices } from '../game/voices'
import { stepTime, type Game } from '../game/timeline'

export function useReplay(game: Game, initial: number) {
  const [time, setTime] = useState(initial)
  const [playing, setPlaying] = useState(false)
  const [cast, setCast] = useState(() => shuffleVoices())
  const recast = () => setCast(shuffleVoices(cast))
  const [rate, setRate] = useState(1)
  const pause = useCallback(() => setPlaying(false), [])
  const seek = useCallback(
    (value: number) => {
      pause()
      setTime(Math.min(game.duration, Math.max(0, value)))
    },
    [game, pause],
  )
  function toggle() {
    if (time >= game.duration) recast()
    setTime((t) => (t >= game.duration ? 0 : t))
    setPlaying((on) => !on)
  }
  const step = useCallback(
    (direction: -1 | 1) => {
      pause()
      setTime((t) => stepTime(game, t, direction))
    },
    [game, pause],
  )
  useEffect(() => {
    if (!playing) return
    let last = performance.now()
    let id: number
    function advance(now: number) {
      const delta = Math.max(0, now - last)
      last = now
      setTime((t) => Math.min(game.duration, t + (delta * rate) / 1000))
      id = requestAnimationFrame(advance)
    }
    id = requestAnimationFrame(advance)
    function background() {
      if (document.hidden) pause()
    }
    document.addEventListener('visibilitychange', background)
    return () => {
      cancelAnimationFrame(id)
      document.removeEventListener('visibilitychange', background)
    }
  }, [playing, rate, game, pause])
  useEffect(() => {
    if (time >= game.duration) pause()
  }, [time, game, pause])
  return { time, playing, cast, recast, rate, setRate, pause, seek, toggle, step }
}

export type Replay = ReturnType<typeof useReplay>

export function timestamp(seconds: number) {
  const s = Math.floor(seconds)
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0')
}
