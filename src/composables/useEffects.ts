/* ============================================================
 * useEffects — 特效引擎 composable
 * ============================================================ */

import { ref, onMounted, onUnmounted } from 'vue'
import {
  fxW, fxH, fxList, beatP, setFxSize,
  fxFrame, spawnEffect,
  cx0, cy0,
} from '../engine/effects/EffectEngine'

export function useEffects() {
  const canvasRef = ref<HTMLCanvasElement | null>(null)

  function getStageEl(): HTMLElement | null {
    return canvasRef.value?.closest('#stage') as HTMLElement | null ?? canvasRef.value?.parentElement ?? null
  }

  function resize() {
    const canvas = canvasRef.value
    if (!canvas) return
    const stageEl = getStageEl()
    if (!stageEl) return
    const dpr = Math.min(devicePixelRatio || 1, 2)
    const rect = stageEl.getBoundingClientRect()
    const w = Math.max(1, rect.width || stageEl.clientWidth || 1)
    const h = Math.max(1, rect.height || stageEl.clientHeight || 1)
    setFxSize(w, h)
    const sceneUnit = w >= h ? h / 2 : w / 1.5
    stageEl.style.setProperty('--scene-unit', `${sceneUnit}px`)
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
    canvas.style.width = w + 'px'
    canvas.style.height = h + 'px'
    const ctx2d = canvas.getContext('2d')
    ctx2d?.setTransform(dpr, 0, 0, dpr, 0, 0)
    // 活跃特效重新对齐中心
    for (const e of fxList) { e.cx = cx0(); e.cy = cy0() }
  }

  function triggerEffect(zi: number, when: number) {
    spawnEffect(zi, when)
  }

  return {
    canvasRef,
    resize,
    triggerEffect,
    fxW,
    fxH,
    beatP,
  }
}
