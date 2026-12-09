import { useEffect, useState } from 'react'
import { PHASE } from '../../../shared/constants.js'
import { MAP } from '../../../shared/map.js'
import GameCanvas from './GameCanvas.jsx'
import { createRunnerSound } from './sound.js'
import { useRunnerInput } from './useRunnerInput.js'
import './runner.css'

function timer(ms) {
  const secs = Math.ceil(ms / 1000)
  return `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`
}

function Health({ lives }) {
  return (
    <div className="tf-stat">
      <span>Lives</span>
      <div className="tf-lives" aria-label={`${lives} lives remaining`}>
        {[1, 2, 3].map(i => <i key={i} className={i > lives ? 'tf-spent' : ''} />)}
      </div>
    </div>
  )
}

export default function RunnerScreen({ state, socket }) {
  const { round, phase } = state ?? {}
  const [sound] = useState(createRunnerSound)
  const [muted, setMuted] = useState(() => localStorage.getItem('trapforge.muted') === 'true')
  const [connected, setConnected] = useState(() => Boolean(socket?.connected))
  const controlling = connected && phase === PHASE.PLAYING && round?.runnerId === socket?.id
  useRunnerInput(socket, controlling, sound.unlock)

  useEffect(() => {
    if (!socket) return
    const sync = () => setConnected(socket.connected)
    socket.on('connect', sync)
    socket.on('disconnect', sync)
    sync()
    return () => {
      socket.off('connect', sync)
      socket.off('disconnect', sync)
    }
  }, [socket])

  useEffect(() => {
    sound.setMuted(muted)
    localStorage.setItem('trapforge.muted', String(muted))
  }, [muted, sound])

  useEffect(() => () => sound.close(), [sound])

  if (!round) return null
  const { runner, remainingMs } = round
  const progress = Math.floor(runner.progress * 100)
  const cooldown = runner.dashCooldownMs / 1000

  function toggleSound(event) {
    const nextMuted = !muted
    sound.setMuted(nextMuted)
    if (!nextMuted) sound.unlock()
    setMuted(nextMuted)
    if (event.detail) event.currentTarget.blur()
  }

  return (
    <section className="tf-runner" aria-label="Runner controls and game">
      <header className="tf-runner-header">
        <div>
          <p className="tf-round">Runner <span /> Round {round.number} / 2</p>
          <h1>{MAP.name}</h1>
        </div>
        <button className="tf-sound" type="button" onClick={toggleSound} aria-pressed={muted}>
          <span className={muted ? 'tf-audio tf-muted' : 'tf-audio'} aria-hidden="true"><i /><i /><i /></span>
          {muted ? 'Sound off' : 'Sound on'}
        </button>
      </header>

      <div className="tf-runner-hud">
        <Health lives={runner.lives} />
        <div className="tf-stat">
          <span>Coins</span>
          <strong className="tf-coin-count"><i aria-hidden="true" />{String(runner.coins).padStart(2, '0')}</strong>
        </div>
        <div className="tf-stat">
          <span>Checkpoint</span>
          <strong>{runner.checkpoint}<small> / {MAP.checkpoints.length}</small></strong>
        </div>
        <div className="tf-stat">
          <span>Dash</span>
          <strong className={cooldown ? '' : 'tf-dash-ready'}>{cooldown ? `${cooldown.toFixed(1)}s` : 'Ready'}</strong>
        </div>
        <div className={remainingMs <= 20_000 ? 'tf-stat tf-timer tf-urgent' : 'tf-stat tf-timer'}>
          <span>Time left</span>
          <strong>{timer(remainingMs)}</strong>
        </div>
      </div>

      <div className="tf-course">
        <GameCanvas round={round} sound={sound} />
        {phase === PHASE.COUNTDOWN && (
          <div className="tf-overlay" aria-live="polite">
            <span>{round.number === 2 ? 'Roles switched' : 'Get ready'}</span>
            <b>{Math.ceil(round.countdownMs / 1000)}</b>
          </div>
        )}
        {!connected && <div className="tf-overlay" role="status">Connection lost</div>}
      </div>

      <div className="tf-progress">
        <label htmlFor="tf-runner-progress">Course progress</label>
        <progress id="tf-runner-progress" value={progress} max={100}>{progress}%</progress>
        <strong>{progress}%</strong>
      </div>

      <footer className="tf-controls" aria-label="Keyboard controls">
        <span><kbd>A</kbd> <kbd>D</kbd> <kbd>←</kbd> <kbd>→</kbd> Move</span>
        <span><kbd>W</kbd> <kbd>Space</kbd> Jump</span>
        <span><kbd>Shift</kbd> Dash</span>
      </footer>
    </section>
  )
}
