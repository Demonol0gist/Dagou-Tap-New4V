/* ============================================================
 * 音乐 / 节奏常量
 * ============================================================ */

// ── 节奏 ──
export const BPM = 128          // 激情劲爆的速度
export const SPB = 60 / BPM     // 每拍秒数
export const S16 = SPB / 4      // 16 分音符（调度步长）
export const S8  = SPB / 2      // 8 分音符（点击量化的最小节奏点）
export const MASTER_GAIN = 0.85

// ── 和弦走向：C - G - Am - F ──
export interface Chord {
  bass: number
  notes: number[]
}

export const CHORDS: Chord[] = [
  { bass: 65.41, notes: [261.63, 329.63, 392.00, 523.25] }, // C
  { bass: 49.00, notes: [196.00, 246.94, 293.66, 392.00] }, // G
  { bass: 55.00, notes: [220.00, 261.63, 329.63, 440.00] }, // Am
  { bass: 43.65, notes: [174.61, 220.00, 261.63, 349.23] }, // F
]

export const HAT_VEL = [0.34, 0.16, 0.42, 0.16]

// ── 狗叫音高映射 ──
// tools/analyze_pitch.py 实测所得：高能量、高置信度有声帧 MIDI 的加权中位数。
export const BARK_SOURCE_MIDI: Record<string, number> = Object.freeze({
  da: 71.1950846771,
  gou: 65.5950930881,
  jiao: 71.1226079346,
})

// A 自然小调七声音阶（A–B–C–D–E–F–G），左高右低排列。
export const BARK_TARGET_MIDI: Record<string, readonly number[]> = Object.freeze({
  da:   Object.freeze([79, 77, 76, 74, 72, 71, 69]),  // G5,F5,E5,D5,C5,B4,A4
  gou:  Object.freeze([74, 73, 71, 69, 68, 66, 64]),  // D5,C#5,B4,A4,G#4,F#4,E4
  jiao: Object.freeze([79, 77, 76, 74, 72, 71, 69]),  // G5,F5,E5,D5,C5,B4,A4
})

/** 根据样本名和音高层级计算 playbackRate */
export function barkPlaybackRate(sample: string, pitchTier: number): number {
  const sourceMidi = BARK_SOURCE_MIDI[sample]
  const targetMidi = BARK_TARGET_MIDI[sample]?.[pitchTier]
  if (!Number.isFinite(sourceMidi) || !Number.isFinite(targetMidi)) {
    throw new Error(`No fixed pitch target for ${sample}, tier ${pitchTier}`)
  }
  return Math.pow(2, (targetMidi - sourceMidi) / 12)
}
