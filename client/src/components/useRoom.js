import { useEffect, useRef, useState } from 'react'
import { PHASE } from '../../../shared/constants.js'
import { CLIENT_EVENT, SERVER_EVENT } from '../../../shared/events.js'
import { createGameSocket, request } from '../multiplayer/socket.js'

function ingest(previous, state) {
  if (state.phase === PHASE.LOBBY || !state.round) return { state, stats: {} }

  const number = state.round.number
  const stats = previous?.stats ?? {}
  const observed = stats[number]
  const lowerId = [...state.activity].reverse().find(item => item.kind === 'round')?.id ?? 0
  const roundStats = observed ?? { placed: new Set(), hits: new Set(), afterActivityId: lowerId }
  // The server publishes snapshots throughout a round, including after each accepted placement.
  // Preserve seen IDs so a removed obstacle still counts towards the round total.
  const placed = new Set(roundStats.placed)
  const hits = new Set(roundStats.hits)
  for (const obstacle of state.round.obstacles) placed.add(obstacle.id)
  for (const item of state.activity) {
    if (item.id > roundStats.afterActivityId && item.kind === 'damage' &&
        item.message === 'The Runner took damage.') hits.add(item.id)
  }
  return { state, stats: { ...stats, [number]: { ...roundStats, placed, hits } } }
}

export function useRoom() {
  const [socket] = useState(createGameSocket)
  const [connection, setConnection] = useState('connecting')
  const [room, setRoom] = useState(null)
  const [playerId, setPlayerId] = useState(null)
  const [pending, setPending] = useState(null)
  const [error, setError] = useState('')
  const membership = useRef(null)
  const inFlight = useRef(null)

  function clearRoom() {
    membership.current = null
    setPlayerId(null)
    setRoom(null)
  }

  useEffect(() => {
    const connect = () => setConnection('online')
    const connectError = () => setConnection('offline')
    const disconnect = () => {
      setConnection('offline')
      if (membership.current) setError('Connection lost. Rejoin the room when the server is online.')
      inFlight.current = null
      setPending(null)
      clearRoom()
    }
    const state = snapshot => {
      const member = membership.current
      if (member?.code === snapshot.code && snapshot.players.some(player => player.id === member.id)) {
        setRoom(previous => ingest(previous, snapshot))
      }
    }
    const closed = ({ message }) => {
      inFlight.current = null
      setPending(null)
      clearRoom()
      setError(message)
    }
    socket.on('connect', connect)
    socket.on('connect_error', connectError)
    socket.on('disconnect', disconnect)
    socket.on(SERVER_EVENT.STATE, state)
    socket.on(SERVER_EVENT.ROOM_CLOSED, closed)
    socket.connect()
    return () => {
      socket.off('connect', connect)
      socket.off('connect_error', connectError)
      socket.off('disconnect', disconnect)
      socket.off(SERVER_EVENT.STATE, state)
      socket.off(SERVER_EVENT.ROOM_CLOSED, closed)
      socket.disconnect()
    }
  }, [socket])

  async function send(event, payload) {
    if (inFlight.current) return false
    const action = Symbol(event)
    inFlight.current = action
    setPending(event)
    setError('')
    try {
      const response = await request(socket, event, payload)
      if (inFlight.current !== action) return false
      if (event === CLIENT_EVENT.CREATE_ROOM || event === CLIENT_EVENT.JOIN_ROOM) {
        membership.current = { code: response.code, id: response.playerId }
        setPlayerId(response.playerId)
        setRoom(ingest(null, response.state))
      }
      if (event === CLIENT_EVENT.LEAVE_ROOM) clearRoom()
      return response
    } catch (err) {
      if (inFlight.current === action) setError(err.message)
      return false
    } finally {
      if (inFlight.current === action) {
        inFlight.current = null
        setPending(null)
      }
    }
  }

  return { socket, connection, room, playerId, pending, error, send }
}
