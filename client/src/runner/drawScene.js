import { OBSTACLES } from '../../../shared/constants.js'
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
    for (let i = 0; i < 8; i++) {
      for (let j = 0; j < 4; j++) {
        if ((i + j) % 2) rect(ctx, x - 16 + i * 5, 392 + j * 5, 5, 5, color)
      }
    }
  } else {
    rect(ctx, x - 3, 399, 14, 3, color)
    rect(ctx, x + 2, 394, 4, 14, color)
  }
}

function drawCoin(ctx, coin, clock) {
  const width = 8 + Math.abs(Math.cos((clock + coin.x) / 220)) * 10
  rect(ctx, coin.x - width / 2, coin.y - 6, width, 12, '#d58525')
  rect(ctx, coin.x - width / 2 + 3, coin.y - 9, width - 6, 18, '#ffb752')
  rect(ctx, coin.x - 1, coin.y - 5, 2, 10, '#ffe5a1')
}

function drawObstacle(ctx, item, clock, reduced) {
  const { x, y, w, h } = item.bounds
  const color = OBSTACLES[item.type].color
  if (!item.active) {
    ctx.strokeStyle = '#ffb366'
    ctx.lineWidth = 2
    ctx.setLineDash([6, 5])
    ctx.lineDashOffset = reduced ? 0 : -clock / 34
    ctx.strokeRect(x, y, w, h)
    ctx.setLineDash([])
    rect(ctx, x + w / 2 - 8, y - 23, 16, 16, '#ffb366')
    rect(ctx, x + w / 2 - 1, y - 20, 2, 7, '#311822')
    rect(ctx, x + w / 2 - 1, y - 11, 2, 2, '#311822')
    return
  }
  if (item.type === 'spikes') {
    ctx.fillStyle = color
    for (let offset = 0; offset < w; offset += 16) {
      ctx.beginPath()
      ctx.moveTo(x + offset, y + h)
      ctx.lineTo(x + offset + 8, y)
      ctx.lineTo(x + offset + 16, y + h)
      ctx.fill()
    }
    rect(ctx, x, y + h - 4, w, 4, '#ffc4aa')
  } else if (item.type === 'saw') {
    ctx.save()
    ctx.translate(x + w / 2, y + h / 2)
    if (!reduced) ctx.rotate(clock / 115)
    ctx.beginPath()
    for (let i = 0; i < 24; i++) {
      const angle = i * Math.PI / 12
      const r = i % 2 ? w * 0.37 : w / 2
      ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r)
    }
    ctx.closePath()
    ctx.fillStyle = color
    ctx.fill()
    rect(ctx, -9, -9, 18, 18, '#543044')
    rect(ctx, -3, -3, 6, 6, '#ffeece')
    ctx.restore()
  } else if (item.type === 'laser') {
    rect(ctx, x + 5, y, w - 10, h, item.hazard ? color : '#633449')
    if (item.hazard) {
      rect(ctx, x - 6, y, w + 12, h, '#ff416d38')
      rect(ctx, x + w / 2 - 1, y, 2, h, '#fff1d7')
    }
    rect(ctx, x - 3, y, w + 6, 6, '#f195a0')
    rect(ctx, x - 3, y + h - 6, w + 6, 6, '#f195a0')
  } else if (item.effect) {
    rect(ctx, x, y, w, h, color + '24')
    rect(ctx, x, y, 2, h, color)
    rect(ctx, x + w - 2, y, 2, h, color)
    for (let i = 9; i < h - 5; i += 15) {
      rect(ctx, x + 10 + (i * 7) % (w - 20), y + i, 6, 2, color)
    }
  } else {
    const fill = item.broken ? '#a87ac837' : color
    rect(ctx, x, y, w, h, fill)
    rect(ctx, x + 3, y + 3, w - 6, h - 6, '#16223b')
    for (let i = 6; i < w - 7; i += 12) rect(ctx, x + i, y + h / 2 - 1, 6, 2, fill)
  }
}

function drawRunner(ctx, r, phaseClock) {
  const { x, y, w, h } = r
  ctx.save()
  ctx.translate(Math.round(x + w / 2), Math.round(y))
  ctx.scale(r.facing, 1)
  if (r.invulnerableMs > 0 && Math.floor(phaseClock / 90) % 2) ctx.globalAlpha = 0.72
  const stride = r.grounded && Math.abs(r.vx) > 20 ? Math.floor(phaseClock / 75) % 2 * 4 : 0
  rect(ctx, -9, 0, 18, 4, '#a4fff2')
  rect(ctx, -13, 4, 26, 15, '#47e8e3')
  rect(ctx, -10, 17, 20, 4, '#207e99')
  rect(ctx, -2, 7, 15, 7, '#10243a')
  rect(ctx, 4, 8, 7, 3, '#d9ffff')
  rect(ctx, -10, 22, 19, 11, '#299fb3')
  rect(ctx, -14, 22, 4, 9, '#78f1de')
  rect(ctx, 5, 23, 7, 5, '#b7fff2')
  rect(ctx, -9, 32, 7, h - 32 - stride, '#357991')
  rect(ctx, 3, 32 + stride, 7, h - 32 - stride, '#3af2d5')
  rect(ctx, -9, h - 3 - stride, 10, 3, '#adfff3')
  rect(ctx, 3, h - 3, 10, 3, '#adfff3')
  ctx.restore()
}

export function drawScene(ctx, gradient, frame) {
  const { round, runner, camera, clock, particles, reduced } = frame
  const animatedClock = reduced ? 0 : clock
  backdrop(ctx, camera, gradient)
  ctx.save()
  ctx.translate(-Math.round(camera), 0)
  const visible = (x, w = 0) => x + w >= camera - 28 && x <= camera + VIEW_WIDTH + 28
  rect(ctx, 0, 560, MAP.width, 16, '#101a2e')
  for (const platform of MAP.platforms) if (visible(platform.x, platform.w)) drawPlatform(ctx, platform)
  const collected = new Set(round.collectedCoinIds)
  for (const coin of MAP.coins) if (visible(coin.x) && !collected.has(coin.id)) drawCoin(ctx, coin, animatedClock)
  MAP.checkpoints.forEach((x, i) => {
    if (visible(x)) drawGate(ctx, x, false, runner.checkpoint > i)
  })
  if (visible(MAP.finishX)) drawGate(ctx, MAP.finishX, true, false)
  for (const obstacle of round.obstacles) {
    if (visible(obstacle.bounds.x, obstacle.bounds.w)) drawObstacle(ctx, obstacle, clock, reduced)
  }
  for (const particle of particles) {
    ctx.globalAlpha = particle.life / particle.maxLife
    rect(ctx, particle.x, particle.y, particle.size, particle.size, particle.color)
  }
  ctx.globalAlpha = 1
  drawRunner(ctx, runner, animatedClock)
  ctx.restore()
}
