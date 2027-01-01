/**
 * ArchimedesPrincipleScene.jsx — 阿基米德原理（探究浮力的大小与排开液体所受重力的关系）
 *
 * 力学第 9 项 · 初中力学 · 八年级下 · 【样板结构】SceneShell 双 Tab：
 *   Tab1「📊 实验演示」：四步演示（① 称重法 → ② 溢水杯验证 → ③ 控制变量 → ④ 易错辨析）
 *     · 对标抖音同知识点实验视频：先出钩子问题 → 演示 → 读数 → 结论；步骤条 chips 在画布顶部
 *     · 右侧栏六栏 RichText（**加粗** 关键数字/结论）：实验目的 / 原理 / 器材 / 操作步骤 / 注意事项 / 实验结论
 *   Tab2「🔧 自己动手」：NbArchimedesLab（写实实验台 5 件装配 + 四步测量 + 记录 + 结论闸门）
 * 口径全部来自 archimedesModel.js；画法来自 archimedesRig.js（与 Tab2 共用）。
 */
import React, { useEffect, useRef, useState } from 'react'
import SceneShell from '../ui/SceneShell'
import { useStageLayout } from '../utils/stageLayout'
import RichText from '../ui/RichText'
import NbArchimedesLab from './NbArchimedesLab'
import { useHideMobileFit } from '../ui/MobileZoom'
import { archState, formatN } from './archimedesModel'
import {
  drawArchScene, drawNotFullSketch, drawWetBucketSketch, drawTouchSketch,
  blockDimsPx, blockTopY, ARCH_DYN, ARCH_CUP, ARCH_BENCH_Y, ARCH_BLOCK_HOME_X, ARCH_BUCKET, ARCH_HOOK_Y,
} from './archimedesRig'
import { card, txt, rr } from './densityRig'

const DESIGN_W = 720
const DESIGN_H = 480
const FONT = 'system-ui, "PingFang SC", "Microsoft YaHei", sans-serif'
const MONO = 'Consolas, "Courier New", monospace'
const C_RED = '#C62828'
const C_BLUE = '#1565C0'
const C_TEAL = '#00695C'
const C_ORANGE = '#E65100'
const C_GREEN = '#2E7D32'
const C_PURPLE = '#6A1B9A'

const ALL = { stand: true, dyn: true, cup: true, bucket: true, block: true }

/* 步骤③ 控制变量阶段表（只改一个量） */
const S2 = [
  { liquid: 'water', block: 'alu100', im: 1, depth: 0, tag: '水·铝块·浸没' },
  { liquid: 'water', block: 'alu100', im: 0.5, depth: 0, tag: '水·铝块·浸入一半' },
  { liquid: 'water', block: 'alu100', im: 1, depth: 10, tag: '水·铝块·更深' },
  { liquid: 'alcohol', block: 'alu100', im: 1, depth: 0, tag: '酒精·铝块·浸没' },
  { liquid: 'brine', block: 'alu100', im: 1, depth: 0, tag: '盐水·铝块·浸没' },
  { liquid: 'water', block: 'alu150', im: 1, depth: 0, tag: '水·大铝块·浸没' },
  { liquid: 'water', block: 'iron50', im: 1, depth: 0, tag: '水·铁块·浸没' },
]
const STEP1_SD = 2.2 // 步骤②每档时长（s）
const STEP2_SD = 1.9 // 步骤③每档时长（s）
const DUR = [4.6, STEP1_SD * 4 + 0.2, STEP2_SD * S2.length + 0.2, 5.6]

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
  purpose: '探究**浮力的大小**跟什么因素有关，并用实验验证**阿基米德原理**：F浮 = G排。',
  principle: '**称重法**：物块在空气中重 G，浸在液体中时测力计示数为 F示 → 浮力 **F浮 = G − F示**，方向**竖直向上**。\n**阿基米德原理**：浸在液体中的物体受到向上的浮力，浮力的大小等于它排开的液体所受的重力：**F浮 = G排 = ρ液·g·V排**。\n**溢水杯 + 小桶**：溢水杯装满到溢水口，物块浸没时排开的水全部流入小桶 → **G排 = G总 − G桶**，再与 F浮 比较。',
  apparatus: '**弹簧测力计**（0–5 N，分度 0.2 N）、**物块**（铝块 100 cm³ / 大铝块 150 cm³ / 铁块 50 cm³）、**溢水杯**、**小桶**、**铁架台**、细线；液体：**水、酒精、盐水**。',
}

const STEPS = [
  { short: '① 称重法', name: '称重法' },
  { short: '② 溢水杯验证', name: '溢水杯验证' },
  { short: '③ 控制变量', name: '控制变量' },
  { short: '④ 易错辨析', name: '易错辨析' },
]

const TOP_TITLE = [
  '① 称重法：浸没水中，示数为什么变小？',
  '② 溢水杯验证：F浮 等于排开的水重吗？',
  '③ 控制变量：F浮 由什么决定？',
  '④ 易错辨析：三个验证失败的原因',
]
const RIGHT_TIP = ['八年级下 · 阿基米德原理', '规范顺序：G → G桶 → 浸没读 F示 → G总', '控制变量：只改 ρ液 或 V排', '自检：装满 · 不碰底壁 · 桶要干']

const STEP_GUIDE = [
  [
    '在**空气中**用弹簧测力计测出铝块的重力：G = **2.70 N**。',
    '把铝块**浸没**在水中（不碰杯底、杯壁），测力计示数变为 F示 = **1.70 N**——示数**变小**了。',
    '水给铝块一个向上的浮力，称重法：**F浮 = G − F示 = 2.70 N − 1.70 N = 1.00 N**。',
  ],
  [
    '① 在空气中测出铝块重力 **G = 2.70 N**；② 测出空小桶重力 **G桶 = 0.30 N**。',
    '③ 溢水杯**装满水**（水面与溢水口齐平），铝块浸没水中，溢出的水全部流入小桶，读出 F示 = **1.70 N** → F浮 = **1.00 N**。',
    '④ 测出小桶和水的总重 G总 = **1.30 N** → G排 = G总 − G桶 = **1.00 N**：**F浮 = G排**。',
  ],
  [
    '**浸入体积**：水 100 cm³ 浸没 F浮 = **1.00 N**；浸入一半（V排 = 50 cm³）F浮 = **0.50 N** → F浮 与 **V排** 成正比。',
    '**深度**：浸没后**再深一些**，F浮 仍为 **1.00 N** → 与浸没深度**无关**。',
    '**液体密度**：酒精（0.8）**0.80 N**、水（1.0）**1.00 N**、盐水（1.1）**1.10 N** → ρ液 越大，F浮 越大。',
    '**物重/物块密度**：大铝块（150 cm³）**1.50 N**；更重的铁块（50 cm³，G 3.95 N）只有 **0.50 N** → 只由 **ρ液·V排** 决定。',
  ],
  [
    '✗ 溢水杯**没装满**：排开的水先留在杯里补空，小桶接少了 → **G排 偏小**，F浮 > G排。',
    '✗ 桶壁**沾水**就测空桶重：G桶 偏大 → G排 = G总 − G桶 **偏小**；应先测空桶，把水倒净。',
    '✗ 物块**碰杯底或蹭杯壁**：测力计示数 F示 偏小 → F浮 = G − F示 **偏大**；应让物块悬在水中。',
  ],
]

const STEP_NOTES = [
  [
    '测 G 前先看测力计**指针是否指零**；物块浸没后**不碰杯底、杯壁**。',
    '示数变小是因为水给了物块**竖直向上的浮力**，不是物块变轻、也不是水变“重”了。',
  ],
  [
    '溢水杯必须**装满到溢水口**；物块缓慢浸没，**等水不再溢出**再读 F示。',
    '顺序：先测**空桶** G桶，再接水测 **G总**；小桶外壁、桶壁保持干燥，倒水要倒净。',
  ],
  [
    '**控制变量**：研究 ρ液 时只换液体；研究 V排 时同一物块只改浸入体积。',
    '“浸没后再深”指物块已全部浸入、继续下沉：V排 不变 → F浮 不变；没浸没时越深 V排 越大、F浮 才越大。',
  ],
  [
    '规范顺序：测 G → 溢水杯装满水 → 测 G桶 → 物块浸没接水读 F示 → 测 G总 → 比较 F浮 与 G排。',
    '漂浮的物块也能验证：F浮 = G物；只要排开的水全部流入小桶，仍有 **F浮 = G排**。',
  ],
]

const CONCLUSION = [
  '称重法测浮力：**F浮 = G − F示**。\n铝块 100 cm³：空气中 G = **2.70 N**，浸没水中 F示 = **1.70 N** → F浮 = **1.00 N**；浮力方向**竖直向上**。',
  '铝块 100 cm³：G = **2.70 N**、F示 = **1.70 N** → F浮 = **1.00 N**；G桶 = **0.30 N**、G总 = **1.30 N** → G排 = **1.00 N**。\n**F浮 = G排**：浸在液体中的物体受到向上的浮力，浮力的大小等于它排开的液体所受的重力（**阿基米德原理**）。',
  'F浮 只由 **ρ液** 和 **V排** 决定：**F浮 = ρ液·g·V排**。\n浸没后 V排 = V物，F浮 与深度无关；ρ液 越大 F浮 越大；铁块更重但体积小、F浮 反而更小 → 与物块的重力、密度**无关**。',
  '误差三句话：**没装满 → G排 偏小**；**桶壁沾水 → G排 偏小**；**碰底碰壁 → F浮 偏大**。\n规范操作：溢水杯装满到溢水口，物块缓慢浸没、不碰底壁，先测空桶后测桶和水总重。\n结论：**F浮 = G排 = ρ液·g·V排**（阿基米德原理）。',
]

const HANDS_ON = {
  goal: '用称重法 + 溢水杯自己动手验证阿基米德原理 F浮 = G排：四步测量（G → G桶 → 物块浸没接水读 F示 → G总），换液体（水/酒精/盐水）、换物块（铝块 100 cm³ / 大铝块 150 cm³ / 铁块 50 cm³）、换溢水杯水位（装满/没装满），至少记录 3 组（液体 ≥2 种、物块 ≥2 种）得出结论',
  apparatus: [
    '铁架台 + 条形弹簧测力计（0–5 N，分度 0.2 N，挂在横杆上正对溢水杯中心）',
    '溢水杯（外径 Ø10.7 cm × 高 15.7 cm，右侧溢水口）+ 小桶（上口 Ø7.5 cm × 高 7.3 cm，G桶 = 0.30 N）',
    '物块：铝块 100 cm³（G = 2.70 N）、大铝块 150 cm³（G = 4.05 N）、铁块 50 cm³（G = 3.95 N）',
    '液体：水（ρ = 1.0 g/cm³）、酒精（0.8 g/cm³）、盐水（1.1 g/cm³）；记录表与结论区（画布 4 张读数卡 + 侧栏 4 格读数）',
  ],
  steps: [
    '按顺序逐件装配 5 件器材：铁架台 → 弹簧测力计 → 溢水杯 → 小桶 → 物块（点器材卡或「▶ 装 下一件」）',
    '选条件：液体（水/酒精/盐水）、物块（铝块/大铝块/铁块）、溢水杯水位（装满到溢水口/没装满）；一次只改一个量',
    '按 ①→④ 依次点测量按钮：① 测 G → ② 测 G桶 → ③ 物块浸没溢水杯、小桶接水读 F示 → ④ 测 G总；任一条件改动后四步要重做',
    '点「✓ 记录」存下这一组（同条件不重复记；未装满水的 ⚠ 数据保留在记录表里但不计入结论）',
    '至少 3 组「装满水」的正确数据（液体 ≥2 种、物块 ≥2 种）→ 点「✓ 得出结论」',
  ],
  note: '一次只改一个量；改条件（液体/物块/水位）自动回到第 ① 步，需重新做四步才能记录。溢水杯没装满时按“缺额 40 cm³”示意：排开的水先补进杯里、小桶接不到，G排 偏小、验证失败。读数取两位小数，误差 < 0.015 N 判为相等。器材画法先对照 NB「探究浮力的大小与排开液体所受重力的关系」实验页的器材清单与步骤，其余按教材实物尺寸折算（PPC = 6.0 px/cm）。',
}

/* ---------------- 辅助 ---------------- */
function clamp(v, a = 0, b = 1) { return Math.max(a, Math.min(b, v)) }
function easeInOut(p) { return p < 0.5 ? 2 * p * p : 1 - 2 * (1 - p) * (1 - p) }
function lerp(a, b, p) { return a + (b - a) * p }

/* 步骤②动画用到的关键位置（铝块 100 cm³：Ø4.0 × 8.0 cm → 48 px） */
const BLK_H = blockDimsPx('alu100').h
const HOOK_TOP = blockTopY({ blockAt: 'hook', blockId: 'alu100' }) // 挂在钩上：−41
const CONTACT_TOP = ARCH_CUP.waterY - BLK_H // 下表面刚碰到液面：74
const BENCH_TOP = ARCH_BENCH_Y - BLK_H // 放在台面：148
const BUCKET_HOOK_RIM = ARCH_HOOK_Y + ARCH_BUCKET.handleH // 小桶挂在钩上：−35

function fillBg(ctx, color = '#F4F7FA') { ctx.fillStyle = color; ctx.fillRect(-360, -240, 720, 480) }

function demoState(step, t, run) {
  const done = run && t >= DUR[step]
  if (step === 0) {
    return {
      done,
      lower: easeInOut(clamp((t - 0.45) / 0.45)), // 0.45–0.90 s 从挂钩下放到刚接触液面
      im: easeInOut(clamp((t - 0.9) / 1.2)), // 0.90–2.10 s 慢慢浸没
      reveal: clamp((t - 2.2) / 0.5), showAns: t >= 2.2,
    }
  }
  if (step === 1) {
    const idx = Math.min(3, Math.floor(t / STEP1_SD))
    return { done, stage: idx, local: t - idx * STEP1_SD }
  }
  if (step === 2) {
    const idx = Math.min(S2.length - 1, Math.floor(t / STEP2_SD))
    return { done, stage: idx, local: t - idx * STEP2_SD }
  }
  return { done }
}

/* ================================================================== */
/* 绘制工具                                                             */
/* ================================================================== */
function drawTopBar(ctx, title, chips, activeIdx, rightTip) {
  const x = -344
  const y = -218
  const w = 688
  const h = 60
  card(ctx, x, y, w, h, { r: 12 })
  txt(ctx, title, x + 16, y + 19, { color: '#263238', fs: 13.6, weight: 800 })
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
  txt(ctx, text, x + w / 2, y + h / 2 + 0.5, { color: c.color, fs: 11.8, weight: 800, align: 'center' })
}

/* ---------------- ① 称重法（钩子问题 + 示数变小） ---------------- */
function drawStep0(ctx, st, clock) {
  const A = archState({ blockId: 'alu100', liquidId: 'water', full: true })
  fillBg(ctx)
  // 1:1 摆位（与步骤②③同一机位）：物块先在挂钩上，下放贴近液面后慢慢浸没，示数 2.70 → 1.70 N
  const inWater = st.im > 0.02
  drawArchScene(ctx, {
    liquidId: 'water', blockId: 'alu100', full: true, cupLevel: 'full', parts: ALL, t: clock, showLabels: false,
    blockAt: inWater ? 'water' : 'hook', immersion: st.im,
    blockFree: inWater ? null : { cx: ARCH_DYN.x, topY: lerp(HOOK_TOP, CONTACT_TOP, st.lower ?? 1), hang: true },
    bucketAt: 'bench', bucketWaterCm3: 0,
    readN: A.weightN - A.buoyN * st.im, showRead: true, pourK: 0,
  })
  // 右侧揭晓卡
  const PX = 122
  const PW = 222
  const PC = PX + PW / 2
  card(ctx, PX, -142, PW, 330, { r: 12, fill: 'rgba(255,255,255,0.97)' })
  if (!st.showAns) {
    txt(ctx, '🤔', PC, -108, { fs: 26, align: 'center' })
    txt(ctx, '浸入水中后，', PC, -66, { fs: 15, weight: 900, align: 'center', color: '#455A64' })
    txt(ctx, '测力计示数怎么变？', PC, -42, { fs: 15, weight: 900, align: 'center', color: '#455A64' })
    const opts = ['A 变大', 'B 变小', 'C 不变']
    opts.forEach((o, i) => {
      const bx = PX + 10 + i * 68.5
      rr(ctx, bx, -8, 64, 30, 8)
      ctx.fillStyle = '#F4F7FA'
      ctx.fill()
      ctx.strokeStyle = '#CFD8DC'
      ctx.lineWidth = 1.2
      ctx.stroke()
      txt(ctx, o, bx + 32, 7.5, { fs: 10.6, weight: 800, align: 'center', color: '#607D8B' })
    })
    txt(ctx, '先猜一猜，再点「演示」→', PC, 48, { fs: 9.6, weight: 700, align: 'center', color: '#90A4AE' })
    txt(ctx, '盯住弹簧测力计的指针和数字', PC, 68, { fs: 9.2, weight: 700, align: 'center', color: '#90A4AE' })
  } else {
    ctx.save()
    ctx.globalAlpha = st.reveal
    txt(ctx, '示数变小了！', PC, -108, { fs: 21, weight: 900, align: 'center', color: '#E65100' })
    txt(ctx, '✓ 水给铝块一个竖直向上的浮力', PC, -82, { fs: 9.6, weight: 800, align: 'center', color: '#2E7D32' })
    // 三个读数小砖
    const tiles = [
      { l: 'G 空气中', v: formatN(A.weightN), c: C_TEAL },
      { l: 'F示 浸没', v: formatN(A.springN), c: C_BLUE },
      { l: 'F浮 = G − F示', v: formatN(A.buoyN), c: C_RED },
    ]
    tiles.forEach((tl, i) => {
      const bx = PX + 12 + i * 67.5
      rr(ctx, bx, -66, 62, 46, 8)
      ctx.fillStyle = i === 2 ? '#FFEBEE' : '#F4F7FA'
      ctx.fill()
      ctx.strokeStyle = i === 2 ? '#EF9A9A' : '#CFD8DC'
      ctx.lineWidth = 1.1
      ctx.stroke()
      txt(ctx, tl.l, bx + 31, -51, { fs: 7.4, weight: 800, align: 'center', color: '#607D8B' })
      txt(ctx, tl.v, bx + 31, -32, { fs: 10.6, weight: 900, align: 'center', color: tl.c, font: MONO })
    })
    // 公式框
    rr(ctx, PX + 12, -8, PW - 24, 92, 8)
    ctx.fillStyle = '#FFF8E1'
    ctx.fill()
    ctx.strokeStyle = '#FFD54F'
    ctx.lineWidth = 1.2
    ctx.stroke()
    txt(ctx, 'F浮 = G − F示', PC, 10, { fs: 13, weight: 900, align: 'center', color: '#8A5A00' })
    txt(ctx, '= 2.70 N − 1.70 N', PC, 32, { fs: 10, weight: 800, align: 'center', color: '#6A4A12', font: MONO })
    txt(ctx, '= 1.00 N', PC, 54, { fs: 15.5, weight: 900, align: 'center', color: '#C62828', font: MONO })
    txt(ctx, '称重法：F浮 = G − F示（方向：竖直向上）', PC, 73, { fs: 8.2, weight: 800, align: 'center', color: '#8D6E63' })
    txt(ctx, '浮力的大小跟什么有关？', PC, 108, { fs: 10.4, weight: 800, align: 'center', color: '#37474F' })
    txt(ctx, '→ 看第 ② 步：溢水杯验证', PC, 130, { fs: 10, weight: 800, align: 'center', color: '#1565C0' })
    txt(ctx, 'F浮 等于排开的水重 G排 吗？', PC, 152, { fs: 9.2, weight: 700, align: 'center', color: '#78909C' })
    ctx.restore()
  }
}

/* ---------------- ② 溢水杯验证（四步测量，逐步出数） ---------------- */
function pose1(idx, local) {
  const st = archState({ blockId: 'alu100', liquidId: 'water', full: true })
  const base = {
    liquidId: 'water', blockId: 'alu100', full: true, cupLevel: 'full', parts: ALL,
    showLabels: false, bucketAt: 'bench', bucketWaterCm3: 0, pourK: 0,
  }
  if (idx === 0) return { ...base, blockAt: 'hook', readN: st.weightN, showRead: true }

  if (idx === 1) {
    // 0–0.36 s：物块从挂钩回到台面，同时小桶从台面提到挂钩；读数 0 → 0.30 N
    const e = easeInOut(clamp(local / 0.36))
    const moving = e < 1
    return {
      ...base,
      blockAt: 'bench',
      blockFree: moving ? { cx: lerp(ARCH_DYN.x, ARCH_BLOCK_HOME_X, e), topY: lerp(HOOK_TOP, BENCH_TOP, e), hang: e < 0.55 } : null,
      bucketAt: 'hook',
      bucketFree: moving ? { cx: lerp(ARCH_BUCKET.homeX, ARCH_DYN.x, e), rimY: lerp(ARCH_BUCKET.rimY, BUCKET_HOOK_RIM, e) } : null,
      readN: lerp(0, st.bucketN, easeInOut(clamp((local - 0.10) / 0.32))), showRead: true,
    }
  }

  if (idx === 2) {
    // 0–0.22 小桶回台面；0–0.30 物块从台面提到挂钩；0.30–0.58 下放到刚接触液面；
    // 0.58–1.18 慢慢浸没（读数 2.70 → 1.70 N）；1.10–2.05 溢出的水流入小桶
    const eB = easeInOut(clamp(local / 0.22))
    const bk = eB < 1 ? { cx: lerp(ARCH_DYN.x, ARCH_BUCKET.homeX, eB), rimY: lerp(BUCKET_HOOK_RIM, ARCH_BUCKET.rimY, eB) } : null
    if (local < 0.30) {
      const eUp = easeInOut(clamp(local / 0.30))
      return {
        ...base, blockAt: 'hook',
        blockFree: { cx: lerp(ARCH_BLOCK_HOME_X, ARCH_DYN.x, eUp), topY: lerp(BENCH_TOP, HOOK_TOP, eUp), hang: eUp > 0.55 },
        bucketFree: bk, bucketWaterCm3: 0,
        readN: lerp(st.bucketN, st.weightN, eUp), showRead: true,
      }
    }
    if (local < 0.58) {
      const eD = easeInOut(clamp((local - 0.30) / 0.28))
      return {
        ...base, blockAt: 'hook', blockFree: { cx: ARCH_DYN.x, topY: lerp(HOOK_TOP, CONTACT_TOP, eD), hang: true },
        bucketFree: bk, bucketWaterCm3: 0, readN: st.weightN, showRead: true,
      }
    }
    const im = easeInOut(clamp((local - 0.58) / 0.60))
    const fill = easeInOut(clamp((local - 1.10) / 0.95))
    return {
      ...base, blockAt: 'water', immersion: im,
      bucketFree: bk, bucketWaterCm3: st.collectedCm3 * fill,
      readN: st.weightN - st.buoyN * im, showRead: true,
      pourK: fill > 0.02 ? 1 : 0,
    }
  }

  // ④ 测桶 + 水总重：0–0.10 物块提出水面（读数 1.70 → 2.70 N）；0.10–0.42 物块回台面；
  // 0.04–0.44 小桶从台面提到挂钩；0.44–0.74 读数 0.30 → 1.30 N
  const p = clamp(local / STEP1_SD)
  let blk
  if (p < 0.10) {
    const e = easeInOut(p / 0.10)
    blk = { blockAt: 'water', blockFree: { cx: ARCH_DYN.x, topY: lerp(ARCH_CUP.waterY, HOOK_TOP, e), hang: true } }
  } else if (p < 0.42) {
    const e = easeInOut((p - 0.10) / 0.32)
    blk = { blockAt: 'bench', blockFree: { cx: lerp(ARCH_DYN.x, ARCH_BLOCK_HOME_X, e), topY: lerp(HOOK_TOP, BENCH_TOP, e), hang: p < 0.26 } }
  } else {
    blk = { blockAt: 'bench', blockFree: null }
  }
  const eL = easeInOut(clamp((p - 0.04) / 0.40))
  const bk = eL < 1 ? { cx: lerp(ARCH_BUCKET.homeX, ARCH_DYN.x, eL), rimY: lerp(ARCH_BUCKET.rimY, BUCKET_HOOK_RIM, eL) } : null
  let readN = 0
  if (p < 0.10) readN = lerp(st.springN, st.weightN, easeInOut(p / 0.10))
  else if (p >= 0.40) readN = lerp(st.bucketN, st.bucketFullN, easeInOut(clamp((p - 0.44) / 0.30)))
  return {
    ...base, ...blk, bucketAt: 'hook', bucketFree: bk,
    bucketWaterCm3: st.collectedCm3, readN, showRead: true,
  }
}

function drawStep1(ctx, st, clock) {
  const A = archState({ blockId: 'alu100', liquidId: 'water', full: true })
  const idx = st.stage
  fillBg(ctx)
  drawArchScene(ctx, { ...pose1(idx, st.local), t: clock })

  // 右侧：四步测量记录卡
  const PX = 112
  const PW = 226
  card(ctx, PX, -148, PW, 336, { r: 12, fill: 'rgba(255,255,255,0.97)' })
  txt(ctx, '📋 四步测量（铝块 · 水）', PX + 14, -127, { color: '#263238', fs: 11.4, weight: 800 })
  const rows = [
    { n: '①', label: 'G（空气中）', val: formatN(A.weightN), line: '弹簧测力计测物块重力 G', color: C_TEAL },
    { n: '②', label: 'G桶（空小桶）', val: formatN(A.bucketN), line: '先测空桶：先空后满', color: C_TEAL },
    { n: '③', label: 'F示（浸没）', val: formatN(A.springN), line: `F浮 = G − F示 = 2.70 − 1.70 = ${formatN(A.buoyN)}`, color: C_BLUE },
    { n: '④', label: 'G总（桶 + 水）', val: formatN(A.bucketFullN), line: `G排 = G总 − G桶 = 1.30 − 0.30 = ${formatN(A.displacedWeightN)}`, color: C_BLUE },
  ]
  // 每一步的读数要等该步动画真的测出来再“落账”，避免动画途中文字抢跑
  const settled = [
    idx >= 1 || st.local > 0.5,
    idx >= 2 || (idx === 1 && st.local > 0.42),
    idx >= 3 || (idx === 2 && st.local > 1.22),
    idx === 3 && st.local > 1.68,
  ]
  rows.forEach((r, i) => {
    const top = -104 + i * 54
    const on = idx === i
    const got = settled[i]
    if (on) {
      rr(ctx, PX + 6, top - 8, PW - 12, 44, 8)
      ctx.fillStyle = 'rgba(255,243,224,0.9)'
      ctx.fill()
    }
    ctx.beginPath()
    ctx.arc(PX + 20, top + 6, 8, 0, Math.PI * 2)
    ctx.fillStyle = got ? (on ? '#FB8C00' : '#546E7A') : '#CFD8DC'
    ctx.fill()
    txt(ctx, r.n, PX + 20, top + 6.6, { fs: 9, weight: 900, align: 'center', color: '#fff' })
    txt(ctx, r.label, PX + 33, top + 6.4, { fs: 9.6, weight: 800, color: got ? '#263238' : '#90A4AE' })
    txt(ctx, got ? r.val : '—', PX + PW - 10, top + 6.4, {
      fs: 11.2, weight: 900, align: 'right', color: got ? r.color : '#B0BEC5', font: MONO,
    })
    txt(ctx, got ? r.line : '待测…', PX + 33, top + 25, {
      fs: 8.2, weight: 800, color: i === 3 ? C_BLUE : i === 2 ? C_RED : '#78909C', font: i >= 2 && got ? MONO : FONT,
    })
  })
  // 比较框
  const bx = PX + 12
  const bw = PW - 24
  rr(ctx, bx, 112, bw, 58, 10)
  if (settled[3]) {
    ctx.fillStyle = '#E8F5E9'
    ctx.fill()
    ctx.strokeStyle = '#A5D6A7'
    ctx.lineWidth = 1.3
    ctx.stroke()
    txt(ctx, `F浮 = G排 = ${formatN(A.buoyN)}  ✓ 相等`, bx + bw / 2, 131, { fs: 12.4, weight: 900, align: 'center', color: '#1B5E20' })
    txt(ctx, '阿基米德原理：F浮 = G排 = ρ液·g·V排', bx + bw / 2, 153, { fs: 8.6, weight: 800, align: 'center', color: '#33691E' })
  } else {
    ctx.fillStyle = '#F4F7FA'
    ctx.fill()
    ctx.strokeStyle = '#DDE5ED'
    ctx.lineWidth = 1.1
    ctx.stroke()
    txt(ctx, idx === 3 ? '正在称量桶 + 水总重…' : '继续看：F浮 与 G排 相等吗？', bx + bw / 2, 133, { fs: 10, weight: 800, align: 'center', color: '#78909C' })
    if (idx !== 3) txt(ctx, '让溢出的水全部流入小桶，再测 G总', bx + bw / 2, 152, { fs: 8.4, weight: 700, align: 'center', color: '#90A4AE' })
  }
  // 溢水口提示（仅第③步接水时）
  if (idx === 2 && st.local > 1.1) {
    txt(ctx, '水从溢水口流入小桶 →', -102, 62, { fs: 9.4, weight: 800, color: '#0D4B6E', align: 'left' })
  }
}

/* ---------------- ③ 控制变量（只改一个量） ---------------- */
function drawStep2(ctx, st, clock) {
  const idx = st.stage
  const cfg = S2[idx]
  const cur = archState({ blockId: cfg.block, liquidId: cfg.liquid, full: true, immersion: cfg.im })
  fillBg(ctx)
  drawArchScene(ctx, {
    liquidId: cfg.liquid, blockId: cfg.block, full: true, cupLevel: 'full', parts: ALL, showLabels: false,
    blockAt: 'water', immersion: cfg.im, depthExtra: cfg.depth,
    bucketAt: 'bench', bucketWaterCm3: cur.collectedCm3,
    readN: cur.springN, showRead: true, pourK: 0, t: clock,
  })

  // 右侧：对照表 + 当前算式
  const PX = 114
  const PW = 226
  card(ctx, PX, -148, PW, 336, { r: 12, fill: 'rgba(255,255,255,0.97)' })
  txt(ctx, '📊 F浮 由什么决定？', PX + 14, -128, { color: '#263238', fs: 11.6, weight: 800 })
  txt(ctx, 'F浮 = ρ液 · g · V排', PX + 14, -110, { color: C_PURPLE, fs: 10.6, weight: 900 })
  S2.forEach((c, i) => {
    if (i > idx) return
    const sc = archState({ blockId: c.block, liquidId: c.liquid, full: true, immersion: c.im })
    const y = -90 + i * 22
    const on = i === idx
    rr(ctx, PX + 8, y - 10, PW - 16, 20, 6)
    ctx.fillStyle = on ? '#FFF3E0' : 'rgba(244,247,250,0.75)'
    ctx.fill()
    if (on) {
      ctx.strokeStyle = '#FFB74D'
      ctx.lineWidth = 1
      ctx.stroke()
    }
    txt(ctx, c.tag, PX + 14, y, { fs: 8.6, weight: on ? 900 : 700, color: on ? '#BF360C' : '#546E7A' })
    txt(ctx, formatN(sc.buoyN), PX + PW - 14, y, { fs: 9.6, weight: 900, align: 'right', color: C_RED, font: MONO })
  })
  // 当前算式
  const by = 72
  rr(ctx, PX + 12, by, PW - 24, 58, 8)
  ctx.fillStyle = '#FFF8E1'
  ctx.fill()
  ctx.strokeStyle = '#FFD54F'
  ctx.lineWidth = 1.1
  ctx.stroke()
  txt(ctx, `V排 = ${cur.displacedCm3} cm³   ρ液 = ${cur.rhoLiquid / 1000} g/cm³`, PX + PW / 2, by + 17, { fs: 8.8, weight: 800, align: 'center', color: '#6A4A12' })
  txt(ctx, `F浮 = ρ液·g·V排 = ${formatN(cur.buoyN)}`, PX + PW / 2, by + 40, { fs: 11.4, weight: 900, align: 'center', color: '#BF360C' })
  txt(ctx, '只由 ρ液 和 V排 决定', PX + PW / 2, 150, { fs: 10.4, weight: 900, align: 'center', color: '#2E7D32' })
  txt(ctx, '与物重、物块密度、浸没深度无关', PX + PW / 2, 170, { fs: 8.8, weight: 700, align: 'center', color: '#546E7A' })
}

/* ---------------- ④ 易错辨析（三张错误卡 + 规范金句） ---------------- */
const E3 = [
  { x: -336, title: 'A 溢水杯没装满', fn: drawNotFullSketch, lines: ['水面低于溢水口', '排开的水先留在杯里补空', '小桶接少了'], pill: 'G排 偏小 → F浮 > G排', t0: 0.35 },
  { x: -112, title: 'B 桶壁沾水', fn: drawWetBucketSketch, lines: ['水没倒净，桶壁挂水珠', '测得 G桶 偏大', 'G排 = G总 − G桶'], pill: 'G排 偏小 → F浮 > G排', t0: 1.15 },
  { x: 112, title: 'C 物块碰底 / 碰壁', fn: drawTouchSketch, lines: ['物块碰到杯底或蹭杯壁', '测力计示数 F示 偏小', 'F浮 = G − F示'], pill: 'F浮 偏大 → F浮 > G排', t0: 1.95 },
]

function drawStep3(ctx, t) {
  fillBg(ctx)
  E3.forEach((c) => {
    const k = clamp((t - c.t0) / 0.4)
    if (k <= 0) return
    ctx.save()
    ctx.globalAlpha = k
    ctx.translate(0, (1 - easeInOut(k)) * 14)
    const W = 224
    card(ctx, c.x, -150, W, 288, { r: 12, fill: 'rgba(255,255,255,0.97)', stroke: '#E3EAF2', lw: 1.3 })
    rr(ctx, c.x + 10, -140, W - 20, 26, 8)
    ctx.fillStyle = '#FFEBEE'
    ctx.fill()
    txt(ctx, `✗ ${c.title}`, c.x + W / 2, -126.6, { color: '#B71C1C', fs: 11.4, weight: 900, align: 'center' })
    ctx.save()
    ctx.translate(c.x + W / 2, -52)
    ctx.scale(0.8, 0.8)
    c.fn(ctx, 0, 0, 1)
    ctx.restore()
    c.lines.forEach((ln, i) => {
      txt(ctx, ln, c.x + W / 2, 12 + i * 21, { fs: 9.6, weight: 700, align: 'center', color: '#37474F' })
    })
    rr(ctx, c.x + 14, 88, W - 28, 28, 14)
    ctx.fillStyle = '#FFEBEE'
    ctx.fill()
    ctx.strokeStyle = '#EF9A9A'
    ctx.lineWidth = 1.1
    ctx.stroke()
    txt(ctx, c.pill, c.x + W / 2, 102.4, { fs: 10, weight: 900, align: 'center', color: '#B71C1C' })
    ctx.restore()
  })
  const kw = clamp((t - 2.9) / 0.45)
  if (kw > 0) {
    ctx.save()
    ctx.globalAlpha = kw
    card(ctx, -336, 143, 672, 44, { r: 10, fill: '#E8F5E9', stroke: '#A5D6A7', lw: 1.3 })
    txt(ctx, '规范操作：溢水杯装满水 · 物块不碰底壁 · 先测空桶再测总重  →  F浮 = G排 ✓', 0, 165.6, { fs: 11.2, weight: 900, align: 'center', color: '#1B5E20' })
    ctx.restore()
  }
}

/* ================================================================== */
/* 手机横屏 clean：左侧演示区铺满画布（顶部双轻卡 + 底部深色结论条）      */
/* ================================================================== */
const CLEAN_VIEW_W = 640
const CLEAN_TOP = -126
const CLEAN_K = 0.78
const CLEAN_TX = -72
const CLEAN_TY = 177 - 196 * CLEAN_K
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

function drawArchCleanBg(ctx) {
  const y0 = CLEAN_TY - 240 * CLEAN_K
  const bench = CLEAN_TY + 196 * CLEAN_K
  ctx.save()
  const g = ctx.createLinearGradient(0, y0, 0, bench)
  g.addColorStop(0, '#EDF4FA')
  g.addColorStop(1, '#F8FBFD')
  ctx.fillStyle = g
  ctx.fillRect(-320, -126, 640, bench + 126)
  const tg = ctx.createLinearGradient(0, bench, 0, bench + 10 * CLEAN_K)
  tg.addColorStop(0, '#E6C591')
  tg.addColorStop(0.5, '#D2A870')
  tg.addColorStop(1, '#B98B52')
  ctx.fillStyle = tg
  ctx.fillRect(-320, bench, 640, 10 * CLEAN_K)
  ctx.fillStyle = 'rgba(255,255,255,0.32)'
  ctx.fillRect(-320, bench, 640, 1.8 * CLEAN_K)
  const fg = ctx.createLinearGradient(0, bench + 10 * CLEAN_K, 0, 230)
  fg.addColorStop(0, '#AD7F49')
  fg.addColorStop(0.5, '#9A6D3A')
  fg.addColorStop(1, '#805A2B')
  ctx.fillStyle = fg
  ctx.fillRect(-320, bench + 10 * CLEAN_K, 640, 230 - (bench + 10 * CLEAN_K))
  ctx.restore()
}

function drawCleanMeter(ctx, readN) {
  const x = -182
  const y = -85
  const w = 50
  const h = 23
  rr(ctx, x, y, w, h, 6)
  ctx.fillStyle = '#10261C'
  ctx.fill()
  ctx.strokeStyle = '#5FCF8B'
  ctx.lineWidth = 1.2
  ctx.stroke()
  cleanTxt(ctx, formatN(readN), x + w / 2, y + h / 2 + 0.5, { fs: 10.6, weight: 900, color: '#B8F5CD', font: MONO })
}

function withArchRig(ctx, fn) {
  ctx.save()
  ctx.translate(CLEAN_TX, CLEAN_TY)
  ctx.scale(CLEAN_K, CLEAN_K)
  fn()
  ctx.restore()
}

/* 右侧大卡：步骤①（猜一猜 / 揭晓） */
function drawArchCleanStep0Card(ctx, st, A) {
  const X = -78
  const Y = -84
  const W = 392
  const H = 258
  card(ctx, X, Y, W, H, { r: 12, fill: 'rgba(255,255,255,0.97)', stroke: '#E3EAF2', lw: 1.3 })
  const cx = X + W / 2
  if (!st.showAns) {
    cleanTxt(ctx, '🤔', cx, -47, { fs: 23, align: 'center' })
    cleanTxt(ctx, '浸入水中后，测力计示数怎么变？', cx, -11, { fs: 14.2, weight: 900, color: '#37474F' })
    const opts = ['A 变大', 'B 变小', 'C 不变']
    opts.forEach((o, i) => {
      const bx = cx - 166 + i * 113
      rr(ctx, bx, 15, 106, 38, 9)
      ctx.fillStyle = '#F4F7FA'
      ctx.fill()
      ctx.strokeStyle = '#CFD8DC'
      ctx.lineWidth = 1.2
      ctx.stroke()
      cleanTxt(ctx, o, bx + 53, 34.5, { fs: 12.2, weight: 800, color: '#607D8B' })
    })
    cleanTxt(ctx, '先猜一猜，再点下方「演示」→', cx, 82, { fs: 11.2, weight: 700, color: '#90A4AE' })
    cleanTxt(ctx, '盯住弹簧测力计的指针和数字', cx, 105, { fs: 11.0, weight: 700, color: '#90A4AE' })
    cleanTxt(ctx, '小提示：浮力方向竖直向上', cx, 137, { fs: 10.4, weight: 700, color: '#B0BEC5' })
    return
  }
  ctx.save()
  ctx.globalAlpha = st.reveal
  cleanTxt(ctx, '示数变小了！', cx, -57, { fs: 18.6, weight: 900, color: '#E65100' })
  cleanTxt(ctx, '✓ 水给铝块一个竖直向上的浮力', cx, -33, { fs: 10.6, weight: 800, color: '#2E7D32' })
  const tiles = [
    { l: 'G 空气中', v: formatN(A.weightN), c: C_TEAL },
    { l: 'F示 浸没', v: formatN(A.springN), c: C_BLUE },
    { l: 'F浮 = G − F示', v: formatN(A.buoyN), c: C_RED },
  ]
  tiles.forEach((tl, i) => {
    const bx = X + 14 + i * 123
    rr(ctx, bx, -15, 114, 52, 9)
    ctx.fillStyle = i === 2 ? '#FFEBEE' : '#F4F7FA'
    ctx.fill()
    ctx.strokeStyle = i === 2 ? '#EF9A9A' : '#CFD8DC'
    ctx.lineWidth = 1.1
    ctx.stroke()
    cleanFitTxt(ctx, tl.l, bx + 57, 2, 102, { fs: 10.2, weight: 800, color: '#607D8B', minFs: 10.0 })
    cleanTxt(ctx, tl.v, bx + 57, 23, { fs: 13.2, weight: 900, color: tl.c, font: MONO })
  })
  rr(ctx, X + 14, 47, W - 28, 82, 9)
  ctx.fillStyle = '#FFF8E1'
  ctx.fill()
  ctx.strokeStyle = '#FFD54F'
  ctx.lineWidth = 1.2
  ctx.stroke()
  cleanTxt(ctx, 'F浮 = G − F示', cx, 63, { fs: 13.4, weight: 900, color: '#8A5A00' })
  cleanTxt(ctx, '= 2.70 N − 1.70 N', cx, 83, { fs: 11.4, weight: 800, color: '#6A4A12', font: MONO })
  cleanTxt(ctx, '= 1.00 N', cx, 106, { fs: 17.6, weight: 900, color: '#C62828', font: MONO })
  cleanTxt(ctx, '称重法：浮力方向竖直向上', cx, 122, { fs: 10.2, weight: 800, color: '#8D6E63' })
  cleanTxt(ctx, '浮力的大小跟什么有关？→ 看第②步溢水杯验证', cx, 151, { fs: 10.8, weight: 800, color: '#1565C0' })
  ctx.restore()
}

/* 右侧大卡：步骤②（四步测量） */
function drawArchCleanStep1Card(ctx, st, A) {
  const X = -78
  const Y = -84
  const W = 392
  const H = 258
  card(ctx, X, Y, W, H, { r: 12, fill: 'rgba(255,255,255,0.97)', stroke: '#E3EAF2', lw: 1.3 })
  const idx = st.stage
  cleanTxt(ctx, '📋 四步测量（铝块 · 水）', X + 14, -66, { fs: 12.2, weight: 800, color: '#263238', align: 'left' })
  const rows = [
    { n: '①', label: 'G（空气中）', val: formatN(A.weightN), line: '弹簧测力计测物块重力 G', color: C_TEAL },
    { n: '②', label: 'G桶（空小桶）', val: formatN(A.bucketN), line: '先测空桶：先空后满', color: C_TEAL },
    { n: '③', label: 'F示（浸没）', val: formatN(A.springN), line: `F浮 = G − F示 = 2.70 − 1.70 = ${formatN(A.buoyN)}`, color: C_BLUE },
    { n: '④', label: 'G总（桶 + 水）', val: formatN(A.bucketFullN), line: `G排 = G总 − G桶 = 1.30 − 0.30 = ${formatN(A.displacedWeightN)}`, color: C_BLUE },
  ]
  const settled = [
    idx >= 1 || st.local > 0.5,
    idx >= 2 || (idx === 1 && st.local > 0.42),
    idx >= 3 || (idx === 2 && st.local > 1.22),
    idx === 3 && st.local > 1.68,
  ]
  rows.forEach((r, i) => {
    const top = -50 + i * 43
    const on = idx === i
    const got = settled[i]
    if (on) {
      rr(ctx, X + 8, top - 2, W - 16, 40, 8)
      ctx.fillStyle = 'rgba(255,243,224,0.9)'
      ctx.fill()
    }
    ctx.beginPath()
    ctx.arc(X + 28, top + 10, 8, 0, Math.PI * 2)
    ctx.fillStyle = got ? (on ? '#FB8C00' : '#546E7A') : '#CFD8DC'
    ctx.fill()
    cleanTxt(ctx, r.n, X + 28, top + 10.5, { fs: 9.6, weight: 900, color: '#fff' })
    cleanTxt(ctx, r.label, X + 42, top + 10, { fs: 10.8, weight: 800, color: got ? '#263238' : '#90A4AE', align: 'left' })
    cleanTxt(ctx, got ? r.val : '—', X + W - 14, top + 10, {
      fs: 13.0, weight: 900, color: got ? r.color : '#B0BEC5', align: 'right', font: MONO,
    })
    cleanTxt(ctx, got ? r.line : '待测…', X + 42, top + 29, {
      fs: 10.2, weight: 800, color: i === 3 ? C_BLUE : i === 2 ? C_RED : '#78909C',
      font: i >= 2 && got ? MONO : CLEAN_FONT, align: 'left',
    })
  })
  const bx = X + 12
  const bw = W - 24
  rr(ctx, bx, 134, bw, 36, 9)
  if (settled[3]) {
    ctx.fillStyle = '#E8F5E9'
    ctx.fill()
    ctx.strokeStyle = '#A5D6A7'
    ctx.lineWidth = 1.3
    ctx.stroke()
    cleanTxt(ctx, `F浮 = G排 = ${formatN(A.buoyN)} ✓ 相等`, bx + bw / 2, 146, { fs: 13.6, weight: 900, color: '#1B5E20' })
    cleanTxt(ctx, '阿基米德原理：F浮 = G排 = ρ液·g·V排', bx + bw / 2, 162, { fs: 10.2, weight: 800, color: '#33691E' })
  } else {
    ctx.fillStyle = '#F4F7FA'
    ctx.fill()
    ctx.strokeStyle = '#DDE5ED'
    ctx.lineWidth = 1.1
    ctx.stroke()
    cleanTxt(ctx, idx === 3 ? '正在称量桶 + 水总重…' : '继续看：F浮 与 G排 相等吗？', bx + bw / 2, 146, { fs: 11.4, weight: 800, color: '#78909C' })
    cleanTxt(ctx, '让溢出的水全部流入小桶，再测 G总', bx + bw / 2, 162, { fs: 10.2, weight: 700, color: '#90A4AE' })
  }
}

/* 右侧大卡：步骤③（7 组对照） */
function drawArchCleanStep2Card(ctx, st) {
  const idx = st.stage
  const cfg = S2[idx]
  const cur = archState({ blockId: cfg.block, liquidId: cfg.liquid, full: true, immersion: cfg.im })
  const X = -78
  const Y = -84
  const W = 392
  const H = 258
  card(ctx, X, Y, W, H, { r: 12, fill: 'rgba(255,255,255,0.97)', stroke: '#E3EAF2', lw: 1.3 })
  cleanTxt(ctx, '📊 F浮 由什么决定？', X + 14, -65, { fs: 12.2, weight: 800, color: '#263238', align: 'left' })
  cleanTxt(ctx, `第 ${idx + 1}/7 组`, X + W - 14, -65, { fs: 10.4, weight: 800, color: '#607D8B', align: 'right' })
  cleanTxt(ctx, 'F浮 = ρ液 · g · V排', X + 14, -43, { fs: 12.6, weight: 900, color: C_PURPLE, align: 'left' })
  S2.forEach((c, i) => {
    if (i > idx) return
    const sc = archState({ blockId: c.block, liquidId: c.liquid, full: true, immersion: c.im })
    const y = -30 + i * 23
    const on = i === idx
    rr(ctx, X + 10, y - 10, W - 20, 20, 6)
    ctx.fillStyle = on ? '#FFF3E0' : 'rgba(244,247,250,0.75)'
    ctx.fill()
    if (on) {
      ctx.strokeStyle = '#FFB74D'
      ctx.lineWidth = 1
      ctx.stroke()
    }
    cleanTxt(ctx, c.tag, X + 18, y, { fs: 10.4, weight: on ? 900 : 700, color: on ? '#BF360C' : '#546E7A', align: 'left' })
    cleanTxt(ctx, formatN(sc.buoyN), X + W - 18, y, { fs: 11.0, weight: 900, color: C_RED, align: 'right', font: MONO })
  })
  rr(ctx, X + 12, 137, W - 24, 33, 8)
  ctx.fillStyle = '#FFF8E1'
  ctx.fill()
  ctx.strokeStyle = '#FFD54F'
  ctx.lineWidth = 1.1
  ctx.stroke()
  cleanTxt(ctx, `V排 = ${cur.displacedCm3} cm³   ρ液 = ${cur.rhoLiquid / 1000} g/cm³`, X + W / 2, 147, { fs: 10.4, weight: 800, color: '#6A4A12' })
  cleanTxt(ctx, `F浮 = ρ液·g·V排 = ${formatN(cur.buoyN)}`, X + W / 2, 161.5, { fs: 12.6, weight: 900, color: '#BF360C' })
}

/* 步骤④：三张易错卡（clean 重绘小示意图） */
const CLEAN_E3 = [
  { title: 'A 溢水杯没装满', lines: ['水面低于溢水口', '排开的水先留在杯里补空', '小桶接少了'], pill: 'G排 偏小 → F浮 > G排', t0: 0.35 },
  { title: 'B 桶壁沾水', lines: ['水没倒净，桶壁挂水珠', '测得 G桶 偏大', 'G排 = G总 − G桶'], pill: 'G排 偏小 → F浮 > G排', t0: 1.15 },
  { title: 'C 物块碰底 / 碰壁', lines: ['物块碰到杯底或蹭杯壁', '测力计示数 F示 偏小', 'F浮 = G − F示'], pill: 'F浮 偏大 → F浮 > G排', t0: 1.95 },
]

function drawArchCleanErrSketch(ctx, idx, cx, cy) {
  ctx.save()
  if (idx === 0) {
    rr(ctx, cx - 34, cy - 28, 56, 54, 5)
    ctx.fillStyle = 'rgba(226,242,251,0.72)'
    ctx.fill()
    ctx.strokeStyle = '#78909C'
    ctx.lineWidth = 1.8
    ctx.stroke()
    rr(ctx, cx - 31, cy - 2, 50, 26, 3)
    ctx.fillStyle = '#9FD0EA'
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(cx + 21, cy - 24)
    ctx.lineTo(cx + 38, cy - 16)
    ctx.lineTo(cx + 38, cy - 9)
    ctx.lineTo(cx + 21, cy - 13)
    ctx.strokeStyle = '#78909C'
    ctx.lineWidth = 1.7
    ctx.stroke()
    ctx.setLineDash([4, 3])
    ctx.strokeStyle = '#C62828'
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.moveTo(cx - 32, cy - 18)
    ctx.lineTo(cx + 30, cy - 18)
    ctx.stroke()
    ctx.setLineDash([])
    ctx.strokeStyle = '#C62828'
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.moveTo(cx - 2, cy - 15)
    ctx.lineTo(cx - 2, cy - 5)
    ctx.moveTo(cx - 6, cy - 9)
    ctx.lineTo(cx - 2, cy - 5)
    ctx.lineTo(cx + 2, cy - 9)
    ctx.stroke()
  } else if (idx === 1) {
    ctx.strokeStyle = '#607D8B'
    ctx.lineWidth = 2.2
    ctx.beginPath()
    ctx.moveTo(cx - 19, cy - 10)
    ctx.quadraticCurveTo(cx, cy - 36, cx + 19, cy - 10)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(cx - 20, cy - 10)
    ctx.lineTo(cx - 15, cy + 28)
    ctx.quadraticCurveTo(cx - 14, cy + 31, cx - 10, cy + 31)
    ctx.lineTo(cx + 10, cy + 31)
    ctx.quadraticCurveTo(cx + 14, cy + 31, cx + 15, cy + 28)
    ctx.lineTo(cx + 20, cy - 10)
    ctx.closePath()
    ctx.fillStyle = '#DCE6EE'
    ctx.fill()
    ctx.strokeStyle = '#78909C'
    ctx.lineWidth = 1.5
    ctx.stroke()
    ctx.beginPath()
    ctx.ellipse(cx, cy - 10, 20, 4.2, 0, 0, Math.PI * 2)
    ctx.fillStyle = '#90A4AE'
    ctx.fill()
    const drops = [[-11, 2, 2.3], [0, 8, 2.6], [10, 3, 2.1], [-6, 20, 2.4], [6, 23, 2.2], [14, 14, 1.9]]
    ctx.fillStyle = '#42A5F5'
    drops.forEach(([dx, dy, r]) => {
      ctx.beginPath()
      ctx.moveTo(cx + dx, cy + dy - r * 1.7)
      ctx.quadraticCurveTo(cx + dx + r, cy + dy, cx + dx, cy + dy + r)
      ctx.quadraticCurveTo(cx + dx - r, cy + dy, cx + dx, cy + dy - r * 1.7)
      ctx.fill()
    })
  } else {
    rr(ctx, cx - 35, cy - 27, 58, 55, 5)
    ctx.fillStyle = 'rgba(226,242,251,0.72)'
    ctx.fill()
    ctx.strokeStyle = '#78909C'
    ctx.lineWidth = 1.8
    ctx.stroke()
    rr(ctx, cx - 32, cy - 14, 52, 39, 3)
    ctx.fillStyle = '#9FD0EA'
    ctx.fill()
    rr(ctx, cx - 12, cy + 8, 21, 19, 3)
    ctx.fillStyle = '#9AA6B2'
    ctx.fill()
    ctx.strokeStyle = '#607D8B'
    ctx.lineWidth = 1.3
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(cx - 2, cy + 8)
    ctx.lineTo(cx - 2, cy - 27)
    ctx.strokeStyle = '#607D8B'
    ctx.lineWidth = 1.2
    ctx.stroke()
    ctx.setLineDash([3, 2])
    ctx.strokeStyle = '#D32F2F'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(cx - 16, cy + 28)
    ctx.lineTo(cx + 12, cy + 28)
    ctx.stroke()
    ctx.setLineDash([])
    ctx.strokeStyle = '#D32F2F'
    ctx.lineWidth = 3.2
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(cx + 24, cy - 31)
    ctx.lineTo(cx + 38, cy - 17)
    ctx.moveTo(cx + 38, cy - 31)
    ctx.lineTo(cx + 24, cy - 17)
    ctx.stroke()
  }
  ctx.restore()
}

function drawArchCleanStep3(ctx, t) {
  drawArchCleanBg(ctx)
  const active = t > 0.01 && t < 2.9
    ? (t >= CLEAN_E3[2].t0 ? 2 : t >= CLEAN_E3[1].t0 ? 1 : t >= CLEAN_E3[0].t0 ? 0 : -1)
    : -1
  const W = 202
  CLEAN_E3.forEach((c, i) => {
    const x = -311 + i * 210
    const isOn = active === i
    card(ctx, x, -86, W, 222, { r: 12, fill: 'rgba(255,255,255,0.97)', stroke: isOn ? '#FB8C00' : '#E3EAF2', lw: isOn ? 2.2 : 1.3 })
    rr(ctx, x + 9, -78, W - 18, 25, 8)
    ctx.fillStyle = '#FFEBEE'
    ctx.fill()
    cleanFitTxt(ctx, `✗ ${c.title}`, x + W / 2, -65.2, W - 28, { fs: 11.6, weight: 900, color: '#B71C1C' })
    drawArchCleanErrSketch(ctx, i, x + W / 2, -15)
    c.lines.forEach((ln, k) => {
      cleanTxt(ctx, ln, x + W / 2, 46 + k * 19, { fs: 10.2, weight: 700, color: '#37474F' })
    })
    rr(ctx, x + 12, 100, W - 24, 23, 11.5)
    ctx.fillStyle = '#FFEBEE'
    ctx.fill()
    ctx.strokeStyle = '#EF9A9A'
    ctx.lineWidth = 1.1
    ctx.stroke()
    cleanFitTxt(ctx, c.pill, x + W / 2, 111.8, W - 36, { fs: 10.4, weight: 900, color: '#B71C1C' })
  })
  card(ctx, -311, 144, 622, 40, { r: 10, fill: '#E8F5E9', stroke: '#A5D6A7', lw: 1.3 })
  cleanFitTxt(ctx, '规范操作：溢水杯装满水 · 物块不碰底壁 · 先测空桶再测总重 → F浮 = G排 ✓', 0, 164.5, 590, { fs: 11.4, weight: 900, color: '#1B5E20' })
}

function drawArchCleanStep0(ctx, st, clock) {
  const A = archState({ blockId: 'alu100', liquidId: 'water', full: true })
  const readN = A.weightN - A.buoyN * st.im
  drawArchCleanBg(ctx)
  withArchRig(ctx, () => {
    const inWater = st.im > 0.02
    drawArchScene(ctx, {
      liquidId: 'water', blockId: 'alu100', full: true, cupLevel: 'full', parts: ALL, t: clock, showLabels: false,
      blockAt: inWater ? 'water' : 'hook', immersion: st.im,
      blockFree: inWater ? null : { cx: ARCH_DYN.x, topY: lerp(HOOK_TOP, CONTACT_TOP, st.lower ?? 1), hang: true },
      bucketAt: 'bench', bucketWaterCm3: 0,
      readN, showRead: true, pourK: 0,
    })
  })
  drawCleanMeter(ctx, readN)
  drawArchCleanStep0Card(ctx, st, A)
}

function drawArchCleanStep1(ctx, st, clock) {
  const p = pose1(st.stage, st.local)
  drawArchCleanBg(ctx)
  withArchRig(ctx, () => drawArchScene(ctx, { ...p, t: clock }))
  drawCleanMeter(ctx, p.readN)
  drawArchCleanStep1Card(ctx, st, archState({ blockId: 'alu100', liquidId: 'water', full: true }))
}

function drawArchCleanStep2(ctx, st, clock) {
  const cfg = S2[st.stage]
  const cur = archState({ blockId: cfg.block, liquidId: cfg.liquid, full: true, immersion: cfg.im })
  drawArchCleanBg(ctx)
  withArchRig(ctx, () => {
    drawArchScene(ctx, {
      liquidId: cfg.liquid, blockId: cfg.block, full: true, cupLevel: 'full', parts: ALL, showLabels: false,
      blockAt: 'water', immersion: cfg.im, depthExtra: cfg.depth,
      bucketAt: 'bench', bucketWaterCm3: cur.collectedCm3,
      readN: cur.springN, showRead: true, pourK: 0, t: clock,
    })
  })
  drawCleanMeter(ctx, cur.springN)
  drawArchCleanStep2Card(ctx, st)
}

function drawArchCleanScene(ctx, st, step, clock) {
  if (step === 0) {
    drawArchCleanStep0(ctx, st, clock)
    drawCleanTop(ctx, '① 称重法：浸入水中，示数怎么变？', !st.showAns ? '先猜一猜：示数怎么变？' : '示数变小了！F浮 = 1.00 N', st.showAns ? 'warn' : 'info')
    drawCleanSummary(ctx, '称重法：F浮 = G − F示 = 2.70 N − 1.70 N = 1.00 N（方向竖直向上）')
  } else if (step === 1) {
    drawArchCleanStep1(ctx, st, clock)
    const idx = st.stage
    const settled3 = idx === 3 && st.local > 1.68
    const stageTxt = ['测物块重力 G', '测空桶重力 G桶', '测浸没示数 F示', '测桶 + 水总重 G总'][idx]
    drawCleanTop(ctx, '② 溢水杯验证：F浮 等于 G排 吗？', settled3 ? 'F浮 = G排 = 1.00 N ✓' : `第 ${idx + 1}/4 步：${stageTxt}`, settled3 ? 'ok' : 'info')
    drawCleanSummary(ctx, '装满溢水杯：F浮 = G − F示 = 1.00 N；G排 = G总 − G桶 = 1.00 N → F浮 = G排 ✓')
  } else if (step === 2) {
    drawArchCleanStep2(ctx, st, clock)
    const cfg = S2[st.stage]
    drawCleanTop(ctx, '③ 控制变量：F浮 由什么决定？', `第 ${st.stage + 1}/7 组：${cfg.tag}`, 'info')
    drawCleanSummary(ctx, 'F浮 = ρ液·g·V排：只由 ρ液 和 V排 决定，与物重、物块密度、浸没深度无关')
  } else {
    drawArchCleanStep3(ctx, st.t || 0)
    drawCleanTop(ctx, '④ 易错辨析：三个验证失败的原因', '装满 · 不碰底壁 · 先空桶后总重', 'warn')
    drawCleanSummary(ctx, '易错：没装满 → G排 偏小 · 桶壁沾水 → G排 偏小 · 碰底碰壁 → F浮 偏大')
  }
}

function drawScene(ctx, st, step, clock, clean = false) {
  if (clean) {
    drawArchCleanScene(ctx, st, step, clock)
    return
  }
  // 先画各步场景（rig 内 drawLabWall 为不透明全幅墙面），再画顶栏与底栏，避免墙面盖住 chips 行
  let foot = ''
  if (step === 0) {
    drawStep0(ctx, st, clock)
    foot = '称重法：F浮 = G − F示 = 2.70 N − 1.70 N = 1.00 N（铝块 100 cm³ 浸没水中）'
  } else if (step === 1) {
    drawStep1(ctx, st, clock)
    foot = '溢水杯装满水：F浮 = G − F示 = 1.00 N；G排 = G总 − G桶 = 1.00 N → F浮 = G排 ✓'
  } else if (step === 2) {
    drawStep2(ctx, st, clock)
    foot = 'F浮 = ρ液·g·V排：ρ液 越大、V排 越大，F浮 越大；与物重、深度无关'
  } else {
    drawStep3(ctx, st.t || 0)
    foot = '易错：没装满 → G排 偏小 · 桶壁沾水 → G排 偏小 · 碰底碰壁 → F浮 偏大'
  }
  drawTopBar(ctx, TOP_TITLE[step], STEPS.map((x) => x.short), step, RIGHT_TIP[step])
  drawBottom(ctx, foot, 'good')
}

/* ================================================================== */
export default function ArchimedesPrincipleScene() {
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
      const key = `${s.step}|${st.done ? 1 : 0}|${st.stage != null ? st.stage : ''}|${st.showAns ? 1 : 0}|${s.run ? Math.floor(s.t * 24) : 0}`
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
    '▶ 演示：铝块浸没水中，示数怎么变',
    '▶ 演示：四步测量 F浮 与 G排',
    '▶ 演示：7 组对照看 F浮 由什么决定',
    '▶ 演示：三个易错点 + 规范金句',
  ]
  const PRIMARY_RUN = [
    '正在演示：示数变小了…',
    '正在演示：G → G桶 → 浸没 → G总…',
    '正在演示：7 组对照逐一读数…',
    '正在演示：易错点辨析…',
  ]
  const primaryLabel = !s.run ? PRIMARY_IDLE[step] : done ? '↺ 再演示一次' : PRIMARY_RUN[step]
  const CLEAN_IDLE = [
    '▶ 演示：浸没水中看示数',
    '▶ 演示：四步测 F浮 与 G排',
    '▶ 演示：7 组对照读数',
    '▶ 演示：三个易错点',
  ]
  const CLEAN_RUN = [
    '正在演示：浸没中…',
    '正在演示：四步测量…',
    '正在演示：7 组对照…',
    '正在演示：易错辨析…',
  ]
  const cleanPrimaryLabel = !s.run ? CLEAN_IDLE[step] : done ? '↺ 再演示一次' : CLEAN_RUN[step]

  const A0 = archState({ blockId: 'alu100', liquidId: 'water', full: true })
  const s2cur = S2[Math.min(st.stage ?? 0, S2.length - 1)]
  const A2 = archState({ blockId: s2cur.block, liquidId: s2cur.liquid, full: true, immersion: s2cur.im })
  // 步骤②实时栏与（画布里的）四步记录卡同一节拍：读数测出来才显示
  const s1st = st.stage ?? 0
  const s1l = st.local ?? 0
  const s1Show = {
    f: s1st >= 3 || (s1st === 2 && s1l > 1.22),
    g: s1st === 3 && s1l > 1.68,
  }

  const liveItems = compact
    ? (step === 0
      ? [
        ['示数 F示', st.showAns ? formatN(A0.springN) : formatN(A0.weightN), C_BLUE],
        ['浮力 F浮', st.showAns ? formatN(A0.buoyN) : '—', C_RED],
        ['方法', 'F浮 = G − F示', C_TEAL],
      ]
      : step === 1
        ? [
          ['F示', s1Show.f ? formatN(A0.springN) : '—', C_BLUE],
          ['F浮', s1Show.f ? formatN(A0.buoyN) : '—', C_RED],
          ['G排', s1Show.g ? formatN(A0.displacedWeightN) : '—', C_TEAL],
        ]
        : step === 2
          ? [
            ['V排', `${A2.displacedCm3} cm³`, C_BLUE],
            ['F浮', formatN(A2.buoyN), C_RED],
            ['规律', 'ρ液·V排 决定', C_GREEN],
          ]
          : [
            ['A 没装满', 'G排偏小', C_ORANGE],
            ['B 桶沾水', 'G排偏小', C_RED],
            ['C 碰底壁', 'F浮偏大', C_PURPLE],
          ])
    : (step === 0
      ? [
        ['G / F示', `${formatN(A0.weightN)} / ${st.showAns ? formatN(A0.springN) : '—'}`, C_BLUE],
        ['F浮 = G − F示', st.showAns ? `${formatN(A0.buoyN)} 向上` : '—', C_RED],
        ['现象', st.showAns ? '示数变小' : '—', C_ORANGE],
      ]
      : step === 1
        ? [
          ['F浮 = G − F示', s1Show.f ? formatN(A0.buoyN) : '—', C_RED],
          ['G排 = G总 − G桶', s1Show.g ? formatN(A0.displacedWeightN) : '—', C_BLUE],
          ['比较', s1Show.g ? 'F浮 = G排 ✓' : '—', C_GREEN],
        ]
        : step === 2
          ? [
            ['当前条件', s2cur.tag, C_BLUE],
            ['V排 / ρ液', `${A2.displacedCm3} cm³ / ${A2.rhoLiquid / 1000} g/cm³`, C_PURPLE],
            ['F浮 = ρ液·g·V排', formatN(A2.buoyN), C_RED],
          ]
          : [
            ['A 没装满', 'G排 偏小 → F浮 > G排', C_ORANGE],
            ['B 桶壁沾水', 'G桶 偏大 → G排 偏小', C_RED],
            ['C 碰底 / 碰壁', 'F示 偏小 → F浮 偏大', C_PURPLE],
          ])

  const footNote = compact
    ? '口径：g = 10 N/kg · ρ水 1.0 / 酒精 0.8 / 盐水 1.1 g/cm³ · G桶 = 0.30 N · 测力计 0–5 N'
    : '口径：g = 10 N/kg，ρ水 = 1000、ρ酒精 = 800、ρ盐水 = 1100 kg/m³；铝 ρ = 2700、铁 ρ = 7900 kg/m³；G桶 = 0.30 N；测力计 0–5 N（分度 0.2 N）；溢水杯未装满时按“缺额 40 cm³”教学示意。F浮 = G − F示 = G排 = G总 − G桶 = ρ液·g·V排。'
  const readNow = Math.round((A0.weightN - A0.buoyN * (st.im || 0)) * 100) / 100
  const buoyNow = Math.round(A0.buoyN * (st.im || 0) * 100) / 100
  const s1gotG = s1st >= 1 || (s1st === 0 && s1l > 0.5)
  const s1gotB = s1st >= 2 || (s1st === 1 && s1l > 0.42)
  const s1gotF = s1st >= 3 || (s1st === 2 && s1l > 1.22)
  const s1gotT = s1st === 3 && s1l > 1.68
  const liveItemsClean = step === 0
    ? [
      ['示数 F示', formatN(readNow), C_BLUE],
      ['浮力 F浮', formatN(buoyNow), C_RED],
      ['物重 G', formatN(A0.weightN), C_TEAL],
      ['状态', !s.run ? '待演示' : st.done ? '示数变小' : st.im > 0.02 ? '浸没中' : '下放中', C_ORANGE],
    ]
    : step === 1
      ? [
        ['G / G桶', `${s1gotG ? '2.70' : '—'} / ${s1gotB ? '0.30' : '—'} N`, C_TEAL],
        ['F示 浸没', s1gotF ? '1.70 N' : '—', C_BLUE],
        ['浮力 F浮', s1gotF ? '1.00 N' : '—', C_RED],
        ['G排', s1gotT ? '1.00 N' : '—', C_BLUE],
      ]
      : step === 2
        ? [
          ['ρ液', `${A2.rhoLiquid / 1000} g/cm³`, C_PURPLE],
          ['V排', `${A2.displacedCm3} cm³`, C_BLUE],
          ['F浮', formatN(A2.buoyN), C_RED],
          ['组别', `${(st.stage ?? 0) + 1} / 7`, C_GREEN],
        ]
        : [
          ['A 没装满', 'G排偏小', C_ORANGE],
          ['B 桶沾水', 'G排偏小', C_RED],
          ['C 碰底壁', 'F浮偏大', C_PURPLE],
          ['规范操作', '装满·不碰壁', C_GREEN],
        ]
  const title = '阿基米德原理'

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
        <NbArchimedesLab key={labKey} />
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
            <canvas ref={canvasRef} style={{ ...styles.canvasAbs, ...(cleanLandscape ? styles.canvasAbsClean : null) }} />
          </div>
        </div>

        <aside className="scene-side" data-mp-keep="1" style={{ ...styles.side, ...(compact ? (portrait ? styles.sideStack : styles.sideCompact) : null) }}>
          <div style={{ ...styles.sideScroll, ...(cleanLandscape ? styles.sideScrollCompact : null) }}>
            <div style={{ ...styles.panelHead, ...(cleanLandscape ? styles.panelHeadCompact : null) }}>
              <div>
                <div style={{ ...styles.panelTitle, ...(compact ? { fontSize: 14 } : null) }}>{cleanLandscape ? '🧪 阿基米德原理' : compact ? '阿基米德原理' : '🧪 阿基米德原理（验证 F浮 = G排）'}</div>
                {!cleanLandscape && <div style={styles.panelSub}>{compact ? '称重法 · 溢水杯 · 控制变量' : '称重法 + 溢水杯验证 + 控制变量 + 易错辨析'}</div>}
              </div>
              <span style={styles.badge}>八年级</span>
            </div>

            {(!compact || cleanLandscape) && (
              <div style={cleanLandscape ? { ...styles.stepRow, ...styles.stepRowCompact } : styles.stepRow}>
                {STEPS.map((item, i) => (
                  <button
                    key={item.short}
                    type="button"
                    data-step={i}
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
                style={{ ...styles.primary, ...styles.primaryClean, ...(running ? styles.busy : null), marginTop: 8 }}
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
  stepBtn: { flex: '1 1 21%', border: '1px solid #CFD8DC', background: '#FAFCFE', color: '#546E7A', borderRadius: 7, padding: '7px 2px', fontSize: 9.8, cursor: 'pointer', whiteSpace: 'nowrap' },
  stepOn: { flex: '1 1 21%', border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 7, padding: '7px 2px', fontSize: 9.8, fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' },
  stepRowCompact: { display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: 5, marginBottom: 8 },
  stepBtnClean: { flex: 'none', minWidth: 0, width: '100%', boxSizing: 'border-box', padding: '8px 2px', fontSize: 10.8, lineHeight: '16px', minHeight: 32, overflow: 'hidden' },
  stepOnClean: { flex: 'none', minWidth: 0, width: '100%', boxSizing: 'border-box', padding: '8px 2px', fontSize: 10.8, lineHeight: '16px', minHeight: 32, overflow: 'hidden' },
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
  primaryClean: { padding: '8px 6px', fontSize: 11.5, lineHeight: '1.3', boxSizing: 'border-box' },
  busy: { opacity: 0.62, cursor: 'default' },
  footNote: { marginTop: 6, fontSize: 10, color: '#90A4AE', textAlign: 'center' },
}