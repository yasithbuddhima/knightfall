import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ChevronRight, FileText, Globe, LoaderCircle, Search } from 'lucide-react'
import { filterGames, getArchive, type RecordSummary } from '../game/archive'
import { readGame, type Game } from '../game/timeline'
import { PGNForm } from './PGNForm'
import { Modal } from './Modal'

type Load = (game: Game) => void

const monthName = (s: string) =>
  new Date(s.replace('/', '-') + '-01T00:00:00Z').toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })

function ChessCom({ load }: { load: Load }) {
  const [username, setUsername] = useState('')
  const [months, setMonths] = useState<string[]>([])
  const [month, setMonth] = useState('')
  const [matches, setMatches] = useState<RecordSummary[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('')
  const [limit, setLimit] = useState(25)
  const abort = useRef<AbortController | null>(null)
  useEffect(() => () => abort.current?.abort(), [])

  async function fetchMonth(selected?: string) {
    const name = username.trim()
    setMatches([])
    setFilter('')
    setLimit(25)
    setError('')
    if (!/^[\w-]{1,50}$/.test(name)) return setError('Enter a Chess.com username, such as Hikaru.')
    abort.current?.abort()
    const controller = new AbortController()
    abort.current = controller
    const signal = controller.signal
    setBusy(true)
    try {
      if (!selected) {
        const result = await getArchive(name, 'archives', signal)
        if (!result.months || signal.aborted) return
        setMonths(result.months)
        selected = result.months[0]
      }
      setMonth(selected)
      const result = await getArchive(name, selected, signal)
      if (result.games && !signal.aborted) setMatches(result.games)
    } catch (e) {
      if (!signal.aborted)
        setError(
          e instanceof Error && !(e instanceof TypeError || e instanceof SyntaxError)
            ? e.message
            : 'Couldn’t reach the archive. Check your connection or import a PGN.',
        )
    } finally {
      if (!signal.aborted) setBusy(false)
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    void fetchMonth()
  }
  function select(row: RecordSummary) {
    try {
      load(readGame(row.pgn))
    } catch (e) {
      setError((e as Error).message)
    }
  }

  const rows = filterGames(matches, filter)
  return (
    <form onSubmit={submit}>
      <label htmlFor="username">Chess.com username</label>
      <div className="search-row">
        <input
          type="text"
          id="username"
          placeholder="e.g. Hikaru"
          autoComplete="off"
          maxLength={50}
          value={username}
          onChange={(e) => {
            abort.current?.abort()
            setBusy(false)
            setMonths([])
            setMatches([])
            setError('')
            setUsername(e.target.value)
          }}
        />
        <button className="primary action" disabled={busy}>
          {busy ? <LoaderCircle className="spin" size={16} /> : <Search size={16} />}Find games
        </button>
      </div>
      {!!months.length && (
        <div className="archive-options">
          <select value={month} aria-label="Archive month" onChange={(e) => void fetchMonth(e.target.value)}>
            {months.map((s) => (
              <option key={s} value={s}>
                {monthName(s)}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={filter}
            aria-label="Opponent, game link or ID"
            placeholder="Opponent, game link or ID"
            onChange={(e) => {
              setFilter(e.target.value)
              setLimit(25)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                if (rows.length === 1) select(rows[0])
              }
            }}
          />
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {busy ? (
        <p className="hint" role="status">
          Loading public games…
        </p>
      ) : !months.length ? (
        <p className="hint">
          Find a completed game by player and month, or switch to PGN to upload your own game.
        </p>
      ) : (
        !error && (
          <p className="hint" role="status">
            {!rows.length
              ? 'No matching standard games this month.'
              : rows.length + ' ' + (rows.length === 1 ? 'game' : 'games') + ' · Times in UTC'}
          </p>
        )
      )}
      {!!rows.length && (
        <div className="matches" key={filter + month}>
          {rows.slice(0, limit).map((row) => (
            <button type="button" key={row.url} onClick={() => select(row)}>
              <span>
                <strong>
                  {row.white} <small>vs</small> {row.black}
                </strong>
                <small>
                  {row.date} · {row.format} · #{row.url.split('/').at(-1)}
                </small>
              </span>
              <ChevronRight size={18} />
            </button>
          ))}
          {limit < rows.length && (
            <button className="link" type="button" onClick={() => setLimit((v) => v + 25)}>
              Show more
            </button>
          )}
        </div>
      )}
    </form>
  )
}

export function ImportGame({ load, close }: { load: Load; close: () => void }) {
  const [archive, setArchive] = useState(false)
  if (import.meta.env.MODE === 'pages')
    return (
      <Modal title="Import PGN" close={close}>
        <PGNForm load={load} />
      </Modal>
    )
  return (
    <Modal title="Import game" close={close}>
      <div className="source">
        <button aria-pressed={archive} onClick={() => setArchive(true)}>
          <Globe size={16} />
          Chess.com
        </button>
        <button aria-pressed={!archive} onClick={() => setArchive(false)}>
          <FileText size={16} />
          PGN file or text
        </button>
      </div>
      {archive ? <ChessCom load={load} /> : <PGNForm load={load} />}
    </Modal>
  )
}
