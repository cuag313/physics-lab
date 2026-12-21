/**
 * springForceRig.js — 探究弹力和弹簧伸长关系 共享写实画法（Tab1 步骤① 与 Tab2 实验台共用）
 *
 * 1:1 对标 NB 模板页「弹簧伸长量和拉力的关系」封面（900×506 → 720 设计宽，见 docs/references/springForce/tab2.md）：
 *   深灰暗场；左侧灰色金属刻度尺（0 在上、20 在下，16 px/cm）、橙色木横条悬空、
 *   银色螺旋弹簧（顶钩挂横条、底钩下带弯钩）、橙色水平辅助虚线穿过指针与刻度尺；
 *   右侧橙黄木桌（透视桌面 + 桌腿），桌上 5 只银色「50g」钩码。
 * 坐标：rig 坐标（原点在刻度尺 0 刻度处：x 向右、y 向下，刻度尺 y 0..320 对应 0..20 cm）。
 * Tab2 / Tab1 通过 translate + scale 映射到 720×480 设计坐标（原点居中）。
 */
import { txt, rr, card, FONT, MONO } from './densityRig'
import {
  readingCm, stretchCm, forceN, clampHooks, MAX_HOOKS, L0_CM, SPRING_K,
} from './springForceModel'

export const SF_PPC = 16 // px / cm
export const SF_RULER_CM = 20
export const SF_RULER = { x0: -248, x1: -198, y0: -14, y1: 334, top: 0, bot: 320 } // 0 cm 在 y = 0
export const SF_SPRING_X = -155
export const SF_SPRING2_X = -123 // 双弹簧并联（HookeLaw 增强版）时第二根弹簧的 x
export const SF_CLAMP = { x: -191, y: -22, w: 72, h: 14 }
export const SF_TABLE = { x0: 30, x1: 320, back: 80, front: 134, apron: 152, legBot: 268 }
export const SF_HOOK_XS = [72, 122, 172, 222, 272]
export const SF_COIL_R = 13
export const SF_ELASTIC_Y = SF_RULER.top + 12 * SF_PPC // 弹性限度 12 cm → y = 192（本台 5 只钩码最大 10 cm）

/* 装配顺序 / 器材说明 / 幽灵框（设计坐标：x = −6 + 0.9·rigX，y = −150 + 0.9·rigY） */
export const SF_ORDER = ['clamp', 'ruler', 'spring', 'hooks']
export const SF_PART_INFO = {
  clamp: { name: '悬挂横条', tip: '把弹簧上端固定在横条上，让弹簧自然下垂' },
  ruler: { name: '刻度尺', tip: '竖直放在弹簧旁边，0 刻度在上，毫米分度' },
  spring: { name: '弹簧', tip: '上端挂横条、下端带挂钩和指针' },
  hooks: { name: '钩码 ×5', tip: '每只 50 g ≈ 0.5 N，先放在桌上备用' },
}
export const SF_INSTALL_MSG = {
  clamp: '悬挂横条放好了：横条水平，弹簧将挂在它的中间。',
  ruler: '刻度尺竖直放好：紧靠弹簧右侧但不接触，0 刻度在上。',
  spring: '弹簧挂上去了：自然下垂，等它静止后指针指在 7.00 cm。',
  hooks: '5 只钩码摆在桌上（每只 50 g）。四件器材齐了——先测原长 l₀！',
}
export const SF_GHOSTS = {
  clamp: { x: -184, y: -180, w: 84, h: 40, txt: '悬挂横条' },
  ruler: { x: -238, y: -160, w: 68, h: 318, txt: '刻度尺' },
  spring: { x: -172, y: -160, w: 62, h: 120, txt: '弹簧' },
  hooks: { x: 36, y: -86, w: 226, h: 52, txt: '钩码 ×5（50 g）' },
}
export const SF_ALL_ON = { clamp: true, ruler: true, spring: true, hooks: true }

/* ================================================================== */
/* 暗场背景                                                            */
/* ================================================================== */
export function drawSfRoom(ctx) {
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

/* 银色金属水平渐变 */
function metalGrad(ctx, x0, x1) {
  const g = ctx.createLinearGradient(x0, 0, x1, 0)
  g.addColorStop(0, '#8C99A4')
  g.addColorStop(0.35, '#F4F7F9')
  g.addColorStop(0.68, '#C9D1D8')
  g.addColorStop(1, '#7E8B96')
  return g
}

/* ================================================================== */
/* 刻度尺（灰色金属直尺，0 在上、20 在下）                              */
/* ================================================================== */
export function drawSfRuler(ctx, { highlightCm = null } = {}) {
  const R = SF_RULER
  const w = R.x1 - R.x0
  const h = R.y1 - R.y0
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.5)'
  ctx.shadowBlur = 8
  ctx.shadowOffsetY = 3
  const g = ctx.createLinearGradient(R.x0, 0, R.x1, 0)
  g.addColorStop(0, '#9FAAB4')
  g.addColorStop(0.28, '#E3E8EC')
  g.addColorStop(0.6, '#C2CBD3')
  g.addColorStop(1, '#8B98A3')
  rr(ctx, R.x0, R.y0, w, h, 2.5)
  ctx.fillStyle = g
  ctx.fill()
  ctx.restore()
  ctx.strokeStyle = 'rgba(20,26,32,0.75)'
  ctx.lineWidth = 1
  rr(ctx, R.x0, R.y0, w, h, 2.5); ctx.stroke()
  txt(ctx, 'cm', R.x0 + 3, R.y0 - 11, { color: '#D7DEE4', fs: 8.6, weight: 800 })
  // 刻度线与数字（0.5 cm 一条，整数 1 cm 长刻线 + 数字）
  ctx.save()
  ctx.lineCap = 'butt'
  for (let i = 0; i <= SF_RULER_CM * 2; i += 1) {
    const c = i / 2
    const y = R.top + c * SF_PPC
    const major = i % 2 === 0
    ctx.beginPath()
    ctx.moveTo(R.x1 - 2, y)
    ctx.lineTo(R.x1 - 2 - (major ? 16 : 8), y)
    ctx.strokeStyle = '#1F262C'
    ctx.lineWidth = major ? 1.25 : 0.8
    ctx.stroke()
    if (major) {
      txt(ctx, String(c), R.x1 - 21, y, { color: '#1F262C', fs: 8.2, weight: 700, align: 'right', font: MONO })
    }
  }
  ctx.restore()
  // 高亮某条读数刻度（Tab1/Tab2 读数时）
  if (highlightCm != null) {
    const y = R.top + highlightCm * SF_PPC
    ctx.save()
    rr(ctx, R.x0 + 1, y - 8, w - 2, 16, 3)
    ctx.fillStyle = 'rgba(255,152,0,0.28)'
    ctx.fill()
    ctx.restore()
  }
}

/* ================================================================== */
/* 悬挂横条（橙木条）+ 弹簧顶钩                                        */
/* ================================================================== */
export function drawSfClamp(ctx, ringXs) {
  const C = SF_CLAMP
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.45)'
  ctx.shadowBlur = 6
  ctx.shadowOffsetY = 3
  const g = ctx.createLinearGradient(0, C.y, 0, C.y + C.h)
  g.addColorStop(0, '#FFC266')
  g.addColorStop(0.45, '#FB9A2E')
  g.addColorStop(1, '#D9640A')
  rr(ctx, C.x, C.y, C.w, C.h, 2.5)
  ctx.fillStyle = g
  ctx.fill()
  ctx.restore()
  ctx.strokeStyle = 'rgba(110,45,0,0.75)'
  ctx.lineWidth = 1
  rr(ctx, C.x, C.y, C.w, C.h, 2.5); ctx.stroke()
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'
  ctx.lineWidth = 0.8
  ctx.beginPath()
  ctx.moveTo(C.x + 5, C.y + 4.5); ctx.lineTo(C.x + C.w - 6, C.y + 4.5)
  ctx.moveTo(C.x + 8, C.y + 9.5); ctx.lineTo(C.x + C.w - 14, C.y + 9.5)
  ctx.stroke()
  // 横条底部的银色挂环（并联时横条下挂两根弹簧，各有一个挂环）
  const xs = ringXs && ringXs.length ? ringXs : [SF_SPRING_X]
  xs.forEach((cx) => {
    ctx.beginPath()
    ctx.arc(cx, C.y + C.h + 1.2, 2.6, 0, Math.PI * 2)
    ctx.fillStyle = '#DCE3E8'
    ctx.fill()
    ctx.strokeStyle = 'rgba(25,32,38,0.7)'
    ctx.lineWidth = 0.9
    ctx.stroke()
  })
}

/* ================================================================== */
/* 弹簧：顶钩 → 线圈（随伸长量变疏）→ 底钩（指针在 pointerY）           */
/* ================================================================== */
export function drawSfSpring(ctx, pointerY, sx = SF_SPRING_X) {
  const SX = sx
  const coilTop = 4
  const coilBot = Math.max(coilTop + 26, pointerY - 9)
  const len = coilBot - coilTop
  const coils = 11
  const steps = 240
  const path = () => {
    ctx.beginPath()
    for (let i = 0; i <= steps; i += 1) {
      const u = i / steps
      const ang = u * coils * Math.PI * 2
      const x = SX + SF_COIL_R * Math.sin(ang)
      const y = coilTop + u * len
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
  }
  ctx.save()
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  // 顶钩：横条挂环 → 线圈上端
  ctx.strokeStyle = 'rgba(18,24,30,0.6)'
  ctx.lineWidth = 4.4
  ctx.beginPath()
  ctx.moveTo(SX, -7)
  ctx.quadraticCurveTo(SX + 7, -4, SX + 2, 4)
  ctx.stroke()
  ctx.strokeStyle = '#DCE3E8'
  ctx.lineWidth = 2.6
  ctx.beginPath()
  ctx.moveTo(SX, -7)
  ctx.quadraticCurveTo(SX + 7, -4, SX + 2, 4)
  ctx.stroke()
  // 线圈：先深色描边再银色渐变（立体感）
  path()
  ctx.strokeStyle = 'rgba(16,22,28,0.62)'
  ctx.lineWidth = 4.2
  ctx.stroke()
  path()
  ctx.strokeStyle = metalGrad(ctx, SX - SF_COIL_R, SX + SF_COIL_R)
  ctx.lineWidth = 2.9
  ctx.stroke()
  // 底钩（J 形弯钩，钩底 = 指针位置）
  ctx.strokeStyle = 'rgba(16,22,28,0.6)'
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.moveTo(SX, coilBot)
  ctx.lineTo(SX, coilBot + 2)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(SX - 1.5, pointerY - 4.6, 3.6, -Math.PI * 0.35, Math.PI * 1.05)
  ctx.strokeStyle = 'rgba(16,22,28,0.6)'
  ctx.lineWidth = 3.8
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(SX - 1.5, pointerY - 4.6, 3.6, -Math.PI * 0.35, Math.PI * 1.05)
  ctx.strokeStyle = '#DCE3E8'
  ctx.lineWidth = 2.2
  ctx.stroke()
  ctx.restore()
}

/* ================================================================== */
/* 钩码（银色圆柱 50g + 上下挂钩）                                     */
/* ================================================================== */
export function drawSfHook(ctx, cx, cy, { text = '50g', w = 26, h = 19, ringTop = false } = {}) {
  const topY = cy - h / 2
  const botY = cy + h / 2
  ctx.save()
  ctx.lineCap = 'round'
  // 上挂钩（开口朝上偏右，挂到横条 / 弹簧底钩 / 上一只钩码）
  ctx.strokeStyle = '#C9D1D8'
  ctx.lineWidth = 1.7
  ctx.beginPath()
  if (ringTop) ctx.arc(cx, topY - 3.3, 3.3, 0, Math.PI * 2)
  else ctx.arc(cx, topY - 3.3, 3.3, Math.PI * 0.86, Math.PI * 2.14)
  ctx.stroke()
  // 下挂钩
  ctx.beginPath()
  ctx.arc(cx, botY + 3.3, 3.3, -Math.PI * 0.14, Math.PI * 1.14)
  ctx.stroke()
  // 圆柱本体
  const g = metalGrad(ctx, cx - w / 2, cx + w / 2)
  rr(ctx, cx - w / 2, topY, w, h, 3)
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = 'rgba(24,32,40,0.72)'
  ctx.lineWidth = 0.9
  ctx.stroke()
  // 顶部高光
  ctx.fillStyle = 'rgba(255,255,255,0.55)'
  rr(ctx, cx - w / 2 + 3, topY + 2, w - 6, 2.4, 1.2)
  ctx.fill()
  txt(ctx, text, cx, cy + 0.8, { color: '#263238', fs: w >= 26 ? 7.8 : 7, weight: 800, align: 'center', font: MONO })
  ctx.restore()
}

/* 挂在弹簧底钩下面的一摞钩码（n 只，从 pointerY 往下叠）；hx = 挂点 x */
export function drawSfHangingHooks(ctx, pointerY, n, hx = SF_SPRING_X - 1) {
  const count = clampHooks(n)
  for (let i = 0; i < count; i += 1) {
    const cy = pointerY + 5 + i * 20 + 12.5 // 上挂钩套在上一级底钩
    drawSfHook(ctx, hx, cy, { text: '50g', w: 24, h: 19 })
  }
  return count > 0 ? pointerY + 5 + (count - 1) * 20 + 25 : pointerY
}

/* 双弹簧并联：两根弹簧底钩用一根银色横杆连成一体，钩码挂在横杆中点（两簧伸长始终相同） */
export function drawSfTie(ctx, pointerY) {
  const x0 = SF_SPRING2_X - 5
  const x1 = SF_SPRING_X + 2
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.45)'
  ctx.shadowBlur = 4
  ctx.shadowOffsetY = 2
  ctx.beginPath()
  rr(ctx, x0, pointerY - 2.4, x1 - x0, 5.2, 2.6)
  ctx.fillStyle = metalGrad(ctx, x0, x1)
  ctx.fill()
  ctx.restore()
  ctx.strokeStyle = 'rgba(18,24,30,0.72)'
  ctx.lineWidth = 0.9
  rr(ctx, x0, pointerY - 2.4, x1 - x0, 5.2, 2.6)
  ctx.stroke()
}
export const SF_TIE_MID_X = (SF_SPRING_X + SF_SPRING2_X) / 2 - 1 // 并联挂钩码的 x

/* ================================================================== */
/* 橙色实验桌（NB 同款透视桌面 + 桌腿）                                */
/* ================================================================== */
export function drawSfTable(ctx) {
  const T = SF_TABLE
  ctx.save()
  // 地面阴影
  const sh = ctx.createRadialGradient(176, T.legBot, 10, 176, T.legBot, 170)
  sh.addColorStop(0, 'rgba(0,0,0,0.45)')
  sh.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = sh
  ctx.beginPath()
  ctx.ellipse(176, T.legBot, 168, 16, 0, 0, Math.PI * 2)
  ctx.fill()
  // 后腿（略暗）
  const backLeg = (x) => {
    const g = ctx.createLinearGradient(x, 0, x + 26, 0)
    g.addColorStop(0, '#B85A05')
    g.addColorStop(0.5, '#D9740C')
    g.addColorStop(1, '#A64E04')
    rr(ctx, x, T.apron - 2, 26, T.legBot - 14 - T.apron, 3)
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = 'rgba(90,40,0,0.6)'
    ctx.lineWidth = 1
    ctx.stroke()
  }
  backLeg(T.x0 + 44)
  backLeg(T.x1 - 70)
  // 前腿
  const frontLeg = (x) => {
    const g = ctx.createLinearGradient(x, 0, x + 30, 0)
    g.addColorStop(0, '#F58A12')
    g.addColorStop(0.45, '#FFB04A')
    g.addColorStop(1, '#D96E08')
    rr(ctx, x, T.apron - 2, 30, T.legBot - T.apron + 2, 4)
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = 'rgba(90,40,0,0.65)'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.fillStyle = 'rgba(0,0,0,0.22)'
    rr(ctx, x + 3, T.legBot - 8, 24, 8, 2)
    ctx.fill()
  }
  frontLeg(T.x0 + 14)
  frontLeg(T.x1 - 44)
  // 桌面前围板
  const ag = ctx.createLinearGradient(0, T.front, 0, T.apron)
  ag.addColorStop(0, '#FFB347')
  ag.addColorStop(0.5, '#F5931E')
  ag.addColorStop(1, '#D9650A')
  ctx.fillStyle = ag
  ctx.fillRect(T.x0, T.front, T.x1 - T.x0, T.apron - T.front)
  ctx.strokeStyle = 'rgba(110,45,0,0.6)'
  ctx.lineWidth = 1
  ctx.strokeRect(T.x0, T.front, T.x1 - T.x0, T.apron - T.front)
  ctx.strokeStyle = 'rgba(255,255,255,0.18)'
  ctx.lineWidth = 0.9
  ctx.beginPath()
  ctx.moveTo(T.x0 + 4, T.front + 4); ctx.lineTo(T.x1 - 4, T.front + 4)
  ctx.stroke()
  // 桌面（透视梯形：后沿窄、前沿宽）
  const b0 = T.x0 + 20
  const b1 = T.x1 - 18
  ctx.beginPath()
  ctx.moveTo(b0, T.back)
  ctx.lineTo(b1, T.back)
  ctx.lineTo(T.x1, T.front)
  ctx.lineTo(T.x0, T.front)
  ctx.closePath()
  const tg = ctx.createLinearGradient(0, T.back, 0, T.front)
  tg.addColorStop(0, '#FFC56C')
  tg.addColorStop(0.55, '#FFAD3B')
  tg.addColorStop(1, '#F7962A')
  ctx.fillStyle = tg
  ctx.fill()
  ctx.strokeStyle = 'rgba(110,45,0,0.7)'
  ctx.lineWidth = 1.1
  ctx.stroke()
  // 木纹
  ctx.save()
  ctx.clip()
  // ctx.clip 需要当前路径 —— 路径在 fill 之前已 closePath，clip 后仍保留
  ctx.strokeStyle = 'rgba(255,255,255,0.14)'
  ctx.lineWidth = 1
  for (let i = 0; i < 6; i += 1) {
    const yy = T.back + 6 + i * 8.2
    ctx.beginPath()
    ctx.moveTo(T.x0 + 4, yy)
    ctx.bezierCurveTo(T.x0 + 90, yy - 2.4, T.x1 - 120, yy + 2.4, T.x1 - 4, yy)
    ctx.stroke()
  }
  ctx.strokeStyle = 'rgba(150,70,0,0.16)'
  for (let i = 0; i < 4; i += 1) {
    const yy = T.back + 10 + i * 11
    ctx.beginPath()
    ctx.moveTo(T.x0 + 10, yy)
    ctx.bezierCurveTo(T.x0 + 100, yy + 2, T.x1 - 130, yy - 2, T.x1 - 10, yy)
    ctx.stroke()
  }
  ctx.restore()
  ctx.restore()
}

/* ================================================================== */
/* 橙色辅助虚线（指针高度贯穿左侧） + 读数标签                         */
/* ================================================================== */
export function drawSfGuide(ctx, pointerY, { tag = null, alpha = 1, tagTone = 'good' } = {}) {
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.setLineDash([6, 4])
  ctx.strokeStyle = '#FB8C00'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.moveTo(-306, pointerY)
  ctx.lineTo(16, pointerY)
  ctx.stroke()
  ctx.setLineDash([])
  ctx.restore()
  if (tag) {
    const map = {
      good: { bg: 'rgba(232,245,233,0.97)', stroke: '#66BB6A', color: '#1B5E20' },
      calc: { bg: 'rgba(227,242,253,0.97)', stroke: '#64B5F6', color: '#0D47A1' },
      warn: { bg: 'rgba(255,243,224,0.97)', stroke: '#FFB74D', color: '#BF360C' },
      info: { bg: 'rgba(255,248,225,0.97)', stroke: '#FFD54F', color: '#6A4A12' },
    }
    const t = map[tagTone] || map.good
    ctx.save()
    ctx.font = `800 10.6px ${FONT}`
    const tw = ctx.measureText(tag).width + 18
    const bx = -66 - tw / 2
    rr(ctx, bx, pointerY - 11, tw, 22, 11)
    ctx.fillStyle = t.bg
    ctx.fill()
    ctx.strokeStyle = t.stroke
    ctx.lineWidth = 1.2
    ctx.stroke()
    ctx.restore()
    txt(ctx, tag, -66, pointerY + 0.5, { color: t.color, fs: 10.6, weight: 800, align: 'center' })
  }
}

/* ================================================================== */
/* 器材总装（Tab1 步骤① 与 Tab2 共用，rig 坐标）                       */
/* ================================================================== */
/**
 * o = { parts: {clamp,ruler,spring,hooks}, n: 挂在弹簧上的钩码数 (0..5),
 *       pointerCm: 指针读数（cm，可带过冲动画）, showGuide, guideTag, guideTone,
 *       clock: 动画时钟（顶钩轻微摆动，可关） }
 */
export function drawSfApparatus(ctx, o = {}) {
  const parts = { ...SF_ALL_ON, ...(o.parts || {}) }
  const n = clampHooks(o.n != null ? o.n : 0)
  const pointerCm = o.pointerCm != null ? o.pointerCm : readingCm(n)
  const pointerY = pointerCm * SF_PPC
  drawSfTable(ctx)
  // 桌上的钩码（未挂到弹簧上的）
  if (parts.hooks) {
    for (let i = 0; i < MAX_HOOKS; i += 1) {
      if (i < n) continue
      drawSfHook(ctx, SF_HOOK_XS[i], 101, { text: '50g', w: 28, h: 20 })
    }
    txt(ctx, '钩码 50 g / 只', SF_TABLE.x0 + 14, 120, { color: 'rgba(90,40,0,0.72)', fs: 8.6, weight: 800 })
  }
  if (parts.ruler) drawSfRuler(ctx, { highlightCm: parts.spring ? null : null })
  const parallel = !!o.parallel && parts.spring
  if (parts.clamp) drawSfClamp(ctx, parallel ? [SF_SPRING_X, SF_SPRING2_X] : undefined)
  if (parts.spring) {
    if (parts.clamp) {
      drawSfSpring(ctx, pointerY)
      if (parallel) {
        drawSfSpring(ctx, pointerY, SF_SPRING2_X)
        drawSfTie(ctx, pointerY)
      }
    }
    if (parts.hooks && n > 0) {
      if (parallel) drawSfHangingHooks(ctx, pointerY + 1.6, n, SF_TIE_MID_X)
      else drawSfHangingHooks(ctx, pointerY, n)
    }
    if (o.showGuide !== false && parts.ruler) {
      drawSfGuide(ctx, pointerY, { tag: o.guideTag || null, tagTone: o.guideTone || 'good' })
    }
  }
}

/* ================================================================== */
/* 右上角 2×2 读数牌（Tab2 run 阶段）                                   */
/* ================================================================== */
export const SF_TILE_POS = [
  { x: 152, y: -186 }, { x: 247, y: -186 },
  { x: 152, y: -140 }, { x: 247, y: -140 },
]
export const SF_TILE = { w: 93, h: 40 }

export function drawSfTiles(ctx, tiles) {
  tiles.forEach((c, i) => {
    const p = SF_TILE_POS[i]
    if (!p) return
    const { w, h } = SF_TILE
    ctx.save()
    ctx.shadowColor = 'rgba(0,0,0,0.35)'
    ctx.shadowBlur = 8
    ctx.shadowOffsetY = 2
    rr(ctx, p.x, p.y, w, h, 9)
    ctx.fillStyle = c.fill || 'rgba(255,255,255,0.96)'
    ctx.fill()
    ctx.restore()
    ctx.strokeStyle = c.stroke || '#E3EAF2'
    ctx.lineWidth = 1.1
    rr(ctx, p.x, p.y, w, h, 9)
    ctx.stroke()
    txt(ctx, c.label, p.x + 8, p.y + 10.5, { color: '#78909C', fs: 8, weight: 700 })
    const base = c.fs || 14.6
    ctx.save()
    ctx.font = `900 ${base}px ${MONO}`
    const tw = ctx.measureText(c.val).width
    ctx.restore()
    const fs = tw > w - 14 ? Math.max(9, base * (w - 14) / tw) : base
    txt(ctx, c.val, p.x + w / 2, p.y + 24.5, { color: c.color || '#263238', fs, weight: 900, align: 'center', font: MONO })
    if (c.sub) txt(ctx, c.sub, p.x + 8, p.y + 34.2, { color: '#90A4AE', fs: 7.4, weight: 700 })
  })
}

/* ================================================================== */
/* F-x 坐标纸（Tab2 graph 阶段 与 Tab1 步骤③ 共用）                     */
/* ================================================================== */
/**
 * o = { rows: [{n,F,x}], p: 0..1 绘图进度（1 = 完整）, k: 拟合劲度系数(N/m),
 *       x0, y0, frame: {x,y,w,h} 白纸区域, showCard: true }
 * 坐标系：x 轴伸长量 0..12 cm（34 px/cm），F 轴 0..3.0 N（每 0.5 N = 36 px）。
 */
export function drawSfGraph(ctx, o = {}) {
  const frame = o.frame || { x: -344, y: -184, w: 688, h: 392 }
  const p = o.p >= 0 ? o.p : 1
  const rows = o.rows || []
  card(ctx, frame.x, frame.y, frame.w, frame.h, { r: 12, fill: 'rgba(255,255,255,0.97)', stroke: '#CFD8DC', lw: 1.3 })
  // 坐标原点与比例：纸面左侧留给坐标图，右侧给结果卡（frame 较窄时自动收紧比例并省略结果卡）
  const ox = frame.x + 88
  const bottomPad = o.showCards === false ? 44 : 78
  const oy = frame.y + frame.h - bottomPad
  const XCM = 12 // cm
  const XU = o.XU != null ? o.XU : Math.min(34, (frame.w - 104) / XCM) // px / cm
  const FU = 72 * (XU / 34) // px / N（x 轴 0..12 cm、F 轴 0..3.0 N）
  const YMAX = 3.0
  const px = (cm) => ox + cm * XU
  const py = (F) => oy - F * FU
  // 网格（1 cm × 0.5 N）
  ctx.save()
  ctx.strokeStyle = '#E3EBF2'
  ctx.lineWidth = 1
  for (let c = 1; c <= XCM; c += 1) {
    ctx.beginPath(); ctx.moveTo(px(c), py(0)); ctx.lineTo(px(c), py(YMAX)); ctx.stroke()
  }
  for (let f = 0; f <= YMAX + 1e-9; f += 0.5) {
    ctx.beginPath(); ctx.moveTo(px(0), py(f)); ctx.lineTo(px(XCM), py(f)); ctx.stroke()
  }
  ctx.restore()
  // 坐标轴
  ctx.save()
  ctx.strokeStyle = '#37474F'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.moveTo(px(0), oy); ctx.lineTo(px(XCM) + 16, oy)
  ctx.moveTo(px(0), oy); ctx.lineTo(px(0), py(YMAX) - 18)
  ctx.stroke()
  // 箭头
  ctx.fillStyle = '#37474F'
  ctx.beginPath()
  ctx.moveTo(px(XCM) + 20, oy); ctx.lineTo(px(XCM) + 12, oy - 4); ctx.lineTo(px(XCM) + 12, oy + 4); ctx.closePath(); ctx.fill()
  ctx.beginPath()
  ctx.moveTo(px(0), py(YMAX) - 22); ctx.lineTo(px(0) - 4, py(YMAX) - 14); ctx.lineTo(px(0) + 4, py(YMAX) - 14); ctx.closePath(); ctx.fill()
  ctx.restore()
  // 刻度文字
  for (let c = 2; c <= XCM; c += 2) {
    txt(ctx, String(c), px(c), oy + 11, { color: '#455A64', fs: 9, weight: 700, align: 'center', font: MONO })
    ctx.beginPath(); ctx.moveTo(px(c), oy); ctx.lineTo(px(c), oy + 4); ctx.strokeStyle = '#37474F'; ctx.lineWidth = 1.2; ctx.stroke()
  }
  for (let f = 0.5; f <= YMAX + 1e-9; f += 0.5) {
    txt(ctx, f.toFixed(1), px(0) - 7, py(f), { color: '#455A64', fs: 9, weight: 700, align: 'right', font: MONO })
    ctx.beginPath(); ctx.moveTo(px(0) - 4, py(f)); ctx.lineTo(px(0), py(f)); ctx.strokeStyle = '#37474F'; ctx.lineWidth = 1.2; ctx.stroke()
  }
  txt(ctx, '0', px(0) - 7, oy + 11, { color: '#455A64', fs: 9, weight: 700, align: 'right', font: MONO })
  txt(ctx, 'x / cm', px(XCM) + 8, oy + 24, { color: '#1565C0', fs: 10.2, weight: 800, align: 'right' })
  txt(ctx, 'F / N', px(0) - 30, py(YMAX) - 26, { color: '#1565C0', fs: 10.2, weight: 800 })

  // 已记录数据点（逐点描出）
  const n = rows.length
  const pPts = Math.min(1, p / 0.55)
  rows.forEach((r, i) => {
    const th = n <= 1 ? 0 : (i / n) * 0.55
    if (p < th) return
    const x = px(r.x), y = py(r.F)
    ctx.beginPath()
    ctx.arc(x, y, 4.6, 0, Math.PI * 2)
    ctx.fillStyle = '#1565C0'
    ctx.fill()
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = 1.2
    ctx.stroke()
    txt(ctx, `${r.x.toFixed(1)}, ${r.F.toFixed(1)}`, x + 7, y + 10, { color: '#1565C0', fs: 7.8, weight: 700, font: MONO })
  })
  // 过原点直线（进度 0.55 → 0.8 画出）
  const k = o.k != null ? o.k : SPRING_K
  if (p > 0.55) {
    const frac = Math.min(1, (p - 0.55) / 0.25)
    const xm = XCM / 100
    const xEnd = Math.min(XCM, k * xm > YMAX ? (YMAX / k) * 100 : XCM)
    ctx.save()
    ctx.strokeStyle = '#E65100'
    ctx.lineWidth = 2.4
    ctx.beginPath()
    ctx.moveTo(px(0), py(0))
    ctx.lineTo(px(xEnd * frac), py(k * (xEnd * frac) / 100))
    ctx.stroke()
    ctx.restore()
    void pPts
  }
  // 斜率三角形（0.8 → 1）：底边 Δx = 4.00 cm，竖边 ΔF = 1.0 N（从 (4 cm, 1.0 N) 起）
  if (p > 0.8) {
    const x1 = 4, x2 = 8
    const F1 = (k * x1) / 100, F2 = (k * x2) / 100
    ctx.save()
    ctx.setLineDash([5, 3])
    ctx.strokeStyle = '#E65100'
    ctx.lineWidth = 1.8
    ctx.beginPath()
    ctx.moveTo(px(x1), py(F1)); ctx.lineTo(px(x2), py(F1)); ctx.lineTo(px(x2), py(F2))
    ctx.stroke()
    ctx.setLineDash([])
    ctx.restore()
    // Δx 标签放在底边下方（让开点旁数值标签），ΔF 标签放在竖边右侧
    txt(ctx, `Δx = ${(x2 - x1).toFixed(2)} cm`, (px(x1) + px(x2)) / 2, py(F1) + 25, { color: '#E65100', fs: 9, weight: 800, align: 'center', font: MONO })
    txt(ctx, `ΔF = ${(F2 - F1).toFixed(1)} N`, px(x2) + 10, (py(F1) + py(F2)) / 2, { color: '#E65100', fs: 9, weight: 800, font: MONO })
  }
  // 右侧结果卡：k = 25.0 N/m + 结论两行（纸面不够宽时跳过）
  const cx0 = px(XCM) + 22
  if (o.showCards !== false && cx0 < frame.x + frame.w - 120) {
    const cx = cx0
    const cw = frame.x + frame.w - 14 - cx
    const cy = frame.y + 30
    ctx.save()
    rr(ctx, cx, cy, cw, 108, 10)
    ctx.fillStyle = '#FFF3E0'
    ctx.fill()
    ctx.strokeStyle = '#FB8C00'
    ctx.lineWidth = 1.4
    ctx.stroke()
    ctx.restore()
    txt(ctx, '斜率 = 劲度系数', cx + cw / 2, cy + 22, { color: '#8A5A00', fs: 10.4, weight: 800, align: 'center' })
    txt(ctx, `k = ${k.toFixed(1)} N/m`, cx + cw / 2, cy + 50, { color: '#E65100', fs: 20, weight: 900, align: 'center', font: MONO })
    txt(ctx, `= 0.25 N/cm`, cx + cw / 2, cy + 73, { color: '#8A5A00', fs: 10.2, weight: 700, align: 'center', font: MONO })
    txt(ctx, 'k = ΔF / Δx', cx + cw / 2, cy + 92, { color: '#8A5A00', fs: 9.8, weight: 800, align: 'center', font: MONO })
    // 结论两条
    const by = cy + 128
    ctx.save()
    rr(ctx, cx, by, cw, 106, 10)
    ctx.fillStyle = '#E8F5E9'
    ctx.fill()
    ctx.strokeStyle = '#66BB6A'
    ctx.lineWidth = 1.4
    ctx.stroke()
    ctx.restore()
    txt(ctx, '结论', cx + cw / 2, by + 20, { color: '#1B5E20', fs: 11.8, weight: 900, align: 'center' })
    txt(ctx, 'F-x 图线是过原点', cx + cw / 2, by + 44, { color: '#1B5E20', fs: 10.2, weight: 800, align: 'center' })
    txt(ctx, '的倾斜直线', cx + cw / 2, by + 61, { color: '#1B5E20', fs: 10.2, weight: 800, align: 'center' })
    txt(ctx, 'F = kx', cx + cw / 2, by + 84, { color: '#1B5E20', fs: 17, weight: 900, align: 'center', font: MONO })
  }
}

/* 纸带……此处无；保留状态工具：读表行文字 */
export function rowText(n) {
  const k = clampHooks(n)
  return `${k} 只钩码 · F = ${forceN(k).toFixed(1)} N · l = ${readingCm(k).toFixed(2)} cm · x = ${stretchCm(k).toFixed(2)} cm`
}
export { L0_CM }