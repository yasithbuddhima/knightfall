import {
  AudioBufferSource,
  BlobSource,
  BufferTarget,
  canEncodeAudio,
  EncodedPacketSink,
  EncodedVideoPacketSource,
  Input,
  MP4,
  Mp4OutputFormat,
  Output,
} from 'mediabunny'
import { mix, type Score, type SoundBank } from '../audio/score'

// Copy H.264 packets directly. The original video doesn't go through a second
// decode/encode cycle, and we only need two seconds of PCM at any one time.
export async function addSound(video: Blob, bank: SoundBank, score: Score, signal: AbortSignal) {
  if (!(await canEncodeAudio('aac', { sampleRate: 24000, numberOfChannels: 1, bitrate: 96000 }))) {
    const { registerAacEncoder } = await import('@mediabunny/aac-encoder')
    registerAacEncoder()
  }
  signal.throwIfAborted()
  const input = new Input({ formats: [MP4], source: new BlobSource(video) })
  const output = new Output({
    format: new Mp4OutputFormat({ fastStart: 'in-memory' }),
    target: new BufferTarget(),
  })
  try {
    const track = await input.getPrimaryVideoTrack()
    const decoderConfig = await track?.getDecoderConfig()
    if (!track || !decoderConfig) throw new Error('Could not read H.264 packets.')
    const picture = new EncodedVideoPacketSource('avc')
    const audio = new AudioBufferSource({ codec: 'aac', bitrate: 96000 })
    output.addVideoTrack(picture)
    output.addAudioTrack(audio)
    await output.start()
    const sink = new EncodedPacketSink(track)
    let first = true
    async function frames() {
      for await (const packet of sink.packets()) {
        signal.throwIfAborted()
        await picture.add(packet, first ? { decoderConfig: decoderConfig! } : undefined)
        first = false
      }
      picture.close()
    }
    async function sound() {
      for (let t = 0; t < score.duration; t += 2) {
        signal.throwIfAborted()
        await audio.add(mix(bank, score, t, 2))
      }
      audio.close()
    }
    await Promise.all([frames(), sound()])
    await output.finalize()
    return new Blob([output.target.buffer!], { type: 'video/mp4' })
  } catch (error) {
    await output.cancel()
    throw error
  } finally {
    input.dispose()
  }
}
