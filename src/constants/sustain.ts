/* ============================================================
 * WSOLA 延音纹理配置
 * ============================================================ */

import type { SustainRegion } from '../types'

export const SUSTAIN_REGIONS: Record<string, SustainRegion> = {
  da: {
    enabled: false,
    regionStart: 0.065, regionEnd: 0.168,
    frame: 0.052, overlap: 0.026, search: 0.007,
    wrapBlend: 0.040, textureDuration: 7.31, seed: 0.17,
  },
  gou: {
    enabled: false,
    regionStart: 0.055, regionEnd: 0.140,
    frame: 0.048, overlap: 0.024, search: 0.006,
    wrapBlend: 0.036, textureDuration: 7.73, seed: 0.43,
  },
  jiao: {
    enabled: true,
    regionStart: 0.125, regionEnd: 0.290,
    frame: 0.100, overlap: 0.050, search: 0.012,
    wrapBlend: 0.040, textureDuration: 12.37, seed: 0.71,
    preferFrameEntry: true,
  },
}

export const SUSTAIN_CLAIM_LEAD = 0.008   // 提前声明长音，避免多指延音短暂重叠
export const RELEASE_SCHEDULE_LEAD = 0.006
export const EMERGENCY_FADE = 0.018
