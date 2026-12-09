import { MAP } from '../../../shared/map.js'

export function toWorld(viewport, stage, clientX, clientY) {
  if (!viewport || !stage) return null
  const view = viewport.getBoundingClientRect()
  const left = view.left + viewport.clientLeft
  const top = view.top + viewport.clientTop
  if (clientX < left || clientX >= left + viewport.clientWidth ||
      clientY < top || clientY >= top + viewport.clientHeight) return null

  const rect = stage.getBoundingClientRect()
  return { x: (clientX - rect.left) * MAP.width / rect.width, y: (clientY - rect.top) * MAP.height / rect.height }
}

function distanceToSlot(point, slot) {
  const dx = Math.max(slot.x - point.x, 0, point.x - (slot.x + slot.w))
  const dy = Math.max(slot.y - point.y, 0, point.y - (slot.y + slot.h))
  return Math.hypot(dx, dy)
}

export function findPlacement(point, describeSlot, snap = true) {
  if (!point) return null
  const nearby = MAP.slots.map(slot => ({ slot, distance: distanceToSlot(point, slot) }))
    .filter(({ distance }) => distance <= (snap ? MAP.grid * 1.2 : 0))
    .sort((a, b) => a.distance - b.distance)
  const direct = nearby.find(({ distance }) => distance === 0)
  if (direct) return { slot: direct.slot, issue: describeSlot(direct.slot) }

  const choices = nearby.map(({ slot }) => ({ slot, issue: describeSlot(slot) }))
  return choices.find(({ issue }) => !issue) ?? choices[0] ?? {
    issue: describeSlot(null),
    grid: {
      x: Math.floor(point.x / MAP.grid) * MAP.grid,
      y: Math.floor(point.y / MAP.grid) * MAP.grid,
      w: MAP.grid,
      h: MAP.grid,
    },
  }
}
