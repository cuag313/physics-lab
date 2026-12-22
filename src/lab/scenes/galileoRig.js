/**
 * galileoRig.js — 「伽利略自由落体实验」共享写实画法
 *   Tab1 暗场（深灰 + 暖橙实验台）与 Tab2 亮色（浅蓝灰网格 + 浅木实验台）共用。
 *
 * 设计坐标：基准 700×500，实际按 min(h/500, w/700) 缩放（与 circularMotionRig 同源）。
 * 桌面线 GAL_DESK_Y = 122。
 *
 * 方案 A「牛顿管」（人教版必修一 图 2.4-1 / J2153 规格：玻璃直管 Ø48 × 950 mm，有效下落 h = 0.90 m）：
 *   PPM = 300 px/m（1 cm = 3 px）→ 玻璃管 14.4 × 285 px，上下金属帽 18 × 8 px，有效下落 270 px；
 *   下端帽侧面：两通阀（蓝手柄）+ 压力表（0–120 kPa，r = 19 px 放大读表）+ 软管 → 手摇抽气筒（蓝筒 + 黑 T 形拉手）；
 *   管内：金属片（银）与羽毛片（黄），由顶端磁吸释放端吸住 → 松「吸」同时释放（慢镜 ×0.4）。
 *   竖直排布：底座 y∈[116,122]，下帽 y∈[108,116]，玻璃 y∈[−177,108]，上帽 y∈[−185,−177]；
 *   有效下落区 objTop = −166 → objBot = 104（270 px = 0.90 m）。
 *
 * 方案 B「伽利略斜面」（带槽木板 + 铰链底座 + 角度盘 + 升降支腿 + 青铜球 Ø40 mm + 节拍器等时标记）：
 *   PPM = 260 px/m → 木板 1.20 m = 312 px、厚 6 px；铰链 (hx, hy = 114) 在左；右端抬高 L·sinθ 由支腿托住；
 *   角度盘半径 64 px（0°–90°，每 10° 一刻）；铜球 r = 5.2 px 在板面法线上方 (板厚/2 + r)；
 *   节拍器每 Δt = 0.10 s 一拍，每拍沿板面落一个等时标记点（白点红边）。
 *
 * 颜色语义：金属片 / 铜球 橙 #E08A2F、羽毛 金 #F9A825、真空 / 同步 绿 #2E7D32、空气 / 落后 红 #E0483E、θ 扇区橙 #EF6C00。
 */
import { rr, txt, FONT, MONO } from './densityRig.js'
import { TUBE_DIAM, TUBE_LEN, TUBE_H, BALL_D, INCLINE_L, MARK_DT } from './galileoModel.js'

export const GAL_PANEL_W = 300
export const GAL_DESK_Y = 122
export const GAL_PPM_TUBE = 300 // px / m
export const GAL_PPM_RAMP = 260 // px / m
export const GAUGE_MAX = 120 // kPa（量程覆盖 101 kPa 与 ≈0 kPa 两个读数）

export const TUBE_GLASS_W = TUBE_DIAM * GAL_PPM_TUBE // 14.4
export const TUBE_GLASS_H = TUBE_LEN * GAL_PPM_TUBE // 285
export const TUBE_CAP_W = 18
export const TUBE_CAP_H = 8
export const TUBE_BASE_H = 6
export const TUBE_PAD_TOP = 11 // 上端磁吸释放垫（0.037 m）
export const TUBE_PAD_BOT = 4 // 下端缓冲垫
export const TUBE_SPAN = TUBE_H * GAL_PPM_TUBE // 270 px = 0.90 m（= 285 − 11 − 4）
export const FEATHER_H = 11 // 羽毛画高（px）

export const RAMP_L = INCLINE_L * GAL_PPM_RAMP // 312 px
export const RAMP_TH = 6
export const RAMP_BALL_R = (BALL_D / 2) * GAL_PPM_RAMP // 5.2 px
export const RAMP_ARC_R = 64

export const GAL_ORDER = {
  tube: ['stand', 'tube', 'pump', 'load'],
  incline: ['hinge', 'board', 'ball', 'ticker'],
}
export const GAL_SCHEMES = [
  { id: 'tube', label: '① 牛顿管', short: '牛顿管', title: '牛顿管 · 真空落体' },
  { id: 'incline', label: '② 伽利略斜面', short: '伽利略斜面', title: '伽利略斜面 · s ∝ t²' },
]
export const GAL_PART_NAME = {
  stand: '铁架底座（底座 + 立柱 + 两个夹环）',
  tube: '牛顿管（玻璃管 Ø48 × 950 mm + 上下金属帽）',
  pump: '抽气筒 + 阀门 + 压力表 + 软管',
  load: '金属片 + 羽毛片（放进管内顶端）',
  hinge: '铰链底座 + 角度盘（0°–90°）',
  board: '带槽木板（1.20 m）+ 升降支腿',
  ball: '青铜球（Ø40 mm）',
  ticker: '节拍器（每 0.10 s 一拍）',
}
export const GAL_PART_SHORT = {
  stand: '铁架底座',
  tube: '牛顿管',
  pump: '抽气筒+压力表',
  load: '金属片+羽毛',
  hinge: '铰链+角度盘',
  board: '斜槽木板+支腿',
  ball: '青铜球',
  ticker: '节拍器',
}

export const GAL_COL = {
  metal: '#E08A2F', feather: '#F9A825', vacuum: '#2E7D32', air: '#E0483E',
  orange: '#E65100', gold: '#FFD54F', wood: '#B08A52',
}

export function galileoLayout(w, h) {
  const k = Math.min(h / 500, w / 700) || 1
  const W = w / k
  const H = h / k
  return { k, W, H, left: -W / 2, right: W / 2, top: -H / 2, bottom: H / 2 }
}

/** 舞台几何：面板列（右 300 px）+ 实验舞台 */
export function galGeom(L, { panel = true, panelW = GAL_PANEL_W } = {}) {
  const panelX = L.right - 16 - panelW
  const x0 = L.left + 14
  const stageRight = panel ? panelX - 14 : L.right - 16
  const stageW = stageRight - x0
  const cx = (x0 + stageRight) / 2
  return { panelX, panelW, x0, stageRight, stageW, cx, deskY: GAL_DESK_Y }
}

/* ================================================================== */
/* 背景（与 circularMotionRig 同一套质感）                              */
/* ================================================================== */
export function drawGALDarkRoom(ctx, L) {
  ctx.save()
  const g = ctx.createLinearGradient(0, L.top, 0, L.bottom)
  g.addColorStop(0, '#3E444B'); g.addColorStop(0.55, '#31373D'); g.addColorStop(1, '#252A2F')
  ctx.fillStyle = g; ctx.fillRect(L.left, L.top, L.W, L.H)
  const rg = ctx.createRadialGradient(0, GAL_DESK_Y - 80, 10, 0, GAL_DESK_Y - 80, 430)
  rg.addColorStop(0, 'rgba(255,214,150,0.11)'); rg.addColorStop(1, 'rgba(255,214,150,0)')
  ctx.fillStyle = rg; ctx.fillRect(L.left, L.top, L.W, L.H)
  const T = GAL_DESK_Y
  const tg = ctx.createLinearGradient(0, T - 5, 0, T + 3)
  tg.addColorStop(0, '#FFC163'); tg.addColorStop(1, '#F09A33')
  ctx.fillStyle = tg; rr(ctx, L.left, T - 5, L.W, 8.6, 2); ctx.fill()
  const eg = ctx.createLinearGradient(0, T + 3, 0, T + 16)
  eg.addColorStop(0, '#E0861F'); eg.addColorStop(1, '#C56C12')
  ctx.fillStyle = eg; ctx.fillRect(L.left, T + 3.4, L.W, 12)
  const fg = ctx.createLinearGradient(0, T + 15, 0, L.bottom)
  fg.addColorStop(0, '#8E4F12'); fg.addColorStop(0.2, '#6E3C0E'); fg.addColorStop(1, '#3A2108')
  ctx.fillStyle = fg; ctx.fillRect(L.left, T + 15.4, L.W, Math.max(0, L.bottom - T - 15.4))
  ctx.fillStyle = 'rgba(255,255,255,0.32)'; ctx.fillRect(L.left, T - 4.2, L.W, 1.2)
  ctx.restore()
}

export function drawGALLightRoom(ctx, L) {
  const g = ctx.createLinearGradient(0, L.top, 0, L.bottom)
  g.addColorStop(0, '#F3F7FB'); g.addColorStop(0.55, '#E6EEF6'); g.addColorStop(1, '#D8E4F0')
  ctx.fillStyle = g; ctx.fillRect(L.left, L.top, L.W, L.H)
  ctx.save()
  ctx.strokeStyle = 'rgba(120,144,156,0.11)'; ctx.lineWidth = 0.8
  for (let x = L.left + 40; x < L.right; x += 40) { ctx.beginPath(); ctx.moveTo(x, L.top); ctx.lineTo(x, L.bottom); ctx.stroke() }
  for (let y = L.top + 40; y < L.bottom; y += 40) { ctx.beginPath(); ctx.moveTo(L.left, y); ctx.lineTo(L.right, y); ctx.stroke() }
  ctx.restore()
  const T = GAL_DESK_Y
  ctx.fillStyle = '#C7D5E3'; ctx.fillRect(L.left, T + 14, L.W, Math.max(0, L.bottom - T - 14))
  const tg = ctx.createLinearGradient(0, T - 8, 0, T + 2)
  tg.addColorStop(0, '#F5ECDC'); tg.addColorStop(1, '#E4D5BD')
  ctx.fillStyle = tg; rr(ctx, L.left, T - 8, L.W, 10, 2); ctx.fill()
  const eg = ctx.createLinearGradient(0, T + 2, 0, T + 10)
  eg.addColorStop(0, '#DAC9AC'); eg.addColorStop(1, '#C5B190')
  ctx.fillStyle = eg; rr(ctx, L.left, T + 2, L.W, 8, 2); ctx.fill()
  ctx.fillStyle = '#B4A07E'; ctx.fillRect(L.left, T + 10, L.W, 5)
  ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillRect(L.left + 4, T - 7.2, L.W - 8, 1.4)
}

/* ================================================================== */
/* 方案 A：牛顿管 几何                                                    */
/* ================================================================== */
export function tubeGeom(G) {
  const deskY = G.deskY
  const tx = G.cx - 26
  const baseTop = deskY - TUBE_BASE_H
  const capBotY = baseTop - TUBE_CAP_H
  const glassBot = capBotY
  const glassTop = glassBot - TUBE_GLASS_H
  const capTopY = glassTop - TUBE_CAP_H
  const objTop = glassTop + TUBE_PAD_TOP
  const objBot = glassBot - TUBE_PAD_BOT
  const pumpX = tx + 86
  const pumpBaseY = deskY - 3
  const pumpH = 58
  const pumpW = 10
  const gaugeX = tx + 40
  const gaugeY = 78
  const gaugeR = 19
  return {
    tx, deskY, baseTop, glassX: tx - TUBE_GLASS_W / 2, glassTop, glassW: TUBE_GLASS_W, glassH: TUBE_GLASS_H,
    glassBot, capTopY, capBotY, capW: TUBE_CAP_W, capH: TUBE_CAP_H,
    objTop, objBot, span: objBot - objTop,
    pumpX, pumpBaseY, pumpH, pumpW,
    gaugeX, gaugeY, gaugeR,
    valveX: tx + TUBE_CAP_W / 2 + 5.5, valveY: capBotY + TUBE_CAP_H / 2,
  }
}

/* ---------------- 小部件：金属片 / 羽毛 / 压力表 ---------------- */
function drawMetalSheet(ctx, x, yTop, w = 6.8, h = 2.8) {
  ctx.save()
  const g = ctx.createLinearGradient(0, yTop, 0, yTop + h)
  g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.45, '#CFD8DC'); g.addColorStop(1, '#78909C')
  ctx.fillStyle = g
  rr(ctx, x - w / 2, yTop, w, h, 1.1); ctx.fill()
  ctx.strokeStyle = '#546E7A'; ctx.lineWidth = 0.5; ctx.stroke()
  ctx.fillStyle = 'rgba(255,255,255,0.9)'
  rr(ctx, x - w / 2 + 1.2, yTop + 0.5, w * 0.42, 0.8, 0.4); ctx.fill()
  ctx.restore()
}

function drawFeather(ctx, x, yTop, h = FEATHER_H) {
  const s = h / 15
  ctx.save()
  ctx.translate(x, yTop)
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.bezierCurveTo(3.4 * s, 4 * s, 3.6 * s, 10 * s, 1.3 * s, 15 * s)
  ctx.bezierCurveTo(0.5 * s, 11.5 * s, -0.5 * s, 11.5 * s, -1.3 * s, 15 * s)
  ctx.bezierCurveTo(-3.6 * s, 10 * s, -3.4 * s, 4 * s, 0, 0)
  ctx.closePath()
  const g = ctx.createLinearGradient(-3.6 * s, 0, 3.6 * s, 0)
  g.addColorStop(0, '#FFE082'); g.addColorStop(0.5, '#FDD835'); g.addColorStop(1, '#F9A825')
  ctx.fillStyle = g; ctx.fill()
  ctx.strokeStyle = '#C17900'; ctx.lineWidth = 0.5; ctx.stroke()
  ctx.strokeStyle = '#8D6E63'; ctx.lineWidth = 0.8; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(0, 0.6 * s); ctx.lineTo(0, 15 * s); ctx.stroke()
  ctx.restore()
}

/** 压力表：量程 0–120 kPa；0 在左下（135°），满偏经正上方到右下（45°）：α = 135° + (p / 120) × 270° */
export function drawGauge(ctx, cx, cy, r, pKpa, { dark = false } = {}) {
  ctx.save()
  // 外壳 + 表盘
  ctx.beginPath(); ctx.arc(cx, cy, r + 2.2, 0, Math.PI * 2)
  ctx.fillStyle = '#37474F'; ctx.fill()
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.fillStyle = '#FAFAFA'; ctx.fill()
  ctx.strokeStyle = '#90A4AE'; ctx.lineWidth = 0.8; ctx.stroke()
  // 刻度
  for (let p = 0; p <= GAUGE_MAX; p += 20) {
    const a = ((135 + (p / GAUGE_MAX) * 270) * Math.PI) / 180
    const major = p % 40 === 0
    const r0 = r - (major ? 5.6 : 3.2)
    ctx.strokeStyle = p >= 100 ? '#D32F2F' : '#455A64'
    ctx.lineWidth = major ? 1.4 : 0.9
    ctx.beginPath()
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0)
    ctx.lineTo(cx + Math.cos(a) * (r - 1.6), cy + Math.sin(a) * (r - 1.6))
    ctx.stroke()
    if (major) {
      const rt = r - 9.6
      txt(ctx, String(p), cx + Math.cos(a) * rt, cy + Math.sin(a) * rt + 2.3, {
        color: p >= 100 ? '#C62828' : '#37474F', fs: 5.6, weight: 800, align: 'center', font: MONO,
      })
    }
  }
  // 指针（量程内线性映射）
  const pc = Math.max(0, Math.min(GAUGE_MAX, pKpa))
  const na = ((135 + (pc / GAUGE_MAX) * 270) * Math.PI) / 180
  ctx.strokeStyle = '#E53935'; ctx.lineWidth = 1.6; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(na) * (r - 8), cy + Math.sin(na) * (r - 8)); ctx.stroke()
  ctx.fillStyle = '#263238'; ctx.beginPath(); ctx.arc(cx, cy, 2.2, 0, Math.PI * 2); ctx.fill()
  txt(ctx, 'kPa', cx, cy + r * 0.44, { color: '#607D8B', fs: 5.4, weight: 800, align: 'center', font: MONO })
  // 表盘放大标注
  txt(ctx, '表盘放大', cx, cy + r + 8.2, { color: dark ? '#B0BEC5' : '#78909C', fs: 6.6, weight: 700, align: 'center' })
  ctx.restore()
}

/* ---------------- 牛顿管各部件 ---------------- */
function drawTubeStand(ctx, tg, { dark }) {
  const { tx, deskY, baseTop, glassTop } = tg
  ctx.save()
  // 桌面接触阴影
  ctx.fillStyle = dark ? 'rgba(0,0,0,0.34)' : 'rgba(40,62,84,0.16)'
  ctx.beginPath(); ctx.ellipse(tx, deskY + 1, 54, 4.2, 0, 0, Math.PI * 2); ctx.fill()
  // 底座钢板
  const g = ctx.createLinearGradient(0, baseTop, 0, deskY)
  g.addColorStop(0, '#607D8B'); g.addColorStop(0.45, '#455A64'); g.addColorStop(1, '#263238')
  ctx.fillStyle = g
  rr(ctx, tx - 48, baseTop, 96, TUBE_BASE_H, 2.6); ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,0.28)'; rr(ctx, tx - 44, baseTop + 0.9, 88, 1.2, 0.6); ctx.fill()
  // 立柱（在管后，偏左）
  const rg = ctx.createLinearGradient(tx - 16, 0, tx - 11.4, 0)
  rg.addColorStop(0, '#90A4AE'); rg.addColorStop(0.5, '#607D8B'); rg.addColorStop(1, '#37474F')
  ctx.fillStyle = rg
  rr(ctx, tx - 15.6, glassTop + 10, 4.6, baseTop - (glassTop + 10), 1.4); ctx.fill()
  // 两个夹环（抱管，缺口朝左接立柱）
  ;[glassTop + 62, glassTop + 216].forEach((cy) => {
    ctx.strokeStyle = dark ? '#B0BEC5' : '#546E7A'; ctx.lineWidth = 2.4; ctx.lineCap = 'round'
    ctx.beginPath(); ctx.arc(tx, cy, TUBE_GLASS_W / 2 + 3, -Math.PI * 0.72, Math.PI * 0.72); ctx.stroke()
    ctx.fillStyle = '#90A4AE'
    ctx.beginPath(); ctx.arc(tx - TUBE_GLASS_W / 2 - 3, cy, 2.4, 0, Math.PI * 2); ctx.fill()
  })
  ctx.restore()
}

function drawTubeBody(ctx, tg, { dark }) {
  const { tx, glassX, glassTop, glassW, glassH, capTopY, capBotY, capW, capH } = tg
  ctx.save()
  // 玻璃管（透明浅青 + 左右高光）
  rr(ctx, glassX, glassTop, glassW, glassH, glassW / 2)
  const g = ctx.createLinearGradient(glassX, 0, glassX + glassW, 0)
  g.addColorStop(0, 'rgba(129,212,250,0.55)'); g.addColorStop(0.25, 'rgba(225,245,254,0.32)')
  g.addColorStop(0.55, 'rgba(240,250,255,0.14)'); g.addColorStop(0.82, 'rgba(179,229,252,0.30)'); g.addColorStop(1, 'rgba(79,195,247,0.55)')
  ctx.fillStyle = g; ctx.fill()
  ctx.strokeStyle = dark ? 'rgba(176,220,240,0.72)' : 'rgba(70,140,175,0.78)'
  ctx.lineWidth = 1.1; ctx.stroke()
  ctx.fillStyle = 'rgba(255,255,255,0.6)'
  rr(ctx, glassX + 2.4, glassTop + 10, 1.9, glassH - 20, 0.95); ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,0.25)'
  rr(ctx, glassX + glassW - 4.4, glassTop + 16, 1.2, glassH - 32, 0.6); ctx.fill()
  // 上下金属帽
  ;[capTopY, capBotY].forEach((y) => {
    const cg = ctx.createLinearGradient(0, y, 0, y + capH)
    cg.addColorStop(0, '#78909C'); cg.addColorStop(0.45, '#455A64'); cg.addColorStop(1, '#263238')
    ctx.fillStyle = cg
    rr(ctx, tx - capW / 2, y, capW, capH, 2.4); ctx.fill()
    ctx.strokeStyle = 'rgba(20,30,36,0.6)'; ctx.lineWidth = 0.7; ctx.stroke()
    ctx.fillStyle = 'rgba(255,255,255,0.3)'; rr(ctx, tx - capW / 2 + 2.2, y + 1.3, capW - 4.4, 1.2, 0.6); ctx.fill()
  })
  ctx.restore()
}

/** 顶端磁吸释放端小灯：hold = 吸住（红亮），released = 已释放（灰） */
function drawMagnet(ctx, tg, { hold, released }) {
  const { tx, capTopY, capH } = tg
  const cy = capTopY + capH / 2
  ctx.save()
  if (hold) {
    ctx.fillStyle = 'rgba(255,82,82,0.35)'
    ctx.beginPath(); ctx.arc(tx, cy, 6.2, 0, Math.PI * 2); ctx.fill()
  }
  ctx.fillStyle = hold ? '#FF5252' : (released ? '#90A4AE' : '#B0BEC5')
  ctx.beginPath(); ctx.arc(tx, cy, 2.7, 0, Math.PI * 2); ctx.fill()
  ctx.strokeStyle = 'rgba(20,30,36,0.6)'; ctx.lineWidth = 0.6; ctx.stroke()
  ctx.restore()
}

function drawTubePump(ctx, tg, { dark, pKpa, stroke }) {
  const { tx, capW, gaugeX, gaugeY, gaugeR, pumpX, pumpBaseY, pumpH, pumpW, valveX, valveY } = tg
  ctx.save()
  // 阀体（下端帽右侧）
  ctx.fillStyle = '#90A4AE'; rr(ctx, tx + capW / 2 - 1.5, valveY - 3.2, 11, 6.4, 1.6); ctx.fill()
  ctx.strokeStyle = '#546E7A'; ctx.lineWidth = 0.6; ctx.stroke()
  // 蓝色手柄球阀
  ctx.fillStyle = '#1E88E5'; rr(ctx, valveX - 3.2, valveY - 8, 6.4, 5.8, 1.4); ctx.fill()
  ctx.fillStyle = '#90CAF9'; rr(ctx, valveX - 2.2, valveY - 7.2, 1.5, 4, 0.7); ctx.fill()
  // 阀 → 压力表短管
  ctx.strokeStyle = '#607D8B'; ctx.lineWidth = 2.6; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(valveX, valveY - 3.6)
  ctx.quadraticCurveTo(valveX + 5, gaugeY + gaugeR + 3, gaugeX - 4, gaugeY + gaugeR - 1.5); ctx.stroke()
  // 软管：阀下口 → 抽气筒下侧进气口（全程在桌面以上）
  ctx.strokeStyle = dark ? '#90A4AE' : '#546E7A'; ctx.lineWidth = 5.2; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(valveX + 1, valveY + 3.2)
  ctx.bezierCurveTo(valveX + 16, valveY + 8.4, pumpX - 34, pumpBaseY - 7, pumpX - 7, pumpBaseY - 15); ctx.stroke()
  ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 1.3
  ctx.beginPath(); ctx.moveTo(valveX + 1, valveY + 2.2)
  ctx.bezierCurveTo(valveX + 16, valveY + 7.4, pumpX - 34, pumpBaseY - 8, pumpX - 7, pumpBaseY - 16); ctx.stroke()
  // 抽气筒底座法兰 + 阴影
  ctx.fillStyle = dark ? 'rgba(0,0,0,0.32)' : 'rgba(40,62,84,0.15)'
  ctx.beginPath(); ctx.ellipse(pumpX, tg.deskY + 1, 18, 3.4, 0, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = '#37474F'; rr(ctx, pumpX - 15, pumpBaseY - 3, 30, 7, 2.6); ctx.fill()
  // 蓝色筒身
  const cylTop = pumpBaseY - pumpH
  const g = ctx.createLinearGradient(pumpX - pumpW / 2, 0, pumpX + pumpW / 2, 0)
  g.addColorStop(0, '#81D4FA'); g.addColorStop(0.35, '#4FC3F7'); g.addColorStop(1, '#0277BD')
  ctx.fillStyle = g; rr(ctx, pumpX - pumpW / 2, cylTop, pumpW, pumpH, pumpW / 2); ctx.fill()
  ctx.strokeStyle = '#01579B'; ctx.lineWidth = 0.8; ctx.stroke()
  ctx.fillStyle = 'rgba(255,255,255,0.42)'; rr(ctx, pumpX - pumpW / 2 + 2, cylTop + 4, 1.8, pumpH - 8, 0.9); ctx.fill()
  // 活塞杆 + 黑色 T 形拉手（stroke 0..1 → 上移 24 px）
  const lift = Math.max(0, Math.min(1, stroke)) * 24
  const hy = cylTop - 9 - lift
  ctx.strokeStyle = '#B0BEC5'; ctx.lineWidth = 3; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(pumpX, cylTop + 2); ctx.lineTo(pumpX, hy); ctx.stroke()
  ctx.fillStyle = '#212121'
  rr(ctx, pumpX - 13, hy - 3.6, 26, 7.2, 3.6); ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,0.35)'; rr(ctx, pumpX - 10, hy - 2.6, 20, 1.6, 0.8); ctx.fill()
  // 压力表
  drawGauge(ctx, gaugeX, gaugeY, gaugeR, pKpa, { dark })
  ctx.restore()
}

function drawTubeLoad(ctx, tg, { dark, sM, sF, released, showLabels }) {
  const { tx, objTop, objBot } = tg
  const yM = objTop + sM * GAL_PPM_TUBE
  const yF = objTop + sF * GAL_PPM_TUBE
  ctx.save()
  if (released) {
    // 下落轨迹淡虚线（提示下落路径）
    ctx.setLineDash([2, 3]); ctx.lineWidth = 0.8
    ctx.strokeStyle = dark ? 'rgba(255,255,255,0.22)' : 'rgba(84,110,122,0.3)'
    ctx.beginPath(); ctx.moveTo(tx - 2.6, objTop + 4); ctx.lineTo(tx - 2.6, objBot); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(tx + 2.8, objTop + 4); ctx.lineTo(tx + 2.8, objBot); ctx.stroke()
    ctx.setLineDash([])
  }
  // 金属片（左）+ 羽毛片（右），顶端对齐 → 底端同时触底
  drawMetalSheet(ctx, tx - 2.6, yM, 6.6, 2.8)
  drawFeather(ctx, tx + 2.8, yF, FEATHER_H)
  if (showLabels) {
    // 小标签贴在管左侧，指向物体；两物体靠近时上下错开，避免文字重叠
    const col = dark ? '#ECEFF1' : '#37474F'
    const cM = yM + 1.4
    const cF = yF + FEATHER_H / 2
    const close = Math.abs(cF - cM) < 11
    const yML = close ? Math.min(cM, cF) - 5.4 : cM
    const yFL = close ? Math.max(cM, cF) + 5.4 : cF
    txt(ctx, '金属片', tx - 24, yML, { color: col, fs: 7.2, weight: 800, align: 'right' })
    txt(ctx, '羽毛片', tx - 24, yFL, { color: dark ? '#FFE082' : '#C17900', fs: 7.2, weight: 800, align: 'right' })
  }
  ctx.restore()
}

function drawTubeSpan(ctx, tg, { dark }) {
  const { tx, objTop, objBot } = tg
  const x = tx - 15
  ctx.save()
  ctx.strokeStyle = dark ? 'rgba(255,224,130,0.75)' : 'rgba(69,90,100,0.72)'; ctx.lineWidth = 1
  ctx.beginPath(); ctx.moveTo(x, objTop); ctx.lineTo(x, objBot); ctx.stroke()
  ;[objTop, objBot].forEach((y) => {
    ctx.beginPath(); ctx.moveTo(x - 3.4, y); ctx.lineTo(x + 3.4, y); ctx.stroke()
  })
  // 箭头
  ctx.fillStyle = ctx.strokeStyle
  ctx.beginPath(); ctx.moveTo(x, objTop); ctx.lineTo(x - 2.6, objTop + 5.6); ctx.lineTo(x + 2.6, objTop + 5.6); ctx.closePath(); ctx.fill()
  ctx.beginPath(); ctx.moveTo(x, objBot); ctx.lineTo(x - 2.6, objBot - 5.6); ctx.lineTo(x + 2.6, objBot - 5.6); ctx.closePath(); ctx.fill()
  ctx.restore()
  txt(ctx, 'h = 0.90 m', x - 5, (objTop + objBot) / 2, { color: dark ? '#FFE082' : '#455A64', fs: 8.2, weight: 900, align: 'right', font: MONO })
}

/**
 * 总装：牛顿管
 * o = { theme:'dark'|'light', parts:{stand,tube,pump,load}|null, pKpa, stroke, sM, sF (m), hold, released, showLabels, showSpan }
 */
export function drawGalileoTube(ctx, G, o = {}) {
  const {
    theme = 'dark', parts = null, pKpa = 101.3, stroke = 0,
    sM = 0, sF = 0, hold = false, released = false, showLabels = true, showSpan = true,
  } = o
  const dark = theme === 'dark'
  const P = parts || { stand: true, tube: true, pump: true, load: true }
  const tg = tubeGeom(G)
  if (P.stand) drawTubeStand(ctx, tg, { dark })
  if (P.tube) drawTubeBody(ctx, tg, { dark })
  if (P.tube && (P.load || hold || released)) drawMagnet(ctx, tg, { hold, released })
  if (P.pump) drawTubePump(ctx, tg, { dark, pKpa, stroke })
  if (P.load) drawTubeLoad(ctx, tg, { dark, sM, sF, released, showLabels })
  if (showSpan && P.tube) drawTubeSpan(ctx, tg, { dark })
}

/* ================================================================== */
/* 方案 B：伽利略斜面 几何                                                */
/* ================================================================== */
export function inclineGeom(G, thetaDeg = 20, ppm = GAL_PPM_RAMP) {
  const theta = Number(thetaDeg) || 0
  const th = (theta * Math.PI) / 180
  const cos = Math.cos(th)
  const sin = Math.sin(th)
  const hx = G.cx - 104
  const hy = G.deskY - 8
  const Lpx = RAMP_L * (ppm / GAL_PPM_RAMP) // 同一块 1.20 m 木板，按镜头比例缩放
  const endX = hx + Lpx * cos
  const endY = hy - Lpx * sin
  const legX = endX - 9
  const uLeg = (legX - hx) / Math.max(cos, 1e-6)
  const yUnder = hy - uLeg * sin + (RAMP_TH / 2) * cos
  const tickerX = hx - 56
  return {
    hx, hy, theta, th, cos, sin, Lpx, endX, endY, legX, yUnder, tickerX,
    arcR: RAMP_ARC_R, ballR: RAMP_BALL_R, deskY: G.deskY,
  }
}

/** 小球已滚 sPx（px，沿板面从顶端起算）时的球心坐标 */
export function rampBallPos(ig, sPx) {
  const u = Math.max(0, ig.Lpx - sPx)
  const d = RAMP_TH / 2 + ig.ballR
  return { x: ig.hx + u * ig.cos - d * ig.sin, y: ig.hy - u * ig.sin - d * ig.cos, u }
}

function drawHingeBase(ctx, ig, { dark }) {
  const { hx, hy, deskY } = ig
  ctx.save()
  ctx.fillStyle = dark ? 'rgba(0,0,0,0.34)' : 'rgba(40,62,84,0.16)'
  ctx.beginPath(); ctx.ellipse(hx, deskY + 1, 26, 3.8, 0, 0, Math.PI * 2); ctx.fill()
  const g = ctx.createLinearGradient(0, deskY - 9, 0, deskY)
  g.addColorStop(0, '#8D6E63'); g.addColorStop(0.5, '#5D4037'); g.addColorStop(1, '#3E2723')
  ctx.fillStyle = g
  rr(ctx, hx - 20, deskY - 9, 40, 9, 2.6); ctx.fill()
  ctx.strokeStyle = 'rgba(30,18,10,0.6)'; ctx.lineWidth = 0.7; ctx.stroke()
  // 铰链耳座
  ctx.fillStyle = '#607D8B'; rr(ctx, hx - 7, hy - 3.5, 14, deskY - hy - 1, 2); ctx.fill()
  ctx.restore()
}

function drawAngleArc(ctx, ig, { dark }) {
  const { hx, hy, th, arcR, theta } = ig
  ctx.save()
  // 扇区（桌面 → 当前倾角）
  ctx.beginPath(); ctx.moveTo(hx, hy); ctx.arc(hx, hy, arcR, -th, 0); ctx.closePath()
  ctx.fillStyle = 'rgba(239,108,0,0.17)'; ctx.fill()
  ctx.strokeStyle = dark ? '#FFB74D' : '#E65100'; ctx.lineWidth = 1.6
  ctx.beginPath(); ctx.arc(hx, hy, arcR, -th, 0); ctx.stroke()
  // 90° 参考弧（灰虚线）
  ctx.setLineDash([3, 3]); ctx.strokeStyle = dark ? 'rgba(255,255,255,0.34)' : 'rgba(84,110,122,0.55)'; ctx.lineWidth = 1
  ctx.beginPath(); ctx.arc(hx, hy, arcR, -Math.PI / 2, -th); ctx.stroke()
  ctx.setLineDash([])
  // 刻度每 10°
  for (let d = 0; d <= 90; d += 10) {
    const a = (-d * Math.PI) / 180
    const major = d % 30 === 0
    const r0 = arcR - (major ? 6 : 3.5)
    ctx.strokeStyle = dark ? 'rgba(255,255,255,0.5)' : 'rgba(69,90,100,0.72)'; ctx.lineWidth = major ? 1.2 : 0.8
    ctx.beginPath(); ctx.moveTo(hx + Math.cos(a) * r0, hy + Math.sin(a) * r0); ctx.lineTo(hx + Math.cos(a) * arcR, hy + Math.sin(a) * arcR); ctx.stroke()
  }
  // 水平基准线（0° 边）
  ctx.strokeStyle = dark ? 'rgba(255,255,255,0.45)' : 'rgba(69,90,100,0.62)'; ctx.lineWidth = 1
  ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + arcR + 8, hy); ctx.stroke()
  ctx.restore()
  // θ 标签（在扇形内偏下，避开木板）
  const am = -th / 2
  const lr = arcR + 14
  const lx = hx + Math.cos(am) * lr
  const ly = hy + Math.sin(am) * lr + (theta <= 15 ? 5 : 0)
  txt(ctx, `θ = ${theta}°`, lx + 2, ly, { color: dark ? '#FFE082' : '#E65100', fs: 9.4, weight: 900, align: 'left', font: MONO })
}

function drawRampBoard(ctx, ig, { dark }) {
  const { hx, hy, th, Lpx } = ig
  ctx.save()
  ctx.translate(hx, hy)
  ctx.rotate(-th)
  // 木板主体
  const g = ctx.createLinearGradient(0, -RAMP_TH / 2, 0, RAMP_TH / 2)
  g.addColorStop(0, dark ? '#E0BE82' : '#D8B77E'); g.addColorStop(0.45, '#B08A52'); g.addColorStop(1, '#8A6A3A')
  ctx.fillStyle = g
  rr(ctx, -5, -RAMP_TH / 2, Lpx + 10, RAMP_TH, 2.6); ctx.fill()
  ctx.strokeStyle = 'rgba(70,45,15,0.78)'; ctx.lineWidth = 0.8; ctx.stroke()
  // 上表面高光 + 槽（深色细带）
  ctx.fillStyle = 'rgba(255,244,214,0.55)'; rr(ctx, -2, -RAMP_TH / 2 + 0.6, Lpx + 4, 1.0, 0.5); ctx.fill()
  ctx.fillStyle = 'rgba(70,45,20,0.5)'; rr(ctx, 2, -RAMP_TH / 2 + 1.9, Lpx - 6, 1.3, 0.6); ctx.fill()
  // 侧边刻度：每 0.10 m（26 px）一小格、每 0.40 m 长一格
  for (let i = 0; i <= 12; i += 1) {
    const x = (i * Lpx) / 12
    const major = i % 4 === 0
    ctx.strokeStyle = 'rgba(60,40,15,0.8)'; ctx.lineWidth = major ? 1.1 : 0.7
    ctx.beginPath(); ctx.moveTo(x, RAMP_TH / 2 - (major ? 5 : 3)); ctx.lineTo(x, RAMP_TH / 2); ctx.stroke()
  }
  ctx.restore()
  // 板下 “L = 1.20 m” 标签（不随板旋转）
  const mx = hx + (Lpx / 2) * ig.cos
  const my = hy - (Lpx / 2) * ig.sin
  txt(ctx, 'L = 1.20 m', mx + ig.sin * 17 - 10, my + ig.cos * 17 + 2, {
    color: dark ? 'rgba(255,224,130,0.9)' : '#6D4C2F', fs: 8, weight: 800, align: 'center', font: MONO,
  })
}

function drawLiftLeg(ctx, ig, { dark }) {
  const { legX, yUnder, deskY } = ig
  ctx.save()
  // 脚座
  ctx.fillStyle = dark ? 'rgba(0,0,0,0.32)' : 'rgba(40,62,84,0.15)'
  ctx.beginPath(); ctx.ellipse(legX, deskY + 1, 20, 3.2, 0, 0, Math.PI * 2); ctx.fill()
  const fg = ctx.createLinearGradient(0, deskY - 6, 0, deskY)
  fg.addColorStop(0, '#607D8B'); fg.addColorStop(1, '#263238')
  ctx.fillStyle = fg; rr(ctx, legX - 17, deskY - 6, 34, 6, 2.2); ctx.fill()
  // 立柱（伸缩杆）
  const lg = ctx.createLinearGradient(legX - 2.6, 0, legX + 2.6, 0)
  lg.addColorStop(0, '#90A4AE'); lg.addColorStop(0.5, '#607D8B'); lg.addColorStop(1, '#37474F')
  ctx.fillStyle = lg; rr(ctx, legX - 2.6, yUnder, 5.2, deskY - 4 - yUnder, 1.2); ctx.fill()
  // 杆顶托块
  ctx.fillStyle = '#455A64'; rr(ctx, legX - 8, yUnder - 1.5, 16, 5, 1.6); ctx.fill()
  ctx.restore()
}

function drawTicker(ctx, ig, { dark, t, running }) {
  const x = ig.tickerX
  const base = ig.deskY
  ctx.save()
  ctx.fillStyle = dark ? 'rgba(0,0,0,0.32)' : 'rgba(40,62,84,0.15)'
  ctx.beginPath(); ctx.ellipse(x, base + 1, 17, 3, 0, 0, Math.PI * 2); ctx.fill()
  // 梯形木盒
  const g = ctx.createLinearGradient(x - 13, 0, x + 13, 0)
  g.addColorStop(0, '#8D6E63'); g.addColorStop(0.45, '#6D4C41'); g.addColorStop(1, '#4E342E')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.moveTo(x - 13, base); ctx.lineTo(x - 5, base - 48); ctx.lineTo(x + 5, base - 48); ctx.lineTo(x + 13, base); ctx.closePath(); ctx.fill()
  ctx.strokeStyle = '#3E2723'; ctx.lineWidth = 0.8; ctx.stroke()
  // 刻度面板
  ctx.fillStyle = '#EFEBE9'
  ctx.beginPath(); ctx.moveTo(x - 8, base - 6); ctx.lineTo(x - 3, base - 44); ctx.lineTo(x + 3, base - 44); ctx.lineTo(x + 8, base - 6); ctx.closePath(); ctx.fill()
  // 摆杆：每 Δt = 0.10 s 过中一次（sin(π t / Δt) 在 t = k·Δt 处为 0）
  const sw = running ? Math.sin((Math.PI * t) / MARK_DT) : 0
  ctx.strokeStyle = '#263238'; ctx.lineWidth = 1.8; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(x, base - 8); ctx.lineTo(x + sw * 9, base - 46); ctx.stroke()
  ctx.fillStyle = '#E65100'
  ctx.beginPath(); ctx.arc(x + sw * 6.4, base - 34, 2.6, 0, Math.PI * 2); ctx.fill()
  ctx.restore()
  txt(ctx, '节拍器 0.10 s', x, base - 56, { color: dark ? '#ECEFF1' : '#4E342E', fs: 7.6, weight: 800, align: 'center' })
}

function drawBronzeBall(ctx, x, y, r) {
  ctx.save()
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.15, x, y, r)
  g.addColorStop(0, '#FFE0B2'); g.addColorStop(0.35, '#D7A86E'); g.addColorStop(0.75, '#8D6E63'); g.addColorStop(1, '#4E342E')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill()
  ctx.strokeStyle = 'rgba(40,25,15,0.75)'; ctx.lineWidth = 0.7; ctx.stroke()
  ctx.fillStyle = 'rgba(255,255,255,0.78)'
  ctx.beginPath(); ctx.arc(x - r * 0.34, y - r * 0.36, r * 0.22, 0, Math.PI * 2); ctx.fill()
  ctx.restore()
}

/** 等时标记：第 k 拍（t = k·Δt）球在 s = ½a t² 处，画在板面上表面（白点红边） */
function drawRampMarks(ctx, ig, { marks, dark, labelLast }) {
  const { hx, hy, th, Lpx } = ig
  ctx.save()
  ctx.translate(hx, hy)
  ctx.rotate(-th)
  marks.forEach((m) => {
    const u = Math.max(0, Lpx - m.sPx)
    ctx.beginPath(); ctx.arc(u, -RAMP_TH / 2 - 0.6, 2.3, 0, Math.PI * 2)
    ctx.fillStyle = '#FFFFFF'; ctx.fill()
    ctx.strokeStyle = '#E53935'; ctx.lineWidth = 1.1; ctx.stroke()
  })
  ctx.restore()
  // 最新一个标记的时间标签（不旋转，画在板面法线外侧）
  if (labelLast && marks.length) {
    const m = marks[marks.length - 1]
    const p = rampBallPos(ig, m.sPx)
    const d = RAMP_TH / 2 + ig.ballR + 7
    const ux = -ig.sin
    const uy = -ig.cos
    txt(ctx, `t=${m.t.toFixed(1)}s`, p.x + ux * d + (ig.cos >= 0 ? 0 : -0), p.y + uy * d, {
      color: dark ? '#FFE082' : '#C62828', fs: 7.4, weight: 900, align: 'center', font: MONO,
    })
  }
}

/**
 * 总装：伽利略斜面
 * o = { theme, parts:{hinge,board,ball,ticker}|null, theta (°), s (m 已滚距离), t (s 真实时间), running,
 *       marks:[{t, sPx}], showLabels, showAngle }
 */
export function drawGalileoIncline(ctx, G, o = {}) {
  const {
    theme = 'dark', parts = null, theta = 20, s = 0, t = 0, running = false,
    marks = [], showLabels = true, showAngle = true, ppm = GAL_PPM_RAMP,
  } = o
  const dark = theme === 'dark'
  const P = parts || { hinge: true, board: true, ball: true, ticker: true }
  const ig = inclineGeom(G, theta, ppm)

  if (P.hinge) { drawHingeBase(ctx, ig, { dark }); if (showAngle) drawAngleArc(ctx, ig, { dark }) }
  if (P.board) { drawLiftLeg(ctx, ig, { dark }); drawRampBoard(ctx, ig, { dark }) }
  if (P.ticker) drawTicker(ctx, ig, { dark, t, running })

  if (P.board) {
    // 起点挡块（上端，绿）
    const pEnd = rampBallPos(ig, 0)
    ctx.save()
    ctx.fillStyle = '#43A047'
    ctx.beginPath(); ctx.arc(pEnd.x + ig.cos * 4.5, pEnd.y - ig.sin * 4.5, 2.4, 0, Math.PI * 2); ctx.fill()
    ctx.restore()
  }
  if (P.board && marks.length) drawRampMarks(ctx, ig, { marks, dark, labelLast: P.ball })

  if (P.ball) {
    const sPx = Math.max(0, Math.min(ig.Lpx, s * GAL_PPM_RAMP))
    const bp = rampBallPos(ig, sPx)
    drawBronzeBall(ctx, bp.x, bp.y, ig.ballR)
    if (showLabels) {
      txt(ctx, '青铜球 Ø40', bp.x + 12, bp.y - 12, { color: dark ? '#FFE0B2' : '#6D4C2F', fs: 7.6, weight: 800, align: 'left' })
    }
  }
  return ig
}

/* ================================================================== */
/* 牛顿管：落地时间对比条（量程 0–1.0 s）；Tab1 / Tab2 共用             */
/* ================================================================== */
export function drawFallBars(ctx, px, y, pw, h, fall, landedM, landedF) {
  rr(ctx, px, y, pw, h, 11)
  ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill()
  ctx.strokeStyle = '#DDE5ED'; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, '⏱ 落地时间对比（量程 0–1.0 s）', px + 12, y + 14, { color: '#263238', fs: 9.4, weight: 900 })
  const tMax = 1.0
  const rows = [
    { name: '金属片', v: fall.tMetal, on: landedM, col: GAL_COL.metal },
    { name: '羽毛片', v: fall.tFeather, on: landedF, col: '#C49000' },
  ]
  rows.forEach((r, i) => {
    const ry = y + 27 + i * 25
    txt(ctx, r.name, px + 12, ry + 9, { color: '#546E7A', fs: 8.4, weight: 800 })
    const bx = px + 46
    const bw = pw - 46 - 50
    rr(ctx, bx, ry, bw, 16, 4)
    ctx.fillStyle = '#EEF3F8'; ctx.fill()
    const wv = (Math.min(tMax, r.v) / tMax) * bw
    if (r.on) {
      rr(ctx, bx, ry, Math.max(3, wv), 16, 4)
      ctx.fillStyle = r.col; ctx.fill()
    }
    txt(ctx, r.on ? `${r.v.toFixed(3)} s` : '—', px + pw - 10, ry + 9, { color: r.on ? r.col : '#B0BEC5', fs: 9.2, weight: 900, align: 'right', font: MONO })
  })
  txt(ctx, fall.vacuum ? '真空：两物体同时落地（Δt = 0.000 s）' : `有空气：羽毛落后 Δt = ${fall.dt.toFixed(3)} s（羽毛示意）`, px + 12, y + h - 9, {
    color: fall.vacuum ? GAL_COL.vacuum : GAL_COL.air, fs: 8.2, weight: 800,
  })
}

/* ================================================================== */
/* 装配 ghost 框                                                        */
/* ================================================================== */
export function galGhostBox(G, scheme, key, theta = 20) {
  if (scheme === 'tube') {
    const tg = tubeGeom(G)
    const { tx, glassTop, capTopY, glassH, capH, objTop, pumpX, pumpBaseY } = tg
    if (key === 'stand') return { x: tx - 48, y: glassTop + 34, w: 96, h: G.deskY - (glassTop + 34) + 4 }
    if (key === 'tube') return { x: tx - 13, y: capTopY - 4, w: 26, h: glassH + 2 * capH + 8 }
    if (key === 'pump') {
      const x0 = tg.gaugeX - tg.gaugeR - 4
      const y0 = tg.gaugeY - tg.gaugeR - 4
      return { x: x0, y: y0, w: pumpX + 17 - x0, h: pumpBaseY + 5 - y0 }
    }
    return { x: tx - 12, y: objTop - 7, w: 24, h: 30 } // load
  }
  const ig = inclineGeom(G, theta)
  const { hx, hy, endX, endY, deskY, tickerX, arcR } = ig
  if (key === 'hinge') return { x: hx - 20, y: hy - arcR - 6, w: arcR + 42, h: deskY - (hy - arcR - 6) + 3 }
  if (key === 'board') {
    const x0 = hx - 6
    const y0 = Math.min(endY, hy) - 12
    return { x: x0, y: y0, w: endX + 16 - x0, h: deskY + 3 - y0 }
  }
  if (key === 'ball') {
    const p = rampBallPos(ig, 0)
    return { x: p.x - 22, y: p.y - 22, w: 44, h: 40 }
  }
  return { x: tickerX - 17, y: deskY - 56, w: 34, h: deskY + 3 - (deskY - 56) } // ticker
}

export { rr, txt, FONT, MONO }