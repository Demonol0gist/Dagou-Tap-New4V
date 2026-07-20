/* ============================================================
 * 主色调色板（全页面只用这几支颜色）
 * ============================================================ */

export const C = {
  cream: '#fff2dc',   // 背景 · 米白（固定不变）
  amber: '#ffb400',   // 主色 · 黄
  gray:  '#87837e',   // 次要 · 灰
  coral: '#ff5a5f',   // 点缀（少量）
  teal:  '#16c2a3',   // 点缀（少量）
  blue:  '#3e7bfa',   // 点缀（少量）
} as const

export const ACCENTS: readonly string[] = [C.coral, C.teal, C.blue]

/* 形状取色：约 62% 主色黄，28% 灰，10% 点缀色 */
export function pickColor(rng: () => number): string {
  const r = rng()
  if (r < 0.62) return C.amber
  if (r < 0.9) return C.gray
  return ACCENTS[(rng() * ACCENTS.length) | 0]
}
