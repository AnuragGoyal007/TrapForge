import { createServer } from 'node:http'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import { performance } from 'node:perf_hooks'
import { existsSync } from 'node:fs'
import express from 'express'
import { Server } from 'socket.io'
import {
  DEFAULT_SERVER_PORT, PHASE, ROOM_IDLE_MS, SNAPSHOT_INTERVAL_TICKS, STEP_MS,
} from '../../shared/constants.js'
import { SERVER_EVENT } from '../../shared/events.js'
import { stepRound } from './game/round.js'
import { registerMultiplayerEvents } from './multiplayer/events.js'
import { createRegistry, snapshot } from './rooms/registry.js'

export function createGameServer({ clientOrigin = process.env.CLIENT_ORIGIN } = {}) {
  const app = express()
  const http = createServer(app)
  const origins = clientOrigin?.split(',').map(origin => origin.trim()).filter(Boolean)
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

  registerMultiplayerEvents(io, registry, publish)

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
        const dashBreakBefore = room.round?.dashBreak
        if (stepRound(room) && (broadcastTick || room.phase !== phaseBefore || room.round?.dashBreak !== dashBreakBefore)) {
          publish(room)
        }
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
  const port = Number(process.env.PORT ?? DEFAULT_SERVER_PORT)
  const { http, close } = createGameServer()
  http.listen(port, '0.0.0.0', () => console.log(`TrapForge is listening at http://localhost:${port}`))
  process.once('SIGINT', close)
  process.once('SIGTERM', close)
}
