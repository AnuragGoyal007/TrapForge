import assert from 'node:assert/strict'
import test from 'node:test'
import { MAX_ENERGY, OBSTACLES, PHASE, PHYSICS, ROLE, STEP_MS } from '../../shared/constants.js'
import { EMPTY_INPUT } from '../../shared/contracts.js'
import { MAP } from '../../shared/map.js'
import { obstacleState, placedObstacle } from '../src/game/obstacles.js'
import { inputForRound, matchWinner, place, remove, roundSnapshot, startRound, stepRound } from '../src/game/round.js'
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
      const obstacle = placedObstacle('test', type, slot.id, 0)
      for (let elapsed = 0; elapsed < 8000; elapsed += STEP_MS) {
        const { bounds, active, hazard, solid, effect } = obstacleState(obstacle, elapsed)
        assert.ok(bounds.x >= slot.x && bounds.y >= slot.y)
        assert.ok(bounds.x + bounds.w <= slot.x + slot.w && bounds.y + bounds.h <= slot.y + slot.h)
        if (elapsed < 2000) assert.ok(!active && !hazard && !solid && effect === null)
      }
    }
  }
})

test('obstacle placement, activation, refund and energy remain authoritative', () => {
  const room = newRound()
  const { round } = room
  assert.ok(place(room, { type: 'constructor', slotId: 'bay-1' }).error)
  assert.ok(place(room, { type: 'spikes', slotId: 'outside' }).error)
  round.runner.x = MAP.slots[0].x
  assert.match(place(room, { type: 'spikes', slotId: 'bay-1' }).error, /Runner/)
  round.runner.x = MAP.startX
  const { id } = place(room, { type: 'spikes', slotId: 'bay-1' })
  assert.equal(roundSnapshot(round).energy, 90)
  assert.ok(place(room, { type: 'saw', slotId: 'bay-1' }).error)
  assert.equal(obstacleState(round.obstacles.get(id), 1999).active, false)
  assert.equal(obstacleState(round.obstacles.get(id), 2000).active, true)
  assert.ok(remove(room, { id }).error)
  for (let i = 0; i < 300; i++) stepRound(room)
  assert.equal(roundSnapshot(round).energy, MAX_ENERGY)
  assert.equal(remove(room, { id }).refund, 0)
  assert.ok(remove(room, { id }).error)
  const laser = place(room, { type: 'laser', slotId: 'bay-2' })
  for (let i = 0; i < 300; i++) stepRound(room)
  assert.equal(remove(room, { id: laser.id }).refund, 10)
  assert.equal(roundSnapshot(round).energy, MAX_ENERGY)
  assert.ok(place(room, { type: 'gravityZone', slotId: 'bay-1' }).id)
  assert.ok(place(room, { type: 'gravityZone', slotId: 'bay-2' }).id)
  assert.match(place(room, { type: 'gravityZone', slotId: 'bay-3' }).error, /energy/)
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
  const pits = [672, 1472, 2528]
  let nextPit = 0
  let jumpTicks = 0
  for (let i = 0; i < 1200 && room.phase === PHASE.PLAYING; i++) {
    if (first.runner.x >= pits[nextPit] - 42) {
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
  assert.ok(first.runner.coins > 0)
  assert.equal(room.players.get('alice').role, ROLE.RUNNER)

  startRound(room)
  assert.equal(room.round.number, 2)
  assert.equal(room.round.runner.x, MAP.startX)
  assert.equal(room.round.runner.coins, 0)
  assert.equal(room.round.obstacles.size, 0)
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
