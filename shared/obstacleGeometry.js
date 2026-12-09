export const FALL_CYCLE_MS = 2600

export function obstacleBounds(type, slot, age = 0) {
  let frame
  switch (type) {
    case 'spikes': frame = [0, 70, 64, 26]; break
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
