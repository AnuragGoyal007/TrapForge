import { OBSTACLES } from '../../../shared/constants.js'
import { MAP } from '../../../shared/map.js'

export function drawTerrain(ctx) {
  const { width, height, grid, platforms, protectedAreas } = MAP
  const sky = ctx.createLinearGradient(0, 0, 0, height)
  sky.addColorStop(0, '#110e22')
  sky.addColorStop(1, '#1e1a36')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, width, height)

  ctx.beginPath()
  for (let x = 0; x <= width; x += grid) { ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, height) }
  for (let y = 0; y <= height; y += grid) { ctx.moveTo(0, y + 0.5); ctx.lineTo(width, y + 0.5) }
  ctx.strokeStyle = '#b58df41a'
  ctx.stroke()

  for (const area of protectedAreas) {
    ctx.fillStyle = '#42ddf615'
    ctx.fillRect(area.x, area.y, area.w, area.h)
    ctx.strokeStyle = '#6bdce63d'
    ctx.strokeRect(area.x + 0.5, area.y + 0.5, area.w - 1, area.h - 1)
  }

  for (const { x, y, w, h } of platforms) {
    ctx.fillStyle = '#30294b'
    ctx.fillRect(x, y, w, h)
    ctx.fillStyle = '#75649f'
    ctx.fillRect(x, y, w, 3)
    ctx.fillStyle = '#211c37'
    ctx.fillRect(x, y + 9, w, h - 9)
    for (let rivet = x + 12; rivet < x + w; rivet += grid) {
      ctx.fillStyle = '#584970'
      ctx.fillRect(rivet, y + 12, 5, 3)
    }
  }

  ctx.textAlign = 'center'
  ctx.font = '700 15px monospace'
  for (const [x, name] of [[MAP.startX, 'SPAWN'], ...MAP.checkpoints.map((x, i) => [x, `CP ${i + 1}`]), [MAP.finishX, 'FINISH']]) {
    ctx.fillStyle = '#8bdbe8'
    ctx.fillText(name, x, 308)
    ctx.fillStyle = '#5ef2e3'
    ctx.fillRect(x - 1, 326, 2, 154)
    ctx.fillRect(x, 326, 20, 11)
  }
}

function drawObstacle(ctx, obstacle, elapsedMs) {
  const { type, bounds: { x, y, w, h }, hazard } = obstacle
  ctx.save()
  ctx.translate(x, y)
  ctx.fillStyle = OBSTACLES[type].color
  ctx.strokeStyle = ctx.fillStyle
  ctx.lineWidth = 2

  switch (type) {
    case 'spikes':
      ctx.beginPath()
      for (let i = 0; i < 4; i++) {
        ctx.moveTo(i * w / 4, h)
        ctx.lineTo((i + 0.5) * w / 4, 0)
        ctx.lineTo((i + 1) * w / 4, h)
      }
      ctx.fill()
      break
    case 'laser':
      ctx.globalAlpha = hazard ? 1 : 0.35
      ctx.fillRect(0, 0, w, 8)
      ctx.fillRect(0, h - 8, w, 8)
      ctx.fillRect(w / 2 - 3, 8, 6, h - 16)
      break
    case 'saw':
      ctx.translate(w / 2, h / 2)
      ctx.rotate(elapsedMs / 200)
      ctx.beginPath()
      for (let i = 0; i < 24; i++) {
        const angle = i * Math.PI / 12
        const radius = i % 2 ? w * 0.37 : w / 2
        ctx.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius)
      }
      ctx.fill()
      ctx.fillStyle = '#21162c'
      ctx.fillRect(-5, -5, 10, 10)
      break
    case 'slowZone':
    case 'gravityZone':
      ctx.globalAlpha = 0.25
      ctx.fillRect(0, 0, w, h)
      ctx.globalAlpha = 1
      ctx.strokeRect(1, 1, w - 2, h - 2)
      for (let i = 14; i < h - 4; i += 20) {
        const direction = type === 'gravityZone' ? 4 : -4
        ctx.beginPath()
        ctx.moveTo(w / 2 - 9, i + direction)
        ctx.lineTo(w / 2, i - direction)
        ctx.lineTo(w / 2 + 9, i + direction)
        ctx.stroke()
      }
      break
    case 'fakePlatform':
      ctx.setLineDash([8, 4])
      ctx.strokeRect(1, 1, w - 2, h - 2)
      break
    default:
      ctx.fillRect(0, 0, w, h)
      ctx.fillStyle = type === 'fallingBlock' ? '#542737' : '#135975'
      ctx.fillRect(4, 4, w - 8, h - 8)
  }
  ctx.restore()
}

export function drawRound(ctx, round) {
  ctx.clearRect(0, 0, MAP.width, MAP.height)
  const collected = new Set(round.collectedCoinIds)
  for (const { id, x, y } of MAP.coins) {
    if (collected.has(id)) continue
    ctx.fillStyle = '#f6be6a'
    ctx.beginPath()
    ctx.moveTo(x, y - 10)
    ctx.lineTo(x + 6, y)
    ctx.lineTo(x, y + 10)
    ctx.lineTo(x - 6, y)
    ctx.fill()
  }
  for (const obstacle of round.obstacles) {
    if (obstacle.active && !obstacle.broken) drawObstacle(ctx, obstacle, round.elapsedMs)
  }

  const { x, y, w, h, facing, invulnerableMs } = round.runner
  ctx.fillStyle = invulnerableMs > 0 ? '#a4bcff' : '#77f8ec'
  ctx.fillRect(x + 4, y, w - 8, 15)
  ctx.fillRect(x, y + 16, w, h - 24)
  ctx.fillRect(x + 3, y + h - 8, 9, 8)
  ctx.fillRect(x + w - 12, y + h - 8, 9, 8)
  ctx.fillStyle = '#162c42'
  ctx.fillRect(x + (facing > 0 ? w - 14 : 4), y + 5, 10, 4)
  ctx.fillStyle = '#9cfff4'
  ctx.beginPath()
  ctx.moveTo(x + w / 2 - 8, y - 15)
  ctx.lineTo(x + w / 2 + 8, y - 15)
  ctx.lineTo(x + w / 2, y - 6)
  ctx.fill()
}
