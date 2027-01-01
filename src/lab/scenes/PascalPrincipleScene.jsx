/**
 * PascalPrincipleScene.jsx — 「帕斯卡原理（液压机）」场景（Tab1 四步演示 + Tab2 自己动手）
 *
 * Tab1 设计坐标 720×480（居中 0,0），与 Tab2 共用 pascalRig.js（PPC = 9.0 px/cm，1:1 实物折算）。
 * 四步（抖音对标：反差钩子「小力举大物」、控制变量、数据逐组出现、结论带条件）：
 *   ① 认器材（小活塞 / 大活塞 / 液压油 / 刻度尺 逐项点亮；密闭液体传压强）
 *   ② 探究压力放大（同一大活塞 Ø9 cm、只改 F₁ = 10 / 20 / 40 N → p、F₂ 成比例，F₂/F₁ 恒为 9）
 *   ③ 换大活塞（F₁ = 20 N 不变，Ø6 / Ø9 / Ø12 cm → 放大倍数 4 / 9 / 16 = S₂/S₁）
 *   ④ 易错辨析（省功吗？/ 必须密闭 + 传递方向 / 面积比是直径比的平方）
 * 右侧六栏（实验目的 / 原理 / 器材 / 操作步骤 / 注意事项 / 实验结论）全部走 RichText，关键文字 **加粗**（每段 ≤2 处）。
 */
import React, { useEffect, useRef, useState } from 'react'
import SceneShell from '../ui/SceneShell'
import { useStageLayout } from '../utils/stageLayout'
import RichText from '../ui/RichText'
import NbPascalLab from './NbPascalLab'
import { useHideMobileFit } from '../ui/MobileZoom'
import {
  SMALL_D_CM, SMALL_AREA_CM2, STROKE_CM, BIG_CYLS, bigOf, ratioOf, pressurePa, outputForceN,
  strokeUpMm, workInJ, formatPressure, formatN, formatCm, formatMm, formatArea, formatJ, formatRatio,
} from './pascalModel'
import {
  drawPascalRoom, drawPascalBench, TABLE_Y, SMALL_X, BIG_X, DH1_PX,
  RULER_X, RULER_TOP, RULER_BOT,
} from './pascalRig'
import { card, txt, rr, tagC } from './densityRig'

const DESIGN_W = 720
const DESIGN_H = 480
const MONO = 'Consolas, "Courier New", monospace'
const C_RED = '#C62828'
const C_BLUE = '#1565C0'
const C_TEAL = '#00695C'
const C_PURPLE = '#6A1B9A'
const C_ORANGE = '#E65100'
const C_GREEN = '#2E7D32'

/* 演示阶段数据（口径见 pascalModel.js） */
const F1_STAGES = [10, 20, 40] // 步骤②：同一大活塞 Ø9 cm，只改 F₁
const F1_FIXED = 20 // 步骤③④：施加力不变
const STEP1_SD = 2.6 // 每档时长
const STEP2_SD = 2.2
const DUR = [4.4, STEP1_SD * 3 + 0.2, STEP2_SD * 3 + 0.2, 6.4]

/* Tab1 缩放视口：整台器材 k = 0.78（等比，器材比例不变） */
const K12 = 0.78
const TX12 = 128
const TY12 = 16
const TABLE_Y12 = TY12 + TABLE_Y * K12 // 172

/* ---------------- 音效（叮） ---------------- */
let audioCtx = null
function ensureAudio() {
  try {
    if (!audioCtx) {
      const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext)
      if (AC) audioCtx = new AC()
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume()
  } catch { /* ignore */ }
}
function ding(vol = 1) {
  try {
    ensureAudio()
    if (!audioCtx) return
    const mk = (freq, t0, dur) => {
      const o = audioCtx.createOscillator()
      const g = audioCtx.createGain()
      o.type = 'sine'
      o.frequency.value = freq
      g.gain.setValueAtTime(0.07 * vol, audioCtx.currentTime + t0)
      g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + t0 + dur)
      o.connect(g)
      g.connect(audioCtx.destination)
      o.start(audioCtx.currentTime + t0)
      o.stop(audioCtx.currentTime + t0 + dur)
    }
    mk(1568, 0, 0.16)
    mk(2093, 0.07, 0.22)
  } catch { /* ignore */ }
}

/* ---------------- 侧栏文案（RichText：**加粗**，每段 ≤2 处） ---------------- */
const LESSON = {
  purpose: '探究**密闭液体**传递压强的规律，认识**帕斯卡原理**与液压机（**F₂/F₁ = S₂/S₁**）。',
  principle: '加在**密闭液体**上的压强，能够大小不变地向各个方向传递（**帕斯卡原理**）：p₁ = p₂。\n由 p = F/S 得 **F₁/S₁ = F₂/S₂**，即 F₂/F₁ = S₂/S₁（面积比）。\n液体不可压缩：S₁Δh₁ = S₂Δh₂；理想模型下 F₁Δh₁ = F₂Δh₂（**省力不省功**）。',
  apparatus: '**液压机模型**（小活塞 Ø3.0 cm、大活塞 Ø6 / Ø9 / Ø12 cm、透明油缸、液压油）、**负载**、**刻度尺**（0–4 cm）。',
}

const STEPS = [
  { short: '① 认器材', name: '认器材' },
  { short: '② 压力放大', name: '压力放大' },
  { short: '③ 换大活塞', name: '换大活塞' },
  { short: '④ 易错辨析', name: '易错辨析' },
]

const STEP_GUIDE = [
  [
    '液压机模型：**小活塞** Ø3.0 cm（S₁ ≈ 7.07 cm²）、**大活塞** Ø9 cm（S₂ ≈ 63.62 cm²），两缸底部由管道连通，里面**注满液压油**。',
    '油液**密闭不可压缩**：小活塞上方的压强传到大活塞，大活塞被顶起。',
    '刻度尺量小活塞每次下压的行程 Δh₁ = **4.0 cm**。',
  ],
  [
    '控制变量：大活塞 **Ø9 cm**（S₂/S₁ = 9）不变，只改施加力 F₁ = 10 / 20 / 40 N。',
    '每次小活塞下压 4.0 cm → 压强 p = **14.15 / 28.29 / 56.59 kPa**，F₂ = **90 / 180 / 360 N**。',
    '结论：**F₂/F₁ = S₂/S₁ = 9** 不变；F₁ 越大，F₂ 成比例越大。',
  ],
  [
    '只改大活塞：F₁ = **20 N** 不变，换 Ø6 / Ø9 / Ø12 cm（S₂/S₁ = 4 / 9 / 16）。',
    'F₂ = 80 / 180 / 320 N → 放大倍数 **4 / 9 / 16 倍**；p 始终是 28.29 kPa。',
    '结论：**S₂/S₁ 越大，放大倍数越大**；直径 ×2，面积 ×4。',
  ],
  [
    '✗ 液压机**省功**？不省：F₁Δh₁ = F₂Δh₂（20 N×4 cm = 180 N×4.4 mm = 0.8 J）。',
    '✓ 压强传递必须**密闭**：有气泡或漏油，压强传不过去，大活塞不动。',
    '✓ 放大倍数 = 面积比 = **直径比的平方**（Ø6 → Ø12：直径 ×2，面积 ×4，4 倍 → 16 倍）。',
  ],
]

const STEP_NOTES = [
  [
    '先查密闭性：轻压小活塞，大活塞同步微升、松手回原位 → 不漏油、无气泡才准做。',
    '液压油**不可压缩**是“传压强”的关键；液压机是**理想模型**：不计摩擦与活塞自重。',
  ],
  [
    '**只改 F₁**：大活塞、液压油都不变；每次下压后等大活塞停稳再读数。',
    '面积单位：1 cm² = 10⁻⁴ m²，算 p 时小活塞面积 S₁ ≈ 7.07×10⁻⁴ m²。',
  ],
  [
    '**只改大活塞**：F₁ = 20 N 不变；换缸后大活塞自动回到初始位置，要重新下压再读。',
    '大活塞行程只有 **2.5–10.0 mm**（真实比例），方向与“小活塞下压”相反（向上）。',
  ],
  [
    '省力一定**费距离**：小活塞走 4.0 cm，大活塞只走 4.4 mm（Ø9），不存在“既省力又省距离”。',
    '液压机、千斤顶、液压刹车都利用帕斯卡原理；液压系统要排尽空气、防止漏油。',
  ],
]

const CONCLUSION = [
  '**帕斯卡原理**：加在密闭液体上的压强，大小不变地向各个方向传递。\n液压机：小活塞加力 F₁，大活塞得到 **F₂ = F₁·S₂/S₁**（S₂ > S₁ 时省力）。',
  '大活塞 Ø9 cm、只改 F₁：10 / 20 / 40 N → p = **14.15 / 28.29 / 56.59 kPa**，F₂ = **90 / 180 / 360 N**，Δh₂ 都是 **4.4 mm**。\n**F₂/F₁ = S₂/S₁ = 9 不变**，只改 F₁ 时压强按比例变大。',
  'F₁ = 20 N 不变，换大活塞 Ø6 / Ø9 / Ø12 cm → S₂/S₁ = **4 / 9 / 16**，F₂ = **80 / 180 / 320 N**，Δh₂ = 10.0 / 4.4 / 2.5 mm。\n**放大倍数 = 面积比**；直径 ×2 → 面积 ×4（4 倍 → 16 倍）。',
  '**p₁ = p₂，F₁/S₁ = F₂/S₂，F₁Δh₁ = F₂Δh₂**：省力但费距离，**省力不省功**。\n理想模型：液压油不可压缩、不计摩擦与活塞自重；适用条件：**密闭**液体。',
]

const HANDS_ON = {
  goal: '用液压机模型（小活塞、大活塞、液压油、刻度尺），自己探究帕斯卡原理：F₂/F₁ = S₂/S₁ 与省力不省功',
  apparatus: ['油缸与底座（小活塞缸 Ø3.0 cm + 大活塞缸 Ø6/9/12 cm，已注满液压油）', '小活塞（压帽 + 刻度尺 Δh₁ = 4.0 cm）', '大活塞三档（Ø6 / Ø9 / Ø12 cm）+ 负载块', '刻度尺（0–4 cm，分度 5 mm）'],
  steps: [
    '按顺序装配 4 件器材：油缸与底座 → 小活塞 → 大活塞 → 刻度尺',
    '检查密闭性：点「👉 轻压小活塞」，看大活塞同步微升、松手回原位',
    '同一大活塞 Ø9 cm，把 F₁ 设成 10 N / 20 N，各点「⬇ 下压小活塞一次」并「✓ 记录」',
    '保持 F₁ = 20 N 不变，换大活塞 Ø6 / Ø12 cm，各下压一次并记录',
    '点「✓ 得出结论」，核对「压力放大 / 面积比 / 省力不省功」三条结论',
  ],
  note: '每次只改一个量：改 F₁ 或换大活塞（换大活塞会自动复位并清空当前读数）；换条件后要重新下压一次才能记录。大活塞位移按真实比例绘制（2.5–10.0 mm），不做放大。',
}

/* ---------------- 辅助 ---------------- */
function clamp(v, a = 0, b = 1) { return Math.max(a, Math.min(b, v)) }
function easeInOut(p) { return p < 0.5 ? 2 * p * p : 1 - 2 * (1 - p) * (1 - p) }

function demoState(step, t, run) {
  if (step === 0) {
    // 四件器材各 0.9 s，最后一件保持到演示结束（原先取模会跳回第一件）
    return { hl: Math.min(3, Math.floor(t / 0.9)), done: run && t >= DUR[0], started: run }
  }
  if (step === 1) {
    const idx = Math.min(2, Math.floor(t / STEP1_SD))
    const local = t - idx * STEP1_SD
    const f1 = F1_STAGES[idx]
    const k = easeInOut(clamp((local - 0.25) / 0.9))
    return {
      stage: idx,
      f1,
      smallDown: DH1_PX * k,
      bigUp: (DH1_PX / 9) * k,
      barK: clamp((local - 1.2) / 0.45),
      settled: local >= 1.75,
      done: run && t >= DUR[1],
    }
  }
  if (step === 2) {
    const idx = Math.min(2, Math.floor(t / STEP2_SD))
    const local = t - idx * STEP2_SD
    const b = BIG_CYLS[idx]
    const k = easeInOut(clamp((local - 0.25) / 0.85))
    return {
      stage: idx,
      dId: b.id,
      f1: F1_FIXED,
      smallDown: DH1_PX * k,
      bigUp: (DH1_PX / b.ratio) * k,
      barK: clamp((local - 1.15) / 0.45),
      settled: local >= 1.65,
      done: run && t >= DUR[2],
    }
  }
  return { done: run && t >= DUR[3], started: run }
}

/* ================================================================== */
/* 绘制工具                                                             */
/* ================================================================== */
function drawScaledBackdrop(ctx) {
  // 墙面
  const g = ctx.createLinearGradient(0, -240, 0, TABLE_Y12)
  g.addColorStop(0, '#EDF4FA')
  g.addColorStop(1, '#F8FBFD')
  ctx.fillStyle = g
  ctx.fillRect(-360, -240, 720, TABLE_Y12 + 240)
  // 桌面
  const tg = ctx.createLinearGradient(0, TABLE_Y12, 0, TABLE_Y12 + 12)
  tg.addColorStop(0, '#E3C08C')
  tg.addColorStop(0.45, '#D2A870')
  tg.addColorStop(1, '#B98B52')
  ctx.fillStyle = tg
  ctx.fillRect(-360, TABLE_Y12, 720, 12)
  ctx.fillStyle = 'rgba(255,255,255,0.30)'
  ctx.fillRect(-360, TABLE_Y12, 720, 1.8)
  const fg = ctx.createLinearGradient(0, TABLE_Y12 + 12, 0, 240)
  fg.addColorStop(0, '#A97B45')
  fg.addColorStop(0.5, '#966A38')
  fg.addColorStop(1, '#7E5629')
  ctx.fillStyle = fg
  ctx.fillRect(-360, TABLE_Y12 + 12, 720, 240 - TABLE_Y12)
  ctx.fillStyle = 'rgba(60,80,95,0.12)'
  ctx.beginPath()
  ctx.ellipse(80, TABLE_Y12 + 3.5, 190, 5.5, 0, 0, Math.PI * 2)
  ctx.fill()
}

function drawTopBar(ctx, title, chips, activeIdx, rightTip) {
  const x = -344
  const y = -218
  const w = 688
  const h = 60
  card(ctx, x, y, w, h, { r: 12 })
  txt(ctx, title, x + 16, y + 19, { color: '#263238', fs: 13.6, weight: 800 })
  if (rightTip) txt(ctx, rightTip, x + w - 16, y + 19, { color: '#607D8B', fs: 9.6, weight: 700, align: 'right' })
  const n = chips.length
  const gap = 8
  const cw = (w - 32 - gap * (n - 1)) / n
  chips.forEach((c, i) => {
    const cx = x + 16 + i * (cw + gap)
    const cy = y + 37
    const on = i === activeIdx
    const done = i < activeIdx
    rr(ctx, cx, cy, cw, 20, 10)
    ctx.fillStyle = on ? '#FB8C00' : done ? '#E8F5E9' : '#F4F7FA'
    ctx.fill()
    ctx.strokeStyle = on ? '#E65100' : done ? '#A5D6A7' : '#CFD8DC'
    ctx.lineWidth = 1
    ctx.stroke()
    txt(ctx, `${done ? '✓ ' : ''}${c}`, cx + cw / 2, cy + 10.3, {
      color: on ? '#fff' : done ? '#2E7D32' : '#78909C', fs: 9.2, weight: 800, align: 'center',
    })
  })
}

function drawBottom(ctx, text, tone = 'info') {
  const x = -344
  const w = 688
  const y = tone === 'step0' ? 204 : 196
  const h = tone === 'step0' ? 30 : 34
  const map = {
    info: { fill: 'rgba(255,255,255,0.96)', stroke: '#E3EAF2', color: '#37474F' },
    good: { fill: '#E8F5E9', stroke: '#A5D6A7', color: '#1B5E20' },
    step0: { fill: 'rgba(255,255,255,0.96)', stroke: '#E3EAF2', color: '#263238' },
  }
  const c = map[tone] || map.info
  card(ctx, x, y, w, h, { r: 10, fill: c.fill, stroke: c.stroke, lw: 1.3 })
  txt(ctx, text, x + w / 2, y + h / 2 + 0.5, { color: c.color, fs: 11.8, weight: 800, align: 'center' })
}

function drawRing(ctx, r, clock) {
  ctx.save()
  const pulse = 0.55 + 0.45 * Math.sin(clock * 5)
  ctx.setLineDash([7, 5])
  ctx.lineDashOffset = -clock * 18
  rr(ctx, r.x, r.y, r.w, r.h, 10)
  ctx.fillStyle = `rgba(255,152,0,${0.06 + 0.07 * pulse})`
  ctx.fill()
  ctx.strokeStyle = `rgba(230,81,0,${0.55 + 0.4 * pulse})`
  ctx.lineWidth = 2.4
  ctx.stroke()
  ctx.restore()
}

function drawBarFrame(ctx, title, unitTxt, gridVals, baseY) {
  const x = -344
  const y = -156
  const w = 322
  const h = 142
  card(ctx, x, y, w, h, { r: 12 })
  txt(ctx, title, x + 12, y + 15, { color: '#263238', fs: 9.2, weight: 800 })
  txt(ctx, unitTxt, x + w - 12, y + 15, { color: '#78909C', fs: 8.2, weight: 700, align: 'right' })
  ctx.save()
  ctx.strokeStyle = '#B0BEC5'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.moveTo(x + 18, baseY)
  ctx.lineTo(x + w - 14, baseY)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(176,190,197,0.45)'
  ctx.lineWidth = 0.8
  ctx.setLineDash([3, 3])
  for (const v of gridVals) {
    const gy = baseY - v.px
    ctx.beginPath()
    ctx.moveTo(x + 40, gy)
    ctx.lineTo(x + w - 14, gy)
    ctx.stroke()
    txt(ctx, v.label, x + 36, gy, { color: '#90A4AE', fs: 7.2, weight: 700, align: 'right' })
  }
  ctx.restore()
  return { x, y, w, h, baseY }
}

function drawBar(ctx, cx, bw, baseY, bh, frac, cur, top, bot) {
  if (bh > 1 && frac > 0.01) {
    const g = ctx.createLinearGradient(0, baseY - bh, 0, baseY)
    g.addColorStop(0, top)
    g.addColorStop(1, bot)
    ctx.save()
    ctx.fillStyle = g
    rr(ctx, cx - bw / 2, baseY - bh, bw, bh, 4)
    ctx.fill()
    ctx.strokeStyle = cur ? '#FB8C00' : 'rgba(40,60,80,0.35)'
    ctx.lineWidth = cur ? 2 : 1
    ctx.stroke()
    ctx.restore()
  }
}

/* ---------------- 步骤① 认器材 ---------------- */
const HL_RINGS = [
  { x: SMALL_X - 24, y: -8, w: 48, h: 116 },
  { x: BIG_X - 52, y: 48, w: 104, h: 92 },
  { x: BIG_X - 46, y: 122, w: 92, h: 58 },
  { x: RULER_X - 16, y: RULER_TOP - 10, w: 34, h: RULER_BOT - RULER_TOP + 18 },
]
const HL_NAMES = [
  `① 小活塞 Ø${SMALL_D_CM.toFixed(1)} cm（S₁ ≈ ${formatArea(SMALL_AREA_CM2)}）`,
  '② 大活塞 Ø9.0 cm（S₂ ≈ 63.62 cm²）',
  '③ 液压油：密闭 · 不可压缩',
  '④ 刻度尺：读小活塞行程 Δh₁ = 4.0 cm',
]

function drawStep0(ctx, st, clock) {
  drawPascalRoom(ctx, 720, 480)
  drawPascalBench(ctx, { dId: 'd9', f1: 20, smallDown: 0, bigUp: 0, labels: true, room: false })
  // 顶部钩子卡
  card(ctx, -344, -228, 688, 44, { r: 12 })
  txt(ctx, '🤔 只用 20 N 的力，凭什么举起 180 N 的负载？', -344 + 344, -214, { color: '#263238', fs: 14.6, weight: 800, align: 'center' })
  txt(ctx, '📐 小活塞 Ø3.0 cm · 大活塞 Ø9.0 cm · 液压油（密闭）· 刻度尺 0–4 cm（理想模型：不计摩擦与活塞自重）', 0, -195, { color: '#607D8B', fs: 8.6, weight: 700, align: 'center' })
  // 高亮环 + 当前名称
  drawRing(ctx, HL_RINGS[st.hl], clock)
  tagC(ctx, 92, -160, HL_NAMES[st.hl], { bg: 'rgba(255,248,231,0.97)', stroke: '#E6C37A', color: '#8A5A00', fs: 9.6, h: 20, padX: 11 })
  drawBottom(ctx, '认器材：小活塞 + 大活塞 + 密闭液压油 + 刻度尺；加在密闭液体上的压强「大小不变」向各个方向传递', 'step0')
}

/* ---------------- 步骤② 压力放大（同一大活塞 Ø9，只改 F₁） ---------------- */
function drawStep1(ctx, st) {
  drawScaledBackdrop(ctx)
  ctx.save()
  ctx.translate(TX12, TY12)
  ctx.scale(K12, K12)
  drawPascalBench(ctx, { dId: 'd9', f1: st.f1, smallDown: st.smallDown, bigUp: st.bigUp, labels: false, room: false })
  ctx.restore()

  drawTopBar(ctx, '② 探究压力放大（同一大活塞 Ø9 cm，只改 F₁）', F1_STAGES.map((f) => `F₁ = ${f} N`), st.stage, '控制变量 · 只改 F₁')
  // 浮签
  const p = pressurePa(st.f1)
  const f2 = outputForceN(st.f1, 'd9')
  tagC(ctx, 186, -140, `F₁ = ${formatN(st.f1)}（小活塞 Ø3.0 cm）· 下压 Δh₁ = ${formatCm(STROKE_CM)}`, {
    bg: 'rgba(255,248,231,0.96)', stroke: '#E6C37A', color: '#8A5A00', fs: 9.0, h: 19, padX: 9,
  })
  tagC(ctx, 186, -114, st.settled ? `p = ${formatPressure(p)} → F₂ = ${formatN(f2)} · Δh₂ = ${formatMm(strokeUpMm('d9'))}` : '下压中…看 F₂ 读数', {
    bg: st.settled ? 'rgba(255,235,238,0.96)' : 'rgba(227,242,253,0.96)',
    stroke: st.settled ? '#EF9A9A' : '#90CAF9',
    color: st.settled ? '#C62828' : '#0D47A1',
    fs: 9.2, h: 19, padX: 9,
  })

  // 左：柱状图卡（F₂ = F₁ × 9）
  const pxPerN = 0.19
  const f = drawBarFrame(ctx, '📊 大活塞受力 F₂ = F₁ × S₂/S₁', 'F₂ / N', [
    { label: '100', px: 100 * pxPerN },
    { label: '200', px: 200 * pxPerN },
    { label: '300', px: 300 * pxPerN },
  ], -44)
  const centers1 = [f.x + 86, f.x + 169, f.x + 252]
  F1_STAGES.forEach((fv, i) => {
    const cx = centers1[i]
    const val = outputForceN(fv, 'd9')
    const frac = i < st.stage ? 1 : i === st.stage ? st.barK : 0
    const bh = val * pxPerN * frac
    const cur = i === st.stage
    drawBar(ctx, cx, 44, f.baseY, bh, frac, cur, '#ff8a65', '#e64a19')
    const on = frac >= 0.98
    txt(ctx, on ? formatN(val) : '—', cx, f.baseY - bh - 10, { color: on ? (cur ? C_RED : '#2E6B23') : '#B0BEC5', fs: 10.2, weight: 900, align: 'center', font: MONO })
    txt(ctx, `F₁ = ${fv} N`, cx, f.baseY + 13, { color: cur ? '#E65100' : '#455A64', fs: 9.0, weight: cur ? 800 : 700, align: 'center' })
    txt(ctx, `p = ${formatPressure(pressurePa(fv))}`, cx, f.baseY + 26, { color: '#90A4AE', fs: 7.3, weight: 600, align: 'center' })
  })

  // 左：数据卡
  const dx = -344
  const dy = -6
  const dw = 322
  const dh = 142
  card(ctx, dx, dy, dw, dh, { r: 12 })
  txt(ctx, '🧾 同一大活塞 Ø9 cm · 只改 F₁', dx + 14, dy + 17, { color: '#263238', fs: 9.8, weight: 800 })
  F1_STAGES.forEach((fv, i) => {
    const y0 = dy + 40 + i * 31
    const cur = i === st.stage
    const on = i < st.stage || (cur && st.barK >= 0.98)
    if (cur) {
      rr(ctx, dx + 8, y0, dw - 16, 27, 7)
      ctx.fillStyle = 'rgba(255,243,224,0.95)'
      ctx.fill()
    }
    txt(ctx, `F₁ = ${formatN(fv)}`, dx + 16, y0 + 9, { color: cur ? '#E65100' : '#37474F', fs: 9.6, weight: 800 })
    txt(ctx, `p = ${formatPressure(pressurePa(fv))} · Δh₂ = ${formatMm(strokeUpMm('d9'))}`, dx + 16, y0 + 21, { color: '#78909C', fs: 7.8, weight: 600 })
    txt(ctx, on ? `F₂ = ${formatN(outputForceN(fv, 'd9'))}` : '—', dx + dw - 14, y0 + 13.5, {
      color: on ? (cur ? C_RED : '#2E7D32') : '#B0BEC5', fs: 9.6, weight: 900, align: 'right', font: MONO,
    })
  })
  drawBottom(ctx, '比较三次：大活塞不变，F₁ 越大 → F₂ 成比例越大（F₂/F₁ 恒为 9）· 省力不省功', 'good')
}

/* ---------------- 步骤③ 换大活塞（F₁ = 20 N 不变） ---------------- */
function drawStep2(ctx, st) {
  drawScaledBackdrop(ctx)
  ctx.save()
  ctx.translate(TX12, TY12)
  ctx.scale(K12, K12)
  drawPascalBench(ctx, { dId: st.dId, f1: F1_FIXED, smallDown: st.smallDown, bigUp: st.bigUp, labels: false, room: false })
  ctx.restore()

  const b = bigOf(st.dId)
  drawTopBar(ctx, '③ 探究面积比（F₁ = 20 N 不变，只换大活塞）', BIG_CYLS.map((x) => `${x.short} cm（×${x.ratio}）`), st.stage, '控制变量 · 只换大活塞')
  tagC(ctx, 186, -140, `F₁ = ${formatN(F1_FIXED)} 不变 · p = ${formatPressure(pressurePa(F1_FIXED))}（压强不变）`, {
    bg: 'rgba(255,248,231,0.96)', stroke: '#E6C37A', color: '#8A5A00', fs: 9.0, h: 19, padX: 9,
  })
  tagC(ctx, 186, -114, st.settled
    ? `${b.name}（S₂/S₁ = ${b.ratio}）→ F₂ = ${formatN(outputForceN(F1_FIXED, b.id))} · Δh₂ = ${formatMm(strokeUpMm(b.id))}`
    : '下压中…看放大倍数', {
    bg: st.settled ? 'rgba(255,235,238,0.96)' : 'rgba(227,242,253,0.96)',
    stroke: st.settled ? '#EF9A9A' : '#90CAF9',
    color: st.settled ? '#C62828' : '#0D47A1',
    fs: 9.2, h: 19, padX: 9,
  })

  // 左：柱状图卡（放大倍数 = S₂/S₁）
  const pxPer = 4.4
  const f = drawBarFrame(ctx, '📊 放大倍数 F₂/F₁ = S₂/S₁', '倍', [
    { label: '4', px: 4 * pxPer },
    { label: '8', px: 8 * pxPer },
    { label: '12', px: 12 * pxPer },
    { label: '16', px: 16 * pxPer },
  ], -44)
  const centers2 = [f.x + 86, f.x + 169, f.x + 252]
  BIG_CYLS.forEach((x, i) => {
    const cx = centers2[i]
    const frac = i < st.stage ? 1 : i === st.stage ? st.barK : 0
    const bh = x.ratio * pxPer * frac
    const cur = i === st.stage
    drawBar(ctx, cx, 44, f.baseY, bh, frac, cur, '#4db6ac', '#00796b')
    const on = frac >= 0.98
    txt(ctx, on ? `${x.ratio} 倍` : '—', cx, f.baseY - bh - 10, { color: on ? (cur ? C_RED : '#00695C') : '#B0BEC5', fs: 10.2, weight: 900, align: 'center', font: MONO })
    txt(ctx, x.short, cx, f.baseY + 13, { color: cur ? '#E65100' : '#455A64', fs: 9.2, weight: cur ? 800 : 700, align: 'center' })
    txt(ctx, `S₂ = ${formatArea(x.areaCm2)}`, cx, f.baseY + 26, { color: '#90A4AE', fs: 7.0, weight: 600, align: 'center' })
  })

  // 左：数据卡
  const dx = -344
  const dy = -6
  const dw = 322
  const dh = 142
  card(ctx, dx, dy, dw, dh, { r: 12 })
  txt(ctx, '🧾 F₁ = 20 N 不变 · 只换大活塞', dx + 14, dy + 17, { color: '#263238', fs: 9.8, weight: 800 })
  BIG_CYLS.forEach((x, i) => {
    const y0 = dy + 40 + i * 31
    const cur = i === st.stage
    const on = i < st.stage || (cur && st.barK >= 0.98)
    if (cur) {
      rr(ctx, dx + 8, y0, dw - 16, 27, 7)
      ctx.fillStyle = 'rgba(255,243,224,0.95)'
      ctx.fill()
    }
    txt(ctx, `${x.short} cm · S₂ = ${formatArea(x.areaCm2)}`, dx + 16, y0 + 9, { color: cur ? '#E65100' : '#37474F', fs: 9.2, weight: 800 })
    txt(ctx, `S₂/S₁ = ${x.ratio} · Δh₂ = ${formatMm(strokeUpMm(x.id))}`, dx + 16, y0 + 21, { color: '#78909C', fs: 7.8, weight: 600 })
    txt(ctx, on ? `F₂ = ${formatN(outputForceN(F1_FIXED, x.id))}` : '—', dx + dw - 14, y0 + 13.5, {
      color: on ? (cur ? C_RED : '#2E7D32') : '#B0BEC5', fs: 9.4, weight: 900, align: 'right', font: MONO,
    })
  })
  drawBottom(ctx, '比较三次：F₁ 不变，S₂/S₁ 越大（4 → 9 → 16）→ 放大倍数越大；直径 ×2，面积 ×4', 'good')
}

/* ---------------- 步骤④ 易错辨析 ---------------- */
function miniCylinder(ctx, cx, topY, rW, rIn, oilTopY, bottomY, pistonTopY, label) {
  // 简化油缸（示意）
  ctx.save()
  ctx.fillStyle = 'rgba(224,241,248,0.8)'
  ctx.fillRect(cx - rW, topY, 2 * rW, bottomY - topY)
  ctx.fillStyle = 'rgba(246,188,72,0.82)'
  ctx.fillRect(cx - rIn, oilTopY, 2 * rIn, bottomY - oilTopY)
  ctx.strokeStyle = '#6E95AB'
  ctx.lineWidth = 1.4
  ctx.strokeRect(cx - rW, topY, 2 * rW, bottomY - topY)
  ctx.fillStyle = '#B0BEC5'
  ctx.strokeStyle = '#546E7A'
  ctx.lineWidth = 1
  rr(ctx, cx - rIn, pistonTopY, 2 * rIn, 7, 1.5)
  ctx.fill()
  ctx.stroke()
  if (label) txt(ctx, label, cx, bottomY + 11, { color: '#455A64', fs: 7.6, weight: 700, align: 'center' })
  ctx.restore()
}

function drawStep3(ctx, st, t) {
  drawPascalRoom(ctx, 720, 480)
  // 标题条
  card(ctx, -344, -220, 688, 34, { r: 10 })
  txt(ctx, '④ 易错辨析：液压机省力，但省功吗？', -344 + 16, -203, { color: '#263238', fs: 13.2, weight: 800 })
  txt(ctx, '帕斯卡原理 · 密闭液体', -344 + 688 - 16, -203, { color: '#607D8B', fs: 9.6, weight: 700, align: 'right' })

  // 面板 A：省功吗？
  const pA = clamp((t - 0.1) / 0.5)
  if (pA > 0) {
    ctx.save()
    ctx.globalAlpha = pA
    card(ctx, -344, -178, 334, 164, { r: 12, fill: 'rgba(255,235,238,0.92)', stroke: '#EF9A9A', lw: 1.4 })
    txt(ctx, '✗ 液压机省功？不省！', -344 + 16, -160, { color: '#C62828', fs: 12.6, weight: 800 })
    // 小活塞 → 大活塞 示意图
    miniCylinder(ctx, -290, -142, 14, 9, -112, -80, -108, '小活塞')
    miniCylinder(ctx, -206, -142, 30, 24, -98, -80, -94, '大活塞')
    // 连通管
    ctx.strokeStyle = '#C9A25E'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.moveTo(-290, -83)
    ctx.lineTo(-206, -83)
    ctx.stroke()
    // 箭头
    txt(ctx, '↓', -290, -132, { color: '#C62828', fs: 11, weight: 900, align: 'center' })
    txt(ctx, '↑', -206, -132, { color: '#D84315', fs: 11, weight: 900, align: 'center' })
    txt(ctx, 'F₁ = 20 N', -330, -130, { color: '#C62828', fs: 8.2, weight: 800 })
    txt(ctx, 'Δh₁ = 4.0 cm', -330, -118, { color: '#455A64', fs: 7.8, weight: 700 })
    txt(ctx, 'F₂ = 180 N', -170, -130, { color: '#D84315', fs: 8.2, weight: 800 })
    txt(ctx, 'Δh₂ = 4.4 mm', -170, -118, { color: '#455A64', fs: 7.8, weight: 700 })
    // 功的等式
    txt(ctx, `W₁ = F₁Δh₁ = 20 N × 0.04 m = ${formatJ(workInJ(20))}`, -328, -50, { color: '#37474F', fs: 9.4, weight: 800, font: MONO })
    txt(ctx, `W₂ = F₂Δh₂ ≈ 180 N × 0.0044 m = ${formatJ(workInJ(20))}`, -328, -36, { color: '#37474F', fs: 9.4, weight: 800, font: MONO })
    txt(ctx, '省力 9 倍，但距离只走 1/9 → 省力不省功', -328, -20.5, { color: '#C62828', fs: 9.2, weight: 800 })
    ctx.restore()
  }

  // 面板 B：必须密闭
  const pB = clamp((t - 2.0) / 0.5)
  if (pB > 0) {
    ctx.save()
    ctx.globalAlpha = pB
    card(ctx, 10, -178, 334, 164, { r: 12, fill: 'rgba(232,245,233,0.92)', stroke: '#A5D6A7', lw: 1.4 })
    txt(ctx, '✓ 密闭液体，向各个方向传递压强', 10 + 16, -160, { color: '#2E7D32', fs: 12.6, weight: 800 })
    // 小示意图：连通油缸
    miniCylinder(ctx, 58, -140, 12, 8, -110, -76, -106, '')
    miniCylinder(ctx, 132, -140, 26, 20, -96, -76, -92, '')
    ctx.strokeStyle = '#C9A25E'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.moveTo(58, -79)
    ctx.lineTo(132, -79)
    ctx.stroke()
    txt(ctx, '↓', 58, -128, { color: '#C62828', fs: 12, weight: 900, align: 'center' })
    txt(ctx, '↑', 132, -128, { color: '#D84315', fs: 12, weight: 900, align: 'center' })
    txt(ctx, 'p₁ = p₂', 210, -134, { color: '#1565C0', fs: 13.4, weight: 900, font: MONO })
    txt(ctx, '压强大小不变、向各个方向传递', 182, -112, { color: '#37474F', fs: 9.2, weight: 700 })
    txt(ctx, '✓ 与容器形状、粗细无关', 182, -92, { color: '#2E7D32', fs: 9.2, weight: 800 })
    txt(ctx, '✗ 有气泡 / 漏油 → 大活塞不动', 182, -72, { color: '#C62828', fs: 9.2, weight: 800 })
    txt(ctx, '条件：液体必须「密闭」且不可压缩', 26, -40, { color: '#455A64', fs: 9.0, weight: 700 })
    ctx.restore()
  }

  // 面板 C：面积比 = 直径比的平方
  const pC = clamp((t - 3.8) / 0.5)
  if (pC > 0) {
    ctx.save()
    ctx.globalAlpha = pC
    card(ctx, -344, -10, 688, 116, { r: 12 })
    txt(ctx, '🔎 还有一个容易弄错的地方：面积比 = 直径比的平方', -344 + 16, 8, { color: '#263238', fs: 12.2, weight: 800 })
    // 三个圆：Ø6 / Ø9 / Ø12（半径按直径比例 12 : 18 : 24 px）
    const circ = [
      { cx: -268, r: 12, d: 'Ø6', s: '28.27 cm²', ratio: 4, color: '#80cbc4' },
      { cx: -160, r: 18, d: 'Ø9', s: '63.62 cm²', ratio: 9, color: '#4db6ac' },
      { cx: -52, r: 24, d: 'Ø12', s: '113.10 cm²', ratio: 16, color: '#26a69a' },
    ]
    const cyC = 56
    circ.forEach((c) => {
      ctx.beginPath()
      ctx.arc(c.cx, cyC, c.r, 0, Math.PI * 2)
      ctx.fillStyle = c.color
      ctx.globalAlpha = pC * 0.85
      ctx.fill()
      ctx.globalAlpha = pC
      ctx.strokeStyle = '#00695C'
      ctx.lineWidth = 1.4
      ctx.stroke()
      txt(ctx, c.d, c.cx, cyC + (c.r < 16 ? 2.4 : 3), { color: '#004D40', fs: c.r < 16 ? 7.4 : 9.2, weight: 900, align: 'center' })
      txt(ctx, c.s, c.cx, cyC + c.r + 10, { color: '#00695C', fs: 7.4, weight: 700, align: 'center' })
      txt(ctx, `S₂/S₁ = ${c.ratio}`, c.cx, cyC + c.r + 22, { color: '#E65100', fs: 8.6, weight: 800, align: 'center' })
    })
    txt(ctx, 'Ø6 → Ø12：直径 ×2 → 面积 ×4', 8, 42, { color: '#37474F', fs: 10.2, weight: 800 })
    txt(ctx, '（28.27 → 113.10 cm²，放大 4 倍 → 16 倍）', 8, 62, { color: '#455A64', fs: 9.2, weight: 700 })
    txt(ctx, '因为 S = π(d/2)²，面积与直径的平方成正比', 8, 82, { color: '#455A64', fs: 9.2, weight: 700 })
    ctx.restore()
  }

  // 金句卡
  const gK = clamp((t - 5.3) / 0.5)
  if (gK > 0) {
    ctx.save()
    ctx.globalAlpha = gK
    card(ctx, -344, 112, 688, 66, { r: 12, fill: '#FFF8E1', stroke: '#FFD54F', lw: 1.4 })
    txt(ctx, '💡 密闭液体传压强：p₁ = p₂ → F₁/S₁ = F₂/S₂ → F₂/F₁ = S₂/S₁', 0, 134, { color: '#8A5A00', fs: 12.0, weight: 900, align: 'center' })
    txt(ctx, 'F₁Δh₁ = F₂Δh₂：省力不省功 · 液压机、千斤顶、液压刹车都靠它', 0, 158, { color: '#6A4A12', fs: 10.4, weight: 800, align: 'center' })
    ctx.restore()
  }

  drawBottom(ctx, '帕斯卡原理：压强大小不变传递 · 放大倍数 = 面积比 · 省力不省功', 'good')
}

/* ================================================================== */
/* 手机横屏 clean：左侧演示区铺满画布（顶部双轻卡 + 底部深色结论条）      */
/* ================================================================== */
const CLEAN_VIEW_W = 640
const CLEAN_TOP = -126
const CLEAN_TX = 2
const CLEAN_TY = -10
const CLEAN_BENCH_K = 1
const CLEAN_FONT = '"Microsoft YaHei","PingFang SC","Segoe UI",sans-serif'

function cleanTxt(ctx, s, x, y, { fs = 11.4, weight = 800, color = '#37474F', align = 'center', baseline = 'middle', font } = {}) {
  ctx.save()
  ctx.fillStyle = color
  ctx.font = `${weight} ${fs}px ${font || CLEAN_FONT}`
  ctx.textAlign = align
  ctx.textBaseline = baseline
  ctx.fillText(s, x, y)
  ctx.restore()
}

function cleanFitTxt(ctx, s, x, y, maxW, opts = {}) {
  let fs = opts.fs || 11.4
  const minFs = opts.minFs || 10.2
  const weight = opts.weight || 800
  const font = opts.font || CLEAN_FONT
  ctx.save()
  ctx.font = `${weight} ${fs}px ${font}`
  while (fs > minFs && ctx.measureText(s).width > maxW) {
    fs -= 0.25
    ctx.font = `${weight} ${fs}px ${font}`
  }
  ctx.restore()
  cleanTxt(ctx, s, x, y, { ...opts, fs })
}

const CLEAN_TONE = {
  info: { fill: 'rgba(227,242,253,0.97)', stroke: '#90CAF9', color: '#0D47A1' },
  warn: { fill: 'rgba(255,248,231,0.97)', stroke: '#E6C37A', color: '#8A5A00' },
  ok: { fill: 'rgba(232,245,233,0.97)', stroke: '#81C784', color: '#2E7D32' },
}

function drawCleanTop(ctx, left, right, tone = 'info') {
  const t = CLEAN_TONE[tone] || CLEAN_TONE.info
  card(ctx, -314, -123, 354, 28, { r: 10, fill: 'rgba(255,255,255,0.96)', stroke: '#DDE5ED' })
  cleanFitTxt(ctx, left, -302, -109, 330, { fs: 11.4, weight: 800, color: '#263238', align: 'left', minFs: 10.2 })
  card(ctx, 48, -123, 266, 28, { r: 10, fill: t.fill, stroke: t.stroke })
  cleanFitTxt(ctx, right, 181, -109, 244, { fs: 10.8, weight: 800, color: t.color, align: 'center', minFs: 10.0 })
}

function drawCleanSummary(ctx, text) {
  if (!text) return
  const maxW = 604
  let fs = 12.2
  ctx.save()
  ctx.font = `800 ${fs}px ${CLEAN_FONT}`
  let tw = ctx.measureText(text).width
  if (tw + 40 > maxW) {
    fs = Math.max(10.4, (12.2 * (maxW - 40)) / Math.max(1, tw))
    ctx.font = `800 ${fs}px ${CLEAN_FONT}`
    tw = ctx.measureText(text).width
  }
  const w = Math.min(maxW, tw + 40)
  rr(ctx, -w / 2, 198, w, 23.4, 11.7)
  ctx.fillStyle = 'rgba(38,50,56,0.88)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.16)'
  ctx.lineWidth = 1
  ctx.stroke()
  cleanTxt(ctx, text, 0, 209.8, { fs, weight: 800, color: '#FFFFFF', align: 'center' })
  ctx.restore()
}

function drawCleanBackdrop(ctx) {
  ctx.save()
  ctx.translate(CLEAN_TX, CLEAN_TY)
  ctx.scale(CLEAN_BENCH_K, CLEAN_BENCH_K)
  drawPascalRoom(ctx, 720, 480, TABLE_Y)
  ctx.restore()
}

function drawCleanBench(ctx, st, dId, f1, withRing = false, clock = 0) {
  ctx.save()
  ctx.translate(CLEAN_TX, CLEAN_TY)
  ctx.scale(CLEAN_BENCH_K, CLEAN_BENCH_K)
  drawPascalBench(ctx, { dId, f1, smallDown: st.smallDown || 0, bigUp: st.bigUp || 0, labels: true, room: false })
  if (withRing && st.hl != null) drawRing(ctx, HL_RINGS[st.hl], clock)
  ctx.restore()
}

function drawCleanAreaPills(ctx, dId) {
  const b = bigOf(dId)
  tagC(ctx, -262, 116, `S₁ = ${formatArea(SMALL_AREA_CM2)}`, {
    bg: 'rgba(227,242,253,0.97)', stroke: '#90CAF9', color: '#0D47A1', fs: 10.6, h: 19, padX: 7,
  })
  tagC(ctx, 254, 118, `S₂ = ${formatArea(b.areaCm2)}`, {
    bg: 'rgba(224,242,241,0.97)', stroke: '#80CBC4', color: '#00695C', fs: 10.6, h: 19, padX: 7,
  })
}

function drawCleanDataStrip(ctx, kind, st) {
  const sx = -314
  const sw = 628
  const gap = 6
  const cw = (sw - gap * 2) / 3
  const y0 = -90
  for (let i = 0; i < 3; i += 1) {
    const x = sx + i * (cw + gap)
    const cur = i === st.stage
    const on = i <= st.stage
    card(ctx, x, y0, cw, 42, {
      r: 9,
      fill: cur ? 'rgba(255,248,231,0.98)' : on ? 'rgba(241,248,241,0.95)' : 'rgba(255,255,255,0.82)',
      stroke: cur ? '#FB8C00' : on ? '#A5D6A7' : '#CFD8DC',
      lw: cur ? 1.5 : 1.1,
    })
    const xl = x + 8
    const xr = x + cw - 8
    const y1 = y0 + 15
    const y2 = y0 + 31.5
    const dim = '#90A4AE'
    if (kind === 1) {
      const fv = F1_STAGES[i]
      cleanTxt(ctx, `F₁ = ${fv} N`, xl, y1, { fs: 10.8, weight: 800, color: cur ? C_ORANGE : on ? '#2E7D32' : '#607D8B', align: 'left' })
      cleanTxt(ctx, on ? `F₂ = ${formatN(outputForceN(fv, 'd9'))}` : 'F₂ = —', xr, y1, {
        fs: 10.8, weight: 900, color: on ? (cur ? C_RED : '#2E7D32') : '#B0BEC5', align: 'right', font: MONO,
      })
      cleanTxt(ctx, on ? `p = ${formatPressure(pressurePa(fv))}` : 'p = —', xl, y2, { fs: 10.6, weight: 700, color: on ? '#455A64' : dim, align: 'left' })
      cleanTxt(ctx, on ? `Δh₂ = ${formatMm(strokeUpMm('d9'))}` : '', xr, y2, { fs: 10.6, weight: 700, color: '#546E7A', align: 'right' })
    } else {
      const b = BIG_CYLS[i]
      cleanTxt(ctx, `${b.short} cm · 放大 ${b.ratio} 倍`, xl, y1, { fs: 10.8, weight: 800, color: cur ? C_ORANGE : on ? '#00695C' : '#607D8B', align: 'left' })
      cleanTxt(ctx, on ? `F₂ = ${formatN(outputForceN(F1_FIXED, b.id))}` : 'F₂ = —', xr, y1, {
        fs: 10.8, weight: 900, color: on ? (cur ? C_RED : '#2E7D32') : '#B0BEC5', align: 'right', font: MONO,
      })
      cleanTxt(ctx, `S₂ = ${formatArea(b.areaCm2)}`, xl, y2, { fs: 10.6, weight: 700, color: on ? '#455A64' : dim, align: 'left' })
      cleanTxt(ctx, on ? `Δh₂ = ${formatMm(strokeUpMm(b.id))}` : 'Δh₂ = —', xr, y2, { fs: 10.6, weight: 700, color: on ? '#546E7A' : dim, align: 'right' })
    }
  }
}

function drawCleanStep0(ctx, st, clock) {
  drawCleanBackdrop(ctx)
  drawCleanBench(ctx, st, 'd9', 20, true, clock)
  const done = st.done
  drawCleanTop(ctx, '🤔 20 N 的力，凭什么举起 180 N？',
    done ? '✓ 4 件器材已认全' : st.started ? `认器材 ${st.hl + 1}/4` : '① 认器材',
    done ? 'ok' : st.started ? 'warn' : 'info')
  tagC(ctx, 0, -68, HL_NAMES[st.hl], {
    bg: 'rgba(255,248,231,0.97)', stroke: '#E6C37A', color: '#8A5A00', fs: 12.0, h: 32, padX: 14,
  })
  drawCleanSummary(ctx, '认器材：小活塞 + 大活塞 + 密闭液压油 + 刻度尺（密闭液体传压强）')
}

function drawCleanStep1(ctx, st) {
  drawCleanBackdrop(ctx)
  drawCleanBench(ctx, st, 'd9', st.f1)
  drawCleanAreaPills(ctx, 'd9')
  drawCleanTop(ctx, '② 压力放大 · 同一大活塞只改 F₁', 'S₂/S₁ = 9 不变', st.done ? 'ok' : 'info')
  drawCleanDataStrip(ctx, 1, st)
  drawCleanSummary(ctx, '比较三次：F₁ 越大 → p、F₂ 成比例越大；F₂/F₁ = S₂/S₁ = 9 不变')
}

function drawCleanStep2(ctx, st) {
  drawCleanBackdrop(ctx)
  drawCleanBench(ctx, st, st.dId || 'd6', F1_FIXED)
  drawCleanAreaPills(ctx, st.dId || 'd6')
  drawCleanTop(ctx, '③ 换大活塞 · 小活塞 F₁ = 20 N 不变', `p 恒为 ${formatPressure(pressurePa(F1_FIXED))}`, st.done ? 'ok' : 'info')
  drawCleanDataStrip(ctx, 2, st)
  drawCleanSummary(ctx, 'F₁ 不变：S₂/S₁ 越大 → 放大倍数越大；直径 ×2，面积 ×4')
}

function drawCleanStep3(ctx, st, t) {
  drawCleanBackdrop(ctx)
  const started = !!st.started
  const pA = started ? clamp((t - 0.1) / 0.5) : 1
  const pB = started ? clamp((t - 2.0) / 0.5) : 1
  const pC = started ? clamp((t - 3.8) / 0.5) : 1
  const gK = started ? clamp((t - 5.3) / 0.5) : 1
  drawCleanTop(ctx, '④ 易错辨析：省力不省功 + 必须密闭', 'S₂/S₁ = 直径比的平方', 'warn')

  // 面板 A：省功吗？
  const yA = -90
  const xA = -314
  const wA = 310
  if (pA > 0) {
    ctx.save()
    ctx.globalAlpha = pA
    card(ctx, xA, yA, wA, 134, { r: 11, fill: 'rgba(255,235,238,0.94)', stroke: '#EF9A9A', lw: 1.4 })
    cleanTxt(ctx, '✗ 液压机省功？不省！', xA + 12, yA + 15.5, { fs: 12.2, weight: 800, color: '#C62828', align: 'left' })
    // 小活塞 → 大活塞 示意图
    const sCx = xA + 46
    const bCx = xA + 106
    miniCylinder(ctx, sCx, yA + 24, 10, 6, yA + 50, yA + 68, yA + 44, '')
    miniCylinder(ctx, bCx, yA + 24, 22, 17, yA + 42, yA + 68, yA + 36, '')
    ctx.strokeStyle = '#C9A25E'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.moveTo(sCx, yA + 65)
    ctx.lineTo(bCx, yA + 65)
    ctx.stroke()
    cleanTxt(ctx, '↓', sCx, yA + 32, { fs: 13.5, weight: 900, color: '#C62828' })
    cleanTxt(ctx, '↑', bCx, yA + 32, { fs: 13.5, weight: 900, color: '#D84315' })
    const xR = xA + 150
    cleanTxt(ctx, 'F₁ = 20 N', xR, yA + 35, { fs: 10.6, weight: 800, color: '#C62828', align: 'left' })
    cleanTxt(ctx, 'Δh₁ = 4.0 cm', xR, yA + 49, { fs: 10.6, weight: 700, color: '#455A64', align: 'left' })
    cleanTxt(ctx, 'F₂ = 180 N', xR, yA + 64, { fs: 10.6, weight: 800, color: '#D84315', align: 'left' })
    cleanTxt(ctx, 'Δh₂ = 4.4 mm', xR, yA + 78, { fs: 10.6, weight: 700, color: '#455A64', align: 'left' })
    cleanTxt(ctx, 'W₁ = F₁Δh₁ = 20×0.04 = 0.80 J', xA + 12, yA + 93, { fs: 10.6, weight: 800, color: '#37474F', align: 'left' })
    cleanTxt(ctx, 'W₂ = F₂Δh₂ ≈ 180×0.0044 = 0.80 J', xA + 12, yA + 107, { fs: 10.6, weight: 800, color: '#37474F', align: 'left' })
    cleanTxt(ctx, '省力 9 倍，距离只走 1/9 → 不省功', xA + 12, yA + 121, { fs: 10.8, weight: 800, color: '#C62828', align: 'left' })
    ctx.restore()
  }

  // 面板 B：必须密闭
  const yB = -90
  const xB = 4
  const wB = 310
  if (pB > 0) {
    ctx.save()
    ctx.globalAlpha = pB
    card(ctx, xB, yB, wB, 134, { r: 11, fill: 'rgba(232,245,233,0.94)', stroke: '#A5D6A7', lw: 1.4 })
    cleanTxt(ctx, '✓ 必须密闭：压强向各方向传递', xB + 12, yB + 15.5, { fs: 12.0, weight: 800, color: '#2E7D32', align: 'left' })
    const sCx = xB + 42
    const bCx = xB + 98
    miniCylinder(ctx, sCx, yB + 27, 10, 6, yB + 51, yB + 66, yB + 44, '')
    miniCylinder(ctx, bCx, yB + 27, 20, 15, yB + 45, yB + 66, yB + 38, '')
    ctx.strokeStyle = '#C9A25E'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.moveTo(sCx, yB + 63)
    ctx.lineTo(bCx, yB + 63)
    ctx.stroke()
    cleanTxt(ctx, '↓', sCx, yB + 33, { fs: 13.5, weight: 900, color: '#C62828' })
    cleanTxt(ctx, '↑', bCx, yB + 33, { fs: 13.5, weight: 900, color: '#D84315' })
    cleanTxt(ctx, 'p₁ = p₂', xB + 140, yB + 34, { fs: 14.4, weight: 900, color: '#1565C0', align: 'left' })
    cleanTxt(ctx, '大小不变 · 各向传递', xB + 140, yB + 53, { fs: 10.6, weight: 700, color: '#37474F', align: 'left' })
    cleanTxt(ctx, '与容器形状无关', xB + 140, yB + 69, { fs: 10.6, weight: 800, color: '#2E7D32', align: 'left' })
    cleanTxt(ctx, '✗ 有气泡 / 漏油 → 大活塞不动', xB + 12, yB + 92, { fs: 10.8, weight: 800, color: '#C62828', align: 'left' })
    cleanTxt(ctx, '条件：液体必须密闭且不可压缩', xB + 12, yB + 111, { fs: 10.6, weight: 700, color: '#455A64', align: 'left' })
    ctx.restore()
  }

  // 面板 C：面积比 = 直径比的平方
  const yC = 50
  if (pC > 0) {
    ctx.save()
    ctx.globalAlpha = pC
    card(ctx, -314, yC, 628, 88, { r: 11, fill: 'rgba(255,255,255,0.96)', stroke: '#B2DFDB', lw: 1.3 })
    cleanTxt(ctx, '🔎 面积比 = 直径比的平方（直径 ×2 → 面积 ×4）', -302, yC + 17, { fs: 12.0, weight: 800, color: '#263238', align: 'left' })
    const cyC = yC + 57
    const circ = [
      { cx: -274, r: 10, d: 'Ø6', fs: 10.2, color: '#80cbc4' },
      { cx: -226, r: 15, d: 'Ø9', fs: 10.6, color: '#4db6ac' },
      { cx: -164, r: 21, d: 'Ø12', fs: 10.8, color: '#26a69a' },
    ]
    circ.forEach((c) => {
      ctx.beginPath()
      ctx.arc(c.cx, cyC, c.r, 0, Math.PI * 2)
      ctx.fillStyle = c.color
      ctx.fill()
      ctx.strokeStyle = '#00695C'
      ctx.lineWidth = 1.4
      ctx.stroke()
      cleanTxt(ctx, c.d, c.cx, cyC + 0.3, { fs: c.fs, weight: 900, color: '#004D40' })
    })
    const xT = -114
    cleanTxt(ctx, 'Ø6 cm → 28.27 cm²（放大 4 倍）', xT, yC + 41, { fs: 10.6, weight: 700, color: '#37474F', align: 'left' })
    cleanTxt(ctx, 'Ø9 cm → 63.62 cm²（放大 9 倍）', xT, yC + 57, { fs: 10.6, weight: 700, color: '#37474F', align: 'left' })
    cleanTxt(ctx, 'Ø12 cm → 113.10 cm²（放大 16 倍）', xT, yC + 73, { fs: 10.6, weight: 800, color: '#00695C', align: 'left' })
    ctx.restore()
  }

  // 金句卡
  if (gK > 0) {
    ctx.save()
    ctx.globalAlpha = gK
    card(ctx, -314, 144, 628, 48, { r: 11, fill: '#FFF8E1', stroke: '#FFD54F', lw: 1.4 })
    cleanTxt(ctx, '💡 密闭液体传压强：p₁ = p₂ → F₁/S₁ = F₂/S₂ → F₂/F₁ = S₂/S₁', 0, 160.5, { fs: 11.4, weight: 900, color: '#8A5A00' })
    cleanTxt(ctx, 'F₁Δh₁ = F₂Δh₂：省力不省功 · 液压机、千斤顶、液压刹车都靠它', 0, 179, { fs: 10.6, weight: 800, color: '#6A4A12' })
    ctx.restore()
  }

  drawCleanSummary(ctx, '帕斯卡原理：压强大小不变传递 · 放大倍数 = 面积比 · 省力不省功')
}

function drawScene(ctx, st, step, clock, clean = false) {
  if (clean) {
    if (step === 0) drawCleanStep0(ctx, st, clock)
    else if (step === 1) drawCleanStep1(ctx, st)
    else if (step === 2) drawCleanStep2(ctx, st)
    else drawCleanStep3(ctx, st, st.t || 0)
    return
  }
  if (step === 0) drawStep0(ctx, st, clock)
  else if (step === 1) drawStep1(ctx, st)
  else if (step === 2) drawStep2(ctx, st)
  else drawStep3(ctx, st, st.t || 0)
}

/* ================================================================== */
export default function PascalPrincipleScene() {
  const { compact, portrait } = useStageLayout()
  const cleanLandscape = compact && !portrait
  useHideMobileFit(cleanLandscape)
  const cleanRef = useRef(cleanLandscape)
  cleanRef.current = cleanLandscape

  const initialTab = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('tab') === '2' ? 2 : 1
  const [tab, setTab] = useState(initialTab)
  const [labKey, setLabKey] = useState(0)
  const S = useRef({ tab: initialTab, step: 0, t: 0, run: false, dinged: false })
  const canvasRef = useRef(null)
  const animRef = useRef(0)
  const lastKey = useRef('')
  const [, setTick] = useState(0)
  const bump = () => setTick((x) => x + 1)

  useEffect(() => {
    if (tab !== 1) return undefined
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    const R = { W: DESIGN_W, H: DESIGN_H, k: 1 }
    const resize = () => {
      const width = canvas.clientWidth
      const height = canvas.clientHeight
      if (!width || !height) return
      const dpr = Math.min(devicePixelRatio || 1, 2)
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      const k = (cleanRef.current ? width / CLEAN_VIEW_W : Math.min(width / DESIGN_W, height / DESIGN_H)) || 1
      R.k = k
      ctx.setTransform(dpr * k, 0, 0, dpr * k, 0, 0)
      R.W = width / k
      R.H = height / k
    }
    resize()
    window.addEventListener('resize', resize)

    let last = performance.now()
    const loop = (now) => {
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      const s = S.current
      if (s.run) {
        s.t += dt
        const dur = DUR[s.step] || 0
        if (s.t >= dur) s.t = dur
      }
      const st = demoState(s.step, s.t, s.run)
      ctx.save()
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.restore()
      ctx.save()
      if (cleanRef.current) ctx.translate(R.W / 2, -CLEAN_TOP)
      else ctx.translate(R.W / 2, R.H / 2)
      drawScene(ctx, { ...st, t: s.t }, s.step, now / 1000, cleanRef.current)
      ctx.restore()

      if (s.run && st.done && !s.dinged) {
        s.dinged = true
        ding(1)
      }
      const key = `${s.step}|${st.done ? 1 : 0}|${st.hl != null ? st.hl : ''}|${st.stage != null ? st.stage : ''}|${st.settled ? 1 : 0}|${Math.floor(s.t * 8)}`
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
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab])

  function chooseStep(i) {
    const s = S.current
    s.step = i
    s.t = 0
    s.run = false
    s.dinged = false
    lastKey.current = ''
    bump()
  }

  function changeTab(next) {
    S.current.tab = next
    setTab(next)
    if (next === 1) chooseStep(0)
    bump()
  }

  function resetAll() {
    if (S.current.tab === 2) {
      setLabKey((k) => k + 1)
      bump()
      return
    }
    chooseStep(0)
  }

  const s = S.current
  const step = s.step
  const st = demoState(step, s.t, s.run)
  const { done } = st
  const running = s.run && !done

  function primaryFn() {
    ensureAudio()
    const cur = S.current
    const d = DUR[cur.step]
    if (!cur.run || cur.t >= d) {
      cur.t = 0
      cur.run = true
      cur.dinged = false
    } else {
      cur.t = d
      cur.run = true
    }
    bump()
  }

  const PRIMARY_IDLE = [
    '▶ 演示：认器材 + 传压强原理',
    '▶ 演示：F₁ 10 → 20 → 40 N 看 F₂',
    '▶ 演示：Ø6 → Ø9 → Ø12 cm 看放大倍数',
    '▶ 演示：易错辨析与结论金句',
  ]
  const PRIMARY_RUN = [
    '正在演示：逐项点亮器材…',
    '正在演示：F₁ = 10 → 20 → 40 N…',
    '正在演示：Ø6 → Ø9 → Ø12 cm…',
    '正在演示：易错点与结论…',
  ]
  const primaryLabel = !s.run ? PRIMARY_IDLE[step] : done ? '↺ 再演示一次' : PRIMARY_RUN[step]

  const CLEAN_IDLE = [
    '▶ 演示：认器材 + 传压强',
    '▶ 演示：F₁ 10→20→40 N',
    '▶ 演示：Ø6→Ø9→Ø12 cm',
    '▶ 演示：易错辨析与金句',
  ]
  const CLEAN_RUN = [
    '正在演示：逐项认器材…',
    '正在演示：F₁ 增大…',
    '正在演示：换大活塞…',
    '正在演示：逐条辨析…',
  ]
  const cleanPrimaryLabel = !s.run ? CLEAN_IDLE[step] : done ? '↺ 再演示一次' : CLEAN_RUN[step]
  const liveItemsClean = step === 0
    ? [
      ['小活塞', 'Ø3.0 cm', C_BLUE],
      ['大活塞', 'Ø9 cm', C_TEAL],
      ['液压油', '不可压缩', C_ORANGE],
      ['刻度尺', '0–4 cm', '#6D4C41'],
    ]
    : step === 1
      ? [
        ['施加力 F₁', formatN(st.f1 ?? 10), C_RED],
        ['压强 p', formatPressure(pressurePa(st.f1 ?? 10)), C_PURPLE],
        ['大活塞 F₂', formatN(outputForceN(st.f1 ?? 10, 'd9')), C_ORANGE],
        ['面积比', 'S₂/S₁ = 9', C_BLUE],
      ]
      : step === 2
        ? [
          ['大活塞', bigOf(st.dId || 'd6').short, C_TEAL],
          ['面积比', `S₂/S₁ = ${formatRatio(ratioOf(st.dId || 'd6'))}`, C_ORANGE],
          ['大活塞 F₂', formatN(outputForceN(F1_FIXED, st.dId || 'd6')), C_RED],
          ['面积 S₂', formatArea(bigOf(st.dId || 'd6').areaCm2), C_PURPLE],
        ]
        : [
          ['传压强', 'p₁ = p₂', C_BLUE],
          ['放大倍数', 'S₂/S₁', C_ORANGE],
          ['功', 'W₁ = W₂', C_GREEN],
          ['条件', '液体必须密闭', '#2E7D32'],
        ]
  const liveItems = compact
    ? (step === 0
      ? [
        ['小活塞', 'Ø3.0 cm', C_BLUE],
        ['大活塞', 'Ø9 cm', C_TEAL],
        ['液压油', '不可压缩', C_ORANGE],
      ]
      : step === 1
        ? [
          ['施加力 F₁', formatN(st.f1 ?? 10), C_RED],
          ['压强 p', st.settled ? formatPressure(pressurePa(st.f1)) : '—', C_PURPLE],
          ['F₂', st.settled ? formatN(outputForceN(st.f1, 'd9')) : '—', C_ORANGE],
        ]
        : step === 2
          ? [
            ['大活塞', bigOf(st.dId || 'd6').short, C_TEAL],
            ['S₂/S₁', formatRatio(ratioOf(st.dId || 'd6')), C_ORANGE],
            ['F₂', st.settled ? formatN(outputForceN(F1_FIXED, st.dId)) : '—', C_RED],
          ]
          : [
            ['传压强', 'p₁ = p₂', C_BLUE],
            ['放大', 'S₂/S₁', C_ORANGE],
            ['功', 'W₁ = W₂', C_GREEN],
          ])
    : (step === 0
      ? [
        ['小活塞', `Ø${SMALL_D_CM.toFixed(1)} cm · S₁≈7.07 cm²`, C_BLUE],
        ['大活塞', 'Ø9 cm · S₂≈63.62 cm²', C_TEAL],
        ['液压油', '密闭 · 不可压缩', C_ORANGE],
      ]
      : step === 1
        ? [
          ['施加力 F₁', formatN(st.f1 ?? 10), C_RED],
          ['压强 p', st.settled ? formatPressure(pressurePa(st.f1)) : '—', C_PURPLE],
          ['大活塞 F₂', st.settled ? formatN(outputForceN(st.f1, 'd9')) : '—', C_ORANGE],
        ]
        : step === 2
          ? [
            ['大活塞', bigOf(st.dId || 'd6').name, C_TEAL],
            ['S₂/S₁', formatRatio(ratioOf(st.dId || 'd6')), C_ORANGE],
            ['大活塞 F₂', st.settled ? formatN(outputForceN(F1_FIXED, st.dId)) : '—', C_RED],
          ]
          : [
            ['压强传递', 'p₁ = p₂', C_BLUE],
            ['液压放大', 'F₂/F₁ = S₂/S₁', C_ORANGE],
            ['功', 'F₁Δh₁ = F₂Δh₂', C_GREEN],
          ])

  const footNote = compact
    ? '口径：理想模型（液压油不可压缩，不计摩擦、活塞自重）· 小活塞 Ø3.0 cm（S₁≈7.07 cm²）· 大活塞 Ø6/9/12 cm（S₂/S₁=4/9/16）· Δh₁=4.0 cm，位移按真实比例绘制'
    : '口径：理想模型（液压油不可压缩，不计摩擦、活塞自重与油重）· 小活塞 Ø3.0 cm（S₁≈7.07 cm²）· 大活塞 Ø6/9/12 cm（S₂≈28.27/63.62/113.10 cm²，S₂/S₁=4/9/16）· 1 cm²=10⁻⁴ m² · 每次下压 Δh₁=4.0 cm，Δh₂=Δh₁·S₁/S₂（大活塞位移按真实比例绘制，不放大）'
  const title = '帕斯卡原理'

  if (tab === 2) {
    return (
      <SceneShell
        title={title}
        tab={tab}
        onTabChange={changeTab}
        onReset={resetAll}
        tab1Label="📊 实验演示"
        tab2Label="🔧 自己动手"
        handsOn={HANDS_ON}
      >
        <NbPascalLab key={labKey} />
      </SceneShell>
    )
  }

  return (
    <SceneShell
      title={title}
      tab={tab}
      onTabChange={changeTab}
      onReset={resetAll}
      tab1Label="📊 实验演示"
      tab2Label="🔧 自己动手"
    >
      <div className="dm-diff" style={{ ...styles.workspace, ...(compact && portrait ? styles.workspaceStack : null) }}>
        <div className="dm-demo" style={{ ...styles.demoPane, ...(cleanLandscape ? styles.demoPaneClean : null), ...(compact && portrait ? styles.demoPaneStack : null) }}>
          {compact && !cleanLandscape && (
            <div className="sh-step-rail" style={styles.railRow}>
              {STEPS.map((item, i) => (
                <button
                  key={item.short}
                  type="button"
                  style={{ ...styles.railBtn, ...(i === step ? styles.railOn : null) }}
                  onClick={() => chooseStep(i)}
                >
                  {item.short}
                </button>
              ))}
              <button
                type="button"
                style={{ ...styles.railBtn, ...styles.railGo, ...(running ? styles.busy : null) }}
                disabled={running}
                onClick={primaryFn}
              >
                {PRIMARY_IDLE[step]}
              </button>
            </div>
          )}
          <div style={styles.canvasWrap}>
            <canvas ref={canvasRef} style={{ ...styles.canvasAbs, ...(cleanLandscape ? styles.canvasAbsClean : null) }} />
          </div>
        </div>

        <aside className="scene-side" data-mp-keep="1" style={{ ...styles.side, ...(compact ? (portrait ? styles.sideStack : styles.sideCompact) : null) }}>
          <div style={{ ...styles.sideScroll, ...(cleanLandscape ? styles.sideScrollCompact : null) }}>
            <div style={{ ...styles.panelHead, ...(cleanLandscape ? styles.panelHeadCompact : null) }}>
              <div>
                <div style={{ ...styles.panelTitle, ...(compact ? { fontSize: 14 } : null) }}>{cleanLandscape ? '⚙ 帕斯卡原理' : compact ? '帕斯卡原理（液压机）' : '🧪 帕斯卡原理（液压机）'}</div>
                {!cleanLandscape && <div style={styles.panelSub}>{compact ? '液压机模型 · 帕斯卡原理 · 控制变量法' : '液压机模型 + 液压油 + 刻度尺 · 帕斯卡原理 · 控制变量法'}</div>}
              </div>
              <span style={styles.badge}>八年级</span>
            </div>

            {(!compact || cleanLandscape) && (
              <div style={cleanLandscape ? { ...styles.stepRow, ...styles.stepRowCompact } : styles.stepRow}>
                {STEPS.map((item, i) => (
                  <button
                    key={item.short}
                    type="button"
                    style={i === step
                      ? { ...styles.stepOn, ...(cleanLandscape ? styles.stepOnClean : null) }
                      : { ...styles.stepBtn, ...(cleanLandscape ? styles.stepBtnClean : null) }}
                    onClick={() => chooseStep(i)}
                  >
                    {item.short}
                  </button>
                ))}
              </div>
            )}

            <div style={{ ...styles.liveCard, ...(compact ? styles.liveCardCompact : null), ...(cleanLandscape ? styles.liveCardClean4 : null) }}>
              {(cleanLandscape ? liveItemsClean : liveItems).map(([k, v, color]) => (
                <div key={k} style={styles.liveItem}>
                  <span>{k}</span>
                  <b style={{ color, fontWeight: 800, fontSize: cleanLandscape ? 10.6 : compact ? 10 : 11.5, whiteSpace: cleanLandscape ? 'nowrap' : compact ? 'nowrap' : 'normal' }}>{v}</b>
                </div>
              ))}
            </div>

            {cleanLandscape && (
              <button
                type="button"
                style={{ ...styles.primary, ...styles.primaryCompact, ...(running ? styles.busy : null), marginTop: 8 }}
                disabled={running}
                onClick={primaryFn}
              >
                {cleanPrimaryLabel}
              </button>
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
                {STEP_GUIDE[step].map((line, i) => <li key={i}><RichText text={line} /></li>)}
              </ol>
            </Section>
            <Section title="注意事项" color="#C62828">
              <ul style={styles.ul}>
                {STEP_NOTES[step].map((line, i) => <li key={i}><RichText text={line} /></li>)}
              </ul>
            </Section>
            <Section title="实验结论" color="#E65100"><div><RichText text={CONCLUSION[step]} /></div></Section>
          </div>

          {!cleanLandscape && (
            <div style={styles.sideFooter}>
              <button
                type="button"
                style={{ ...styles.primary, ...(running ? styles.busy : null) }}
                disabled={running}
                onClick={primaryFn}
              >
                {primaryLabel}
              </button>
              <div style={styles.footNote}>{footNote}</div>
            </div>
          )}
        </aside>
      </div>
    </SceneShell>
  )
}

function Section({ title, color, children }) {
  return (
    <section style={styles.section}>
      <div style={{ ...styles.sectionTitle, color }}>{title}</div>
      <div style={styles.sectionBody}>{children}</div>
    </section>
  )
}

const styles = {
  workspace: { display: 'flex', width: '100%', height: '100%', minHeight: 0, position: 'relative', background: '#F8FAFC' },
  workspaceStack: { flexDirection: 'column' },
  demoPane: { position: 'relative', flex: '1 1 auto', minWidth: 0, minHeight: 0, padding: 8, boxSizing: 'border-box', display: 'flex', flexDirection: 'column' },
  demoPaneClean: { padding: 0 },
  demoPaneStack: { flex: '0 0 auto', height: '38vh', minHeight: 250 },
  canvasWrap: { position: 'relative', flex: '1 1 auto', minHeight: 0 },
  canvasAbs: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', display: 'block', borderRadius: 12, background: '#F8FAFC', touchAction: 'none' },
  canvasAbsClean: { borderRadius: 0 },
  railRow: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 6, flex: '0 0 auto' },
  side: {
    width: 350, flex: '0 0 350px', minHeight: 0, background: '#fff', borderLeft: '1px solid #DDE5ED',
    boxShadow: '-6px 0 18px rgba(38,50,56,0.04)', display: 'flex', flexDirection: 'column',
  },
  sideCompact: { width: 284, flex: '0 0 284px' },
  sideStack: { width: '100%', flex: '1 1 auto', maxHeight: 'none', minHeight: 0, borderLeft: 'none', borderTop: '1px solid #DDE5ED', boxShadow: '0 -6px 18px rgba(38,50,56,0.10)' },
  sideScroll: { flex: '1 1 auto', minHeight: 0, overflowY: 'auto', padding: '12px 14px 10px', boxSizing: 'border-box' },
  sideScrollCompact: { padding: '9px 11px 6px' },
  sideFooter: { flex: '0 0 auto', padding: '8px 14px 12px', borderTop: '1px solid #EEF2F6', background: '#fff' },
  panelHead: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, marginBottom: 10 },
  panelHeadCompact: { marginBottom: 6 },
  panelTitle: { fontSize: 15, fontWeight: 800, color: '#263238' },
  panelSub: { fontSize: 11, color: '#78909C', marginTop: 3 },
  badge: { fontSize: 10, color: '#1565C0', background: '#E3F2FD', borderRadius: 999, padding: '3px 8px', whiteSpace: 'nowrap' },
  stepRow: { display: 'flex', gap: 5, marginBottom: 10, flexWrap: 'wrap' },
  stepRowCompact: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 5, marginBottom: 8 },
  stepBtn: { flex: '1 1 21%', border: '1px solid #CFD8DC', background: '#FAFCFE', color: '#546E7A', borderRadius: 7, padding: '7px 2px', fontSize: 9.8, cursor: 'pointer', whiteSpace: 'nowrap' },
  stepOn: { flex: '1 1 21%', border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 7, padding: '7px 2px', fontSize: 9.8, fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' },
  stepBtnClean: { flex: 'none', padding: '8px 2px', fontSize: 10.8, lineHeight: '16px', minHeight: 32, boxSizing: 'border-box' },
  stepOnClean: { flex: 'none', padding: '8px 2px', fontSize: 10.8, lineHeight: '16px', minHeight: 32, boxSizing: 'border-box' },
  section: { borderTop: '1px solid #EEF2F6', padding: '6px 0 5px' },
  sectionTitle: { fontSize: 11, fontWeight: 800, letterSpacing: 0.4, marginBottom: 4 },
  sectionBody: { fontSize: 11.5, lineHeight: 1.65, color: '#455A64', whiteSpace: 'pre-wrap' },
  ol: { margin: 0, paddingLeft: 17 },
  ul: { margin: 0, paddingLeft: 16 },
  liveCard: { display: 'grid', gridTemplateColumns: '1fr 1fr 1.1fr', gap: 6, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '7px 9px', marginTop: 4 },
  liveCardCompact: { gridTemplateColumns: '1fr 1fr 1.05fr' },
  liveCardClean4: { gridTemplateColumns: '1fr 1fr', gap: 4, padding: '7px 7px' },
  liveItem: { display: 'flex', flexDirection: 'column', gap: 2, fontSize: 10, color: '#78909C', minWidth: 0 },
  railBtn: { border: '1px solid #CFD8DC', background: 'rgba(255,255,255,0.92)', color: '#546E7A', borderRadius: 999, padding: '5px 10px', fontSize: 11, cursor: 'pointer', whiteSpace: 'nowrap', boxShadow: '0 1px 4px rgba(38,50,56,0.08)' },
  railOn: { border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', fontWeight: 700 },
  railGo: { border: '1px solid #FB8C00', background: 'rgba(255,243,224,0.95)', color: '#E65100', fontWeight: 700 },
  primary: { width: '100%', border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 8, padding: '10px 8px', fontSize: 13, fontWeight: 700, cursor: 'pointer' },
  primaryCompact: { padding: '8px 6px', fontSize: 11.5, lineHeight: 1.35, boxSizing: 'border-box' },
  busy: { opacity: 0.62, cursor: 'default' },
  footNote: { marginTop: 6, fontSize: 10, color: '#90A4AE', textAlign: 'center' },
}