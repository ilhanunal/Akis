// The sound of the sea, made on the spot from noise and kept calm: a soft, slow-breathing breeze,
// a deep distant hush of the sea, and each wave rolling in with a low wash and a gentle fizz of foam
// as it runs up the sand and drains back. Everything passes through a warm low-pass, so nothing hisses.

export class Surf {
  private ctx: AudioContext
  private master: GainNode
  private noise: AudioBuffer
  private wind: { gain: GainNode; filter: BiquadFilterNode } | null = null
  private level = 1
  private on = false

  constructor() {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    this.ctx = new AC()
    this.master = this.ctx.createGain()
    this.master.gain.value = 0
    const comp = this.ctx.createDynamicsCompressor()
    comp.threshold.value = -18
    comp.ratio.value = 3
    // A warm filter over everything: the sea heard from the beach, without harsh highs.
    const warm = this.ctx.createBiquadFilter()
    warm.type = 'lowpass'
    warm.frequency.value = 2400
    warm.Q.value = 0.5
    this.master.connect(warm).connect(comp).connect(this.ctx.destination)
    this.noise = this.makeNoise(6)
    this.startBed()
  }

  /** Six seconds of pink-ish noise, the raw material for every sound here. */
  private makeNoise(seconds: number) {
    const rate = this.ctx.sampleRate
    const buf = this.ctx.createBuffer(2, rate * seconds, rate)
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch)
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0
      for (let i = 0; i < d.length; i++) {
        const w = Math.random() * 2 - 1
        b0 = 0.99886 * b0 + w * 0.0555179
        b1 = 0.99332 * b1 + w * 0.0750759
        b2 = 0.969 * b2 + w * 0.153852
        b3 = 0.8665 * b3 + w * 0.3104856
        b4 = 0.55 * b4 + w * 0.5329522
        b5 = -0.7616 * b5 - w * 0.016898
        d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11
        b6 = w * 0.115926
      }
    }
    return buf
  }

  private source(offset = Math.random() * 5) {
    const s = this.ctx.createBufferSource()
    s.buffer = this.noise
    s.loop = true
    s.start(this.ctx.currentTime, offset)
    return s
  }

  /** The distant hush of the sea and the breeze: always there, quiet, slowly breathing. */
  private startBed() {
    const hush = this.source()
    const lp = this.ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 260
    lp.Q.value = 0.3
    const g = this.ctx.createGain()
    g.gain.value = 0.09
    const lfo = this.ctx.createOscillator()
    lfo.frequency.value = 0.05
    const lfoGain = this.ctx.createGain()
    lfoGain.gain.value = 0.03
    lfo.connect(lfoGain).connect(g.gain)
    lfo.start()
    hush.connect(lp).connect(g).connect(this.master)

    // The breeze: low and soft, rising and falling over many seconds.
    const breeze = this.source()
    const bp = this.ctx.createBiquadFilter()
    bp.type = 'lowpass'
    bp.frequency.value = 520
    bp.Q.value = 0.6
    const wg = this.ctx.createGain()
    wg.gain.value = 0.02
    breeze.connect(bp).connect(wg).connect(this.master)
    this.wind = { gain: wg, filter: bp }
  }

  /** One wave rolling in: `k` is its strength (about 0.6–1.1), `pan` where along the beach it is loudest. */
  crash(k: number, pan = 0) {
    if (!this.on) return
    const t = this.ctx.currentTime
    const P = new StereoPannerNode(this.ctx, { pan: Math.max(-1, Math.min(1, pan)) * 0.6 })
    P.connect(this.master)

    // The wave folding over: a low wash that swells slowly and settles.
    const body = this.source()
    const lp = this.ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.Q.value = 0.4
    lp.frequency.setValueAtTime(180, t)
    lp.frequency.exponentialRampToValueAtTime(650 + 250 * k, t + 1.6)
    lp.frequency.exponentialRampToValueAtTime(220, t + 6)
    const g = this.ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.42 * k, t + 1.5)
    g.gain.exponentialRampToValueAtTime(0.16 * k, t + 3.4)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 7)
    body.connect(lp).connect(g).connect(P)
    body.stop(t + 7.1)

    // Foam running up the sand and draining back: a soft fizz, not a hiss.
    const foam = this.source()
    const bp = this.ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.Q.value = 0.5
    bp.frequency.setValueAtTime(900, t + 1.5)
    bp.frequency.linearRampToValueAtTime(1400, t + 3.5)
    bp.frequency.linearRampToValueAtTime(1100, t + 7.5)
    const fg = this.ctx.createGain()
    fg.gain.setValueAtTime(0.0001, t)
    fg.gain.setValueAtTime(0.0001, t + 1.4)
    fg.gain.exponentialRampToValueAtTime(0.05 * k, t + 2.6)
    fg.gain.exponentialRampToValueAtTime(0.03 * k, t + 4.2)
    fg.gain.exponentialRampToValueAtTime(0.04 * k, t + 5)
    fg.gain.exponentialRampToValueAtTime(0.0001, t + 8.5)
    foam.connect(bp).connect(fg).connect(P)
    foam.stop(t + 8.6)
    setTimeout(() => P.disconnect(), 9500)
  }

  /** Breeze moving through, a little stronger now and then. */
  update(t: number) {
    if (!this.wind || !this.on) return
    const w = 0.012 + 0.022 * (0.5 + 0.5 * Math.sin(t * 0.09)) * (0.6 + 0.4 * Math.sin(t * 0.23 + 1))
    this.wind.gain.gain.setTargetAtTime(w, this.ctx.currentTime, 1.5)
    this.wind.filter.frequency.setTargetAtTime(420 + 160 * Math.sin(t * 0.11), this.ctx.currentTime, 2)
  }

  /** Turn on or off, softly. Browsers only let sound start after a tap, so call this from one. */
  setOn(on: boolean) {
    this.on = on
    if (on && this.ctx.state !== 'running') void this.ctx.resume()
    this.master.gain.setTargetAtTime(on ? 0.6 * this.level : 0, this.ctx.currentTime, 1.2)
  }

  /** Quieter while looking through the telescope. */
  setLevel(level: number) {
    this.level = level
    if (this.on) this.master.gain.setTargetAtTime(0.6 * level, this.ctx.currentTime, 0.8)
  }

  suspend() {
    void this.ctx.suspend()
  }

  resume() {
    if (this.on) void this.ctx.resume()
  }

  dispose() {
    void this.ctx.close()
  }
}
