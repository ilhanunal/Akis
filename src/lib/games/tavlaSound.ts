// The sounds of the table, made on the spot with Web Audio: wood on wood for checkers, a rattle and a
// few knocks for the dice. Nothing is downloaded.

let ctx: AudioContext | null = null
let noise: AudioBuffer | null = null

function audio() {
  if (typeof window === 'undefined' || !('AudioContext' in window)) return null
  ctx ??= new AudioContext()
  if (ctx.state === 'suspended') void ctx.resume()
  if (!noise) {
    noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.25), ctx.sampleRate)
    const d = noise.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }
  return ctx
}

/** A short knock: filtered noise for the click, a low sine for the body of the wood. */
function knock(at: number, { freq = 1800, body = 170, gain = 0.5, length = 0.07 } = {}) {
  const a = audio()
  if (!a || !noise) return
  const t = a.currentTime + Math.max(0, at)

  const src = a.createBufferSource()
  src.buffer = noise
  const band = a.createBiquadFilter()
  band.type = 'bandpass'
  band.frequency.value = freq * (0.9 + Math.random() * 0.2)
  band.Q.value = 1.4
  const g = a.createGain()
  g.gain.setValueAtTime(gain, t)
  g.gain.exponentialRampToValueAtTime(0.001, t + length)
  src.connect(band).connect(g).connect(a.destination)
  src.start(t, Math.random() * 0.15, length + 0.02)

  const osc = a.createOscillator()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(body * 1.4, t)
  osc.frequency.exponentialRampToValueAtTime(body, t + 0.05)
  const og = a.createGain()
  og.gain.setValueAtTime(gain * 0.55, t)
  og.gain.exponentialRampToValueAtTime(0.001, t + length * 1.2)
  osc.connect(og).connect(a.destination)
  osc.start(t)
  osc.stop(t + length * 1.3)
}

/** A checker set down on the board. */
export function checkerSound(delay = 0, strong = false) {
  knock(delay, { freq: 1500, body: 150, gain: strong ? 0.55 : 0.38, length: 0.08 })
}

/** A hit: the knock, then the hit checker landing on the bar. */
export function hitSound(delay = 0) {
  knock(delay, { freq: 2200, body: 190, gain: 0.6, length: 0.09 })
}

/**
 * Two dice shaken in the hand and thrown: a rattle, then a knock at each moment they touch the board
 * (`bounces`, in seconds from now).
 */
export function diceSound(bounces: number[]) {
  for (let i = 0; i < 9; i++) knock(i * 0.028 + Math.random() * 0.012, { freq: 3400, body: 420, gain: 0.12, length: 0.025 })
  bounces.forEach((b, i) => knock(b, { freq: 2600, body: 260, gain: i === 0 ? 0.42 : 0.26, length: 0.05 }))
}

/** Browsers only allow sound after a tap; call this on one so later sounds can play. */
export const unlockSound = () => void audio()
