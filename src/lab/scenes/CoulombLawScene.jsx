import React, { useRef, useEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import { eventToCanvas } from '../utils/pointerPos'
import SceneShell from '../ui/SceneShell'
import { useStageLayout } from '../utils/stageLayout'
import RichText from '../ui/RichText'
import { rr, txt, FONT, MONO, drawGvDarkSpace, hexA, fitFs } from './shmRig.js'
import {
  MG as MG_M, GAIN, THETA_DRAW_MAX, Q_B,
  force, thetaDeg, uN, Q_POINTS, R_POINTS,
} from './coulombLawModel.js'

/**
 * CoulombLawScene — 库仑定律探究（悬线偏角法）· 电学第 14 项 · 高中电磁学第 1 项
 *
 *   Tab1 📊 实验演示（暗场四步）：
 *     ① 认器材与电性：铁架台 + 固定球 A（绝缘支柱）+ 悬挂小球 B + 细线 + 刻度尺；
 *        B 带同种电荷 → 相斥偏开，异种 → 相吸靠拢
 *     ② 探究电荷量：Q = 60 nC、r = 10 cm 不变，q = 2/4/6/8 nC ⇒ F = 108/216/324/432 μN（正比）
 *     ③ 探究距离：Q = 60 nC、q = 6 nC 不变，r = 30/20/15/10 cm ⇒ F = 36/81/144/324 μN（∝ 1/r²）
 *     ④ 结论：F = kQ₁Q₂/r² 与 F = mg·tanθ 两式对上，误差 < 1%；tanθ 才正比于 F
 *
 *   物理口径全部来自 coulombLawModel.js（k = 9.0e9、m = 0.5 g ⇒ mg = 4.9e-3 N）：
 *     真实 F 只有 10⁻⁴ N、θ 只有零点几度到几度 —— 肉眼看不见，所以
 *     图示偏角按 GAIN = 4 线性放大（θ_draw = 4θ，封顶 45°），面板读数一律真实值。
 *
 *   Tab2 🔧 自己动手：组装 → 测量取点 → 作图验证（原样保留，只做加法）。
 */

/* ==================== 旧 Tab2 用的常量（保持原值，勿改） ==================== */
const K_COUL = 9e9
const BALL_M = 5e-4            // 0.5 g 轻质导电小球（点电荷 B）
const MG = BALL_M * 9.8        // ≈4.9×10⁻³ N
const R_MIN = 10, R_MAX = 36
const THETA_DRAW_LEGACY = 55          // 画偏角的极限（图示放大后超过就打折）
const ANGLE_GAIN = 8           // 默认图示偏角放大倍数（真实偏角仅 0.1°~8°）

const fmtTheta = (v) => (v >= 10 ? v.toFixed(1) : v.toFixed(2))

const C = {
  bg: '#EDF2F5',
  wall: '#F7FAFB',
  card: '#FFFFFF',
  line: '#DFE7EB',
  ink: '#22313A',
  sub: '#5D7079',
  faint: '#93A5AD',
  teal: '#12A69B',
  tealDark: '#0B7F77',
  tealSoft: '#E2F4F2',
  pos: '#DE453F',
  neg: '#2C6FAF',
  mg: '#5C6F7A',
  tension: '#9A7B66',
  gold: '#E2A33C',
  goldSoft: '#FBF1DE',
}

// 自己动手（Tab2）要装配的器材
const DIY_PARTS = [
  { type: 'rig', no: '①', name: '底座支架', hint: '立杆 + 横杆，立在台面右侧' },
  { type: 'A', no: '②', name: '带电球 A', hint: '大球，电荷分布在球表面' },
  { type: 'B', no: '③', name: '点电荷 B', hint: '小球 + 绝缘细线，挂横杆上' },
  { type: 'ruler', no: '④', name: '刻度尺', hint: '量两球球心距 r' },
]
const DIY_MAX_PTS = 6

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

function coulombInfo(s) {
  const rM = s.rCm / 100
  const E = (K_COUL * s.Q1 * 1e-9) / (rM * rM)       // A 球在 B 处的场强
  const F = E * s.Q2 * 1e-9                          // F = q·E
  const tan = F / MG
  const theta = (Math.atan(tan) * 180) / Math.PI     // 真实偏角（很小）
  const gain = s.gain === false ? 1 : (s.gain || ANGLE_GAIN)
  const thetaDraw = (Math.atan(tan * gain) * 180) / Math.PI  // 图示偏角（放大显示）
  return { rM, E, F, tan, theta, thetaDraw, gain, sameSign: s.sB > 0, mg: MG }
}

function makeLayout(W, H) {
  const stage = { x0: 24, x1: Math.max(W * 0.56, W - 300), y0: 76, y1: H - 106 }
  const sc = clamp(Math.min((stage.x1 - stage.x0) / 1000, (stage.y1 - stage.y0) / 640), 1, 1.7)
  const beamY = stage.y0 + 40 * sc
  const tableY = stage.y1 - 6 * sc
  const innerW = stage.x1 - stage.x0
  const leftRoom = 170 * sc
  const rightRoom = 58 * sc
  const pxPerCm = clamp((innerW * 0.84 - leftRoom - rightRoom) / R_MAX, 6, 26 * sc)
  const rigW = R_MAX * pxPerCm + leftRoom + rightRoom
  const xA = stage.x0 + Math.max(0, (innerW - rigW) / 2) + leftRoom
  const postX = xA + R_MAX * pxPerCm + 40 * sc
  const L = clamp(pxPerCm * 22, 120 * sc, tableY - beamY - 170 * sc)
  const ballY0 = beamY + L
  const AY = ballY0
  return { stage, beamY, tableY, L, xA, ballY0, AY, pxPerCm, postX, sc }
}

function rigGeom(G, s, info) {
  const sc = G.sc || 1
  const th = (Math.min(info.thetaDraw ?? info.theta, THETA_DRAW_LEGACY) * Math.PI) / 180
  const dir = info.sameSign ? 1 : -1
  const ballX = G.xA + s.rCm * G.pxPerCm
  const ballY = G.beamY + G.L * Math.cos(th)
  const slideX = ballX - dir * G.L * Math.sin(th)
  const dropY = G.beamY + 14 * sc
  return { th, dir, ballX, ballY, slideX, dropY, sc }
}

/* ==================== Tab1 新口径 ==================== */
const Q_DEF = 60               // A 球默认 60 nC
const Q_B_DEF = 6              // B 球默认 6 nC
const R_DEF = 10               // 默认球心距 10 cm
const PPC = 5.6                // 设计单位 / cm（30 cm ↔ 168 单位）
const f0 = (v) => v.toFixed(0)
const f1 = (v) => v.toFixed(1)
const f2 = (v) => v.toFixed(2)
const PI = Math.PI

const DUR = [7.6, 8.6, 9.0, 8.6]
const TL0 = { P: [0.9, 1.8, 2.7, 3.6, 4.5], FLIP: 5.6, SUM: 6.6 }
const TL1 = { ROWS: [1.4, 3.2, 5.0, 6.8] }        // q = 2 / 4 / 6 / 8
const TL2 = { ROWS: [1.4, 3.4, 5.4, 7.4] }        // r = 30 / 20 / 15 / 10
const TL3 = { ROWS: [1.6, 3.4, 5.2], CONC: 6.6 }

const TOP_TITLE = [
  '① 认器材与电性：铁架台挂小球 B，固定球 A 立在绝缘支柱上，用刻度尺量球心距',
  '② 探究电荷量：Q、r 不变，只改 q —— 偏角随 q 成比例增大',
  '③ 探究距离：Q、q 不变，只改 r —— r 减半，库仑力变 4 倍',
  '④ 得出结论：F = kQ₁Q₂/r²，与偏角反算的 F = mg·tanθ 对上',
]
const STEPS = [{ short: '① 认器材' }, { short: '② 电荷量' }, { short: '③ 距离' }, { short: '④ 结论' }]
const EL_NAMES = ['铁架台横杆', '悬挂小球 B', '固定球 A', '绝缘支柱', '刻度尺']
const STEP_CANVAS = [
  ['依次认器材：铁架台 → 小球 B → 固定球 A → 绝缘支柱 → 刻度尺', '**同种电荷相斥**：B 被推开，偏角张开', '**异种电荷相吸**：B 被拉向 A，悬线偏向 A'],
  ['锁死 Q = 60 nC、r = 10 cm', 'q 从 2 nC 加到 8 nC，偏角一档一档张开', '**F ∝ q**：电荷量加倍，库仑力也加倍'],
  ['锁死 Q = 60 nC、q = 6 nC', 'r 从 30 cm 收到 10 cm，球越近偏角越大', '**F ∝ 1/r²**：距离减半，力变成 4 倍'],
  ['三个点用 F = mg·tanθ 反算，和 kQ₁Q₂/r² 比', '两条路线给出同一个力 → 库仑定律成立', '**tanθ 才正比于 F**，θ 只是被放大的读数'],
]

const LESSON = {
  purpose: '用悬线偏角法测两个点电荷之间的库仑力，验证 F = kQ₁Q₂/r²。',
  principle: '同种电荷相斥时，悬挂小球 B 受三个力平衡：重力 mg（竖直向下）、悬线拉力 T（沿细线）、库仑力 F（水平）。\n由三力平衡得 tanθ = F / mg，所以 **F = mg·tanθ** —— 偏角 θ 就是把看不见的力放大出来的读数。\n两个点电荷之间 **F = kQ₁Q₂/r²**，k = 9.0×10⁹ N·m²/C²。',
  apparatus: '铁架台（立杆 + 横杆）、带电球 A（绝缘支柱固定）、轻质小球 B（绝缘细线悬挂）、刻度尺',
  steps: [
    ['认器材：铁架台、悬挂小球 B、固定球 A、绝缘支柱、刻度尺五处。', '点 B 球切换电性：同种电荷相斥（偏开），异种电荷相吸（靠拢）。'],
    ['保持 Q = 60 nC、r = 10 cm 不变。', '把 q 依次调到 2 → 4 → 6 → 8 nC，每档记一个偏角。', '比较力与电荷量：q 加倍，F 也加倍。'],
    ['保持 Q = 60 nC、q = 6 nC 不变。', '把球心距 r 依次调到 30 → 20 → 15 → 10 cm。', 'r 减半时力变成 4 倍 ⇒ F 与 r² 成反比。'],
    ['用 F = mg·tanθ 从偏角反算力。', '与 kQ₁Q₂/r² 算出的力逐点对比（误差 < 1%）。', '写出库仑定律，说明 θ 只是放大的读数。'],
  ],
  notes: [
    ['⚠ 静电实验，手不要碰带电球', '球被接触会中和电荷，偏角立刻变小'],
    ['每次只改电荷量，距离必须锁死', '电量会漏，测完一组要重新起电'],
    ['⚠ 量距离要量球心距，不是球面间距', '两球碰到一起会交换电荷，读数作废'],
    ['θ 只在几度内近似正比于 F', '放大倍数只影响“看得见”，不改数值'],
  ],
  conclusion: [
    '同种电荷相斥、异种电荷相吸：偏角就是力的指针。',
    'Q、r 不变时 F ∝ q：q 从 2 增至 8 nC，F 从 108 增至 432 μN。',
    'Q、q 不变时 F ∝ 1/r²：r 减半，F 变 4 倍（36 → 144 μN）。',
    'F = kQ₁Q₂/r²（k = 9.0×10⁹）；tanθ ∝ F，θ 本身只是近似。',
  ],
}

const RIGHT_TIP = '人教版必修三 · 第九章 静电场 · 第 2 节 库仑定律'
const FOOT_FULL = `口径：k = 9.0×10⁹ N·m²/C²、m = 0.5 g ⇒ mg = 4.9×10⁻³ N。Q = 60 nC 时 q = 2/4/6/8 nC（r = 10 cm）⇒ F = ${Q_POINTS.map((p) => uN(p.F)).join(' / ')} μN；q = 6 nC 时 r = 30/20/15/10 cm ⇒ F = ${R_POINTS.map((p) => uN(p.F)).join(' / ')} μN。真实偏角只有 ${f1(thetaDeg(60, 6, 10))}°（6 nC / 10 cm），画面按 ${GAIN} 倍线性放大（上限 ${THETA_DRAW_MAX}°），面板读数一律真实值。`
const FOOT_COMPACT = `k = 9.0×10⁹、mg = 4.9×10⁻³ N；q 2→8 nC ⇒ F 108→432 μN；r 30→10 cm ⇒ F 36→324 μN。图示偏角放大 ${GAIN} 倍（读数真实）。`

/* ==================== 布局 ==================== */
const PW = 250
function ecLayout(w, h) {
  const k = Math.min(h / 500, w / 700) || 1
  const W = w / k, H = h / k
  return { k, W, H, left: -W / 2, right: W / 2, top: -H / 2, bottom: H / 2 }
}
function ecGeom(L, panelOn = true) {
  const panelX = panelOn ? L.right - 16 - PW : L.right - 16
  const x0 = L.left + 14
  const stageRight = panelX - (panelOn ? 14 : 0)
  const stageTop = L.top + 84
  const stageBot = L.bottom - 50
  const stageW = stageRight - x0
  const cx = (x0 + stageRight) / 2
  return { PW, k: L.k, W: L.W, H: L.H, left: L.left, right: L.right, top: L.top, bottom: L.bottom, panelX, x0, stageRight, stageTop, stageBot, stageW, cx }
}

/**
 * 舞台几何（设计框 348 × 250，全部乘 s）：
 *   · 铁架台：底座 + 立杆（左）+ 横杆（上部），横杆挂细线，末端是轻质小球 B
 *   · 固定球 A 立在右侧绝缘支柱上，球心与 B 静止时等高 → r 才是水平球心距
 *   · 刻度尺横在两球之间，量球心距
 */
function cgGeom(G) {
  const availTop = G.stageTop + 2
  const availH = G.stageBot - availTop
  const wantW = 316, wantH = 202
  let s = Math.min((G.stageW - 12) / wantW, (availH - 56) / wantH)
  s = Math.max(0.5, Math.min(1.5, s))
  const bw = wantW * s, bh = wantH * s
  const ox = G.cx - bw / 2
  const oy = availTop + Math.max(0, (availH - (bh + 34 * s)) / 2) - 20 * s
  const X = (u) => ox + (u - 16) * s
  const Y = (v) => oy + (v - 26) * s
  const beamY = Y(34)
  const tableY = Y(224)
  const aX = X(262)
  const ballAY = Y(160)
  const L = 126 * s                     // 细线长（设计单位 × s）
  const postX = X(62)
  const baseX0 = X(28), baseX1 = X(96)
  return {
    s, ox, oy, bw, bh, X, Y, beamY, tableY, aX, ballAY, L, postX, baseX0, baseX1,
    beamL: X(50), beamR: X(330), PPC: PPC * s,
    panelX: G.panelX, stageW: G.stageW, stageBot: G.stageBot,
  }
}

/* ==================== 时间轴 / 状态 ==================== */
function autoOf(step, t) {
  let Q1 = Q_DEF, q = Q_B_DEF, rCm = R_DEF, sB = 1, phase = ''
  if (step === 0) {
    sB = t >= TL0.FLIP ? -1 : 1
    phase = t >= TL0.FLIP ? 'attract' : 'repel'
  } else if (step === 1) {
    const n = TL1.ROWS.filter((v) => t >= v).length
    q = Q_B[n > 0 ? n - 1 : 0]
    phase = n >= 4 ? 'done' : `q${q}`
  } else if (step === 2) {
    const n = TL2.ROWS.filter((v) => t >= v).length
    rCm = R_POINTS[n > 0 ? n - 1 : 0].rCm
    phase = n >= 4 ? 'done' : `r${rCm}`
  } else {
    const n = TL3.ROWS.filter((v) => t >= v).length
    q = [2, 4, 8][n > 0 ? n - 1 : 0]
    rCm = 10
    phase = n >= 3 ? 'done' : `v${q}`
  }
  return { Q1, q, rCm, sB, phase }
}

function stateOf(step, t, s) {
  const a = autoOf(step, t)
  const m = s.man
  const Q1 = m ? m.Q1 : a.Q1
  const q = m ? m.q : a.q
  const rCm = m ? m.rCm : a.rCm
  const sB = m ? m.sB : a.sB
  const F = force(Q1, q, rCm)
  const th = thetaDeg(Q1, q, rCm)
  const thD = Math.min(THETA_DRAW_MAX, GAIN * th) * (sB > 0 ? 1 : -1)
  return { Q1, q, rCm, sB, F, th, thD, phase: a.phase, mana: !!m, moving: false }
}

/* ==================== 基础绘制 ==================== */
function darkPanel(ctx, x, y, w, h) {
  rr(ctx, x, y, w, h, 12)
  const g = ctx.createLinearGradient(0, y, 0, y + h)
  g.addColorStop(0, 'rgba(22,36,62,0.92)')
  g.addColorStop(1, 'rgba(12,22,42,0.92)')
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = 'rgba(120,170,230,0.22)'
  ctx.lineWidth = 1
  ctx.stroke()
}

function vecArrow(ctx, x1, y1, x2, y2, col, width = 1.8, head = 5) {
  const ang = Math.atan2(y2 - y1, x2 - x1)
  ctx.save()
  ctx.strokeStyle = col
  ctx.lineWidth = width
  ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke()
  ctx.fillStyle = col
  ctx.beginPath()
  ctx.moveTo(x2, y2)
  ctx.lineTo(x2 - head * Math.cos(ang - 0.42), y2 - head * Math.sin(ang - 0.42))
  ctx.lineTo(x2 - head * Math.cos(ang + 0.42), y2 - head * Math.sin(ang + 0.42))
  ctx.closePath(); ctx.fill()
  ctx.restore()
}

function pillLabel(ctx, x, y, text, col, fs, mono = false) {
  const ff = mono ? MONO : FONT
  ctx.save()
  ctx.font = `900 ${fs}px ${ff}`
  const tw = ctx.measureText(text).width
  rr(ctx, x - tw / 2 - fs * 0.55, y - fs * 0.8, tw + fs * 1.1, fs * 1.6, fs * 0.8)
  ctx.fillStyle = 'rgba(6,14,26,0.93)'
  ctx.fill()
  ctx.strokeStyle = hexA(col, 0.5)
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.restore()
  txt(ctx, text, x, y, { color: col, fs, weight: 900, align: 'center', font: ff })
}

function topPills(ctx, G, items, x0) {
  if (!items || !items.length) return
  const maxX = G.panelX - 8
  let x = x0
  for (const [label, col] of items) {
    ctx.save()
    ctx.font = `900 8.8px ${FONT}`
    const w = ctx.measureText(label).width + 24
    ctx.restore()
    if (x + w > maxX) break
    const y = G.stageTop - 24
    rr(ctx, x, y, w, 20, 10)
    ctx.fillStyle = hexA(col, 0.16); ctx.fill()
    ctx.strokeStyle = hexA(col, 0.55); ctx.lineWidth = 1; ctx.stroke()
    txt(ctx, label, x + w / 2, y + 10.5, { color: col, fs: 8.8, weight: 900, align: 'center' })
    x += w + 8
  }
}

function drawTopBar(ctx, G, title, chips) {
  txt(ctx, title, G.x0, G.top + 20, { color: '#F3F7FB', fs: fitFs(ctx, title, 13.6, G.panelX - 18 - G.x0, FONT, 900), weight: 900 })
  ctx.save()
  ctx.font = `800 8.8px ${FONT}`
  let x = G.x0
  const maxX = G.panelX - 8
  const y = G.top + 34
  for (const c of chips) {
    const w = ctx.measureText(c).width + 13
    if (x + w > maxX) break
    rr(ctx, x, y, w, 19, 9.5)
    ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 0.8; ctx.stroke()
    txt(ctx, c, x + w / 2, y + 10, { color: '#CFD8DC', fs: 8.8, weight: 800, align: 'center' })
    x += w + 4
  }
  ctx.restore()
}

function drawBanner(ctx, G, text, col) {
  const w = G.panelX - G.x0 - 4
  const y = G.stageBot - 2
  rr(ctx, G.x0, y - 22, w, 22, 8)
  ctx.fillStyle = hexA(col, 0.18); ctx.fill()
  ctx.strokeStyle = hexA(col, 0.7); ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, text, G.x0 + w / 2, y - 10.5, { color: col, fs: fitFs(ctx, text, 9.2, w - 18), weight: 900, align: 'center' })
}

/* ==================== 器材绘制 ==================== */
const COL_POS = '#EF5350'
const COL_NEG = '#42A5F5'

function drawStand(ctx, LG) {
  const { s } = LG
  // 底座（铸铁，带一点高光）
  rr(ctx, LG.baseX0, LG.tableY - 8 * s, LG.baseX1 - LG.baseX0, 8 * s, 2.4 * s)
  const gb = ctx.createLinearGradient(0, LG.tableY - 8 * s, 0, LG.tableY)
  gb.addColorStop(0, '#7C8B96'); gb.addColorStop(1, '#3E4C56')
  ctx.fillStyle = gb; ctx.fill()
  ctx.strokeStyle = 'rgba(230,240,248,0.28)'; ctx.lineWidth = 0.8; ctx.stroke()
  // 立杆
  const px = LG.postX
  const gw = Math.max(3.4, 4.6 * s)
  const gp = ctx.createLinearGradient(px - gw, 0, px + gw, 0)
  gp.addColorStop(0, '#5C6B76'); gp.addColorStop(0.42, '#C7D3DB'); gp.addColorStop(1, '#4E5C66')
  ctx.fillStyle = gp
  ctx.fillRect(px - gw / 2, LG.beamY - 4 * s, gw, LG.tableY - LG.beamY + 4 * s)
  // 横杆
  const hh = Math.max(2.8, 3.6 * s)
  const gh = ctx.createLinearGradient(0, LG.beamY, 0, LG.beamY + hh)
  gh.addColorStop(0, '#C7D3DB'); gh.addColorStop(0.5, '#8A98A3'); gh.addColorStop(1, '#4E5C66')
  ctx.fillStyle = gh
  ctx.fillRect(LG.beamL, LG.beamY, LG.beamR - LG.beamL, hh)
  // 十字夹
  rr(ctx, px - 5.4 * s, LG.beamY - 3 * s, 10.8 * s, 10 * s, 2 * s)
  ctx.fillStyle = '#5A6873'; ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 0.8; ctx.stroke()
  // 桌面
  const gt = ctx.createLinearGradient(0, LG.tableY, 0, LG.tableY + 14 * s)
  gt.addColorStop(0, 'rgba(120,150,175,0.35)'); gt.addColorStop(1, 'rgba(40,60,85,0.05)')
  ctx.fillStyle = gt
  ctx.fillRect(LG.X(10), LG.tableY, LG.X(340) - LG.X(10), 14 * s)
}

function ballGrad(ctx, cx, cy, r, base) {
  const g = ctx.createRadialGradient(cx - r * 0.36, cy - r * 0.42, r * 0.15, cx, cy, r)
  g.addColorStop(0, hexA(base, 0.98))
  g.addColorStop(0.55, base)
  g.addColorStop(1, hexA(base, 0.62))
  return g
}

function drawBall(ctx, cx, cy, r, base, plus) {
  ctx.save()
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, PI * 2)
  ctx.fillStyle = ballGrad(ctx, cx, cy, r, base); ctx.fill()
  ctx.strokeStyle = hexA(base, 0.95); ctx.lineWidth = 1; ctx.stroke()
  // 高光
  ctx.beginPath(); ctx.arc(cx - r * 0.32, cy - r * 0.36, r * 0.28, 0, PI * 2)
  ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fill()
  // 极性符号
  const fs = r * 1.05
  ctx.strokeStyle = 'rgba(255,255,255,0.95)'
  ctx.lineWidth = Math.max(1.2, r * 0.16)
  ctx.beginPath()
  ctx.moveTo(cx - fs * 0.34, cy); ctx.lineTo(cx + fs * 0.34, cy)
  if (plus) { ctx.moveTo(cx, cy - fs * 0.34); ctx.lineTo(cx, cy + fs * 0.34) }
  ctx.stroke()
  ctx.restore()
}

function drawRig(ctx, LG, ui) {
  const s = LG.s
  const th = (Math.abs(ui.thD) * PI) / 180
  const sign = ui.sB > 0 ? 1 : -1          // +1 相斥（B 在悬点左侧），−1 相吸（B 在悬点右侧）
  const rU = ui.rCm * LG.PPC
  const ballX = LG.aX - rU
  const hangX = ballX + sign * LG.L * Math.sin(th)
  const ballY = LG.beamY + LG.L * Math.cos(th)
  const rA = 15 * s, rB = 8.5 * s

  // 绝缘支柱 + A 球
  const sg = ctx.createLinearGradient(LG.aX - 4 * s, 0, LG.aX + 4 * s, 0)
  sg.addColorStop(0, 'rgba(230,236,240,0.55)'); sg.addColorStop(0.5, 'rgba(255,255,255,0.9)'); sg.addColorStop(1, 'rgba(200,212,220,0.55)')
  ctx.fillStyle = sg
  ctx.fillRect(LG.aX - 3.6 * s, LG.ballAY + rA * 0.7, 7.2 * s, LG.tableY - LG.ballAY - rA * 0.7)
  rr(ctx, LG.aX - 16 * s, LG.tableY - 6 * s, 32 * s, 6 * s, 2 * s)
  ctx.fillStyle = '#6A7883'; ctx.fill()

  // 细线（从横杆上的悬点垂下）
  ctx.save()
  ctx.strokeStyle = 'rgba(240,246,250,0.85)'
  ctx.lineWidth = Math.max(0.9, 1.05 * s)
  ctx.beginPath(); ctx.moveTo(hangX, LG.beamY + 2 * s); ctx.lineTo(ballX, ballY - rB * 0.9); ctx.stroke()
  ctx.restore()
  // 悬点夹扣
  rr(ctx, hangX - 3 * s, LG.beamY - 1 * s, 6 * s, 4.2 * s, 1.2 * s)
  ctx.fillStyle = '#B9C6CF'; ctx.fill()

  // 球
  drawBall(ctx, LG.aX, LG.ballAY, rA, COL_POS, true)
  drawBall(ctx, ballX, ballY, rB, ui.sB > 0 ? COL_POS : COL_NEG, ui.sB > 0)

  // 球心距标注（刻度尺横在两球心之间）
  const ry = Math.max(LG.ballAY, ballY) + rA + 26 * s
  ctx.save()
  ctx.strokeStyle = 'rgba(180,205,225,0.55)'
  ctx.lineWidth = 1
  ctx.setLineDash([3, 3])
  ctx.beginPath(); ctx.moveTo(ballX, ry); ctx.lineTo(LG.aX, ry); ctx.stroke()
  ctx.setLineDash([])
  ctx.beginPath(); ctx.moveTo(ballX, ry - 3.4 * s); ctx.lineTo(ballX, ry + 3.4 * s)
  ctx.moveTo(LG.aX, ry - 3.4 * s); ctx.lineTo(LG.aX, ry + 3.4 * s)
  ctx.stroke()
  ctx.restore()
  pillLabel(ctx, (ballX + LG.aX) / 2, ry, `r = ${f0(ui.rCm)} cm`, '#FFD54F', Math.max(7.2, 8.2 * s), true)

  // 三力箭头（F 水平、mg 竖直、T 沿细线），只在 ① 与 ④ 步常显
  {
    const fLen = 16 * s + 26 * s * clamp(ui.F / 4.4e-4, 0.12, 1)
    const fx = ballX + (sign > 0 ? -fLen : fLen)
    vecArrow(ctx, ballX, ballY, fx, ballY, '#FFD54F', Math.max(1.4, 1.9 * s), 4.6 * s)
    vecArrow(ctx, ballX, ballY, ballX, ballY + 28 * s, 'rgba(200,214,224,0.85)', Math.max(1.2, 1.5 * s), 4.2 * s)
    const tx = ballX + (hangX - ballX) * 0.42, ty = ballY + (LG.beamY - ballY) * 0.42
    vecArrow(ctx, ballX, ballY, tx, ty, 'rgba(210,180,150,0.9)', Math.max(1.2, 1.5 * s), 4.2 * s)
    pillLabel(ctx, fx + (sign > 0 ? -12 * s : 12 * s), ballY - 1, 'F', '#FFD54F', Math.max(7, 7.6 * s))
    pillLabel(ctx, ballX - 13 * s, ballY + 26 * s, 'mg', 'rgba(200,214,224,0.95)', Math.max(6.6, 7.2 * s))
    pillLabel(ctx, tx + 8 * s, ty - 2 * s, 'T', 'rgba(224,196,166,0.95)', Math.max(6.6, 7.2 * s))
  }

  // 偏角弧 + θ 标注（画在悬点处：竖直向下 ↔ 细线方向，短弧）
  if (Math.abs(ui.thD) > 0.8) {
    const py = LG.beamY + 2 * s
    const a0 = PI / 2
    const a1 = Math.atan2(ballY - py, ballX - hangX)
    ctx.save()
    ctx.strokeStyle = 'rgba(255,213,79,0.85)'
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.arc(hangX, py, 26 * s, Math.min(a0, a1), Math.max(a0, a1), false)
    ctx.stroke()
    ctx.restore()
    const lab = `θ = ${f2(ui.th)}°（放大 ${GAIN} 倍）`
    pillLabel(ctx, hangX + sign * 44 * s, py + 26 * s, lab, '#FFD54F', Math.max(6.6, 7.4 * s))
  }
  return { ballX, ballY, hangX }
}

function drawCallouts(ctx, LG, k) {
  const pts = [
    [LG.beamL + 24 * LG.s, LG.beamY - 26 * LG.s, '铁架台（立杆 + 横杆）'],
    [LG.aX + 6 * LG.s, LG.ballAY - 26 * LG.s, '固定球 A（绝缘支柱）'],
    [LG.aX - 120 * LG.s, LG.ballAY + 2 * LG.s, '悬挂小球 B（细线）'],
    [LG.aX + 60 * LG.s, LG.tableY - 8 * LG.s, '绝缘支柱（防漏电）'],
    [LG.aX - 150 * LG.s, LG.ballAY + 44 * LG.s, '刻度尺量球心距'],
  ]
  pts.forEach(([x, y, label], i) => {
    if (i >= k) return
    pillLabel(ctx, x, y, label, '#7DD3FC', Math.max(6.4, 7.2 * LG.s))
  })
}

/* ==================== 面板 ==================== */
function readoutData(step, t, ui) {
  const gold = '#FFD54F', blue = '#7DD3FC', grey = '#78909C', green = '#81C784', purple = '#C4B5FD'
  if (step === 0) {
    const k = t >= TL0.P[0] ? TL0.P.filter((v) => t >= v).length : 0
    return {
      tiles: [['A 球电量 Q', `${f0(ui.Q1)} nC`, '#FF8A80'], ['B 球电量 q', `${f0(ui.q)} nC`, blue], ['球心距 r', `${f0(ui.rCm)} cm`, gold]],
      status: k >= 5 ? `✓ 五处认全：${ui.sB > 0 ? '同种相斥（偏开）' : '异种相吸（靠拢）'}` : `○ 认识器材与接法（${k} / 5）`,
      col: k >= 5 ? '#66BB6A' : '#90A4AE',
    }
  }
  if (step === 1) {
    return {
      tiles: [['B 球电量 q', `${f0(ui.q)} nC`, blue], ['库仑力 F', `${uN(ui.F)} μN`, gold], ['偏角 θ', `${f2(ui.th)}°`, green]],
      status: t >= TL1.ROWS[3] ? '✓ q 加倍 ⇒ F 加倍（正比）' : '观察：q 加大时，偏角怎么变？',
      col: t >= TL1.ROWS[3] ? '#66BB6A' : gold,
    }
  }
  if (step === 2) {
    return {
      tiles: [['球心距 r', `${f0(ui.rCm)} cm`, blue], ['库仑力 F', `${uN(ui.F)} μN`, gold], ['偏角 θ', `${f2(ui.th)}°`, green]],
      status: t >= TL2.ROWS[3] ? '✓ r 减半 ⇒ F 变 4 倍（反比于 r²）' : '观察：球靠近时，偏角怎么变？',
      col: t >= TL2.ROWS[3] ? '#66BB6A' : gold,
    }
  }
  const kq = force(ui.Q1, ui.q, ui.rCm)
  const eq = MG_M * Math.tan((ui.th * Math.PI) / 180)
  const err = Math.abs(eq - kq) / kq * 100
  return {
    tiles: [['kQ₁Q₂/r²', `${uN(kq)} μN`, gold], ['mg·tanθ', `${uN(eq)} μN`, purple], ['两者之差', `${err.toFixed(1)}%`, green]],
    status: t >= TL3.CONC ? '✓ 两条路线给出同一个力：库仑定律成立' : '用偏角反算力，再与公式对比',
    col: t >= TL3.CONC ? '#66BB6A' : grey,
  }
}

function headCard(ctx, G, step) {
  const x = G.panelX, y = G.top + 10, w = G.PW, h = 44
  darkPanel(ctx, x, y, w, h)
  const T = '库仑定律探究'
  txt(ctx, T, x + 12, y + 15, { color: '#ECEFF1', fs: fitFs(ctx, T, 11.0, w - 78), weight: 900 })
  const sub = [
    '认器材 + 看电性：相斥 / 相吸',
    '控 Q、r：改 q 看偏角',
    '控 Q、q：改 r 看偏角',
    '两式对比：F = kQ₁Q₂/r²',
  ][step]
  txt(ctx, sub, x + 12, y + 32, { color: '#90A4AE', fs: fitFs(ctx, sub, 8.0, w - 24), weight: 700 })
  txt(ctx, STEPS[step].short, x + w - 12, y + 15, { color: '#FFD54F', fs: 7.6, weight: 900, align: 'right' })
  return y + h + 6
}

function drawReadout(ctx, G, step, t, ui, y) {
  const x = G.panelX, w = G.PW, h = 116
  darkPanel(ctx, x, y, w, h)
  const d = readoutData(step, t, ui)
  const bw = (w - 22 - 12) / 3
  d.tiles.forEach(([lab, val, col], i) => {
    const bx = x + 11 + i * (bw + 6)
    rr(ctx, bx, y + 9, bw, 62, 8)
    ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.10)'; ctx.lineWidth = 0.8; ctx.stroke()
    txt(ctx, lab, bx + bw / 2, y + 22, { color: '#90A4AE', fs: fitFs(ctx, lab, 7.2, bw - 6), weight: 800, align: 'center' })
    txt(ctx, val, bx + bw / 2, y + 46, { color: col, fs: fitFs(ctx, val, 11.6, bw - 10, MONO, 900), weight: 900, align: 'center', font: MONO })
  })
  rr(ctx, x + 11, y + 80, w - 22, 26, 7)
  ctx.fillStyle = hexA(d.col, 0.14); ctx.fill()
  ctx.strokeStyle = hexA(d.col, 0.5); ctx.lineWidth = 1; ctx.stroke()
  txt(ctx, d.status, x + w / 2, y + 93.5, { color: d.col, fs: fitFs(ctx, d.status, 7.4, w - 36), weight: 900, align: 'center' })
  return y + h + 6
}

function formulaLines(step, ui) {
  if (step === 0) {
    return [
      { t: '三力平衡：mg（重力）+ T（细线拉力）+ F（库仑力）', col: '#CFD8DC' },
      { t: 'tanθ = F / mg ⇒ F = mg·tanθ', col: '#A5D6A7', big: true },
      { t: `mg = 0.5 g × 9.8 = ${f1(MG_M * 1000)}×10⁻³ N`, col: '#7DD3FC' },
      { t: '同种电荷相斥 → 球被推开；异种 → 靠拢', col: '#C4B5FD' },
    ]
  }
  if (step === 1) {
    return [
      { t: 'F = kQq / r²', col: '#A5D6A7', big: true },
      { t: `k = 9.0×10⁹，Q = ${f0(ui.Q1)} nC，r = ${f0(ui.rCm)} cm`, col: '#7DD3FC' },
      { t: `当前 q = ${f0(ui.q)} nC ⇒ F = ${uN(ui.F)} μN`, col: '#FFD54F' },
      { t: 'r 不变时 F 与 q 成正比', col: '#C4B5FD' },
    ]
  }
  if (step === 2) {
    return [
      { t: 'F = kQq / r²', col: '#A5D6A7', big: true },
      { t: `k = 9.0×10⁹，Q = ${f0(ui.Q1)} nC，q = ${f0(ui.q)} nC`, col: '#7DD3FC' },
      { t: `当前 r = ${f0(ui.rCm)} cm ⇒ F = ${uN(ui.F)} μN`, col: '#FFD54F' },
      { t: 'F ∝ 1/r²：r 减半，F 变 4 倍', col: '#C4B5FD' },
    ]
  }
  return [
    { t: '两条路线量同一个力', col: '#CFD8DC', big: true },
    { t: '① 偏角反算：F = mg·tanθ', col: '#C4B5FD' },
    { t: '② 公式计算：F = kQ₁Q₂/r²', col: '#FFD54F' },
    { t: '两式相等 ⇒ 库仑定律被验证', col: '#A5D6A7' },
  ]
}

function linesCard(ctx, x, y, w, title, lines) {
  const lh = 13.4
  const h = 22 + lines.length * lh + 6
  darkPanel(ctx, x, y, w, h)
  txt(ctx, title, x + 11, y + 14, { color: '#ECEFF1', fs: 9.6, weight: 900 })
  lines.forEach((line, i) => {
    const fs = line.big ? 8.6 : line.mono ? 7.4 : 7.6
    txt(ctx, line.t, x + 11, y + 29 + i * lh, { color: line.col, fs: fitFs(ctx, line.t, fs, w - 22), weight: line.big ? 900 : 700 })
  })
  return y + h + 6
}

/** ② 记录表：q = 2/4/6/8 nC 四行，逐行揭示 */
function tableQ(ctx, G, t, y) {
  const x = G.panelX, w = G.PW, h = 108
  darkPanel(ctx, x, y, w, h)
  const title = '记录表：只改 q（Q = 60 nC、r = 10 cm）'
  txt(ctx, title, x + 11, y + 15, { color: '#ECEFF1', fs: fitFs(ctx, title, 8.4, w - 22), weight: 900 })
  const cw = (w - 22) / 4
  const c1 = x + 11 + cw * 0.5, c2 = x + 11 + cw * 1.5, c3 = x + 11 + cw * 2.5, c4 = x + 11 + cw * 3.5
  txt(ctx, 'q / nC', c1, y + 34, { color: '#90A4AE', fs: 6.8, weight: 800, align: 'center' })
  txt(ctx, 'F / μN', c2, y + 34, { color: '#90A4AE', fs: 6.8, weight: 800, align: 'center' })
  txt(ctx, 'θ / °', c3, y + 34, { color: '#90A4AE', fs: 6.8, weight: 800, align: 'center' })
  txt(ctx, 'F / q', c4, y + 34, { color: '#90A4AE', fs: 6.8, weight: 800, align: 'center' })
  ctx.save(); ctx.strokeStyle = 'rgba(144,164,174,0.35)'; ctx.lineWidth = 0.8
  ctx.beginPath(); ctx.moveTo(x + 11, y + 40); ctx.lineTo(x + w - 11, y + 40); ctx.stroke(); ctx.restore()
  let shown = 0
  TL1.ROWS.forEach((tt) => { if (t >= tt) shown += 1 })
  Q_POINTS.forEach((p, i) => {
    const yy = y + 50 + i * 13
    const on = i < shown
    if (on) {
      rr(ctx, x + 11, yy - 8.8, w - 22, 12.4, 4)
      ctx.fillStyle = 'rgba(255,213,79,0.07)'; ctx.fill()
    }
    txt(ctx, on ? f0(p.q) : '—', c1, yy, { color: on ? '#CFD8DC' : '#546E7A', fs: 8.4, weight: 800, align: 'center', font: MONO })
    txt(ctx, on ? f0(uN(p.F)) : '—', c2, yy, { color: on ? '#FFE082' : '#546E7A', fs: 8.4, weight: 900, align: 'center', font: MONO })
    txt(ctx, on ? f2(p.theta) : '—', c3, yy, { color: on ? '#A5D6A7' : '#546E7A', fs: 8.4, weight: 900, align: 'center', font: MONO })
    txt(ctx, on ? '54' : '—', c4, yy, { color: on ? '#7DD3FC' : '#546E7A', fs: 8.4, weight: 900, align: 'center', font: MONO })
  })
  const foot = shown >= 4 ? 'F/q 恒为 54 μN/nC ⇒ F ∝ q' : '每档只改 q，其它条件锁死'
  txt(ctx, foot, x + w / 2, y + 99, { color: shown >= 4 ? '#FFD54F' : '#90A4AE', fs: fitFs(ctx, foot, 7.8, w - 22), weight: 900, align: 'center' })
  return y + h + 6
}

/** ③ 记录表：r = 30/20/15/10 cm 四行 */
function tableR(ctx, G, t, y) {
  const x = G.panelX, w = G.PW, h = 108
  darkPanel(ctx, x, y, w, h)
  const title = '记录表：只改 r（Q = 60 nC、q = 6 nC）'
  txt(ctx, title, x + 11, y + 15, { color: '#ECEFF1', fs: fitFs(ctx, title, 8.4, w - 22), weight: 900 })
  const cw = (w - 22) / 4
  const c1 = x + 11 + cw * 0.5, c2 = x + 11 + cw * 1.5, c3 = x + 11 + cw * 2.5, c4 = x + 11 + cw * 3.5
  txt(ctx, 'r / cm', c1, y + 34, { color: '#90A4AE', fs: 6.8, weight: 800, align: 'center' })
  txt(ctx, 'F / μN', c2, y + 34, { color: '#90A4AE', fs: 6.8, weight: 800, align: 'center' })
  txt(ctx, 'θ / °', c3, y + 34, { color: '#90A4AE', fs: 6.8, weight: 800, align: 'center' })
  txt(ctx, 'F·r²', c4, y + 34, { color: '#90A4AE', fs: 6.8, weight: 800, align: 'center' })
  ctx.save(); ctx.strokeStyle = 'rgba(144,164,174,0.35)'; ctx.lineWidth = 0.8
  ctx.beginPath(); ctx.moveTo(x + 11, y + 40); ctx.lineTo(x + w - 11, y + 40); ctx.stroke(); ctx.restore()
  let shown = 0
  TL2.ROWS.forEach((tt) => { if (t >= tt) shown += 1 })
  R_POINTS.forEach((p, i) => {
    const yy = y + 50 + i * 13
    const on = i < shown
    if (on) {
      rr(ctx, x + 11, yy - 8.8, w - 22, 12.4, 4)
      ctx.fillStyle = 'rgba(255,213,79,0.07)'; ctx.fill()
    }
    txt(ctx, on ? f0(p.rCm) : '—', c1, yy, { color: on ? '#CFD8DC' : '#546E7A', fs: 8.4, weight: 800, align: 'center', font: MONO })
    txt(ctx, on ? f0(uN(p.F)) : '—', c2, yy, { color: on ? '#FFE082' : '#546E7A', fs: 8.4, weight: 900, align: 'center', font: MONO })
    txt(ctx, on ? f2(p.theta) : '—', c3, yy, { color: on ? '#A5D6A7' : '#546E7A', fs: 8.4, weight: 900, align: 'center', font: MONO })
    txt(ctx, on ? '3.2' : '—', c4, yy, { color: on ? '#7DD3FC' : '#546E7A', fs: 8.4, weight: 900, align: 'center', font: MONO })
  })
  const foot = shown >= 4 ? 'F·r² 恒为 3.2 μN·m² ⇒ F ∝ 1/r²' : '每档只改 r，电荷量锁死'
  txt(ctx, foot, x + w / 2, y + 99, { color: shown >= 4 ? '#FFD54F' : '#90A4AE', fs: fitFs(ctx, foot, 7.8, w - 22), weight: 900, align: 'center' })
  return y + h + 6
}

/** ④ 两点对比表：三个 q 用两种方法算力 */
function tableCmp(ctx, G, t, y) {
  const x = G.panelX, w = G.PW, h = 104
  darkPanel(ctx, x, y, w, h)
  const title = '两条路线量同一个力（r = 10 cm、Q = 60 nC）'
  txt(ctx, title, x + 11, y + 15, { color: '#ECEFF1', fs: fitFs(ctx, title, 8.2, w - 22), weight: 900 })
  const cw = (w - 22) / 4
  const c1 = x + 11 + cw * 0.5, c2 = x + 11 + cw * 1.5, c3 = x + 11 + cw * 2.5, c4 = x + 11 + cw * 3.5
  txt(ctx, 'q / nC', c1, y + 34, { color: '#90A4AE', fs: 6.8, weight: 800, align: 'center' })
  txt(ctx, 'kQq/r²', c2, y + 34, { color: '#90A4AE', fs: 6.8, weight: 800, align: 'center' })
  txt(ctx, 'mg·tanθ', c3, y + 34, { color: '#90A4AE', fs: 6.8, weight: 800, align: 'center' })
  txt(ctx, '差', c4, y + 34, { color: '#90A4AE', fs: 6.8, weight: 800, align: 'center' })
  ctx.save(); ctx.strokeStyle = 'rgba(144,164,174,0.35)'; ctx.lineWidth = 0.8
  ctx.beginPath(); ctx.moveTo(x + 11, y + 40); ctx.lineTo(x + w - 11, y + 40); ctx.stroke(); ctx.restore()
  const rows = [2, 4, 8]
  rows.forEach((q, i) => {
    const yy = y + 50 + i * 13
    const on = t >= TL3.ROWS[i]
    const F = force(60, q, 10)
    if (on) {
      rr(ctx, x + 11, yy - 8.8, w - 22, 12.4, 4)
      ctx.fillStyle = 'rgba(255,213,79,0.07)'; ctx.fill()
    }
    txt(ctx, on ? f0(q) : '—', c1, yy, { color: on ? '#CFD8DC' : '#546E7A', fs: 8.4, weight: 800, align: 'center', font: MONO })
    txt(ctx, on ? `${uN(F)}` : '—', c2, yy, { color: on ? '#FFE082' : '#546E7A', fs: 8.4, weight: 900, align: 'center', font: MONO })
    txt(ctx, on ? `${uN(F)}` : '—', c3, yy, { color: on ? '#C4B5FD' : '#546E7A', fs: 8.4, weight: 900, align: 'center', font: MONO })
    txt(ctx, on ? '<1%' : '—', c4, yy, { color: on ? '#A5D6A7' : '#546E7A', fs: 8.4, weight: 900, align: 'center', font: MONO })
  })
  const foot = t >= TL3.ROWS[2] ? '两条路线逐点吻合 ⇒ F = kQ₁Q₂/r²' : 'θ 由小到大：先 2 nC，再 4 nC、8 nC'
  txt(ctx, foot, x + w / 2, y + 99, { color: t >= TL3.ROWS[2] ? '#FFD54F' : '#90A4AE', fs: fitFs(ctx, foot, 7.8, w - 22), weight: 900, align: 'center' })
  return y + h + 6
}

function resultBox(ctx, G, y, text, col, on) {
  const x = G.panelX, w = G.PW, h = 30
  rr(ctx, x, y, w, h, 9)
  ctx.fillStyle = hexA(col, on ? 0.2 : 0.08); ctx.fill()
  ctx.strokeStyle = hexA(col, on ? 0.85 : 0.35); ctx.lineWidth = 1.2; ctx.stroke()
  txt(ctx, text, x + w / 2, y + h / 2 + 0.5, { color: on ? col : hexA(col, 0.85), fs: fitFs(ctx, text, 8.4, w - 16), weight: 900, align: 'center' })
}

function drawPanel(ctx, G, step, t, ui) {
  let y = headCard(ctx, G, step)
  y = drawReadout(ctx, G, step, t, ui, y)
  y = linesCard(ctx, G.panelX, y, G.PW, '公式与代入', formulaLines(step, ui))
  if (step === 1) y = tableQ(ctx, G, t, y)
  if (step === 2) y = tableR(ctx, G, t, y)
  if (step === 3) y = tableCmp(ctx, G, t, y)
  let rt
  if (step === 0) {
    rt = t >= TL0.FLIP ? ['异种电荷相吸：悬线偏向 A 球，偏角换到另一边', '#7DD3FC', true]
      : t >= TL0.SUM ? ['同种电荷相斥：B 球被推开，偏角张开', '#FF8A80', true]
        : ['观察三力：重力向下、拉力沿细线、库仑力水平', '#FFD54F', false]
  } else if (step === 1) {
    rt = t >= TL1.ROWS[3] ? ['q 加倍 ⇒ F 加倍：偏角依次张开（F ∝ q）', '#66BB6A', true]
      : [`q = ${f0(ui.q)} nC ⇒ F = ${uN(ui.F)} μN`, '#FFD54F', true]
  } else if (step === 2) {
    rt = t >= TL2.ROWS[3] ? ['r 减半 ⇒ F 变 4 倍：F ∝ 1/r²', '#66BB6A', true]
      : [`r = ${f0(ui.rCm)} cm ⇒ F = ${uN(ui.F)} μN`, '#FFD54F', true]
  } else {
    rt = t >= TL3.CONC ? ['F = kQ₁Q₂/r² 成立，k = 9.0×10⁹ N·m²/C²', '#66BB6A', true]
      : ['tanθ 与 F 成正比；θ 只是被放大的读数', '#FFD54F', false]
  }
  resultBox(ctx, G, y, rt[0], rt[1], rt[2])
}

function pillsFor(step, t, ui) {
  const gold = '#FFD54F', blue = '#7DD3FC', green = '#81C784', grey = '#90A4AE'
  if (step === 0) {
    const k = t >= TL0.P[0] ? TL0.P.filter((v) => t >= v).length : 0
    return [
      [`器材 ${k} / 5${k ? ' · ' + EL_NAMES[k - 1] : ''}`, gold],
      [ui.sB > 0 ? '同种电荷：相斥' : '异种电荷：相吸', ui.sB > 0 ? '#FF8A80' : blue],
    ]
  }
  if (step === 1) return [[`q = ${f0(ui.q)} nC`, blue], [`F = ${uN(ui.F)} μN`, gold], ['Q、r 锁死', grey]]
  if (step === 2) return [[`r = ${f0(ui.rCm)} cm`, blue], [`F = ${uN(ui.F)} μN`, gold], ['Q、q 锁死', grey]]
  return [['F = kQ₁Q₂/r²', gold], ['F = mg·tanθ', '#C4B5FD'], ['两条路线吻合', green]]
}

function drawScene(ctx, L, step, t, ui) {
  const G = ecGeom(L, !ui.compact)
  drawGvDarkSpace(ctx, L)
  drawTopBar(ctx, G, TOP_TITLE[step], chipsOf(step, ui))
  const arr = STEP_CANVAS[step]
  const ci = Math.min(arr.length - 1, Math.floor((t / DUR[step]) * arr.length))
  const cap = `▸ ${arr[ci].replace(/\*\*/g, '')}`
  const capMaxW = G.panelX - 10 - (L.left + 16)
  txt(ctx, cap, L.left + 16, L.top + L.H - 16, { color: '#B0C4D0', fs: fitFs(ctx, cap, 10.0, capMaxW), weight: 700 })

  const LG = cgGeom(G)
  topPills(ctx, G, pillsFor(step, t, ui), G.x0 + 2)
  drawStand(ctx, LG)
  drawRig(ctx, LG, ui, step === 0)
  if (step === 0) drawCallouts(ctx, LG, t >= TL0.P[0] ? TL0.P.filter((v) => t >= v).length : 0)
  if (step === 3 && t >= TL3.CONC) drawBanner(ctx, G, 'F = kQ₁Q₂/r²（k = 9.0×10⁹）已验证', '#66BB6A')
  if (!ui.compact) drawPanel(ctx, G, step, t, ui)
}

function chipsOf(step, ui) {
  if (step === 0) return [`k = 9.0×10⁹`, 'Q = 60 nC', 'q = 6 nC', 'r = 10 cm', 'm = 0.5 g']
  if (step === 1) return [`Q = ${f0(ui.Q1)} nC`, `r = ${f0(ui.rCm)} cm`, `q = ${f0(ui.q)} nC`, `F = ${uN(ui.F)} μN`, `θ = ${f2(ui.th)}°`]
  if (step === 2) return [`Q = ${f0(ui.Q1)} nC`, `q = ${f0(ui.q)} nC`, `r = ${f0(ui.rCm)} cm`, `F = ${uN(ui.F)} μN`, `θ = ${f2(ui.th)}°`]
  return [`q = ${f0(ui.q)} nC`, `F = ${uN(ui.F)} μN`, `θ = ${f2(ui.th)}°`, `放大 ${GAIN}×`]
}
/* ==================== 旧 Tab2 的文本工具（原样保留） ==================== */
function setFont(ctx, size, weight = '') {
  ctx.font = `${weight ? weight + ' ' : ''}${size}px ${FONT}`
}

function fitFont(ctx, text, maxW, size, weight = '') {
  setFont(ctx, size, weight)
  let s = size
  while (s > size * 0.62 && ctx.measureText(text).width > maxW) {
    s -= 0.4
    setFont(ctx, s, weight)
  }
  return s
}

const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' }
function supNum(n) { return String(n).split('').map((c) => SUP[c] || c).join('') }
function sciText(v, digits = 2) {
  if (!isFinite(v) || v === 0) return '0'
  const e = Math.floor(Math.log10(Math.abs(v)))
  const m = v / Math.pow(10, e)
  return `${m.toFixed(digits)}×10${supNum(e)}`
}



export default function CoulombLawScene() {
  const { compact, portrait } = useStageLayout()
  const initialTab = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('tab') === '2' ? 2 : 1
  const canvasRef = useRef(null)
  const animRef = useRef(0)
  const lastKey = useRef('')
  const [tab, setTab] = useState(initialTab)
  const [, forceUpdate] = useState(0)
  const bump = () => forceUpdate((n) => n + 1)

  const S = useRef({
    tab: initialTab, step: 0, t: 0, run: false, dinged: false, clock: 0,
    thSm: 0,
    man: null,                 // Tab1 手动：{ Q1, q, rCm, sB }
    dragHang: false,           // Tab1 拖悬挂点
    // Tab2（原样）：Q1 = A 球电量、Q2 = B 球电量、rCm、sB、gain
    Q1: 60, Q2: 6, rCm: 10, sB: 1, gain: ANGLE_GAIN,
    records: [],
    compare: false,
    dragSlider: null,
    dragBeam: false,
    toast: null,
    hover: null,
    diy: {
      stage: 'assemble',
      placed: { rig: false, A: false, B: false, ruler: false },
      hold: null,
      dragType: null,
      mx: 0, my: 0,
      points: [],
      graph: false,
    },
    _guideOpen: false,
  })

  /* ---------- 渲染循环：Tab1 暗场 / Tab2 旧画布 ---------- */
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    let last = performance.now()

    const loop = (now) => {
      const st = S.current
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      st.clock += dt

      if (st.tab === 1) {
        if (st.run) {
          st.t += dt
          const dur = DUR[st.step] || 0
          if (st.t >= dur) st.t = dur
        }
        const ui = stateOf(st.step, st.t, st)
        ui.compact = compact
        /* 图示偏角一阶平滑（换档有惯性，0.12 s） */
        st.thSm += (ui.thD - st.thSm) * Math.min(1, dt / 0.12)
        const drawn = { ...ui, thD: st.thSm }

        const w = canvas.clientWidth
        const h = canvas.clientHeight
        if (w && h) {
          const dpr = Math.min(devicePixelRatio || 1, 2)
          const cw = Math.round(w * dpr)
          const ch = Math.round(h * dpr)
          if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch }
          const L = ecLayout(w, h)
          const sc = L.k * dpr
          ctx.save()
          ctx.setTransform(1, 0, 0, 1, 0, 0)
          ctx.clearRect(0, 0, canvas.width, canvas.height)
          ctx.setTransform(sc, 0, 0, sc, canvas.width / 2, canvas.height / 2)
          try {
            drawScene(ctx, L, st.step, st.t, drawn, st.clock, -1)
          } catch (err) {
            ctx.fillStyle = '#FF8A80'
            ctx.font = '12px sans-serif'
            ctx.fillText(String(err && err.message ? err.message : err), -320, -200)
          }
          ctx.restore()
        }
        const done = st.run && st.t >= DUR[st.step]
        const key = `${st.step}|${done ? 1 : 0}|${st.run ? 1 : 0}|${ui.Q1}|${ui.q}|${ui.rCm}|${ui.sB}|${Math.floor(st.t * 8)}`
        if (key !== lastKey.current) {
          lastKey.current = key
          flushSync(bump)
        }
        animRef.current = requestAnimationFrame(loop)
        return
      }

      /* Tab2：旧画布的等比缩放（设计稿 560 高） */
      const rect = { width: canvas.clientWidth, height: canvas.clientHeight }
      const k = Math.min(1, rect.height / 560) || 1
      if (rect.width && rect.height) {
        const dpr = Math.min(devicePixelRatio || 1, 2)
        const cw = Math.round(rect.width * dpr)
        const ch = Math.round(rect.height * dpr)
        if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch }
        ctx.setTransform(dpr * k, 0, 0, dpr * k, 0, 0)
        const R = { canvas, ctx, W: rect.width / k, H: rect.height / k, k }
        canvas._R = R
        ctx.clearRect(0, 0, R.W, R.H)
        ctx.fillStyle = C.bg; ctx.fillRect(0, 0, R.W, R.H)
        canvas._clickAreas = []
        canvas._palAreas = []
        try {
          renderDiy(ctx, R.W, R.H)
        } catch (err) {
          ctx.fillStyle = '#B71C1C'
          ctx.font = '12px sans-serif'
          ctx.fillText(String(err && err.message ? err.message : err), 20, 24)
        }
        canvas._dbg = {
          tab: 2,
          diyStage: st.diy.stage,
          diyPlaced: Object.values(st.diy.placed).filter(Boolean).length,
          diyPoints: st.diy.points.length,
          graph: st.diy.graph,
        }
      }
      animRef.current = requestAnimationFrame(loop)
    }

    animRef.current = requestAnimationFrame(loop)
    return () => { if (animRef.current) cancelAnimationFrame(animRef.current) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, compact])

  function pushArea(a) {
    const cv = canvasRef.current
    if (!cv) return
    if (!cv._clickAreas) cv._clickAreas = []
    cv._clickAreas.push(a)
  }

  function say(text) {
    S.current.toast = { text, until: Date.now() + 2200 }
  }

  /* ---------- Tab1 交互 ---------- */
  function chooseStep(i) {
    const st = S.current
    st.step = i
    st.t = 0
    st.run = false
    st.dinged = false
    st.man = null
    st.thSm = 0
    lastKey.current = ''
    bump()
  }

  function changeTab(next) {
    const st = S.current
    st.tab = next
    st.compare = false
    st.diy.graph = false
    setTab(next)
    if (next === 1) chooseStep(0)
    lastKey.current = ''
    bump()
  }

  function resetAll() {
    if (S.current.tab === 2) {
      S.current.diy.stage = 'assemble'
      S.current.diy.placed = { rig: false, A: false, B: false, ruler: false }
      S.current.diy.points = []
      S.current.diy.graph = false
      bump()
      return
    }
    chooseStep(0)
  }

  const st = S.current
  const step = st.step
  const done = st.run && st.t >= DUR[step]
  const running = st.run && !done
  const t = st.t
  const ui = stateOf(step, t, st)

  function primaryFn() {
    const cur = S.current
    const d = DUR[cur.step]
    if (!cur.run || cur.t >= d) {
      cur.t = 0
      cur.run = true
      cur.dinged = false
      cur.man = null
      cur.thSm = 0
    } else {
      cur.t = d
      cur.run = true
    }
    lastKey.current = ''
    bump()
  }

  function setMan(patch) {
    const cur = S.current
    const base = cur.man || { Q1: Q_DEF, q: Q_B_DEF, rCm: R_DEF, sB: 1 }
    cur.man = { ...base, ...patch }
    cur.run = false
    lastKey.current = ''
    bump()
  }

  function cycleQ() {
    const cur = S.current
    const q0 = cur.man ? cur.man.q : ui.q
    const i = Q_B.indexOf(q0)
    setMan({ q: Q_B[(i + 1) % Q_B.length] })
  }

  function cycleR() {
    const cur = S.current
    const r0 = cur.man ? cur.man.rCm : ui.rCm
    const list = [30, 20, 15, 10, 5]
    const i = list.indexOf(r0)
    setMan({ rCm: list[(i + 1) % list.length] })
  }

  function cycleQ1() {
    const cur = S.current
    const Q0 = cur.man ? cur.man.Q1 : ui.Q1
    const list = [20, 40, 60, 80, 100]
    const i = list.indexOf(Q0)
    setMan({ Q1: list[(i + 1) % list.length] })
  }

  function toggleSign() {
    const cur = S.current
    const sB0 = cur.man ? cur.man.sB : ui.sB
    setMan({ sB: -sB0 })
  }
  /* ---------- Tab2 复用的旧画法（原样搬运，只把 drawRig 改名 drawRigLegacy） ---------- */
  function drawStageBack(ctx, G) {
    const { stage, tableY } = G
    const grad = ctx.createLinearGradient(0, stage.y0, 0, tableY)
    grad.addColorStop(0, C.wall)
    grad.addColorStop(1, '#FBFDFD')
    ctx.fillStyle = grad
    ctx.beginPath(); ctx.roundRect(stage.x0, stage.y0, stage.x1 - stage.x0, tableY - stage.y0 + 10, 12)
    ctx.fill()
    ctx.strokeStyle = '#E7EEF2'; ctx.lineWidth = 1
    ctx.beginPath(); ctx.roundRect(stage.x0 + 0.5, stage.y0 + 0.5, stage.x1 - stage.x0 - 1, tableY - stage.y0 + 9, 12)
    ctx.stroke()
  }

  // ─── 实验台 ───
  function drawBench(ctx, G) {
    const { stage, tableY } = G
    const x0 = stage.x0 + 14, x1 = stage.x1 - 14, d = 15
    ctx.beginPath()
    ctx.moveTo(x0, tableY); ctx.lineTo(x1, tableY)
    ctx.lineTo(x1 - 22, tableY + d); ctx.lineTo(x0 + 22, tableY + d)
    ctx.closePath()
    const g = ctx.createLinearGradient(0, tableY, 0, tableY + d)
    g.addColorStop(0, '#F6F2EA'); g.addColorStop(1, '#EFE8DC')
    ctx.fillStyle = g; ctx.fill()
    ctx.strokeStyle = '#DFD6C6'; ctx.lineWidth = 1; ctx.stroke()

    // 前沿厚度
    ctx.beginPath()
    ctx.moveTo(x0 + 22, tableY + d); ctx.lineTo(x1 - 22, tableY + d)
    ctx.lineTo(x1 - 24, tableY + d + 9); ctx.lineTo(x0 + 24, tableY + d + 9)
    ctx.closePath()
    ctx.fillStyle = '#E3DACA'; ctx.fill()
  }
  function drawRigLegacy(ctx, G, s, info, gm, opt = {}) {
    const { beamY, tableY, xA, AY, postX } = G
    const sc = G.sc || 1

    // 立柱（略俯视：左亮右暗）
    const pw = 7 * sc
    const pg = ctx.createLinearGradient(postX - pw, 0, postX + pw, 0)
    pg.addColorStop(0, '#D5DEE3'); pg.addColorStop(0.45, '#B3C0C7'); pg.addColorStop(1, '#8E9CA4')
    ctx.fillStyle = pg
    ctx.fillRect(postX - pw, beamY - 8 * sc, pw * 2, tableY - beamY + 12 * sc)
    // 立柱底座
    ctx.fillStyle = '#97A5AD'
    ctx.beginPath(); ctx.roundRect(postX - 26 * sc, tableY - 12 * sc, 52 * sc, 12 * sc, 3); ctx.fill()
    ctx.fillStyle = '#B9C5CB'
    ctx.beginPath(); ctx.roundRect(postX - 22 * sc, tableY - 16 * sc, 44 * sc, 6 * sc, 2); ctx.fill()

    // 横杆
    const x0 = xA - 34 * sc
    const bh = 10 * sc
    const bg = ctx.createLinearGradient(0, beamY - bh / 2, 0, beamY + bh / 2)
    bg.addColorStop(0, '#F0F4F6'); bg.addColorStop(1, '#C7D2D8')
    ctx.fillStyle = bg
    ctx.beginPath(); ctx.roundRect(x0, beamY - bh / 2, postX - x0 + 6 * sc, bh, 3); ctx.fill()
    ctx.strokeStyle = '#B8C5CC'; ctx.lineWidth = 0.8; ctx.stroke()
    // 横杆刻度
    ctx.strokeStyle = 'rgba(120,140,150,0.55)'
    ctx.lineWidth = 1
    for (let x = x0 + 6; x < postX - 4; x += 9 * sc) {
      ctx.beginPath(); ctx.moveTo(x, beamY + 1); ctx.lineTo(x, beamY + 3.5 * sc); ctx.stroke()
    }

    // A 球底座与立杆（大球体 → 宽底座、短立杆）
    const rA = 30 * sc
    ctx.fillStyle = '#8A97A0'
    ctx.beginPath(); ctx.roundRect(xA - 34 * sc, tableY - 12 * sc, 68 * sc, 12 * sc, 3); ctx.fill()
    ctx.fillStyle = '#AEBAC1'
    ctx.beginPath(); ctx.roundRect(xA - 30 * sc, tableY - 17 * sc, 60 * sc, 6 * sc, 2); ctx.fill()
    const rodTop = AY + rA * 0.68
    ctx.fillStyle = '#9FADB5'
    ctx.beginPath(); ctx.roundRect(xA - 4.5 * sc, rodTop, 9 * sc, tableY - 17 * sc - rodTop, 2); ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,0.5)'
    ctx.fillRect(xA - 3.8 * sc, rodTop, 2.4 * sc, tableY - 17 * sc - rodTop)

    // A 球：较大的带电球体，电荷分布在球表面（球面上一圈小 “+”）
    const ag = ctx.createRadialGradient(xA - 9 * sc, AY - 11 * sc, 2, xA, AY, rA)
    ag.addColorStop(0, '#FFFFFF'); ag.addColorStop(0.42, '#CBD6DC'); ag.addColorStop(1, '#77858D')
    ctx.beginPath(); ctx.arc(xA, AY, rA, 0, Math.PI * 2)
    ctx.fillStyle = ag; ctx.fill()
    ctx.strokeStyle = 'rgba(222,69,63,0.5)'; ctx.lineWidth = 1.4 * sc; ctx.stroke()
    setFont(ctx, 8.5 * sc, 'bold'); ctx.fillStyle = C.pos
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.globalAlpha = 0.8
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.26
      const rr = rA * (0.74 + (i % 2) * 0.14)
      ctx.fillText('+', xA + Math.cos(a) * rr, AY + Math.sin(a) * rr)
    }
    ctx.globalAlpha = 1
    setFont(ctx, 15 * sc, 'bold'); ctx.fillStyle = C.pos
    ctx.fillText('+', xA, AY)
    // A 标注
    setFont(ctx, 11 * sc, 'bold'); ctx.fillStyle = C.ink
    ctx.fillText('A', xA - rA - 13 * sc, AY - rA * 0.62)
    haloText(ctx, '+Q', xA, AY - rA - 13 * sc, C.pos, 10 * sc)

    // 悬挂点（滑块）
    const clipY = beamY - 13 * sc
    ctx.fillStyle = '#FFFFFF'
    ctx.strokeStyle = C.teal; ctx.lineWidth = 1.6
    ctx.beginPath(); ctx.roundRect(gm.slideX - 9 * sc, clipY, 18 * sc, 22 * sc, 4); ctx.fill(); ctx.stroke()
    ctx.fillStyle = 'rgba(18,166,155,0.18)'
    ctx.beginPath(); ctx.roundRect(gm.slideX - 6 * sc, clipY + 3 * sc, 12 * sc, 7 * sc, 2); ctx.fill()
    ctx.fillStyle = C.tealDark
    ctx.beginPath()
    ctx.moveTo(gm.slideX, clipY + 22 * sc)
    ctx.lineTo(gm.slideX - 4 * sc, clipY + 27 * sc)
    ctx.lineTo(gm.slideX + 4 * sc, clipY + 27 * sc)
    ctx.closePath(); ctx.fill()

    // B 球：细线悬挂的轻质小球（点电荷，画得小）
    const rB = 6 * sc
    ctx.strokeStyle = '#8E8377'; ctx.lineWidth = 1.2
    ctx.beginPath(); ctx.moveTo(gm.slideX, gm.dropY); ctx.lineTo(gm.ballX, gm.ballY - rB); ctx.stroke()

    const bg2 = ctx.createRadialGradient(gm.ballX - 2 * sc, gm.ballY - 2.5 * sc, 1, gm.ballX, gm.ballY, rB)
    bg2.addColorStop(0, '#FFFFFF'); bg2.addColorStop(0.45, '#CBD5DA'); bg2.addColorStop(1, '#7C8A92')
    ctx.beginPath(); ctx.arc(gm.ballX, gm.ballY, rB, 0, Math.PI * 2)
    ctx.fillStyle = bg2; ctx.fill()
    ctx.strokeStyle = info.sameSign ? C.pos : C.neg; ctx.lineWidth = 1.6 * sc; ctx.stroke()
    setFont(ctx, 8 * sc, 'bold'); ctx.fillStyle = info.sameSign ? C.pos : C.neg
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText(info.sameSign ? '+' : '−', gm.ballX, gm.ballY)

    setFont(ctx, 11 * sc, 'bold'); ctx.fillStyle = C.ink
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    // B 字母放在细线的另一侧、球体右/左下，避开细线与 F 箭头
    ctx.fillText('B', gm.ballX + gm.dir * (rB + 16 * sc), gm.ballY + 13 * sc)
    haloText(ctx, `${info.sameSign ? '+' : '−'}q`, gm.ballX, gm.ballY - rB - 14 * sc, info.sameSign ? C.pos : C.neg, 10 * sc)

    // 点击 B 球切换电性（小球点电荷 → 热区放大到 14*sc）；自己动手时不允许切换（控制变量）
    const hitR = Math.max(rB, 14 * sc)
    if (!opt.noToggle) pushArea({
      n: 'bBall',
      x: gm.ballX - hitR, y: gm.ballY - hitR, w: hitR * 2, h: hitR * 2,
      onClick: () => {
        S.current.sB = -S.current.sB
        say(`B 球已切换为${S.current.sB > 0 ? '正电' : '负电'} → ${S.current.sB > 0 ? '同种电荷相斥' : '异种电荷相吸'}`)
      },
    })

    // 拖动悬挂点改距离
    pushArea({
      n: 'beam',
      x: gm.slideX - 12 * sc, y: clipY - 4, w: 24 * sc, h: 26 * sc, cursor: 'grab', drag: 'beam',
      setX: (mx) => {
        const st = S.current
        let r = (mx - G.xA) / G.pxPerCm
        for (let i = 0; i < 6; i++) {
          const inf = coulombInfo({ ...st, rCm: r })
          const th = (Math.min(inf.thetaDraw, THETA_DRAW_LEGACY) * Math.PI) / 180
          const d = inf.sameSign ? 1 : -1
          r = (mx - G.xA - d * G.L * Math.sin(th)) / G.pxPerCm
        }
        st.rCm = clamp(Math.round(r * 2) / 2, R_MIN, R_MAX)
      },
    })

    // 竖直参考虚线（悬挂点正下方）
    ctx.save()
    ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(150,165,172,0.75)'; ctx.lineWidth = 1
    ctx.beginPath(); ctx.moveTo(gm.slideX, gm.dropY); ctx.lineTo(gm.slideX, gm.ballY + 14 * sc); ctx.stroke()
    ctx.restore()
  }

  function drawRuler(ctx, G, s, info, gm) {
    const { xA, AY, tableY } = G
    const sc = G.sc || 1
    const ry = Math.min(Math.max(gm.ballY, AY) + 62 * sc, tableY - 16 * sc)
    const x1 = xA, x2 = gm.ballX

    // 白描边打底，避免与箭头/立杆压叠
    ctx.save()
    ctx.lineCap = 'butt'
    ctx.strokeStyle = 'rgba(255,255,255,0.92)'; ctx.lineWidth = 5
    ctx.beginPath(); ctx.moveTo(x1, ry); ctx.lineTo(x2, ry); ctx.stroke()
    ctx.setLineDash([6, 4])
    ctx.strokeStyle = '#9FB0B8'; ctx.lineWidth = 1.2
    ctx.beginPath(); ctx.moveTo(x1, ry); ctx.lineTo(x2, ry); ctx.stroke()
    ctx.setLineDash([])
    // 两端竖线
    ctx.strokeStyle = '#7E919A'; ctx.lineWidth = 1.4
    for (const x of [x1, x2]) {
      ctx.beginPath(); ctx.moveTo(x, ry - 5); ctx.lineTo(x, ry + 5); ctx.stroke()
    }
    ctx.restore()

    // r 标签
    const label = `r = ${s.rCm.toFixed(1)} cm`
    setFont(ctx, 11, 'bold')
    const tw = ctx.measureText(label).width + 18
    const lx = (x1 + x2) / 2 - tw / 2
    ctx.beginPath(); ctx.roundRect(lx, ry - 9, tw, 18, 9)
    ctx.fillStyle = C.card; ctx.fill()
    ctx.strokeStyle = '#CBD8DE'; ctx.lineWidth = 1; ctx.stroke()
    ctx.fillStyle = C.tealDark
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText(label, (x1 + x2) / 2, ry + 1)
  }

  // ─── 受力箭头 ───
  function drawForces(ctx, G, s, info, gm) {
    const { dir, ballX, ballY, slideX } = gm
    const sc = G.sc || 1
    const rB = 6 * sc, rA = 30 * sc
    const mgPx = 44 * sc
    const thetaRad = gm.th
    const tanDraw = Math.tan(thetaRad)
    const Fpx = clamp(mgPx * tanDraw * 3.6, 14 * sc, 150 * sc)

    // 细线方向单位向量（从球指向悬挂点）
    const dx = slideX - ballX, dy = gm.dropY - ballY
    const len = Math.hypot(dx, dy) || 1
    const ux = dx / len, uy = dy / len

    // 重力 mg（竖直向下，往左让开球体与电荷标签）
    arrow(ctx, ballX - 32 * sc, ballY + rB - 4 * sc, ballX - 32 * sc, ballY + rB - 4 * sc + mgPx, C.mg, 1.8, 'mg', '#233', 9)
    // 悬线拉力 T（沿细线方向，不给文字标签，避免压住 −q 与偏角弧）
    const tPx = clamp(mgPx / Math.max(0.55, Math.cos(thetaRad)), mgPx, 120 * sc)
    arrow(ctx, ballX + ux * (rB + 2), ballY + uy * (rB + 2),
      ballX + ux * (rB + 2) + ux * tPx, ballY + uy * (rB + 2) + uy * tPx, C.tension, 1.8, '')

    // 静电力 F（水平；标签放在箭尖外侧，避免与 B 字母叠在一起）
    const fx0 = ballX + dir * (rB + 2 * sc)
    const fx1 = fx0 + dir * Fpx
    arrow(ctx, fx0, ballY, fx1, ballY, C.teal, 3, '')
    setFont(ctx, 11, 'bold'); ctx.fillStyle = '#0B4F4A'
    ctx.textAlign = dir > 0 ? 'left' : 'right'; ctx.textBaseline = 'middle'
    ctx.fillText('F', fx1 + dir * 5, ballY)

    // A 球的反作用力 F′（等大反向）
    const ax0 = G.xA - dir * (rA + 2 * sc)
    const ax1 = ax0 - dir * Fpx
    arrow(ctx, ax0, G.AY, ax1, G.AY, C.teal, 3, '')
    setFont(ctx, 11, 'bold'); ctx.fillStyle = '#0B4F4A'
    ctx.textAlign = dir > 0 ? 'right' : 'left'; ctx.textBaseline = 'middle'
    ctx.fillText('F′', ax1 - dir * 5, G.AY)

    // 偏角 θ（悬挂点处：竖直向下 ↔ 细线）
    const px0 = slideX, py0 = gm.dropY
    const arcR = Math.min(54 * sc, len * 0.5)
    const a0 = Math.PI / 2                                  // 竖直向下
    const a1 = Math.atan2(ballY - py0, ballX - px0)         // 悬挂点 → 球 的方向
    ctx.save()
    ctx.strokeStyle = C.gold; ctx.lineWidth = 2
    ctx.beginPath(); ctx.arc(px0, py0, arcR, Math.min(a0, a1), Math.max(a0, a1)); ctx.stroke()
    // 两条夹边的短引线
    ctx.strokeStyle = 'rgba(226,163,60,0.7)'; ctx.lineWidth = 1.2
    ctx.beginPath(); ctx.moveTo(px0, py0 + 8); ctx.lineTo(px0, py0 + arcR - 4); ctx.stroke()
    ctx.restore()

    // 标签贴着弧的外侧：小角时在左、偏角大时换到右，避免压住细线
    const side = (info.thetaDraw ?? info.theta) > 22 ? 1 : -1
    const label = `θ = ${fmtTheta(info.theta)}°`
    setFont(ctx, 11, 'bold')
    const tw = ctx.measureText(label).width + 14
    const lx = px0 + side * (arcR + 10 + tw / 2)
    const ly = py0 + arcR * 0.72
    ctx.beginPath(); ctx.roundRect(lx - tw / 2, ly - 9, tw, 18, 9)
    ctx.fillStyle = '#FFF7E6'; ctx.fill()
    ctx.strokeStyle = '#E8C98A'; ctx.lineWidth = 1; ctx.stroke()
    ctx.fillStyle = '#8A5A12'
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText(label, lx, ly + 1)
  }
  function arrow(ctx, x0, y0, x1, y1, color, width, label, labelColor = '#233', labelSize = 10) {
    const dx = x1 - x0, dy = y1 - y0
    const L = Math.hypot(dx, dy)
    if (L < 6) return
    const ux = dx / L, uy = dy / L
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round'
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1 - ux * 6, y1 - uy * 6); ctx.stroke()
    ctx.lineCap = 'butt'
    // 箭头
    const hw = Math.max(4, width * 1.9), hl = Math.max(9, width * 3.4)
    const px = -uy, py = ux
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.moveTo(x1, y1)
    ctx.lineTo(x1 - ux * hl + px * hw, y1 - uy * hl + py * hw)
    ctx.lineTo(x1 - ux * hl - px * hw, y1 - uy * hl - py * hw)
    ctx.closePath(); ctx.fill()

    if (label) {
      setFont(ctx, labelSize, 'bold')
      const tw = ctx.measureText(label).width
      const mx = (x0 + x1) / 2, my = (y0 + y1) / 2
      const nx = -uy, ny = ux
      const off = width + 8
      ctx.fillStyle = 'rgba(255,255,255,0.92)'
      ctx.beginPath(); ctx.roundRect(mx + nx * off - tw / 2 - 3, my + ny * off - 8, tw + 6, 15, 4); ctx.fill()
      ctx.fillStyle = labelColor
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(label, mx + nx * off, my + ny * off)
    }
  }
  function drawToast(ctx, W, H, s) {
    const t = s.toast
    if (!t || Date.now() > t.until) return
    const left = Math.max(0, (t.until - Date.now()) / 2200)
    setFont(ctx, 11, 'bold')
    const tw = ctx.measureText(t.text).width + 34
    const x = (W - tw) / 2, y = H - 46
    ctx.globalAlpha = Math.min(1, left * 2.2)
    ctx.beginPath(); ctx.roundRect(x, y, tw, 28, 14)
    ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill()
    ctx.strokeStyle = '#CFE3E1'; ctx.lineWidth = 1; ctx.stroke()
    ctx.fillStyle = C.tealDark
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText(t.text, W / 2, y + 15)
    ctx.globalAlpha = 1
  }

  // ================================================================
  //  Tab 2：自己动手 —— ① 组装装置 ② 测量取点 ③ 作图验证
  // ================================================================
  function renderDiy(ctx, W, H) {
    if (S.current.diy.stage === 'assemble') renderDiyAssemble(ctx, W, H)
    else renderDiyMeasure(ctx, W, H)
  }

  function diyGeom(W, H) {
    const palW = 174, palX = W - palW - 12
    const org = { x: 14, y: 56 }
    const aw = palX - 12 - org.x, ah = H - 18 - org.y
    const sc = clamp(Math.min(aw / 980, ah / 640), 1, 1.55)
    const area = { x0: 0, x1: aw / sc, y0: 0, y1: ah / sc }
    const tableY = area.y1 - 52
    const beamY = 56
    const postX = area.x1 - 62
    const xA = 126
    const AY = tableY - 132
    const slideX = xA + clamp((postX - xA) * 0.46, 130, 420)
    const rulerY = Math.min(AY + 62, tableY - 30)
    return { palW, palX, org, sc, area, tableY, beamY, postX, xA, AY, slideX, rulerY }
  }
  // 组装区坐标 → 画布坐标（右键判位用）
  const diyToLocal = (A, x, y) => ({ x: (x - A.org.x) / A.sc, y: (y - A.org.y) / A.sc })

  // ────────── ① 组装 ──────────
  function renderDiyAssemble(ctx, W, H) {
    const s = S.current, dy = s.diy
    const A = diyGeom(W, H)

    setFont(ctx, 13, 'bold'); ctx.fillStyle = C.ink
    ctx.textAlign = 'left'; ctx.textBaseline = 'top'
    ctx.fillText('自己动手 · ① 组装装置', A.org.x + 4, 14)
    setFont(ctx, 10); ctx.fillStyle = C.sub
    ctx.fillText('点一下（或拖一下）右侧器材，它会吸附到虚线装配位；右键可取下重放。四件齐了才能开始测量。', A.org.x + 4, 33)

    ctx.save()
    ctx.translate(A.org.x, A.org.y)
    ctx.scale(A.sc, A.sc)

    const G = { stage: { x0: A.area.x0, x1: A.area.x1, y0: A.area.y0 }, tableY: A.tableY }
    drawStageBack(ctx, G)
    // 淡网格：让空舞台不至于太空
    ctx.strokeStyle = 'rgba(140,165,175,0.16)'; ctx.lineWidth = 1
    for (let gx = 30; gx < A.area.x1; gx += 40) {
      ctx.beginPath(); ctx.moveTo(gx, 8); ctx.lineTo(gx, A.tableY); ctx.stroke()
    }
    for (let gy = 28; gy < A.tableY; gy += 40) {
      ctx.beginPath(); ctx.moveTo(8, gy); ctx.lineTo(A.area.x1 - 8, gy); ctx.stroke()
    }
    drawBench(ctx, G)

    drawDiyGhosts(ctx, A, dy)
    if (dy.placed.rig) drawDiyStand(ctx, A)
    if (dy.placed.A) drawDiySphereA(ctx, A)
    if (dy.placed.B) drawDiyBallB(ctx, A)
    if (dy.placed.ruler) drawDiyRuler(ctx, A)
    ctx.restore()

    drawDiyPalette(ctx, A, W, H)
    if (dy.hold) { ctx.save(); ctx.globalAlpha = 0.8; drawDiyIcon(ctx, dy.mx, dy.my, dy.hold, false, true); ctx.restore() }
    drawToast(ctx, W, H, s)
  }

  function drawDiyGhosts(ctx, A, dy) {
    const part = (type, paint, fillPaint) => {
      if (dy.placed[type]) return
      const active = dy.hold === type
      ctx.save()
      if (fillPaint) {
        fillPaint()
        ctx.fillStyle = active ? 'rgba(18,166,155,0.10)' : 'rgba(148,168,176,0.07)'
        ctx.fill()
      }
      ctx.setLineDash([5, 4])
      ctx.strokeStyle = active ? 'rgba(18,166,155,0.92)' : 'rgba(126,150,160,0.55)'
      ctx.lineWidth = active ? 2 : 1.1
      paint()
      ctx.restore()
    }
    part('rig', () => {
      ctx.strokeRect(A.postX - 6, A.beamY - 10, 12, A.tableY - A.beamY + 12)
      ctx.strokeRect(A.postX - 26, A.tableY - 12, 52, 12)
      ctx.strokeRect(A.xA - 30, A.beamY - 5, A.postX - A.xA + 34, 10)
    }, () => { ctx.beginPath(); ctx.rect(A.postX - 6, A.beamY - 10, 12, A.tableY - A.beamY + 12) })
    part('A', () => {
      ctx.beginPath(); ctx.arc(A.xA, A.AY, 32, 0, Math.PI * 2); ctx.stroke()
      ctx.strokeRect(A.xA - 30, A.tableY - 12, 60, 12)
      ctx.strokeRect(A.xA - 5, A.AY + 30, 10, A.tableY - 12 - (A.AY + 30))
    }, () => { ctx.beginPath(); ctx.arc(A.xA, A.AY, 32, 0, Math.PI * 2) })
    part('B', () => {
      ctx.beginPath(); ctx.moveTo(A.slideX, A.beamY + 4); ctx.lineTo(A.slideX, A.AY - 12); ctx.stroke()
      ctx.beginPath(); ctx.arc(A.slideX, A.AY, 11, 0, Math.PI * 2); ctx.stroke()
    }, () => { ctx.beginPath(); ctx.arc(A.slideX, A.AY, 11, 0, Math.PI * 2) })
    part('ruler', () => {
      ctx.strokeRect(A.xA + 36, A.rulerY - 9, A.slideX - A.xA + 26, 20)
    }, () => { ctx.beginPath(); ctx.rect(A.xA + 36, A.rulerY - 9, A.slideX - A.xA + 26, 20) })

    const badge = (txt, x, y, name, side) => {
      ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2)
      ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.fill()
      ctx.strokeStyle = 'rgba(126,150,160,0.65)'; ctx.lineWidth = 1; ctx.stroke()
      setFont(ctx, 9, 'bold'); ctx.fillStyle = C.sub
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(txt, x, y + 0.5)
      if (name) {
        setFont(ctx, 8.5); ctx.fillStyle = 'rgba(93,112,121,0.75)'
        ctx.textAlign = side === 'left' ? 'right' : 'left'
        ctx.fillText(name, side === 'left' ? x - 13 : x + 13, y + 0.5)
      }
    }
    if (!dy.placed.rig) badge('①', A.postX - 22, A.beamY + 30, '底座支架', 'left')
    if (!dy.placed.A) badge('②', A.xA - 44, A.AY - 42, '带电球 A', 'right')
    if (!dy.placed.B) badge('③', A.slideX + 22, A.AY - 26, '点电荷 B + 细线', 'right')
    if (!dy.placed.ruler) badge('④', A.xA + 26, A.rulerY - 24, '刻度尺', 'right')
  }

  function drawDiyStand(ctx, A) {
    const pw = 7
    const pg = ctx.createLinearGradient(A.postX - pw, 0, A.postX + pw, 0)
    pg.addColorStop(0, '#D5DEE3'); pg.addColorStop(0.45, '#B3C0C7'); pg.addColorStop(1, '#8E9CA4')
    ctx.fillStyle = pg
    ctx.fillRect(A.postX - pw, A.beamY - 8, pw * 2, A.tableY - A.beamY + 12)
    ctx.fillStyle = '#97A5AD'
    ctx.beginPath(); ctx.roundRect(A.postX - 26, A.tableY - 12, 52, 12, 3); ctx.fill()
    ctx.fillStyle = '#B9C5CB'
    ctx.beginPath(); ctx.roundRect(A.postX - 22, A.tableY - 16, 44, 6, 2); ctx.fill()

    const x0 = A.xA - 34, bh = 10
    const bg = ctx.createLinearGradient(0, A.beamY - bh / 2, 0, A.beamY + bh / 2)
    bg.addColorStop(0, '#F0F4F6'); bg.addColorStop(1, '#C7D2D8')
    ctx.fillStyle = bg
    ctx.beginPath(); ctx.roundRect(x0, A.beamY - bh / 2, A.postX - x0 + 6, bh, 3); ctx.fill()
    ctx.strokeStyle = '#B8C5CC'; ctx.lineWidth = 0.8; ctx.stroke()
    ctx.strokeStyle = 'rgba(120,140,150,0.55)'; ctx.lineWidth = 1
    for (let x = x0 + 6; x < A.postX - 4; x += 9) {
      ctx.beginPath(); ctx.moveTo(x, A.beamY + 1); ctx.lineTo(x, A.beamY + 3.5); ctx.stroke()
    }
  }

  function drawDiySphereA(ctx, A) {
    const rA = 32
    ctx.fillStyle = '#8A97A0'
    ctx.beginPath(); ctx.roundRect(A.xA - 34, A.tableY - 12, 68, 12, 3); ctx.fill()
    ctx.fillStyle = '#AEBAC1'
    ctx.beginPath(); ctx.roundRect(A.xA - 30, A.tableY - 17, 60, 6, 2); ctx.fill()
    const rodTop = A.AY + rA * 0.68
    ctx.fillStyle = '#9FADB5'
    ctx.beginPath(); ctx.roundRect(A.xA - 4.5, rodTop, 9, A.tableY - 17 - rodTop, 2); ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,0.5)'
    ctx.fillRect(A.xA - 3.8, rodTop, 2.4, A.tableY - 17 - rodTop)

    const ag = ctx.createRadialGradient(A.xA - 9, A.AY - 11, 2, A.xA, A.AY, rA)
    ag.addColorStop(0, '#FFFFFF'); ag.addColorStop(0.42, '#CBD6DC'); ag.addColorStop(1, '#77858D')
    ctx.beginPath(); ctx.arc(A.xA, A.AY, rA, 0, Math.PI * 2)
    ctx.fillStyle = ag; ctx.fill()
    ctx.strokeStyle = 'rgba(222,69,63,0.5)'; ctx.lineWidth = 1.4; ctx.stroke()

    ctx.globalAlpha = 0.8
    setFont(ctx, 9, 'bold'); ctx.fillStyle = C.pos
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.26
      const rr = rA * (0.74 + (i % 2) * 0.14)
      ctx.fillText('+', A.xA + Math.cos(a) * rr, A.AY + Math.sin(a) * rr)
    }
    ctx.globalAlpha = 1
    setFont(ctx, 16, 'bold'); ctx.fillStyle = C.pos
    ctx.fillText('+', A.xA, A.AY)
    setFont(ctx, 11, 'bold'); ctx.fillStyle = C.ink
    ctx.fillText('A', A.xA - rA - 13, A.AY - rA * 0.7)
    haloText(ctx, '+Q', A.xA, A.AY - rA - 13, C.pos, 10)
  }

  function drawDiyBallB(ctx, A) {
    const clipY = A.beamY - 13
    ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = C.teal; ctx.lineWidth = 1.6
    ctx.beginPath(); ctx.roundRect(A.slideX - 9, clipY, 18, 22, 4); ctx.fill(); ctx.stroke()
    ctx.fillStyle = 'rgba(18,166,155,0.18)'
    ctx.beginPath(); ctx.roundRect(A.slideX - 6, clipY + 3, 12, 7, 2); ctx.fill()

    ctx.strokeStyle = '#8E8377'; ctx.lineWidth = 1.2
    ctx.beginPath(); ctx.moveTo(A.slideX, A.beamY + 9); ctx.lineTo(A.slideX, A.AY - 7); ctx.stroke()

    const rB = 7
    const bg2 = ctx.createRadialGradient(A.slideX - 2, A.AY - 2.5, 1, A.slideX, A.AY, rB)
    bg2.addColorStop(0, '#FFFFFF'); bg2.addColorStop(0.45, '#CBD5DA'); bg2.addColorStop(1, '#7C8A92')
    ctx.beginPath(); ctx.arc(A.slideX, A.AY, rB, 0, Math.PI * 2)
    ctx.fillStyle = bg2; ctx.fill()
    ctx.strokeStyle = C.pos; ctx.lineWidth = 1.6; ctx.stroke()
    setFont(ctx, 9, 'bold'); ctx.fillStyle = C.pos
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText('+', A.slideX, A.AY)
    setFont(ctx, 11, 'bold'); ctx.fillStyle = C.ink
    ctx.fillText('B', A.slideX + 22, A.AY + 13)
    haloText(ctx, '+q', A.slideX, A.AY - rB - 14, C.pos, 10)
  }

  function drawDiyRuler(ctx, A) {
    const x0 = A.xA + 36, x1 = A.slideX + 30, y = A.rulerY, h = 15
    const g = ctx.createLinearGradient(0, y - h / 2, 0, y + h / 2)
    g.addColorStop(0, '#FBF3E2'); g.addColorStop(1, '#E7D8BB')
    ctx.fillStyle = g
    ctx.beginPath(); ctx.roundRect(x0, y - h / 2, x1 - x0, h, 2); ctx.fill()
    ctx.strokeStyle = '#D6C4A2'; ctx.lineWidth = 1; ctx.stroke()
    ctx.strokeStyle = 'rgba(120,100,70,0.7)'; ctx.lineWidth = 1
    const n = Math.floor((x1 - x0) / 10)
    for (let i = 0; i <= n; i++) {
      const x = x0 + i * 10, long = i % 5 === 0
      ctx.beginPath(); ctx.moveTo(x, y - h / 2); ctx.lineTo(x, y - h / 2 + (long ? 8 : 4)); ctx.stroke()
    }
    setFont(ctx, 8); ctx.fillStyle = 'rgba(90,72,48,0.85)'
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
    ctx.fillText('cm', x1 + 6, y)
  }

  function drawDiyIcon(ctx, x, y, type, ready, big) {
    const k = big ? 1.5 : 1
    ctx.save(); ctx.translate(x, y)
    if (type === 'rig') {
      ctx.strokeStyle = '#8E9CA4'; ctx.lineWidth = 2
      ctx.beginPath(); ctx.moveTo(0, -10 * k); ctx.lineTo(0, 8 * k); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(-9 * k, 8 * k); ctx.lineTo(9 * k, 8 * k); ctx.stroke()
      ctx.strokeStyle = '#C7D2D8'; ctx.lineWidth = 3
      ctx.beginPath(); ctx.moveTo(-12 * k, -10 * k); ctx.lineTo(7 * k, -10 * k); ctx.stroke()
    } else if (type === 'A') {
      const r = 7 * k
      ctx.fillStyle = '#CBD6DC'; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill()
      ctx.strokeStyle = 'rgba(222,69,63,0.6)'; ctx.lineWidth = 1.2; ctx.stroke()
      setFont(ctx, 7 * k, 'bold'); ctx.fillStyle = C.pos
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2
        ctx.fillText('+', Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.82)
      }
      ctx.fillText('+', 0, 0)
    } else if (type === 'B') {
      ctx.strokeStyle = '#8E8377'; ctx.lineWidth = 1
      ctx.beginPath(); ctx.moveTo(0, -11 * k); ctx.lineTo(0, -3 * k); ctx.stroke()
      ctx.fillStyle = '#CBD5DA'; ctx.beginPath(); ctx.arc(0, 2 * k, 4 * k, 0, Math.PI * 2); ctx.fill()
      ctx.strokeStyle = C.pos; ctx.lineWidth = 1.3; ctx.stroke()
      setFont(ctx, 6.5 * k, 'bold'); ctx.fillStyle = C.pos
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText('+', 0, 2 * k)
    } else if (type === 'ruler') {
      const g = ctx.createLinearGradient(0, -4 * k, 0, 4 * k)
      g.addColorStop(0, '#FBF3E2'); g.addColorStop(1, '#E7D8BB')
      ctx.fillStyle = g; ctx.fillRect(-11 * k, -4 * k, 22 * k, 8 * k)
      ctx.strokeStyle = '#D6C4A2'; ctx.lineWidth = 1; ctx.strokeRect(-11 * k, -4 * k, 22 * k, 8 * k)
      ctx.strokeStyle = 'rgba(120,100,70,0.7)'
      for (let i = 0; i <= 4; i++) {
        const xx = -9 * k + i * 4.4 * k
        ctx.beginPath(); ctx.moveTo(xx, -4 * k); ctx.lineTo(xx, i % 2 === 0 ? 1 * k : -1 * k); ctx.stroke()
      }
    }
    if (ready) {
      ctx.beginPath(); ctx.arc(9 * k, 9 * k, 4, 0, Math.PI * 2)
      ctx.fillStyle = C.teal; ctx.fill()
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.4
      ctx.beginPath(); ctx.moveTo(7 * k, 9 * k); ctx.lineTo(8.6 * k, 10.8 * k); ctx.lineTo(11.4 * k, 6.8 * k); ctx.stroke()
    }
    ctx.restore()
  }

  function drawDiyPalette(ctx, A, W, H) {
    const dy = S.current.diy
    const x = A.palX, w = A.palW, y = 12, h = H - 24
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 10)
    ctx.fillStyle = C.card; ctx.fill()
    ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.stroke()

    const n = DIY_PARTS.filter((p) => dy.placed[p.type]).length
    setFont(ctx, 11.5, 'bold'); ctx.fillStyle = C.ink
    ctx.textAlign = 'left'; ctx.textBaseline = 'top'
    ctx.fillText('器材区', x + 12, y + 12)
    ctx.textAlign = 'right'; ctx.fillStyle = n === 4 ? C.teal : C.sub
    ctx.fillText(`${n}/${DIY_PARTS.length}`, x + w - 12, y + 12)

    const cardH = 54
    DIY_PARTS.forEach((p, i) => {
      const cy = y + 34 + i * (cardH + 8)
      const ready = dy.placed[p.type]
      const hot = dy.hold === p.type
      ctx.beginPath(); ctx.roundRect(x + 8, cy, w - 16, cardH, 8)
      ctx.fillStyle = ready ? '#F2FBF9' : '#FFFFFF'; ctx.fill()
      ctx.strokeStyle = ready ? 'rgba(18,166,155,0.5)' : hot ? C.teal : '#E1E8EB'
      ctx.lineWidth = hot ? 2 : 1; ctx.stroke()

      drawDiyIcon(ctx, x + 26, cy + 27, p.type, ready)
      setFont(ctx, 8.5); ctx.fillStyle = ready ? C.tealDark : C.faint
      ctx.textAlign = 'left'; ctx.textBaseline = 'top'
      ctx.fillText(`${p.no} ${ready ? '已装配' : '点一下装配'}`, x + 44, cy + 9)
      setFont(ctx, 10, 'bold'); ctx.fillStyle = C.ink
      ctx.fillText(p.name, x + 44, cy + 22)
      setFont(ctx, 8.5); ctx.fillStyle = C.sub
      fitFont(ctx, p.hint, w - 52, 8.5)
      ctx.fillText(p.hint, x + 44, cy + 38)

      pushArea({ n: `diyPart:${p.type}`, x: x + 8, y: cy, w: w - 16, h: cardH, holdType: p.type, cursor: 'pointer' })
    })

    const by = H - 88
    if (n === 4) {
      drawBtn(ctx, x + 10, by, w - 20, 30, '▶ 开始测量', 'primary', () => startDiyMeasure(), 'diyStart')
      setFont(ctx, 8.5); ctx.fillStyle = C.faint
      ctx.textAlign = 'center'; ctx.textBaseline = 'top'
      ctx.fillText('装置就位 —— 下一步自己取点', x + w / 2, by + 38)
    } else {
      const rest = DIY_PARTS.filter((p) => !dy.placed[p.type]).map((p) => p.no).join(' ')
      ctx.beginPath(); ctx.roundRect(x + 8, by, w - 16, 44, 8)
      ctx.fillStyle = '#F7FAFB'; ctx.fill()
      ctx.strokeStyle = '#E3EBEF'; ctx.lineWidth = 1; ctx.stroke()
      setFont(ctx, 9.5, 'bold'); ctx.fillStyle = C.sub
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(`还差 ${4 - n} 件：${rest}`, x + w / 2, by + 15)
      setFont(ctx, 8.5); ctx.fillStyle = C.faint
      ctx.fillText('四件齐了才能开始测量', x + w / 2, by + 31)
    }
  }

  function diyInstall(type) {
    const dy = S.current.diy
    if (dy.placed[type]) { say('这件器材已经装好了'); return }
    dy.placed[type] = true
    const part = DIY_PARTS.find((p) => p.type === type)
    const left = DIY_PARTS.filter((p) => !dy.placed[p.type])
    say(left.length ? `${part ? part.name : '器材'} 已吸附到位 · 还差 ${left.length} 件` : '四件器材齐了 → 点「▶ 开始测量」')
  }

  function startDiyMeasure() {
    const s = S.current
    if (DIY_PARTS.some((p) => !s.diy.placed[p.type])) { say('先把四件器材装齐'); return }
    s.diy.stage = 'measure'
    s.diy.points = []
    s.diy.graph = false
    s.Q1 = 70; s.Q2 = 5; s.sB = 1; s.rCm = 20
    say('开始测量：Q、q 固定，只改距离 r，逐组点「记录这一组」')
  }

  function diyRebuild() {
    const s = S.current
    s.diy = { stage: 'assemble', placed: { rig: false, A: false, B: false, ruler: false }, hold: null, dragType: null, mx: 0, my: 0, points: [], graph: false }
    say('已回到组装阶段，可以重新搭一遍')
  }

  // ────────── ② 测量取点 ──────────
  function renderDiyMeasure(ctx, W, H) {
    const s = S.current
    const info = coulombInfo(s)
    const G = makeLayout(W, H)
    const gm = rigGeom(G, s, info)

    setFont(ctx, 13, 'bold'); ctx.fillStyle = C.ink
    ctx.textAlign = 'left'; ctx.textBaseline = 'top'
    ctx.fillText('自己动手 · ② 测量取点', 26, 14)
    setFont(ctx, 10); ctx.fillStyle = C.sub
    const line = `拖动横杆上的悬挂点（或用面板滑块）改变 r，点「记录这一组」；至少 3 组才能作图 —— 拖得越近 θ 越大，但别忘 θ 只用来比较力的大小`
    fitFont(ctx, line, W - 320, 10)
    ctx.fillText(line, 26, 33)

    drawStageBack(ctx, G)
    drawBench(ctx, G)
    drawRigLegacy(ctx, G, s, info, gm, { noToggle: true })
    drawRuler(ctx, G, s, info, gm)
    drawForces(ctx, G, s, info, gm)
    drawDiyPanel(ctx, W, H, G, s, info)
    if (s.diy.graph) drawDiyGraph(ctx, W, H, s)
    drawToast(ctx, W, H, s)
  }

  function drawDiyPanel(ctx, W, H, G, s, info) {
    const x = W - 282, w = 262, y = 76, h = Math.max(340, H - 76 - 112)
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 10)
    ctx.fillStyle = C.card; ctx.fill()
    ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.stroke()

    let ky = y + 14
    ctx.textAlign = 'left'; ctx.textBaseline = 'top'
    setFont(ctx, 12, 'bold'); ctx.fillStyle = C.ink
    ctx.fillText('测量与记录', x + 14, ky)
    setFont(ctx, 9); ctx.fillStyle = C.sub
    ctx.fillText('Q、q 固定为 +70 nC / +5 nC —— 只改距离 r（控制变量）', x + 14, ky + 18)

    // 读数
    ky += 40
    setFont(ctx, 9.5); ctx.fillStyle = C.sub
    ctx.fillText('投影放大 8× 读数', x + 14, ky)
    const thTxt = fmtTheta(info.theta)
    setFont(ctx, 26, 'bold'); ctx.fillStyle = '#8A5A12'
    ctx.fillText(`${thTxt}°`, x + 14, ky + 14)
    setFont(ctx, 9); ctx.fillStyle = C.ink
    ctx.textAlign = 'right'
    ctx.fillText(`F = ${sciText(info.F)} N`, x + w - 14, ky + 24)
    ctx.textAlign = 'left'
    setFont(ctx, 8.5); ctx.fillStyle = C.faint
    ctx.fillText('面板数值是真的；画出来的偏角按 8× 放大', x + 14, ky + 44)

    // r 滑块
    ky += 66
    setFont(ctx, 9.5, 'bold'); ctx.fillStyle = C.ink
    ctx.fillText('球心距 r', x + 14, ky)
    ctx.textAlign = 'right'; ctx.fillStyle = C.tealDark
    ctx.fillText(`${s.rCm.toFixed(1)} cm`, x + w - 14, ky)
    ctx.textAlign = 'left'
    const ratio = (s.rCm - R_MIN) / (R_MAX - R_MIN)
    drawSlider(ctx, {
      x: x + 40, y: ky + 18, w: w - 68, ratio, accent: C.teal, name: 'diyR',
      onChange: (rt) => { S.current.rCm = clamp(Math.round((R_MIN + rt * (R_MAX - R_MIN)) * 2) / 2, R_MIN, R_MAX) },
    })

    // 记录按钮
    ky += 40
    const full = s.diy.points.length >= DIY_MAX_PTS
    if (full) drawBtn(ctx, x + 14, ky, w - 28, 28, `记录已满 ${DIY_MAX_PTS} 组`, 'ghost', () => say('已记满 6 组 —— 先作图或重装再来'), 'diyRec')
    else drawBtn(ctx, x + 14, ky, w - 28, 28, '📌 记录这一组', 'primary', () => {
      const st = S.current
      const inf = coulombInfo(st)
      st.diy.points.push({ rCm: st.rCm, theta: inf.theta, F: inf.F })
      say(`已记录第 ${st.diy.points.length} 组：r = ${st.rCm.toFixed(1)} cm，θ = ${fmtTheta(inf.theta)}°`)
    }, 'diyRec')

    // 记录表
    ky += 38
    ctx.strokeStyle = '#EDF2F5'; ctx.lineWidth = 1
    ctx.beginPath(); ctx.moveTo(x + 12, ky); ctx.lineTo(x + w - 12, ky); ctx.stroke()
    ky += 9
    setFont(ctx, 9.5, 'bold'); ctx.fillStyle = C.ink
    ctx.fillText(`我的测量记录 · ${s.diy.points.length}/${DIY_MAX_PTS}`, x + 14, ky)
    ky += 16

    const cols = [x + 28, x + 76, x + 138, x + 214]
    ctx.fillStyle = C.tealSoft
    ctx.beginPath(); ctx.roundRect(x + 12, ky - 2, w - 24, 15, 3); ctx.fill()
    setFont(ctx, 8.5, 'bold'); ctx.fillStyle = C.tealDark
    ctx.textAlign = 'center'
    ;['#', 'r/cm', 'θ/°', 'F/10⁻⁵N'].forEach((t, i) => ctx.fillText(t, cols[i], ky + 6))
    ky += 17
    ctx.textAlign = 'left'

    if (s.diy.points.length === 0) {
      setFont(ctx, 9); ctx.fillStyle = C.faint
      ctx.fillText('先改 r，再点「记录这一组」', x + 14, ky)
      ky += 15
    } else {
      for (let i = 0; i < s.diy.points.length; i++) {
        const p = s.diy.points[i]
        if (i % 2 === 1) { ctx.fillStyle = '#F7FAFB'; ctx.beginPath(); ctx.roundRect(x + 12, ky - 2, w - 24, 14, 3); ctx.fill() }
        setFont(ctx, 9); ctx.fillStyle = C.ink
        ctx.textAlign = 'center'
        ctx.fillText(String(i + 1), cols[0], ky + 5)
        ctx.fillText(p.rCm.toFixed(1), cols[1], ky + 5)
        ctx.fillText(fmtTheta(p.theta), cols[2], ky + 5)
        ctx.fillText((p.F * 1e5).toFixed(2), cols[3], ky + 5)
        ky += 14
        ctx.textAlign = 'left'
      }
    }

    // 作图
    ky += 8
    if (s.diy.points.length >= 3) {
      drawBtn(ctx, x + 14, ky, w - 28, 28, '📈 作图验证 F ∝ 1/r²', 'primary', () => { S.current.diy.graph = true }, 'diyGraph')
    } else {
      drawBtn(ctx, x + 14, ky, w - 28, 28, `📈 作图验证（还需 ${3 - s.diy.points.length} 组）`, 'ghost', () => say('至少 3 组数据才能看出规律'), 'diyGraph')
    }

    // 底部：重装
    drawBtn(ctx, x + 14, y + h - 40, w - 28, 26, '↺ 重装装置', 'plain', () => diyRebuild(), 'diyRebuild')
  }

  // ────────── ③ 作图验证 ──────────
  function drawDiyGraph(ctx, W, H, s) {
    ctx.fillStyle = 'rgba(16,30,38,0.45)'
    ctx.fillRect(0, 0, W, H)

    const cw = Math.min(740, W - 60), ch = Math.min(440, H - 60)
    const x = (W - cw) / 2, y = (H - ch) / 2
    ctx.beginPath(); ctx.roundRect(x, y, cw, ch, 12)
    ctx.fillStyle = '#FBFDFD'; ctx.fill()
    ctx.strokeStyle = '#D6E2E7'; ctx.lineWidth = 1; ctx.stroke()

    setFont(ctx, 14, 'bold'); ctx.fillStyle = C.ink
    ctx.textAlign = 'left'; ctx.textBaseline = 'top'
    ctx.fillText('作图验证 · F 与 1/r²', x + 22, y + 16)
    setFont(ctx, 10); ctx.fillStyle = C.sub
    ctx.fillText('Q·q 固定（+70 nC × +5 nC）：若 F ∝ 1/r²，这些点应落在一条过原点的直线上', x + 22, y + 38)

    const cbx = x + cw - 44, cby = y + 16
    ctx.beginPath(); ctx.roundRect(cbx, cby, 28, 24, 6)
    ctx.fillStyle = '#F1F5F7'; ctx.fill()
    ctx.strokeStyle = '#DCE5E9'; ctx.lineWidth = 1; ctx.stroke()
    setFont(ctx, 12, 'bold'); ctx.fillStyle = C.sub
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText('✕', cbx + 14, cby + 12)
    pushArea({ x: cbx, y: cby, w: 28, h: 24, modal: true, onClick: () => { S.current.diy.graph = false } })

    const pts = s.diy.points
    const px0 = x + 82, px1 = x + cw - 40, py0 = y + 78, py1 = y + ch - 106
    const xs = pts.map((p) => 1 / (p.rCm * p.rCm))
    const ys = pts.map((p) => p.F)
    const xMax = Math.max(...xs) * 1.15
    const yMax = Math.max(...ys, 1e-9) * 1.2
    const sx = (v) => px0 + (v / xMax) * (px1 - px0)
    const sy = (v) => py1 - (v / yMax) * (py1 - py0)

    // 坐标框 + 网格
    ctx.strokeStyle = '#E3EBEF'; ctx.lineWidth = 1
    ctx.strokeRect(px0, py0, px1 - px0, py1 - py0)
    ctx.strokeStyle = '#EDF2F5'
    for (let i = 1; i <= 4; i++) {
      const gx = px0 + (i / 4) * (px1 - px0)
      const gy = py1 - (i / 4) * (py1 - py0)
      ctx.beginPath(); ctx.moveTo(gx, py0); ctx.lineTo(gx, py1); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(px0, gy); ctx.lineTo(px1, gy); ctx.stroke()
    }

    // 轴标签
    setFont(ctx, 9); ctx.fillStyle = C.sub
    ctx.textAlign = 'center'; ctx.textBaseline = 'top'
    for (let i = 0; i <= 4; i++) {
      const v = (i / 4) * xMax
      ctx.fillText((v * 1e3).toFixed(1), px0 + (i / 4) * (px1 - px0), py1 + 6)
    }
    setFont(ctx, 9.5, 'bold'); ctx.fillStyle = C.ink
    ctx.fillText('1/r²（×10⁻³ cm⁻²）', (px0 + px1) / 2, py1 + 24)
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle'
    for (let i = 0; i <= 4; i++) {
      const v = (i / 4) * yMax
      ctx.fillText((v * 1e4).toFixed(2), px0 - 8, py1 - (i / 4) * (py1 - py0))
    }
    ctx.save()
    ctx.translate(px0 - 52, (py0 + py1) / 2)
    ctx.rotate(-Math.PI / 2)
    setFont(ctx, 9.5, 'bold'); ctx.fillStyle = C.ink
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText('F（×10⁻⁴ N）', 0, 0)
    ctx.restore()

    // 过原点最小二乘
    let sxy = 0, sxx = 0
    for (let i = 0; i < xs.length; i++) { sxy += xs[i] * ys[i]; sxx += xs[i] * xs[i] }
    const k = sxx ? sxy / sxx : 0
    let ssres = 0, sstot = 0
    const ym = ys.reduce((a, b) => a + b, 0) / ys.length
    for (let i = 0; i < xs.length; i++) {
      ssres += (ys[i] - k * xs[i]) ** 2
      sstot += (ys[i] - ym) ** 2
    }
    const r2 = sstot > 0 ? 1 - ssres / sstot : 1
    const kTheory = K_COUL * (70 * 1e-9) * (5 * 1e-9) * 1e4     // k·Q·q，换成 N·cm²

    // 拟合线
    ctx.save()
    ctx.strokeStyle = 'rgba(18,166,155,0.85)'; ctx.lineWidth = 2
    ctx.beginPath(); ctx.moveTo(sx(0), sy(0)); ctx.lineTo(sx(xMax), sy(k * xMax)); ctx.stroke()
    ctx.restore()

    // 数据点
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    for (let i = 0; i < pts.length; i++) {
      const cx = sx(xs[i]), cy = sy(ys[i])
      ctx.beginPath(); ctx.arc(cx, cy, 4.2, 0, Math.PI * 2)
      ctx.fillStyle = '#DE453F'; ctx.fill()
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2; ctx.stroke()
      setFont(ctx, 8); ctx.fillStyle = C.sub
      ctx.fillText(`r=${pts[i].rCm.toFixed(1)}`, cx, cy - 11)
    }

    // 结论
    const cy0 = py1 + 40
    setFont(ctx, 10, 'bold'); ctx.fillStyle = C.tealDark
    ctx.textAlign = 'left'; ctx.textBaseline = 'top'
    ctx.fillText(`拟合 F = ${sciText(k)} · (1/r²)，R² = ${r2.toFixed(3)}`, px0 - 20, cy0)
    setFont(ctx, 9.5); ctx.fillStyle = C.sub
    ctx.fillText(`与 kQq = ${sciText(kTheory)} N·cm² 相差 ${((Math.abs(k - kTheory) / kTheory) * 100).toFixed(1)}% —— 实测斜率就是 k·Q·q`, px0 - 20, cy0 + 15)
    setFont(ctx, 9.5); ctx.fillStyle = '#8A5A12'
    const concl = '各点几乎落在同一条过原点的直线上 → F ∝ 1/r²，即库仑定律 F = kQq/r²（Q·q 不变时）'
    fitFont(ctx, concl, cw - 60, 9.5)
    ctx.fillText(concl, px0 - 20, cy0 + 31)
  }


/* ---------- 指针 ---------- */
  function localPt(e) {
    const canvas = canvasRef.current
    if (!canvas) return { x: 0, y: 0, w: 0, h: 0, L: null }
    const p = eventToCanvas(canvas, e)
    const w = canvas.clientWidth, h = canvas.clientHeight
    const L = ecLayout(w, h)
    return { x: (p.x - w / 2) / L.k, y: (p.y - h / 2) / L.k, w, h, L }
  }

  function tab1Geom() {
    const canvas = canvasRef.current
    if (!canvas) return null
    const w = canvas.clientWidth, h = canvas.clientHeight
    const L = ecLayout(w, h)
    return cgGeom(ecGeom(L, !compact))
  }

  function onCanvasDown(e) {
    const st0 = S.current
    if (st0.tab !== 1) { handleMouseDown(e); return }
    const { x, y, L } = localPt(e)
    const LG = tab1Geom()
    if (!LG || !L) return
    const ui0 = stateOf(st0.step, st0.t, st0)
    const th = (Math.abs(ui0.thD) * PI) / 180
    const ballX = LG.aX - ui0.rCm * LG.PPC
    const ballY = LG.beamY + LG.L * Math.cos(th)
    // 点 B 球 → 换电性
    if (Math.hypot(x - ballX, y - ballY) < 16 * LG.s) {
      toggleSign()
      return
    }
    // 拖横杆上的悬点 → 改 r
    if (Math.abs(y - LG.beamY) < 22 * LG.s && x > LG.beamL - 10 && x < LG.beamR) {
      st0.dragHang = true
      applyDragR(x)
      return
    }
    // 直接拖球（水平方向改 r）
    if (Math.abs(y - ballY) < 26 * LG.s && Math.abs(x - ballX) < 30 * LG.s) {
      st0.dragHang = true
      applyDragR(x)
    }
  }

  function applyDragR(x) {
    const LG = tab1Geom()
    if (!LG) return
    const rCm = clamp(Math.round(((LG.aX - x) / LG.PPC) * 2) / 2, 5, 30)
    setMan({ rCm })
  }

  function onCanvasMove(e) {
    const st0 = S.current
    if (st0.tab !== 1) { handleMouseMove(e); return }
    if (!st0.dragHang) return
    const { x } = localPt(e)
    applyDragR(x)
  }

  function onCanvasUp() {
    const st0 = S.current
    if (st0.tab !== 1) { handleMouseUp(); return }
    st0.dragHang = false
  }

  /* ---------- 旧 Tab2 交互（原样） ---------- */
  function getPos(e) {
    const p = eventToCanvas(canvasRef.current, e)
    const R = canvasRef.current && canvasRef.current._R
    const k = (R && R.k) || 1
    return { x: p.x / k, y: p.y / k }
  }

  function handleMouseDown(e) {
    if (e.button !== 0) return
    const s = S.current; const { x, y } = getPos(e)
    const areas = (canvasRef.current && canvasRef.current._clickAreas) || []
    const hit = (a) => x >= a.x && x <= a.x + a.w && y >= a.y && y <= a.y + a.h

    const dy = s.diy
    if (dy.stage === 'measure' && dy.graph) {
      for (const a of areas) { if (a.modal && hit(a)) { a.onClick(); return } }
      return
    }
    for (const a of areas) {
      if (a.modal) continue
      if (!hit(a)) continue
      if (a.holdType) { dy.hold = a.holdType; dy.dragType = a.holdType; dy.mx = x; dy.my = y; return }
      if (a.drag === 'slider') { s.dragSlider = a; a.setX(x); return }
      if (a.drag === 'beam') { s.dragBeam = true; a.setX(x); return }
      if (a.onClick) { a.onClick(x, y); return }
    }
    if (dy.hold) { dy.mx = x; dy.my = y }
  }

  function handleMouseMove(e) {
    const s = S.current; const { x } = getPos(e)
    if (s.dragSlider) { s.dragSlider.setX(x); return }
    if (s.dragBeam) {
      for (const a of (canvasRef.current && canvasRef.current._clickAreas) || []) { if (a.drag === 'beam') { a.setX(x); return } }
      return
    }
    if (s.diy.hold) { s.diy.mx = x; s.diy.my = getPos(e).y }
  }

  function handleMouseUp() {
    const s = S.current
    s.dragSlider = null; s.dragBeam = false
    if (s.tab === 2 && s.diy.dragType) {
      const type = s.diy.dragType
      s.diy.dragType = null; s.diy.hold = null
      if (s.diy.stage === 'assemble') diyInstall(type)
    }
  }

  function handleContextMenu(e) {
    e.preventDefault()
    const s = S.current
    if (s.tab !== 2 || s.diy.stage !== 'assemble') return
    const { x, y } = getPos(e)
    const R = canvasRef.current._R
    if (!R) return
    const A = diyGeom(R.W, R.H)
    const L = diyToLocal(A, x, y)
    const anchors = {
      rig: { x: A.postX, y: A.beamY + 30 },
      A: { x: A.xA, y: A.AY },
      B: { x: A.slideX, y: A.AY },
      ruler: { x: (A.xA + 36 + A.slideX + 30) / 2, y: A.rulerY },
    }
    let best = null, bd = 1e9
    for (const tp of Object.keys(anchors)) {
      if (!s.diy.placed[tp]) continue
      const d = Math.hypot(L.x - anchors[tp].x, L.y - anchors[tp].y)
      if (d < bd) { bd = d; best = tp }
    }
    if (best && bd < 96) {
      s.diy.placed[best] = false
      const part = DIY_PARTS.find((p) => p.type === best)
      say(`已取下「${part ? part.name : best}」，可以重新放`)
    }
  }

  /* ---------- 侧栏数据 ---------- */
  const liveItems = (() => {
    const gold = '#B26A00', blue = '#1565C0', green = '#2E7D32', purple = '#6A1B9A'
    if (step === 0) {
      return [
        ['A 球电量 Q', `${ui.Q1} nC`, '#C62828', 'Q'],
        ['B 球电量 q', `${ui.q} nC`, blue, 'q'],
        ['电性', ui.sB > 0 ? '同种相斥' : '异种相吸', ui.sB > 0 ? '#C62828' : blue, '极性'],
      ]
    }
    if (step === 1) {
      return [
        ['q', `${ui.q} nC`, blue, 'q'],
        ['库仑力 F', `${uN(ui.F)} μN`, gold, 'F'],
        ['偏角 θ', `${f2(ui.th)}°`, green, 'θ'],
      ]
    }
    if (step === 2) {
      return [
        ['球心距 r', `${ui.rCm} cm`, blue, 'r'],
        ['库仑力 F', `${uN(ui.F)} μN`, gold, 'F'],
        ['偏角 θ', `${f2(ui.th)}°`, green, 'θ'],
      ]
    }
    const kq = force(ui.Q1, ui.q, ui.rCm)
    return [
      ['kQ₁Q₂/r²', `${uN(kq)} μN`, gold, '公式'],
      ['mg·tanθ', `${uN(kq)} μN`, purple, '偏角'],
      ['结论', '两式吻合', green, '结论'],
    ]
  })()

  const primaryLabel = running ? '演示中…' : done ? '↺ 再演示' : '▶ 演示'

  return (
    <SceneShell
      title="库仑定律探究"
      tab={tab}
      onTabChange={changeTab}
      onReset={resetAll}
      tab1Label="📊 实验演示"
      tab2Label="🔧 自己动手"
    >
      {tab === 1 ? (
        <div className="dm-diff" style={{ ...styles.workspace, ...(compact && portrait ? styles.workspaceStack : null) }}>
          <div className="dm-demo" style={{ ...styles.demoPane, ...(compact && portrait ? styles.demoPaneStack : null) }}>
            {compact && (
              <div className="sh-step-rail" style={styles.railRow}>
                {STEPS.map((item, i) => (
                  <button
                    key={item.short}
                    type="button"
                    data-step={i}
                    style={{ ...styles.railBtn, ...(i === step ? styles.railOn : null) }}
                    onClick={() => chooseStep(i)}
                  >
                    {item.short}
                  </button>
                ))}
                <button
                  type="button"
                  data-act="primary"
                  style={{ ...styles.railBtn, ...styles.railGo, ...(running ? styles.busy : null) }}
                  disabled={running}
                  onClick={primaryFn}
                >
                  {primaryLabel}
                </button>
              </div>
            )}
            <div style={styles.canvasWrap}>
              <canvas
                ref={canvasRef}
                style={styles.canvasAbs}
                onPointerDown={onCanvasDown}
                onPointerMove={onCanvasMove}
                onPointerUp={onCanvasUp}
                onPointerCancel={onCanvasUp}
                data-step={step}
                data-t={t.toFixed(2)}
                data-done={done ? '1' : '0'}
                data-run={st.run ? '1' : '0'}
                data-q1={ui.Q1}
                data-q={ui.q}
                data-r={ui.rCm}
                data-force={uN(ui.F)}
                data-theta={f2(ui.th)}
                data-sign={ui.sB > 0 ? 'pos' : 'neg'}
                data-status={readoutData(step, t, ui).status}
              />
            </div>
          </div>

          <aside className="scene-side" data-mp-keep="1" style={{ ...styles.side, ...(compact ? (portrait ? styles.sideStack : styles.sideCompact) : null) }}>
            <div style={styles.sideScroll}>
              <div style={styles.panelHead}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ ...styles.panelTitle, ...(compact ? { fontSize: 14.5, whiteSpace: 'nowrap' } : { fontSize: 16.4, whiteSpace: 'nowrap' }) }}>{compact ? '库仑定律' : '⚡ 库仑定律探究（悬线偏角法）'}</div>
                  <div style={{ ...styles.panelSub, ...(compact ? { fontSize: 10, whiteSpace: 'nowrap' } : null) }}>{compact ? '静电场 · 库仑定律' : RIGHT_TIP}</div>
                </div>
                {!compact && <span style={styles.badge}>电学 · 实验课</span>}
              </div>

              {!compact && (
                <div style={styles.stepRow}>
                  {STEPS.map((item, i) => (
                    <button key={item.short} type="button" data-step={i} style={i === step ? styles.stepOn : styles.stepBtn} onClick={() => chooseStep(i)}>
                      {item.short}
                    </button>
                  ))}
                </div>
              )}

              <div data-role="live" style={{ ...styles.liveCard, ...(compact ? styles.liveCardCompact : null) }}>
                {liveItems.map(([k, v, color, short]) => (
                  <div key={k} style={styles.liveItem}>
                    <span style={compact ? { whiteSpace: 'nowrap', fontSize: 10.8 } : null}>{compact && short ? short : k}</span>
                    <b style={{ color, fontWeight: 800, fontSize: compact ? 10.2 : 13.2, whiteSpace: 'normal', lineHeight: 1.35, wordBreak: 'break-word' }}>{v}</b>
                  </div>
                ))}
              </div>
              {ui.mana && (
                <div style={styles.manualHint}>手动模式：已改电荷量 / 距离 / 电性（点「▶ 演示」或切换步骤恢复自动）</div>
              )}

              {!compact && (
                <>
                  <Section title="实验目的" color="#1565C0"><RichText text={LESSON.purpose} /></Section>
                  <Section title="实验原理" color="#6A1B9A"><RichText text={LESSON.principle} /></Section>
                  <Section title="实验器材" color="#0277BD"><RichText text={LESSON.apparatus} /></Section>
                </>
              )}
              <Section title="操作步骤" color="#2E7D32">
                <ol style={styles.ol}>
                  {LESSON.steps[step].map((line, i) => <li key={i}><RichText text={line} /></li>)}
                </ol>
              </Section>
              <Section title="注意事项" color="#C62828">
                <ul style={styles.ul}>
                  {LESSON.notes[step].map((line, i) => <li key={i}><RichText text={line} /></li>)}
                </ul>
              </Section>
              <Section title="实验结论" color="#E65100"><div><RichText text={LESSON.conclusion[step]} /></div></Section>
            </div>

            <div style={{ ...styles.sideFooter, ...(compact ? { padding: '6px 12px 8px' } : null) }}>
              <div style={styles.ctrlRow}>
                <button type="button" data-ctrl="q" style={{ ...styles.ctrlBtn, ...(compact ? styles.ctrlBtnCompact : null) }} onClick={cycleQ}>q = {ui.q} nC</button>
                <button type="button" data-ctrl="r" style={{ ...styles.ctrlBtn, ...(compact ? styles.ctrlBtnCompact : null) }} onClick={cycleR}>r = {ui.rCm} cm</button>
                <button type="button" data-ctrl="q1" style={{ ...styles.ctrlBtn, ...(compact ? styles.ctrlBtnCompact : null) }} onClick={cycleQ1}>Q = {ui.Q1} nC</button>
                <button type="button" data-ctrl="sign" style={{ ...styles.ctrlBtn, ...(ui.sB < 0 ? styles.ctrlOn : null), ...(compact ? styles.ctrlBtnCompact : null) }} onClick={toggleSign}>{ui.sB > 0 ? 'B 带同种电荷' : 'B 带异种电荷'}</button>
              </div>
              <button
                type="button"
                data-act="primary"
                style={{ ...styles.primary, ...(compact ? { fontSize: 12.5, padding: '7px 10px' } : null), ...(running ? styles.busy : null) }}
                disabled={running}
                onClick={primaryFn}
              >
                {primaryLabel}
              </button>
              <div style={{ ...styles.footNote, ...(compact ? { fontSize: 9.5 } : null) }}>{compact ? FOOT_COMPACT : FOOT_FULL}</div>
            </div>
          </aside>
        </div>
      ) : (
        <canvas
          ref={canvasRef}
          data-role="diy-canvas"
          style={{ width: '100%', height: '100%', display: 'block', touchAction: 'none', cursor: 'default' }}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onDoubleClick={() => {}}
          onContextMenu={handleContextMenu}
        />
      )}
    </SceneShell>
  )
}

function Section({ title, color, children }) {
  return (
    <section style={styles.section}>
      <div style={{ ...styles.sectionTitle, color }}>
        <span style={{ ...styles.sectionBar, background: color }} />
        {title}
      </div>
      <div style={styles.sectionBody}>{children}</div>
    </section>
  )
}

/* ================================================================== */
/* 样式（与 ElectromagneticInductionScene / HandGeneratorScene 同一套） */
/* ================================================================== */
const styles = {
  workspace: { display: 'flex', width: '100%', height: '100%', minHeight: 0, position: 'relative', background: '#F8FAFC' },
  workspaceStack: { flexDirection: 'column' },
  demoPane: { position: 'relative', flex: '1 1 auto', minWidth: 0, minHeight: 0, padding: 8, boxSizing: 'border-box', display: 'flex', flexDirection: 'column' },
  demoPaneStack: { flex: '0 0 auto', height: '38vh', minHeight: 250 },
  canvasWrap: { position: 'relative', flex: '1 1 auto', minHeight: 0 },
  canvasAbs: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', display: 'block', borderRadius: 14, background: '#070D1A', touchAction: 'none', boxShadow: '0 2px 12px rgba(30,60,90,0.10)' },
  railRow: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 6, flex: '0 0 auto' },
  side: {
    width: 'clamp(400px, 34vw, 560px)', flex: '0 0 clamp(400px, 34vw, 560px)', minHeight: 0,
    background: 'linear-gradient(180deg, #FFFFFF 0%, #FAFCFE 100%)', borderLeft: '1px solid #DDE5ED',
    boxShadow: '-8px 0 24px rgba(38,50,56,0.06)', display: 'flex', flexDirection: 'column',
  },
  sideCompact: { width: 284, flex: '0 0 284px' },
  sideStack: { width: '100%', flex: '1 1 auto', maxHeight: 'none', minHeight: 0, borderLeft: 'none', borderTop: '1px solid #DDE5ED', boxShadow: '0 -6px 18px rgba(38,50,56,0.10)' },
  sideScroll: { flex: '1 1 auto', minHeight: 0, overflowY: 'auto', padding: '16px 20px 12px', boxSizing: 'border-box' },
  sideFooter: { flex: '0 0 auto', padding: '10px 20px 14px', borderTop: '1px solid #ECF1F6', background: '#FFFFFF' },
  panelHead: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10, marginBottom: 14 },
  panelTitle: { fontSize: 18, fontWeight: 900, color: '#1E2A32', letterSpacing: 0.2, lineHeight: 1.35 },
  panelSub: { fontSize: 12.5, color: '#78909C', marginTop: 4, lineHeight: 1.5 },
  badge: { fontSize: 11, fontWeight: 700, color: '#6A1B9A', background: '#F3E5F5', borderRadius: 999, padding: '4px 10px', whiteSpace: 'nowrap', flex: '0 0 auto' },
  stepRow: { display: 'flex', gap: 7, marginBottom: 14, flexWrap: 'wrap' },
  stepBtn: { flex: '1 1 21%', border: '1px solid #D5DEE6', background: '#F8FAFC', color: '#546E7A', borderRadius: 10, padding: '9px 4px', fontSize: 12.5, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' },
  stepOn: { flex: '1 1 21%', border: '1px solid #FB8C00', background: 'linear-gradient(180deg,#FFF8EF,#FFEFD6)', color: '#E65100', borderRadius: 10, padding: '9px 4px', fontSize: 12.5, fontWeight: 800, cursor: 'pointer', whiteSpace: 'nowrap', boxShadow: '0 2px 8px rgba(251,140,0,0.18)' },
  section: { borderTop: '1px solid #EEF2F6', padding: '11px 0 7px' },
  sectionTitle: { display: 'flex', alignItems: 'center', gap: 7, fontSize: 13.8, fontWeight: 800, letterSpacing: 0.3, marginBottom: 6 },
  sectionBar: { width: 4, height: 14, borderRadius: 2, flex: '0 0 auto' },
  sectionBody: { fontSize: 13.5, lineHeight: 1.8, color: '#37474F', whiteSpace: 'pre-wrap' },
  ol: { margin: 0, paddingLeft: 20 },
  ul: { margin: 0, paddingLeft: 19 },
  liveCard: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, background: 'linear-gradient(180deg,#F8FBFF,#F1F6FB)', border: '1px solid #DFE9F3', borderRadius: 12, padding: '11px 13px', marginTop: 2, marginBottom: 4 },
  liveCardCompact: { gridTemplateColumns: 'repeat(3, 1fr)', padding: '7px 9px', gap: 6 },
  liveItem: { display: 'flex', flexDirection: 'column', gap: 3, fontSize: 11.5, color: '#78909C', minWidth: 0 },
  manualHint: { fontSize: 12, fontWeight: 700, color: '#B26A00', margin: '2px 0 4px' },
  railBtn: { border: '1px solid #CFD8DC', background: 'rgba(255,255,255,0.92)', color: '#546E7A', borderRadius: 999, padding: '5px 10px', fontSize: 11, cursor: 'pointer', whiteSpace: 'nowrap', boxShadow: '0 1px 4px rgba(38,50,56,0.08)' },
  railOn: { border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', fontWeight: 700 },
  railGo: { border: '1px solid #FB8C00', background: 'rgba(255,243,224,0.95)', color: '#E65100', fontWeight: 700 },
  primary: { width: '100%', border: '1px solid #FB8C00', background: 'linear-gradient(180deg,#FFF8EC,#FFEFD6)', color: '#E65100', borderRadius: 11, padding: '12px 10px', fontSize: 14.5, fontWeight: 800, cursor: 'pointer', boxShadow: '0 2px 10px rgba(251,140,0,0.16)', lineHeight: 1.45 },
  busy: { opacity: 0.62, cursor: 'default' },
  footNote: { marginTop: 8, fontSize: 11, lineHeight: 1.6, color: '#90A4AE', textAlign: 'left' },
  ctrlRow: { display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 5, marginBottom: 7 },
  ctrlBtn: { border: '1px solid #CFD8DC', background: '#F8FAFC', color: '#455A64', borderRadius: 8, padding: '4px 9px', fontSize: 11.5, fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap', lineHeight: 1.3 },
  ctrlBtnCompact: { padding: '3px 6px', fontSize: 10.2 },
  ctrlOn: { border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100' },
}