/**
 * uniformAccelRig.js — 研究匀变速直线运动 共享写实画法（力学第 13 项 · 高中力学）
 *
 * 对标 NB（NOBOOK 高中必修 1 模板页「Measure velocity with a ticker-tape timer」封面截图）：
 *   深灰底 + 橙色实验桌 + 橙色带滑轮长木板 + 红色小车 + 银灰打点计时器 + 学生电源（黑面板 + 红黑接线柱 + 导线）
 *   + 白色纸带（50 Hz 原始点迹，由密变疏）+ 木板右端定滑轮挂银色钩码。
 * 设计坐标 720×480 原点居中；UA_PPC = 300 px/m（3 px/cm）：
 *   木板 100 cm → 300 px；小车 10 cm → 30 px；打点计时器 13 cm → 39 px；每 1 cm 位移 = 3 px（实物比例折算，误差 ≤ 5%）。
 *   例外：纸带条宽画 6 px（按比例应 ≈ 0.5 px）——有意加宽保证可见，已知偏差，写在 tab2.md。
 * 所有物理量来自 uniformAccelModel.js；Tab1 / Tab2 共用本文件。
 */
import { rr, txt, FONT, MONO } from './densityRig'
import { T_COUNT, N_POINTS, tapeData, rawDots, pointName, fmtCm } from './uniformAccelModel'

export const UA_PPC = 300 // px / m

export const UA_G = {
  TABLE_L: -292, TABLE_R: 112, TABLE_TOP: 112, TABLE_BOT: 236, // 桌右沿 112：定滑轮 140、钩码 149 悬在桌外，落地不碰桌
  BOARD_L: -170, BOARD_R: 130, BOARD_TOP: 100, BOARD_BOT: 112,
  TICKER_L: -160, TICKER_R: -121, TICKER_TOP: 67, TAPE_X: -140,
  TAPE_Y: 84, CAR_X0: -95, CAR_W: 30, CAR_H: 15,
  PULLEY_X: 140, PULLEY_Y: 78, PULLEY_R: 9, HOOKS_X: 149, HOOKS_Y0: 80,
  PSU_X: -185, PSU_Y: -150, PSU_W: 110, PSU_H: 58,
}

export const UA_PARTS = ['board', 'supply', 'ticker', 'tape', 'car', 'hooks']
export const UA_GHOST_BOX = {
  board: { x: -182, y: 88, w: 324, h: 36 },
  supply: { x: -197, y: -162, w: 134, h: 80 },
  ticker: { x: -170, y: 56, w: 62, h: 56 },
  tape: { x: -262, y: 72, w: 120, h: 22 },
  car: { x: -122, y: 66, w: 66, h: 50 },
  hooks: { x: 130, y: 68, w: 40, h: 70 },
}
export const UA_GHOST_TAG = { board: '带滑轮长木板', supply: '学生电源', ticker: '打点计时器', tape: '纸带', car: '小车', hooks: '钩码' }

const C_TAPE_EDGE = '#C9C2B2'
const C_DOT = '#3A3F45'
const C_ORANGE = '#E65100'

/* ---------------- 背景（NB 同款深灰底） ---------------- */
export function drawUaRoom(ctx) {
  const g = ctx.createLinearGradient(0, -240, 0, 240)
  g.addColorStop(0, '#3A4046')
  g.addColorStop(0.55, '#30363B')
  g.addColorStop(1, '#262B30')
  ctx.fillStyle = g
  ctx.fillRect(-360, -240, 720, 480)
  const rg = ctx.createRadialGradient(0, -20, 50, 0, -20, 440)
  rg.addColorStop(0, 'rgba(255,255,255,0.05)')
  rg.addColorStop(1, 'rgba(0,0,0,0.16)')
  ctx.fillStyle = rg
  ctx.fillRect(-360, -240, 720, 480)
}

/* ---------------- 橙色实验桌 ---------------- */
function drawTable(ctx) {
  const { TABLE_L: L, TABLE_R: R, TABLE_TOP: T, TABLE_BOT: B } = UA_G
  const w = R - L
  // 桌面投影
  ctx.save()
  ctx.fillStyle = 'rgba(0,0,0,0.30)'
  ctx.beginPath()
  ctx.ellipse((L + R) / 2, B, w * 0.52, 12, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  // 后腿（暗）
  ctx.fillStyle = '#A85F17'
  rr(ctx, L + 22, T + 26, 16, B - T - 26, 2); ctx.fill()
  rr(ctx, R - 40, T + 26, 16, B - T - 26, 2); ctx.fill()
  // 前腿（亮）
  const leg = (x) => {
    const lg = ctx.createLinearGradient(x, 0, x + 20, 0)
    lg.addColorStop(0, '#F2A443')
    lg.addColorStop(0.55, '#DE8A26')
    lg.addColorStop(1, '#B96A17')
    ctx.fillStyle = lg
    rr(ctx, x, T + 22, 20, B - T - 22, 3); ctx.fill()
    ctx.strokeStyle = 'rgba(90,45,5,0.45)'
    ctx.lineWidth = 1
    ctx.stroke()
  }
  leg(L + 10); leg(R - 30)
  // 桌裙（前沿）
  ctx.fillStyle = '#C9741E'
  rr(ctx, L, T + 12, w, 14, 2); ctx.fill()
  // 桌面板厚
  const eg = ctx.createLinearGradient(0, T + 6, 0, T + 14)
  eg.addColorStop(0, '#F6AC48')
  eg.addColorStop(1, '#D57F1F')
  ctx.fillStyle = eg
  rr(ctx, L, T + 4, w, 10, 2); ctx.fill()
  // 桌面上表面
  const tg = ctx.createLinearGradient(0, T - 6, 0, T + 6)
  tg.addColorStop(0, '#FFC163')
  tg.addColorStop(1, '#F09A33')
  ctx.fillStyle = tg
  rr(ctx, L, T - 6, w, 12, 3); ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,0.28)'
  ctx.fillRect(L + 4, T - 5, w - 8, 1.6)
}

/* ---------------- 带滑轮长木板 ---------------- */
function drawBoard(ctx) {
  const { BOARD_L: L, BOARD_R: R, BOARD_TOP: T, BOARD_BOT: B, PULLEY_X: PX, PULLEY_Y: PY, PULLEY_R: PR } = UA_G
  // 木板投影
  ctx.fillStyle = 'rgba(60,30,0,0.28)'
  rr(ctx, L + 4, B - 2, R - L, 4, 2); ctx.fill()
  // 侧面
  ctx.fillStyle = '#CE7A1D'
  rr(ctx, L, T + 2, R - L, B - T - 2, 2); ctx.fill()
  // 顶面
  const g = ctx.createLinearGradient(0, T, 0, T + 8)
  g.addColorStop(0, '#F7B24E')
  g.addColorStop(1, '#E8932C')
  ctx.fillStyle = g
  rr(ctx, L, T, R - L, 8, 2); ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,0.30)'
  ctx.fillRect(L + 3, T + 1.2, R - L - 6, 1.3)
  // 木板左端挡块 + 右端滑轮支架
  ctx.fillStyle = '#B96A17'
  rr(ctx, L - 3, T - 16, 5, 28, 1.5); ctx.fill()
  // 支架（斜撑 + 轴）
  ctx.save()
  ctx.strokeStyle = '#8D99A3'
  ctx.lineWidth = 3
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(R - 2, T)
  ctx.lineTo(PX, PY)
  ctx.moveTo(R - 22, T)
  ctx.lineTo(PX, PY)
  ctx.stroke()
  ctx.restore()
  // 滑轮（黄芯 + 银白轮盘，与 NB 同款双色）
  ctx.beginPath()
  ctx.arc(PX, PY, PR, 0, Math.PI * 2)
  ctx.fillStyle = '#E7ECEF'
  ctx.fill()
  ctx.strokeStyle = '#6F7C87'
  ctx.lineWidth = 1.6
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(PX, PY, PR * 0.45, 0, Math.PI * 2)
  ctx.fillStyle = '#F2A93B'
  ctx.fill()
  ctx.strokeStyle = '#8A5A0A'
  ctx.lineWidth = 0.9
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(PX, PY, 1.5, 0, Math.PI * 2)
  ctx.fillStyle = '#4E5A64'
  ctx.fill()
}

/* ---------------- 学生电源（黑面板 + 红黑接线柱 + 导线） ---------------- */
function drawSupply(ctx, powered, clock) {
  const { PSU_X: X, PSU_Y: Y, PSU_W: W, PSU_H: H, TICKER_L: TL, TICKER_TOP: TT } = UA_G
  // 导线（红 / 黑）：从电源底部接线柱 → 打点计时器顶部接线柱
  const wx = [X + 44, X + 74]
  const tx = [TL + 12, TL + 31]
  const wire = (x0, x1, color) => {
    ctx.save()
    ctx.strokeStyle = color
    ctx.lineWidth = 2.6
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(x0, Y + H)
    ctx.bezierCurveTo(x0 - 6, Y + H + 54, x1 + 4, TT - 60, x1, TT)
    ctx.stroke()
    ctx.restore()
  }
  wire(wx[0], tx[0], '#D32F2F')
  wire(wx[1], tx[1], '#1C1F22')
  // 机壳
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.45)'
  ctx.shadowBlur = 10
  ctx.shadowOffsetY = 4
  const bg = ctx.createLinearGradient(0, Y, 0, Y + H)
  bg.addColorStop(0, '#F1F4F6')
  bg.addColorStop(1, '#B9C3CA')
  rr(ctx, X, Y, W, H, 5)
  ctx.fillStyle = bg
  ctx.fill()
  ctx.restore()
  ctx.strokeStyle = 'rgba(30,38,46,0.6)'
  ctx.lineWidth = 1
  rr(ctx, X, Y, W, H, 5); ctx.stroke()
  // 黑色面板
  rr(ctx, X + 8, Y + 8, W - 16, H - 22, 4)
  ctx.fillStyle = '#23282D'
  ctx.fill()
  // 面板文字与电源指示灯
  txt(ctx, '学生电源', X + 15, Y + 19, { color: '#E8EEF3', fs: 11, weight: 800 })
  txt(ctx, '50 Hz  ·  6 V', X + 15, Y + 33, { color: '#9FB0BC', fs: 8.6, weight: 700, font: MONO })
  // 旋钮
  ctx.beginPath()
  ctx.arc(X + W - 22, Y + 26, 7.5, 0, Math.PI * 2)
  ctx.fillStyle = '#546E7A'
  ctx.fill()
  ctx.strokeStyle = '#0F1418'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(X + W - 22, Y + 26)
  ctx.lineTo(X + W - 17, Y + 21)
  ctx.strokeStyle = '#ECEFF1'
  ctx.lineWidth = 1.4
  ctx.stroke()
  // 指示灯（接通时绿色发亮 + 呼吸）
  const pulse = 0.6 + 0.4 * Math.sin(clock * 5)
  ctx.beginPath()
  ctx.arc(X + W - 44, Y + 15, 3.4, 0, Math.PI * 2)
  ctx.fillStyle = powered ? `rgba(102,255,140,${0.75 + 0.25 * pulse})` : '#3E4A52'
  ctx.fill()
  if (powered) {
    ctx.beginPath()
    ctx.arc(X + W - 44, Y + 15, 7, 0, Math.PI * 2)
    ctx.fillStyle = `rgba(102,255,140,${0.22 + 0.12 * pulse})`
    ctx.fill()
  }
  // 红黑接线柱
  const term = (x, color) => {
    ctx.fillStyle = '#B0BEC5'
    rr(ctx, x - 3.4, Y + H - 14, 6.8, 8, 1.5); ctx.fill()
    ctx.beginPath()
    ctx.arc(x, Y + H - 3, 4.2, 0, Math.PI * 2)
    ctx.fillStyle = color
    ctx.fill()
  }
  term(wx[0], '#D32F2F'); term(wx[1], '#1C1F22')
  txt(ctx, '学生电源', X + W / 2, Y - 10, { color: '#E3EAEF', fs: 11, weight: 800, align: 'center' })
}

/* ---------------- 打点计时器 ---------------- */
function drawTicker(ctx, powered, clock) {
  const { TICKER_L: L, TICKER_R: R, TICKER_TOP: T, BOARD_TOP: BT, TAPE_X: TX, TAPE_Y: TY } = UA_G
  const W = R - L
  const H = BT - T
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.45)'
  ctx.shadowBlur = 6
  ctx.shadowOffsetY = 3
  const g = ctx.createLinearGradient(0, T, 0, BT)
  g.addColorStop(0, '#F4F6F8')
  g.addColorStop(0.5, '#C9D2D9')
  g.addColorStop(1, '#96A2AC')
  rr(ctx, L, T, W, H, 3)
  ctx.fillStyle = g
  ctx.fill()
  ctx.restore()
  ctx.strokeStyle = 'rgba(24,30,36,0.65)'
  ctx.lineWidth = 1
  rr(ctx, L, T, W, H, 3); ctx.stroke()
  // 顶面接线柱（红 / 黑）
  const tx = [L + 12, L + 31]
  tx.forEach((x, i) => {
    ctx.fillStyle = i === 0 ? '#D32F2F' : '#1C1F22'
    rr(ctx, x - 3, T - 8, 6, 10, 1.6); ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'
    ctx.lineWidth = 0.8
    ctx.stroke()
  })
  // 限位孔（纸带穿过）
  ctx.fillStyle = '#2B3238'
  rr(ctx, TX - 9, TY - 5, 18, 10, 1.5); ctx.fill()
  // 振片 / 复写纸圆盘（俯视感的小圆 + 打点针）
  ctx.beginPath()
  ctx.arc(TX, TY, 7.5, 0, Math.PI * 2)
  ctx.fillStyle = '#37474F'
  ctx.fill()
  ctx.strokeStyle = '#90A4AE'
  ctx.lineWidth = 1
  ctx.stroke()
  const jig = powered ? Math.sin(clock * 60) * 0.6 : 0
  ctx.beginPath()
  ctx.arc(TX + jig, TY, 2.4, 0, Math.PI * 2)
  ctx.fillStyle = powered ? '#FFD54F' : '#B0BEC5'
  ctx.fill()
  // 铭牌文字
  txt(ctx, '打点', L + 6, BT - 9, { color: '#455A64', fs: 7.4, weight: 800 })
  txt(ctx, '计时器', L + 6, BT - 20, { color: '#455A64', fs: 7.4, weight: 800 })
  // 标注（在计时器上方，避开纸带与左侧「纸带」标注）
  txt(ctx, '打点计时器', L - 8, T - 16, { color: '#E3EAEF', fs: 10.4, weight: 800, align: 'right' })
}

/* ---------------- 纸带（左端露出 → 穿过打点计时器 → 右端固定在小车后面）+ 点迹 ---------------- */
function drawTapeStrip(ctx, tapeLeft, tapeRight) {
  const { TAPE_Y: TY } = UA_G
  const h = 6
  const g = ctx.createLinearGradient(0, TY - h / 2, 0, TY + h / 2)
  g.addColorStop(0, '#FCFAF4')
  g.addColorStop(1, '#E7E1D2')
  ctx.fillStyle = g
  rr(ctx, tapeLeft, TY - h / 2, Math.max(4, tapeRight - tapeLeft), h, 1.6); ctx.fill()
  ctx.strokeStyle = 'rgba(80,70,50,0.35)'
  ctx.lineWidth = 0.6
  rr(ctx, tapeLeft, TY - h / 2, Math.max(4, tapeRight - tapeLeft), h, 1.6); ctx.stroke()
}

function drawTapeDots(ctx, hooks, xNow, tSim, tapeLeft, tapeRight, { letters = false } = {}) {
  const { TAPE_X: TX, TAPE_Y: TY } = UA_G
  const dots = rawDots(hooks, Math.min(tSim, 1))
  dots.forEach((d) => {
    if (d.t > tSim + 1e-9) return
    // 点打在限位孔处，随后随纸带被小车向右拖走：先打的点离小车更近（更靠右）
    const dx = TX + (xNow - d.x) * UA_PPC
    if (dx < tapeLeft + 3 || dx > tapeRight - 1) return
    ctx.beginPath()
    ctx.arc(dx, TY, d.counting ? 1.9 : 1.05, 0, Math.PI * 2)
    ctx.fillStyle = d.counting ? '#1E2429' : C_DOT
    ctx.fill()
    if (d.counting && letters) {
      const k = Math.round(d.t / T_COUNT)
      if (k >= 0 && k < N_POINTS) {
        txt(ctx, pointName(k), dx, TY - 11, { color: '#FFE082', fs: 9.4, weight: 900, align: 'center' })
      }
    }
  })
}

/* ---------------- 红色小车 ---------------- */
function drawCar(ctx, cx) {
  const { BOARD_TOP: BT, CAR_W: W, CAR_H: H } = UA_G
  const wheelR = 4.4
  const wheelY = BT - wheelR
  // 投影
  ctx.fillStyle = 'rgba(50,25,0,0.30)'
  rr(ctx, cx - W / 2 + 2, BT - 1.6, W, 3.2, 1.6); ctx.fill()
  // 车身
  const bodyTop = wheelY - wheelR - H
  const g = ctx.createLinearGradient(0, bodyTop, 0, bodyTop + H)
  g.addColorStop(0, '#F05545')
  g.addColorStop(0.5, '#D32F2F')
  g.addColorStop(1, '#9F1F1A')
  rr(ctx, cx - W / 2, bodyTop, W, H, 3)
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = 'rgba(50,10,8,0.7)'
  ctx.lineWidth = 0.9
  ctx.stroke()
  // 顶部高光 + 车头白条
  ctx.fillStyle = 'rgba(255,255,255,0.35)'
  rr(ctx, cx - W / 2 + 2, bodyTop + 1.6, W - 4, 2.2, 1); ctx.fill()
  ctx.fillStyle = '#F7E6D8'
  rr(ctx, cx + W / 2 - 8, bodyTop + 5, 5.4, 4.4, 1); ctx.fill()
  // 车轮（两只）
  const wheel = (wx) => {
    ctx.beginPath()
    ctx.arc(wx, wheelY, wheelR, 0, Math.PI * 2)
    ctx.fillStyle = '#262B30'
    ctx.fill()
    ctx.beginPath()
    ctx.arc(wx, wheelY, wheelR * 0.4, 0, Math.PI * 2)
    ctx.fillStyle = '#AEB8C0'
    ctx.fill()
  }
  wheel(cx - W / 2 + 7); wheel(cx + W / 2 - 7)
  // 纸带右端固定在小车左后侧
}

/* ---------------- 细绳 + 钩码 ---------------- */
function drawStringAndHooks(ctx, carRight, dropPx, n) {
  const { PULLEY_X: PX, PULLEY_Y: PY, PULLEY_R: PR, HOOKS_X: HX, HOOKS_Y0: HY0, CAR_X0: X0, CAR_W: W } = UA_G
  // 细绳：小车右端 → 滑轮上缘 → 绕到右侧竖直向下 → 钩码
  ctx.save()
  ctx.strokeStyle = '#D7DEE4'
  ctx.lineWidth = 1.5
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(carRight, PY - 14)
  ctx.lineTo(PX, PY - PR)
  ctx.stroke()
  // 滑轮上的包角（上 → 右）
  ctx.beginPath()
  ctx.arc(PX, PY, PR, -Math.PI / 2, 0.02)
  ctx.stroke()
  // 竖直段
  ctx.beginPath()
  ctx.moveTo(PX + PR, PY)
  ctx.lineTo(HX, HY0)
  ctx.stroke()
  ctx.restore()
  void X0; void W
  // 钩码（银色圆柱 + 挂环，1–3 只）
  const top = HY0 + dropPx
  let y = top
  for (let i = 0; i < n; i += 1) {
    ctx.beginPath()
    ctx.arc(HX, y + 1.6, 2.2, 0, Math.PI * 2)
    ctx.strokeStyle = '#B0BEC5'
    ctx.lineWidth = 1.2
    ctx.stroke()
    const g = ctx.createLinearGradient(HX - 6, 0, HX + 6, 0)
    g.addColorStop(0, '#8C99A4')
    g.addColorStop(0.4, '#F1F4F6')
    g.addColorStop(0.7, '#C3CCD3')
    g.addColorStop(1, '#7E8B96')
    rr(ctx, HX - 6, y + 3, 12, 9, 1.6)
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = 'rgba(30,38,46,0.6)'
    ctx.lineWidth = 0.7
    ctx.stroke()
    y += 10
  }
  txt(ctx, '钩码', HX + 12, top + 10, { color: '#C7D2DA', fs: 9.4, weight: 700 })
}

/* ================================================================== */
/* 器材总装（Tab1 步骤① 与 Tab2 共用）                                */
/* ================================================================== */
export function drawUaApparatus(ctx, o = {}) {
  const {
    hooks = 2, x = 0, tSim = 0, powered = false, moving = false,
    clock = 0, letters = false, dots = true,
  } = o
  const G = UA_G
  const tapeLeft = o.tapeLeft != null ? o.tapeLeft : -252 + x * UA_PPC // 纸带左端随小车右移滑过限位孔
  const cx = G.CAR_X0 + x * UA_PPC
  const tapeRight = cx - G.CAR_W / 2 + 2 // 纸带右端固定在小车左后侧
  void moving
  const parts = { board: true, supply: true, ticker: true, tape: true, car: true, hooks: true, ...(o.parts || {}) }
  drawTable(ctx)
  if (parts.board) drawBoard(ctx)
  if (parts.supply) drawSupply(ctx, powered, clock)
  // 纸带与点迹（在计时器 / 小车下层）：左端露出 → 穿过限位孔 → 右端到小车
  if (parts.tape) {
    drawTapeStrip(ctx, tapeLeft, tapeRight)
    if (dots && parts.ticker) drawTapeDots(ctx, hooks, x, tSim, tapeLeft, tapeRight, { letters })
  }
  if (parts.ticker) drawTicker(ctx, powered, clock)
  if (parts.car) drawCar(ctx, cx)
  if (parts.hooks) drawStringAndHooks(ctx, cx + G.CAR_W / 2, x * UA_PPC, hooks)
  if (parts.tape) txt(ctx, '纸带', Math.min(tapeLeft + 4, -232), G.TAPE_Y - 16, { color: '#E3EAEF', fs: 10, weight: 800, align: 'left' })
}

/* ================================================================== */
/* 纸带特写 + 刻度尺（Tab1 ②③、Tab2 取纸带后分析）                     */
/* ================================================================== */
/**
 * o = { hooks, y=0, letters=true, showD=false, segHL:null|[i..], dotHL:null|k,
 *       dots=true, ruler=true, bracket:null|{k1,k2,label,color}, showTime=false }
 * 纸带占 x ∈ [−282, 282]，长度按 6 段总长映射（30 cm → 18.8 px/cm）。
 */
export function drawUaTapeView(ctx, o = {}) {
  const { hooks = 2, y = 0, letters = true, showD = false, segHL = null, dotHL = null, ruler = true } = o
  const t = tapeData(hooks)
  const totalCm = t.total * 100
  const X0 = -282
  const SPAN = 564
  const sc = SPAN / totalCm // px / cm
  const px = (m) => X0 + m * 100 * sc
  const TY = y - 26 // 纸带中心
  const TH = 40
  // 纸带纸面
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.35)'
  ctx.shadowBlur = 10
  ctx.shadowOffsetY = 4
  const g = ctx.createLinearGradient(0, TY - TH / 2, 0, TY + TH / 2)
  g.addColorStop(0, '#FCFAF4')
  g.addColorStop(1, '#EAE4D6')
  rr(ctx, X0, TY - TH / 2, SPAN, TH, 3)
  ctx.fillStyle = g
  ctx.fill()
  ctx.restore()
  ctx.strokeStyle = C_TAPE_EDGE
  ctx.lineWidth = 1.2
  rr(ctx, X0, TY - TH / 2, SPAN, TH, 3); ctx.stroke()
  // 纸带上下边虚线（撕口感）
  ctx.setLineDash([6, 5])
  ctx.strokeStyle = 'rgba(160,150,130,0.55)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(X0 + 4, TY - TH / 2 + 3); ctx.lineTo(X0 + SPAN - 4, TY - TH / 2 + 3)
  ctx.stroke()
  ctx.setLineDash([])
  // 高亮的段 s_i（i 从 0 起：s_{i+1}）
  const hl = segHL == null ? [] : Array.isArray(segHL) ? segHL : [segHL]
  hl.forEach((i) => {
    if (i < 0 || i >= t.s.length) return
    const a = px(t.d[i])
    const b = px(t.d[i + 1])
    rr(ctx, a + 1, TY - 8, b - a - 2, 16, 3)
    ctx.fillStyle = 'rgba(255,152,0,0.28)'
    ctx.fill()
    ctx.strokeStyle = '#EF6C00'
    ctx.lineWidth = 1.4
    ctx.stroke()
  })
  // 原始打点（50 Hz：每 0.02 s 一点；每 5 个点 1 个计数点）
  const rawStep = (() => {
    const out = []
    for (let i = 0; i * 0.02 <= (N_POINTS - 1) * T_COUNT + 1e-9; i += 1) {
      const tt = i * 0.02
      const xx = t.v0 * tt + 0.5 * t.a * tt * tt
      out.push({ x: xx, counting: i % 5 === 0, k: i / 5 })
    }
    return out
  })()
  rawStep.forEach((p) => {
    ctx.beginPath()
    ctx.arc(px(p.x), TY, p.counting ? 3.6 : 1.5, 0, Math.PI * 2)
    ctx.fillStyle = p.counting ? '#1B2025' : 'rgba(58,63,69,0.6)'
    ctx.fill()
  })
  // 计数点高亮圈
  if (dotHL != null && dotHL >= 0 && dotHL < N_POINTS) {
    ctx.beginPath()
    ctx.arc(px(t.d[dotHL]), TY, 8.5, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(33,150,243,0.20)'
    ctx.fill()
    ctx.strokeStyle = '#1E88E5'
    ctx.lineWidth = 2
    ctx.stroke()
  }
  // 字母 + 读数
  if (letters) {
    for (let k = 0; k < N_POINTS; k += 1) {
      const x = px(t.d[k])
      txt(ctx, pointName(k), x, TY - TH / 2 - 12, { color: '#FFE082', fs: 15, weight: 900, align: 'center' })
      if (showD) {
        txt(ctx, `${(t.d[k] * 100).toFixed(2)}`, x, TY + TH / 2 + 15, { color: '#E3EAEF', fs: 12.4, weight: 800, align: 'center', font: MONO })
      }
    }
  }
  // 段长标注（两计数点之间）
  if (o.showSeg) {
    for (let i = 0; i < t.s.length; i += 1) {
      const a = px(t.d[i])
      const b = px(t.d[i + 1])
      txt(ctx, `${(t.s[i] * 100).toFixed(2)}`, (a + b) / 2, TY, { color: '#1B2025', fs: 11.2, weight: 800, align: 'center', font: MONO })
    }
  }
  // 刻度尺（紧贴纸带下沿）
  if (ruler) {
    const RY = TY + TH / 2 + (showD ? 26 : 8)
    const RH = 42
    const rg = ctx.createLinearGradient(0, RY, 0, RY + RH)
    rg.addColorStop(0, '#F2F5F7')
    rg.addColorStop(1, '#C7D0D8')
    ctx.fillStyle = rg
    rr(ctx, X0, RY, SPAN, RH, 2.5); ctx.fill()
    ctx.strokeStyle = 'rgba(30,38,46,0.55)'
    ctx.lineWidth = 1
    rr(ctx, X0, RY, SPAN, RH, 2.5); ctx.stroke()
    ctx.strokeStyle = '#37474F'
    const cmMax = Math.floor(totalCm + 1e-9)
    // 刻度尺总长固定 564 px：纸带越长每厘米越窄（39 cm 时 14.5 px/cm），数字改为每 2 cm 标一次，避免相邻数字挤在一起
    const numStep = cmMax > 30 ? 2 : 1
    for (let c = 0; c <= cmMax; c += 0.5) {
      const x = X0 + c * sc
      const major = Math.abs(c - Math.round(c)) < 1e-6
      ctx.beginPath()
      ctx.moveTo(x, RY)
      ctx.lineTo(x, RY + (major ? 13 : 7))
      ctx.lineWidth = major ? 1.2 : 0.8
      ctx.stroke()
      if (major && Math.round(c) % numStep === 0) {
        const num = String(Math.round(c))
        // 首尾数字向内对齐，避免半个字落在尺面外（深色底上不可见，像被裁掉）
        const edge = c <= 0 ? 'left' : c >= cmMax ? 'right' : 'center'
        const nx = c <= 0 ? x + 3 : c >= cmMax ? x - 3 : x
        txt(ctx, num, nx, RY + 21, { color: '#263238', fs: 10.6, weight: 700, align: edge, font: MONO })
      }
    }
    txt(ctx, 'cm', X0 + SPAN - 4, RY + RH - 7, { color: '#37474F', fs: 9.2, weight: 800, align: 'right' })
  }
  // 括线（如 B→D 两段 / 前三段 / 后三段）；bracket 单条或 brackets 数组
  const brs = []
  if (o.bracket) brs.push(o.bracket)
  if (Array.isArray(o.brackets)) brs.push(...o.brackets)
  brs.forEach((br) => {
    const { k1, k2, label = '', color = '#1E88E5', yy = TY - TH / 2 - 36 } = br
    const a = px(t.d[k1])
    const b = px(t.d[k2])
    ctx.save()
    ctx.strokeStyle = color
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(a, yy + 8); ctx.lineTo(a, yy); ctx.lineTo(b, yy); ctx.lineTo(b, yy + 8)
    ctx.stroke()
    ctx.restore()
    if (label) {
      ctx.save()
      ctx.font = `800 13px ${FONT}`
      const w = ctx.measureText(label).width + 18
      rr(ctx, (a + b) / 2 - w / 2, yy - 24, w, 20, 10)
      ctx.fillStyle = color
      ctx.fill()
      ctx.restore()
      txt(ctx, label, (a + b) / 2, yy - 13.6, { color: '#fff', fs: 12.6, weight: 800, align: 'center' })
    }
  })
}

/* ================================================================== */
/* Tab2 读数卡 / 状态条 / 脚注（与 simpleCircuit / pulley 同款版式）     */
/* ================================================================== */
export function drawUaCards(ctx, cards) {
  const X = 80
  const W = 266
  const H = 62
  const GAP = 10
  let y = -152
  cards.forEach((c) => {
    ctx.save()
    ctx.shadowColor = 'rgba(0,0,0,0.38)'
    ctx.shadowBlur = 10
    ctx.shadowOffsetY = 3
    rr(ctx, X, y, W, H, 10)
    ctx.fillStyle = c.fill || 'rgba(255,255,255,0.97)'
    ctx.fill()
    ctx.restore()
    rr(ctx, X, y, W, H, 10)
    ctx.strokeStyle = c.stroke || '#E3EAF2'
    ctx.lineWidth = 1.2
    ctx.stroke()
    txt(ctx, c.label, X + 13, y + 14.5, { color: '#78909C', fs: 9.6, weight: 700 })
    txt(ctx, c.val, X + W - 13, y + 32, { color: c.color || '#263238', fs: c.fs || 21, weight: 900, align: 'right', font: MONO })
    txt(ctx, c.sub, X + 13, y + 51, { color: '#607D8B', fs: 8.8, weight: 700 })
    y += H + GAP
  })
}

export function drawUaStatus(ctx, msg, tone = 'info') {
  const map = {
    info: { bg: 'rgba(255,248,225,0.97)', stroke: '#FFD54F', color: '#6A4A12' },
    good: { bg: 'rgba(232,245,233,0.97)', stroke: '#A5D6A7', color: '#1B5E20' },
    warn: { bg: 'rgba(255,243,224,0.97)', stroke: '#FFB74D', color: '#BF360C' },
    bad: { bg: 'rgba(255,235,238,0.97)', stroke: '#EF9A9A', color: '#B71C1C' },
    calc: { bg: 'rgba(227,242,253,0.97)', stroke: '#90CAF9', color: '#0D47A1' },
  }
  const t = map[tone] || map.info
  // 状态条放在整幅画布顶部居中（x = 0），不被任何元素遮挡；过宽自动缩字号
  const yRow = -206
  const h = 28
  const maxW = 680
  ctx.save()
  ctx.font = `800 11.2px ${FONT}`
  const tw = ctx.measureText(msg).width
  ctx.restore()
  const fs = Math.min(11.2, 11.2 * (maxW - 32) / Math.max(1, tw))
  ctx.save()
  ctx.font = `800 ${fs}px ${FONT}`
  const w = Math.min(maxW, ctx.measureText(msg).width + 32)
  rr(ctx, -w / 2, yRow - h / 2, w, h, 14)
  ctx.fillStyle = t.bg
  ctx.fill()
  ctx.strokeStyle = t.stroke
  ctx.lineWidth = 1.3
  ctx.stroke()
  ctx.restore()
  txt(ctx, msg, 0, yRow + 0.5, { color: t.color, fs, weight: 800, align: 'center' })
}

export function drawUaFoot(ctx, text) {
  // 整幅画布底部居中（x = 0），可用宽 680：过长自动缩字号，避免两端被裁
  ctx.save()
  ctx.font = `600 9.4px ${FONT}`
  const tw = ctx.measureText(text).width
  ctx.restore()
  const fs = Math.min(9.4, 9.4 * 680 / Math.max(1, tw))
  txt(ctx, text, 0, 228, { color: '#9FB0BC', fs, weight: 600, align: 'center' })
}

/** 取整用：把 m 转 cm 两位字符串（Tab2 DOM 用） */
export function cm2(m) { return fmtCm(m, 2) }

/** 单条纸带在「段高亮」时的读数（导出给 scene 用） */
export const UA_C = { ORANGE: C_ORANGE, CARD_X: 80, CARD_W: 266 }