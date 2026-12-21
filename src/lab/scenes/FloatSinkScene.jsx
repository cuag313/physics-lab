/**
 * FloatSinkScene.jsx — 物体的浮沉条件（力学第 10 项 · 九年级）
 *
 * 【样板结构】SceneShell 双 Tab：
 *   Tab1「📊 实验演示」：四步演示（① 盐水浮鸡蛋 → ② 上浮→漂浮 → ③ 密度判据 7 组 → ④ 易错辨析）
 *     · 对标抖音同知识点实验视频（盐水浮鸡蛋）：先出钩子问题 → 演示 → 读数 → 结论；步骤条 chips 在画布顶部
 *     · 右侧栏六栏 RichText（**加粗** 关键数字/结论）：实验目的 / 原理 / 器材 / 操作步骤 / 注意事项 / 实验结论
 *   Tab2「🔧 自己动手」：NbFloatSinkLab（写实实验台：4 件装配 + 6 物块 × 3 液体 + 盐水调密度 + 记录 + 结论闸门）
 * 口径全部来自 floatSinkModel.js；画法来自 floatSinkRig.js（与 Tab2 共用，1:1 同一机位）。
 */
import React, { useEffect, useRef, useState } from 'react'
import SceneShell from '../ui/SceneShell'
import RichText from '../ui/RichText'
import NbFloatSinkLab from './NbFloatSinkLab'
import {
  objectState, formatN, formatRho,
} from './floatSinkModel'
import {
  FS_BEAKER, fsObjGeom, fsLiquidY, fsFloatBottomY, fsSuspendBottomY, fsFloorBottomY, drawFloatSinkScene,
} from './floatSinkRig'
import { card, txt, rr } from './densityRig'

const DESIGN_W = 720
const DESIGN_H = 480
const MONO = 'Consolas, "Courier New", monospace'
const C_RED = '#C62828'
const C_BLUE = '#1565C0'
const C_TEAL = '#00695C'
const C_ORANGE = '#E65100'
const C_GREEN = '#2E7D32'
const C_PURPLE = '#6A1B9A'

const PHASE_COLOR = { float: C_GREEN, suspend: C_PURPLE, sink: C_ORANGE }
const PHASE_SHORT = { float: '漂浮', suspend: '悬浮', sink: '下沉' }

/* 步骤③ 密度判据 7 组对照 */
const S2 = [
  { objId: 'wood', liqId: 'water', rhoLiq: 1000 },
  { objId: 'wax', liqId: 'water', rhoLiq: 1000 },
  { objId: 'ball', liqId: 'water', rhoLiq: 1000 },
  { objId: 'egg', liqId: 'water', rhoLiq: 1000 },
  { objId: 'egg', liqId: 'brine', rhoLiq: 1100 },
  { objId: 'wax', liqId: 'alcohol', rhoLiq: 800 },
  { objId: 'iron', liqId: 'water', rhoLiq: 1000 },
]
const STEP2_SD = 1.9
const DUR = [5.8, 6.4, STEP2_SD * S2.length + 0.4, 5.8]

/* ---------------- 音效（失败静默） ---------------- */
let audioCtx = null
function ensureAudio() {
  try {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext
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

/* ---------------- 侧栏文案（RichText：**加粗**，简练、关键数字醒目） ---------------- */
const LESSON = {
  purpose: '探究物体的**浮沉条件**：浸在液体中的物体，什么时候**上浮、悬浮、下沉**？',
  principle: '**受力比较**：浸没时 F浮 = ρ液·g·V物。**F浮 > G物 → 上浮；F浮 = G物 → 悬浮；F浮 < G物 → 下沉**。\n**密度判据**（实心均匀物体）：**ρ物 < ρ液 → 漂浮；ρ物 = ρ液 → 悬浮；ρ物 > ρ液 → 下沉**。\n**漂浮**是上浮的最终状态：**F浮 = G物**，V排 < V物（部分浸入）。',
  apparatus: '**1000 mL 烧杯**、清水、**食盐**、**玻璃棒**、**鸡蛋**；木块、蜡块、悬浮球、铁块、铁皮船（空心）。',
}

const STEPS = [
  { short: '① 盐水浮鸡蛋', name: '盐水浮鸡蛋' },
  { short: '② 上浮→漂浮', name: '上浮→漂浮' },
  { short: '③ 密度判据', name: '密度判据' },
  { short: '④ 易错辨析', name: '易错辨析' },
]

const TOP_TITLE = [
  '① 盐水浮鸡蛋：清水沉底的鸡蛋，为什么浮起来了？',
  '② 上浮→漂浮：F浮 和 G物 怎么变？',
  '③ 密度判据：ρ物 与 ρ液 决定浮沉',
  '④ 易错辨析：三个常见的错误说法',
]
const RIGHT_TIP = ['九年级 · 物体的浮沉条件', '木块 ρ = 0.6 g/cm³ · V = 100 cm³', '7 组对照：只改 ρ物 或 ρ液', '漂浮 F浮 = G物 · 下沉也受浮力']

const STEP_GUIDE = [
  [
    '把鸡蛋放入**清水**：鸡蛋**沉底**（ρ蛋 1.05 > ρ水 1.00）。',
    '向水中**加盐并用玻璃棒搅拌**：盐水密度逐渐增大到 ρ盐水 = **1.10 g/cm³**。',
    '盐水密度超过鸡蛋密度后，鸡蛋**上浮**并最终**漂浮**：F浮 = G蛋 = **0.42 N**。',
  ],
  [
    '木块（ρ = 0.6 g/cm³）浸没水中：F浮 = **1.00 N** > G物 = **0.60 N** → **上浮**。',
    '露出水面后 V排 变小 → F浮 变小；直到 **F浮 = G物 = 0.60 N**，**漂浮**。',
    '此时浸入 **60%**、露出 **40%**：V排 = 60 cm³，F浮 = ρ水·g·V排 = 0.60 N。',
  ],
  [
    'ρ物 **<** ρ液 → **漂浮**（木块 0.6 < 水 1.0，浸入 60%；蜡块 0.9 < 1.0，浸入 90%）。',
    'ρ物 **=** ρ液 → **悬浮**（悬浮球 1.0 = 水 1.0，全部浸没，V排 = V物）。',
    'ρ物 **>** ρ液 → **下沉沉底**（鸡蛋 1.05 > 水 1.00；蜡块 0.9 > 酒精 0.8；铁块 7.9 > 水 1.0）。',
  ],
  [
    '误区 A：漂浮的物体 **F浮 = G物**，不是 F浮 > G物。',
    '误区 B：下沉的物体**仍受浮力**：铁块浸没水中 F浮 = **0.10 N**，只是 F浮 < G物。',
    '误区 C：实心铁块沉底，但**空心铁皮船**平均密度 0.5 g/cm³ < 水 → **漂浮**。',
  ],
]

const STEP_NOTES = [
  [
    '加盐后要**搅拌溶解**，等盐水均匀、鸡蛋稳定后再读数。',
    'ρ盐水 = **1.05 g/cm³** 时鸡蛋**悬浮**，这是“浮”与“沉”的**分界点**。',
  ],
  [
    '上浮过程中（未露出液面）V排 不变、F浮 不变，是 **F浮 > G物** 的合力让木块向上运动。',
    '漂浮后**露出液面**，V排 减小、F浮 减小，最终 **F浮 = G物**，露出约 40%。',
  ],
  [
    '比较密度前先判断物体是**实心**还是**空心**：空心物体用**平均密度**（总质量 ÷ 总体积）。',
    'ρ液 指物体**浸入的那部分液体**的密度，跟容器里液体多少无关。',
  ],
  [
    '漂浮和悬浮都满足 **F浮 = G物**；区别是漂浮时 **V排 < V物**，悬浮时 **V排 = V物**。',
    '下沉到杯底后：**F浮 + N = G物**，N 是杯底的支持力（铁块 N = 0.69 N）。',
  ],
]

const CONCLUSION = [
  '鸡蛋在清水中下沉、在浓盐水中漂浮：**ρ物 < ρ液** 时上浮，最终漂浮，**F浮 = G物**。\n分界点 ρ盐水 = ρ蛋 = **1.05 g/cm³**：鸡蛋**悬浮**。',
  '浸没时 **F浮 > G物 → 上浮**；露出后 V排 变小、F浮 变小，直到 **F浮 = G物 → 漂浮**。\n木块漂浮水中：浸入 **60%**、露出 **40%**，F浮 = G物 = **0.60 N**。',
  '**ρ物 < ρ液 → 漂浮；ρ物 = ρ液 → 悬浮；ρ物 > ρ液 → 下沉。**\n漂浮、悬浮：**F浮 = G物**；下沉沉底：**F浮 < G物**（F浮 + N = G物）。',
  '**漂浮 F浮 = G物**（V排 < V物）；**下沉也受浮力**（F浮 < G物）；判断浮沉看**密度 / 平均密度**，空心铁船也能漂浮。',
]

const HANDS_ON = {
  goal: '在写实实验台上自己动手探究物体的浮沉条件：选物块（木块/蜡块/悬浮球/鸡蛋/铁块/铁皮船）和液体（水/酒精/盐水），投放后观察受力箭头与浮沉，记录读数；盐水可用「加水/加盐」把 ρ 调到 1.00–1.20 g/cm³，物块已投放时调密度会跟着浮沉（盐水浮鸡蛋）。至少记录 3 组（漂浮、悬浮、下沉各 ≥1 组）再得出结论',
  apparatus: [
    '1000 mL 玻璃烧杯（外径 Ø10.5 cm × 高 14.5 cm，白瓷刻度 100–900 mL，垫木台放置）',
    '液体：水（1.0 g/cm³）、酒精（0.8 g/cm³）、盐水（1.00–1.20 g/cm³ 可调，步长 0.05，默认 1.10）',
    '物块托盘 6 件：木块 ρ 0.6（100 cm³）、蜡块 0.9（80 cm³）、悬浮球 1.0（50 cm³）、鸡蛋 1.05（40 cm³）、实心铁块 7.9（10 cm³）、铁皮船平均密度 0.5（200 cm³）',
    '玻璃棒（加盐/加水时搅拌）+ 记录表与结论区（画布 4 张读数卡：G物 / F浮 / 状态 / 支持力 N）',
  ],
  steps: [
    '按顺序逐件装配 4 件器材：烧杯 → 液体 → 物块 → 玻璃棒（点器材卡或「▶ 装 下一件」）',
    '选条件：物块（6 种）与液体（水/酒精/盐水）；选盐水时可拖滑块或点「＋水 / 加盐＋」调 ρ盐水（步长 0.05），一次只改一个量',
    '点「▶ 投放物块」：物块从托盘移到杯口上方落入液体，上浮 / 悬浮 / 下沉后停稳，读数卡与受力箭头同步出现',
    '点「✓ 记录」存下这一组（同条件不重复记）；做「盐水浮鸡蛋」：选鸡蛋 + 盐水，投放后把 ρ盐水 从 1.00 逐步加到 1.20（1.00 → 1.05 → 1.10 …），看它沉底 → 悬浮（1.05）→ 漂浮',
    '集齐 漂浮、悬浮、下沉 各 ≥1 组后点「✓ 得出结论」',
  ],
  note: '口径（g = 10 N/kg）：漂浮、悬浮时 F浮 = G物；下沉沉底时 F浮 < G物，杯底支持力 N = G物 − F浮。改物块或换液体后物块回到托盘，需重新投放；只调盐水密度时物块留在液体里，玻璃棒搅拌并随密度变化上浮/下沉。器材先对照 NB「盐水浮鸡蛋」实验页（鸡蛋、装有水的烧杯、装有浓盐水的烧杯），画法按实物尺寸折算（PPC = 6.0 px/cm），与 Tab1 同一机位。',
}

/* ---------------- 辅助 ---------------- */
function clamp(v, a = 0, b = 1) { return Math.max(a, Math.min(b, v)) }
function easeInOut(p) { return p < 0.5 ? 2 * p * p : 1 - 2 * (1 - p) * (1 - p) }
function lerp(a, b, p) { return a + (b - a) * p }
function fillBg(ctx, color = '#F4F7FA') { ctx.fillStyle = color; ctx.fillRect(-360, -240, 720, 480) }

/* 平衡位置（物块底面 y），口径来自 floatSinkModel.objectState */
function eqOf(objId, rhoL) {
  const st = objectState(objId, rhoL)
  let bottom
  if (st.phase === 'sink') bottom = fsFloorBottomY()
  else if (st.phase === 'suspend') bottom = fsSuspendBottomY(objId, st.displacedCm3)
  else bottom = fsFloatBottomY(objId, st.submergedFrac, st.displacedCm3)
  return { st, g: fsObjGeom(objId), bottom }
}

/* ================================================================== */
/* 各步视图（画布与侧栏实时读数共用同一份派生）                          */
/* ================================================================== */
/* 物块底面在 bottom 时排开的液体体积（与液面上升联立迭代，收敛很快） */
function dispAtBottom(bottom, V, H) {
  let d = V
  for (let i = 0; i < 10; i++) {
    const wy = fsLiquidY(d)
    const frac = clamp((bottom - wy) / H)
    d = V * frac
  }
  return d
}

/* ① 盐水浮鸡蛋：0–0.9 s 落入清水沉底；1.9–4.1 s 加盐搅拌 ρ 1.00→1.10；ρ>1.05 后上浮漂浮 */
function eggView(t) {
  const g = fsObjGeom('egg')
  const floor = fsFloorBottomY()
  const wy0 = fsLiquidY(0)
  const hover = wy0 - 16
  const kd = easeInOut(clamp(t / 0.9))
  const rhoRaw = lerp(1000, 1100, easeInOut(clamp((t - 1.9) / 2.2)))
  const rhoLiq = Math.round(rhoRaw / 10) * 10
  const tCross = 3.0 // ease = 0.5 → ρ = 1050
  const r = easeInOut(clamp((t - tCross) / 1.4))
  const eqCur = eqOf('egg', rhoLiq)
  const floatEq = eqCur.st.phase === 'float' ? eqCur : eqOf('egg', 1051)
  const bottomSink = lerp(hover, floor, kd)
  const bottom = r > 0 ? lerp(floor, floatEq.bottom, r) : bottomSink
  const dispSink = dispAtBottom(bottomSink, 40, g.h)
  const disp = r > 0 ? lerp(40, floatEq.st.displacedCm3, r) : dispSink
  const rhoEff = r > 0 ? rhoLiq : Math.max(1000, rhoLiq)
  const fBuoy = rhoEff * disp * 1e-5 // ρ(kg/m³)·g=10·V(m³) = ρ·V(cm³)·1e-5
  const G = 0.42
  const N = r > 0 ? 0 : Math.max(0, G - fBuoy)
  const settled = t > 1.0
  const showArrows = settled && (r <= 0 || t > tCross + 0.5)
  const phase = r >= 1 ? 'float' : rhoLiq <= 1050 ? (r > 0 ? 'suspend' : 'sink') : 'float'
  return {
    rhoLiq, bottom, disp, fBuoy, G, N, r, kd, showArrows, phase,
    stir: t > 1.9 && t < 4.7 ? clamp((t - 1.9) / 2.8) : 0,
    pourK: clamp((t - 1.9) / 0.35) * (1 - clamp((t - 2.5) / 0.3)),
    liqId: t < 1.95 ? 'water' : 'brine',
    liqName: t < 1.95 ? '清水' : '盐水',
    eggCx: lerp(-92, FS_BEAKER.cx, easeInOut(clamp(t / 0.45))),
    tCross,
  }
}

/* ② 木块：0–0.5 s 托盘→杯口上方；0.5–1.1 s 压入水中浸没；1.1–2.2 s 浸没停留；2.2–3.6 s 松手上浮；3.6 s 后漂浮 */
const WOOD = { G: 0.60, V: 100, H: fsObjGeom('wood').h, W: fsObjGeom('wood').w }
function woodView(t) {
  const wy0 = fsLiquidY(0)
  const hover = wy0 - 16
  const floatBottom = fsFloatBottomY('wood', 0.6, 60)
  const subWy = fsLiquidY(WOOD.V)
  const subBottom = subWy + WOOD.H // 全部压入：顶面与液面齐平
  let cx = FS_BEAKER.cx
  let bottom
  if (t < 0.5) {
    const e = easeInOut(t / 0.5)
    cx = lerp(-70, FS_BEAKER.cx, e)
    bottom = lerp(196, hover, e)
  } else if (t < 1.1) {
    bottom = lerp(hover, subBottom, easeInOut((t - 0.5) / 0.6))
  } else if (t < 2.2) {
    bottom = subBottom
  } else {
    const e = easeInOut(clamp((t - 2.2) / 1.4))
    bottom = lerp(subBottom, floatBottom, e)
  }
  const disp = dispAtBottom(bottom, WOOD.V, WOOD.H)
  const fBuoy = disp * 0.01 // 1000 kg/m³ · g=10 · V(cm³) → 0.01 N/cm³
  const frac = clamp(disp / WOOD.V)
  const showArrows = t > 0.95
  const phaseTxt = t < 1.1 ? '压入水中' : t < 2.2 ? '浸没：F浮 1.00 N > G物 0.60 N' : t < 3.6 ? '上浮：露出越多，F浮 越小' : '漂浮：F浮 = G物 = 0.60 N'
  return { cx, bottom, disp, fBuoy, frac, showArrows, phaseTxt, released: t >= 2.2, settled: t >= 3.6 }
}

/* ③ 密度判据：第 idx 组物块投放动画（0.15–0.95 s 落到平衡位置） */
function rowView(idx, local) {
  const row = S2[Math.max(0, Math.min(S2.length - 1, idx))]
  const { st, g, bottom: eqBottom } = eqOf(row.objId, row.rhoLiq)
  const wy0 = fsLiquidY(0)
  const wyF = fsLiquidY(st.displacedCm3)
  const hover = wy0 - 16
  const k = easeInOut(clamp((local - 0.15) / 0.8))
  let bottom
  if (st.phase === 'sink') bottom = lerp(hover, eqBottom, k)
  else if (st.phase === 'suspend') bottom = lerp(hover, eqBottom, k)
  else {
    // 漂浮：先落到液面以下（浸没）再回浮到平衡位置
    const k1 = easeInOut(clamp((local - 0.15) / 0.5))
    const k2 = easeInOut(clamp((local - 0.65) / 0.5))
    const dunk = wyF + g.h * 0.98
    bottom = local < 0.65 ? lerp(hover, dunk, k1) : lerp(dunk, eqBottom, k2)
  }
  const disp = st.displacedCm3 * k
  return { row, st, g, bottom, disp, k, settled: k >= 1 }
}

/* ④ 易错辨析：三张对照（木块漂浮 / 铁块沉底 / 铁皮船漂浮） */
const S3 = [
  { objId: 'wood', liqId: 'water', rhoLiq: 1000 },
  { objId: 'iron', liqId: 'water', rhoLiq: 1000 },
  { objId: 'boat', liqId: 'water', rhoLiq: 1000 },
]

/* ================================================================== */
/* 绘制工具                                                             */
/* ================================================================== */
function drawTopBar(ctx, title, chips, activeIdx, rightTip) {
  const x = -344
  const y = -218
  const w = 688
  const h = 60
  card(ctx, x, y, w, h, { r: 12 })
  txt(ctx, title, x + 16, y + 19, { color: '#263238', fs: 13.2, weight: 800 })
  if (rightTip) txt(ctx, rightTip, x + w - 16, y + 19, { color: '#607D8B', fs: 9.4, weight: 700, align: 'right' })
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
  const y = 196
  const h = 34
  const map = {
    info: { fill: 'rgba(255,255,255,0.96)', stroke: '#E3EAF2', color: '#37474F' },
    good: { fill: '#E8F5E9', stroke: '#A5D6A7', color: '#1B5E20' },
  }
  const c = map[tone] || map.info
  card(ctx, x, y, w, h, { r: 10, fill: c.fill, stroke: c.stroke, lw: 1.3 })
  txt(ctx, text, x + w / 2, y + h / 2 + 0.5, { color: c.color, fs: 11.6, weight: 800, align: 'center' })
}

/* 右侧揭晓卡通用底 */
function panelCard(ctx, alpha = 1) {
  ctx.save()
  ctx.globalAlpha = alpha
  const PX = 26
  const PW = 310
  card(ctx, PX, -158, PW, 346, { r: 12, fill: 'rgba(255,255,255,0.97)' })
  ctx.restore()
  return { PX, PW, PC: PX + PW / 2 }
}

/* ---------------- ① 盐水浮鸡蛋 ---------------- */
function drawStep0(ctx, t, clock) {
  fillBg(ctx)
  const v = eggView(t)
  const cy = v.bottom - fsObjGeom('egg').h / 2
  drawFloatSinkScene(ctx, {
    objId: 'egg', liqId: v.liqId, rhoLiq: v.rhoLiq, filled: true, displacedCm3: v.disp,
    obj: { cx: v.eggCx, bottomY: v.bottom },
    arrows: v.showArrows ? { cy, G: v.G, F: v.fBuoy, N: v.N, show: true } : null,
    pourK: v.pourK, rod: v.stir > 0 ? 'stir' : 'rest', stirK: v.stir, t: clock, label: true,
  }, { liqName: v.liqName })
  const { PX, PW, PC } = panelCard(ctx)
  // 底部小读数条（画在面板上方空位：面板下半部）
  const ansT = 4.5
  const showAns = t >= ansT
  const reveal = clamp((t - ansT) / 0.4)
  if (!showAns) {
    txt(ctx, '🤔', PC, -132, { fs: 26, align: 'center' })
    txt(ctx, '清水里沉底的鸡蛋，', PC, -92, { fs: 14.5, weight: 900, align: 'center', color: '#455A64' })
    txt(ctx, '加盐后为什么浮起来了？', PC, -68, { fs: 14.5, weight: 900, align: 'center', color: '#455A64' })
    const opts = ['A 鸡蛋变轻了', 'B 盐水密度变大，浮力变大', 'C 鸡蛋吸水变重了']
    opts.forEach((o, i) => {
      const by = -36 + i * 38
      rr(ctx, PX + 16, by, PW - 32, 30, 8)
      ctx.fillStyle = '#F4F7FA'
      ctx.fill()
      ctx.strokeStyle = '#CFD8DC'
      ctx.lineWidth = 1.2
      ctx.stroke()
      txt(ctx, o, PX + 28, by + 15.5, { fs: 10.2, weight: 800, align: 'left', color: '#607D8B' })
    })
    // 实时密度进度
    txt(ctx, `ρ盐水 = ${formatRho(v.rhoLiq)}  （鸡蛋 1.05 g/cm³）`, PC, 112, { fs: 10, weight: 800, align: 'center', color: C_BLUE, font: MONO })
    const bw = PW - 60
    rr(ctx, PX + 30, 126, bw, 10, 5)
    ctx.fillStyle = '#E3F2FD'
    ctx.fill()
    const k = clamp((v.rhoLiq - 1000) / 200)
    rr(ctx, PX + 30, 126, Math.max(8, bw * k), 10, 5)
    ctx.fillStyle = C_BLUE
    ctx.fill()
    // 分界刻度 1.05
    const x105 = PX + 30 + bw * 0.25
    ctx.strokeStyle = C_PURPLE
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.moveTo(x105, 122)
    ctx.lineTo(x105, 140)
    ctx.stroke()
    txt(ctx, '1.05 悬浮', x105 + 4, 147, { fs: 7.8, weight: 800, align: 'left', color: C_PURPLE })
    txt(ctx, '先猜一猜，再点「演示」→', PC, 166, { fs: 9.2, weight: 700, align: 'center', color: '#90A4AE' })
    return
  }
  ctx.save()
  ctx.globalAlpha = reveal
  txt(ctx, '浮起来了！', PC, -134, { fs: 21, weight: 900, align: 'center', color: '#E65100' })
  txt(ctx, '✓ 盐水密度变大 → F浮 变大', PC, -110, { fs: 9.8, weight: 800, align: 'center', color: '#2E7D32' })
  // 对照表：清水 / 刚好悬浮 / 浓盐水
  const rows = [
    { k: '清水 1.00', f: 'F浮 0.40 N < G 0.42 N', r: '下沉', c: C_ORANGE },
    { k: '盐水 1.05', f: 'F浮 0.42 N = G 0.42 N', r: '悬浮', c: C_PURPLE },
    { k: '盐水 1.10', f: 'F浮 0.42 N = G 0.42 N', r: '漂浮', c: C_GREEN },
  ]
  rows.forEach((row, i) => {
    const by = -96 + i * 54
    const on = (i === 0 && v.rhoLiq < 1050) || (i === 1 && v.rhoLiq === 1050) || (i === 2 && v.rhoLiq > 1050)
    rr(ctx, PX + 12, by, PW - 24, 46, 8)
    ctx.fillStyle = on ? '#FFF8E1' : '#F8FAFC'
    ctx.fill()
    ctx.strokeStyle = on ? '#FFB74D' : '#E3EAF2'
    ctx.lineWidth = on ? 1.6 : 1
    ctx.stroke()
    txt(ctx, row.k, PX + 22, by + 16, { fs: 10, weight: 900, align: 'left', color: '#37474F', font: MONO })
    txt(ctx, row.r, PX + PW - 22, by + 16, { fs: 11, weight: 900, align: 'right', color: row.c })
    txt(ctx, row.f, PX + 22, by + 34, { fs: 8.8, weight: 800, align: 'left', color: '#607D8B', font: MONO })
  })
  rr(ctx, PX + 12, 78, PW - 24, 70, 8)
  ctx.fillStyle = '#FFF8E1'
  ctx.fill()
  ctx.strokeStyle = '#FFD54F'
  ctx.lineWidth = 1.2
  ctx.stroke()
  txt(ctx, 'ρ液 < ρ蛋 → 下沉；ρ液 = ρ蛋 → 悬浮', PC, 98, { fs: 9.8, weight: 900, align: 'center', color: '#8A5A00' })
  txt(ctx, 'ρ液 > ρ蛋 → 上浮，最终漂浮', PC, 116, { fs: 9.8, weight: 900, align: 'center', color: '#8A5A00' })
  txt(ctx, '漂浮时 F浮 = G蛋 = 0.42 N（浸入 95%）', PC, 135, { fs: 9.4, weight: 800, align: 'center', color: C_RED, font: MONO })
  txt(ctx, '分界点：ρ盐水 = ρ蛋 = 1.05 g/cm³', PC, 166, { fs: 9.2, weight: 800, align: 'center', color: C_PURPLE })
  ctx.restore()
}

/* ---------------- ② 上浮→漂浮（受力箭头连续变化） ---------------- */
function drawStep1(ctx, t, clock) {
  fillBg(ctx)
  const v = woodView(t)
  const cy = v.bottom - WOOD.H / 2
  const G_WOOD = 0.60
  drawFloatSinkScene(ctx, {
    objId: 'wood', liqId: 'water', rhoLiq: 1000, filled: true, displacedCm3: v.disp,
    obj: { cx: v.cx, bottomY: v.bottom },
    arrows: v.showArrows ? { cy, G: G_WOOD, F: v.fBuoy, N: 0, show: true } : null,
    rod: 'rest', t: clock, label: true,
  })
  const { PX, PW, PC } = panelCard(ctx)
  txt(ctx, '木块（ρ = 0.6 g/cm³，V = 100 cm³）', PC, -150, { fs: 10.6, weight: 900, align: 'center', color: '#37474F' })
  // 三块读数砖
  const tiles = [
    { l: 'G物', v: formatN(G_WOOD), c: C_RED },
    { l: 'F浮 = ρ水·g·V排', v: v.showArrows || t > 0.95 ? formatN(v.fBuoy) : '—', c: C_BLUE },
    { l: '状态', v: t < 0.95 ? '…' : t < 1.2 ? '浸没' : v.settled ? '漂浮' : '上浮', c: v.settled ? C_GREEN : C_ORANGE },
  ]
  tiles.forEach((tl, i) => {
    const bx = PX + 12 + i * 97.3
    rr(ctx, bx, -132, 91, 48, 8)
    ctx.fillStyle = i === 1 ? '#E3F2FD' : '#F8FAFC'
    ctx.fill()
    ctx.strokeStyle = i === 1 ? '#90CAF9' : '#E3EAF2'
    ctx.lineWidth = 1.1
    ctx.stroke()
    txt(ctx, tl.l, bx + 45.5, -115, { fs: 8, weight: 800, align: 'center', color: '#607D8B' })
    txt(ctx, tl.v, bx + 45.5, -95, { fs: 13, weight: 900, align: 'center', color: tl.c, font: MONO })
  })
  // 过程说明条
  const stages = [
    { t0: 0.0, h: '① 压入水中', body: '把木块全部压入水中：V排 = V物 = 100 cm³\nF浮 = ρ水·g·V排 = 1.00 N > G物 0.60 N → 松手后上浮', on: t >= 0.5 && t < 2.2 },
    { t0: 2.2, h: '② 上浮：露出液面', body: 'V排 变小 → F浮 变小（1.00 N → 0.60 N）\n只要 F浮 还大于 G物，就继续上浮', on: t >= 2.2 && t < 3.6 },
    { t0: 3.6, h: '③ 漂浮：F浮 = G物', body: '停在 F浮 = G物 = 0.60 N\nV排 = 60 cm³ → 浸入 60%、露出 40%', on: t >= 3.6 },
  ]
  stages.forEach((sg, i) => {
    const by = -72 + i * 76
    rr(ctx, PX + 12, by, PW - 24, 68, 8)
    ctx.fillStyle = sg.on ? '#FFF8E1' : '#F8FAFC'
    ctx.fill()
    ctx.strokeStyle = sg.on ? '#FFB74D' : '#E3EAF2'
    ctx.lineWidth = sg.on ? 1.6 : 1
    ctx.stroke()
    txt(ctx, sg.h, PX + 22, by + 17, { fs: 10.4, weight: 900, align: 'left', color: sg.on ? '#E65100' : '#90A4AE' })
    const lines = sg.body.split('\n')
    lines.forEach((ln, li) => {
      txt(ctx, ln, PX + 22, by + 35 + li * 15, { fs: 9, weight: sg.on ? 800 : 600, align: 'left', color: sg.on ? '#5D4037' : '#B0BEC5', font: /F浮|V排|N/.test(ln) ? MONO : undefined })
    })
  })
  // 浸入进度条
  const bx = PX + 16
  const bw = PW - 32
  rr(ctx, bx, 160, bw, 12, 6)
  ctx.fillStyle = '#E3F2FD'
  ctx.fill()
  rr(ctx, bx, 160, Math.max(6, bw * v.frac), 12, 6)
  ctx.fillStyle = C_BLUE
  ctx.fill()
  txt(ctx, `浸入 ${Math.round(v.frac * 100)}%  ·  V排 = ${v.disp.toFixed(0)} cm³  ·  F浮 = ${formatN(v.fBuoy)}`, PC, 150, { fs: 8.8, weight: 800, align: 'center', color: '#455A64', font: MONO })
}

/* ---------------- ③ 密度判据：7 组对照逐行落账 ---------------- */
const S2_NOTE = ['水 1.0', '水 1.0', '水 1.0', '水 1.00', '盐水 1.10', '酒精 0.8', '水 1.0']
function drawStep2(ctx, t, clock, compact) {
  fillBg(ctx)
  const idx = Math.min(S2.length - 1, Math.floor(t / STEP2_SD))
  const local = t - idx * STEP2_SD
  const v = rowView(idx, local)
  const cy = v.bottom - v.g.h / 2
  drawFloatSinkScene(ctx, {
    objId: v.row.objId, liqId: v.row.liqId, rhoLiq: v.row.rhoLiq, filled: true, displacedCm3: v.disp,
    obj: { cx: FS_BEAKER.cx, bottomY: v.bottom },
    arrows: v.settled ? { cy, G: v.st.G_N, F: v.st.fBuoyN, N: v.st.supportN, show: true } : null,
    rod: 'rest', t: clock, label: true,
  })
  void compact
  // 右侧对照表
  const tbl = compact ? { x: 18, y: -152, w: 322 } : { x: 22, y: -152, w: 318 }
  const rowH = 27
  const cardH = 88 + S2.length * rowH + 44
  card(ctx, tbl.x, tbl.y, tbl.w, cardH, { r: 12, fill: 'rgba(255,255,255,0.97)' })
  txt(ctx, 'ρ物 与 ρ液 比较 → 浮沉状态', tbl.x + 14, tbl.y + 20, { fs: 11.6, weight: 900, align: 'left', color: '#263238' })
  txt(ctx, '物块', tbl.x + 16, tbl.y + 42, { fs: 8.2, weight: 800, align: 'left', color: '#90A4AE' })
  txt(ctx, 'ρ物 / ρ液', tbl.x + 132, tbl.y + 42, { fs: 8.2, weight: 800, align: 'left', color: '#90A4AE', font: MONO })
  txt(ctx, '状态', tbl.x + tbl.w - 16, tbl.y + 42, { fs: 8.2, weight: 800, align: 'right', color: '#90A4AE' })
  S2.forEach((row, i) => {
    const yy = tbl.y + 50 + i * rowH
    const shown = i <= idx
    const cur = i === idx
    if (cur) {
      rr(ctx, tbl.x + 8, yy - 2, tbl.w - 16, rowH - 2, 6)
      ctx.fillStyle = '#FFF8E1'
      ctx.fill()
      ctx.strokeStyle = '#FFB74D'
      ctx.lineWidth = 1.3
      ctx.stroke()
    }
    const st = objectState(row.objId, row.rhoLiq)
    const col = PHASE_COLOR[st.phase]
    const a = shown ? (cur ? 1 : 0.86) : 0.22
    ctx.save()
    ctx.globalAlpha = a
    const nm = `${st.objName}·${row.liqId === 'brine' ? '盐水' : row.liqId === 'alcohol' ? '酒精' : '水'}`
    txt(ctx, nm, tbl.x + 16, yy + 11, { fs: 9.4, weight: cur ? 900 : 700, align: 'left', color: cur ? '#263238' : '#546E7A' })
    txt(ctx, `${formatRho(st.rhoObj)} / ${S2_NOTE[i]}`, tbl.x + 132, yy + 11, { fs: 8.8, weight: 800, align: 'left', color: '#607D8B', font: MONO })
    txt(ctx, st.phase === 'sink' ? '下沉' : `${PHASE_SHORT[st.phase]} ${Math.round(st.submergedFrac * 100)}%`, tbl.x + tbl.w - 16, yy + 11, { fs: 9.4, weight: 900, align: 'right', color: col })
    ctx.restore()
  })
  // 结论区
  const by = tbl.y + 50 + S2.length * rowH + 6
  const all = idx === S2.length - 1 && local > 1.15
  rr(ctx, tbl.x + 8, by, tbl.w - 16, 56, 8)
  ctx.fillStyle = all ? '#E8F5E9' : '#F8FAFC'
  ctx.fill()
  ctx.strokeStyle = all ? '#A5D6A7' : '#E3EAF2'
  ctx.lineWidth = 1.2
  ctx.stroke()
  txt(ctx, 'ρ物 < ρ液 → 漂浮 · ρ物 = ρ液 → 悬浮', tbl.x + tbl.w / 2, by + 15, { fs: 9.4, weight: 900, align: 'center', color: all ? '#1B5E20' : '#90A4AE' })
  txt(ctx, 'ρ物 > ρ液 → 下沉（都是 ρ物 与 ρ液 比）', tbl.x + tbl.w / 2, by + 31, { fs: 9.4, weight: 900, align: 'center', color: all ? '#1B5E20' : '#90A4AE' })
  txt(ctx, '悬浮球 1.0 = 水 1.0：V排 = V物，F浮 = G物', tbl.x + tbl.w / 2, by + 46, { fs: 8.4, weight: 800, align: 'center', color: all ? '#2E7D32' : '#B0BEC5' })
}

/* ---------------- ④ 易错辨析：三张对照卡 ---------------- */
const S3_CARD = [
  { q: 'A  漂浮的物体，F浮 > G物？', a: '✗ 错！漂浮：F浮 = G物 = 0.60 N', c: C_RED },
  { q: 'B  下沉的物体不受浮力？', a: '✗ 错！铁块仍受 F浮 = 0.10 N，只是 < G物', c: C_RED },
  { q: 'C  铁做的一定沉底？', a: '✓ 空心铁皮船平均 ρ 0.5 < 水 → 漂浮', c: C_GREEN },
]
function drawStep3(ctx, t, clock) {
  fillBg(ctx)
  const i = Math.min(2, Math.floor(t / 1.9))
  const local = t - i * 1.9
  const row = S3[i]
  const { st, bottom } = eqOf(row.objId, row.rhoLiq)
  const g = fsObjGeom(row.objId)
  drawFloatSinkScene(ctx, {
    objId: row.objId, liqId: row.liqId, rhoLiq: row.rhoLiq, filled: true, displacedCm3: st.displacedCm3,
    obj: { cx: FS_BEAKER.cx, bottomY: bottom },
    arrows: { cy: bottom - g.h / 2, G: st.G_N, F: st.fBuoyN, N: st.supportN, show: true },
    rod: 'rest', t: clock, label: true,
  })
  const { PX, PW } = panelCard(ctx)
  txt(ctx, '💡 易错辨析：三句话辨真假', PX + 16, -146, { fs: 11.4, weight: 900, align: 'left', color: '#263238' })
  S3_CARD.forEach((cd, idx) => {
    const by = -128 + idx * 104
    const active = idx === i
    const revealed = idx < i || (active && local > 0.5)
    rr(ctx, PX + 12, by, PW - 24, 94, 8)
    ctx.fillStyle = active ? '#FFF8E1' : '#F8FAFC'
    ctx.fill()
    ctx.strokeStyle = active ? '#FFB74D' : '#E3EAF2'
    ctx.lineWidth = active ? 1.6 : 1
    ctx.stroke()
    txt(ctx, cd.q, PX + 22, by + 20, { fs: 10, weight: 900, align: 'left', color: active ? '#263238' : '#90A4AE' })
    if (revealed) {
      txt(ctx, cd.a, PX + 22, by + 42, { fs: 9.2, weight: 900, align: 'left', color: cd.c })
    } else {
      txt(ctx, '想一想……', PX + 22, by + 42, { fs: 9.2, weight: 700, align: 'left', color: '#B0BEC5' })
    }
    // 小注（每张卡固定一行口径）
    const extra = idx === 0 ? ['木块 0.6 g/cm³ · F浮 = G物 = 0.60 N', '浸入 60% · 露出 40%']
      : idx === 1 ? ['铁块 7.9 g/cm³ · G物 0.79 N', 'F浮 0.10 N + N 0.69 N = G物 0.79 N']
        : ['实心铁块 7.9 > 水 1.0 → 沉底', '空心铁皮船：总质量 ÷ 总体积 = 0.5 g/cm³']
    if (active && local > 0.8) {
      extra.forEach((ln, li) => txt(ctx, ln, PX + 22, by + 60 + li * 13, { fs: 8.2, weight: 700, align: 'left', color: '#78909C', font: MONO }))
    }
  })
}

function drawScene(ctx, step, t, clock, compact) {
  let foot = ''
  if (step === 0) {
    drawStep0(ctx, t, clock)
    foot = '鸡蛋：清水（1.00）沉底 → ρ盐水 = 1.05 悬浮 → 1.10 漂浮；漂浮时 F浮 = G蛋 = 0.42 N'
  } else if (step === 1) {
    drawStep1(ctx, t, clock)
    foot = '木块（ρ 0.6，100 cm³）：浸没 F浮 1.00 N > G 0.60 N 上浮 → 露出 V排↓ F浮↓ → 漂浮 F浮 = G = 0.60 N（浸入 60%）'
  } else if (step === 2) {
    drawStep2(ctx, t, clock, compact)
    foot = 'ρ物 < ρ液 → 漂浮；ρ物 = ρ液 → 悬浮；ρ物 > ρ液 → 下沉；漂浮、悬浮 F浮 = G物'
  } else {
    drawStep3(ctx, t, clock)
    foot = '易错：漂浮 F浮 = G物 · 下沉也受浮力（F浮 < G物）· 空心铁船平均密度小也能漂浮'
  }
  drawTopBar(ctx, TOP_TITLE[step], STEPS.map((x) => x.short), step, RIGHT_TIP[step])
  drawBottom(ctx, foot, 'good')
}

function demoState(step, t, run) {
  const done = run && t >= DUR[step]
  return { done }
}

/* ================================================================== */
export default function FloatSinkScene() {
  const [compact, setCompact] = useState(() => typeof window !== 'undefined' && window.innerWidth <= 900)
  const [portrait, setPortrait] = useState(() => typeof window !== 'undefined' && window.innerWidth <= 900 && window.innerHeight > window.innerWidth)
  useEffect(() => {
    const onResize = () => {
      setCompact(window.innerWidth <= 900)
      setPortrait(window.innerWidth <= 900 && window.innerHeight > window.innerWidth)
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const initialTab = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('tab') === '2' ? 2 : 1
  const [tab, setTab] = useState(initialTab)
  const [labKey, setLabKey] = useState(0)
  const S = useRef({ tab: initialTab, step: 0, t: 0, run: false, dinged: false })
  const canvasRef = useRef(null)
  const animRef = useRef(0)
  const lastKey = useRef('')
  const [, setTick] = useState(0)
  const bump = () => setTick((x) => x + 1)
  const compactRef = useRef(compact)
  compactRef.current = compact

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
      const k = Math.min(width / DESIGN_W, height / DESIGN_H) || 1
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
      ctx.translate(R.W / 2, R.H / 2)
      drawScene(ctx, s.step, s.t, now / 1000, compactRef.current)
      ctx.restore()

      if (s.run && st.done && !s.dinged) {
        s.dinged = true
        ding(1)
      }
      const key = `${s.step}|${st.done ? 1 : 0}|${Math.floor(s.t * 4)}`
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
    '▶ 演示：清水沉底的鸡蛋，加盐后浮起来',
    '▶ 演示：木块浸没水中松手 → 上浮 → 漂浮',
    '▶ 演示：7 组对照，看 ρ物 与 ρ液 决定浮沉',
    '▶ 演示：三个易错说法，逐一辨析',
  ]
  const PRIMARY_RUN = [
    '正在演示：加盐、搅拌、鸡蛋上浮…',
    '正在演示：压入水中 → 松手上浮 → 漂浮…',
    '正在演示：7 组对照逐一读数…',
    '正在演示：三个易错说法辨析…',
  ]
  const primaryLabel = !s.run ? PRIMARY_IDLE[step] : done ? '↺ 再演示一次' : PRIMARY_RUN[step]

  // 侧栏实时读数（与画布同一节拍，未测到显示「—」）
  const ev = eggView(s.t)
  const wv = woodView(s.t)
  const idx2 = Math.min(S2.length - 1, Math.floor(s.t / STEP2_SD))
  const rv = rowView(idx2, s.t - idx2 * STEP2_SD)
  const i3 = Math.min(2, Math.floor(s.t / 1.9))
  const r3 = S3[i3]
  const eq3 = eqOf(r3.objId, r3.rhoLiq)

  const liveItems = compact
    ? (step === 0
      ? [
        ['ρ盐水', formatRho(ev.rhoLiq), C_BLUE],
        ['状态', s.t > 1.0 ? PHASE_SHORT[ev.phase] : '下沉', PHASE_COLOR[ev.phase]],
        ['F浮 / G蛋', s.t > 1.0 ? `${formatN(ev.fBuoy)} / 0.42 N` : '—', C_RED],
      ]
      : step === 1
        ? [
          ['F浮', s.t > 0.95 ? formatN(wv.fBuoy) : '—', C_BLUE],
          ['G物', '0.60 N', C_RED],
          ['状态', s.t < 0.95 ? '—' : wv.settled ? '漂浮 60%' : s.t < 2.2 ? '浸没上浮' : '上浮中', wv.settled ? C_GREEN : C_ORANGE],
        ]
        : step === 2
          ? [
            ['V排', `${rv.st.displacedCm3.toFixed(0)} cm³`, C_BLUE],
            ['F浮', formatN(rv.st.fBuoyN), C_RED],
            ['规律', 'ρ物 与 ρ液 比', C_GREEN],
          ]
          : [
            ['A 漂浮', 'F浮 = G物', C_GREEN],
            ['B 下沉', '仍受浮力', C_ORANGE],
            ['C 空心铁船', '也能漂浮', C_PURPLE],
          ])
    : (step === 0
      ? [
        ['ρ盐水（1.00→1.10）', formatRho(ev.rhoLiq), C_BLUE],
        ['ρ蛋 = 1.05 g/cm³', s.t > 1.0 ? (ev.phase === 'float' ? (ev.r >= 1 ? 'ρ液 > ρ蛋 → 漂浮' : 'ρ液 > ρ蛋 → 上浮') : ev.phase === 'suspend' ? 'ρ液 = ρ蛋 → 悬浮' : 'ρ液 < ρ蛋 → 沉底') : '投放中…', PHASE_COLOR[ev.phase]],
        ['F浮 / G蛋', s.t > 1.0 ? `${formatN(ev.fBuoy)} / 0.42 N` : '—', C_RED],
      ]
      : step === 1
        ? [
          ['F浮 = ρ水·g·V排', s.t > 0.95 ? formatN(wv.fBuoy) : '—', C_BLUE],
          ['G物 = 0.60 N', wv.phaseTxt, wv.settled ? C_GREEN : C_ORANGE],
          ['浸入比', `${Math.round(wv.frac * 100)}%（V排 ${wv.disp.toFixed(0)} cm³）`, C_TEAL],
        ]
        : step === 2
          ? [
            ['当前条件', `${rv.st.objName} · ${rv.row.liqId === 'brine' ? '盐水' : rv.row.liqId === 'alcohol' ? '酒精' : '水'}（${S2_NOTE[idx2]}）`, C_BLUE],
            ['ρ物 / ρ液', `${formatRho(rv.st.rhoObj)} / ${formatRho(rv.st.rhoLiq)}`, C_PURPLE],
            ['F浮 与 G物', `${formatN(rv.st.fBuoyN)} ${rv.st.phase === 'sink' ? '<' : '='} ${formatN(rv.st.G_N)} → ${PHASE_SHORT[rv.st.phase]}`, PHASE_COLOR[rv.st.phase]],
          ]
          : [
            ['A 漂浮', 'F浮 = G物 = 0.60 N（V排 < V物）', C_GREEN],
            ['B 下沉', '仍受浮力：F浮 0.10 N < G物 0.79 N', C_ORANGE],
            ['C 空心铁船', `平均 ρ 0.5 < 水 1.0 → ${PHASE_SHORT[eq3.st.phase]}`, C_PURPLE],
          ])

  const footNote = compact
    ? '口径：g = 10 N/kg · ρ蛋 1.05 / 木 0.6 / 蜡 0.9 / 悬浮球 1.0 / 铁 7.9 / 铁皮船平均 0.5 g/cm³'
    : '口径：g = 10 N/kg；ρ 单位 g/cm³：木块 0.6（100 cm³）、蜡块 0.9（80 cm³）、悬浮球 1.0（50 cm³）、鸡蛋 1.05（40 cm³）、实心铁块 7.9（10 cm³）、铁皮船平均 0.5（200 cm³）；水 1.0、酒精 0.8、盐水 1.00–1.20 可调。漂浮、悬浮 F浮 = G物；沉底 F浮 + N = G物。'
  const title = '物体的浮沉条件'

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
        <NbFloatSinkLab key={labKey} />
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
                style={{ ...styles.railBtn, ...styles.railGo, ...(running ? styles.busy : null) }}
                disabled={running}
                onClick={primaryFn}
              >
                {PRIMARY_IDLE[step]}
              </button>
            </div>
          )}
          <div style={styles.canvasWrap}>
            <canvas ref={canvasRef} style={styles.canvasAbs} />
          </div>
        </div>

        <aside className="scene-side" style={{ ...styles.side, ...(compact ? (portrait ? styles.sideStack : styles.sideCompact) : null) }}>
          <div style={styles.sideScroll}>
            <div style={styles.panelHead}>
              <div>
                <div style={{ ...styles.panelTitle, ...(compact ? { fontSize: 14 } : null) }}>{compact ? '物体的浮沉条件' : '🧪 物体的浮沉条件（ρ物 与 ρ液）'}</div>
                <div style={styles.panelSub}>{compact ? '盐水浮鸡蛋 · 上浮 · 悬浮 · 下沉' : '盐水浮鸡蛋 + 上浮→漂浮 + 密度判据 + 易错辨析'}</div>
              </div>
              <span style={styles.badge}>九年级</span>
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

            <div style={{ ...styles.liveCard, ...(compact ? styles.liveCardCompact : null) }}>
              {liveItems.map(([k, v, color]) => (
                <div key={k} style={styles.liveItem}>
                  <span>{k}</span>
                  <b style={{ color, fontWeight: 800, fontSize: compact ? 10 : 11.2, whiteSpace: compact ? 'nowrap' : 'normal' }}>{v}</b>
                </div>
              ))}
            </div>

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
  demoPaneStack: { flex: '0 0 auto', height: '38vh', minHeight: 250 },
  canvasWrap: { position: 'relative', flex: '1 1 auto', minHeight: 0 },
  canvasAbs: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', display: 'block', borderRadius: 12, background: '#F8FAFC', touchAction: 'none' },
  railRow: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 6, flex: '0 0 auto' },
  side: {
    width: 350, flex: '0 0 350px', minHeight: 0, background: '#fff', borderLeft: '1px solid #DDE5ED',
    boxShadow: '-6px 0 18px rgba(38,50,56,0.04)', display: 'flex', flexDirection: 'column',
  },
  sideCompact: { width: 284, flex: '0 0 284px' },
  sideStack: { width: '100%', flex: '1 1 auto', maxHeight: 'none', minHeight: 0, borderLeft: 'none', borderTop: '1px solid #DDE5ED', boxShadow: '0 -6px 18px rgba(38,50,56,0.10)' },
  sideScroll: { flex: '1 1 auto', minHeight: 0, overflowY: 'auto', padding: '12px 14px 10px', boxSizing: 'border-box' },
  sideFooter: { flex: '0 0 auto', padding: '8px 14px 12px', borderTop: '1px solid #EEF2F6', background: '#fff' },
  panelHead: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, marginBottom: 10 },
  panelTitle: { fontSize: 15, fontWeight: 800, color: '#263238' },
  panelSub: { fontSize: 11, color: '#78909C', marginTop: 3 },
  badge: { fontSize: 10, color: '#1565C0', background: '#E3F2FD', borderRadius: 999, padding: '3px 8px', whiteSpace: 'nowrap' },
  stepRow: { display: 'flex', gap: 5, marginBottom: 10, flexWrap: 'wrap' },
  stepBtn: { flex: '1 1 21%', border: '1px solid #CFD8DC', background: '#FAFCFE', color: '#546E7A', borderRadius: 7, padding: '7px 2px', fontSize: 9.8, cursor: 'pointer', whiteSpace: 'nowrap' },
  stepOn: { flex: '1 1 21%', border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 7, padding: '7px 2px', fontSize: 9.8, fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' },
  section: { borderTop: '1px solid #EEF2F6', padding: '6px 0 5px' },
  sectionTitle: { fontSize: 11, fontWeight: 800, letterSpacing: 0.4, marginBottom: 4 },
  sectionBody: { fontSize: 11.5, lineHeight: 1.65, color: '#455A64', whiteSpace: 'pre-wrap' },
  ol: { margin: 0, paddingLeft: 17 },
  ul: { margin: 0, paddingLeft: 16 },
  liveCard: { display: 'grid', gridTemplateColumns: '1fr 1fr 1.1fr', gap: 6, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '7px 9px', marginTop: 4 },
  liveCardCompact: { gridTemplateColumns: '1fr 1fr 1.05fr' },
  liveItem: { display: 'flex', flexDirection: 'column', gap: 2, fontSize: 10, color: '#78909C', minWidth: 0 },
  railBtn: { border: '1px solid #CFD8DC', background: 'rgba(255,255,255,0.92)', color: '#546E7A', borderRadius: 999, padding: '5px 10px', fontSize: 11, cursor: 'pointer', whiteSpace: 'nowrap', boxShadow: '0 1px 4px rgba(38,50,56,0.08)' },
  railOn: { border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', fontWeight: 700 },
  railGo: { border: '1px solid #FB8C00', background: 'rgba(255,243,224,0.95)', color: '#E65100', fontWeight: 700 },
  primary: { width: '100%', border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 8, padding: '10px 8px', fontSize: 13, fontWeight: 700, cursor: 'pointer' },
  busy: { opacity: 0.62, cursor: 'default' },
  footNote: { marginTop: 6, fontSize: 10, color: '#90A4AE', textAlign: 'center' },
}