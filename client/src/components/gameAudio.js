const tones = {
  jump: [[210, 405, 0.13, 'square']],
  dash: [[380, 89, 0.20, 'sawtooth']],
  damage: [[180, 65, 0.25, 'sawtooth']],
  coin: [[620, 860, 0.10, 'sine'], [920, 1120, 0.13, 'sine']],
  armed: [[150, 190, 0.10, 'triangle'], [200, 250, 0.14, 'triangle']],
  start: [[370, 522, 0.11, 'triangle'], [520, 780, 0.22, 'triangle']],
  place: [[280, 174, 0.11, 'triangle'], [500, 248, 0.08, 'square']],
  victory: [[392, 440, 0.14, 'triangle'], [523, 587, 0.18, 'triangle'], [659, 784, 0.34, 'triangle']],
}

export function createGameAudio() {
  let context
  let muted = false
  let volume = 0.65

  return {
    setMuted(value) {
      muted = value
    },
    setVolume(value) {
      volume = value
    },
    unlock() {
      if (muted || !window.AudioContext) return
      context ??= new window.AudioContext()
      if (context.state === 'suspended') void context.resume().catch(() => {})
    },
    play(name) {
      if (muted || volume === 0 || context?.state !== 'running') return
      let at = context.currentTime
      for (const [from, to, duration, type] of tones[name]) {
        const oscillator = context.createOscillator()
        const gain = context.createGain()
        oscillator.type = type
        oscillator.frequency.setValueAtTime(from, at)
        oscillator.frequency.exponentialRampToValueAtTime(to, at + duration)
        gain.gain.setValueAtTime(0.0001, at)
        gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, 0.08 * volume), at + 0.018)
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
