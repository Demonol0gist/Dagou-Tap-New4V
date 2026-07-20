<script setup lang="ts">
import Stage from './components/Stage.vue'
</script>

<template>
  <Stage />
</template>

<style>
/* ── 全局样式 / CSS 变量 ── */
:root {
  --cream: #fff2dc;
  --amber: #ffb400;
  --gray:  #87837e;
  --coral: #ff5a5f;
  --teal:  #16c2a3;
  --blue:  #3e7bfa;
}
* { margin: 0; padding: 0; box-sizing: border-box; }
html, body { height: 100%; overflow: hidden; }
body {
  font-family: "PingFang SC", "Microsoft YaHei", system-ui, sans-serif;
  background: var(--cream);
  color: var(--gray);
  -webkit-tap-highlight-color: transparent;
  user-select: none;
  -webkit-user-select: none;
  touch-action: none;
}
</style>
