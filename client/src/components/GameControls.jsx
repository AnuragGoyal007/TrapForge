import { useEffect, useState } from 'react'

export function GameControls({ audio, muted, setMuted, volume, setVolume }) {
  const [fullscreen, setFullscreen] = useState(Boolean(document.fullscreenElement))
  const [screenMessage, setScreenMessage] = useState('')

  useEffect(() => {
    const sync = () => setFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', sync)
    return () => document.removeEventListener('fullscreenchange', sync)
  }, [])

  async function switchScreen(event) {
    event.currentTarget.blur()
    try {
      setScreenMessage('')
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      setScreenMessage('Fullscreen is unavailable in this browser window.')
    }
  }

  return <div className="game-controls">
    <button type="button" className="arcade-button compact" aria-pressed={muted} onClick={event => {
      const next = !muted
      audio.setMuted(next)
      if (!next) audio.unlock()
      setMuted(next)
      if (event.detail) event.currentTarget.blur()
    }}>{muted ? 'Muted' : 'Sound on'}</button>
    <label title="Game volume" className="game-volume">
      <span className="sr-only">Game volume</span>
      <input type="range" min="0" max="100" value={Math.round(volume * 100)}
        onChange={event => setVolume(Number(event.target.value) / 100)}
        onPointerUp={event => event.currentTarget.blur()} />
    </label>
    {document.fullscreenEnabled && <button type="button" className="arcade-button compact" onClick={switchScreen}>
      {fullscreen ? 'Exit fullscreen' : 'Fullscreen'}
    </button>}
    {screenMessage && <span className="sr-only" role="status">{screenMessage}</span>}
  </div>
}
