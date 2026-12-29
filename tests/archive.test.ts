import { test } from 'node:test'
import assert from 'node:assert/strict'
import { archiveURL } from '../server/archive'
import { summaries, filterGames } from '../src/game/archive'

test('local route accepts only published player archive paths', () => {
  const root = '/api/archive/'
  assert.equal(
    archiveURL(root + 'Player_1/archives'),
    'https://api.chess.com/pub/player/player_1/games/archives',
  )
  assert.equal(archiveURL(root + 'Anna-01/2025/03'), 'https://api.chess.com/pub/player/anna-01/games/2025/03')
  for (const path of [
    'a/2024/13',
    'a/2024/00',
    'a/2024/02/pgn',
    'a/archives?next=anything',
    '../archives',
    'a/settings',
  ]) {
    assert.equal(archiveURL(root + path), null)
  }
})

test('archive search finds the exact game by link and skips variants', () => {
  const game = {
    pgn: '1. e4 e5',
    url: 'https://www.chess.com/game/live/123456',
    rules: 'chess',
    white: { username: 'Alice' },
    black: { username: 'Bob' },
    end_time: 1739024012,
    time_class: 'rapid',
  }
  const rows = summaries([
    game,
    { ...game, rules: 'chess960' },
    { ...game, url: game.url + '7', end_time: game.end_time + 20 },
  ])
  assert.equal(rows.length, 2)
  assert.equal(rows[0].url, game.url + '7')
  assert.deepEqual(filterGames(rows, game.url + '?tab=analysis'), [rows[1]])
  assert.deepEqual(filterGames(rows, 'bob'), rows)
})
