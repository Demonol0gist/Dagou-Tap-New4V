<script setup lang="ts">
defineProps<{
  muted?: boolean
  ariaLabel: string
}>()
</script>

<template>
  <button
    class="control-button"
    :class="{ 'is-muted': muted }"
    type="button"
    :aria-label="ariaLabel"
    :aria-pressed="String(!!muted)"
    :title="ariaLabel"
  >
    <slot />
  </button>
</template>

<style scoped>
.control-button {
  --btn-edge: rgba(135, 131, 126, .72);
  --btn-fill: rgba(255, 242, 220, .92);
  position: relative;
  min-width: 68px;
  min-height: 44px;
  padding: 8px 12px;
  border: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  color: var(--gray, #87837e);
  background: var(--btn-edge);
  clip-path: polygon(10px 0, calc(100% - 10px) 0, 100% 10px, 100% calc(100% - 10px),
                     calc(100% - 10px) 100%, 10px 100%, 0 calc(100% - 10px), 0 10px);
  font: 700 13px/1 "PingFang SC", "Microsoft YaHei", system-ui, sans-serif;
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
  transform: scale(var(--rhythm-scale, 1));
  transition: color .2s ease, background .2s ease;
}
.control-button::before {
  content: "";
  position: absolute;
  inset: 2px;
  z-index: -1;
  background: var(--btn-fill);
  clip-path: polygon(8px 0, calc(100% - 8px) 0, 100% 8px, 100% calc(100% - 8px),
                     calc(100% - 8px) 100%, 8px 100%, 0 calc(100% - 8px), 0 8px);
  transition: background .2s ease;
}
.control-button:active { transform: scale(.94); }
.control-button:focus-visible {
  outline: 3px solid rgba(62, 123, 250, .38);
  outline-offset: 2px;
}
@media (hover: hover) {
  .control-button:hover { --btn-edge: rgba(255, 180, 0, .85); }
}
.control-button svg {
  width: 20px;
  height: 20px;
  overflow: visible;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.control-button :slotted(.mute-slash),
.control-button .mute-slash {
  opacity: 0;
  stroke: var(--coral, #ff5a5f);
  stroke-width: 2.6;
  transition: opacity .2s ease;
}
.control-button.is-muted {
  --btn-edge: rgba(255, 90, 95, .68);
  --btn-fill: rgba(255, 255, 255, .94);
  color: var(--coral, #ff5a5f);
}
.control-button.is-muted :slotted(.mute-slash),
.control-button.is-muted .mute-slash { opacity: 1; }
@media (max-width: 430px) {
  .control-button {
    min-width: 44px;
    padding-inline: 10px;
  }
}
</style>
