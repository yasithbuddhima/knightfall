import { useEffect, useMemo, useRef, useState } from 'react'
import { loadSounds, mix, scoreFor, type SoundBank } from '../audio/score'
import type { Cast } from '../game/voices'
import type { Game } from '../game/timeline'

export function useFoley(
  game: Game,
  time: number,
  rate: number,
  playing: boolean,
  story: boolean,
  cast: Cast,
) {
  const [on, setOn] = useState(true)
  const [bank, setBank] = useState<SoundBank>()
  const [unavailable, setUnavailable] = useState(false)
  const audio = useRef<AudioContext | null>(null)
  const clock = useRef(time / rate)
  clock.current = time / rate
  const score = useMemo(() => scoreFor(game, rate, story, cast), [game, rate, story, cast])
  useEffect(() => {
    let cancelled = false
    loadSounds()
      .then((data) => {
        if (!cancelled) setBank(data)
      })
      .catch(() => {
        if (!cancelled) setUnavailable(true)
      })
    return () => {
      cancelled = true
      void audio.current?.close()
    }
  }, [])

  // Browsers require the audio context to be resumed by a user gesture.
  function unlock() {
    try {
      const ctx = (audio.current ??= new AudioContext())
      void ctx.resume().catch(() => setUnavailable(true))
    } catch {
      setUnavailable(true)
    }
  }

  useEffect(() => {
    const ctx = audio.current
    if (!bank || !on || !playing || !ctx) return
    const nodes = new Set<AudioBufferSourceNode>()
    let origin = ctx.currentTime - clock.current + 0.032
    let next = clock.current
    const clear = () => {
      nodes.forEach((node) => {
        node.stop()
        node.disconnect()
      })
      nodes.clear()
    }
    function schedule() {
      const now = ctx!.currentTime
      if (Math.abs(now - origin - clock.current) > 0.526) {
        clear()
        origin = now - clock.current + 0.027
        next = clock.current
      }
      while (next < score.duration && origin + next < now + 0.75) {
        const node = ctx!.createBufferSource()
        node.buffer = mix(bank!, score, next, 2)
        node.connect(ctx!.destination)
        node.onended = () => nodes.delete(node)
        nodes.add(node)
        node.start(origin + next)
        next += 2
      }
    }
    schedule()
    const timer = setInterval(schedule, 212)
    return () => {
      clearInterval(timer)
      clear()
    }
  }, [bank, on, playing, score])

  function toggle() {
    if (!on) unlock()
    setOn(!on)
  }
  return { on: on && !unavailable, unavailable, toggle, unlock, beats: score.beats }
}
