import { ACTIVATION_MS, OBSTACLES, REMOVE_AFTER_MS, TICK_RATE } from '../../../shared/constants.js'
import { MAP } from '../../../shared/map.js'
import { FALL_CYCLE_MS, obstacleBounds } from '../../../shared/obstacleGeometry.js'
import { overlap } from '../physics/geometry.js'

const byId = new Map(MAP.slots.map(slot => [slot.id, slot]))

export function placedObstacle(id, type, slotId, elapsedMs) {
  return {
    id, type, slotId,
    placedAtMs: elapsedMs,
    activatesAtMs: elapsedMs + ACTIVATION_MS,
    removableAtMs: elapsedMs + REMOVE_AFTER_MS,
    breakAtMs: null,
    announced: false,
  }
}

export function placementError(round, type, slotId) {
  if (typeof type !== 'string' || !Object.hasOwn(OBSTACLES, type)) return 'Choose a valid obstacle.'
  const slot = byId.get(slotId)
  if (!slot || slot.x < 0 || slot.y < 0 || slot.x + slot.w > MAP.width || slot.y + slot.h > MAP.height) {
    return 'Choose a marked construction slot.'
  }
  if (MAP.protectedAreas.some(area => overlap(slot, area)) ||
      MAP.platforms.some(platform => overlap(slot, platform))) return 'This area is protected.'
  if ([...round.obstacles.values()].some(obstacle => obstacle.slotId === slotId)) return 'This slot is occupied.'
  if (overlap(slot, round.runner)) return 'The Runner is in this slot.'
  if (round.energyUnits < OBSTACLES[type].cost * TICK_RATE) return 'You need more construction energy.'
  return null
}

export function obstacleState(obstacle, elapsedMs) {
  const { id, type, slotId, placedAtMs, activatesAtMs, removableAtMs, breakAtMs } = obstacle
  const slot = byId.get(slotId)
  const age = Math.max(0, elapsedMs - activatesAtMs)
  const active = elapsedMs >= activatesAtMs
  const broken = breakAtMs !== null && elapsedMs >= breakAtMs
  const fall = age % FALL_CYCLE_MS
  const laserLive = age % 2200 < 1600
  const blockDanger = fall >= 650 && fall < 1600
  return {
    id, type, slotId, placedAtMs, activatesAtMs, removableAtMs, active, broken,
    bounds: obstacleBounds(type, slot, age),
    solid: active && (type === 'movingPlatform' || (type === 'fakePlatform' && !broken)),
    hazard: active && (type === 'spikes' || type === 'saw' ||
      (type === 'laser' && laserLive) || (type === 'fallingBlock' && blockDanger)),
    effect: active && ['slowZone', 'gravityZone'].includes(type) ? type : null,
  }
}
