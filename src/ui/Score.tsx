import { memo, useEffect, useMemo, useRef, useState } from 'react'
import { CalendarDays, Crosshair, ListOrdered, MapPin, Info } from 'lucide-react'
import type { Color, PieceSymbol } from 'chess.js'
import type { Game, Ply } from '../game/timeline'
import { Piece } from './Piece'
import { timestamp } from './useReplay'

type Row = { number: number; w?: Ply; b?: Ply }

function moveRows(game: Game) {
  const rows: Row[] = []
  for (const ply of game.plies) {
    let row = rows.at(-1)
    if (!row || row.number !== ply.number) {
      row = { number: ply.number }
      rows.push(row)
    }
    row[ply.actor.color] = ply
  }
  return rows
}

function Player({ game, color, index }: { game: Game; color: Color; index: number }) {
  const captures = game.plies
    .slice(0, index + 1)
    .flatMap((ply) => (ply.actor.color === color && ply.victim ? [ply.victim.type] : []))
  const name = color === 'w' ? game.white : game.black
  const clock = game.plies[index]?.clocks[color]
  return (
    <div className={'player side-' + color}>
      <div className="portrait"></div>
      <div className="identity">
        <strong title={name}>{name}</strong>
        <span>
          <i className="side" /> {color === 'w' ? 'White' : 'Black'}
          {game.rating[color] && ' · ' + game.rating[color]}
        </span>
      </div>
      {clock ? (
        <time aria-label="Recorded clock" className="clock">
          {clock}
        </time>
      ) : (
        <div className="captures" aria-label={captures.length + ' pieces captured'}>
          {(['p', 'n', 'b', 'r', 'q'] as PieceSymbol[]).map((type) => {
            const count = captures.filter((t) => t === type).length
            return (
              count > 0 && (
                <span key={type}>
                  <Piece type={type} size={17} />
                  {count > 1 && count}
                </span>
              )
            )
          })}
        </div>
      )}
    </div>
  )
}

type ScoreProps = { game: Game; index: number; settledIndex: number; seek: (t: number) => void }
export const Score = memo(function Score({ game, index, settledIndex, seek }: ScoreProps) {
  const [details, setDetails] = useState(false)
  const rows = useMemo(() => moveRows(game), [game])
  const list = useRef<HTMLDivElement>(null)
  const active = useRef<HTMLButtonElement>(null)
  const [place, date] = game.description.split(' · ')

  function locate(force: boolean) {
    const scroller = list.current,
      button = active.current
    if (!scroller) return
    if (!button) {
      scroller.scrollTop = 0
      return
    }
    const y = button.offsetTop
    if (
      force ||
      y < scroller.scrollTop + 8 ||
      y + button.offsetHeight > scroller.scrollTop + scroller.clientHeight - 8
    )
      scroller.scrollTop = y - (scroller.clientHeight - button.offsetHeight) / 2
  }
  useEffect(() => locate(false), [index, details, game])
  useEffect(() => {
    const resize = () => locate(false)
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [])
  return (
    <aside className="score panel" aria-label="Game and moves">
      <section className="game-card">
        <h1 title={game.title}>{game.title}</h1>
        <div className="event-details">
          {date ? (
            <>
              <MapPin size={14} />
              <span>{place}</span>
              <i />
              <CalendarDays size={14} />
              <span>{date}</span>
            </>
          ) : (
            <span>{place}</span>
          )}
        </div>
        <div className="players">
          <Player game={game} color="w" index={settledIndex} />
          <Player game={game} color="b" index={settledIndex} />
        </div>
      </section>
      <div className="switches">
        <button aria-pressed={!details} onClick={() => setDetails(false)}>
          <ListOrdered size={18} />
          Moves
        </button>
        <button aria-pressed={details} onClick={() => setDetails(true)}>
          <Info size={17} />
          Game info
        </button>
        {!details && (
          <button
            className="icon-button locate"
            onClick={() => locate(true)}
            title="Locate current move"
            aria-label="Locate current move"
          >
            <Crosshair size={17} />
          </button>
        )}
      </div>
      {details ? (
        <dl className="game-info">
          <dt>White</dt>
          <dd>{game.white}</dd>
          <dt>Black</dt>
          <dd>{game.black}</dd>
          <dt>Event</dt>
          <dd>{game.title}</dd>
          {game.opening && (
            <>
              <dt>Opening</dt>
              <dd>{game.opening}</dd>
            </>
          )}
          <dt>Moves</dt>
          <dd>{rows.length}</dd>
          <dt>Replay length</dt>
          <dd>{timestamp(game.duration)}</dd>
          <dt>Result</dt>
          <dd>{game.result === 'End of replay' ? 'Unrecorded' : game.result}</dd>
          {game.ending && (
            <>
              <dt>Ending</dt>
              <dd>{game.ending}</dd>
            </>
          )}
        </dl>
      ) : (
        <div className="move-list" ref={list}>
          {rows.map((row) => (
            <div key={row.number} className="move-row">
              <span>{row.number}.</span>
              {(['w', 'b'] as const).map((side) => {
                const ply = row[side]
                if (!ply) return <span key={side} />
                const selected = index === ply.index
                return (
                  <button
                    key={side}
                    ref={selected ? active : undefined}
                    className={'notation side-' + side}
                    aria-label={
                      row.number +
                      '. ' +
                      (side === 'w' ? 'White' : 'Black') +
                      ' ' +
                      ply.move.san +
                      (ply.brilliant ? ' brilliant' : '')
                    }
                    aria-current={selected ? 'step' : undefined}
                    onClick={() => seek(ply.end)}
                  >
                    <Piece type={ply.move.piece} />
                    {ply.move.san}
                    {ply.brilliant && (
                      <span className="brilliant-tag" title="Brilliant move marked in the PGN">
                        !!
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          ))}
        </div>
      )}
    </aside>
  )
})
