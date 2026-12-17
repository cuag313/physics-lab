/**
 * prismDispersionModel — 三棱镜白光色散（高中物理 选择性必修第一册 · 拓展）
 *
 * 物理口径：
 *   - 白光由各种色光组成；同一介质对不同色光的折射率不同：n_红 最小，n_紫 最大。
 *   - 柯西色散公式（简化两参数）：n(λ) = N0 + B / λ²（λ 以 µm 计）：N0 = 1.50，B = 0.005 µm²
 *       → n(700 nm 红) = 1.510，n(540 nm 绿) = 1.517，n(400 nm 紫) = 1.531（Δn ≈ 0.021）。
 *   - 等边三棱镜顶角 A = 60°（玻璃棱镜，置于空气中），光从左侧斜面射入、右侧斜面射出，
 *     两次折射后：δ = i1 + i2 − A（偏向角）；n 越大偏折越厉害 → 紫光偏折最大、红光偏折最小，
 *     出射后在光屏上形成 上红 → 下紫 的七色光带。
 *   - 几何光路用矢量形式的折射定律逐面求解（见 traceRay），不依赖视觉近似；
 *     只有「出射后色散张角」为便于课堂观察按 (1 + gain) 倍放大绘制（drawDir），偏向角数值仍是真实值。
 */

export const N0 = 1.5
export const B_DISP = 0.005
export const APEX_DEG = 60
export const SIDE_L = 160
export const VIS_GAIN = 4.5

/** 七色光：波长 λ（nm）、展示色、顺序 红 → 紫 */
export const WL = [
  { name: '红', wl: 700, color: '#E53935' },
  { name: '橙', wl: 620, color: '#FB8C00' },
  { name: '黄', wl: 580, color: '#F9A825' },
  { name: '绿', wl: 540, color: '#2E9E4F' },
  { name: '蓝', wl: 480, color: '#1E88E5' },
  { name: '靛', wl: 440, color: '#3949AB' },
  { name: '紫', wl: 400, color: '#8E24AA' },
]

/** 折射率 n(λ)（λ：nm），柯西公式两参数形式 */
export function nOf(wlNm) {
  const um = wlNm / 1000
  return N0 + B_DISP / (um * um)
}

/** 等边三棱镜顶点（顶角朝上，重心在原点；y 向下）：A 顶，B 左下，C 右下 */
export function prismVerts(L = SIDE_L) {
  const R = L / Math.sqrt(3)
  return {
    A: { x: 0, y: -R },
    B: { x: -L / 2, y: R / 2 },
    C: { x: L / 2, y: R / 2 },
  }
}

const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y })
const dot = (a, b) => a.x * b.x + a.y * b.y
const unit = a => {
  const l = Math.hypot(a.x, a.y) || 1
  return { x: a.x / l, y: a.y / l }
}
/** 线段 p1→p2 的外法线（背离内点 interior） */
function outwardNormal(p1, p2, interior) {
  const e = unit(sub(p2, p1))
  let n = { x: e.y, y: -e.x }
  if (dot(n, sub(interior, p1)) > 0) n = { x: -n.x, y: -n.y }
  return n
}

/** 射线 origin + t·dir 与线段 p1-p2 的交点：返回 { t, s, point } 或 null（s∈[0,1] 为在线段上） */
export function rayHitSegment(origin, dir, p1, p2) {
  const ex = p2.x - p1.x
  const ey = p2.y - p1.y
  const det = dir.x * ey - dir.y * ex
  if (Math.abs(det) < 1e-12) return null
  const ox = p1.x - origin.x
  const oy = p1.y - origin.y
  const t = (ox * ey - oy * ex) / det
  const s = (ox * dir.y - oy * dir.x) / det
  if (t <= 1e-9 || s < -1e-6 || s > 1 + 1e-6) return null
  return { t, s, point: { x: origin.x + dir.x * t, y: origin.y + dir.y * t } }
}

/**
 * 矢量斯涅尔折射：入射方向 d（单位）、界面法线 n（单位，方向任取，这里取「指向新介质」的正向约定由调用者保证）
 * 这里约定：N 为指向入射侧的 outward 法线（d·N < 0）；n1→n2。返回折射方向或 null（全反射）。
 */
export function refractDir(d, N, n1, n2) {
  const cosI = -dot(d, N) /* > 0 */
  const eta = n1 / n2
  const k = 1 - eta * eta * (1 - cosI * cosI)
  if (k < 0) return null
  return unit({
    x: eta * d.x + (eta * cosI - Math.sqrt(k)) * N.x,
    y: eta * d.y + (eta * cosI - Math.sqrt(k)) * N.y,
  })
}

/** 等边三棱镜顶点（绕重心顺时针旋转 rotDeg 度；y 向下）：A 顶，B 左下，C 右下 */
export function prismVertsRot(L, rotDeg) {
  const V = prismVerts(L)
  const a = (rotDeg * Math.PI) / 180
  const c = Math.cos(a)
  const s = Math.sin(a)
  const R = p => ({ x: p.x * c - p.y * s, y: p.x * s + p.y * c })
  return { A: R(V.A), B: R(V.B), C: R(V.C) }
}

export function traceRay(origin, dir, n, L = SIDE_L, rotDeg = 0) {
  const V = prismVertsRot(L, rotDeg)
  const dIn = unit(dir)
  const centroid = { x: 0, y: 0 }
  const faces = [
    { key: 'AB', p1: V.A, p2: V.B },
    { key: 'AC', p1: V.A, p2: V.C },
    { key: 'BC', p1: V.B, p2: V.C },
  ]
  /* 入射：找最近的交点 */
  let f1 = null
  let hit1 = null
  for (const f of faces) {
    const h = rayHitSegment(origin, dIn, f.p1, f.p2)
    if (h && (!hit1 || h.t < hit1.t)) { hit1 = h; f1 = f }
  }
  if (!hit1) return { entry: null, exit: null, dirOut: null, n, dev: 0, tir: false, missed: true }
  const N1 = outwardNormal(f1.p1, f1.p2, centroid)
  const dGlass = refractDir(dIn, N1, 1, n)
  if (!dGlass) return { entry: hit1.point, exit: null, dirOut: null, n, dev: 0, tir: true }
  /* 玻璃内光线与另外两面（AC 右斜面、BC 底面）的最近交点 */
  let f2 = null
  let hit2 = null
  for (const f of faces) {
    if (f === f1) continue
    const h = rayHitSegment(hit1.point, dGlass, f.p1, f.p2)
    if (h && (!hit2 || h.t < hit2.t)) { hit2 = h; f2 = f }
  }
  if (!hit2) return { entry: hit1.point, dirIn: dGlass, exit: null, dirOut: null, n, dev: 0, tir: true }
  const N2 = outwardNormal(f2.p1, f2.p2, centroid)
  /* 出射时 dGlass·N2 > 0：把 outward 法线反向作为「迎着入射光」的法线传入 */
  const dOut = refractDir(dGlass, { x: -N2.x, y: -N2.y }, n, 1)
  /* 入射角 i1、玻璃内折射角 r1（度） */
  const i1 = (Math.acos(Math.min(1, Math.max(-1, -dot(dIn, N1)))) * 180) / Math.PI
  const r1 = (Math.acos(Math.min(1, Math.max(-1, -dot(dGlass, N1)))) * 180) / Math.PI
  /* 出射面上光线从玻璃内部射来，dGlass 与 outward 法线 N2 同向：入射角相对内法线计算 */
  const r2 = (Math.acos(Math.min(1, Math.max(-1, dot(dGlass, N2)))) * 180) / Math.PI
  const face = f2.key
  if (!dOut) {
    return { entry: hit1.point, dirIn: dGlass, exit: hit2.point, face, dirOut: null, n, dev: 0, tir: true, i1, r1, r2 }
  }
  const i2 = (Math.acos(Math.min(1, Math.max(-1, dot(dOut, N2)))) * 180) / Math.PI
  /* 偏向角 δ：出射方向相对入射方向顺时针（y 向下坐标里为正 = 向底边偏折）转过的角度 */
  const cross = dIn.x * dOut.y - dIn.y * dOut.x
  const dev = (Math.atan2(cross, dot(dIn, dOut)) * 180) / Math.PI
  return { entry: hit1.point, dirIn: dGlass, exit: hit2.point, face, dirOut: dOut, n, dev, tir: false, i1, r1, r2, i2 }
}

/** 展示用出射方向：以绿光为基准，把色散张角放大 VIS_GAIN 倍（仅用于绘制扇形；数值表仍用真实 dev） */
export function drawDir(dirOut, dev, devGreen, gain = VIS_GAIN) {
  const base = Math.atan2(dirOut.y, dirOut.x)
  const a = base + ((dev - devGreen) * gain * Math.PI) / 180
  return { x: Math.cos(a), y: Math.sin(a) }
}

/** 光屏上七色光带的位置（沿屏方向偏移，px）：以绿光中心为 0，红为负（上）、紫为正（下） */
export function spectrumOffsets(L = SIDE_L) {
  const green = traceRay({ x: -320, y: 0 }, { x: 1, y: 0 }, nOf(540), L)
  return WL.map(w => {
    const t = traceRay({ x: -320, y: 0 }, { x: 1, y: 0 }, nOf(w.wl), L)
    return { name: w.name, wl: w.wl, color: w.color, n: t.n, dev: t.dev, gain: t.dev - green.dev }
  })
}

/* ---------- Tab1 演示场景的几何（620×380，原点在画布中心） ---------- */
export const SCENE = {
  cx: -50, cy: -40, /* 三棱镜重心 */
  screenX: 214, /* 光屏位置 x */
  screenTop: 16, screenH: 104,
}
const TILT = (20 * Math.PI) / 180
export const INCIDENT_DIR = unit({ x: Math.cos(TILT), y: -Math.sin(TILT) })
/** 入射光线上一点（相对棱镜重心；在左斜面外 176 px 处） */
const ENTRY_REL = { x: -68.9, y: 27.0 }
const ORIGIN_REL = { x: ENTRY_REL.x - 176 * INCIDENT_DIR.x, y: ENTRY_REL.y - 176 * INCIDENT_DIR.y }
/** 入射光起点（设计坐标） */
export const INCIDENT_START = { x: SCENE.cx + ORIGIN_REL.x, y: SCENE.cy + ORIGIN_REL.y }

/**
 * 演示场景中的一束色光：入口点、出射点、展示用出射方向（色散张角 ×gain 放大）、打到光屏上的 y。
 * 数值中的 n 与 dev 仍是真实值。
 */
export function traceScene(wlNm, gain = VIS_GAIN) {
  const greenDev = traceRay(ORIGIN_REL, INCIDENT_DIR, nOf(540)).dev
  const t = traceRay(ORIGIN_REL, INCIDENT_DIR, nOf(wlNm))
  const entry = { x: t.entry.x + SCENE.cx, y: t.entry.y + SCENE.cy }
  const exit = { x: t.exit.x + SCENE.cx, y: t.exit.y + SCENE.cy }
  const dir = drawDir(t.dirOut, t.dev, greenDev, gain)
  const k = (SCENE.screenX - exit.x) / Math.max(0.05, dir.x)
  const screenY = exit.y + dir.y * k
  return { n: t.n, dev: t.dev, entry, exit, dir, dirReal: t.dirOut, screenY, i1: t.i1, r1: t.r1, r2: t.r2, i2: t.i2 }
}

/** 棱镜顶点（设计坐标） */
export function sceneVerts() {
  const V = prismVerts()
  return { A: { x: V.A.x + SCENE.cx, y: V.A.y + SCENE.cy }, B: { x: V.B.x + SCENE.cx, y: V.B.y + SCENE.cy }, C: { x: V.C.x + SCENE.cx, y: V.C.y + SCENE.cy } }
}

/** 七色光在演示场景中的完整光路 + 光屏上的位置 */
export function spectrumScene(gain = VIS_GAIN) {
  return WL.map(w => ({ ...w, ...traceScene(w.wl, gain) }))
}

/* ---------- Tab2 自己动手实验台（1 cm = 20 px，720×480，原点在画布中心） ---------- */
export const LAB = {
  cx: -70, cy: -30, /* 三棱镜重心（默认） */
  sidePx: 100, /* 三棱镜边长 5 cm */
  srcX: -220.3, srcY: 18.2, /* 白光光源出光口（沿 20° 仰角射向棱镜左斜面中部） */
  screenX: 232, screenW: 16, screenTop: -110, screenBottom: 185,
  rotDefault: 0, rotMin: -14, rotMax: 15, rotStep: 1,
  visGain: 3.5, /* 出射色散张角放大倍数（仅绘制 / 光屏落点；n、δ 数值为真实值） */
  i1Min: 34.5, MAX_ROWS: 3,
}
/** Tab2 入射光方向（20° 仰角，指向右上方） */
export const LAB_SRC_DIR = INCIDENT_DIR

/** Tab2：给定三棱镜转角 rotDeg（绕重心顺时针，度，≈ 入射角 i1 − 50°），追迹某波长色光 */
export function labTrace(wlNm, rotDeg) {
  const origin = { x: LAB.srcX - LAB.cx, y: LAB.srcY - LAB.cy }
  const g0 = traceRay(origin, LAB_SRC_DIR, nOf(540), LAB.sidePx, rotDeg)
  const t = traceRay(origin, LAB_SRC_DIR, nOf(wlNm), LAB.sidePx, rotDeg)
  const shift = p => (p ? { x: p.x + LAB.cx, y: p.y + LAB.cy } : null)
  const entry = shift(t.entry)
  const exit = shift(t.exit)
  let screenY = null
  let onScreen = false
  let dirDraw = null
  if (exit && t.dirOut && t.dirOut.x > 0.05) {
    /* 出射方向：以绿光为基准，把色散张角放大 visGain 倍（展示用） */
    const base = Math.atan2(t.dirOut.y, t.dirOut.x)
    const a = base + ((t.dev - g0.dev) * LAB.visGain * Math.PI) / 180
    dirDraw = { x: Math.cos(a), y: Math.sin(a) }
    const k = (LAB.screenX - exit.x) / dirDraw.x
    if (k > 0) {
      screenY = exit.y + dirDraw.y * k
      onScreen = exit.x < LAB.screenX && screenY > LAB.screenTop + 8 && screenY < LAB.screenBottom - 8
    }
  }
  return { n: t.n, dev: t.dev, i1: t.i1, tir: !!t.tir, entry, exit, dirOut: t.dirOut, dirDraw, screenY, onScreen, face: t.face }
}

/** Tab2：当前转角下七色光的光路 */
export function labSpectrum(rotDeg) {
  return WL.map(w => ({ ...w, ...labTrace(w.wl, rotDeg) }))
}

/** Tab2：能否记录当前这一组——光源已打开、i₁ ≥ 35°、七色光都射出并落在光屏上、该转角未记过、未满 3 组 */
export function canRecordPrism(rotDeg, rows = [], lightOn = false) {
  if (!lightOn) return false
  if (rows.length >= LAB.MAX_ROWS) return false
  if (rotDeg < LAB.rotMin || rotDeg > LAB.rotMax) return false
  const sp = labSpectrum(rotDeg)
  const green = sp[3]
  if (green.tir || green.i1 < LAB.i1Min) return false
  if (!sp.every(s => !s.tir && s.onScreen)) return false
  return !rows.some(r => Math.abs(r.rot - rotDeg) < 0.5)
}

/** Tab2：生成一组记录（真实值：入射角 i1、绿光偏向角 δ、红/紫偏向角与差值） */
export function recordPrismRow(no, rotDeg) {
  const sp = labSpectrum(rotDeg)
  const red = sp[0]
  const green = sp[3]
  const violet = sp[6]
  return {
    no,
    rot: Math.round(rotDeg),
    i1: Math.round(green.i1 * 10) / 10,
    dev: Math.round(green.dev * 10) / 10,
    devRed: Math.round(red.dev * 10) / 10,
    devViolet: Math.round(violet.dev * 10) / 10,
    spread: Math.round((violet.dev - red.dev) * 10) / 10,
  }
}

export function prismDone(rows = []) {
  return rows.length >= LAB.MAX_ROWS
}

export const PRISM_CONCLUSION =
  '白光通过三棱镜后，光屏上从上到下依次出现红、橙、黄、绿、蓝、靛、紫七色光带——白光是由多种色光组成的复色光。' +
  '同一介质对不同色光的折射率不同：紫光折射率最大、偏折最厉害（偏向角最大）；红光折射率最小、偏折最小。' +
  '改变入射角多次实验，都是紫光偏折最大、红光偏折最小，且光屏上始终是上红下紫。'

export const PRISM_SHORT = '色散：白光 → 上红下紫七色光带；紫光偏折最大、红光偏折最小'

/** 白光三棱镜色散要点（Tab1 卡片 / 结论用） */
export const DISPERSION_CONCLUSION =
  '白光由红、橙、黄、绿、蓝、靛、紫等多种色光组成；同一介质对不同色光的折射率不同：n_红 最小、n_紫 最大。' +
  '白光经三棱镜两次折射后，红光偏折最小、紫光偏折最大，在光屏上形成上红下紫的彩色光带——这就是光的色散。' +
  '雨后彩虹、分光镜都是色散现象。'

export const DISPERSION_SHORT = '紫光偏折最大、红光偏折最小 → 上红下紫的七色光带（光的色散）'