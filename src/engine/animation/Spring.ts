/* ============================================================
 * Spring — 欠阻尼弹簧物理
 * ============================================================ */

export interface SpringState {
  position: number
  velocity: number
}

/** 创建一个弹簧状态对象 */
export function createSpring(position = 0, velocity = 0): SpringState {
  return { position, velocity }
}

/** 单步推进弹簧（使用半隐式欧拉积分） */
export function stepSpring(
  state: SpringState,
  target: number,
  stiffness: number,
  damping: number,
  dt: number,
  clampVelocity?: number
): void {
  state.velocity += (target - state.position) * stiffness * dt
  if (clampVelocity !== undefined) {
    state.velocity = Math.max(-clampVelocity, Math.min(clampVelocity, state.velocity))
  }
  state.velocity *= Math.exp(-damping * dt)
  state.position += state.velocity * dt
}

/** 指数平滑趋近目标（用于 holdLevel 等渐变） */
export function expSmooth(
  current: number,
  target: number,
  tau: number,
  dt: number
): number {
  return current + (target - current) * (1 - Math.exp(-dt / tau))
}

/** 多个正弦波合成的高频抖动信号 */
export function jitter(
  t: number,
  amplitude: number,
  frequencies: number[],
  phases: number[],
  mixWeights?: number[]
): number {
  let result = 0
  const weights = mixWeights ?? frequencies.map(() => 1)
  for (let i = 0; i < frequencies.length; i++) {
    result += Math.sin(t * frequencies[i] + (phases[i] ?? 0)) * weights[i]
  }
  return result * amplitude
}
