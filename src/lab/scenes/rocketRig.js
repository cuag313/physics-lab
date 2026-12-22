/**
 * rocketRig.js — 「运载火箭工作原理」共享写实画法（Tab1 暗场 / Tab2 亮场共用）
 *
 * 设计坐标：基准 700×500，按 min(h/500, w/700) 缩放（rkLayout，与 cosmicVelocityRig 同构）。
 * 火箭外形按真实运载火箭比例做教学化：
 *   · 箭体为白色圆柱 + 红色/蓝色环带 + 深灰级间段 + 深色金属喷管 + 尾翼 + 整流罩尖锥
 *   · 三方案：single（1 级，长箭体）/ two（2 级，上细下粗）/ three（3 级，逐级收细）
 *   · 画面 1 单位 = 1 设计 px；演示中火箭竖直上升，高度 y 由调用方给出
 * 火焰：三层（外焰橙 / 中焰黄 / 焰心白），长度 ∝ 推力（调用方传入 0..1）。
 * Δv 阶梯条：各级 Δv 依次累加，7.9 km/s 入轨虚线 + 实际末速标记。
 */
import { rr, txt, card, FONT, MONO } from './densityRig.js'
import {
  drawGvDarkSpace, drawGvLightSpace, drawGvArrow, drawGvTag, hexA, drawGvGhost, drawGvPill,
} from './gravitationRig.js'

export { rr, txt, card, FONT, MONO, drawGvArrow, drawGvTag, hexA, drawGvGhost, drawGvPill, drawGvDarkSpace, drawGvLightSpace }

export const RK_PANEL_W = 300
export const RK_COL = {
  blue: '#1565C0', lightBlue: '#64B5F6', red: '#C62828', orange: '#E65100', green: '#2E7D32',
  purple: '#6A1B9A', gold: '#FFD54F', teal: '#00897B', gray: '#78909C', ink: '#263238',
  stage: ['#EF5350', '#FFB300', '#29B6F6'],
  dark: '#101A2C',
}

export function rkLayout(w, h) {
  const k = Math.min(h / 500, w / 700) || 1
  const W = w / k
  const H = h / k
  return { k, W, H, left: -W / 2, right: W / 2, top: -H / 2, bottom: H / 2 }
}

/** Tab1 舞台几何：右侧读数栏 + 左侧舞台 */
export function rkGeom(L, { panel = true, panelW = RK_PANEL_W } = {}) {
  const panelX = L.right - 16 - panelW
  const x0 = L.left + 14
  const stageRight = panel ? panelX - 14 : L.right - 16
  const stageW = stageRight - x0
  const cx = (x0 + stageRight) / 2
  const stageTop = L.top + 84
  const stageBot = L.bottom - 50
  const cy = (stageTop + stageBot) / 2
  return { panelX, panelW, x0, stageRight, stageW, cx, cy, stageTop, stageBot, top: L.top, bottom: L.bottom }
}

/** Tab2 舞台几何：画布右侧读数栏（桌面 300 / compact 238）+ 左侧亮场舞台 */
export function rkLabGeom(L, { panelW = RK_PANEL_W } = {}) {
  const panelX = L.right - 16 - panelW
  const x0 = L.left + 12
  const stageRight = panelX - 12
  return {
    panelX, panelW, x0, stageRight, stageW: stageRight - x0, cx: (x0 + stageRight) / 2,
    stageTop: L.top + 10, stageBot: L.bottom - 42, top: L.top, bottom: L.bottom, left: L.left, right: L.right, W: L.W, H: L.H,
  }
}

/** 取整到 1 / 1.5 / 2 / 2.5 / 3 / 4 / 5 / 6 / 8 / 10 × 10ⁿ 的轴上限 */
export function rkNiceCeil(v) {
  if (!(v > 0)) return 1
  const e = Math.pow(10, Math.floor(Math.log10(v)))
  const f = v / e
  const n = f <= 1 ? 1 : f <= 1.5 ? 1.5 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 3 ? 3 : f <= 4 ? 4 : f <= 5 ? 5 : f <= 6 ? 6 : f <= 8 ? 8 : 10
  return n * e
}

/** 高度刻度格式：m → "1 200 km" / "196 km" */
export function rkFmtKm(m, digits = 0) {
  const km = m / 1000
  if (km >= 1000) return `${(km / 1000).toFixed(km >= 10000 ? 1 : 2)}×10⁴ km`
  return `${km.toFixed(digits)} km`
}

/* ================================================================== */
/* 火箭几何（各方案的四段：发动机 / 贮箱 / 箭体 / 卫星）                 */
/* ================================================================== */
const RK_GEOM = {
  single: {
    nozzleH: 16,
    secs: [
      { part: 'tank', st: 0, h: 84, r: 18 },
      { part: 'body', st: 0, h: 36, r: 18 },
    ],
    payH: 36, payR: 18,
  },
  two: {
    nozzleH: 15,
    secs: [
      { part: 'tank', st: 0, h: 76, r: 19 },
      { part: 'body', st: 1, h: 62, r: 16 },
    ],
    payH: 32, payR: 16,
  },
  three: {
    nozzleH: 14,
    secs: [
      { part: 'tank', st: 0, h: 54, r: 20 },
      { part: 'body', st: 1, h: 42, r: 17 },
      { part: 'body', st: 2, h: 34, r: 14.5 },
    ],
    payH: 28, payR: 14.5,
  },
}

export function rkRocketGeom(scheme = 'two') {
  const g = RK_GEOM[scheme] || RK_GEOM.two
  const bodyH = g.secs.reduce((a, s) => a + s.h, 0)
  return { ...g, nStages: g.secs[g.secs.length - 1].st + 1, bodyH, totalH: g.nozzleH + bodyH + g.payH }
}

/* ================================================================== */
/* 火焰                                                                */
/* ================================================================== */
export function drawFlame(ctx, x, y, len, halfW, clock = 0) {
  if (!(len > 2)) return
  const fl = 1 + 0.08 * Math.sin(clock * 47) + 0.05 * Math.sin(clock * 31 + 1.3)
  const L = len * fl
  ctx.save()
  // 外焰（橙）
  let g = ctx.createLinearGradient(x, y, x, y + L)
  g.addColorStop(0, 'rgba(255,152,0,0.90)'); g.addColorStop(0.55, 'rgba(255,87,34,0.55)'); g.addColorStop(1, 'rgba(255,87,34,0)')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.moveTo(x - halfW, y)
  ctx.quadraticCurveTo(x - halfW * 0.72, y + L * 0.58, x, y + L)
  ctx.quadraticCurveTo(x + halfW * 0.72, y + L * 0.58, x + halfW, y); ctx.closePath(); ctx.fill()
  // 中焰（黄）
  const L2 = L * 0.62
  g = ctx.createLinearGradient(x, y, x, y + L2)
  g.addColorStop(0, 'rgba(255,235,120,0.95)'); g.addColorStop(1, 'rgba(255,193,7,0)')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.moveTo(x - halfW * 0.56, y)
  ctx.quadraticCurveTo(x - halfW * 0.4, y + L2 * 0.55, x, y + L2)
  ctx.quadraticCurveTo(x + halfW * 0.4, y + L2 * 0.55, x + halfW * 0.56, y); ctx.closePath(); ctx.fill()
  // 焰心（白）
  const L3 = L * 0.32
  g = ctx.createLinearGradient(x, y, x, y + L3)
  g.addColorStop(0, 'rgba(255,255,255,0.98)'); g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.moveTo(x - halfW * 0.28, y)
  ctx.quadraticCurveTo(x - halfW * 0.2, y + L3 * 0.5, x, y + L3)
  ctx.quadraticCurveTo(x + halfW * 0.2, y + L3 * 0.5, x + halfW * 0.28, y); ctx.closePath(); ctx.fill()
  ctx.restore()
}

/* ================================================================== */
/* 箭体段：圆柱渐变（左右暗、中间亮，模拟金属蒙皮）                      */
/* ================================================================== */
function bodyGrad(ctx, r) {
  const g = ctx.createLinearGradient(-r, 0, r, 0)
  g.addColorStop(0, '#8195A8'); g.addColorStop(0.16, '#DDE6EE'); g.addColorStop(0.4, '#FFFFFF')
  g.addColorStop(0.68, '#E3EAF0'); g.addColorStop(0.88, '#AEBECD'); g.addColorStop(1, '#788C9F')
  return g
}

function drawSection(ctx, top, h, r, st, bandCol) {
  // 圆柱
  ctx.fillStyle = bodyGrad(ctx, r)
  ctx.fillRect(-r, top, 2 * r, h)
  // 高光竖线
  ctx.fillStyle = 'rgba(255,255,255,0.55)'
  ctx.fillRect(-r * 0.5, top + 2, Math.max(1.1, r * 0.1), h - 4)
  // 底部级间段（深灰）
  ctx.fillStyle = '#4A5B6A'
  ctx.fillRect(-r, top + h - 6, 2 * r, 6)
  ctx.fillStyle = 'rgba(255,255,255,0.18)'
  ctx.fillRect(-r, top + h - 6, 2 * r, 1)
  // 彩色环带
  ctx.fillStyle = bandCol
  ctx.fillRect(-r, top + h * 0.22, 2 * r, 4.2)
  // 铆钉线（淡淡的横纹）
  ctx.strokeStyle = 'rgba(55,71,79,0.16)'; ctx.lineWidth = 0.7
  for (let yy = top + 10; yy < top + h - 10; yy += 14) {
    ctx.beginPath(); ctx.moveTo(-r + 1.5, yy); ctx.lineTo(r - 1.5, yy); ctx.stroke()
  }
  // 侧边轮廓
  ctx.strokeStyle = 'rgba(38,50,56,0.45)'; ctx.lineWidth = 0.9
  ctx.beginPath(); ctx.moveTo(-r, top); ctx.lineTo(-r, top + h); ctx.moveTo(r, top); ctx.lineTo(r, top + h); ctx.stroke()
  // 段号小字
  if (ctx._rkStageLabel) {
    txt(ctx, ctx._rkStageLabel(st), 0, top + h * 0.22 - 4, { color: '#37474F', fs: 6.4, weight: 900, align: 'center' })
  }
}

function drawNozzle(ctx, top, h, r) {
  // 上窄下宽的梯形喷管（金属渐变）
  const g = ctx.createLinearGradient(-r, 0, r, 0)
  g.addColorStop(0, '#263238'); g.addColorStop(0.35, '#78909C'); g.addColorStop(0.55, '#B0BEC5'); g.addColorStop(1, '#263238')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.moveTo(-r, top); ctx.lineTo(-r * 1.12, top + h); ctx.lineTo(r * 1.12, top + h); ctx.lineTo(r, top); ctx.closePath(); ctx.fill()
  // 喉部
  ctx.fillStyle = '#37474F'
  ctx.fillRect(-r * 1.04, top - 2, r * 2.08, 4)
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 0.8
  ctx.beginPath(); ctx.moveTo(-r, top); ctx.lineTo(-r * 1.12, top + h); ctx.moveTo(r, top); ctx.lineTo(r * 1.12, top + h); ctx.stroke()
}

function drawFairing(ctx, top, h, r) {
  ctx.fillStyle = bodyGrad(ctx, r)
  ctx.beginPath()
  ctx.moveTo(-r, top + h)
  ctx.lineTo(-r, top + h * 0.46)
  ctx.quadraticCurveTo(-r, top + h * 0.14, 0, top)
  ctx.quadraticCurveTo(r, top + h * 0.14, r, top + h * 0.46)
  ctx.lineTo(r, top + h)
  ctx.closePath(); ctx.fill()
  ctx.strokeStyle = 'rgba(38,50,56,0.5)'; ctx.lineWidth = 0.9; ctx.stroke()
  // 蓝色环带
  ctx.fillStyle = '#1E88E5'
  ctx.fillRect(-r * 0.98, top + h * 0.72, r * 1.96, 3.4)
  // 高光
  ctx.fillStyle = 'rgba(255,255,255,0.55)'
  ctx.fillRect(-r * 0.5, top + h * 0.26, Math.max(1, r * 0.1), h * 0.68)
  // 尖顶小灯
  ctx.fillStyle = '#C62828'
  ctx.beginPath(); ctx.arc(0, top + 1.5, 1.8, 0, Math.PI * 2); ctx.fill()
}

function drawFins(ctx, bottomY, r) {
  // 两片侧尾翼（深灰三角）
  const g = ctx.createLinearGradient(-r - 14, 0, -r, 0)
  g.addColorStop(0, '#546E7A'); g.addColorStop(1, '#90A4AE')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.moveTo(-r * 0.98, bottomY - 26); ctx.lineTo(-r - 14, bottomY + 6); ctx.lineTo(-r - 14, bottomY + 15); ctx.lineTo(-r * 0.98, bottomY + 1); ctx.closePath(); ctx.fill()
  ctx.strokeStyle = 'rgba(38,50,56,0.5)'; ctx.lineWidth = 0.7; ctx.stroke()
  ctx.fillStyle = '#37474F'
  ctx.beginPath()
  ctx.moveTo(r * 0.98, bottomY - 26); ctx.lineTo(r + 14, bottomY + 6); ctx.lineTo(r + 14, bottomY + 15); ctx.lineTo(r * 0.98, bottomY + 1); ctx.closePath(); ctx.fill()
  ctx.strokeStyle = 'rgba(38,50,56,0.5)'; ctx.lineWidth = 0.7; ctx.stroke()
}

/**
 * 画一枚竖直火箭：喷口中心在 (cx, baseY)。
 * opts: scheme('single'|'two'|'three')、stage（当前级索引 0..n-1，前面的级已抛掉）、
 *       flame(0..1 推力比例)、parts（装配态：{engine,tank,body,payload}，null=整箭）、
 *       scale、clock、stageLabels(bool 是否在箭体上写 1/2/3)
 * 返回 { topY: 箭头设计 y, height: 总高（设计 px）, bottomY: baseY }
 */
export function drawRocket(ctx, cx, baseY, opts = {}) {
  const { scheme = 'two', stage = 0, flame = 0, parts = null, scale = 1, clock = 0, stageLabels = true } = opts
  const g = rkRocketGeom(scheme)
  let vis
  if (parts) vis = g.secs.filter((s) => parts[s.part])
  else vis = g.secs.filter((s) => s.st >= stage)
  const showNoz = parts ? !!parts.engine : true
  const showPay = parts ? !!parts.payload : true
  const rBase = vis.length ? vis[0].r : g.secs[0].r

  ctx.save()
  ctx.translate(cx, baseY)
  ctx.scale(scale, scale)
  ctx._rkStageLabel = stageLabels ? (st) => (g.nStages > 1 ? `${st + 1}` : '') : null

  let cursor = 0 // 当前堆叠顶（局部 y，向上为负）
  // 尾翼（只有最底下这一段是第 0 级时才画：起飞段）
  const lowestSt = vis.length ? vis[0].st : 0
  if (lowestSt === 0 && showNoz) drawFins(ctx, -g.nozzleH, rBase)
  // 喷管
  if (showNoz) {
    drawNozzle(ctx, cursor - g.nozzleH, g.nozzleH, rBase * 0.66)
    cursor -= g.nozzleH
  }
  // 自下而上画可见段
  vis.forEach((s) => {
    cursor -= s.h
    drawSection(ctx, cursor, s.h, s.r, s.st, RK_COL.stage[s.st % 3])
  })
  // 整流罩 + 卫星
  if (showPay) {
    cursor -= g.payH
    drawFairing(ctx, cursor, g.payH, g.payR)
  }
  ctx._rkStageLabel = null
  // 火焰
  if (flame > 0.01 && showNoz) {
    const len = flame * (46 + rBase * 1.4)
    drawFlame(ctx, 0, 0, len, rBase * 0.86, clock)
  }
  ctx.restore()

  return { topY: baseY + cursor * scale, height: -cursor * scale, bottomY: baseY }
}

/** 已抛掉的某一级壳体（脱离后下落用）：以该段中心为原点、可倾斜 / 透明 */
export function drawSpentStage(ctx, cx, cy, scheme, st, { alpha = 1, scale = 1, tilt = 0 } = {}) {
  const g = rkRocketGeom(scheme)
  const s = g.secs.find((x) => x.st === st)
  if (!s) return
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.translate(cx, cy)
  ctx.rotate(tilt)
  ctx.scale(scale, scale)
  drawSection(ctx, -s.h / 2, s.h, s.r, st, RK_COL.stage[st % 3])
  ctx.restore()
}

/** 装配态某一件所在的设计坐标框（虚线 ghost / 落位动画用） */
export function rkPartBox(scheme, part, cx, baseY, scale = 1) {
  const g = rkRocketGeom(scheme)
  const order = ['engine', 'tank', 'body', 'payload']
  let cursor = 0
  let top = 0
  let bot = 0
  let half = 20
  for (let i = 0; i <= order.indexOf(part); i += 1) {
    const k = order[i]
    if (k === 'engine') {
      if (k === part) { top = cursor - g.nozzleH; bot = cursor; half = g.secs[0].r * 0.8 }
      cursor -= g.nozzleH
    } else if (k === 'payload') {
      if (k === part) { top = cursor - g.payH; bot = cursor; half = g.payR }
      cursor -= g.payH
    } else {
      const matched = g.secs.filter((s) => s.part === k)
      let t0 = cursor
      matched.forEach((s) => { cursor -= s.h })
      if (k === part) { top = cursor; bot = t0; half = Math.max(...matched.map((s) => s.r)) }
    }
  }
  const x = cx - half * scale - 9
  const y = baseY + top * scale - 7
  const w = half * 2 * scale + 18
  const h = (bot - top) * scale + 14
  return { x, y, w, h }
}

/* ================================================================== */
/* 发射台 / 塔架                                                       */
/* ================================================================== */
export function drawPad(ctx, cx, groundY, { dark = true, width = 1200, groundH = 90 } = {}) {
  ctx.save()
  // 地面
  const g = ctx.createLinearGradient(0, groundY, 0, groundY + groundH)
  if (dark) { g.addColorStop(0, '#33465A'); g.addColorStop(1, '#101923') } else { g.addColorStop(0, '#CBBE9F'); g.addColorStop(1, '#A08C68') }
  ctx.fillStyle = g
  ctx.fillRect(cx - width / 2, groundY, width, groundH)
  ctx.strokeStyle = dark ? 'rgba(144,164,174,0.55)' : 'rgba(93,64,55,0.45)'
  ctx.lineWidth = 1.1
  ctx.beginPath(); ctx.moveTo(cx - width / 2, groundY); ctx.lineTo(cx + width / 2, groundY); ctx.stroke()
  // 发射平台（梯形基座）
  const pg = ctx.createLinearGradient(0, groundY - 9, 0, groundY)
  pg.addColorStop(0, dark ? '#90A4AE' : '#8D6E63'); pg.addColorStop(1, dark ? '#37474F' : '#4E342E')
  ctx.fillStyle = pg
  ctx.beginPath()
  ctx.moveTo(cx - 26, groundY - 9); ctx.lineTo(cx + 26, groundY - 9)
  ctx.lineTo(cx + 36, groundY); ctx.lineTo(cx - 36, groundY); ctx.closePath(); ctx.fill()
  // 导流槽（暗口）
  ctx.fillStyle = dark ? 'rgba(8,14,22,0.85)' : 'rgba(62,39,35,0.5)'
  ctx.fillRect(cx - 12, groundY - 4, 24, 4)
  // 塔架（在火箭左侧）
  const tx = cx - 46
  const tw = 9
  const th = 150
  const ty = groundY - 9 - th
  ctx.strokeStyle = dark ? '#90A4AE' : '#6D4C41'; ctx.lineWidth = 1.5
  ctx.beginPath(); ctx.moveTo(tx, groundY - 9); ctx.lineTo(tx, ty); ctx.moveTo(tx + tw, groundY - 9); ctx.lineTo(tx + tw, ty); ctx.stroke()
  ctx.lineWidth = 1.0
  for (let yy = groundY - 9; yy > ty + 10; yy -= 15) {
    ctx.beginPath(); ctx.moveTo(tx, yy); ctx.lineTo(tx + tw, yy - 15); ctx.moveTo(tx + tw, yy); ctx.lineTo(tx, yy - 15); ctx.stroke()
  }
  // 横臂（3 条，伸向火箭）
  ctx.strokeStyle = dark ? '#B0BEC5' : '#795548'; ctx.lineWidth = 1.8
  const arms = [groundY - 42, groundY - 86, groundY - 128]
  arms.forEach((ay) => {
    const dx = tx + tw
    ctx.beginPath(); ctx.moveTo(dx, ay); ctx.lineTo(cx - 19, ay); ctx.stroke()
    ctx.fillStyle = ctx.strokeStyle
    ctx.fillRect(cx - 23, ay - 2.5, 5, 5)
  })
  // 塔顶红灯
  ctx.fillStyle = '#EF5350'
  ctx.beginPath(); ctx.arc(tx + tw / 2, ty - 4, 2.6, 0, Math.PI * 2); ctx.fill()
  ctx.restore()
}

/* ================================================================== */
/* Δv 阶梯条：各级 Δv 依次累加 + 7.9 km/s 入轨虚线 + 实际末速标记        */
/* ================================================================== */
/**
 * o: { plan (stagePlan), done: [每级已获 Δv, m/s], maxV, target=7900, actual=null,
 *      dark=true, labels=true, segCols }
 */
export function drawDvLadder(ctx, x, y, w, h, o) {
  const { plan, done = [], maxV = 10000, target = 7900, actual = null, dark = true, labels = true, segCols = null } = o
  const cols = segCols || (dark ? ['#FF8A65', '#FFD54F', '#4DD0E1'] : ['#EF5350', '#FFA726', '#29B6F6'])
  ctx.save()
  // 轨道底
  rr(ctx, x, y, w, h, Math.min(h / 2, 6))
  ctx.fillStyle = dark ? 'rgba(255,255,255,0.10)' : 'rgba(21,101,192,0.10)'; ctx.fill()
  ctx.strokeStyle = dark ? 'rgba(255,255,255,0.18)' : 'rgba(21,101,192,0.22)'; ctx.lineWidth = 0.9; ctx.stroke()
  // 各级段
  let acc = 0
  plan.stages.forEach((st, i) => {
    const x0 = x + (acc / maxV) * w
    const x1 = x + ((acc + st.dv) / maxV) * w
    const got = Math.max(0, Math.min(st.dv, done[i] || 0))
    const gw = (got / maxV) * w
    if (gw > 0.6) {
      const wSeg = Math.max(2, Math.min(gw, x1 - x0 - 1))
      rr(ctx, x0, y, wSeg, h, Math.min(h / 2, 4))
      ctx.fillStyle = cols[i % cols.length]; ctx.fill()
    }
    acc += st.dv
  })
  // 7.9 入轨线
  const xT = x + (target / maxV) * w
  ctx.strokeStyle = dark ? '#FF8A80' : '#C62828'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 3])
  ctx.beginPath(); ctx.moveTo(xT, y - 6); ctx.lineTo(xT, y + h + 6); ctx.stroke()
  ctx.setLineDash([])
  if (labels) {
    ctx.font = `900 8.2px ${FONT}`
    const tw = ctx.measureText('7.9 入轨线').width
    const lx = Math.min(xT + 4, x + w - tw)
    txt(ctx, '7.9 入轨线', lx, y - 9, { color: dark ? '#FF8A80' : '#C62828', fs: 8.2, weight: 900, align: 'left' })
  }
  // 实际末速标记（红色倒三角 + 文本）
  if (actual != null && Number.isFinite(actual)) {
    const xA = Math.max(x, Math.min(x + w, x + (actual / maxV) * w))
    ctx.fillStyle = '#C62828'
    ctx.beginPath(); ctx.moveTo(xA, y + h + 1); ctx.lineTo(xA - 4.5, y + h + 8); ctx.lineTo(xA + 4.5, y + h + 8); ctx.closePath(); ctx.fill()
    if (labels) {
      const t = `实际 ${(actual / 1000).toFixed(2)}`
      ctx.font = `900 8.2px ${MONO}`
      const tw = ctx.measureText(t).width
      let lx = xA - tw / 2
      lx = Math.max(x, Math.min(x + w - tw, lx))
      txt(ctx, t, lx, y + h + 18, { color: dark ? '#FF8A80' : '#C62828', fs: 8.2, weight: 900, font: MONO, align: 'left' })
    }
  }
  ctx.restore()
}

/* ================================================================== */
/* 刻度尺（竖直高度轴）                                                 */
/* ================================================================== */
export function drawAltRuler(ctx, x, yTop, yBot, maxM, { dark = true, label = '高度', step = null } = {}) {
  const H = yBot - yTop
  const stp = step || rkNiceCeil(maxM / 4)
  ctx.save()
  ctx.strokeStyle = dark ? 'rgba(255,255,255,0.35)' : 'rgba(55,71,79,0.45)'; ctx.lineWidth = 1.1
  ctx.beginPath(); ctx.moveTo(x, yTop); ctx.lineTo(x, yBot); ctx.stroke()
  for (let v = 0; v <= maxM + 1e-6; v += stp) {
    const yy = yBot - (H * v) / maxM
    ctx.beginPath(); ctx.moveTo(x - 4, yy); ctx.lineTo(x + 4, yy); ctx.stroke()
    const km = v / 1000
    const t = km === 0 ? '0' : km >= 1000 ? `${(km / 1000).toFixed(1)}k` : `${Math.round(km)}`
    txt(ctx, t, x - 7, yy + 0.5, { color: dark ? '#90A4AE' : '#607D8B', fs: 7.6, weight: 800, font: MONO, align: 'right' })
  }
  if (label) txt(ctx, `${label} / km`, x - 7, yTop - 9, { color: dark ? '#90A4AE' : '#607D8B', fs: 7.6, weight: 800, align: 'right' })
  ctx.restore()
}