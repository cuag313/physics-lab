/**
 * LiquidPressureScene.jsx — 「探究液体内部压强（U形管压强计）」场景（Tab1 四步演示 + Tab2 自己动手）
 *
 * Tab1 设计坐标 720×480（居中 0,0），与 Tab2 共用 liquidPressureRig.js（PPC = 9.0 px/cm，1:1 实物折算）。
 * 四步（抖音对标：反差钩子、控制变量、数据逐组出现、结论带「同种液体 / 同一深度」）：
 *   ① 认器材 + 气密性（烧杯 / 压强计 / 探头 / 直尺 逐项点亮；液面差 Δh 与深度 h 标注）
 *   ② 探究深度（水，朝下：h = 2.0 / 4.0 / 6.0 cm → Δh = 2.0 / 4.0 / 6.0 cm，p = 200 / 400 / 600 Pa）
 *   ③ 探究方向与密度（水 h = 4.0 cm 四朝向 Δh 恒 4.0 cm；同深度 酒精 3.2 / 水 4.0 / 盐水 4.4 cm）
 *   ④ 易错辨析（不是连通器 / 转换法 / 与容器粗细无关 / 换细管 Δh 不变）
 * 右侧六栏（实验目的 / 原理 / 器材 / 操作步骤 / 注意事项 / 实验结论）全部走 RichText，关键文字 **加粗**（每段 ≤2 处）。
 */
import React, { useEffect, useRef, useState } from 'react'
import SceneShell from '../ui/SceneShell'
import { useStageLayout } from '../utils/stageLayout'
import { useHideMobileFit } from '../ui/MobileZoom'
import RichText from '../ui/RichText'
import NbLiquidPressureLab from './NbLiquidPressureLab'
import {
  liquidOf, dirOf, pressurePa, manometerDiffCm, formatPa, formatCm,
} from './liquidPressureModel'
import {
  drawLiquidRoom, drawLiquidBench,
  BEAKER_X, BEAKER_R, BEAKER_TOP, BEAKER_H, RULER_X, BOARD_L, BOARD_W,
  TABLE_Y, WATER_Y, ZERO_Y, PPC,
} from './liquidPressureRig'
import { card, txt, rr, tagC } from './densityRig'

const DESIGN_W = 720
const DESIGN_H = 480
const MONO = 'Consolas, "Courier New", monospace'
const C_RED = '#C62828'
const C_BLUE = '#1565C0'
const C_TEAL = '#00838F'
const C_ORANGE = '#E65100'
const C_GREEN = '#2E7D32'

/* 探究步骤数据（口径见 liquidPressureModel.js） */
const DEPTH_STAGES = [2.0, 4.0, 6.0]
const DIR_STAGES = ['down', 'up', 'left', 'right']
const RHO_STAGES = ['alcohol', 'water', 'saltwater']
const STEP2_STAGES = [
  ...DIR_STAGES.map((dirId) => ({ group: 'dir', liquidId: 'water', dirId, depthCm: 4.0, dur: 1.6 })),
  ...RHO_STAGES.map((liquidId) => ({ group: 'rho', liquidId, dirId: 'down', depthCm: 4.0, dur: 2.1 })),
]
const STEP2_TOTAL = STEP2_STAGES.reduce((a, s) => a + s.dur, 0) // 12.7 s
const DUR = [4.3, 9.4, STEP2_TOTAL + 0.2, 6.4]

/* Tab1 缩放视口：整台器材 k = 0.78（等比缩放，器材间相对比例不变） */
const K12 = 0.78
const TX12 = 174.9
const TY12 = 13.5
const TABLE_Y12 = TY12 + TABLE_Y * K12 // 177.3：桌面线与缩放后器材底部对齐
const ROOM_W = 760
const ROOM_H = 640
const DY0 = -20 // 步骤① 整台器材上移 20 px，给底部结论条让位

/* ---------------- 手机横屏 clean 版式（左侧演示区铺满画布） ---------------- */
const CLEAN_VIEW_W = 640
const CLEAN_TOP = -126
const CLEAN_K = 0.76
const CLEAN_TY = 34
const CLEAN_TABLE_Y = CLEAN_TY + TABLE_Y * CLEAN_K // 197.8
const CLEAN_TX_CENTER = 30 // 步骤①：无数据卡，器材居中
const CLEAN_TX_PANEL = 86 // 步骤②③：左侧数据对比卡，器材靠右
const CLEAN_FONT = '"Microsoft YaHei", "PingFang SC", "Segoe UI", sans-serif'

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
  purpose: '探究**液体内部压强**跟深度、方向、液体密度的关系，认识 **p = ρgh**。',
  principle: '压强看不见，用 **U形管两侧液面高度差 Δh** 显示橡皮膜受到的压强（**转换法**）：Δh 越大，压强越大。\n同种液体只改深度；同液体同深度只改方向；同深度只改液体密度（**控制变量法**）。液体压强 p = ρgh，h 为液面到橡皮膜的竖直深度。',
  apparatus: '**烧杯** 500 mL（盛水 / 盐水 / 酒精，液深 8.5 cm）、**微小压强计**（金属盒 + 橡皮膜、软管、U 形管内装染红的水、刻度板 ±15 cm）、**直尺**。',
}

const STEPS = [
  { short: '① 认器材', name: '认器材' },
  { short: '② 探深度', name: '深度' },
  { short: '③ 方向·密度', name: '方向密度' },
  { short: '④ 易错辨析', name: '易错' },
]

const STEP_GUIDE = [
  [
    '压强计：金属盒蒙 **橡皮膜**，经软管连 U 形管左管；管内装 **染红的水**，两管液面相平（Δh = 0）。',
    '用前先 **查气密性**：轻按橡皮膜 → 左管降、右管升；松手回到相平，才不漏气。',
    '橡皮膜受到压强越大，U 形管两侧 **液面高度差 Δh** 越大（转换法）。',
  ],
  [
    '控制变量：**同种液体（水）**、橡皮膜朝下，只改深度 h。',
    'h = 2.0 / 4.0 / 6.0 cm → Δh = **2.0 / 4.0 / 6.0 cm**，p = **200 / 400 / 600 Pa**。',
    '结论：同种液体中，**深度越大，压强越大**。',
  ],
  [
    '只改 **朝向**：水、h = 4.0 cm，朝下 / 朝上 / 朝左 / 朝右 → Δh 都是 **4.0 cm**。',
    '只改 **液体密度**：h = 4.0 cm、朝下 → 酒精 3.2 cm、水 4.0 cm、盐水 **4.4 cm**。',
    '结论：同一深度，**液体密度越大，压强越大**；向各个方向的压强相等。',
  ],
  [
    '✗ U形管压强计 **不是连通器**：左管经软管连探头（密闭），只有右管开口。',
    '✓ 换 **更细的 U 形管**，同一压强下 Δh 不变（Δh = p/(ρ水·g)）。',
    '✓ 液体压强只与 **深度 h** 和 **液体密度 ρ** 有关，与容器粗细、形状无关。',
  ],
]

const STEP_NOTES = [
  [
    'U 形管内装的是 **染红的水**（不是水银）；刻度板 0 刻度在中间、每小格 5 mm。',
    '探头 **未浸入** 时两管相平；放探头要轻，别碰杯壁、杯底。',
  ],
  [
    '**只改深度**：液体、朝向都不变；探头缓慢下放，最深 6.0 cm（距杯底 0.8 cm 以上，不触底）。',
    '液柱还在晃动时等一等再读数，视线与刻度相平。',
  ],
  [
    '**换液体前先把探头提出水面**，换好再重新浸入同一深度。',
    '比较 Δh 要用 **同一支压强计**；改变朝向时，橡皮膜中心的深度不变。',
  ],
  [
    'Δh 是 **液面高度差**（cm），压强 p 的单位是 Pa，两者不是同一物理量。',
    '盐水 1.1×10³ kg/m³ 比水大 10%：同深度时 p 和 Δh 也都大 10%（4.4 cm vs 4.0 cm）。',
  ],
]

const CONCLUSION = [
  '器材：**烧杯** 500 mL（Ø8.5×11 cm）、微小压强计（U 形管内装 **染红的水**）、金属盒探头（Ø3.4 cm + 橡皮膜）、直尺。\n转换法：**Δh 越大 → 橡皮膜受到的压强越大**；气密性良好才准。',
  '水（ρ = 1.0×10³ kg/m³）、朝下：h = 2.0 → 4.0 → 6.0 cm，Δh = **2.0 → 4.0 → 6.0 cm**，p = **200 → 400 → 600 Pa**。\n**同种液体中，深度越大，压强越大**（每加深 1 cm，p 增大 100 Pa）。',
  '水、h = 4.0 cm：朝下 / 朝上 / 朝左 / 朝右，Δh 都是 **4.0 cm** → **同一深度，向各个方向的压强相等**。\nh = 4.0 cm、朝下：酒精 3.2 cm、水 4.0 cm、盐水 **4.4 cm** → **同一深度，液体密度越大，压强越大**。',
  '**液体内部压强 p = ρgh**：只与深度 h、液体密度 ρ 有关，与方向、容器粗细形状无关。\n理想模型：忽略管内空气压缩与橡皮膜弹力，Δh = (ρ液 / ρ水)·h（同一支压强计）。',
]

const HANDS_ON = {
  goal: '用烧杯、微小压强计、探头和直尺，自己探究液体内部压强与深度、方向、液体密度的关系',
  apparatus: ['烧杯 500 mL（Ø8.5×11 cm）——水 / 盐水 / 酒精，液深 8.5 cm', 'U形管压强计（管内染红的水，刻度板 ±15 cm）', '金属盒探头（Ø3.4 cm，红色橡皮膜）+ 软管、直尺（0 刻度在桌面）'],
  steps: [
    '按顺序装配 4 件器材：烧杯 → 压强计 → 探头 → 直尺',
    '检查气密性：点「👉 轻按橡皮膜」，看两管出现高度差、松手回到相平',
    '把探头浸入水中（朝下，h = 2.0 / 4.0 / 6.0 cm），每次点「✓ 记录」',
    '保持水、4.0 cm 不变，依次改朝上 / 朝左 / 朝右并记录；再换酒精、盐水（4.0 cm、朝下）并记录',
    '点「✓ 得出结论」，核对三条结论',
  ],
  note: '换液体时探头会先自动提出水面；每次只改一个量（深度、朝向或液体），其余保持不变。探头不碰杯壁、杯底，等液面稳定再读数。',
}

const CHIPS_DEPTH = ['① h = 2.0 cm', '② h = 4.0 cm', '③ h = 6.0 cm']
const CHIPS_DIR = ['① 朝下', '② 朝上', '③ 朝左', '④ 朝右']
const CHIPS_RHO = ['① 酒精', '② 水', '③ 盐水']

/* ---------------- 演示状态（step, t → 画面所需量） ---------------- */
function clamp(v, a = 0, b = 1) { return Math.max(a, Math.min(b, v)) }
function easeInOut(p) { return p < 0.5 ? 2 * p * p : 1 - 2 * (1 - p) * (1 - p) }

function demoState(step, t, run) {
  if (step === 0) {
    const hl = run && t < 3.6 ? Math.floor(t / 0.9) : -1
    return { hl, done: run && t >= 3.6 }
  }
  if (step === 1) {
    const stageDur = 3.0
    const n = DEPTH_STAGES.length
    const total = stageDur * n + 0.4
    const tt = Math.min(t, total)
    const stage = Math.min(n - 1, Math.floor(tt / stageDur))
    const local = tt - stage * stageDur
    const target = DEPTH_STAGES[stage]
    const depthNow = local < 0.2 ? 0 : target * easeInOut(clamp((local - 0.2) / 0.6))
    const barK = clamp((local - 0.95) / 0.55)
    const settled = local >= 1.5
    const diffNow = manometerDiffCm('water', depthNow) ?? 0
    return {
      stage, local, n, tt, total, depthCm: depthNow, diffCm: diffNow, barK, settled,
      done: run && tt >= total,
    }
  }
  if (step === 2) {
    const tt = Math.min(t, STEP2_TOTAL)
    let acc = 0
    let stage = -1
    let local = 0
    for (let i = 0; i < STEP2_STAGES.length; i += 1) {
      if (tt < acc + STEP2_STAGES[i].dur) { stage = i; local = tt - acc; break }
      acc += STEP2_STAGES[i].dur
    }
    if (stage < 0) {
      // t 到达总时长：停在最后一种液体（盐水 h=4.0 cm）的稳定读数，不能回到「换液体」起始帧
      stage = STEP2_STAGES.length - 1
      local = STEP2_STAGES[stage].dur
    }
    const sc = STEP2_STAGES[stage]
    let depthNow
    let diffK = 1
    let barK
    let settled
    if (sc.group === 'dir') {
      depthNow = sc.depthCm
      diffK = easeInOut(clamp((local - 0.1) / 0.45))
      barK = clamp((local - 0.5) / 0.5)
      settled = local >= 1.02
    } else if (local < 0.3) {
      depthNow = sc.depthCm * (1 - easeInOut(local / 0.3))
      barK = 0
      settled = false
    } else if (local < 0.4) {
      depthNow = 0
      barK = 0
      settled = false
    } else {
      depthNow = sc.depthCm * easeInOut(clamp((local - 0.4) / 0.7))
      barK = clamp((local - 1.2) / 0.55)
      settled = local >= 1.78
    }
    const diffNow = (manometerDiffCm(sc.liquidId, depthNow) ?? 0) * diffK
    const lifting = sc.group === 'rho' && local < 0.3
    return {
      stage, local, liquidId: sc.liquidId, dirId: sc.dirId, depthCm: depthNow, diffCm: diffNow,
      group: sc.group, groupIdx: sc.group === 'dir' ? stage : stage - DIR_STAGES.length,
      barK, settled, lifting, tt, total: STEP2_TOTAL,
      done: run && tt >= STEP2_TOTAL,
    }
  }
  return { done: run && t >= DUR[3] }
}

/* ---------------- 画布公用：顶部进度条 / 底部结论条 ---------------- */
function drawTopBar(ctx, labels, activeIdx, titleLeft, rightTip) {
  card(ctx, -344, -226, 688, 48, { r: 12 })
  txt(ctx, titleLeft, -330, -210, { color: '#263238', fs: 12.2, weight: 800 })
  if (rightTip) txt(ctx, rightTip, 330, -210, { color: '#78909C', fs: 9.2, weight: 600, align: 'right' })
  const w = labels.length >= 4 ? 118 : 132
  const gap = 8
  const total = labels.length * w + (labels.length - 1) * gap
  let x = -total / 2
  labels.forEach((lb, i) => {
    const on = i === activeIdx
    const done = i < activeIdx
    rr(ctx, x, -195, w, 17, 8.5)
    ctx.fillStyle = on ? '#FFE0B2' : done ? '#E8F5E9' : '#F4F7FA'
    ctx.fill()
    ctx.strokeStyle = on ? '#FB8C00' : done ? '#A5D6A7' : '#DDE5ED'
    ctx.lineWidth = 1
    ctx.stroke()
    txt(ctx, `${done ? '✓ ' : ''}${lb}`, x + w / 2, -186.3, { color: on ? '#E65100' : done ? C_GREEN : '#90A4AE', fs: 9.1, weight: 800, align: 'center' })
    x += w + gap
  })
}

function drawBottom(ctx, text, tone = 'info') {
  const bg = tone === 'ok' ? 'rgba(241,248,233,0.97)' : tone === 'warn' ? 'rgba(255,248,231,0.97)' : 'rgba(255,255,255,0.97)'
  const stroke = tone === 'ok' ? '#A5D6A7' : tone === 'warn' ? '#E6C37A' : '#DDE5ED'
  const color = tone === 'ok' ? '#2E6B23' : tone === 'warn' ? '#8A5A00' : '#37474F'
  card(ctx, -344, 194, 688, 36, { r: 10, fill: bg, stroke })
  txt(ctx, text, 0, 212.6, { color, fs: 10.2, weight: 800, align: 'center' })
}

function drawRing(ctx, x, y, w, h, clock) {
  ctx.save()
  const p = 0.6 + 0.4 * Math.sin(clock * 5)
  ctx.strokeStyle = `rgba(251,140,0,${0.45 + 0.45 * p})`
  ctx.lineWidth = 2.4
  rr(ctx, x, y, w, h, 12)
  ctx.stroke()
  ctx.restore()
}

function triangle(ctx, x, y, dir, size) {
  ctx.beginPath()
  if (dir === 'up') {
    ctx.moveTo(x, y)
    ctx.lineTo(x - size * 0.72, y + size)
    ctx.lineTo(x + size * 0.72, y + size)
  } else if (dir === 'down') {
    ctx.moveTo(x, y)
    ctx.lineTo(x - size * 0.72, y - size)
    ctx.lineTo(x + size * 0.72, y - size)
  } else {
    ctx.moveTo(x, y)
    ctx.lineTo(x - size, y - size * 0.72)
    ctx.lineTo(x - size, y + size * 0.72)
  }
  ctx.closePath()
  ctx.fill()
}

/* ---------------- 步骤 ① 认器材 + 气密性 ---------------- */
const HL_NAMES = [
  '烧杯 500 mL（Ø8.5×11 cm），液深 8.5 cm',
  '微小压强计：U形管内装染红的水，刻度板 ±15 cm、每小格 5 mm',
  '探头：金属盒 Ø3.4 cm + 红色橡皮膜，经软管接左管',
  '直尺：0 刻度在桌面，量液面到橡皮膜的深度 h',
]

function drawStep0(ctx, st, clock) {
  drawLiquidRoom(ctx, ROOM_W, ROOM_H, TABLE_Y + DY0)
  ctx.save()
  ctx.translate(0, DY0)
  drawLiquidBench(ctx, { liquidId: 'water', depthCm: 3.0, dirId: 'down', labels: true, labelText: false, clock, room: false })
  ctx.restore()

  // 顶部两行规格卡 + 钩子问题
  card(ctx, -344, -226, 688, 40, { r: 11 })
  txt(ctx, '🤔 探头换个朝向，U 形管液面差会变吗？先认器材、查气密', 0, -211, { color: '#263238', fs: 12.2, weight: 800, align: 'center' })
  txt(ctx, '🧪 烧杯 500 mL（液深 8.5 cm）· 微小压强计（管内装染红的水 · 刻度板 ±15 cm）· 探头 Ø3.4 cm（红色橡皮膜 + 软管）· 直尺（0 刻度在桌面）', 0, -194, { color: '#37474F', fs: 8.9, weight: 700, align: 'center' })

  if (st.hl >= 0 && st.hl <= 3) {
    const rings = [
      [BEAKER_X - BEAKER_R - 8, BEAKER_TOP - 6 + DY0, 2 * BEAKER_R + 16, BEAKER_H + 16],
      [BOARD_L - 10, -154 + DY0, BOARD_W + 20, 350],
      [BEAKER_X - 22, 128 + DY0, 44, 36],
      [RULER_X - 6, 79 + DY0, 24.6, 117],
    ]
    const r = rings[st.hl]
    drawRing(ctx, r[0], r[1], r[2], r[3], clock)
    drawBottom(ctx, `👀 认器材 ${st.hl + 1}/4：${HL_NAMES[st.hl]}`, 'warn')
  } else {
    drawBottom(ctx, '👀 认器材：烧杯 + 微小压强计 + 探头 + 直尺；U形管内是染红的水，不是水银', 'info')
  }
}

/* ---------------- 数据→图像：柱状图卡（左侧） ---------------- */
function drawBarFrame(ctx, title, unitTxt, gridVals, unitLabel) {
  const x = -344
  const y = -170
  const w = 322
  const h = 148
  const baseY = y + h - 34 // −56
  card(ctx, x, y, w, h, { r: 12 })
  txt(ctx, title, x + 12, y + 15, { color: '#263238', fs: 9.3, weight: 800 })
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
  return { x, y, w, h, baseY, unitLabel }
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

function drawBarCardDepth(ctx, st) {
  const pxPerPa = 0.135
  const f = drawBarFrame(ctx, '📊 压强 p 随深度的变化（水 1.0×10³ kg/m³，朝下）', 'p / Pa', [
    { label: '200', px: 200 * pxPerPa },
    { label: '400', px: 400 * pxPerPa },
    { label: '600', px: 600 * pxPerPa },
  ])
  const centers = [f.x + 106, f.x + 186, f.x + 266]
  DEPTH_STAGES.forEach((h, i) => {
    const cx = centers[i]
    const p = pressurePa('water', h) ?? 0
    const frac = i < st.stage ? 1 : i === st.stage ? st.barK : 0
    const bh = (p * pxPerPa) * frac
    const cur = i === st.stage
    drawBar(ctx, cx, 46, f.baseY, bh, frac, cur, '#7e57c2', '#5e35b1')
    const on = frac >= 0.98
    txt(ctx, on ? formatPa(p) : '—', cx, f.baseY - bh - 10, { color: on ? (cur ? C_RED : '#2E6B23') : '#B0BEC5', fs: 10.8, weight: 900, align: 'center', font: MONO })
    txt(ctx, `h = ${h.toFixed(1)} cm`, cx, f.baseY + 13, { color: cur ? '#E65100' : '#455A64', fs: 9.3, weight: cur ? 800 : 700, align: 'center' })
    txt(ctx, `Δh = ${h.toFixed(1)} cm`, cx, f.baseY + 26, { color: '#90A4AE', fs: 8.0, weight: 600, align: 'center' })
  })
}

function drawDataCardDepth(ctx, st) {
  const x = -344
  const y = -14
  const w = 322
  const h = 150
  card(ctx, x, y, w, h, { r: 12 })
  txt(ctx, '📋 水 · 橡皮膜朝下 · 数据记录', x + 12, y + 14, { color: '#263238', fs: 9.5, weight: 800 })
  txt(ctx, '深度 h', x + 12, y + 31, { color: '#78909C', fs: 8.0, weight: 700 })
  txt(ctx, '压强 p ／ 液面差 Δh', x + w - 12, y + 31, { color: '#78909C', fs: 8.0, weight: 700, align: 'right' })
  ctx.save()
  ctx.strokeStyle = '#E3EAF2'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(x + 9, y + 39)
  ctx.lineTo(x + w - 9, y + 39)
  ctx.stroke()
  ctx.restore()
  DEPTH_STAGES.forEach((hcm, i) => {
    const ry = y + 47 + i * 34
    const on = i < st.stage || (i === st.stage && st.barK >= 0.98)
    const cur = i === st.stage
    if (cur) {
      ctx.save()
      ctx.fillStyle = 'rgba(255,243,224,0.9)'
      rr(ctx, x + 6, ry - 2, w - 12, 31, 6)
      ctx.fill()
      ctx.restore()
    }
    const p = pressurePa('water', hcm)
    const diff = manometerDiffCm('water', hcm) ?? 0
    txt(ctx, `h = ${hcm.toFixed(1)} cm`, x + 12, ry + 6, { color: cur ? '#E65100' : '#455A64', fs: 9.6, weight: cur ? 800 : 700 })
    txt(ctx, on ? `p = ${formatPa(p)}` : '—', x + w - 12, ry + 6, {
      color: on ? (cur ? C_RED : '#6A1B9A') : '#B0BEC5', fs: 10.4, weight: 900, align: 'right', font: MONO,
    })
    txt(ctx, on ? `Δh = ${formatCm(diff)}（左管↓ ${(diff / 2).toFixed(1)} · 右管↑ ${(diff / 2).toFixed(1)} cm）` : '下放探头后读出', x + 12, ry + 21, {
      color: on ? '#607D8B' : '#B0BEC5', fs: 8.0, weight: 700,
    })
  })
}

function drawBarCardStep2(ctx, st) {
  const isDir = st.group === 'dir'
  const pxPerCm = 17
  const f = drawBarFrame(
    ctx,
    isDir ? '📊 液面差 Δh（水，h = 4.0 cm，只改朝向）' : '📊 液面差 Δh（h = 4.0 cm，朝下，只改液体）',
    'Δh / cm',
    [1, 2, 3, 4].map((v) => ({ label: `${v}`, px: v * pxPerCm })),
  )
  const rows = isDir
    ? DIR_STAGES.map((id) => ({ lab: dirOf(id).name, v: 4.0, p: 400, sub: 'p = 400 Pa', top: '#4db6ac', bot: '#00897b' }))
    : RHO_STAGES.map((id) => {
      const l = liquidOf(id)
      const d = manometerDiffCm(id, 4.0) ?? 0
      const p = pressurePa(id, 4.0) ?? 0
      return {
        lab: l.name, v: d, p, sub: `${(l.rho / 1000).toFixed(1)}×10³`,
        top: id === 'alcohol' ? '#b39ddb' : id === 'water' ? '#90caf9' : '#80cbc4',
        bot: id === 'alcohol' ? '#7e57c2' : id === 'water' ? '#42a5f5' : '#00897b',
      }
    })
  const centers = isDir ? [f.x + 62, f.x + 128, f.x + 194, f.x + 260] : [f.x + 96, f.x + 176, f.x + 256]
  const bw = isDir ? 42 : 52
  const idx = st.groupIdx
  rows.forEach((r, i) => {
    const cx = centers[i]
    const frac = i < idx ? 1 : i === idx ? st.barK : 0
    const bh = r.v * pxPerCm * frac
    const cur = i === idx
    drawBar(ctx, cx, bw, f.baseY, bh, frac, cur, r.top, r.bot)
    const on = frac >= 0.98
    txt(ctx, on ? formatCm(r.v) : '—', cx, f.baseY - bh - 10, { color: on ? (cur ? C_RED : '#2E6B23') : '#B0BEC5', fs: 10.4, weight: 900, align: 'center', font: MONO })
    txt(ctx, r.lab, cx, f.baseY + 13, { color: cur ? '#E65100' : '#455A64', fs: 9.6, weight: cur ? 800 : 700, align: 'center' })
    txt(ctx, r.sub, cx, f.baseY + 26, { color: '#90A4AE', fs: 8.0, weight: 600, align: 'center' })
  })
}

function drawDataCardStep2(ctx, st) {
  const x = -344
  const y = -14
  const w = 322
  const h = 150
  const isDir = st.group === 'dir'
  card(ctx, x, y, w, h, { r: 12 })
  txt(ctx, isDir ? '📋 水 · h = 4.0 cm · 只改橡皮膜朝向' : '📋 h = 4.0 cm · 朝下 · 只改液体密度', x + 12, y + 14, { color: '#263238', fs: 9.5, weight: 800 })
  ctx.save()
  ctx.strokeStyle = '#E3EAF2'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(x + 9, y + 24)
  ctx.lineTo(x + w - 9, y + 24)
  ctx.stroke()
  ctx.restore()
  if (isDir) {
    DIR_STAGES.forEach((id, i) => {
      const ry = y + 30 + i * 28
      const on = i < st.stage || (i === st.stage && st.barK >= 0.98)
      const cur = i === st.stage
      if (cur) {
        ctx.save()
        ctx.fillStyle = 'rgba(255,243,224,0.9)'
        rr(ctx, x + 6, ry, w - 12, 25, 6)
        ctx.fill()
        ctx.restore()
      }
      txt(ctx, `橡皮膜${dirOf(id).name}`, x + 12, ry + 13, { color: cur ? '#E65100' : '#455A64', fs: 9.6, weight: cur ? 800 : 700 })
      txt(ctx, on ? `Δh = ${formatCm(manometerDiffCm('water', 4.0))} · p = 400 Pa` : '—', x + w - 12, ry + 13, {
        color: on ? (cur ? C_RED : '#00695C') : '#B0BEC5', fs: 9.6, weight: 800, align: 'right', font: MONO,
      })
    })
  } else {
    RHO_STAGES.forEach((id, i) => {
      const l = liquidOf(id)
      const ry = y + 30 + i * 34
      const on = i < st.groupIdx || (i === st.groupIdx && st.barK >= 0.98)
      const cur = i === st.groupIdx
      if (cur) {
        ctx.save()
        ctx.fillStyle = 'rgba(255,243,224,0.9)'
        rr(ctx, x + 6, ry, w - 12, 31, 6)
        ctx.fill()
        ctx.restore()
      }
      const d = manometerDiffCm(id, 4.0) ?? 0
      const p = pressurePa(id, 4.0) ?? 0
      txt(ctx, `${l.name}（ρ = ${(l.rho / 1000).toFixed(1)}×10³ kg/m³）`, x + 12, ry + 8, { color: cur ? '#E65100' : '#455A64', fs: 9.4, weight: cur ? 800 : 700 })
      txt(ctx, on ? `Δh = ${formatCm(d)} · p = ${formatPa(p)}` : '—', x + w - 12, ry + 8, {
        color: on ? (cur ? C_RED : '#00695C') : '#B0BEC5', fs: 9.8, weight: 800, align: 'right', font: MONO,
      })
      txt(ctx, on ? `左管↓ ${(d / 2).toFixed(1)} cm · 右管↑ ${(d / 2).toFixed(1)} cm` : '探头提出水面 → 换液体 → 再浸入 4.0 cm', x + 12, ry + 23, {
        color: on ? '#607D8B' : '#B0BEC5', fs: 8.0, weight: 700,
      })
    })
  }
}

/* ---------------- 步骤 ② 探究深度 ---------------- */
function drawBenchScaled(ctx, opts) {
  ctx.save()
  ctx.translate(TX12, TY12)
  ctx.scale(K12, K12)
  drawLiquidBench(ctx, { ...opts, labels: false, room: false, W: 720, H: 480 })
  ctx.restore()
}

function drawStep1(ctx, st, clock) {
  drawLiquidRoom(ctx, ROOM_W, ROOM_H, TABLE_Y12)
  drawTopBar(ctx, CHIPS_DEPTH, st.stage, '② 探究深度（同种液体：水，橡皮膜朝下）', '控制变量 · 只改深度 h')
  drawBenchScaled(ctx, { liquidId: 'water', depthCm: st.depthCm, dirId: 'down', diffCm: st.diffCm, clock })
  drawBarCardDepth(ctx, st)
  drawDataCardDepth(ctx, st)

  // 右侧动态读数浮签（缩放后器材上方）
  tagC(ctx, 168, -160, `水（1.0×10³ kg/m³）· h = ${formatCm(st.depthCm)} · 橡皮膜朝下`, {
    bg: 'rgba(255,248,231,0.96)', stroke: '#E6C37A', color: '#8A5A00', fs: 9.2, h: 19, padX: 10,
  })
  if (st.settled) {
    const p = pressurePa('water', DEPTH_STAGES[st.stage])
    tagC(ctx, 168, -134, `Δh = ${formatCm(st.diffCm)} → p = ${formatPa(p)}`, {
      bg: 'rgba(255,235,238,0.96)', stroke: '#EF9A9A', color: '#B71C1C', fs: 9.6, h: 20, padX: 10,
    })
  } else if (st.local >= 0.35) {
    tagC(ctx, 168, -134, '探头正在下放，看 U 形管液面变化…', {
      bg: 'rgba(227,242,253,0.96)', stroke: '#90CAF9', color: '#0D47A1', fs: 9.4, h: 20, padX: 10,
    })
  } else {
    tagC(ctx, 168, -134, '探头在液面上方：两管相平，Δh = 0', {
      bg: 'rgba(232,245,233,0.96)', stroke: '#81C784', color: '#2E7D32', fs: 9.4, h: 20, padX: 10,
    })
  }

  const hNow = DEPTH_STAGES[st.stage]
  if (st.settled) {
    if (st.stage === st.n - 1) {
      drawBottom(ctx, '比较三次：同种液体（水）深度越大（2.0 → 6.0 cm），Δh 越大（2.0 → 6.0 cm）→ 压强越大', 'ok')
    } else {
      drawBottom(ctx, `第 ${st.stage + 1} 组：水 · h = ${formatCm(hNow)} → Δh = ${formatCm(st.diffCm)}，p = ${formatPa(pressurePa('water', hNow))}`, 'warn')
    }
  } else if (st.local >= 0.2) {
    drawBottom(ctx, `第 ${st.stage + 1} 组：水、朝下不变，把探头下放到 h = ${formatCm(hNow)}…`, 'info')
  } else {
    drawBottom(ctx, `第 ${st.stage + 1} 组：水、朝下不变，把探头浸入水中 h = ${formatCm(hNow)}`, 'info')
  }
}

/* ---------------- 步骤 ③ 探究方向与密度 ---------------- */
function drawStep2(ctx, st, clock) {
  drawLiquidRoom(ctx, ROOM_W, ROOM_H, TABLE_Y12)
  if (st.group === 'dir') {
    drawTopBar(ctx, CHIPS_DIR, st.groupIdx, '③ 探究方向（水，h = 4.0 cm 不变）', '只改橡皮膜朝向')
  } else {
    drawTopBar(ctx, CHIPS_RHO, st.groupIdx, '③ 探究液体密度（h = 4.0 cm，朝下）', '只改液体 · 换液先提探头')
  }
  drawBenchScaled(ctx, { liquidId: st.liquidId, depthCm: st.depthCm, dirId: st.dirId, diffCm: st.diffCm, clock })
  drawBarCardStep2(ctx, st)
  drawDataCardStep2(ctx, st)

  const l = liquidOf(st.liquidId)
  const d = dirOf(st.dirId)
  const p = pressurePa(st.liquidId, st.depthCm)
  tagC(ctx, 168, -160, `${l.name}（${(l.rho / 1000).toFixed(1)}×10³ kg/m³）· h = ${formatCm(st.depthCm)} · 橡皮膜${d.name}`, {
    bg: 'rgba(255,248,231,0.96)', stroke: '#E6C37A', color: '#8A5A00', fs: 9.2, h: 19, padX: 10,
  })
  if (st.settled) {
    tagC(ctx, 168, -134, `Δh = ${formatCm(st.diffCm)} → p = ${formatPa(p)}`, {
      bg: 'rgba(255,235,238,0.96)', stroke: '#EF9A9A', color: '#B71C1C', fs: 9.6, h: 20, padX: 10,
    })
  } else if (st.lifting) {
    tagC(ctx, 168, -134, '换液体：先把探头提出水面…', {
      bg: 'rgba(227,242,253,0.96)', stroke: '#90CAF9', color: '#0D47A1', fs: 9.4, h: 20, padX: 10,
    })
  } else if (st.group === 'dir') {
    tagC(ctx, 168, -134, `橡皮膜转向「${d.name}」，深度仍是 4.0 cm，看 Δh 变不变`, {
      bg: 'rgba(227,242,253,0.96)', stroke: '#90CAF9', color: '#0D47A1', fs: 9.4, h: 20, padX: 10,
    })
  } else if (st.local < 0.4) {
    tagC(ctx, 168, -134, `倒入${l.name}，准备把探头浸入 4.0 cm`, {
      bg: 'rgba(227,242,253,0.96)', stroke: '#90CAF9', color: '#0D47A1', fs: 9.4, h: 20, padX: 10,
    })
  } else {
    tagC(ctx, 168, -134, '探头正在下放到 4.0 cm，看 Δh…', {
      bg: 'rgba(227,242,253,0.96)', stroke: '#90CAF9', color: '#0D47A1', fs: 9.4, h: 20, padX: 10,
    })
  }

  if (st.group === 'dir') {
    if (st.settled) {
      if (st.groupIdx === DIR_STAGES.length - 1) {
        drawBottom(ctx, '四个朝向 Δh 都是 4.0 cm、p 都是 400 Pa → 同一深度，液体向各个方向的压强相等', 'ok')
      } else {
        drawBottom(ctx, `第 ${st.groupIdx + 1} 组：水 · h = 4.0 cm · 橡皮膜${d.name} → Δh = ${formatCm(manometerDiffCm('water', 4.0))}（和朝下一样）`, 'warn')
      }
    } else {
      drawBottom(ctx, `水、h = 4.0 cm 不变，只把橡皮膜转向「${d.name}」，看 Δh 是否改变`, 'info')
    }
    return
  }
  if (st.settled) {
    if (st.groupIdx === RHO_STAGES.length - 1) {
      drawBottom(ctx, '比较三种液体（h = 4.0 cm、朝下）：密度越大（酒精 0.8 → 盐水 1.1×10³），Δh 越大 → 压强越大', 'ok')
    } else {
      drawBottom(ctx, `第 ${st.groupIdx + 1} 组：${l.name}（ρ = ${(l.rho / 1000).toFixed(1)}×10³ kg/m³）· h = 4.0 cm → Δh = ${formatCm(st.diffCm)}，p = ${formatPa(p)}`, 'warn')
    }
  } else if (st.lifting || st.depthCm <= 0) {
    drawBottom(ctx, `换液体：先把探头提出水面 → 倒入${l.name} → 再浸入同一深度 4.0 cm（朝下）`, 'info')
  } else {
    drawBottom(ctx, `${l.name}：把探头下放到 h = 4.0 cm（朝下），看 Δh 与水的 ${formatCm(manometerDiffCm('water', 4.0))} 相差多少`, 'info')
  }
}

/* ---------------- 步骤 ④ 易错辨析 ---------------- */
function drawMiniU(ctx, cx, bendY, dx, topY, leftY, rightY, ro, ri) {
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(cx - dx - ro, topY)
  ctx.lineTo(cx - dx - ro, bendY)
  ctx.arc(cx, bendY, dx + ro, Math.PI, 0, true)
  ctx.lineTo(cx + dx + ro, topY)
  ctx.closePath()
  ctx.fillStyle = 'rgba(214,233,244,0.55)'
  ctx.fill()
  ctx.strokeStyle = '#7E97A6'
  ctx.lineWidth = 0.9
  ctx.beginPath()
  ctx.moveTo(cx - dx - ro, topY)
  ctx.lineTo(cx - dx - ro, bendY)
  ctx.arc(cx, bendY, dx + ro, Math.PI, 0, true)
  ctx.lineTo(cx + dx + ro, topY)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(cx - dx, leftY)
  ctx.lineTo(cx - dx, bendY)
  ctx.arc(cx, bendY, dx, Math.PI, 0, true)
  ctx.lineTo(cx + dx, rightY)
  ctx.strokeStyle = '#E53935'
  ctx.lineWidth = ri * 2
  ctx.lineCap = 'butt'
  ctx.stroke()
  ctx.restore()
}

function drawStep3(ctx) {
  drawLiquidRoom(ctx, ROOM_W, ROOM_H, TABLE_Y)
  card(ctx, -344, -226, 688, 44, { r: 12 })
  txt(ctx, '④ 易错辨析：U形管压强计，别用错！', -330, -208, { color: '#263238', fs: 12.4, weight: 800 })
  txt(ctx, '转换法 · 不是连通器', 330, -208, { color: '#78909C', fs: 9.2, weight: 600, align: 'right' })

  /* 面板 A：不是连通器 */
  card(ctx, -344, -174, 338, 164, { r: 12, fill: 'rgba(255,235,238,0.72)', stroke: '#EF9A9A' })
  txt(ctx, '✗ U形管压强计是连通器？不是！', -330, -156, { color: '#B71C1C', fs: 11.4, weight: 800 })
  txt(ctx, '左管经软管连探头，上方是密闭空气；只有右管开口', -330, -136, { color: '#37474F', fs: 8.4, weight: 700 })
  txt(ctx, '连通器要「上端都开口、底部连通」→ 压强计不符合', -330, -120, { color: '#37474F', fs: 8.4, weight: 700 })
  // 迷你压强计（左管有橡胶塞、密闭；右管开口）
  const bA = { x: -284, y: -112, w: 34, h: 96 }
  ctx.save()
  rr(ctx, bA.x, bA.y, bA.w, bA.h, 4)
  ctx.fillStyle = '#FFFCF0'
  ctx.fill()
  ctx.strokeStyle = '#C2AE86'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.restore()
  drawMiniU(ctx, -267, -42, 7.5, -103, -62, -46, 2.2, 1.5)
  // 橡胶塞 + 软管
  ctx.save()
  rr(ctx, -277.2, -109, 6.4, 8, 1.6)
  ctx.fillStyle = '#5D4037'
  ctx.fill()
  ctx.strokeStyle = '#C0703F'
  ctx.lineWidth = 2.6
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(-274, -110)
  ctx.quadraticCurveTo(-274, -128, -246, -124)
  ctx.stroke()
  ctx.restore()
  txt(ctx, '左管：连探头（密闭）', -236, -92, { color: '#B71C1C', fs: 8.6, weight: 800 })
  txt(ctx, '＋软管＋橡皮膜', -236, -77, { color: '#546E7A', fs: 8.4, weight: 700 })
  txt(ctx, '右管：开口，通大气', -236, -58, { color: '#1565C0', fs: 8.6, weight: 800 })
  txt(ctx, '连通器：上端都开口、', -236, -38, { color: '#455A64', fs: 8.4, weight: 700 })
  txt(ctx, '底部连通 → 不符合 ✗', -236, -23, { color: '#B71C1C', fs: 8.4, weight: 800 })

  /* 面板 B：转换法 */
  card(ctx, 6, -174, 338, 164, { r: 12, fill: 'rgba(241,248,233,0.78)', stroke: '#A5D6A7' })
  txt(ctx, '✓ 转换法：Δh 越大，压强越大', 20, -156, { color: '#2E6B23', fs: 11.4, weight: 800 })
  txt(ctx, '橡皮膜受压 → 封闭空气被压 → 左管下降、右管上升', 20, -136, { color: '#37474F', fs: 8.4, weight: 700 })
  txt(ctx, '同一支压强计：Δh 越大 → 橡皮膜受到的压强越大', 20, -120, { color: '#37474F', fs: 8.4, weight: 700 })
  // 迷你探头（橡皮膜朝下，被向上按压）
  ctx.save()
  const mx = 62
  const my = -84
  const mg = ctx.createLinearGradient(0, my - 14, 0, my)
  mg.addColorStop(0, '#F4F7F9')
  mg.addColorStop(1, '#8B9AA5')
  rr(ctx, mx - 20, my - 14, 40, 14, 2.4)
  ctx.fillStyle = mg
  ctx.fill()
  ctx.strokeStyle = '#6E828E'
  ctx.lineWidth = 1
  ctx.stroke()
  // 橡皮膜：被压得内凹
  ctx.beginPath()
  ctx.moveTo(mx - 20, my)
  ctx.quadraticCurveTo(mx, my - 4.2, mx + 20, my)
  ctx.quadraticCurveTo(mx, my + 1.6, mx - 20, my)
  ctx.closePath()
  ctx.fillStyle = '#E53935'
  ctx.fill()
  ctx.strokeStyle = '#8E1B1B'
  ctx.lineWidth = 0.9
  ctx.stroke()
  // 按压力箭头（向上）
  ctx.fillStyle = '#C62828'
  ctx.strokeStyle = '#C62828'
  ctx.lineWidth = 2.2
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(mx, my + 22)
  ctx.lineTo(mx, my + 5)
  ctx.stroke()
  triangle(ctx, mx, my + 1.2, 'up', 5.4)
  ctx.restore()
  txt(ctx, '按压（橡皮膜受力）', 62, -46, { color: '#C62828', fs: 8.2, weight: 800, align: 'center' })
  // 软管连到迷你 U 形管
  ctx.save()
  ctx.strokeStyle = '#C0703F'
  ctx.lineWidth = 2.2
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(mx, my - 14)
  ctx.quadraticCurveTo(mx, my - 34, 180, my - 30)
  ctx.stroke()
  ctx.restore()
  ctx.save()
  rr(ctx, 182, -112, 30, 90, 4)
  ctx.fillStyle = '#FFFCF0'
  ctx.fill()
  ctx.strokeStyle = '#C2AE86'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.restore()
  drawMiniU(ctx, 197, -44, 6.5, -103, -68, -50, 2, 1.4)
  // Δh 小箭头
  ctx.save()
  ctx.strokeStyle = '#C62828'
  ctx.fillStyle = '#C62828'
  ctx.lineWidth = 1.1
  ctx.setLineDash([2.2, 1.8])
  ctx.beginPath()
  ctx.moveTo(191, -68)
  ctx.lineTo(218, -68)
  ctx.moveTo(204, -50)
  ctx.lineTo(218, -50)
  ctx.stroke()
  ctx.setLineDash([])
  ctx.beginPath()
  ctx.moveTo(214, -65)
  ctx.lineTo(214, -53)
  ctx.stroke()
  triangle(ctx, 214, -68, 'up', 3)
  triangle(ctx, 214, -50, 'down', 3)
  ctx.restore()
  txt(ctx, 'Δh', 214, -76, { color: '#C62828', fs: 8, weight: 800, align: 'center' })
  txt(ctx, '橡皮膜受压', 232, -88, { color: '#37474F', fs: 8.4, weight: 700 })
  txt(ctx, '→ 封闭空气被压', 232, -72, { color: '#37474F', fs: 8.4, weight: 700 })
  txt(ctx, '→ 左管↓ 右管↑', 232, -56, { color: '#B71C1C', fs: 8.4, weight: 800 })
  txt(ctx, '→ 出现 Δh', 232, -40, { color: '#2E6B23', fs: 8.4, weight: 800 })

  /* 面板 C：三个易错点 */
  card(ctx, -344, 0, 688, 106, { r: 12 })
  txt(ctx, '🔍 还有三个容易弄错的地方', -330, 18, { color: '#263238', fs: 11.2, weight: 800 })
  const cols = [
    ['✓ 与容器粗细、形状无关', '同一深度、同种液体：p = ρgh 只由 h、ρ 决定'],
    ['✓ 与液体质量、体积无关', '大杯小杯、粗管细管，同深度压强相同'],
    ['✗ 换更细的 U 形管，Δh 变大？', '同一压强：Δh = p/(ρ水·g)，与管内径无关'],
  ]
  cols.forEach((c, i) => {
    const cx = -328 + i * 229
    txt(ctx, c[0], cx, 46, { color: i === 2 ? '#B71C1C' : '#2E6B23', fs: 9.6, weight: 800 })
    txt(ctx, c[1], cx, 68, { color: '#546E7A', fs: 8.8, weight: 700 })
  })
  txt(ctx, 'Δh 是两侧液面高度差（cm），p 的单位是 Pa —— 转换法得到的是「比较」，不是读数', -330, 90, { color: '#8A5A00', fs: 8.6, weight: 800 })

  /* 结论金句 */
  card(ctx, -344, 114, 688, 64, { r: 12, fill: '#FFF8E1', stroke: '#FFE082' })
  txt(ctx, '📌 同种液体，深度越大，压强越大；同一深度，液体密度越大，压强越大', 0, 134, { color: '#8A5A00', fs: 11.2, weight: 900, align: 'center' })
  txt(ctx, '同一深度，液体向各个方向的压强相等（p = ρgh）', 0, 158, { color: '#8A5A00', fs: 11.2, weight: 900, align: 'center' })

  drawBottom(ctx, '转换法 + 控制变量法：同一支压强计 Δh 越大 → 压强越大；压强大小只与深度、液体密度有关', 'ok')
}

/* ================================================================== */
/* 手机横屏 clean：左侧演示区铺满画布（顶部双轻卡 + 底部深色结论条）      */
/* ================================================================== */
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

function drawCleanBench(ctx, opts, tx) {
  ctx.save()
  ctx.translate(tx, CLEAN_TY)
  ctx.scale(CLEAN_K, CLEAN_K)
  drawLiquidBench(ctx, { ...opts, labels: false, room: false, W: 720, H: 480 })
  ctx.restore()
}

/* 深度 h 标注：按缩放后的真实位置画，比 rig 内 5.8px 小字清楚 */
function drawCleanDepthMark(ctx, tx, depthCm, withTag) {
  if (!(depthCm > 0.05)) return
  const yW = CLEAN_TY + CLEAN_K * WATER_Y
  const yP = CLEAN_TY + CLEAN_K * (WATER_Y + depthCm * PPC)
  const xA = tx + CLEAN_K * (-238)
  const xCup = tx + CLEAN_K * (BEAKER_X - BEAKER_R)
  ctx.save()
  ctx.strokeStyle = 'rgba(21,101,192,0.62)'
  ctx.lineWidth = 1.05
  ctx.setLineDash([3, 2.4])
  ctx.beginPath()
  ctx.moveTo(xA - 10, yW)
  ctx.lineTo(xCup, yW)
  ctx.moveTo(xA - 10, yP)
  ctx.lineTo(xCup, yP)
  ctx.stroke()
  ctx.setLineDash([])
  ctx.strokeStyle = '#1565C0'
  ctx.fillStyle = '#1565C0'
  ctx.lineWidth = 1.45
  ctx.beginPath()
  ctx.moveTo(xA, yW)
  ctx.lineTo(xA, yP)
  ctx.stroke()
  triangle(ctx, xA, yW, 'up', 4.2)
  triangle(ctx, xA, yP, 'down', 4.2)
  ctx.restore()
  if (withTag) {
    tagC(ctx, xA - 52, (yW + yP) / 2, `h = ${formatCm(depthCm)}`, {
      bg: 'rgba(232,244,253,0.97)', stroke: '#64B5F6', color: '#0D47A1', fs: 11, h: 21, padX: 8,
    })
  }
}

/* U形管 Δh 浮签（跟着真实液面差不缩放，字号放大） */
function drawCleanDhTag(ctx, tx, diffCm) {
  const mid = CLEAN_TY + CLEAN_K * ZERO_Y
  if (diffCm > 0.05) {
    tagC(ctx, tx + CLEAN_K * 232, mid, `Δh = ${formatCm(diffCm)}`, {
      bg: 'rgba(255,241,240,0.98)', stroke: '#E57373', color: '#B71C1C', fs: 11, h: 21.5, padX: 8,
    })
  } else {
    tagC(ctx, tx + CLEAN_K * 220, mid, '两管相平', {
      bg: 'rgba(232,245,233,0.97)', stroke: '#81C784', color: '#2E7D32', fs: 10.6, h: 20.5, padX: 8,
    })
  }
}

function drawCleanRings(ctx, tx, hl, clock) {
  const sr = (x, y, w, h) => [tx + CLEAN_K * x, CLEAN_TY + CLEAN_K * y, CLEAN_K * w, CLEAN_K * h]
  const rings = [
    sr(BEAKER_X - BEAKER_R - 8, BEAKER_TOP - 6, 2 * BEAKER_R + 16, BEAKER_H + 16),
    sr(BOARD_L - 10, -154, BOARD_W + 20, 350),
    sr(BEAKER_X - 22, 128, 44, 36),
    sr(RULER_X - 6, 79, 24.6, 117),
  ]
  const r = rings[hl]
  if (r) drawRing(ctx, r[0], r[1], r[2], r[3], clock)
}

/* ---------------- clean：步骤 ① 认器材 + 气密性 ---------------- */
const CLEAN_HL_TEXT = [
  '👀 认器材 1/4：烧杯 500 mL（盛液，液深 8.5 cm）',
  '👀 认器材 2/4：微小压强计（U形管装染红的水，不是水银）',
  '👀 认器材 3/4：金属盒探头（Ø3.4 cm 红色橡皮膜 + 软管）',
  '👀 认器材 4/4：直尺（0 刻度在桌面，量深度 h）',
]

function drawStep0Clean(ctx, st, clock) {
  drawLiquidRoom(ctx, 760, 760, CLEAN_TABLE_Y)
  const tx = CLEAN_TX_CENTER
  drawCleanBench(ctx, { liquidId: 'water', depthCm: 3.0, dirId: 'down', clock }, tx)
  drawCleanDepthMark(ctx, tx, 3.0, true)
  drawCleanDhTag(ctx, tx, manometerDiffCm('water', 3.0) ?? 0)
  if (st.hl >= 0 && st.hl <= 3) drawCleanRings(ctx, tx, st.hl, clock)
  drawCleanTop(ctx, '🤔 探头换朝向，U形管液面差会变吗？', '① 认器材 · 查气密性', 'info')
  let bottom = '👀 先认器材：烧杯 · 压强计 · 探头 · 直尺（U形管内是染红的水）'
  if (st.hl >= 0 && st.hl <= 3) bottom = CLEAN_HL_TEXT[st.hl]
  else if (st.done) bottom = '✅ 气密性良好：轻按橡皮膜 → 左管↓右管↑；松手回到相平'
  drawCleanSummary(ctx, bottom)
}

/* ---------------- clean：步骤 ②③ 左侧数据对比卡 ---------------- */
function drawCleanPanelBg(ctx) {
  card(ctx, -314, -88, 212, 270, { r: 12, fill: 'rgba(255,255,255,0.96)', stroke: '#DDE5ED' })
}

function drawPanelDepthClean(ctx, st) {
  const x = -314
  const y = -88
  const w = 212
  drawCleanPanelBg(ctx)
  cleanTxt(ctx, '📊 深度 h 与液面差 Δh', x + 11, y + 17, { fs: 11.1, color: '#263238', align: 'left' })
  cleanTxt(ctx, '水 · 朝下 · 只改深度 h', x + 11, y + 33, { fs: 10.0, weight: 700, color: '#78909C', align: 'left' })
  DEPTH_STAGES.forEach((hcm, i) => {
    const top = y + 44 + i * 59
    const cur = i === st.stage
    const on = i < st.stage || (cur && st.settled)
    const rowX = x + 9
    rr(ctx, rowX, top, w - 18, 52, 8)
    ctx.fillStyle = cur ? 'rgba(255,243,224,0.96)' : on ? 'rgba(232,245,233,0.78)' : 'rgba(244,247,250,0.86)'
    ctx.fill()
    ctx.strokeStyle = cur ? '#FB8C00' : on ? '#A5D6A7' : '#E3EAF2'
    ctx.lineWidth = cur ? 1.5 : 1
    ctx.stroke()
    cleanTxt(ctx, `h = ${hcm.toFixed(1)} cm`, rowX + 11, top + 16, {
      fs: 10.7, weight: 800, color: cur ? '#E65100' : '#37474F', align: 'left', font: MONO,
    })
    // 小进度条：压强与深度成正比
    const frac = i < st.stage ? 1 : cur ? st.barK : 0
    rr(ctx, rowX + 11, top + 34, 68, 5, 2.5)
    ctx.fillStyle = '#EDE7F6'
    ctx.fill()
    if (frac > 0.01) {
      rr(ctx, rowX + 11, top + 34, Math.max(2, 68 * (hcm / 6.0) * frac), 5, 2.5)
      ctx.fillStyle = cur ? '#7E57C2' : '#9575CD'
      ctx.fill()
    }
    const p = pressurePa('water', hcm) ?? 0
    const diff = manometerDiffCm('water', hcm) ?? 0
    cleanTxt(ctx, on ? `Δh = ${formatCm(diff)}` : 'Δh = —', rowX + w - 29, top + 16, {
      fs: 10.2, weight: 800, color: on ? (cur ? C_RED : '#00695C') : '#B0BEC5', align: 'right', font: MONO,
    })
    cleanTxt(ctx, on ? `p = ${formatPa(p)}` : 'p = —', rowX + w - 29, top + 35, {
      fs: 10.1, weight: 800, color: on ? (cur ? '#6A1B9A' : '#455A64') : '#B0BEC5', align: 'right', font: MONO,
    })
  })
  const lastSettled = st.stage === DEPTH_STAGES.length - 1 && st.settled
  rr(ctx, x + 9, y + 219, w - 18, 43, 8)
  ctx.fillStyle = 'rgba(243,229,245,0.78)'
  ctx.fill()
  ctx.strokeStyle = '#E1BEE7'
  ctx.lineWidth = 1
  ctx.stroke()
  if (lastSettled) {
    cleanFitTxt(ctx, 'h 2→6 cm：Δh 2→6 cm', x + w / 2, y + 235, 186, { fs: 10.2, color: '#6A1B9A', align: 'center' })
    cleanFitTxt(ctx, '同种液体，深度越大压强越大', x + w / 2, y + 251, 186, { fs: 10.2, color: '#4A148C', align: 'center' })
  } else {
    cleanFitTxt(ctx, '探头越深 → U形管液面差越大', x + w / 2, y + 235, 186, { fs: 10.1, color: '#6A1B9A', align: 'center' })
    cleanFitTxt(ctx, 'Δh 越大 → 压强越大', x + w / 2, y + 251, 186, { fs: 10.1, color: '#6A1B9A', align: 'center' })
  }
}

function drawPanelDirClean(ctx, st) {
  const x = -314
  const y = -88
  const w = 212
  drawCleanPanelBg(ctx)
  cleanTxt(ctx, '📊 朝向不同，Δh 变吗？', x + 11, y + 17, { fs: 11.1, color: '#263238', align: 'left' })
  cleanTxt(ctx, '水 · h = 4.0 cm · 只改朝向', x + 11, y + 33, { fs: 10.0, weight: 700, color: '#78909C', align: 'left' })
  const arrowOf = { down: '↓', up: '↑', left: '←', right: '→' }
  DIR_STAGES.forEach((id, i) => {
    const top = y + 43 + i * 45
    const cur = i === st.groupIdx
    const on = i < st.groupIdx || (cur && st.settled)
    const rowX = x + 9
    rr(ctx, rowX, top, w - 18, 40, 8)
    ctx.fillStyle = cur ? 'rgba(255,243,224,0.96)' : on ? 'rgba(232,245,233,0.78)' : 'rgba(244,247,250,0.86)'
    ctx.fill()
    ctx.strokeStyle = cur ? '#FB8C00' : on ? '#A5D6A7' : '#E3EAF2'
    ctx.lineWidth = cur ? 1.5 : 1
    ctx.stroke()
    cleanTxt(ctx, `${arrowOf[id]} ${dirOf(id).name}`, rowX + 11, top + 20, {
      fs: 11.4, weight: 800, color: cur ? '#E65100' : '#37474F', align: 'left',
    })
    cleanTxt(ctx, on ? `Δh = ${formatCm(manometerDiffCm('water', 4.0))}` : 'Δh = —', rowX + w - 29, top + 13, {
      fs: 10.2, weight: 800, color: on ? (cur ? C_RED : '#00695C') : '#B0BEC5', align: 'right', font: MONO,
    })
    cleanTxt(ctx, on ? `p = ${formatPa(pressurePa('water', 4.0))}` : 'p = —', rowX + w - 29, top + 29, {
      fs: 10.0, weight: 800, color: on ? (cur ? '#6A1B9A' : '#455A64') : '#B0BEC5', align: 'right', font: MONO,
    })
  })
  const lastSettled = st.groupIdx === DIR_STAGES.length - 1 && st.settled
  rr(ctx, x + 9, y + 222, w - 18, 40, 8)
  ctx.fillStyle = 'rgba(232,245,233,0.8)'
  ctx.fill()
  ctx.strokeStyle = '#A5D6A7'
  ctx.lineWidth = 1
  ctx.stroke()
  if (lastSettled) {
    cleanFitTxt(ctx, '四个朝向 Δh 都 = 4.0 cm', x + w / 2, y + 236, 186, { fs: 10.2, color: '#2E6B23', align: 'center' })
    cleanFitTxt(ctx, '同一深度，各方向压强相等', x + w / 2, y + 251, 186, { fs: 10.2, color: '#1B5E20', align: 'center' })
  } else {
    cleanFitTxt(ctx, '同一深度，只改橡皮膜朝向', x + w / 2, y + 236, 186, { fs: 10.0, color: '#2E6B23', align: 'center' })
    cleanFitTxt(ctx, '看 Δh 是否改变', x + w / 2, y + 251, 186, { fs: 10.1, color: '#2E6B23', align: 'center' })
  }
}

const RHO_DOT = { alcohol: '#8E6FD8', water: '#2F8FE0', saltwater: '#128F8F' }

function drawPanelRhoClean(ctx, st) {
  const x = -314
  const y = -88
  const w = 212
  drawCleanPanelBg(ctx)
  cleanTxt(ctx, '📊 液体密度不同，Δh 呢？', x + 11, y + 17, { fs: 11.1, color: '#263238', align: 'left' })
  cleanTxt(ctx, 'h = 4.0 cm · 朝下 · 只改液体', x + 11, y + 33, { fs: 10.0, weight: 700, color: '#78909C', align: 'left' })
  RHO_STAGES.forEach((id, i) => {
    const top = y + 44 + i * 59
    const cur = i === st.groupIdx
    const on = i < st.groupIdx || (cur && st.settled)
    const rowX = x + 9
    const l = liquidOf(id)
    rr(ctx, rowX, top, w - 18, 52, 8)
    ctx.fillStyle = cur ? 'rgba(255,243,224,0.96)' : on ? 'rgba(232,245,233,0.78)' : 'rgba(244,247,250,0.86)'
    ctx.fill()
    ctx.strokeStyle = cur ? '#FB8C00' : on ? '#A5D6A7' : '#E3EAF2'
    ctx.lineWidth = cur ? 1.5 : 1
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(rowX + 12, top + 16, 3.3, 0, Math.PI * 2)
    ctx.fillStyle = RHO_DOT[id]
    ctx.fill()
    cleanTxt(ctx, l.name, rowX + 21, top + 16, { fs: 11.5, weight: 800, color: cur ? '#E65100' : '#37474F', align: 'left' })
    cleanTxt(ctx, `ρ=${(l.rho / 1000).toFixed(1)}×10³ kg/m³`, rowX + 11, top + 36, {
      fs: 9.8, weight: 700, color: '#607D8B', align: 'left',
    })
    const diff = manometerDiffCm(id, 4.0) ?? 0
    const p = pressurePa(id, 4.0) ?? 0
    cleanTxt(ctx, on ? `Δh = ${formatCm(diff)}` : 'Δh = —', rowX + w - 29, top + 16, {
      fs: 10.2, weight: 800, color: on ? (cur ? C_RED : '#00695C') : '#B0BEC5', align: 'right', font: MONO,
    })
    cleanTxt(ctx, on ? `p = ${formatPa(p)}` : 'p = —', rowX + w - 29, top + 35, {
      fs: 10.0, weight: 800, color: on ? (cur ? '#6A1B9A' : '#455A64') : '#B0BEC5', align: 'right', font: MONO,
    })
  })
  const lastSettled = st.groupIdx === RHO_STAGES.length - 1 && st.settled
  rr(ctx, x + 9, y + 219, w - 18, 43, 8)
  ctx.fillStyle = 'rgba(243,229,245,0.78)'
  ctx.fill()
  ctx.strokeStyle = '#E1BEE7'
  ctx.lineWidth = 1
  ctx.stroke()
  if (lastSettled) {
    cleanFitTxt(ctx, '密度越大，Δh 越大', x + w / 2, y + 235, 186, { fs: 10.3, color: '#6A1B9A', align: 'center' })
    cleanFitTxt(ctx, '同一深度，密度越大压强越大', x + w / 2, y + 251, 186, { fs: 10.1, color: '#4A148C', align: 'center' })
  } else {
    cleanFitTxt(ctx, 'h、朝向不变，只换液体', x + w / 2, y + 235, 186, { fs: 10.1, color: '#6A1B9A', align: 'center' })
    cleanFitTxt(ctx, '比较 Δh 与水的 4.0 cm', x + w / 2, y + 251, 186, { fs: 10.1, color: '#6A1B9A', align: 'center' })
  }
}

function drawStep1Clean(ctx, st, clock) {
  drawLiquidRoom(ctx, 760, 760, CLEAN_TABLE_Y)
  const tx = CLEAN_TX_PANEL
  drawCleanBench(ctx, { liquidId: 'water', depthCm: st.depthCm, dirId: 'down', diffCm: st.diffCm, clock }, tx)
  drawCleanDhTag(ctx, tx, st.diffCm)
  drawCleanDepthMark(ctx, tx, st.depthCm, false)
  drawPanelDepthClean(ctx, st)
  const hNow = DEPTH_STAGES[st.stage]
  let right
  let tone = 'info'
  if (st.settled) {
    right = `第 ${st.stage + 1} 组 h=${formatCm(hNow)} → Δh=${formatCm(st.diffCm)}`
    tone = 'ok'
  } else if (st.local >= 0.2) {
    right = `第 ${st.stage + 1} 组：下放探头到 h=${formatCm(hNow)}…`
    tone = 'warn'
  } else {
    right = `第 ${st.stage + 1} 组：水、朝下 h=${formatCm(hNow)}`
  }
  drawCleanTop(ctx, '② 探究深度 · 水 · 朝下', right, tone)
  let bottom
  if (st.settled) {
    if (st.stage === st.n - 1) {
      bottom = '深度越大，压强越大：h 2→6 cm，Δh 2→6 cm，p 200→600 Pa'
    } else {
      bottom = `第 ${st.stage + 1} 组：h=${formatCm(hNow)} → Δh=${formatCm(st.diffCm)}，p=${formatPa(pressurePa('water', hNow))}`
    }
  } else if (st.local >= 0.2) {
    bottom = `第 ${st.stage + 1} 组：下放探头中… 看 U 形管液面差 Δh 怎么变`
  } else {
    bottom = `第 ${st.stage + 1} 组：水、朝下不变，把探头下放到 h = ${formatCm(hNow)}`
  }
  drawCleanSummary(ctx, bottom)
}

function drawStep2Clean(ctx, st, clock) {
  drawLiquidRoom(ctx, 760, 760, CLEAN_TABLE_Y)
  const tx = CLEAN_TX_PANEL
  drawCleanBench(ctx, { liquidId: st.liquidId, depthCm: st.depthCm, dirId: st.dirId, diffCm: st.diffCm, clock }, tx)
  drawCleanDhTag(ctx, tx, st.diffCm)
  drawCleanDepthMark(ctx, tx, st.depthCm, false)
  if (st.group === 'dir') drawPanelDirClean(ctx, st)
  else drawPanelRhoClean(ctx, st)

  const l = liquidOf(st.liquidId)
  const d = dirOf(st.dirId)
  const p = pressurePa(st.liquidId, st.depthCm) ?? pressurePa(st.liquidId, 4.0)
  let left
  let right
  let tone = 'info'
  if (st.group === 'dir') {
    left = '③ 探究方向 · 水 · h=4.0 cm'
    if (st.settled) {
      right = `第 ${st.groupIdx + 1} 组 ${d.name} → Δh=${formatCm(st.diffCm)}`
      tone = 'ok'
    } else if (st.local < 0.1) {
      right = `水 h=4.0 cm · 橡皮膜${d.name}`
    } else {
      right = `把橡皮膜转向「${d.name}」…`
      tone = 'warn'
    }
  } else {
    left = `③ 探究密度 · ${l.name} · h=4.0 cm`
    if (st.settled) {
      right = `第 ${st.groupIdx + 1} 组 ${l.name} → Δh=${formatCm(st.diffCm)}`
      tone = 'ok'
    } else if (st.lifting) {
      right = '换液体：先提出探头…'
      tone = 'warn'
    } else if (st.local < 0.4) {
      right = `倒入${l.name}，准备浸入 4.0 cm`
    } else {
      right = `下放${l.name} 到 h=4.0 cm…`
      tone = 'warn'
    }
  }
  drawCleanTop(ctx, left, right, tone)

  let bottom
  if (st.group === 'dir') {
    if (st.settled) {
      if (st.groupIdx === DIR_STAGES.length - 1) {
        bottom = '四个朝向 Δh 都是 4.0 cm → 同一深度，各方向压强相等'
      } else {
        bottom = `第 ${st.groupIdx + 1} 组：水·h=4.0 cm·${d.name} → Δh=4.0 cm（与朝下相同）`
      }
    } else {
      bottom = `水、h=4.0 cm 不变，只把橡皮膜转向「${d.name}」，看 Δh 变不变`
    }
  } else if (st.settled) {
    if (st.groupIdx === RHO_STAGES.length - 1) {
      bottom = '密度越大，压强越大：Δh 3.2→4.4 cm（p 320→440 Pa）'
    } else {
      bottom = `${l.name}：h=4.0 cm → Δh=${formatCm(st.diffCm)}，p=${formatPa(p)}`
    }
  } else if (st.lifting || st.depthCm <= 0) {
    bottom = `换液体：先提出探头 → 倒入${l.name} → 再浸入 4.0 cm`
  } else {
    bottom = `${l.name}：把探头下放到 4.0 cm，看 Δh 是多少`
  }
  drawCleanSummary(ctx, bottom)
}

/* ---------------- clean：步骤 ④ 易错辨析（2 张大卡 + 1 张金句卡） ---------------- */
function drawStep3Clean(ctx) {
  drawLiquidRoom(ctx, 760, 760, CLEAN_TABLE_Y)
  drawCleanTop(ctx, '④ 易错辨析：U形管压强计', '转换法 · 不是连通器', 'info')

  /* A：不是连通器 */
  card(ctx, -314, -88, 306, 154, { r: 12, fill: 'rgba(255,235,238,0.80)', stroke: '#EF9A9A' })
  cleanTxt(ctx, '✗ U形管压强计是连通器？不是！', -300, -70, { fs: 11.3, color: '#B71C1C', align: 'left' })
  cleanFitTxt(ctx, '左管经软管连探头（密闭），只有右管开口', -300, -51, 280, { fs: 10.4, weight: 700, color: '#37474F', align: 'left', minFs: 10.0 })
  cleanFitTxt(ctx, '连通器要「上端都开口、底部连通」→ 不符合', -300, -34, 280, { fs: 10.3, weight: 700, color: '#37474F', align: 'left', minFs: 10.0 })
  // 迷你压强计（左管有橡胶塞，右管开口）
  ctx.save()
  rr(ctx, -302, -24, 56, 78, 5)
  ctx.fillStyle = '#FFFCF0'
  ctx.fill()
  ctx.strokeStyle = '#C2AE86'
  ctx.lineWidth = 1
  ctx.stroke()
  drawMiniU(ctx, -274, 30, 10, -9, 15, 3, 2.8, 1.85)
  rr(ctx, -288, -18, 7.4, 10.5, 2)
  ctx.fillStyle = '#5D4037'
  ctx.fill()
  ctx.strokeStyle = '#C0703F'
  ctx.lineWidth = 2.8
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(-284.3, -18)
  ctx.quadraticCurveTo(-278, -34, -252, -29)
  ctx.stroke()
  ctx.restore()
  cleanTxt(ctx, '左管：连探头（密闭）', -236, -8, { fs: 10.5, color: '#B71C1C', align: 'left' })
  cleanTxt(ctx, '右管：开口通大气', -236, 8, { fs: 10.4, color: '#1565C0', align: 'left' })
  cleanTxt(ctx, '上端不全开口 →', -236, 26, { fs: 10.2, weight: 700, color: '#455A64', align: 'left' })
  cleanTxt(ctx, '不是连通器 ✗', -236, 43, { fs: 10.8, color: '#B71C1C', align: 'left' })

  /* B：转换法 */
  card(ctx, 2, -88, 312, 154, { r: 12, fill: 'rgba(241,248,233,0.82)', stroke: '#A5D6A7' })
  cleanTxt(ctx, '✓ 转换法：Δh 越大，压强越大', 16, -70, { fs: 11.3, color: '#2E6B23', align: 'left' })
  cleanFitTxt(ctx, '橡皮膜受压 → 密闭空气被压 → 左管↓、右管↑', 16, -51, 286, { fs: 10.4, weight: 700, color: '#37474F', align: 'left', minFs: 10.0 })
  cleanFitTxt(ctx, '同一支压强计：Δh 越大 → 压强越大', 16, -34, 286, { fs: 10.3, weight: 700, color: '#37474F', align: 'left', minFs: 10.0 })
  // 迷你探头（橡皮膜朝下，受向上压强）
  ctx.save()
  const py0 = 2
  const pgrad = ctx.createLinearGradient(0, py0 - 2, 0, py0 + 15)
  pgrad.addColorStop(0, '#F4F7F9')
  pgrad.addColorStop(1, '#8B9AA5')
  rr(ctx, 22, py0, 42, 15, 2.6)
  ctx.fillStyle = pgrad
  ctx.fill()
  ctx.strokeStyle = '#6E828E'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(22, py0 + 15)
  ctx.quadraticCurveTo(43, py0 + 10.6, 64, py0 + 15)
  ctx.quadraticCurveTo(43, py0 + 17.4, 22, py0 + 15)
  ctx.closePath()
  ctx.fillStyle = '#E53935'
  ctx.fill()
  ctx.strokeStyle = '#8E1B1B'
  ctx.lineWidth = 0.9
  ctx.stroke()
  // 向上压力箭头
  ctx.strokeStyle = '#C62828'
  ctx.fillStyle = '#C62828'
  ctx.lineWidth = 2.3
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(43, py0 + 42)
  ctx.lineTo(43, py0 + 24)
  ctx.stroke()
  triangle(ctx, 43, py0 + 20, 'up', 5.2)
  cleanTxt(ctx, '受压', 43, py0 + 52, { fs: 9.8, color: '#C62828', align: 'center' })
  // 软管 → U 形管左管
  ctx.strokeStyle = '#C0703F'
  ctx.lineWidth = 2.7
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(43, py0)
  ctx.quadraticCurveTo(81, -22, 121, -18)
  ctx.stroke()
  // 迷你 U 形管
  rr(ctx, 102, -24, 56, 78, 5)
  ctx.fillStyle = '#FFFCF0'
  ctx.fill()
  ctx.strokeStyle = '#C2AE86'
  ctx.lineWidth = 1
  ctx.stroke()
  rr(ctx, 117.4, -19, 7.2, 10.2, 2)
  ctx.fillStyle = '#5D4037'
  ctx.fill()
  drawMiniU(ctx, 130, 32, 9, -10, 17, 2, 2.7, 1.8)
  // Δh 标注
  ctx.strokeStyle = '#C62828'
  ctx.fillStyle = '#C62828'
  ctx.lineWidth = 1.05
  ctx.setLineDash([2.2, 1.8])
  ctx.beginPath()
  ctx.moveTo(139, 2)
  ctx.lineTo(165, 2)
  ctx.moveTo(121, 17)
  ctx.lineTo(165, 17)
  ctx.stroke()
  ctx.setLineDash([])
  ctx.beginPath()
  ctx.moveTo(161, 7)
  ctx.lineTo(161, 12)
  ctx.stroke()
  triangle(ctx, 161, 2, 'up', 3)
  triangle(ctx, 161, 17, 'down', 3)
  ctx.restore()
  cleanTxt(ctx, 'Δh', 167, -5, { fs: 9.8, color: '#C62828', align: 'center' })
  cleanTxt(ctx, '橡皮膜受压', 184, -5, { fs: 10.0, weight: 700, color: '#37474F', align: 'left' })
  cleanTxt(ctx, '→ 空气被压', 184, 11, { fs: 10.0, weight: 700, color: '#37474F', align: 'left' })
  cleanTxt(ctx, '→ 左管↓ 右管↑', 184, 27, { fs: 10.0, color: '#B71C1C', align: 'left' })
  cleanTxt(ctx, '→ 出现 Δh', 184, 43, { fs: 10.0, color: '#2E6B23', align: 'left' })

  /* C：三个易错点 + 结论金句 */
  card(ctx, -314, 74, 628, 120, { r: 12, fill: 'rgba(255,255,255,0.96)', stroke: '#DDE5ED' })
  cleanTxt(ctx, '🔍 还有三个容易弄错的地方', -300, 90, { fs: 11.3, color: '#263238', align: 'left' })
  cleanFitTxt(ctx, '✓ 与容器粗细、形状无关：同深度同种液体，p = ρgh 只由 h、ρ 决定', -300, 110, 602, {
    fs: 10.4, weight: 700, color: '#2E6B23', align: 'left', minFs: 9.9,
  })
  cleanFitTxt(ctx, '✓ 与质量、体积无关；✗ 换更细 U 形管 Δh 变大？（Δh = p/ρ水g，与管径无关）', -300, 129, 602, {
    fs: 10.3, weight: 700, color: '#37474F', align: 'left', minFs: 9.9,
  })
  rr(ctx, -302, 142, 604, 44, 9)
  ctx.fillStyle = '#FFF8E1'
  ctx.fill()
  ctx.strokeStyle = '#FFE082'
  ctx.lineWidth = 1
  ctx.stroke()
  cleanFitTxt(ctx, '📌 同种液体：深度越大，压强越大；同深度：密度越大，压强越大', 0, 155, 582, {
    fs: 10.7, color: '#8A5A00', align: 'center', minFs: 10.0,
  })
  cleanFitTxt(ctx, '同一深度，液体向各个方向的压强相等（p = ρgh）', 0, 173, 582, {
    fs: 10.6, color: '#8A5A00', align: 'center', minFs: 10.0,
  })

  drawCleanSummary(ctx, '转换法：同一支压强计 Δh 越大压强越大；p 只与深度、密度有关')
}

function drawScene(ctx, st, step, clock, clean) {
  if (clean) {
    if (step === 0) drawStep0Clean(ctx, st, clock)
    else if (step === 1) drawStep1Clean(ctx, st, clock)
    else if (step === 2) drawStep2Clean(ctx, st, clock)
    else drawStep3Clean(ctx)
    return
  }
  if (step === 0) drawStep0(ctx, st, clock)
  else if (step === 1) drawStep1(ctx, st, clock)
  else if (step === 2) drawStep2(ctx, st, clock)
  else drawStep3(ctx)
}

/* ================================================================== */
export default function LiquidPressureScene() {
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
      const k = cleanRef.current
        ? width / CLEAN_VIEW_W
        : (Math.min(width / DESIGN_W, height / DESIGN_H) || 1)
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
      if (cleanRef.current) {
        ctx.translate(R.W / 2, -CLEAN_TOP)
        drawScene(ctx, st, s.step, now / 1000, true)
      } else {
        ctx.translate(R.W / 2, R.H / 2)
        drawScene(ctx, st, s.step, now / 1000, false)
      }
      ctx.restore()

      if (s.run && st.done && !s.dinged) {
        s.dinged = true
        ding(1)
      }
      const key = `${s.step}|${st.done ? 1 : 0}|${st.hl != null ? st.hl : ''}|${st.stage != null ? st.stage : ''}|${st.settled ? 1 : 0}|${st.group || ''}|${Math.floor(s.t * 8)}`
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
    '▶ 演示：认器材 + 看液面差标注',
    '▶ 演示：水，深度 2.0 → 6.0 cm 看 Δh',
    '▶ 演示：4 个朝向 + 3 种液体对比',
    '▶ 演示：易错辨析与结论金句',
  ]
  const PRIMARY_RUN = [
    '正在演示：逐项点亮器材…',
    '正在演示：h = 2.0 → 4.0 → 6.0 cm…',
    '正在演示：朝向不变 Δh；密度大 Δh 大…',
    '正在演示：易错点与结论…',
  ]
  const primaryLabel = !s.run ? PRIMARY_IDLE[step] : done ? '↺ 再演示一次' : PRIMARY_RUN[step]
  const CLEAN_IDLE = [
    '▶ 演示：认器材 + 查气密性',
    '▶ 演示：h 2.0 → 6.0 cm 看 Δh',
    '▶ 演示：4 个朝向 + 3 种液体',
    '▶ 演示：易错辨析与结论金句',
  ]
  const CLEAN_RUN = [
    '正在演示：逐项认器材…',
    '正在演示：下放探头 2 → 6 cm…',
    '正在演示：换朝向 / 换液体…',
    '正在演示：易错点与结论…',
  ]
  const cleanPrimaryLabel = !s.run ? CLEAN_IDLE[step] : done ? '↺ 再演示一次' : CLEAN_RUN[step]

  const liveItemsLegacy = step === 0
    ? [
      ['压强计内液体', '染红的水', C_BLUE],
      ['探头', 'Ø3.4 cm · 最深 6.0 cm', C_ORANGE],
      ['烧杯液深', '8.5 cm', C_TEAL],
    ]
    : step === 1
      ? [
        ['深度 h', formatCm(st.depthCm ?? 0), C_BLUE],
        ['液面差 Δh', st.settled ? formatCm(manometerDiffCm('water', DEPTH_STAGES[st.stage])) : '—', C_RED],
        ['压强 p', st.settled ? formatPa(pressurePa('water', DEPTH_STAGES[st.stage])) : '—', C_GREEN],
      ]
      : step === 2
        ? [
          ['液体', liquidOf(st.liquidId).name, C_BLUE],
          ['深度 h', '4.0 cm', C_ORANGE],
          ['Δh · p', st.settled ? `${formatCm(st.diffCm)} · ${formatPa(pressurePa(st.liquidId, 4.0))}` : '—', C_RED],
        ]
        : [
          ['压强计内液体', '染红的水', C_BLUE],
          ['Δh → 压强', '转换法', C_TEAL],
          ['p = ρgh', '只与 ρ、h 有关', C_GREEN],
        ]

  const lCur = step === 2 ? liquidOf(st.liquidId) : null
  const liveItemsClean = step === 0
    ? [
      ['压强计内液体', '染红的水', C_BLUE],
      ['探头', 'Ø3.4 cm', C_ORANGE],
      ['烧杯液深', '8.5 cm', C_TEAL],
      ['直尺', '0 刻度在桌面', C_BLUE],
    ]
    : step === 1
      ? [
        ['深度 h', formatCm(st.depthCm ?? 0), C_BLUE],
        ['液面差 Δh', st.settled ? formatCm(manometerDiffCm('water', DEPTH_STAGES[st.stage])) : '—', C_RED],
        ['压强 p', st.settled ? formatPa(pressurePa('water', DEPTH_STAGES[st.stage])) : '—', C_GREEN],
        ['液体·朝向', '水·朝下', C_ORANGE],
      ]
      : step === 2
        ? [
          ['液体', lCur ? lCur.name : '—', C_BLUE],
          ['密度 ρ', lCur ? `${(lCur.rho / 1000).toFixed(1)}×10³ kg/m³` : '—', C_TEAL],
          ['深度 h', '4.0 cm', C_ORANGE],
          ['Δh · p', st.settled ? `${formatCm(st.diffCm)} · ${formatPa(pressurePa(st.liquidId, 4.0))}` : '—', C_RED],
        ]
        : [
          ['压强计内液体', '染红的水', C_BLUE],
          ['Δh → 压强', '转换法', C_TEAL],
          ['压强公式', 'p = ρgh', C_GREEN],
          ['决定因素', 'ρ、h', C_ORANGE],
        ]
  const liveItems = cleanLandscape ? liveItemsClean : liveItemsLegacy

  const footNote = '口径：g 取 10 N/kg · U形管内装染红的水（ρ = 1.0×10³ kg/m³，不是水银）· 水 1.0×10³ / 盐水 1.1×10³ / 酒精 0.8×10³ kg/m³ · p = ρgh（h 用 m）· Δh = p/(ρ水·g) = (ρ液/ρ水)·h · 忽略空气压缩与橡皮膜弹力'
  const title = '探究液体内部压强'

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
        <NbLiquidPressureLab key={labKey} />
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
                <div style={styles.panelTitle}>{cleanLandscape ? '💧 探究液体压强' : '🧪 探究液体内部压强'}</div>
                {!cleanLandscape && <div style={styles.panelSub}>U形管压强计 + 烧杯 + 直尺 · 转换法 · 控制变量法</div>}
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
              {liveItems.map(([k, v, color]) => (
                <div key={k} style={styles.liveItem}>
                  <span>{k}</span>
                  <b style={{ color, fontWeight: 800, fontSize: cleanLandscape ? 10.6 : compact ? 10 : 11.5, whiteSpace: cleanLandscape ? 'nowrap' : undefined }}>{v}</b>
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
  liveCardCompact: { gridTemplateColumns: '1fr 1fr', gap: 4, padding: '7px 7px' },
  liveCardClean4: { gridTemplateColumns: '1fr 1fr' },
  liveItem: { display: 'flex', flexDirection: 'column', gap: 2, fontSize: 10, color: '#78909C', minWidth: 0 },
  primaryCompact: { padding: '8px 6px', fontSize: 11.5, lineHeight: 1.35, boxSizing: 'border-box' },
  railBtn: { border: '1px solid #CFD8DC', background: 'rgba(255,255,255,0.92)', color: '#546E7A', borderRadius: 999, padding: '5px 10px', fontSize: 11, cursor: 'pointer', whiteSpace: 'nowrap', boxShadow: '0 1px 4px rgba(38,50,56,0.08)' },
  railOn: { border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', fontWeight: 700 },
  railGo: { border: '1px solid #FB8C00', background: 'rgba(255,243,224,0.95)', color: '#E65100', fontWeight: 700 },
  primary: { width: '100%', border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 8, padding: '10px 8px', fontSize: 13, fontWeight: 700, cursor: 'pointer' },
  busy: { opacity: 0.62, cursor: 'default' },
  footNote: { marginTop: 6, fontSize: 10, color: '#90A4AE', textAlign: 'center' },
}