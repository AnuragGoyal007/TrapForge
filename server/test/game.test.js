import assert from 'node:assert/strict'
import test from 'node:test'
import { MAX_ENERGY, OBSTACLES, PHASE, PHYSICS, ROLE, STEP_MS } from '../../shared/constants.js'
import { EMPTY_INPUT } from '../../shared/contracts.js'
import { MAP } from '../../shared/map.js'
import { obstacleEnvelope } from '../../shared/obstacleGeometry.js'
import { obstacleState, placedObstacle } from '../src/game/obstacles.js'
import { inputForRound, matchWinner, place, relocate, remove, roundSnapshot, startRound, stepRound } from '../src/game/round.js'
import { overlap } from '../src/physics/geometry.js'

function newRound() {
  const room = {
    players: new Map([
      ['alice', { id: 'alice', name: 'Alice', role: ROLE.ARCHITECT, ready: true }],
      ['bob', { id: 'bob', name: 'Bob', role: ROLE.RUNNER, ready: true }],
    ]),
    activity: [], activityId: 0, results: [],
  }
  startRound(room)
  while (room.phase === PHASE.COUNTDOWN) stepRound(room)
  return room
}

test('all obstacle shapes remain in validated, separate placement slots', () => {
  for (const slot of MAP.slots) {
    assert.ok(!MAP.protectedAreas.some(area => overlap(slot, area)))
    assert.ok(!MAP.platforms.some(rect => overlap(slot, rect)))
    assert.ok(!MAP.slots.some(other => other !== slot && overlap(slot, other)))
    for (const type of Object.keys(OBSTACLES)) {
      const envelope = obstacleEnvelope(type, slot)
      assert.ok(!MAP.routeClearance.some(rect => overlap(envelope, rect)))
      const obstacle = placedObstacle('test', type, slot.id, 0)
      for (let elapsed = 0; elapsed < 8000; elapsed += STEP_MS) {
        const { bounds, active } = obstacleState(obstacle, elapsed)
        assert.ok(bounds.x >= slot.x && bounds.y >= slot.y)
        assert.ok(bounds.x + bounds.w <= slot.x + slot.w && bounds.y + bounds.h <= slot.y + slot.h)
        assert.equal(active, true)
      }
    }
  }
})

test('obstacle placement, activation, refund and energy remain authoritative', () => {
  const room = newRound()
  const { round } = room
  assert.ok(place(room, { type: 'constructor', slotId: 'bay-1' }).error)
  assert.ok(place(room, { type: 'spikes', slotId: 'outside' }).error)
  round.runner.x = MAP.slots[0].x - 52
  assert.match(place(room, { type: 'spikes', slotId: 'bay-1' }).error, /no-build buffer/)
  round.runner.x = MAP.slots[3].x
  round.runner.y = 530
  assert.match(place(room, { type: 'fallingBlock', slotId: 'bay-4' }).error, /no-build buffer/)
  round.runner.x = MAP.startX
  round.runner.y = MAP.respawnY
  assert.equal(roundSnapshot(round).energy, 100)
  const { id } = place(room, { type: 'spikes', slotId: 'bay-1' })
  assert.equal(roundSnapshot(round).energy, 90)
  assert.ok(place(room, { type: 'saw', slotId: 'bay-1' }).error)
  const instant = obstacleState(round.obstacles.get(id), round.ticks * STEP_MS)
  assert.ok(instant.active && instant.hazard)
  assert.equal(instant.placedAtMs, instant.activatesAtMs)
  assert.ok(remove(room, { id }).error)
  for (let i = 0; i < 300; i++) stepRound(room)
  assert.equal(roundSnapshot(round).energy, MAX_ENERGY)
  assert.equal(remove(room, { id }).refund, 0)
  assert.ok(remove(room, { id }).error)
  const laser = place(room, { type: 'laser', slotId: 'bay-3' })
  for (let i = 0; i < 300; i++) stepRound(room)
  assert.equal(remove(room, { id: laser.id }).refund, 10)
  assert.equal(roundSnapshot(round).energy, MAX_ENERGY)
  assert.ok(place(room, { type: 'gravityZone', slotId: 'bay-1' }).id)
  assert.ok(place(room, { type: 'gravityZone', slotId: 'bay-3' }).id)
  assert.match(place(room, { type: 'gravityZone', slotId: 'bay-4' }).error, /energy/)
})

test('relocation is atomic, keeps the trap identity and can only succeed once', () => {
  const room = newRound()
  const { id } = place(room, { type: 'saw', slotId: 'bay-1' })
  const original = roundSnapshot(room.round).obstacles.find(item => item.id === id)
  assert.match(relocate(room, { id, slotId: MAP.openingSpikeSlot }).error, /occupied/)
  assert.deepEqual(roundSnapshot(room.round).obstacles.find(item => item.id === id), original)
  assert.ok(relocate(room, { id: 'opening-spike', slotId: 'bay-4' }).error)
  assert.deepEqual(relocate(room, { id, slotId: 'bay-4' }), { id, slotId: 'bay-4' })
  const moved = roundSnapshot(room.round).obstacles.find(item => item.id === id)
  assert.ok(moved.active && moved.relocated)
  assert.equal(moved.removableAtMs, original.removableAtMs)
  assert.equal(roundSnapshot(room.round).energy, 70)
  assert.ok(relocate(room, { id, slotId: 'bay-5' }).error)
  assert.deepEqual(roundSnapshot(room.round).obstacles.find(item => item.id === id), moved)
})

test('Dash Break converts a spike, launches once, and lands on the upper catwalk', () => {
  const room = newRound()
  const { round } = room
  const { runner } = round
  const spike = MAP.slots.find(slot => slot.id === MAP.openingSpikeSlot)
  const right = { ...EMPTY_INPUT, right: true }
  let sawPad = false
  let landed = false
  for (let i = 0; i < 200 && !landed; i++) {
    inputForRound(round, { ...right, dash: runner.dashNumber === 0 && runner.x >= spike.x - 99 })
    stepRound(room)
    sawPad ||= round.obstacles.get('opening-spike')?.type === 'launchPad'
    landed = runner.grounded && runner.y + runner.h === MAP.launchCatwalk.y
  }
  assert.equal(sawPad, true)
  assert.equal(landed, true)
  assert.equal(runner.dashBreakAvailable, false)
  assert.equal(round.obstacles.has('opening-spike'), false)
  assert.equal(round.dashBreak.stage, 'launched')
  assert.equal(runner.lives, 3)
  for (let i = 0; i < 100 && runner.checkpoint === 0; i++) {
    inputForRound(round, right)
    stepRound(room)
  }
  assert.equal(runner.checkpoint, 1)
  assert.equal(runner.dashBreakAvailable, true)
})

test('jump cut, coyote time and sub-tick input taps are applied by the server', () => {
  function peak(releaseTick) {
    const room = newRound()
    const { round } = room
    let minY = round.runner.y
    for (let tick = 0; tick < 50; tick++) {
      inputForRound(round, { ...EMPTY_INPUT, jump: tick < releaseTick })
      stepRound(room)
      minY = Math.min(minY, round.runner.y)
    }
    assert.equal(round.runner.jumpNumber, 1)
    return minY
  }
  assert.ok(peak(45) < peak(3) - 40)

  const room = newRound()
  const { round } = room
  const runner = round.runner
  runner.x = 674
  runner.lastGroundMs = -50
  inputForRound(round, { ...EMPTY_INPUT, jump: true })
  inputForRound(round, EMPTY_INPUT)
  stepRound(room)
  assert.equal(runner.jumpNumber, 1)
  assert.ok(runner.vy < 0)
})

test('damage uses lives, a safe checkpoint, and a temporary invulnerability window', () => {
  const room = newRound()
  const { round } = room
  const { runner } = round
  runner.x = MAP.checkpoints[0]
  stepRound(room)
  assert.equal(runner.checkpoint, 1)
  const located = place(room, { type: 'spikes', slotId: 'bay-4' })
  assert.ok(located.id)
  for (let i = 0; i < 120; i++) stepRound(room)
  runner.x = MAP.slots[3].x
  stepRound(room)
  assert.equal(runner.lives, 2)
  assert.equal(runner.x, MAP.checkpoints[0])
  runner.x = MAP.slots[3].x
  stepRound(room)
  assert.equal(runner.lives, 2)
  runner.x = MAP.finishX
  stepRound(room)
  assert.equal(room.results[0].obstaclesPlaced, 1)
  assert.equal(room.results[0].trapHits, 1)
})

test('Runner input can cross the course, then the new round resets state and times out', () => {
  const room = newRound()
  const first = room.round
  const jumps = [428, 630, 1430, 2486]
  let nextPit = 0
  let jumpTicks = 0
  for (let i = 0; i < 1200 && room.phase === PHASE.PLAYING; i++) {
    if (first.runner.grounded && jumpTicks <= 0 && first.runner.x >= jumps[nextPit]) {
      jumpTicks = 40
      nextPit++
    }
    inputForRound(first, { ...EMPTY_INPUT, right: true, jump: jumpTicks-- > 0 })
    stepRound(room)
  }
  assert.equal(room.phase, PHASE.INTERMISSION)
  assert.equal(room.results[0].reason, 'finish')
  assert.equal(room.results[0].remainingLives, 3)
  assert.equal(first.runner.checkpoint, 2)
  assert.equal(first.dashBreak, null)
  assert.equal(first.runner.dashBreakAvailable, true)
  assert.ok(first.runner.coins > 0)
  assert.equal(room.players.get('alice').role, ROLE.RUNNER)

  startRound(room)
  assert.equal(room.round.number, 2)
  assert.equal(room.round.runner.x, MAP.startX)
  assert.equal(room.round.runner.coins, 0)
  assert.deepEqual([...room.round.obstacles.keys()], ['opening-spike'])
  assert.equal(roundSnapshot(room.round).energy, MAX_ENERGY)
  for (let i = 0; i < 11_000 && room.phase !== PHASE.RESULTS; i++) stepRound(room)
  assert.equal(room.results[1].reason, 'time')
  assert.equal(room.results[1].elapsedMs, 180_000)
  assert.equal(room.winnerId, 'bob')
})

test('normal movement reaches the reduced speed and dash keeps its own speed', () => {
  const room = newRound()
  const { round } = room
  const right = { ...EMPTY_INPUT, right: true }
  for (let tick = 0; tick < 24; tick++) {
    inputForRound(round, right)
    stepRound(room)
  }
  assert.equal(round.runner.vx, 264)
  inputForRound(round, { ...right, dash: true })
  stepRound(room)
  assert.equal(round.runner.vx, PHYSICS.dashSpeed)
  assert.equal(round.runner.dashNumber, 1)
})

test('match scoring compares the requested metrics in order and handles ties', () => {
  const bob = { runnerId: 'bob', finished: false, maxProgressPx: 25, elapsedMs: 50, remainingLives: 1 }
  const alice = { ...bob, runnerId: 'alice' }
  const compare = (b, a) => matchWinner([{ ...bob, ...b }, { ...alice, ...a }])
  assert.equal(compare({}, { finished: true, maxProgressPx: 0 }), 'alice')
  assert.equal(compare({ finished: true }, { finished: true, elapsedMs: 60, remainingLives: 3 }), 'bob')
  assert.equal(compare({ maxProgressPx: 40 }, { remainingLives: 2 }), 'bob')
  assert.equal(compare({ remainingLives: 2 }, {}), 'bob')
  assert.equal(compare({}, {}), null)
})

test('a Runner can finish with three lives when all bays are filled with armed lasers', () => {
  const room = newRound()
  const { round } = room
  round.obstacles.clear()
  for (const slot of MAP.slots) {
    round.obstacles.set(slot.id, placedObstacle(slot.id, 'laser', slot.id, -2000))
  }
  const route = [
    ...MAP.slots.map(slot => ({ x: slot.x, type: 'dash' })),
    ...[672, 1472, 2528].map(x => ({ x, type: 'jump' })),
  ].sort((a, b) => a.x - b.x)
  let index = 0
  let jumpUntil = -1
  for (let tick = 0; tick < 3600 && room.phase === PHASE.PLAYING; tick++) {
    const { runner } = round
    const next = route[index]
    const input = { ...EMPTY_INPUT, right: true, jump: tick < jumpUntil }
    if (next?.type === 'dash' && runner.x >= next.x - 42) {
      input.right = false
      if (runner.dashReadyAtMs <= round.ticks * STEP_MS) {
        input.right = true
        input.dash = true
        index++
      }
    } else if (next?.type === 'jump' && runner.x >= next.x - 70) {
      jumpUntil = tick + 45
      input.jump = true
      index++
    }
    inputForRound(round, input)
    stepRound(room)
  }
  assert.equal(room.results[0]?.reason, 'finish')
  assert.equal(round.runner.lives, 3)
})
