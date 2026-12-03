const TAU = 2 * Math.PI
const VOLUME = 0.72
const MAX_CHIP_VOICES = 4

type Impact = {
  at: number
  strength: number
  pitch: number
  decay: number
  pan?: number
  seed: number
}

type AudioOutput = {
  context: AudioContext
  master: GainNode
  chipBuffers: AudioBuffer[]
  spinBuffer?: AudioBuffer
}

function noise(seed: number) {
  let state = seed
  return () => {
    state ^= state << 13
    state ^= state >>> 17
    state ^= state << 5
    return (state >>> 0) / 0x80000000 - 1
  }
}

function addImpact(buffer: AudioBuffer, { at, strength, pitch, decay, pan = 0, seed }: Impact) {
  const left = buffer.getChannelData(0)
  const right = buffer.numberOfChannels === 2 ? buffer.getChannelData(1) : null
  const leftLevel = right ? Math.sqrt((1 - pan) / 2) : 1
  const rightLevel = Math.sqrt((1 + pan) / 2)
  const random = noise(seed)
  const start = Math.round(at * buffer.sampleRate)
  const length = Math.min(Math.round(0.055 * buffer.sampleRate), buffer.length - start)
  let smoothedNoise = 0

  for (let sample = 0; sample < length; sample += 1) {
    const time = sample / buffer.sampleRate
    const white = random()
    smoothedNoise += (white - smoothedNoise) * 0.37
    const crack = (smoothedNoise * 0.58 + white * 0.26) * Math.exp(-time * 245)
    const angle = TAU * pitch * time
    const resonance = Math.sin(angle) * 0.32 + Math.sin(angle * 1.64) * 0.19 + Math.sin(angle * 0.58) * 0.23
    const strike = Math.min(1, time / 0.0006)
    const tail = Math.min(1, (length - sample) / (buffer.sampleRate * 0.004))
    const value = (crack + resonance * Math.exp(-time * decay)) * strike * tail * strength
    left[start + sample] += value * leftLevel
    if (right) right[start + sample] += value * rightLevel
  }
}

function makeChipBuffer(context: AudioContext, variation: number) {
  const buffer = context.createBuffer(1, Math.round(context.sampleRate * 0.105), context.sampleRate)
  addImpact(buffer, { at: 0.002, pitch: 1840 + 95 * variation, strength: 0.60, decay: 118, seed: 319 + variation })
  addImpact(buffer, { at: 0.024 + 0.003 * variation, pitch: 1140 + 60 * variation, strength: 0.29, decay: 102, seed: 921 + variation })
  return buffer
}

function makeSpinBuffer(context: AudioContext, duration: number) {
  const buffer = context.createBuffer(2, Math.ceil(context.sampleRate * duration), context.sampleRate)
  const left = buffer.getChannelData(0)
  const right = buffer.getChannelData(1)
  const random = noise(67041)
  const short = duration < 0.65
  const rollEnd = duration * 0.86
  const rollFade = Math.min(duration * 0.26, 0.46)
  let low = 0
  let high = 0

  // Blend narrow bands of noise and pan them as the ball passes around the rim.
  for (let sample = 0; sample < rollEnd * context.sampleRate; sample += 1) {
    const time = sample / context.sampleRate
    const progress = time / duration
    const white = random()
    low += (white - low) * 0.039
    high += (white - high) * 0.28
    const turn = TAU * duration * (2.65 * progress - 1.09 * progress * progress)
    const pan = 0.63 * Math.sin(turn)
    const fade = Math.min(1, time / 0.048, (rollEnd - time) / rollFade)
    const swell = 0.69 + 0.20 * Math.cos(turn) + 0.11 * Math.sin(2 * turn)
    const roll = ((high - low) * 0.28 + low * 0.19) * fade * swell * (1 - 0.54 * progress)
    left[sample] = roll * Math.sqrt((1 - pan) / 2)
    right[sample] = roll * Math.sqrt((1 + pan) / 2)
  }

  // Contacts arrive quickly at first, then space out as the ball slows.
  for (let tick = 0, at = Math.min(0.043, duration * 0.17); at < duration * 0.85; tick += 1) {
    const progress = at / duration
    const turn = TAU * duration * (2.65 * progress - 1.09 * progress * progress)
    addImpact(buffer, {
      at,
      strength: 0.10 + (random() + 1) * 0.025 + progress * 0.045,
      pitch: 1450 + 140 * random() - 390 * progress,
      decay: 156,
      pan: 0.70 * Math.sin(turn),
      seed: 587 + tick,
    })
    at += (short ? 0.05 : 0.069) + 0.237 * progress ** 3 + 0.011 * random()
  }

  // The ball skips against two dividers before dropping into the pocket.
  addImpact(buffer, { at: duration * 0.87, strength: 0.21, pitch: 1900, decay: 105, pan: -0.22, seed: 2341 })
  addImpact(buffer, { at: duration * 0.91, strength: 0.14, pitch: 1430, decay: 116, pan: 0.11, seed: 7921 })
  const landing = duration - Math.min(0.055, duration * 0.12)
  addImpact(buffer, { at: landing, strength: 0.39, pitch: 1010, decay: 87, pan: 0.30, seed: 6827 })

  return buffer
}

export class RouletteAudio {
  private output?: AudioOutput
  private muted = false
  private chipVariation = 0
  private chipSources = new Set<AudioBufferSourceNode>()
  private spinSource?: AudioBufferSourceNode
  private spinRequest = 0

  private useAudio(play: (output: AudioOutput, elapsed: number) => void) {
    if (this.muted) return

    try {
      if (!this.output) {
        const Audio = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        if (!Audio) return

        const context = new Audio()
        const master = context.createGain()
        master.gain.value = VOLUME
        master.connect(context.destination)
        this.output = { context, master, chipBuffers: [] }
      }

      const output = this.output
      if (output.context.state === 'running') {
        play(output, 0)
        return
      }

      const requestedAt = performance.now()
      void output.context.resume().then(() => {
        if (this.output === output && !this.muted && output.context.state === 'running') {
          play(output, (performance.now() - requestedAt) / 1000)
        }
      }).catch(() => { /* Audio may be unavailable in this browser session. */ })
    } catch {
      // Wagering remains usable when browser audio is unavailable.
    }
  }

  placeChip() {
    this.useAudio((output, elapsed) => {
      if (elapsed > 0.25) return

      const variation = this.chipVariation
      this.chipVariation = (variation + 1) % 3
      const buffer = output.chipBuffers[variation] ?? makeChipBuffer(output.context, variation)
      output.chipBuffers[variation] = buffer

      const oldest = this.chipSources.values().next().value
      if (oldest && this.chipSources.size >= MAX_CHIP_VOICES) {
        oldest.stop()
        this.chipSources.delete(oldest)
      }

      const source = output.context.createBufferSource()
      source.buffer = buffer
      source.connect(output.master)
      this.chipSources.add(source)
      source.onended = () => {
        this.chipSources.delete(source)
        source.disconnect()
      }
      source.start()
    })
  }

  startSpin(durationMs: number) {
    this.stopSpin()
    if (!Number.isFinite(durationMs) || durationMs < 100) return

    const request = this.spinRequest
    const duration = durationMs / 1000
    this.useAudio((output, elapsed) => {
      if (request !== this.spinRequest || elapsed >= duration) return

      const sampleCount = Math.ceil(duration * output.context.sampleRate)
      const buffer = output.spinBuffer?.length === sampleCount ? output.spinBuffer : makeSpinBuffer(output.context, duration)
      output.spinBuffer = buffer

      const source = output.context.createBufferSource()
      source.buffer = buffer
      source.connect(output.master)
      this.spinSource = source
      source.onended = () => {
        if (this.spinSource === source) this.spinSource = undefined
        source.disconnect()
      }
      source.start(0, elapsed)
    })
  }

  stopSpin() {
    this.spinRequest += 1
    this.spinSource?.stop()
    this.spinSource = undefined
  }

  setMuted(muted: boolean) {
    this.muted = muted
    const output = this.output
    if (!output) return

    const now = output.context.currentTime
    output.master.gain.cancelScheduledValues(now)
    output.master.gain.setTargetAtTime(muted ? 0 : VOLUME, now, 0.008)
  }

  dispose() {
    this.stopSpin()
    for (const source of this.chipSources) source.stop()
    this.chipSources.clear()

    const output = this.output
    this.output = undefined
    if (output && output.context.state !== 'closed') void output.context.close().catch(() => {})
  }
}
