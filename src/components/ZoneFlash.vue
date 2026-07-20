<script setup lang="ts">
import { ref } from 'vue'

const flashLayer = ref<HTMLElement | null>(null)

/** 在指定分区显示闪光动画 */
function flashZone(zi: number, cols: number, rows: number) {
  const el = flashLayer.value
  if (!el) return
  const r = (zi / cols) | 0, c = zi % cols
  const div = document.createElement('div')
  div.className = 'zone-flash'
  div.style.left   = `calc(${c * 100 / cols}% + 3px)`
  div.style.top    = `calc(${r * 100 / rows}% + 3px)`
  div.style.width  = `calc(${100 / cols}% - 6px)`
  div.style.height = `calc(${100 / rows}% - 6px)`
  div.addEventListener('animationend', () => div.remove())
  el.appendChild(div)
}

defineExpose({ flashZone })
</script>

<template>
  <div id="zoneflash" ref="flashLayer"></div>
</template>

<style scoped>
#zoneflash {
  position: absolute;
  inset: 0;
  z-index: 5;
  pointer-events: none;
}
:global(.zone-flash) {
  position: absolute;
  background: #fff;
  border-radius: 2vmin;
  opacity: 0;
  animation: zoneFade .45s ease-out forwards;
}
@keyframes zoneFade {
  0%   { opacity: .45; }
  100% { opacity: 0; }
}
</style>
