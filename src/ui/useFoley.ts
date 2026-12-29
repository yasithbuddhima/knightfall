import { useEffect, useRef, useState } from 'react'
import { contactTime, type Ply } from '../game/timeline'

// A short filtered noise burst for the impact of armor on stone.
function impact(ctx: AudioContext, heavy: boolean) {
  const length = heavy ? 0.23 : 0.124
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * length), ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) {
    const u = i / data.length
    data[i] = (Math.random() - 0.5) * Math.exp(-u * 8)
  }
  const hit = ctx.createBufferSource()
  hit.buffer = buffer
  const filter = ctx.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.setValueAtTime(heavy ? 3200 : 1850, ctx.currentTime)
  filter.frequency.exponentialRampToValueAtTime(heavy ? 160 : 350, ctx.currentTime + length * 0.23)
  hit.connect(filter).connect(ctx.destination)
  hit.start()
}

export function useFoley(ply: Ply, progress: number, playing: boolean) {
  const [on, setOn] = useState(false)
  const audio = useRef<AudioContext | null>(null)
  const previous = useRef({ ply, progress })
  useEffect(
    () => () => {
      void audio.current?.close()
    },
    [],
  )
  useEffect(() => {
    const last = previous.current
    previous.current = { ply, progress }
    const at = contactTime(ply)
    if (!on || !playing || !audio.current || last.ply !== ply) return
    if (last.progress < at && progress >= at) impact(audio.current, !!ply.victim || ply.actor.type === 'r')
  }, [ply, progress, on, playing])

  function toggle() {
    if (!on) {
      audio.current ??= new AudioContext()
      void audio.current.resume()
    }
    setOn(!on)
  }
  return { on, toggle }
}
