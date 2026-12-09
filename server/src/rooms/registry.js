import { randomInt } from 'node:crypto'
import { PHASE, ROLE, ROOM_CODE_ALPHABET } from '../../../shared/constants.js'
import { ERROR_CODE } from '../../../shared/events.js'
import { isRole, normalizeName, normalizeRoomCode } from '../../../shared/contracts.js'
import { addActivity, roundSnapshot, startRound } from '../game/round.js'

/** @returns {import('../../../shared/contracts.js').RoomSnapshot} */
export function snapshot(room) {
  return {
    code: room.code,
    phase: room.phase,
    players: Array.from(room.players.values(), ({ id, name, role, ready, rematch }) => ({
      id, name, role, ready, rematch,
    })),
    round: roundSnapshot(room.round),
    roundResults: [...room.results],
    winnerId: room.winnerId,
    activity: [...room.activity],
  }
}

export function success(data = {}) {
  return { ok: true, ...data }
}

export function failure(code, message) {
  return { ok: false, error: { code, message } }
}

function codeForRoom(rooms) {
  let code
  do {
    code = Array.from({ length: 6 }, () => ROOM_CODE_ALPHABET[randomInt(ROOM_CODE_ALPHABET.length)]).join('')
  } while (rooms.has(code))
  return code
}

function resetMatch(room) {
  room.phase = PHASE.LOBBY
  room.round = null
  room.results = []
  room.winnerId = null
  for (const player of room.players.values()) {
    player.ready = false
    player.rematch = false
  }
}

export function createRegistry() {
  const rooms = new Map()

  function addPlayer(socket, room, name) {
    room.players.set(socket.id, { id: socket.id, name, role: null, ready: false, rematch: false })
    room.lastActionAt = Date.now()
    socket.data.roomCode = room.code
    socket.join(room.code)
    addActivity(room, 'player', `${name} joined.`)
    return success({ playerId: socket.id, code: room.code, state: snapshot(room) })
  }

  function create(socket, payload) {
    if (socket.data.roomCode) return failure(ERROR_CODE.ALREADY_IN_ROOM, 'Leave your current room first.')
    const name = normalizeName(payload?.name)
    if (!name) return failure(ERROR_CODE.INVALID_NAME, 'Enter a display name of 1–20 characters.')
    const code = codeForRoom(rooms)
    const room = {
      code, phase: PHASE.LOBBY, players: new Map(), round: null, results: [],
      winnerId: null, activity: [], activityId: 0, lastActionAt: Date.now(),
    }
    rooms.set(code, room)
    return addPlayer(socket, room, name)
  }

  function join(socket, payload) {
    if (socket.data.roomCode) return failure(ERROR_CODE.ALREADY_IN_ROOM, 'Leave your current room first.')
    const name = normalizeName(payload?.name)
    if (!name) return failure(ERROR_CODE.INVALID_NAME, 'Enter a display name of 1–20 characters.')
    const code = normalizeRoomCode(payload?.code)
    if (!code) return failure(ERROR_CODE.INVALID_CODE, 'Enter a valid six-character room code.')
    const room = rooms.get(code)
    if (!room) return failure(ERROR_CODE.NOT_FOUND, 'That room does not exist.')
    if (room.players.size >= 2 || room.phase !== PHASE.LOBBY) {
      return failure(ERROR_CODE.ROOM_FULL, 'That room is full.')
    }
    return addPlayer(socket, room, name)
  }

  function leave(socket) {
    const code = socket.data.roomCode
    if (!code) return null
    delete socket.data.roomCode
    socket.leave(code)
    const room = rooms.get(code)
    if (!room) return null
    const player = room.players.get(socket.id)
    room.players.delete(socket.id)
    if (room.players.size === 0) {
      rooms.delete(code)
      return null
    }
    resetMatch(room)
    room.lastActionAt = Date.now()
    addActivity(room, 'player', `${player.name} left. Waiting for another player.`)
    return room
  }

  return { rooms, create, join, leave }
}

export function selectRole(room, player, payload) {
  if (room.phase !== PHASE.LOBBY) return failure(ERROR_CODE.WRONG_PHASE, 'Roles are locked for this match.')
  const role = payload?.role
  if (!isRole(role)) return failure(ERROR_CODE.INVALID_ROLE, 'Choose Architect or Runner.')
  if ([...room.players.values()].some(other => other.id !== player.id && other.role === role)) {
    return failure(ERROR_CODE.ROLE_TAKEN, 'The other player already selected that role.')
  }
  if (player.role !== role) {
    player.role = role
    player.ready = false
    addActivity(room, 'role', `${player.name} selected ${role === ROLE.RUNNER ? 'Runner' : 'Architect'}.`)
  }
  return success()
}

export function setReady(room, player, payload) {
  if (room.phase !== PHASE.LOBBY && room.phase !== PHASE.INTERMISSION) {
    return failure(ERROR_CODE.WRONG_PHASE, 'Readiness is closed during the round.')
  }
  if (!player.role) return failure(ERROR_CODE.ROLE_REQUIRED, 'Select a role before marking ready.')
  if (typeof payload?.ready !== 'boolean') return failure(ERROR_CODE.INVALID_READY, 'Send a readiness status.')
  player.ready = payload.ready
  if (room.players.size === 2 && [...room.players.values()].every(other => other.role && other.ready)) {
    startRound(room)
  }
  return success()
}

export function rematch(room, player) {
  if (room.phase !== PHASE.RESULTS) return failure(ERROR_CODE.WRONG_PHASE, 'Finish the match first.')
  player.rematch = true
  if (room.players.size === 2 && [...room.players.values()].every(other => other.rematch)) {
    resetMatch(room)
    addActivity(room, 'round', 'Rematch accepted. Ready up for Round 1.')
  }
  return success()
}
