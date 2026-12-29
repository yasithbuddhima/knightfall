import { useRef, useState, type FormEvent } from 'react'
import { FileUp } from 'lucide-react'
import { MAX_PGN_SIZE, readGame, type Game } from '../game/timeline'
import { sample } from '../game/sample'

export function PGNForm({ load }: { load: (game: Game) => void }) {
  const [input, setInput] = useState('')
  const [error, setError] = useState('')
  const upload = useRef<HTMLInputElement>(null)

  function submit(e: FormEvent) {
    e.preventDefault()
    try {
      load(readGame(input))
    } catch (e) {
      setError((e as Error).message)
    }
  }
  async function readFile(file: File) {
    if (file.size > MAX_PGN_SIZE) return setError('Choose a single game under 512 KB.')
    try {
      setInput(await file.text())
      setError('')
    } catch {
      setError('Couldn’t read that file. Paste the PGN here instead.')
    }
  }
  return (
    <form onSubmit={submit}>
      <p className="pgn-help">
        Upload one .pgn file or paste the moves. The game stays in this browser. Mark brilliant moves with !!
        or $3.
      </p>
      <div className="label-row">
        <label htmlFor="pgn">Paste PGN</label>
        <input
          hidden
          type="file"
          accept=".pgn,.txt,application/x-chess-pgn"
          ref={upload}
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) void readFile(file)
            e.target.value = ''
          }}
        />
        <button type="button" className="link" onClick={() => upload.current?.click()}>
          <FileUp size={16} />
          Upload file
        </button>
      </div>
      <textarea
        id="pgn"
        placeholder="1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 …"
        value={input}
        spellCheck={false}
        onChange={(e) => {
          setInput(e.target.value)
          setError('')
        }}
      />
      {error && <p role="alert">{error}</p>}
      <footer>
        <button type="button" className="link" onClick={() => load(readGame(sample))}>
          Load sample game
        </button>
        <button className="primary action">Import game</button>
      </footer>
    </form>
  )
}
