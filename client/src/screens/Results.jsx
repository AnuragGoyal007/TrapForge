import { PHASE } from '../../../shared/constants.js'
import { CLIENT_EVENT } from '../../../shared/events.js'
import { Icon, Notice, RoleTag } from '../components/Arcade.jsx'

const reasons = { finish: 'Reached the finish', time: 'Time expired', lives: 'Ran out of lives' }
const time = ms => `${(ms / 1000).toFixed(2)} s`

export default function Results({ state, stats, me, opponent, send, pending, error }) {
  const final = state.phase === PHASE.RESULTS
  const latest = state.roundResults.at(-1)
  const winnerId = final ? state.winnerId : latest.winnerId
  const winner = state.players.find(player => player.id === winnerId)
  const status = final ? winner ? `${winner.name} wins the match` : 'Match drawn'
    : `${winner?.name ?? (latest.finished ? 'Runner' : 'Architect')} wins Round ${latest.roundNumber}`
  const heading = final ? 'Match results' : `Round ${latest.roundNumber} complete`

  const rows = [
    ['Runner', result => result.runnerName],
    ['Architect', result => state.players.find(player => player.id === result.architectId)?.name ?? '—'],
    ['Completion', result => reasons[result.reason]],
    ['Time taken', result => time(result.elapsedMs)],
    ['Maximum distance', result => `${Math.round(result.maxProgressPx).toLocaleString()} px`],
    ['Remaining lives', result => result.remainingLives],
    ['Obstacles placed', result => stats[result.roundNumber]?.placed.size ?? '—'],
    ['Damage dealt (trap hits)', result => stats[result.roundNumber]?.hits.size ?? '—'],
    ['Coins collected', result => result.coins],
    ['Power-ups collected', () => 'Unavailable'],
  ]

  return (
    <main className="page-width results">
      <header className="view-heading">
        <div><p className="eyebrow"><i /> {heading}</p><h1>{status}</h1></div>
        <div className="result-icon"><Icon name={winner ? 'flag' : 'target'} size={34} /></div>
      </header>
      <section className="arcade-panel result-panel" aria-label={heading}>
        <div className="result-scroll">
          <table>
            <thead><tr><th scope="col">Performance</th>{state.roundResults.map(result =>
              <th scope="col" key={result.roundNumber}>Round {result.roundNumber}</th>)}</tr></thead>
            <tbody>{rows.map(([label, value]) => <tr key={label}><th scope="row">{label}</th>
              {state.roundResults.map(result => <td key={result.roundNumber}>{value(result)}</td>)}
            </tr>)}</tbody>
          </table>
        </div>
      </section>
      <div className="results-actions">
        <div className="results-status" role="status">
          {final ? (me.rematch ? 'Waiting for your opponent to accept the rematch.'
            : opponent?.rematch ? 'Your opponent requested a rematch.' : 'Both players can vote to play again.')
            : <><span>Your Round 2 role</span><RoleTag role={me.role} />
              <span>{me.ready ? 'Waiting for your opponent.' : opponent?.ready ? 'Your opponent is ready.' : 'Ready up to start the next countdown.'}</span></>}
        </div>
        <button className="arcade-button secondary" type="button" disabled={Boolean(pending)}
          onClick={() => send(CLIENT_EVENT.LEAVE_ROOM)}>Exit room <Icon name="door" size={17} /></button>
        {final ? <button className="arcade-button primary" type="button" disabled={Boolean(pending) || me.rematch}
          onClick={() => send(CLIENT_EVENT.REMATCH)}>{me.rematch ? 'Rematch requested' : 'Request rematch'}<Icon name="arrow" size={18} /></button>
          : <button className="arcade-button primary" type="button" disabled={Boolean(pending)}
            onClick={() => send(CLIENT_EVENT.SET_READY, { ready: !me.ready })}>{me.ready ? 'Cancel ready' : 'Ready for Round 2'}<Icon name="arrow" size={18} /></button>}
      </div>
      <Notice message={error} />
    </main>
  )
}
