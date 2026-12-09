import { EMPTY_INPUT } from '../../../shared/contracts.js'
import { MAX_LIVES, PHYSICS, STEP_MS } from '../../../shared/constants.js'
import { MAP } from '../../../shared/map.js'
import { approach, clamp, overlap } from './geometry.js'

export function makeRunner() {
  const runner = {
    w: PHYSICS.width, h: PHYSICS.height,
    lives: MAX_LIVES, coins: 0, maxProgressPx: 0, checkpoint: 0,
    invulnerableUntilMs: 0, damageNumber: 0, jumpNumber: 0, dashNumber: 0,
    dashReadyAtMs: 0,
    dashBreakAvailable: true,
  }
  resetPosition(runner, MAP.startX, 0)
  return runner
}

function resetPosition(runner, x, now) {
  Object.assign(runner, {
    x, y: MAP.respawnY, vx: 0, vy: 0, facing: 1, grounded: true, supportId: null,
    lastGroundMs: now, jumpBufferedUntilMs: -1, dashUntilMs: 0, input: EMPTY_INPUT,
    jumpCut: false,
  })
}

function hurt(runner, now, fell) {
  if (!fell && (runner.invulnerableUntilMs > now || runner.dashUntilMs > now)) return false
  runner.lives--
  runner.damageNumber++
  runner.invulnerableUntilMs = now + PHYSICS.invulnerabilityMs
  if (runner.lives > 0) {
    resetPosition(runner, MAP.checkpoints[runner.checkpoint - 1] ?? MAP.startX, now)
  }
  return true
}

function moveHorizontally(runner, dt) {
  runner.x = clamp(runner.x + runner.vx * dt, 0, MAP.width - runner.w)
  for (const rect of MAP.platforms) {
    if (!overlap(runner, rect)) continue
    if (runner.vx > 0) runner.x = rect.x - runner.w
    if (runner.vx < 0) runner.x = rect.x + rect.w
    runner.vx = 0
  }
}

function moveVertically(runner, dt, surfaces, movingSurface, now) {
  const oldTop = runner.y
  const oldBottom = oldTop + runner.h
  runner.y += runner.vy * dt
  runner.grounded = false
  runner.supportId = null

  if (runner.vy <= 0) {
    for (const rect of MAP.platforms) {
      const ceiling = rect.y + rect.h
      if (runner.vy < 0 && runner.x + runner.w > rect.x && runner.x < rect.x + rect.w &&
          oldTop >= ceiling && runner.y < ceiling && !(runner.dashUntilMs > now)) {
        runner.y = ceiling
        runner.vy = 0
      }
    }
    if (runner.y < 0) {
      runner.y = 0
      runner.vy = 0
    }
  }

  if (runner.vy < 0 || runner.dashUntilMs > now) return null
  let landing = null
  for (const surface of surfaces) {
    const rect = surface.bounds
    const previousY = surface === movingSurface ? oldBottom : surface.previousY ?? rect.y
    if (runner.x + runner.w > rect.x && runner.x < rect.x + rect.w &&
        oldBottom <= previousY + 0.01 && runner.y + runner.h >= rect.y &&
        (!landing || rect.y < landing.bounds.y)) {
      landing = surface
    }
  }
  if (landing) {
    runner.y = landing.bounds.y - runner.h
    runner.vy = 0
    runner.grounded = true
    runner.supportId = landing.id
    runner.lastGroundMs = now
  }
  return landing?.id ?? null
}

const FIXED_SURFACES = MAP.platforms.map(bounds => ({ bounds, id: null }))

function resolveDashBreak(round, obstacles, now) {
  const { runner } = round
  let convertedId
  if (runner.dashBreakAvailable && runner.dashUntilMs > now) {
    const spike = obstacles.find(item => item.type === 'spikes' && item.hazard && overlap(item.bounds, runner))
    if (spike) {
      convertedId = spike.id
      round.obstacles.get(spike.id).type = 'launchPad'
      runner.dashBreakAvailable = false
      round.dashBreak = { stage: 'converted', slotId: spike.slotId, bounds: spike.bounds, atMs: now }
    }
  }

  const pad = obstacles.find(item => item.type === 'launchPad' && overlap(item.bounds, runner))
  if (pad) {
    round.obstacles.delete(pad.id)
    runner.y = Math.min(runner.y, pad.bounds.y - runner.h)
    runner.dashUntilMs = 0
    runner.vx = runner.facing * PHYSICS.launchSpeed
    runner.vy = -PHYSICS.launchJumpSpeed
    runner.grounded = false
    runner.supportId = null
    runner.lastGroundMs = -Infinity
    runner.jumpBufferedUntilMs = -1
    runner.jumpCut = true
    round.dashBreak = { stage: 'launched', slotId: pad.slotId, bounds: pad.bounds, atMs: now }
  }
  return convertedId
}

export function stepRunner(round, input, now, obstacles, previousObstacles, pressed) {
  const { runner } = round
  const dt = STEP_MS / 1000
  const direction = Number(input.right) - Number(input.left)
  const effects = obstacles.filter(item => item.effect && overlap(item.bounds, runner))
  const slow = effects.some(item => item.effect === 'slowZone')
  const lowGravity = effects.some(item => item.effect === 'gravityZone')
  const surfaces = [...FIXED_SURFACES]
  let movingSurface = null
  for (const obstacle of obstacles) {
    if (!obstacle.solid) continue
    const previousY = previousObstacles.get(obstacle.id)?.bounds.y ?? obstacle.bounds.y
    const surface = { id: obstacle.id, bounds: obstacle.bounds, previousY }
    surfaces.push(surface)
    if (runner.supportId === surface.id) movingSurface = surface
  }

  if (movingSurface) runner.y += movingSurface.bounds.y - movingSurface.previousY
  if (pressed.jump || (input.jump && !runner.input.jump)) runner.jumpBufferedUntilMs = now + PHYSICS.jumpBufferMs
  if ((pressed.dash || (input.dash && !runner.input.dash)) && now >= runner.dashReadyAtMs) {
    runner.dashDirection = direction || runner.facing
    runner.facing = runner.dashDirection
    runner.dashUntilMs = now + PHYSICS.dashMs
    runner.dashReadyAtMs = now + PHYSICS.dashCooldownMs
    runner.dashNumber++
  }

  if (runner.dashUntilMs > now) {
    runner.vx = runner.dashDirection * PHYSICS.dashSpeed
    runner.vy = 0
  } else {
    if (direction) runner.facing = direction
    const target = direction * PHYSICS.maxSpeed * (slow ? 0.48 : 1)
    runner.vx = approach(runner.vx, target, (direction ? PHYSICS.acceleration : PHYSICS.braking) * dt)
    if (runner.jumpBufferedUntilMs >= now && now - runner.lastGroundMs <= PHYSICS.coyoteMs) {
      runner.vy = -PHYSICS.jumpSpeed
      runner.jumpNumber++
      runner.jumpCut = false
      runner.lastGroundMs = -Infinity
      runner.jumpBufferedUntilMs = -1
    }
    if (!input.jump && !runner.jumpCut && runner.vy < -PHYSICS.jumpReleaseSpeed) {
      runner.vy = -PHYSICS.jumpReleaseSpeed
      runner.jumpCut = true
    }
    runner.vy = Math.min(runner.vy + PHYSICS.gravity * (lowGravity ? 0.55 : 1) * dt, PHYSICS.maxFallSpeed)
  }

  moveHorizontally(runner, dt)
  const landedId = moveVertically(runner, dt, surfaces, movingSurface, now)
  runner.input = input
  if (landedId && round.obstacles.get(landedId)?.type === 'fakePlatform') {
    round.obstacles.get(landedId).breakAtMs ??= now + 350
  }

  const fell = runner.y > MAP.height
  const convertedId = fell ? null : resolveDashBreak(round, obstacles, now)
  const hit = fell || obstacles.some(item => item.id !== convertedId && item.hazard && overlap(item.bounds, runner))
  const progress = clamp(runner.x - MAP.startX, 0, MAP.finishX - MAP.startX)
  if (!fell) runner.maxProgressPx = Math.max(runner.maxProgressPx, Math.floor(progress))

  if (hit && hurt(runner, now, fell)) return { damage: true, fell }

  let checkpoint = false
  const nextCheckpoint = MAP.checkpoints[runner.checkpoint]
  if (runner.x >= nextCheckpoint && runner.y + runner.h <= 480.01) {
    runner.checkpoint++
    runner.dashBreakAvailable = true
    checkpoint = true
  }

  const coinsBefore = runner.coins
  for (const coin of MAP.coins) {
    if (round.collectedCoins.has(coin.id)) continue
    if (overlap(runner, { x: coin.x - coin.radius, y: coin.y - coin.radius, w: coin.radius * 2, h: coin.radius * 2 })) {
      round.collectedCoins.add(coin.id)
      runner.coins++
    }
  }
  return { checkpoint, coins: runner.coins - coinsBefore, finished: runner.x >= MAP.finishX && runner.y + runner.h <= 480.01 }
}
