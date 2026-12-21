/**
 * newtonFirstRig.js — 「牛顿第一定律（伽利略理想斜面实验台）」共享写实画法
 *   Tab1 暗场（抖音风，深灰 + 橙色实验台）与 Tab2 亮色（PhET 风，浅蓝灰网格 + 浅木实验台）共用。
 *
 * 设计坐标：基准 700×500（与 energyRig / collisionRig 同源），实际按 min(h/500, w/700) 缩放。
 * 几何（世界坐标 m，底端对接点为原点，向右 +x、向上 +y）：
 *   左斜面固定 30°：顶端 (-h·cot30°, h) → 底端 (0, 0)；
 *   右斜面绕底端铰点转动：θ₂ > 0 时沿 (cosθ₂, sinθ₂) 向上，长度 rightRailLen(h, θ₂)；θ₂ = 0 时放平为水平长轨 0–TRACK_LEN（带刻度尺）；
 *   轨面 y = N_FLOOR_Y(66)；底座 N_FLOOR_Y..N_DESK_Y(78)；桌面在 N_DESK_Y。
 *   水平方向：min→max 共 (H_MAX·cot30° + TRACK_LEN) = 3.12 m，ppc ≈ 113 px/m（桌面 1280 宽、右栏 300 px 时）。
 * 右侧 300 px 信息卡栏（panelX = right − 16 − 300）；左带留给器材。
 * 颜色语义：释放高度参考线橙黄 #FFB300、到达高度蓝 #1E88E5（重合时绿 #2E7D32）；速度矢量绿；小球钢银灰（示意半径 N_BALL_R）。
 */
import { rr, txt, FONT, MONO } from './densityRig.js'
import {
  THETA_L_DEG, H_MAX, TRACK_LEN, rightRailLen, cotDeg,
} from './newtonFirstModel.js'

export const N_PANEL_W = 300
export const N_BASE_T = 12
export const N_DESK_Y = 78
export const N_FLOOR_Y = N_DESK_Y - N_BASE_T // 66：轨面（底座上表面）
export const N_BALL_R = 8.5 // 画面示意半径（真实 Ф20 mm 在 113 px/m 下仅 2.3 px，示意放大，不影响读数）
export const N_ORDER = ['base', 'rampL', 'rampR', 'ball']
export const N_PART_NAME = {
  base: '实验台底座',
  rampL: '左斜面（30°）',
  rampR: '右斜面（可倾斜/放平）',
  ball: '钢球',
}

const rad = (d) => (d * Math.PI) / 180

/** 与 collisionLayout / energyLayout 同源：H 基准 500、W ≥ 700 */
export function newtonFirstLayout(w, h) {
  const k = Math.min(h / 500, w / 700) || 1
  const W = w / k
  const H = h / k
  return { k, W, H, left: -W / 2, right: W / 2, top: -H / 2, bottom: H / 2 }
}

/** 舞台几何：左带 = 左斜面投影（h=0.30 时 0.52 m）+ 水平标尺 2.6 m；右栏 300 px */
export function nfGeom(L, { panel = true, panelW = N_PANEL_W } = {}) {
  const panelX = L.right - 16 - panelW
  const x0 = L.left + 14
  const stageRight = panel ? panelX - 14 : L.right - 18
  const leftProj = H_MAX * cotDeg(THETA_L_DEG) // 0.5196 m
  const ppc = (stageRight - x0 - 4) / (leftProj + TRACK_LEN)
  const cornerX = x0 + 4 + leftProj * ppc
  const wx = (m) => cornerX + m * ppc
  return {
    panelX, panelW, x0, stageRight, ppc, cornerX,
    floorY: N_FLOOR_Y, deskY: N_DESK_Y,
    wx, wy: (m) => N_FLOOR_Y - m * ppc,
    baseXL: x0, baseXR: stageRight, rulerEnd: wx(TRACK_LEN),
  }
}

/* ================================================================== */
/* 背景：暗场（抖音风） / 亮色（PhET 风）                                 */
/* ================================================================== */
export function drawNFDarkRoom(ctx, L) {
  ctx.save()
  const g = ctx.createLinearGradient(0, L.top, 0, L.bottom)
  g.addColorStop(0, '#3E444B'); g.addColorStop(0.55, '#31373D'); g.addColorStop(1, '#252A2F')
  ctx.fillStyle = g; ctx.fillRect(L.left, L.top, L.W, L.H)
  // 背景柔光（聚焦实验台）
  const rg = ctx.createRadialGradient(0, N_DESK_Y - 70, 10, 0, N_DESK_Y - 70, 430)
  rg.addColorStop(0, 'rgba(255,214,150,0.11)'); rg.addColorStop(1, 'rgba(255,214,150,0)')
  ctx.fillStyle = rg; ctx.fillRect(L.left, L.top, L.W, L.H)
  const T = N_DESK_Y
  // 桌面（上表面橙色高光带）
  const tg = ctx.createLinearGradient(0, T - 5, 0, T + 3)
  tg.addColorStop(0, '#FFC163'); tg.addColorStop(1, '#F09A33')
  ctx.fillStyle = tg; rr(ctx, L.left, T - 5, L.W, 8.6, 2); ctx.fill()
  // 桌沿
  const eg = ctx.createLinearGradient(0, T + 3, 0, T + 16)
  eg.addColorStop(0, '#E0861F'); eg.addColorStop(1, '#C56C12')
  ctx.fillStyle = eg; ctx.fillRect(L.left, T + 3.4, L.W, 12)
  // 桌裙 → 画布底
  const fg = ctx.createLinearGradient(0, T + 15, 0, L.bottom)
  fg.addColorStop(0, '#8E4F12'); fg.addColorStop(0.2, '#6E3C0E'); fg.addColorStop(1, '#3A2108')
  ctx.fillStyle = fg; ctx.fillRect(L.left, T + 15.4, L.W, Math.max(0, L.bottom - T - 15.4))
  ctx.fillStyle = 'rgba(255,255,255,0.32)'; ctx.fillRect(L.left, T - 4.2, L.W, 1.2)
  ctx.restore()
}

export function drawNFLightRoom(ctx, L) {
  const g = ctx.createLinearGradient(0, L.top, 0, L.bottom)
  g.addColorStop(0, '#F3F7FB'); g.addColorStop(0.55, '#E6EEF6'); g.addColorStop(1, '#D8E4F0')
  ctx.fillStyle = g; ctx.fillRect(L.left, L.top, L.W, L.H)
  ctx.save()
  ctx.strokeStyle = 'rgba(120,144,156,0.11)'; ctx.lineWidth = 0.8
  for (let x = L.left + 40; x < L.right; x += 40) { ctx.beginPath(); ctx.moveTo(x, L.top); ctx.lineTo(x, L.bottom); ctx.stroke() }
  for (let y = L.top + 40; y < L.bottom; y += 40) { ctx.beginPath(); ctx.moveTo(L.left, y); ctx.lineTo(L.right, y); ctx.stroke() }
  ctx.restore()
  const T = N_DESK_Y
  // 地面
  ctx.fillStyle = '#C7D5E3'; ctx.fillRect(L.left, T + 14, L.W, Math.max(0, L.bottom - T - 14))
  // 台面
  const tg = ctx.createLinearGradient(0, T - 8, 0, T + 2)
  tg.addColorStop(0, '#F5ECDC'); tg.addColorStop(1, '#E4D5BD')
  ctx.fillStyle = tg; rr(ctx, L.left, T - 8, L.W, 10, 2); ctx.fill()
  // 台沿 + 挡板
  const eg = ctx.createLinearGradient(0, T + 2, 0, T + 10)
  eg.addColorStop(0, '#DAC9AC'); eg.addColorStop(1, '#C5B190')
  ctx.fillStyle = eg; rr(ctx, L.left, T + 2, L.W, 8, 2); ctx.fill()
  ctx.fillStyle = '#B4A07E'; ctx.fillRect(L.left, T + 10, L.W, 5)
  ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillRect(L.left + 4, T - 7.2, L.W - 8, 1.4)
}

/* ================================================================== */
/* 器材部件                                                            */
/* ================================================================== */
function drawNFBase(ctx, G, dark) {
  const y = N_FLOOR_Y; const h = N_BASE_T
  const xL = G.baseXL; const xR = G.baseXR
  // 橡胶支脚（压在桌面上）
  ctx.fillStyle = dark ? '#15191C' : '#37474F'
  for (const fx of [xL + 24, xR - 24]) { rr(ctx, fx - 11, y + h - 1.5, 22, 4.5, 2); ctx.fill() }
  // 底座主体（铝合金）
  const bg = ctx.createLinearGradient(0, y, 0, y + h)
  if (dark) { bg.addColorStop(0, '#ECEFF1'); bg.addColorStop(0.22, '#B0BEC5'); bg.addColorStop(0.6, '#78909C'); bg.addColorStop(1, '#546E7A') }
  else { bg.addColorStop(0, '#FFFFFF'); bg.addColorStop(0.24, '#DCE7EF'); bg.addColorStop(0.62, '#B3C4D3'); bg.addColorStop(1, '#8FA3B5') }
  rr(ctx, xL, y, xR - xL, h, 3.5); ctx.fillStyle = bg; ctx.fill()
  ctx.strokeStyle = dark ? 'rgba(15,25,32,0.7)' : 'rgba(55,71,79,0.6)'; ctx.lineWidth = 0.9; ctx.stroke()
  // 顶面高光
  ctx.fillStyle = dark ? 'rgba(255,255,255,0.6)' : 'rgba(255,255,255,0.85)'
  ctx.fillRect(xL + 2, y + 1.3, xR - xL - 4, 1.5)
  // 端头螺栓
  for (const bx of [xL + 8, xR - 8]) {
    ctx.beginPath(); ctx.arc(bx, y + h / 2 + 1.4, 2.1, 0, Math.PI * 2)
    ctx.fillStyle = dark ? '#37474F' : '#607D8B'; ctx.fill()
    ctx.beginPath(); ctx.arc(bx - 0.5, y + h / 2 + 1, 0.75, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fill()
  }
}

function drawNFPost(ctx, x, yTop, yBot, dark) {
  if (yBot - yTop < 3) return
  const g = ctx.createLinearGradient(x - 3.5, 0, x + 3.5, 0)
  g.addColorStop(0, dark ? '#90A4AE' : '#B0BEC5'); g.addColorStop(0.45, dark ? '#CFD8DC' : '#ECEFF1'); g.addColorStop(1, dark ? '#455A64' : '#78909C')
  ctx.fillStyle = g; rr(ctx, x - 3, yTop, 6, yBot - yTop, 1.5); ctx.fill()
  ctx.strokeStyle = dark ? 'rgba(15,25,32,0.55)' : 'rgba(55,71,79,0.5)'; ctx.lineWidth = 0.7; ctx.stroke()
  ctx.fillStyle = dark ? '#546E7A' : '#607D8B'; rr(ctx, x - 7, yBot - 3, 14, 3.6, 1.5); ctx.fill()
}

/**
 * 槽轨：从 (x0,y0) 沿屏幕角 a 方向画 len 长；flip=true 时轨体画在局部 −y 一侧（左斜面），否则画在 +y 一侧（右斜面/水平轨）。
 * 局部坐标中 y = 0 为轨面（接触线），轨体厚 6.6 px。
 */
function drawNFRail(ctx, x0, y0, a, len, dark, flip) {
  if (len < 4) return
  ctx.save(); ctx.translate(x0, y0); ctx.rotate(a); if (flip) ctx.scale(1, -1)
  const th = 6.6
  const rg = ctx.createLinearGradient(0, 0, 0, th)
  if (dark) { rg.addColorStop(0, '#F5F7F8'); rg.addColorStop(0.2, '#B0BEC5'); rg.addColorStop(0.58, '#78909C'); rg.addColorStop(1, '#455A64') }
  else { rg.addColorStop(0, '#FFFFFF'); rg.addColorStop(0.22, '#DCE7EF'); rg.addColorStop(0.62, '#B3C4D3'); rg.addColorStop(1, '#8FA3B5') }
  rr(ctx, 0, 0, len, th, 2.2); ctx.fillStyle = rg; ctx.fill()
  ctx.strokeStyle = dark ? 'rgba(15,25,32,0.7)' : 'rgba(55,71,79,0.6)'; ctx.lineWidth = 0.8; ctx.stroke()
  // 导槽凹槽暗带
  ctx.fillStyle = dark ? 'rgba(38,50,56,0.5)' : 'rgba(69,90,100,0.28)'
  rr(ctx, 2.2, th * 0.3, Math.max(0, len - 4.4), th * 0.26, 1); ctx.fill()
  // 顶面高光
  ctx.fillStyle = dark ? 'rgba(255,255,255,0.75)' : 'rgba(255,255,255,0.9)'
  ctx.fillRect(1.6, 0.9, Math.max(0, len - 3.2), 1.1)
  // 远端端头
  ctx.beginPath(); ctx.arc(len - 1.8, th * 0.5, 2.2, 0, Math.PI * 2)
  ctx.fillStyle = dark ? '#B0BEC5' : '#ECEFF1'; ctx.fill()
  ctx.restore()
}

function drawNFHinge(ctx, x, y) {
  const g = ctx.createRadialGradient(x - 1.2, y - 4.4, 0.4, x, y - 3.2, 4.6)
  g.addColorStop(0, '#ECEFF1'); g.addColorStop(0.55, '#78909C'); g.addColorStop(1, '#37474F')
  ctx.beginPath(); ctx.arc(x, y - 3.2, 4.2, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill()
  ctx.strokeStyle = '#263238'; ctx.lineWidth = 0.9; ctx.stroke()
  ctx.beginPath(); ctx.arc(x, y - 3.2, 1.5, 0, Math.PI * 2); ctx.fillStyle = '#263238'; ctx.fill()
}

/** 放平（θ₂ = 0）时的水平刻度尺：0–2.6 m，0.1 m 小格、0.5 m 中格 + 数字 */
function drawNFRuler(ctx, G, dark) {
  const y = N_FLOOR_Y
  ctx.save(); ctx.strokeStyle = dark ? 'rgba(15,25,32,0.85)' : 'rgba(38,50,56,0.82)'; ctx.lineWidth = 0.8
  for (let i = 0; i <= 26; i += 1) {
    const tx = G.wx(i * 0.1)
    const major = i % 5 === 0
    ctx.beginPath(); ctx.moveTo(tx, y + 1.2); ctx.lineTo(tx, y + (major ? 5.6 : 3.8)); ctx.stroke()
  }
  ctx.restore()
  for (let i = 0; i <= 5; i += 1) {
    const m = i * 0.5
    const label = i === 5 ? '2.5 m' : i % 2 === 0 ? String(m) : m.toFixed(1)
    txt(ctx, label, G.wx(m), N_FLOOR_Y + 19.5, { color: dark ? '#FFE0B2' : '#455A64', fs: 7.2, weight: 800, align: 'center', font: MONO })
  }
}

/** 钢球：径向渐变 + 接触阴影 + 随滚动旋转的经线 + 高光 */
export function drawNFBall(ctx, cx, cy, r, spin = 0) {
  ctx.save(); ctx.fillStyle = 'rgba(0,0,0,0.22)'
  ctx.beginPath(); ctx.ellipse(cx, cy + r - 0.9, r * 0.82, 2.2, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore()
  const g = ctx.createRadialGradient(cx - r * 0.36, cy - r * 0.4, r * 0.1, cx, cy, r * 1.06)
  g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.32, '#DDE4EA'); g.addColorStop(0.72, '#93A2AE'); g.addColorStop(1, '#5B6B78')
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill()
  ctx.strokeStyle = '#455A64'; ctx.lineWidth = 1.1; ctx.stroke()
  ctx.save()
  ctx.beginPath(); ctx.arc(cx, cy, r - 0.6, 0, Math.PI * 2); ctx.clip()
  ctx.translate(cx, cy); ctx.rotate(spin)
  ctx.strokeStyle = 'rgba(55,71,79,0.5)'; ctx.lineWidth = 1
  for (const dx of [-r * 0.34, r * 0.34]) { ctx.beginPath(); ctx.moveTo(dx, -r); ctx.lineTo(dx, r); ctx.stroke() }
  ctx.restore()
  ctx.save(); ctx.fillStyle = 'rgba(255,255,255,0.8)'
  ctx.beginPath(); ctx.ellipse(cx - r * 0.34, cy - r * 0.42, r * 0.24, r * 0.14, -0.6, 0, Math.PI * 2); ctx.fill(); ctx.restore()
}

/** 小球球心屏幕坐标（接触点 world → 屏幕，再沿轨面法线偏 r） */
export function nfBallCenter(G, run, st) {
  const r = N_BALL_R
  let nx = 0; let ny = -1
  if (st.phase === 'down') { nx = Math.sin(rad(THETA_L_DEG)); ny = -Math.cos(rad(THETA_L_DEG)) }
  else if (st.phase === 'up' || st.phase === 'top') { const t = rad(run.thetaR); nx = Math.sin(t); ny = -Math.cos(t) }
  return { cx: G.wx(st.x) + nx * r, cy: G.wy(st.y) + ny * r }
}

/** 装配 ghost 框（4 件） */
export function nfGhostBox(G, key, h = 0.30, thetaR = 30) {
  const F = N_FLOOR_Y
  const thL = rad(THETA_L_DEG)
  const cX = G.cornerX
  if (key === 'base') return { x: G.baseXL - 3, y: F - 3, w: G.baseXR - G.baseXL + 6, h: N_BASE_T + 8 }
  if (key === 'rampL') {
    const topX = cX - (h / Math.tan(thL)) * G.ppc
    const topY = F - h * G.ppc
    return { x: topX - 7, y: topY - 8, w: cX - topX + 12, h: F - topY + 16 }
  }
  if (key === 'rampR') {
    if (thetaR <= 0) return { x: cX - 4, y: F - 8, w: TRACK_LEN * G.ppc + 10, h: N_BASE_T + 14 }
    const len = rightRailLen(h, thetaR) * G.ppc
    const ang = rad(thetaR)
    const ex = cX + len * Math.cos(ang)
    const ey = F - len * Math.sin(ang)
    return { x: cX - 5, y: ey - 9, w: ex - cX + 12, h: F - ey + 14 }
  }
  // ball：放在左斜面顶端
  const topX = cX - (h / Math.tan(thL)) * G.ppc
  const topY = F - h * G.ppc
  const cx = topX + Math.sin(thL) * N_BALL_R
  const cy = topY - Math.cos(thL) * N_BALL_R
  return { x: cx - N_BALL_R - 6, y: cy - N_BALL_R - 6, w: 2 * N_BALL_R + 12, h: 2 * N_BALL_R + 12 }
}

/* ================================================================== */
/* 辅助：虚线 / 速度箭头                                                */
/* ================================================================== */
function dashH(ctx, x0, x1, y, col, lw = 1.3, dash = [5, 4]) {
  ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.setLineDash(dash)
  ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke(); ctx.restore()
}

function drawNFArrow(ctx, cx, cy, dx, dy, len, col, lw = 2.1) {
  if (len < 3) return
  const tx = cx + dx * len; const ty = cy + dy * len
  const px = -dy; const py = dx
  ctx.save(); ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = lw; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(tx - dx * 7, ty - dy * 7); ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(tx, ty)
  ctx.lineTo(tx - dx * 8.5 + px * 4.1, ty - dy * 8.5 + py * 4.1)
  ctx.lineTo(tx - dx * 8.5 - px * 4.1, ty - dy * 8.5 - py * 4.1)
  ctx.closePath(); ctx.fill()
  ctx.restore()
}

/* ================================================================== */
/* 总装：底座 → 左斜面 → 右斜面（含铰链、刻度尺）→ 参考线 → 钢球 / 矢量  */
/* ================================================================== */
/**
 * o = { theme:'dark'|'light', parts:{base,rampL,rampR,ball}, h, thetaR,
 *       ball:{ run, st } | null, showRef, showVec, showReached, showStopLabel }
 */
export function drawNFApparatus(ctx, L, G, o = {}) {
  const dark = o.theme === 'dark'
  const parts = o.parts || { base: true, rampL: true, rampR: true, ball: true }
  const h = o.h ?? 0.30
  const thetaR = o.thetaR ?? 30
  const ppc = G.ppc
  const F = N_FLOOR_Y
  const thL = rad(THETA_L_DEG)
  const cX = G.cornerX
  const topX = cX - (h / Math.tan(thL)) * ppc
  const topY = F - h * ppc
  const ra = rad(thetaR)
  const xEnd = G.rulerEnd

  if (parts.base) drawNFBase(ctx, G, dark)

  if (parts.rampL) {
    // 支撑立柱（斜面中点，底部落在底座上）
    const mx = (cX + topX) / 2
    const my = (F + topY) / 2
    drawNFPost(ctx, mx, my + 7.4, F, dark)
    const len = Math.hypot(cX - topX, F - topY)
    drawNFRail(ctx, cX, F, -(Math.PI - thL), len, dark, true)
  }

  if (parts.rampR) {
    if (thetaR > 0) {
      const len = rightRailLen(h, thetaR) * ppc
      drawNFRail(ctx, cX, F, -ra, len, dark, false)
    } else {
      drawNFRail(ctx, cX, F, 0, TRACK_LEN * ppc, dark, false)
      drawNFRuler(ctx, G, dark)
    }
    drawNFHinge(ctx, cX, F)
    if (thetaR > 0) {
      // 铰点角度弧 + 倾角标签（放桌沿一行，避开斜面上的小球）
      ctx.save(); ctx.strokeStyle = dark ? 'rgba(144,202,249,0.85)' : 'rgba(21,101,192,0.75)'; ctx.lineWidth = 1.1
      ctx.beginPath(); ctx.arc(cX, F, 20, -ra, 0); ctx.stroke(); ctx.restore()
      txt(ctx, `θ₂ = ${thetaR}°`, cX + 16, F + 19.5, { color: dark ? '#90CAF9' : '#1565C0', fs: 8.2, weight: 900, align: 'left', font: MONO })
    }
  }

  // 等高参考线（释放高度 h）
  const yh = F - h * ppc
  const runB = o.ball && o.ball.run
  const rampReached = !!(o.showReached && runB && runB.mode === 'ramp')
  const eqReached = !!(rampReached && Math.abs(runB.heightRatio - 1) < 0.005)
  if (o.showRef !== false && parts.rampL) {
    if (eqReached) {
      dashH(ctx, topX, xEnd, yh, '#2E7D32', 1.9, [6, 3])
      txt(ctx, `h′ = h = ${h.toFixed(2)} m ✓`, xEnd, yh - 9, { color: dark ? '#A5D6A7' : '#1B5E20', fs: 8.3, weight: 900, align: 'right', font: MONO })
    } else {
      dashH(ctx, topX, xEnd, yh, dark ? '#FFC107' : '#F57C00', 1.3, [5, 4])
      txt(ctx, `释放高度 h = ${h.toFixed(2)} m`, xEnd, yh - 9, { color: dark ? '#FFD54F' : '#E65100', fs: 8.2, weight: 900, align: 'right' })
      if (rampReached) {
        const yr = F - runB.hReach * ppc
        dashH(ctx, topX, xEnd, yr, dark ? '#64B5F6' : '#1E88E5', 1.5, [5, 4])
        txt(ctx, `h′ = ${runB.hReach.toFixed(3)} m < h`, xEnd, yr - 9, { color: dark ? '#90CAF9' : '#1565C0', fs: 8.3, weight: 900, align: 'right', font: MONO })
      }
    }
  }

  // 钢球 + 速度矢量
  if (parts.ball && o.ball && o.ball.st) {
    const { run, st } = o.ball
    const { cx, cy } = nfBallCenter(G, run, st)
    drawNFBall(ctx, cx, cy, N_BALL_R, (st.along * ppc) / N_BALL_R)
    const v = Math.abs(st.v)
    if (o.showVec !== false && v > 0.02) {
      let dx = 1; let dy = 0
      if (st.phase === 'down') { dx = Math.cos(thL); dy = Math.sin(thL) }
      else if (st.phase === 'up') { dx = Math.cos(ra); dy = -Math.sin(ra) }
      const kv = Math.min(ppc * 0.24, 40)
      const len = Math.min(v * kv + 10, 92)
      drawNFArrow(ctx, cx, cy, dx, dy, len, dark ? '#69F0AE' : '#2E7D32', 2.1)
      // 速度标签居中于球上方；球靠近右端时左移，避免伸出舞台叠到右侧卡片
      const vlx = Math.max(G.x0 + 40, Math.min(cx, G.stageRight - 34))
      txt(ctx, `v = ${v.toFixed(2)} m/s`, vlx, cy - N_BALL_R - 9.5, { color: dark ? '#B9F6CA' : '#1B5E20', fs: 8.4, weight: 900, align: 'center', font: MONO })
    }
  }

  // 水平面停止 / 匀速标签
  if (o.showStopLabel && runB && runB.mode === 'flat') {
    const { run, st } = o.ball
    if (st.phase === 'stopped' || st.phase === 'cruise') {
      const lx = G.wx(st.x)
      if (run.forever) {
        // 画在标尺刻度数字下方一行（桌面裙边），与球上方的速度标签、等高虚线都错开
        txt(ctx, '∞ 匀速不停', lx + 2, F + 36, { color: dark ? '#90CAF9' : '#1565C0', fs: 8.5, weight: 900, align: 'right' })
      } else {
        ctx.save(); ctx.strokeStyle = dark ? '#64B5F6' : '#1E88E5'; ctx.lineWidth = 1.4
        ctx.beginPath(); ctx.moveTo(lx, F + 0.5); ctx.lineTo(lx, F + 9); ctx.stroke(); ctx.restore()
        txt(ctx, `x = ${run.xStop.toFixed(2)} m`, lx, F - 26, { color: dark ? '#90CAF9' : '#1565C0', fs: 8.5, weight: 900, align: 'center', font: MONO })
      }
    }
  }
}

/* ================================================================== */
/* 卡片：通用的「a / b 双横条」对照图（照 collisionRig.drawCChart 同款）  */
/* ================================================================== */
/**
 * rows: [{ label, a, b, max?, note, ok?, cA?, cB? }]
 * 返回卡片高度。行高 24 px；标题行 24 px。
 */
export function drawNChart(ctx, x, y, w, { title, legend = ['到达 h′', '释放 h'], rows, cA = '#2E7D32', cB = '#FB8C00' } = {}) {
  const rowH = 24
  const h = 26 + rows.length * rowH + 4
  rr(ctx, x, y, w, h, 11)
  ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill()
  ctx.strokeStyle = '#DDE5ED'; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, title, x + 11, y + 14, { color: '#263238', fs: 10, weight: 900 })
  const lx = x + w - 10
  txt(ctx, `▬ ${legend[1]}`, lx, y + 14, { color: cB, fs: 7.8, weight: 800, align: 'right' })
  txt(ctx, `▬ ${legend[0]}`, lx - 60, y + 14, { color: cA, fs: 7.8, weight: 800, align: 'right' })
  rows.forEach((r, i) => {
    const ry = y + 26 + i * rowH
    const colA = r.cA || cA
    const colB = r.cB || cB
    txt(ctx, r.label, x + 11, ry + 8, { color: '#37474F', fs: 8.2, weight: 900 })
    const bx = x + 62
    const bMax = x + w - 64
    const bw = bMax - bx
    const mx = r.max || Math.max(Math.abs(r.a), Math.abs(r.b), 1e-9)
    rr(ctx, bx, ry, bw, 16, 4); ctx.fillStyle = '#ECEFF1'; ctx.fill()
    const wa = Math.max(1.5, bw * Math.min(1, Math.abs(r.a) / mx))
    const wb = Math.max(1.5, bw * Math.min(1, Math.abs(r.b) / mx))
    rr(ctx, bx, ry + 1.5, wa, 5.6, 2.8); ctx.fillStyle = colA; ctx.fill()
    rr(ctx, bx, ry + 9, wb, 5.6, 2.8); ctx.fillStyle = colB; ctx.fill()
    const okCol = r.ok === false ? '#C62828' : r.ok === true ? '#2E7D32' : '#546E7A'
    txt(ctx, r.note || '', x + w - 9, ry + 8, { color: okCol, fs: 7.6, weight: 800, align: 'right', font: MONO })
  })
  return h
}

export { rr, txt, FONT, MONO }