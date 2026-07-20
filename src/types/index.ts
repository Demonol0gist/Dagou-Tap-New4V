/* ============================================================
 * 大狗Tap — TypeScript 类型定义
 * ============================================================ */

// ── 音频相关 ──

export type SampleName = 'da' | 'gou' | 'jiao'
export type VoiceMode = 'pending' | 'short' | 'sustain' | 'tail' | 'stopped'

export interface AudioBusGraph {
  ctx: AudioContext
  master: GainNode
  bgmBus: GainNode
  sfxBus: GainNode
  compressor: DynamicsCompressorNode
  noiseBuffer: AudioBuffer | null
}

export interface SustainRegion {
  enabled: boolean
  regionStart: number
  regionEnd: number
  frame: number
  overlap: number
  search: number
  wrapBlend: number
  textureDuration: number
  seed: number
  preferFrameEntry?: boolean
}

export interface ReleasePoint {
  textureOffset: number
  sourceOffset: number
}

export interface SustainTexture {
  buffer: AudioBuffer
  attackOffset: number
  tailOffset: number
  releasePoints: ReleasePoint[]
}

export interface RateEvent {
  time: number
  rate: number
}

export interface Voice {
  id: number
  name: SampleName
  rate: number
  when: number
  handoffAt: number
  visualEndAt: number
  sourceBuffer: AudioBuffer
  sustain: SustainTexture | null
  drySource: AudioBufferSourceNode | null
  dryGain: GainNode | null
  loopSource: AudioBufferSourceNode | null
  loopGain: GainNode | null
  tailSource: AudioBufferSourceNode | null
  tailGain: GainNode | null
  tailEndAt: number
  rateTimeline: RateEvent[]
  held: boolean
  claimed: boolean
  released: boolean
  stopped: boolean
  cleaned: boolean
  mode: VoiceMode
  cleanupTimer: ReturnType<typeof setTimeout> | undefined
}

// ── 特效相关 ──

export type EffectType =
  | 'rings' | 'poly' | 'spiral' | 'rays' | 'confetti'
  | 'zigzag' | 'pop' | 'cross' | 'orbit' | 'wave'
  | 'stars' | 'grid'

export type EffectState = 'in' | 'out'

export interface EffectInstance {
  type: EffectType
  cx: number
  cy: number
  t0: number
  state: EffectState
  outT0: number
  rot0: number
  dir: number
  shapes: EffectShape[]
  // 特效特定字段
  dotR?: number
  r0?: number
  coreR?: number
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type EffectShape = Record<string, any>

export type BuildFn = (inst: EffectInstance, rng: () => number) => void
export type DrawFn = (g: CanvasRenderingContext2D, inst: EffectInstance, t: number, fade: number, beatP: number) => void

// ── 交互 / 分区相关 ──

export interface ZoneDef {
  sample: SampleName
  syllable: string
  pitchTier: number
}

export interface StageMetrics {
  width: number
  height: number
  left: number
  top: number
}

export interface InputEntry {
  id: number
  kind: 'press' | 'sustain-retune'
  pointerId: number
  zone: number
  sample: SampleName
  pitchTier: number
  voice?: Voice
  when: number
}

export interface PointerState {
  zone: number
  voice: Voice | null
  pendingEntryId: number | null
  lastX: number
  lastY: number
}

// ── Bilibili Toy SDK ──

export interface ToySdk {
  navigate(params: { type: string; id: string }): Promise<void>
}

declare global {
  interface Window {
    toy?: ToySdk
    webkitAudioContext?: typeof AudioContext
  }
}
