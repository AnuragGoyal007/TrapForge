import { useEffect, useRef } from 'react'
import { MAP } from '../../../shared/map.js'
import { createBackdrop, drawScene, VIEW_HEIGHT, VIEW_WIDTH } from './drawScene.js'

const cameraFor = x => Math.max(0, Math.min(MAP.width - VIEW_WIDTH, x - VIEW_WIDTH * 0.36))
const bursts = {
  jump: ['#55e4d6', 8],
  land: ['#9dd6e6', 7],
  dash: ['#75eeff', 14],
  damage: ['#ff7d71', 20],
  place: ['#ffc653', 8],
  launch: ['#92ffe3', 18],
}

function burst(particles, type, x, y) {
  const [color, count] = bursts[type]
  for (let i = 0; i < count; i++) {
    const angle = i * Math.PI * 2 / count
    const velocity = 35 + Math.random() * 110
    const life = 0.22 + Math.random() * 0.34
    particles.push({
      x, y, color, life, maxLife: life, size: 2 + Math.floor(Math.random() * 4),
      vx: Math.cos(angle) * velocity,
      vy: type === 'land' ? -Math.abs(Math.sin(angle)) * velocity * 0.45 : Math.sin(angle) * velocity - 24,
    })
  }
}

export default function GameCanvas({ round, sound }) {
  const canvas = useRef(null)
  const latest = useRef(round)
  useEffect(() => { latest.current = round }, [round])

  useEffect(() => {
    const ctx = canvas.current.getContext('2d')
    if (!ctx) return
    const gradient = createBackdrop(ctx)
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let last = latest.current
    let shown = { ...last.runner }
    let camera = cameraFor(shown.x)
    let particles = []
    let impactAt = -Infinity
    let previousTime = performance.now()
    let frameId

    function animate(time) {
      const current = latest.current
      const target = current.runner
      const dt = Math.min(0.05, (time - previousTime) / 1000)
      previousTime = time
      const reduced = motion.matches
      const roundChanged = last.number !== current.number || last.tick > current.tick
      const damaged = !roundChanged && last.runner.damageNumber !== target.damageNumber
      if (damaged) impactAt = time
      const factor = 1 - Math.exp(-29 * dt)
      shown = {
        ...target,
        x: roundChanged || damaged ? target.x : shown.x + (target.x - shown.x) * factor,
        y: roundChanged || damaged ? target.y : shown.y + (target.y - shown.y) * factor,
      }
      const destination = cameraFor(shown.x)
      camera = roundChanged || damaged ? destination : camera + (destination - camera) * (1 - Math.exp(-8 * dt))

      if (roundChanged || reduced) particles = []
      if (last !== current && !roundChanged) {
        if (!reduced && !damaged && target.grounded && !last.runner.grounded && last.runner.vy > 110) {
          burst(particles, 'land', target.x + target.w / 2, target.y + target.h)
        }
        for (const key of ['jump', 'dash', 'damage']) {
          if (last.runner[key + 'Number'] === target[key + 'Number']) continue
          sound.play(key)
          const origin = key === 'damage' ? last.runner : shown
          if (!reduced && (key !== 'damage' || Math.abs(target.x - origin.x) < VIEW_WIDTH / 2)) {
            burst(particles, key, origin.x + origin.w / 2, origin.y + origin.h * 0.7)
          }
        }
        if (last.runner.coins !== target.coins) sound.play('coin')
        if (last.countdownMs > 0 && current.countdownMs === 0) sound.play('start')
        if (current.dashBreak?.stage === 'launched' && current.dashBreak.atMs !== last.dashBreak?.atMs) {
          const { x, y, w } = current.dashBreak.bounds
          sound.play('launch')
          if (!reduced) burst(particles, 'launch', x + w / 2, y)
        }
        for (const obstacle of current.obstacles) {
          if (obstacle.fixed || last.obstacles.some(old => old.id === obstacle.id && old.slotId === obstacle.slotId)) continue
          const { x, y, w, h } = obstacle.bounds
          if (x > camera + VIEW_WIDTH || x + w < camera) continue
          sound.play('place')
          if (!reduced) burst(particles, 'place', x + w / 2, y + h / 2)
        }
      }
      for (const particle of particles) {
        particle.life -= dt
        particle.x += particle.vx * dt
        particle.y += particle.vy * dt
        particle.vy += 150 * dt
      }
      particles = particles.filter(particle => particle.life > 0)
      const damageFeedback = reduced ? 0 : Math.max(0, 1 - (time - impactAt) / 260)
      drawScene(ctx, gradient, { round: current, runner: shown, camera, clock: time, particles, reduced, damageFeedback })
      last = current
      frameId = requestAnimationFrame(animate)
    }

    frameId = requestAnimationFrame(animate)
    return () => cancelAnimationFrame(frameId)
  }, [sound])

  return <canvas ref={canvas} width={VIEW_WIDTH} height={VIEW_HEIGHT} className="tf-course-canvas" aria-label="Neon Foundry platform course" />
}
