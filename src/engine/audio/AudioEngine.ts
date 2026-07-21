/* ============================================================
 * AudioEngine — AudioContext 生命周期、总线图、主增益
 * ============================================================ */

import type { AudioBusGraph } from '../../types'
import { MASTER_GAIN } from '../../constants/music'

let graph: AudioBusGraph | null = null

export function getAudioGraph(): AudioBusGraph | null {
  return graph
}

export function initAudio(navigationMuted: boolean): AudioBusGraph {
  const ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)()

  const master = ctx.createGain()
  master.gain.value = navigationMuted ? 0 : MASTER_GAIN

  const bgmBus = ctx.createGain()
  bgmBus.gain.value = 0

  const sfxBus = ctx.createGain()
  sfxBus.gain.value = 0

  const comp = ctx.createDynamicsCompressor()
  comp.threshold.value = -14
  comp.knee.value = 24
  comp.ratio.value = 5
  comp.attack.value = 0.004
  comp.release.value = 0.18

  bgmBus.connect(master)
  sfxBus.connect(master)
  master.connect(comp)
  comp.connect(ctx.destination)

  const noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
  const d = noiseBuf.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1

  graph = {
    ctx,
    master,
    bgmBus,
    sfxBus,
    compressor: comp,
    noiseBuffer: noiseBuf,
  }

  return graph
}

export async function resumeContext(): Promise<string> {
  if (!graph) return 'no-graph'
  const ctx = graph.ctx
  if (ctx.state === 'running') return 'running'
  try {
    await ctx.resume()
    return ctx.state
  } catch {
    return 'resume-failed'
  }
}

export function setBusMuted(bus: GainNode | null, muted: boolean): void {
  if (!graph || !bus) return
  const now = graph.ctx.currentTime
  bus.gain.cancelScheduledValues(now)
  bus.gain.setValueAtTime(muted ? 0 : 1, now)
}

export function setMasterMuted(muted: boolean): void {
  if (!graph) return
  const now = graph.ctx.currentTime
  graph.master.gain.cancelScheduledValues(now)
  graph.master.gain.setValueAtTime(muted ? 0 : MASTER_GAIN, now)
}
