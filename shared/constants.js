export const ROLE = Object.freeze({ ARCHITECT: 'architect', RUNNER: 'runner' })
export const PHASE = Object.freeze({
  LOBBY: 'lobby',
  COUNTDOWN: 'countdown',
  PLAYING: 'playing',
  INTERMISSION: 'intermission',
  RESULTS: 'results',
})

export const TICK_RATE = 60
export const DEFAULT_SERVER_PORT = 3000
export const STEP_MS = 1000 / TICK_RATE
export const SNAPSHOT_INTERVAL_TICKS = 3
export const ROUND_MS = 180_000
export const COUNTDOWN_MS = 3000
export const MAX_LIVES = 3
export const MAX_ENERGY = 100
export const ENERGY_REGEN_PER_SECOND = 2
export const NO_BUILD_BUFFER = 64
export const REMOVE_AFTER_MS = 5000
export const REFUND_FRACTION = 0.5
export const ROOM_IDLE_MS = 30 * 60 * 1000
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export const OBSTACLES = Object.freeze({
  spikes: { label: 'Spike Trap', cost: 10, color: '#ff5d65' },
  movingPlatform: { label: 'Moving Platform', cost: 15, color: '#56e6ff' },
  laser: { label: 'Laser Barrier', cost: 20, color: '#ff416d' },
  fallingBlock: { label: 'Falling Block', cost: 25, color: '#ff914a' },
  slowZone: { label: 'Slow Zone', cost: 15, color: '#e78bff' },
  saw: { label: 'Rotating Saw', cost: 30, color: '#ff785f' },
  fakePlatform: { label: 'Fake Platform', cost: 20, color: '#e1a5ff' },
  gravityZone: { label: 'Gravity Zone', cost: 35, color: '#bda0ff' },
})

export const PHYSICS = Object.freeze({
  width: 28,
  height: 42,
  maxSpeed: 264,
  acceleration: 2700,
  braking: 3100,
  gravity: 1740,
  maxFallSpeed: 1000,
  jumpSpeed: 705,
  jumpReleaseSpeed: 275,
  dashSpeed: 710,
  dashMs: 145,
  dashCooldownMs: 850,
  launchSpeed: 510,
  launchJumpSpeed: 1070,
  coyoteMs: 100,
  jumpBufferMs: 120,
  invulnerabilityMs: 1400,
  inputTimeoutMs: 900,
})
