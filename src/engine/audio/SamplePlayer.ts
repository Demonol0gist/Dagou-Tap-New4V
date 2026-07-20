/* ============================================================
 * SamplePlayer — 狗叫样本播放、语音生命周期、WSOLA 延音/释放
 * ============================================================ */

import type { Voice, SampleName, SustainTexture } from '../../types'
import { getAudioGraph } from './AudioEngine'
import { getBuffer, getSustain } from './SampleLoader'
import { SUSTAIN_CLAIM_LEAD, RELEASE_SCHEDULE_LEAD, EMERGENCY_FADE } from '../../constants/sustain'
import { safeStop, fadeGain } from '../../utils/audio'

// ── 全局语音状态 ──
export const liveVoices = new Set<Voice>()
export let voiceSerial = 0
export let activeSustainVoice: Voice | null = null
export let mouthVoice: Voice | null = null

// 回调：由外部注入（张嘴/闭嘴视觉）
let onMouthLock: ((voice: Voice) => void) | null = null
let onMouthUnlock: ((voice: Voice, holdMs: number) => void) | null = null
let onMouthOpen: ((holdMs: number) => void) | null = null

export function setMouthCallbacks(
  lock: (v: Voice) => void,
  unlock: (v: Voice, ms: number) => void,
  open: (ms: number) => void
): void {
  onMouthLock = lock
  onMouthUnlock = unlock
  onMouthOpen = open
}

function lockMouth(voice: Voice): void {
  mouthVoice = voice
  onMouthLock?.(voice)
}

function unlockMouth(voice: Voice, holdMs: number): void {
  if (mouthVoice !== voice) return
  mouthVoice = null
  onMouthUnlock?.(voice, holdMs)
}

function openMouth(holdMs: number): void {
  onMouthOpen?.(holdMs)
}

// ── 工具 ──

export function texturePositionAt(voice: Voice, now: number): number {
  const start = voice.handoffAt
  if (now <= start) return voice.sustain!.attackOffset

  let position = voice.sustain!.attackOffset
  let cursor = start
  let rate = voice.rateTimeline[0].rate
  for (let i = 1; i < voice.rateTimeline.length; i++) {
    const event = voice.rateTimeline[i]
    if (event.time >= now) break
    position += (event.time - cursor) * rate
    cursor = event.time
    rate = event.rate
  }
  return position + (now - cursor) * rate
}

export function textureRateAt(voice: Voice, now: number): number {
  let rate = voice.rateTimeline[0].rate
  for (let i = 1; i < voice.rateTimeline.length; i++) {
    const event = voice.rateTimeline[i]
    if (event.time > now) break
    rate = event.rate
  }
  return rate
}

export function isRetunableSustainVoice(voice: Voice | null): boolean {
  return Boolean(
    voice &&
    voice.name === 'jiao' &&
    voice.mode === 'sustain' &&
    voice.held &&
    !voice.released &&
    !voice.stopped &&
    !voice.cleaned
  )
}

function nextTextureRelease(voice: Voice, now: number): { boundary: number; sourceOffset: number } {
  const sustain = voice.sustain!
  const duration = sustain.buffer.duration
  const absolutePosition = texturePositionAt(voice, now)
  const rate = textureRateAt(voice, now)
  const minimumPosition = absolutePosition + RELEASE_SCHEDULE_LEAD * rate
  let best: { textureOffset: number; sourceOffset: number; targetPosition: number } | null = null

  for (const point of sustain.releasePoints) {
    const turns = Math.max(
      0,
      Math.ceil((minimumPosition - point.textureOffset) / duration - 1e-7)
    )
    const targetPosition = point.textureOffset + turns * duration
    if (!best || targetPosition < best.targetPosition) {
      best = { ...point, targetPosition }
    }
  }

  if (!best) throw new Error('Sustain texture has no release point')
  return {
    boundary: now + (best.targetPosition - absolutePosition) / rate,
    sourceOffset: best.sourceOffset,
  }
}

// ── 语音生命周期 ──

function createTailSource(voice: Voice, boundary: number, sourceOffset: number): void {
  const g = getAudioGraph()
  if (!g) return
  const source = g.ctx.createBufferSource()
  const gain = g.ctx.createGain()
  source.buffer = voice.sourceBuffer
  source.playbackRate.setValueAtTime(voice.rate, boundary)
  gain.gain.setValueAtTime(1, boundary)
  source.connect(gain)
  gain.connect(g.sfxBus)
  source.start(boundary, sourceOffset)

  voice.tailSource = source
  voice.tailGain = gain
  voice.tailEndAt = boundary + (voice.sourceBuffer.duration - sourceOffset) / voice.rate
  source.onended = () => cleanupVoice(voice)
}

export function cleanupVoice(voice: Voice): void {
  if (voice.cleaned) return
  voice.cleaned = true
  if (voice.cleanupTimer) clearTimeout(voice.cleanupTimer)
  liveVoices.delete(voice)

  if (activeSustainVoice === voice) activeSustainVoice = null
  if (mouthVoice === voice) unlockMouth(voice, 0)

  for (const node of [
    voice.drySource, voice.dryGain,
    voice.loopSource, voice.loopGain,
    voice.tailSource, voice.tailGain,
  ]) {
    if (!node) continue
    try { node.disconnect() } catch (_) { /* 节点可能已断开 */ }
  }
}

export function forceStopVoice(voice: Voice): void {
  if (voice.stopped || voice.cleaned) return

  const g = getAudioGraph()
  if (!g) return
  const now = g.ctx.currentTime
  const stopAt = now + EMERGENCY_FADE
  voice.held = false
  voice.released = true
  voice.stopped = true
  voice.mode = 'stopped'

  if (activeSustainVoice === voice) activeSustainVoice = null
  fadeGain(voice.dryGain, now, stopAt)
  fadeGain(voice.loopGain, now, stopAt)
  fadeGain(voice.tailGain, now, stopAt)
  safeStop(voice.drySource, stopAt)
  safeStop(voice.loopSource, stopAt)
  safeStop(voice.tailSource, stopAt)

  if (mouthVoice === voice) unlockMouth(voice, EMERGENCY_FADE * 1000)
  voice.cleanupTimer = setTimeout(
    () => cleanupVoice(voice),
    (EMERGENCY_FADE + 0.05) * 1000
  )
}

export function releaseVoice(voice: Voice, musical = true): void {
  if (voice.released || voice.stopped || voice.cleaned) return

  const g = getAudioGraph()
  if (!g) return
  const now = g.ctx.currentTime
  voice.held = false
  voice.released = true

  if (activeSustainVoice === voice) activeSustainVoice = null

  if (!musical) {
    forceStopVoice(voice)
    return
  }

  // 在自然接管点之前松手：让完整原音继续，短按路径与原版一致。
  if (now < voice.handoffAt) {
    voice.mode = 'short'
    voice.dryGain!.gain.cancelScheduledValues(now)
    voice.dryGain!.gain.setValueAtTime(1, now)
    safeStop(voice.loopSource, now)

    if (mouthVoice === voice) {
      const remainMs = Math.max(0, (voice.visualEndAt - now) * 1000)
      unlockMouth(voice, remainMs)
    }
    return
  }

  voice.mode = 'tail'
  const releaseRate = textureRateAt(voice, now)
  voice.loopSource!.playbackRate.cancelScheduledValues(now)
  voice.loopSource!.playbackRate.setValueAtTime(releaseRate, now)
  voice.rateTimeline = voice.rateTimeline.filter(event => event.time <= now)
  voice.rate = releaseRate
  const release = nextTextureRelease(voice, now)

  // 在最近的 WSOLA 淡化结束点接回与该帧对应的原音尾段。
  voice.loopGain!.gain.setValueAtTime(0, release.boundary)
  safeStop(voice.loopSource, release.boundary + 0.01)
  createTailSource(voice, release.boundary, release.sourceOffset)

  const remainMs = Math.max(0, (voice.tailEndAt - now) * 1000)
  if (mouthVoice === voice) unlockMouth(voice, remainMs)
  else openMouth(remainMs)
}

export function claimSustainVoice(voice: Voice): void {
  if (!voice.held || voice.released || voice.claimed) return

  const previous = activeSustainVoice
  if (previous && previous !== voice) releaseVoice(previous, true)

  voice.claimed = true
  voice.mode = 'sustain'
  activeSustainVoice = voice
  lockMouth(voice)
}

export function updateSustainClaims(audioNow: number): void {
  const due: Voice[] = []
  for (const voice of liveVoices) {
    if (
      voice.held &&
      !voice.released &&
      !voice.claimed &&
      audioNow + SUSTAIN_CLAIM_LEAD >= voice.handoffAt
    ) {
      due.push(voice)
    }
  }

  // 同一帧有多个候选时，最后触发的指针取得唯一长音。
  due.sort((a, b) => a.id - b.id)
  for (const voice of due) claimSustainVoice(voice)
}

export function retuneSustainVoice(voice: Voice, rate: number, when?: number): boolean {
  if (!isRetunableSustainVoice(voice)) return false

  const g = getAudioGraph()
  if (!g) return false
  const now = g.ctx.currentTime
  const changeAt = Math.max(now, voice.handoffAt, when ?? now)
  const playbackRate = voice.loopSource!.playbackRate
  playbackRate.cancelScheduledValues(changeAt)
  playbackRate.setValueAtTime(rate, changeAt)

  // 记录精确的变速时间
  voice.rateTimeline = voice.rateTimeline.filter(event => event.time < changeAt)
  voice.rateTimeline.push({ time: changeAt, rate })
  voice.rate = rate
  return true
}

export function playPressVoice(name: SampleName, rate: number, when: number): Voice | null {
  const g = getAudioGraph()
  if (!g) return null
  const sourceBuffer = getBuffer(name)
  if (!sourceBuffer) return null
  const sustain = getSustain(name) ?? null

  // da / gou 暂时只走原始一次性播放
  if (!sustain) {
    const source = g.ctx.createBufferSource()
    source.buffer = sourceBuffer
    source.playbackRate.setValueAtTime(rate, when)
    source.connect(g.sfxBus)
    source.start(when)
    return null
  }

  const handoffAt = when + sustain.tailOffset / rate

  // 完整原音始终先启动
  const drySource = g.ctx.createBufferSource()
  const dryGain = g.ctx.createGain()
  drySource.buffer = sourceBuffer
  drySource.playbackRate.setValueAtTime(rate, when)
  dryGain.gain.setValueAtTime(1, when)
  dryGain.gain.setValueAtTime(0, handoffAt)
  drySource.connect(dryGain)
  dryGain.connect(g.sfxBus)

  // 延音源从原音尾段起点开始
  const loopSource = g.ctx.createBufferSource()
  const loopGain = g.ctx.createGain()
  loopSource.buffer = sustain.buffer
  loopSource.loop = true
  loopSource.playbackRate.setValueAtTime(rate, handoffAt)
  loopGain.gain.setValueAtTime(1, handoffAt)
  loopSource.connect(loopGain)
  loopGain.connect(g.sfxBus)

  const voice: Voice = {
    id: ++voiceSerial,
    name,
    rate,
    when,
    handoffAt,
    visualEndAt: when + 0.28,
    sourceBuffer,
    sustain,
    drySource,
    dryGain,
    loopSource,
    loopGain,
    tailSource: null,
    tailGain: null,
    tailEndAt: 0,
    rateTimeline: [{ time: handoffAt, rate }],
    held: true,
    claimed: false,
    released: false,
    stopped: false,
    cleaned: false,
    mode: 'pending',
    cleanupTimer: undefined,
  }

  liveVoices.add(voice)
  drySource.onended = () => {
    if (voice.mode === 'short') cleanupVoice(voice)
  }

  drySource.start(when)
  loopSource.start(handoffAt, sustain.attackOffset)
  return voice
}
