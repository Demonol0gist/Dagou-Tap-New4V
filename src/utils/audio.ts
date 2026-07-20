/* ============================================================
 * 音频工具
 * ============================================================ */

/** 多声道 AudioBuffer → 单声道 Float32Array */
export function monoMix(source: AudioBuffer): Float32Array {
  const mono = new Float32Array(source.length)
  for (let ch = 0; ch < source.numberOfChannels; ch++) {
    const data = source.getChannelData(ch)
    for (let i = 0; i < data.length; i++) mono[i] += data[i]
  }
  const scale = 1 / source.numberOfChannels
  for (let i = 0; i < mono.length; i++) mono[i] *= scale
  return mono
}

/** 安全停止 AudioBufferSourceNode */
export function safeStop(source: AudioScheduledSourceNode | null, when?: number): void {
  if (!source) return
  try { source.stop(when ?? 0) } catch (_) { /* 已经结束或尚未启动均可忽略 */ }
}

/** 平滑淡出增益节点 */
export function fadeGain(gainNode: GainNode | null, now: number, stopAt: number): void {
  if (!gainNode) return
  const param = gainNode.gain
  const value = Math.max(0, param.value)
  param.cancelScheduledValues(now)
  param.setValueAtTime(value, now)
  param.linearRampToValueAtTime(0, stopAt)
}
