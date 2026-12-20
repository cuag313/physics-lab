/**
 * pascalRig.js — 帕斯卡原理（液压机）共享写实画法（Tab1 / Tab2 共用）
 *
 * 设计坐标 720×480，原点居中；PPC = 9.0 px/cm（1:1 实物折算，同场景比例误差 ≤5%）。
 * 器材（教学液压机模型）：
 *   小活塞油缸  Ø3.0 cm（S₁ = 7.07 cm²），透明有机玻璃，内半径 13.5 px / 外壁 17.5 px
 *   大活塞油缸  Ø6 / Ø9 / Ø12 cm（S₂ = 28.27 / 63.62 / 113.10 cm²），内半径 27 / 40.5 / 54 px
 *   液压油      琥珀色（示意色；真实液压油为淡黄），不可压缩
 *   刻度尺      0–4 cm，分度 5 mm，立在小活塞缸左侧
 *   负载        大活塞上方的重物块（只标「阻力 F₂」，不标质量：理想模型，不计摩擦与活塞自重）
 * 活塞位移全部按真实比例：小活塞 Δh₁ = 4.0 cm → 36 px；大活塞 Δh₂ = 36/S₂·S₁ px（Ø6: 9 px、Ø9: 4 px、Ø12: 2.25 px），不放大。
 */
import { SMALL_D_CM, STROKE_CM, bigOf, formatN, formatCm, formatMm, SMALL_AREA_CM2 } from './pascalModel'
import { txt, rr, tagC } from './densityRig'

export const PPC = 9.0
export const TABLE_Y = 200
export const TOP_Y = -30
export const CYL_BOT = 186
export const BASE_TOP = 184
export const SMALL_X = -170
export const BIG_X = 125
export const SMALL_RIN = (SMALL_D_CM / 2) * PPC // 13.5
export const SMALL_ROUT = SMALL_RIN + 4 // 17.5
export const PISTON_S0 = 62 // 小活塞底面（活塞盘下沿）初始 y
export const PISTON_B0 = 118 // 大活塞底面初始 y
export const DISC_S = 10
export const DISC_B = 12
export const LOAD_H = 46
export const DH1_PX = STROKE_CM * PPC // 36
export const RULER_X = -209
export const RULER_TOP = 42
export const RULER_BOT = 108

export function bigRIn(dId) {
  return (bigOf(dId).dCm / 2) * PPC
}
export function bigROut(dId) {
  return bigRIn(dId) + 4
}
/** 大活塞从初始位置上升 upPx 像素后，活塞底面 y */
export function bigPistonY(upPx = 0) {
  return PISTON_B0 - upPx
}
/** 大活塞单次行程（px） */
export function bigStrokePx(dId) {
  return DH1_PX / bigOf(dId).ratio
}

const OIL_TOP = 'rgba(252,216,124,0.86)'
const OIL_MID = 'rgba(246,188,72,0.84)'
const OIL_BOT = 'rgba(224,150,30,0.86)'
const GLASS_EDGE = '#6E95AB'

/* ------------------------------------------------------------------ */
/* 房间：浅蓝灰墙面 + 木桌面                                             */
/* ------------------------------------------------------------------ */
export function drawPascalRoom(ctx, W = 720, H = 480, tableY = TABLE_Y) {
  const g = ctx.createLinearGradient(0, -H / 2, 0, tableY)
  g.addColorStop(0, '#EDF4FA')
  g.addColorStop(1, '#F8FBFD')
  ctx.save()
  ctx.fillStyle = g
  ctx.fillRect(-W, -H, W * 2, tableY + H)
  // 墙面下部踢脚线阴影
  const wg = ctx.createLinearGradient(0, tableY - 26, 0, tableY)
  wg.addColorStop(0, 'rgba(176,196,212,0)')
  wg.addColorStop(1, 'rgba(176,196,212,0.22)')
  ctx.fillStyle = wg
  ctx.fillRect(-W, tableY - 26, W * 2, 26)
  // 桌面（木纹：亮面 + 前立面）
  const tg = ctx.createLinearGradient(0, tableY, 0, tableY + 16)
  tg.addColorStop(0, '#E3C08C')
  tg.addColorStop(0.45, '#D2A870')
  tg.addColorStop(1, '#B98B52')
  ctx.fillStyle = tg
  ctx.fillRect(-W, tableY, W * 2, 16)
  ctx.fillStyle = 'rgba(255,255,255,0.30)'
  ctx.fillRect(-W, tableY, W * 2, 2.2)
  const fg = ctx.createLinearGradient(0, tableY + 16, 0, tableY + 260)
  fg.addColorStop(0, '#A97B45')
  fg.addColorStop(0.5, '#966A38')
  fg.addColorStop(1, '#7E5629')
  ctx.fillStyle = fg
  ctx.fillRect(-W, tableY + 16, W * 2, H)
  // 木纹细线
  ctx.strokeStyle = 'rgba(90,58,22,0.12)'
  ctx.lineWidth = 1
  for (let i = 0; i < 6; i += 1) {
    const y = tableY + 34 + i * 24
    ctx.beginPath()
    ctx.moveTo(-W, y)
    ctx.bezierCurveTo(-W / 3, y + 3, W / 3, y - 3, W, y + 1)
    ctx.stroke()
  }
  // 桌面投影
  ctx.fillStyle = 'rgba(60,80,95,0.12)'
  ctx.beginPath()
  ctx.ellipse(-20, tableY + 4, 235, 7, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

/* ------------------------------------------------------------------ */
/* 底座 + 黄铜连通管（内充液压油）                                        */
/* ------------------------------------------------------------------ */
export function drawBase(ctx, flow = 0, drawPipe = true) {
  ctx.save()
  // 金属底座
  const g = ctx.createLinearGradient(0, BASE_TOP, 0, TABLE_Y)
  g.addColorStop(0, '#ECEFF1')
  g.addColorStop(0.4, '#CFD8DC')
  g.addColorStop(1, '#90A4AE')
  rr(ctx, -234, BASE_TOP, 440, TABLE_Y - BASE_TOP + 1, 4)
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#607D8B'
  ctx.lineWidth = 1.4
  ctx.stroke()
  // 固定螺栓
  for (const bx of [-222, 196]) {
    ctx.beginPath()
    ctx.arc(bx, BASE_TOP + 9, 3.2, 0, Math.PI * 2)
    ctx.fillStyle = '#78909C'
    ctx.fill()
    ctx.strokeStyle = '#455A64'
    ctx.lineWidth = 0.9
    ctx.stroke()
  }
  if (drawPipe) {
    // U 形连通管：两只油缸的油柱底部（CYL_BOT）直接向下折入底座 → 水平贯通 → 向上接回另一只油缸底部。
    // 两端伸到 yTop = CYL_BOT − 1（由后画的油柱盖住衔接处），与缸内液压油同色相连，不留断点。
    const py = 193
    const yTop = CYL_BOT - 1
    ctx.save()
    ctx.lineJoin = 'round'
    ctx.lineCap = 'butt'
    const pipePath = () => {
      ctx.beginPath()
      ctx.moveTo(SMALL_X, yTop)
      ctx.lineTo(SMALL_X, py)
      ctx.lineTo(BIG_X, py)
      ctx.lineTo(BIG_X, yTop)
    }
    // 外层黄铜管 → 内壁暗槽 → 管内液压油（同油柱同色系）
    pipePath()
    ctx.strokeStyle = '#6B4E30'
    ctx.lineWidth = 11.5
    ctx.stroke()
    pipePath()
    ctx.strokeStyle = '#D2AC68'
    ctx.lineWidth = 9.4
    ctx.stroke()
    pipePath()
    ctx.strokeStyle = '#8A6432'
    ctx.lineWidth = 6.6
    ctx.stroke()
    pipePath()
    ctx.strokeStyle = OIL_MID
    ctx.lineWidth = 5.0
    ctx.stroke()
    // 油流小珠（按压时沿 U 形管：小活塞缸底 ↓ → 底座水平 → 大活塞缸底 ↑）
    if (flow > 0.01) {
      const vert = Math.abs(py - yTop)
      const horiz = Math.abs(BIG_X - SMALL_X)
      const total = vert * 2 + horiz
      for (let i = 0; i < 4; i += 1) {
        const t = ((flow * 1.2 + i / 4) % 1 + 1) % 1
        const d = t * total
        let x
        let y
        if (d <= vert) {
          x = SMALL_X
          y = yTop + d
        } else if (d <= vert + horiz) {
          x = SMALL_X + (d - vert)
          y = py
        } else {
          x = BIG_X
          y = py - (d - vert - horiz)
        }
        ctx.beginPath()
        ctx.arc(x, y, 1.9, 0, Math.PI * 2)
        ctx.fillStyle = 'rgba(255,246,200,0.95)'
        ctx.fill()
      }
    }
    ctx.restore()
  }
  ctx.restore()
}

/* ------------------------------------------------------------------ */
/* 玻璃油缸：后层（内腔 + 两侧壁）与 前层（高光 + 轮廓 + 缸口）            */
/* ------------------------------------------------------------------ */
function drawGlassBack(ctx, cx, rIn, rOut) {
  ctx.save()
  // 内腔淡蓝
  ctx.fillStyle = 'rgba(224,241,248,0.62)'
  ctx.fillRect(cx - rIn, TOP_Y, 2 * rIn, CYL_BOT - TOP_Y)
  // 左右玻璃壁
  for (const side of [-1, 1]) {
    const x0 = side < 0 ? cx - rOut : cx + rIn
    const w = rOut - rIn
    const g = ctx.createLinearGradient(x0, 0, x0 + w, 0)
    if (side < 0) {
      g.addColorStop(0, 'rgba(186,222,236,0.90)')
      g.addColorStop(1, 'rgba(226,243,250,0.70)')
    } else {
      g.addColorStop(0, 'rgba(226,243,250,0.70)')
      g.addColorStop(1, 'rgba(172,212,228,0.92)')
    }
    ctx.fillStyle = g
    ctx.fillRect(x0, TOP_Y, w, CYL_BOT - TOP_Y)
  }
  ctx.restore()
}

function drawGlassFront(ctx, cx, rIn, rOut) {
  ctx.save()
  // 外轮廓
  ctx.strokeStyle = GLASS_EDGE
  ctx.lineWidth = 1.5
  ctx.strokeRect(cx - rOut, TOP_Y, 2 * rOut, CYL_BOT - TOP_Y)
  // 内壁线
  ctx.strokeStyle = 'rgba(110,149,171,0.75)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(cx - rIn, TOP_Y + 5)
  ctx.lineTo(cx - rIn, CYL_BOT - 4)
  ctx.moveTo(cx + rIn, TOP_Y + 5)
  ctx.lineTo(cx + rIn, CYL_BOT - 4)
  ctx.stroke()
  // 竖向高光
  ctx.fillStyle = 'rgba(255,255,255,0.55)'
  rr(ctx, cx - rOut + 3.2, TOP_Y + 10, 2.4, CYL_BOT - TOP_Y - 26, 1.2)
  ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,0.34)'
  rr(ctx, cx + rIn - 4.4, TOP_Y + 14, 1.7, CYL_BOT - TOP_Y - 40, 0.8)
  ctx.fill()
  // 缸口圆边
  const rg = ctx.createLinearGradient(cx - rOut, 0, cx + rOut, 0)
  rg.addColorStop(0, '#CFE6EF')
  rg.addColorStop(0.5, '#F2FAFD')
  rg.addColorStop(1, '#BFDCE8')
  rr(ctx, cx - rOut - 1.5, TOP_Y - 4, 2 * rOut + 3, 6.5, 2.4)
  ctx.fillStyle = rg
  ctx.fill()
  ctx.strokeStyle = GLASS_EDGE
  ctx.lineWidth = 1.2
  ctx.stroke()
  ctx.restore()
}

/* ------------------------------------------------------------------ */
/* 液压油柱（活塞下方 → 缸底）                                            */
/* ------------------------------------------------------------------ */
function drawOilColumn(ctx, cx, rIn, topY) {
  if (topY >= CYL_BOT - 1) return
  ctx.save()
  const g = ctx.createLinearGradient(cx - rIn, 0, cx + rIn, 0)
  g.addColorStop(0, OIL_BOT)
  g.addColorStop(0.32, OIL_TOP)
  g.addColorStop(0.62, OIL_MID)
  g.addColorStop(1, OIL_BOT)
  ctx.fillStyle = g
  ctx.fillRect(cx - rIn, topY, 2 * rIn, CYL_BOT - topY)
  // 液面弯月线
  ctx.strokeStyle = 'rgba(170,105,10,0.55)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(cx - rIn + 1, topY + 0.8)
  ctx.quadraticCurveTo(cx, topY - 1.6, cx + rIn - 1, topY + 0.8)
  ctx.stroke()
  ctx.restore()
}

/* ------------------------------------------------------------------ */
/* 钢活塞盘                                                             */
/* ------------------------------------------------------------------ */
function drawSteelDisc(ctx, cx, rIn, yTop, thick) {
  ctx.save()
  const g = ctx.createLinearGradient(0, yTop, 0, yTop + thick)
  g.addColorStop(0, '#F1F4F6')
  g.addColorStop(0.42, '#C5D0D8')
  g.addColorStop(0.8, '#93A5B1')
  g.addColorStop(1, '#7C909E')
  rr(ctx, cx - rIn, yTop, 2 * rIn, thick, 2.2)
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#546E7A'
  ctx.lineWidth = 1.2
  ctx.stroke()
  // 橡胶密封圈（O 形圈）
  ctx.fillStyle = 'rgba(55,71,79,0.88)'
  ctx.fillRect(cx - rIn + 1, yTop + thick - 3.1, 2 * rIn - 2, 2.1)
  // 顶面高光
  ctx.fillStyle = 'rgba(255,255,255,0.45)'
  ctx.fillRect(cx - rIn + 3, yTop + 1.4, 2 * rIn - 6, 1.6)
  ctx.restore()
}

/* ------------------------------------------------------------------ */
/* 小活塞组件（活塞 + 活塞杆 + 压帽）                                     */
/* ------------------------------------------------------------------ */
export function drawSmallPiston(ctx, yBottom) {
  const cx = SMALL_X
  const discTop = yBottom - DISC_S
  ctx.save()
  // 活塞杆
  const rg = ctx.createLinearGradient(cx - 4.2, 0, cx + 4.2, 0)
  rg.addColorStop(0, '#8A9BA6')
  rg.addColorStop(0.4, '#F1F4F6')
  rg.addColorStop(1, '#7E909C')
  ctx.fillStyle = rg
  ctx.fillRect(cx - 4.2, discTop - 44, 8.4, 44)
  ctx.strokeStyle = '#607D8B'
  ctx.lineWidth = 1
  ctx.strokeRect(cx - 4.2, discTop - 44, 8.4, 44)
  drawSteelDisc(ctx, cx, SMALL_RIN, discTop, DISC_S)
  // 压帽（按压平台）
  const ky = discTop - 52
  const kg = ctx.createLinearGradient(0, ky, 0, ky + 9)
  kg.addColorStop(0, '#FFB74D')
  kg.addColorStop(0.5, '#FB8C00')
  kg.addColorStop(1, '#E65100')
  rr(ctx, cx - 16, ky, 32, 9, 3)
  ctx.fillStyle = kg
  ctx.fill()
  ctx.strokeStyle = '#BF360C'
  ctx.lineWidth = 1.1
  ctx.stroke()
  ctx.restore()
  return { knobTop: ky }
}

/* ------------------------------------------------------------------ */
/* 大活塞组件（活塞 + 负载块）                                            */
/* ------------------------------------------------------------------ */
export function drawBigPiston(ctx, dId, yBottom) {
  const cx = BIG_X
  const rIn = bigRIn(dId)
  const discTop = yBottom - DISC_B
  ctx.save()
  drawSteelDisc(ctx, cx, rIn, discTop, DISC_B)
  // 负载块（重物）
  const lw = Math.min(2 * (rIn + 2), 104)
  const lh = LOAD_H
  const ly = discTop - lh
  const lg = ctx.createLinearGradient(cx - lw / 2, ly, cx + lw / 2, ly + lh)
  lg.addColorStop(0, '#B9CCD9')
  lg.addColorStop(0.45, '#DCE9F1')
  lg.addColorStop(1, '#8EA6B8')
  rr(ctx, cx - lw / 2, ly, lw, lh, 6)
  ctx.fillStyle = lg
  ctx.fill()
  ctx.strokeStyle = '#56707F'
  ctx.lineWidth = 1.3
  ctx.stroke()
  // 顶面高光 + 侧棱
  ctx.strokeStyle = 'rgba(255,255,255,0.7)'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.moveTo(cx - lw / 2 + 6, ly + 3)
  ctx.lineTo(cx + lw / 2 - 6, ly + 3)
  ctx.stroke()
  txt(ctx, '负载', cx, ly + lh * 0.4, { color: '#26424F', fs: lw > 70 ? 11.5 : 10.2, weight: 800, align: 'center' })
  txt(ctx, '阻力 F₂', cx, ly + lh * 0.68, { color: '#45606E', fs: lw > 70 ? 8.2 : 7.4, weight: 700, align: 'center' })
  ctx.restore()
  return { loadTop: ly, discTop }
}

/* ------------------------------------------------------------------ */
/* 力箭头                                                               */
/* ------------------------------------------------------------------ */
function arrowV(ctx, x, y1, y2, color, lw = 3) {
  // 从 y1 指向 y2
  const dir = Math.sign(y2 - y1) || 1
  ctx.save()
  ctx.strokeStyle = color
  ctx.fillStyle = color
  ctx.lineWidth = lw
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(x, y1)
  ctx.lineTo(x, y2 - dir * 7)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(x, y2)
  ctx.lineTo(x - 4.6, y2 - dir * 9)
  ctx.lineTo(x + 4.6, y2 - dir * 9)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

/* ------------------------------------------------------------------ */
/* 刻度尺（小活塞左侧，0–4 cm，分度 5 mm）                               */
/* ------------------------------------------------------------------ */
export function drawSmallRuler(ctx, curDownPx = 0, dh1Cm = 0, showTag = true) {
  ctx.save()
  // 尺身
  rr(ctx, RULER_X - 5.5, RULER_TOP, 11, RULER_BOT - RULER_TOP, 2)
  ctx.fillStyle = '#FFFDF3'
  ctx.fill()
  ctx.strokeStyle = '#B7A582'
  ctx.lineWidth = 1.1
  ctx.stroke()
  txt(ctx, 'cm', RULER_X, RULER_TOP - 7, { color: '#78909C', fs: 6.2, weight: 700, align: 'center' })
  // 刻度：0 在 PISTON_S0（活塞底面初始位置），向上为负? 0 在上，向下读数增大（下压位移）
  for (let i = 0; i <= 8; i += 1) {
    const y = PISTON_S0 + i * (PPC / 2)
    if (y > RULER_BOT - 2) break
    const major = i % 2 === 0
    ctx.strokeStyle = '#37474F'
    ctx.lineWidth = major ? 1.1 : 0.8
    ctx.beginPath()
    ctx.moveTo(RULER_X + 5.5, y)
    ctx.lineTo(RULER_X + 5.5 - (major ? 5 : 3), y)
    ctx.stroke()
    if (major) {
      txt(ctx, `${i / 2}`, RULER_X - 0.8, y, { color: '#37474F', fs: 6.2, weight: 700, align: 'right' })
    }
  }
  // 当前读数指针（红）
  const py = PISTON_S0 + curDownPx
  ctx.strokeStyle = '#C62828'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(RULER_X + 5.5, py)
  ctx.lineTo(RULER_X + 12, py)
  ctx.stroke()
  ctx.fillStyle = '#C62828'
  ctx.beginPath()
  ctx.moveTo(RULER_X + 12.5, py)
  ctx.lineTo(RULER_X + 17.5, py - 3.2)
  ctx.lineTo(RULER_X + 17.5, py + 3.2)
  ctx.closePath()
  ctx.fill()
  if (showTag) {
    tagC(ctx, RULER_X - 32, 46, `Δh₁ = ${formatCm(dh1Cm)}`, {
      bg: 'rgba(232,245,233,0.97)', stroke: '#81C784', color: '#1B5E20', fs: 8.2, h: 17, padX: 7,
    })
  }
  ctx.restore()
}

/* ------------------------------------------------------------------ */
/* 整机：drawPascalBench                                                */
/* ------------------------------------------------------------------ */
/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} opts
 *   dId        大活塞档位 'd6'|'d9'|'d12'
 *   f1         施加力（N）
 *   smallDown  小活塞当前下压量（px，0..36）
 *   bigUp      大活塞当前相对初始位置的累计上升量（px）
 *   installed  { base, small, big, ruler }（缺省全 true）
 *   labels     是否画 Δh₁/Δh₂/F 标注（缺省 true）
 *   room       是否连房间一起画（缺省 true）
 *   flow       油流示意相位（0..1；>0 时连通管画油珠）
 *   clock      时钟（秒）
 */
export function drawPascalBench(ctx, opts = {}) {
  const {
    dId = 'd9', f1 = 20, smallDown = 0, bigUp = 0,
    installed = { base: true, small: true, big: true, ruler: true },
    labels = true, room = true, flow = 0,
  } = opts
  const inst = { base: true, small: true, big: true, ruler: true, ...(installed || {}) }
  const b = bigOf(dId)
  const rIn = bigRIn(b.id)
  const rOut = bigROut(b.id)

  if (room) drawPascalRoom(ctx, 720, 480, TABLE_Y)

  if (inst.base) {
    drawBase(ctx, flow, true)
    drawGlassBack(ctx, SMALL_X, SMALL_RIN, SMALL_ROUT)
    drawGlassBack(ctx, BIG_X, rIn, rOut)
  }

  // ---------- 大活塞 ----------
  let loadTop = null
  const pyB = PISTON_B0 - bigUp
  if (inst.base && inst.big) {
    drawOilColumn(ctx, BIG_X, rIn, pyB)
    const r = drawBigPiston(ctx, b.id, pyB)
    loadTop = r.loadTop
  } else if (inst.base) {
    drawOilColumn(ctx, BIG_X, rIn, PISTON_B0)
  }
  if (inst.base) drawGlassFront(ctx, BIG_X, rIn, rOut)

  // ---------- 小活塞 ----------
  const pyS = PISTON_S0 + smallDown
  if (inst.base && inst.small) {
    drawOilColumn(ctx, SMALL_X, SMALL_RIN, pyS)
    drawSmallPiston(ctx, pyS)
  } else if (inst.base) {
    drawOilColumn(ctx, SMALL_X, SMALL_RIN, PISTON_S0)
  }
  if (inst.base) drawGlassFront(ctx, SMALL_X, SMALL_RIN, SMALL_ROUT)

  // ---------- 刻度尺 ----------
  if (inst.base && inst.ruler) {
    drawSmallRuler(ctx, smallDown, smallDown / PPC, labels)
  }

  // ---------- 标注 ----------
  if (labels) {
    // F₁ 箭头（小活塞压帽上方）
    if (inst.base && inst.small) {
      const knobTop = pyS - DISC_S - 52
      const col = '#C62828'
      arrowV(ctx, SMALL_X, knobTop - 34, knobTop - 4, col, 3)
      txt(ctx, `F₁ = ${formatN(f1)}`, SMALL_X - 14, knobTop - 19, { color: col, fs: 9.8, weight: 900, align: 'right' })
    }
    // F₂ 箭头 + 初始位置虚线 + Δh₂ 标注
    if (inst.base && inst.big && loadTop != null) {
      const y0 = PISTON_B0 - DISC_B
      // 初始位置虚线
      ctx.save()
      ctx.setLineDash([4, 3])
      ctx.strokeStyle = 'rgba(84,110,122,0.55)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(BIG_X - rIn, y0)
      ctx.lineTo(BIG_X + rIn, y0)
      ctx.stroke()
      ctx.restore()
      txt(ctx, '初始位置', BIG_X - rIn - 4, y0, { color: '#78909C', fs: 6.8, weight: 700, align: 'right' })
      // F₂ 向上箭头
      arrowV(ctx, BIG_X, loadTop - 4, loadTop - 34, '#D84315', 3.2)
      txt(ctx, `F₂ = ${formatN(f1 * b.ratio)}`, BIG_X, loadTop - 45, { color: '#BF360C', fs: 10.4, weight: 900, align: 'center' })
      // Δh₂ 标注（只画在当前确实升起的位移上）
      const yNow = PISTON_B0 - DISC_B - bigUp
      if (bigUp > 0.3) {
        const ax = BIG_X + rIn + 12
        const len = Math.max(0, y0 - yNow)
        ctx.save()
        ctx.strokeStyle = '#C62828'
        ctx.fillStyle = '#C62828'
        if (len >= 10) {
          // 位移够长：完整双箭头（真实长度 = bigUp，不放大）
          ctx.lineWidth = 1.6
          ctx.beginPath()
          ctx.moveTo(ax, y0)
          ctx.lineTo(ax, yNow)
          ctx.stroke()
          ctx.beginPath()
          ctx.moveTo(ax, yNow)
          ctx.lineTo(ax - 3.6, yNow + 7)
          ctx.lineTo(ax + 3.6, yNow + 7)
          ctx.closePath()
          ctx.fill()
          ctx.beginPath()
          ctx.moveTo(ax, y0)
          ctx.lineTo(ax - 3.6, y0 - 7)
          ctx.lineTo(ax + 3.6, y0 - 7)
          ctx.closePath()
          ctx.fill()
        } else {
          // 位移很短（Ø9: 4 px / Ø12: 2.25 px）：不叠三角形，改用上下端横刻线 + 细线，避免糊成一点
          ctx.lineWidth = 1.8
          ctx.lineCap = 'round'
          ctx.beginPath()
          ctx.moveTo(ax - 3.5, y0)
          ctx.lineTo(ax + 3.5, y0)
          ctx.moveTo(ax - 3.5, yNow)
          ctx.lineTo(ax + 3.5, yNow)
          ctx.stroke()
          ctx.lineWidth = 1.2
          ctx.beginPath()
          ctx.moveTo(ax, y0)
          ctx.lineTo(ax, yNow)
          ctx.stroke()
        }
        ctx.restore()
        const mmVal = (bigUp / PPC) * 10
        tagC(ctx, ax + 54, (y0 + yNow) / 2 - 4, `Δh₂ = ${formatMm(mmVal)}`, {
          bg: 'rgba(255,235,238,0.97)', stroke: '#EF9A9A', color: '#C62828', fs: 8.6, h: 18, padX: 8,
        })
      }
    }
  }
}

/** 指针是否落在某器材的外接矩形内（测试/悬停用） */
export function inRect(px, py, x, y, w, h) {
  return px >= x && px <= x + w && py >= y && py <= y + h
}

export { SMALL_AREA_CM2 }
export const PPC_VALUE = PPC