import { useEffect, useRef, useState } from 'react'
import SceneShell from '../ui/SceneShell'
import { useCompactUI } from '../utils/compactUI'
import NbSoundResonanceLab from './NbSoundResonanceLab'
import { chip } from './brownianRig'
import {
  DAMPING_OPTIONS, CHART_F_MIN, CHART_F_MAX, CHART_A_MAX,
  ampCm, peakAmpCm, peakFreq, phaseDeg, ratioOf, stateWord, inResonance,
  sweepFreqAt, periodOf, ampWord,
} from './soundResonanceModel'
import { createResonanceTone } from './resonanceTone'

/**
 * SoundResonanceScene — 「共振实验」（高中提高 · 受迫振动与共振）
 *
 * Tab1 实验演示（墨线手绘，620×380，四步，带同步音效）：
 *   ① 固有振动：弹簧振子被拉开后松手，只在弹力作用下以固有频率 f₀ = 2.0 Hz（T₀ = 0.50 s）自由振动（阻尼衰减）
 *   ② 受迫振动：电动机偏心轮驱动，f_d = 1.0 Hz（慢）/ 3.0 Hz（快）→ 稳定后振子按驱动力频率振动，远离 f₀ 时振幅都很小
 *   ③ 扫频找共振：f_d 由 0.4 Hz 扫到 4.4 Hz（中阻尼 ζ=0.10）→ 实时描出共振曲线，f_d = f₀ = 2.0 Hz 时振幅最大（1.51 cm）
 *   ④ 阻尼与共振曲线：小/中/大阻尼（ζ=0.05/0.10/0.20）峰值 3.00 / 1.51 / 0.77 cm —— 阻尼越小峰越高越窄；共振的利用与防止
 *
 * Tab2 自己动手：NbSoundResonanceLab（受迫振动共振仪：铁架台+电动机偏心轮+可换弹簧振子+刻度尺，1 cm = 8 px）。
 * 物理口径统一在 soundResonanceModel.js；音效统一在 resonanceTone.js。
 */

const DESIGN_W = 620
const DESIGN_H = 380
const FONT = '"Microsoft YaHei", sans-serif'
const MONO = '"Consolas","Courier New",monospace'
const INK = '#2F2A26'

const C_BLUE = '#1565C0'
const C_ORANGE = '#E65100'
const C_RED = '#C62828'
const C_GREEN = '#2E7D32'

const F0 = 2.0 // Tab1 演示统一用中弹簧 f₀ = 2.0 Hz
const ZETA_MID = 0.10 // Tab1 步骤③ 用中阻尼

const DUR = [4.6, 5.2, 6.6, 6.4]

const STEPS = [
  { short: '① 固有振动', name: '① 固有振动：f₀ 由系统本身（质量 m、劲度系数 k）决定' },
  { short: '② 受迫振动', name: '② 受迫振动：稳定后振动的频率等于驱动力频率，与 f₀ 无关' },
  { short: '③ 扫频找共振', name: '③ 扫频找共振：f_d = f₀ 时振幅最大，曲线出现共振峰' },
  { short: '④ 阻尼与共振', name: '④ 阻尼与共振曲线：阻尼越小，峰越高越窄' },
]

const STEP_GUIDE = {
  0: [
    '把弹簧振子向下拉开一段距离，松手后它只在弹簧弹力（和重力）作用下振动——这种振动叫固有振动（自由振动）。',
    '看右边的位移—时间图像：振子每 0.50 s 完成一次全振动，频率 f₀ = 1/T₀ = 2.0 Hz，这就是它的固有频率。',
    '图像上下起伏越来越小，是因为存在阻尼（空气阻力、弹簧内摩擦），机械能逐渐减少。',
    '固有频率 f₀ 由振子质量 m 和弹簧劲度系数 k 决定：f₀ = (1/2π)·√(k/m)，与振幅大小、是否受迫无关。',
    '结论：固有频率是振动系统本身的属性，换弹簧（k 变）或换振子（m 变）才会改变固有频率。',
  ],
  1: [
    '换用受迫振动共振仪：电动机带动偏心轮转动，对弹簧振子的悬挂点施加周期性的驱动力，驱动力频率 f_d 等于电机转速（每秒转数）。',
    '先看慢驱动 f_d = 1.0 Hz：开始有短暂杂乱，稳定后振子按 1.0 Hz 上下振动（T = 1.0 s），右图 2.0 s 内正好 2 个波。',
    '再看快驱动 f_d = 3.0 Hz：稳定后振子按 3.0 Hz 振动（T ≈ 0.33 s），右图 2.0 s 内 6 个波，明显更密。',
    '比较振幅：两种驱动频率都远离固有频率 f₀ = 2.0 Hz，振幅都很小（约 0.40 cm 和 0.23 cm）。',
    '结论：受迫振动稳定后的频率等于驱动力频率，与固有频率无关；振幅的大小则由驱动力频率与固有频率的差距决定（下一步看）。',
  ],
  2: [
    '保持中阻尼 ζ = 0.10、固有频率 f₀ = 2.0 Hz，让驱动力频率 f_d 从 0.4 Hz 慢慢增大到 4.4 Hz（每个频率听一听嗡鸣、看振子振幅）。',
    'f_d 很小时（0.4~1.2 Hz）：振子跟不上？不——它跟得上，但振幅很小（约 0.33~0.44 cm），嗡鸣轻。',
    'f_d 越来越接近 2.0 Hz：振幅迅速增大；当 f_d = f₀ = 2.0 Hz 时振幅最大（1.51 cm）——发生共振，嗡鸣最响。',
    'f_d 超过 2.0 Hz 继续增大（2.4~4.4 Hz）：振幅又迅速减小，曲线右侧降下来，嗡鸣又变轻。',
    '结论：驱动力频率等于固有频率时受迫振动的振幅最大，这种现象叫共振；共振曲线在 f₀ 处有一个又高又陡的峰。',
  ],
  3: [
    '左图同时画出小阻尼（ζ=0.05）、中阻尼（ζ=0.10）、大阻尼（ζ=0.20）三条共振曲线（f₀ 都是 2.0 Hz）。',
    '小阻尼：峰又高又尖，峰值振幅 3.00 cm——在 f₀ 附近频率稍偏一点振幅就掉很多；中阻尼：峰值 1.51 cm。',
    '大阻尼：峰又低又宽，峰值只有 0.77 cm——同样偏离 f₀，振幅变化平缓得多。',
    '比较：三条曲线峰的位置都在 f₀ 附近（阻尼越小越接近 f₀），阻尼越大峰越低、越宽——半功率带宽 Δf = 2ζf₀。',
    '共振的应用与防止：利用——共振筛、荡秋千、收音机调谐、核磁共振（MRI）；防止——部队过桥便步走、大桥与高楼装阻尼器、机器加减振底座。声音的共鸣（两个同频率音叉）也是共振。',
  ],
}

const STEP_NOTES = {
  0: [
    '固有频率 f₀ = (1/2π)·√(k/m) 只由系统本身决定；本演示取中弹簧 f₀ = 2.0 Hz（T₀ = 0.50 s）。',
    '画面中振子的振动按真实时间播放（2 Hz 很慢，肉眼可辨）；曲线衰减是阻尼所致，理想无阻尼自由振动振幅不变。',
    '固有振动（自由振动）的振幅由初始条件（拉开多少）决定，频率由系统决定——两者不要混淆。',
  ],
  1: [
    '受迫振动：驱动力做周期性变化，稳定后振动的频率等于驱动力频率，与固有频率无关；刚开始一小段是暂态过程，我们只看稳定后的图像。',
    '本演示驱动力幅值 F₀ 一定、只改变频率 f_d；由 A = A₀/√((1−r²)²+(2ζr)²)，r = f_d/f₀，A₀ = 0.30 cm，ζ = 0.10。',
    'f_d = 1.0 Hz（r=0.5）→ A = 0.40 cm；f_d = 3.0 Hz（r=1.5）→ A = 0.23 cm，都远离共振。',
    '电机嗡鸣是课堂音效：LFO 起伏快慢跟着转速，音量随振幅变化，不是真实电机声的频率成分。',
  ],
  2: [
    '共振曲线纵轴是稳态振幅 A（cm），横轴是驱动力频率 f_d（Hz）；曲线由模型 A = A₀/√((1−r²)²+(2ζr)²) 给出（A₀ = 0.30 cm，ζ = 0.10）。',
    'f_d = f₀ = 2.0 Hz 时 A = A₀/(2ζ) = 1.50 cm（严格峰值在 f_m = f₀√(1−2ζ²) ≈ 1.98 Hz 处，A_max = 1.51 cm，相差很小）。',
    '严格说，位移共振频率 f_m 略小于 f₀；阻尼很小时 f_m ≈ f₀，中学与教科书通常说“f_d = f₀ 时振幅最大”。',
    '振幅放大是高频振荡的慢放示意：振子实际振动 1~4 Hz，画面按真实时间播放；画布为手绘示意，不是 1:1 写实。',
  ],
  3: [
    '三条曲线 f₀ 都是 2.0 Hz，只改变阻尼比 ζ：峰值 A_max = A₀/(2ζ√(1−ζ²)) = 3.00 / 1.51 / 0.77 cm，阻尼越小峰越高。',
    '半功率带宽 Δf = 2ζf₀：小阻尼 0.20 Hz、中阻尼 0.40 Hz、大阻尼 0.80 Hz——阻尼越小曲线越窄、越尖锐。',
    '应用：共振筛（按固有频率振动筛分）、荡秋千（按固有频率推）、收音机调谐（LC 回路电谐振）、核磁共振成像；',
    '防止：部队过桥便步走、塔科马海峡大桥（风致振动）、大桥与高楼调谐质量阻尼器、机器下加减振底座、汽车减震器。',
  ],
}

const CONCLUSION = {
  0: '弹簧振子在自身弹力作用下的振动叫固有振动（自由振动），其频率叫固有频率 f₀ = (1/2π)√(k/m)，由振子质量和弹簧劲度系数决定，与振幅无关。本演示 f₀ = 2.0 Hz，周期 T₀ = 1/f₀ = 0.50 s。',
  1: '受迫振动稳定后的频率等于驱动力的频率，与系统的固有频率无关：驱动力 1.0 Hz 振子就按 1.0 Hz 振动，驱动力 3.0 Hz 振子就按 3.0 Hz 振动。远离固有频率 f₀ 时振幅很小（1.0 Hz 时 0.40 cm，3.0 Hz 时 0.23 cm）。',
  2: '驱动力频率由 0.4 Hz 扫到 4.4 Hz，振幅随 f_d 增大先变大后变小；当 f_d = f₀ = 2.0 Hz 时振幅最大（1.51 cm）——发生共振。共振曲线在固有频率处出现峰值：f_d 越接近 f₀，振幅越大；远离 f₀ 振幅迅速减小。',
  3: '共振曲线随阻尼增大而变低、变宽：小阻尼（ζ=0.05）峰值 3.00 cm、又高又尖；中阻尼 1.51 cm；大阻尼（ζ=0.20）0.77 cm、又低又宽。峰值都在 f₀ = 2.0 Hz 附近。要利用共振（共振筛、荡秋千、调谐、核磁共振），就要让 f_d 接近 f₀ 并减小阻尼；要防止共振（过桥便步走、机械减振、大桥阻尼器），就要让 f_d 远离 f₀ 或增大阻尼。',
}

const LESSON = {
  purpose: '什么是固有频率和受迫振动？受迫振动的频率等于什么？共振是怎样发生的？共振曲线与阻尼有什么关系？生活和工程中怎样利用与防止共振？',
  principle: '固有振动：系统只在自身弹力（或重力）作用下的振动，固有频率 f₀ 由系统本身决定（弹簧振子 f₀ = (1/2π)·√(k/m)）。受迫振动：系统在周期性驱动力作用下的振动，稳定后的频率等于驱动力频率，与固有频率无关。驱动力幅值一定时，稳态振幅 A = A₀/√((1−r²)²+(2ζr)²)（r = f_d/f₀，ζ 为阻尼比，A₀ = F₀/k 为静振幅）：f_d 接近 f₀ 时振幅急剧增大，f_d = f₀ 时振幅最大，叫共振。位移共振频率 f_m = f₀√(1−2ζ²)，峰值 A_max = A₀/(2ζ√(1−ζ²))，半功率带宽 Δf = 2ζf₀。阻尼越小，共振峰越高、越窄；阻尼越大，峰越低、越宽。',
  apparatus: '演示：墨线手绘受迫振动共振仪（铁架台、电动机与偏心轮、弹簧振子 f₀=2.0 Hz、位移—时间图像、共振曲线 A–f，中阻尼 ζ=0.10；④ 对比 ζ=0.05/0.10/0.20）；动手：受迫振动共振仪（铁架台 + 小型电动机与偏心轮 + 三根可换弹簧 f₀=1.4/2.0/2.8 Hz 的弹簧振子 + 刻度尺 + 阻尼片），1 cm = 8 px 写实画法。',
}

const HANDS_ON = {
  task: '点右侧橙色「▶」按钮（或直接点画布上亮着的虚线框），按顺序装好「铁架台 → 电动机与偏心轮 → 弹簧振子 → 刻度尺」，然后：① 选弹簧（软 1.4 Hz / 中 2.0 Hz / 硬 2.8 Hz）和阻尼（小 / 中 / 大）；② 拖动「驱动频率 f_d」滑块，或点「📶 自动扫频」让 f_d 从 0.4 Hz 自动扫到 4.4 Hz；③ 点「▶ 开始驱动」——看弹簧振子按驱动力频率上下振动、读刻度尺上的振幅 A、听嗡鸣大小，自动记一行；④ 试一试：f_d 远离 f₀、接近 f₀、等于 f₀ 时振幅怎样变？换阻尼后峰怎样变？换弹簧后峰跑到哪里去了？',
  apparatus: '受迫振动共振仪：铁架台（底座 30.5×2.5 cm、立柱 24 cm、横梁约 33.5 cm、铁棕色底座）+ 小型电动机（Ø4×6 cm，灰色机身，挂在横梁右端下方）与偏心轮（Ø3 cm，偏心距 0.56 cm，带连杆与挂钩）+ 弹簧振子（软/中/硬三根弹簧，f₀ = 1.4 / 2.0 / 2.8 Hz；圆柱形振子 Ø4×5 cm，质量 0.20 kg，带水平指针）+ 竖直刻度尺（20 cm，分度值 1 cm，0 刻度对准振子平衡位置）+ 涡流阻尼片（阻尼 小/中/大 三档）。画布内 1 cm = 8 px：底座 244×20 px、立柱 192 px、振子 32×40 px、刻度尺 16×160 px、偏心轮 r=12 px，全程 1:1。',
  tips: '按顺序装配（顺序不对会提示；点橙色按钮或直接点画布虚线框都能装）。驱动力幅值一定，只改变驱动频率 f_d（电机转速 = 60·f_d，24~264 r/min）：f_d 由 0.4 Hz 到 4.4 Hz 扫过 f₀ 时振幅先增大后减小，f_d = f₀ 时共振、振幅最大。振幅读数按教科书口径 A = A₀/√((1−r²)²+(2ζr)²) 计算（A₀ = 0.30 cm；小/中/大阻尼峰值 3.00 / 1.51 / 0.77 cm）。阻尼越小峰越高越窄，阻尼越大峰越低越宽。弹簧振子按真实时间上下振动（1~4 Hz）；电机嗡鸣为课堂音效，音量随振幅变化，仅作示意。',
}

/* ---------- 小工具 ---------- */
const clamp01 = v => Math.max(0, Math.min(1, v))
const CM_PX = 14 // Tab1 示意：1 cm = 14 px（质量块位移与刻度尺共用）

/* ---------- 四步演示数据（画布、侧栏、音效共用） ---------- */
const T_RELEASE = 0.35
const S2 = { A0: 0.35, A_DUR: 2.0, B0: 2.85, B_DUR: 2.0, FA: 1.0, FB: 3.0 }
const S3 = { T0: 0.45, SWEEP: 5.4, HOLD: 5.85 }
const S4 = { T0: 0.3, T1: 1.9, T2: 2.0, T3: 3.6, T4: 3.7, T5: 5.3, T_FORK: 5.5 }

/** 步骤③ 扫频相位（线性扫频 f = 0.4 + 4u 的积分，rad） */
function sweepPhase(tt) {
  const d = Math.max(0, tt - S3.T0)
  const span = S3.SWEEP
  const fmin = 0.4
  const rate = 4.0 // Hz/s（0.4 → 4.4，用 5.4 s 扫完 4 Hz，实际扫到 4.4 见 u 映射）
  const u = Math.min(1, d / span)
  const ph = 2 * Math.PI * (fmin * d * u + rate * d * u * u * 0.5) // 仅用于动画相容，不参与数据
  return { ph, u }
}

function demoState(step, t, run) {
  const dur = DUR[step]
  const done = run && t >= dur
  const running = run && t < dur
  const tt = run ? Math.min(t, dur) : 0
  const base = { step, time: tt, done, running, u: clamp01(tt / dur), events: [], motor: { on: false, hz: 1, level: 0 } }

  if (step === 0) {
    const relT = tt - T_RELEASE
    const active = relT >= 0
    const events = run ? [{ id: 'rel', t: T_RELEASE, kind: 'tick', level: 0.5 }] : []
    return { ...base, relT: Math.max(0, relT), active, events }
  }

  if (step === 1) {
    const inA = tt >= S2.A0 && tt < S2.A0 + S2.A_DUR
    const inB = tt >= S2.B0 && tt < S2.B0 + S2.B_DUR
    const playedA = tt >= S2.A0
    const playedB = tt >= S2.B0
    const progA = clamp01((tt - S2.A0) / S2.A_DUR)
    const progB = clamp01((tt - S2.B0) / S2.B_DUR)
    const fNow = inA ? S2.FA : inB ? S2.FB : 0
    let motor = { on: false, hz: 1, level: 0 }
    if (inA) motor = { on: true, hz: S2.FA, level: 0.22 }
    if (inB) motor = { on: true, hz: S2.FB, level: 0.22 }
    const events = run ? [
      { id: 'a', t: S2.A0, kind: 'tick', level: 0.45 },
      { id: 'b', t: S2.B0, kind: 'tick', level: 0.45 },
    ] : []
    return { ...base, inA, inB, playedA, playedB, progA, progB, fNow, motor, events }
  }

  if (step === 2) {
    const sweeping = tt >= S3.T0 && tt < S3.HOLD
    let fShow = 0.4
    let aShow = ampCm(0.4, F0, ZETA_MID)
    let u = 0
    if (tt >= S3.T0) {
      u = clamp01((tt - S3.T0) / S3.SWEEP)
      fShow = sweepFreqAt(u)
      aShow = ampCm(fShow, F0, ZETA_MID)
    }
    const fm = peakFreq(F0, ZETA_MID)
    const aMax = peakAmpCm(F0, ZETA_MID)
    if (tt >= S3.HOLD) {
      fShow = Math.round(fm * 100) / 100
      aShow = aMax
      u = 1
    }
    const res = sweeping && inResonance(fShow, F0)
    const motor = sweeping
      ? { on: true, hz: fShow, level: 0.16 + 0.74 * clamp01(aShow / aMax) }
      : { on: false, hz: fShow, level: 0 }
    const events = run ? [
      { id: 'start', t: S3.T0, kind: 'tick', level: 0.4 },
      { id: 'peak', t: S3.T0 + S3.SWEEP * 0.4, kind: 'chime', freq: 880, level: 0.5, dur: 0.6 },
    ] : []
    return { ...base, sweeping, fShow, aShow, u, res, motor, events }
  }

  /* step 3：阻尼对比 */
  let idx = -1
  if (tt >= S4.T0 && tt < S4.T1) idx = 0
  else if (tt >= S4.T2 && tt < S4.T3) idx = 1
  else if (tt >= S4.T4 && tt < S4.T5) idx = 2
  const allOn = tt >= S4.T5
  const events = run ? [
    { id: 'd0', t: S4.T0, kind: 'tick', level: 0.45 },
    { id: 'd1', t: S4.T2, kind: 'tick', level: 0.45 },
    { id: 'd2', t: S4.T4, kind: 'tick', level: 0.45 },
    { id: 'fork', t: S4.T_FORK, kind: 'fork', freq: 440, level: 0.7 },
  ] : []
  return { ...base, idx, allOn, events }
}

function summaryText(step, st) {
  if (step === 0) {
    if (!st.active) return '弹簧振子被向下拉开后松手：它只在弹簧弹力作用下振动——这叫固有振动（自由振动）'
    if (!st.done) return `固有振动：f₀ = 2.0 Hz，周期 T₀ = 0.50 s（1 s 内完成 2 次全振动）—— 由质量 m 和劲度系数 k 决定`
    return '固有频率 f₀ = (1/2π)·√(k/m) 是系统本身的属性，与振幅多大无关；曲线衰减是阻尼造成的'
  }
  if (step === 1) {
    if (!st.playedA) return '同一共振仪：驱动力慢（1.0 Hz）与快（3.0 Hz），振子按谁的频率振动？'
    if (!st.playedB) return st.inA
      ? '驱动力 1.0 Hz：振子稳定后按 1.0 Hz 振动（T = 1.0 s），振幅小（远离 f₀ = 2.0 Hz）'
      : '驱动力 1.0 Hz 时：振子频率 = 驱动力频率 1.0 Hz，振幅 A = 0.40 cm（很小）'
    if (st.inB) return '驱动力 3.0 Hz：振子按 3.0 Hz 振动（T ≈ 0.33 s），振幅 A = 0.23 cm，也很小'
    return '受迫振动稳定后的频率 = 驱动力频率（1.0 Hz → 1.0 Hz，3.0 Hz → 3.0 Hz），与固有频率 f₀ 无关'
  }
  if (step === 2) {
    if (st.time < S3.T0) return '驱动力频率 f_d 从 0.4 Hz 慢慢扫到 4.4 Hz：听嗡鸣、看振幅——哪里最大？'
    if (st.done) return 'f_d = f₀ = 2.0 Hz 时振幅最大（A_max = 1.51 cm）——这就是共振，曲线在 f₀ 处出现共振峰'
    return `f_d = ${st.fShow.toFixed(2)} Hz（r = ${ratioOf(st.fShow, F0).toFixed(2)}）→ 振幅 A = ${st.aShow.toFixed(2)} cm（${ampWord(st.aShow)}）· ${stateWord(st.fShow, F0)}`
  }
  if (st.idx >= 0) {
    const o = DAMPING_OPTIONS[st.idx]
    return `${o.name}（ζ = ${o.zeta.toFixed(2)}）：峰值 A_max = ${peakAmpCm(F0, o.zeta).toFixed(2)} cm —— ${o.id === 'low' ? '峰又高又尖' : o.id === 'mid' ? '峰较高、较尖' : '峰又低又宽'}`
  }
  if (st.allOn) return '阻尼越小，共振峰越高越窄；阻尼越大，峰越低越宽 —— 利用共振要减小阻尼，防止共振要增大阻尼'
  return '小 / 中 / 大三种阻尼下的共振曲线：阻尼对共振峰的高度和宽度有什么影响？'
}

/* ---------- 画布小工具 ---------- */
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}
function lbl(ctx, text, x, y, { color = INK, fs = 11, weight = 700, align = 'left', font = FONT } = {}) {
  ctx.save()
  ctx.font = `${weight} ${fs}px ${font}`
  ctx.textAlign = align
  ctx.textBaseline = 'middle'
  ctx.fillStyle = color
  ctx.fillText(text, x, y)
  ctx.restore()
}
function tag(ctx, x, y, text, {
  bg = '#FFF8E7', stroke = '#E6C37A', color = '#8A5A00', fs = 10.5, h = 21, padX = 9,
} = {}) {
  ctx.save()
  ctx.font = `800 ${fs}px ${FONT}`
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
  const { fs = 10 } = opts
  ctx.save()
  ctx.font = `800 ${fs}px ${FONT}`
  const w = ctx.measureText(text).width + (opts.padX || 9) * 2
  ctx.restore()
  return tag(ctx, rightX - w, y, text, opts)
}

/* ============================================================
 * 墨线手绘：受迫振动共振仪（铁架台 + 电动机与偏心轮 + 弹簧振子 + 刻度尺）
 * 原点约定：cx 为悬线/弹簧所在竖直线，yTop 为横梁中心线；向下为 y 正方向
 * ============================================================ */
function drawRig(ctx, cx, yTop, {
  H = 190,
  ampPx = 0, // 振子偏离平衡位置的位移（px，向下为正）
  motorAngle = 0, // 偏心轮转角（rad）
  withMotor = true,
  showRuler = false,
  coil = '#66BB6A',
  glow = 0,
  rulerCm = 3, // 刻度尺零刻度上下各显示多少 cm
} = {}) {
  const baseY = yTop + H
  const base = { cx: cx - 4, w: 78, h: 6 }
  const poleX = cx - 30
  const massW = 20
  const massH = 22
  const eq = baseY - base.h - 46
  const massCX = cx // 振子与弹簧、挂钩同一竖直轴线（正挂在弹簧下端，不偏摆）
  const massCY = eq + ampPx
  const hookY = yTop + 8 + (withMotor ? Math.sin(motorAngle) * 2.2 : 0)

  ctx.save()
  /* 底座 */
  rr(ctx, base.cx - base.w / 2, baseY - base.h, base.w, base.h, 2.5)
  ctx.fillStyle = '#5D4037'
  ctx.fill()
  ctx.strokeStyle = INK
  ctx.lineWidth = 1.5
  ctx.stroke()
  /* 立柱 */
  ctx.strokeStyle = INK
  ctx.lineWidth = 4
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(poleX, baseY - base.h)
  ctx.lineTo(poleX, yTop)
  ctx.stroke()
  ctx.strokeStyle = '#8D8D8D'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.moveTo(poleX - 0.6, baseY - base.h - 3)
  ctx.lineTo(poleX - 0.6, yTop + 2)
  ctx.stroke()
  /* 横梁 */
  ctx.strokeStyle = INK
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.moveTo(poleX, yTop)
  ctx.lineTo(cx + 26, yTop)
  ctx.stroke()
  /* 连接杆：偏心销 → 弹簧上端挂钩 */
  if (withMotor) {
    const wheelCX = cx + 4
    const wheelCY = yTop - 15
    const pinX = wheelCX + Math.cos(motorAngle) * 2.4
    const pinY = wheelCY + Math.sin(motorAngle) * 2.4
    ctx.strokeStyle = INK
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.moveTo(pinX, pinY)
    ctx.lineTo(cx, hookY)
    ctx.stroke()
    /* 弹簧挂钩 */
    ctx.beginPath()
    ctx.arc(cx, hookY, 2.2, 0, Math.PI * 2)
    ctx.strokeStyle = INK
    ctx.lineWidth = 1.4
    ctx.stroke()
  } else {
    ctx.beginPath()
    ctx.arc(cx, hookY, 2.2, 0, Math.PI * 2)
    ctx.strokeStyle = INK
    ctx.lineWidth = 1.4
    ctx.stroke()
  }

  /* 共振光晕（振子周围） */
  if (glow > 0.01) {
    ctx.save()
    const g = ctx.createRadialGradient(massCX, massCY, 4, massCX, massCY, 42)
    g.addColorStop(0, `rgba(255,152,0,${(0.42 * glow).toFixed(3)})`)
    g.addColorStop(1, 'rgba(255,152,0,0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(massCX, massCY, 42, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  /* 弹簧（锯齿线） */
  const sTop = hookY + 2.2
  const sBot = massCY - massH / 2
  const len = Math.max(10, sBot - sTop)
  const coils = 9
  ctx.save()
  ctx.strokeStyle = coil
  ctx.lineWidth = 2.2
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(cx, sTop)
  const ampX = 6.5
  for (let i = 0; i <= coils * 2; i++) {
    const u = i / (coils * 2)
    const yy = sTop + len * u
    const xx = cx + (i === 0 || i === coils * 2 ? 0 : (i % 2 === 0 ? ampX : -ampX))
    ctx.lineTo(xx, yy)
  }
  ctx.lineTo(cx, sBot)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'
  ctx.lineWidth = 0.8
  ctx.beginPath()
  ctx.moveTo(cx - 3, sTop + 6)
  ctx.lineTo(cx - 3, sBot - 6)
  ctx.stroke()
  ctx.restore()

  /* 振子（圆柱形金属块） */
  const mg = ctx.createLinearGradient(massCX - massW / 2, 0, massCX + massW / 2, 0)
  mg.addColorStop(0, '#F0D9A8')
  mg.addColorStop(0.35, '#D4A857')
  mg.addColorStop(0.75, '#A9762E')
  mg.addColorStop(1, '#7E561F')
  rr(ctx, massCX - massW / 2, massCY - massH / 2, massW, massH, 4)
  ctx.fillStyle = mg
  ctx.fill()
  ctx.strokeStyle = INK
  ctx.lineWidth = 1.6
  ctx.stroke()
  /* 振子顶部连接环 */
  ctx.beginPath()
  ctx.arc(massCX, massCY - massH / 2, 3.2, Math.PI, 0)
  ctx.strokeStyle = INK
  ctx.lineWidth = 1.5
  ctx.stroke()
  /* 高光 */
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.moveTo(massCX - massW / 2 + 3.5, massCY - massH / 2 + 4)
  ctx.lineTo(massCX - massW / 2 + 3.5, massCY + massH / 2 - 4)
  ctx.stroke()

  /* 刻度尺 + 指针 */
  if (showRuler) {
    const rx = cx + 40
    const rw = 9
    const topY = eq - rulerCm * CM_PX - 6
    const botY = eq + rulerCm * CM_PX + 6
    rr(ctx, rx, topY, rw, botY - topY, 1.5)
    ctx.fillStyle = '#FFF9EC'
    ctx.fill()
    ctx.strokeStyle = INK
    ctx.lineWidth = 1.3
    ctx.stroke()
    ctx.strokeStyle = INK
    for (let i = -rulerCm; i <= rulerCm; i++) {
      const yy = eq + i * CM_PX
      const major = i % 1 === 0
      ctx.lineWidth = i === 0 ? 1.5 : 1
      ctx.beginPath()
      ctx.moveTo(rx, yy)
      ctx.lineTo(rx + (major ? rw * 0.55 : rw * 0.3), yy)
      ctx.stroke()
    }
    lbl(ctx, '0', rx + rw + 4, eq, { fs: 7.2, weight: 800, color: INK, font: MONO })
    lbl(ctx, 'cm', rx + rw / 2, topY - 8, { fs: 6.8, weight: 700, color: '#78909C', align: 'center' })
    /* 指针 */
    ctx.strokeStyle = C_RED
    ctx.lineWidth = 1.8
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(massCX + massW / 2, massCY)
    ctx.lineTo(rx - 1, massCY)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(rx - 1, massCY)
    ctx.lineTo(rx - 5, massCY - 3)
    ctx.lineTo(rx - 5, massCY + 3)
    ctx.closePath()
    ctx.fillStyle = C_RED
    ctx.fill()
  }

  /* 电动机 + 偏心轮（坐在横梁上方） */
  if (withMotor) {
    const mx = cx + 4
    const my = yTop - 15
    /* 机座 */
    rr(ctx, mx - 10, yTop - 6, 20, 4, 1.2)
    ctx.fillStyle = '#90A4AE'
    ctx.fill()
    ctx.strokeStyle = INK
    ctx.lineWidth = 1.3
    ctx.stroke()
    /* 机身 */
    rr(ctx, mx - 9, my - 11, 18, 20, 3.5)
    const mGrad = ctx.createLinearGradient(mx - 9, 0, mx + 9, 0)
    mGrad.addColorStop(0, '#90A4AE')
    mGrad.addColorStop(0.5, '#546E7A')
    mGrad.addColorStop(1, '#37474F')
    ctx.fillStyle = mGrad
    ctx.fill()
    ctx.strokeStyle = INK
    ctx.lineWidth = 1.5
    ctx.stroke()
    /* 散热纹 */
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'
    ctx.lineWidth = 0.9
    for (const d of [-4, 0, 4]) {
      ctx.beginPath()
      ctx.moveTo(mx + d, my - 9.5)
      ctx.lineTo(mx + d, my + 3)
      ctx.stroke()
    }
    /* 偏心轮盘 */
    ctx.beginPath()
    ctx.arc(mx, my, 6.2, 0, Math.PI * 2)
    ctx.fillStyle = '#ECEFF1'
    ctx.fill()
    ctx.strokeStyle = INK
    ctx.lineWidth = 1.5
    ctx.stroke()
    /* 轮辐 */
    const a = motorAngle
    for (let k = 0; k < 2; k++) {
      const ang = a + k * Math.PI
      ctx.beginPath()
      ctx.moveTo(mx + Math.cos(ang) * 1.6, my + Math.sin(ang) * 1.6)
      ctx.lineTo(mx + Math.cos(ang) * 5.4, my + Math.sin(ang) * 5.4)
      ctx.strokeStyle = 'rgba(47,42,38,0.45)'
      ctx.lineWidth = 0.9
      ctx.stroke()
    }
    /* 偏心销 */
    ctx.beginPath()
    ctx.arc(mx + Math.cos(a) * 2.4, my + Math.sin(a) * 2.4, 1.9, 0, Math.PI * 2)
    ctx.fillStyle = C_ORANGE
    ctx.fill()
    ctx.strokeStyle = INK
    ctx.lineWidth = 1.1
    ctx.stroke()
    /* 轴心 */
    ctx.beginPath()
    ctx.arc(mx, my, 1.3, 0, Math.PI * 2)
    ctx.fillStyle = INK
    ctx.fill()
  }
  ctx.restore()
  return { baseY, eq, massCY, massCX }
}

/* 位移-时间屏幕（墨线风格小屏） */
function drawScreen(ctx, x, y, w, h, { title } = {}) {
  ctx.save()
  rr(ctx, x, y, w, h, 7)
  const g = ctx.createLinearGradient(0, y, 0, y + h)
  g.addColorStop(0, '#0F2A22')
  g.addColorStop(1, '#07130F')
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#5A7A6E'
  ctx.lineWidth = 1.2
  ctx.stroke()
  ctx.strokeStyle = 'rgba(120,220,170,0.13)'
  ctx.lineWidth = 0.7
  for (let i = 1; i < 10; i++) {
    const gx = x + (w * i) / 10
    ctx.beginPath()
    ctx.moveTo(gx, y + 1)
    ctx.lineTo(gx, y + h - 1)
    ctx.stroke()
  }
  for (let j = 1; j < 4; j++) {
    const gy = y + (h * j) / 4
    ctx.beginPath()
    ctx.moveTo(x + 1, gy)
    ctx.lineTo(x + w - 1, gy)
    ctx.stroke()
  }
  ctx.strokeStyle = 'rgba(120,220,170,0.32)'
  ctx.beginPath()
  ctx.moveTo(x + 1, y + h / 2)
  ctx.lineTo(x + w - 1, y + h / 2)
  ctx.stroke()
  if (title) lbl(ctx, title, x + 6, y + 8, { fs: 6.4, weight: 700, color: 'rgba(190,240,215,0.85)' })
  ctx.restore()
}

/* ============================================================
 * 步骤 ① 固有振动（自由振动）：f₀ = 2.0 Hz，T₀ = 0.50 s
 * ============================================================ */
function drawStep0(ctx, st) {
  /* ---- 左卡：共振仪（撤去驱动，只有弹簧与振子） ---- */
  const LX = -300
  const TOP = -132
  const PW = 298
  const PH = 232
  ctx.save()
  rr(ctx, LX, TOP, PW, PH, 10)
  ctx.fillStyle = '#FFFFFF'
  ctx.fill()
  ctx.strokeStyle = '#CFD8DC'
  ctx.lineWidth = 1.3
  ctx.stroke()
  lbl(ctx, '弹簧振子：撤去外力后只在弹力作用下振动', LX + 11, TOP + 15, { fs: 9.2, weight: 800, color: '#37474F' })

  const relT = st.relT
  const A0PX = 34
  const om = 2 * Math.PI * F0
  const disp = st.active ? A0PX * Math.exp(-0.30 * relT) * Math.cos(om * relT) : 0
  drawRig(ctx, LX + 148, TOP + 72, { H: 140, ampPx: disp, withMotor: false, coil: '#66BB6A' })
  /* 标注 */
  lbl(ctx, '固有频率', LX + 14, TOP + 40, { fs: 8, weight: 700, color: '#78909C' })
  lbl(ctx, 'f₀ = 2.0 Hz', LX + 14, TOP + 56, { fs: 15, weight: 800, color: C_BLUE, font: MONO })
  lbl(ctx, 'T₀ = 0.50 s', LX + 14, TOP + 74, { fs: 10, weight: 800, color: C_ORANGE, font: MONO })
  lbl(ctx, '质量 m + 劲度系数 k', LX + 14, TOP + 92, { fs: 7.4, weight: 600, color: '#78909C' })
  if (!st.active) {
    lbl(ctx, '被拉开的振子，松手后开始振动…', LX + PW / 2, TOP + PH - 16, { fs: 8.4, weight: 700, color: '#546E7A', align: 'center' })
  } else {
    lbl(ctx, '看右侧：位移随时间按正弦规律变化（周期 T₀ = 0.50 s）', LX + PW / 2, TOP + PH - 16, { fs: 8.0, weight: 700, color: '#546E7A', align: 'center' })
  }
  ctx.restore()

  /* ---- 右卡：位移—时间图像 ---- */
  const RX = 8
  const RW = 292
  ctx.save()
  rr(ctx, RX, TOP, RW, PH, 10)
  ctx.fillStyle = '#FFFFFF'
  ctx.fill()
  ctx.strokeStyle = '#CFD8DC'
  ctx.lineWidth = 1.3
  ctx.stroke()
  lbl(ctx, '位移—时间图像（x–t）', RX + 11, TOP + 15, { fs: 9.6, weight: 800, color: '#37474F' })
  const px0 = RX + 34
  const py0 = TOP + 38
  const pw = RW - 34 - 14
  const ph = PH - 38 - 30
  const cy = py0 + ph / 2
  const yAmp = ph / 2 - 8
  const T_MAX = 4.2
  const tx = tt => px0 + (tt / T_MAX) * pw
  /* 坐标轴 */
  ctx.strokeStyle = '#90A4AE'
  ctx.lineWidth = 1.1
  ctx.beginPath()
  ctx.moveTo(px0, py0)
  ctx.lineTo(px0, py0 + ph)
  ctx.lineTo(px0 + pw, py0 + ph)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(px0, cy)
  ctx.lineTo(px0 + pw, cy)
  ctx.strokeStyle = 'rgba(120,144,156,0.5)'
  ctx.lineWidth = 0.9
  ctx.setLineDash([4, 3])
  ctx.stroke()
  ctx.setLineDash([])
  /* 刻度 */
  for (let s = 0; s <= 4; s++) {
    lbl(ctx, `${s}`, tx(s), py0 + ph + 10, { fs: 6.8, weight: 600, color: '#78909C', align: 'center', font: MONO })
    ctx.strokeStyle = '#B0BEC5'
    ctx.lineWidth = 0.8
    ctx.beginPath()
    ctx.moveTo(tx(s), py0 + ph)
    ctx.lineTo(tx(s), py0 + ph + 3)
    ctx.stroke()
  }
  lbl(ctx, 't / s', px0 + pw - 2, py0 + ph + 10, { fs: 6.8, weight: 700, color: '#78909C', align: 'right' })
  lbl(ctx, 'x', px0 - 7, py0 + 2, { fs: 8, weight: 800, color: '#546E7A', align: 'right' })
  /* 包络线（阻尼衰减） */
  if (st.active) {
    ctx.save()
    ctx.strokeStyle = 'rgba(120,144,156,0.45)'
    ctx.lineWidth = 1
    ctx.setLineDash([3, 3])
    for (const sgn of [-1, 1]) {
      ctx.beginPath()
      for (let t = 0; t <= Math.min(relT, T_MAX); t += 0.05) {
        const xx = tx(t)
        const yy = cy - sgn * yAmp * Math.exp(-0.30 * t)
        if (t === 0) ctx.moveTo(xx, yy)
        else ctx.lineTo(xx, yy)
      }
      ctx.stroke()
    }
    ctx.restore()
    /* 实测曲线（渐进绘制） */
    const tEnd = Math.min(relT, T_MAX)
    ctx.save()
    ctx.strokeStyle = C_BLUE
    ctx.lineWidth = 2.2
    ctx.lineJoin = 'round'
    ctx.beginPath()
    const steps = Math.max(2, Math.ceil(tEnd * 90))
    for (let i = 0; i <= steps; i++) {
      const t = (tEnd * i) / steps
      const xx = tx(t)
      const yy = cy - yAmp * Math.exp(-0.30 * t) * Math.cos(om * t)
      if (i === 0) ctx.moveTo(xx, yy)
      else ctx.lineTo(xx, yy)
    }
    ctx.stroke()
    /* 当前点 */
    const xn = tx(tEnd)
    const yn = cy - yAmp * Math.exp(-0.30 * tEnd) * Math.cos(om * tEnd)
    ctx.beginPath()
    ctx.arc(xn, yn, 3.4, 0, Math.PI * 2)
    ctx.fillStyle = C_ORANGE
    ctx.fill()
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = 1.2
    ctx.stroke()
    ctx.restore()
    /* 周期标注：相邻两个波峰（0.50 s → 1.00 s） */
    if (relT >= 1.08) {
      const x1 = tx(0.5)
      const x2 = tx(1.0)
      const yTopMark = cy - yAmp * Math.exp(-0.30 * 0.5) - 12
      ctx.strokeStyle = C_ORANGE
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.moveTo(x1, yTopMark + 4)
      ctx.lineTo(x1, cy - yAmp * Math.exp(-0.30 * 0.5) - 4)
      ctx.moveTo(x2, yTopMark + 4)
      ctx.lineTo(x2, cy - yAmp * Math.exp(-0.30 * 1.0) - 4)
      ctx.moveTo(x1, yTopMark)
      ctx.lineTo(x2, yTopMark)
      ctx.stroke()
      lbl(ctx, 'T₀ = 0.50 s', (x1 + x2) / 2, yTopMark - 8, { fs: 7.6, weight: 800, color: C_ORANGE, align: 'center', font: MONO })
    }
  } else {
    lbl(ctx, '点下方按钮：拉开后松手', px0 + pw / 2, cy - 10, { fs: 8.6, weight: 700, color: '#90A4AE', align: 'center' })
  }
  ctx.restore()

  /* ---- 底部信息条 ---- */
  ctx.save()
  rr(ctx, -300, 112, 600, 32, 9)
  ctx.fillStyle = '#F1F8E9'
  ctx.fill()
  ctx.strokeStyle = '#C5E1A5'
  ctx.lineWidth = 1.1
  ctx.stroke()
  lbl(ctx, '固有频率 f₀ = 2.0 Hz', -288, 128, { fs: 8.8, weight: 800, color: C_GREEN })
  lbl(ctx, '周期 T₀ = 1/f₀ = 0.50 s', -108, 128, { fs: 8.8, weight: 800, color: C_BLUE, font: MONO })
  lbl(ctx, 'f₀ = (1/2π)·√(k/m)：由 m 和 k 决定', 70, 128, { fs: 8.8, weight: 800, color: '#5D4037' })
  ctx.restore()
}

/* ============================================================
 * 步骤 ② 受迫振动：f_d = 1.0 Hz（慢） vs 3.0 Hz（快）
 * ============================================================ */
function drawStep1(ctx, st) {
  const TOP = -132
  const PH = 236
  const defs = [
    {
      x: -300, f: S2.FA, start: S2.A0, dur: S2.A_DUR, played: st.playedA, prog: st.progA, live: st.inA,
      title: '慢驱动：f_d = 1.0 Hz', badge: 'f_d / f₀ = 0.50', badgeBg: '#E3F2FD', badgeSt: '#90CAF9', badgeC: '#0D47A1',
      line1: '稳定后振子按 1.0 Hz 振动（T = 1.0 s）', line2: '振子频率 ＝ 驱动力频率，振幅 A = 0.40 cm（小）', color: '#4FC3F7',
      nCycles: 2, bracket: 'T = 1.0 s',
    },
    {
      x: 8, f: S2.FB, start: S2.B0, dur: S2.B_DUR, played: st.playedB, prog: st.progB, live: st.inB,
      title: '快驱动：f_d = 3.0 Hz', badge: 'f_d / f₀ = 1.50', badgeBg: '#FFF3E0', badgeSt: '#FFB74D', badgeC: '#E65100',
      line1: '稳定后振子按 3.0 Hz 振动（T ≈ 0.33 s）', line2: '振子频率 ＝ 驱动力频率，振幅 A = 0.23 cm（小）', color: '#FFB74D',
      nCycles: 6, bracket: 'T ≈ 0.33 s',
    },
  ]
  defs.forEach(d => {
    const PW = 292
    ctx.save()
    rr(ctx, d.x, TOP, PW, PH, 10)
    ctx.fillStyle = d.live ? '#FFFDF6' : '#FFFFFF'
    ctx.fill()
    ctx.strokeStyle = d.live ? '#FB8C00' : '#CFD8DC'
    ctx.lineWidth = d.live ? 2.2 : 1.3
    ctx.stroke()
    lbl(ctx, d.title, d.x + 11, TOP + 15, { fs: 10.2, weight: 800, color: '#263238' })
    tagRight(ctx, d.x + PW - 8, TOP + 5, d.badge, { bg: d.badgeBg, stroke: d.badgeSt, color: d.badgeC, fs: 7.4, h: 18, padX: 6 })

    const A_cm = ampCm(d.f, F0, ZETA_MID)
    const relT = st.time - d.start
    const liveNow = d.live && relT >= 0
    const phase = liveNow ? 2 * Math.PI * d.f * relT : 0
    const ampPx = liveNow ? A_cm * 22 * Math.cos(phase) : 0
    drawRig(ctx, d.x + PW / 2 + 4, TOP + 46, { H: 88, ampPx, motorAngle: phase, coil: '#66BB6A' })
    lbl(ctx, `f_d = ${d.f.toFixed(1)} Hz → 电机 ${Math.round(d.f * 60)} r/min · 振幅 A = ${A_cm.toFixed(2)} cm`, d.x + PW / 2, TOP + 142, { fs: 7.8, weight: 800, color: d.live ? C_ORANGE : '#546E7A', align: 'center' })

    /* 位移—时间屏幕（2.0 s 窗口） */
    const bx = d.x + 10
    const by = TOP + 150
    const bw = PW - 20
    const bh = 58
    drawScreen(ctx, bx, by, bw, bh, { title: `振子的 x–t 图像（窗口 2.0 s）` })
    if (d.played) {
      const p = d.prog
      const wx0 = bx + 6
      const ww = bw - 12
      const cyT = by + bh / 2
      const ampT = A_cm * 34
      ctx.save()
      rr(ctx, bx + 1, by + 1, bw - 2, bh - 2, 6)
      ctx.clip()
      ctx.strokeStyle = d.color
      ctx.lineWidth = 1.9
      ctx.lineJoin = 'round'
      ctx.beginPath()
      const steps = Math.max(2, Math.ceil(60 * p))
      for (let i = 0; i <= steps; i++) {
        const u = (p * i) / steps
        const xx = wx0 + ww * u
        const yy = cyT - ampT * Math.cos(2 * Math.PI * d.f * (u * d.dur))
        if (i === 0) ctx.moveTo(xx, yy)
        else ctx.lineTo(xx, yy)
      }
      ctx.stroke()
      /* 进度线 */
      if (p < 1) {
        ctx.strokeStyle = 'rgba(255,255,255,0.4)'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(wx0 + ww * p, by + 3)
        ctx.lineTo(wx0 + ww * p, by + bh - 3)
        ctx.stroke()
      }
      ctx.restore()
      /* 周期标注 */
      if (p >= 0.55) {
        const x1 = wx0
        const x2 = wx0 + (ww * periodOf(d.f)) / d.dur
        const ym = by + bh - 14
        ctx.strokeStyle = '#FFD54F'
        ctx.lineWidth = 1.3
        ctx.beginPath()
        ctx.moveTo(x1, ym)
        ctx.lineTo(x2, ym)
        ctx.moveTo(x1, ym - 3)
        ctx.lineTo(x1, ym + 3)
        ctx.moveTo(x2, ym - 3)
        ctx.lineTo(x2, ym + 3)
        ctx.stroke()
        lbl(ctx, d.bracket, (x1 + x2) / 2, ym + 7.5, { fs: 6.8, weight: 800, color: '#FFE082', align: 'center', font: MONO })
      }
      lbl(ctx, '2.0 s', wx0 + ww - 2, by + bh - 7, { fs: 5.8, weight: 700, color: 'rgba(200,230,201,0.75)', align: 'right', font: MONO })
    } else {
      lbl(ctx, '待播放…', bx + bw / 2, by + bh / 2, { fs: 8, weight: 600, color: 'rgba(180,210,195,0.65)', align: 'center' })
    }
    lbl(ctx, d.line1, d.x + PW / 2, TOP + 220, { fs: 8.2, weight: 800, color: d.live ? C_ORANGE : '#37474F', align: 'center' })
    ctx.restore()
  })
  lbl(ctx, '受迫振动稳定后的频率 = 驱动力频率（与固有频率 f₀ = 2.0 Hz 无关）；远离 f₀ 时振幅都很小', 0, 120, { fs: 9.4, weight: 800, color: '#263238', align: 'center' })
  lbl(ctx, '1.0 Hz：2.0 s 内 2 个波，T = 1.0 s；3.0 Hz：2.0 s 内 6 个波，T ≈ 0.33 s —— 越“快”驱动力，振动越密', 0, 136, { fs: 8.2, weight: 600, color: '#607D8B', align: 'center' })
}

/* ============================================================
 * 步骤 ③ 扫频找共振：0.4 → 4.4 Hz，中阻尼 ζ=0.10，f₀=2.0 Hz
 * ============================================================ */
function drawChartFrame(ctx, bx, by, bw, bh, { title, xMin = CHART_F_MIN, xMax = CHART_F_MAX, yMax = CHART_A_MAX, xLabel = 'f_d / Hz', yLabel = 'A / cm' } = {}) {
  ctx.save()
  rr(ctx, bx, by, bw, bh, 10)
  ctx.fillStyle = '#FFFFFF'
  ctx.fill()
  ctx.strokeStyle = '#CFD8DC'
  ctx.lineWidth = 1.3
  ctx.stroke()
  lbl(ctx, title, bx + 12, by + 14, { fs: 9.4, weight: 800, color: '#37474F' })
  const px0 = bx + 38
  const py0 = by + 42
  const pw = bw - 38 - 14
  const ph = bh - 42 - 32
  const xOf = f => px0 + ((f - xMin) / (xMax - xMin)) * pw
  const yOf = a => py0 + ph - (Math.min(a, yMax) / yMax) * ph
  /* 网格 */
  ctx.strokeStyle = 'rgba(120,144,156,0.16)'
  ctx.lineWidth = 0.8
  for (let a = 1; a <= Math.floor(yMax); a++) {
    ctx.beginPath()
    ctx.moveTo(px0, yOf(a))
    ctx.lineTo(px0 + pw, yOf(a))
    ctx.stroke()
  }
  for (let f = 1; f <= 4; f++) {
    ctx.beginPath()
    ctx.moveTo(xOf(f), py0)
    ctx.lineTo(xOf(f), py0 + ph)
    ctx.stroke()
  }
  /* 坐标轴 */
  ctx.strokeStyle = '#78909C'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.moveTo(px0, py0)
  ctx.lineTo(px0, py0 + ph)
  ctx.lineTo(px0 + pw, py0 + ph)
  ctx.stroke()
  /* 刻度 */
  for (let f = 1; f <= 4; f++) {
    lbl(ctx, `${f}.0`, xOf(f), py0 + ph + 10, { fs: 6.8, weight: 600, color: '#78909C', align: 'center', font: MONO })
  }
  for (let a = 1; a <= Math.floor(yMax); a++) {
    lbl(ctx, `${a}`, px0 - 6, yOf(a), { fs: 6.8, weight: 600, color: '#78909C', align: 'right', font: MONO })
  }
  lbl(ctx, '0', px0 - 6, py0 + ph, { fs: 6.8, weight: 600, color: '#78909C', align: 'right', font: MONO })
  lbl(ctx, xLabel, px0 + pw - 2, py0 + ph - 8, { fs: 6.6, weight: 700, color: '#90A4AE', align: 'right' })
  lbl(ctx, yLabel, px0 + 2, py0 - 8, { fs: 6.8, weight: 700, color: '#78909C' })
  /* f₀ 虚线 */
  const xf0 = xOf(F0)
  ctx.strokeStyle = 'rgba(230,81,0,0.65)'
  ctx.lineWidth = 1.3
  ctx.setLineDash([5, 4])
  ctx.beginPath()
  ctx.moveTo(xf0, py0)
  ctx.lineTo(xf0, py0 + ph)
  ctx.stroke()
  ctx.setLineDash([])
  lbl(ctx, `f₀ = ${F0.toFixed(1)} Hz`, xf0 + 4, py0 + 8, { fs: 7.2, weight: 800, color: C_ORANGE })
  ctx.restore()
  return { px0, py0, pw, ph, xOf, yOf }
}

function plotCurve(ctx, geo, f0, zeta, { color = C_BLUE, lw = 2.4, alpha = 1, dash = null, fMin = CHART_F_MIN, fMax = CHART_F_MAX } = {}) {
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.strokeStyle = color
  ctx.lineWidth = lw
  ctx.lineJoin = 'round'
  if (dash) ctx.setLineDash(dash)
  ctx.beginPath()
  const n = 140
  for (let i = 0; i <= n; i++) {
    const f = fMin + ((fMax - fMin) * i) / n
    const xx = geo.xOf(f)
    const yy = geo.yOf(ampCm(f, f0, zeta))
    if (i === 0) ctx.moveTo(xx, yy)
    else ctx.lineTo(xx, yy)
  }
  ctx.stroke()
  ctx.restore()
}

function drawStep2(ctx, st) {
  const TOP = -132

  /* ---- 左：大共振仪 ---- */
  ctx.save()
  rr(ctx, -300, TOP, 272, 250, 10)
  ctx.fillStyle = '#FFFFFF'
  ctx.fill()
  ctx.strokeStyle = '#CFD8DC'
  ctx.lineWidth = 1.3
  ctx.stroke()
  lbl(ctx, '受迫振动共振仪（中弹簧 f₀ = 2.0 Hz · 中阻尼）', -289, TOP + 15, { fs: 8.8, weight: 800, color: '#37474F' })

  let fShow = st.fShow
  let aShow = st.aShow
  let phase = 0
  let motorAngle = 0
  let activeMotor = false
  if (st.done) {
    const fm = peakFreq(F0, ZETA_MID)
    const tHold = st.time - S3.HOLD
    phase = 2 * Math.PI * fm * tHold
    motorAngle = phase
    activeMotor = true
  } else if (st.time >= S3.T0) {
    const sp = sweepPhase(st.time)
    phase = sp.ph
    motorAngle = sp.ph
    activeMotor = true
  }
  const phi = (phaseDeg(fShow, F0, ZETA_MID) * Math.PI) / 180
  const resNow = (st.sweeping && inResonance(fShow, F0)) || st.done
  const glow = resNow ? 0.65 + 0.35 * Math.abs(Math.sin(st.time * 8)) : 0
  const ampPx = activeMotor ? aShow * CM_PX * Math.cos(phase - phi) : 0
  const rig = drawRig(ctx, -160, TOP + 66, {
    H: 162, ampPx, motorAngle, withMotor: true, showRuler: true, coil: '#66BB6A', glow, rulerCm: 2,
  })
  lbl(ctx, '偏心轮驱动 · 每圈推 1 次', -292, TOP + 44, { fs: 7.4, weight: 600, color: '#78909C' })
  lbl(ctx, `f_d = ${fShow.toFixed(2)} Hz`, -292, TOP + 62, { fs: 12.5, weight: 800, color: C_BLUE, font: MONO })
  lbl(ctx, `r = f_d/f₀ = ${ratioOf(fShow, F0).toFixed(2)}`, -292, TOP + 78, { fs: 7.6, weight: 700, color: '#546E7A', font: MONO })
  lbl(ctx, `A = ${aShow.toFixed(2)} cm`, -292, TOP + 94, { fs: 11.5, weight: 800, color: resNow ? C_RED : C_ORANGE, font: MONO })
  if (rig && resNow) {
    tagRight(ctx, -40, TOP + 8, '● 共振！', { bg: '#FFEBEE', stroke: '#EF9A9A', color: C_RED, fs: 8.4, h: 18, padX: 7 })
  }
  /* 底部刻度尺说明 */
  lbl(ctx, `刻度尺：0 刻度 = 平衡位置，每格 1 cm（示意 1 cm = ${CM_PX} px）`, -164, TOP + 236, { fs: 7.2, weight: 600, color: '#90A4AE', align: 'center' })
  ctx.restore()

  /* ---- 右：共振曲线 ---- */
  const bx = -22
  const by = TOP
  const geo = drawChartFrame(ctx, bx, by, 322, 250, { title: '共振曲线：稳态振幅 A 随驱动力频率 f_d 变化' })

  /* 理论完整曲线（浅灰虚线） */
  plotCurve(ctx, geo, F0, ZETA_MID, { color: '#B0BEC5', lw: 1.4, dash: [5, 4], alpha: 0.9 })

  /* 已扫过的部分（蓝色实线） */
  if (st.time >= S3.T0) {
    let fEnd = CHART_F_MAX
    if (st.sweeping) fEnd = Math.max(CHART_F_MIN + 0.01, fShow)
    plotCurve(ctx, geo, F0, ZETA_MID, { color: C_BLUE, lw: 2.6, fMax: fEnd })
  }
  /* 当前点 */
  if (st.time >= S3.T0) {
    const px = geo.xOf(fShow)
    const py = geo.yOf(aShow)
    /* 垂线到横轴 */
    ctx.save()
    ctx.strokeStyle = 'rgba(230,81,0,0.45)'
    ctx.lineWidth = 1
    ctx.setLineDash([3, 3])
    ctx.beginPath()
    ctx.moveTo(px, py)
    ctx.lineTo(px, geo.py0 + geo.ph)
    ctx.stroke()
    ctx.restore()
    const pulse = resNow ? 1 + 0.25 * Math.abs(Math.sin(st.time * 9)) : 1
    ctx.beginPath()
    ctx.arc(px, py, 5.2 * pulse, 0, Math.PI * 2)
    ctx.fillStyle = C_ORANGE
    ctx.fill()
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = 1.6
    ctx.stroke()
    if (resNow) {
      ctx.beginPath()
      ctx.arc(px, py, 11 * pulse, 0, Math.PI * 2)
      ctx.strokeStyle = 'rgba(198,40,40,0.55)'
      ctx.lineWidth = 1.6
      ctx.stroke()
      tagRight(ctx, bx + 322 - 10, by + 5, `共振峰：f_d = f₀ = ${F0.toFixed(1)} Hz，A_max = ${peakAmpCm(F0, ZETA_MID).toFixed(2)} cm`, {
        bg: '#FFEBEE', stroke: '#EF9A9A', color: C_RED, fs: 7.6, h: 18, padX: 6,
      })
    } else {
      lbl(ctx, `f_d = ${fShow.toFixed(2)} Hz → A = ${aShow.toFixed(2)} cm（${stateWord(fShow, F0)}）`, bx + 322 - 12, by + 30, {
        fs: 7.8, weight: 800, color: resNow ? C_RED : '#37474F', align: 'right',
      })
    }
  } else {
    lbl(ctx, '点下方按钮：自动扫频并实时描出共振曲线', bx + 322 / 2, geo.py0 + geo.ph / 2, { fs: 8.4, weight: 700, color: '#90A4AE', align: 'center' })
  }
  lbl(ctx, '恒幅驱动力模型：A = A₀ / √((1−r²)² + (2ζr)²)，A₀ = 0.30 cm，ζ = 0.10，r = f_d / f₀', bx + 12, by + 250 - 10, { fs: 7.0, weight: 600, color: '#90A4AE' })
}

/* ============================================================
 * 步骤 ④ 阻尼与共振曲线
 * ============================================================ */
const DAMP_STYLE = [
  { color: '#E65100', bg: '#FFF3E0', stroke: '#FFB74D' },
  { color: '#1565C0', bg: '#E3F2FD', stroke: '#90CAF9' },
  { color: '#2E7D32', bg: '#F1F8E9', stroke: '#A5D6A7' },
]

function drawStep3(ctx, st) {
  const TOP = -132

  /* ---- 左：三条共振曲线 ---- */
  ctx.save()
  const bx = -300
  const geo = drawChartFrame(ctx, bx, TOP, 292, 250, { title: '三种阻尼下的共振曲线（f₀ = 2.0 Hz）' })
  ctx.restore()

  DAMPING_OPTIONS.forEach((o, i) => {
    const active = st.idx === i || st.allOn
    const dimmed = st.idx >= 0 && st.idx !== i && !st.allOn
    plotCurve(ctx, geo, F0, o.zeta, {
      color: DAMP_STYLE[i].color, lw: st.idx === i ? 2.9 : 2.1, alpha: dimmed ? 0.32 : 1,
    })
    /* 峰值点 */
    const fm = peakFreq(F0, o.zeta)
    const am = peakAmpCm(F0, o.zeta)
    const px = geo.xOf(fm)
    const py = geo.yOf(am)
    ctx.beginPath()
    ctx.arc(px, py, st.idx === i ? 4.6 : 3.4, 0, Math.PI * 2)
    ctx.fillStyle = active ? DAMP_STYLE[i].color : '#B0BEC5'
    ctx.fill()
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = 1.3
    ctx.stroke()
    if (active) {
      lbl(ctx, `${am.toFixed(2)}`, px + 7, py - 2, { fs: 7.4, weight: 800, color: DAMP_STYLE[i].color, font: MONO })
    }
  })
  lbl(ctx, 'A₀ = 0.30 cm；峰值 A_max = A₀ / (2ζ√(1−ζ²))，半功率带宽 Δf = 2ζf₀', bx + 12, TOP + 250 - 10, { fs: 7.0, weight: 600, color: '#90A4AE' })

  /* ---- 右：三张阻尼卡 + 应用与防止 ---- */
  const RX = 2
  const RW = 298
  DAMPING_OPTIONS.forEach((o, i) => {
    const y = TOP + i * 47
    const active = st.idx === i
    const am = peakAmpCm(F0, o.zeta)
    const ds = DAMP_STYLE[i]
    ctx.save()
    rr(ctx, RX, y, RW, 42, 9)
    ctx.fillStyle = active ? ds.bg : '#FFFFFF'
    ctx.fill()
    ctx.strokeStyle = active ? ds.stroke : '#CFD8DC'
    ctx.lineWidth = active ? 2 : 1.2
    ctx.stroke()
    ctx.fillStyle = ds.color
    rr(ctx, RX, y + 7, 4.5, 28, 2)
    ctx.fill()
    lbl(ctx, `${o.name}  ζ = ${o.zeta.toFixed(2)}`, RX + 12, y + 13, { fs: 9.6, weight: 800, color: ds.color })
    lbl(ctx, `峰值 A_max = ${am.toFixed(2)} cm`, RX + RW - 10, y + 13, { fs: 8.2, weight: 800, color: '#37474F', align: 'right', font: MONO })
    lbl(ctx, o.note, RX + 12, y + 30, { fs: 8.0, weight: 600, color: '#546E7A' })
    ctx.restore()
  })

  /* 应用与防止 */
  const AY = TOP + 144
  const AH = 106
  ctx.save()
  rr(ctx, RX, AY, RW, AH, 9)
  ctx.fillStyle = '#FFF8E7'
  ctx.fill()
  ctx.strokeStyle = '#E6C37A'
  ctx.lineWidth = 1.2
  ctx.stroke()
  lbl(ctx, '🔧 共振的利用与防止', RX + 10, AY + 14, { fs: 9.4, weight: 800, color: '#8A5A00' })
  lbl(ctx, '利用（要接近 f₀、减小阻尼）', RX + 10, AY + 32, { fs: 7.8, weight: 800, color: C_GREEN })
  lbl(ctx, '· 共振筛筛选物料  · 荡秋千（按 f₀ 推）', RX + 10, AY + 45, { fs: 7.6, weight: 600, color: '#5D4A1F' })
  lbl(ctx, '· 收音机调谐选台  · 核磁共振成像（MRI）', RX + 10, AY + 57, { fs: 7.6, weight: 600, color: '#5D4A1F' })
  lbl(ctx, '防止（要远离 f₀、增大阻尼）', RX + 10, AY + 72, { fs: 7.8, weight: 800, color: C_RED })
  lbl(ctx, '· 部队过桥便步走  · 大桥、高楼装阻尼器', RX + 10, AY + 85, { fs: 7.6, weight: 600, color: '#5D4A1F' })
  lbl(ctx, '· 机器加减振底座  · 声音的共鸣：同频率音叉“一敲一应”', RX + 10, AY + 97, { fs: 7.6, weight: 600, color: '#5D4A1F' })
  ctx.restore()
}

/* ============================================================
 * 场景总绘制
 * ============================================================ */
function drawScene(ctx, R, st, step) {
  const W = R.W
  const H = R.H
  ctx.fillStyle = '#F8FAFC'
  ctx.fillRect(-W / 2, -H / 2, W, H)
  const sky = ctx.createLinearGradient(0, -190, 0, 120)
  sky.addColorStop(0, '#EEF5FB')
  sky.addColorStop(1, '#F9FCFE')
  ctx.fillStyle = sky
  ctx.fillRect(-310, -190, 620, 310)

  ctx.fillStyle = INK
  ctx.font = `800 15px ${FONT}`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText('共振实验 · 实验演示', -300, -177)
  tag(ctx, -300, -166, STEPS[step].name, {
    bg: '#FFF8E7', stroke: '#E6C37A', color: '#8A5A00', fs: 10.5, h: 21,
  })

  if (step === 0) drawStep0(ctx, st)
  else if (step === 1) drawStep1(ctx, st)
  else if (step === 2) drawStep2(ctx, st)
  else drawStep3(ctx, st)

  /* 底部总结胶囊（长句自动缩字号） */
  const sum = summaryText(step, st)
  const chipFont = fs => `700 ${fs}px ${FONT}`
  ctx.save()
  ctx.font = chipFont(10.5)
  const rawW = ctx.measureText(sum).width
  const sumFs = rawW + 30 > 586 ? Math.max(6.8, (10.5 * (586 - 30)) / rawW) : 10.5
  ctx.font = chipFont(sumFs)
  const sumW = Math.min(586, ctx.measureText(sum).width + 30)
  ctx.restore()
  chip(ctx, 0, 172, sumW, 24, sum, {
    fill: 'rgba(255,255,255,0.95)',
    stroke: 'rgba(120,144,156,0.45)',
    color: '#37474F',
    fs: sumFs,
  })
}

/* ================= React 组件 ================= */

export default function SoundResonanceScene() {
  const canvasRef = useRef(null)
  const animRef = useRef(null)
  const toneRef = useRef(null)
  const S = useRef({ tab: 1, step: 0, t: 0, run: false, fired: {}, lastMotor: '' })
  const getTone = () => {
    if (!toneRef.current) toneRef.current = createResonanceTone()
    return toneRef.current
  }

  const [tab, setTab] = useState(1)
  const compact = useCompactUI()
  const [portrait, setPortrait] = useState(() => typeof window !== 'undefined'
    && window.matchMedia('(orientation: portrait)').matches)
  const [, setUi] = useState(0)
  const bump = () => setUi(v => v + 1)
  const [labKey, setLabKey] = useState(0)
  const lastKey = useRef('')

  useEffect(() => {
    const onResize = () => setPortrait(window.matchMedia('(orientation: portrait)').matches)
    window.addEventListener('resize', onResize)
    window.addEventListener('orientationchange', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      window.removeEventListener('orientationchange', onResize)
    }
  }, [])

  useEffect(() => () => {
    if (toneRef.current) {
      toneRef.current.close()
      toneRef.current = null
    }
  }, [])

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
      canvas.width = width * dpr
      canvas.height = height * dpr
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
      drawScene(ctx, R, st, s.step)
      ctx.restore()

      /* 同步音效 */
      const tone = toneRef.current
      if (tone) {
        if (s.run && !st.done) {
          for (const ev of st.events) {
            if (s.t >= ev.t && !s.fired[ev.id]) {
              s.fired[ev.id] = true
              if (ev.kind === 'tick') tone.tick(ev.level || 0.4)
              else if (ev.kind === 'tone') tone.tone(ev.freq, ev.level || 0.5, { dur: ev.dur || 0.6 })
              else if (ev.kind === 'chime') tone.tone(ev.freq, ev.level || 0.5, { dur: ev.dur || 0.6, type: 'sine' })
              else if (ev.kind === 'fork') tone.fork(ev.freq || 440, { level: ev.level || 0.7 })
            }
          }
        }
        const mKey = st.motor && st.motor.on ? `${st.motor.hz.toFixed(2)}|${st.motor.level.toFixed(2)}` : 'off'
        if (mKey !== s.lastMotor) {
          s.lastMotor = mKey
          if (st.motor && st.motor.on) tone.motorSet(st.motor.hz, st.motor.level)
          else tone.motorSet(1, 0)
        }
      }

      const phase = st.done ? 'd' : st.running ? 'r' : 'i'
      const key = `${s.step}|${phase}|${st.idx ?? ''}|${st.inA ? 1 : 0}${st.inB ? 1 : 0}${st.playedA ? 1 : 0}${st.playedB ? 1 : 0}|${st.res ? 1 : 0}`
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
      if (toneRef.current) toneRef.current.stop()
      S.current.lastMotor = 'off'
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab])

  function chooseStep(i) {
    const s = S.current
    s.step = i
    s.t = 0
    s.run = false
    s.fired = {}
    s.lastMotor = 'off'
    if (toneRef.current) toneRef.current.stop()
    lastKey.current = ''
    bump()
  }

  function changeTab(next) {
    S.current.tab = next
    setTab(next)
    if (next === 1) chooseStep(0)
    if (toneRef.current) toneRef.current.stop()
    S.current.lastMotor = 'off'
    bump()
  }

  function resetAll() {
    if (S.current.tab === 2) {
      setLabKey(k => k + 1)
      bump()
      return
    }
    chooseStep(0)
  }

  const s = S.current
  const step = s.step
  const st = demoState(step, s.t, s.run)
  const { done, running } = st

  function primaryFn() {
    const cur = S.current
    const d = DUR[cur.step]
    if (!cur.run || cur.t >= d) {
      cur.t = 0
      cur.run = true
      cur.fired = {}
    }
    getTone().unlock()
    bump()
  }

  const PRIMARY_IDLE = [
    '▶ 松开弹簧振子，看它自由振动',
    '▶ 先慢驱动（1.0 Hz）再快驱动（3.0 Hz）',
    '▶ 自动扫频 0.4 → 4.4 Hz，描出共振曲线',
    '▶ 依次对比小 / 中 / 大三种阻尼',
  ]
  const PRIMARY_RUN = [
    '松开振子 → 看它按 f₀ 自由振动…',
    '驱动力 1.0 Hz → 3.0 Hz…',
    '扫频中：0.4 → 4.4 Hz，寻找共振峰…',
    '小阻尼 → 中阻尼 → 大阻尼…',
  ]
  const primaryLabel = !s.run
    ? PRIMARY_IDLE[step]
    : done
      ? '↺ 再演示一次'
      : PRIMARY_RUN[step]

  const liveItems = step === 0
    ? [
      ['固有频率 f₀', '2.0 Hz', C_BLUE],
      ['周期 T₀', '0.50 s', C_ORANGE],
      ['自由振动', st.active ? '阻尼衰减' : '待松手', C_GREEN],
    ]
    : step === 1
      ? [
        ['慢驱动 1.0 Hz', st.playedA ? 'T = 1.0 s · 0.40 cm' : '待播放', st.playedA ? '#0D47A1' : '#90A4AE'],
        ['快驱动 3.0 Hz', st.playedB ? 'T ≈ 0.33 s · 0.23 cm' : '待播放', st.playedB ? C_ORANGE : '#90A4AE'],
        ['结论', 'f = f_d（与 f₀ 无关）', C_GREEN],
      ]
      : step === 2
        ? [
          ['驱动力频率 f_d', st.time >= S3.T0 ? `${st.fShow.toFixed(2)} Hz` : '0.40 Hz', C_BLUE],
          ['振幅 A', st.time >= S3.T0 ? `${st.aShow.toFixed(2)} cm` : '0.33 cm', C_ORANGE],
          ['状态', st.done ? '共振（峰值）' : st.time >= S3.T0 ? stateWord(st.fShow, F0) : '待扫频', st.done || st.res ? C_RED : '#455A64'],
        ]
        : [
          ['小阻尼 ζ=0.05', '峰值 3.00 cm · 高而尖', '#E65100'],
          ['中阻尼 ζ=0.10', '峰值 1.51 cm', '#1565C0'],
          ['大阻尼 ζ=0.20', '峰值 0.77 cm · 低而宽', '#2E7D32'],
        ]

  const footNote = step === 0
    ? '固有频率由系统本身决定：f₀ = (1/2π)·√(k/m)'
    : step === 1
      ? '受迫振动稳定后的频率 = 驱动力频率'
      : step === 2
        ? '恒幅驱动力模型 A = A₀/√((1−r²)²+(2ζr)²)；嗡鸣为示意'
        : '阻尼越小峰越高越窄；利用共振与防止共振'

  const title = '共振实验'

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
        <NbSoundResonanceLab key={labKey} />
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
      <div className="mp-diff" style={{ ...styles.workspace, ...(compact && portrait ? styles.workspaceStack : null) }}>
        <div className="mp-demo" style={{ ...styles.demoPane, ...(compact && portrait ? styles.demoPaneStack : null) }}>
          {compact && (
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
                {primaryLabel}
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
                <div style={styles.panelTitle}>🔔 共振实验</div>
                <div style={styles.panelSub}>固有频率 · 受迫振动 · 共振曲线 · 阻尼与共振的利用和防止</div>
              </div>
              <span style={styles.badge}>高中提高</span>
            </div>

            {!compact && (
              <div style={styles.stepRow}>
                {STEPS.map((item, i) => (
                  <button key={item.short} type="button" style={i === step ? styles.stepOn : styles.stepBtn} onClick={() => chooseStep(i)}>
                    {item.short}
                  </button>
                ))}
              </div>
            )}

            <div style={{ ...styles.liveCard, ...(compact ? styles.liveCardCompact : null) }}>
              {liveItems.map(([k, v, color]) => (
                <div key={k} style={styles.liveItem}>
                  <span>{k}</span>
                  <b style={{ color }}>{v}</b>
                </div>
              ))}
            </div>

            {!compact && (
              <>
                <Section title="实验目的" color="#1565C0">{LESSON.purpose}</Section>
                <Section title="实验原理" color="#6A1B9A">{LESSON.principle}</Section>
                <Section title="实验器材" color="#0277BD">{LESSON.apparatus}</Section>
              </>
            )}
            <Section title="操作步骤" color="#2E7D32">
              <ol style={styles.ol}>
                {STEP_GUIDE[step].map((line, i) => <li key={i}>{line}</li>)}
              </ol>
            </Section>
            <Section title="注意事项" color="#C62828">
              <ul style={styles.ul}>
                {STEP_NOTES[step].map((line, i) => <li key={i}>{line}</li>)}
              </ul>
            </Section>
            <Section title="实验结论" color="#E65100"><div>{CONCLUSION[step]}</div></Section>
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
    width: 350,
    flex: '0 0 350px',
    minHeight: 0,
    background: '#fff',
    borderLeft: '1px solid #DDE5ED',
    boxShadow: '-6px 0 18px rgba(38,50,56,0.04)',
    display: 'flex',
    flexDirection: 'column',
  },
  sideCompact: { width: 284, flex: '0 0 284px' },
  sideStack: {
    width: '100%',
    flex: '1 1 auto',
    maxHeight: 'none',
    minHeight: 0,
    borderLeft: 'none',
    borderTop: '1px solid #DDE5ED',
    boxShadow: '0 -6px 18px rgba(38,50,56,0.10)',
  },
  sideScroll: { flex: '1 1 auto', minHeight: 0, overflowY: 'auto', padding: '12px 14px 10px', boxSizing: 'border-box' },
  sideFooter: { flex: '0 0 auto', padding: '8px 14px 12px', borderTop: '1px solid #EEF2F6', background: '#fff' },
  panelHead: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, marginBottom: 10 },
  panelTitle: { fontSize: 15, fontWeight: 800, color: '#263238' },
  panelSub: { fontSize: 11, color: '#78909C', marginTop: 3 },
  badge: { fontSize: 10, color: '#1565C0', background: '#E3F2FD', borderRadius: 999, padding: '3px 8px', whiteSpace: 'nowrap' },
  stepRow: { display: 'flex', gap: 5, marginBottom: 10, flexWrap: 'wrap' },
  stepBtn: { flex: '1 1 21%', border: '1px solid #CFD8DC', background: '#FAFCFE', color: '#546E7A', borderRadius: 7, padding: '7px 2px', fontSize: 10.2, cursor: 'pointer', whiteSpace: 'nowrap' },
  stepOn: { flex: '1 1 21%', border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 7, padding: '7px 2px', fontSize: 10.2, fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' },
  section: { borderTop: '1px solid #EEF2F6', padding: '6px 0 5px' },
  sectionTitle: { fontSize: 11, fontWeight: 800, letterSpacing: 0.4, marginBottom: 4 },
  sectionBody: { fontSize: 11.5, lineHeight: 1.65, color: '#455A64' },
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