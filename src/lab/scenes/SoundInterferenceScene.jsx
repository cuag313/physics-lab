import { useEffect, useRef, useState } from 'react'
import SceneShell from '../ui/SceneShell'
import { useCompactUI } from '../utils/compactUI'
import NbSoundInterferenceLab from './NbSoundInterferenceLab'
import { chip } from './brownianRig'
import { createInterferenceTone } from './interferenceTone'
import { V_SOUND, pathDiff, normAmp, fringeLines, beatFreq, beatPeriod } from './soundInterferenceModel'

/**
 * SoundInterferenceScene — 「声波干涉」（高中挑战 · 声波叠加 / 干涉 / 拍现象）
 *
 * Tab1 实验演示（墨线手绘，620×380，四步，带同步真实音效），声速统一取 v = 340 m/s（约 15 ℃ 空气）：
 *   ① 叠加原理：两列同频（f = 340 Hz，λ = 1.00 m）、同振幅声波相遇，
 *      同相（Δr = λ → Δφ = 2π）波峰遇波峰 → 加强 A = 2A₀；反相（Δr = λ/2 → Δφ = π）波峰遇波谷 → 抵消 A = 0
 *      音效：340 Hz 两列同相 → 反相（真静音）
 *   ② 调波程差：Δr 从 0 → λ/2（停留）→ λ，Δφ = 2πΔr/λ，A = 2A₀|cos(Δφ/2)| 周期变化，曲线 + 实时数值
 *   ③ 双波源干涉图样：两个同相波源 S₁、S₂ 相距 d = 2λ = 2.00 m，加强线 Δr = nλ（实线）、
 *      减弱线 Δr = (n+½)λ（虚线），呈双曲线族；逐点按 A = 2A₀|cos(πΔr/λ)| 计算底色
 *   ④ 拍现象：f₁ = 340 Hz、f₂ = 344 Hz 叠加，拍频 4 Hz、拍周期 0.25 s；包络慢动示意 + 拍音强弱条
 *      音效：真实 340 Hz + 344 Hz 同时发声（真实产生 4 Hz 的拍）
 *
 * Tab2 自己动手：NbSoundInterferenceLab（双扬声器 + 探测麦克风写实实验台，1 m = 100 px 示意）。
 * 物理口径统一在 soundInterferenceModel.js；音效统一在 interferenceTone.js。
 */

const DESIGN_W = 620
const DESIGN_H = 380
const FONT = '"Microsoft YaHei", sans-serif'
const MONO = '"Consolas","Courier New",monospace'
const INK = '#2F2A26'

const C_BLUE = '#1565C0'
const C_ORANGE = '#E65100'
const C_RED = '#C62828'
const C_TEAL = '#00838F'
const C_PURPLE = '#6A1B9A'

const V_S = V_SOUND
const F1 = 340 // Hz（步骤①②③ 声源频率）
const LAM1 = V_S / F1 // 1.00 m
const D2 = 2 * LAM1 // 2.00 m（步骤③ 两波源间距 d = 2λ）
const F_BEAT_A = 340 // Hz（步骤④）
const F_BEAT_B = 344 // Hz → 拍频 4 Hz
const BEAT_ENV_HZ = 0.4 // 慢动包络（图中拍周期 2.5 s；实际 4 Hz → 0.25 s）
const DUR = [6.4, 7.2, 6.8, 6.8]

const STEPS = [
  { short: '① 叠加原理', name: '① 两列声波相遇：波程差 Δr = nλ 加强、Δr = (n+½)λ 减弱' },
  { short: '② 调波程差', name: '② 调波程差 Δr：相位差 Δφ = 2πΔr/λ，合振幅 A = 2A₀|cos(Δφ/2)|' },
  { short: '③ 干涉图样', name: '③ 双波源干涉：加强线与减弱线相间分布（双曲线族）' },
  { short: '④ 拍现象', name: '④ 拍现象：两个频率相近的声波叠加，拍频 = |f₁ − f₂|' },
]

const STEP_GUIDE = {
  0: [
    '两个扬声器（或音叉）发出频率相同（f = 340 Hz，λ = v/f = 1.00 m）、振幅相同、相位差恒定的声波——满足相干条件，叠加后才能形成稳定的强弱分布。',
    '声波在某点相遇时，空气的振动遵循叠加原理：合位移等于两列波单独引起的位移之和。',
    '相长干涉（加强）：某点到两波源的波程差 Δr = r₁ − r₂ 是波长整数倍，Δr = nλ（n = 0,1,2…），相位差 Δφ = 2πΔr/λ = 2nπ，两列波同相，波峰遇波峰，合振幅 A = 2A₀（最大）。',
    '相消干涉（减弱）：Δr = (n + ½)λ（n = 0,1,2…），相位差 Δφ = (2n+1)π，两列波反相，波峰遇波谷，等幅时完全抵消，合振幅 A = 0。',
    '结论：两列同频同相声波叠加，波程差 Δr = nλ 处振动加强、A = 2A₀；Δr = (n+½)λ 处振动减弱、A = 0（等幅）。',
  ],
  1: [
    '取一个观察点 P，让它到两波源的波程差 Δr = r₁ − r₂ 从 0 逐渐增大到 λ（0 → 1.00 m）。',
    'Δr 每增加一个波长 λ，第二列波就多走整整一个波长，到达 P 时的相位差 Δφ = 2πΔr/λ 增加 2π，两列波重新同相。',
    'Δr = 0：Δφ = 0，同相叠加，A = 2A₀；Δr = λ/2：Δφ = π，反相抵消，A = 0；Δr = λ：Δφ = 2π（同相），A = 2A₀。',
    '一般情况：合振幅 A = 2A₀|cos(Δφ/2)| = 2A₀|cos(πΔr/λ)|，在 0 ~ 2A₀ 之间周期性变化，周期为 1 个波长 λ。',
    '结论：合振幅只由 Δr/λ（即相位差 Δφ）决定——Δr = nλ 加强，Δr = (n+½)λ 减弱。',
  ],
  2: [
    '两个同相波源 S₁、S₂ 相距 d = 2λ = 2.00 m，发出 f = 340 Hz（λ = 1.00 m）的声波，在周围平面上形成稳定的干涉图样。',
    '平面上任一点 P 的波程差 Δr = r₁ − r₂ 只由 P 的位置决定：Δr = nλ 的点组成加强线（振动最强，A = 2A₀），Δr = (n+½)λ 的点组成减弱线（振动最弱，A = 0）。',
    '加强线与减弱线交替分布，每一组都是一簇双曲线：以 S₁、S₂ 为焦点；中垂线（Δr = 0）是一条直线，始终是加强线（n = 0）。',
    '本演示 d = 2λ：加强线有中垂线 n = 0 与两侧 n = 1 双曲线；减弱线有 Δr = λ/2、3λ/2 两组双曲线，图样关于中垂线对称。',
    '结论：空间中加强区与减弱区相间分布，某点加强还是减弱由它到两波源的波程差 Δr 决定。',
  ],
  3: [
    '取两个频率相近的声源：f₁ = 340 Hz、f₂ = 344 Hz（相差 Δf = 4 Hz），同时发声。',
    '两列声波频率不同，不能形成稳定的空间干涉图样；但在同一位置叠加后，合振幅随时间周期性变化：A合 = 2A₀|cos(πΔf·t)|。',
    't = 0 时同相叠加，声音最强（2A₀）；经过 T/2 = 1/(2Δf) = 0.125 s 两列波恰好反相，声音最弱（0）——每秒重复 4 次，听到声音“强—弱—强”。',
    '拍频 f拍 = 1/T = |f₁ − f₂| = 4 Hz：两列波频率相差越小，拍越慢；相差越大，拍越快。',
    '结论：拍频 f拍 = |f₁ − f₂|，拍现象是两列频率相近的声波叠加时合振幅随时间周期性变化的现象。',
  ],
}

const STEP_NOTES = {
  0: [
    '示意图中两列声波用沿同一方向传播的正弦曲线代表；真实声波是纵波，空气沿传播方向来回振动。',
    '只有频率相同、相位差恒定、振动方向相同的两列波才是相干波，才能形成稳定的加强区与减弱区；频率不同的波叠加，图样不稳定。',
    '加强不是“能量凭空增多”：加强区能量多、减弱区能量少，总能量仍等于两列波能量之和——能量只是重新分布。',
    '画面慢动播放（0.6 Hz）；音效为真实 340 Hz 正弦音：前段两列同相（声音加倍），随后反相（几乎无声，真正抵消）。',
  ],
  1: [
    '演示中 Δr 先由 0 均匀增大到 λ/2（约 3.2 s），在 λ/2 处停留 1 s（两列波反相、合成直线），再由 λ/2 增大到 λ。',
    'A = 2A₀|cos(Δφ/2)| 中 A₀ 是单列声波的振幅：同相时最大位移为 A₀ + A₀ = 2A₀；反相时 A₀ − A₀ = 0。',
    '相位差与波程差的关系 Δφ = 2πΔr/λ 中 Δφ 用弧度；换算成角度为 360°×Δr/λ。',
    '音效为 340 Hz 真实正弦音，音量随合振幅 2|cos(Δφ/2)| 增减（示意）：Δr = λ/2 附近几乎听不到声音。',
  ],
  2: [
    '图中红线（实线）为加强线、蓝虚线为减弱线；底色按合振幅 A = 2A₀|cos(πΔr/λ)| 逐点计算：暖红为振幅大的区域，蓝色为振幅小的区域。',
    '每一组双曲线对应一个固定的波程差 Δr；双曲线以 S₁、S₂ 为焦点，关于中垂线和两波源连线对称。',
    'd 越大、λ 越小（f 越高），加强线与减弱线越密；若 d < λ/2，除中垂线外不会再出现完整的减弱线。',
    '演示为理想化平面模型（点声源、等幅、忽略反射和空气吸收）；实际房间中墙壁反射会使图样变复杂。',
  ],
  3: [
    '为看清“拍”的包络，图中包络放慢了 10 倍（图中周期 2.5 s，实际 T = 1/4 Hz = 0.25 s）；载波只画约 24 个周期作示意。',
    '音效是真实的 340 Hz 与 344 Hz 两列正弦波同时发声：真实产生 4 Hz 的拍，用耳机或音箱能听到音量每 0.25 s 起伏一次。',
    '拍不是空间中固定的加强线/减弱线（那要求频率相同），而是同一位置合振幅随时间的变化，可称为“时间上的干涉”。',
    '乐器调音就用拍：两件乐器的音频率越接近拍越慢，完全听不到拍（f拍 = 0）时两音频率相同。',
  ],
}

const CONCLUSION = {
  0: '两列频率相同、相位差恒定的声波相遇时遵循叠加原理：波程差 Δr = nλ（n = 0,1,2…）处两列波同相叠加，振动加强，合振幅 A = 2A₀；Δr = (n+½)λ 处两波反相叠加，等幅时完全抵消，A = 0。一般地 A = 2A₀|cos(Δφ/2)|，Δφ = 2πΔr/λ。',
  1: '波程差 Δr 每增大 1λ，相位差 Δφ = 2πΔr/λ 增大 2π，合振幅 A = 2A₀|cos(Δφ/2)| = 2A₀|cos(πΔr/λ)| 完成一次周期变化：Δr = 0 时 A = 2A₀（加强）；Δr = λ/2 时 Δφ = π、A = 0（反相抵消）；Δr = λ 时 Δφ = 2π、A = 2A₀（再次加强）。合振幅只由 Δr/λ 决定。',
  2: '两个同相波源 S₁、S₂ 相距 d 发出同频声波，空间各点的波程差 Δr = r₁ − r₂ 决定该点强弱：Δr = nλ 的点组成加强线（双曲线，A = 2A₀），Δr = (n+½)λ 的点组成减弱线（双曲线，A = 0），加强线与减弱线交替分布、关于中垂线对称；中垂线 Δr = 0 始终是加强线。d = 2λ 时可见中垂线、n = 1 加强双曲线与 λ/2、3λ/2 减弱双曲线。',
  3: '两个频率相近的声源 f₁、f₂ 叠加时，合振幅随时间周期性变化，声音忽强忽弱，叫拍现象：拍频 f拍 = |f₁ − f₂|，拍周期 T = 1/|f₁ − f₂|。f₁ = 340 Hz 与 f₂ = 344 Hz 叠加时拍频 4 Hz、拍周期 0.25 s，每秒听到 4 次“强—弱”变化；两频率相同（f拍 = 0）时变为稳定叠加。',
}

const LESSON = {
  purpose: '为什么两列声波相遇时，有的地方声音更响、有的地方反而更安静？怎样判断某点是加强还是减弱？两个同频波源在空间中形成怎样的干涉图样？两个频率相近的声源为什么会产生时强时弱的“拍”？',
  principle: `声速 v = ${V_S} m/s（约 15 ℃ 空气，本演示统一取值）。两列频率相同、相位差恒定、振动方向相同的声波是相干波，叠加时遵循矢量相加。某点 P 到两波源的波程差 Δr = r₁ − r₂，产生的相位差 Δφ = 2πΔr/λ。两波等幅（单列振幅 A₀）时合振幅 A = 2A₀|cos(Δφ/2)| = 2A₀|cos(πΔr/λ)|。Δr = nλ（Δφ = 2nπ）时相长干涉，A = 2A₀（振动加强）；Δr = (n+½)λ（Δφ = (2n+1)π）时相消干涉，等幅时 A = 0（振动减弱）。两个同相点波源 S₁、S₂ 在平面内的干涉图样：加强线（Δr = nλ）与减弱线（Δr = (n+½)λ）是一簇簇以 S₁、S₂ 为焦点的双曲线，中垂线 Δr = 0 为直线，交替分布、对称。拍现象：两列频率相近 f₁、f₂ 的声波叠加，合振幅随时间周期性变化，拍频 f拍 = |f₁ − f₂|，拍周期 T = 1/|f₁ − f₂|（f₁ = ${F_BEAT_A} Hz、f₂ = ${F_BEAT_B} Hz 时 f拍 = ${beatFreq(F_BEAT_A, F_BEAT_B)} Hz、T = ${beatPeriod(F_BEAT_A, F_BEAT_B)} s）。应用：主动降噪耳机（反相声波相消）、音乐厅与录音棚声学设计、乐器调音（拍频）。`,
  apparatus: '演示：墨线手绘（两列声波叠加对比 + A–Δr 曲线联动 + 双波源干涉图样（底色 + 双曲线族）+ 拍现象波形与拍音强弱条）；动手：声波干涉写实实验台（竖直刻度滑轨分度 0.1 m + 一对同频同相小扬声器 S₁、S₂（间距 d 0.30~1.20 m 可调）+ 可沿 x、y 移动的探测麦克风 M（x 0.40~3.00 m，y −0.80~0.80 m）+ 音频信号发生器（f 300~1000 Hz 可调）+ 声场底色与双曲线叠画 + 合振幅–波程差曲线），1 m = 100 px 示意画法。',
}

const HANDS_ON = {
  task: '点右侧橙色「▶」按钮（或直接点画布上亮着的虚线框），按顺序装好「扬声器滑轨 → 一对扬声器 → 探测麦克风 → 信号发生器」，然后：① 调「声源频率 f」（默认 680 Hz，λ = v/f = 0.500 m）和「扬声器间距 d」（默认 0.50 m）；② 拖动麦克风位置的 x、y 滑块，看实时读数 r₁、r₂、Δr、Δφ、A/A₀ 与判定（加强/减弱/中间）——试试把 M 移到 Δr = λ、λ/2 的位置；③ 点「▶ 开始发声」，听声音大小怎样随合振幅变化（加强最响、减弱几乎无声）；④ 点「📶 自动扫描」，麦克风沿竖直测量线从 y = −0.80 m 扫到 +0.80 m，自动记录加强点 Δr = nλ 与减弱点 Δr = (n+½)λ（上下对称）；⑤ 改 f 或 d，看曲线与图样怎样变？总结：合振幅是否只由 Δr/λ 决定？',
  apparatus: '声波干涉实验台：竖直刻度滑轨（分度 0.1 m，1 m = 100 px；两只扬声器沿滑轨上下对称滑动，间距 d 0.30~1.20 m）+ 一对同频同相小扬声器 S₁（上）、S₂（下），喇叭均朝右 + 可移动探测麦克风 M（测量区 x 0.40~3.00 m、y −0.80~0.80 m，置于可升降话筒架上，读数即该点声波合振幅）+ 音频信号发生器（LCD 显示输出频率 f，300~1000 Hz 可调，红黑导线接扬声器滑轨）。默认 f = 680 Hz → λ = 340/680 = 0.500 m，d = 0.50 m，麦克风 M(1.00 m, 0.30 m)：r₁ = 1.001 m，r₂ = 1.141 m，Δr = 0.140 m = 0.28λ。v 取 340 m/s（约 15 ℃ 空气）。',
  tips: '按顺序装配（顺序不对会提示；点橙色按钮或直接点画布虚线框都能装）。判定口径：Δr/λ 与整数相差 ≤ 0.03 判为加强（相长），与半整数相差 ≤ 0.03 判为减弱（相消），否则判为中间（以单列波振幅 A₀ 为基准：A > A₀ 为部分相长，A < A₀ 为部分相消）。合振幅 A = 2A₀|cos(πΔr/λ)|，读数以单列波振幅 A₀ 为基准显示（最大 2A₀）。改 f、d 或麦克风 x 会清空观察记录；只在 y 方向移动麦克风或自动扫描不清空。自动扫描 8 s（y：−0.80 → +0.80 m，过中央加强点与上下对称的两个减弱点），跨过 Δr = nλ 或 (n+½)λ 时自动记一行。画面声场按 A = 2A₀|cos(πΔr/λ)| 逐点计算：暖红/橙色为加强区、蓝色为减弱区，叠加红实线（加强线）与蓝虚线（减弱线）双曲线族；音效为 f 的真实正弦音，音量随合振幅变化（示意），不是真实声压级。',
}

/* ---------- 小工具 ---------- */
const clamp01 = v => Math.max(0, Math.min(1, v))

/* ---------- 四步演示数据 ---------- */
/** 步骤②：Δr/λ 随时间变化：0 → λ/2（停留 1 s）→ λ */
function step1Ratio(tt) {
  const HOLD_START = 3.2
  const HOLD_END = 4.2
  if (tt <= 0) return 0
  if (tt < HOLD_START) return 0.5 * (tt / HOLD_START)
  if (tt < HOLD_END) return 0.5
  return 0.5 + 0.5 * clamp01((tt - HOLD_END) / (DUR[1] - HOLD_END))
}

function demoState(step, t, run) {
  const dur = DUR[step]
  const done = run && t >= dur
  const running = run && t < dur
  const tt = run ? Math.min(t, dur) : 0
  const base = {
    step, time: tt, done, running, u: clamp01(tt / dur), events: [],
    hold: { on: false, kind: 'pair', f: F1, f2: F1, phase: 0, level: 0 },
  }

  if (step === 0) {
    const events = run
      ? [{ id: 't0', t: 0.3, kind: 'tick', level: 0.4 }, { id: 't1', t: 3.3, kind: 'tick', level: 0.35 }]
      : []
    let hold = base.hold
    if (tt >= 0.3 && tt < 3.1) hold = { on: true, kind: 'pair', f: F1, f2: F1, phase: 0, level: 0.17 }
    else if (tt >= 3.3 && tt < 6.0) hold = { on: true, kind: 'pair', f: F1, f2: F1, phase: Math.PI, level: 0.17 }
    return { ...base, hold, events }
  }

  if (step === 1) {
    const ratio = step1Ratio(tt)
    const k = Math.abs(Math.cos(Math.PI * ratio))
    const lv = Math.round(0.17 * k * 100) / 100
    const hold = running && tt >= 0.3 ? { on: true, kind: 'pair', f: F1, f2: F1, phase: 0, level: lv } : base.hold
    const events = run ? [{ id: 't0', t: 0.05, kind: 'tick', level: 0.4 }] : []
    return { ...base, ratio, hold, events }
  }

  if (step === 2) {
    const hold = running && tt >= 0.3 ? { on: true, kind: 'pair', f: F1, f2: F1, phase: 0, level: 0.15 } : base.hold
    const events = run ? [{ id: 't0', t: 0.05, kind: 'tick', level: 0.4 }] : []
    return { ...base, hold, events }
  }

  /* step 3：拍现象 */
  const hold = running && tt >= 0.3 ? { on: true, kind: 'beat', f: F_BEAT_A, f2: F_BEAT_B, phase: 0, level: 0.17 } : base.hold
  const events = run ? [{ id: 't0', t: 0.05, kind: 'tick', level: 0.4 }] : []
  return { ...base, hold, events }
}

function summaryText(step, st) {
  if (step === 0) {
    if (!st.running && !st.done) return '两列同频声波相遇：什么时候振动加强、什么时候互相抵消？—— 看波程差与相位差'
    const t = st.time
    if (!st.done && t < 3.1) return '相长干涉：两列波同相（Δr = λ，Δφ = 2π）→ 波峰遇波峰，合振幅 A = 2A₀（声音加倍）'
    if (!st.done && t < 3.3) return '接下来让两列波反相（Δr = λ/2，Δφ = π）再听听声音怎样变化…'
    if (!st.done && t < 6.0) return '相消干涉：两列波反相（Δr = λ/2，Δφ = π）→ 波峰遇波谷，等幅时完全抵消，A = 0（几乎无声）'
    return '结论：Δr = nλ 处同相叠加、A = 2A₀（加强）；Δr = (n+½)λ 处反相叠加、等幅时 A = 0（减弱）'
  }
  if (step === 1) {
    if (!st.running && !st.done) return '点下方按钮：波程差 Δr 从 0 增大到 1λ，看合振幅怎样从最大变到 0 再回到最大'
    const q = st.ratio ?? 0
    const k = Math.abs(Math.cos(Math.PI * q))
    if (Math.abs(q - 0.5) < 0.006) return `Δr = λ/2（0.50 m）：Δφ = 180° → 两列波反相抵消，A = 0 —— 振动最弱（几乎无声）`
    if (q < 0.005 || q > 0.995) {
      const txt = q < 0.005 ? '0' : 'λ'
      const deg = q < 0.005 ? '0°' : '360°'
      return `Δr = ${txt}：Δφ = ${deg}（同相）→ A = 2A₀ —— 振动最强`
    }
    return `Δr = ${q.toFixed(2)}λ = ${q.toFixed(2)} m，Δφ = ${(q * 360).toFixed(0)}° → A = 2A₀|cos(Δφ/2)| = ${(2 * k).toFixed(2)} A₀（${2 * k > 1 ? '部分相长' : '部分相消'}）`
  }
  if (step === 2) {
    if (!st.running && !st.done) return '点下方按钮：看两个同相波源 S₁、S₂ 在平面内叠加出的加强线与减弱线（双曲线族）'
    if (st.running && st.time < 1.2) return `d = 2λ = 2.00 m，f = ${F1} Hz（λ = 1.00 m）：两列同相声波向外扩散、叠加…`
    return '双波源干涉图样：加强线 Δr = nλ（红实线，A = 2A₀），减弱线 Δr = (n+½)λ（蓝虚线，A = 0），中垂线 Δr = 0 始终加强'
  }
  const E = Math.cos(Math.PI * BEAT_ENV_HZ * st.time)
  const absE = Math.abs(E)
  if (!st.running && !st.done) return `两个音叉频率相差 ${beatFreq(F_BEAT_A, F_BEAT_B)} Hz 同时敲响：听到的声音为什么忽强忽弱？`
  if (st.done) return `结论：拍频 = |f₁ − f₂| = ${beatFreq(F_BEAT_A, F_BEAT_B)} Hz，拍周期 T = 1/f拍 = ${beatPeriod(F_BEAT_A, F_BEAT_B)} s；合振幅周期性变化 → 声音忽强忽弱`
  if (st.time < 0.3) return `${F_BEAT_A} Hz 与 ${F_BEAT_B} Hz 两列声波同时发出（真实频率，可直接听到 ${beatFreq(F_BEAT_A, F_BEAT_B)} Hz 的拍）…`
  return `拍现象（慢动示意）：合振幅系数 |cos| = ${absE.toFixed(2)} → 当前声音${absE > 0.65 ? '强' : absE < 0.25 ? '弱（接近静音）' : '中'}`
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
function card(ctx, x, y, w, h, { fill = '#FFFFFF', stroke = '#CFD8DC', lw = 1.3 } = {}) {
  rr(ctx, x, y, w, h, 10)
  ctx.fillStyle = fill
  ctx.fill()
  ctx.strokeStyle = stroke
  ctx.lineWidth = lw
  ctx.stroke()
}

/** 沿 x1..x2 描一条曲线：fn(x) 返回 y */
function strokeCurve(ctx, x1, x2, N, fn) {
  ctx.beginPath()
  for (let i = 0; i <= N; i++) {
    const xx = x1 + ((x2 - x1) * i) / N
    const yy = fn(xx)
    if (i === 0) ctx.moveTo(xx, yy)
    else ctx.lineTo(xx, yy)
  }
  ctx.stroke()
}

/** 底部三卡（y=76, h=40, w=196） */
function threeCards(ctx, list) {
  const by = 76
  const bh = 40
  list.forEach((b, i) => {
    const x = -300 + i * 202
    rr(ctx, x, by, 196, bh, 8)
    ctx.fillStyle = '#FFFFFF'
    ctx.fill()
    ctx.strokeStyle = '#CFD8DC'
    ctx.lineWidth = 1.2
    ctx.stroke()
    lbl(ctx, b.title, x + 10, by + 13, { fs: 8.8, weight: 800, color: b.color })
    lbl(ctx, b.t1, x + 10, by + 28, { fs: b.fs || 7.6, weight: 600, color: '#546E7A' })
  })
}

/* ============================================================
 * 步骤 ① 两列声波相遇：相长干涉与相消干涉
 * ============================================================ */
function drawStep0(ctx, st) {
  const TOP = -132
  card(ctx, -300, TOP, 600, 200)
  lbl(ctx, '两列同频（f = 340 Hz，λ = 1.00 m）、同振幅的声波叠加：波程差 Δr 决定加强还是减弱', -289, TOP + 15, { fs: 9.0, weight: 800, color: '#37474F' })

  /* 右上角：当前音效提示 */
  const t = st.time
  if (st.running || st.done) {
    let audioTxt = ''
    let audioColor = C_PURPLE
    if (t >= 0.3 && t < 3.1) { audioTxt = '🔊 正在发声：两列同相 → 声音加倍'; audioColor = C_RED }
    else if (t >= 3.3 && t < 6.0) { audioTxt = '🔊 正在发声：两列反相 → 几乎无声'; audioColor = C_BLUE }
    else if (t >= 3.1 && t < 3.3) { audioTxt = '🔊 换相位…' }
    if (audioTxt) lbl(ctx, audioTxt, 290, TOP + 15, { fs: 8, weight: 800, color: audioColor, align: 'right' })
  }

  const om = 2 * Math.PI * 0.6
  const wl = 60
  const rows = [
    { top: TOP + 30, title: '相长干涉（振动加强）：Δr = λ（1.00 m）→ Δφ = 2π（同相）—— 波峰遇波峰', color: C_RED, ph2: 0, resAmp: 14, resTxt: 'A = 2A₀（最大）', resColor: C_RED },
    { top: TOP + 106, title: '相消干涉（振动减弱）：Δr = λ/2（0.50 m）→ Δφ = π（反相）—— 波峰遇波谷', color: C_BLUE, ph2: Math.PI, resAmp: 0, resTxt: 'A = 0（完全抵消）', resColor: C_BLUE },
  ]
  rows.forEach(row => {
    const rt = row.top
    lbl(ctx, row.title, -288, rt + 9, { fs: 8.0, weight: 800, color: row.color })
    /* 左：两列波 */
    rr(ctx, -290, rt + 18, 222, 44, 7)
    ctx.fillStyle = '#F8FAFC'
    ctx.fill()
    ctx.strokeStyle = '#E1E8EF'
    ctx.lineWidth = 1.1
    ctx.stroke()
    const wx1 = -266
    const wx2 = -80
    const mini = [
      { mark: '①', col: C_BLUE, ph: 0, cy: rt + 30 },
      { mark: '②', col: C_TEAL, ph: row.ph2, cy: rt + 47 },
    ]
    mini.forEach(m => {
      lbl(ctx, m.mark, -281, m.cy, { fs: 8, weight: 800, color: m.col })
      ctx.save()
      ctx.strokeStyle = 'rgba(120,144,156,0.3)'
      ctx.lineWidth = 0.8
      ctx.setLineDash([3, 3])
      ctx.beginPath()
      ctx.moveTo(wx1, m.cy)
      ctx.lineTo(wx2, m.cy)
      ctx.stroke()
      ctx.setLineDash([])
      ctx.strokeStyle = m.col
      ctx.lineWidth = 1.8
      ctx.lineJoin = 'round'
      strokeCurve(ctx, wx1, wx2, 56, xx => m.cy - 6.5 * Math.sin(((xx - wx1) / wl) * 2 * Math.PI - om * t + m.ph))
      ctx.restore()
    })
    /* 叠加符号 */
    lbl(ctx, '⊕', -69, rt + 40, { fs: 13, weight: 800, color: '#90A4AE', align: 'center' })
    /* 右：叠加结果 */
    rr(ctx, -62, rt + 18, 350, 44, 7)
    ctx.fillStyle = '#FFFDF8'
    ctx.fill()
    ctx.strokeStyle = '#E6D9BE'
    ctx.lineWidth = 1.1
    ctx.stroke()
    lbl(ctx, '叠加结果', -54, rt + 25, { fs: 7.2, weight: 700, color: '#78909C' })
    lbl(ctx, row.resTxt, 280, rt + 25, { fs: 8.2, weight: 800, color: row.resColor, align: 'right' })
    const rx1 = -48
    const rx2 = 278
    const cyR = rt + 46
    ctx.save()
    ctx.strokeStyle = 'rgba(120,144,156,0.3)'
    ctx.lineWidth = 0.8
    ctx.setLineDash([3, 3])
    ctx.beginPath()
    ctx.moveTo(rx1, cyR)
    ctx.lineTo(rx2, cyR)
    ctx.stroke()
    ctx.setLineDash([])
    if (row.resAmp > 0) {
      ctx.strokeStyle = C_RED
      ctx.lineWidth = 2.3
      ctx.lineJoin = 'round'
      strokeCurve(ctx, rx1, rx2, 80, xx => cyR - row.resAmp * Math.sin(((xx - rx1) / wl) * 2 * Math.PI - om * t))
    } else {
      ctx.strokeStyle = C_BLUE
      ctx.lineWidth = 2.0
      ctx.setLineDash([5, 4])
      ctx.beginPath()
      ctx.moveTo(rx1, cyR)
      ctx.lineTo(rx2, cyR)
      ctx.stroke()
      ctx.setLineDash([])
    }
    ctx.restore()
  })
  lbl(ctx, '叠加原理：合位移 y = y₁ + y₂ —— 同相时 y₁、y₂ 同号相加（A = 2A₀）；反相时异号相消（A₀ − A₀ = 0）', 0, TOP + 184, { fs: 8.0, weight: 700, color: '#455A64', align: 'center' })

  threeCards(ctx, [
    { title: '相长干涉（振动加强）', color: C_RED, t1: 'Δr = nλ，Δφ = 2nπ → 波峰遇波峰，A = 2A₀' },
    { title: '相消干涉（振动减弱）', color: C_BLUE, t1: 'Δr = (n+½)λ，Δφ = (2n+1)π，A = 0（等幅）' },
    { title: '合振幅公式', color: C_ORANGE, t1: 'A = 2A₀|cos(Δφ/2)|，Δφ = 2πΔr/λ' },
  ])
  lbl(ctx, '相干条件：频率相同、相位差恒定（振动方向相同）；应用：降噪耳机发出反相声波与噪声抵消', 0, 131, { fs: 8.2, weight: 700, color: '#455A64', align: 'center' })
}

/* ============================================================
 * 步骤 ② 调波程差：Δr 从 0 → λ/2 → λ，合振幅周期变化
 * ============================================================ */
function drawStep1(ctx, st) {
  const TOP = -132
  card(ctx, -300, TOP, 600, 200)
  lbl(ctx, '波程差 Δr 从 0 增大到 1λ：合振幅 A = 2A₀|cos(πΔr/λ)| 周期性变化（f = 340 Hz，λ = 1.00 m）', -289, TOP + 15, { fs: 8.8, weight: 800, color: '#37474F' })

  const ratio = st.ratio ?? 0
  const dphi = 2 * Math.PI * ratio
  const k = Math.abs(Math.cos(Math.PI * ratio)) // A = 2A₀·k
  const om = 2 * Math.PI * 0.55
  const wl = 60
  const t = st.time
  const x1 = -288
  const x2 = 40

  /* ① S₁ → P 的行波 */
  const strips = [
    { label: '① S₁ → P', col: C_BLUE, cy: TOP + 50, labelY: TOP + 37, ph: 0 },
    { label: '② S₂ → P', col: C_TEAL, cy: TOP + 80, labelY: TOP + 67, ph: dphi },
  ]
  strips.forEach(sp => {
    lbl(ctx, sp.label, x1, sp.labelY, { fs: 7.4, weight: 800, color: sp.col })
    ctx.save()
    ctx.strokeStyle = 'rgba(120,144,156,0.3)'
    ctx.lineWidth = 0.8
    ctx.setLineDash([3, 3])
    ctx.beginPath()
    ctx.moveTo(x1, sp.cy)
    ctx.lineTo(x2, sp.cy)
    ctx.stroke()
    ctx.setLineDash([])
    ctx.strokeStyle = sp.col
    ctx.lineWidth = 1.9
    ctx.lineJoin = 'round'
    strokeCurve(ctx, x1, x2, 90, xx => sp.cy - 7.5 * Math.sin(((xx - x1) / wl) * 2 * Math.PI - om * t + sp.ph))
    ctx.restore()
  })

  /* P 点叠加结果 */
  rr(ctx, -290, TOP + 92, 332, 60, 8)
  ctx.fillStyle = '#FFFDF8'
  ctx.fill()
  ctx.strokeStyle = '#E6D9BE'
  ctx.lineWidth = 1.1
  ctx.stroke()
  lbl(ctx, 'P 点叠加：A = 2A₀|cos(Δφ/2)|', -282, TOP + 102, { fs: 8.0, weight: 800, color: C_RED })
  lbl(ctx, `A = ${(2 * k).toFixed(2)} A₀`, 34, TOP + 102, { fs: 8.4, weight: 800, color: C_RED, align: 'right', font: MONO })
  const cy3 = TOP + 126
  ctx.save()
  ctx.strokeStyle = 'rgba(120,144,156,0.3)'
  ctx.lineWidth = 0.8
  ctx.setLineDash([3, 3])
  ctx.beginPath()
  ctx.moveTo(-280, cy3)
  ctx.lineTo(32, cy3)
  ctx.stroke()
  ctx.setLineDash([])
  ctx.strokeStyle = C_RED
  ctx.lineWidth = 2.3
  ctx.lineJoin = 'round'
  const ampSum = 17 * Math.cos(Math.PI * ratio)
  strokeCurve(ctx, -280, 32, 100, xx => cy3 - ampSum * Math.sin(((xx + 280) / wl) * 2 * Math.PI - om * t + dphi / 2))
  ctx.restore()

  /* 右侧：A–Δr 曲线 */
  rr(ctx, 56, TOP + 24, 234, 132, 8)
  ctx.fillStyle = '#F8FAFC'
  ctx.fill()
  ctx.strokeStyle = '#E1E8EF'
  ctx.lineWidth = 1.1
  ctx.stroke()
  lbl(ctx, '合振幅 A 随 Δr 变化', 66, TOP + 36, { fs: 8.0, weight: 800, color: '#455A64' })
  const px0 = 88
  const py0 = TOP + 52
  const pw = 178
  const ph = 78
  const xOf = q => px0 + pw * q
  const yOf = a => py0 + ph - (a / 2) * ph
  /* 网格与坐标轴 */
  ctx.save()
  ctx.strokeStyle = 'rgba(120,144,156,0.25)'
  ctx.lineWidth = 0.8
  ctx.setLineDash([3, 3])
  ctx.beginPath()
  ctx.moveTo(px0, yOf(1))
  ctx.lineTo(px0 + pw, yOf(1))
  ctx.moveTo(xOf(0.5), py0)
  ctx.lineTo(xOf(0.5), py0 + ph)
  ctx.stroke()
  ctx.setLineDash([])
  ctx.strokeStyle = '#607D8B'
  ctx.lineWidth = 1.1
  ctx.beginPath()
  ctx.moveTo(px0, py0 - 2)
  ctx.lineTo(px0, py0 + ph)
  ctx.lineTo(px0 + pw + 4, py0 + ph)
  ctx.stroke()
  ctx.restore()
  lbl(ctx, '2A₀', px0 - 5, yOf(2), { fs: 6.6, weight: 700, color: '#78909C', align: 'right', font: MONO })
  lbl(ctx, 'A₀', px0 - 5, yOf(1), { fs: 6.6, weight: 700, color: '#78909C', align: 'right', font: MONO })
  lbl(ctx, '0', px0 - 5, yOf(0), { fs: 6.6, weight: 700, color: '#78909C', align: 'right', font: MONO })
  lbl(ctx, '0', xOf(0), py0 + ph + 9, { fs: 6.8, weight: 700, color: '#78909C', align: 'center', font: MONO })
  lbl(ctx, 'λ/2', xOf(0.5), py0 + ph + 9, { fs: 6.8, weight: 700, color: C_BLUE, align: 'center', font: MONO })
  lbl(ctx, 'λ', xOf(1), py0 + ph + 9, { fs: 6.8, weight: 700, color: C_RED, align: 'center', font: MONO })
  lbl(ctx, 'Δr', xOf(1) + 10, py0 + ph + 9, { fs: 6.8, weight: 700, color: '#78909C', align: 'left' })
  /* 曲线 A = 2A₀|cos(π·Δr/λ)| */
  ctx.save()
  ctx.strokeStyle = C_ORANGE
  ctx.lineWidth = 2.0
  ctx.lineJoin = 'round'
  strokeCurve(ctx, px0, px0 + pw, 120, xx => {
    const q = (xx - px0) / pw
    return yOf(2 * Math.abs(Math.cos(Math.PI * q)))
  })
  ctx.restore()
  /* 特征点：0、λ/2、λ */
  ctx.beginPath()
  ctx.arc(xOf(0), yOf(2), 3, 0, Math.PI * 2)
  ctx.arc(xOf(1), yOf(2), 3, 0, Math.PI * 2)
  ctx.fillStyle = C_RED
  ctx.fill()
  ctx.beginPath()
  ctx.arc(xOf(0.5), yOf(0), 3, 0, Math.PI * 2)
  ctx.fillStyle = C_BLUE
  ctx.fill()
  lbl(ctx, '加强', xOf(1), yOf(2) - 9, { fs: 6.6, weight: 800, color: C_RED, align: 'center' })
  lbl(ctx, '减弱', xOf(0.5), yOf(0) - 10, { fs: 6.6, weight: 800, color: C_BLUE, align: 'center' })
  /* 当前点 */
  const cx = xOf(ratio)
  const cyr = yOf(2 * k)
  ctx.save()
  ctx.strokeStyle = 'rgba(21,101,192,0.45)'
  ctx.lineWidth = 1
  ctx.setLineDash([3, 3])
  ctx.beginPath()
  ctx.moveTo(cx, cyr)
  ctx.lineTo(cx, py0 + ph)
  ctx.stroke()
  ctx.restore()
  const pul = 1 + 0.25 * Math.abs(Math.sin(t * 7))
  ctx.beginPath()
  ctx.arc(cx, cyr, 4.4 * pul, 0, Math.PI * 2)
  ctx.fillStyle = C_BLUE
  ctx.fill()
  ctx.strokeStyle = '#fff'
  ctx.lineWidth = 1.5
  ctx.stroke()

  /* 底部三卡 */
  const statusTxt = ratio < 0.005
    ? '● 加强：Δr = 0（同相叠加，A = 2A₀）'
    : Math.abs(ratio - 0.5) < 0.006
      ? '● 减弱：Δr = λ/2（反相抵消，A = 0）'
      : ratio > 0.995
        ? '● 加强：Δr = λ（再次同相，A = 2A₀）'
        : `● 中间：${2 * k > 1 ? '部分相长' : '部分相消'}（${(2 * k).toFixed(2)} A₀）`
  threeCards(ctx, [
    { title: '波程差与相位差', color: C_BLUE, t1: `Δr = ${ratio.toFixed(2)}λ = ${ratio.toFixed(2)} m，Δφ = ${(ratio * 360).toFixed(0)}°` },
    { title: '合振幅', color: C_ORANGE, t1: `A = 2A₀|cos(Δφ/2)| = ${(2 * k).toFixed(2)} A₀` },
    { title: '当前状态', color: C_TEAL, t1: statusTxt },
  ])
  lbl(ctx, 'Δr 每增大 1λ，相位差 Δφ = 2πΔr/λ 增大 2π，合振幅完成一次“2A₀ → 0 → 2A₀”的周期变化', 0, 131, { fs: 8.2, weight: 700, color: '#455A64', align: 'center' })
}

/* ============================================================
 * 步骤 ③ 双波源干涉图样（底色逐点计算 + 双曲线族）
 * ============================================================ */
let step2Field = null
function ensureStep2Field(FX0, FY0, FW, FH, cy, SX, PXM) {
  if (step2Field) return
  const c = document.createElement('canvas')
  c.width = FW
  c.height = FH
  const cctx = c.getContext('2d')
  const img = cctx.createImageData(FW, FH)
  const data = img.data
  let p = 0
  for (let j = 0; j < FH; j++) {
    const ym = (cy - (FY0 + j + 0.5)) / PXM
    for (let i = 0; i < FW; i++) {
      const xm = (FX0 + i + 0.5 - SX) / PXM
      const dr = pathDiff(D2, xm, ym).dr
      const t = normAmp(dr, LAM1) ** 2
      let r, g, b
      if (t >= 0.45) {
        const s = (t - 0.45) / 0.55
        r = 255 - 26 * s
        g = 255 - 198 * s
        b = 250 - 197 * s
      } else {
        const s = (0.45 - t) / 0.45
        r = 255 - 225 * s
        g = 255 - 119 * s
        b = 250 - 21 * s
      }
      data[p++] = Math.round(r)
      data[p++] = Math.round(g)
      data[p++] = Math.round(b)
      data[p++] = 255
    }
  }
  cctx.putImageData(img, 0, 0)
  step2Field = c
}

function drawStep2(ctx, st) {
  const TOP = -132
  card(ctx, -300, TOP, 600, 200)
  lbl(ctx, '两个同相波源 S₁、S₂（间距 d = 2λ = 2.00 m）发出的声波在平面内叠加：加强线与减弱线交替分布', -289, TOP + 15, { fs: 8.6, weight: 800, color: '#37474F' })

  const FX0 = -290
  const FY0 = TOP + 22
  const FW = 442
  const FH = 166
  const cy = FY0 + FH / 2 // TOP + 105
  const SX = -224
  const PXM = 36 // 1 m = 36 px
  const sy1 = cy - PXM // d = 2λ = 2 m → 两源各离中线 1 m = 36 px
  const sy2 = cy + PXM
  const tm = st.time

  ensureStep2Field(FX0, FY0, FW, FH, cy, SX, PXM)
  ctx.save()
  ctx.drawImage(step2Field, FX0, FY0)
  ctx.strokeStyle = 'rgba(120,144,156,0.45)'
  ctx.lineWidth = 1.1
  ctx.strokeRect(FX0, FY0, FW, FH)
  ctx.restore()

  ctx.save()
  ctx.beginPath()
  ctx.rect(FX0, FY0, FW, FH)
  ctx.clip()

  /* 扩散波前（细弧线，慢动） */
  const shift = (tm * 22) % PXM
  for (const sy of [sy1, sy2]) {
    for (let i = 0; i < 7; i++) {
      const rad = i * PXM + shift
      if (rad < 8) continue
      const alpha = 0.2 * (1 - rad / (7 * PXM))
      if (alpha < 0.01) continue
      ctx.beginPath()
      ctx.arc(SX, sy, rad, 0, Math.PI * 2)
      ctx.strokeStyle = `rgba(60,80,100,${alpha.toFixed(3)})`
      ctx.lineWidth = 1
      ctx.stroke()
    }
  }

  /* 双曲线族：加强线红实线，减弱线蓝虚线 */
  const lines = fringeLines(D2, LAM1, (FX0 + FW - SX) / PXM, FH / 2 / PXM)
  for (const l of lines) {
    ctx.strokeStyle = l.constructive ? '#B71C1C' : '#0D47A1'
    ctx.lineWidth = l.constructive ? 1.5 : 1.3
    ctx.setLineDash(l.constructive ? [] : [4, 3])
    if (l.order === 0) {
      /* 中垂线 y = 0：水平直线 */
      ctx.beginPath()
      ctx.moveTo(FX0, cy)
      ctx.lineTo(FX0 + FW, cy)
      ctx.stroke()
    } else {
      for (const sgn of [1, -1]) {
        ctx.beginPath()
        l.pts.forEach(([xm, ym], idx) => {
          const X = SX + xm * PXM
          const Y = cy - sgn * ym * PXM
          if (idx === 0) ctx.moveTo(X, Y)
          else ctx.lineTo(X, Y)
        })
        ctx.stroke()
      }
    }
  }
  ctx.setLineDash([])
  ctx.restore()

  /* 波源 S₁、S₂ */
  for (const [sy, name] of [[sy1, 'S₁'], [sy2, 'S₂']]) {
    const pul = 1 + 0.12 * Math.abs(Math.sin(tm * 4))
    ctx.beginPath()
    ctx.arc(SX, sy, 7.5 * pul, 0, Math.PI * 2)
    ctx.strokeStyle = 'rgba(40,40,40,0.4)'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(SX, sy, 4.4, 0, Math.PI * 2)
    ctx.fillStyle = '#2F2A26'
    ctx.fill()
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = 1.4
    ctx.stroke()
    lbl(ctx, name, SX - 10, sy, { fs: 8.2, weight: 800, color: '#1A1A1A', align: 'right' })
  }

  /* 右侧读图面板 */
  rr(ctx, 160, TOP + 24, 132, 164, 8)
  ctx.fillStyle = '#F8FAFC'
  ctx.fill()
  ctx.strokeStyle = '#E1E8EF'
  ctx.lineWidth = 1.1
  ctx.stroke()
  lbl(ctx, '📖 读图', 168, TOP + 36, { fs: 8.4, weight: 800, color: '#37474F' })
  ctx.save()
  ctx.strokeStyle = '#B71C1C'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(168, TOP + 53)
  ctx.lineTo(186, TOP + 53)
  ctx.stroke()
  ctx.restore()
  lbl(ctx, '加强线（红实线）', 190, TOP + 53, { fs: 7.6, weight: 800, color: '#B71C1C' })
  lbl(ctx, 'Δr = nλ', 168, TOP + 67, { fs: 7.6, weight: 700, color: '#B71C1C', font: MONO })
  lbl(ctx, '振动最强 A = 2A₀', 168, TOP + 80, { fs: 7.2, weight: 700, color: '#8E0000' })
  ctx.save()
  ctx.strokeStyle = '#0D47A1'
  ctx.lineWidth = 2
  ctx.setLineDash([4, 3])
  ctx.beginPath()
  ctx.moveTo(168, TOP + 99)
  ctx.lineTo(186, TOP + 99)
  ctx.stroke()
  ctx.restore()
  lbl(ctx, '减弱线（蓝虚线）', 190, TOP + 99, { fs: 7.6, weight: 800, color: '#0D47A1' })
  lbl(ctx, 'Δr = (n+½)λ', 168, TOP + 113, { fs: 7.6, weight: 700, color: '#0D47A1', font: MONO })
  lbl(ctx, '振动最弱 A = 0', 168, TOP + 126, { fs: 7.2, weight: 700, color: '#0D47A1' })
  ctx.strokeStyle = '#E1E8EF'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(168, TOP + 137)
  ctx.lineTo(284, TOP + 137)
  ctx.stroke()
  lbl(ctx, 'd = 2λ = 2.00 m', 168, TOP + 150, { fs: 7.2, weight: 700, color: '#455A64', font: MONO })
  lbl(ctx, 'f = 340 Hz → λ = 1.00 m', 168, TOP + 163, { fs: 7.0, weight: 700, color: '#455A64', font: MONO })
  lbl(ctx, '中垂线 Δr = 0：始终加强', 168, TOP + 176, { fs: 7.0, weight: 700, color: '#455A64' })

  threeCards(ctx, [
    { title: '加强线（相长干涉）', color: C_RED, t1: 'Δr = nλ（n = 0,1,2…），A = 2A₀' },
    { title: '减弱线（相消干涉）', color: C_BLUE, t1: 'Δr = (n+½)λ（n = 0,1,2…），A = 0' },
    { title: '干涉图样', color: C_ORANGE, t1: '加强区与减弱区相间，呈双曲线族分布' },
  ])
  lbl(ctx, '空间中某点加强还是减弱，只由它到两波源的波程差 Δr 决定：Δr = nλ 加强、Δr = (n+½)λ 减弱', 0, 131, { fs: 8.2, weight: 700, color: '#455A64', align: 'center' })
}

/* ============================================================
 * 步骤 ④ 拍现象（f₁ = 340 Hz，f₂ = 344 Hz → 拍频 4 Hz）
 * ============================================================ */
function drawStep3(ctx, st) {
  const TOP = -132
  card(ctx, -300, TOP, 600, 200)
  lbl(ctx, '拍现象：两列频率相近的声波叠加（f₁ = 340 Hz，f₂ = 344 Hz）→ 合振幅随时间周期性变化，声音忽强忽弱', -289, TOP + 15, { fs: 8.6, weight: 800, color: '#37474F' })

  const t = st.time
  const E = Math.cos(Math.PI * BEAT_ENV_HZ * t)
  const absE = Math.abs(E)
  const cy = TOP + 58
  const x1 = -282
  const x2 = 282
  const K = 24
  const fCar = 1.25

  lbl(ctx, '合成波形（声音忽强忽弱）', x1, TOP + 30, { fs: 7.8, weight: 800, color: C_BLUE })
  lbl(ctx, '包络 = |cos(πΔf·t)| × 2A₀（慢动示意）', x2, TOP + 30, { fs: 7.4, weight: 700, color: C_RED, align: 'right' })

  /* 包络虚线 ±22|E| */
  ctx.save()
  ctx.strokeStyle = 'rgba(198,40,40,0.55)'
  ctx.lineWidth = 1.1
  ctx.setLineDash([4, 3])
  for (const sgn of [-1, 1]) {
    ctx.beginPath()
    ctx.moveTo(x1, cy + sgn * 22 * absE)
    ctx.lineTo(x2, cy + sgn * 22 * absE)
    ctx.stroke()
  }
  ctx.setLineDash([])
  ctx.restore()

  /* 合成波：y = cy − 22·cos(πΔf·t)·sin(2πK·u − 2πfCar·t) */
  ctx.save()
  ctx.strokeStyle = C_BLUE
  ctx.lineWidth = 1.6
  ctx.lineJoin = 'round'
  strokeCurve(ctx, x1, x2, 560, xx => {
    const u = (xx - x1) / (x2 - x1)
    return cy - 22 * E * Math.sin(2 * Math.PI * K * u - 2 * Math.PI * fCar * t)
  })
  ctx.restore()

  /* 拍音强弱条 */
  lbl(ctx, '🔊 拍音强弱', -290, TOP + 103, { fs: 8.2, weight: 800, color: '#455A64' })
  const mx0 = -196
  const mw = 384
  const mh = 11
  const my0 = TOP + 97
  rr(ctx, mx0, my0, mw, mh, mh / 2)
  ctx.fillStyle = '#E3EAF2'
  ctx.fill()
  if (absE > 0.02) {
    const grad = ctx.createLinearGradient(mx0, 0, mx0 + mw, 0)
    grad.addColorStop(0, '#42A5F5')
    grad.addColorStop(0.55, '#FFB300')
    grad.addColorStop(1, '#E53935')
    rr(ctx, mx0, my0, Math.max(mh, mw * absE), mh, mh / 2)
    ctx.fillStyle = grad
    ctx.fill()
  }
  const lvTxt = `×${absE.toFixed(2)}（${absE > 0.65 ? '强' : absE < 0.25 ? '弱' : '中'}）`
  lbl(ctx, lvTxt, 290, TOP + 103, { fs: 8.2, weight: 800, color: absE > 0.65 ? C_RED : absE < 0.25 ? C_BLUE : C_ORANGE, align: 'right', font: MONO })

  /* 两个说明框 */
  const b1x = -290
  const b1y = TOP + 124
  const b1w = 280
  const b2x = 0
  const b2w = 288
  const bh = 64
  rr(ctx, b1x, b1y, b1w, bh, 8)
  ctx.fillStyle = '#F8FAFC'
  ctx.fill()
  ctx.strokeStyle = '#E1E8EF'
  ctx.lineWidth = 1.1
  ctx.stroke()
  rr(ctx, b2x, b1y, b2w, bh, 8)
  ctx.fillStyle = '#F8FAFC'
  ctx.fill()
  ctx.strokeStyle = '#E1E8EF'
  ctx.lineWidth = 1.1
  ctx.stroke()
  const l1 = [
    'f₁ = 340 Hz（声波①）    f₂ = 344 Hz（声波②）',
    '拍频 f拍 = |f₁ − f₂| = 344 − 340 = 4 Hz',
    '拍周期 T = 1/f拍 = 0.25 s（每秒 4 次强—弱）',
    '听到的声音：强—弱—强—弱… 每 0.25 s 循环一次',
  ]
  l1.forEach((s, i) => lbl(ctx, s, b1x + 10, b1y + 11 + i * 14, { fs: 7.6, weight: i === 1 ? 800 : 600, color: i === 1 ? C_ORANGE : '#455A64' }))
  const l2 = [
    '合振幅在 0 ~ 2A₀ 之间周期性变化 → 声音忽强忽弱',
    '实际拍周期 0.25 s；图中包络放慢到 2.5 s 便于观察',
    '音效：真实 340 Hz + 344 Hz 叠加（真能听到 4 Hz 拍）',
    '拍频 = |f₁ − f₂|：频率越接近，拍越慢',
  ]
  l2.forEach((s, i) => lbl(ctx, s, b2x + 10, b1y + 11 + i * 14, { fs: 7.6, weight: i === 0 ? 800 : 600, color: i === 0 ? '#37474F' : '#455A64' }))

  lbl(ctx, '拍现象是两列频率相近的声波叠加时合振幅随时间周期性变化的现象——可看成“时间上的干涉”；f₁ = f₂ 时不再有拍', 0, 131, { fs: 8.0, weight: 700, color: '#455A64', align: 'center' })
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
  ctx.fillText('声波干涉 · 实验演示', -300, -177)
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

export default function SoundInterferenceScene() {
  const canvasRef = useRef(null)
  const animRef = useRef(null)
  const toneRef = useRef(null)
  const S = useRef({ tab: 1, step: 0, t: 0, run: false, fired: {}, lastHold: 'off' })
  const getTone = () => {
    if (!toneRef.current) toneRef.current = createInterferenceTone()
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
              else if (ev.kind === 'tone' || ev.kind === 'chime') tone.tone(ev.freq, ev.level || 0.5, { dur: ev.dur || 0.6 })
            }
          }
        }
        const hd = st.hold
        const hKey = hd && hd.on && hd.level > 0.005
          ? `${hd.kind}|${hd.f.toFixed(1)}|${hd.f2.toFixed(1)}|${hd.phase.toFixed(2)}|${hd.level.toFixed(2)}`
          : 'off'
        if (hKey !== s.lastHold) {
          s.lastHold = hKey
          if (hKey === 'off') tone.stopHold()
          else if (hd.kind === 'beat') tone.holdBeat(hd.f, hd.f2, hd.level)
          else tone.holdPair(hd.f, hd.level, hd.phase)
        }
      }

      const phase = st.done ? 'd' : st.running ? 'r' : 'i'
      const key = `${s.step}|${phase}|${st.cur ?? ''}|${st.ratio !== undefined ? st.ratio.toFixed(2) : ''}`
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
      S.current.lastHold = 'off'
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab])

  function chooseStep(i) {
    const s = S.current
    s.step = i
    s.t = 0
    s.run = false
    s.fired = {}
    s.lastHold = 'off'
    if (toneRef.current) toneRef.current.stop()
    lastKey.current = ''
    bump()
  }

  function changeTab(next) {
    S.current.tab = next
    setTab(next)
    if (next === 1) chooseStep(0)
    if (toneRef.current) toneRef.current.stop()
    S.current.lastHold = 'off'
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
    '▶ 演示：同相 → 加强，反相 → 相消',
    '▶ 波程差 Δr：0 → λ/2 → λ 看 A 变化',
    '▶ 双波源：加强线与减弱线图样',
    '▶ 拍现象：340 Hz + 344 Hz（拍频 4 Hz）',
  ]
  const PRIMARY_RUN = [
    '两列声波相遇：同相 → 加强，反相 → 相消…',
    'Δr：0 → λ/2（反相）→ λ（同相）…',
    '双波源：加强线与减弱线交替分布…',
    '340 Hz + 344 Hz → 拍频 4 Hz…',
  ]
  const primaryLabel = !s.run
    ? PRIMARY_IDLE[step]
    : done
      ? '↺ 再演示一次'
      : PRIMARY_RUN[step]

  const ratio1 = st.ratio ?? 0
  const liveItems = step === 0
    ? [
      ['相长干涉', 'Δr = nλ，A = 2A₀', C_RED],
      ['相消干涉', 'Δr = (n+½)λ，A = 0', C_BLUE],
      ['合振幅', 'A = 2A₀|cos(Δφ/2)|', C_ORANGE],
    ]
    : step === 1
      ? [
        ['波程差 Δr', `${ratio1.toFixed(2)}λ = ${ratio1.toFixed(2)} m`, C_BLUE],
        ['相位差 Δφ', `${(ratio1 * 360).toFixed(0)}°`, C_PURPLE],
        ['合振幅 A', `${(2 * Math.abs(Math.cos(Math.PI * ratio1))).toFixed(2)} A₀`, C_ORANGE],
      ]
      : step === 2
        ? [
          ['波源间距 d', '2λ = 2.00 m', C_BLUE],
          ['波长 λ', '1.00 m（340 Hz）', C_TEAL],
          ['图样', '加强线 / 减弱线交替', C_ORANGE],
        ]
        : [
          ['声波① f₁', `${F_BEAT_A} Hz`, C_BLUE],
          ['声波② f₂', `${F_BEAT_B} Hz`, C_TEAL],
          ['拍频 f拍', `|f₁ − f₂| = ${beatFreq(F_BEAT_A, F_BEAT_B)} Hz`, C_ORANGE],
        ]

  const footNote = step === 0
    ? '相干条件：同频、相位差恒定；Δr = nλ 加强，Δr = (n+½)λ 减弱'
    : step === 1
      ? 'Δφ = 2πΔr/λ；A = 2A₀|cos(Δφ/2)|，Δr 每增 1λ 变化一个周期'
      : step === 2
        ? '加强线 Δr = nλ（红实线），减弱线 Δr = (n+½)λ（蓝虚线）'
        : '拍频 f拍 = |f₁ − f₂|；拍周期 T = 1/f拍 = 0.25 s'

  const title = '声波干涉'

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
        <NbSoundInterferenceLab key={labKey} />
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
                <div style={styles.panelTitle}>🔊 声波干涉</div>
                <div style={styles.panelSub}>叠加原理 · 双波源干涉图样 · 拍现象</div>
              </div>
              <span style={styles.badge}>高中挑战</span>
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