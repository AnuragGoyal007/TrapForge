import { io } from 'socket.io-client'

export function createGameSocket(url = import.meta.env.VITE_GAME_SERVER_URL || undefined) {
  return io(url, { autoConnect: false })
}

export function request(socket, event, payload = {}) {
  if (!socket.connected) return Promise.reject(new Error('Connect to the game server first.'))
  return new Promise((resolve, reject) => {
    socket.timeout(5000).emit(event, payload, (error, response) => {
      if (error) {
        reject(new Error('The game server did not respond.'))
      } else if (!response?.ok) {
        reject(Object.assign(new Error(response?.error?.message || 'The server rejected the request.'), {
          code: response?.error?.code,
        }))
      } else {
        resolve(response)
      }
    })
  })
}
