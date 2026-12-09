import { useEffect, useState } from 'react'
import { PHASE, PHYSICS } from '../../../shared/constants.js'
import { MAP } from '../../../shared/map.js'
import GameCanvas from './GameCanvas.jsx'
import { dashBreakCaption } from '../components/courseEffects.js'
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

export default function RunnerScreen({ state, socket, audio }) {
  const { round, phase } = state ?? {}
  const [connected, setConnected] = useState(() => Boolean(socket?.connected))
  const controlling = connected && phase === PHASE.PLAYING && round?.runnerId === socket?.id
  useRunnerInput(socket, controlling, audio.unlock)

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

  if (!round) return null
  const { runner, remainingMs } = round
  const progress = Math.floor(runner.progress * 100)
  const cooldown = runner.dashCooldownMs / 1000
  const dashBreak = dashBreakCaption(round)

  return (
    <section className="tf-runner" aria-label="Runner controls and game">
      <header className="tf-runner-header">
        <div>
          <p className="tf-round">Runner <span /> Round {round.number} / 2</p>
          <h1>{MAP.name}</h1>
        </div>
        <p className="tf-break" data-ready={runner.dashBreakAvailable}>
          <strong>Dash Break</strong><span>{runner.dashBreakAvailable ? '1 charge' : 'Refills at checkpoint'}</span>
        </p>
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
          <div className="tf-dash-meter" aria-hidden="true"><span style={{ transform: `scaleX(${1 - Math.min(1, runner.dashCooldownMs / PHYSICS.dashCooldownMs)})` }} /></div>
        </div>
        <div className={remainingMs <= 20_000 ? 'tf-stat tf-timer tf-urgent' : 'tf-stat tf-timer'}>
          <span>Time left</span>
          <strong>{timer(remainingMs)}</strong>
        </div>
      </div>

      <div className="tf-course">
        <GameCanvas round={round} sound={audio} />
        {dashBreak && <span className="tf-break-notice" role="status">{dashBreak}</span>}
        {phase === PHASE.COUNTDOWN && (
          <div className="tf-overlay" aria-live="polite">
            <span>{round.number === 2 ? 'Roles switched' : 'Get ready'}</span>
            <b>{Math.ceil(round.countdownMs / 1000)}</b>
          </div>
        )}
        {!connected && <div className="tf-overlay" role="status">Connection lost</div>}
      </div>

      <div className="tf-progress">
        <span>Course progress</span>
        <div className="tf-progress-track" role="progressbar" aria-label="Course progress" aria-valuenow={progress}>
          <span style={{ transform: `scaleX(${runner.progress})` }} />
        </div>
        <strong>{progress}%</strong>
      </div>

      <footer className="tf-controls" aria-label="Keyboard controls">
        <span><kbd>A</kbd> <kbd>D</kbd> <kbd>←</kbd> <kbd>→</kbd> Move</span>
        <span><kbd>W</kbd> <kbd>Space</kbd> Jump</span>
        <span><kbd>Shift</kbd> Dash through a spike to launch</span>
      </footer>
    </section>
  )
}
