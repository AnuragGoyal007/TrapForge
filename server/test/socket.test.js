import assert from 'node:assert/strict'
import { once } from 'node:events'
import test from 'node:test'
import { io } from 'socket.io-client'
import { CLIENT_EVENT as C, ERROR_CODE as E, SERVER_EVENT as S } from '../../shared/events.js'
import { EMPTY_INPUT } from '../../shared/contracts.js'
import { MAX_ENERGY, OBSTACLES, PHASE, ROLE } from '../../shared/constants.js'
import { MAP } from '../../shared/map.js'
import { createGameServer } from '../src/index.js'

async function startServer(t, options) {
  const server = createGameServer(options)
  t.after(() => server.close())
  const listening = once(server.http, 'listening')
  server.http.listen(0, '127.0.0.1')
  await listening
  return `http://127.0.0.1:${server.http.address().port}`
}

function peer(url) {
  const socket = io(url, { forceNew: true, transports: ['websocket'], autoConnect: false })
  let latest
  socket.on(S.STATE, state => { latest = state })

  function stateWhen(predicate, duration = 5000) {
    if (latest && predicate(latest)) return Promise.resolve(latest)
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        socket.off(S.STATE, receive)
        reject(new Error(`Timed out waiting for state. Current phase: ${latest?.phase}`))
      }, duration)
      function receive(state) {
        if (!predicate(state)) return
        clearTimeout(timer)
        socket.off(S.STATE, receive)
        resolve(state)
      }
      socket.on(S.STATE, receive)
    })
  }

  return {
    socket,
    async connect() {
      const opening = once(socket, 'connect')
      socket.connect()
      await opening
    },
    send: (event, payload = {}) => socket.timeout(2000).emitWithAck(event, payload),
    stateWhen,
  }
}

const roundEnded = state => [PHASE.INTERMISSION, PHASE.RESULTS].includes(state.phase)

async function drive(runner, until = roundEnded) {
  const start = await runner.stateWhen(state => state.phase === PHASE.PLAYING)
  const jumps = [428, 630, 1430, 2486].filter(x => x > start.round.runner.x)
  let index = 0
  let jumpedAt = -Infinity
  const send = state => {
    if (state.phase !== PHASE.PLAYING || until(state)) return
    const { elapsedMs, runner: avatar } = state.round
    if (avatar.grounded && elapsedMs - jumpedAt >= 550 && avatar.x >= jumps[index]) {
      index++
      jumpedAt = elapsedMs
    }
    runner.socket.emit(C.RUNNER_INPUT, { ...EMPTY_INPUT, right: true, jump: elapsedMs - jumpedAt < 550 })
  }
  runner.socket.on(S.STATE, send)
  try {
    send(start)
    return await runner.stateWhen(until, 20_000)
  } finally {
    runner.socket.off(S.STATE, send)
    runner.socket.emit(C.RUNNER_INPUT, EMPTY_INPUT)
  }
}

test('two Socket.IO clients play both rounds, rematch, and clean up on disconnect', { timeout: 45_000 }, async t => {
  const url = await startServer(t)
  const [architect, runner, outsider] = Array.from({ length: 3 }, () => peer(url))
  t.after(() => [architect, runner, outsider].forEach(player => player.socket.disconnect()))
  await Promise.all([architect.connect(), runner.connect(), outsider.connect()])

  assert.equal((await outsider.send(C.SET_READY, { ready: true })).error.code, 'NOT_IN_ROOM')
  const created = await architect.send(C.CREATE_ROOM, { name: 'Arc' })
  assert.ok(created.ok)
  assert.match(created.code, /^[A-Z2-9]{6}$/)
  const joined = await runner.send(C.JOIN_ROOM, { name: 'Flux', code: created.code.toLowerCase() })
  assert.ok(joined.ok)
  assert.equal((await outsider.send(C.JOIN_ROOM, { name: 'Third', code: created.code })).error.code, 'ROOM_FULL')
  assert.equal((await runner.send(C.SET_READY, { ready: true })).error.code, 'ROLE_REQUIRED')
  assert.ok((await architect.send(C.SELECT_ROLE, { role: ROLE.ARCHITECT })).ok)
  assert.equal((await runner.send(C.SELECT_ROLE, { role: ROLE.ARCHITECT })).error.code, 'ROLE_TAKEN')
  assert.ok((await runner.send(C.SELECT_ROLE, { role: ROLE.RUNNER })).ok)
  assert.ok((await architect.send(C.SET_READY, { ready: true })).ok)
  assert.ok((await runner.send(C.SET_READY, { ready: true })).ok)
  const countdown = await runner.stateWhen(state => state.phase === PHASE.COUNTDOWN)
  assert.ok(countdown.round.countdownMs > 0)
  assert.equal((await architect.send(C.PLACE_OBSTACLE, { type: 'slowZone', slotId: 'bay-1' })).error.code, 'WRONG_PHASE')
  await architect.stateWhen(state => state.phase === PHASE.PLAYING)

  assert.equal((await architect.send(C.RUNNER_INPUT, { ...EMPTY_INPUT, right: true })).error.code, 'WRONG_ROLE')
  assert.equal((await runner.send(C.RUNNER_INPUT, { x: 3504, lives: 9 })).error.code, 'INVALID_INPUT')
  assert.equal((await runner.send(C.PLACE_OBSTACLE, { type: 'slowZone', slotId: 'bay-1' })).error.code, 'WRONG_ROLE')
  const trap = await architect.send(C.PLACE_OBSTACLE, { type: 'slowZone', slotId: 'bay-1' })
  assert.ok(trap.ok)
  const placed = await runner.stateWhen(state => state.round?.obstacles.some(item => item.id === trap.id))
  const obstacle = placed.round.obstacles.find(item => item.id === trap.id)
  assert.equal(obstacle.active, true)
  assert.equal(obstacle.activatesAtMs, obstacle.placedAtMs)
  assert.equal((await architect.send(C.REMOVE_OBSTACLE, { id: trap.id })).error.code, 'INVALID_REMOVAL')
  const first = await drive(runner)
  assert.equal(first.roundResults[0].reason, 'finish')
  assert.equal(first.roundResults[0].obstaclesPlaced, 1)
  assert.equal(first.roundResults[0].trapHits, 0)
  assert.equal(first.roundResults[0].runnerId, joined.playerId)
  assert.equal(first.players.find(player => player.id === created.playerId).role, ROLE.RUNNER)
  assert.ok(first.players.every(player => !player.ready))

  assert.ok((await architect.send(C.SET_READY, { ready: true })).ok)
  assert.ok((await runner.send(C.SET_READY, { ready: true })).ok)
  const secondCountdown = await architect.stateWhen(state => state.phase === PHASE.COUNTDOWN && state.round.number === 2)
  assert.equal(secondCountdown.round.runner.lives, 3)
  assert.equal(secondCountdown.round.energy, 100)
  assert.deepEqual(secondCountdown.round.obstacles.map(item => item.id), ['opening-spike'])
  const result = await drive(architect)
  assert.equal(result.phase, PHASE.RESULTS)
  assert.equal(result.roundResults.length, 2)
  assert.equal(result.roundResults[1].reason, 'finish')
  const [firstRun, secondRun] = result.roundResults
  const scoreDifference = firstRun.elapsedMs - secondRun.elapsedMs ||
    secondRun.remainingLives - firstRun.remainingLives
  assert.equal(result.winnerId, scoreDifference < 0 ? firstRun.runnerId : scoreDifference > 0 ? secondRun.runnerId : null)

  assert.ok((await architect.send(C.REMATCH)).ok)
  assert.ok((await runner.send(C.REMATCH)).ok)
  const lobby = await architect.stateWhen(state => state.phase === PHASE.LOBBY)
  assert.deepEqual(lobby.roundResults, [])
  assert.ok(lobby.players.every(player => !player.rematch && !player.ready))
  runner.socket.disconnect()
  const alone = await architect.stateWhen(state => state.players.length === 1)
  assert.match(alone.activity.at(-1).message, /left/)
  assert.ok((await architect.send(C.LEAVE_ROOM)).ok)
  assert.equal((await outsider.send(C.JOIN_ROOM, { name: 'Third', code: created.code })).error.code, 'NOT_FOUND')
})

test('both peers see instant placement, atomic relocation and checkpoint respawn', { timeout: 20_000 }, async t => {
  const url = await startServer(t)
  const architect = peer(url)
  const runner = peer(url)
  t.after(() => [architect, runner].forEach(player => player.socket.disconnect()))
  await Promise.all([architect.connect(), runner.connect()])
  const room = await architect.send(C.CREATE_ROOM, { name: 'Arc' })
  assert.ok(room.ok)
  assert.ok((await runner.send(C.JOIN_ROOM, { name: 'Flux', code: room.code })).ok)
  assert.ok((await architect.send(C.SELECT_ROLE, { role: ROLE.ARCHITECT })).ok)
  assert.ok((await runner.send(C.SELECT_ROLE, { role: ROLE.RUNNER })).ok)
  assert.ok((await architect.send(C.SET_READY, { ready: true })).ok)
  assert.ok((await runner.send(C.SET_READY, { ready: true })).ok)

  const playing = await runner.stateWhen(state => state.phase === PHASE.PLAYING)
  assert.equal(playing.round.energy, MAX_ENERGY)
  const lastBays = MAP.slots.slice(-3)
  const types = ['gravityZone', 'gravityZone', 'laser']
  for (const [i, slot] of lastBays.entries()) {
    assert.ok((await architect.send(C.PLACE_OBSTACLE, { type: types[i], slotId: slot.id })).ok)
  }
  const budget = await runner.stateWhen(state => state.round.obstacles.filter(item => !item.fixed).length === 3)
  const totalCost = types.reduce((sum, type) => sum + OBSTACLES[type].cost, 0)
  assert.ok(budget.round.energy < MAX_ENERGY - totalCost + 2)
  const spikeSlot = MAP.slots[3]
  const insufficient = await architect.send(C.PLACE_OBSTACLE, { type: 'saw', slotId: spikeSlot.id })
  assert.equal(insufficient.error.code, E.INVALID_PLACEMENT)
  assert.match(insufficient.error.message, /energy/)
  assert.equal((await architect.send(C.PLACE_OBSTACLE, { type: 'spikes', slotId: 'no-such-slot' })).error.code, E.INVALID_PLACEMENT)

  const originalSlot = MAP.slots[4]
  const trap = await architect.send(C.PLACE_OBSTACLE, { type: 'spikes', slotId: originalSlot.id })
  assert.ok(trap.ok)
  const findTrap = state => state.round.obstacles.find(item => item.id === trap.id)
  const placements = await Promise.all([architect.stateWhen(findTrap), runner.stateWhen(findTrap)])
  assert.deepEqual(findTrap(placements[0]), findTrap(placements[1]))
  assert.equal(findTrap(placements[0]).active, true)
  const rejected = await architect.send(C.RELOCATE_OBSTACLE, { id: trap.id, slotId: MAP.openingSpikeSlot })
  assert.equal(rejected.error.code, E.INVALID_RELOCATION)
  assert.ok((await runner.stateWhen(state => findTrap(state)?.slotId === originalSlot.id)))
  const moved = await architect.send(C.RELOCATE_OBSTACLE, { id: trap.id, slotId: spikeSlot.id })
  assert.ok(moved.ok)
  assert.equal(moved.slotId, spikeSlot.id)
  const movedOnBoth = state => findTrap(state)?.relocated && findTrap(state).slotId === spikeSlot.id
  await Promise.all([architect.stateWhen(movedOnBoth), runner.stateWhen(movedOnBoth)])
  assert.equal((await architect.send(C.RELOCATE_OBSTACLE, { id: trap.id, slotId: originalSlot.id })).error.code, E.INVALID_RELOCATION)

  const damaged = state => state.round.runner.lives === 2
  await drive(runner, damaged)
  const [architectView, runnerView] = await Promise.all([architect.stateWhen(damaged), runner.stateWhen(damaged)])
  for (const view of [architectView, runnerView]) {
    assert.equal(findTrap(view).active, true)
    assert.ok(view.round.runner.x >= MAP.checkpoints[0] && view.round.runner.x < MAP.checkpoints[0] + 20)
    assert.equal(view.round.runner.checkpoint, 1)
    assert.ok(view.round.runner.invulnerableMs > 0)
  }
})

test('Socket.IO polling CORS allows configured laptop origins', async t => {
  const origins = ['http://localhost:5173', 'http://192.168.1.42:5173']
  const url = await startServer(t, { clientOrigin: origins.join(', ') })
  for (const origin of [...origins, 'http://example.invalid']) {
    const response = await fetch(`${url}/socket.io/?EIO=4&transport=polling`, {
      method: 'OPTIONS',
      headers: { Origin: origin, 'Access-Control-Request-Method': 'GET' },
    })
    assert.equal(response.headers.get('access-control-allow-origin'), origins.includes(origin) ? origin : null)
    await response.body?.cancel()
  }
})
