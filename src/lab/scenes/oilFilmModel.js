/**
 * oilFilmModel — 「用油膜法估测油酸分子的大小」共用物理模型
 *
 * 口径（人教版选择性必修三 第一章第 2 节 + NB Oilslick 素材）：
 *   · 油酸酒精溶液浓度 1:1000（体积比，NB 试剂瓶上印的就是 1:1000）
 *   · 1 mL 溶液约 100 滴 → 一滴溶液 0.01 mL
 *   · 纯油酸体积 V = 0.01 mL × 1/1000 = 1×10⁻⁵ mL = 1×10⁻¹¹ m³
 *   · 浅盘 24.5 cm × 20.0 cm，倒入约 2 cm 深的水
 *   · 油膜按 1 cm × 1 cm 方格数：超过半格算 1 格，不足半格舍去
 *   · d = V / S（厚度即单分子油膜的分子直径）
 *
 * 所有长度单位：cm（轮廓坐标系原点在浅盘水面中心，x 向右、y 向下）。
 */

export const TRAY_W = 24.5      // cm
export const TRAY_H = 20.0      // cm
export const CELL = 1           // cm，坐标纸方格边长
export const GRID_COLS = 24     // 水面内可数 24 列 × 20 行 1 cm 方格
export const GRID_ROWS = 20

export const CONC_RATIO = 1000          // 溶液浓度 1:1000
export const DROPS_PER_ML = 100         // 1 mL ≈ 100 滴
export const DROP_VOL_ML = 1 / DROPS_PER_ML   // 0.01 mL
export const V_PURE_ML = DROP_VOL_ML / CONC_RATIO // 1×10⁻⁵ mL
export const V_PURE_M3 = V_PURE_ML * 1e-6         // 1×10⁻¹¹ m³

/* 油膜轮廓：不规则近圆（固定相位，保证每次数格子结果一致） */
const R0 = 8.1
const SEG = 180

/** 油膜轮廓（cm 坐标，grow=1 为稳定后的完整形状） */
export function filmPolygon(grow = 1, seg = SEG) {
  const g = Math.max(0.001, grow)
  const pts = []
  for (let i = 0; i < seg; i++) {
    const th = (i / seg) * Math.PI * 2
    const r = R0 * (1 + 0.085 * Math.sin(3 * th + 0.8) + 0.06 * Math.sin(5 * th + 2.1) + 0.04 * Math.sin(7 * th + 0.3)) * g
    pts.push([Math.cos(th) * r, Math.sin(th) * r])
  }
  return pts
}

/** 点在多边形内（射线法） */
export function pointInPolygon(pts, x, y) {
  let inside = false
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0]
    const yi = pts[i][1]
    const xj = pts[j][0]
    const yj = pts[j][1]
    const hit = (yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi
    if (hit) inside = !inside
  }
  return inside
}

/** 多边形面积（cm²，鞋带公式） */
export function polygonArea(pts) {
  let a = 0
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    a += (pts[j][0] + pts[i][0]) * (pts[j][1] - pts[i][1])
  }
  return Math.abs(a / 2)
}

/**
 * 数格子：1 cm 方格阵列（GRID_COLS × GRID_ROWS），
 * 每格取 8×8 个采样点，落在轮廓内的比例 > 50% 才计入（超过半格算 1 格）。
 * 返回 { count, cols, rows, cells }，cells[r][c] 为 0/1。
 */
export function countFilmCells(poly = filmPolygon(1)) {
  const cells = []
  let count = 0
  const x0 = -GRID_COLS / 2
  const y0 = -GRID_ROWS / 2
  for (let r = 0; r < GRID_ROWS; r++) {
    const row = []
    for (let c = 0; c < GRID_COLS; c++) {
      let hit = 0
      for (let i = 0; i < 8; i++) {
        for (let j = 0; j < 8; j++) {
          const x = x0 + c + (i + 0.5) / 8
          const y = y0 + r + (j + 0.5) / 8
          if (pointInPolygon(poly, x, y)) hit++
        }
      }
      const on = hit / 64 > 0.5 ? 1 : 0
      row.push(on)
      if (on) count++
    }
    cells.push(row)
  }
  return { count, cols: GRID_COLS, rows: GRID_ROWS, cells }
}

/** 由油膜面积（cm²）算分子直径 d = V / S（m） */
export function diameterFromArea(S_cm2) {
  if (!(S_cm2 > 0)) return 0
  return V_PURE_M3 / (S_cm2 * 1e-4)
}

const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' }
function sup(n) {
  return String(n).split('').map(ch => SUP[ch] ?? ch).join('')
}

/** 科学计数法文本，如 4.8×10⁻¹⁰ */
export function sci(x, digits = 1) {
  if (!(x > 0)) return '—'
  const e = Math.floor(Math.log10(x))
  const m = x / Math.pow(10, e)
  return `${m.toFixed(digits)}×10${sup(e)}`
}

/** 记一次实验的稳定结果（固定轮廓 → 固定 S），供两份界面共用 */
export const FILM_RESULT = (() => {
  const poly = filmPolygon(1)
  const { count, cells, cols, rows } = countFilmCells(poly)
  return { poly, count, cells, cols, rows, S_cm2: count, S_m2: count * 1e-4, d_m: diameterFromArea(count) }
})()