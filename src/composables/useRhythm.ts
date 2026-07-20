/* ============================================================
 * useRhythm — 节拍追踪 + UI 律动脉冲
 * ============================================================ */

import { SPB } from '../constants/music'
import { getBeatPosition } from '../engine/audio/Scheduler'

const reduceUiMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function useRhythm() {
  function getUiBeatPosition(): number | null {
    return getBeatPosition()
  }

  /** 设置元素的 --rhythm-scale CSS 变量 */
  function setRhythmScale(el: HTMLElement, pulse: number, amount: number) {
    el.style.setProperty('--rhythm-scale', (1 + pulse * amount).toFixed(4))
  }

  /** 更新 UI 律动 */
  function updateUiRhythm(
    musicToggle: HTMLElement | null,
    sfxToggle: HTMLElement | null,
    videoButton: HTMLElement | null,
    authorLink: HTMLElement | null,
    authorNameLetters: HTMLElement[],
    bgmMuted: boolean,
    sfxMuted: boolean
  ) {
    const beatPosition = getUiBeatPosition()
    if (!Number.isFinite(beatPosition)) {
      if (musicToggle) setRhythmScale(musicToggle, 0, 0.075)
      if (sfxToggle) setRhythmScale(sfxToggle, 0, 0.075)
      if (videoButton) setRhythmScale(videoButton, 0, 0.075)
      if (authorLink) {
        authorLink.style.setProperty('--author-rhythm-scale', '1')
        authorLink.style.setProperty('--author-lift', '0px')
      }
      updateAuthorNameLetters(authorNameLetters, -1, 0)
      return
    }

    const phase = ((beatPosition! % 1) + 1) % 1
    const beatIndex = Math.floor(beatPosition!)
    const pulse = reduceUiMotion ? 0 : Math.pow(1 - phase, 4.5)
    let musicPulse = 0
    let sfxPulse = 0

    if (!bgmMuted && !sfxMuted) {
      if (((beatIndex % 2) + 2) % 2 === 0) musicPulse = pulse
      else sfxPulse = pulse
    } else if (!bgmMuted) {
      musicPulse = pulse
    } else if (!sfxMuted) {
      sfxPulse = pulse
    }

    if (musicToggle) setRhythmScale(musicToggle, musicPulse, 0.075)
    if (sfxToggle) setRhythmScale(sfxToggle, sfxPulse, 0.075)
    if (videoButton) setRhythmScale(videoButton, pulse, 0.075)
    if (authorLink) {
      authorLink.style.setProperty('--author-rhythm-scale', (1 + pulse * 0.032).toFixed(4))
      authorLink.style.setProperty('--author-lift', `${(-pulse * 1.4).toFixed(3)}px`)
    }
    updateAuthorNameLetters(authorNameLetters, beatIndex, pulse)
  }

  function updateAuthorNameLetters(letters: HTMLElement[], beatIndex: number, pulse: number) {
    const activeIndex = letters.length
      ? ((beatIndex % letters.length) + letters.length) % letters.length
      : -1

    for (let i = 0; i < letters.length; i++) {
      const scale = i === activeIndex ? 1 + pulse * 0.24 : 1
      letters[i].style.transform = `scale(${scale.toFixed(4)})`
    }
  }

  return {
    updateUiRhythm,
    setRhythmScale,
    updateAuthorNameLetters,
  }
}
