import { OBSTACLES, REMOVE_AFTER_MS, TICK_RATE } from '../../../shared/constants.js'
import { MAP } from '../../../shared/map.js'
import { FALL_CYCLE_MS, buildBuffer, obstacleBounds, obstacleEnvelope } from '../../../shared/obstacleGeometry.js'
import { overlap } from '../physics/geometry.js'

const byId = new Map(MAP.slots.map(slot => [slot.id, slot]))

export function placedObstacle(id, type, slotId, elapsedMs, fixed = false) {
  return {
    id, type, slotId,
    placedAtMs: elapsedMs,
    activatesAtMs: elapsedMs,
    removableAtMs: elapsedMs + REMOVE_AFTER_MS,
    breakAtMs: null,
    relocated: false,
    fixed,
  }
}

export function placementError(round, type, slotId, moving = null) {
  if (typeof type !== 'string' || !Object.hasOwn(OBSTACLES, type)) return 'Choose a valid obstacle.'
  const slot = byId.get(slotId)
  if (!slot || slot.x < 0 || slot.y < 0 || slot.x + slot.w > MAP.width || slot.y + slot.h > MAP.height) {
    return 'Choose a marked construction slot.'
  }
  const envelope = obstacleEnvelope(type, slot)
  if (MAP.protectedAreas.some(area => overlap(envelope, area)) ||
      MAP.platforms.some(platform => overlap(envelope, platform))) return 'This area is protected.'
  if (MAP.routeClearance.some(area => overlap(envelope, area))) return 'Keep the traversable route open.'
  if ([...round.obstacles.values()].some(obstacle => obstacle.slotId === slotId)) return 'This slot is occupied.'
  if (overlap(buildBuffer(round.runner), envelope)) return 'This trap overlaps the Runner’s no-build buffer.'
  if (!moving && round.energyUnits < OBSTACLES[type].cost * TICK_RATE) return 'You need more construction energy.'
  return null
}

export function canRelocate(obstacle) {
  return obstacle && !obstacle.fixed && !obstacle.relocated && obstacle.type !== 'launchPad'
}

export function obstacleState(obstacle, elapsedMs) {
  const { id, type, slotId, placedAtMs, activatesAtMs, removableAtMs, breakAtMs, fixed, relocated } = obstacle
  const slot = byId.get(slotId)
  const age = Math.max(0, elapsedMs - activatesAtMs)
  const active = elapsedMs >= activatesAtMs
  const broken = breakAtMs !== null && elapsedMs >= breakAtMs
  const fall = age % FALL_CYCLE_MS
  const laserLive = age % 2200 < 1600
  const blockDanger = fall >= 650 && fall < 1600
  return {
    id, type, slotId, placedAtMs, activatesAtMs, removableAtMs, active, broken, fixed, relocated,
    bounds: obstacleBounds(type, slot, age),
    solid: active && (type === 'movingPlatform' || (type === 'fakePlatform' && !broken)),
    hazard: active && (type === 'spikes' || type === 'saw' ||
      (type === 'laser' && laserLive) || (type === 'fallingBlock' && blockDanger)),
    effect: active && ['slowZone', 'gravityZone'].includes(type) ? type : null,
  }
}
