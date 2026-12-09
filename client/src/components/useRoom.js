import { useEffect, useRef, useState } from 'react'
import { CLIENT_EVENT, SERVER_EVENT } from '../../../shared/events.js'
import { createGameSocket, request } from '../multiplayer/socket.js'

export function useRoom() {
  const [socket] = useState(createGameSocket)
  const [connection, setConnection] = useState('connecting')
  const [state, setState] = useState(null)
  const [playerId, setPlayerId] = useState(null)
  const [pending, setPending] = useState(null)
  const [error, setError] = useState('')
  const membership = useRef(null)
  const inFlight = useRef(null)

  function clearRoom() {
    membership.current = null
    setPlayerId(null)
    setState(null)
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
    const receiveState = snapshot => {
      const member = membership.current
      if (member?.code === snapshot.code && snapshot.players.some(player => player.id === member.id)) {
        setState(snapshot)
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
    socket.on(SERVER_EVENT.STATE, receiveState)
    socket.on(SERVER_EVENT.ROOM_CLOSED, closed)
    socket.connect()
    return () => {
      socket.off('connect', connect)
      socket.off('connect_error', connectError)
      socket.off('disconnect', disconnect)
      socket.off(SERVER_EVENT.STATE, receiveState)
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
        setState(response.state)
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

  return { socket, connection, state, playerId, pending, error, send }
}
