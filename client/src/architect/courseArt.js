import { drawObstacle } from '../assets/obstacles/art.js'
import { drawDashBreak, drawLaunchCatwalk, drawNoBuildBuffer } from '../components/courseEffects.js'
import { MAP } from '../../../shared/map.js'

export function drawTerrain(ctx) {
  const { width, height, grid, platforms, protectedAreas } = MAP
  const sky = ctx.createLinearGradient(0, 0, 0, height)
  sky.addColorStop(0, '#101827')
  sky.addColorStop(1, '#20243b')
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
  drawLaunchCatwalk(ctx)
}

export function drawRound(ctx, round, reducedMotion) {
  ctx.clearRect(0, 0, MAP.width, MAP.height)
  drawNoBuildBuffer(ctx, round.runner)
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
    drawObstacle(ctx, obstacle, round.elapsedMs, reducedMotion)
  }
  drawDashBreak(ctx, round)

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
