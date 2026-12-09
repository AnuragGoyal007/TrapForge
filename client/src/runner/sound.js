const tones = {
  jump: [[210, 405, 0.13, 'square']],
  dash: [[380, 89, 0.20, 'sawtooth']],
  damage: [[180, 65, 0.25, 'sawtooth']],
  coin: [[620, 860, 0.10, 'sine'], [920, 1120, 0.13, 'sine']],
  armed: [[150, 190, 0.10, 'triangle'], [200, 250, 0.14, 'triangle']],
  start: [[370, 522, 0.11, 'triangle'], [520, 780, 0.22, 'triangle']],
}

export function createRunnerSound() {
  let context
  let muted = false

  return {
    setMuted(value) {
      muted = value
    },
    unlock() {
      if (muted || !window.AudioContext) return
      context ??= new window.AudioContext()
      if (context.state === 'suspended') void context.resume().catch(() => {})
    },
    play(name) {
      if (muted || context?.state !== 'running') return
      let at = context.currentTime
      for (const [from, to, duration, type] of tones[name]) {
        const oscillator = context.createOscillator()
        const gain = context.createGain()
        oscillator.type = type
        oscillator.frequency.setValueAtTime(from, at)
        oscillator.frequency.exponentialRampToValueAtTime(to, at + duration)
        gain.gain.setValueAtTime(0.0001, at)
        gain.gain.exponentialRampToValueAtTime(0.06, at + 0.018)
        gain.gain.exponentialRampToValueAtTime(0.0001, at + duration)
        oscillator.connect(gain).connect(context.destination)
        oscillator.start(at)
        oscillator.stop(at + duration)
        at += duration * 0.68
      }
    },
    close() {
      if (context && context.state !== 'closed') void context.close().catch(() => {})
      context = undefined
    },
  }
}
