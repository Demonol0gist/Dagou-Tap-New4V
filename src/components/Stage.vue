<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import EffectsCanvas from './EffectsCanvas.vue'
import DogCharacter from './DogCharacter.vue'
import TopControls from './TopControls.vue'
import AuthorLink from './AuthorLink.vue'
import StartOverlay from './StartOverlay.vue'
import ZoneFlash from './ZoneFlash.vue'
import { useAudio } from '../composables/useAudio'
import { useInteraction } from '../composables/useInteraction'
import { useDogAnimation } from '../composables/useDogAnimation'
import { useRhythm } from '../composables/useRhythm'
import { useControls, setInteractingChecker } from '../composables/useControls'
import { buildGrid, cols, rows } from '../engine/input/Grid'
import { setFlashZoneCallback } from '../engine/input/InputQueue'
import { getBeatPosition } from '../engine/audio/Scheduler'
import { setBeatP, beatP, fxFrame, spawnEffect } from '../engine/effects/EffectEngine'
import { CREATOR_MID, CREATOR_URL, FEATURED_BVID, FEATURED_VIDEO_URL } from '../constants/navigation'
import { loadBgmFromFile, removeCustomBgm, restoreCustomBgm, hasBgm } from '../engine/audio/CustomBgm'

// ── Composables ──
const audio = useAudio()
const interaction = useInteraction()
const dog = useDogAnimation()
const rhythm = useRhythm()
const controls = useControls()

// ── 自定义 BGM 状态 ──
const hasCustomBgm = ref(hasBgm())

// ── Refs ──
const stageEl = ref<HTMLElement | null>(null)
const effectsCanvas = ref<InstanceType<typeof EffectsCanvas> | null>(null)
const zoneFlashComp = ref<InstanceType<typeof ZoneFlash> | null>(null)
const authorLinkComp = ref<InstanceType<typeof AuthorLink> | null>(null)
const overlayVisible = ref(true)
const loadingText = ref('点 击 任 意 位 置 开 始')

// ── 导航 ──
async function navigateWithToy(type: string, id: string, fallbackUrl: string, _label: string) {
  try {
    if (window.toy && typeof window.toy.navigate === 'function') {
      await window.toy.navigate({ type, id })
      return
    }
  } catch (e) { console.warn('[大狗Tap] Toy 导航不可用，改用浏览器跳转。', e) }
  window.location.assign(fallbackUrl)
}

function openCreatorSpace() {
  audio.setNavigationMute(true)
  navigateWithToy('space', CREATOR_MID, CREATOR_URL, '主页')
}

function openFeaturedVideo() {
  audio.setNavigationMute(true)
  navigateWithToy('video', FEATURED_BVID, FEATURED_VIDEO_URL, '视频')
}

// ── 闪光回调 ──
setFlashZoneCallback((zi: number) => {
  zoneFlashComp.value?.flashZone(zi, cols, rows)
})

// ── 视觉回调（由 useInteraction 的调度器回调中触发）──
interaction.setVisualCallbacks(
  () => dog.kickBark(),
  (ms) => dog.openMouth(ms),
  (zi, when) => spawnEffect(zi, when),
)

// ── 控制栏显隐 guard：交互中或长按时不显示 ──
setInteractingChecker(() => interaction.pointers.size > 0 || dog.isHolding())

// ── 交互回调 ──
interaction.setHideControlsCallback(() => {
  controls.hideControlsUntilIdle()
})

// ── 自定义 BGM ──
async function onUploadBgm(file: File) {
  try {
    await loadBgmFromFile(file) // 内部已调用 playCustomBgm()
    hasCustomBgm.value = true
  } catch (err) {
    console.error('[大狗Tap] BGM 上传失败:', err)
  }
}

async function onRemoveBgm() {
  await removeCustomBgm()
  hasCustomBgm.value = false
}

// ── 指针事件 ──
function onPointerDown(e: PointerEvent) {
  const target = e.target as Element
  if (target?.closest('#music-toggle, #sfx-toggle')) return
  audio.restoreAfterNavigation()

  // 兜底：如果 AudioContext 被浏览器挂起，尝试恢复
  if (audio.started.value && !audio.ensureContextRunning()) {
    return
  }

  if (!audio.started.value) {
    interaction.handlePointerDown(stageEl.value!, e, false)
    startApp()
    return
  }
  interaction.handlePointerDown(stageEl.value!, e, true)
}

function onPointerMove(e: PointerEvent) {
  interaction.handlePointerMove(stageEl.value!, e, audio.started.value)
}

// ── 开始 ──
async function startApp() {
  if (audio.started.value) return
  loadingText.value = '狗 叫 加 载 中 …'
  try {
    await audio.start(dog.lockMouth, dog.unlockMouth, dog.openMouth)
    // 尝试恢复已保存的自定义 BGM（内部自动播放）
    restoreCustomBgm().then(ok => { hasCustomBgm.value = ok })
    overlayVisible.value = false
    controls.hideControlsUntilIdle()
  } catch (err) {
    console.error('[大狗Tap] 启动失败:', err)
    loadingText.value = '加 载 失 败 · ' + (audio.lastError.value || '点 击 重 试')
  }
}

function onOverlayClick() {
  // 如果已经启动，直接关闭遮罩（修复"遮罩重新出现且无法关闭"）
  if (audio.started.value) {
    overlayVisible.value = false
    return
  }
  startApp()
}

// ── tick 循环 ──
function tick() {
  requestAnimationFrame(tick)

  const now = performance.now() / 1000
  const audioCtxTime = audio.started.value ? (getBeatPosition() !== null ? performance.now() / 1000 : 0) : 0

  // 更新节拍脉冲
  if (audio.started.value) {
    const bp = getBeatPosition()
    if (bp !== null) {
      const phase = ((bp % 1) + 1) % 1
      setBeatP(Math.pow(1 - phase, 2.4))
    }
  }

  // 小狗动画
  dog.tick(now, audioCtxTime, beatP, audio.started.value, audio.sfxMuted.value)

  // 特效渲染
  const ctx = effectsCanvas.value?.getContext()
  if (ctx) {
    fxFrame(ctx, now)
  }

  // 延音声明更新
  if (audio.started.value && audioCtxTime) {
    audio.tickSustainClaims(audioCtxTime)
  }

  // UI 律动
  const musicBtn = document.getElementById('music-toggle')
  const sfxBtn = document.getElementById('sfx-toggle')
  const videoBtn = document.getElementById('video-button')
  const authorLinkEl = document.getElementById('author-link')
  rhythm.updateUiRhythm(
    musicBtn, sfxBtn, videoBtn, authorLinkEl,
    authorLinkComp.value?.authorNameLetters ?? [],
    audio.bgmMuted.value, audio.sfxMuted.value,
  )
}

// ── 生命周期 ──
onMounted(() => {
  buildGrid(stageEl.value!)
  effectsCanvas.value?.resize()
  controls.showControls()
  requestAnimationFrame(tick)

  // 全局事件
  window.addEventListener('pointerup', (e: PointerEvent) => interaction.endPointer(e, true))
  window.addEventListener('pointercancel', (e: PointerEvent) => interaction.endPointer(e, false))
  window.addEventListener('blur', () => interaction.handleBlur())
  window.addEventListener('contextmenu', (e: Event) => e.preventDefault())

  // 按钮 hover 加速显示
  for (const btn of document.querySelectorAll('#top-controls button')) {
    btn.addEventListener('pointerenter', (e: Event) => {
      if ((e as PointerEvent).pointerType === 'mouse') controls.accelerateControlsReveal()
    })
    // 防止按钮事件冒泡到 stage
    for (const evt of ['pointerdown', 'pointermove', 'pointerup', 'click']) {
      btn.addEventListener(evt, (e: Event) => e.stopPropagation())
    }
  }

  // 作者链接
  const authorEl = document.getElementById('author-link')
  if (authorEl) {
    authorEl.addEventListener('click', (e: Event) => {
      e.preventDefault()
      e.stopPropagation()
      openCreatorSpace()
    })
    for (const evt of ['pointerdown', 'pointermove', 'pointerup']) {
      authorEl.addEventListener(evt, (e: Event) => e.stopPropagation())
    }
  }

  // resize
  function onResize() {
    effectsCanvas.value?.resize()
    setTimeout(() => buildGrid(stageEl.value!), 150)
  }
  window.addEventListener('resize', onResize)
  if (window.ResizeObserver && stageEl.value) {
    const observer = new ResizeObserver(onResize)
    observer.observe(stageEl.value)
  }

  // 初始按钮状态
  controls.updateMuteButton(document.getElementById('music-toggle'), audio.bgmMuted.value, '音乐')
  controls.updateMuteButton(document.getElementById('sfx-toggle'), audio.sfxMuted.value, '音效')
})

onUnmounted(() => {
  audio.stopAll()
})
</script>

<template>
  <div
    id="stage"
    ref="stageEl"
    @pointerdown.prevent="onPointerDown"
    @pointermove.prevent="onPointerMove"
  >
    <EffectsCanvas ref="effectsCanvas" />
    <ZoneFlash ref="zoneFlashComp" />
    <DogCharacter
      :body-transform="dog.bodyTransform.value"
      :bark-pop-transform="dog.barkPopTransform.value"
      :jelly-transform="dog.jellyTransform.value"
      :jelly-filter="dog.jellyFilter.value"
      :bark-image="dog.showBarkImage.value"
    />
    <TopControls
      :visible="controls.controlsVisible.value"
      :bgm-muted="audio.bgmMuted.value"
      :sfx-muted="audio.sfxMuted.value"
      :has-custom-bgm="hasCustomBgm"
      @toggle-music="audio.toggleMusic"
      @toggle-sound-effects="audio.toggleSoundEffects"
      @open-video="openFeaturedVideo"
      @upload-bgm="onUploadBgm"
      @remove-bgm="onRemoveBgm"
    />
    <AuthorLink v-show="!audio.started.value" ref="authorLinkComp" />
    <div v-show="audio.started.value" class="fork-credit">Fork By Demonologist</div>
    <StartOverlay
      :visible="overlayVisible"
      :loading-text="loadingText"
      @click="onOverlayClick"
    />
  </div>
</template>

<style scoped>
#stage {
  position: fixed;
  inset: 0;
  overflow: hidden;
  isolation: isolate;
  background: var(--cream, #fff2dc);
  --scene-unit: 200px;
}
.fork-credit {
  position: absolute;
  right: max(18px, env(safe-area-inset-right));
  bottom: max(16px, env(safe-area-inset-bottom));
  z-index: 30;
  padding: 10px 12px 11px;
  color: rgba(135, 131, 126, .6);
  font: 600 10px/1 "PingFang SC", "Microsoft YaHei", system-ui, sans-serif;
  letter-spacing: .05em;
  pointer-events: none;
  user-select: none;
}
@media (max-width: 430px) {
  .fork-credit {
    right: max(10px, env(safe-area-inset-right));
    bottom: max(10px, env(safe-area-inset-bottom));
    font-size: 9px;
    padding: 8px 9px 7px 12px;
  }
}
</style>
