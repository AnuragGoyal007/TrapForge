import { MAP } from '../../../shared/map.js'
import { buildBuffer } from '../../../shared/obstacleGeometry.js'

export function drawNoBuildBuffer(ctx, runner) {
  const { x, y, w, h } = buildBuffer(runner)
  ctx.save()
  ctx.fillStyle = '#50c5de10'
  ctx.fillRect(x, y, w, h)
  ctx.strokeStyle = '#72d5e99c'
  ctx.setLineDash([6, 5])
  ctx.strokeRect(x, y, w, h)
  ctx.restore()
}

export function drawLaunchCatwalk(ctx) {
  const { x, y, w } = MAP.launchCatwalk
  ctx.save()
  ctx.fillStyle = '#6ddcc7'
  ctx.fillRect(x, y, w, 3)
  ctx.font = 'bold 12px monospace'
  ctx.textAlign = 'center'
  ctx.fillText('UPPER CATWALK', x + w / 2, y - 8)
  ctx.restore()
}

export function dashBreakCaption(round) {
  const event = round.dashBreak
  if (event && round.elapsedMs - event.atMs < 1300) {
    return event.stage === 'converted' ? 'Dash Break · Spike converted' : 'Dash Break · Launch pad used'
  }
  return ''
}

export function drawDashBreak(ctx, round) {
  const event = round.dashBreak
  const age = event ? Math.max(0, round.elapsedMs - event.atMs) : Infinity
  if (age >= 950) return

  const { x, y, w, h } = event.bounds
  ctx.save()
  ctx.strokeStyle = '#85ffe2'
  ctx.fillStyle = '#b7fff0'
  ctx.lineWidth = 2
  ctx.globalAlpha = 1 - age / 950
  ctx.strokeRect(x, y, w, h)
  for (const dx of [0, 10, 20]) {
    ctx.fillRect(x + w / 2 - 12 + dx, y - 9 - dx * 0.35, 4, 4)
  }
  if (event.stage === 'launched') {
    ctx.setLineDash([7, 6])
    ctx.beginPath()
    ctx.moveTo(x + w / 2, y)
    ctx.lineTo(round.runner.x + round.runner.w / 2, round.runner.y + round.runner.h)
    ctx.stroke()
  }
  ctx.restore()
}
