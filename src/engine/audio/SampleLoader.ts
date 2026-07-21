/* ============================================================
 * SampleLoader — WAV 加载 + WSOLA 延音纹理构建
 * ============================================================ */

import type { SampleName, SustainTexture, SustainRegion, ReleasePoint } from '../../types'
import { SUSTAIN_REGIONS } from '../../constants/sustain'
import { getAudioGraph } from './AudioEngine'
import { monoMix } from '../../utils/audio'

const buffers: Partial<Record<SampleName, AudioBuffer>> = {}
const sustainLoops: Partial<Record<SampleName, SustainTexture | null>> = {}

export function getBuffer(name: SampleName): AudioBuffer | undefined {
  return buffers[name]
}

export function getSustain(name: SampleName): SustainTexture | null | undefined {
  return sustainLoops[name]
}

/** 从 /audio/ 目录加载 WAV 文件并解码 */
export async function loadSamples(): Promise<void> {
  const graph = getAudioGraph()
  if (!graph) throw new Error('AudioEngine not initialized')

  const names: SampleName[] = ['da', 'gou', 'jiao']
  for (const name of names) {
    const response = await fetch(`${import.meta.env.BASE_URL}audio/${name}.wav`)
    if (!response.ok) throw new Error(`Failed to load audio/${name}.wav`)
    const arrayBuffer = await response.arrayBuffer()
    buffers[name] = await graph.ctx.decodeAudioData(arrayBuffer)

    const region = SUSTAIN_REGIONS[name]
    if (region?.enabled) {
      sustainLoops[name] = buildSustainTexture(buffers[name]!, region)
    } else {
      sustainLoops[name] = null
    }
  }
}

// ── WSOLA 延音纹理构建 ──

function bestWsolaStart(
  input: Float32Array,
  output: Float32Array,
  outputStart: number,
  overlapFrames: number,
  regionMin: number,
  regionMax: number,
  target: number,
  searchFrames: number,
  previousStart: number
): number {
  const candidateStep = 8
  const compareStep = 4
  const lo = Math.max(regionMin, target - searchFrames)
  const hi = Math.min(regionMax, target + searchFrames)
  let bestStart = Math.max(regionMin, Math.min(regionMax, target))
  let bestScore = -Infinity

  for (let start = lo; start <= hi; start += candidateStep) {
    let dot = 0, energyOut = 0, energyIn = 0
    for (let i = 0; i < overlapFrames; i += compareStep) {
      const a = output[outputStart + i]
      const b = input[start + i]
      dot += a * b
      energyOut += a * a
      energyIn += b * b
    }

    if (energyOut < 1e-9 || energyIn < 1e-9) continue
    let score = dot / Math.sqrt(energyOut * energyIn)

    // 相关度接近时偏向不同位置，减少连续使用同一组声带周期。
    const distance = Math.abs(start - previousStart)
    if (distance < overlapFrames * 0.18) score -= 0.06
    score -= Math.abs(Math.log(Math.sqrt(energyIn / energyOut))) * 0.04

    if (score > bestScore) {
      bestScore = score
      bestStart = start
    }
  }
  return bestStart
}

/* WSOLA 风格的延音纹理：
 * 1. 在稳定元音区内以低差异序列选择不同帧；
 * 2. 用波形相关度微调每一帧的相位；
 * 3. 用 raised-cosine 重叠相加，得到数秒长且无短周期的纹理；
 * 4. 记录每次淡化结束的位置，松手时可从那里逐采样接回原音。 */
export function buildSustainTexture(source: AudioBuffer, region: SustainRegion): SustainTexture {
  const sr = source.sampleRate
  const regionMin = Math.max(0, Math.round(region.regionStart * sr))
  const regionEnd = Math.min(source.length, Math.round(region.regionEnd * sr))
  const frameFrames = Math.round(region.frame * sr)
  const overlapFrames = Math.round(region.overlap * sr)
  const hopFrames = frameFrames - overlapFrames
  const searchFrames = Math.round(region.search * sr)
  const wrapFrames = Math.round(region.wrapBlend * sr)
  const regionMax = regionEnd - frameFrames

  if (
    regionMin >= regionMax ||
    overlapFrames <= 1 ||
    hopFrames <= 1 ||
    wrapFrames >= frameFrames
  ) {
    throw new Error('Invalid sustain region')
  }

  const requestedFrames = Math.ceil(region.textureDuration * sr)
  const workingLength = requestedFrames + frameFrames + wrapFrames
  const channels = Array.from(
    { length: source.numberOfChannels },
    () => new Float32Array(workingLength)
  )
  const inputMono = monoMix(source)
  const outputMono = new Float32Array(workingLength)
  const releaseFrames: Array<{ textureFrame: number; sourceFrame: number }> = []

  // 第一帧从稳定区后段进入，第二帧固定到最晚安全位置
  const entryStart = regionMax
  const firstStart = Math.max(regionMin, entryStart - overlapFrames)
  for (let ch = 0; ch < source.numberOfChannels; ch++) {
    channels[ch].set(
      source.getChannelData(ch).subarray(firstStart, firstStart + frameFrames),
      0
    )
  }
  outputMono.set(
    inputMono.subarray(firstStart, firstStart + frameFrames),
    0
  )

  let previousStart = firstStart
  let lastFilled = frameFrames
  for (
    let step = 1, outputStart = hopFrames;
    outputStart + frameFrames <= workingLength;
    step++, outputStart += hopFrames
  ) {
    let candidateStart: number
    if (step === 1) {
      candidateStart = entryStart
    } else {
      const golden = (region.seed + step * 0.618033988749895) % 1
      let target = Math.round(regionMin + golden * (regionMax - regionMin))

      // 若目标仍贴着上一帧，移到稳定区的另一侧再做相关搜索。
      if (Math.abs(target - previousStart) < overlapFrames * 0.2) {
        const span = regionMax - regionMin
        target = Math.round(
          regionMin + ((target - regionMin + span * 0.47) % span)
        )
      }

      candidateStart = bestWsolaStart(
        inputMono,
        outputMono,
        outputStart,
        overlapFrames,
        regionMin,
        regionMax,
        target,
        searchFrames,
        previousStart
      )
    }

    for (let i = 0; i < overlapFrames; i++) {
      const p = i / (overlapFrames - 1)
      const mix = 0.5 - 0.5 * Math.cos(Math.PI * p)
      outputMono[outputStart + i] =
        outputMono[outputStart + i] * (1 - mix) +
        inputMono[candidateStart + i] * mix

      for (let ch = 0; ch < source.numberOfChannels; ch++) {
        const output = channels[ch]
        const input = source.getChannelData(ch)
        output[outputStart + i] =
          output[outputStart + i] * (1 - mix) +
          input[candidateStart + i] * mix
      }
    }

    outputMono.set(
      inputMono.subarray(
        candidateStart + overlapFrames,
        candidateStart + frameFrames
      ),
      outputStart + overlapFrames
    )
    for (let ch = 0; ch < source.numberOfChannels; ch++) {
      channels[ch].set(
        source.getChannelData(ch).subarray(
          candidateStart + overlapFrames,
          candidateStart + frameFrames
        ),
        outputStart + overlapFrames
      )
    }

    releaseFrames.push({
      textureFrame: outputStart + overlapFrames,
      sourceFrame: candidateStart + overlapFrames,
    })
    previousStart = candidateStart
    lastFilled = outputStart + frameFrames
  }

  // 环形淡化：只在纹理最外层进行
  const textureFrames = lastFilled - wrapFrames
  const graph = getAudioGraph()
  if (!graph) throw new Error('AudioEngine not initialized')
  const loopBuffer = graph.ctx.createBuffer(
    source.numberOfChannels,
    textureFrames,
    sr
  )
  for (let ch = 0; ch < source.numberOfChannels; ch++) {
    const input = channels[ch]
    const output = loopBuffer.getChannelData(ch)
    output.set(input.subarray(0, textureFrames))
    for (let i = 0; i < wrapFrames; i++) {
      const p = i / (wrapFrames - 1)
      const mix = 0.5 - 0.5 * Math.cos(Math.PI * p)
      const tail = input[textureFrames + i]
      const head = input[i]
      output[i] = tail * (1 - mix) + head * mix
    }
  }

  const validReleaseFrames = releaseFrames.filter(
    point =>
      point.textureFrame >= wrapFrames &&
      point.textureFrame < textureFrames
  )
  if (wrapFrames < hopFrames) {
    validReleaseFrames.push({
      textureFrame: wrapFrames,
      sourceFrame: firstStart + wrapFrames,
    })
    validReleaseFrames.sort((a, b) => a.textureFrame - b.textureFrame)
  }
  const attackPoint = region.preferFrameEntry
    ? validReleaseFrames.find(point => point.textureFrame >= frameFrames)
    : validReleaseFrames[0]
  if (!attackPoint) throw new Error('Sustain texture has no release points')

  return {
    buffer: loopBuffer,
    attackOffset: attackPoint.textureFrame / sr,
    tailOffset: attackPoint.sourceFrame / sr,
    releasePoints: validReleaseFrames.map(point => ({
      textureOffset: point.textureFrame / sr,
      sourceOffset: point.sourceFrame / sr,
    })),
  }
}
