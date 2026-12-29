import { useEffect, useRef, useState, type CSSProperties } from 'react'
import {
  BookOpenText,
  Clapperboard,
  Maximize,
  Minimize,
  Pause,
  Play,
  RotateCcw,
  ArrowLeftRight,
  SkipBack,
  SkipForward,
  ChevronLeft,
  ChevronRight,
  Volume2,
  VolumeX,
  Grid2X2,
} from 'lucide-react'
import { Select } from './Select'
import { Viewport } from './Viewport'
import { useFoley } from './useFoley'
import { timestamp, type Replay } from './useReplay'
import { lineAt } from '../game/story'
import type { Shot } from '../stage/stage'
import type { View } from '../stage/camera'

type Props = Shot & {
  replay: Replay
  setView: (v: View) => void
  flip: () => void
  blocked: boolean
  story: boolean
  toggleStory: () => void
}

export function Player({ replay, game, view, flipped, setView, flip, blocked, story, toggleStory }: Props) {
  const { time, playing, seek, step, rate, setRate } = replay
  const audio = useFoley(game, time, rate, playing, story, replay.cast)
  function toggle() {
    if (!playing && audio.on) audio.unlock()
    replay.toggle()
  }
  const [expanded, setExpanded] = useState(false)
  const player = useRef<HTMLDivElement>(null)

  function fullscreen() {
    if (document.fullscreenElement) void document.exitFullscreen()
    else if (expanded) setExpanded(false)
    else if (player.current?.requestFullscreen)
      void player.current.requestFullscreen().catch(() => setExpanded(true))
    else setExpanded(true)
  }

  useEffect(() => {
    const change = () => setExpanded(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', change)
    return () => document.removeEventListener('fullscreenchange', change)
  }, [])
  useEffect(() => {
    if (blocked) return
    function handle(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return
      const key = e.key.toLowerCase()
      if (key === ' ' && e.target instanceof HTMLButtonElement && e.target.matches(':focus-visible')) return
      if (key === ' ') toggle()
      else if (key === 'arrowleft') step(-1)
      else if (key === 'arrowright') step(1)
      else if (key === 'home') seek(0)
      else if (key === 'end') seek(game.duration)
      else if (key === 'f') fullscreen()
      else if (key === 'm') audio.toggle()
      else if (key === 's' && view !== 'overview') toggleStory()
      else if (key === 'escape' && expanded) setExpanded(false)
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', handle)
    return () => window.removeEventListener('keydown', handle)
  })

  return (
    <section
      ref={player}
      className={'panel theater' + (expanded ? ' expanded' : '')}
      aria-label="Replay player"
    >
      <div className={view === 'pov' || view === 'fixed' ? 'viewport player-pov' : 'viewport'}>
        <Viewport
          line={lineAt(audio.beats, time)}
          playing={playing}
          game={game}
          view={view}
          time={time}
          flipped={flipped}
        />
        <div className="camera-menu glass">
          <Select<'white' | 'black' | 'fixed' | 'cinematic' | 'overview'>
            label="Camera"
            icon={view !== 'overview' ? <Clapperboard size={17} /> : <Grid2X2 size={16} />}
            options={[
              { value: 'white', label: 'White POV' },
              { value: 'black', label: 'Black POV' },
              { value: 'fixed', label: 'Fixed POV' },
              { value: 'cinematic', label: 'Cinematic' },
              { value: 'overview', label: 'Overview' },
            ]}
            value={view === 'pov' ? (flipped ? 'black' : 'white') : view}
            onSelect={(choice) => {
              if (choice === 'white' || choice === 'black') {
                if ((choice === 'black') !== flipped) flip()
                setView('pov')
              } else setView(choice)
            }}
          />
        </div>
        {view !== 'overview' && (
          <button
            type="button"
            className="story-switch glass"
            aria-label="Story"
            aria-pressed={story}
            title="Story captions and narration (S)"
            onClick={toggleStory}
          >
            <BookOpenText size={17} /> Story
          </button>
        )}
        <button
          className="flip glass icon-button"
          onClick={flip}
          aria-pressed={flipped}
          title="Flip board"
          aria-label="Flip board"
        >
          <ArrowLeftRight size={18} />
        </button>
      </div>
      <div className="controls">
        <input
          className="scrubber"
          type="range"
          min="0"
          max={game.duration}
          step="any"
          value={time}
          aria-label="Replay timeline"
          aria-valuetext={timestamp(time) + ' of ' + timestamp(game.duration)}
          style={{ '--played': (time / game.duration) * 100 + '%' } as CSSProperties}
          onChange={(e) => seek(e.target.valueAsNumber)}
        />
        <div className="controls-row">
          <div className="control-start">
            <button
              className="icon-button"
              aria-label={audio.on ? 'Mute' : 'Unmute'}
              disabled={audio.unavailable}
              title={audio.unavailable ? 'Sound unavailable' : 'Sound (M)'}
              onClick={audio.toggle}
            >
              {audio.on ? <Volume2 /> : <VolumeX />}
            </button>
            <div className="elapsed">
              <time>{timestamp(time)}</time> <span>/</span> {timestamp(game.duration)}
            </div>
          </div>
          <div className="transport">
            <button
              className="icon-button"
              title="First position (Home)"
              aria-label="First position"
              disabled={time === 0}
              onClick={() => seek(0)}
            >
              <SkipBack fill="currentColor" size={17} />
            </button>
            <button
              className="icon-button"
              title="Previous move (←)"
              aria-label="Previous move"
              disabled={time === 0}
              onClick={() => step(-1)}
            >
              <ChevronLeft size={26} />
            </button>
            <button
              className="play"
              onClick={toggle}
              aria-label={playing ? 'Pause' : time === game.duration ? 'Replay' : 'Play'}
              title="Play / pause (Space)"
            >
              {playing ? (
                <Pause size={21} fill="currentColor" />
              ) : time === game.duration ? (
                <RotateCcw size={21} />
              ) : (
                <Play size={21} fill="currentColor" style={{ marginLeft: 3 }} />
              )}
            </button>
            <button
              className="icon-button"
              title="Next move (→)"
              aria-label="Next move"
              disabled={time === game.duration}
              onClick={() => step(1)}
            >
              <ChevronRight size={26} />
            </button>
            <button
              className="icon-button"
              title="End (End)"
              aria-label="End"
              disabled={time === game.duration}
              onClick={() => seek(game.duration)}
            >
              <SkipForward fill="currentColor" size={17} />
            </button>
          </div>
          <div className="control-end">
            <Select<number>
              label="Playback speed"
              value={rate}
              onSelect={setRate}
              options={[0.5, 1, 1.5, 2, 3].map((value) => ({ value, label: value + '×' }))}
            />
            <button
              className="icon-button"
              aria-label={expanded ? 'Exit fullscreen' : 'Fullscreen'}
              title="Fullscreen (F)"
              onClick={fullscreen}
            >
              {expanded ? <Minimize /> : <Maximize />}
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}
