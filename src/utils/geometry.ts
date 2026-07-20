/* ============================================================
 * Canvas 几何绘制工具
 * ============================================================ */

/** 正多边形路径 */
export function tracePoly(
  g: CanvasRenderingContext2D,
  x: number, y: number, r: number, sides: number, rot: number
): void {
  g.beginPath()
  for (let i = 0; i < sides; i++) {
    const a = rot + (i * 2 * Math.PI) / sides
    const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r
    i ? g.lineTo(px, py) : g.moveTo(px, py)
  }
  g.closePath()
}

/** 五角星路径 */
export function traceStar(
  g: CanvasRenderingContext2D,
  x: number, y: number, r: number, points: number, rot: number
): void {
  g.beginPath()
  for (let i = 0; i < points * 2; i++) {
    const rr = i % 2 ? r * 0.46 : r
    const a = rot + (i * Math.PI) / points
    const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr
    i ? g.lineTo(px, py) : g.moveTo(px, py)
  }
  g.closePath()
}

type PieceKind = 'circle' | 'ring' | 'square' | 'triangle' | 'diamond' | 'hexagon' | 'star' | 'cross'

/** 画一个小几何体（特效的基本粒子） */
export function drawPiece(
  g: CanvasRenderingContext2D,
  kind: PieceKind, color: string,
  x: number, y: number, r: number, rot: number
): void {
  if (r <= 0) return
  g.save()
  g.translate(x, y)
  g.rotate(rot || 0)
  switch (kind) {
    case 'circle':
      g.fillStyle = color
      g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill()
      break
    case 'ring':
      g.strokeStyle = color
      g.lineWidth = Math.max(2, r * 0.3)
      g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke()
      break
    case 'square':
      g.fillStyle = color
      g.fillRect(-r, -r, r * 2, r * 2)
      break
    case 'triangle':
      g.fillStyle = color
      tracePoly(g, 0, 0, r * 1.2, 3, -Math.PI / 2); g.fill()
      break
    case 'diamond':
      g.fillStyle = color
      tracePoly(g, 0, 0, r * 1.15, 4, 0); g.fill()
      break
    case 'hexagon':
      g.fillStyle = color
      tracePoly(g, 0, 0, r * 1.1, 6, 0); g.fill()
      break
    case 'star':
      g.fillStyle = color
      traceStar(g, 0, 0, r * 1.25, 5, -Math.PI / 2); g.fill()
      break
    case 'cross': {
      g.fillStyle = color
      const w = r * 0.62
      g.fillRect(-r, -w / 2, r * 2, w)
      g.fillRect(-w / 2, -r, w, r * 2)
      break
    }
  }
  g.restore()
}

interface Point { x: number; y: number }

/** 折线按可见长度部分描边，返回当前端点 */
export function strokePartial(
  g: CanvasRenderingContext2D,
  pts: Point[], lens: number[], vis: number
): Point {
  g.beginPath()
  g.moveTo(pts[0].x, pts[0].y)
  let acc = 0
  for (let i = 1; i < pts.length; i++) {
    const seg = lens[i - 1]
    if (acc + seg <= vis) {
      g.lineTo(pts[i].x, pts[i].y)
      acc += seg
    } else {
      const f = seg > 0 ? (vis - acc) / seg : 0
      const tx = pts[i - 1].x + (pts[i].x - pts[i - 1].x) * f
      const ty = pts[i - 1].y + (pts[i].y - pts[i - 1].y) * f
      g.lineTo(tx, ty)
      return { x: tx, y: ty }
    }
  }
  return pts[pts.length - 1]
}
