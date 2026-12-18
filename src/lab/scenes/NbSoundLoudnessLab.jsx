import { useEffect, useRef, useState } from 'react'
import { useCompactUI } from '../utils/compactUI'
import { chip } from './brownianRig'
import {
  FORK_FREQ, STRENGTH_MIN, STRENGTH_MAX, STRENGTH_DEFAULT,
  THREAD_CM, BALL_DIAM_MM,
  ampOf, gridsOf, ballOf, loudnessDb, strengthWord, loudWord, swingAngleRad, pendulumPeriod,
} from './soundLoudnessModel'
import { createLoudTone } from './loudTone'

/**
 * NbSoundLoudnessLab — 「响度与振幅」Tab2 自己动手：音叉 + 乒乓球写实实验台（720×480）
 *
 * 1:1 实物还原（1 cm = 8 px，全程无压缩刻度）：
 *   - 音叉：440 Hz 标准音 A4，高约 10 cm（80 px）、宽约 4.3 cm（34 px），插在木质共鸣箱上
 *   - 共鸣箱：20 × 6 cm（160 × 48 px）
 *   - 铁架台：底座 12 × 8 cm（96 px 宽），立柱 Φ6 mm 高 20 cm（160 px），横杆约 20 cm
 *   - 乒乓球：Ø40 mm（32 px），细线长 12 cm（96 px），被音叉弹开 s = 1~5 cm
 *   - 话筒：对准音叉拾音；示波器：时基 2 ms/格（满屏 20 ms，440 Hz 内 8.8 个波），纵向每格 0.15 mm
 *   - 物理模型：敲击力度 1~5 档 → 振幅 A = 0.15~0.75 mm（峰高 1~5 格），弹开 s = 1~5 cm，
 *     响度级 = 75 + 20·lg(A/0.75) → 61~75 dB；频率始终 440 Hz（音调不变）
 *   - 画面振动为高频慢放 + 放大示意；声音由 loudTone.fork 按真实频率 440 Hz 合成，电平按档位示意
 *
 * 装配顺序：音叉 → 铁架台与乒乓球 → 话筒 → 示波器；装齐后拖滑块选力度，点「▶ 敲击音叉」或点画布上的敲击锤。
 */

const DESIGN_W = 720
const DESIGN_H = 480
const FONT = '"Microsoft YaHei", sans-serif'
const MONO = '"Consolas","Courier New",monospace'

const PX_PER_CM = 8 // 1 cm = 8 px
const TABLE_Y = 124 // 桌面线（器材立足处）
const DESK_BOTTOM = 162 // 桌面木板下缘
const FORK_X = -20
const BOX_X = FORK_X - 80 // 共鸣箱 160 宽：−100..60
const BOX_W = 20 * PX_PER_CM
const BOX_H = 6 * PX_PER_CM // 48
const BOX_TOP = TABLE_Y - BOX_H // 76：共鸣箱顶面
const FORK_STEM_BOT = BOX_TOP // 76：叉柄插入共鸣箱
const FORK_TOP = BOX_TOP - 78 // −2：叉尖中心线（圆头线帽再向上 3.5 px → 外缘约 −5.5）
const FORK_UBOT = FORK_TOP + 55.5 // 53.5：U 形底部中心线（音叉总高约 10.2 cm）
const TINE_HALF = 13.5 // 叉臂中心线到音叉中心线
const PIVOT_X = 13
/* 细线长 12 cm = 96 px：把悬点抬到 y = −82，乒乓球静止时球心在 y = 14，
 * 正好贴住右叉臂的上端（叉臂外缘 −5.5 ~ 57），被弹开时摆到叉臂上部。 */
const PIVOT_Y = TABLE_Y - 206 // −82（顶卡下缘 −98，横杆在卡片下方 16 px）
const POLE_CM = 25 // 立柱 25 cm = 200 px：底座顶 y = 110 → 立柱顶 y = −90
const POLE_TOP = TABLE_Y - 14 - POLE_CM * PX_PER_CM // −90：立柱顶（在卡片下缘 −98 之下）
const BALL_R = (BALL_DIAM_MM / 10) * PX_PER_CM / 2 // Ø4 cm → r = 16 px
const THREAD_PX = THREAD_CM * PX_PER_CM // 96 px
const STAND_X = -150
const MIC_X = 165
const MIC_HEAD_Y = 46
const IMPACT_S = 0.32 // 敲击锤从桌面挥到击中左叉臂所需时间
const RETURN_S = 0.5 // 敲击后收回到桌面的时间
const CYCLE_MS = 2550 // IMPACT_S + 振动/摆动 2.2 s
/* 敲击锤：平放在共鸣箱右侧桌面上（REST），敲击时沿弧线挥到左叉臂外侧（HIT） */
const MALLET_REST = { x: 82, y: 104, ang: 0 }
const MALLET_HIT = { x: -56, y: 18, ang: 130 } // 锤头右缘约 −37 = 左叉臂外缘，正对叉臂上段
const MALLET_PATH = [
  { x: 82, y: 104 }, { x: 96, y: -44 }, { x: -90, y: -78 }, { x: -56, y: 18 },
] // 三次贝塞尔：先提起、越过头顶、从左侧落下敲击

const ORDER = ['fork', 'stand', 'mic', 'scope']
const PART_INFO = {
  fork: { name: '音叉', tip: '440 Hz 音叉（高约 10 cm、宽约 4.3 cm）+ 木质共鸣箱 20×6 cm + 橡胶敲击锤，放大声音' },
  stand: { name: '铁架台与乒乓球', tip: '底座 12×8 cm、立柱 25 cm、横杆约 20 cm；细线长 12 cm 悬挂 Ø40 mm 乒乓球，静止时贴在右叉臂上端' },
  mic: { name: '话筒', tip: '桌面话筒对准音叉拾音，把空气振动变成电信号' },
  scope: { name: '示波器', tip: '时基 2 ms/格（满屏 20 ms），纵向每格 0.15 mm；看波形峰高（振幅）' },
}
const INSTALL_MSG = {
  fork: '✓ 音叉（440 Hz，高约 10 cm）、共鸣箱（20×6 cm）和敲击锤放到桌上了：敲击时用敲击锤敲叉臂，共鸣箱放大声音。',
  stand: '✓ 铁架台和乒乓球装好了：细线长 12 cm 悬挂 Ø40 mm 乒乓球，静止时正好贴住右叉臂。',
  mic: '✓ 话筒放好了：对准音叉拾音，把振动变成电信号送给示波器。',
  scope: '✓ 示波器接好了：时基 2 ms/格（满屏 20 ms）。器材齐了！拖滑块选力度，点「▶ 敲击音叉」。',
}
const ORDER_TEXT = '音叉 → 铁架台与乒乓球 → 话筒 → 示波器'
const INIT_MSG = `先把「音叉」放到桌上（第 1 个器材）。顺序：${ORDER_TEXT}。`

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

/* ---------------- 小工具 ---------------- */
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}

function txt(ctx, text, x, y, color, fs = 10, align = 'left', weight = 700, font = FONT) {
  ctx.save()
  ctx.font = `${weight} ${fs}px ${font}`
  ctx.textAlign = align
  ctx.textBaseline = 'middle'
  ctx.fillStyle = color
  ctx.fillText(text, x, y + 0.5)
  ctx.restore()
}

function tag(ctx, x, y, text, {
  bg = 'rgba(20,32,40,0.85)', stroke = 'rgba(120,160,185,0.5)', color = '#CFD8DC', fs = 10, h = 21, padX = 9,
} = {}) {
  ctx.save()
  ctx.font = `700 ${fs}px ${FONT}`
  const w = ctx.measureText(text).width + padX * 2
  rr(ctx, x, y, w, h, h / 2)
  ctx.fillStyle = bg
  ctx.fill()
  if (stroke) {
    ctx.strokeStyle = stroke
    ctx.lineWidth = 1.1
    ctx.stroke()
  }
  ctx.fillStyle = color
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, x + padX, y + h / 2 + 0.5)
  ctx.restore()
  return w
}

function tagRight(ctx, rightX, y, text, opts = {}) {
  const { fs = 10, padX = 9 } = opts
  ctx.save()
  ctx.font = `700 ${fs}px ${FONT}`
  const w = ctx.measureText(text).width + padX * 2
  ctx.restore()
  return tag(ctx, rightX - w, y, text, opts)
}

function drawGhostBox(ctx, x, y, w, h, text, clock) {
  const a = 0.45 + 0.3 * Math.abs(Math.sin(clock * 3.2))
  ctx.save()
  ctx.setLineDash([6, 5])
  ctx.strokeStyle = `rgba(255,196,110,${a.toFixed(3)})`
  ctx.fillStyle = 'rgba(10,16,20,0.38)'
  ctx.lineWidth = 2
  rr(ctx, x - w / 2, y - h / 2, w, h, 8)
  ctx.fill()
  ctx.stroke()
  ctx.setLineDash([])
  ctx.font = `800 11px ${FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = `rgba(255,214,150,${a.toFixed(3)})`
  ctx.fillText(text, x, y)
  ctx.restore()
}

/* ================= 背景：房间 + 桌面 ================= */
function drawRoom(ctx, W, H) {
  const lx = -Math.max(360, W / 2 + 10)
  const rx = Math.max(360, W / 2 + 10)
  const top = -Math.max(240, H / 2 + 10)
  const bot = Math.max(240, H / 2 + 10)
  const g = ctx.createLinearGradient(0, top, 0, bot)
  g.addColorStop(0, '#26323B')
  g.addColorStop(0.55, '#1B242C')
  g.addColorStop(1, '#10161C')
  ctx.fillStyle = g
  ctx.fillRect(lx, top, rx - lx, bot - top)
  const rg = ctx.createRadialGradient(-30, 20, 10, -30, 20, 420)
  rg.addColorStop(0, 'rgba(255,214,150,0.15)')
  rg.addColorStop(1, 'rgba(255,214,150,0)')
  ctx.fillStyle = rg
  ctx.fillRect(lx, top, rx - lx, bot - top)
}

function drawDesk(ctx) {
  const L = -Math.max(360, 420)
  const R = -L
  /* 桌板（正视）：台面 + 前缘木纹 */
  const g = ctx.createLinearGradient(0, TABLE_Y, 0, DESK_BOTTOM)
  g.addColorStop(0, '#8F5E38')
  g.addColorStop(0.28, '#7A4C2A')
  g.addColorStop(1, '#53311A')
  ctx.fillStyle = g
  ctx.fillRect(L, TABLE_Y, R - L, DESK_BOTTOM - TABLE_Y)
  /* 台面高光 */
  const hg = ctx.createLinearGradient(0, TABLE_Y, 0, TABLE_Y + 10)
  hg.addColorStop(0, 'rgba(255,224,180,0.42)')
  hg.addColorStop(1, 'rgba(255,224,180,0)')
  ctx.fillStyle = hg
  ctx.fillRect(L, TABLE_Y, R - L, 10)
  /* 木纹 */
  ctx.save()
  ctx.strokeStyle = 'rgba(30,16,6,0.22)'
  ctx.lineWidth = 1
  for (let i = 0; i < 5; i++) {
    const y = TABLE_Y + 7 + i * 6.5
    ctx.beginPath()
    for (let x = L; x <= R; x += 24) {
      const yy = y + Math.sin(x * 0.021 + i * 1.7) * 1.4
      if (x === L) ctx.moveTo(x, yy)
      else ctx.lineTo(x, yy)
    }
    ctx.stroke()
  }
  ctx.restore()
  /* 前缘暗线 */
  ctx.fillStyle = 'rgba(16,8,3,0.5)'
  ctx.fillRect(L, DESK_BOTTOM - 4, R - L, 4)
}

/* ================= 器材绘制 ================= */

/** 共鸣箱（20×6 cm） */
function drawResonator(ctx, glow) {
  ctx.save()
  /* 底部阴影 */
  ctx.fillStyle = 'rgba(0,0,0,0.35)'
  ctx.beginPath()
  ctx.ellipse(FORK_X, TABLE_Y + 1, BOX_W / 2 + 4, 5, 0, 0, Math.PI * 2)
  ctx.fill()
  const g = ctx.createLinearGradient(0, BOX_TOP, 0, BOX_TOP + BOX_H)
  g.addColorStop(0, '#B37A47')
  g.addColorStop(0.18, '#A46A3B')
  g.addColorStop(0.7, '#85512A')
  g.addColorStop(1, '#6A3F20')
  rr(ctx, BOX_X, BOX_TOP, BOX_W, BOX_H, 5)
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#3F2512'
  ctx.lineWidth = 1.4
  ctx.stroke()
  /* 台面高光 */
  ctx.save()
  rr(ctx, BOX_X + 1, BOX_TOP + 1, BOX_W - 2, 4, 3)
  ctx.fillStyle = 'rgba(255,226,180,0.35)'
  ctx.fill()
  ctx.restore()
  /* 木纹 */
  ctx.strokeStyle = 'rgba(60,32,12,0.28)'
  ctx.lineWidth = 0.9
  for (let i = 0; i < 3; i++) {
    const y = BOX_TOP + 14 + i * 11
    ctx.beginPath()
    ctx.moveTo(BOX_X + 8, y)
    ctx.bezierCurveTo(BOX_X + 50, y - 3, BOX_X + 110, y + 3, BOX_X + BOX_W - 8, y)
    ctx.stroke()
  }
  /* 共鸣孔（音孔，正面示意，放左侧避开球弹开距离标注） */
  ctx.beginPath()
  ctx.arc(BOX_X + 16, BOX_TOP + 20, 6.5, 0, Math.PI * 2)
  ctx.fillStyle = '#2B1A0D'
  ctx.fill()
  ctx.strokeStyle = '#C98D55'
  ctx.lineWidth = 1.2
  ctx.stroke()
  /* 铭牌文字 */
  txt(ctx, '音叉共鸣箱 20×6 cm', BOX_X + 66, BOX_TOP + BOX_H - 12, '#FBE9D0', 7.8, 'center', 700)
  /* 音叉插入口 */
  rr(ctx, FORK_X - 8, BOX_TOP - 3, 16, 7, 2)
  ctx.fillStyle = '#3A2A1C'
  ctx.fill()
  ctx.strokeStyle = '#C99A63'
  ctx.lineWidth = 1
  ctx.stroke()
  if (glow > 0) {
    ctx.save()
    rr(ctx, BOX_X, BOX_TOP, BOX_W, BOX_H, 5)
    ctx.strokeStyle = `rgba(255,205,120,${(0.55 * glow).toFixed(3)})`
    ctx.lineWidth = 2.4
    ctx.stroke()
    ctx.restore()
  }
  ctx.restore()
}

/** 音叉（粗描边 U 形 + 银灰渐变 + 高光）；blur > 0 时画振动残影 */
function drawFork(ctx, blur, clock) {
  const cx = FORK_X
  const topY = FORK_TOP
  const ub = FORK_UBOT
  const r = 9.5
  const pathFork = (dx) => {
    ctx.beginPath()
    ctx.moveTo(cx - TINE_HALF + dx, topY)
    ctx.lineTo(cx - TINE_HALF + dx, ub - r)
    ctx.quadraticCurveTo(cx - TINE_HALF + dx, ub, cx - TINE_HALF + r * 0.85 + dx * 0.3, ub)
    ctx.lineTo(cx + TINE_HALF - r * 0.85 + dx * 0.3, ub)
    ctx.quadraticCurveTo(cx + TINE_HALF + dx, ub, cx + TINE_HALF + dx, ub - r)
    ctx.lineTo(cx + TINE_HALF + dx, topY)
  }
  ctx.save()
  /* 叉柄 */
  const sg = ctx.createLinearGradient(cx - 3.5, 0, cx + 3.5, 0)
  sg.addColorStop(0, '#7C8B95')
  sg.addColorStop(0.42, '#E6EDF1')
  sg.addColorStop(1, '#6C7B85')
  rr(ctx, cx - 3.5, ub + 1, 7, FORK_STEM_BOT - ub + 1, 1.5)
  ctx.fillStyle = sg
  ctx.fill()
  ctx.strokeStyle = '#3C4A54'
  ctx.lineWidth = 1.1
  ctx.stroke()

  /* 振动残影：左右偏移 ±blur */
  if (blur > 0.2) {
    for (const sgn of [-1, 1]) {
      ctx.save()
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.strokeStyle = 'rgba(190,214,228,0.30)'
      ctx.lineWidth = 6.4
      pathFork(sgn * blur)
      ctx.stroke()
      ctx.restore()
    }
  }

  /* 轮廓（深色描边 + 银色渐变内芯） */
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = '#3A4852'
  ctx.lineWidth = 9.4
  pathFork(0)
  ctx.stroke()
  const tg = ctx.createLinearGradient(cx - 20, topY, cx + 20, ub)
  tg.addColorStop(0, '#F4F8FA')
  tg.addColorStop(0.3, '#D2DDE4')
  tg.addColorStop(0.55, '#A9B7C0')
  tg.addColorStop(0.8, '#D8E2E8')
  tg.addColorStop(1, '#8FA0AB')
  ctx.strokeStyle = tg
  ctx.lineWidth = 7
  pathFork(0)
  ctx.stroke()
  /* 高光细线 */
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'
  ctx.lineWidth = 1.3
  ctx.beginPath()
  ctx.moveTo(cx - TINE_HALF - 1.6, topY + 5)
  ctx.lineTo(cx - TINE_HALF - 1.6, ub - r)
  ctx.moveTo(cx + TINE_HALF - 1.6, topY + 5)
  ctx.lineTo(cx + TINE_HALF - 1.6, ub - r)
  ctx.stroke()

  /* 敲击时叉臂旁的振动弧线（示意） */
  if (blur > 0.2) {
    const k = 0.55 + 0.45 * Math.abs(Math.sin(clock * 16))
    ctx.strokeStyle = `rgba(255,213,79,${k.toFixed(3)})`
    ctx.lineWidth = 1.6
    for (const sgn of [-1, 1]) {
      const ax = cx + sgn * 27
      for (let i = 0; i < 2; i++) {
        ctx.beginPath()
        ctx.arc(ax, topY + 18, 5 + i * 4, sgn < 0 ? Math.PI - 0.5 : -0.5, sgn < 0 ? Math.PI + 0.5 : 0.5)
        ctx.stroke()
      }
    }
  }
  ctx.restore()
}

/** 铁架台：底座 96×16（≈12×8 cm 正视厚度示意）+ 立柱 20 cm + 十字夹 + 横杆 */
function drawStand(ctx) {
  ctx.save()
  /* 底座 */
  ctx.fillStyle = 'rgba(0,0,0,0.35)'
  ctx.beginPath()
  ctx.ellipse(STAND_X, TABLE_Y + 1, 52, 4.5, 0, 0, Math.PI * 2)
  ctx.fill()
  const baseTop = TABLE_Y - 14 // 110
  const bg = ctx.createLinearGradient(0, baseTop, 0, baseTop + 16)
  bg.addColorStop(0, '#4A5864')
  bg.addColorStop(0.45, '#2E3A44')
  bg.addColorStop(1, '#1B242C')
  rr(ctx, STAND_X - 48, baseTop, 96, 16, 4)
  ctx.fillStyle = bg
  ctx.fill()
  ctx.strokeStyle = '#0E151B'
  ctx.lineWidth = 1.2
  ctx.stroke()
  rr(ctx, STAND_X - 46, baseTop + 1, 92, 3, 1.5)
  ctx.fillStyle = 'rgba(190,215,230,0.28)'
  ctx.fill()

  /* 立柱 Φ6 mm（5 px 宽）× 25 cm（200 px）：从底座到 POLE_TOP = −90 */
  const pg = ctx.createLinearGradient(STAND_X - 2.5, 0, STAND_X + 2.5, 0)
  pg.addColorStop(0, '#5E6D78')
  pg.addColorStop(0.4, '#DCE5EA')
  pg.addColorStop(1, '#586771')
  ctx.fillStyle = pg
  ctx.fillRect(STAND_X - 2.5, POLE_TOP, 5, baseTop - POLE_TOP)
  ctx.strokeStyle = '#26323A'
  ctx.lineWidth = 0.9
  ctx.strokeRect(STAND_X - 2.5, POLE_TOP, 5, baseTop - POLE_TOP)

  /* 十字夹 */
  rr(ctx, STAND_X - 9, PIVOT_Y - 8, 18, 15, 3)
  ctx.fillStyle = '#3A4854'
  ctx.fill()
  ctx.strokeStyle = '#90A4AE'
  ctx.lineWidth = 1.1
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(STAND_X - 9, PIVOT_Y, 3.4, 0, Math.PI * 2)
  ctx.fillStyle = '#FFB74D'
  ctx.fill()
  ctx.strokeStyle = '#5D4037'
  ctx.lineWidth = 0.9
  ctx.stroke()

  /* 横杆：从立柱到悬点（约 20 cm） */
  const rg = ctx.createLinearGradient(0, PIVOT_Y - 2.4, 0, PIVOT_Y + 2.4)
  rg.addColorStop(0, '#E4EBEF')
  rg.addColorStop(0.5, '#A9B7C0')
  rg.addColorStop(1, '#5E6D78')
  rr(ctx, STAND_X, PIVOT_Y - 2.4, PIVOT_X - STAND_X, 4.8, 2.2)
  ctx.fillStyle = rg
  ctx.fill()
  ctx.strokeStyle = '#2C3942'
  ctx.lineWidth = 0.9
  ctx.stroke()
  /* 悬点小环 */
  ctx.beginPath()
  ctx.arc(PIVOT_X, PIVOT_Y, 3.2, 0, Math.PI * 2)
  ctx.fillStyle = '#DCE5EA'
  ctx.fill()
  ctx.strokeStyle = '#37474F'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.restore()
}

/** 摆角：θ(t) = θmax·e^{−c(t−T/4)}·sin(2πt/T)，首个峰值正好 θmax */
function swingTheta(k, localT) {
  if (localT < 0) return 0
  const thetaMax = swingAngleRad(k)
  const T = pendulumPeriod()
  const decay = Math.exp(-1.15 * Math.max(0, localT - T / 4))
  return thetaMax * decay * Math.sin((2 * Math.PI * localT) / T)
}

function drawBall(ctx, theta, showDim, kPeak) {
  const c = Math.cos(theta)
  const sn = Math.sin(theta)
  const bx = PIVOT_X + THREAD_PX * sn
  const by = PIVOT_Y + THREAD_PX * c
  const restX = PIVOT_X
  const restY = PIVOT_Y + THREAD_PX
  ctx.save()
  /* 细线：从悬点到球面 */
  ctx.strokeStyle = '#D7C9B8'
  ctx.lineWidth = 1.1
  ctx.beginPath()
  ctx.moveTo(PIVOT_X, PIVOT_Y)
  ctx.lineTo(bx - BALL_R * sn, by - BALL_R * c)
  ctx.stroke()

  if (showDim && kPeak && Math.abs(bx - restX) > 2) {
    /* 静止位置虚影 */
    ctx.save()
    ctx.setLineDash([3, 3])
    ctx.strokeStyle = 'rgba(200,220,235,0.5)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.arc(restX, restY, BALL_R, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
    /* 弹开距离标注 */
    const y = restY + BALL_R + 12
    ctx.strokeStyle = '#FFD54F'
    ctx.fillStyle = '#FFD54F'
    ctx.lineWidth = 1.2
    ctx.save()
    ctx.setLineDash([2.5, 2.5])
    ctx.beginPath()
    ctx.moveTo(restX, restY + BALL_R)
    ctx.lineTo(restX, y + 3)
    ctx.moveTo(bx, by + BALL_R)
    ctx.lineTo(bx, y + 3)
    ctx.stroke()
    ctx.restore()
    ctx.beginPath()
    ctx.moveTo(restX + 1, y)
    ctx.lineTo(bx - 1, y)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(bx, y)
    ctx.lineTo(bx - 4.5, y - 2.6)
    ctx.lineTo(bx - 4.5, y + 2.6)
    ctx.closePath()
    ctx.fill()
    txt(ctx, `s = ${ballOf(kPeak)} cm`, (restX + bx) / 2, y + 10, '#FFD54F', 7.6, 'center', 800, MONO)
  }

  /* 乒乓球（Ø40 mm） */
  const g = ctx.createRadialGradient(bx - BALL_R * 0.35, by - BALL_R * 0.4, BALL_R * 0.12, bx, by, BALL_R * 1.05)
  g.addColorStop(0, '#FFFFFF')
  g.addColorStop(0.55, '#FBF4E4')
  g.addColorStop(1, '#D6C4A2')
  ctx.beginPath()
  ctx.arc(bx, by, BALL_R, 0, Math.PI * 2)
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#7A6648'
  ctx.lineWidth = 1.3
  ctx.stroke()
  /* 球面接缝 */
  ctx.beginPath()
  ctx.arc(bx, by, BALL_R * 0.62, -0.5, 0.7)
  ctx.strokeStyle = 'rgba(160,130,88,0.5)'
  ctx.lineWidth = 0.9
  ctx.stroke()
  ctx.restore()
}

/** 桌面话筒：Ø22 px 音头 + 立杆 + 底座 */
function drawMic(ctx, clock, active) {
  ctx.save()
  /* 底座 */
  ctx.fillStyle = 'rgba(0,0,0,0.35)'
  ctx.beginPath()
  ctx.ellipse(MIC_X, TABLE_Y + 1, 18, 4, 0, 0, Math.PI * 2)
  ctx.fill()
  const bg = ctx.createLinearGradient(MIC_X - 16, 0, MIC_X + 16, 0)
  bg.addColorStop(0, '#2A343C')
  bg.addColorStop(0.4, '#5C6B76')
  bg.addColorStop(1, '#232C33')
  rr(ctx, MIC_X - 16, TABLE_Y - 6, 32, 7, 3.5)
  ctx.fillStyle = bg
  ctx.fill()
  ctx.strokeStyle = '#0F171D'
  ctx.lineWidth = 1
  ctx.stroke()
  /* 立杆 */
  const pg = ctx.createLinearGradient(MIC_X - 3, 0, MIC_X + 3, 0)
  pg.addColorStop(0, '#4C5A64')
  pg.addColorStop(0.45, '#C8D3DA')
  pg.addColorStop(1, '#47545E')
  ctx.fillStyle = pg
  ctx.fillRect(MIC_X - 2.8, MIC_HEAD_Y + 10, 5.6, TABLE_Y - 6 - (MIC_HEAD_Y + 10))
  ctx.strokeStyle = '#202A31'
  ctx.lineWidth = 0.8
  ctx.strokeRect(MIC_X - 2.8, MIC_HEAD_Y + 10, 5.6, TABLE_Y - 6 - (MIC_HEAD_Y + 10))
  /* 音头（Ø22 px） */
  const hg = ctx.createRadialGradient(MIC_X - 3, MIC_HEAD_Y - 4, 1, MIC_X, MIC_HEAD_Y, 12)
  hg.addColorStop(0, '#7A8A96')
  hg.addColorStop(0.6, '#3A4750')
  hg.addColorStop(1, '#161E24')
  ctx.beginPath()
  ctx.arc(MIC_X, MIC_HEAD_Y, 11, 0, Math.PI * 2)
  ctx.fillStyle = hg
  ctx.fill()
  ctx.strokeStyle = '#0D1419'
  ctx.lineWidth = 1.3
  ctx.stroke()
  /* 网罩小孔 */
  ctx.fillStyle = 'rgba(200,220,230,0.35)'
  for (let i = -2; i <= 2; i++) {
    for (let j = -2; j <= 2; j++) {
      const dx = i * 3.6
      const dy = j * 3.6
      if (dx * dx + dy * dy < 85) {
        ctx.beginPath()
        ctx.arc(MIC_X + dx - 1, MIC_HEAD_Y + dy - 1, 0.7, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }
  /* 拾音声波（朝左，面向音叉） */
  if (active) {
    const k = 0.55 + 0.45 * Math.abs(Math.sin(clock * 13))
    ctx.strokeStyle = '#80D8FF'
    for (let i = 0; i < 3; i++) {
      ctx.globalAlpha = (0.85 - i * 0.2) * k
      ctx.lineWidth = 1.7
      ctx.beginPath()
      ctx.arc(MIC_X, MIC_HEAD_Y, 17 + i * 7, Math.PI - 0.5, Math.PI + 0.5)
      ctx.stroke()
    }
    ctx.globalAlpha = 1
  }
  ctx.restore()
}

/* ================= 敲击锤（橡胶锤头 + 木柄） ================= */
function bezier3(t) {
  const [p0, p1, p2, p3] = MALLET_PATH
  const u = 1 - t
  const a = u * u * u
  const b = 3 * u * u * t
  const c = 3 * u * t * t
  const d = t * t * t
  return {
    x: a * p0.x + b * p1.x + c * p2.x + d * p3.x,
    y: a * p0.y + b * p1.y + c * p2.y + d * p3.y,
  }
}

/** 敲击锤姿态：localT 为相对“点敲击”时刻的秒数；返回锤头中心 (x, y)、手柄方向角 ang（度） */
function malletPose(localT) {
  const smooth = u => u * u * (3 - 2 * u)
  if (localT < 0 || localT >= IMPACT_S + RETURN_S) {
    return { x: MALLET_REST.x, y: MALLET_REST.y, ang: MALLET_REST.ang, swinging: false, hit: false }
  }
  if (localT < IMPACT_S) {
    const u = localT / IMPACT_S
    const e = Math.pow(u, 1.5) // 加速挥下
    const p = bezier3(e)
    return { x: p.x, y: p.y, ang: MALLET_HIT.ang * e, swinging: true, hit: false }
  }
  const v = (localT - IMPACT_S) / RETURN_S
  const e = 1 - smooth(v) // 从击中点沿原弧线收回桌面
  const p = bezier3(e)
  return { x: p.x, y: p.y, ang: MALLET_HIT.ang * e, swinging: true, hit: v < 0.14 }
}

function drawMallet(ctx, pose, clock) {
  const { x, y, ang, swinging, hit } = pose
  ctx.save()
  /* 桌面接触阴影（静止放在桌上时） */
  if (!swinging) {
    ctx.fillStyle = 'rgba(0,0,0,0.35)'
    ctx.beginPath()
    ctx.ellipse(MALLET_REST.x + 10, TABLE_Y + 1, 42, 3.4, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  /* 挥动轨迹虚线 */
  if (swinging) {
    ctx.strokeStyle = 'rgba(255,214,150,0.26)'
    ctx.lineWidth = 1.8
    ctx.setLineDash([4, 4])
    ctx.beginPath()
    for (let i = 0; i <= 12; i++) {
      const p = bezier3(i / 12)
      if (i === 0) ctx.moveTo(p.x, p.y)
      else ctx.lineTo(p.x, p.y)
    }
    ctx.stroke()
    ctx.setLineDash([])
  }

  ctx.translate(x, y)
  ctx.rotate((ang * Math.PI) / 180)
  /* 木柄（沿 +x 方向，长 62 px ≈ 7.8 cm） */
  const hg = ctx.createLinearGradient(0, -4.5, 0, 4.5)
  hg.addColorStop(0, '#E2B57C')
  hg.addColorStop(0.5, '#C08A52')
  hg.addColorStop(1, '#8A5A30')
  rr(ctx, 5, -4.2, 62, 8.4, 4)
  ctx.fillStyle = hg
  ctx.fill()
  ctx.strokeStyle = '#4A2C14'
  ctx.lineWidth = 1.1
  ctx.stroke()
  /* 柄尾握把圆头 */
  ctx.beginPath()
  ctx.arc(67, 0, 5.2, 0, Math.PI * 2)
  ctx.fillStyle = '#B67E47'
  ctx.fill()
  ctx.stroke()
  /* 金属箍 */
  rr(ctx, 10, -5, 4.5, 10, 1.5)
  ctx.fillStyle = '#9AA8B2'
  ctx.fill()
  ctx.strokeStyle = '#3A4852'
  ctx.lineWidth = 0.8
  ctx.stroke()
  /* 橡胶锤头（20 × 34 px，深灰橡胶 + 高光） */
  const rg = ctx.createLinearGradient(-10, -17, 10, 17)
  rg.addColorStop(0, '#5A6771')
  rg.addColorStop(0.45, '#37434C')
  rg.addColorStop(1, '#1B242B')
  rr(ctx, -10, -17, 20, 34, 6)
  ctx.fillStyle = rg
  ctx.fill()
  ctx.strokeStyle = '#0D1318'
  ctx.lineWidth = 1.3
  ctx.stroke()
  /* 高光条 + 胶面凹槽 */
  rr(ctx, -6.5, -13, 4, 26, 2)
  ctx.fillStyle = 'rgba(210,230,245,0.28)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(10,15,20,0.55)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(-8, 0)
  ctx.lineTo(8, 0)
  ctx.stroke()
  ctx.restore()

  /* 击中瞬间：左叉臂外缘的小冲击线 */
  if (hit) {
    ctx.save()
    const ax = FORK_X - TINE_HALF - 3.5 // 左叉臂外缘 x = −37
    ctx.strokeStyle = 'rgba(255,213,79,0.95)'
    ctx.lineWidth = 1.6
    const k = 0.8 + 0.2 * Math.sin(clock * 40)
    for (let i = 0; i < 5; i++) {
      const a = ((-70 + i * 35) * Math.PI) / 180
      ctx.beginPath()
      ctx.moveTo(ax + Math.cos(a) * 3, MALLET_HIT.y + Math.sin(a) * 3)
      ctx.lineTo(ax + Math.cos(a) * (7 + (i % 2) * 2.5) * k, MALLET_HIT.y + Math.sin(a) * (7 + (i % 2) * 2.5) * k)
      ctx.stroke()
    }
    ctx.restore()
  }
}

/* ================= 顶部两张卡：示波器 + 响度计 ================= */
function drawScopeCard(ctx, s, activeK) {
  const x0 = -344
  const y0 = -180
  const cw = 324
  const ch = 82
  ctx.save()
  rr(ctx, x0, y0, cw, ch, 10)
  const pg = ctx.createLinearGradient(0, y0, 0, y0 + ch)
  pg.addColorStop(0, '#16252F')
  pg.addColorStop(1, '#0B1319')
  ctx.fillStyle = pg
  ctx.fill()
  ctx.strokeStyle = 'rgba(120,160,185,0.45)'
  ctx.lineWidth = 1.2
  ctx.stroke()

  txt(ctx, '📟 示波器（话筒拾音 · 波形）', x0 + 12, y0 + 12, '#CFE3F2', 9.8, 'left', 800)
  const kShow = activeK != null ? activeK : (s.last ? s.last.k : null)
  const live = activeK != null
  txt(ctx, kShow ? `峰高 A = ${kShow} 格` : '待机', x0 + cw - 12, y0 + 12, live ? '#FFD54F' : (kShow ? '#B9F6CA' : '#78909C'), 8.6, 'right', 800)

  /* 屏幕 */
  const sx = x0 + 10
  const sy = y0 + 21
  const sw = cw - 20
  const sh = 48
  const DY = 4.4 // 纵向每格 4.4 px（0.15 mm/格，峰高最大 5 格 = 22 px，屏半高 24 px）
  rr(ctx, sx, sy, sw, sh, 5)
  const sg = ctx.createLinearGradient(0, sy, 0, sy + sh)
  sg.addColorStop(0, '#0D231B')
  sg.addColorStop(1, '#06100C')
  ctx.fillStyle = sg
  ctx.fill()
  ctx.strokeStyle = 'rgba(110,210,160,0.55)'
  ctx.lineWidth = 1.1
  ctx.stroke()

  const iy = sy + sh / 2
  ctx.save()
  rr(ctx, sx + 1, sy + 1, sw - 2, sh - 2, 4.5)
  ctx.clip()
  /* 网格：横向 10 格（2 ms/格），纵向每 4.4 px 一格（0.15 mm/格） */
  ctx.strokeStyle = 'rgba(110,220,160,0.13)'
  ctx.lineWidth = 0.8
  for (let i = 1; i < 10; i++) {
    const gx = sx + (sw * i) / 10
    ctx.beginPath()
    ctx.moveTo(gx, sy)
    ctx.lineTo(gx, sy + sh)
    ctx.stroke()
  }
  for (let d = 1; d <= 5; d++) {
    for (const sgn of [-1, 1]) {
      const gy = iy + sgn * d * DY
      if (gy > sy + 1 && gy < sy + sh - 1) {
        ctx.beginPath()
        ctx.moveTo(sx, gy)
        ctx.lineTo(sx + sw, gy)
        ctx.stroke()
      }
    }
  }
  ctx.strokeStyle = 'rgba(110,220,160,0.32)'
  ctx.lineWidth = 0.9
  ctx.beginPath()
  ctx.moveTo(sx, iy)
  ctx.lineTo(sx + sw, iy)
  ctx.stroke()

  if (kShow && (live || !s.vib)) {
    const amp = DY * kShow
    const wx = sx + 4
    const ww = sw - 8
    ctx.strokeStyle = '#7CFFB2'
    ctx.lineWidth = 1.9
    ctx.lineJoin = 'round'
    ctx.shadowColor = '#7CFFB2'
    ctx.shadowBlur = 8
    ctx.beginPath()
    const steps = Math.ceil(ww)
    for (let i = 0; i <= steps; i++) {
      const px = wx + (ww * i) / steps
      const tt = ((px - wx) / ww) * 0.02
      const yy = iy - amp * Math.sin(2 * Math.PI * FORK_FREQ * tt)
      if (i === 0) ctx.moveTo(px, yy)
      else ctx.lineTo(px, yy)
    }
    ctx.stroke()
    ctx.shadowBlur = 0
    /* 底部时间角标：加深色半透明底托，避免大振幅时波谷压字 */
    const pillText = (text, align) => {
      ctx.save()
      ctx.font = `700 6.2px ${MONO}`
      const tw = ctx.measureText(text).width
      const px = align === 'left' ? sx + 5 : sx + sw - 5 - tw
      rr(ctx, px - 3, sy + sh - 14, tw + 6, 11, 3)
      ctx.fillStyle = 'rgba(5,13,10,0.8)'
      ctx.fill()
      ctx.fillStyle = 'rgba(205,235,215,0.92)'
      ctx.textAlign = 'left'
      ctx.textBaseline = 'middle'
      ctx.fillText(text, px, sy + sh - 8)
      ctx.restore()
    }
    pillText('0 ms', 'left')
    pillText('20 ms · 8.8 个波', 'right')
  } else {
    ctx.strokeStyle = 'rgba(124,255,178,0.55)'
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.moveTo(sx + 6, iy)
    ctx.lineTo(sx + sw - 6, iy)
    ctx.stroke()
    txt(ctx, '点「▶ 敲击音叉」看波形', sx + sw / 2, iy - 11, 'rgba(170,210,190,0.8)', 8.0, 'center', 700)
  }
  ctx.restore()

  txt(ctx, '时基 2 ms/格（满屏 20 ms）· 峰高看振幅，疏密看频率（440 Hz）', x0 + cw / 2, y0 + ch - 7, '#8AA4B5', 7.4, 'center', 600)
  ctx.restore()
}

function drawLoudCard(ctx, s) {
  const x0 = 0
  const y0 = -180
  const cw = 344
  const ch = 82
  const last = s.last
  const kCur = last ? last.k : null
  const dbNow = last ? Math.round(last.db) : null
  const live = !!s.vib
  ctx.save()
  rr(ctx, x0, y0, cw, ch, 10)
  const pg = ctx.createLinearGradient(0, y0, 0, y0 + ch)
  pg.addColorStop(0, '#16252F')
  pg.addColorStop(1, '#0B1319')
  ctx.fillStyle = pg
  ctx.fill()
  ctx.strokeStyle = live ? 'rgba(255,183,77,0.75)' : 'rgba(120,160,185,0.45)'
  ctx.lineWidth = live ? 1.8 : 1.2
  ctx.stroke()

  txt(ctx, '🔊 响度计：振幅 ↔ 响度', x0 + 12, y0 + 12, '#CFE3F2', 9.8, 'left', 800)
  txt(ctx, `音叉 ${FORK_FREQ} Hz（音调不变）`, x0 + cw - 12, y0 + 12, '#90A4AE', 7.4, 'right', 700)

  if (kCur) {
    txt(ctx, `敲击力度：${kCur} 档（${strengthWord(kCur)}）`, x0 + 12, y0 + 28, '#B0BEC5', 8.4, 'left', 700)
    txt(ctx, `音叉振幅 A = ${ampOf(kCur)} mm（峰高 ${gridsOf(kCur)} 格）`, x0 + 12, y0 + 41, '#B0BEC5', 8.4, 'left', 700)
  } else {
    txt(ctx, `敲击力度：— 档（拖滑块选 ${STRENGTH_MIN}~${STRENGTH_MAX} 档）`, x0 + 12, y0 + 28, '#B0BEC5', 8.4, 'left', 700)
    txt(ctx, '音叉振幅 A = — （峰高 — 格）', x0 + 12, y0 + 41, '#B0BEC5', 8.4, 'left', 700)
  }

  if (last) {
    ctx.save()
    ctx.font = `800 18.5px ${MONO}`
    const fw = ctx.measureText(`${dbNow}`).width
    ctx.restore()
    txt(ctx, `${dbNow}`, x0 + 12, y0 + 60, '#69F0AE', 18.5, 'left', 800, MONO)
    txt(ctx, 'dB', x0 + 12 + fw + 4, y0 + 62.5, '#69F0AE', 9.5, 'left', 800, MONO)
    txt(ctx, '近似响度级', x0 + 12 + fw + 24, y0 + 63, '#78909C', 7.6, 'left', 700)
    txt(ctx, `响度：${last.word} · 弹开 ${last.ball} cm`, x0 + cw - 12, y0 + 60, '#FFD54F', 8.8, 'right', 800)
  } else {
    txt(ctx, '— —', x0 + 12, y0 + 60, '#78909C', 14, 'left', 800, MONO)
    txt(ctx, '调好力度，点「▶ 敲击音叉」或点敲击锤', x0 + 56, y0 + 61, '#90A4AE', 8.4, 'left', 700)
  }
  txt(ctx, '敲得越用力 → 振幅越大 → 响度越大（频率不变，音调不变）', x0 + 12, y0 + ch - 7, '#78909C', 7.4, 'left', 600)
  ctx.restore()
}

/* ================= 场景总绘制 ================= */
function summaryText(s) {
  if (s.phase === 'build') return '先把器材按顺序装好：音叉 → 铁架台与乒乓球 → 话筒 → 示波器'
  const vib = s.vib
  if (vib) return `正在敲击 ${vib.k} 档：敲击锤敲音叉 → 振幅 ${ampOf(vib.k)} mm → 乒乓球弹开 ${ballOf(vib.k)} cm → 约 ${loudnessDb(vib.k)} dB · 听一听响度`
  if (s.last) return `${s.last.k} 档：A = ${s.last.A} mm，乒乓球弹开 ${s.last.ball} cm，约 ${s.last.db} dB（响度${s.last.word}）；敲得越重 → 振幅越大 → 响度越大`
  return '拖动滑块选敲击力度（1~5 档），点「▶ 敲击音叉」或点敲击锤：听响度、看振幅 A 与乒乓球的弹开距离 s'
}

function drawScene(ctx, s, W, clock) {
  const inst = s.installed
  const ox = W > 760 ? 110 : 0
  const vib = s.vib
  /* 挥锤 → 击中（t0 + IMPACT_S）后音叉才开始振动、乒乓球才被弹开、示波器才出波 */
  const sinceClick = vib ? clock - vib.t0 : -1
  const vibT = vib ? sinceClick - IMPACT_S : -1
  const vibrating = !!vib && vibT >= 0
  const activeK = vibrating ? vib.k : null

  drawRoom(ctx, W, DESIGN_H)
  drawDesk(ctx)

  /* ---- 桌面器材（按安装顺序） ---- */
  if (inst.fork) {
    const blur = vibrating ? 1.2 + vib.k * 0.62 * (0.75 + 0.25 * Math.sin(clock * 22)) : 0
    drawResonator(ctx, vibrating ? 0.5 + 0.5 * Math.abs(Math.sin(clock * 14)) : 0)
    drawFork(ctx, blur, clock)
    txt(ctx, `${FORK_FREQ} Hz 音叉`, -142, 6, '#FFE9C8', 8.4, 'left', 800)
    txt(ctx, '高约 10 cm', -142, 20, '#90A4AE', 7.4, 'left', 600)
  }
  if (inst.stand) {
    drawStand(ctx)
    const theta = vibrating ? swingTheta(vib.k, vibT) : 0
    const kPeak = vib ? vib.k : (s.last ? s.last.k : null)
    drawBall(ctx, theta, true, kPeak)
  }
  if (inst.fork) {
    /* 敲击锤：放在共鸣箱右侧桌面，敲击时沿弧线挥上去敲左叉臂 */
    const pose = malletPose(vib ? sinceClick : (s.last ? 99 : -1))
    drawMallet(ctx, pose, clock)
    txt(ctx, '敲击锤', MALLET_REST.x + 22, TABLE_Y + 16, '#FBE9D0', 8.2, 'center', 800)
  }
  if (inst.mic) {
    drawMic(ctx, clock, vibrating)
    txt(ctx, '话筒', MIC_X + 20, MIC_HEAD_Y, '#FFE0B2', 8.6, 'left', 800)
  }

  /* ---- 顶部两张卡：示波器 + 响度计 ---- */
  if (inst.scope) {
    drawScopeCard(ctx, s, activeK)
    drawLoudCard(ctx, s)
  } else {
    drawGhostBox(ctx, -182, -139, 324, 82, '示波器（看波形）', clock)
    drawGhostBox(ctx, 172, -139, 344, 82, '响度计（dB / 振幅）', clock)
  }

  /* ---- 未安装器材的幽灵框 ---- */
  if (!inst.fork) drawGhostBox(ctx, FORK_X, 36, 80, 140, '音叉 440 Hz', clock)
  if (!inst.stand) drawGhostBox(ctx, -122, 16, 156, 204, '铁架台 + 乒乓球', clock)
  if (!inst.mic) drawGhostBox(ctx, MIC_X + 2, 62, 56, 112, '话筒', clock)

  /* ---- 底部说明两行 ---- */
  txt(ctx, `音叉 ${FORK_FREQ} Hz（标准音 A4）· 共鸣箱 20×6 cm · 乒乓球 Ø40 mm（细线长 ${THREAD_CM} cm）· 1 cm = ${PX_PER_CM} px（全程 1:1）`, 0, 184, '#CFD8DC', 9.2, 'center', 700)
  txt(ctx, `拖动滑块选敲击力度 ${STRENGTH_MIN}~${STRENGTH_MAX} 档，点「▶ 敲击音叉」或点击画布上的敲击锤 · 画面振动为放大慢放示意，声音为真实频率`, 0, 200, '#78909C', 8.1, 'center', 600)

  /* ---- 顶部阶段标题 ---- */
  const count = ORDER.filter(k => inst[k]).length
  const head = s.phase === 'build'
    ? `① 装器材（${count}/4）：按顺序点右侧器材台卡片`
    : vib
      ? '② 敲击中：敲击锤敲叉臂 → 乒乓球被弹开 → 话筒拾音 → 示波器看振幅'
      : s.last
        ? '② 对比不同力度：拖滑块改力度，再敲击看振幅与 dB'
        : '② 调好力度，点「▶ 敲击音叉」（或点画布上的敲击锤）：听响度、看振幅'
  txt(ctx, head, -344 + ox, -214, '#E8F1F6', 13, 'left', 800)
  txt(
    ctx,
    s.phase === 'build'
      ? `装配顺序：${ORDER_TEXT}`
      : '响度由振幅决定：振幅越大，响度越大（440 Hz 音叉：只变振幅、不变频率）· 1 cm = 8 px（全程 1:1）',
    -344 + ox, -194, '#90A4AE', 9.2, 'left', 600,
  )
  tagRight(ctx, 344, -222, vib ? '● 敲击中' : s.last ? '● 已测 · 可换力度' : '○ 待敲击', {
    bg: vib ? 'rgba(255,152,0,0.45)' : s.last ? 'rgba(27,94,32,0.55)' : 'rgba(38,50,56,0.7)',
    stroke: vib ? '#FFB74D' : s.last ? '#66BB6A' : 'rgba(120,144,156,0.5)',
    color: vib ? '#FFE0B2' : s.last ? '#B9F6CA' : '#90A4AE',
    fs: 9.4, h: 19,
  })

  /* ---- 底部结论胶囊 ---- */
  const sum = summaryText(s)
  ctx.save()
  ctx.font = `700 10.3px ${FONT}`
  const rawW = ctx.measureText(sum).width
  const sumFs = rawW + 32 > 696 ? Math.max(7.2, (10.3 * (696 - 32)) / rawW) : 10.3
  ctx.font = `700 ${sumFs}px ${FONT}`
  const sumW = Math.min(696, ctx.measureText(sum).width + 32)
  ctx.restore()
  chip(ctx, 0, 220, sumW, 26, sum, {
    fill: 'rgba(10,16,20,0.9)',
    stroke: 'rgba(120,160,185,0.45)',
    color: '#DCE8F0',
    fs: sumFs,
  })
}

/* ================= React 组件 ================= */

export default function NbSoundLoudnessLab() {
  const canvasRef = useRef(null)
  const animRef = useRef(null)
  const toneRef = useRef(null)
  const compact = useCompactUI()
  const [portrait, setPortrait] = useState(() => typeof window !== 'undefined'
    && window.matchMedia('(orientation: portrait)').matches)
  const [, setUi] = useState(0)
  const bump = () => setUi(v => v + 1)
  const lastKey = useRef('')
  const R_ = useRef({ k: 1, W: DESIGN_W, H: DESIGN_H })

  const S_ = useRef({
    phase: 'build',
    installed: { fork: false, stand: false, mic: false, scope: false },
    msg: INIT_MSG,
    k: STRENGTH_DEFAULT,
    clock: 0,
    vib: null,
    last: null,
    rows: [],
  })

  function getTone() {
    if (!toneRef.current) toneRef.current = createLoudTone()
    return toneRef.current
  }

  useEffect(() => {
    const onResize = () => setPortrait(window.matchMedia('(orientation: portrait)').matches)
    window.addEventListener('resize', onResize)
    window.addEventListener('orientationchange', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      window.removeEventListener('orientationchange', onResize)
    }
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    const R = R_
    const resize = () => {
      const width = canvas.clientWidth
      const height = canvas.clientHeight
      if (!width || !height) return
      const dpr = Math.min(devicePixelRatio || 1, 2)
      canvas.width = width * dpr
      canvas.height = height * dpr
      const k = Math.min(width / DESIGN_W, height / DESIGN_H) || 1
      R.current.k = k
      ctx.setTransform(dpr * k, 0, 0, dpr * k, 0, 0)
      R.current.W = width / k
      R.current.H = height / k
    }
    resize()
    window.addEventListener('resize', resize)

    const loop = (now) => {
      const s = S_.current
      s.clock = now / 1000

      if (s.vib && (s.clock - s.vib.t0) * 1000 >= CYCLE_MS) {
        s.vib = null
      }

      ctx.save()
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.restore()
      ctx.save()
      ctx.translate(R.current.W / 2, R.current.H / 2)
      drawScene(ctx, s, R.current.W, now / 1000)
      ctx.restore()

      const count = ORDER.filter(k => s.installed[k]).length
      const key = `${s.phase}|${count}|${s.msg}|${s.vib ? 'v' + s.vib.k : ''}|${s.last ? s.last.k : ''}|${s.k}|${s.rows.length}`
      if (key !== lastKey.current) {
        lastKey.current = key
        bump()
      }
      animRef.current = requestAnimationFrame(loop)
    }
    animRef.current = requestAnimationFrame(loop)
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => resize()) : null
    if (ro) ro.observe(canvas)
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current)
      window.removeEventListener('resize', resize)
      if (ro) ro.disconnect()
      if (toneRef.current) toneRef.current.close()
      toneRef.current = null
    }
  }, [])

  /* ---------------- 操作 ---------------- */

  function setK(v) {
    const s = S_.current
    const k = clamp(Math.round(v), STRENGTH_MIN, STRENGTH_MAX)
    if (k === s.k) return
    s.k = k
    s.vib = null
    s.last = null
    s.msg = `敲击力度调到 ${k} 档（${strengthWord(k)}）：点「▶ 敲击音叉」，比较振幅与响度。`
    bump()
  }

  function strike() {
    const s = S_.current
    if (s.phase !== 'run') return
    const k = s.k
    const tone = getTone()
    tone.unlock()
    tone.fork(k / STRENGTH_MAX, { delay: IMPACT_S })
    const A = ampOf(k)
    const sCm = ballOf(k)
    const db = loudnessDb(k)
    const word = loudWord(db)
    const sw = strengthWord(k)
    /* 用当前真实时刻作 t0（不用上一帧的 s.clock，避免低帧率下首帧就跳过挥锤过程） */
    s.vib = { t0: performance.now() / 1000, k }
    s.last = { k, A, ball: sCm, db, word, sw }
    const row = {
      key: `k:${k}`, k: `${k} 档`, amp: `${A} mm`, ball: `${sCm} cm`, db: `${db} dB`,
    }
    const i = s.rows.findIndex(r => r.key === row.key)
    if (i >= 0) s.rows[i] = row
    else s.rows.push(row)
    s.rows.sort((a, b) => parseFloat(a.k) - parseFloat(b.k))
    s.msg = `♪ 敲击 ${k} 档（${sw}）：振幅 A = ${A} mm → 乒乓球弹开 ${sCm} cm → 约 ${db} dB（响度${word}）。`
    bump()
  }

  function installPart(key) {
    const s = S_.current
    if (s.phase !== 'build' || s.installed[key]) return
    const next = ORDER.find(k => !s.installed[k])
    if (key !== next) {
      s.msg = `「${PART_INFO[key].name}」先等等：要先装「${PART_INFO[next].name}」（第 ${ORDER.indexOf(next) + 1} 个）。顺序是 ${ORDER_TEXT}。`
      bump()
      return
    }
    s.installed[key] = true
    s.msg = INSTALL_MSG[key]
    const left = ORDER.filter(k => !s.installed[k])
    if (!left.length) s.phase = 'run'
    bump()
  }

  function resetAll() {
    const s = S_.current
    s.phase = 'build'
    s.installed = { fork: false, stand: false, mic: false, scope: false }
    s.msg = INIT_MSG
    s.k = STRENGTH_DEFAULT
    s.vib = null
    s.last = null
    s.rows = []
    if (toneRef.current) toneRef.current.stop()
    lastKey.current = ''
    bump()
  }

  /* ---------------- 画布指针：点音叉 / 共鸣箱 / 乒乓球 → 敲击 ---------------- */
  function toDesign(e) {
    const c = canvasRef.current
    const r = c.getBoundingClientRect()
    const k = R_.current.k || 1
    return { x: (e.clientX - r.left - r.width / 2) / k, y: (e.clientY - r.top - r.height / 2) / k }
  }

  const inStrikeZone = (p) => {
    const onTines = p.x >= FORK_X - 30 && p.x <= FORK_X + 30 && p.y >= -16 && p.y <= 78
    const onBox = p.x >= BOX_X - 4 && p.x <= BOX_X + BOX_W + 4 && p.y >= BOX_TOP - 6 && p.y <= TABLE_Y + 4
    const onBall = Math.hypot(p.x - PIVOT_X, p.y - (PIVOT_Y + THREAD_PX)) <= BALL_R + 8
    const onMallet = p.x >= 64 && p.x <= 158 && p.y >= 78 && p.y <= TABLE_Y + 6
    return onTines || onBox || onBall || onMallet
  }

  const onClick = (e) => {
    const s = S_.current
    if (s.phase !== 'run') return
    if (inStrikeZone(toDesign(e))) strike()
  }

  const onMove = (e) => {
    const c = canvasRef.current
    const s = S_.current
    if (!c) return
    if (s.phase !== 'run') {
      c.style.cursor = 'default'
      return
    }
    c.style.cursor = inStrikeZone(toDesign(e)) ? 'pointer' : 'default'
  }

  /* ---------------- 渲染 ---------------- */
  const s = S_.current
  const inst = s.installed
  const nextPart = ORDER.find(k => !inst[k])
  const compactSide = compact && !portrait
  const rows = s.rows
  const doneAll = rows.length >= 3
  const vib = !!s.vib
  const last = s.last

  const statusHeading = s.phase === 'build'
    ? (ORDER.filter(k => inst[k]).length === 0 ? '🔧 先装「音叉」' : '🔧 装配中')
    : vib
      ? '♪ 正在敲击'
      : last ? '✓ 已测得响度' : '✓ 已装好 · 待敲击'

  return (
    <div className="lou" style={{ ...styles.wrap, ...(compact && portrait ? styles.wrapStack : null) }}>
      <div className="lou-canvas" style={{ ...styles.pane, ...(compact && portrait ? styles.paneStack : null) }}>
        <div style={styles.canvasWrap}>
          <canvas
            ref={canvasRef}
            style={styles.canvas}
            onClick={onClick}
            onPointerMove={onMove}
            onPointerLeave={() => {
              const c = canvasRef.current
              if (c) c.style.cursor = 'default'
            }}
          />
        </div>
      </div>

      <aside
        className="lou-bench"
        style={{
          ...styles.bench,
          ...(compact ? (portrait ? styles.benchStack : styles.benchCompact) : null),
        }}
      >
        <div style={styles.benchHead}>
          <span style={{ ...styles.benchTitle, ...(compact ? { fontSize: 12 } : null) }}>🧰 器材台</span>
          <span style={{ ...styles.benchSub, ...(compact ? { fontSize: 9 } : null) }}>
            {s.phase === 'build' ? (compact ? '按顺序点卡片装配' : '按顺序点卡片装到实验台') : (compact ? '选力度 · 点敲击' : '选力度、敲音叉、看读数')}
          </span>
        </div>

        <div style={{ ...styles.palGrid, ...(compact ? { gap: 4 } : null) }}>
          {ORDER.map(k => {
            const p = PART_INFO[k]
            const on = !!inst[k]
            const isNext = !on && k === nextPart && s.phase === 'build'
            const base = compact
              ? (on ? styles.palCardOnSmall : styles.palCardSmall)
              : (on ? styles.palCardOn : styles.palCard)
            return (
              <button
                key={k}
                type="button"
                data-part={k}
                className={`lou-part${on ? ' is-on' : ''}${isNext ? ' is-next' : ''}`}
                style={{ ...base, ...(isNext ? styles.palCardNext : null) }}
                onClick={() => installPart(k)}
                title={`${p.name}：${p.tip}`}
              >
                <PartThumb kind={k} small={compactSide} />
                <span style={styles.palName}>{p.name}{on ? ' ✓' : ''}</span>
              </button>
            )
          })}
        </div>

        <div
          style={{
            ...styles.buildStatus,
            ...(compact ? { padding: '5px 7px', fontSize: 9.5, lineHeight: 1.5, gap: 1 } : null),
          }}
          data-role="status"
        >
          <b style={{ color: s.phase === 'build' ? '#EF6C00' : vib ? '#C62828' : '#2E7D32', fontSize: compact ? 10.5 : 11 }}>
            {statusHeading}
          </b>
          <span style={{ color: '#546E7A', lineHeight: 1.55 }}>{s.msg}</span>
        </div>

        {s.phase === 'run' && (
          <>
            <div style={styles.ctlBox}>
              <div style={styles.ctlHead}>
                <span style={{ ...styles.ctlLabel, ...(compact ? { fontSize: 9.5 } : null) }}>🔨 敲击力度（1~5 档）</span>
                <b style={{ ...styles.ctlVal, color: '#E65100', ...(compact ? { fontSize: 10 } : null) }}>{s.k} 档 · {strengthWord(s.k)}</b>
              </div>
              <input
                type="range"
                className="lou-range"
                min={STRENGTH_MIN}
                max={STRENGTH_MAX}
                step={1}
                value={s.k}
                onChange={e => setK(parseFloat(e.target.value))}
                style={styles.range}
                aria-label="敲击力度档位"
              />
              <div style={styles.rangeScale}>
                {compact ? (
                  <>
                    <span>1 档 轻</span>
                    <span>拖滑块</span>
                    <span>5 档 重</span>
                  </>
                ) : (
                  <>
                    <span>1 档（很轻）</span>
                    <span>拖动滑块改力度</span>
                    <span>5 档（很重）</span>
                  </>
                )}
              </div>
            </div>

            <button
              type="button"
              className="lou-primary"
              data-act="strike"
              style={{ ...styles.primary, ...(compact ? { padding: '6px 4px', fontSize: 11.5 } : null) }}
              onClick={strike}
            >
              {vib ? '♪ 正在振动…（可再敲）' : '▶ 敲击音叉'}
            </button>

            <div style={styles.readRow}>
              {[
                { label: '力度', value: `${s.k} 档`, color: '#455A64' },
                { label: '振幅 A', value: last ? `${last.A} mm` : '—', color: '#E65100' },
                { label: '响度级', value: last ? `${last.db} dB` : '—', color: '#2E7D32' },
              ].map(c => (
                <div key={c.label} style={{ ...styles.readCard, ...(compact ? { padding: '3px 4px', fontSize: 8.5 } : null) }}>
                  <span>{c.label}</span>
                  <b style={{ color: c.color, fontSize: compact ? 10 : 12 }}>{c.value}</b>
                </div>
              ))}
            </div>

            {!compact && (
              <div style={styles.tipBox}>
                💡 <b>转换法</b>：音叉振幅很小（&lt;1 mm），肉眼不易看清，用乒乓球被弹开的距离显示振幅大小。同一音叉，振幅越大 → 响度越大；振幅越小 → 响度越小。dB 与振幅成对数关系：振幅 ×10，响度级约 +20 dB。
              </div>
            )}

            <div style={styles.tableBox}>
              <div style={styles.tableTitle}>📒 观察记录</div>
              <table style={{ ...styles.table, ...(compact ? { fontSize: 8.8 } : null) }}>
                <thead>
                  <tr>
                    <th style={styles.th}>力度</th>
                    <th style={styles.th}>振幅 A</th>
                    <th style={styles.th}>弹开 s</th>
                    {!compact && <th style={styles.th}>响度 dB</th>}
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 && (
                    <tr>
                      <td colSpan={compact ? 3 : 4} style={styles.tdEmpty}>
                        拖滑块选力度，点「▶ 敲击音叉」→ 记录振幅 A、乒乓球弹开距离 s 与响度 dB
                      </td>
                    </tr>
                  )}
                  {rows.map(r => (
                    <tr key={r.key}>
                      <td style={{ ...styles.td, fontWeight: 700, color: '#37474F' }}>{r.k}</td>
                      <td style={{ ...styles.td, color: '#E65100', fontWeight: 700 }}>{r.amp}</td>
                      <td style={{ ...styles.td, color: '#1565C0', fontWeight: 700 }}>{r.ball}</td>
                      {!compact && <td style={{ ...styles.td, color: '#2E7D32', fontWeight: 700 }}>{r.db}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {doneAll && (
              <div style={styles.conclusion} data-role="conclusion">
                <b style={{ color: '#2E7D32' }}>结论：</b>敲击越用力 → 音叉振幅越大 → 乒乓球被弹得越远 → 声音响度越大；振幅越大响度越大，频率（音调）不变（440 Hz）。
              </div>
            )}
          </>
        )}

        <button type="button" className="lou-reset" style={styles.resetBtn} onClick={resetAll}>↺ 重新开始</button>
      </aside>
    </div>
  )
}

/* ================= 卡片缩略图 ================= */

function drawThumb(ctx, kind) {
  ctx.clearRect(0, 0, 96, 44)
  const g = ctx.createLinearGradient(0, 14, 0, 28)
  g.addColorStop(0, '#EEF3F6')
  g.addColorStop(0.5, '#B7C3CB')
  g.addColorStop(1, '#76848E')
  if (kind === 'fork') {
    /* 小音叉 U 形 + 共鸣箱 */
    ctx.fillStyle = '#8A5A33'
    ctx.beginPath()
    ctx.roundRect(16, 31, 64, 9, 2)
    ctx.fill()
    ctx.strokeStyle = '#3F2512'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.strokeStyle = g
    ctx.lineWidth = 4
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(40, 7)
    ctx.lineTo(40, 18)
    ctx.quadraticCurveTo(40, 23, 44, 23)
    ctx.lineTo(52, 23)
    ctx.quadraticCurveTo(56, 23, 56, 18)
    ctx.lineTo(56, 7)
    ctx.stroke()
    ctx.strokeStyle = '#3A4852'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.fillStyle = '#AEB9C0'
    ctx.fillRect(46.5, 23, 3, 8)
  } else if (kind === 'stand') {
    /* 铁架台 + 悬挂乒乓球 */
    ctx.fillStyle = '#2E3A44'
    ctx.beginPath()
    ctx.roundRect(10, 33, 30, 6, 2)
    ctx.fill()
    ctx.fillStyle = '#B0BCC4'
    ctx.fillRect(24, 8, 3, 26)
    ctx.fillRect(24, 12, 42, 2.6)
    ctx.strokeStyle = '#C9B48C'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(65, 14.5)
    ctx.lineTo(65, 24)
    ctx.stroke()
    const bg = ctx.createRadialGradient(62, 25, 1, 65, 28, 8)
    bg.addColorStop(0, '#FFFFFF')
    bg.addColorStop(1, '#D8C7A5')
    ctx.beginPath()
    ctx.arc(65, 28, 6.5, 0, Math.PI * 2)
    ctx.fillStyle = bg
    ctx.fill()
    ctx.strokeStyle = '#8A7654'
    ctx.lineWidth = 1
    ctx.stroke()
    /* 摆动弧线 */
    ctx.beginPath()
    ctx.arc(65, 14.5, 18, 0.25, 1.2)
    ctx.strokeStyle = '#FFB74D'
    ctx.stroke()
  } else if (kind === 'mic') {
    /* 话筒 */
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.roundRect(43, 20, 10, 16, 3)
    ctx.fill()
    ctx.strokeStyle = '#2A363E'
    ctx.lineWidth = 1
    ctx.stroke()
    const hg = ctx.createRadialGradient(45, 10, 1, 48, 14, 11)
    hg.addColorStop(0, '#7A8A96')
    hg.addColorStop(1, '#1A242B')
    ctx.beginPath()
    ctx.arc(48, 13, 9, 0, Math.PI * 2)
    ctx.fillStyle = hg
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#2A343C'
    ctx.beginPath()
    ctx.roundRect(36, 34, 24, 5, 2.5)
    ctx.fill()
    /* 声波弧 */
    ctx.strokeStyle = '#4FC3F7'
    ctx.lineWidth = 1.6
    for (let i = 0; i < 2; i++) {
      ctx.beginPath()
      ctx.arc(48, 13, 14 + i * 5, Math.PI - 0.5, Math.PI + 0.5)
      ctx.stroke()
    }
  } else {
    /* 示波器小屏 */
    ctx.fillStyle = '#0B1A14'
    ctx.beginPath()
    ctx.roundRect(10, 6, 76, 32, 4)
    ctx.fill()
    ctx.strokeStyle = 'rgba(110,210,160,0.6)'
    ctx.lineWidth = 1.2
    ctx.stroke()
    ctx.strokeStyle = '#7CFFB2'
    ctx.lineWidth = 1.7
    ctx.beginPath()
    for (let i = 0; i <= 68; i++) {
      const x = 14 + i
      const y = 22 - 9 * Math.sin(((x - 14) / 68) * 0.02 * 440 * 2 * Math.PI)
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()
  }
}

function PartThumb({ kind, small }) {
  const ref = useRef(null)
  useEffect(() => {
    const c = ref.current
    if (!c) return
    const dpr = Math.min(devicePixelRatio || 1, 2)
    c.width = 96 * dpr
    c.height = 44 * dpr
    const ctx = c.getContext('2d')
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    drawThumb(ctx, kind)
  }, [kind])
  return <canvas ref={ref} style={small ? styles.thumbSmall : styles.thumb} />
}

const styles = {
  wrap: { display: 'flex', width: '100%', height: '100%', minHeight: 0, position: 'relative', background: '#10151A' },
  wrapStack: { flexDirection: 'column' },
  pane: { position: 'relative', flex: '1 1 auto', minWidth: 0, minHeight: 0, padding: 8, boxSizing: 'border-box', display: 'flex', flexDirection: 'column' },
  paneStack: { flex: '0 0 auto', height: '42vh', minHeight: 240 },
  canvasWrap: { position: 'relative', flex: '1 1 auto', minHeight: 0 },
  canvas: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', display: 'block', borderRadius: 12, background: '#141A20', touchAction: 'manipulation', cursor: 'default' },
  bench: {
    width: 248,
    flex: '0 0 248px',
    minHeight: 0,
    background: '#fff',
    borderLeft: '1px solid #DDE5ED',
    boxShadow: '-6px 0 18px rgba(38,50,56,0.04)',
    display: 'flex',
    flexDirection: 'column',
    padding: '8px 10px 8px',
    boxSizing: 'border-box',
    gap: 7,
    overflowY: 'auto',
  },
  benchCompact: {
    width: 200,
    flex: '0 0 200px',
    padding: '6px 7px 36px',
    gap: 5,
  },
  benchStack: {
    width: '100%',
    flex: '1 1 auto',
    minHeight: 0,
    borderLeft: 'none',
    borderTop: '1px solid #DDE5ED',
    boxShadow: '0 -6px 18px rgba(38,50,56,0.06)',
  },
  benchHead: { display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 6 },
  benchTitle: { fontSize: 13.5, fontWeight: 800, color: '#263238', whiteSpace: 'nowrap' },
  benchSub: { fontSize: 10, color: '#90A4AE' },
  palGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 5 },
  palCard: {
    display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 1,
    border: '1px solid #DDE5ED', background: '#FAFCFE', color: '#37474F', borderRadius: 8,
    padding: '4px 5px 4px', fontSize: 10.5, fontWeight: 700, cursor: 'pointer', position: 'relative', fontFamily: 'inherit', lineHeight: 1.25,
  },
  palCardOn: {
    display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 1,
    border: '1px solid #A5D6A7', background: '#F1F8E9', color: '#2E7D32', borderRadius: 8,
    padding: '4px 5px 4px', fontSize: 10.5, fontWeight: 700, cursor: 'pointer', position: 'relative', fontFamily: 'inherit', lineHeight: 1.25,
  },
  palCardSmall: {
    display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 0,
    border: '1px solid #DDE5ED', background: '#FAFCFE', color: '#37474F', borderRadius: 7,
    padding: '2px 3px 1px', fontSize: 9, lineHeight: 1.12, fontWeight: 700, cursor: 'pointer', position: 'relative', fontFamily: 'inherit',
  },
  palCardOnSmall: {
    display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 0,
    border: '1px solid #A5D6A7', background: '#F1F8E9', color: '#2E7D32', borderRadius: 7,
    padding: '2px 3px 1px', fontSize: 9, lineHeight: 1.12, fontWeight: 700, cursor: 'pointer', position: 'relative', fontFamily: 'inherit',
  },
  palCardNext: { border: '1px solid #FFB74D', background: '#FFF8EF', boxShadow: '0 0 0 2px rgba(255,152,0,0.16)' },
  palName: { textAlign: 'center', whiteSpace: 'nowrap' },
  thumb: { width: '100%', height: 'auto', aspectRatio: '96 / 44', display: 'block', pointerEvents: 'none' },
  thumbSmall: { width: 'auto', height: 22, aspectRatio: '96 / 44', display: 'block', margin: '0 auto', pointerEvents: 'none' },
  buildStatus: {
    background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '6px 8px',
    fontSize: 10.2, lineHeight: 1.55, display: 'flex', flexDirection: 'column', gap: 2,
  },
  primary: {
    width: '100%', border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 8,
    padding: '8px 6px', fontSize: 12.5, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit', flexShrink: 0,
  },
  ctlBox: {
    display: 'flex', flexDirection: 'column', gap: 4, background: '#F8FAFC', border: '1px solid #E3EAF2',
    borderRadius: 8, padding: '5px 7px 6px',
  },
  ctlHead: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  ctlLabel: { fontSize: 10.2, fontWeight: 800, color: '#37474F' },
  ctlVal: { fontSize: 10.2, fontWeight: 800 },
  range: { width: '100%', accentColor: '#FB8C00', margin: 0 },
  rangeScale: { display: 'flex', justifyContent: 'space-between', fontSize: 8.2, color: '#90A4AE' },
  readRow: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 5 },
  readCard: { display: 'flex', flexDirection: 'column', gap: 2, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '4px 6px', fontSize: 9.5, color: '#78909C', minWidth: 0 },
  tipBox: {
    fontSize: 10, color: '#6A4A12', background: '#FFF8E1', border: '1px solid #FFE082', borderRadius: 8,
    padding: '5px 8px', lineHeight: 1.55,
  },
  tableBox: { display: 'flex', flexDirection: 'column', gap: 4 },
  tableTitle: { fontSize: 11, fontWeight: 800, color: '#1565C0' },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: 10, tableLayout: 'fixed' },
  th: {
    background: '#EAF2FC', color: '#1565C0', fontWeight: 800, padding: '3px 1px', border: '1px solid #C9DAF0',
    textAlign: 'center', whiteSpace: 'normal', lineHeight: 1.25, wordBreak: 'keep-all',
  },
  td: { padding: '3px 2px', border: '1px solid #DDE6F0', textAlign: 'center', whiteSpace: 'normal', wordBreak: 'break-all', lineHeight: 1.35 },
  tdEmpty: { padding: '7px 6px', border: '1px solid #DDE6F0', textAlign: 'center', color: '#90A4AE', fontSize: 9.8, lineHeight: 1.5, whiteSpace: 'normal' },
  conclusion: {
    background: '#F1F8E9', border: '1px solid #A5D6A7', borderRadius: 8, padding: '6px 8px',
    fontSize: 10.2, color: '#33691E', lineHeight: 1.6,
  },
  resetBtn: {
    width: '100%', border: '1px solid #CFD8DC', background: '#fff', color: '#546E7A', borderRadius: 8,
    padding: '6px 6px', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', flexShrink: 0,
  },
}