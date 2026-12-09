import { useEffect } from 'react'
import { CLIENT_EVENT } from '../../../shared/events.js'
import { EMPTY_INPUT } from '../../../shared/contracts.js'

const keys = {
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  KeyW: 'jump', Space: 'jump', ArrowUp: 'jump',
  ShiftLeft: 'dash', ShiftRight: 'dash',
}

export function useRunnerInput(socket, enabled, onGesture) {
  useEffect(() => {
    if (!socket || !enabled) return
    const held = new Set()
    let input = EMPTY_INPUT

    function send() {
      if (socket.connected) socket.emit(CLIENT_EVENT.RUNNER_INPUT, input)
    }

    function update() {
      input = { ...EMPTY_INPUT }
      for (const code of held) input[keys[code]] = true
      send()
    }

    function keyDown(event) {
      if (!Object.hasOwn(keys, event.code) || event.altKey || event.ctrlKey || event.metaKey ||
          event.target?.closest?.('input, textarea, select, button, [contenteditable]')) return
      event.preventDefault()
      if (held.has(event.code)) return
      held.add(event.code)
      onGesture()
      update()
    }

    function keyUp(event) {
      if (held.delete(event.code)) {
        event.preventDefault()
        update()
      }
    }

    function clear() {
      held.clear()
      input = EMPTY_INPUT
      send()
    }

    window.addEventListener('keydown', keyDown)
    window.addEventListener('keyup', keyUp)
    window.addEventListener('blur', clear)
    document.addEventListener('visibilitychange', clear)
    socket.on('disconnect', clear)
    const heartbeat = setInterval(() => {
      if (socket.connected && held.size) socket.volatile.emit(CLIENT_EVENT.RUNNER_INPUT, input)
    }, 200)

    return () => {
      clear()
      clearInterval(heartbeat)
      window.removeEventListener('keydown', keyDown)
      window.removeEventListener('keyup', keyUp)
      window.removeEventListener('blur', clear)
      document.removeEventListener('visibilitychange', clear)
      socket.off('disconnect', clear)
    }
  }, [socket, enabled, onGesture])
}
