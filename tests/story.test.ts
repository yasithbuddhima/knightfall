import { test } from 'node:test'
import assert from 'node:assert/strict'
import { scoreFor, footfalls } from '../src/audio/score'
import { sample } from '../src/game/sample'
import { readGame } from '../src/game/timeline'
import { clips, impactAt, lineAt, storyFor } from '../src/game/story'
import { cutAt } from '../src/stage/cuts'
import { gait, travel } from '../src/stage/action'
import { coordinates } from '../src/stage/board'

const standard = readGame(sample)
const quick = readGame('1. f3 e5 2. g4 Qh4#')
const incomplete = readGame('1. Nf3 Nf6 2. e4 d6 3. d4 e5 4. dxe5 dxe5 5. Qxd8+ Kxd8 *')
const draw = readGame('1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 1/2-1/2')

test('narration follows events and leaves time for each recorded voice line', () => {
  for (const game of [standard, quick, incomplete, draw]) {
    for (const rate of [0.5, 1, 1.5, 2, 3]) {
      const beats = storyFor(game, rate)
      assert.equal(new Set(beats.map((b) => b.line)).size, beats.length)
      for (const [i, b] of beats.entries()) {
        assert.ok(b.start >= 0 && b.end <= game.duration)
        if (i > 0) assert.ok(b.start > beats[i - 1].end)
        assert.ok(Math.abs((b.end - b.start) / rate - clips[b.line][1]) < 1e-6)
        assert.equal(lineAt(beats, b.start), b.text)
        assert.equal(lineAt(beats, b.end), undefined)
      }
      assert.deepEqual(scoreFor(game, rate, false).beats, [])
    }
  }
  const story = storyFor(standard, 1)
  assert.equal(story[0].line, 'wake')
  assert.equal(story.at(-1)?.line, 'bow')
  assert.equal(storyFor(draw, 1).at(-1)?.line, 'draw')
  assert.ok(!storyFor(incomplete, 1).some((b) => ['bow', 'draw', 'give'].includes(b.line)))
  assert.ok(!storyFor(quick, 1).some((b) => b.line === 'fall'))
})

test('the queen gets a farewell only when her capture leads to mate for her army', () => {
  const queen = standard.plies.find((p) => p.sacrifice)!
  assert.equal(queen.move.san, 'Qf6+')
  assert.equal(cutAt(standard, queen.end - 0.5).subject?.id, queen.actor.id)
  assert.ok(
    storyFor(standard, 1).some((b) => b.line === 'give' && b.start >= queen.start && b.start < queen.end),
  )
  assert.ok(!incomplete.plies.some((p) => p.sacrifice))
})

test('the attacker leaves space for the defender and takes the square after the clash', () => {
  const ply = standard.plies.find((p) => p.victim)!
  const at = (impactAt(ply) - ply.start) / (ply.end - ply.start)
  const impact = travel(ply, at)
  const target = coordinates(ply.move.to)
  assert.ok(Math.hypot(impact.x - target.x, impact.z - target.z) > 0.7)
  const settled = travel(ply, 1)
  assert.deepEqual({ x: settled.x, z: settled.z }, target)
  const stance = gait(impact.distance, impact.fraction, impact.stop)
  assert.ok(stance.leg(0).rise < 1e-7 && stance.leg(1).rise < 1e-7)
  const steps = footfalls(ply)
  assert.ok(steps[0] < impactAt(ply))
  assert.ok(steps.at(-1)! > impactAt(ply))
})

test('every step and impact stays on the clock when the film speed changes', () => {
  const a = scoreFor(standard, 1, false)
  const b = scoreFor(standard, 2, false)
  const clangs = (score: typeof a) => score.cues.filter((c) => c.clip === 'strike' || c.clip === 'steel')
  const hits = standard.plies.filter((p) => p.victim).map((p) => impactAt(p))
  assert.deepEqual(
    clangs(a).map((c) => c.start),
    hits,
  )
  assert.deepEqual(
    clangs(b).map((c) => 2 * c.start),
    hits,
  )
  for (const ply of standard.plies) {
    const steps = footfalls(ply)
    assert.ok(steps.every((t, i) => t > ply.start && t < ply.end && (i === 0 || t > steps[i - 1])))
  }
})

test('brilliant markings use only mainline annotations and keep the original score', () => {
  const game = readGame(
    '[Event "e4!! $3"]\n\n1.e4! {d4!! $3} (1. d4!! d5 (1... Nf6 $3)) e5 $3 2. Nf3!! Nc6 $30 3. Bb5!? a6 *',
  )
  assert.deepEqual(
    game.plies.filter((p) => p.brilliant).map((p) => p.move.san),
    ['e5', 'Nf3'],
  )
  assert.deepEqual(
    standard.plies.filter((p) => p.brilliant).map((p) => p.move.san),
    ['Qf6+'],
  )
  assert.equal(
    readGame(sample.replace('!!', '')).plies.some((p) => p.brilliant),
    false,
  )
})
