import {
  COUNTDOWN_MS, ENERGY_REGEN_PER_SECOND, MAX_ENERGY, OBSTACLES, PHASE, PHYSICS,
  REFUND_FRACTION, ROLE, ROUND_MS, STEP_MS, TICK_RATE,
} from '../../../shared/constants.js'
import { EMPTY_INPUT } from '../../../shared/contracts.js'
import { MAP } from '../../../shared/map.js'
import { makeRunner, stepRunner } from '../physics/runner.js'
import { canRelocate, obstacleState, placedObstacle, placementError } from './obstacles.js'

export function addActivity(room, kind, message) {
  room.activity.push({ id: ++room.activityId, kind, message })
  if (room.activity.length > 14) room.activity.shift()
}

export function startRound(room) {
  const runner = [...room.players.values()].find(player => player.role === ROLE.RUNNER)
  const architect = [...room.players.values()].find(player => player.role === ROLE.ARCHITECT)
  const openingSpike = placedObstacle('opening-spike', 'spikes', MAP.openingSpikeSlot, 0, true)
  room.round = {
    number: room.results.length + 1,
    runnerId: runner.id,
    architectId: architect.id,
    ticks: 0,
    countdownTicks: Math.round(COUNTDOWN_MS / STEP_MS),
    runner: makeRunner(),
    energyUnits: MAX_ENERGY * TICK_RATE,
    obstacles: new Map([[openingSpike.id, openingSpike]]),
    obstacleId: 0,
    dashBreak: null,
    trapHits: 0,
    collectedCoins: new Set(),
    input: EMPTY_INPUT,
    pendingPress: { jump: false, dash: false },
    lastInputMs: -Infinity,
  }
  room.phase = PHASE.COUNTDOWN
  addActivity(room, 'round', `Round ${room.round.number} · ${runner.name} is running.`)
}

export function inputForRound(round, input) {
  round.pendingPress.jump ||= input.jump && !round.input.jump
  round.pendingPress.dash ||= input.dash && !round.input.dash
  round.input = input
  round.lastInputMs = round.ticks * STEP_MS
}

export function place(room, payload) {
  const { round } = room
  const { type, slotId } = payload ?? {}
  const error = placementError(round, type, slotId)
  if (error) return { error }
  const id = `trap-${++round.obstacleId}`
  const obstacle = placedObstacle(id, type, slotId, round.ticks * STEP_MS)
  round.obstacles.set(id, obstacle)
  round.energyUnits -= OBSTACLES[type].cost * TICK_RATE
  addActivity(room, 'placed', `${OBSTACLES[type].label} placed at ${slotId}.`)
  return { id }
}

export function relocate(room, payload) {
  const { round } = room
  const { id, slotId } = payload ?? {}
  const obstacle = round.obstacles.get(id)
  if (!canRelocate(obstacle)) return { error: 'This trap cannot be relocated.' }
  if (slotId === obstacle.slotId) return { error: 'Choose a different bay.' }
  const error = placementError(round, obstacle.type, slotId, obstacle)
  if (error) return { error }

  obstacle.slotId = slotId
  obstacle.relocated = true
  if (round.runner.supportId === id) round.runner.supportId = null
  addActivity(room, 'relocated', `${OBSTACLES[obstacle.type].label} relocated to ${slotId}.`)
  return { id, slotId }
}

export function remove(room, payload) {
  const { round } = room
  const obstacle = round.obstacles.get(payload?.id)
  if (!obstacle) return { error: 'This obstacle is no longer on the map.' }
  if (obstacle.fixed || obstacle.type === 'launchPad') return { error: 'This obstacle cannot be removed.' }
  if (round.ticks * STEP_MS < obstacle.removableAtMs) {
    return { error: 'Wait for the minimum obstacle lifetime before removing it.' }
  }
  round.obstacles.delete(obstacle.id)
  const refund = OBSTACLES[obstacle.type].cost * REFUND_FRACTION * TICK_RATE
  const credited = Math.min(refund, MAX_ENERGY * TICK_RATE - round.energyUnits)
  round.energyUnits += credited
  addActivity(room, 'removed', `${OBSTACLES[obstacle.type].label} removed.`)
  return { refund: Math.round(credited / TICK_RATE * 100) / 100 }
}

export function matchWinner(results) {
  const [first, second] = results
  if (first.finished !== second.finished) return (first.finished ? first : second).runnerId
  if (first.finished && first.elapsedMs !== second.elapsedMs) {
    return (first.elapsedMs < second.elapsedMs ? first : second).runnerId
  }
  if (!first.finished && first.maxProgressPx !== second.maxProgressPx) {
    return (first.maxProgressPx > second.maxProgressPx ? first : second).runnerId
  }
  if (first.remainingLives !== second.remainingLives) {
    return (first.remainingLives > second.remainingLives ? first : second).runnerId
  }
  return null
}

function endRound(room, reason) {
  const { round } = room
  const finished = reason === 'finish'
  const result = {
    roundNumber: round.number,
    runnerId: round.runnerId,
    architectId: round.architectId,
    runnerName: room.players.get(round.runnerId).name,
    winnerId: finished ? round.runnerId : round.architectId,
    reason,
    finished,
    elapsedMs: Math.min(ROUND_MS, Math.round(round.ticks * STEP_MS)),
    maxProgressPx: round.runner.maxProgressPx,
    remainingLives: round.runner.lives,
    coins: round.runner.coins,
    obstaclesPlaced: round.obstacleId,
    trapHits: round.trapHits,
  }
  room.results.push(result)
  for (const player of room.players.values()) player.ready = false
  if (room.results.length === 1) {
    for (const player of room.players.values()) {
      player.role = player.role === ROLE.RUNNER ? ROLE.ARCHITECT : ROLE.RUNNER
    }
    room.phase = PHASE.INTERMISSION
  } else {
    room.winnerId = matchWinner(room.results)
    room.phase = PHASE.RESULTS
  }
  addActivity(room, 'round', finished ? 'The Runner reached the finish.' : 'The Architect held the course.')
}

export function stepRound(room) {
  const { round } = room
  if (room.phase === PHASE.COUNTDOWN) {
    if (--round.countdownTicks === 0) room.phase = PHASE.PLAYING
    return true
  }
  if (room.phase !== PHASE.PLAYING) return false

  const before = round.ticks * STEP_MS
  const now = ++round.ticks * STEP_MS
  round.energyUnits = Math.min(MAX_ENERGY * TICK_RATE, round.energyUnits + ENERGY_REGEN_PER_SECOND)
  const previous = new Map()
  const obstacles = []
  for (const obstacle of round.obstacles.values()) {
    if (obstacle.type === 'movingPlatform') previous.set(obstacle.id, obstacleState(obstacle, before))
    obstacles.push(obstacleState(obstacle, now))
  }
  const input = now - round.lastInputMs <= PHYSICS.inputTimeoutMs ? round.input : EMPTY_INPUT
  const previousDashBreak = round.dashBreak
  const events = stepRunner(round, input, now, obstacles, previous, round.pendingPress)
  round.pendingPress.jump = false
  round.pendingPress.dash = false
  if (round.dashBreak !== previousDashBreak) {
    if (round.dashBreak.stage === 'converted') addActivity(room, 'dashBreak', 'Dash Break · Spike Trap converted into a launch pad.')
    else addActivity(room, 'dashBreak', 'Launch pad used. The Runner is airborne.')
  }
  if (events.damage) {
    if (!events.fell) round.trapHits++
    addActivity(room, 'damage', events.fell ? 'The Runner fell.' : 'The Runner took damage.')
  }
  if (events.checkpoint) addActivity(room, 'checkpoint', `Checkpoint ${round.runner.checkpoint} reached.`)
  if (events.coins) addActivity(room, 'coin', 'The Runner collected a coin.')
  if (events.finished && now <= ROUND_MS) endRound(room, 'finish')
  else if (round.runner.lives === 0) endRound(room, 'lives')
  else if (now >= ROUND_MS) endRound(room, 'time')
  return true
}

/** @returns {import('../../../shared/contracts.js').RoundSnapshot|null} */
export function roundSnapshot(round) {
  if (!round) return null
  const now = round.ticks * STEP_MS
  const {
    x, y, w, h, vx, vy, facing, grounded, lives, coins, maxProgressPx, checkpoint,
    invulnerableUntilMs, dashReadyAtMs, damageNumber, jumpNumber, dashNumber, dashBreakAvailable,
  } = round.runner

  return {
    number: round.number,
    tick: round.ticks,
    runnerId: round.runnerId,
    architectId: round.architectId,
    countdownMs: Math.ceil(round.countdownTicks * STEP_MS),
    elapsedMs: Math.round(now),
    remainingMs: Math.max(0, Math.ceil(ROUND_MS - now)),
    energy: Math.round(round.energyUnits / TICK_RATE * 100) / 100,
    dashBreak: round.dashBreak,
    runner: {
      x, y, w, h, vx, vy, facing, grounded, lives, coins, maxProgressPx, checkpoint,
      invulnerableMs: Math.max(0, Math.ceil(invulnerableUntilMs - now)),
      dashCooldownMs: Math.max(0, Math.ceil(dashReadyAtMs - now)),
      damageNumber, jumpNumber, dashNumber, dashBreakAvailable,
      progress: Math.min(1, Math.max(0, (x - MAP.startX) / (MAP.finishX - MAP.startX))),
    },
    obstacles: Array.from(round.obstacles.values(), obstacle => obstacleState(obstacle, now)),
    collectedCoinIds: [...round.collectedCoins],
  }
}
