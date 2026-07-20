/* ============================================================
 * EffectEngine — 全屏几何特效引擎（仿 Mikutap）
 * ============================================================ */

import type { EffectInstance, EffectType, BuildFn, DrawFn } from '../../types'
import { EFFECTS, FX_IN, FX_OUT, MAX_FX_STACK } from '../../constants/effects'
import { C, pickColor, ACCENTS } from '../../constants/colors'
import { mulberry32 } from '../../utils/random'
import { clamp01, smooth, easeOutCubic, easeOutBack, easeOutElastic } from '../../utils/math'
import { drawPiece, tracePoly, strokePartial } from '../../utils/geometry'

// ── 状态 ──
export let fxW = 0, fxH = 0
export const fxList: EffectInstance[] = []
export let beatP = 0

export function setBeatP(value: number): void { beatP = value }
export function setFxSize(w: number, h: number): void { fxW = w; fxH = h }

export function nowSec(audioCtxTime?: number): number {
  return audioCtxTime ?? performance.now() / 1000
}

export function cx0(): number { return fxW / 2 }
export function cy0(): number { return fxH / 2 }

// ── BUILD: 各特效的随机参数预生成 ──

const BUILD: Record<EffectType, BuildFn> = {
  rings(inst, rng) {
    const minD = Math.min(fxW, fxH)
    for (let i = 0; i < 7; i++) inst.shapes.push({
      delay: i * 0.05,
      rEnd: minD * (0.13 + rng() * 0.29),
      w: 5 + rng() * 9,
      color: pickColor(rng),
    })
    inst.dotR = minD * 0.07
  },

  poly(inst, rng) {
    const sides = 3 + (rng() * 5 | 0)
    const minD = Math.min(fxW, fxH)
    ;[[0.46, C.amber, 0], [0.3, C.gray, 0.09], [0.17, C.amber, 0.18]].forEach(([s, color, d], i) =>
      inst.shapes.push({
        sides, delay: d as number, color: color as string,
        rEnd: minD * (s as number),
        w: minD * (0.034 - i * 0.007),
      }))
  },

  spiral(inst, rng) {
    const minD = Math.min(fxW, fxH)
    for (let i = 0; i < 36; i++) inst.shapes.push({
      ang: i * 0.55,
      rad: 6 + i * minD * 0.0125,
      size: minD * (0.009 + i * 0.0008),
      delay: i * 0.018,
      color: pickColor(rng),
    })
  },

  rays(inst, rng) {
    const minD = Math.min(fxW, fxH)
    const n = 13 + (rng() * 4 | 0)
    inst.r0 = minD * 0.06
    for (let i = 0; i < n; i++) inst.shapes.push({
      ang: (i / n) * 2 * Math.PI + rng() * 0.15,
      w: 0.09 + rng() * 0.13,
      len: minD * (0.36 + rng() * 0.1),
      delay: rng() * 0.12,
      color: rng() < 0.12 ? ACCENTS[(rng() * 3) | 0] : (i % 2 ? C.gray : C.amber),
    })
  },

  confetti(inst, rng) {
    const maxD = Math.hypot(fxW, fxH)
    const minD = Math.min(fxW, fxH)
    const kinds = ['square', 'circle', 'triangle', 'diamond']
    for (let i = 0; i < 30; i++) inst.shapes.push({
      ang: rng() * 2 * Math.PI,
      dist: maxD * (0.12 + rng() * 0.46),
      size: minD * (0.026 + rng() * 0.05),
      spin: inst.dir * (1 + rng() * 2) * 2.2,
      delay: rng() * 0.18,
      kind: kinds[(rng() * 4) | 0],
      color: pickColor(rng),
    })
  },

  zigzag(inst, rng) {
    const minD = Math.min(fxW, fxH)
    const horiz = rng() < 0.5
    const n = 5 + (rng() * 3 | 0)
    const pts: Array<{ x: number; y: number }> = []
    for (let i = 0; i <= n; i++) {
      const f = i / n
      if (horiz) pts.push({
        x: -fxW * 0.08 + f * fxW * 1.16,
        y: fxH * (i % 2 ? 0.72 + rng() * 0.14 : 0.14 + rng() * 0.14),
      })
      else pts.push({
        x: fxW * (i % 2 ? 0.7 + rng() * 0.16 : 0.14 + rng() * 0.16),
        y: -fxH * 0.08 + f * fxH * 1.16,
      })
    }
    const lens: number[] = []
    let total = 0
    for (let i = 1; i < pts.length; i++) {
      const l = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y)
      lens.push(l); total += l
    }
    inst.shapes.push({ pts, lens, total, w: minD * (0.026 + rng() * 0.024), color: C.amber })
  },

  pop(inst, rng) {
    const minD = Math.min(fxW, fxH)
    const kinds = ['circle', 'square', 'ring', 'triangle', 'hexagon']
    for (let i = 0; i < 16; i++) inst.shapes.push({
      x: fxW * (0.06 + rng() * 0.88),
      y: fxH * (0.06 + rng() * 0.88),
      size: minD * (0.036 + rng() * 0.06),
      delay: rng() * 0.28,
      rot: rng() * Math.PI,
      kind: kinds[(rng() * kinds.length) | 0],
      color: pickColor(rng),
    })
  },

  cross(inst, rng) {
    const minD = Math.min(fxW, fxH)
    const size = minD * (0.6 + rng() * 0.25)
    inst.shapes.push({
      size,
      w: size * (0.14 + rng() * 0.08),
      color: rng() < 0.2 ? ACCENTS[(rng() * 3) | 0] : C.amber,
    })
  },

  orbit(inst, rng) {
    const minD = Math.min(fxW, fxH)
    const kinds = ['circle', 'square', 'triangle', 'ring']
    const n = 10
    for (let i = 0; i < n; i++) inst.shapes.push({
      ang0: (i / n) * 2 * Math.PI,
      rad: minD * (0.18 + rng() * 0.24),
      speed: inst.dir * (0.45 + rng() * 0.5),
      size: minD * (0.026 + rng() * 0.032),
      delay: rng() * 0.15,
      kind: kinds[i % 4],
      color: pickColor(rng),
    })
    inst.coreR = minD * 0.055
  },

  wave(inst, rng) {
    const minD = Math.min(fxW, fxH)
    for (let i = 0; i < 4; i++) inst.shapes.push({
      y0: fxH * (0.14 + i * 0.24) + (rng() - 0.5) * fxH * 0.08,
      amp: minD * (0.03 + rng() * 0.05),
      wl: fxW * (0.45 + rng() * 0.4),
      speed: inst.dir * (1 + rng() * 1.2),
      th: minD * (0.07 + rng() * 0.06),
      side: i % 2 ? 1 : -1,
      delay: i * 0.08,
      color: rng() < 0.12 ? ACCENTS[(rng() * 3) | 0] : (i % 2 ? C.gray : C.amber),
    })
  },

  stars(inst, rng) {
    const minD = Math.min(fxW, fxH)
    for (let i = 0; i < 12; i++) inst.shapes.push({
      x: fxW * (0.07 + rng() * 0.86),
      y: fxH * (0.07 + rng() * 0.86),
      r: minD * (0.034 + rng() * 0.055),
      delay: rng() * 0.25,
      rot: rng() * Math.PI,
      color: pickColor(rng),
    })
  },

  grid(inst, rng) {
    const minD = Math.min(fxW, fxH)
    const n = 11
    const radius = minD * (0.4 + rng() * 0.04)
    const lines: Array<{ y: number; w: number; delay: number; color: string }> = []
    for (let i = 0; i < n; i++) lines.push({
      y: (i - (n - 1) / 2) * (radius * 2 / n),
      w: 4.5 + ((i * 7) % 3) * 4,
      delay: i * 0.045,
      color: i % 2 ? C.gray : C.amber,
    })
    inst.shapes.push({ radius, lines })
  },
}

// ── DRAW: 各特效的绘制 ──

const DRAW: Record<EffectType, DrawFn> = {
  rings(g, inst, t, fade, beatP) {
    const minD = Math.min(fxW, fxH)
    inst.shapes.forEach((s: Record<string, number>, i: number) => {
      const k = easeOutCubic(Math.min(1, Math.max(0, (t - s.delay) / FX_IN)))
      if (k <= 0) return
      const r = k * s.rEnd * (1 + 0.04 * Math.sin(t * 1.4 + i)) + beatP * minD * 0.012
      g.globalAlpha = (1 - k * 0.5) * fade
      g.strokeStyle = String(s.color)
      g.lineWidth = s.w * (1 + beatP * 0.5)
      g.beginPath(); g.arc(inst.cx, inst.cy, r, 0, 7); g.stroke()
    })
    const dk = easeOutBack(clamp01(t / FX_IN))
    if (dk > 0 && inst.dotR) {
      g.globalAlpha = fade
      g.fillStyle = C.amber
      g.beginPath(); g.arc(inst.cx, inst.cy, inst.dotR * dk * (1 + beatP * 0.2), 0, 7); g.fill()
    }
  },

  poly(g, inst, t, fade, beatP) {
    const minD = Math.min(fxW, fxH)
    inst.shapes.forEach((s: Record<string, number>, i: number) => {
      const k = easeOutCubic(Math.min(1, Math.max(0, (t - s.delay) / FX_IN)))
      if (k <= 0) return
      const r = k * s.rEnd * (1 + beatP * 0.035 + 0.03 * Math.sin(t * 1.1 + i * 1.9))
      const rot = inst.rot0 + inst.dir * (1 - k) * 1.3 + t * 0.18 * inst.dir
      g.globalAlpha = (1 - k * 0.3) * fade
      g.strokeStyle = String(s.color)
      g.lineWidth = s.w * (1 + beatP * 0.4) + beatP * minD * 0.0015
      tracePoly(g, inst.cx, inst.cy, r, s.sides, rot)
      g.stroke()
    })
  },

  spiral(g, inst, t, fade, beatP) {
    const rot = inst.rot0 + t * 0.45 * inst.dir + beatP * 0.05 * inst.dir
    inst.shapes.forEach((s: Record<string, number>, i: number) => {
      const k = easeOutBack(Math.min(1, Math.max(0, (t - s.delay) / FX_IN)))
      if (k <= 0) return
      const a = s.ang + rot
      const r = s.rad * k * (1 + beatP * 0.04) + Math.sin(t * 1.5 + i * 0.5) * 4
      const x = inst.cx + Math.cos(a) * r
      const y = inst.cy + Math.sin(a) * r
      const sz = s.size * k * (1 + beatP * 0.25)
      g.globalAlpha = fade
      drawPiece(g, i % 6 === 5 ? 'square' : 'circle', String(s.color), x, y, sz, a)
    })
  },

  rays(g, inst, t, fade, beatP) {
    for (const s of inst.shapes) {
      const shape = s as Record<string, number>
      const k = easeOutCubic(clamp01((t - shape.delay) / 0.5))
      if (k <= 0) continue
      const rot = inst.rot0 + inst.dir * (1 - k) * 0.8 + t * 0.14 * inst.dir
      const len = shape.len * k * (1 + beatP * 0.09)
      const a = shape.ang + rot
      g.globalAlpha = 0.88 * fade
      g.fillStyle = String(shape.color)
      g.beginPath()
      g.moveTo(inst.cx, inst.cy)
      g.arc(inst.cx, inst.cy, (inst.r0 ?? 0) + len, a - shape.w, a + shape.w)
      g.closePath(); g.fill()
    }
  },

  confetti(g, inst, t, fade, beatP) {
    inst.shapes.forEach((s: Record<string, number>, i: number) => {
      const k = easeOutBack(Math.min(1, Math.max(0, (t - s.delay) / FX_IN)))
      if (k <= 0) return
      const x = inst.cx + Math.cos(s.ang) * s.dist * k * (1 + beatP * 0.025)
      const y = inst.cy + Math.sin(s.ang) * s.dist * k * (1 + beatP * 0.025)
        + Math.sin(t * 2.2 + i * 1.3) * 6
      const sz = s.size * k * (1 + beatP * 0.18)
      const rot = s.spin * k + t * 0.6 * inst.dir
      g.globalAlpha = fade
      drawPiece(g, String(s.kind), String(s.color), x, y, sz, rot)
    })
  },

  zigzag(g, inst, t, fade, beatP) {
    const s = inst.shapes[0] as Record<string, unknown>
    const k = easeOutCubic(clamp01(t / 0.6))
    if (k <= 0) return
    const ptsArr = s.pts as Array<{ x: number; y: number }>
    const lensArr = s.lens as number[]
    const totalNum = s.total as number
    const wNum = s.w as number
    const colorStr = s.color as string
    g.save()
    g.translate(0, Math.sin(t * 1.6) * 7)
    g.lineJoin = 'round'
    g.lineCap = 'round'
    // 灰色重影
    g.save()
    g.translate(0, wNum * 2.1)
    g.globalAlpha = 0.4 * fade
    g.strokeStyle = C.gray
    g.lineWidth = wNum * (1 + beatP * 0.2)
    strokePartial(g, ptsArr, lensArr, k * totalNum)
    g.stroke()
    g.restore()
    // 主折线
    g.globalAlpha = fade
    g.strokeStyle = colorStr
    g.lineWidth = wNum * (1 + beatP * 0.3)
    const tip = strokePartial(g, ptsArr, lensArr, k * totalNum)
    g.stroke()
    g.fillStyle = C.gray
    g.beginPath(); g.arc(tip.x, tip.y, wNum * (1.1 + beatP * 0.45), 0, 7); g.fill()
    g.restore()
  },

  pop(g, inst, t, fade, beatP) {
    inst.shapes.forEach((s: Record<string, number>, i: number) => {
      const k = easeOutBack(Math.min(1, Math.max(0, (t - s.delay) / FX_IN)))
      if (k <= 0) return
      const y = s.y + Math.sin(t * 2 + i * 1.7) * 7
      const sz = s.size * k * (1 + beatP * 0.2)
      g.globalAlpha = 0.96 * fade
      drawPiece(g, String(s.kind), String(s.color), s.x, y, sz, s.rot + t * 0.4 * inst.dir + beatP * 0.08 * inst.dir)
    })
  },

  cross(g, inst, t, fade, beatP) {
    const s = inst.shapes[0] as Record<string, number>
    const k1 = easeOutBack(clamp01(t / FX_IN))
    const k2 = easeOutBack(clamp01((t - 0.13) / FX_IN))
    if (k1 <= 0) return
    g.save()
    g.translate(inst.cx, inst.cy)
    g.rotate(inst.rot0 + inst.dir * (1 - k1) * 1.6 + Math.sin(t * 1.3) * 0.07 + beatP * 0.02 * inst.dir)
    const pulse = 1 + beatP * 0.12
    g.scale(pulse, pulse)
    const L = s.size / 2, w = s.w / 2
    g.globalAlpha = fade
    g.fillStyle = String(s.color)
    g.fillRect(-L * k1, -w, L * 2 * k1, w * 2)
    if (k2 > 0) g.fillRect(-w, -L * k2, w * 2, L * 2 * k2)
    g.globalAlpha = 0.6 * fade
    g.strokeStyle = C.gray
    g.lineWidth = Math.max(2, s.w * 0.28)
    g.beginPath(); g.arc(0, 0, s.size * 0.68 * k1 * (1 + beatP * 0.08), 0, 7); g.stroke()
    g.restore()
  },

  orbit(g, inst, t, fade, beatP) {
    inst.shapes.forEach((s: Record<string, number>) => {
      const k = easeOutCubic(Math.min(1, Math.max(0, (t - s.delay) / FX_IN)))
      if (k <= 0) return
      const a = s.ang0 + t * s.speed + inst.dir * (1 - k) * 1.8
      const R = s.rad * k * (1 + beatP * 0.09)
      const x = inst.cx + Math.cos(a) * R
      const y = inst.cy + Math.sin(a) * R
      g.globalAlpha = fade
      drawPiece(g, String(s.kind), String(s.color), x, y, s.size * (0.6 + 0.4 * k) * (1 + beatP * 0.15), t * 1.2 * inst.dir)
    })
    const ck = easeOutBack(clamp01(t / FX_IN))
    if (ck > 0 && inst.coreR) {
      g.globalAlpha = fade
      drawPiece(g, 'circle', C.amber, inst.cx, inst.cy,
        inst.coreR * ck * (1 + beatP * 0.2), 0)
    }
  },

  wave(g, inst, t, fade, beatP) {
    const step = Math.max(14, fxW / 28)
    for (const shape of inst.shapes) {
      const s = shape as Record<string, number>
      const k = easeOutCubic(clamp01((t - s.delay) / 0.6))
      if (k <= 0) continue
      const off = (1 - k) * (fxW + 120) * s.side
      const amp = s.amp * (0.6 + 0.4 * k) * (1 + beatP * 0.3)
      g.globalAlpha = 0.9 * fade
      g.fillStyle = String(s.color)
      g.beginPath()
      for (let x = -60; x <= fxW + 60; x += step) {
        const y = s.y0 + Math.sin((x / s.wl) * Math.PI * 2 + t * s.speed) * amp
        x === -60 ? g.moveTo(x + off, y) : g.lineTo(x + off, y)
      }
      for (let x = fxW + 60; x >= -60; x -= step) {
        const y = s.y0 + s.th * (1 + beatP * 0.12)
          + Math.sin((x / s.wl) * Math.PI * 2 + t * s.speed + 0.9) * amp
        g.lineTo(x + off, y)
      }
      g.closePath(); g.fill()
    }
  },

  stars(g, inst, t, fade, beatP) {
    inst.shapes.forEach((s: Record<string, number>, i: number) => {
      const k = easeOutElastic(Math.min(1, Math.max(0, (t - s.delay) / FX_IN)))
      if (k <= 0) return
      const tw = 1 + 0.15 * Math.sin(t * 3.2 + i * 2.1) + beatP * 0.18
      g.globalAlpha = 0.97 * fade
      drawPiece(g, 'star', String(s.color), s.x, s.y, s.r * k * tw, s.rot + t * 0.7 * inst.dir)
    })
  },

  grid(g, inst, t, fade, beatP) {
    const s = inst.shapes[0] as Record<string, unknown>
    const radius = s.radius as number
    const linesArr = s.lines as Array<{ y: number; w: number; delay: number; color: string }>
    const R = radius * (1 + beatP * 0.06 + 0.03 * Math.sin(t * 1.3))
    g.save()
    g.translate(inst.cx, inst.cy)
    g.rotate(inst.rot0 + t * 0.22 * inst.dir + beatP * 0.025 * inst.dir)
    g.beginPath(); g.arc(0, 0, R, 0, 7); g.clip()
    for (const ln of linesArr) {
      const k = easeOutCubic(Math.min(1, Math.max(0, (t - ln.delay) / FX_IN)))
      if (k <= 0) continue
      g.globalAlpha = 0.92 * fade
      g.strokeStyle = ln.color
      g.lineWidth = ln.w * (1 + beatP * 0.35)
      g.beginPath()
      g.moveTo(-R * k, ln.y)
      g.lineTo(R * k, ln.y)
      g.stroke()
    }
    g.restore()
    const ok = easeOutBack(clamp01(t / FX_IN))
    if (ok > 0) {
      g.globalAlpha = fade
      g.strokeStyle = C.amber
      g.lineWidth = 6 * (1 + beatP * 0.35)
      g.beginPath(); g.arc(inst.cx, inst.cy, R * ok, 0, 7); g.stroke()
    }
  },
}

// ── 公开 API ──

export function buildEffect(type: EffectType): EffectInstance {
  const rng = mulberry32((Math.random() * 1e9) | 0)
  const inst: EffectInstance = {
    type,
    cx: cx0(), cy: cy0(),
    t0: 0, state: 'in', outT0: 0,
    rot0: rng() * Math.PI * 2,
    dir: rng() < 0.5 ? -1 : 1,
    shapes: [],
  }
  BUILD[type](inst, rng)
  return inst
}

/** 触发全屏特效 */
export function spawnEffect(zi: number, when: number): void {
  const type = EFFECTS[zi % EFFECTS.length]
  const now = nowSec()

  for (const e of fxList) {
    if (e.state !== 'out') { e.state = 'out'; e.outT0 = now }
  }
  while (fxList.length > MAX_FX_STACK) fxList.shift()

  const inst = buildEffect(type)
  inst.t0 = Math.min(when, now + 0.05)
  fxList.push(inst)
}

/** 每帧绘制 */
export function fxFrame(g: CanvasRenderingContext2D, now: number): void {
  g.clearRect(0, 0, fxW, fxH)

  for (let i = fxList.length - 1; i >= 0; i--) {
    const inst = fxList[i]
    let outK = 0
    if (inst.state === 'out') {
      outK = clamp01((now - inst.outT0) / FX_OUT)
      if (outK >= 1) { fxList.splice(i, 1); continue }
    }
    const t = now - inst.t0
    if (t < 0) continue

    const fade = 1 - smooth(outK)
    const sc = inst.state === 'out' ? 1 - 0.22 * outK : 1 + beatP * 0.02
    g.save()
    g.translate(inst.cx, inst.cy)
    g.scale(sc, sc)
    g.translate(-inst.cx, -inst.cy)
    DRAW[inst.type](g, inst, t, fade, beatP)
    g.restore()
  }
}
