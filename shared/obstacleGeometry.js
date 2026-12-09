import { NO_BUILD_BUFFER } from './constants.js'

export const FALL_CYCLE_MS = 2600

export function obstacleBounds(type, slot, age = 0) {
  let frame
  switch (type) {
    case 'spikes': frame = [0, 70, 64, 26]; break
    case 'launchPad': frame = [18, 78, 46, 18]; break
    case 'laser': frame = [23, 10, 18, 86]; break
    case 'saw': frame = [8, 27, 48, 48]; break
    case 'fakePlatform': frame = [0, 40, 64, 14]; break
    case 'movingPlatform': {
      const lift = (1 - Math.cos(age / 2400 * Math.PI * 2)) / 2
      frame = [0, 36 + lift * 44, 64, 14]
      break
    }
    case 'fallingBlock': {
      const fall = age % FALL_CYCLE_MS
      const offset = fall < 650 ? 0 :
        fall < 970 ? 62 * ((fall - 650) / 320) ** 2 :
          fall < 1600 ? 62 : 62 * (1 - (fall - 1600) / 1000)
      frame = [9, offset, 46, 32]
      break
    }
    default: frame = [0, 0, 64, 96]
  }
  const [x, y, w, h] = frame
  return { x: slot.x + x, y: slot.y + y, w, h }
}

export function obstacleEnvelope(type, slot) {
  const initial = obstacleBounds(type, slot)
  if (type === 'movingPlatform') return { ...initial, h: initial.h + 44 }
  if (type === 'fallingBlock') return { ...initial, h: initial.h + 62 }
  return initial
}

export function buildBuffer(runner) {
  return {
    x: runner.x - NO_BUILD_BUFFER,
    y: runner.y - NO_BUILD_BUFFER,
    w: runner.w + NO_BUILD_BUFFER * 2,
    h: runner.h + NO_BUILD_BUFFER * 2,
  }
}

export function overlaps(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y
}
