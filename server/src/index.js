import { createServer } from 'node:http'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import { performance } from 'node:perf_hooks'
import { existsSync } from 'node:fs'
import express from 'express'
import { Server } from 'socket.io'
import { PHASE, ROLE, ROOM_IDLE_MS, SNAPSHOT_INTERVAL_TICKS, STEP_MS } from '../../shared/constants.js'
import { CLIENT_EVENT, SERVER_EVENT } from '../../shared/events.js'
import { parseRunnerInput } from '../../shared/contracts.js'
import { inputForRound, place, remove, stepRound } from './game/round.js'
import { createRegistry, failure, rematch, selectRole, setReady, snapshot, success } from './rooms/registry.js'

export function createGameServer() {
  const app = express()
  const http = createServer(app)
  const origins = process.env.CLIENT_ORIGIN?.split(',').map(origin => origin.trim()).filter(Boolean)
  const io = new Server(http, {
    ...(origins?.length ? { cors: { origin: origins } } : {}),
    maxHttpBufferSize: 8 * 1024,
  })
  const registry = createRegistry()
  const { rooms } = registry
  const publish = room => io.to(room.code).emit(SERVER_EVENT.STATE, snapshot(room))

  app.get('/api/health', (_, res) => res.json({ ok: true }))
  const dist = fileURLToPath(new URL('../../client/dist/', import.meta.url))
  if (existsSync(dist)) app.use(express.static(dist))

  io.on('connection', socket => {
    function listen(event, action, { role, playing = false, broadcast = true } = {}) {
      socket.on(event, (payload, ack) => {
        const reply = typeof ack === 'function' ? ack : () => {}
        const room = rooms.get(socket.data.roomCode)
        const player = room?.players.get(socket.id)
        if (!player) return reply(failure('NOT_IN_ROOM', 'Join a room first.'))
        if (role && player.role !== role) return reply(failure('WRONG_ROLE', 'This action belongs to the other role.'))
        if (playing && room.phase !== PHASE.PLAYING) return reply(failure('WRONG_PHASE', 'Wait for the round to start.'))
        const response = action(room, player, payload)
        reply(response)
        if (response.ok) {
          room.lastActionAt = Date.now()
          if (broadcast) publish(room)
        }
      })
    }

    for (const [event, enter] of [[CLIENT_EVENT.CREATE_ROOM, registry.create], [CLIENT_EVENT.JOIN_ROOM, registry.join]]) {
      socket.on(event, (payload, ack) => {
        if (typeof ack !== 'function') return
        const response = enter(socket, payload)
        ack(response)
        if (response.ok) publish(rooms.get(response.code))
      })
    }

    function leave() {
      const room = registry.leave(socket)
      if (room) publish(room)
    }

    socket.on(CLIENT_EVENT.LEAVE_ROOM, (_payload, ack) => {
      leave()
      if (typeof ack === 'function') ack(success())
    })
    socket.on('disconnect', leave)
    listen(CLIENT_EVENT.SELECT_ROLE, selectRole)
    listen(CLIENT_EVENT.SET_READY, setReady)
    listen(CLIENT_EVENT.REMATCH, rematch)
    listen(CLIENT_EVENT.PLACE_OBSTACLE, (room, _player, payload) => {
      const response = place(room, payload)
      return response.error ? failure('INVALID_PLACEMENT', response.error) : success(response)
    }, { role: ROLE.ARCHITECT, playing: true })
    listen(CLIENT_EVENT.REMOVE_OBSTACLE, (room, _player, payload) => {
      const response = remove(room, payload)
      return response.error ? failure('INVALID_REMOVAL', response.error) : success(response)
    }, { role: ROLE.ARCHITECT, playing: true })
    listen(CLIENT_EVENT.RUNNER_INPUT, (room, _player, payload) => {
      const input = parseRunnerInput(payload)
      if (!input) return failure('INVALID_INPUT', 'Send boolean movement flags.')
      inputForRound(room.round, input)
      return success()
    }, { role: ROLE.RUNNER, playing: true, broadcast: false })
  })

  let last = performance.now()
  let accumulator = 0
  let simulationTicks = 0
  // Cap catch-up work if the process is paused. Every physics step still uses the same dt.
  const loop = setInterval(() => {
    const now = performance.now()
    accumulator += Math.min(250, now - last)
    last = now
    while (accumulator >= STEP_MS) {
      accumulator -= STEP_MS
      simulationTicks++
      const broadcastTick = simulationTicks % SNAPSHOT_INTERVAL_TICKS === 0
      for (const room of rooms.values()) {
        const phaseBefore = room.phase
        if (stepRound(room) && (broadcastTick || room.phase !== phaseBefore)) publish(room)
      }
    }
  }, 8)

  const cleanup = setInterval(() => {
    const deadline = Date.now() - ROOM_IDLE_MS
    for (const room of rooms.values()) {
      if (room.phase === PHASE.PLAYING || room.phase === PHASE.COUNTDOWN || room.lastActionAt >= deadline) continue
      rooms.delete(room.code)
      for (const id of room.players.keys()) {
        const socket = io.sockets.sockets.get(id)
        if (!socket) continue
        delete socket.data.roomCode
        socket.leave(room.code)
        socket.emit(SERVER_EVENT.ROOM_CLOSED, { reason: 'idle', message: 'The room expired after inactivity.' })
      }
    }
  }, 60_000)

  async function close() {
    clearInterval(loop)
    clearInterval(cleanup)
    await io.close()
  }

  return { http, close }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT ?? 3001)
  const { http, close } = createGameServer()
  http.listen(port, '0.0.0.0', () => console.log(`TrapForge is listening at http://localhost:${port}`))
  process.once('SIGINT', close)
  process.once('SIGTERM', close)
}
