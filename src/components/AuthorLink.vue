<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { CREATOR_URL } from '../constants/navigation'

// 两行文字拆分——MarkCup 字母由外部 beat 动画驱动
const authorNameLetters = ref<HTMLElement[]>([])
const labelSpans = ref<HTMLElement[]>([])

function splitText(el: HTMLElement | null, targetArray: { value: HTMLElement[] }) {
  if (!el) return
  const text = el.textContent || ''
  el.textContent = ''
  for (const char of text) {
    const span = document.createElement('span')
    span.className = 'author-letter'
    span.textContent = char === ' ' ? ' ' : char
    el.appendChild(span)
    targetArray.value.push(span)
  }
}

onMounted(() => {
  const labelEl = document.querySelector('.author-label') as HTMLElement | null
  const nameEl = document.querySelector('.author-name') as HTMLElement | null
  if (labelEl) splitText(labelEl, { value: [] }) // label 不需要记录
  if (nameEl) splitText(nameEl, authorNameLetters)
})

defineExpose({ authorNameLetters })
</script>

<template>
  <a
    id="author-link"
    :href="CREATOR_URL"
    target="_blank"
    rel="noopener"
    aria-label="打开作者哔哩哔哩主页"
  >
    <span class="author-copy" aria-hidden="true">
      <span class="author-label">Created by</span>
      <span class="author-name">MarkCup</span>
    </span>
  </a>
</template>

<style scoped>
#author-link {
  position: absolute;
  right: max(18px, env(safe-area-inset-right));
  bottom: max(16px, env(safe-area-inset-bottom));
  z-index: 30;
  padding: 10px 12px 11px;
  display: block;
  text-decoration: none;
  cursor: pointer;
  touch-action: manipulation;
  transition: transform .22s ease;
}
.author-copy {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  width: 124px;
  gap: 5px;
}
.author-label,
.author-name {
  width: 100%;
  display: flex;
  align-items: baseline;
  justify-content: space-between;
}
.author-label {
  color: rgba(255, 180, 0, .78);
  font: 600 9px/1 "PingFang SC", "Microsoft YaHei", system-ui, sans-serif;
  letter-spacing: 0;
  text-transform: uppercase;
  white-space: nowrap;
  transform-origin: 50% 70%;
  transform:
    translateY(var(--author-lift, 0px))
    scale(var(--author-rhythm-scale, 1));
  transition: color .22s ease;
}
.author-name {
  width: calc(100% + 6px);
  margin-left: -3px;
  color: var(--amber, #ffb400);
  font: 700 20px/1.15 "Noto Serif SC", "Songti SC", SimSun, serif;
  letter-spacing: 0;
  white-space: nowrap;
  transition: color .22s ease;
}
.author-letter {
  display: inline-block;
  transform-origin: 50% 72%;
  will-change: transform;
}
@media (hover: hover) {
  #author-link:hover { transform: translateY(-2px); }
  #author-link:hover .author-label,
  #author-link:hover .author-name { color: #d88f00; }
}
#author-link:focus-visible {
  outline: 2px solid rgba(62, 123, 250, .35);
  outline-offset: 2px;
}
@media (max-width: 430px) {
  #author-link {
    right: max(10px, env(safe-area-inset-right));
    bottom: max(10px, env(safe-area-inset-bottom));
    min-width: 0;
    max-width: calc(100% - 20px);
    padding: 8px 9px 7px 12px;
  }
  .author-copy { width: 106px; }
  .author-name {
    width: calc(100% + 4px);
    margin-left: -2px;
    font-size: 15px;
  }
}
</style>
