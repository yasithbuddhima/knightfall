import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3 } from 'three'
import { sample } from '../src/game/sample'
import { readGame } from '../src/game/timeline'
import { actionAt, impactDirection, travel } from '../src/stage/action'
import { cutAt, cutsFor } from '../src/stage/cuts'
import { direct } from '../src/stage/camera'
import { PreviewScale } from '../src/ui/previewScale'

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

test('a held shot travels through the turn boundary without resetting its lens or focus', () => {
  const game = readGame(sample)
  const camera = new PerspectiveCamera(35, 1, 0.15, 65)
  const sampleCamera = (time: number) => {
    const lens = direct(camera, 1260, 735, 'cinematic', game, time, false)
    return { lens, position: camera.position.clone(), rotation: camera.quaternion.clone(), zoom: camera.zoom }
  }
  let checks = 0
  for (const cut of cutsFor(game)) {
    const boundaries = cut.kind === 'reaction' ? cut.moves : cut.moves.slice(1)
    for (const move of boundaries) {
      const a = sampleCamera(move.start - 0.00001),
        b = sampleCamera(move.start + 0.00001)
      assert.ok(a.position.distanceTo(b.position) < 0.001)
      assert.ok(a.rotation.angleTo(b.rotation) < 0.001)
      assert.ok(Math.abs(a.lens.distance - b.lens.distance) < 0.002, 'Focus jump at ' + move.move.san)
      assert.ok(Math.abs(a.zoom - b.zoom) < 0.001)
      checks++
    }
  }
  assert.ok(checks > 2)
})

test('Overview stays locked for a whole replay including jump, sacrifice and ending', () => {
  const game = readGame(sample)
  const camera = new PerspectiveCamera(35, 1, 0.15, 65)
  const view = (time: number) => {
    direct(camera, 820, 608, 'overview', game, time, false)
    camera.updateMatrixWorld()
    return camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse)
  }
  for (const time of [3.14, 10.82, 29.3, 127, game.duration]) assert.deepEqual(view(time), view(0))
})

test('the reaction subject stays in view including the final held close-up', () => {
  const game = readGame(sample)
  const camera = new PerspectiveCamera(35, 1, 0.15, 65)
  for (const cut of cutsFor(game)) {
    if (!cut.subject) continue
    const sq = cut.subject.square,
      x = sq.charCodeAt(0) - 100.5,
      z = 4.5 - Number(sq[1])
    const end = cut.moves[0]?.start ?? cut.end
    for (const flipped of [false, true]) {
      for (const time of [cut.start + 0.01, (cut.start + end) / 2, end]) {
        direct(camera, 340, 490, 'cinematic', game, time, flipped)
        camera.updateMatrixWorld()
        for (const y of [0.095, cut.subject.type === 'k' ? 1.8 : 1.63]) {
          const p = new Vector3(x, y, z).project(camera)
          assert.ok(Math.abs(p.x) < 1 && Math.abs(p.y) < 1)
        }
      }
    }
  }
})

test('en passant faces the defender, promotion completes before check and both castling partners fit', () => {
  const ep = readGame('1. e4 h6 2. e5 d5 3. exd6').plies.at(-1)!
  const { dx, dz } = impactDirection(ep)
  // e5-d6 travels left and up the board. The contact is across to d5.
  assert.ok(dx < 0 && dz > 0)
  assert.ok(Math.abs(Math.hypot(dx, dz) - 1) < 1e-8)
  const promotion = readGame('[SetUp "1"]\n[FEN "1r5k/P7/8/8/8/8/8/5K2 w - - 0 1"]\n\n1. axb8=Q+ Kh7')
  const pawn = promotion.plies[0]
  const reveal = pawn.end - pawn.hold - 0.52
  assert.ok(actionAt(promotion, reveal).acting > 0.828)
  assert.equal(cutAt(promotion, reveal).kind, 'duel')
  assert.equal(cutAt(promotion, pawn.end).subject?.type, 'k')
  const castles = readGame('[SetUp "1"]\n[FEN "r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1"]\n\n1. O-O O-O-O')
  const camera = new PerspectiveCamera(35, 1, 0.15, 65)
  for (const ply of castles.plies) {
    for (const flipped of [false, true]) {
      for (const ending of [false, true]) {
        const time = ending ? ply.end : ply.start + 0.0001
        direct(camera, 375, 416, 'cinematic', castles, time, flipped)
        camera.updateMatrixWorld()
        const rook = ply.rook!
        const sq = ending ? rook.to : rook.actor.square
        for (const height of [0, 1.3]) {
          const p = new Vector3(sq.charCodeAt(0) - 100.5, height, 4.5 - Number(sq[1])).project(camera)
          assert.ok(Math.abs(p.x) < 1 && Math.abs(p.y) < 1)
        }
      }
    }
  }
})

test('preview can ease load on sustained slow frames without degrading a pause or reacting to one hitch', () => {
  const scale = new PreviewScale()
  let now = 0
  const frame = (ms: number) => scale.sample(true, (now += ms))
  assert.equal(frame(16), 1)
  assert.equal(frame(520), 1)
  for (let i = 0; i < 5; i++) assert.equal(frame(17), 1)
  for (let i = 0; i < 12; i++) frame(63)
  const low = frame(64)
  assert.ok(low >= 0.63 && low < 0.8)
  assert.equal(scale.sample(false, now), 1)
  assert.equal(frame(8400), low)
  for (let i = 0; i < 120; i++) frame(16)
  assert.equal(frame(16), 1)
})

test('fixed POV keeps the same files and ranks facing the viewer on every turn', () => {
  const game = readGame(sample)
  for (const flipped of [false, true]) {
    const camera = new PerspectiveCamera(35, 1, 0.15, 65)
    for (const t of [0, ...game.plies.map((p) => p.end), game.duration]) {
      direct(camera, 375, 336, 'fixed', game, t, flipped)
      camera.updateMatrixWorld()
      const point = (x: number, z: number) => new Vector3(x, 0, z).project(camera)
      assert.equal(point(-3.5, 0).x > point(3.5, 0).x, flipped)
      assert.equal(point(0, 3.5).y > point(0, -3.5).y, flipped)
      for (const x of [-4, 4])
        for (const z of [-4, 4]) {
          assert.ok(Math.abs(point(x, z).x) < 1 && Math.abs(point(x, z).y) < 1)
        }
    }
  }
})

test('moving POV pushes in and follows play without reversing direction or cutting on a reply', () => {
  const game = readGame(sample)
  for (const flipped of [false, true])
    for (const [width, height] of [
      [1280, 720],
      [350, 389],
    ]) {
      const camera = new PerspectiveCamera(35, 1, 0.15, 65)
      const watch = (t: number) => {
        direct(camera, width, height, 'pov', game, t, flipped)
        camera.updateMatrixWorld()
        const look = camera.getWorldDirection(new Vector3())
        assert.ok(Math.abs(look.x) < 1e-6 && (flipped ? look.z : -look.z) > 0.62)
        return camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse)
      }
      const opening = watch(0),
        wide = camera.zoom
      const first = watch(3.5)
      assert.ok(camera.zoom > wide * 1.5)
      for (const ply of game.plies) {
        const before = watch(ply.start - 0.0001)
        const after = watch(ply.start + 0.0001)
        assert.ok(before.elements.every((v, i) => Math.abs(v - after.elements[i]) < 0.01))
        for (const fraction of [0, 0.24, 0.38, 0.5, 0.66, 0.82, 1]) {
          const progress = fraction * (1 - ply.hold / (ply.end - ply.start))
          const actor = travel(ply, progress)
          watch(ply.start + progress * (ply.end - ply.start))
          for (const height of [0, ply.actor.type === 'p' ? 1.12 : 1.8]) {
            const screen = new Vector3(actor.x, actor.y + height, actor.z).project(camera)
            assert.ok(Math.max(Math.abs(screen.x), Math.abs(screen.y)) < 1, ply.move.san)
          }
        }
      }
      assert.deepEqual(watch(game.duration), opening)
      assert.deepEqual(watch(3.5), first)
    }
})
