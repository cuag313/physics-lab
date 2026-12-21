/**
 * archimedesRig.js — 阿基米德原理（探究浮力大小与排开液体所受重力的关系）共享写实画法
 *
 * 力学第 9 项 · 初中力学（八年级下）。Tab1 四步演示与 Tab2 NbArchimedesLab 共用。
 * 画面口径：PPC = 6.0 px/cm（1 cm = 6 px）；台面 y = +196。
 * 器材（1:1 实物折算；画法先对照 NB「探究浮力的大小与排开液体所受重力的关系」实验页
 *   https://wl-dev.nobook.com/console/templates/resource/132_6152c0db22a16db3cb01d2b52be3cd68/ ，
 *   NB 列出的器材：弹簧测力计、金属块、盛水烧杯、盛盐水烧杯、钩码；步骤用溢水杯 + 小桶：
 *   G → 浸没溢水杯读 F示 + 小桶接排开水 → G桶+水 → G桶）：
 *   · 条形弹簧测力计：量程 0–5 N，分度 0.2 N；长 14.3 cm × 宽 4.7 cm（86 × 28 px）
 *   · 溢水杯：外径 10.7 cm（Ø64 px）、高 15.7 cm（94 px），右侧溢水口尖端 x = −104、y = 142，水面与溢水口齐平（y = 122）
 *   · 小桶：上口 Ø7.5 cm（45 px）、下底 Ø6.5 cm、高 7.3 cm（44 px），提梁高 15 px；小桶自重 0.30 N
 *   · 物块（圆柱）：铝块 Ø4.0×8.0 cm、大铝块 Ø4.8×8.3 cm、铁块 Ø3.0×7.1 cm（体积 100 / 150 / 50 cm³）
 *   · 铁架台：底座 + 立杆（x = −300）+ 横杆（y = −172），测力计挂在 x = −156（正对溢水杯中心）
 */
import {
  LIQUIDS, liquidOf, blockOf, BUCKET_INNER_CM2, SCALE_MAX_N,
  formatN,
} from './archimedesModel'
import { txt, rr, card, tagC } from './densityRig'

const FONT = 'system-ui, "PingFang SC", "Microsoft YaHei", sans-serif'
const MONO = 'Consolas, "Courier New", monospace'

const C_RED = '#C62828'
const C_BLUE = '#1565C0'
const C_TEAL = '#00695C'
const C_ORANGE = '#E65100'
const C_PURPLE = '#6A1B9A'
const GLASS_EDGE = 'rgba(88,130,156,0.92)'
const METAL_EDGE = 'rgba(84,100,114,0.85)'

export const ARCH_PPC = 6.0
export const ARCH_BENCH_Y = 196
export const ARCH_READ_CARD = { y: -232, h: 56 }

/* ---------------- 几何常量 ---------------- */
export const ARCH_STAND = {
  baseX0: -316, baseX1: -212, baseY0: 186, baseY1: 196,
  rodX: -300, rodW: 9, rodTop: -200,
  barY: -172, barH: 8, barX1: -86,
}
export const ARCH_DYN = { x: -156, w: 28, topY: -154, h: 86, scaleTop: -144, scaleBot: -80, maxN: SCALE_MAX_N }
export const ARCH_HOOK_Y = -50 // 挂钩底端
export const ARCH_CUP = {
  cx: -156, x0: -188, x1: -124, topY: 100, botY: 194, wall: 3.5,
  waterY: 122, waterYLess: 134, spoutLipX: -104, spoutLipY: 142,
}
export const ARCH_BUCKET = { homeX: -80, halfW: 20, topHalfW: 22.5, h: 44, handleH: 15, rimY: ARCH_BENCH_Y - 44 }
export const ARCH_BLOCK_HOME_X = -248
export const ARCH_BUCKET_HOME = { cx: ARCH_BUCKET.homeX, rimY: ARCH_BENCH_Y - ARCH_BUCKET.h }

export function blockDimsPx(blockId) {
  const b = blockOf(blockId)
  return { w: Math.round(b.diameterCm * ARCH_PPC), h: Math.round(b.heightCm * ARCH_PPC), topRy: Math.round(b.diameterCm * ARCH_PPC * 0.16) }
}

/* ---------------- 装配顺序 / 虚线框 ---------------- */
export const ARCH_ORDER = ['stand', 'dyn', 'cup', 'bucket', 'block']
export const ARCH_PART_INFO = {
  stand: { name: '铁架台', tip: '底座 + 立杆 + 横杆：把弹簧测力计挂在横杆上（正对溢水杯中心）' },
  dyn: { name: '弹簧测力计', tip: '条形弹簧测力计 0–5 N（分度 0.2 N），用前先检查指针是否指零' },
  cup: { name: '溢水杯', tip: '装水到溢水口（水面与溢水口齐平）：物体排开的水全部从溢水口流入小桶' },
  bucket: { name: '小桶', tip: '接排开的水用；先测出空桶重 G桶 = 0.30 N' },
  block: { name: '物块', tip: '圆柱形金属物块（铝块 100 cm³ / 大铝块 150 cm³ / 铁块 50 cm³），用细线挂在测力计下' },
}
export const ARCH_GHOSTS = {
  stand: { x: -326, y: -208, w: 160, h: 412, txt: '铁架台' },
  dyn: { x: -178, y: -170, w: 44, h: 128, txt: '弹簧测力计' },
  cup: { x: -196, y: 92, w: 104, h: 110, txt: '溢水杯' },
  bucket: { x: -110, y: 130, w: 60, h: 72, txt: '小桶' },
  block: { x: -268, y: 132, w: 40, h: 68, txt: '物块' },
}

/* ---------------- 通用背景 ---------------- */
function drawLabWall(ctx, benchY = ARCH_BENCH_Y) {
  const g = ctx.createLinearGradient(0, -240, 0, benchY)
  g.addColorStop(0, '#EDF4FA')
  g.addColorStop(1, '#F8FBFD')
  ctx.save()
  ctx.fillStyle = g
  ctx.fillRect(-360, -240, 720, benchY + 240)
  ctx.strokeStyle = 'rgba(180,200,214,0.18)'
  ctx.lineWidth = 1
  for (let x = -300; x <= 300; x += 120) {
    ctx.beginPath()
    ctx.moveTo(x, -240)
    ctx.lineTo(x, benchY)
    ctx.stroke()
  }
  ctx.restore()
}

function drawWoodBench(ctx, benchY = ARCH_BENCH_Y) {
  ctx.save()
  const tg = ctx.createLinearGradient(0, benchY, 0, benchY + 10)
  tg.addColorStop(0, '#E6C591')
  tg.addColorStop(0.5, '#D2A870')
  tg.addColorStop(1, '#B98B52')
  ctx.fillStyle = tg
  ctx.fillRect(-360, benchY, 720, 10)
  ctx.fillStyle = 'rgba(255,255,255,0.32)'
  ctx.fillRect(-360, benchY, 720, 1.8)
  const fg = ctx.createLinearGradient(0, benchY + 10, 0, 240)
  fg.addColorStop(0, '#AD7F49')
  fg.addColorStop(0.5, '#9A6D3A')
  fg.addColorStop(1, '#805A2B')
  ctx.fillStyle = fg
  ctx.fillRect(-360, benchY + 10, 720, 240 - benchY - 10)
  ctx.strokeStyle = 'rgba(80,50,18,0.16)'
  ctx.lineWidth = 1
  for (let i = 0; i < 3; i += 1) {
    const y = benchY + 22 + i * 16
    ctx.beginPath()
    ctx.moveTo(-360, y)
    ctx.bezierCurveTo(-120, y + 2, 120, y - 2, 360, y + 1)
    ctx.stroke()
  }
  ctx.restore()
}

function softShadow(ctx, cx, cy, rx, ry, a = 0.16) {
  ctx.save()
  ctx.fillStyle = `rgba(50,66,80,${a})`
  ctx.beginPath()
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

/* ---------------- 顶部读数卡 / 装配提示条 / 虚线框（与伯努利台同源版式） ---------------- */
export function drawReadCards(ctx, cards, compact = false) {
  const w = compact ? 150 : 163
  const gap = compact ? 8 : 9
  const h = ARCH_READ_CARD.h
  const y = ARCH_READ_CARD.y
  const x0 = compact ? -288 : -(w * 4 + gap * 3) / 2
  cards.forEach((c, i) => {
    const x = x0 + i * (w + gap)
    const lit = !!c.lit
    card(ctx, x, y, w, h, { r: 11, fill: 'rgba(255,255,255,0.97)', stroke: lit ? '#C8D6E5' : '#E3EAF2', lw: 1.3 })
    txt(ctx, c.label, x + w / 2, y + 13.5, { color: '#78909C', fs: 8.8, weight: 800, align: 'center' })
    txt(ctx, c.value, x + w / 2, y + 32.5, {
      color: c.active ? c.color : '#B0BEC5', fs: compact ? 15 : 17, weight: 900, align: 'center', font: MONO,
    })
    txt(ctx, c.sub || '', x + w / 2, y + 48, { color: '#90A4AE', fs: 7.2, weight: 700, align: 'center' })
  })
}

export function drawBuildBanner(ctx, title, sub, compact = false) {
  const bx0 = compact ? -288 : -344
  const bw = compact ? 632 : 688
  card(ctx, bx0, -230, bw, 54, { r: 12 })
  txt(ctx, title, bx0 + 16, -210, { color: '#263238', fs: 14.6, weight: 800 })
  if (sub) txt(ctx, sub, bx0 + 16, -191, { color: '#E65100', fs: 10.6, weight: 700 })
}

export function drawNextGhost(ctx, box, clock, idx = 0) {
  ctx.save()
  const pulse = 0.55 + 0.45 * Math.sin(clock * 4 + idx)
  ctx.setLineDash([8, 5])
  ctx.lineDashOffset = -clock * 16
  rr(ctx, box.x, box.y, box.w, box.h, 10)
  ctx.fillStyle = `rgba(255,152,0,${0.07 + 0.06 * pulse})`
  ctx.fill()
  ctx.strokeStyle = `rgba(230,81,0,${0.6 + 0.35 * pulse})`
  ctx.lineWidth = 2.4
  ctx.stroke()
  ctx.setLineDash([])
  ctx.font = `800 12px ${FONT}`
  const tw = Math.max(64, ctx.measureText(box.txt).width + 20)
  const tx = box.x + box.w / 2 - tw / 2
  const ty = box.y + box.h / 2 - 11
  rr(ctx, tx, ty, tw, 22, 11)
  ctx.fillStyle = 'rgba(255,243,224,0.96)'
  ctx.fill()
  ctx.strokeStyle = '#FB8C00'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.fillStyle = '#E65100'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(box.txt, box.x + box.w / 2, box.y + box.h / 2 + 0.5)
  ctx.restore()
}

/* ================================================================== */
/* 器材画法                                                             */
/* ================================================================== */
function drawStand(ctx) {
  const s = ARCH_STAND
  // 底座阴影
  softShadow(ctx, (s.baseX0 + s.baseX1) / 2, ARCH_BENCH_Y + 1, (s.baseX1 - s.baseX0) / 2 + 4, 4, 0.2)
  // 底座
  const gb = ctx.createLinearGradient(0, s.baseY0, 0, s.baseY1)
  gb.addColorStop(0, '#4a5a68')
  gb.addColorStop(0.5, '#33424f')
  gb.addColorStop(1, '#1d2a35')
  rr(ctx, s.baseX0, s.baseY0, s.baseX1 - s.baseX0, s.baseY1 - s.baseY0, 4)
  ctx.fillStyle = gb
  ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,0.22)'
  ctx.fillRect(s.baseX0 + 4, s.baseY0 + 1.4, s.baseX1 - s.baseX0 - 8, 1.4)
  // 立杆
  const gr = ctx.createLinearGradient(s.rodX, 0, s.rodX + s.rodW, 0)
  gr.addColorStop(0, '#6c7d8c')
  gr.addColorStop(0.35, '#e3e9ee')
  gr.addColorStop(0.65, '#aebbc6')
  gr.addColorStop(1, '#61717f')
  rr(ctx, s.rodX, s.rodTop, s.rodW, s.baseY0 - s.rodTop, 2.5)
  ctx.fillStyle = gr
  ctx.fill()
  ctx.strokeStyle = METAL_EDGE
  ctx.lineWidth = 1
  ctx.stroke()
  // 横杆
  const gh = ctx.createLinearGradient(0, s.barY, 0, s.barY + s.barH)
  gh.addColorStop(0, '#e8eef2')
  gh.addColorStop(0.45, '#c0ccd6')
  gh.addColorStop(1, '#7d8d9b')
  rr(ctx, s.rodX - 2, s.barY, s.barX1 - s.rodX + 2, s.barH, 3.5)
  ctx.fillStyle = gh
  ctx.fill()
  ctx.strokeStyle = METAL_EDGE
  ctx.lineWidth = 1
  ctx.stroke()
  // 十字夹（横杆与立杆连接处）
  rr(ctx, s.rodX - 7, s.barY - 6, s.rodW + 14, s.barH + 12, 4)
  const gc = ctx.createLinearGradient(s.rodX - 7, 0, s.rodX + s.rodW + 7, 0)
  gc.addColorStop(0, '#5a6b79')
  gc.addColorStop(0.4, '#9fb0bd')
  gc.addColorStop(1, '#4a5a68')
  ctx.fillStyle = gc
  ctx.fill()
  ctx.strokeStyle = '#2f3d49'
  ctx.lineWidth = 1
  ctx.stroke()
  // 紧固旋钮
  ctx.beginPath()
  ctx.arc(s.rodX - 12, s.barY + s.barH / 2, 4.2, 0, Math.PI * 2)
  ctx.fillStyle = '#37474f'
  ctx.fill()
  ctx.strokeStyle = '#1c262e'
  ctx.lineWidth = 1
  ctx.stroke()
}

/* 溢水杯：后层玻璃 + 液体 + 溢水口（block 若浸在液体里，先画后层、再画物块、最后画前层） */
export function cupWaterY(full = true) {
  return full ? ARCH_CUP.waterY : ARCH_CUP.waterYLess
}

function drawCupBack(ctx, liq, full) {
  const c = ARCH_CUP
  const w = c.x1 - c.x0
  const h = c.botY - c.topY
  softShadow(ctx, c.cx, ARCH_BENCH_Y + 1, w / 2 + 4, 4, 0.16)
  // 玻璃杯身（后层）
  rr(ctx, c.x0, c.topY, w, h, 6)
  const gb = ctx.createLinearGradient(c.x0, 0, c.x1, 0)
  gb.addColorStop(0, 'rgba(206,228,242,0.6)')
  gb.addColorStop(0.45, 'rgba(240,248,252,0.42)')
  gb.addColorStop(1, 'rgba(194,222,238,0.6)')
  ctx.fillStyle = gb
  ctx.fill()
  // 液体
  const wy = cupWaterY(full)
  const ix0 = c.x0 + c.wall
  const ix1 = c.x1 - c.wall
  const iy1 = c.botY - c.wall
  const gw = ctx.createLinearGradient(0, wy, 0, iy1)
  gw.addColorStop(0, liq.tint)
  gw.addColorStop(0.5, liq.deep)
  gw.addColorStop(1, liq.deep)
  ctx.save()
  rr(ctx, c.x0 + 1.2, c.topY + 1.2, w - 2.4, h - 2.4, 5)
  ctx.clip()
  ctx.fillStyle = gw
  ctx.fillRect(ix0, wy, ix1 - ix0, iy1 - wy)
  // 液面椭圆 + 高光
  ctx.fillStyle = 'rgba(240,250,255,0.82)'
  ctx.beginPath()
  ctx.ellipse(c.cx, wy, (ix1 - ix0) / 2, 3, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.ellipse(c.cx, wy, (ix1 - ix0) / 2 - 1, 2.3, 0, Math.PI * 1.05, Math.PI * 1.95)
  ctx.stroke()
  ctx.restore()
  // 溢水口（玻璃小槽：从右壁开口向外伸，略向下倾）
  const sy = full ? c.waterY : c.waterYLess - 2
  ctx.beginPath()
  ctx.moveTo(c.x1 - 2, sy - 4)
  ctx.lineTo(c.spoutLipX, c.spoutLipY - 9)
  ctx.lineTo(c.spoutLipX, c.spoutLipY)
  ctx.lineTo(c.x1 - 2, sy + 10)
  ctx.closePath()
  ctx.fillStyle = 'rgba(226,242,251,0.72)'
  ctx.fill()
  ctx.strokeStyle = GLASS_EDGE
  ctx.lineWidth = 1.3
  ctx.stroke()
  // 溢水口里的液体（装满时与水面齐平）
  if (full) {
    ctx.beginPath()
    ctx.moveTo(c.x1 - 3, c.waterY + 1)
    ctx.lineTo(c.spoutLipX, c.spoutLipY - 2)
    ctx.lineTo(c.spoutLipX, c.spoutLipY)
    ctx.lineTo(c.x1 - 3, c.waterY + 9)
    ctx.closePath()
    ctx.fillStyle = liq.deep
    ctx.fill()
  }
}

function drawCupFront(ctx, liq, full) {
  const c = ARCH_CUP
  const w = c.x1 - c.x0
  const h = c.botY - c.topY
  const wy = cupWaterY(full)
  // 前层水色（压在浸没的物块上，让它“在水里”）
  if (full || wy < c.botY - 8) {
    ctx.save()
    rr(ctx, c.x0 + 1.2, c.topY + 1.2, w - 2.4, h - 2.4, 5)
    ctx.clip()
    ctx.fillStyle = liq.tint
    ctx.globalAlpha = 0.34
    ctx.fillRect(c.x0 + c.wall, wy, c.x1 - c.x0 - 2 * c.wall, c.botY - c.wall - wy)
    ctx.restore()
    // 液面线（前缘）
    ctx.strokeStyle = 'rgba(255,255,255,0.95)'
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.ellipse(c.cx, wy, w / 2 - c.wall, 3, 0, 0, Math.PI)
    ctx.stroke()
  }
  // 玻璃“U”形厚壁
  const d = c.wall / 2
  ctx.save()
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(c.x0 + d, c.topY)
  ctx.lineTo(c.x0 + d, c.botY - 7)
  ctx.quadraticCurveTo(c.x0 + d, c.botY - d, c.x0 + 7, c.botY - d)
  ctx.lineTo(c.x1 - 7, c.botY - d)
  ctx.quadraticCurveTo(c.x1 - d, c.botY - d, c.x1 - d, c.botY - 7)
  ctx.lineTo(c.x1 - d, c.topY)
  ctx.strokeStyle = 'rgba(214,234,246,0.85)'
  ctx.lineWidth = c.wall
  ctx.stroke()
  ctx.strokeStyle = GLASS_EDGE
  ctx.lineWidth = 1.15
  ctx.stroke()
  // 杯口（椭圆口沿）
  ctx.beginPath()
  ctx.ellipse(c.cx, c.topY, w / 2 - 0.5, 4.4, 0, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(235,246,252,0.55)'
  ctx.fill()
  ctx.strokeStyle = GLASS_EDGE
  ctx.lineWidth = 1.2
  ctx.stroke()
  // 前壁高光
  ctx.fillStyle = 'rgba(255,255,255,0.42)'
  rr(ctx, c.x0 + 7, c.topY + 10, 3.6, h - 28, 1.8)
  ctx.fill()
  rr(ctx, c.x1 - 11, c.topY + 16, 2.2, h - 44, 1.1)
  ctx.fillStyle = 'rgba(255,255,255,0.26)'
  ctx.fill()
  ctx.restore()
}

function drawBucket(ctx, cx, rimY, waterCm3, liq) {
  const B = ARCH_BUCKET
  const h = B.h
  const topH = B.topHalfW
  const botH = B.halfW - 0.5
  // 提梁（铁丝提手，顶点在 rimY − handleH）
  ctx.save()
  ctx.lineCap = 'round'
  ctx.strokeStyle = '#6d7c89'
  ctx.lineWidth = 2.6
  ctx.beginPath()
  ctx.moveTo(cx - topH + 3, rimY)
  ctx.quadraticCurveTo(cx, rimY - B.handleH * 2, cx + topH - 3, rimY)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(240,246,250,0.85)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(cx - topH + 5, rimY - 1.6)
  ctx.quadraticCurveTo(cx, rimY - B.handleH * 2 + 0.8, cx + topH - 5, rimY - 1.6)
  ctx.stroke()
  // 提梁两侧连接耳
  ctx.fillStyle = '#5d6d7a'
  ctx.beginPath(); ctx.arc(cx - topH + 2.4, rimY, 2.4, 0, Math.PI * 2); ctx.fill()
  ctx.beginPath(); ctx.arc(cx + topH - 2.4, rimY, 2.4, 0, Math.PI * 2); ctx.fill()
  ctx.restore()
  // 桶身（上宽下窄的梯形）
  const body = () => {
    ctx.beginPath()
    ctx.moveTo(cx - topH, rimY)
    ctx.lineTo(cx - botH, rimY + h - 6)
    ctx.quadraticCurveTo(cx - botH, rimY + h, cx - botH + 6, rimY + h)
    ctx.lineTo(cx + botH - 6, rimY + h)
    ctx.quadraticCurveTo(cx + botH, rimY + h, cx + botH, rimY + h - 6)
    ctx.lineTo(cx + topH, rimY)
    ctx.closePath()
  }
  ctx.save()
  body()
  const g = ctx.createLinearGradient(cx - topH, 0, cx + topH, 0)
  g.addColorStop(0, '#b9c6d0')
  g.addColorStop(0.22, '#eef2f5')
  g.addColorStop(0.5, '#ffffff')
  g.addColorStop(0.78, '#d5dee5')
  g.addColorStop(1, '#9fadb9')
  ctx.fillStyle = g
  ctx.shadowColor = 'rgba(50,66,80,0.2)'
  ctx.shadowBlur = 4
  ctx.shadowOffsetX = 1.5
  ctx.shadowOffsetY = 2
  ctx.fill()
  ctx.restore()
  // 桶内水
  if (waterCm3 > 0.5) {
    const innerH = h - 9
    const fillH = Math.min(innerH - 2, (waterCm3 / BUCKET_INNER_CM2) * ARCH_PPC)
    const surfY = rimY + h - 5 - fillH
    ctx.save()
    body()
    ctx.clip()
    const gw = ctx.createLinearGradient(0, surfY, 0, rimY + h)
    gw.addColorStop(0, liq.tint)
    gw.addColorStop(1, liq.deep)
    ctx.fillStyle = gw
    ctx.fillRect(cx - topH, surfY, topH * 2, h)
    ctx.fillStyle = 'rgba(244,252,255,0.85)'
    ctx.beginPath()
    ctx.ellipse(cx, surfY, topH - 4.2, 2.6, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }
  // 桶口（深色内腔 + 口沿）
  ctx.beginPath()
  ctx.ellipse(cx, rimY, topH, 4.6, 0, 0, Math.PI * 2)
  ctx.fillStyle = waterCm3 > 0.5 ? 'rgba(150,190,214,0.55)' : '#5d6b78'
  ctx.fill()
  ctx.strokeStyle = '#4f6070'
  ctx.lineWidth = 1.6
  ctx.stroke()
  ctx.beginPath()
  ctx.ellipse(cx, rimY + 0.8, topH - 1.6, 3.6, 0, 0.1 * Math.PI, 0.9 * Math.PI)
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'
  ctx.lineWidth = 1
  ctx.stroke()
  // 桶身轮廓 + 高光
  body()
  ctx.strokeStyle = 'rgba(86,106,122,0.85)'
  ctx.lineWidth = 1.25
  ctx.stroke()
  ctx.fillStyle = 'rgba(255,255,255,0.6)'
  rr(ctx, cx - topH * 0.55, rimY + 6, 3, h - 16, 1.5)
  ctx.fill()
}

function drawBlock(ctx, cx, topY, blockId) {
  const b = blockOf(blockId)
  const { w, h, topRy } = blockDimsPx(blockId)
  const left = cx - w / 2
  const right = cx + w / 2
  const botY = topY + h
  const ry = topRy
  // 顶部小吊环
  ctx.save()
  ctx.strokeStyle = '#6f7f8d'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(cx, topY - 3.4, 3.4, 0, Math.PI * 2)
  ctx.stroke()
  ctx.restore()
  // 底部椭圆（圆柱底面）
  ctx.beginPath()
  ctx.ellipse(cx, botY - ry, w / 2, ry, 0, 0, Math.PI * 2)
  ctx.fillStyle = b.dark
  ctx.fill()
  // 柱身
  const g = ctx.createLinearGradient(left, 0, right, 0)
  g.addColorStop(0, b.dark)
  g.addColorStop(0.28, b.color)
  g.addColorStop(0.5, '#eef2f5')
  g.addColorStop(0.72, b.color)
  g.addColorStop(1, b.dark)
  ctx.fillStyle = g
  ctx.fillRect(left, topY + ry, w, h - 2 * ry)
  // 底部半椭圆接缝重画（去掉柱身矩形盖住的下半部分）
  ctx.save()
  ctx.beginPath()
  ctx.rect(left - 1, topY + ry, w + 2, h - ry)
  ctx.clip()
  ctx.beginPath()
  ctx.ellipse(cx, botY - ry, w / 2, ry, 0, 0, Math.PI)
  ctx.strokeStyle = 'rgba(60,74,88,0.55)'
  ctx.lineWidth = 1.1
  ctx.stroke()
  ctx.restore()
  // 左右轮廓
  ctx.strokeStyle = 'rgba(60,74,88,0.72)'
  ctx.lineWidth = 1.15
  ctx.beginPath()
  ctx.moveTo(left, topY + ry)
  ctx.lineTo(left, botY - ry)
  ctx.moveTo(right, topY + ry)
  ctx.lineTo(right, botY - ry)
  ctx.stroke()
  // 顶面椭圆
  ctx.beginPath()
  ctx.ellipse(cx, topY + ry, w / 2, ry, 0, 0, Math.PI * 2)
  const gt = ctx.createLinearGradient(left, 0, right, 0)
  gt.addColorStop(0, '#cdd6de')
  gt.addColorStop(0.5, '#f4f7f9')
  gt.addColorStop(1, '#b4c0cb')
  ctx.fillStyle = gt
  ctx.fill()
  ctx.strokeStyle = 'rgba(84,100,114,0.85)'
  ctx.lineWidth = 1.1
  ctx.stroke()
  // 柱身高光
  ctx.fillStyle = 'rgba(255,255,255,0.55)'
  rr(ctx, cx - w * 0.3, topY + ry + 2, Math.max(1.8, w * 0.1), h - 2 * ry - 4, 1.5)
  ctx.fill()
}

/* 条形弹簧测力计：read = 示数（N，0..5） */
function drawDynamometer(ctx, read, showRead) {
  const D = ARCH_DYN
  const x = D.x
  const half = D.w / 2
  // 顶部圆环（挂横杆）
  ctx.save()
  ctx.strokeStyle = '#6f7f8d'
  ctx.lineWidth = 2.4
  ctx.beginPath()
  ctx.arc(x, D.topY - 7.5, 5.6, 0, Math.PI * 2)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(255,255,255,0.6)'
  ctx.lineWidth = 0.8
  ctx.beginPath()
  ctx.arc(x, D.topY - 7.5, 4.2, Math.PI * 1.05, Math.PI * 1.6)
  ctx.stroke()
  ctx.restore()
  // 外壳
  rr(ctx, x - half, D.topY, D.w, D.h, 6)
  const gc = ctx.createLinearGradient(x - half, 0, x + half, 0)
  gc.addColorStop(0, '#dfe7ee')
  gc.addColorStop(0.25, '#f8fafc')
  gc.addColorStop(0.7, '#e7edf2')
  gc.addColorStop(1, '#c4d0da')
  ctx.fillStyle = gc
  ctx.fill()
  ctx.strokeStyle = '#5b7183'
  ctx.lineWidth = 1.5
  ctx.stroke()
  // 顶盖 / 底盖色带
  ctx.save()
  rr(ctx, x - half, D.topY, D.w, D.h, 6)
  ctx.clip()
  ctx.fillStyle = '#b9c7d2'
  ctx.fillRect(x - half, D.topY, D.w, 5)
  ctx.fillStyle = '#a9b8c4'
  ctx.fillRect(x - half, D.topY + D.h - 7, D.w, 7)
  ctx.restore()
  // 刻度窗
  const px0 = x - half + 4
  const pw = D.w - 8
  rr(ctx, px0, D.scaleTop - 5, pw, D.scaleBot - D.scaleTop + 10, 3)
  ctx.fillStyle = '#fffdf3'
  ctx.fill()
  ctx.strokeStyle = '#b8b09a'
  ctx.lineWidth = 0.9
  ctx.stroke()
  // 刻度：0.2 N 一小格，1 N 一大格
  const sy = (v) => D.scaleTop + (v / D.maxN) * (D.scaleBot - D.scaleTop)
  ctx.save()
  ctx.strokeStyle = '#37474f'
  ctx.fillStyle = '#263238'
  ctx.textBaseline = 'middle'
  for (let i = 0; i <= D.maxN * 5; i += 1) {
    const v = i * 0.2
    const yy = sy(v)
    const major = i % 5 === 0
    ctx.lineWidth = major ? 1.2 : 0.8
    ctx.beginPath()
    ctx.moveTo(px0 + pw - 1, yy)
    ctx.lineTo(px0 + pw - (major ? 8.5 : 4.5), yy)
    ctx.stroke()
    if (major) {
      ctx.font = `800 6.6px ${MONO}`
      ctx.textAlign = 'left'
      ctx.fillText(String(i / 5), px0 + 2.6, yy + 0.2)
    }
  }
  ctx.font = `800 6.4px ${MONO}`
  ctx.textAlign = 'center'
  ctx.fillStyle = '#607d8b'
  ctx.fillText('N', x + 2, D.scaleTop - 1.2)
  ctx.restore()
  // 指针（红色横线 + 右侧三角）
  const py = sy(Math.max(0, Math.min(D.maxN, read)))
  ctx.save()
  ctx.strokeStyle = C_RED
  ctx.lineWidth = 1.9
  ctx.beginPath()
  ctx.moveTo(px0 + 1, py)
  ctx.lineTo(px0 + pw - 0.5, py)
  ctx.stroke()
  ctx.fillStyle = C_RED
  ctx.beginPath()
  ctx.moveTo(x + half - 0.5, py)
  ctx.lineTo(x + half - 5.5, py - 3.2)
  ctx.lineTo(x + half - 5.5, py + 3.2)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
  // 下端细杆 + 挂钩
  ctx.fillStyle = '#8e9ca8'
  ctx.fillRect(x - 2.4, D.topY + D.h, 4.8, 11)
  ctx.strokeStyle = '#5f7181'
  ctx.lineWidth = 2.2
  ctx.beginPath()
  ctx.arc(x, ARCH_HOOK_Y - 4.6, 4.6, Math.PI * 0.86, Math.PI * 0.14, true)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'
  ctx.lineWidth = 0.8
  ctx.beginPath()
  ctx.arc(x, ARCH_HOOK_Y - 4.6, 3.4, Math.PI * 0.95, Math.PI * 0.3, true)
  ctx.stroke()
  // 数字读数牌（挂在测力计右上方）
  if (showRead) {
    const act = Math.abs(read) > 1e-6
    rr(ctx, x + half + 4, D.topY + 18, 54, 22, 6)
    ctx.fillStyle = act ? '#10261c' : '#eef2f5'
    ctx.fill()
    ctx.strokeStyle = act ? '#2e7d32' : '#b0bec5'
    ctx.lineWidth = 1.2
    ctx.stroke()
    txt(ctx, formatN(read), x + half + 31, D.topY + 30, {
      color: act ? '#7cffb2' : '#78909c', fs: 10.4, weight: 900, align: 'center', font: MONO,
    })
  }
}

/* 从溢水口尖端流进小桶的水流（pourK：0..1 进度；bucketSurfY：小桶内水面 y） */
function drawPourStream(ctx, liq, pourK, bucketSurfY, t = 0) {
  if (pourK <= 0.01) return
  const x0 = ARCH_CUP.spoutLipX
  const y0 = ARCH_CUP.spoutLipY + 1
  const x1 = ARCH_BUCKET.homeX - 4
  const y1 = bucketSurfY
  ctx.save()
  ctx.lineCap = 'round'
  ctx.strokeStyle = liq.deep
  ctx.globalAlpha = 0.62
  ctx.lineWidth = 3.2
  ctx.beginPath()
  ctx.moveTo(x0, y0)
  ctx.quadraticCurveTo(x0 + 4, y0 + (y1 - y0) * 0.55, x1, y1)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'
  ctx.globalAlpha = 0.75
  ctx.lineWidth = 1.1
  ctx.beginPath()
  ctx.moveTo(x0 + 0.6, y0)
  ctx.quadraticCurveTo(x0 + 4.6, y0 + (y1 - y0) * 0.55, x1 + 0.4, y1)
  ctx.stroke()
  // 飞溅的小水珠（时间驱动）
  ctx.fillStyle = liq.deep
  for (let i = 0; i < 5; i += 1) {
    const ph = ((t * 1.8 + i * 0.37) % 1)
    const u = ph
    const dx = x0 + (x1 - x0) * u + (i % 2 === 0 ? 1 : -1) * (2 + 5 * u)
    const dy = y0 + (y1 - y0) * (u * u * 0.9 + 0.1 * u)
    ctx.globalAlpha = 0.7 * (1 - ph)
    ctx.beginPath()
    ctx.arc(dx, dy, 1.5, 0, Math.PI * 2)
    ctx.fill()
  }
  // 落点波纹
  ctx.globalAlpha = 0.55
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = 1.1
  ctx.beginPath()
  ctx.ellipse(x1, y1 + 1, 7 + 3 * Math.sin(t * 6 + 1), 2.2, 0, 0, Math.PI * 2)
  ctx.stroke()
  ctx.restore()
}

/* ================================================================== */
/* 主绘制：drawArchScene                                               */
/* ================================================================== */
/**
 * v: {
 *   liquidId, blockId, full,
 *   parts: { stand, dyn, cup, bucket, block }（默认全装）
 *   blockAt: 'hook'（挂在钩上、在杯口上方空气中）| 'water'（浸在溢水杯里）| 'bench'（放在台面左侧）
 *   immersion: 0..1（blockAt = 'water' 时的浸入比例）
 *   depthExtra: 浸没后继续下沉的额外位移 px（默认 0）
 *   bucketAt: 'bench' | 'hook'
 *   bucketWaterCm3: 小桶里的水（cm³）
 *   readN: 测力计示数（null → 指针 0，不显示读数牌）
 *   showRead: 是否显示数字读数牌
 *   pourK: 是否在溢水（0..1）
 *   t, showLabels, showFoot（showFoot 不使用，保留接口一致）
 * }
 * o: { labels: {read, cup, bucket, block} 自定义药丸文本 }
 */
export function drawArchScene(ctx, v, o = {}) {
  const {
    liquidId = 'water', blockId = 'alu100', full = true, cupLevel = null,
    parts = { stand: true, dyn: true, cup: true, bucket: true, block: true },
    bucketWaterCm3 = 0,
    readN = null, showRead = false, pourK = 0, t = 0,
    showLabels = true,
  } = v
  const liq = liquidOf(liquidId)
  const lvFull = cupLevel == null ? full : cupLevel === 'full'
  const labels = o.labels || {}
  const blk = parts.block ? blkPlace(v) : null
  const bkt = parts.bucket ? bktPlace(v) : null
  const inWater = !!blk && blk.mode === 'water'
  const bucketEarly = !!bkt && bkt.rimY >= ARCH_BUCKET.rimY - 0.5

  drawLabWall(ctx)
  drawWoodBench(ctx)

  if (parts.stand) drawStand(ctx)
  if (parts.cup) drawCupBack(ctx, liq, lvFull)
  if (bkt && bucketEarly) drawBucket(ctx, bkt.cx, bkt.rimY, bucketWaterCm3, liq)

  /* 细线（从挂钩到物块吊环） */
  if (blk && blk.hang) {
    ctx.save()
    ctx.strokeStyle = '#607d8b'
    ctx.lineWidth = 1.1
    ctx.beginPath()
    ctx.moveTo(ARCH_DYN.x, ARCH_HOOK_Y - 1)
    ctx.lineTo(blk.cx, blk.topY - 6.6)
    ctx.stroke()
    ctx.restore()
  }

  /* 测力计 */
  if (parts.dyn) drawDynamometer(ctx, readN == null ? 0 : readN, showRead && readN != null)

  /* 小桶（挂在钩上 / 吊起途中） */
  if (bkt && !bucketEarly) drawBucket(ctx, bkt.cx, bkt.rimY, bucketWaterCm3, liq)

  /* 物块（台面 / 挂在钩上 / 在空中移动） */
  if (blk && !inWater) {
    if (blk.mode === 'bench' && !blk.free) {
      softShadow(ctx, blk.cx, ARCH_BENCH_Y + 0.5, 16, 3.4, 0.2)
    }
    drawBlock(ctx, blk.cx, blk.topY, blockId)
  }

  /* 浸在水里的物块：先物块、再盖前层水色与玻璃 */
  if (blk && inWater) drawBlock(ctx, blk.cx, blk.topY, blockId)
  if (parts.cup) drawCupFront(ctx, liq, lvFull)

  /* 溢水水流 */
  if (pourK > 0 && parts.cup && bkt && bucketEarly) {
    drawPourStream(ctx, liq, pourK, bucketSurfY('bench', bucketWaterCm3), t)
  }

  /* 标注 */
  if (showLabels) {
    if (labels.read) {
      tagC(ctx, ARCH_DYN.x + 40, ARCH_DYN.scaleBot + 10, labels.read, {
        bg: 'rgba(255,255,255,0.97)', stroke: '#BFD3E0', color: '#0D4B6E', fs: 9, h: 19, padX: 8,
      })
    }
    if (parts.cup && labels.cup) {
      tagC(ctx, ARCH_CUP.cx - 6, ARCH_CUP.topY - 15, labels.cup, {
        bg: 'rgba(255,255,255,0.95)', stroke: '#BFD3E0', color: '#0D4B6E', fs: 8.6, h: 18, padX: 8,
      })
    }
    if (bkt && bucketEarly && labels.bucket) {
      tagC(ctx, ARCH_BUCKET.homeX + 4, ARCH_BUCKET.rimY + ARCH_BUCKET.h + 15, labels.bucket, {
        bg: 'rgba(255,255,255,0.95)', stroke: '#BFD3E0', color: '#0D4B6E', fs: 8.4, h: 17, padX: 7,
      })
    }
    if (blk && labels.block) {
      tagC(ctx, blk.cx - (blk.mode === 'bench' ? 34 : 36), blk.topY + 16, labels.block, {
        bg: 'rgba(255,255,255,0.95)', stroke: '#BFD3E0', color: '#0D4B6E', fs: 8.4, h: 17, padX: 7,
      })
    }
  }
}

/** 物块落位：台面 / 挂钩 / 水中 / 自由坐标（动画途中） */
export function blkPlace(v) {
  const { blockId = 'alu100', blockAt = 'hook', immersion = 1, depthExtra = 0, blockFree = null } = v
  if (blockFree) return { mode: blockAt === 'water' ? 'water' : 'free', free: true, cx: blockFree.cx, topY: blockFree.topY, hang: !!blockFree.hang }
  if (blockAt === 'bench') {
    const { h } = blockDimsPx(blockId)
    return { mode: 'bench', free: false, cx: ARCH_BLOCK_HOME_X, topY: ARCH_BENCH_Y - h, hang: false }
  }
  if (blockAt === 'water') {
    return { mode: 'water', free: false, cx: ARCH_DYN.x, topY: blockTopY({ blockAt: 'water', blockId, immersion, depthExtra }), hang: true }
  }
  return { mode: 'hook', free: false, cx: ARCH_DYN.x, topY: blockTopY({ blockAt: 'hook', blockId }), hang: true }
}

/** 小桶落位：台面（溢水口下方）/ 挂钩 / 自由坐标（动画途中） */
export function bktPlace(v) {
  const { bucketAt = 'bench', bucketFree = null } = v
  if (bucketFree) return { cx: bucketFree.cx, rimY: bucketFree.rimY, free: true }
  if (bucketAt === 'hook') return { cx: ARCH_DYN.x, rimY: ARCH_HOOK_Y + ARCH_BUCKET.handleH, free: false }
  return { cx: ARCH_BUCKET.homeX, rimY: ARCH_BUCKET.rimY, free: false }
}

function clamp01(x) { return Math.max(0, Math.min(1, x)) }

/** 物块顶部 y：挂在钩上（空气中）/ 浸在杯里 */
export function blockTopY({ blockAt, blockId, immersion = 1, depthExtra = 0 }) {
  const { h } = blockDimsPx(blockId)
  if (blockAt === 'water') {
    const im = clamp01(immersion)
    // im = 0：下表面恰好接触液面；im = 1：上表面与液面齐平（完全浸没）
    const top = ARCH_CUP.waterY + depthExtra - h * (1 - im)
    // 浸入不足 100% 时物块上半段自然露出杯口（玻璃杯口是敞开的），不能夹到杯沿以下
    return top
  }
  return ARCH_HOOK_Y + 9 // 挂在钩上：吊环离挂钩 9 px
}

/** 小桶内水面 y（用于水流落点与波纹） */
export function bucketSurfY(bucketAt, waterCm3) {
  const rimY = bucketAt === 'hook' ? ARCH_HOOK_Y + ARCH_BUCKET.handleH : ARCH_BUCKET.rimY
  const h = ARCH_BUCKET.h
  const fillH = Math.min(h - 11, (Math.max(0, waterCm3) / BUCKET_INNER_CM2) * ARCH_PPC)
  return rimY + h - 5 - fillH
}

/* ================================================================== */
/* Tab1 易错辨析三幅小画                                               */
/* ================================================================== */
/** A：溢水杯没装满——水面低于溢水口（红虚线上方空着），先倒进去的水留在杯里 */
export function drawNotFullSketch(ctx, cx, cy, k = 1) {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.scale(k, k)
  // 杯
  rr(ctx, -44, -34, 56, 62, 5)
  ctx.fillStyle = 'rgba(226,242,251,0.7)'
  ctx.fill()
  ctx.strokeStyle = GLASS_EDGE
  ctx.lineWidth = 1.6
  ctx.stroke()
  // 水（低于溢水口 14 px）
  ctx.save()
  rr(ctx, -42, -32, 52, 58, 4)
  ctx.clip()
  ctx.fillStyle = '#9FD0EA'
  ctx.fillRect(-41, -8, 50, 34)
  ctx.fillStyle = 'rgba(240,250,255,0.85)'
  ctx.beginPath()
  ctx.ellipse(-16, -8, 25, 3, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  // 溢水口
  ctx.beginPath()
  ctx.moveTo(12, -30)
  ctx.lineTo(30, -22)
  ctx.lineTo(30, -15)
  ctx.lineTo(12, -19)
  ctx.strokeStyle = GLASS_EDGE
  ctx.lineWidth = 1.5
  ctx.stroke()
  // 液面到位虚线（应到的位置）
  ctx.setLineDash([4, 3])
  ctx.strokeStyle = '#C62828'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(-42, -22)
  ctx.lineTo(26, -22)
  ctx.stroke()
  ctx.setLineDash([])
  ctx.fillStyle = '#C62828'
  ctx.font = `800 9.5px ${FONT}`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText('空 40 cm³', 34, -26)
  txt(ctx, '没装满', -16, -62, { color: '#B71C1C', fs: 11.5, weight: 900, align: 'center' })
  ctx.restore()
}

/** B：桶壁沾水——把水倒掉后桶壁还挂着水珠，再测 G桶 会偏大 */
export function drawWetBucketSketch(ctx, cx, cy, k = 1) {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.scale(k, k)
  // 提梁
  ctx.strokeStyle = '#6d7c89'
  ctx.lineWidth = 2.2
  ctx.beginPath()
  ctx.moveTo(-20, -22)
  ctx.quadraticCurveTo(0, -48, 20, -22)
  ctx.stroke()
  // 桶身
  ctx.beginPath()
  ctx.moveTo(-21, -22)
  ctx.lineTo(-17, 26)
  ctx.quadraticCurveTo(-17, 30, -13, 30)
  ctx.lineTo(13, 30)
  ctx.quadraticCurveTo(17, 30, 17, 26)
  ctx.lineTo(21, -22)
  ctx.closePath()
  const g = ctx.createLinearGradient(-21, 0, 21, 0)
  g.addColorStop(0, '#b9c6d0')
  g.addColorStop(0.45, '#ffffff')
  g.addColorStop(1, '#a8b6c2')
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = 'rgba(86,106,122,0.9)'
  ctx.lineWidth = 1.4
  ctx.stroke()
  // 桶口
  ctx.beginPath()
  ctx.ellipse(0, -22, 21, 4.4, 0, 0, Math.PI * 2)
  ctx.fillStyle = '#5d6b78'
  ctx.fill()
  // 挂着的水珠
  ctx.fillStyle = '#4fa3d8'
  const drops = [[-12, -6, 2.2], [-2, 2, 2.6], [9, -2, 2], [-7, 12, 2.4], [5, 15, 2], [-14, 9, 1.8], [13, 8, 1.7]]
  drops.forEach(([x, y, r]) => {
    ctx.beginPath()
    ctx.moveTo(x, y - r * 1.6)
    ctx.quadraticCurveTo(x + r, y, x, y + r)
    ctx.quadraticCurveTo(x - r, y, x, y - r * 1.6)
    ctx.fill()
  })
  txt(ctx, '桶壁沾水 → G桶偏大', 0, 46, { color: '#B71C1C', fs: 11, weight: 900, align: 'center' })
  ctx.restore()
}

/** C：物块碰到杯底——测力计示数偏小、F浮 偏大（红叉） */
export function drawTouchSketch(ctx, cx, cy, k = 1) {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.scale(k, k)
  // 杯
  rr(ctx, -36, -30, 60, 56, 5)
  ctx.fillStyle = 'rgba(226,242,251,0.7)'
  ctx.fill()
  ctx.strokeStyle = GLASS_EDGE
  ctx.lineWidth = 1.6
  ctx.stroke()
  ctx.save()
  rr(ctx, -34, -28, 56, 52, 4)
  ctx.clip()
  ctx.fillStyle = '#9FD0EA'
  ctx.fillRect(-34, -12, 56, 36)
  ctx.restore()
  // 物块沉到杯底
  rr(ctx, -14, 4, 22, 20, 3)
  const g = ctx.createLinearGradient(-14, 0, 8, 0)
  g.addColorStop(0, '#8d99a6')
  g.addColorStop(0.5, '#eef2f5')
  g.addColorStop(1, '#8d99a6')
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = 'rgba(60,74,88,0.8)'
  ctx.lineWidth = 1.2
  ctx.stroke()
  // 细线 + 接触点红晕
  ctx.strokeStyle = '#607d8b'
  ctx.lineWidth = 1.1
  ctx.beginPath()
  ctx.moveTo(-3, 4)
  ctx.lineTo(-3, -30)
  ctx.stroke()
  ctx.strokeStyle = '#D32F2F'
  ctx.lineWidth = 2
  ctx.setLineDash([3, 2])
  ctx.beginPath()
  ctx.moveTo(-18, 25)
  ctx.lineTo(12, 25)
  ctx.stroke()
  ctx.setLineDash([])
  // 红叉
  ctx.strokeStyle = '#D32F2F'
  ctx.lineWidth = 3.4
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(24, -34)
  ctx.lineTo(40, -18)
  ctx.moveTo(40, -34)
  ctx.lineTo(24, -18)
  ctx.stroke()
  txt(ctx, '碰底 → F示偏小 → F浮偏大', 0, 46, { color: '#B71C1C', fs: 10.4, weight: 900, align: 'center' })
  ctx.restore()
}

/* 供 Tab1 直接引用的小工具 */
export const ARCH_COLORS = { C_RED, C_BLUE, C_TEAL, C_ORANGE, C_PURPLE }
export function liquidOptions() { return LIQUIDS }