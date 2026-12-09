import { OBSTACLES } from '../../../../shared/constants.js'
import spikes from './spikes.svg'
import saw from './saw.svg'
import laser from './laser.svg'
import movingPlatform from './moving-platform.svg'
import fallingBlock from './falling-block.svg'
import slowZone from './slow-zone.svg'
import fakePlatform from './fake-platform.svg'
import gravityZone from './gravity-zone.svg'

export const obstacleSprites = { spikes, saw, laser, movingPlatform, fallingBlock, slowZone, fakePlatform, gravityZone }

const images = Object.fromEntries(Object.entries(obstacleSprites).map(([type, src]) => {
  const image = new Image()
  image.src = src
  return [type, image]
}))

export function drawObstacle(ctx, obstacle, elapsedMs, reducedMotion = false) {
  const { type, active, broken, hazard, bounds: { x, y, w, h } } = obstacle
  const image = images[type]
  ctx.save()
  if (hazard) {
    ctx.fillStyle = OBSTACLES[type].color + '24'
    ctx.fillRect(x, y, w, h)
  }
  if (!active || broken || (type === 'laser' && !hazard)) {
    ctx.globalAlpha = broken ? 0.2 : 0.44
  }
  if (image.complete && image.naturalWidth) {
    if (type === 'saw' && active && !reducedMotion) {
      ctx.beginPath()
      ctx.rect(x, y, w, h)
      ctx.clip()
      ctx.translate(x + w / 2, y + h / 2)
      ctx.rotate(elapsedMs / 180)
      ctx.drawImage(image, -w / 2, -h / 2, w, h)
    } else {
      ctx.drawImage(image, x, y, w, h)
    }
  } else {
    ctx.fillStyle = OBSTACLES[type].color
    ctx.fillRect(x, y, w, h)
  }
  ctx.restore()
  if (active) return

  ctx.save()
  ctx.strokeStyle = '#ffbf72'
  ctx.lineWidth = 2
  ctx.setLineDash([5, 4])
  if (!reducedMotion) ctx.lineDashOffset = -elapsedMs / 28
  ctx.strokeRect(x, y, w, h)
  ctx.fillStyle = '#ffbf72'
  ctx.fillRect(x + w / 2 - 7, y - 19, 14, 14)
  ctx.fillStyle = '#281d27'
  ctx.fillRect(x + w / 2 - 1, y - 16, 2, 5)
  ctx.fillRect(x + w / 2 - 1, y - 9, 2, 2)
  ctx.restore()
}
