import { Chess, type Color, type Move, type PieceSymbol, type Square } from 'chess.js'

export type Actor = { id: Square; square: Square; color: Color; type: PieceSymbol }
export type Position = readonly Actor[]
export type Ply = {
  index: number
  number: number
  move: Move
  before: Position
  after: Position
  actor: Actor
  victim?: Actor
  rook?: { actor: Actor; to: Square }
  start: number
  end: number
  clocks: Partial<Record<Color, string>>
}

export type Game = {
  white: string
  black: string
  title: string
  opening: string
  description: string
  rating: Partial<Record<Color, string>>
  plies: Ply[]
  duration: number
  result: string
  ending: string
}

export const MAX_PGN_SIZE = 512 * 1024
export const INTRO = 0.8
export const OUTRO = 2.4

function value(tag?: string) {
  return tag && !/^[?.*-]+$/.test(tag) ? tag.trim() : ''
}

function dateLabel(date: string) {
  if (!/^\d{4}\.\d{2}\.\d{2}$/.test(date)) return date.match(/^\d{4}/)?.[0] ?? ''
  const d = new Date(date.replaceAll('.', '-') + 'T00:00:00Z')
  if (isNaN(d.getTime())) return ''
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' })
}

function outcome(chess: Chess, headers: Record<string, string>) {
  let result = value(headers.Result)
  let ending = ''
  if (chess.isCheckmate()) {
    result = chess.turn() === 'w' ? '0-1' : '1-0'
    ending = 'Checkmate'
  } else if (chess.isStalemate()) {
    result = '1/2-1/2'
    ending = 'Stalemate'
  } else {
    if (!result && chess.isDraw()) result = '1/2-1/2'
    const reason = headers.Termination ?? ''
    if (/resign/i.test(reason)) ending = 'Resignation'
    if (/on time|time forfeit|timeout/i.test(reason)) ending = 'Time expired'
    if (/agreement/i.test(reason)) ending = 'By agreement'
  }
  return {
    result:
      result === '1-0'
        ? 'White wins'
        : result === '0-1'
          ? 'Black wins'
          : result === '1/2-1/2'
            ? 'Draw'
            : 'End of replay',
    ending,
  }
}

// Each id is the starting square of a physical character. Promotion changes
// its appearance while keeping its identity. Immutable positions allow seeking.
function planMove(before: Position, move: Move) {
  const at = (square: string) => before.find((piece) => piece.square === square)
  const actor = at(move.from)
  const rank = move.from[1]
  const victim = at(move.isEnPassant() ? move.to[0] + rank : move.to)
  const castle = move.isKingsideCastle() || move.isQueensideCastle()
  const rookActor = castle ? at((move.isKingsideCastle() ? 'h' : 'a') + rank) : undefined
  if (!actor || !!move.captured !== !!victim || (castle && rookActor?.type !== 'r')) {
    throw new Error('This game has an inconsistent position. Check the starting board and moves.')
  }
  const rook = rookActor && { actor: rookActor, to: ((move.isKingsideCastle() ? 'f' : 'd') + rank) as Square }
  const after = before
    .filter((piece) => piece !== victim)
    .map((piece) => {
      if (piece === actor) return { ...actor, square: move.to, type: move.promotion ?? actor.type }
      if (piece === rook?.actor) return { ...piece, square: rook.to }
      return piece
    })
  return { actor, victim, rook, after }
}

export function readGame(pgn: string): Game {
  if (pgn.length > MAX_PGN_SIZE) throw new Error('Choose a single game under 512 KB.')
  if (!pgn.trim()) throw new Error('Paste the moves or choose a PGN file.')
  const variant = pgn.match(/^\[Variant "([^"]+)"/im)?.[1]
  if (variant && !/^(standard|chess|normal)$/i.test(variant)) {
    throw new Error('Only standard chess is supported. Choose a game without a variant.')
  }
  const chess = new Chess()
  try {
    chess.loadPgn(pgn.trim())
  } catch (error) {
    const invalid = error instanceof Error && error.message.match(/^Invalid move in PGN: (.{1,20})$/)
    throw new Error(
      invalid
        ? 'Illegal move “' + invalid[1] + '”. Check the move order.'
        : 'Couldn’t read this game. Use the PGN for one standard chess game.',
    )
  }
  const moves = chess.history({ verbose: true })
  if (!moves.length) throw new Error('No moves found. Include the moves after the game details.')
  const headers = chess.getHeaders()
  const comments = new Map(chess.getComments().map(({ fen, comment }) => [fen, comment]))
  const clocks: Ply['clocks'] = {}
  const startBoard = new Chess(moves[0].before)
  let position: Position = startBoard
    .board()
    .flatMap((row) => row.flatMap((piece) => (piece ? [{ ...piece, id: piece.square }] : [])))
  let time = INTRO
  const plies = moves.map((move, index): Ply => {
    const before = position
    const plan = planMove(before, move)
    const start = time
    time += move.promotion ? 3.4 : plan.rook ? 2.9 : plan.victim ? 2.6 : 2
    if (/[+#]$/.test(move.san)) time += 0.5
    time = Math.round(time * 10) / 10
    const clock = comments.get(move.after)?.match(/\[%clk (\d+:\d\d:\d\d)(?:\.\d+)?\]/)?.[1]
    if (clock) clocks[move.color] = clock.replace(/^0:/, '')
    else delete clocks[move.color]
    position = plan.after
    return {
      index,
      number: Number(move.before.split(' ')[5]),
      move,
      before,
      ...plan,
      start,
      end: time,
      clocks: { ...clocks },
    }
  })

  const white = value(headers.White) || 'White player'
  const black = value(headers.Black) || 'Black player'
  const site = value(headers.Site)
    .replace(/^https?:\/\/(www\.)?/i, '')
    .split('/')[0]
  const description = [site, dateLabel(headers.Date)].filter(Boolean).join(' · ')
  return {
    white,
    black,
    title: value(headers.Event) || 'Imported game',
    opening: value(headers.Opening),
    description: description || value(headers.Opening) || 'Standard chess',
    rating: { w: value(headers.WhiteElo), b: value(headers.BlackElo) },
    plies,
    duration: time + OUTRO,
    ...outcome(chess, headers),
  }
}

export function contactTime(ply: Ply) {
  if (ply.victim) return ply.move.promotion ? 0.387 : 0.49
  return ply.move.promotion ? 0.58 : 0.67
}

export function frameAt(game: Game, time: number) {
  const index = game.plies.findIndex((ply) => time <= ply.end)
  const ply = game.plies[index < 0 ? game.plies.length - 1 : index]
  const progress = Math.min(1, Math.max(0, (time - ply.start) / (ply.end - ply.start)))
  return { ply, progress, intro: time <= INTRO, outro: index < 0 }
}

export function stepTime(game: Game, time: number, direction: -1 | 1) {
  const { ply, intro, outro } = frameAt(game, time)
  if (outro && direction < 0) return ply.end
  if (intro) return direction > 0 ? game.plies[0].end : 0
  const index = ply.index + direction
  return index < 0 ? 0 : (game.plies[index]?.end ?? game.duration)
}
