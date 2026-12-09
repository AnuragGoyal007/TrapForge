import { drawObstacle } from '../assets/obstacles/art.js'
import { drawDashBreak, drawLaunchCatwalk, drawNoBuildBuffer } from '../components/courseEffects.js'
import { MAP } from '../../../shared/map.js'

export const VIEW_WIDTH = 1152
export const VIEW_HEIGHT = MAP.height

function rect(ctx, x, y, w, h, color) {
  ctx.fillStyle = color
  ctx.fillRect(Math.round(x), Math.round(y), w, h)
}

export function createBackdrop(ctx) {
  const gradient = ctx.createLinearGradient(0, 0, 0, VIEW_HEIGHT)
  gradient.addColorStop(0, '#090d1b')
  gradient.addColorStop(0.58, '#122640')
  gradient.addColorStop(1, '#07131f')
  return gradient
}

function backdrop(ctx, camera, gradient) {
  rect(ctx, 0, 0, VIEW_WIDTH, VIEW_HEIGHT, gradient)
  for (let i = 0; i < 1 + VIEW_WIDTH / 71; i++) {
    const x = i * 71 - (camera * 0.06) % 71
    const y = 27 + (i * 131) % 145
    rect(ctx, x, y, i % 4 === 0 ? 3 : 2, 2, i % 3 === 0 ? '#4d8d9b' : '#354963')
  }
  for (const layer of [
    { scale: 0.12, pitch: 77, bottom: 429, top: 246, fill: '#172945', line: '#2b4564' },
    { scale: 0.28, pitch: 99, bottom: 483, top: 325, fill: '#0d1c31', line: '#20374d' },
  ]) {
    const shifted = camera * layer.scale
    const first = Math.floor(shifted / layer.pitch)
    for (let i = first; i <= first + 1 + VIEW_WIDTH / layer.pitch; i++) {
      const x = i * layer.pitch - shifted
      const y = layer.top + (i * 67) % 115
      const w = layer.pitch - 14 - (i * 11) % 22
      rect(ctx, x, y, w, layer.bottom - y, layer.fill)
      rect(ctx, x + 8, y - 12, 24, 12, layer.fill)
      rect(ctx, x + 5, y + 4, w - 10, 2, layer.line)
      for (let row = y + 14; row < layer.bottom - 10; row += 17) {
        for (let col = 9; col < w - 8; col += 13) {
          if ((row + i + col) % 5 < 2) rect(ctx, x + col, row, 4, 2, layer.line)
        }
      }
    }
  }
  for (let y = 160; y < MAP.height; y += 32) rect(ctx, 0, y, VIEW_WIDTH, 1, '#4f9abb13')
  for (let x = -(camera % 32); x < VIEW_WIDTH; x += 32) rect(ctx, x, 160, 1, MAP.height - 160, '#4f9abb13')
}

function drawPlatform(ctx, { x, y, w, h }) {
  rect(ctx, x, y, w, h, '#112436')
  rect(ctx, x, y, w, 4, '#68b7c4')
  rect(ctx, x, y + 4, w, 5, '#284655')
  rect(ctx, x, y + h - 4, w, 4, '#0b1729')
  for (let i = 10; i < w - 12; i += 32) {
    rect(ctx, x + i, y + 10, 11, 2, '#263f51')
    if (h > 30) {
      rect(ctx, x + i, y + 30, 1, h - 38, '#1e344b')
      rect(ctx, x + i, y + 41, 14, 4, '#20324b')
    }
  }
}

function drawGate(ctx, x, finish, reached) {
  const color = finish ? '#ffcc71' : reached ? '#69ffc6' : '#5d8ea1'
  rect(ctx, x - 23, 378, 54, 102, '#0b172acc')
  rect(ctx, x - 23, 378, 4, 102, color)
  rect(ctx, x + 27, 378, 4, 102, color)
  rect(ctx, x - 19, 378, 46, 4, color)
  if (finish) {
    rect(ctx, x - 30, 370, 68, 8, '#523842')
    rect(ctx, x - 21, 419, 52, 60, '#29e1c63d')
    rect(ctx, x - 30, 476, 68, 4, '#84fff0')
    for (let i = 0; i < 5; i++) {
      rect(ctx, x - 16, 426 + 10 * i, 40, 1, '#65ffdf76')
    }
    for (let i = 0; i < 8; i++) {
      for (let j = 0; j < 4; j++) {
        if ((i + j) % 2) rect(ctx, x - 16 + i * 5, 392 + j * 5, 5, 5, color)
      }
    }
  } else {
    rect(ctx, x - 3, 399, 14, 3, color)
    rect(ctx, x + 2, 394, 4, 14, color)
    rect(ctx, x - 18, 474, 45, 2, color)
  }
}

function drawCoin(ctx, coin, clock) {
  const width = 8 + Math.abs(Math.cos((clock + coin.x) / 220)) * 10
  rect(ctx, coin.x - width / 2, coin.y - 6, width, 12, '#d58525')
  rect(ctx, coin.x - width / 2 + 3, coin.y - 9, width - 6, 18, '#ffb752')
  rect(ctx, coin.x - 1, coin.y - 5, 2, 10, '#ffe5a1')
}

function drawRunner(ctx, r, phaseClock) {
  const { x, y, w, h } = r
  ctx.save()
  ctx.translate(Math.round(x + w / 2), Math.round(y))
  ctx.scale(r.facing, 1)
  if (r.invulnerableMs > 0 && Math.floor(phaseClock / 120) % 2) ctx.globalAlpha = 0.78
  const stride = r.grounded && Math.abs(r.vx) > 20 ? Math.round(Math.sin(phaseClock / 56) * 3) : 0
  const lift = r.grounded ? 0 : 3
  rect(ctx, -9, 0, 18, 4, '#a4fff2')
  rect(ctx, -13, 4, 26, 15, '#47e8e3')
  rect(ctx, -10, 17, 20, 4, '#207e99')
  rect(ctx, -2, 7, 15, 7, '#10243a')
  rect(ctx, 4, 8, 7, 3, '#d9ffff')
  rect(ctx, -10, 22, 19, 11, '#299fb3')
  rect(ctx, -14, 22, 4, 9, '#78f1de')
  rect(ctx, 5, 23, 7, 5, '#b7fff2')
  rect(ctx, -9 + stride, 32 - lift, 7, h - 32, '#357991')
  rect(ctx, 3 - stride, 32 - lift, 7, h - 32, '#3af2d5')
  rect(ctx, -9 + stride, h - 3 - lift, 10, 3, '#adfff3')
  rect(ctx, 3 - stride, h - 3 - lift, 10, 3, '#adfff3')
  ctx.restore()
}

export function drawScene(ctx, gradient, frame) {
  const { round, runner, camera, clock, particles, reduced, damageFeedback } = frame
  const animatedClock = reduced ? 0 : clock
  backdrop(ctx, camera, gradient)
  ctx.save()
  ctx.translate(-Math.round(camera), 0)
  const visible = (x, w = 0) => x + w >= camera - 28 && x <= camera + VIEW_WIDTH + 28
  rect(ctx, 0, 560, MAP.width, 16, '#101a2e')
  for (const platform of MAP.platforms) if (visible(platform.x, platform.w)) drawPlatform(ctx, platform)
  if (visible(MAP.launchCatwalk.x, MAP.launchCatwalk.w)) drawLaunchCatwalk(ctx)
  drawNoBuildBuffer(ctx, round.runner)
  const collected = new Set(round.collectedCoinIds)
  for (const coin of MAP.coins) if (visible(coin.x) && !collected.has(coin.id)) drawCoin(ctx, coin, animatedClock)
  MAP.checkpoints.forEach((x, i) => {
    if (visible(x)) drawGate(ctx, x, false, runner.checkpoint > i)
  })
  if (visible(MAP.finishX)) drawGate(ctx, MAP.finishX, true, false)
  for (const obstacle of round.obstacles) {
    const { x, y, w } = obstacle.bounds
    if (!visible(x, w)) continue
    drawObstacle(ctx, obstacle, clock, reduced)
    if (obstacle.fixed && obstacle.type === 'spikes' && runner.dashBreakAvailable) {
      ctx.save()
      ctx.textAlign = 'center'
      ctx.font = 'bold 12px monospace'
      ctx.fillStyle = '#a1fae3'
      ctx.fillText('SHIFT · DASH BREAK', x + w / 2, y - 18)
      ctx.restore()
    }
  }
  drawDashBreak(ctx, round)
  for (const particle of particles) {
    ctx.globalAlpha = particle.life / particle.maxLife
    rect(ctx, particle.x, particle.y, particle.size, particle.size, particle.color)
  }
  ctx.globalAlpha = 1
  drawRunner(ctx, runner, animatedClock)
  ctx.restore()
  if (damageFeedback) {
    ctx.save()
    ctx.globalAlpha = damageFeedback * 0.7
    ctx.strokeStyle = '#ff756d'
    ctx.lineWidth = 7
    ctx.strokeRect(3, 3, VIEW_WIDTH - 6, VIEW_HEIGHT - 6)
    ctx.restore()
  }
}
