import { useState } from 'react'
import { ROLE } from '../../../shared/constants.js'
import { CLIENT_EVENT } from '../../../shared/events.js'
import { Icon, Notice, RoleTag } from '../components/Arcade.jsx'
import { ROLE_COPY } from './Landing.jsx'

export default function Lobby({ state, me, opponent, send, error, pending }) {
  const [copyStatus, setCopyStatus] = useState('')
  const busy = Boolean(pending)
  const readyLabel = me.ready ? 'Cancel ready' : 'Ready up'
  const prompt = !opponent ? 'Waiting for an opponent. Share your room code to invite someone.'
    : !me.role ? 'Choose a role to ready up.'
      : me.ready ? 'Waiting for your opponent to ready up.'
        : 'The match starts when both players are ready.'

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(state.code)
      setCopyStatus('Room code copied.')
    } catch {
      const code = document.getElementById('lobby-code')
      const selection = window.getSelection()
      if (selection && code) {
        const range = document.createRange()
        range.selectNodeContents(code)
        selection.removeAllRanges()
        selection.addRange(range)
      }
      setCopyStatus('Press Ctrl+C or ⌘C to copy the selected code.')
    }
  }

  return (
    <main className="page-width lobby">
      <header className="view-heading">
        <div><p className="eyebrow"><i /> Multiplayer</p><h1>Match lobby</h1><p>{prompt}</p></div>
        <div className="room-code-card">
          <span className="micro-label">Invite code</span>
          <div><strong id="lobby-code">{state.code}</strong>
            <button className="arcade-button icon-button" type="button" aria-label="Copy room code" onClick={copyCode}><Icon name="copy" size={18} /></button>
          </div>
          <span className="copy-status" role="status">{copyStatus}</span>
        </div>
      </header>
      <div className="lobby-layout">
        <section className="arcade-panel lobby-roles">
          <div className="section-title"><Icon name="architect" size={18} /><h2>Choose your role</h2></div>
          <div className="role-grid">
            {Object.values(ROLE).map(role => {
              const taken = opponent?.role === role
              const chosen = me.role === role
              return <button className={`role-card role-choice ${role}`} type="button" key={role}
                aria-pressed={chosen} disabled={busy || taken}
                onClick={() => send(CLIENT_EVENT.SELECT_ROLE, { role })}>
                <div className="role-card-icon"><Icon name={role} size={26} /></div>
                <h3>{role === ROLE.ARCHITECT ? 'Architect' : 'Runner'}</h3>
                <p>{ROLE_COPY[role]}</p><small>{chosen ? 'Selected' : taken ? 'Chosen by opponent' : 'Available'}</small>
              </button>
            })}
          </div>
        </section>
        <section className="arcade-panel lobby-players">
          <div className="section-title"><Icon name="pulse" size={18} /><h2>Players</h2><span>{state.players.length} / 2</span></div>
          <ul className="player-list">
            {state.players.map(player => <li key={player.id}>
              <div className="player-avatar" aria-hidden="true">{[...player.name][0]?.toUpperCase()}</div>
              <div><strong>{player.name}{player.id === me.id && <small> (you)</small>}</strong><RoleTag role={player.role} /></div>
              <span className={`ready-state ${player.ready ? 'ready' : ''}`}>{player.ready ? 'Ready' : 'Not ready'}</span>
            </li>)}
            {!opponent && <li className="empty-player"><div className="player-avatar" aria-hidden="true">+</div>Waiting for opponent</li>}
          </ul>
          <button className="arcade-button primary wide" type="button" disabled={busy || !me.role}
            onClick={() => send(CLIENT_EVENT.SET_READY, { ready: !me.ready })}>{readyLabel}<Icon name="arrow" size={18} /></button>
        </section>
      </div>
      <Notice message={error} />
    </main>
  )
}
