// The sound of the sea, made on the spot from noise: a low steady roar, each wave breaking with a
// rising rumble and a hiss as it runs up the sand and drains back, and a faint breeze. Nothing to
// download, and it never loops the same way twice.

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
    this.master.connect(comp).connect(this.ctx.destination)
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

  /** The far roar of the sea and the breeze: always there, slowly breathing. */
  private startBed() {
    const roar = this.source()
    const lp = this.ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 420
    lp.Q.value = 0.4
    const g = this.ctx.createGain()
    g.gain.value = 0.35
    // A slow swell in loudness.
    const lfo = this.ctx.createOscillator()
    lfo.frequency.value = 0.07
    const lfoGain = this.ctx.createGain()
    lfoGain.gain.value = 0.1
    lfo.connect(lfoGain).connect(g.gain)
    lfo.start()
    roar.connect(lp).connect(g).connect(this.master)

    const breeze = this.source()
    const bp = this.ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = 900
    bp.Q.value = 0.8
    const wg = this.ctx.createGain()
    wg.gain.value = 0.04
    breeze.connect(bp).connect(wg).connect(this.master)
    this.wind = { gain: wg, filter: bp }
  }

  /** One wave breaking: `k` is its strength (about 0.6–1.1), `pan` where along the beach it is loudest. */
  crash(k: number, pan = 0) {
    if (!this.on) return
    const t = this.ctx.currentTime
    const P = new StereoPannerNode(this.ctx, { pan: Math.max(-1, Math.min(1, pan)) })
    P.connect(this.master)

    // The wave tumbling over: a rumble that opens up, then settles.
    const body = this.source()
    const lp = this.ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.Q.value = 0.7
    lp.frequency.setValueAtTime(250, t)
    lp.frequency.exponentialRampToValueAtTime(1600 + 900 * k, t + 0.9)
    lp.frequency.exponentialRampToValueAtTime(380, t + 4.5)
    const g = this.ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.9 * k, t + 0.6)
    g.gain.exponentialRampToValueAtTime(0.25 * k, t + 2.2)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 5.5)
    body.connect(lp).connect(g).connect(P)
    body.stop(t + 5.6)

    // The run-up and the backwash: a bright hiss of foam over sand and pebbles.
    const hiss = this.source()
    const hp = this.ctx.createBiquadFilter()
    hp.type = 'bandpass'
    hp.Q.value = 0.6
    hp.frequency.setValueAtTime(2200, t + 1.2)
    hp.frequency.linearRampToValueAtTime(3800, t + 3)
    hp.frequency.linearRampToValueAtTime(5200, t + 6.5)
    const hg = this.ctx.createGain()
    hg.gain.setValueAtTime(0.0001, t)
    hg.gain.setValueAtTime(0.0001, t + 1.0)
    hg.gain.exponentialRampToValueAtTime(0.16 * k, t + 1.9)
    hg.gain.exponentialRampToValueAtTime(0.08 * k, t + 3.4)
    hg.gain.exponentialRampToValueAtTime(0.12 * k, t + 4.3)
    hg.gain.exponentialRampToValueAtTime(0.0001, t + 7.5)
    hiss.connect(hp).connect(hg).connect(P)
    hiss.stop(t + 7.6)

    // A few pebbles rattling as the water drains.
    for (let i = 0; i < 14; i++) {
      const at = t + 4 + Math.random() * 2.5
      const click = this.ctx.createBufferSource()
      click.buffer = this.noise
      const f = this.ctx.createBiquadFilter()
      f.type = 'bandpass'
      f.frequency.value = 2500 + Math.random() * 3500
      f.Q.value = 6
      const cg = this.ctx.createGain()
      cg.gain.setValueAtTime(0.0001, at)
      cg.gain.exponentialRampToValueAtTime(0.05 * k * Math.random(), at + 0.005)
      cg.gain.exponentialRampToValueAtTime(0.0001, at + 0.06)
      click.connect(f).connect(cg).connect(P)
      click.start(at, Math.random() * 5)
      click.stop(at + 0.08)
    }
    setTimeout(() => P.disconnect(), 9000)
  }

  /** Breeze moving through, a little stronger now and then. */
  update(t: number) {
    if (!this.wind || !this.on) return
    const w = 0.03 + 0.025 * (0.5 + 0.5 * Math.sin(t * 0.13)) * (0.5 + 0.5 * Math.sin(t * 0.31 + 1))
    this.wind.gain.gain.setTargetAtTime(w, this.ctx.currentTime, 0.5)
    this.wind.filter.frequency.setTargetAtTime(700 + 500 * Math.sin(t * 0.21), this.ctx.currentTime, 0.8)
  }

  /** Turn on or off, softly. Browsers only let sound start after a tap, so call this from one. */
  setOn(on: boolean) {
    this.on = on
    if (on && this.ctx.state !== 'running') void this.ctx.resume()
    this.master.gain.setTargetAtTime(on ? 0.55 * this.level : 0, this.ctx.currentTime, 0.6)
  }

  /** Quieter while looking through the telescope. */
  setLevel(level: number) {
    this.level = level
    if (this.on) this.master.gain.setTargetAtTime(0.55 * level, this.ctx.currentTime, 0.8)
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
