import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Download, Keyboard, Upload } from 'lucide-react'
import '@fontsource-variable/inter'
import './style.css'
import { sample } from './game/sample'
import { readGame, frameAt, contactTime, type Game } from './game/timeline'
import { Player } from './ui/Player'
import { useReplay } from './ui/useReplay'
import { Score } from './ui/Score'
import { Modal } from './ui/Modal'
import { ExportVideo } from './ui/ExportVideo'
import { ImportGame } from './ui/ImportGame'
import type { View } from './stage/camera'

const keys = [
  ['Play / pause', 'Space'],
  ['Previous / next move', '←  →'],
  ['Go to start', 'Home'],
  ['Go to end', 'End'],
  ['Toggle fullscreen', 'F'],
  ['Toggle sound', 'M'],
  ['Toggle story in POV or Cinematic', 'S'],
]

function App() {
  const [game, setGame] = useState(() => readGame(sample))
  const replay = useReplay(game, 0)
  const [story, setStory] = useState(true)
  const [view, setView] = useState<View>('pov')
  const [flipped, setFlipped] = useState(false)
  const [modal, setModal] = useState<'import' | 'shortcuts' | 'export' | null>(null)
  const { ply, intro, progress } = frameAt(game, replay.time)
  const settledIndex = progress >= contactTime(ply) ? ply.index : ply.index - 1
  const close = () => setModal(null)
  function load(next: Game) {
    replay.seek(0)
    replay.recast()
    setGame(next)
    close()
  }

  return (
    <>
      <header className="topbar">
        <div className="top-inner">
          <div className="brand">
            <img src={import.meta.env.BASE_URL + 'knight.svg'} alt="" />
            Knightfall
          </div>
          <div className="actions">
            <button
              className="icon-button shortcuts"
              title="Keyboard shortcuts"
              aria-label="Keyboard shortcuts"
              onClick={() => {
                replay.pause()
                setModal('shortcuts')
              }}
            >
              <Keyboard size={21} />
            </button>
            <button
              aria-label="Import game"
              className="action secondary"
              onClick={() => {
                replay.pause()
                setModal('import')
              }}
            >
              <Upload size={17} />
              Import<span> game</span>
            </button>
            <button
              aria-label="Export video"
              className="action primary"
              onClick={() => {
                replay.pause()
                setModal('export')
              }}
            >
              <Download size={17} />
              Export<span> video</span>
            </button>
          </div>
        </div>
      </header>
      <main>
        <Player
          game={game}
          time={replay.time}
          replay={replay}
          view={view}
          setView={setView}
          flipped={flipped}
          flip={() => setFlipped(!flipped)}
          blocked={!!modal}
          story={story && view !== 'overview'}
          toggleStory={() => setStory(!story)}
        />
        <Score game={game} index={intro ? -1 : ply.index} settledIndex={settledIndex} seek={replay.seek} />
      </main>
      {modal === 'shortcuts' && (
        <Modal title="Keyboard shortcuts" close={close}>
          {keys.map(([name, key]) => (
            <div className="key-row" key={name}>
              {name}
              <kbd>{key}</kbd>
            </div>
          ))}
        </Modal>
      )}
      {modal === 'export' && (
        <ExportVideo
          cast={replay.cast}
          story={story && view !== 'overview'}
          game={game}
          view={view}
          flipped={flipped}
          rate={replay.rate}
          close={close}
        />
      )}
      {modal === 'import' && <ImportGame load={load} close={close} />}
    </>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
