<script setup lang="ts">
defineProps<{
  visible: boolean
  loadingText: string
}>()

defineEmits<{
  click: []
}>()
</script>

<template>
  <div
    id="overlay"
    :class="{ hide: !visible }"
    @click="$emit('click')"
  >
    <div class="title">大狗<em>Tap</em></div>
    <div class="sub">{{ loadingText }}</div>
  </div>
</template>

<style scoped>
#overlay {
  position: absolute;
  inset: 0;
  z-index: 10;
  display: flex;
  flex-direction: column;
  gap: 2.2vmin;
  align-items: center;
  justify-content: center;
  background: rgba(255, 242, 220, .9);
  transition: opacity .5s ease;
  cursor: pointer;
}
#overlay.hide {
  opacity: 0;
  pointer-events: none;
}
#overlay .title {
  font-size: clamp(34px, 8vmin, 72px);
  font-weight: 900;
  letter-spacing: .18em;
  color: var(--amber, #ffb400);
}
#overlay .title em {
  font-style: normal;
  color: var(--gray, #87837e);
}
#overlay .sub {
  font-size: clamp(13px, 2.4vmin, 18px);
  letter-spacing: .5em;
  color: var(--gray, #87837e);
  animation: pulse 1.6s ease-in-out infinite;
}
@keyframes pulse { 50% { opacity: .35; } }
</style>
