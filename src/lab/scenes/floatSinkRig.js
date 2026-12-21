/**
 * floatSinkRig.js — 物体的浮沉条件 共享写实画法（Tab1 四步演示 + Tab2 NbFloatSinkLab 共用）
 *
 * 力学第 10 项 · 初中力学（八年级下）。画面口径：PPC = 6.0 px/cm；木台面 y = +196。
 * 器材（先查 NB 同类实验再定外形）：
 *   · NB「盐水浮鸡蛋」页（https://wl-dev.nobook.com/console/templates/resource/131_86d00f27d6943493e37005a7d67a24e9）
 *     器材清单：鸡蛋、装有水的烧杯、装有浓盐水的烧杯；结论：鸡蛋在清水中沉底，但可以浮在浓盐水中。
 *   · NB 章节页截图（https://wl.noteach.com.cn/console/junior/8-257-1326）：木桌上一个带刻度玻璃量杯 + 鸡蛋；
 *     NB 同章还有「蜡块在液体中的沉浮」「潜水艇原理」「密度计的使用」。
 *   · 本台统一用 1000 mL 烧杯：外径 10.5 cm（63 px）× 高 14.5 cm（87 px），壁厚 ~0.6 cm（3.5 px），
 *     内径 10.0 cm（内底面积 78.5 cm²），杯身白瓷刻度 100–900 mL，初始液面高 64 px（约 840 mL 位置）。
 *   · 物块（正面尺寸按 mm 折算）：
 *       木块 100 cm³（5×5×4 cm → 30×30 px，ρ 0.6）、蜡块 80 cm³（4×4×5 cm → 24×30 px，ρ 0.9）、
 *       悬浮球 50 cm³（等效 Ø4.5 cm → 27 px，ρ 1.0）、鸡蛋 40 cm³（3.4×4.6 cm 卵形，ρ 1.05）、
 *       铁块 10 cm³（2.17 cm 立方 → 13×13 px，ρ 7.9）、铁皮船 200 cm³（空心船形 7.0×2.3 cm → 42×14 px，平均 ρ 0.5）。
 *
 * 分层：墙面 → 木台 → 烧杯后层玻璃 → 液体主体 → 物块（或玻璃棒/倒盐）→ 前层水色 + 液面线
 *       → 杯身前层玻璃 + 杯口 → 刻度 → 标签 → 受力箭头（画在烧杯右侧空白处）。
 * 注意：本文件自带不透明墙面与木台，调用方必须「先画场景、再画顶栏/读数卡/底栏」。
 */
import { formatN, formatRho, formatPct } from './floatSinkModel'
import { txt, rr, card } from './densityRig'

const FONT = 'system-ui, "PingFang SC", "Microsoft YaHei", sans-serif'
const MONO = 'Consolas, "Courier New", monospace'
const GLASS_EDGE = 'rgba(88,130,156,0.92)'

const C_RED = '#C62828'
const C_BLUE = '#1565C0'
const C_TEAL = '#00695C'
const C_ORANGE = '#E65100'
const C_GREEN = '#2E7D32'
const C_PURPLE = '#6A1B9A'
export const FS_COLORS = { C_RED, C_BLUE, C_TEAL, C_ORANGE, C_GREEN, C_PURPLE }

export const FS_PPC = 6.0
export const FS_BENCH_Y = 196
export const FS_READ_CARD = { y: -232, h: 56 }

/* 烧杯：cx −190，左右壁 x = −221.5 / −158.5；杯口 y = 109，杯底 y = 196（内底 192.5） */
export const FS_BEAKER = {
  cx: -190, topY: 109, botY: 196, halfW: 31.5, wall: 3.5,
  innerBotY: 192.5, areaCm2: 78.5, fillPx: 64, waterY0: 132, rimRy: 4.2,
}

export const FS_OBJ_GEOM = {
  wood: { w: 30, h: 30, kind: 'block', label: '木块', tag: '0.6' },
  wax: { w: 24, h: 30, kind: 'block', label: '蜡块', tag: '0.9' },
  ball: { w: 27, h: 27, kind: 'ball', label: '悬浮球', tag: '1.0' },
  egg: { w: 20, h: 27, kind: 'egg', label: '鸡蛋', tag: '1.05' },
  iron: { w: 13, h: 13, kind: 'block', label: '铁块', tag: '7.9' },
  boat: { w: 42, h: 14, kind: 'boat', label: '铁皮船', tag: '0.5' },
}
export function fsObjGeom(objId) { return FS_OBJ_GEOM[objId] || FS_OBJ_GEOM.wood }

export const FS_BLOCK_HOME = { cx: -70, bottomY: FS_BENCH_Y }
export const FS_STAND_X = -300 // 玻璃棒靠放处

/* ---------------- 装配顺序 / 虚线框 ---------------- */
export const FS_ORDER = ['beaker', 'water', 'block', 'rod']
export const FS_PART_INFO = {
  beaker: { name: '烧杯', tip: '1000 mL 玻璃烧杯（外径 10.5 cm × 高 14.5 cm），放在木台中间偏左' },
  water: { name: '液体', tip: '先倒清水（约 840 mL）；做盐水浮鸡蛋时可换成酒精或盐水，并加盐/加水调密度' },
  block: { name: '物块', tip: '物块托盘：木块 / 蜡块 / 悬浮球 / 鸡蛋 / 铁块 / 铁皮船（空心），用平均密度参与比较' },
  rod: { name: '玻璃棒', tip: '加盐、加水时用来搅拌，让盐全部溶解后再读数' },
}
export const FS_GHOSTS = {
  beaker: { x: -230, y: 100, w: 80, h: 104, txt: '烧杯' },
  water: { x: -226, y: 126, w: 72, h: 72, txt: '液体' },
  block: { x: -110, y: 148, w: 80, h: 52, txt: '物块' },
  rod: { x: -326, y: 62, w: 44, h: 138, txt: '玻璃棒' },
}

/* ---------------- 通用背景（与阿基米德台同源） ---------------- */
function drawLabWall(ctx, benchY = FS_BENCH_Y) {
  const g = ctx.createLinearGradient(0, -240, 0, benchY)
  g.addColorStop(0, '#EDF4FA')
  g.addColorStop(1, '#F8FBFD')
  ctx.save()
  ctx.fillStyle = g
  ctx.fillRect(-560, -240, 1120, benchY + 240)
  ctx.strokeStyle = 'rgba(180,200,214,0.18)'
  ctx.lineWidth = 1
  for (let x = -540; x <= 540; x += 120) {
    ctx.beginPath()
    ctx.moveTo(x, -240)
    ctx.lineTo(x, benchY)
    ctx.stroke()
  }
  ctx.restore()
}

function drawWoodBench(ctx, benchY = FS_BENCH_Y) {
  ctx.save()
  const tg = ctx.createLinearGradient(0, benchY, 0, benchY + 10)
  tg.addColorStop(0, '#E6C591')
  tg.addColorStop(0.5, '#D2A870')
  tg.addColorStop(1, '#B98B52')
  ctx.fillStyle = tg
  ctx.fillRect(-560, benchY, 1120, 10)
  ctx.fillStyle = 'rgba(255,255,255,0.32)'
  ctx.fillRect(-560, benchY, 1120, 1.8)
  const fg = ctx.createLinearGradient(0, benchY + 10, 0, 240)
  fg.addColorStop(0, '#AD7F49')
  fg.addColorStop(0.5, '#9A6D3A')
  fg.addColorStop(1, '#805A2B')
  ctx.fillStyle = fg
  ctx.fillRect(-560, benchY + 10, 1120, 240 - benchY - 10)
  ctx.strokeStyle = 'rgba(80,50,18,0.16)'
  ctx.lineWidth = 1
  for (let i = 0; i < 3; i += 1) {
    const y = benchY + 22 + i * 16
    ctx.beginPath()
    ctx.moveTo(-560, y)
    ctx.bezierCurveTo(-180, y + 2, 180, y - 2, 560, y + 1)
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

/* ---------------- 顶部读数卡 / 装配提示条 / 虚线框 ---------------- */
export function drawReadCards(ctx, cards, compact = false) {
  const w = compact ? 150 : 163
  const gap = compact ? 8 : 9
  const h = FS_READ_CARD.h
  const y = FS_READ_CARD.y
  const x0 = compact ? -288 : -(w * 4 + gap * 3) / 2
  cards.forEach((c, i) => {
    const x = x0 + i * (w + gap)
    const lit = !!c.lit
    card(ctx, x, y, w, h, { r: 11, fill: 'rgba(255,255,255,0.97)', stroke: lit ? '#C8D6E5' : '#E3EAF2', lw: 1.3 })
    txt(ctx, c.label, x + w / 2, y + 13.5, { color: '#78909C', fs: 8.8, weight: 800, align: 'center' })
    txt(ctx, c.value, x + w / 2, y + 32, {
      color: c.active ? c.color : '#B0BEC5', fs: compact ? 14 : 16.5, weight: 900, align: 'center', font: MONO,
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

/* ---------------- 液体配色 / 液面 / 几何 ---------------- */
export function fsLiquidStyle(liqId) {
  if (liqId === 'alcohol') {
    return { name: '酒精', tint: 'rgba(214,228,238,0.55)', deep: 'rgba(196,214,228,0.72)', edge: '#8FA9BC', label: '#546E7A', top: 'rgba(236,246,252,0.86)' }
  }
  if (liqId === 'brine') {
    return { name: '盐水', tint: 'rgba(172,224,224,0.60)', deep: 'rgba(134,203,207,0.78)', edge: '#4FA8A8', label: '#00695C', top: 'rgba(232,250,248,0.86)' }
  }
  return { name: '水', tint: 'rgba(158,212,244,0.58)', deep: 'rgba(108,184,236,0.78)', edge: '#3E97CF', label: '#1565C0', top: 'rgba(232,246,255,0.86)' }
}

/** 液面 y（挤入物块后上升：Δh = V排 ÷ 78.5 cm²，限幅 20 px） */
export function fsLiquidY(displacedCm3 = 0) {
  const rise = Math.max(0, Math.min(20, ((Number(displacedCm3) || 0) / FS_BEAKER.areaCm2) * FS_PPC))
  return FS_BEAKER.waterY0 - rise
}

/** 漂浮/悬浮时的物块底面 y（按物块正面高度 × 浸入比近似） */
export function fsFloatBottomY(objId, submergedFrac, displacedCm3 = 0) {
  const g = fsObjGeom(objId)
  return fsLiquidY(displacedCm3) + g.h * Math.max(0, Math.min(1, submergedFrac))
}
/** 悬浮：停在液体中部 */
export function fsSuspendBottomY(objId, displacedCm3 = 0) {
  const g = fsObjGeom(objId)
  const wy = fsLiquidY(displacedCm3)
  return wy + (FS_BEAKER.innerBotY - wy + g.h) / 2
}
/** 沉底：底面贴烧杯内底 */
export function fsFloorBottomY() { return FS_BEAKER.innerBotY }

/* ---------------- 玻璃烧杯（后层 / 前层） ---------------- */
function drawGlassBack(ctx) {
  const B = FS_BEAKER
  const x0 = B.cx - B.halfW
  const w = B.halfW * 2
  const h = B.botY - B.topY
  softShadow(ctx, B.cx, FS_BENCH_Y + 1.5, B.halfW + 5, 4.5, 0.17)
  rr(ctx, x0, B.topY, w, h, 6)
  const gb = ctx.createLinearGradient(x0, 0, x0 + w, 0)
  gb.addColorStop(0, 'rgba(206,228,242,0.62)')
  gb.addColorStop(0.45, 'rgba(240,248,252,0.42)')
  gb.addColorStop(1, 'rgba(194,222,238,0.62)')
  ctx.fillStyle = gb
  ctx.fill()
  // 杯底加厚玻璃
  rr(ctx, x0 + 3, B.botY - 7, w - 6, 5.4, 2.4)
  ctx.fillStyle = 'rgba(190,220,238,0.55)'
  ctx.fill()
}

function drawLiquidBody(ctx, wy, st) {
  const B = FS_BEAKER
  const ix0 = B.cx - B.halfW + B.wall
  const ix1 = B.cx + B.halfW - B.wall
  const iy1 = B.innerBotY
  const gw = ctx.createLinearGradient(0, wy, 0, iy1)
  gw.addColorStop(0, st.tint)
  gw.addColorStop(0.5, st.deep)
  gw.addColorStop(1, st.deep)
  ctx.save()
  // 内腔裁切（底部圆角）
  rr(ctx, B.cx - B.halfW + B.wall * 0.7, B.topY + 1.2, B.halfW * 2 - B.wall * 1.4, B.botY - B.topY - 2.4, 4.5)
  ctx.clip()
  ctx.fillStyle = gw
  ctx.fillRect(ix0, wy, ix1 - ix0, iy1 - wy + 1)
  // 液面椭圆 + 高光
  ctx.fillStyle = st.top
  ctx.beginPath()
  ctx.ellipse(B.cx, wy, (ix1 - ix0) / 2, 3.1, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.ellipse(B.cx, wy, (ix1 - ix0) / 2 - 1, 2.3, 0, Math.PI * 1.05, Math.PI * 1.95)
  ctx.stroke()
  ctx.restore()
}

function drawLiquidFront(ctx, wy, st) {
  const B = FS_BEAKER
  const ix0 = B.cx - B.halfW + B.wall
  const ix1 = B.cx + B.halfW - B.wall
  ctx.save()
  rr(ctx, B.cx - B.halfW + B.wall * 0.7, B.topY + 1.2, B.halfW * 2 - B.wall * 1.4, B.botY - B.topY - 2.4, 4.5)
  ctx.clip()
  // 前层水色：压在浸没物块上，让它“在水里”
  ctx.fillStyle = st.tint
  ctx.globalAlpha = 0.32
  ctx.fillRect(ix0, wy, ix1 - ix0, B.innerBotY - wy + 1)
  ctx.restore()
  // 液面前缘（细白弧线）
  ctx.strokeStyle = 'rgba(255,255,255,0.95)'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.ellipse(B.cx, wy, (ix1 - ix0) / 2, 3.1, 0, 0, Math.PI)
  ctx.stroke()
}

function drawGlassFront(ctx) {
  const B = FS_BEAKER
  const x0 = B.cx - B.halfW
  const x1 = B.cx + B.halfW
  const w = B.halfW * 2
  const h = B.botY - B.topY
  const d = B.wall / 2
  ctx.save()
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(x0 + d, B.topY)
  ctx.lineTo(x0 + d, B.botY - 7)
  ctx.quadraticCurveTo(x0 + d, B.botY - d, x0 + 7, B.botY - d)
  ctx.lineTo(x1 - 7, B.botY - d)
  ctx.quadraticCurveTo(x1 - d, B.botY - d, x1 - d, B.botY - 7)
  ctx.lineTo(x1 - d, B.topY)
  ctx.strokeStyle = 'rgba(214,234,246,0.85)'
  ctx.lineWidth = B.wall
  ctx.stroke()
  ctx.strokeStyle = GLASS_EDGE
  ctx.lineWidth = 1.15
  ctx.stroke()
  // 杯口椭圆 + 左侧小倒口
  ctx.beginPath()
  ctx.ellipse(B.cx, B.topY, B.halfW - 0.5, B.rimRy, 0, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(235,246,252,0.45)'
  ctx.fill()
  ctx.strokeStyle = GLASS_EDGE
  ctx.lineWidth = 1.2
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(x0 + 0.5, B.topY - 1.5)
  ctx.lineTo(x0 - 5, B.topY - 4.2)
  ctx.lineTo(x0 + 1.5, B.topY + 2.4)
  ctx.closePath()
  ctx.fillStyle = 'rgba(226,242,251,0.8)'
  ctx.fill()
  ctx.strokeStyle = GLASS_EDGE
  ctx.lineWidth = 1
  ctx.stroke()
  // 前壁高光
  ctx.fillStyle = 'rgba(255,255,255,0.42)'
  rr(ctx, x0 + 7, B.topY + 10, 3.4, h - 28, 1.7)
  ctx.fill()
  rr(ctx, x1 - 10.5, B.topY + 16, 2.1, h - 44, 1.05)
  ctx.fillStyle = 'rgba(255,255,255,0.26)'
  ctx.fill()
  ctx.restore()
  void w
}

function drawGraduations(ctx) {
  const B = FS_BEAKER
  const xL = B.cx - B.halfW + B.wall + 0.4
  ctx.save()
  ctx.lineWidth = 1
  for (let ml = 100; ml <= 900; ml += 100) {
    const y = B.innerBotY - (ml / B.areaCm2) * FS_PPC
    const long = ml % 200 === 0
    ctx.strokeStyle = 'rgba(255,255,255,0.78)'
    ctx.beginPath()
    ctx.moveTo(xL, y)
    ctx.lineTo(xL + (long ? 8 : 5), y)
    ctx.stroke()
    if (long) txt(ctx, String(ml), xL + 10, y, { fs: 5.6, weight: 700, color: 'rgba(255,255,255,0.85)' })
  }
  txt(ctx, '1000 mL', B.cx + 3, B.topY + 11, { fs: 6.2, weight: 800, align: 'center', color: 'rgba(70,105,128,0.72)' })
  ctx.restore()
}

/* ---------------- 物块画法 ---------------- */
function drawObjectArt(ctx, objId, cx, bottomY) {
  const g = fsObjGeom(objId)
  const { w, h, kind } = g
  const left = cx - w / 2
  const top = bottomY - h
  const cxm = cx
  const cym = bottomY - h / 2
  if (objId === 'wood' || objId === 'wax' || objId === 'iron') {
    const pal = objId === 'wood'
      ? { a: '#E0B676', b: '#C08F4F', c: '#8E5F2A', edge: 'rgba(90,58,24,0.75)' }
      : objId === 'wax'
        ? { a: '#FFF6D8', b: '#F0E0A6', c: '#D6C27C', edge: 'rgba(132,112,52,0.72)' }
        : { a: '#9AA8B4', b: '#6E7F8D', c: '#46535E', edge: 'rgba(38,50,60,0.85)' }
    const gr = ctx.createLinearGradient(left, top, left + w, bottomY)
    gr.addColorStop(0, pal.a)
    gr.addColorStop(0.5, pal.b)
    gr.addColorStop(1, pal.c)
    rr(ctx, left, top, w, h, 3)
    ctx.fillStyle = gr
    ctx.fill()
    ctx.strokeStyle = pal.edge
    ctx.lineWidth = 1.2
    ctx.stroke()
    // 木纹 / 蜡面高光 / 金属反光
    ctx.save()
    rr(ctx, left + 0.6, top + 0.6, w - 1.2, h - 1.2, 2.6)
    ctx.clip()
    if (objId === 'wood') {
      ctx.strokeStyle = 'rgba(96,60,22,0.34)'
      ctx.lineWidth = 0.9
      for (let i = 1; i <= 3; i += 1) {
        const y = top + (h * i) / 4
        ctx.beginPath()
        ctx.moveTo(left + 1, y)
        ctx.bezierCurveTo(left + w * 0.35, y + 1.6, left + w * 0.65, y - 1.6, left + w - 1, y + 0.4)
        ctx.stroke()
      }
    } else if (objId === 'wax') {
      ctx.fillStyle = 'rgba(255,255,255,0.5)'
      ctx.fillRect(left + 3.4, top + 2.4, 3, h - 8)
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.34)'
      ctx.beginPath()
      ctx.moveTo(left + 2, top + 1)
      ctx.lineTo(left + w * 0.55, top + 1)
      ctx.lineTo(left + 1, top + h * 0.6)
      ctx.closePath()
      ctx.fill()
    }
    ctx.restore()
    if (w >= 22) txt(ctx, g.tag, cxm, cym + (objId === 'wax' ? 5 : 0), { fs: 8.6, weight: 900, align: 'center', color: objId === 'wax' ? 'rgba(118,96,36,0.8)' : 'rgba(255,255,255,0.86)', font: MONO })
    return
  }
  if (objId === 'ball') {
    const r = w / 2
    const gr = ctx.createRadialGradient(cx - r * 0.35, cym - r * 0.38, 1.5, cx, cym, r)
    gr.addColorStop(0, '#D5E2EE')
    gr.addColorStop(0.45, '#8FA6BC')
    gr.addColorStop(1, '#4E6478')
    ctx.beginPath()
    ctx.arc(cx, cym, r, 0, Math.PI * 2)
    ctx.fillStyle = gr
    ctx.fill()
    ctx.strokeStyle = 'rgba(38,56,72,0.8)'
    ctx.lineWidth = 1.1
    ctx.stroke()
    ctx.beginPath()
    ctx.ellipse(cx - r * 0.34, cym - r * 0.38, r * 0.22, r * 0.13, -0.6, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(255,255,255,0.75)'
    ctx.fill()
    txt(ctx, g.tag, cx, cym + 0.5, { fs: 7.4, weight: 900, align: 'center', color: 'rgba(255,255,255,0.9)', font: MONO })
    return
  }
  if (objId === 'egg') {
    const rx = w / 2
    const ry = h / 2
    const gr = ctx.createRadialGradient(cx - rx * 0.35, cym - ry * 0.4, 1, cx, cym, ry * 1.05)
    gr.addColorStop(0, '#FCEBD0')
    gr.addColorStop(0.55, '#EBCB9B')
    gr.addColorStop(1, '#C9975C')
    ctx.beginPath()
    ctx.ellipse(cx, cym, rx, ry, 0, 0, Math.PI * 2)
    ctx.fillStyle = gr
    ctx.fill()
    ctx.strokeStyle = 'rgba(110,74,34,0.62)'
    ctx.lineWidth = 1
    ctx.stroke()
    // 蛋壳小斑点 + 高光
    ctx.fillStyle = 'rgba(150,104,56,0.35)'
    for (const [dx, dy, r] of [[-3, -2, 0.9], [2.6, 1.6, 0.8], [-1.2, 4.4, 0.7], [3.4, -4.6, 0.65], [-4.2, 5.6, 0.6]]) {
      ctx.beginPath()
      ctx.arc(cx + dx, cym + dy, r, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.beginPath()
    ctx.ellipse(cx - rx * 0.36, cym - ry * 0.42, rx * 0.2, ry * 0.3, -0.5, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(255,255,255,0.62)'
    ctx.fill()
    return
  }
  // 铁皮船（空心）：梯形船体 + 甲板边
  const deckY = top
  ctx.beginPath()
  ctx.moveTo(left + 2, deckY + 1.6)
  ctx.lineTo(left + w - 2, deckY + 1.6)
  ctx.lineTo(left + w - 7, bottomY - 0.8)
  ctx.quadraticCurveTo(cx, bottomY + 1.6, left + 7, bottomY - 0.8)
  ctx.closePath()
  const gr = ctx.createLinearGradient(0, deckY, 0, bottomY)
  gr.addColorStop(0, '#8FA2B2')
  gr.addColorStop(0.55, '#5F7486')
  gr.addColorStop(1, '#3E4E5C')
  ctx.fillStyle = gr
  ctx.fill()
  ctx.strokeStyle = 'rgba(30,42,52,0.85)'
  ctx.lineWidth = 1.1
  ctx.stroke()
  // 甲板高光
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.moveTo(left + 5, deckY + 3.2)
  ctx.lineTo(left + w - 5, deckY + 3.2)
  ctx.stroke()
  // 船身铆钉
  ctx.fillStyle = 'rgba(255,255,255,0.35)'
  for (let i = 0; i < 4; i += 1) {
    ctx.beginPath()
    ctx.arc(left + 12 + i * 6.4, deckY + 7.4, 0.85, 0, Math.PI * 2)
    ctx.fill()
  }
  void kind
}

export function drawObjectAt(ctx, objId, cx, bottomY) {
  drawObjectArt(ctx, objId, cx, bottomY)
}

/* ---------------- 玻璃棒 / 倒盐 ---------------- */
function drawRodRest(ctx) {
  ctx.save()
  ctx.lineCap = 'round'
  ctx.strokeStyle = 'rgba(200,226,240,0.92)'
  ctx.lineWidth = 5.2
  ctx.beginPath()
  ctx.moveTo(FS_STAND_X - 14, FS_BENCH_Y - 2)
  ctx.lineTo(FS_STAND_X + 12, FS_BENCH_Y - 96)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(120,164,192,0.9)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(FS_STAND_X - 16.6, FS_BENCH_Y - 1)
  ctx.lineTo(FS_STAND_X + 9.4, FS_BENCH_Y - 96.5)
  ctx.moveTo(FS_STAND_X - 11.4, FS_BENCH_Y - 3)
  ctx.lineTo(FS_STAND_X + 14.6, FS_BENCH_Y - 95.5)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.moveTo(FS_STAND_X - 13, FS_BENCH_Y - 8)
  ctx.lineTo(FS_STAND_X + 11, FS_BENCH_Y - 92)
  ctx.stroke()
  ctx.restore()
}

function drawRodStir(ctx, k, t) {
  const B = FS_BEAKER
  const ang = Math.sin(k * Math.PI * 6 + t * 10) * 12
  const xb = B.cx + ang
  const yb = B.innerBotY - 16
  const xt = B.cx + 15 + ang * 0.35
  const yt = B.topY - 38
  ctx.save()
  ctx.lineCap = 'round'
  ctx.strokeStyle = 'rgba(200,226,240,0.95)'
  ctx.lineWidth = 5
  ctx.beginPath()
  ctx.moveTo(xt, yt)
  ctx.lineTo(xb, yb)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(110,156,186,0.95)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(xt - 2.4, yt)
  ctx.lineTo(xb - 2.4, yb)
  ctx.moveTo(xt + 2.4, yt)
  ctx.lineTo(xb + 2.4, yb)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.moveTo(xt - 1, yt + 2)
  ctx.lineTo(xb - 1, yb - 4)
  ctx.stroke()
  ctx.restore()
}

function drawSaltPour(ctx, k, t) {
  const B = FS_BEAKER
  // 盐勺（在杯口上方倾斜倒下盐粒）
  const sx = B.cx - 6 + k * 10
  const sy = B.topY - 46 + k * 6
  ctx.save()
  ctx.translate(sx, sy)
  ctx.rotate(0.55 + k * 0.25)
  rr(ctx, -14, -5, 28, 10, 5)
  ctx.fillStyle = '#D7DEE4'
  ctx.fill()
  ctx.strokeStyle = '#8A9AA8'
  ctx.lineWidth = 1.1
  ctx.stroke()
  rr(ctx, -9, -3, 18, 4.6, 2.3)
  ctx.fillStyle = '#FFFFFF'
  ctx.fill()
  ctx.restore()
  // 落下的盐粒
  const wx = B.cx + 2
  const wy = fsLiquidY(0)
  for (let i = 0; i < 14; i += 1) {
    const ph = (i / 14 + t * 0.9) % 1
    const x = wx + Math.sin(i * 2.1) * (4 + ph * 9) * (0.4 + k * 0.6)
    const y = sy + 6 + ph * (wy - sy - 4)
    ctx.globalAlpha = (1 - ph * 0.5) * Math.min(1, k * 1.6)
    ctx.fillStyle = 'rgba(255,255,255,0.95)'
    ctx.beginPath()
    ctx.arc(x, y, 1.1 + (i % 3) * 0.25, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

/* ---------------- 受力箭头（烧杯右侧空白处：N 绿 · G 红 · F浮 蓝） ---------------- */
function arrowV(ctx, x, y0, y1, color, lw = 2.4) {
  const dir = Math.sign(y1 - y0) || 1
  const head = 7
  ctx.strokeStyle = color
  ctx.fillStyle = color
  ctx.lineWidth = lw
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(x, y0)
  ctx.lineTo(x, y1 - dir * head * 0.6)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(x, y1)
  ctx.lineTo(x - 4.4, y1 - dir * head)
  ctx.lineTo(x + 4.4, y1 - dir * head)
  ctx.closePath()
  ctx.fill()
}

export function drawForceArrows(ctx, a) {
  if (!a || a.show === false) return
  const cy = Math.max(-130, Math.min(150, a.cy ?? 130))
  const pxN = (v) => Math.max(0, Math.min(64, (Number(v) || 0) * 46))
  const xN = -150
  const xG = -132
  const xF = -84
  // G 物（红，向下）
  const lenG = Math.max(9, pxN(a.G))
  arrowV(ctx, xG, cy, cy + lenG, C_RED)
  txt(ctx, `G物 = ${formatN(a.G)}`, xG + 7, cy + lenG / 2, { fs: 8.8, weight: 900, color: C_RED, font: MONO })
  // F浮（蓝，向上）
  const lenF = a.F > 0.005 ? Math.max(9, pxN(a.F)) : 0
  if (lenF > 0) {
    arrowV(ctx, xF, cy, cy - lenF, C_BLUE)
    txt(ctx, `F浮 = ${formatN(a.F)}`, xF + 7, cy - lenF / 2, { fs: 8.8, weight: 900, color: C_BLUE, font: MONO })
  } else {
    txt(ctx, 'F浮 = 0 N', xF + 7, cy - 8, { fs: 8.4, weight: 800, color: '#90A4AE', font: MONO })
  }
  // N 支持力（绿，向上；只有沉底才画）
  if (a.N > 0.0005) {
    const lenN = Math.max(9, pxN(a.N))
    arrowV(ctx, xN, cy + 4, cy + 4 - lenN, C_GREEN)
    txt(ctx, `N = ${formatN(a.N)}`, xN, cy + 4 - lenN - 8, { fs: 8.2, weight: 900, color: C_GREEN, align: 'center', font: MONO })
  }
  // 小字标注列头
  txt(ctx, '受力', xF + 7, cy - 40, { fs: 7.6, weight: 800, color: '#90A4AE' })
}

/* ================================================================== */
/* 主入口：drawFloatSinkScene                                           */
/*   v = {                                                             */
/*     objId, liqId, rhoLiq, filled (默认 true), displacedCm3,         */
/*     obj: null | { cx, bottomY },   // 物块底面中心（世界坐标）        */
/*     arrows: null | { cy, G, F, N, show },                           */
/*     pourK: 0–1 倒盐, rod: null|'rest'|'stir', stirK: 0–1,            */
/*     label: 显示液面密度标签（默认 true）, t（时钟）                   */
/*   }                                                                 */
/* ================================================================== */
export function drawFloatSinkScene(ctx, v, o = {}) {
  const B = FS_BEAKER
  const st = fsLiquidStyle(v.liqId)
  const hasBeaker = v.beaker !== false
  const filled = hasBeaker && v.filled !== false
  const displaced = v.displacedCm3 || 0
  const wy = fsLiquidY(displaced)
  drawLabWall(ctx)
  drawWoodBench(ctx)
  if (hasBeaker) drawGlassBack(ctx)
  if (filled) drawLiquidBody(ctx, wy, st)
  if (v.rod === 'rest') drawRodRest(ctx)
  if (v.obj) drawObjectArt(ctx, v.objId, v.obj.cx ?? B.cx, v.obj.bottomY)
  if (v.rod === 'stir') drawRodStir(ctx, v.stirK || 0, v.t || 0)
  if (v.pourK > 0) drawSaltPour(ctx, v.pourK, v.t || 0)
  if (filled) drawLiquidFront(ctx, wy, st)
  if (hasBeaker) drawGlassFront(ctx)
  if (filled) drawGraduations(ctx)
  // 液面密度标签（杯口上方居中）
  if (filled && v.label !== false && o.label !== false && v.rhoLiq != null) {
    const nm = o.liqName || st.name
    txt(ctx, `${nm} ρ = ${formatRho(v.rhoLiq)}`, B.cx, B.topY - 13, { fs: 9.2, weight: 900, align: 'center', color: st.label, font: MONO })
  }
  if (v.arrows) drawForceArrows(ctx, v.arrows)
}

export { FONT, MONO, C_RED, C_BLUE, C_TEAL, C_ORANGE, C_GREEN, C_PURPLE, formatPct }
export function fsRhoText(rho) { return formatRho(rho) }