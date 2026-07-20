/* ============================================================
 * Grid — 分区网格计算（纯逻辑，无可见格子）
 * ============================================================ */

import type { ZoneDef, StageMetrics } from '../../types'

export let cols = 7
export let rows = 3
export let zones: ZoneDef[] = []

/** 获取舞台元素尺寸 */
export function getStageMetrics(stageEl: HTMLElement): StageMetrics {
  const rect = stageEl.getBoundingClientRect()
  return {
    width: Math.max(1, rect.width || stageEl.clientWidth || 1),
    height: Math.max(1, rect.height || stageEl.clientHeight || 1),
    left: rect.left,
    top: rect.top,
  }
}

/** 根据屏幕方向重建分区网格（7 音调 × 3 音节） */
export function buildGrid(stageEl: HTMLElement): void {
  const { width, height } = getStageMetrics(stageEl)
  const landscape = width >= height
  cols = landscape ? 7 : 3
  rows = landscape ? 3 : 7

  zones = []
  if (landscape) {
    // 横屏 3 行 7 列：每行 = 音节，每列 = 音高（左高右低）
    const rowMap = [
      { n: 'da' as const, s: '大' },
      { n: 'gou' as const, s: '狗' },
      { n: 'jiao' as const, s: '叫' },
    ]
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        zones.push({ sample: rowMap[r].n, syllable: rowMap[r].s, pitchTier: c })
      }
    }
  } else {
    // 竖屏 7 行 3 列：每列 = 音节，每行 = 音高（上高下低）
    const colMap = [
      { n: 'da' as const, s: '大' },
      { n: 'gou' as const, s: '狗' },
      { n: 'jiao' as const, s: '叫' },
    ]
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        zones.push({ sample: colMap[c].n, syllable: colMap[c].s, pitchTier: r })
      }
    }
  }
}

/** 根据屏幕坐标计算分区索引 */
export function zoneIndex(stageEl: HTMLElement, x: number, y: number): number {
  const { width, height, left, top } = getStageMetrics(stageEl)
  const localX = x - left
  const localY = y - top
  const c = Math.min(cols - 1, Math.max(0, Math.floor(localX / width * cols)))
  const r = Math.min(rows - 1, Math.max(0, Math.floor(localY / height * rows)))
  return r * cols + c
}

/** 返回一条指针线段实际穿过的全部格子，避免快速移动时浏览器只上报首尾格。 */
export function zonesAlongSegment(
  stageEl: HTMLElement,
  x0: number, y0: number, x1: number, y1: number
): number[] {
  const { width, height, left, top } = getStageMetrics(stageEl)
  const dx = x1 - x0
  const dy = y1 - y0
  const times = [0, 1]

  if (Math.abs(dx) > 1e-7) {
    for (let c = 1; c < cols; c++) {
      const t = (left + width * c / cols - x0) / dx
      if (t > 0 && t < 1) times.push(t)
    }
  }
  if (Math.abs(dy) > 1e-7) {
    for (let r = 1; r < rows; r++) {
      const t = (top + height * r / rows - y0) / dy
      if (t > 0 && t < 1) times.push(t)
    }
  }

  times.sort((a, b) => a - b)
  const uniqueTimes = times.filter(
    (t, i) => i === 0 || Math.abs(t - times[i - 1]) > 1e-7
  )
  const result: number[] = []
  const appendAt = (t: number) => {
    const zi = zoneIndex(stageEl, x0 + dx * t, y0 + dy * t)
    if (result[result.length - 1] !== zi) result.push(zi)
  }

  appendAt(0)
  for (let i = 1; i < uniqueTimes.length; i++) {
    appendAt((uniqueTimes[i - 1] + uniqueTimes[i]) / 2)
  }
  appendAt(1)
  return result
}
