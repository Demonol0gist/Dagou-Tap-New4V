<script setup lang="ts">
defineProps<{
  bodyTransform: string
  barkPopTransform: string
  jellyTransform: string
  jellyFilter: string
  barkImage: boolean
}>()
</script>

<template>
  <div id="dog" :style="{ transform: bodyTransform }">
    <div id="dog-inner" :class="{ 'bark-image': barkImage }" :style="{ transform: barkPopTransform }">
      <div id="dog-jelly" :style="{ transform: jellyTransform, filter: jellyFilter || undefined }">
        <img
          id="dog-close"
          src="/Image/dagou_close_mouth.png"
          alt="大狗"
          draggable="false"
        />
        <img
          id="dog-open"
          src="/Image/dagou_open_mouth.png"
          alt=""
          draggable="false"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
#dog {
  position: absolute;
  inset: 0;
  z-index: 6;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  will-change: transform;
  transform-origin: 50% 62%;
}
#dog-inner {
  position: relative;
  width: var(--scene-unit);
  will-change: transform;
}
#dog-jelly {
  position: relative;
  will-change: transform, filter;
}
#dog-inner img {
  width: 100%;
  display: block;
  filter: drop-shadow(0 18px 40px rgba(135, 131, 126, .4));
}
#dog-open {
  position: absolute;
  left: 0; top: 0;
  opacity: 0;
  transition: opacity .08s linear;
}
:global(#dog-inner.bark-image #dog-open) { opacity: 1; }
</style>
