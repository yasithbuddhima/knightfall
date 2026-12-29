import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, Download, Film, LoaderCircle } from 'lucide-react'
import type { Cast } from '../game/voices'
import type { Shot } from '../stage/stage'
import { timestamp } from './useReplay'
import { Modal } from './Modal'

type Props = Omit<Shot, 'time'> & { cast: Cast; rate: number; story: boolean; close: () => void }

export function ExportVideo({ game, view, flipped, rate, close, story, cast }: Props) {
  const [sound, setSound] = useState(true)
  const [height, setHeight] = useState(720)
  const [speed, setSpeed] = useState(rate)
  const [url, setUrl] = useState('')
  const [error, setError] = useState(false)
  const [progress, setProgress] = useState<number | null>(null)
  const abort = useRef<AbortController | null>(null)
  const filename = (game.white + '-vs-' + game.black).replace(/[^a-zA-Z0-9_-]+/g, '-').slice(0, 100) + '.mp4'

  useEffect(() => () => abort.current?.abort(), [])
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url)
    },
    [url],
  )

  async function start() {
    setProgress(0)
    setError(false)
    const controller = new AbortController()
    abort.current = controller
    const signal = controller.signal
    try {
      const { encodeFilm } = await import('../video/render')
      const blob = await encodeFilm(
        { game, view, flipped, height, speed, story, sound, cast },
        signal,
        setProgress,
      )
      if (!signal.aborted) setUrl(URL.createObjectURL(blob))
    } catch (e) {
      if (!signal.aborted) {
        console.error(e)
        setError(true)
      }
    } finally {
      if (!signal.aborted) setProgress(null)
    }
  }

  return (
    <Modal title="Export video" close={close}>
      <div className="film-summary">
        <Film size={21} />
        <div>
          <strong>
            {game.white} vs {game.black}
          </strong>
          <span>
            Full game ·{' '}
            {view === 'overview'
              ? 'Overview'
              : view === 'fixed'
                ? 'Fixed POV'
                : view === 'pov'
                  ? 'Player POV'
                  : 'Cinematic'}{' '}
            · {flipped ? 'Black' : 'White'} side
          </span>
        </div>
      </div>
      {url ? (
        <>
          <p className="ready" role="status">
            <CheckCircle2 size={17} />
            Your MP4 is ready
          </p>
          <footer>
            <button className="link" onClick={() => setUrl('')}>
              Change settings
            </button>
            <a className="primary action" href={url} download={filename}>
              <Download size={16} />
              Download MP4
            </a>
          </footer>
        </>
      ) : progress === null ? (
        <>
          <div className="video-settings">
            <label>
              Resolution
              <select value={height} onChange={(e) => setHeight(Number(e.target.value))}>
                <option value={480}>480p · Faster</option>
                <option value={720}>720p · HD</option>
                <option value={1080}>1080p · Full HD</option>
              </select>
            </label>
            <label>
              Playback speed
              <select value={speed} onChange={(e) => setSpeed(Number(e.target.value))}>
                {[0.5, 1, 1.5, 2, 3].map((v) => (
                  <option key={v} value={v}>
                    {v}×
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="include-sound">
            <input type="checkbox" checked={sound} onChange={(e) => setSound(e.currentTarget.checked)} />
            {story ? 'Include narration and sound effects' : 'Include sound effects'}
          </label>
          <p className="hint">
            MP4 · 24 fps · {timestamp(game.duration / speed)}
            {story ? ' · Story captions' : ''}
            {!sound ? ' · Silent' : ''}
          </p>
          {error && <p role="alert">Couldn’t finish this video. Try a lower resolution or turn off sound.</p>}
          <footer>
            <button onClick={close} className="link">
              Cancel
            </button>
            <button onClick={start} className="primary action">
              Create video
            </button>
          </footer>
        </>
      ) : (
        <>
          <div className="progress-row" role="status">
            <LoaderCircle size={16} className="spin" />
            {progress >= 1 ? 'Finishing video' : 'Rendering video'}
            <span>{Math.floor(progress * 100)}%</span>
          </div>
          <progress aria-label="Video progress" value={progress} max={1} />
          <p className="hint">
            Keep this tab open while your device creates the video. Longer games can take several minutes.
          </p>
          <footer>
            <button className="link" onClick={close}>
              Cancel export
            </button>
          </footer>
        </>
      )}
    </Modal>
  )
}
