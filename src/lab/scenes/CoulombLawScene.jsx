import React, { useRef, useEffect, useState, useCallback } from 'react'
import { flushSync } from 'react-dom'
import SceneShell from '../ui/SceneShell'
import RichText from '../ui/RichText'
import { useStageLayout } from '../utils/stageLayout'
import { canvasLocal } from '../utils/pointerPos'
import {
  Q_A, Q_B, R_POINTS, force, thetaDeg, thetaDrawDeg, uN, MG, GAIN, THETA_DRAW_MAX,
} from './coulombLawModel.js'
import {
  CGS, cgLayout, cgStage, cgGeom, rigPoints,
  drawSpace, drawDesk, drawBase, drawPost, drawClamp, drawBeam, drawBeamScale,
  drawInsulator, drawSphere, drawThread, drawAngle, drawProtractor, drawRuler,
  drawForces, drawPill, drawTableCard, drawGraph,
  drawTorsionInset, drawBanner, drawHead, rr, txt, hexA,
} from './coulombRig.js'

/**
 * CoulombLawScene — 库仑定律探究（悬线偏角法）· 电学第 14 项 / 高中电磁学第 1 项
 *
 *   Tab1 📊 实验演示（暗场四步）：
 *     ① 认器材与电性：铁架台（横杆带 cm 刻度）→ 绝缘支柱 + 固定球 A → 丝线悬挂小球 B → 钢尺 → 量角器；
 *        同种相斥（B 被推开）与异种相吸（B 被拉近）当场对照
 *     ② 控制变量·改电荷量：r = 10 cm、Q = 60 nC 固定，q = 2/4/6/8 nC ⇒ F = 108/216/324/432 μN
 *     ③ 控制变量·改距离：Q = 60 nC、q = 6 nC 固定，r = 30/20/15/10 cm ⇒ F = 36/81/144/324 μN
 *     ④ 结论与物理学史：两条路线（kQq/r² 与 mg·tanθ）互验 + 库仑扭秤 + F = kQ₁Q₂/r² + 易错
 *
 *   Tab2 🔧 自己动手（1:1 实物台，自绘 Canvas 三阶段）：
 *     ① 组装：器材栏 5 件（铁架台 / 绝缘支柱 / 带电球 A / 悬挂小球 B / 钢尺）点一下装到虚线位
 *     ② 测量：可调 Q、q、r 与电性，读实时偏角 θ 与力 F，一条一条记进记录表
 *     ③ 作图：F–q 直线与 F–1/r² 直线过原点拟合，斜率给出 k 的量级
 *
 *   物理口径唯一来源：coulombLawModel.js（k = 9.0e9、m = 0.5 g ⇒ mg = 4.9e-3 N、
 *   Q ∈ [20,100] nC、q ∈ [2,8] nC、r ∈ [5,30] cm、F = kQq/r²、θ = arctan(F/mg)）。
 *   图示偏角按 GAIN = 4 线性放大并封顶 40°，面板里的 θ、F 一律是真实值。
 */

const f1 = (v) => v.toFixed(1)
const f2 = (v) => v.toFixed(2)
const degTxt = (v) => `${f2(v)}°`

/* ==================== 时间轴 ==================== */
const DUR = [8.8, 9.2, 9.6, 9.4]
const TL0 = { P: [0.7, 1.8, 2.9, 4.0, 5.1], FLIP: 6.4, SUM: 7.6 }
const TL1 = { ROWS: [1.2, 3.1, 5.0, 6.9] }
const TL2 = { ROWS: [1.2, 3.4, 5.6, 7.8] }
const TL3 = { ROUTE: [1.0, 2.6, 4.2], TOR: 6.0, CONC: 7.4 }

const TOP_TITLE = [
  '① 认器材与电性：铁架台（横杆带刻度）→ 绝缘支柱 + 固定球 A → 丝线悬挂小球 B → 钢尺 → 量角器',
  '② 控制变量·改电荷量：r = 10 cm、Q = 60 nC 不动，只改 B 球电量 q',
  '③ 控制变量·改距离：Q = 60 nC、q = 6 nC 不动，只改球心距 r',
  '④ 结论：两条路线互验 —— F = kQ₁Q₂/r²，k = 9.0×10⁹ N·m²/C²',
]
const STEPS = [{ short: '① 认器材' }, { short: '② 改电量' }, { short: '③ 改距离' }, { short: '④ 结论' }]

const STEP_CANVAS = [
  [
    '悬线偏角法：B 球被静电力推开（或拉近），悬线偏离竖直方向一个角度 θ',
    'B 球受三个力：重力 mg（竖直向下）、悬线拉力 T（沿丝线）、静电力 F（沿两球连线）—— 三力平衡',
    '于是 tanθ = F / mg：偏角越大，静电力越大，看不见的力被“放大”成看得见的角度',
    'A 球立在绝缘支柱上（电荷不漏到铁架台），B 球用丝线悬挂 —— 两个都是轻质导电球，可看成点电荷',
  ],
  [
    '控制变量：r = 10 cm、A 球电量 Q = 60 nC 都锁死，只改 B 球电量 q',
    `q = 2 → 4 → 6 → 8 nC：F = ${uN(force(60, 2, 10))} → ${uN(force(60, 4, 10))} → ${uN(force(60, 6, 10))} → ${uN(force(60, 8, 10))} μN，偏角同步变大`,
    'F/q 恒为 54 μN/nC —— 力与电荷量成正比（F ∝ q）',
    '注意 θ 并不与 F 严格成正比：真正正比于 F 的是 tanθ（本页 θ 都很小，两者近似相等）',
  ],
  [
    '控制变量：Q = 60 nC、q = 6 nC 锁死，只改球心距 r',
    `r = 30 → 20 → 15 → 10 cm：F = ${uN(force(60, 6, 30))} → ${uN(force(60, 6, 20))} → ${uN(force(60, 6, 15))} → ${uN(force(60, 6, 10))} μN`,
    'r 减半（20 → 10 cm），F 变 4 倍 —— 力与距离的二次方成反比（F ∝ 1/r²）',
    'F·r² 恒为 3.24 μN·m²：这个乘积不变，就是“平方反比”最直接的证据',
  ],
  [
    '路线一：直接用 kQ₁Q₂/r² 算出 F；路线二：读偏角 θ，用 mg·tanθ 反算 F —— 两条路线误差 < 1%',
    'F = kQ₁Q₂/r²：电荷量乘积越大、距离越近，力越大；同种电荷相斥、异种相吸',
    '1785 年库仑用扭秤把力放大成悬丝扭转角，第一次定量测出这个平方反比律',
    '结论：真空中两个静止点电荷之间的作用力 F = kQ₁Q₂/r²，k = 9.0×10⁹ N·m²/C²',
  ],
]

/* ==================== 六栏文案 ==================== */
const LESSON = {
  purpose: '用**悬线偏角法**把看不见的静电力放大成看得见的偏角，定量探究**库仑力与电荷量、距离**的关系，得到库仑定律。',
  principle: [
    '**① 三力平衡**：悬挂的 B 球受重力 mg、悬线拉力 T、静电力 F，三力平衡 ⇒ **tanθ = F / mg**。',
    '**② 力的读数**：F = mg·tanθ，m = 0.5 g ⇒ mg = 4.9×10⁻³ N；θ 越大，F 越大。',
    '**③ 控制变量**：先锁 r、Q 只改 q（看 F ∝ q），再锁 Q、q 只改 r（看 F ∝ 1/r²）。',
    '**④ 定律**：F = k·Q₁Q₂/r²，k = 9.0×10⁹ N·m²/C²。',
  ].join('\n'),
  apparatus: [
    '**① 铁架台**：铸铁底座 + 立杆 + 横杆（下沿带 cm 刻度，读悬点位置）。',
    '**② 绝缘支柱 + 固定球 A**：聚四氟支柱托住 Ø26 mm 铝球，电荷不漏到铁架台。',
    '**③ 悬挂小球 B**：Ø10 mm 轻质导电球，200 mm 丝线挂在横杆上，可沿横杆平移改 r。',
    '**④ 钢尺 + 量角器**：钢尺 300 mm（1 mm 分度）量球心距 r；量角器读悬线偏角 θ。',
    'Tab2 器材栏里就是这 5 件（铁架台 / 绝缘支柱 / 带电球 A / 悬挂小球 B / 钢尺）。',
  ].join('\n'),
  steps: [
    [
      '点「▶ 演示」：**铁架台 → 绝缘支柱 + A 球 → 悬挂小球 B → 钢尺 → 量角器** 依次高亮。',
      '看 B 球三个力：mg 向下、T 沿丝线、F 沿两球连线，三力平衡后悬线停在偏角 θ 处。',
      '此时 A、B 带**同种电荷**：B 被推开，悬线向左偏（远离 A 球）。',
      '演示后半段把 B 球换成**异种电荷**：B 被拉近，悬线向右偏 —— 同种相斥、异种相吸。',
    ],
    [
      '先锁住 **r = 10 cm、Q = 60 nC**（控制变量：只改一个量）。',
      `把 B 球电量依次调成 **q = 2 / 4 / 6 / 8 nC**：F = ${uN(force(60, 2, 10))} / ${uN(force(60, 4, 10))} / ${uN(force(60, 6, 10))} / ${uN(force(60, 8, 10))} μN。`,
      '看右表：每加 1 nC，F 就加 54 μN —— **F/q 恒定**，说明 F 与 q 成正比。',
      '偏角同步变大（θ = 1.26° → 5.04°），但别把“θ 翻 4 倍”当结论：正比于 F 的是 tanθ。',
    ],
    [
      '换成锁住 **Q = 60 nC、q = 6 nC**，只改球心距 r。',
      `r = **30 / 20 / 15 / 10 cm**：F = ${uN(force(60, 6, 30))} / ${uN(force(60, 6, 20))} / ${uN(force(60, 6, 15))} / ${uN(force(60, 6, 10))} μN。`,
      'r 由 20 减到 10 cm（减半），F 由 81 变 324 μN（**4 倍**）—— F ∝ 1/r²。',
      '看右表最后一列：F·r² 一直是 3.24 μN·m²，不随 r 变。',
    ],
    [
      '路线一：用 **F = kQ₁Q₂/r²** 直接算；路线二：读偏角用 **F = mg·tanθ** 反算，两条路线对齐。',
      '归纳成一条定律：**F = k·Q₁Q₂/r²**，k = 9.0×10⁹ N·m²/C²（静电力常量）。',
      '历史：1785 年库仑用**扭秤**把力放大成悬丝扭转角，第一次定量验证平方反比。',
      '同种电荷相斥、异种电荷相吸；两个电荷受到的力等大反向（牛顿第三定律）。',
    ],
  ],
  notes: [
    [
      'A 球必须立在**绝缘支柱**上：直接放铁架台上，电荷顺着金属跑掉。',
      '丝线要**轻且不导电**：用棉线 / 丝线，不用金属丝，否则 B 球电荷也被导走。',
      '⚠ 本页图示偏角按 **4 倍**放大画（真实 θ 只有 1°~5°，肉眼几乎看不出）；面板上的 θ 是真实值。',
    ],
    [
      '必须**控制变量**：改 q 时 r、Q 不能动，否则说不清是谁让 F 变的。',
      '电荷量成倍增加在实际操作里很难做到，教材用“相同小球接触分电荷”的办法；本页直接给档位。',
      '⚠ 不要用“θ 与 q 成正比”下结论：只有小角度时 tanθ ≈ θ 才让它看起来像正比。',
    ],
    [
      'r 是**两球球心距**，不是两球表面间距，也不是悬点到 A 球的水平距离。',
      '球心距越小误差越大：球太近时电荷重新分布，点电荷模型失效（本页最小 5 cm ≈ 2 倍球径）。',
      '⚠ 读数要等 B 球**静止**再读，摆动中读的是瞬时值。',
    ],
    [
      '库仑定律只适用于**真空中的静止点电荷**；空气可近似当真空。',
      '两个电荷之间的力是**一对**作用力与反作用力，大小相等、方向相反，别只算一个。',
      '⚠ k 是常量，不是“每个电荷自己的系数”；单位制不同 k 的数值不同（本页用国际单位制）。',
    ],
  ],
  conclusion: [
    [
      '悬线偏角法：**tanθ = F/mg**，偏角把静电力放大成可从量角器读出的角度。',
      '同种电荷相斥（B 被推开）、异种电荷相吸（B 被拉近）。',
    ],
    [
      `r、Q 固定时 F ∝ q：q = 2/4/6/8 nC ⇒ F = ${uN(force(60, 2, 10))}/${uN(force(60, 4, 10))}/${uN(force(60, 6, 10))}/${uN(force(60, 8, 10))} μN。`,
      'F/q = 54 μN/nC 恒定。',
    ],
    [
      `Q、q 固定时 F ∝ 1/r²：r = 30/20/15/10 cm ⇒ F = ${uN(force(60, 6, 30))}/${uN(force(60, 6, 20))}/${uN(force(60, 6, 15))}/${uN(force(60, 6, 10))} μN。`,
      'F·r² = 3.24 μN·m² 恒定；r 减半，F 变 4 倍。',
    ],
    [
      '**F = k·Q₁Q₂/r²**，k = 9.0×10⁹ N·m²/C²；方向沿两电荷连线，同种相斥、异种相吸。',
      '两条路线（公式 / 偏角反算）误差 < 1%。',
    ],
  ],
  primaryIdle: ['▶ 演示：认器材与电性', '▶ 演示：改电荷量', '▶ 演示：改距离', '▶ 演示：结论与扭秤'],
  primaryDone: ['↺ 再看一遍', '↺ 再看一遍', '↺ 再看一遍', '↺ 再看一遍'],
}

const FOOT_FULL = `口径：k = 9.0×10⁹ N·m²/C²、m = 0.5 g ⇒ mg = 4.9×10⁻³ N、Q = 60 nC、q = 2~8 nC、r = 5~30 cm；F = kQq/r²、θ = arctan(F/mg)。图示偏角 = ${GAIN}θ（封顶 ${THETA_DRAW_MAX}°），面板 θ 为真实值。Tab2 同一套口径，可自由改 Q / q / r 并作图。`
const FOOT_COMPACT = `k = 9.0×10⁹、mg = 4.9×10⁻³ N；F = kQq/r²、tanθ = F/mg。图示偏角 4θ（封顶 ${THETA_DRAW_MAX}°），读数为真实值。`

const TAB1 = '📊 实验演示'
const TAB2 = '🔧 自己动手'
const RIGHT_TIP = '人教版必修三 · 第九章 静电场 · 第 2 节 库仑定律'

/* ==================== 音效 ==================== */
let _ac = null
function ding(kind = 'ok') {
  try {
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return
    if (!_ac) _ac = new AC()
    const ac = _ac
    if (ac.state === 'suspended') ac.resume()
    const t0 = ac.currentTime
    const o = ac.createOscillator()
    const g = ac.createGain()
    o.type = 'sine'
    o.frequency.setValueAtTime(kind === 'warn' ? 320 : 680, t0)
    o.frequency.exponentialRampToValueAtTime(kind === 'warn' ? 210 : 1020, t0 + 0.08)
    g.gain.setValueAtTime(0.0001, t0)
    g.gain.exponentialRampToValueAtTime(0.05, t0 + 0.02)
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.16)
    o.connect(g)
    g.connect(ac.destination)
    o.start(t0)
    o.stop(t0 + 0.18)
  } catch (e) { /* 静音环境忽略 */ }
}

/* ==================== 状态机 ==================== */
function stateOf(step, t, st) {
  let q = 6
  let Q = 60
  let r = 10
  let sB = 1
  if (step === 0) {
    sB = t >= TL0.FLIP ? -1 : 1
  } else if (step === 1) {
    const i = TL1.ROWS.filter((x) => t >= x).length - 1
    q = Q_B[Math.max(0, Math.min(Q_B.length - 1, i))]
  } else if (step === 2) {
    const i = TL2.ROWS.filter((x) => t >= x).length - 1
    r = R_POINTS[Math.max(0, Math.min(R_POINTS.length - 1, i))].rCm
  }
  const m = st.man
  if (m) {
    if (typeof m.q === 'number') q = m.q
    if (typeof m.Q === 'number') Q = m.Q
    if (typeof m.r === 'number') r = m.r
    if (typeof m.sB === 'number') sB = m.sB
  }
  const absQ = Math.abs(q)
  return {
    q, Q, r, sB,
    F: force(Q, absQ, r),
    theta: thetaDeg(Q, absQ, r),
    thetaDraw: thetaDrawDeg(Q, absQ, r),
    repels: sB > 0,
    status: sB > 0 ? '同种电荷相斥' : '异种电荷相吸',
  }
}

/* ==================== Tab1 画布 ==================== */
function drawStage1(ctx, W, H, st, ui) {
  drawSpace(ctx, W, H)
  const L = cgLayout(W, H)
  const all = cgStage(L)
  const cardW = st.step >= 1 ? Math.min(214, all.w * 0.40) : 0
  const rigStage = cardW
    ? { ...all, x1: all.x1 - cardW - 14, w: all.x1 - cardW - 14 - all.x0 }
    : all
  rigStage.cx = (rigStage.x0 + rigStage.x1) / 2
  const g = cgGeom(rigStage)
  const hangX = CGS.aX - ui.r
  const pts = rigPoints(g, { hangX, thetaDraw: ui.thetaDraw, signB: ui.sB })
  const s = g.s

  drawHead(ctx, all, TOP_TITLE[st.step], STEP_CANVAS[st.step][0])

  drawDesk(ctx, g)
  drawBase(ctx, pts)
  drawPost(ctx, pts)
  drawBeam(ctx, pts)
  drawBeamScale(ctx, pts)
  drawClamp(ctx, pts)
  drawInsulator(ctx, pts)
  drawSphere(ctx, pts.a.x, pts.a.y, pts.a.r, { sign: 1, tint: 'silver', glow: 0.3 })
  drawThread(ctx, pts)
  drawSphere(ctx, pts.b.x, pts.b.y, pts.b.r, { sign: ui.sB, tint: 'gold', glow: 0.5 })

  /* 球与标签分开画：A 标签在球上方，B 标签在球左上，互不压线 */
  const fsB = Math.max(7.4, 0.62 * s)
  txt(ctx, 'A  Q = 60 nC', pts.a.x, pts.a.y - pts.a.r - Math.max(11, 1.15 * s), {
    color: '#EAF2FB', fs: Math.max(8.2, 0.7 * s), align: 'center', weight: 800,
  })
  txt(ctx, `B  q = ${Math.abs(ui.q)} nC`, pts.b.x - pts.b.r - 6, pts.b.y - fsB * 1.35, {
    color: '#FFE9B8', fs: fsB, align: 'right', weight: 800,
  })

  if (st.step === 0 || st.step === 2) drawProtractor(ctx, pts, { alpha: 0.9 })
  drawAngle(ctx, pts)
  if (st.step === 0 || st.step === 3) drawForces(ctx, pts, { s })
  drawRuler(ctx, pts, { rCm: ui.r })

  /* 读数：不再用大药丸压画面，改成贴着弧与箭头的小字（真实值） */
  const fsL = Math.max(7.6, 0.64 * s)
  const aMid = (Math.PI / 2 + Math.atan2(pts.b.y - pts.hang.y, pts.b.x - pts.hang.x)) / 2
  const arcR = Math.min(5.2 * s, 70)
  txt(ctx, `θ = ${degTxt(ui.theta)}`, pts.hang.x + Math.cos(aMid) * (arcR + 10), pts.hang.y + Math.sin(aMid) * (arcR + 10), {
    color: '#FFD98A', fs: fsL, align: 'center', weight: 800,
  })

  if (st.step === 0) {
    /* 顶部空档做「器材图例」，说明画布上的 ①~⑤ 徽标 */
    const LEG = [
      ['①', '铁架台', '#9CCC65'], ['②', '横杆（印 cm 刻度）', '#4FC3F7'],
      ['③', '绝缘支柱 + 球 A', '#FFB74D'], ['④', '丝线 + 球 B', '#FFD54F'], ['⑤', '钢尺 300 mm', '#B39DDB'],
    ]
    let lx = all.x0 + 10
    const ly = all.top + 16
    for (const [n, name, c] of LEG) {
      ctx.font = `800 ${Math.max(8.4, 0.66 * s)}px sans-serif`
      const w = ctx.measureText(`${n} ${name}`).width + 18
      ctx.fillStyle = 'rgba(12,21,32,0.92)'
      rr(ctx, lx, ly - 9, w, 18, 9)
      ctx.fill()
      ctx.strokeStyle = hexA(c, 0.45)
      ctx.lineWidth = 0.9
      ctx.stroke()
      txt(ctx, `${n} ${name}`, lx + 9, ly, { color: hexA(c, 0.98), fs: Math.max(8.4, 0.66 * s), weight: 800 })
      lx += w + 8
    }
    /* 不再拉长引线（横穿画面），改用编号徽标 + 标题行图例 */
    const badge = (x, y, n, color) => {
      const R = Math.max(7.4, 0.74 * s)
      ctx.save()
      ctx.fillStyle = hexA(color, 0.92)
      ctx.beginPath()
      ctx.arc(x, y, R, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = 'rgba(8,14,22,0.65)'
      ctx.lineWidth = 1
      ctx.stroke()
      ctx.restore()
      txt(ctx, `${n}`, x, y, { color: '#08121C', fs: R * 1.15, align: 'center', weight: 900 })
    }
    badge(pts.post.x + Math.max(20, 2 * s), pts.Y(1.4), 1, '#9CCC65')
    badge(pts.X(3.6), pts.Y(30.2), 2, '#4FC3F7')
    badge(pts.ins.x + pts.ins.w + Math.max(7, 0.7 * s), pts.Y(5.4), 3, '#FFB74D')
    badge(pts.hang.x + (pts.b.x - pts.hang.x) * 0.55 + Math.max(9, 0.9 * s), pts.hang.y + (pts.b.y - pts.hang.y) * 0.55, 4, '#FFD54F')
    badge(pts.X(13.2), pts.Y(7.2), 5, '#B39DDB')
    drawBanner(ctx, all.cx, all.bot - 12, all.w * 0.8,
      ui.sB > 0 ? '同种电荷相斥：B 球被推开，悬线向左偏' : '异种电荷相吸：B 球被拉近，悬线向右偏',
      { color: ui.sB > 0 ? '#FFC94D' : '#7BD88F', fs: Math.max(9, 0.72 * s) })
  }

  if (st.step === 1 || st.step === 2) {
    const cardX = all.x1 - cardW
    let y = all.top + 2
    if (st.step === 1) {
      const rows = Q_B.map((qq) => [`${qq}`, `${uN(force(60, qq, 10))}`, `${f2(thetaDeg(60, qq, 10))}`, `${f1((force(60, qq, 10) * 1e6) / qq)}`])
      const hi = Q_B.indexOf(Math.abs(ui.q))
      const h = drawTableCard(ctx, cardX, y, cardW, ['q/nC', 'F/μN', 'θ/°', 'F/q'], rows, {
        highlight: st.t >= TL1.ROWS[0] ? Math.max(0, hi) : -1,
        foot: 'F/q = 54.0 μN/nC 恒定 ⇒ F ∝ q',
        accent: '#FFC94D',
        fs: Math.max(7.4, 0.6 * s),
        rowH: Math.max(14, 1.15 * s),
      })
      y += h + 22
      drawGraph(ctx, cardX, y, cardW, Math.min(126, all.h * 0.3), {
        title: 'F – q（Q、r 不变）',
        xLabel: 'q / nC',
        yLabel: 'F / μN',
        pts: Q_B.map((qq) => [qq, uN(force(60, qq, 10))]),
        slope: uN(force(60, 1, 10)),
        xMax: 8,
        accent: '#FFC94D',
        note: '过原点直线',
      })
    } else {
      const rows = R_POINTS.map((p) => [`${p.rCm}`, `${Math.round(1 / ((p.rCm / 100) ** 2))}`, `${uN(p.F)}`, `${f2(p.F * 1e6 * (p.rCm / 100) ** 2)}`])
      const hi = R_POINTS.findIndex((p) => p.rCm === ui.r)
      const h = drawTableCard(ctx, cardX, y, cardW, ['r/cm', '1/r²/(m⁻²)', 'F/μN', 'F·r²'], rows, {
        highlight: st.t >= TL2.ROWS[0] ? Math.max(0, hi) : -1,
        foot: 'F·r² = 3.24 μN·m² 恒定 ⇒ F ∝ 1/r²',
        accent: '#5FCBEE',
        fs: Math.max(7.4, 0.6 * s),
        rowH: Math.max(14, 1.15 * s),
      })
      y += h + 22
      drawGraph(ctx, cardX, y, cardW, Math.min(126, all.h * 0.3), {
        title: 'F – 1/r²（Q、q 不变）',
        xLabel: '1/r² / m⁻²',
        yLabel: 'F / μN',
        pts: R_POINTS.map((p) => [1 / ((p.rCm / 100) ** 2), uN(p.F)]),
        slope: uN(9e9 * 60e-9 * 6e-9),
        xMax: 110,
        accent: '#5FCBEE',
        note: '过原点直线',
      })
    }
    drawBanner(ctx, all.cx, all.bot - 10, all.w * 0.74,
      st.step === 1 ? 'F ∝ q：电荷量翻倍，力也翻倍' : 'F ∝ 1/r²：距离减半，力变 4 倍',
      { color: st.step === 1 ? '#FFC94D' : '#5FCBEE', fs: Math.max(9, 0.72 * s) })
  }

  if (st.step === 3) {
    const cardX = all.x1 - cardW
    let y = all.top + 2
    const rows = [2, 4, 8].map((qq) => {
      const Fv = force(60, qq, 10)
      /* 走“读盘”路线：θ 只能读到 0.01°，用读数反算才有真实误差 */
      const thRead = Math.round(thetaDeg(60, qq, 10) * 100) / 100
      const back = MG * Math.tan((thRead * Math.PI) / 180)
      return [`${qq}`, `${uN(Fv)}`, `${uN(back)}`, `${f2(Math.abs(back - Fv) / Fv * 100)}%`]
    })
    const h = drawTableCard(ctx, cardX, y, cardW, ['q/nC', 'kQq/r²', 'mg·tanθ', '误差'], rows, {
      foot: '两条路线误差 < 1%', accent: '#7BD88F', fs: Math.max(7.6, 0.6 * s), rowH: Math.max(14, 1.2 * s),
    })
    y += h + 20
    drawTorsionInset(ctx, cardX + cardW / 2, y + Math.min(92, all.h * 0.2), cardW, { fs: Math.max(7.4, 0.58 * s) })
    if (st.t >= TL3.CONC) {
      drawBanner(ctx, all.cx, all.bot - 10, all.w * 0.82, 'F = k·Q₁Q₂/r²　（k = 9.0×10⁹ N·m²/C²）', { color: '#7BD88F', fs: Math.max(10, 0.86 * s) })
    }
  }
  return ui
}

/* ==================== Tab2 画布 ==================== */
const T2_ITEMS = [
  { key: 'base', name: '铁架台', desc: '底座 + 立杆 + 横杆' },
  { key: 'ins', name: '绝缘支柱', desc: '聚四氟 Ø10×80 mm' },
  { key: 'a', name: '带电球 A', desc: '铝球 Ø26 mm（固定）' },
  { key: 'b', name: '悬挂小球 B', desc: 'Ø10 mm + 丝线 200 mm' },
  { key: 'ruler', name: '钢尺', desc: '300 mm，1 mm 分度' },
]

function ghostSlots(ctx, pts, inst, g) {
  const s = g.s
  const dash = (x, y, w, h, r, label) => {
    ctx.save()
    ctx.setLineDash([4, 4])
    ctx.strokeStyle = 'rgba(140,180,220,0.55)'
    ctx.lineWidth = 1.1
    rr(ctx, x, y, w, h, r)
    ctx.stroke()
    ctx.restore()
    if (label) txt(ctx, label, x + w / 2, y + h / 2, { color: 'rgba(170,205,235,0.78)', fs: Math.max(9, 0.8 * s), align: 'center', weight: 800 })
  }
  if (!inst.base) {
    dash(pts.base.x0, pts.base.y0 - 1, pts.base.x1 - pts.base.x0, pts.base.y1 - pts.base.y0 + 2, 4, '① 铁架台')
    dash(pts.post.x - pts.post.w / 2 - 3, pts.post.yTop, pts.post.w + 6, pts.post.yBot - pts.post.yTop, 3, '')
    dash(pts.beam.x0, pts.beam.y - pts.beam.d / 2 - 4, pts.beam.x1 - pts.beam.x0, pts.beam.d + 8, 3, '')
  }
  if (!inst.ins) dash(pts.ins.x - pts.ins.w, pts.ins.yTop - 2, pts.ins.w * 2, pts.ins.yBot - pts.ins.yTop + 4, 3, '② 绝缘支柱')
  if (!inst.a) {
    ctx.save()
    ctx.setLineDash([4, 4])
    ctx.strokeStyle = 'rgba(140,180,220,0.55)'
    ctx.beginPath()
    ctx.arc(pts.a.x, pts.a.y, pts.a.r + 2, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
    txt(ctx, '③ A 球', pts.a.x, pts.a.y - pts.a.r - 10, { color: 'rgba(170,205,235,0.82)', fs: Math.max(8.6, 0.72 * s), align: 'center', weight: 800 })
  }
  if (!inst.b) {
    ctx.save()
    ctx.setLineDash([4, 4])
    ctx.strokeStyle = 'rgba(140,180,220,0.55)'
    ctx.beginPath()
    ctx.moveTo(pts.hang.x, pts.hang.y)
    ctx.lineTo(pts.b.x, pts.b.y)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(pts.b.x, pts.b.y, pts.b.r + 2, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
    txt(ctx, '④ B 球 + 丝线', pts.b.x, pts.b.y + pts.b.r + 13, { color: 'rgba(170,205,235,0.82)', fs: Math.max(8.6, 0.72 * s), align: 'center', weight: 800 })
  }
  if (!inst.ruler) dash(pts.ruler.x0, pts.ruler.y - 2, pts.ruler.x1 - pts.ruler.x0, pts.ruler.h + 4, 3, '⑤ 钢尺')
}

function drawInstalled(ctx, pts, inst, rCm, signB, qA = null, qB = null) {
  if (inst.base) {
    drawBase(ctx, pts)
    drawPost(ctx, pts)
    drawBeam(ctx, pts)
    drawBeamScale(ctx, pts)
    drawClamp(ctx, pts)
  }
  if (inst.ins) drawInsulator(ctx, pts)
  if (inst.a) {
    drawSphere(ctx, pts.a.x, pts.a.y, pts.a.r, { sign: 1, tint: 'silver', glow: 0.35 })
    const lac = qA === null ? 'A' : `A  Q = ${qA} nC`
    const lafs = Math.max(8, 0.64 * pts.s)
    ctx.font = `800 ${lafs}px sans-serif`
    const wide = ctx.measureText(lac).width / 2 + 4 > pts.ruler.x1 - pts.a.x
    txt(ctx, lac, wide ? pts.ruler.x1 - 4 : pts.a.x, pts.a.y - pts.a.r - Math.max(10, 1.0 * pts.s), {
      color: '#EAF2FB', fs: lafs, align: wide ? 'right' : 'center', weight: 800,
    })
  }
  if (inst.b) {
    drawThread(ctx, pts)
    drawSphere(ctx, pts.b.x, pts.b.y, pts.b.r, { sign: signB, tint: 'gold', glow: 0.5 })
    txt(ctx, qB === null ? 'B' : `B  q = ${qB} nC`, pts.b.x - pts.b.r - 5, pts.b.y - Math.max(7, 0.7 * pts.s), {
      color: '#FFE9B8', fs: Math.max(7.6, 0.58 * pts.s), align: 'right', weight: 800,
    })
  }
  if (inst.ruler) drawRuler(ctx, pts, { rCm })
}

function drawStage2(ctx, W, H, st2) {
  drawSpace(ctx, W, H)
  const L = cgLayout(W, H)
  const all = cgStage(L, { top: 62, bot: 38 })
  const graphMode = st2.stage === 3
  const rightW = graphMode ? all.w * 0.46 : 0
  const sub = graphMode
    ? { ...all, x1: all.x1 - rightW - 12, w: all.w - rightW - 12 }
    : all
  sub.cx = (sub.x0 + sub.x1) / 2
  const g = cgGeom(sub)
  const s = g.s
  const inst = st2.inst
  const hangX = CGS.aX - st2.r
  const thetaDraw = thetaDrawDeg(st2.Q, Math.abs(st2.q), st2.r)
  const pts = rigPoints(g, { hangX, thetaDraw, signB: st2.sB })

  const cnt = T2_ITEMS.filter((it) => inst[it.key]).length
  drawHead(
    ctx,
    all,
    st2.stage === 1 ? '① 组装装置：点右侧器材，装到虚线位' : st2.stage === 2 ? '② 测量取点：拖悬点改 r，点 B 球换电性' : '③ 作图验证：F–q 与 F–1/r² 都过原点',
    st2.stage === 1
      ? `已装 ${cnt}/5 件 —— 五件齐了才能开始测量`
      : st2.stage === 2
        ? '读数一律为真实值（图示偏角 ×4 只为看清）'
        : '用自己记录的点，验证 F ∝ q 与 F ∝ 1/r²',
  )

  drawDesk(ctx, g)
  if (st2.stage === 1) ghostSlots(ctx, pts, inst, g)
  drawInstalled(ctx, pts, inst, st2.r, st2.sB, st2.Q, Math.abs(st2.q))

  if (st2.stage >= 2) {
    drawProtractor(ctx, pts, { alpha: 0.85 })
    drawAngle(ctx, pts)
    drawForces(ctx, pts, { s: s * 0.86 })
    if (st2.inst.ruler) drawRuler(ctx, pts, { rCm: st2.r })
    const F = force(st2.Q, Math.abs(st2.q), st2.r)
    const th = thetaDeg(st2.Q, Math.abs(st2.q), st2.r)
    const fsP = Math.max(8, 0.62 * s)
    drawPill(ctx, sub.x0 + Math.max(58, 4.4 * s), all.top + 14, `θ = ${degTxt(th)}`, { bg: 'rgba(255,201,77,0.16)', color: '#FFD98A', border: 'rgba(255,201,77,0.5)', fs: fsP })
    drawPill(ctx, sub.x0 + Math.max(160, 12 * s), all.top + 14, `F = ${uN(F)} μN`, { bg: 'rgba(95,203,238,0.14)', color: '#9BE0F5', border: 'rgba(95,203,238,0.5)', fs: fsP })
    drawPill(ctx, sub.x0 + Math.max(268, 20 * s), all.top + 14, st2.sB > 0 ? '同种相斥' : '异种相吸', {
      bg: st2.sB > 0 ? 'rgba(255,201,77,0.14)' : 'rgba(123,216,143,0.14)',
      color: st2.sB > 0 ? '#FFD98A' : '#9BE5AA',
      border: st2.sB > 0 ? 'rgba(255,201,77,0.45)' : 'rgba(123,216,143,0.45)',
      fs: fsP,
    })
  }

  if (graphMode) {
    const gx = all.x1 - rightW
    const gh = Math.min(148, (all.h - 18) / 2)
    const qPts = st2.recs.filter((x) => Math.round(x.Q) === 60 && Math.round(x.r) === 10).map((x) => [Math.abs(x.q), uN(x.F)])
    const rPts = st2.recs.filter((x) => Math.round(x.Q) === 60 && Math.abs(x.q) === 6).map((x) => [1 / ((x.r / 100) ** 2), uN(x.F)])
    drawGraph(ctx, gx, all.top, rightW, gh, {
      title: 'F – q（Q = 60 nC, r = 10 cm）',
      xLabel: 'q / nC',
      yLabel: 'F / μN',
      pts: qPts,
      slope: uN(force(60, 1, 10)),
      xMax: 8,
      accent: '#FFC94D',
      note: qPts.length >= 2 ? `F/q ≈ ${f1(force(60, 1, 10) * 1e6)} μN/nC` : '先记录 ≥ 2 组（可一键扫电量）',
    })
    drawGraph(ctx, gx, all.top + gh + 12, rightW, gh, {
      title: 'F – 1/r²（Q = 60 nC, q = 6 nC）',
      xLabel: '1/r² / m⁻²',
      yLabel: 'F / μN',
      pts: rPts,
      slope: uN(9e9 * 60e-9 * 6e-9),
      xMax: 400,
      accent: '#5FCBEE',
      note: rPts.length >= 2 ? '过原点 ⇒ F ∝ 1/r²' : '先记录 ≥ 2 组（可一键扫距离）',
    })
    if (qPts.length >= 2 && rPts.length >= 2) {
      drawBanner(ctx, (sub.x0 + sub.x1) / 2, all.bot - 8, sub.w * 0.9, 'F ∝ q、F ∝ 1/r² ⇒ F = kQq/r²', { color: '#7BD88F', fs: Math.max(9, 0.72 * s) })
    }
  }
  return { cnt, g, sub, all }
}

/* ==================== 主组件 ==================== */
export default function CoulombLawScene() {
  const { compact, portrait } = useStageLayout()
  const initialTab = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('tab') === '2' ? 2 : 1
  const [tab, setTab] = useState(initialTab)

  const S = useRef({
    tab: initialTab,
    step: 0,
    t: 0,
    run: false,
    dinged: false,
    man: null,
    /* Tab2 */
    stage: 1,
    inst: { base: false, ins: false, a: false, b: false, ruler: false },
    Q: 60,
    q: 6,
    r: 10,
    sB: 1,
    recs: [],
    drag: false,
    msg: '',
  })
  const canvasRef = useRef(null)
  const animRef = useRef(null)
  const lastKey = useRef('')
  const [, bump] = useState(0)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    let lastT = performance.now()
    const loop = () => {
      const st = S.current
      const nowT = performance.now()
      const dt = Math.min((nowT - lastT) / 1000, 0.05)
      lastT = nowT
      if (st.tab === 1 && st.run && !st.paused) {
        st.t += dt
        const d = DUR[st.step]
        if (st.t >= d) st.t = d
      }
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      let key = ''
      if (w && h) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2)
        const cw = Math.round(w * dpr)
        const ch = Math.round(h * dpr)
        if (canvas.width !== cw || canvas.height !== ch) {
          canvas.width = cw
          canvas.height = ch
        }
        const L = cgLayout(w, h)
        ctx.save()
        ctx.setTransform(dpr * L.k, 0, 0, dpr * L.k, (dpr * w) / 2, (dpr * h) / 2)
        ctx.clearRect(-L.W / 2, -L.H / 2, L.W, L.H)
        if (st.tab === 1) {
          const ui = stateOf(st.step, st.t, st)
          drawStage1(ctx, L.W, L.H, st, ui)
          const done = st.run && st.t >= DUR[st.step]
          if (done && !st.dinged) {
            st.dinged = true
            ding('ok')
          }
          key = `1|${st.step}|${Math.floor(st.t * 12)}|${st.run ? 1 : 0}|${done ? 1 : 0}|${ui.q}|${ui.r}|${ui.sB}`
        } else {
          const info = drawStage2(ctx, L.W, L.H, st)
          key = `2|${st.stage}|${info.cnt}|${st.Q}|${st.q}|${st.r}|${st.sB}|${st.recs.length}`
        }
        ctx.restore()
      }
      if (key !== lastKey.current) {
        lastKey.current = key
        flushSync(() => bump((v) => v + 1))
      }
      animRef.current = requestAnimationFrame(loop)
    }
    animRef.current = requestAnimationFrame(loop)
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current)
    }
  }, [tab, compact])

  /* ---------- 通用动作 ---------- */
  function chooseStep(i) {
    const st = S.current
    st.step = i
    st.t = 0
    st.run = false
    st.dinged = false
    st.man = null
    lastKey.current = ''
    bump((v) => v + 1)
  }

  function changeTab(next) {
    S.current.tab = next
    setTab(next)
    lastKey.current = ''
    bump((v) => v + 1)
  }

  function resetAll() {
    const st = S.current
    if (st.tab === 2) {
      st.stage = 1
      st.inst = { base: false, ins: false, a: false, b: false, ruler: false }
      st.Q = 60
      st.q = 6
      st.r = 10
      st.sB = 1
      st.recs = []
      st.msg = ''
      lastKey.current = ''
      bump((v) => v + 1)
      return
    }
    chooseStep(0)
  }

  const st = S.current
  const step = st.step
  const done = st.run && st.t >= DUR[step]
  const running = st.run && !done
  const paused = running && !!st.paused
  const ui = stateOf(step, st.t, st)

  function primaryFn() {
    const cur = S.current
    const d = DUR[cur.step]
    if (!cur.run || cur.t >= d) {
      cur.t = 0
      cur.run = true
            cur.paused = false
      cur.man = null
    } else if (!cur.paused) {
      cur.paused = true
    } else {
      cur.paused = false
    }
    lastKey.current = ''
    bump((v) => v + 1)
  }

  const stepQ = useCallback(() => {
    const cur = S.current
    const base = cur.man && typeof cur.man.q === 'number' ? cur.man.q : 6
    const next = Q_B[(Q_B.indexOf(base) + 1) % Q_B.length]
    cur.man = { ...(cur.man || {}), q: next }
    cur.run = false
    lastKey.current = ''
    ding('ok')
    bump((v) => v + 1)
  }, [])

  const stepR = useCallback(() => {
    const cur = S.current
    const base = cur.man && typeof cur.man.r === 'number' ? cur.man.r : 10
    const seq = [30, 20, 15, 10, 5]
    cur.man = { ...(cur.man || {}), r: seq[(seq.indexOf(base) + 1) % seq.length] }
    cur.run = false
    lastKey.current = ''
    ding('ok')
    bump((v) => v + 1)
  }, [])

  const toggleSign = useCallback(() => {
    const cur = S.current
    if (cur.tab === 1) {
      const base = cur.man && typeof cur.man.sB === 'number' ? cur.man.sB : (cur.step === 0 && cur.t >= TL0.FLIP ? -1 : 1)
      cur.man = { ...(cur.man || {}), sB: -base }
    } else {
      cur.sB = -cur.sB
    }
    lastKey.current = ''
    ding('ok')
    bump((v) => v + 1)
  }, [])

  /* ---------- Tab2 动作 ---------- */
  function install(key) {
    const cur = S.current
    cur.inst[key] = !cur.inst[key]
    cur.msg = cur.inst[key] ? `已装上「${T2_ITEMS.find((x) => x.key === key).name}」` : `已取下「${T2_ITEMS.find((x) => x.key === key).name}」`
    lastKey.current = ''
    ding(cur.inst[key] ? 'ok' : 'warn')
    bump((v) => v + 1)
  }

  function addRec() {
    const cur = S.current
    const Fv = force(cur.Q, Math.abs(cur.q), cur.r)
    cur.recs = [...cur.recs, {
      Q: cur.Q, q: Math.abs(cur.q), r: cur.r, F: Fv, theta: thetaDeg(cur.Q, Math.abs(cur.q), cur.r), sB: cur.sB,
    }].slice(-8)
    cur.msg = `已记录第 ${cur.recs.length} 组`
    lastKey.current = ''
    ding('ok')
    bump((v) => v + 1)
  }

  function scanQ() {
    const cur = S.current
    const pts = Q_B.map((qq) => ({ Q: 60, q: qq, r: 10, F: force(60, qq, 10), theta: thetaDeg(60, qq, 10), sB: 1 }))
    cur.recs = [
      ...cur.recs.filter((x) => !(Math.round(x.Q) === 60 && Math.round(x.r) === 10 && Q_B.includes(Math.abs(x.q)))),
      ...pts,
    ].slice(-8)
    cur.Q = 60
    cur.r = 10
    cur.msg = '已扫 4 组电量（Q = 60 nC、r = 10 cm）'
    lastKey.current = ''
    ding('ok')
    bump((v) => v + 1)
  }

  function scanR() {
    const cur = S.current
    const pts = R_POINTS.map((p) => ({ Q: 60, q: 6, r: p.rCm, F: p.F, theta: p.theta, sB: 1 }))
    cur.recs = [
      ...cur.recs.filter((x) => !(Math.round(x.Q) === 60 && Math.abs(x.q) === 6)),
      ...pts,
    ].slice(-8)
    cur.Q = 60
    cur.q = 6
    cur.msg = '已扫 4 组距离（Q = 60 nC、q = 6 nC）'
    lastKey.current = ''
    ding('ok')
    bump((v) => v + 1)
  }

  function clearRecs() {
    S.current.recs = []
    S.current.msg = '记录已清空'
    lastKey.current = ''
    bump((v) => v + 1)
  }

  function setStage2(n) {
    S.current.stage = n
    lastKey.current = ''
    ding('ok')
    bump((v) => v + 1)
  }

  /* ---------- 画布交互 ---------- */
  const onCanvasDown = useCallback((e) => {
    const cur = S.current
    const canvas = canvasRef.current
    if (!canvas) return
    const pos = canvasLocal(canvas, e.clientX, e.clientY)
    if (!pos.w || !pos.h) return
    const L = cgLayout(pos.w, pos.h)
    const dx = (pos.x - pos.w / 2) / L.k
    const dy = (pos.y - pos.h / 2) / L.k
    if (cur.tab === 1) {
      const all = cgStage(L)
      const cardW = cur.step >= 1 ? Math.min(214, all.w * 0.4) : 0
      const rs = cardW ? { ...all, x1: all.x1 - cardW - 14, w: all.w - cardW - 14 } : all
      rs.cx = (rs.x0 + rs.x1) / 2
      const g = cgGeom(rs)
      const uiNow = stateOf(cur.step, cur.t, cur)
      const pts = rigPoints(g, { hangX: CGS.aX - uiNow.r, thetaDraw: uiNow.thetaDraw, signB: uiNow.sB })
      if (Math.hypot(dx - pts.b.x, dy - pts.b.y) <= pts.b.r + 16) toggleSign()
      return
    }
    const all = cgStage(L, { top: 62, bot: 38 })
    const rightW = cur.stage === 3 ? all.w * 0.46 : 0
    const sub = rightW ? { ...all, x1: all.x1 - rightW - 12, w: all.w - rightW - 12 } : all
    sub.cx = (sub.x0 + sub.x1) / 2
    const g = cgGeom(sub)
    const pts = rigPoints(g, { hangX: CGS.aX - cur.r, thetaDraw: thetaDrawDeg(cur.Q, Math.abs(cur.q), cur.r), signB: cur.sB })
    if (Math.hypot(dx - pts.b.x, dy - pts.b.y) <= pts.b.r + 16) {
      toggleSign()
      return
    }
    if (Math.hypot(dx - pts.hang.x, dy - pts.hang.y) <= 24) {
      cur.drag = true
      lastKey.current = ''
    }
  }, [toggleSign])

  const onCanvasMove = useCallback((e) => {
    const cur = S.current
    if (!cur.drag || cur.tab !== 2) return
    const canvas = canvasRef.current
    if (!canvas) return
    const pos = canvasLocal(canvas, e.clientX, e.clientY)
    if (!pos.w || !pos.h) return
    const L = cgLayout(pos.w, pos.h)
    const dx = (pos.x - pos.w / 2) / L.k
    const all = cgStage(L, { top: 62, bot: 38 })
    const rightW = cur.stage === 3 ? all.w * 0.46 : 0
    const sub = rightW ? { ...all, x1: all.x1 - rightW - 12, w: all.w - rightW - 12 } : all
    sub.cx = (sub.x0 + sub.x1) / 2
    const g = cgGeom(sub)
    const cm = (dx - g.ox) / g.s
    const r = Math.round(Math.max(5, Math.min(30, CGS.aX - cm)))
    if (r !== cur.r) {
      cur.r = r
      lastKey.current = ''
    }
  }, [])

  const onCanvasUp = useCallback(() => {
    if (S.current.drag) {
      S.current.drag = false
      lastKey.current = ''
      bump((v) => v + 1)
    }
  }, [])

  /* ---------- live 卡 ---------- */
  let liveItems
  if (step === 0) {
    liveItems = [
      ['悬线偏角', degTxt(ui.theta), '#FFC94D', 'θ'],
      ['静电力 F', `${uN(ui.F)} μN`, '#5FCBEE', 'F'],
      ['电性', ui.status, ui.sB > 0 ? '#FFC94D' : '#7BD88F', '性'],
    ]
  } else if (step === 1) {
    liveItems = [
      ['B 球电量 q', `${Math.abs(ui.q)} nC`, '#FFC94D', 'q'],
      ['静电力 F', `${uN(ui.F)} μN`, '#5FCBEE', 'F'],
      ['F/q', `${f1(force(60, 1, 10) * 1e6)} μN/nC`, '#7BD88F', 'F/q'],
    ]
  } else if (step === 2) {
    liveItems = [
      ['球心距 r', `${ui.r} cm`, '#FFC94D', 'r'],
      ['静电力 F', `${uN(ui.F)} μN`, '#5FCBEE', 'F'],
      ['F·r²', '3.24 μN·m²', '#7BD88F', 'F·r²'],
    ]
  } else {
    liveItems = [
      ['公式值', `${uN(force(60, 6, 10))} μN`, '#5FCBEE', '公式'],
      ['偏角反算', `${uN(MG * Math.tan((thetaDeg(60, 6, 10) * Math.PI) / 180))} μN`, '#7BD88F', '反算'],
      ['k', '9.0×10⁹', '#FFC94D', 'k'],
    ]
  }

  const footNote = compact ? FOOT_COMPACT : FOOT_FULL
  const title = '库仑定律探究'
  const primaryLabel = !st.run ? LESSON.primaryIdle[step] : done ? LESSON.primaryDone[step] : (paused ? '▶ 继续演示' : '⏸ 暂停')

  if (tab === 2) {
    const cnt = T2_ITEMS.filter((it) => st.inst[it.key]).length
    const Fv = force(st.Q, Math.abs(st.q), st.r)
    const th = thetaDeg(st.Q, Math.abs(st.q), st.r)
    return (
      <SceneShell title={title} tab={tab} onTabChange={changeTab} onReset={resetAll} tab1Label={TAB1} tab2Label={TAB2}>
        <div className="dm-diff" style={{ ...styles.workspace, ...(compact && portrait ? styles.workspaceStack : null) }}>
          <div className="dm-demo" style={{ ...styles.demoPane, ...(compact && portrait ? styles.demoPaneStack : null) }}>
            <div style={styles.canvasWrap}>
              <canvas
                ref={canvasRef}
                data-role="diy-canvas"
                style={{ ...styles.canvasAbs, touchAction: 'none' }}
                onPointerDown={onCanvasDown}
                onPointerMove={onCanvasMove}
                onPointerUp={onCanvasUp}
                onPointerCancel={onCanvasUp}
                data-stage={st.stage}
                data-inst={cnt}
                data-q={Math.abs(st.q)}
                data-Q={st.Q}
                data-r={st.r}
                data-force={uN(Fv)}
                data-theta={f2(th)}
                data-sign={st.sB}
                data-recs={st.recs.length}
              />
            </div>
          </div>

          <aside className="scene-side" data-mp-keep="1" style={{ ...styles.side, ...(compact ? styles.sideCompact : null) }}>
            <div style={styles.sideScroll}>
              <div style={styles.panelHead}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ ...styles.panelTitle, fontSize: compact ? 14.5 : 16.4, whiteSpace: 'nowrap' }}>🔧 自己动手</div>
                  <div style={{ ...styles.panelSub, fontSize: compact ? 10 : 12.5, whiteSpace: 'nowrap' }}>组装 → 测量 → 作图</div>
                </div>
                {!compact && <span style={styles.badge}>库仑定律</span>}
              </div>

              <div style={styles.stageRow}>
                {['① 组装', '② 测量', '③ 作图'].map((label, i) => (
                  <button
                    key={label}
                    type="button"
                    data-stage={i + 1}
                    style={{ ...styles.stageBtn, ...(st.stage === i + 1 ? styles.stageOn : null), ...(i + 1 > 1 && cnt < 5 ? styles.disabled : null) }}
                    disabled={i + 1 > 1 && cnt < 5}
                    onClick={() => setStage2(i + 1)}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div style={styles.subTitle}>器材区　{cnt}/5</div>
              {T2_ITEMS.map((it, i) => (
                <button
                  key={it.key}
                  type="button"
                  data-install={it.key}
                  style={{ ...styles.paletteItem, ...(st.inst[it.key] ? styles.paletteOn : null) }}
                  onClick={() => install(it.key)}
                >
                  <span style={styles.paletteNo}>{i + 1}</span>
                  <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', minWidth: 0 }}>
                    <b style={{ fontSize: 12.6, color: st.inst[it.key] ? '#1B5E20' : '#37474F' }}>{it.name}</b>
                    <span style={{ fontSize: 10.6, color: '#78909C' }}>{it.desc}</span>
                  </span>
                  <span style={{ marginLeft: 'auto', fontSize: 11, color: st.inst[it.key] ? '#2E7D32' : '#90A4AE' }}>{st.inst[it.key] ? '✓ 已装' : '点击装'}</span>
                </button>
              ))}

              {st.stage >= 2 && (
                <>
                  <div style={styles.subTitle}>测量条件</div>
                  <div style={styles.ctrlRow}>
                    <button
                      type="button"
                      data-ctrl="Q"
                      style={styles.ctrlBtn}
                      onClick={() => { S.current.Q = Q_A[(Q_A.indexOf(st.Q) + 1) % Q_A.length]; lastKey.current = ''; bump((v) => v + 1) }}
                    >
                      A 球电量 Q = {st.Q} nC
                    </button>
                    <button type="button" data-ctrl="sign" style={{ ...styles.ctrlBtn, ...(st.sB < 0 ? styles.ctrlOn : null) }} onClick={toggleSign}>
                      {st.sB > 0 ? '同种电荷（相斥）' : '异种电荷（相吸）'}
                    </button>
                  </div>
                  <div style={styles.ctrlRow}>
                    {Q_B.map((qq) => (
                      <button
                        key={qq}
                        type="button"
                        data-q={qq}
                        style={{ ...styles.ctrlBtn, ...(Math.abs(st.q) === qq ? styles.ctrlOn : null) }}
                        onClick={() => { S.current.q = qq; lastKey.current = ''; bump((v) => v + 1) }}
                      >
                        q = {qq}
                      </button>
                    ))}
                  </div>
                  <div style={styles.sliderRow}>
                    <span style={styles.sliderLabel}>r = {st.r} cm</span>
                    <input
                      type="range"
                      min={5}
                      max={30}
                      step={1}
                      value={st.r}
                      onChange={(e) => { S.current.r = Number(e.target.value); lastKey.current = ''; bump((v) => v + 1) }}
                      style={{ flex: '1 1 auto', accentColor: '#FB8C00' }}
                    />
                  </div>
                  <div style={styles.readout} data-role="live">
                    <div><span>偏角 θ　</span><b style={{ color: '#B26A00' }}>{degTxt(th)}</b></div>
                    <div><span>静电力 F　</span><b style={{ color: '#0277BD' }}>{uN(Fv)} μN</b></div>
                    <div><span>记录　</span><b style={{ color: '#2E7D32' }}>{st.recs.length} 组</b></div>
                  </div>
                  <div style={styles.ctrlRow}>
                    <button type="button" data-act="record" style={{ ...styles.ctrlBtn, ...styles.ctrlGo }} onClick={addRec}>＋ 记录一组</button>
                    <button type="button" data-act="scan-q" style={styles.ctrlBtn} onClick={scanQ}>一键扫电量</button>
                    <button type="button" data-act="scan-r" style={styles.ctrlBtn} onClick={scanR}>一键扫距离</button>
                    <button type="button" data-act="clear" style={styles.ctrlBtn} onClick={clearRecs}>清空</button>
                  </div>
                </>
              )}

              {st.recs.length > 0 && (
                <>
                  <div style={styles.subTitle}>记录表</div>
                  <div style={styles.recWrap}>
                    <table style={styles.recTable}>
                      <thead>
                        <tr>
                          <th style={styles.th}>#</th>
                          <th style={styles.th}>Q/nC</th>
                          <th style={styles.th}>q/nC</th>
                          <th style={styles.th}>r/cm</th>
                          <th style={styles.th}>θ/°</th>
                          <th style={styles.th}>F/μN</th>
                        </tr>
                      </thead>
                      <tbody>
                        {st.recs.map((x, i) => (
                          <tr key={i}>
                            <td style={styles.td}>{i + 1}</td>
                            <td style={styles.td}>{x.Q}</td>
                            <td style={styles.td}>{Math.abs(x.q)}</td>
                            <td style={styles.td}>{x.r}</td>
                            <td style={styles.td}>{f2(x.theta)}</td>
                            <td style={styles.td}>{uN(x.F)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}

              {st.stage === 3 && (
                <div style={styles.tipBox}>
                  <b>作图读结论</b>
                  <div>F–q 图：点全落在过原点直线上 ⇒ <b>F ∝ q</b></div>
                  <div>F–1/r² 图：同样过原点 ⇒ <b>F ∝ 1/r²</b></div>
                  <div>两图合起来就是 <b>F = kQ₁Q₂/r²</b>，k = 9.0×10⁹ N·m²/C²</div>
                </div>
              )}

              <div style={styles.msgLine}>{st.msg || '点器材装到虚线位；② 里拖悬点改 r，点 B 球换电性'}</div>
            </div>
          </aside>
        </div>
      </SceneShell>
    )
  }

  return (
    <SceneShell title={title} tab={tab} onTabChange={changeTab} onReset={resetAll} tab1Label={TAB1} tab2Label={TAB2}>
      <div className="dm-diff" style={{ ...styles.workspace, ...(compact && portrait ? styles.workspaceStack : null) }}>
        <div className="dm-demo" style={{ ...styles.demoPane, ...(compact && portrait ? styles.demoPaneStack : null) }}>
          {compact && (
            <div className="sh-step-rail" style={styles.railRow}>
              {STEPS.map((item, i) => (
                <button key={item.short} type="button" data-step={i} style={{ ...styles.railBtn, ...(i === step ? styles.railOn : null) }} onClick={() => chooseStep(i)}>
                  {item.short}
                </button>
              ))}
              <button type="button" data-act="primary" style={{ ...styles.railBtn, ...styles.railGo, ...((running && !paused) ? styles.busy : null) }} onClick={primaryFn}>
                {done ? '↺ 再演示' : running ? (paused ? '▶ 继续' : '⏸ 暂停') : '▶ 演示'}
              </button>
            </div>
          )}
          <div style={styles.canvasWrap}>
            <canvas
              ref={canvasRef}
              style={styles.canvasAbs}
              onPointerDown={onCanvasDown}
              data-step={step}
              data-t={st.t.toFixed(2)}
              data-done={done ? '1' : '0'}
              data-run={st.run ? '1' : '0'}
              data-q={Math.abs(ui.q)}
              data-r={ui.r}
              data-force={uN(ui.F)}
              data-theta={f2(ui.theta)}
              data-sign={ui.sB}
              data-status={ui.status}
            />
          </div>
        </div>

        <aside className="scene-side" data-mp-keep="1" style={{ ...styles.side, ...(compact ? (portrait ? styles.sideStack : styles.sideCompact) : null) }}>
          <div style={styles.sideScroll}>
            <div style={styles.panelHead}>
              <div style={{ minWidth: 0 }}>
                <div style={{ ...styles.panelTitle, fontSize: compact ? 14.5 : 16.4, whiteSpace: 'nowrap' }}>{compact ? '库仑定律' : '⚡ 库仑定律探究'}</div>
                <div style={{ ...styles.panelSub, fontSize: compact ? 10 : 12.5, whiteSpace: 'nowrap' }}>{compact ? '悬线偏角法' : RIGHT_TIP}</div>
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
                  <b style={{ color, fontWeight: 800, fontSize: compact ? 10.2 : 13.2, whiteSpace: 'nowrap', lineHeight: 1.35 }}>{v}</b>
                </div>
              ))}
            </div>
            {st.man && <div style={styles.manualHint}>手动模式：已改电量 / 距离 / 电性（点「▶ 演示」或切换步骤恢复自动演示）</div>}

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
              <button type="button" data-ctrl="q" style={{ ...styles.ctrlBtn, ...(compact ? styles.ctrlBtnCompact : null) }} onClick={stepQ}>
                换 q（当前 {Math.abs(ui.q)} nC）
              </button>
              <button type="button" data-ctrl="r" style={{ ...styles.ctrlBtn, ...(compact ? styles.ctrlBtnCompact : null) }} onClick={stepR}>
                改 r（当前 {ui.r} cm）
              </button>
              <button type="button" data-ctrl="sign" style={{ ...styles.ctrlBtn, ...(ui.sB < 0 ? styles.ctrlOn : null), ...(compact ? styles.ctrlBtnCompact : null) }} onClick={toggleSign}>
                {ui.sB > 0 ? '同种·相斥' : '异种·相吸'}
              </button>
            </div>
            {!compact && (
  <button
                type="button"
                data-act="primary"
                style={{ ...styles.primary, ...(compact ? { fontSize: 12.5, padding: '7px 10px' } : null), ...((running && !paused) ? styles.busy : null) }}
               
                onClick={primaryFn}
              >
                {primaryLabel}
              </button>
            )}
            <div style={{ ...styles.footNote, ...(compact ? { fontSize: 9.5 } : null) }}>{footNote}</div>
          </div>
        </aside>
      </div>
    </SceneShell>
  )
}

function Section({ title: head, color, children }) {
  return (
    <section style={styles.section}>
      <div style={{ ...styles.sectionTitle, color }}>
        <span style={{ ...styles.sectionBar, background: color }} />
        {head}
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
  canvasAbs: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', display: 'block', borderRadius: 14, background: '#070D1A', boxShadow: '0 2px 12px rgba(30,60,90,0.10)' },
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
  panelHead: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10, marginBottom: 12 },
  panelTitle: { fontWeight: 900, color: '#1E2A32', letterSpacing: 0.2, lineHeight: 1.35 },
  panelSub: { color: '#78909C', marginTop: 4, lineHeight: 1.5 },
  badge: { fontSize: 11, fontWeight: 700, color: '#6A1B9A', background: '#F3E5F5', borderRadius: 999, padding: '4px 10px', whiteSpace: 'nowrap', flex: '0 0 auto' },
  stepRow: { display: 'flex', gap: 7, marginBottom: 12, flexWrap: 'wrap' },
  stepBtn: { flex: '1 1 21%', border: '1px solid #D5DEE6', background: '#F8FAFC', color: '#546E7A', borderRadius: 10, padding: '9px 4px', fontSize: 12.5, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' },
  stepOn: { flex: '1 1 21%', border: '1px solid #FB8C00', background: 'linear-gradient(180deg,#FFF8EF,#FFEFD6)', color: '#E65100', borderRadius: 10, padding: '9px 4px', fontSize: 12.5, fontWeight: 800, cursor: 'pointer', whiteSpace: 'nowrap', boxShadow: '0 2px 8px rgba(251,140,0,0.18)' },
  section: { borderTop: '1px solid #EEF2F6', padding: '11px 0 7px' },
  sectionTitle: { display: 'flex', alignItems: 'center', gap: 7, fontSize: 13.8, fontWeight: 800, letterSpacing: 0.3, marginBottom: 6 },
  sectionBar: { width: 4, height: 14, borderRadius: 2, flex: '0 0 auto' },
  sectionBody: { fontSize: 13.5, lineHeight: 1.8, color: '#37474F', whiteSpace: 'pre-wrap' },
  ol: { margin: 0, paddingLeft: 20 },
  ul: { margin: 0, paddingLeft: 19 },
  liveCard: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, background: 'linear-gradient(180deg,#F8FBFF,#F1F6FB)', border: '1px solid #DFE9F3', borderRadius: 12, padding: '11px 13px', marginBottom: 6 },
  liveCardCompact: { padding: '7px 9px', gap: 6 },
  liveItem: { display: 'flex', flexDirection: 'column', gap: 3, fontSize: 11.5, color: '#78909C', minWidth: 0 },
  manualHint: { fontSize: 12, fontWeight: 700, color: '#B26A00', margin: '2px 0 4px' },
  railBtn: { border: '1px solid #CFD8DC', background: 'rgba(255,255,255,0.92)', color: '#546E7A', borderRadius: 999, padding: '5px 10px', fontSize: 11, cursor: 'pointer', whiteSpace: 'nowrap', boxShadow: '0 1px 4px rgba(38,50,56,0.08)' },
  railOn: { border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', fontWeight: 700 },
  railGo: { border: '1px solid #FB8C00', background: 'rgba(255,243,224,0.95)', color: '#E65100', fontWeight: 700 },
  primary: { width: '100%', border: '1px solid #FB8C00', background: 'linear-gradient(180deg,#FFF8EC,#FFEFD6)', color: '#E65100', borderRadius: 11, padding: '12px 10px', fontSize: 14.5, fontWeight: 800, cursor: 'pointer', boxShadow: '0 2px 10px rgba(251,140,0,0.16)', lineHeight: 1.45, marginTop: 6 },
  busy: { opacity: 0.62, cursor: 'default' },
  footNote: { marginTop: 8, fontSize: 11, lineHeight: 1.6, color: '#90A4AE', textAlign: 'left' },
  ctrlRow: { display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 5, marginBottom: 7 },
  ctrlBtn: { border: '1px solid #CFD8DC', background: '#F8FAFC', color: '#455A64', borderRadius: 8, padding: '4px 9px', fontSize: 11.5, fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap', lineHeight: 1.3 },
  ctrlBtnCompact: { padding: '3px 6px', fontSize: 10.2 },
  ctrlOn: { border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100' },
  ctrlGo: { border: '1px solid #2E7D32', background: '#E8F5E9', color: '#1B5E20' },
  /* Tab2 */
  stageRow: { display: 'flex', gap: 7, marginBottom: 10 },
  stageBtn: { flex: '1 1 30%', border: '1px solid #D5DEE6', background: '#F8FAFC', color: '#546E7A', borderRadius: 10, padding: '8px 4px', fontSize: 12.6, fontWeight: 700, cursor: 'pointer' },
  stageOn: { border: '1px solid #1565C0', background: 'linear-gradient(180deg,#EFF7FF,#DCEBFA)', color: '#0D47A1', boxShadow: '0 2px 8px rgba(21,101,192,0.16)' },
  disabled: { opacity: 0.45, cursor: 'not-allowed' },
  subTitle: { fontSize: 12.4, fontWeight: 800, color: '#546E7A', margin: '6px 0' },
  paletteItem: { display: 'flex', alignItems: 'center', gap: 8, width: '100%', textAlign: 'left', border: '1px solid #E0E8EF', background: '#FBFDFF', borderRadius: 10, padding: '7px 9px', marginBottom: 6, cursor: 'pointer' },
  paletteOn: { border: '1px solid #81C784', background: '#F1F9F2' },
  paletteNo: { width: 18, height: 18, borderRadius: 9, background: '#E3F2FD', color: '#1565C0', fontSize: 11, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', flex: '0 0 auto' },
  sliderRow: { display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 },
  sliderLabel: { fontSize: 12, fontWeight: 800, color: '#455A64', whiteSpace: 'nowrap' },
  readout: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, background: '#F7FAFD', border: '1px solid #E3ECF4', borderRadius: 10, padding: '8px 10px', marginBottom: 8, fontSize: 11.4, color: '#78909C' },
  recWrap: { border: '1px solid #E3ECF4', borderRadius: 10, overflow: 'auto', marginBottom: 8, maxHeight: 176 },
  recTable: { width: '100%', borderCollapse: 'collapse', fontSize: 11.4 },
  th: { background: '#F1F6FB', color: '#546E7A', fontWeight: 800, padding: '5px 4px', borderBottom: '1px solid #E3ECF4', whiteSpace: 'nowrap' },
  td: { padding: '4px', textAlign: 'center', color: '#37474F', borderBottom: '1px solid #F1F5F9', whiteSpace: 'nowrap', fontFamily: 'Consolas, monospace' },
  tipBox: { background: '#F1F8E9', border: '1px solid #DCEDC8', borderRadius: 10, padding: '9px 11px', fontSize: 12, lineHeight: 1.75, color: '#33691E', marginBottom: 8 },
  msgLine: { fontSize: 11.4, color: '#90A4AE', lineHeight: 1.6, marginTop: 4 },
}