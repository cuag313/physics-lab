/* ampereTab1Rig — 「探究安培力影响因素」Tab1 暗场舞台（四步）
 *
 * 版式：左暗场演示（标准电路符号 + 装置示意）＋ 右栏六栏（DOM，见 AmpereForceScene）
 * 口径：
 *   · 物理量一律来自 ampereModel.js（readAt / forceOf / massG），本文件不写死读数
 *   · 磁极与 Tab2 同一空间口径：前极 N（红、大）/ 后极 S（蓝、小），缝隙里 B 垂直纸面向里 ⊗
 *   · 左侧电路走 render/symbols.js 标准符号；中央装置是墨线示意，不是 1:1 实物（1:1 在 Tab2）
 * 基准：桌面 700×500、手机 560×300（手机专用紧凑基准，缩放后设计字仍 ≈10 CSS px）
 */

import { rr, txt, MONO, drawGvDarkSpace, drawGvArrow, hexA } from './shmRig.js'
import { symBattery, symSwitch, symMeter, symResistor } from '../render/symbols.js'
import { CFG, WIRES, DEMO_I, DEMO_A, forceOf, massG, fitLine } from './ampereModel.js'

const INK = '#DCE7F2'
const DIM = 'rgba(196,216,238,0.42)'
const RED = '#FF8A80'
const BLUE = '#7FB2FF'
const GOLD = '#FFD166'
const GREEN = '#8CE3A8'

/* ==================== 时间轴 ==================== */
export const AF_DUR = [9.4, 10.8, 12.6, 10.4]
export const AF_STEPS = [
  { short: '① 认器材' },
  { short: '② 称力' },
  { short: '③ 三变量' },
  { short: '④ 结论' },
]
export const AF_TITLE = [
  '① 六件器材：用天平把安培力「称」出来',
  '② 置零 → 合闸：读数就是安培力 F = mg',
  '③ 只改一个量：I、l、α 各扫一遍',
  '④ 三条正比 → F = BIl sinα',
]
export const AF_CHIPS = [
  [`B = ${CFG.B} T`, `g = ${CFG.G} m/s²`, '天平 0.01 g', '导线 l₁/l₂/l₃'],
  ['先置零', '再合闸', '读数 m → F = mg'],
  ['m ∝ I', 'm ∝ l', 'm ∝ sinα'],
  ['F = BIl sinα', 'α = 90° 时 F 最大'],
]
export const AF_CAPTION = [
  ['电源、闸刀、电流表串成一路', '导线插在支架上，底边在磁铁缝里', 'U 形磁铁压在天平秤盘上', '换 l₁/l₂/l₃ 只改底边长度'],
  ['先置零：扣掉磁铁自重 12.34 g', '合闸，导线受向上的安培力 F', '磁铁受反作用力 F′ 向下压', '读数 1.84 g → F = mg = 1.80×10⁻² N'],
  ['只改 I：m 与 I 成正比', '只改 l：m 与 l 成正比', '只改 α：m 与 sinα 成正比', '三个图都过原点'],
  ['易错：没置零就读数', '易错：换 l、改 α 不先断电', '易错：把 m 当力，忘了 ×g', '结论：F = BIl sinα'],
]

/* 三个扫描段的关键数值（图与文案共用，不另写死） */
const P_I = DEMO_I.map((I) => ({ x: I, y: massG(forceOf({ I, Lcm: 3, theta: 90 })) }))
const P_L = WIRES.map((w) => ({ x: w.cm, y: massG(forceOf({ I: 1.0, Lcm: w.cm, theta: 90 })) }))
const P_A = DEMO_A.map((a) => ({ x: Math.sin((a * Math.PI) / 180), y: massG(forceOf({ I: 1.0, Lcm: 3, theta: a })) }))
export const AF_SCAN = [
  { key: 'I', title: 'm–I（l、α 不变）', pts: P_I, xMax: 1.2, xLabel: 'I / A', color: RED },
  { key: 'L', title: 'm–l（I、α 不变）', pts: P_L, xMax: 3, xLabel: 'l / cm', color: GREEN },
  { key: 'A', title: 'm–sinα（I、l 不变）', pts: P_A, xMax: 1, xLabel: 'sin α', color: BLUE },
]

/* ==================== 布局 ==================== */
export function afLayout(w, h, compact) {
  const bw = compact ? 560 : 700
  const bh = compact ? 300 : 500
  const k = Math.min(h / bh, w / bw) || 1
  const W = w / k
  const H = h / k
  return { k, W, H, left: -W / 2, right: W / 2, top: -H / 2, bottom: H / 2, compact: !!compact }
}

export function afGeom(L) {
  const compact = !!L.compact
  const padT = compact ? 28 : 62
  const padB = compact ? 22 : 38
  const stageTop = L.top + padT
  const stageBot = L.bottom - padB
  const u = compact ? 0.74 : 1.05
  const cy = (stageTop + stageBot) / 2 + (compact ? -26 : 6)
  const cx = 0
  return { compact, u, cx, cy, stageTop, stageBot, x0: L.left + 8, x1: L.right - 8 }
}

/* ==================== 小工具 ==================== */
function seg(ctx, x0, y0, x1, y1, col, lw = 1.4) {
  ctx.save()
  ctx.strokeStyle = col
  ctx.lineWidth = lw
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(x0, y0)
  ctx.lineTo(x1, y1)
  ctx.stroke()
  ctx.restore()
}

function fitFs(ctx, s, fs, maxW, weight = 800) {
  ctx.save()
  ctx.font = `${weight} ${fs}px ${'sans-serif'}`
  const w = ctx.measureText(s).width
  ctx.restore()
  return w <= maxW || w === 0 ? fs : Math.max(7, (fs * maxW) / w)
}

function tag(ctx, s, x, y, col, fs = 8.2) {
  ctx.save()
  ctx.font = `900 ${fs}px sans-serif`
  const w = ctx.measureText(s).width + 10
  ctx.restore()
  rr(ctx, x - w / 2, y - 8, w, 15, 7.5)
  ctx.fillStyle = hexA(col, 0.18)
  ctx.fill()
  ctx.strokeStyle = hexA(col, 0.5)
  ctx.lineWidth = 0.9
  ctx.stroke()
  txt(ctx, s, x, y, { fs, color: col, align: 'center', weight: 900 })
  return w
}

/* ==================== 头部 ==================== */
function drawHead(ctx, G, step, t) {
  const title = AF_TITLE[step]
  const maxW = G.x1 - G.x0 - (G.compact ? 54 : 0)
  txt(ctx, title, G.x0 + 2, G.stageTop - (G.compact ? 12 : 22), {
    fs: fitFs(ctx, title, G.compact ? 9.8 : 12.4, maxW, 900), color: '#F3F7FB', weight: 900,
  })
  if (G.compact) return
  ctx.save()
  ctx.font = `800 8.6px sans-serif`
  let x = G.x0 + 2
  const y = G.stageTop - 6
  for (const c of AF_CHIPS[step]) {
    const w = ctx.measureText(c).width * 1.05 + 16
    if (x + w > G.x1) break
    rr(ctx, x, y, w, 17, 8.5)
    ctx.fillStyle = 'rgba(255,255,255,0.07)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.15)'
    ctx.lineWidth = 0.8
    ctx.stroke()
    txt(ctx, c, x + w / 2, y + 9, { fs: 8.6, color: '#CBD8E4', align: 'center', weight: 800 })
    x += w + 5
  }
  ctx.restore()
  void t
}

function drawCaption(ctx, G, step, t) {
  const arr = AF_CAPTION[step] || []
  if (!arr.length) return
  const ci = Math.min(arr.length - 1, Math.floor((t / AF_DUR[step]) * arr.length))
  const s = `▸ ${arr[ci]}`
  const y = G.stageBot + (G.compact ? 12 : 20)
  txt(ctx, s, G.x0 + 2, y, {
    fs: fitFs(ctx, s, G.compact ? 9.6 : 10.4, G.x1 - G.x0 - 4, 700), color: '#A8BCCD', weight: 700,
  })
}

/* ==================== ① 左侧电路（标准符号） ==================== */
function drawCircuit(ctx, G, step, t, ui, hits) {
  const x = G.x0
  const y = G.stageTop + 6
  const w = 136
  const h = 172
  rr(ctx, x, y, w, h, 10)
  ctx.fillStyle = 'rgba(255,255,255,0.035)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(150,190,235,0.22)'
  ctx.lineWidth = 1
  ctx.stroke()
  txt(ctx, '电路（符号）', x + 10, y + 13, { fs: 8.2, color: '#8FA6BC', weight: 800 })

  const cxL = x + 26
  const cxR = x + w - 26
  const cyT = y + 42
  const cyB = y + h - 36
  const midY = (cyT + cyB) / 2
  const bx = x + w * 0.36
  const sx = x + w * 0.70

  // 上边：断开电池与闸刀的位置
  seg(ctx, cxL, cyT, bx - 18, cyT, INK, 1.5)
  seg(ctx, bx + 18, cyT, sx - 22, cyT, INK, 1.5)
  seg(ctx, sx + 22, cyT, cxR, cyT, INK, 1.5)
  // 下边：断开电流表
  seg(ctx, cxL, cyB, x + w / 2 - 15, cyB, INK, 1.5)
  seg(ctx, x + w / 2 + 15, cyB, cxR, cyB, INK, 1.5)
  // 左右竖边：左边断开负载 AB
  seg(ctx, cxL, cyT, cxL, midY - 18, INK, 1.5)
  seg(ctx, cxL, midY + 18, cxL, cyB, INK, 1.5)
  seg(ctx, cxR, cyT, cxR, cyB, INK, 1.5)

  symBattery(ctx, bx, cyT, { n: 2, scale: 0.66, ink: INK })
  symSwitch(ctx, sx, cyT, { closed: ui.closed, scale: 0.66, ink: INK })
  symMeter(ctx, x + w / 2, cyB, { kind: 'A', scale: 0.62, ink: '#16233A', fill: '#E8F1FA' })
  symResistor(ctx, cxL, midY, { scale: 0.56, ink: GOLD, axis: 'v', fill: 'rgba(255,209,102,0.22)' })

  txt(ctx, '电池组', bx, cyT - 14, { fs: 7.6, color: '#9FB4C7', align: 'center' })
  txt(ctx, '闸刀', sx, cyT - 14, { fs: 7.6, color: '#9FB4C7', align: 'center' })
  txt(ctx, '电流表 0–3 A', x + w / 2, cyB + 15, { fs: 7.6, color: '#9FB4C7', align: 'center' })
  txt(ctx, 'AB', cxL - 13, midY - 2, { fs: 8.4, color: GOLD, align: 'center', weight: 900 })

  // 点闸刀通断
  hits.push({ id: 'switch', x: sx - 24, y: cyT - 20, w: 48, h: 40 })
  // ①步：电路卡里三件器材编号
  const hl = step === 0 ? Math.min(5, Math.floor(t / (AF_DUR[0] / 6))) : -1
  if (hl >= 0) {
    for (const [idx, mx, my] of [[0, bx + 22, cyT - 2], [1, sx + 22, cyT - 2], [2, x + w / 2 + 20, cyB]]) {
      if (hl < idx) continue
      ctx.beginPath()
      ctx.arc(mx, my, 8, 0, Math.PI * 2)
      ctx.fillStyle = hl === idx ? '#FFB74D' : 'rgba(255,183,77,0.55)'
      ctx.fill()
      txt(ctx, String(idx + 1), mx, my + 0.4, { fs: 8.6, color: '#20160A', align: 'center', weight: 900 })
    }
  }
  void t
}

/* ==================== 中央装置 ==================== */
const DY = {
  plateTop: -140, plateH: 9,
  postX: 76, postTop: -131, postBot: 46,
  termY: -152,
  dialCy: -98, dialR: 25,
  sockY: -84, loopBot: -24,
  back: { x: -58, w: 32, y: -60, h: 98 },
  front: { x: 20, w: 40, y: -48, h: 98 },
  baseY: 38, baseH: 11,
  panY: 55,
  bodyY: 64, bodyH: 76, bodyW: 196,
}

function drawDevice(ctx, G, step, t, ui, hits) {
  const hl = step === 0 ? Math.min(5, Math.floor(t / (AF_DUR[0] / 6))) : -1
  const u = G.u
  ctx.save()
  ctx.translate(G.cx, G.cy)
  ctx.scale(u, u)
  const hx = (v) => G.cx + v * u
  const hy = (v) => G.cy + v * u

  const mark = (idx, mx, my) => {
    if (hl < idx) return
    ctx.beginPath()
    ctx.arc(mx, my, 8.4, 0, Math.PI * 2)
    ctx.fillStyle = hl === idx ? '#FFB74D' : 'rgba(255,183,77,0.55)'
    ctx.fill()
    txt(ctx, String(idx + 1), mx, my + 0.4, { fs: 8.8, color: '#20160A', align: 'center', weight: 900 })
  }
  const ring = (x, y, w, h, idx) => {
    if (hl !== idx) return
    rr(ctx, x - 5, y - 5, w + 10, h + 10, 8)
    ctx.strokeStyle = 'rgba(255,183,77,0.92)'
    ctx.lineWidth = 1.8
    ctx.stroke()
  }

  /* 顶板 + 立柱 */
  rr(ctx, -84, DY.plateTop, 168, DY.plateH, 3)
  ctx.fillStyle = '#1E3350'
  ctx.fill()
  ctx.strokeStyle = 'rgba(150,190,235,0.55)'
  ctx.lineWidth = 1
  ctx.stroke()
  for (const dx of [-DY.postX, DY.postX]) {
    rr(ctx, dx - 3.2, DY.postTop, 6.4, DY.postBot - DY.postTop, 3)
    ctx.fillStyle = 'rgba(150,190,235,0.30)'
    ctx.fill()
  }
  ring(-84, DY.plateTop, 168, DY.postBot - DY.plateTop, 3)

  /* 接线柱（两根引线往左下走，接左侧电路） */
  for (const dx of [-42, 42]) {
    rr(ctx, dx - 4, DY.termY, 8, 13, 2)
    ctx.fillStyle = '#C67A45'
    ctx.fill()
  }
  seg(ctx, -42, DY.termY + 6, -96, DY.termY + 22, DIM, 1.4)
  seg(ctx, 42, DY.termY + 6, 96, DY.termY + 22, DIM, 1.4)
  if (!G.compact) {
    txt(ctx, '← 接电路', -100, DY.termY + 28, { fs: 7.6, color: '#8FA6BC', align: 'right' })
    txt(ctx, '接电路 →', 100, DY.termY + 28, { fs: 7.6, color: '#8FA6BC' })
  }

  /* 角度盘 + 指针 */
  ctx.beginPath()
  ctx.arc(0, DY.dialCy, DY.dialR, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(226,239,250,0.10)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(160,200,240,0.65)'
  ctx.lineWidth = 1.2
  ctx.stroke()
  for (const a of [0, 90]) {
    const rad = (a * Math.PI) / 180
    txt(ctx, String(a), Math.cos(rad) * (DY.dialR - 7), DY.dialCy - Math.sin(rad) * (DY.dialR - 7), {
      fs: 6.6, color: '#8FA6BC', align: 'center',
    })
  }
  const ar = (ui.theta * Math.PI) / 180
  seg(ctx, 0, DY.dialCy, Math.cos(ar) * (DY.dialR - 7), DY.dialCy - Math.sin(ar) * (DY.dialR - 7), GOLD, 1.8)
  hits.push({
    id: 'dial',
    x: hx(-DY.dialR - 6), y: hy(DY.dialCy - DY.dialR - 6),
    w: (DY.dialR * 2 + 12) * u, h: (DY.dialR * 2 + 12) * u,
  })

  /* U 形磁铁：后极 S（蓝、小）在前极 N（红、大）之后 —— 先画磁铁，导线后画压在上面 */
  const bk = DY.back
  rr(ctx, bk.x, bk.y, bk.w, bk.h, 3)
  ctx.fillStyle = '#2F6DB4'
  ctx.fill()
  ctx.strokeStyle = 'rgba(150,200,255,0.5)'
  ctx.lineWidth = 1
  ctx.stroke()
  txt(ctx, 'S', bk.x + bk.w / 2, bk.y + 15, { fs: 10.5, color: '#EAF3FF', align: 'center', weight: 900 })
  tag(ctx, '后', bk.x + bk.w / 2, bk.y - 10, BLUE, 7.2)

  const fr = DY.front
  rr(ctx, fr.x, fr.y, fr.w, fr.h, 3)
  ctx.fillStyle = '#C0392B'
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,160,140,0.55)'
  ctx.stroke()
  txt(ctx, 'N', fr.x + fr.w / 2, fr.y + 17, { fs: 12, color: '#FFF3F0', align: 'center', weight: 900 })
  tag(ctx, '前', fr.x + fr.w / 2, fr.y - 10, RED, 7.2)

  /* 磁感线：前 N → 后 S，垂直纸面向里 ⊗ */
  for (const [mx, my] of [[-16, -44], [16, -44], [-16, -6], [16, -6]]) {
    ctx.beginPath()
    ctx.arc(mx, my, 4, 0, Math.PI * 2)
    ctx.strokeStyle = 'rgba(130,180,240,0.85)'
    ctx.lineWidth = 1.1
    ctx.stroke()
    seg(ctx, mx - 2.6, my - 2.6, mx + 2.6, my + 2.6, 'rgba(130,180,240,0.85)', 1.1)
    seg(ctx, mx + 2.6, my - 2.6, mx - 2.6, my + 2.6, 'rgba(130,180,240,0.85)', 1.1)
  }

  /* 单匝导线（底边宽度随 l 变，1:2:3）：画在磁铁之上，金色可辨 */
  const halfW = (ui.lenCm / 3) * 15 + 3
  const live = ui.closed
  const wireCol = live ? GOLD : '#C9D8E8'
  if (live) {
    ctx.save()
    ctx.shadowColor = hexA(GOLD, 0.9)
    ctx.shadowBlur = 9
    seg(ctx, -halfW, DY.sockY, -halfW, DY.loopBot, GOLD, 2.6)
    seg(ctx, halfW, DY.sockY, halfW, DY.loopBot, GOLD, 2.6)
    seg(ctx, -halfW, DY.loopBot, halfW, DY.loopBot, GOLD, 3.6)
    ctx.restore()
  } else {
    seg(ctx, -halfW, DY.sockY, -halfW, DY.loopBot, wireCol, 2.4)
    seg(ctx, halfW, DY.sockY, halfW, DY.loopBot, wireCol, 2.4)
    seg(ctx, -halfW, DY.loopBot, halfW, DY.loopBot, wireCol, 3.2)
  }
  ring(-halfW - 3, DY.sockY, halfW * 2 + 6, DY.loopBot - DY.sockY + 6, 4)
  mark(4, fr.x + fr.w + 12, fr.y + 24)
  hits.push({
    id: 'wire',
    x: hx(-halfW - 10), y: hy(DY.sockY - 8),
    w: (halfW * 2 + 20) * u, h: (DY.loopBot - DY.sockY + 22) * u,
  })

  /* 力 */
  if (ui.F > 1e-9) {
    drawGvArrow(ctx, 0, DY.loopBot - 4, 0, DY.loopBot - 34, RED, 2.2, 7)
    txt(ctx, 'F', 9, DY.loopBot - 30, { fs: 9.4, color: RED, weight: 900 })
    if (step === 1) {
      drawGvArrow(ctx, fr.x + fr.w + 8, fr.y - 18, fr.x + fr.w + 8, fr.y - 4, '#FFB74D', 2, 6)
      txt(ctx, 'F′', fr.x + fr.w + 20, fr.y - 12, { fs: 8.8, color: '#FFB74D', weight: 900 })
    }
  }

  /* 天平 */
  rr(ctx, -60, DY.baseY, 120, DY.baseH, 3)
  ctx.fillStyle = '#7E8B97'
  ctx.fill()
  ctx.beginPath()
  ctx.ellipse(0, DY.panY, 92, 10, 0, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(206,220,232,0.9)'
  ctx.fill()
  rr(ctx, -DY.bodyW / 2, DY.bodyY, DY.bodyW, DY.bodyH, 9)
  ctx.fillStyle = 'rgba(232,241,249,0.93)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(120,150,180,0.7)'
  ctx.lineWidth = 1.2
  ctx.stroke()
  rr(ctx, -46, DY.bodyY + 16, 96, 30, 4)
  ctx.fillStyle = '#0B241C'
  ctx.fill()
  const shown = ui.reading
  txt(ctx, `${shown.toFixed(2)} g`, 4, DY.bodyY + 31, {
    fs: 15, color: shown > 0.005 ? '#7BF3A6' : '#5F8C78', align: 'center', weight: 900, font: MONO,
  })
  txt(ctx, '0.01 g 电子天平', 0, DY.bodyY + 62, { fs: 8, color: '#5B7182', align: 'center' })
  ring(-DY.bodyW / 2, DY.panY - 10, DY.bodyW, DY.bodyH + 10, 5)

  /* 支架/磁铁卡片标签 */
  if (!G.compact) {
    txt(ctx, '支架 + 角度盘', -DY.postX - 8, DY.plateTop - 12, { fs: 7.8, color: '#9FB4C7', align: 'right' })
  }
  if (step >= 1) {
    txt(ctx, `l = ${ui.lenCm} cm`, -4, DY.loopBot + 32, { fs: 7.2, color: GOLD, align: 'center', weight: 800 })
  }
  /* 粒子：电流沿导线底边流动 */
  if (live) {
    for (let i = 0; i < 3; i++) {
      const p = ((t * 0.42 + i / 3) % 1)
      const px = -halfW + p * halfW * 2
      ctx.beginPath()
      ctx.arc(px, DY.loopBot, 1.9, 0, Math.PI * 2)
      ctx.fillStyle = '#FFF3C4'
      ctx.fill()
    }
  }
  ctx.restore()

  /* 高亮编号（①步：电路 3 件在左卡片里，其余 3 件在这里） */
  if (hl >= 0) {
    const px = (v) => G.cx + v * u
    const py = (v) => G.cy + v * u

    mark(3, px(-DY.postX - 14), py(DY.plateTop + 4))
    mark(5, px(DY.bodyW / 2 - 12), py(DY.bodyY + 8))
  }
  return hl
}

/* ==================== ③ 三张小图 ==================== */
function drawChart(ctx, b, o) {
  const { title, pts, color, t, t0, dur, xMax, xLabel } = o
  rr(ctx, b.x, b.y, b.w, b.h, 9)
  ctx.fillStyle = 'rgba(255,255,255,0.04)'
  ctx.fill()
  ctx.strokeStyle = hexA(color, 0.3)
  ctx.lineWidth = 1
  ctx.stroke()
  txt(ctx, title, b.x + 9, b.y + 12, { fs: 8.4, color, weight: 900 })

  const px = b.x + 24
  const py = b.y + b.h - 16
  const pw = b.w - 34
  const ph = b.h - 40
  const yMax = 4
  seg(ctx, px, py, px + pw, py, DIM, 1)
  seg(ctx, px, py, px, py - ph, DIM, 1)
  for (let i = 1; i <= 2; i++) {
    seg(ctx, px + (pw * i) / 3, py, px + (pw * i) / 3, py + 3, DIM, 1)
  }
  txt(ctx, xLabel, px + pw / 2, py + 10, { fs: 7, color: '#8FA6BC', align: 'center' })
  txt(ctx, 'm/g', px - 4, py - ph + 2, { fs: 7, color: '#8FA6BC', align: 'right' })

  const prog = Math.max(0, Math.min(1, (t - t0) / dur))
  const nVis = Math.max(0, Math.ceil(prog * pts.length))
  const sx = (x) => px + (x / xMax) * pw
  const sy = (m) => py - (Math.min(m, yMax) / yMax) * ph

  const fit = fitLine(pts)
  if (fit && nVis >= pts.length - 0.5) {
    seg(ctx, sx(0), sy(fit.a), sx(xMax), sy(fit.a + fit.b * xMax), hexA(color, 0.75), 1.4)
  }
  for (let i = 0; i < Math.min(nVis, pts.length); i++) {
    const p = pts[i]
    ctx.beginPath()
    ctx.arc(sx(p.x), sy(p.y), 2.4, 0, Math.PI * 2)
    ctx.fillStyle = color
    ctx.fill()
  }
  const last = pts[Math.max(0, Math.min(nVis - 1, pts.length - 1))]
  if (nVis > 0) {
    const lx = Math.min(sx(last.x) + 5, b.x + b.w - 26)
    txt(ctx, `${last.y.toFixed(2)}`, lx, sy(last.y) - 6, { fs: 7.2, color, weight: 800 })
  }
}

function drawCharts(ctx, G, t) {
  const u = G.u
  const W = 176 * u
  const H = 116 * u
  if (G.compact) {
    const idx = Math.min(2, Math.floor((t / AF_DUR[2]) * 3))
    const s = AF_SCAN[idx]
    const seg3 = AF_DUR[2] / 3
    drawChart(ctx, { x: G.cx + 120 * u, y: G.cy - H / 2, w: W, h: H }, {
      title: s.title, pts: s.pts, color: s.color, t, t0: idx * seg3, dur: seg3 * 0.92,
      xMax: s.xMax, xLabel: s.xLabel,
    })
    return
  }
  const seg3 = AF_DUR[2] / 3
  AF_SCAN.forEach((s, i) => {
    drawChart(ctx, { x: G.x1 - W, y: G.cy - 186 + i * (H + 8), w: W, h: H }, {
      title: s.title, pts: s.pts, color: s.color, t, t0: i * seg3, dur: seg3 * 0.92,
      xMax: s.xMax, xLabel: s.xLabel,
    })
  })
}

/* ==================== ④ 三张易错卡 ==================== */
const MISTAKES = [
  ['① 没置零就读数', '读数带着磁铁自重 12.34 g'],
  ['② 换 l / 改 α 不断电', '读数乱跳，磁铁被吸住'],
  ['③ 把 m 当力', 'F = mg，单位是 N'],
]

/* ==================== ① 右侧器材清单 ==================== */
const PARTS = [
  ['①', '可调电源'],
  ['②', '闸刀开关'],
  ['③', '电流表 0–3 A'],
  ['④', '支架 + 角度盘'],
  ['⑤', 'U 形磁铁'],
  ['⑥', '电子天平 0.01 g'],
]

function drawParts(ctx, G, hl) {
  const u = G.u
  const W = 176 * u
  const H = 26 * u
  const x = G.x1 - W
  PARTS.forEach(([no, name], i) => {
    const y = G.cy - 92 + i * (H + 5)
    const on = hl >= i % 6
    rr(ctx, x, y, W, H, 8)
    ctx.fillStyle = on ? 'rgba(255,183,77,0.14)' : 'rgba(255,255,255,0.045)'
    ctx.fill()
    ctx.strokeStyle = on ? 'rgba(255,183,77,0.65)' : 'rgba(255,255,255,0.13)'
    ctx.lineWidth = 1
    ctx.stroke()
    txt(ctx, no, x + 14 * u, y + H / 2, { fs: 9.4 * u, color: on ? '#FFB74D' : '#8FA6BC', align: 'center', weight: 900 })
    txt(ctx, name, x + 26 * u, y + H / 2, { fs: 8.6 * u, color: on ? '#FFE0B2' : '#B7C6D4', weight: 800 })
  })
}

/* ==================== ② 读数→力 换算卡 ==================== */
function drawReadout(ctx, G, ui) {
  const u = G.u
  const W = 176 * u
  const H = 84 * u
  const x = G.x1 - W
  const y = G.cy - H / 2
  rr(ctx, x, y, W, H, 10)
  ctx.fillStyle = 'rgba(255,255,255,0.045)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,183,77,0.35)'
  ctx.lineWidth = 1
  ctx.stroke()
  txt(ctx, '读数 → 安培力', x + 9 * u, y + 15 * u, { fs: 8.6 * u, color: '#FFB74D', weight: 900 })
  txt(ctx, `m = ${ui.reading.toFixed(2)} g`, x + 9 * u, y + 36 * u, { fs: 9.4 * u, color: '#EAF3FF', weight: 800, font: MONO })
  txt(ctx, `F = mg = ${sci(ui.F)} N`, x + 9 * u, y + 55 * u, { fs: 9.4 * u, color: GREEN, weight: 800, font: MONO })
  txt(ctx, '天平称的是 F′，大小等于 F', x + 9 * u, y + 72 * u, { fs: 7.6 * u, color: '#9FB4C7' })
}

const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' }
function sci(v) {
  const s = v.toExponential(2)
  const [m, e] = s.split('e')
  return `${m}×10${String(Number(e)).split('').map((c) => SUP[c] || c).join('')}`
}

function drawMistakes(ctx, G) {
  const u = G.u
  const W = 176 * u
  const H = 62 * u
  const x = G.compact ? G.cx + 116 * u : G.x1 - W
  MISTAKES.forEach(([t1, t2], i) => {
    const y = G.cy - 108 + i * (H + 7)
    rr(ctx, x, y, W, H, 9)
    ctx.fillStyle = 'rgba(255,255,255,0.045)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(198,40,40,0.45)'
    ctx.lineWidth = 1
    ctx.stroke()
    txt(ctx, t1, x + 9 * u, y + 16 * u, { fs: 8.8 * u, color: '#FF9E93', weight: 900 })
    if (!G.compact) txt(ctx, t2, x + 9 * u, y + 36 * u, { fs: 7.8, color: '#B7C6D4' })
  })
  const by = G.cy + 100
  rr(ctx, x, by, W, 30, 9)
  ctx.fillStyle = 'rgba(140,227,168,0.14)'
  ctx.fill()
  ctx.strokeStyle = hexA(GREEN, 0.6)
  ctx.stroke()
  txt(ctx, 'F = BIl sinα', x + W / 2, by + 15, { fs: 10.4, color: GREEN, align: 'center', weight: 900 })
}

/* ==================== 总装 ==================== */
export function drawAmpScene(ctx, L, step, t, ui, o = {}) {
  const G = afGeom(L)
  drawGvDarkSpace(ctx, L)
  drawHead(ctx, G, step, t)
  drawCaption(ctx, G, step, t)
  const hits = []
  if (!G.compact) drawCircuit(ctx, G, step, t, ui, hits)
  const hl = drawDevice(ctx, G, step, t, ui, hits)
  if (!G.compact && step === 0) drawParts(ctx, G, hl)
  if (!G.compact && step === 1) drawReadout(ctx, G, ui)
  if (step === 2) drawCharts(ctx, G, t)
  if (step === 3) drawMistakes(ctx, G)
  void o
  return hits
}