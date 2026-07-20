<script setup lang="ts">
import { computed } from 'vue'
import ControlButton from './ControlButton.vue'

const props = defineProps<{
  visible: boolean
  bgmMuted: boolean
  sfxMuted: boolean
}>()

const emit = defineEmits<{
  toggleMusic: []
  toggleSoundEffects: []
  openVideo: []
  pointerEnter: [e: PointerEvent]
}>()

const musicAriaLabel = computed(() => `${props.bgmMuted ? '开启' : '关闭'}音乐`)
const sfxAriaLabel = computed(() => `${props.sfxMuted ? '开启' : '关闭'}音效`)
</script>

<template>
  <div
    id="top-controls"
    :class="{ 'is-visible': visible }"
    aria-label="声音与导航控制"
  >
    <div id="audio-controls" class="control-group">
      <ControlButton
        :muted="bgmMuted"
        :aria-label="musicAriaLabel"
        @click="emit('toggleMusic')"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M9 18V5l10-2v13" />
          <circle cx="6" cy="18" r="3" />
          <circle cx="16" cy="16" r="3" />
          <path class="mute-slash" d="M4 3l16 18" />
        </svg>
        <span>音乐</span>
      </ControlButton>
      <ControlButton
        :muted="sfxMuted"
        :aria-label="sfxAriaLabel"
        @click="emit('toggleSoundEffects')"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M5 9v6h4l5 4V5L9 9H5z" />
          <path d="M17 9.5a4 4 0 010 5" />
          <path class="mute-slash" d="M4 3l16 18" />
        </svg>
        <span>音效</span>
      </ControlButton>
    </div>
    <ControlButton
      id="video-button"
      aria-label="打开哔哩哔哩视频 BV1kNKU6REBg"
      style="--btn-edge: rgba(255, 180, 0, .88); color: #765f41"
      @click="emit('openVideo')"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="3" y="5" width="18" height="14" rx="3" />
        <path d="M10 9l5 3-5 3z" />
      </svg>
      <span>视频</span>
    </ControlButton>
  </div>
</template>

<style scoped>
#top-controls {
  position: absolute;
  top: max(14px, env(safe-area-inset-top));
  left: max(14px, env(safe-area-inset-left));
  right: max(14px, env(safe-area-inset-right));
  z-index: 20;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  opacity: 0;
  transform: translateY(-8px);
  pointer-events: none;
  filter: drop-shadow(0 6px 14px rgba(135, 131, 126, .22));
  transition: opacity .5s ease, transform .5s cubic-bezier(.2, .8, .2, 1);
}
#top-controls.is-visible {
  opacity: 1;
  transform: translateY(0);
  pointer-events: auto;
}
.control-group {
  display: flex;
  gap: 8px;
}
@media (max-width: 430px) {
  #top-controls {
    top: max(10px, env(safe-area-inset-top));
    left: max(10px, env(safe-area-inset-left));
    right: max(10px, env(safe-area-inset-right));
  }
  .control-group :deep(span) { display: none; }
  #video-button :deep(span) { display: none; }
}
@media (hover: hover) {
  #video-button:hover { --btn-fill: rgba(255, 180, 0, .18); }
}
</style>
