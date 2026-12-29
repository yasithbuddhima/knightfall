import { scout, type Cast } from '../game/voices'
import { clips, impactAt, storyFor, type Clip } from '../game/story'
import { type Game, type Ply } from '../game/timeline'
import { gait, smooth, travel } from '../stage/action'
import { coordinates } from '../stage/board'

export type Cue = {
  clip: Clip
  scoutClip?: readonly [number, number]
  start: number
  gain: number
  rate: number
}
export type Score = ReturnType<typeof scoreFor>

// Invert the same stride phase used to pose the feet. In particular, stop
// for the sword strike and restart the walk only when the square is free.
export function footfalls(ply: Ply, castle = false) {
  const { distance, stop } = travel(ply, 0)
  const length =
    castle && ply.rook
      ? Math.abs(coordinates(ply.rook.actor.square).x - coordinates(ply.rook.to).x)
      : distance
  const phase = (t: number) =>
    gait(
      length,
      castle ? smooth(t, 0.27, 0.82) : travel(ply, t).fraction,
      castle ? 1 : stop,
      castle || ply.actor.type === 'r',
    )
  const count = phase(0).count
  const times: number[] = []
  for (let k = 1; k <= count; k++) {
    let low = 0,
      high = 1
    for (let i = 0; i < 16; i++) {
      const mid = (low + high) / 2
      if (phase(mid).phase < k - 0.018) low = mid
      else high = mid
    }
    times.push(ply.start + (ply.end - ply.start) * high)
  }
  return times
}

export function scoreFor(game: Game, speed: number, story: boolean, cast: Cast = []) {
  const duration = game.duration / speed
  const beats = story ? storyFor(game, speed, cast) : []
  const cues: Cue[] = []
  function add(clip: Clip, time: number, gain: number, rate = 1) {
    const speech = beats.some((b) => time > b.start - 0.552 * speed && time < b.end + 0.121 * speed)
    cues.push({ clip, start: time / speed, gain: gain * (speech ? 0.46 : 1), rate })
  }
  for (const b of beats)
    cues.push({
      clip: b.line,
      scoutClip: b.voice === 'scout' ? scout[b.line].clip : undefined,
      start: b.start / speed,
      rate: 1,
      gain: 0.93,
    })
  for (const ply of game.plies) {
    const impact = impactAt(ply),
      length = ply.end - ply.start
    const type = ply.actor.type
    const pitch = 0.92 + 0.119 * Math.sin(ply.index * 13.1)
    const fast = Math.min(1.18, Math.max(0.91, speed ** 0.2))
    if (type === 'p' || type === 'r' || type === 'k') {
      const steps = footfalls(ply)
      steps.forEach((t, i) => {
        if (speed > 1.5 && i % 2 === 0 && i < steps.length - 1) return
        const clip = (['march', 'boot', 'heel'] as const)[(i + ply.index) % 3]
        add(
          clip,
          t - 0.014,
          (type === 'r' ? 0.46 : 0.252) * (i === steps.length - 1 ? 1.23 : 0.84),
          fast * pitch * (type === 'r' ? 0.82 : 1.203),
        )
      })
      if (ply.rook) for (const time of footfalls(ply, true)) add('heel', time, 0.259, 0.84)
    } else if (type === 'n') {
      if (ply.index % 3 !== 1) add('snort', ply.start + 0.061, 0.22, pitch)
      add('tack', ply.start + 0.128 * length, 0.287, fast)
      add('boot', impact - 0.071, 0.39, pitch)
      add('heel', impact + 0.09, 0.366, pitch * 0.842)
    } else {
      add('gust', ply.start, type === 'b' ? 0.261 : 0.173, pitch * fast)
      add('march', impact, 0.172, 0.849 * pitch)
    }
    if (ply.victim) {
      if (type !== 'n') add('blade', impact - 0.544, 0.396, fast * pitch)
      add(ply.index % 2 ? 'strike' : 'steel', impact, 0.51, pitch * fast)
      add('boot', impact + 0.028, 0.426, pitch * 0.698)
      add(type === 'n' ? 'crash' : 'shards', impact + 0.18, 0.482, 0.816 * pitch)
    }
    if (ply.move.promotion) add('gust', ply.start + (length - ply.hold) * 0.541, 0.52, 0.79)
  }
  return { duration, beats, cues: cues.sort((a, b) => a.start - b.start) }
}

export const sampleRate = 24000
export type SoundBank = { castle: Float32Array; scout: Float32Array }
let asset: Promise<SoundBank> | undefined
async function decode(file: string) {
  const response = await fetch(import.meta.env.BASE_URL + file)
  if (!response.ok) throw new Error('Cannot load sound')
  const decoder = new OfflineAudioContext(1, 1, sampleRate)
  const data = await decoder.decodeAudioData(await response.arrayBuffer())
  return data.getChannelData(0)
}
export function loadSounds() {
  return (asset ??= Promise.all([decode('castle.mp3'), decode('scout.mp3')])
    .then(([castle, scout]) => ({ castle, scout }))
    .catch((error) => {
      asset = undefined
      throw error
    }))
}

// The live player and encoder request the same small blocks of PCM. Mixing
// by sample index avoids a growing buffer for long correspondence games.
export function mix(bank: SoundBank, score: Score, offset: number, seconds: number) {
  const start = Math.round(offset * sampleRate)
  const frames = Math.max(1, Math.round(Math.min(offset + seconds, score.duration) * sampleRate) - start)
  const buffer = new AudioBuffer({ length: frames, sampleRate, numberOfChannels: 1 })
  const out = buffer.getChannelData(0)
  const [air, loop] = clips.air
  for (let i = 0; i < frames; i++)
    out[i] = bank.castle[Math.round(air * sampleRate) + ((i + start) % (loop * sampleRate))] * 0.136
  for (const cue of score.cues) {
    if (cue.start >= offset + seconds) break
    const samples = cue.scoutClip ? bank.scout : bank.castle
    const [from, duration] = cue.scoutClip ?? clips[cue.clip]
    const last = cue.start + duration / cue.rate
    if (last <= offset) continue
    const origin = Math.round(cue.start * sampleRate)
    const end = Math.min(frames, Math.round(last * sampleRate) - start)
    for (let i = Math.max(0, origin - start); i < end; i++) {
      const x = from * sampleRate + (start + i - origin) * cue.rate
      const a = Math.floor(x)
      out[i] += cue.gain * (samples[a] + (samples[a + 1] - samples[a]) * (x - a))
    }
  }
  for (let i = 0; i < frames; i++) {
    const t = (start + i) / sampleRate
    const fade = Math.min(1, t / 0.105, Math.max(0, (score.duration - t) / 0.28))
    out[i] = Math.tanh(out[i] * 1.236) * fade
  }
  return buffer
}
