/* ============================================================
 * 特效常量
 * ============================================================ */

import type { EffectType } from '../types'

export const FX_IN = 0.55    // 入场时长（秒）
export const FX_OUT = 0.4    // 退场时长（秒）
export const MAX_FX_STACK = 6 // 快速连打时最大层数兜底

/* 12 个全屏特效（均以屏幕正中心为原点，铺满全屏） */
export const EFFECTS: EffectType[] = [
  'rings',    // 同心环爆发
  'poly',     // 多边形绽放
  'spiral',   // 螺旋弹珠
  'rays',     // 放射光芒
  'confetti', // 几何纸屑
  'zigzag',   // 折线穿越
  'pop',      // 弹性几何雨
  'cross',    // 巨大十字
  'orbit',    // 环绕轨道
  'wave',     // 波浪丝带
  'stars',    // 星星弹跳
  'grid',     // 旋转线栅
]
