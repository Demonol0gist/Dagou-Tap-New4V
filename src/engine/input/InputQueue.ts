/* ============================================================
 * InputQueue — 输入队列：量化到 8th note、音节去重、调度
 * ============================================================ */

import type { InputEntry, PointerState, Voice } from '../../types'
import type { SampleName } from '../../types'
import { inputQueue, lastCommittedInputTime, quantize } from '../audio/Scheduler'
import { S8 } from '../../constants/music'

let inputSerial = 0
let onFlashZone: ((zi: number) => void) | null = null

export function setFlashZoneCallback(cb: (zi: number) => void): void {
  onFlashZone = cb
}

export function getInputQueue(): InputEntry[] {
  return inputQueue
}

export function reflowQueuedInputTimes(): void {
  let when = quantize(S8)
  if (Number.isFinite(lastCommittedInputTime)) {
    when = Math.max(when, lastCommittedInputTime + S8)
  }
  for (const entry of inputQueue) {
    entry.when = when
    when += S8
  }
}

export function removeQueuedSample(sample: string, pointers: Map<number, PointerState>): void {
  for (let i = inputQueue.length - 1; i >= 0; i--) {
    const entry = inputQueue[i]
    if (entry.sample !== sample) continue

    inputQueue.splice(i, 1)
    const state = pointers.get(entry.pointerId)
    if (state && state.pendingEntryId === entry.id) {
      state.pendingEntryId = null
    }
  }
}

export function enqueueActivation(
  zi: number, pointerId: number,
  sample: SampleName, pitchTier: number,
  pointers: Map<number, PointerState>
): InputEntry {
  removeQueuedSample(sample, pointers)
  const entry: InputEntry = {
    id: ++inputSerial,
    kind: 'press',
    pointerId,
    zone: zi,
    sample,
    pitchTier,
    when: 0,
  }
  inputQueue.push(entry)
  reflowQueuedInputTimes()
  onFlashZone?.(zi)
  return entry
}

export function enqueueSustainRetune(
  zi: number, pointerId: number,
  sample: SampleName, pitchTier: number,
  voice: Voice,
  pointers: Map<number, PointerState>
): InputEntry {
  removeQueuedSample(sample, pointers)
  const entry: InputEntry = {
    id: ++inputSerial,
    kind: 'sustain-retune',
    pointerId,
    zone: zi,
    sample,
    pitchTier,
    voice,
    when: 0,
  }
  inputQueue.push(entry)
  reflowQueuedInputTimes()
  onFlashZone?.(zi)
  return entry
}

export function cancelQueuedInputs(pointerId: number): void {
  for (let i = inputQueue.length - 1; i >= 0; i--) {
    if (inputQueue[i].pointerId === pointerId) inputQueue.splice(i, 1)
  }
  reflowQueuedInputTimes()
}

export function resetInputState(): void {
  inputQueue.length = 0
  inputSerial = 0
}
