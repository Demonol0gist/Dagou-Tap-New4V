/* ============================================================
 * Synthesizer — 鼓组、贝斯、和弦合成音色
 * ============================================================ */

import { getAudioGraph } from './AudioEngine'
import { S8 } from '../../constants/music'

function bgmBus(): GainNode | null {
  return getAudioGraph()?.bgmBus ?? null
}

function noiseBuf(): AudioBuffer | null {
  return getAudioGraph()?.noiseBuffer ?? null
}

function ctxTime(t: number): number {
  return getAudioGraph()?.ctx.currentTime ?? t
}

export function kick(t: number): void {
  const g = getAudioGraph()
  if (!g) return
  const o = g.ctx.createOscillator()
  const gn = g.ctx.createGain()
  o.type = 'sine'
  o.frequency.setValueAtTime(160, t)
  o.frequency.exponentialRampToValueAtTime(45, t + 0.11)
  gn.gain.setValueAtTime(0.95, t)
  gn.gain.exponentialRampToValueAtTime(0.001, t + 0.24)
  o.connect(gn); gn.connect(g.bgmBus)
  o.start(t); o.stop(t + 0.26)
}

export function snare(t: number, vol = 0.5): void {
  const g = getAudioGraph()
  if (!g || !g.noiseBuffer) return
  const n = g.ctx.createBufferSource(); n.buffer = g.noiseBuffer
  const f = g.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1800; f.Q.value = 0.9
  const gn = g.ctx.createGain()
  gn.gain.setValueAtTime(vol, t)
  gn.gain.exponentialRampToValueAtTime(0.001, t + 0.16)
  n.connect(f); f.connect(gn); gn.connect(g.bgmBus)
  n.start(t); n.stop(t + 0.18)
  // 军鼓腔体
  const o = g.ctx.createOscillator(); o.type = 'triangle'
  o.frequency.setValueAtTime(240, t)
  const gn2 = g.ctx.createGain()
  gn2.gain.setValueAtTime(vol * 0.5, t)
  gn2.gain.exponentialRampToValueAtTime(0.001, t + 0.09)
  o.connect(gn2); gn2.connect(g.bgmBus)
  o.start(t); o.stop(t + 0.1)
}

export function hat(t: number, vol: number, decay: number): void {
  const g = getAudioGraph()
  if (!g || !g.noiseBuffer) return
  const n = g.ctx.createBufferSource(); n.buffer = g.noiseBuffer
  const f = g.ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7500
  const gn = g.ctx.createGain()
  gn.gain.setValueAtTime(vol, t)
  gn.gain.exponentialRampToValueAtTime(0.001, t + decay)
  n.connect(f); f.connect(gn); gn.connect(g.bgmBus)
  n.start(t); n.stop(t + decay + 0.02)
}

export function crash(t: number): void {
  const g = getAudioGraph()
  if (!g || !g.noiseBuffer) return
  const n = g.ctx.createBufferSource(); n.buffer = g.noiseBuffer; n.loop = true
  const f = g.ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 5000
  const gn = g.ctx.createGain()
  gn.gain.setValueAtTime(0.32, t)
  gn.gain.exponentialRampToValueAtTime(0.001, t + 1.2)
  n.connect(f); f.connect(gn); gn.connect(g.bgmBus)
  n.start(t); n.stop(t + 1.3)
}

export function stab(t: number, freqs: number[]): void {
  const g = getAudioGraph()
  if (!g) return
  const f = g.ctx.createBiquadFilter()
  f.type = 'lowpass'
  f.frequency.setValueAtTime(2600, t)
  f.frequency.exponentialRampToValueAtTime(600, t + 0.28)
  const gn = g.ctx.createGain()
  gn.gain.setValueAtTime(0.0001, t)
  gn.gain.exponentialRampToValueAtTime(0.14, t + 0.01)
  gn.gain.exponentialRampToValueAtTime(0.001, t + 0.28)
  f.connect(gn); gn.connect(g.bgmBus)
  for (const fr of freqs) {
    for (const det of [-6, 5]) {
      const o = g.ctx.createOscillator()
      o.type = 'sawtooth'
      o.frequency.value = fr
      o.detune.value = det
      o.connect(f)
      o.start(t); o.stop(t + 0.3)
    }
  }
}

export function bass(t: number, fr: number, vol: number): void {
  const g = getAudioGraph()
  if (!g) return
  const o = g.ctx.createOscillator(); o.type = 'square'
  o.frequency.value = fr * 2
  const f = g.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 300
  const gn = g.ctx.createGain()
  gn.gain.setValueAtTime(0.0001, t)
  gn.gain.exponentialRampToValueAtTime(vol, t + 0.01)
  gn.gain.exponentialRampToValueAtTime(0.001, t + S8 * 0.9)
  o.connect(f); f.connect(gn); gn.connect(g.bgmBus)
  o.start(t); o.stop(t + S8)
}
