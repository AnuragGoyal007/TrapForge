import { PHASE, ROLE } from '../../../shared/constants.js'
import { CLIENT_EVENT, ERROR_CODE } from '../../../shared/events.js'
import { parseRunnerInput } from '../../../shared/contracts.js'
import { inputForRound, place, relocate, remove } from '../game/round.js'
import { failure, rematch, selectRole, setReady, success } from '../rooms/registry.js'

export function registerMultiplayerEvents(io, registry, publish) {
  const { rooms } = registry

  io.on('connection', socket => {
    function listen(event, action, { role, playing = false, broadcast = true } = {}) {
      socket.on(event, (payload, ack) => {
        const reply = typeof ack === 'function' ? ack : () => {}
        const room = rooms.get(socket.data.roomCode)
        const player = room?.players.get(socket.id)
        if (!player) return reply(failure(ERROR_CODE.NOT_IN_ROOM, 'Join a room first.'))
        if (role && player.role !== role) return reply(failure(ERROR_CODE.WRONG_ROLE, 'This action belongs to the other role.'))
        if (playing && room.phase !== PHASE.PLAYING) return reply(failure(ERROR_CODE.WRONG_PHASE, 'Wait for the round to start.'))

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
      return response.error ? failure(ERROR_CODE.INVALID_PLACEMENT, response.error) : success(response)
    }, { role: ROLE.ARCHITECT, playing: true })
    listen(CLIENT_EVENT.REMOVE_OBSTACLE, (room, _player, payload) => {
      const response = remove(room, payload)
      return response.error ? failure(ERROR_CODE.INVALID_REMOVAL, response.error) : success(response)
    }, { role: ROLE.ARCHITECT, playing: true })
    listen(CLIENT_EVENT.RELOCATE_OBSTACLE, (room, _player, payload) => {
      const response = relocate(room, payload)
      return response.error ? failure(ERROR_CODE.INVALID_RELOCATION, response.error) : success(response)
    }, { role: ROLE.ARCHITECT, playing: true })
    listen(CLIENT_EVENT.RUNNER_INPUT, (room, _player, payload) => {
      const input = parseRunnerInput(payload)
      if (!input) return failure(ERROR_CODE.INVALID_INPUT, 'Send boolean movement flags.')
      inputForRound(room.round, input)
      return success()
    }, { role: ROLE.RUNNER, playing: true, broadcast: false })
  })
}
