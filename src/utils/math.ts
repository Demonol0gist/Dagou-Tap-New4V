/* ============================================================
 * 数学工具
 * ============================================================ */

export const clamp01 = (v: number): number => v < 0 ? 0 : v > 1 ? 1 : v
export const smooth = (t: number): number => t * t * (3 - 2 * t)
export const easeOutCubic = (t: number): number => 1 - Math.pow(1 - t, 3)
export const easeOutBack = (t: number): number => {
  const c = 1.70158, u = t - 1
  return 1 + (c + 1) * u * u * u + c * u * u
}
export const easeOutElastic = (t: number): number =>
  t <= 0 ? 0 : t >= 1 ? 1
    : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * (2 * Math.PI / 3)) + 1

/** 效果进度：入场 0→1 */
export const prog = (t: number, delay: number, dur = 0.55): number =>
  clamp01((t - delay) / dur)
