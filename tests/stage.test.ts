import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3 } from 'three'
import { sample } from '../src/game/sample'
import { readGame } from '../src/game/timeline'
import { travel } from '../src/stage/action'
import { cutAt, cutsFor } from '../src/stage/cuts'
import { direct } from '../src/stage/camera'

test('a camera can hold through a reply or stay with the checked king', () => {
  const game = readGame(sample),
    cuts = cutsFor(game)
  assert.equal(cuts[0].start, 0)
  assert.equal(cuts.at(-1)?.end, game.duration)
  assert.ok(cuts.some((c) => c.moves.length > 1))
  assert.ok(cuts.some((c) => c.kind === 'reaction' && c.moves[0]?.actor.id === c.subject?.id))
  assert.equal(cuts.at(-1)?.subject?.type, 'k')
  for (const [i, c] of cuts.entries()) {
    assert.ok(c.end > c.start)
    if (i > 0) assert.equal(c.start, cuts[i - 1].end)
  }
  assert.deepEqual(
    cuts.flatMap((c) => c.moves),
    game.plies,
  )
})

test('cinematic shots keep moving characters in frame in both orientations', () => {
  const camera = new PerspectiveCamera(35, 1, 0.15, 65)
  const game = readGame(sample)
  const heights = { p: 1.1, k: 1.8, q: 1.6, n: 1.5, r: 1.3, b: 1.65 }
  for (const [width, height] of [
    [1280, 720],
    [375, 350],
    [315, 565],
  ]) {
    for (const flipped of [false, true]) {
      for (const ply of game.plies) {
        for (const t of [0, 0.2, 0.32, 0.45, 0.54, 0.67, 0.81, 1]) {
          const time = t === 0 ? ply.start + 0.000001 : ply.start + (ply.end - ply.start) * t
          const cut = cutAt(game, time)
          direct(camera, width, height, 'cinematic', game, time, flipped)
          camera.updateMatrixWorld()
          const actor = travel(ply, t)
          if (cut.kind === 'reaction' && cut.subject?.id !== ply.actor.id) continue
          for (const height of [0, heights[ply.actor.type]]) {
            const point = new Vector3(actor.x, actor.y + height, actor.z).project(camera)
            assert.ok(
              Math.abs(point.x) < 1 && Math.abs(point.y) < 1 && Math.abs(point.z) < 1,
              'Clipped during ' + ply.move.san + ' at ' + t,
            )
          }
        }
      }
    }
  }
})
