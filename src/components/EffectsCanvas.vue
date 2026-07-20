<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'

const canvasEl = ref<HTMLCanvasElement | null>(null)
let ctx2d: CanvasRenderingContext2D | null = null

// 这些变量由外部 composeable 修改
let _fxW = 0, _fxH = 0

function getStageEl(): HTMLElement | null {
  return canvasEl.value?.closest('#stage') as HTMLElement | null ?? canvasEl.value?.parentElement ?? null
}

function resize() {
  const canvas = canvasEl.value
  if (!canvas) return
  const stageEl = getStageEl()
  if (!stageEl) return
  const dpr = Math.min(devicePixelRatio || 1, 2)
  const rect = stageEl.getBoundingClientRect()
  const w = Math.max(1, rect.width || stageEl.clientWidth || 1)
  const h = Math.max(1, rect.height || stageEl.clientHeight || 1)
  _fxW = w; _fxH = h
  const sceneUnit = w >= h ? h / 2 : w / 1.5
  stageEl.style.setProperty('--scene-unit', `${sceneUnit}px`)
  canvas.width = Math.round(w * dpr)
  canvas.height = Math.round(h * dpr)
  canvas.style.width = w + 'px'
  canvas.style.height = h + 'px'
  ctx2d = canvas.getContext('2d')
  ctx2d?.setTransform(dpr, 0, 0, dpr, 0, 0)
}

function getContext(): CanvasRenderingContext2D | null {
  return ctx2d
}

function getSize(): { w: number; h: number } {
  return { w: _fxW, h: _fxH }
}

let resizeObserver: ResizeObserver | null = null

onMounted(() => {
  resize()
  const stageEl = getStageEl()
  if (stageEl) {
    resizeObserver = new ResizeObserver(() => resize())
    resizeObserver.observe(stageEl)
  }
  window.addEventListener('resize', resize)
})

onUnmounted(() => {
  resizeObserver?.disconnect()
  window.removeEventListener('resize', resize)
})

defineExpose({ canvasEl, resize, getContext, getSize })
</script>

<template>
  <canvas id="fx" ref="canvasEl"></canvas>
</template>

<style scoped>
#fx {
  position: absolute;
  inset: 0;
  z-index: 3;
  pointer-events: none;
}
</style>
