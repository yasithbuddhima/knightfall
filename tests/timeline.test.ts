import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Chess } from 'chess.js'
import { frameAt, readGame, stepTime } from '../src/game/timeline'
import { sample } from '../src/game/sample'

const castles = '[SetUp "1"]\n[FEN "r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1"]\n\n1.O-O O-O-O'
const enPassant = '1. e4 h6 2. e5 d5 3. exd6'
const promotion = '[SetUp "1"]\n[FEN "8/8/8/8/4k3/8/p7/5K2 b - - 0 53"]\n\n53... a1=N'

test('character positions match the chess board through captures and special moves', () => {
  for (const pgn of [sample, castles, enPassant, promotion]) {
    const game = readGame(pgn)
    for (const ply of game.plies) {
      const board = new Chess(ply.move.after)
        .board()
        .flat()
        .filter((piece) => piece)
      assert.equal(new Set(ply.after.map((p) => p.id)).size, board.length)
      assert.deepEqual(
        ply.after.map((p) => p.square + p.color + p.type).sort(),
        board.map((p) => p!.square + p!.color + p!.type).sort(),
        ply.move.san,
      )
    }
  }
  assert.equal(readGame(enPassant).plies.at(-1)?.victim?.square, 'd5')
  assert.equal(readGame(castles).plies.at(-1)?.rook?.to, 'd8')
  const last = readGame(promotion).plies[0]
  assert.equal(last.number, 53)
  assert.equal(last.after.find((p) => p.type === 'n')?.id, 'a2')
})

test('step and scrub reach exact poses in either direction', () => {
  const game = readGame(sample)
  assert.equal(game.result, 'White wins')
  assert.equal(game.ending, 'Checkmate')
  let t = 0
  assert.equal(frameAt(game, 0).intro, true)
  for (const ply of game.plies) {
    const next = stepTime(game, t, 1)
    const frame = frameAt(game, next)
    assert.equal(frame.ply, ply)
    assert.equal(frame.progress, 1)
    assert.equal(stepTime(game, next, -1), t)
    t = next
  }
  assert.equal(stepTime(game, t, 1), game.duration)
  assert.equal(frameAt(game, game.duration).outro, true)
  assert.equal(stepTime(game, game.duration, -1), t)
})

test('imports time annotations, ignores analysis lines and honors early results', () => {
  const game = readGame(
    '[Termination "Bob won on time"]\n\n1. e4 {[%clk 0:04:50.2]} (1. d4) e5 {[%clk 0:04:59]} 0-1',
  )
  assert.equal(game.plies.length, 2)
  assert.deepEqual(game.plies[1].clocks, { w: '04:50', b: '04:59' })
  assert.equal(game.result, 'Black wins')
  assert.equal(game.ending, 'Time expired')
})

test('rejects empty, illegal and nonstandard records with a helpful message', () => {
  assert.throws(() => readGame(''), /Paste/)
  assert.throws(() => readGame('1. e5'), /Illegal move|read this game/)
  assert.throws(() => readGame('[Variant "Chess960"]\n\n1. e4'), /standard chess/)
})
