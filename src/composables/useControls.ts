/* ============================================================
 * useControls — 控制栏可见性、静音状态
 * ============================================================ */

import { ref } from 'vue'
import { CONTROLS_IDLE_MS, CONTROLS_HOVER_IDLE_MS } from '../constants/navigation'

let isInteracting: (() => boolean) | null = null

export function setInteractingChecker(fn: () => boolean) { isInteracting = fn }

export function useControls() {
  const controlsVisible = ref(true)
  let idleTimer: ReturnType<typeof setTimeout> | null = null

  function showControls() {
    // 原版 guard：交互中或长按时不显示控制栏
    if (isInteracting?.()) return
    controlsVisible.value = true
  }

  function hideControlsUntilIdle() {
    controlsVisible.value = false
    if (idleTimer) clearTimeout(idleTimer)
    idleTimer = setTimeout(showControls, CONTROLS_IDLE_MS)
  }

  function accelerateControlsReveal() {
    if (controlsVisible.value) return
    if (idleTimer) clearTimeout(idleTimer)
    idleTimer = setTimeout(showControls, CONTROLS_HOVER_IDLE_MS)
  }

  function updateMuteButton(button: HTMLElement | null, muted: boolean, label: string) {
    if (!button) return
    const action = muted ? '开启' : '关闭'
    button.classList.toggle('is-muted', muted)
    button.setAttribute('aria-pressed', String(muted))
    button.setAttribute('aria-label', `${action}${label}`)
    button.title = `${action}${label}`
  }

  return {
    controlsVisible,
    showControls,
    hideControlsUntilIdle,
    accelerateControlsReveal,
    updateMuteButton,
  }
}
