import { useState } from 'react'
import {
  ENERGY_REGEN_PER_SECOND, MAX_ENERGY, MAX_LIVES, OBSTACLES, PHASE, REFUND_FRACTION,
} from '../../../shared/constants.js'
import { CLIENT_EVENT } from '../../../shared/events.js'
import { MAP } from '../../../shared/map.js'
import { clockText, Icon, Meter, Notice } from '../components/Arcade.jsx'
import ConstructionMap from './ConstructionMap.jsx'

const descriptions = {
  spikes: 'Floor spikes punish low jumps.',
  movingPlatform: 'A solid lift cycles up and down.',
  laser: 'The beam cycles between on and off.',
  fallingBlock: 'A block drops, then rises to reset.',
  slowZone: 'Reduces the Runner’s movement speed.',
  saw: 'A spinning blade blocks the lower lane.',
  fakePlatform: 'Crumbles after the Runner lands on it.',
  gravityZone: 'Reduces gravity inside its field.',
}

const overlaps = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y
const seconds = ms => `${(Math.ceil(ms / 100) / 10).toFixed(1)}s`

function TrapLibrary({ selected, onSelect, energy, playing }) {
  return <section className="arcade-panel trap-library">
    <div className="section-title"><Icon name="architect" size={18} /><h2>Trap library</h2></div>
    <div className="trap-list">
      {Object.entries(OBSTACLES).map(([type, { label, cost, color }]) => {
        const available = energy >= cost
        return <button type="button" key={type} className="trap-card"
          aria-pressed={selected === type} onClick={() => onSelect(type)}
          style={{ '--trap-color': color }}>
          <span className="trap-icon"><Icon name={type} size={21} /></span>
          <span className="trap-details"><strong>{label}</strong><span>{descriptions[type]}</span></span>
          <span className="trap-price"><b><Icon name="bolt" size={12} />{cost}</b>
            <small className={available && playing ? 'available' : ''}>{!playing ? 'Stand by' : available ? 'Available' : 'Low energy'}</small>
          </span>
        </button>
      })}
    </div>
  </section>
}

function ObstacleList({ round, canBuild, busy, remove }) {
  const { obstacles, elapsedMs } = round
  return <section className="arcade-panel obstacle-monitor">
    <div className="section-title"><Icon name="target" size={18} /><h2>Deployed obstacles</h2><span>{obstacles.length} / {MAP.slots.length}</span></div>
    {obstacles.length === 0 ? <p className="empty-state">Place a trap to monitor its activation and removal cooldowns.</p>
      : <ul className="deployed-list">{obstacles.map(obstacle => {
        const config = OBSTACLES[obstacle.type]
        const unlock = Math.max(0, obstacle.removableAtMs - elapsedMs)
        const arm = Math.max(0, obstacle.activatesAtMs - elapsedMs)
        return <li key={obstacle.id}>
          <Icon name={obstacle.type} size={17} />
          <div><strong>{config.label}</strong><small>{obstacle.slotId.replace('bay-', 'Bay ')}</small></div>
          <span className={`obstacle-status ${obstacle.active ? '' : 'arming'}`}>
            {obstacle.broken ? 'Broken' : obstacle.active ? 'Active' : `Arms in ${seconds(arm)}`}
          </span>
          <button type="button" className="arcade-button compact remove-button" disabled={!canBuild || busy || unlock > 0}
            aria-label={unlock ? `${config.label} removal available in ${seconds(unlock)}` : `Remove ${config.label} at ${obstacle.slotId}`}
            title={`Refund up to ${config.cost * REFUND_FRACTION} energy`} onClick={() => remove(obstacle.id)}>
            <Icon name="trash" size={14} />{unlock ? seconds(unlock) : 'Remove'}
          </button>
        </li>
      })}</ul>}
  </section>
}

function Activity({ items }) {
  return <section className="arcade-panel activity">
    <div className="section-title"><Icon name="pulse" size={18} /><h2>Live activity</h2></div>
    {items.length ? <ol>{[...items].reverse().map(item => <li key={item.id} data-kind={item.kind}>
      <i />{item.message}
    </li>)}</ol> : <p className="empty-state">Round events will appear here.</p>}
  </section>
}

export default function ArchitectScreen({ state, send, pending, error }) {
  const [selected, setSelected] = useState('spikes')
  const [feedback, setFeedback] = useState('')
  const round = state.round
  const playing = state.phase === PHASE.PLAYING
  const { runner } = round
  const occupied = new Map(round.obstacles.map(obstacle => [obstacle.slotId, obstacle]))
  const active = round.obstacles.filter(obstacle => obstacle.active && !obstacle.broken).length
  const energy = Math.floor(round.energy)
  const progress = Math.floor(runner.progress * 100)
  const runnerName = state.players.find(player => player.id === round.runnerId)?.name ?? 'Runner'

  function describeSlot(slot) {
    if (!slot) return 'Traps can only be placed in marked bays.'
    if (!playing) return 'Construction opens when the countdown ends.'
    if (occupied.has(slot.id)) return 'This bay is occupied.'
    if (overlaps(slot, runner)) return 'The Runner is in this bay.'
    if (round.energy < OBSTACLES[selected].cost) return 'You need more construction energy.'
    return ''
  }

  async function place(slotId) {
    setFeedback('')
    const response = await send(CLIENT_EVENT.PLACE_OBSTACLE, { type: selected, slotId })
    if (response) setFeedback(`${OBSTACLES[selected].label} placed in ${slotId.replace('bay-', 'bay ')}.`)
  }

  async function remove(id) {
    setFeedback('')
    const response = await send(CLIENT_EVENT.REMOVE_OBSTACLE, { id })
    if (response) setFeedback(`Obstacle removed. ${response.refund} energy refunded.`)
  }

  return <main className="page-width architect-view">
    <header className="view-heading">
      <div><p className="eyebrow"><i /> Architect <span className="eyebrow-divider" /> Round {round.number} / 2</p>
        <h1>{MAP.name}</h1><p>Place traps ahead of {runnerName} to hold the course.</p></div>
      <div className="architect-timer" data-urgent={round.remainingMs <= 20_000}>
        <Icon name="clock" size={21} /><div><span className="micro-label">Time left</span><strong>{clockText(round.remainingMs)}</strong></div>
      </div>
    </header>
    <div className="architect-hud">
      <div className="hud-card"><span><Icon name="bolt" size={15} />Construction energy</span><strong>{energy}<small> / {MAX_ENERGY}</small></strong>
        <Meter label="Construction energy" value={energy} max={MAX_ENERGY} /><small>+{ENERGY_REGEN_PER_SECOND} per second</small></div>
      <div className="hud-card"><span><Icon name="heart" size={15} />Runner lives</span>
        <strong className="hud-hearts" aria-label={`${runner.lives} lives remaining`}>
          {Array.from({ length: MAX_LIVES }, (_, i) => <Icon key={i} name="heart" size={21} data-spent={i >= runner.lives} />)}
        </strong><small>{runner.lives} / {MAX_LIVES} remaining</small></div>
      <div className="hud-card"><span><Icon name="flag" size={15} />Course progress</span>
        <strong>{progress}%</strong><Meter label="Course progress" value={progress} color="cyan" /><small>Checkpoint {runner.checkpoint} / {MAP.checkpoints.length}</small></div>
      <div className="hud-card"><span><Icon name="pulse" size={15} />Runner dash</span>
        <strong className={runner.dashCooldownMs ? '' : 'dash-ready'}>{runner.dashCooldownMs ? seconds(runner.dashCooldownMs) : 'Ready'}</strong>
        <small>Ability cooldown</small></div>
      <div className="hud-card"><span><Icon name="architect" size={15} />Active obstacles</span><strong>{active}<small> / {MAP.slots.length}</small></strong>
        <small>{round.obstacles.filter(obstacle => !obstacle.active).length} arming</small></div>
    </div>
    {!playing && <div className="architect-countdown" role="status">
      <span>{round.number === 2 ? 'Roles switched. Round 2 starts in' : 'Construction starts in'}</span>
      <strong>{Math.ceil(round.countdownMs / 1000)}</strong>
    </div>}
    <div className="architect-layout">
      <div className="architect-main">
        <ConstructionMap round={round} occupied={occupied} selected={selected} busy={Boolean(pending)}
          describeSlot={describeSlot} place={place} playing={playing} />
        <Notice message={error || feedback} tone={error ? 'error' : 'success'} />
        <ObstacleList round={round} canBuild={playing} busy={Boolean(pending)} remove={remove} />
      </div>
      <aside className="architect-side">
        <TrapLibrary selected={selected} onSelect={setSelected} energy={round.energy} playing={playing} />
        <Activity items={state.activity} />
      </aside>
    </div>
  </main>
}
