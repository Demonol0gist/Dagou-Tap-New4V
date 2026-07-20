/* ============================================================
 * useInteraction — 指针事件 → Grid → InputQueue → 音频触发
 * ============================================================ */

import type { PointerState, InputEntry } from '../types'
import { zoneIndex, zonesAlongSegment, zones } from '../engine/input/Grid'
import {
  enqueueActivation, enqueueSustainRetune, cancelQueuedInputs,
} from '../engine/input/InputQueue'
import {
  releaseVoice, forceStopVoice, isRetunableSustainVoice,
  playPressVoice, retuneSustainVoice, liveVoices,
} from '../engine/audio/SamplePlayer'
import { setPlayQueuedHandler, inputQueue } from '../engine/audio/Scheduler'
import { barkPlaybackRate } from '../constants/music'
import { getAudioGraph } from '../engine/audio/AudioEngine'

// 共享指针状态 Map
export const pointers = new Map<number, PointerState>()
const inputVisualTimers = new Set<ReturnType<typeof setTimeout>>()

// 回调
let onHideControls: (() => void) | null = null
let onKickBark: (() => void) | null = null
let onOpenMouth: ((holdMs: number) => void) | null = null
let onSpawnEffect: ((zi: number, when: number) => void) | null = null

export function useInteraction() {
  function setHideControlsCallback(cb: () => void) { onHideControls = cb }

  // ── 队列消费（由调度器回调触发）──
  setPlayQueuedHandler((entry: InputEntry) => {
    const rate = barkPlaybackRate(entry.sample, entry.pitchTier)

    if (entry.kind === 'sustain-retune') {
      if (entry.voice && retuneSustainVoice(entry.voice, rate, entry.when)) {
        scheduleActivationVisual(entry.zone, entry.when)
      }
      return
    }

    const state = pointers.get(entry.pointerId)
    const stillHeld =
      state &&
      state.zone === entry.zone &&
      state.pendingEntryId === entry.id
    const voice = playPressVoice(entry.sample as 'da' | 'gou' | 'jiao', rate, entry.when)

    if (stillHeld) {
      state.pendingEntryId = null
      state.voice = voice
    } else if (voice) {
      // 已滑过或已松手的 jiao 只保留短音，不进入未来的长音循环
      releaseVoice(voice, true)
    }
    scheduleActivationVisual(entry.zone, entry.when)
  })

  function scheduleActivationVisual(zi: number, when: number) {
    const g = getAudioGraph()
    const now = g ? g.ctx.currentTime : performance.now() / 1000
    const waitMs = Math.max(0, (when - now) * 1000)
    const timer = setTimeout(() => {
      inputVisualTimers.delete(timer)
      onOpenMouth?.(280)
      onKickBark?.()
      onSpawnEffect?.(zi, g?.ctx.currentTime ?? performance.now() / 1000)
    }, waitMs)
    inputVisualTimers.add(timer)
  }

  // ── 回调设置 ──
  function setVisualCallbacks(
    kickBark: () => void,
    openMouth: (ms: number) => void,
    spawnEffect: (zi: number, when: number) => void,
  ) {
    onKickBark = kickBark
    onOpenMouth = openMouth
    onSpawnEffect = spawnEffect
  }

  // ── 内部函数 ──

  function retuneHeldJiao(pointerId: number, state: PointerState, zi: number): boolean {
    const z = zones[zi]
    if (!z || z.sample !== 'jiao' || !state.voice) return false
    if (!isRetunableSustainVoice(state.voice)) return false

    state.zone = zi
    state.pendingEntryId = null
    enqueueSustainRetune(zi, pointerId, z.sample, z.pitchTier, state.voice, pointers)
    return true
  }

  function enterZone(pointerId: number, state: PointerState, zi: number) {
    if (zi === state.zone) return
    if (retuneHeldJiao(pointerId, state, zi)) return

    if (state.voice) {
      releaseVoice(state.voice, true)
      state.voice = null
    }

    state.zone = zi
    const z = zones[zi]
    if (!z) return
    const entry = enqueueActivation(zi, pointerId, z.sample, z.pitchTier, pointers)
    state.pendingEntryId = entry.id
  }

  function tryActivate(stageEl: HTMLElement, pointerId: number, x: number, y: number, state: PointerState | null): PointerState {
    if (!state) {
      state = { zone: -1, voice: null, pendingEntryId: null, lastX: x, lastY: y }
      enterZone(pointerId, state, zoneIndex(stageEl, x, y))
      return state
    }

    for (const zi of zonesAlongSegment(stageEl, state.lastX, state.lastY, x, y)) {
      enterZone(pointerId, state, zi)
    }
    state.lastX = x
    state.lastY = y
    return state
  }

  // ── 事件处理 ──

  function handlePointerDown(stageEl: HTMLElement, e: PointerEvent, isStarted: boolean) {
    e.preventDefault()
    onHideControls?.()

    if (!isStarted) {
      pointers.set(e.pointerId, {
        zone: -1, voice: null, pendingEntryId: null,
        lastX: e.clientX, lastY: e.clientY,
      })
      return
    }

    try { stageEl.setPointerCapture(e.pointerId) } catch { /* ignore */ }
    pointers.set(e.pointerId, tryActivate(stageEl, e.pointerId, e.clientX, e.clientY, null))
  }

  function handlePointerMove(stageEl: HTMLElement, e: PointerEvent, isStarted: boolean) {
    if (!pointers.has(e.pointerId)) return
    if (!isStarted) return
    e.preventDefault()
    pointers.set(
      e.pointerId,
      tryActivate(stageEl, e.pointerId, e.clientX, e.clientY, pointers.get(e.pointerId)!)
    )
  }

  function endPointer(e: PointerEvent, musical: boolean) {
    const state = pointers.get(e.pointerId)
    if (state?.voice) {
      if (musical) releaseVoice(state.voice, true)
      else forceStopVoice(state.voice)
    }
    if (!musical) cancelQueuedInputs(e.pointerId)
    pointers.delete(e.pointerId)
    try {
      const target = e.target as HTMLElement
      if (target?.hasPointerCapture?.(e.pointerId)) target.releasePointerCapture(e.pointerId)
    } catch { /* ignore */ }
  }

  function handleBlur() {
    inputQueue.length = 0
    for (const timer of inputVisualTimers) clearTimeout(timer)
    inputVisualTimers.clear()
    pointers.clear()
    for (const voice of [...liveVoices]) {
      forceStopVoice(voice)
    }
  }

  return {
    pointers,
    setHideControlsCallback,
    setVisualCallbacks,
    handlePointerDown,
    handlePointerMove,
    endPointer,
    handleBlur,
  }
}
