/* ============================================================
 * useAudio — 音频系统初始化和总控
 * ============================================================ */

import { ref, readonly } from 'vue'
import { initAudio, getAudioGraph, setBusMuted, setMasterMuted } from '../engine/audio/AudioEngine'
import { loadSamples } from '../engine/audio/SampleLoader'
import { startScheduler } from '../engine/audio/Scheduler'
import { setMouthCallbacks, updateSustainClaims, liveVoices, forceStopVoice } from '../engine/audio/SamplePlayer'
import type { Voice } from '../types'

const started = ref(false)
const bgmMuted = ref(false)
const sfxMuted = ref(false)
const navigationMuted = ref(false)
const loading = ref(false)

// 从 sessionStorage 恢复导航静音状态
try {
  navigationMuted.value = window.sessionStorage.getItem('dagou-navigation-muted') === '1'
} catch { /* ignore */ }

export function useAudio() {
  function setBusMute(bus: 'bgm' | 'sfx', muted: boolean) {
    const graph = getAudioGraph()
    if (!graph) return
    const busNode = bus === 'bgm' ? graph.bgmBus : graph.sfxBus
    setBusMuted(busNode, muted)
  }

  function setNavigationMute(muted: boolean) {
    navigationMuted.value = muted
    try {
      if (muted) window.sessionStorage.setItem('dagou-navigation-muted', '1')
      else window.sessionStorage.removeItem('dagou-navigation-muted')
    } catch { /* ignore */ }
    setMasterMuted(muted)
  }

  function restoreAfterNavigation() {
    if (navigationMuted.value) setNavigationMute(false)
  }

  function toggleMusic() {
    bgmMuted.value = !bgmMuted.value
    setBusMute('bgm', bgmMuted.value)
  }

  function toggleSoundEffects() {
    sfxMuted.value = !sfxMuted.value
    setBusMute('sfx', sfxMuted.value)
  }

  async function start(
    mouthLock: (v: Voice) => void,
    mouthUnlock: (v: Voice, ms: number) => void,
    mouthOpen: (ms: number) => void
  ): Promise<void> {
    if (started.value || loading.value) return // 防止重复启动
    loading.value = true

    try {
      initAudio(navigationMuted.value)
      const graph = getAudioGraph()!
      if (graph.ctx.state === 'suspended') await graph.ctx.resume()
      await loadSamples()

      setBusMute('bgm', false)
      setBusMute('sfx', false)

      setMouthCallbacks(mouthLock, mouthUnlock, mouthOpen)
      startScheduler()

      started.value = true
    } catch (err) {
      console.error('[大狗Tap] 音频加载失败:', err)
      throw err
    } finally {
      loading.value = false
    }
  }

  function tickSustainClaims(audioNow: number) {
    updateSustainClaims(audioNow)
  }

  function stopAll() {
    for (const voice of [...liveVoices]) forceStopVoice(voice)
  }

  return {
    started: readonly(started),
    bgmMuted: readonly(bgmMuted),
    sfxMuted: readonly(sfxMuted),
    navigationMuted: readonly(navigationMuted),
    loading: readonly(loading),
    start,
    toggleMusic,
    toggleSoundEffects,
    setNavigationMute,
    restoreAfterNavigation,
    tickSustainClaims,
    stopAll,
  }
}
