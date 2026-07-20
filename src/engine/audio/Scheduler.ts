/* ============================================================
 * Scheduler — BGM 步进调度器（lookahead）+ 输入队列消费
 * ============================================================ */

import { getAudioGraph } from './AudioEngine'
import { kick, snare, hat, crash, stab, bass } from './Synthesizer'
import { CHORDS, HAT_VEL, S16, S8, SPB } from '../../constants/music'

const INPUT_LOOKAHEAD_VAL = 0.12
const INPUT_QUEUE_LOOKAHEAD_VAL = 0.03

export let startTime = 0
export let nextNoteTime = 0
export let stepCount = 0
let schedulerTimer: ReturnType<typeof setInterval> | null = null

// 输入队列（由外部模块填充和消费）
import type { InputEntry } from '../../types'
export const inputQueue: InputEntry[] = []
export let lastCommittedInputTime = -Infinity

// 回调：由外部注入（消费队列条目）
let onPlayQueuedInput: ((entry: InputEntry) => void) | null = null

export function setPlayQueuedHandler(handler: (entry: InputEntry) => void): void {
  onPlayQueuedInput = handler
}

// ── BGM 步进 ──

function scheduleStep(s: number, t: number): void {
  const bar = (s / 16) | 0
  const pos = s % 16
  const ch = CHORDS[bar]

  if (bar === 0 && pos === 0) crash(t)
  if (pos % 4 === 0) kick(t)
  if (pos === 4 || pos === 12) snare(t)
  if (bar === 3 && pos === 14) snare(t, 0.3)
  hat(t, HAT_VEL[pos % 4], pos === 14 ? 0.12 : 0.04)
  if (pos % 4 === 2) stab(t, ch.notes)
  if (pos % 2 === 0) bass(t, ch.bass, pos % 4 === 0 ? 0.4 : 0.26)
}

function scheduleQueuedInputs(horizon: number): void {
  while (inputQueue.length && inputQueue[0].when < horizon) {
    const entry = inputQueue.shift()!
    lastCommittedInputTime = entry.when
    onPlayQueuedInput?.(entry)
  }
}

function schedulerLoop(): void {
  const g = getAudioGraph()
  if (!g) return
  const horizon = g.ctx.currentTime + INPUT_LOOKAHEAD_VAL
  while (nextNoteTime < horizon) {
    scheduleStep(stepCount, nextNoteTime)
    nextNoteTime += S16
    stepCount = (stepCount + 1) % 64
  }
  scheduleQueuedInputs(g.ctx.currentTime + INPUT_QUEUE_LOOKAHEAD_VAL)
}

// ── 公开 API ──

export function startScheduler(): void {
  const g = getAudioGraph()
  if (!g) return
  startTime = g.ctx.currentTime + 0.12
  nextNoteTime = startTime
  lastCommittedInputTime = -Infinity
  inputQueue.length = 0
  stepCount = 0
  schedulerTimer = setInterval(schedulerLoop, 25)
}

export function stopScheduler(): void {
  if (schedulerTimer !== null) {
    clearInterval(schedulerTimer)
    schedulerTimer = null
  }
}

export function quantize(unit: number = S8): number {
  const g = getAudioGraph()
  if (!g) return 0
  const now = g.ctx.currentTime
  const k = Math.ceil((now + 0.02 - startTime) / unit)
  let t = startTime + k * unit
  if (t < now) t += unit
  return t
}

export function getBeatPosition(): number | null {
  const g = getAudioGraph()
  if (!g || startTime <= 0) return null
  const t = g.ctx.currentTime
  if (t < startTime) return null
  return (t - startTime) / SPB
}
