import assert from 'node:assert/strict'
import { once } from 'node:events'
import test from 'node:test'
import { io } from 'socket.io-client'
import { CLIENT_EVENT as C, SERVER_EVENT as S } from '../../shared/events.js'
import { EMPTY_INPUT } from '../../shared/contracts.js'
import { PHASE, ROLE } from '../../shared/constants.js'
import { createGameServer } from '../src/index.js'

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

async function drive(runner) {
  const pits = [672, 1472, 2528]
  let index = 0
  let jumpedAt = -Infinity
  const send = state => {
    if (state.phase !== PHASE.PLAYING) return
    const { elapsedMs, runner: avatar } = state.round
    if (avatar.x >= pits[index] - 88) {
      index++
      jumpedAt = elapsedMs
    }
    runner.socket.emit(C.RUNNER_INPUT, { ...EMPTY_INPUT, right: true, jump: elapsedMs - jumpedAt < 550 })
  }
  runner.socket.on(S.STATE, send)
  try {
    const start = await runner.stateWhen(state => state.phase === PHASE.PLAYING)
    send(start)
    return await runner.stateWhen(state => [PHASE.INTERMISSION, PHASE.RESULTS].includes(state.phase), 20_000)
  } finally {
    runner.socket.off(S.STATE, send)
  }
}

test('two Socket.IO clients play both rounds, rematch, and clean up on disconnect', { timeout: 45_000 }, async t => {
  const server = createGameServer()
  t.after(() => server.close())
  const listening = once(server.http, 'listening')
  server.http.listen(0, '127.0.0.1')
  await listening
  const url = `http://127.0.0.1:${server.http.address().port}`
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
  const warning = await runner.stateWhen(state => state.round?.obstacles.some(item => item.id === trap.id))
  assert.equal(warning.round.obstacles[0].active, false)
  assert.equal(warning.round.obstacles[0].activatesAtMs - warning.round.obstacles[0].placedAtMs, 2000)
  assert.equal((await architect.send(C.REMOVE_OBSTACLE, { id: trap.id })).error.code, 'INVALID_REMOVAL')
  const active = await runner.stateWhen(state => state.round?.obstacles.some(item => item.id === trap.id && item.active))
  assert.ok(active.round.energy > warning.round.energy)
  const first = await drive(runner)
  assert.equal(first.roundResults[0].reason, 'finish')
  assert.equal(first.roundResults[0].runnerId, joined.playerId)
  assert.equal(first.players.find(player => player.id === created.playerId).role, ROLE.RUNNER)
  assert.ok(first.players.every(player => !player.ready))

  assert.ok((await architect.send(C.SET_READY, { ready: true })).ok)
  assert.ok((await runner.send(C.SET_READY, { ready: true })).ok)
  const secondCountdown = await architect.stateWhen(state => state.phase === PHASE.COUNTDOWN && state.round.number === 2)
  assert.equal(secondCountdown.round.runner.lives, 3)
  assert.equal(secondCountdown.round.energy, 100)
  assert.deepEqual(secondCountdown.round.obstacles, [])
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
