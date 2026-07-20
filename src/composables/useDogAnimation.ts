/* ============================================================
 * useDogAnimation — 大狗弹簧动画、张嘴、果冻层
 * ============================================================ */

import { ref, readonly } from 'vue'
import { createSpring, stepSpring, expSmooth, jitter } from '../engine/animation/Spring'
import type { Voice } from '../types'

const BARK_STIFFNESS = 320
const BARK_DAMPING = 13
const BARK_KICK = 5.2
const BARK_KICK_MAX = 9
const JELLY_STIFFNESS = 55
const JELLY_DAMPING = 7

// 大狗律动（节拍驱动）
const bodyTransform = ref('')
// 叫弹跳
const barkPopTransform = ref('')
// 果冻层
const jellyTransform = ref('')
const jellyFilter = ref('')
// 张嘴图片
const showBarkImage = ref(false)

// 弹簧状态
const barkSpring = createSpring(0, 0)
const jellySpring = createSpring(1, 0)
let mouthPopped = false
let holding = false
let holdLevel = 0
let lastTick = 0
let mouthTimer: ReturnType<typeof setTimeout> | null = null
let mouthVoice: Voice | null = null

export function useDogAnimation() {
  function openMouth(holdMs: number) {
    mouthPopped = true
    showBarkImage.value = true
    if (mouthTimer) clearTimeout(mouthTimer)
    mouthTimer = setTimeout(() => {
      if (!mouthVoice) {
        mouthPopped = false
        showBarkImage.value = false
      }
    }, holdMs)
  }

  function lockMouth(voice: Voice) {
    mouthVoice = voice
    if (mouthTimer) clearTimeout(mouthTimer)
    mouthPopped = true
    showBarkImage.value = true
    holding = true
  }

  function unlockMouth(voice: Voice, holdMs: number) {
    if (mouthVoice !== voice) return
    mouthVoice = null
    holding = false
    openMouth(holdMs)
  }

  function kickBark() {
    barkSpring.velocity = Math.min(barkSpring.velocity + BARK_KICK, BARK_KICK_MAX)
  }

  function tick(now: number, audioTime: number, beatPulse: number, isStarted: boolean, sfxMuted: boolean) {
    const dt = Math.min(0.05, Math.max(0.001, now - lastTick))
    lastTick = now

    // 大狗律动
    if (isStarted && audioTime > 0) {
      const sway = Math.sin((audioTime / (60 / 128 * 2)) * Math.PI * 2)
      bodyTransform.value =
        `translate(${(sway * 5).toFixed(2)}px, ${(-9 * beatPulse).toFixed(2)}px)` +
        ` rotate(${(sway * 2.4).toFixed(2)}deg)` +
        ` scale(${(1 + 0.06 * beatPulse).toFixed(4)}, ${(1 - 0.05 * beatPulse).toFixed(4)})`
    } else {
      bodyTransform.value = ''
    }

    // 叫弹跳弹簧
    const popTarget = mouthPopped ? 1 : 0
    stepSpring(barkSpring, popTarget, BARK_STIFFNESS, BARK_DAMPING, dt, 10)
    barkPopTransform.value =
      `scale(${(1 + 0.17 * barkSpring.position).toFixed(4)}) rotate(${(-3.5 * barkSpring.position).toFixed(2)}deg)`

    // 张嘴图片
    showBarkImage.value = mouthPopped && !sfxMuted

    // 长按果冻
    const holdTarget = holding ? 1 : 0
    const tau = holding ? 1.1 : 0.22
    holdLevel = expSmooth(holdLevel, holdTarget, tau, dt)

    stepSpring(jellySpring, 1 + 0.16 * holdLevel, JELLY_STIFFNESS, JELLY_DAMPING, dt)

    const amp = 6 * holdLevel
    const jx = jitter(now, amp * 0.55, [120, 197], [0, 1.7], [1, 0.6])
    const jy = jitter(now, amp * 0.55, [128, 233], [0.6, 3.1], [1, 0.6])
    const jr = jitter(now, 2.4 * holdLevel, [108, 181], [2.2, 0], [1, 0.5])
    jellyTransform.value =
      `translate(${jx.toFixed(2)}px, ${jy.toFixed(2)}px)` +
      ` rotate(${jr.toFixed(2)}deg) scale(${jellySpring.position.toFixed(4)})`

    if (holdLevel > 0.004) {
      jellyFilter.value =
        `hue-rotate(${(-42 * holdLevel).toFixed(1)}deg)` +
        ` saturate(${(1 + 0.7 * holdLevel).toFixed(3)})` +
        ` brightness(${(1 + 0.04 * holdLevel).toFixed(3)})`
    } else {
      jellyFilter.value = ''
    }
  }

  return {
    bodyTransform,
    barkPopTransform,
    jellyTransform,
    jellyFilter,
    showBarkImage,
    openMouth,
    lockMouth,
    unlockMouth,
    kickBark,
    tick,
    mouthPopped,
    isHolding: () => holding,
  }
}
