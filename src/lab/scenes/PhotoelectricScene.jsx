/**
 * PhotoelectricScene.jsx — 「光电效应与普朗克常量测定」近代物理场景（Tab1 四步墨线演示 + Tab2 自己动手）
 *
 * 物理口径统一由 photoelectricModel.js 提供：
 *   h = 6.626×10⁻³⁴ J·s，e = 1.602×10⁻¹⁹ C，c = 2.998×10⁸ m/s，hc ≈ 1240 eV·nm；阴极用锌 W₀ = 3.34 eV（λ₀ = 371 nm，ν₀ = 8.08×10¹⁴ Hz）
 * Tab1 四步（620×380，卡片 600×200 + 底部三卡 + 说明行 + 汇总胶囊）：
 *   ① 光照逸出：锌板 + 300 nm 紫外（hν = 4.13 eV > W₀），光强 30% → 100%：I_sat 0.72 → 2.40 μA，E_km = 0.79 eV 不变
 *   ② 截止频率：400 nm 紫光（ν = 7.50×10¹⁴ Hz < ν₀，光强 100%）不逸出；300 nm 紫外（ν = 9.99×10¹⁴ Hz > ν₀，光强 60%）逸出
 *   ③ 遏止电压：反向电压 U 从 0 → −0.84 V，光强 100% 与 30% 两遍扫描，I–U 曲线同交于 −Uc = −0.79 V
 *   ④ Uc–ν 图像：5 组 (λ, ν, Uc) → 拟合直线斜率 k = h/e = 4.14×10⁻¹⁵ V·s → h = e·k = 6.63×10⁻³⁴ J·s
 * 音效：本实验无声，不加载音频模块。
 */
import { useEffect, useRef, useState } from 'react'
import SceneShell from '../ui/SceneShell'
import { useCompactUI } from '../utils/compactUI'
import NbPhotoelectricLab from './NbPhotoelectricLab'
import { chip } from './brownianRig'
import {
  freqOf, cutoffFreq, stoppingVoltage,
  maxKineticEV, satCurrent, photocurrent, uiCurve, planckFit,
} from './photoelectricModel'

const DESIGN_W = 620
const DESIGN_H = 380
const FONT = '"Microsoft YaHei", "PingFang SC", sans-serif'
const MONO = 'Consolas, "Courier New", monospace'

const INK = '#37474F'
const C_RED = '#C62828'
const C_BLUE = '#1565C0'
const C_TEAL = '#00838F'
const C_ORANGE = '#E65100'
const C_PURPLE = '#6A1B9A'

const LAM_UV = 300
const LAM_VIOLET = 400
const NU_UV = freqOf(LAM_UV) / 1e14 // 9.993
const NU_VIOLET = freqOf(LAM_VIOLET) / 1e14 // 7.495
const NU0 = cutoffFreq('zinc') / 1e14 // 8.075
const UC_UV = stoppingVoltage('zinc', LAM_UV) // 0.7933 V
const EK_UV = maxKineticEV('zinc', LAM_UV) // 0.7933 eV
const I_FULL = satCurrent(100) // 2.40 μA
const I_30 = satCurrent(30) // 0.72 μA
const I_60_UV = photocurrent('zinc', LAM_UV, 60, 0.6) // 1.4262 μA
const SCAN_U_END = -0.84
const STEP3_LAMS = [300, 285, 270, 255, 240]
const STEP3_PTS = STEP3_LAMS.map(lam => ({ lam, nu: freqOf(lam), uc: stoppingVoltage('zinc', lam) }))
const FIT3 = planckFit(STEP3_PTS.map(p => ({ nu: p.nu, uc: p.uc })))

const DUR = [6.6, 6.4, 6.8, 7.0]
const clamp01 = v => Math.max(0, Math.min(1, v))

const STEPS = [
  { short: '① 逸出', name: '① 光照逸出光电子：光强↑ → 电流↑，E_km 不变' },
  { short: '② 截止', name: '② 截止频率：ν < ν₀ 光再强也不逸出' },
  { short: '③ 遏止', name: '③ 遏止电压：I = 0 时 eUc = E_km = hν − W₀' },
  { short: '④ 求 h', name: '④ Uc–ν 图像：斜率 k = h/e → h = e·k' },
]

const LESSON = {
  purpose: '通过模拟光电管实验，观察光照射锌板时电子的逸出情况，认识光电效应的规律（存在截止频率、饱和光电流与光强成正比、存在遏止电压），理解爱因斯坦光电效应方程，并会用 Uc–ν 图像求普朗克常量 h。',
  principle: '光是一份一份的光子，每个光子能量 hν（h = 6.626×10⁻³⁴ J·s）。金属中的电子吸收一个光子，把一部分能量用来克服逸出功 W₀（锌 W₀ = 3.34 eV），剩余部分成为最大初动能：E_km = hν − W₀。只有 hν > W₀（ν > ν₀ = W₀/h）才有光电子逸出。在 A、K 间加反向电压阻碍光电子，当光电流恰为 0 时，eUc = E_km = hν − W₀，即 Uc = (h/e)·ν − W₀/e：Uc 与光强无关，Uc–ν 图线是直线，斜率 k = h/e，故 h = e·k。饱和光电流由单位时间内逸出的光电子数决定，与光强成正比。',
  apparatus: '光电效应演示模型（锌板、单色光源、光电管、微安表、可调直流电源）；实验用：真空光电管（锌/钠/铯阴极）、单色光源（紫外→可见，λ 可调）、微安表（0–2.40 μA）、可调直流电源与电压表。',
}

const HANDS_ON = {
  goal: '装配「光电效应实验台」，用单色光源照射光电管，调节入射光波长 λ、光强与 A、K 间电压 U，测绘光电流 I 随电压 U 变化的 I–U 曲线，找出光电流恰好为 0 时的遏止电压 Uc；再改变波长测多组 (ν, Uc)，作 Uc–ν 直线、由斜率 k = h/e 求普朗克常量 h。',
  apparatus: '① 光电管（玻璃泡内阴极 K、阳极 A）；② 单色光源（λ 245–700 nm，各阴极材料量程不同，含紫外/可见光）；③ 微安表（数显，0–2.40 μA）；④ 可调直流电源（U ∈ [−2.0, +1.2] V，U < 0 为反向电压）。',
  steps: [
    '按顺序装配：光电管 → 单色光源 → 微安表 → 可调直流电源（点橙色按钮，或直接点画布上亮着的虚线框）。',
    '保持默认（锌阴极、λ = 300 nm、光强 60%），先拖动「电压 U」滑块看光电流变化；再点「▶ 自动扫描电压」：U 从 +1.20 V 慢动降到负值，光电流恰好为 0 时读出遏止电压 Uc = 0.79 V。',
    '把「光强」从 60% 改到 30% 或 100%，重新扫描：比较饱和光电流与 Uc —— Uc 有没有改变？',
    '换几个波长（例如 300、285、270、255、240 nm）分别扫描，右侧「已测记录」会给出 Uc–ν 拟合斜率 k 与 h = e·k；也可切换钠、铯阴极，看截距 W₀ 变了而斜率不变。',
    '试试把 λ 拖到截止波长右侧（如锌 λ > 371 nm 的紫光 400 nm）再点扫描：无论光强多大，光电流始终为 0。',
  ],
  note: '实验台为写实示意画法；h = 6.626×10⁻³⁴ J·s，e = 1.602×10⁻¹⁹ C，c = 2.998×10⁸ m/s，hc ≈ 1240 eV·nm；1 eV = 1.602×10⁻¹⁹ J，所以遏止电压的数值（V）与最大初动能的数值（eV）相等。I(U) 曲线按教学等效式 I = I_sat·[1 − e^{−(U+Uc)/U0}] 绘制（U > −Uc 时），U ≤ −Uc 时严格为 0；I_sat ∝ 光强，与频率无关（只要 hν > W₀）。自动扫描 6 s 为慢动示意，非真实时间。',
}

const STEP_GUIDE = [
  [
    '点击「▶ 演示」：锌板受到 300 nm 紫外光照射，光子把能量交给电子，电子克服逸出功 W₀ = 3.34 eV 后从阴极 K 表面逸出。',
    '前半段是弱光（光强 30%）：光子少 → 逸出的光电子少 → 饱和光电流只有 0.72 μA。',
    '后半段把光强增到 100%：光子数增多 → 光电子数增多 → 光电流增大到 2.40 μA。',
    '盯住 hν 与 E_km：光强变了，每个电子的最大初动能 E_km = hν − W₀ = 0.79 eV 始终不变。',
  ],
  [
    '点击「▶ 演示」：先用 400 nm 紫光照射锌板，并把光强加到最大（100%）。',
    '观察光电管：光子不断打到 K 板，却没有光电子逸出，微安表读数为 0；右侧 ν 轴上 7.50×10¹⁴ Hz 落在“ν < ν₀ 不逸出”区。',
    '3.0 s 后自动换成 300 nm 紫外光（光强只有 60%）：光电子立刻逸出，微安表读数约 1.43 μA，9.99×10¹⁴ Hz 落在“可逸出”区。',
    '比较两种光的光子能量：400 nm 紫光 hν = 3.10 eV < W₀ = 3.34 eV；300 nm 紫外 hν = 4.13 eV > W₀。',
  ],
  [
    '点击「▶ 演示」：在光电管 A、K 间接反向电压（A 接负、K 接正），电压 U 从 0 逐渐减小到 −0.84 V，光强 100%。',
    '观察电子和微安表：反向电场阻碍光电子向 A 运动，U 越负光电流越小；当 U 达到 −0.79 V 时，光电流恰好为 0。',
    '这个电压的数值就是遏止电压 Uc = 0.79 V：eUc = E_km = hν − W₀ = 0.79 eV。',
    '后半段自动把光强降到 30% 重扫一遍：饱和光电流从 2.40 μA 降到 0.72 μA，但曲线与横轴仍交于 −0.79 V —— 遏止电压与光强无关。',
  ],
  [
    '点击「▶ 演示」：保持锌板不变，依次换用 300、285、270、255、240 nm 五种紫外光，各自测出遏止电压 Uc，数据逐行记入左表。',
    '观察右侧 Uc–ν 图像：5 个数据点恰好落在同一条直线上。',
    '看斜率三角形：取 (9.99×10¹⁴ Hz, 0.79 V) 与 (12.49×10¹⁴ Hz, 1.83 V) 两点，k = ΔUc/Δν = (1.83 − 0.79)/(12.49 − 9.99)×10¹⁴ ≈ 4.14×10⁻¹⁵ V·s。',
    '由 k = h/e 得 h = e·k = 1.602×10⁻¹⁹ × 4.14×10⁻¹⁵ ≈ 6.63×10⁻³⁴ J·s，与公认值 6.626×10⁻³⁴ J·s 相差不到 0.1%。',
  ],
]

const STEP_NOTES = [
  [
    '前提：入射光频率必须大于截止频率（hν > W₀），锌板才能发生光电效应；光强增大只增加光子数，不改变单个光子的能量。',
    '光电流达到饱和后不再随正向电压增大而增大，饱和光电流 I_sat ∝ 光强。',
    '光电效应具有瞬时性：只要 hν > W₀，光照几乎立即（< 10⁻⁹ s）就有光电子逸出，不存在“积累能量”的过程。',
  ],
  [
    '能否发生光电效应只由入射光频率决定：ν > ν₀（即 λ < λ₀）才逸出，与光强、照射时间无关。',
    '锌的截止频率 ν₀ = W₀/h = 8.08×10¹⁴ Hz，对应截止波长 λ₀ = c/ν₀ = 371 nm。',
    '“光强再大也不行”的原因：一个电子一次只吸收一个光子的能量，光强增大只是光子数目变多，单个光子能量仍为 hν。',
  ],
  [
    '反向电压（A 接负、K 接正）阻碍光电子，正向电压（A 接正、K 接负）加速光电子；本演示中 U = φ_A − φ_K。',
    '只有动能大于 e|U| 的光电子才能到达阳极；U = −Uc 时，动能最大的电子也恰好到不了阳极，光电流为 0。',
    '遏止电压 Uc 由入射光频率和阴极材料决定，与光强无关；光强只改变饱和光电流的大小。',
  ],
  [
    '由 eUc = hν − W₀ 得 Uc = (h/e)·ν − W₀/e：Uc–ν 图像是一条直线，斜率 k = h/e 只与普朗克常量有关，与阴极材料无关。',
    '纵轴截距为 −W₀/e，横轴截距为截止频率 ν₀ = W₀/h；换用其他材料（钠、铯）只改变截距，斜率不变。',
    '作图像时要用 ν（不是 λ）作横坐标，Uc 用 V 作单位，斜率单位是 V·s；h = e·k 的单位为 J·s。',
    '本演示为理想数据（无测量误差）：实际实验要多次测量、用图像法（求斜率）而不靠单组数据求 h。',
  ],
]

const CONCLUSION = [
  '光照使光电子逸出：hν > W₀ 时每个电子吸收一个光子，克服逸出功后以最大初动能 E_km = hν − W₀ 逸出；光强增大（光子数增多）→ 饱和光电流增大（∝ 光强），但 E_km 不变。',
  '存在截止频率：对锌板 ν₀ = W₀/h = 8.08×10¹⁴ Hz（λ₀ = 371 nm）。400 nm 紫光 ν = 7.50×10¹⁴ Hz < ν₀，无论光多强都不逸出；300 nm 紫外 ν = 9.99×10¹⁴ Hz > ν₀，即使光较弱也能逸出光电子。',
  '遏止电压：eUc = E_km = hν − W₀ → Uc = (hν − W₀)/e = (4.13 − 3.34) V ≈ 0.79 V。光强从 100% 降到 30%，饱和光电流按比例减小，但 Uc 保持 0.79 V 不变 —— 最大初动能与光强无关。',
  `由 Uc = (h/e)·ν − W₀/e 作 Uc–ν 图像得直线，斜率 k = ${(FIT3.slope * 1e15).toFixed(2)}×10⁻¹⁵ V·s，于是 h = e·k ≈ ${(FIT3.h * 1e34).toFixed(2)}×10⁻³⁴ J·s，与普朗克常量公认值 6.626×10⁻³⁴ J·s 高度吻合 —— 密立根正是用光电效应测定了 h。`,
]

/* ============================================================
 * 演示状态（纯函数）
 * ============================================================ */
function demoState(step, t, run) {
  const dur = DUR[step] || 0
  const tt = Math.min(t, dur)
  const done = dur > 0 && t >= dur
  const st = { step, time: tt, running: run && !done, done }
  if (step === 0) {
    let inten
    if (tt < 0.3) inten = 0.30 * clamp01(tt / 0.3)
    else if (tt < 3.0) inten = 0.30
    else if (tt < 3.6) inten = 0.30 + 0.70 * clamp01((tt - 3.0) / 0.6)
    else inten = 1.0
    st.inten = inten
    st.I = I_FULL * inten
  } else if (step === 1) {
    st.lam = tt < 3.0 ? LAM_VIOLET : LAM_UV
    st.inten = tt < 3.0 ? 1.0 : 0.6
    st.emit = tt >= 3.0
    st.I = tt >= 3.0 ? I_60_UV : 0
  } else if (step === 2) {
    const inFirst = tt < 3.4
    const p = inFirst ? clamp01((tt - 0.4) / 2.9) : clamp01((tt - 3.7) / 2.9)
    st.round = inFirst ? 1 : 2
    st.inten = inFirst ? 100 : 30
    st.U = tt < 0.4 ? 0 : SCAN_U_END * p
    st.I = photocurrent('zinc', LAM_UV, st.inten, st.U)
  } else {
    st.revealed = STEP3_PTS.filter((_, i) => tt >= 0.5 + i * 0.7).length
    st.fitP = clamp01((tt - 4.0) / 1.2)
    st.triP = clamp01((tt - 5.3) / 1.0)
  }
  return st
}

function summaryText(step, st) {
  if (step === 0) {
    if (!st.running && !st.done) return '锌板 + 300 nm 紫外光：光强变大，光电流会怎样变？每个电子的最大初动能变不变？点「▶ 演示」'
    if (st.done) return `结论：光强 30% → 100%，光电流 0.72 μA → 2.40 μA（光子数↑ → 光电子数↑）；每个电子的 E_km = hν − W₀ = 0.79 eV 始终不变`
    if (st.time < 0.3) return '300 nm 紫外光正照射锌板…'
    if (st.inten < 0.99) return `光强 ${Math.round(st.inten * 100)}%：hν = 4.13 eV > W₀ = 3.34 eV → 逸出光电子，饱和光电流 I = ${st.I.toFixed(2)} μA`
    return '光强 100%：光子数增多 → 光电子数增多 → 饱和光电流增大到 2.40 μA；E_km 仍为 0.79 eV'
  }
  if (step === 1) {
    if (!st.running && !st.done) return '400 nm 紫光（光强 100%）和 300 nm 紫外光（光强 60%），哪种能让锌板逸出光电子？点「▶ 演示」'
    if (st.done) return '结论：ν < ν₀（400 nm 紫光，ν = 7.50×10¹⁴ Hz）光再强也不逸出；ν > ν₀（300 nm 紫外，ν = 9.99×10¹⁴ Hz）较弱的光也能逸出光电子'
    if (st.time < 0.3) return '400 nm 紫光以最大光强（100%）照射锌板…'
    if (st.lam === LAM_VIOLET) return '400 nm 紫光（光强 100%）：ν = 7.50×10¹⁴ Hz < ν₀ = 8.08×10¹⁴ Hz（hν = 3.10 eV < W₀ = 3.34 eV）→ 不逸出光电子，I = 0'
    return `换成 300 nm 紫外光（光强 60%）：ν = 9.99×10¹⁴ Hz > ν₀ → 逸出光电子，I = ${I_60_UV.toFixed(2)} μA（E_km = 0.79 eV）`
  }
  if (step === 2) {
    if (!st.running && !st.done) return '加反向电压（A 接负、K 接正）阻碍光电子：光电流什么时候恰好为 0？点「▶ 演示」'
    if (st.done) return '结论：反向电压达到 Uc = 0.79 V 时光电流恰好为 0（eUc = E_km = 0.79 eV）；光强 100% → 30%，I_sat 变小但 Uc 不变'
    const uTxt = `−${Math.abs(st.U).toFixed(2)} V`
    const zero = st.I <= 0.0008
    if (st.time < 0.4) return '从 U = 0 开始，逐渐增大反向电压（U 变负）…'
    if (st.time < 3.4) return `光强 100%，U = ${uTxt}：I = ${st.I.toFixed(2)} μA${zero ? ' → 光电流恰好为 0，读出遏止电压 Uc = 0.79 V' : '（反向电压越大，光电流越小）'}`
    if (st.time < 3.7) return '换上弱光（光强 30%）再扫一遍：遏止电压 Uc 会不会变？'
    return `光强 30%，U = ${uTxt}：I = ${st.I.toFixed(2)} μA${zero ? ' → 光电流又恰好为 0：Uc 仍是 0.79 V，与光强无关' : '（饱和电流变小了，但截止点没变）'}`
  }
  if (!st.running && !st.done) return '换 5 种波长的紫外光，测出各自的遏止电压 Uc，作 Uc–ν 图像能求出什么？点「▶ 演示」'
  if (st.done) return `结论：Uc = (h/e)·ν − W₀/e 是一条直线，斜率 k = ${(FIT3.slope * 1e15).toFixed(2)}×10⁻¹⁵ V·s → h = e·k = ${(FIT3.h * 1e34).toFixed(2)}×10⁻³⁴ J·s（公认值 6.626×10⁻³⁴）`
  if (st.time < 0.5) return '逐组换波长测量：记录 λ、ν 与对应的遏止电压 Uc…'
  if (st.revealed < 5) {
    const p = STEP3_PTS[st.revealed - 1]
    return `已测得 ${st.revealed}/5 组：λ = ${p.lam} nm → ν = ${(p.nu / 1e14).toFixed(2)}×10¹⁴ Hz，Uc = ${p.uc.toFixed(2)} V`
  }
  if (st.fitP < 1) return '5 个数据点拟合出一条直线 Uc = (h/e)·ν − W₀/e…'
  return '看斜率三角形：ΔUc/Δν = (1.83 − 0.79)/(12.49 − 9.99)×10¹⁴ = 4.14×10⁻¹⁵ V·s = h/e → h = e·k = 6.63×10⁻³⁴ J·s'
}

/* ============================================================
 * 画布小工具
 * ============================================================ */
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
function tag(ctx, x, y, text, { bg = '#FFF8E7', stroke = '#E6C37A', color = '#8A5A00', fs = 10.5, h = 21, padX = 9 } = {}) {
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
function panelBox(ctx, x, y, w, h, { fill = '#F8FAFC', stroke = '#E1E8EF', r = 8 } = {}) {
  rr(ctx, x, y, w, h, r)
  ctx.fillStyle = fill
  ctx.fill()
  ctx.strokeStyle = stroke
  ctx.lineWidth = 1.1
  ctx.stroke()
}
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
/** 带白色小底的居中标签 */
function chipTxt(ctx, text, x, y, { fs = 7.2, color = INK, bg = 'rgba(255,255,255,0.94)', weight = 800, padX = 6 } = {}) {
  ctx.save()
  ctx.font = `${weight} ${fs}px ${FONT}`
  const w = ctx.measureText(text).width + padX * 2
  rr(ctx, x - w / 2, y - fs * 0.72, w, fs * 1.5, fs * 0.72)
  ctx.fillStyle = bg
  ctx.fill()
  ctx.fillStyle = color
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, x, y + 0.4)
  ctx.restore()
}
function hexA(hex, a) {
  const h = hex.replace('#', '')
  const r = parseInt(h.slice(0, 2), 16)
  const g = parseInt(h.slice(2, 4), 16)
  const b = parseInt(h.slice(4, 6), 16)
  return `rgba(${r},${g},${b},${a})`
}
function lightCol(lam) {
  return lam === LAM_VIOLET ? '#3F51B5' : '#7B1FA2'
}

/* ---------- 墨线器材：单色光源 / 光电管 / 微安表 / 导线 / 光束 / 光电子 ---------- */
function drawLampMini(ctx, x, y, lam) {
  const col = lightCol(lam)
  ctx.save()
  rr(ctx, x, y, 46, 34, 5)
  ctx.fillStyle = '#ECEFF1'
  ctx.fill()
  ctx.strokeStyle = INK
  ctx.lineWidth = 1.4
  ctx.stroke()
  rr(ctx, x + 4, y + 5, 26, 13, 2)
  ctx.fillStyle = '#263238'
  ctx.fill()
  lbl(ctx, `${lam}nm`, x + 17, y + 11.8, { color: '#B2FF59', fs: 6.6, weight: 800, align: 'center', font: MONO })
  for (let i = 0; i < 3; i++) {
    ctx.beginPath()
    ctx.moveTo(x + 34 + i * 3.4, y + 6)
    ctx.lineTo(x + 34 + i * 3.4, y + 14)
    ctx.strokeStyle = '#90A4AE'
    ctx.lineWidth = 1.1
    ctx.stroke()
  }
  lbl(ctx, '单色光源', x + 23, y + 26, { color: '#546E7A', fs: 6.6, weight: 700, align: 'center' })
  ctx.beginPath()
  ctx.ellipse(x + 46, y + 17, 3.2, 8, 0, -Math.PI / 2, Math.PI / 2)
  ctx.fillStyle = col
  ctx.fill()
  ctx.strokeStyle = INK
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.restore()
}

function drawTubeMini(ctx, cx, cy, r) {
  const kx = cx - r * 0.62
  const ax = cx + r * 0.5
  ctx.save()
  /* 管颈 + 底座 */
  rr(ctx, cx - 5, cy + r - 3, 10, 9, 1)
  ctx.fillStyle = '#CFD8DC'
  ctx.fill()
  ctx.strokeStyle = INK
  ctx.lineWidth = 1.1
  ctx.stroke()
  rr(ctx, cx - 15, cy + r + 5, 30, 6, 2)
  ctx.fillStyle = '#B0BEC5'
  ctx.fill()
  ctx.strokeStyle = INK
  ctx.lineWidth = 1.1
  ctx.stroke()
  /* 玻璃泡 */
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(207,232,247,0.55)'
  ctx.fill()
  ctx.strokeStyle = INK
  ctx.lineWidth = 1.6
  ctx.stroke()
  /* K 阴极板（铜橙色） */
  rr(ctx, kx, cy - r * 0.45, 6, r * 0.9, 1.5)
  ctx.fillStyle = '#E0A458'
  ctx.fill()
  ctx.strokeStyle = '#5D3A1A'
  ctx.lineWidth = 1
  ctx.stroke()
  /* A 阳极杆 */
  ctx.beginPath()
  ctx.moveTo(ax, cy - r * 0.42)
  ctx.lineTo(ax, cy + r * 0.42)
  ctx.strokeStyle = '#546E7A'
  ctx.lineWidth = 2
  ctx.lineCap = 'round'
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(ax, cy - r * 0.45, 2.2, 0, Math.PI * 2)
  ctx.fillStyle = '#263238'
  ctx.fill()
  /* 玻璃高光 */
  ctx.beginPath()
  ctx.arc(cx, cy, r - 5, Math.PI * 1.08, Math.PI * 1.42)
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'
  ctx.lineWidth = 2
  ctx.lineCap = 'round'
  ctx.stroke()
  /* K / A 标注 */
  lbl(ctx, 'K', kx + 3, cy + r * 0.45 + 8, { color: '#8A5A00', fs: 7.2, weight: 800, align: 'center', font: MONO })
  lbl(ctx, 'A', ax + 9, cy - 2, { color: C_BLUE, fs: 7.2, weight: 800, align: 'center', font: MONO })
  ctx.restore()
  return { kx, kxR: kx + 6, ax }
}

function drawElectronsTab(ctx, kx, ax, cy, n, clock, { rate = 1, blocked = false, maxX = 0 } = {}) {
  ctx.save()
  for (let j = 0; j < n; j++) {
    let x
    let a = 1
    if (!blocked) {
      const p = (((clock * rate * 0.6 + j / n) % 1) + 1) % 1
      x = kx + 2 + (ax - 6 - kx - 2) * p
      a = 0.5 + 0.5 * Math.sin(Math.max(0.02, p) * Math.PI)
    } else {
      const p = (((clock * 0.7 + j / n) % 1) + 1) % 1
      const d = Math.sin(p * Math.PI)
      x = kx + 2 + (maxX - kx - 2) * d
      a = 0.3 + 0.6 * d
    }
    const y = cy + Math.sin(j * 1.9 + x * 0.07) * (blocked ? 6 : 10)
    ctx.globalAlpha = a
    ctx.beginPath()
    ctx.arc(x, y, 3.6, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(33,150,243,0.24)'
    ctx.fill()
    ctx.beginPath()
    ctx.arc(x, y, 2.1, 0, Math.PI * 2)
    ctx.fillStyle = C_BLUE
    ctx.fill()
  }
  ctx.restore()
}

function drawBeamTab(ctx, apX, apY, kX, col, inten, clock, halfW = 18) {
  ctx.save()
  const g = ctx.createLinearGradient(apX, 0, kX, 0)
  g.addColorStop(0, hexA(col, 0.3))
  g.addColorStop(1, hexA(col, 0.14))
  ctx.beginPath()
  ctx.moveTo(apX, apY - 4)
  ctx.lineTo(kX, apY - halfW)
  ctx.lineTo(kX, apY + halfW)
  ctx.lineTo(apX, apY + 4)
  ctx.closePath()
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = hexA(col, 0.55)
  ctx.lineWidth = 1
  ctx.stroke()
  const n = Math.max(3, Math.round(10 * inten))
  for (let j = 0; j < n; j++) {
    const p = (((clock * 0.55 + j / n) % 1) + 1) % 1
    const x = apX + 2 + (kX - apX - 4) * p
    const hh = 4 + (halfW - 4) * p
    const y = apY + Math.sin(j * 2.3 + 0.6) * hh * 0.62
    ctx.beginPath()
    ctx.arc(x, y, 2, 0, Math.PI * 2)
    ctx.fillStyle = hexA(col, 0.95)
    ctx.fill()
  }
  ctx.restore()
}

function drawAmmeterMini(ctx, x, y, w, h, I, { maxI = 2.4, accent = C_BLUE } = {}) {
  rr(ctx, x, y, w, h, 6)
  ctx.fillStyle = '#FFFFFF'
  ctx.fill()
  ctx.strokeStyle = INK
  ctx.lineWidth = 1.4
  ctx.stroke()
  const cx = x + w / 2
  const py = y + h - 9
  const r = Math.min(w * 0.3, h - 28)
  lbl(ctx, `${I.toFixed(2)} μA`, cx, y + 10, { color: accent, fs: 9.2, weight: 800, align: 'center', font: MONO })
  ctx.save()
  ctx.beginPath()
  ctx.arc(cx, py, r, Math.PI * 1.22, Math.PI * 1.78)
  ctx.strokeStyle = '#90A4AE'
  ctx.lineWidth = 1.5
  ctx.stroke()
  for (let k = 0; k <= 4; k++) {
    const a = Math.PI * (1.22 + (0.56 * k) / 4)
    const r2 = r - (k % 2 === 0 ? 4.2 : 2.4)
    ctx.beginPath()
    ctx.moveTo(cx + Math.cos(a) * r, py + Math.sin(a) * r)
    ctx.lineTo(cx + Math.cos(a) * r2, py + Math.sin(a) * r2)
    ctx.strokeStyle = '#546E7A'
    ctx.lineWidth = 1
    ctx.stroke()
  }
  const a = Math.PI * (1.22 + 0.56 * clamp01(I / maxI))
  ctx.beginPath()
  ctx.moveTo(cx, py)
  ctx.lineTo(cx + Math.cos(a) * (r - 2.5), py + Math.sin(a) * (r - 2.5))
  ctx.strokeStyle = C_RED
  ctx.lineWidth = 1.7
  ctx.lineCap = 'round'
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(cx, py, 2.3, 0, Math.PI * 2)
  ctx.fillStyle = INK
  ctx.fill()
  ctx.restore()
}

function polyWire(ctx, pts, color = '#546E7A', lw = 1.8) {
  ctx.save()
  ctx.strokeStyle = color
  ctx.lineWidth = lw
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  pts.forEach((p, i) => {
    if (i === 0) ctx.moveTo(p[0], p[1])
    else ctx.lineTo(p[0], p[1])
  })
  ctx.stroke()
  ctx.restore()
}

/* ============================================================
 * 步骤 ① 光照逸出：光强 30% → 100%，I_sat 增大而 E_km 不变
 * ============================================================ */
function drawStep0(ctx, st) {
  const TOP = -132
  card(ctx, -300, TOP, 600, 200)
  lbl(ctx, '锌板 + 300 nm 紫外光：光强从 30% → 100%，光电流与电子最大初动能怎样变？', -289, TOP + 15, { fs: 9.0, weight: 800, color: '#37474F' })
  const bx = -290
  const by = TOP + 28
  panelBox(ctx, bx, by, 372, 152)
  const t = st.time
  const inten = st.inten
  const I = st.I

  /* 光源 → 光束 → 光电管 → 光电子 → 微安表 */
  const lampX = bx + 10
  const lampY = by + 53
  drawLampMini(ctx, lampX, lampY, LAM_UV)
  const apX = lampX + 46
  const apY = lampY + 17
  const tcx = bx + 198
  const tcy = by + 70
  const tr = 34
  const kx0 = tcx - tr * 0.62
  drawBeamTab(ctx, apX, apY, kx0 + 1, lightCol(LAM_UV), inten, t, 18)
  const { kxR, ax } = drawTubeMini(ctx, tcx, tcy, tr)
  if (inten > 0.02) {
    const n = Math.max(2, Math.round(7 * inten))
    drawElectronsTab(ctx, kxR, ax, tcy, n, t, { rate: 0.5 + 0.9 * inten })
  }
  polyWire(ctx, [[tcx - 12, by + 111], [tcx - 12, by + 137], [bx + 262, by + 137]])
  polyWire(ctx, [[ax, by + 52], [ax, by + 24], [bx + 340, by + 24], [bx + 340, by + 70], [bx + 311, by + 70], [bx + 311, by + 96]])
  drawAmmeterMini(ctx, bx + 262, by + 96, 98, 50, I)
  chipTxt(ctx, `光强 ${Math.round(inten * 100)}%`, bx + 292, by + 56, { fs: 7.4, color: C_ORANGE })
  lbl(ctx, '光电管', tcx, by + 16, { color: '#546E7A', fs: 7.2, weight: 800, align: 'center' })

  /* 右侧说明面板 */
  const px = 94
  const py = by
  panelBox(ctx, px, py, 196, 152, { fill: '#FFFDF7', stroke: '#E6D9B8' })
  lbl(ctx, '光强 与 光电流', px + 10, py + 14, { fs: 8.8, weight: 800, color: C_PURPLE })
  const pct = Math.round(inten * 100)
  const lines = [
    '• 入射光：300 nm 紫外，hν = 4.13 eV',
    '• 锌板逸出功 W₀ = 3.34 eV',
    `• 光强 ${pct}%：光子${pct >= 90 ? '多' : '少'} → 光电子${pct >= 90 ? '多' : '少'}`,
    '• 光强 ↑：光子数 ↑ → 光电子数 ↑',
  ]
  lines.forEach((s, i) => lbl(ctx, s, px + 10, py + 32 + i * 15, { fs: 7.1, weight: 600, color: '#455A64' }))
  lbl(ctx, 'E_km = hν − W₀ = 4.13 − 3.34', px + 10, py + 94, { fs: 8.6, weight: 800, color: C_PURPLE })
  lbl(ctx, '= 0.79 eV（不随光强改变）', px + 10, py + 108, { fs: 8.8, weight: 800, color: C_PURPLE })
  lbl(ctx, '光强只改变电子数目，不改变每个电子的能量', px + 10, py + 124, { fs: 7.0, weight: 800, color: C_ORANGE })
  lbl(ctx, `I_sat = ${I.toFixed(2)} μA（∝ 光强）`, px + 10, py + 140, { fs: 8.2, weight: 800, color: C_BLUE, font: MONO })

  threeCards(ctx, [
    { title: '光子能量 hν', color: C_PURPLE, t1: 'hc/λ = 1240/300 ≈ 4.13 eV' },
    { title: '逸出功 W₀（锌）', color: C_ORANGE, t1: `W₀ = 3.34 eV；E_km = hν − W₀ = ${EK_UV.toFixed(2)} eV` },
    { title: '饱和光电流 I_sat', color: C_BLUE, t1: `光强 ${pct}% → I_sat = ${I.toFixed(2)} μA（∝ 光强）` },
  ])
  lbl(ctx, '光照使电子吸收光子能量 hν，克服逸出功 W₀ 后以最大初动能 E_km 逸出 → 定向移动形成光电流；光强 ↑ → 光子数 ↑ → 光电子数 ↑ → I_sat ↑', 0, 131, { fs: 7.4, weight: 600, color: '#607D8B', align: 'center' })
}

/* ============================================================
 * 步骤 ② 截止频率：400 nm 紫光再强也不逸出，300 nm 紫外就能逸出
 * ============================================================ */
function drawStep1(ctx, st) {
  const TOP = -132
  card(ctx, -300, TOP, 600, 200)
  lbl(ctx, '同是锌板：400 nm 紫光（光强 100%）不逸出，300 nm 紫外（光强 60%）却逸出光电子', -289, TOP + 15, { fs: 9.0, weight: 800, color: '#37474F' })
  const bx = -290
  const by = TOP + 28
  panelBox(ctx, bx, by, 372, 152)
  const t = st.time
  const lam = st.lam
  const inten = st.inten
  const emitting = lam === LAM_UV
  const col = lightCol(lam)

  const lampX = bx + 10
  const lampY = by + 53
  drawLampMini(ctx, lampX, lampY, lam)
  const apX = lampX + 46
  const apY = lampY + 17
  const tcx = bx + 198
  const tcy = by + 70
  const tr = 34
  const kx0 = tcx - tr * 0.62
  drawBeamTab(ctx, apX, apY, kx0 + 1, col, inten, t, 18)
  const { kxR, ax } = drawTubeMini(ctx, tcx, tcy, tr)
  if (emitting) {
    const n = Math.max(2, Math.round(7 * inten))
    drawElectronsTab(ctx, kxR, ax, tcy, n, t, { rate: 1.0 })
  }
  polyWire(ctx, [[tcx - 12, by + 111], [tcx - 12, by + 137], [bx + 262, by + 137]])
  polyWire(ctx, [[ax, by + 52], [ax, by + 24], [bx + 340, by + 24], [bx + 340, by + 70], [bx + 311, by + 70], [bx + 311, by + 96]])
  drawAmmeterMini(ctx, bx + 262, by + 96, 98, 50, st.I)
  chipTxt(ctx, emitting ? '✓ 逸出光电子' : '✗ 不逸出光电子', bx + 294, by + 56, { fs: 7.6, color: emitting ? C_TEAL : C_RED })
  lbl(ctx, '光电管（锌）', tcx, by + 16, { color: '#546E7A', fs: 7.2, weight: 800, align: 'center' })

  /* 右侧：频率轴 + 截止频率 */
  const px = 94
  const py = by
  panelBox(ctx, px, py, 196, 152, { fill: '#FFFDF7', stroke: '#E6D9B8' })
  lbl(ctx, '频率 ν 与截止频率 ν₀（锌）', px + 10, py + 14, { fs: 8.4, weight: 800, color: C_PURPLE })
  const ax0 = px + 16
  const ax1 = px + 182
  const ay = py + 88
  const xOf = nu14 => ax0 + ((nu14 - 5) / 8) * (ax1 - ax0)
  const x0 = xOf(NU0)
  ctx.save()
  ctx.fillStyle = 'rgba(198,40,40,0.08)'
  ctx.fillRect(ax0, py + 28, x0 - ax0, 74)
  ctx.fillStyle = 'rgba(46,125,50,0.09)'
  ctx.fillRect(x0, py + 28, ax1 - x0, 74)
  ctx.restore()
  lbl(ctx, 'ν < ν₀ 不逸出', ax0 + 4, py + 38, { fs: 6.8, weight: 800, color: C_RED })
  lbl(ctx, 'ν > ν₀ 可逸出', ax1 - 4, py + 38, { fs: 6.8, weight: 800, color: C_TEAL, align: 'right' })
  /* ν₀ 分界线 */
  ctx.save()
  ctx.setLineDash([4, 3])
  ctx.beginPath()
  ctx.moveTo(x0, py + 30)
  ctx.lineTo(x0, ay + 3)
  ctx.strokeStyle = C_RED
  ctx.lineWidth = 1.3
  ctx.stroke()
  ctx.restore()
  lbl(ctx, 'ν₀ = 8.08×10¹⁴ Hz', px + 8, ay + 19, { fs: 6.5, weight: 800, color: C_RED })
  lbl(ctx, 'λ₀ = c/ν₀ = 371 nm', px + 8, ay + 31, { fs: 6.5, weight: 700, color: C_RED })
  /* 频率轴 */
  ctx.beginPath()
  ctx.moveTo(ax0, ay)
  ctx.lineTo(ax1, ay)
  ctx.strokeStyle = '#78909C'
  ctx.lineWidth = 1.2
  ctx.stroke()
  for (const nu of [5, 7, 9, 11, 13]) {
    const xx = xOf(nu)
    ctx.beginPath()
    ctx.moveTo(xx, ay)
    ctx.lineTo(xx, ay + 4)
    ctx.strokeStyle = '#78909C'
    ctx.lineWidth = 1.1
    ctx.stroke()
    lbl(ctx, `${nu}`, xx, ay + 11, { fs: 6.4, weight: 700, color: '#78909C', align: 'center', font: MONO })
  }
  lbl(ctx, 'ν /×10¹⁴ Hz', ax1, ay + 23, { fs: 6.4, weight: 700, color: '#90A4AE', align: 'right', font: MONO })
  /* 两个波长标记 */
  const marker = (nu14, lamTxt, ok, active) => {
    const xx = xOf(nu14)
    const yy = ay - 12
    ctx.save()
    ctx.globalAlpha = active ? 1 : 0.38
    ctx.beginPath()
    ctx.arc(xx, yy, active ? 4.4 : 3.2, 0, Math.PI * 2)
    ctx.fillStyle = ok ? C_TEAL : C_RED
    ctx.fill()
    ctx.strokeStyle = '#FFFFFF'
    ctx.lineWidth = 1.2
    ctx.stroke()
    ctx.restore()
    ctx.save()
    ctx.globalAlpha = active ? 1 : 0.45
    lbl(ctx, `${lamTxt} ${ok ? '✓' : '✗'}`, xx + (ok ? 8 : -8), yy, { fs: 7.4, weight: 800, color: ok ? C_TEAL : C_RED, align: ok ? 'left' : 'right' })
    ctx.restore()
    if (active) {
      const ph = (t * 1.6) % 1
      ctx.save()
      ctx.globalAlpha = (1 - ph) * 0.6
      ctx.beginPath()
      ctx.arc(xx, yy, 5 + ph * 10, 0, Math.PI * 2)
      ctx.strokeStyle = ok ? C_TEAL : C_RED
      ctx.lineWidth = 1.4
      ctx.stroke()
      ctx.restore()
    }
  }
  marker(NU_VIOLET, '400 nm', false, !emitting)
  marker(NU_UV, '300 nm', true, emitting)
  lbl(ctx, emitting ? '300 nm（紫外）：hν = 4.13 eV > W₀ = 3.34 eV' : '400 nm（紫光）：hν = 3.10 eV < W₀ = 3.34 eV', px + 10, py + 127, { fs: 7.6, weight: 800, color: emitting ? C_TEAL : C_RED })
  lbl(ctx, emitting ? '光强只有 60%，照样逸出光电子！' : '光强 100% 拉满，却一个电子也不逸出！', px + 10, py + 139, { fs: 7.4, weight: 800, color: C_ORANGE })
  lbl(ctx, '一个电子一次只吸收一个光子的能量 hν', px + 10, py + 148.5, { fs: 6.4, weight: 600, color: '#78909C' })
  void lampX

  threeCards(ctx, [
    { title: '400 nm 紫光：ν = 7.50×10¹⁴ Hz', color: C_RED, t1: 'ν < ν₀ = 8.08×10¹⁴ Hz → 不逸出，光强 100% 也没用', fs: 6.9 },
    { title: '300 nm 紫外：ν = 9.99×10¹⁴ Hz', color: C_TEAL, t1: `ν > ν₀ → 逸出光电子（光强仅 60%，I = ${I_60_UV.toFixed(2)} μA）`, fs: 6.9 },
    { title: '截止频率 ν₀（锌）', color: C_PURPLE, t1: 'ν₀ = W₀/h = 8.08×10¹⁴ Hz，λ₀ = c/ν₀ = 371 nm', fs: 6.9 },
  ])
  lbl(ctx, '能否发生光电效应只由入射光频率决定：ν > ν₀（hν > W₀）才逸出，与光强、照射时间无关 —— 光强再大，单个光子能量仍只有 hν', 0, 131, { fs: 7.4, weight: 600, color: '#607D8B', align: 'center' })
}

/* ============================================================
 * 步骤 ③ 遏止电压：反向电压增大 → 光电流 → 0；与光强无关
 * ============================================================ */
function drawStep2(ctx, st) {
  const TOP = -132
  card(ctx, -300, TOP, 600, 200)
  lbl(ctx, '锌板 + 300 nm 紫外光：反向电压增大到 Uc 时，光电流恰好为 0（eUc = E_km）', -289, TOP + 15, { fs: 9.0, weight: 800, color: '#37474F' })
  const bx = -290
  const by = TOP + 28
  panelBox(ctx, bx, by, 372, 152)
  const t = st.time
  const I = st.I
  const blocked = I <= 0.0008

  const lampX = bx + 8
  const lampY = by + 51
  drawLampMini(ctx, lampX, lampY, LAM_UV)
  const apX = lampX + 46
  const apY = lampY + 17
  const tcx = bx + 166
  const tcy = by + 68
  const tr = 30
  const kx0 = tcx - tr * 0.62
  drawBeamTab(ctx, apX, apY, kx0 + 1, lightCol(LAM_UV), 0.85, t, 16)
  const { kxR, ax } = drawTubeMini(ctx, tcx, tcy, tr)
  if (blocked) {
    drawElectronsTab(ctx, kxR, ax, tcy, 3, t, { blocked: true, maxX: kxR + 13 })
  } else {
    const sat = st.inten === 100 ? I_FULL : I_30
    const ratio = clamp01(I / sat)
    const n = Math.max(2, Math.min(8, Math.round(7 * (ratio + 0.1))))
    drawElectronsTab(ctx, kxR, ax, tcy, n, t, { rate: 0.4 + 0.8 * ratio })
  }
  /* 外部回路：K →（经电源）→ A；A 接电源负、K 接电源正 */
  const mx = bx + 250
  const my = by + 10
  const sx = bx + 250
  const sy = by + 92
  polyWire(ctx, [[tcx - 8, by + 109], [tcx - 8, by + 116], [sx, by + 116]])
  polyWire(ctx, [[ax, by + 53], [ax, by + 34], [mx, by + 34]])
  polyWire(ctx, [[mx + 96, by + 34], [bx + 360, by + 34], [bx + 360, by + 116], [sx + 96, by + 116]])
  drawAmmeterMini(ctx, mx, my, 96, 48, I)
  rr(ctx, sx, sy, 96, 44, 6)
  ctx.fillStyle = '#FFFFFF'
  ctx.fill()
  ctx.strokeStyle = INK
  ctx.lineWidth = 1.4
  ctx.stroke()
  lbl(ctx, `U = ${st.U < -0.004 ? '−' : ''}${Math.abs(st.U).toFixed(2)} V`, sx + 48, sy + 15, { fs: 9.6, weight: 800, color: C_BLUE, align: 'center', font: MONO })
  lbl(ctx, '反向电压：A 接负 · K 接正', sx + 48, sy + 33, { fs: 6.8, weight: 700, color: '#78909C', align: 'center' })
  lbl(ctx, '+', sx + 7, sy + 15, { fs: 9, weight: 800, color: C_RED, align: 'left' })
  lbl(ctx, '−', sx + 91, sy + 15, { fs: 10, weight: 800, color: C_BLUE, align: 'right' })
  chipTxt(ctx, `光强 ${st.inten}% · I = ${I.toFixed(2)} μA${blocked ? ' → 0' : ''}`, bx + 296, by + 70, { fs: 7.2, color: blocked ? C_RED : C_BLUE })
  lbl(ctx, '光电管（锌）', tcx, by + 14, { color: '#546E7A', fs: 7.2, weight: 800, align: 'center' })

  /* 右侧：I–U 图像（强光 100% 与弱光 30% 两条曲线） */
  const px = 94
  const py = by
  panelBox(ctx, px, py, 196, 152, { fill: '#FFFDF7', stroke: '#E6D9B8' })
  lbl(ctx, 'I–U 图像（锌 · 300 nm 紫外）', px + 10, py + 13, { fs: 8.4, weight: 800, color: C_PURPLE })
  const gx0 = px + 26
  const gx1 = px + 184
  const gy0 = py + 26
  const gy1 = py + 116
  const xOf = u => gx0 + ((u + 1.2) / 2.0) * (gx1 - gx0)
  const yOf = i => gy1 - (i / 2.64) * (gy1 - gy0)
  ctx.beginPath()
  ctx.moveTo(gx0, gy1)
  ctx.lineTo(gx1, gy1)
  ctx.moveTo(xOf(0), gy0)
  ctx.lineTo(xOf(0), gy1)
  ctx.strokeStyle = '#90A4AE'
  ctx.lineWidth = 1.1
  ctx.stroke()
  for (const u of [0, 0.5]) {
    lbl(ctx, u === 0 ? '0' : `+${u.toFixed(1)}`, xOf(u), gy1 + 8, { fs: 6.2, weight: 700, color: '#78909C', align: 'center', font: MONO })
  }
  lbl(ctx, `−${UC_UV.toFixed(2)}`, xOf(-UC_UV), gy1 + 8, { fs: 6.2, weight: 800, color: C_RED, align: 'center', font: MONO })
  for (const i of [1.2, 2.4]) lbl(ctx, i.toFixed(1), gx0 - 4, yOf(i), { fs: 6.2, weight: 700, color: '#78909C', align: 'right', font: MONO })
  lbl(ctx, '0', gx0 - 4, gy1, { fs: 6.2, weight: 700, color: '#78909C', align: 'right', font: MONO })
  lbl(ctx, 'I/μA', gx0 - 3, gy0 - 3, { fs: 6.2, weight: 700, color: '#90A4AE', align: 'right', font: MONO })
  lbl(ctx, 'U / V', gx1, gy1 + 17, { fs: 6.4, weight: 700, color: '#90A4AE', align: 'right', font: MONO })
  /* 两条理论曲线 */
  ctx.save()
  const drawCurve = (intenPct, color, dash) => {
    ctx.beginPath()
    ctx.setLineDash(dash)
    ctx.lineWidth = 2.1
    ctx.strokeStyle = color
    uiCurve('zinc', LAM_UV, intenPct, -1.2, 0.8, 70).forEach((p, idx) => {
      const xx = xOf(p.u)
      const yy = yOf(p.i)
      if (idx === 0) ctx.moveTo(xx, yy)
      else ctx.lineTo(xx, yy)
    })
    ctx.stroke()
  }
  drawCurve(100, C_ORANGE, [])
  drawCurve(30, C_BLUE, [4, 3])
  ctx.restore()
  lbl(ctx, '100%', gx1 - 2, yOf(2.4) - 4, { fs: 6.6, weight: 800, color: C_ORANGE, align: 'right' })
  lbl(ctx, '30%', gx1 - 2, yOf(0.72) - 4, { fs: 6.6, weight: 800, color: C_BLUE, align: 'right' })
  /* −Uc 虚线 */
  ctx.save()
  ctx.setLineDash([3, 2])
  ctx.beginPath()
  ctx.moveTo(xOf(-UC_UV), gy0)
  ctx.lineTo(xOf(-UC_UV), gy1)
  ctx.strokeStyle = C_RED
  ctx.lineWidth = 1.2
  ctx.stroke()
  ctx.restore()
  /* 当前工作点 */
  const cx = xOf(Math.max(-1.2, Math.min(0.8, st.U)))
  const cy = yOf(I)
  ctx.save()
  ctx.beginPath()
  ctx.arc(cx, cy, 5.4, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(251,192,45,0.32)'
  ctx.fill()
  ctx.beginPath()
  ctx.arc(cx, cy, 3.2, 0, Math.PI * 2)
  ctx.fillStyle = '#F9A825'
  ctx.fill()
  ctx.strokeStyle = '#FFFFFF'
  ctx.lineWidth = 1.1
  ctx.stroke()
  ctx.restore()
  lbl(ctx, `eUc = E_km = hν − W₀ = ${EK_UV.toFixed(2)} eV`, px + 10, py + 132, { fs: 7.6, weight: 800, color: C_RED })
  lbl(ctx, '光强 100%→30%：I_sat 变小，Uc 不变', px + 10, py + 144, { fs: 6.9, weight: 700, color: '#546E7A' })

  threeCards(ctx, [
    { title: '反向电压 U < 0（A 负 K 正）', color: C_BLUE, t1: '电场阻碍光电子向 A 运动：反向电压越大，光电流越小', fs: 7.0 },
    { title: `遏止电压 Uc = ${UC_UV.toFixed(2)} V`, color: C_RED, t1: `光电流恰为 0：eUc = E_km = hν − W₀ = ${EK_UV.toFixed(2)} eV`, fs: 7.1 },
    { title: '与光强无关', color: C_ORANGE, t1: '光强 100% → 30%：I_sat 2.40 → 0.72 μA，Uc 仍 0.79 V', fs: 6.8 },
  ])
  lbl(ctx, 'eUc = E_km = hν − W₀：遏止电压只由入射光频率和阴极材料决定，与光强无关（光强只改变饱和光电流的大小）', 0, 131, { fs: 7.4, weight: 600, color: '#607D8B', align: 'center' })
}

/* ============================================================
 * 步骤 ④ Uc–ν 图像求普朗克常量：斜率 k = h/e → h = e·k
 * ============================================================ */
function drawStep3(ctx, st) {
  const TOP = -132
  card(ctx, -300, TOP, 600, 200)
  lbl(ctx, '换 5 种波长的紫外光测出 Uc，作 Uc–ν 图像：斜率 k = h/e → h = e·k', -289, TOP + 15, { fs: 9.0, weight: 800, color: '#37474F' })
  const by = TOP + 28

  /* 左：数据表 */
  const tx = -290
  const ty = by
  panelBox(ctx, tx, ty, 250, 152, { fill: '#FFFDF7', stroke: '#E6D9B8' })
  lbl(ctx, '锌板：5 组测量数据（λ 越短，ν 越大）', tx + 10, ty + 13, { fs: 7.8, weight: 800, color: C_PURPLE })
  const c1 = tx + 16
  const c2 = tx + 96
  const c3 = tx + 236
  lbl(ctx, 'λ / nm', c1, ty + 30, { fs: 7, weight: 800, color: '#78909C' })
  lbl(ctx, 'ν /×10¹⁴ Hz', c2, ty + 30, { fs: 7, weight: 800, color: '#78909C' })
  lbl(ctx, 'Uc / V', c3, ty + 30, { fs: 7, weight: 800, color: '#78909C', align: 'right' })
  ctx.beginPath()
  ctx.moveTo(tx + 10, ty + 38)
  ctx.lineTo(tx + 240, ty + 38)
  ctx.strokeStyle = '#E6D9B8'
  ctx.lineWidth = 1
  ctx.stroke()
  STEP3_PTS.forEach((p, i) => {
    const ry = ty + 47 + i * 17
    if (i >= st.revealed) return
    const isLast = i === st.revealed - 1 && st.fitP === 0 && !st.done && st.running
    rr(ctx, tx + 9, ry - 8, 232, 16, 3)
    ctx.fillStyle = isLast ? '#FFF3E0' : i % 2 === 0 ? '#F8FAFC' : 'rgba(255,255,255,0)'
    ctx.fill()
    if (isLast) {
      ctx.strokeStyle = '#FB8C00'
      ctx.lineWidth = 1
      ctx.stroke()
    }
    lbl(ctx, `${p.lam}`, c1, ry, { fs: 8, weight: 800, color: isLast ? C_ORANGE : INK, font: MONO })
    lbl(ctx, (p.nu / 1e14).toFixed(2), c2, ry, { fs: 8, weight: 700, color: INK, font: MONO })
    lbl(ctx, p.uc.toFixed(2), c3, ry, { fs: 8, weight: 800, color: C_RED, align: 'right', font: MONO })
  })
  if (st.fitP > 0) {
    lbl(ctx, `k = ΔUc/Δν = ${(FIT3.slope * 1e15).toFixed(2)}×10⁻¹⁵ V·s = h/e`, tx + 10, ty + 135, { fs: 7.4, weight: 800, color: C_PURPLE })
    lbl(ctx, `h = e·k = ${(FIT3.h * 1e34).toFixed(2)}×10⁻³⁴ J·s（公认 6.626×10⁻³⁴）`, tx + 10, ty + 146, { fs: 7.2, weight: 800, color: C_ORANGE })
  } else {
    lbl(ctx, 'Uc = (h/e)·ν − W₀/e：Uc 与 ν 成一次函数关系（直线）', tx + 10, ty + 141, { fs: 7.2, weight: 700, color: '#78909C' })
  }

  /* 右：Uc–ν 图像 */
  const gx = -28
  const gy = by
  panelBox(ctx, gx, gy, 318, 152)
  const px0 = gx + 42
  const px1 = gx + 304
  const py0 = gy + 22
  const py1 = gy + 122
  const xOf = nu14 => px0 + ((nu14 - 6) / 7) * (px1 - px0)
  const yOf = uc => py1 - (uc / 2.2) * (py1 - py0)
  lbl(ctx, 'Uc / V', gx + 8, gy + 12, { fs: 7.2, weight: 800, color: '#546E7A', font: MONO })
  lbl(ctx, 'Uc–ν 图像（锌）', gx + 302, gy + 12, { fs: 8.2, weight: 800, color: C_PURPLE, align: 'right' })
  for (let k = 1; k <= 4; k++) {
    const yy = yOf(k * 0.5)
    ctx.beginPath()
    ctx.moveTo(px0, yy)
    ctx.lineTo(px1, yy)
    ctx.strokeStyle = 'rgba(144,164,174,0.22)'
    ctx.lineWidth = 1
    ctx.stroke()
    lbl(ctx, (k * 0.5).toFixed(1), px0 - 4, yy, { fs: 6.4, weight: 700, color: '#78909C', align: 'right', font: MONO })
  }
  ctx.beginPath()
  ctx.moveTo(px0, py0 - 3)
  ctx.lineTo(px0, py1)
  ctx.lineTo(px1 + 2, py1)
  ctx.strokeStyle = '#78909C'
  ctx.lineWidth = 1.3
  ctx.stroke()
  for (let nu = 6; nu <= 13; nu++) {
    const xx = xOf(nu)
    ctx.beginPath()
    ctx.moveTo(xx, py1)
    ctx.lineTo(xx, py1 + 3.5)
    ctx.strokeStyle = '#78909C'
    ctx.lineWidth = 1.1
    ctx.stroke()
    lbl(ctx, `${nu}`, xx, py1 + 11, { fs: 6.4, weight: 700, color: '#78909C', align: 'center', font: MONO })
  }
  lbl(ctx, '0', px0 - 4, py1, { fs: 6.4, weight: 700, color: '#78909C', align: 'right', font: MONO })
  lbl(ctx, 'ν /×10¹⁴ Hz', px1 + 2, py1 + 22, { fs: 6.8, weight: 700, color: '#90A4AE', align: 'right', font: MONO })
  /* 拟合直线（从横轴截距 ν₀ 起画） */
  if (st.fitP > 0) {
    const nu0 = -FIT3.intercept / FIT3.slope
    const nuB = nu0 + (12.85e14 - nu0) * st.fitP
    ctx.save()
    ctx.beginPath()
    ctx.moveTo(xOf(nu0 / 1e14), py1)
    ctx.lineTo(xOf(nuB / 1e14), yOf(FIT3.slope * nuB + FIT3.intercept))
    ctx.strokeStyle = C_ORANGE
    ctx.lineWidth = 2.2
    ctx.lineCap = 'round'
    ctx.stroke()
    ctx.restore()
  }
  /* 数据点 */
  STEP3_PTS.forEach((p, i) => {
    if (i >= st.revealed) return
    ctx.save()
    ctx.beginPath()
    ctx.arc(xOf(p.nu / 1e14), yOf(p.uc), 3.6, 0, Math.PI * 2)
    ctx.fillStyle = C_BLUE
    ctx.fill()
    ctx.strokeStyle = '#FFFFFF'
    ctx.lineWidth = 1.2
    ctx.stroke()
    ctx.restore()
  })
  /* 横轴截距 ν₀ */
  if (st.fitP > 0.35) {
    const xn = xOf((-FIT3.intercept / FIT3.slope) / 1e14)
    ctx.save()
    ctx.beginPath()
    ctx.arc(xn, py1, 3.2, 0, Math.PI * 2)
    ctx.fillStyle = C_RED
    ctx.fill()
    ctx.restore()
    lbl(ctx, 'ν₀', xn - 4, py1 - 11, { fs: 7.4, weight: 800, color: C_RED, align: 'right' })
  }
  /* 斜率三角形 */
  if (st.triP > 0.3) {
    const a = STEP3_PTS[0]
    const b = STEP3_PTS[4]
    const x1 = xOf(a.nu / 1e14)
    const y1 = yOf(a.uc)
    const x2 = xOf(b.nu / 1e14)
    const y2 = yOf(b.uc)
    const grow = clamp01((st.triP - 0.3) / 0.7)
    ctx.save()
    ctx.setLineDash([3, 2.5])
    ctx.strokeStyle = C_PURPLE
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.moveTo(x1, y1)
    ctx.lineTo(x1 + (x2 - x1) * grow, y1)
    if (grow >= 1) {
      ctx.lineTo(x2, y1)
      ctx.lineTo(x2, y2)
    }
    ctx.stroke()
    ctx.restore()
    if (grow >= 1) {
      lbl(ctx, 'Δν = 2.50×10¹⁴ Hz', (x1 + x2) / 2, y1 + 11, { fs: 6.6, weight: 800, color: C_PURPLE, align: 'center' })
      lbl(ctx, 'ΔUc=1.03V', x2, y2 - 11, { fs: 6.3, weight: 800, color: C_PURPLE, align: 'right', font: MONO })
    }
  }

  threeCards(ctx, [
    { title: 'Uc = (h/e)·ν − W₀/e', color: C_PURPLE, t1: 'Uc–ν 图像是直线：斜率 k = h/e，纵截距 −W₀/e', fs: 7.2 },
    { title: `斜率 k = ${(FIT3.slope * 1e15).toFixed(2)}×10⁻¹⁵ V·s`, color: C_BLUE, t1: '由 5 组 (ν, Uc) 拟合直线求得（换材料斜率不变）', fs: 7.2 },
    { title: `h = e·k = ${(FIT3.h * 1e34).toFixed(2)}×10⁻³⁴ J·s`, color: C_ORANGE, t1: 'e = 1.602×10⁻¹⁹ C：与公认值 6.626×10⁻³⁴ 相差 < 0.1%', fs: 6.7 },
  ])
  lbl(ctx, '测出不同频率光的遏止电压 Uc → 作 Uc–ν 图像 → 斜率 k = h/e → h = e·k：密立根用光电效应测定了普朗克常量 h，验证了爱因斯坦光子说', 0, 131, { fs: 7.4, weight: 600, color: '#607D8B', align: 'center' })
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
  sky.addColorStop(0, '#F1ECFB')
  sky.addColorStop(1, '#F9FCFE')
  ctx.fillStyle = sky
  ctx.fillRect(-310, -190, 620, 310)

  lbl(ctx, '光电效应与普朗克常量测定 · 实验演示', -300, -177, { color: INK, fs: 15, weight: 800 })
  tag(ctx, -300, -166, STEPS[step].name, { bg: '#F3E5F5', stroke: '#CE93D8', color: '#6A1B9A', fs: 10.5, h: 21 })

  if (step === 0) drawStep0(ctx, st)
  else if (step === 1) drawStep1(ctx, st)
  else if (step === 2) drawStep2(ctx, st)
  else drawStep3(ctx, st)

  /* 底部总结胶囊（长句自动缩字号） */
  const sum = summaryText(step, st)
  ctx.save()
  ctx.font = `700 10.5px ${FONT}`
  const rawW = ctx.measureText(sum).width
  const sumFs = rawW + 30 > 586 ? Math.max(6.8, (10.5 * (586 - 30)) / rawW) : 10.5
  ctx.font = `700 ${sumFs}px ${FONT}`
  const sumW = Math.min(586, ctx.measureText(sum).width + 30)
  ctx.restore()
  chip(ctx, 0, 172, sumW, 24, sum, {
    fill: 'rgba(255,255,255,0.95)',
    stroke: 'rgba(120,144,156,0.45)',
    color: '#37474F',
    fs: sumFs,
  })
}

/* ============================================================
 * 主组件
 * ============================================================ */
export default function PhotoelectricScene() {
  const compact = useCompactUI()
  const [portrait, setPortrait] = useState(() => typeof window !== 'undefined' && window.innerHeight > window.innerWidth)
  useEffect(() => {
    const onResize = () => setPortrait(window.innerHeight > window.innerWidth)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const initialTab = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('tab') === '2' ? 2 : 1
  const [tab, setTab] = useState(initialTab)
  const [labKey, setLabKey] = useState(0)
  const S = useRef({ tab: initialTab, step: 0, t: 0, run: false })
  const canvasRef = useRef(null)
  const animRef = useRef(0)
  const lastKey = useRef('')
  const [, setTick] = useState(0)
  const bump = () => setTick(x => x + 1)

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

      const phase = st.done ? 'd' : st.running ? 'r' : 'i'
      const key = `${s.step}|${phase}|${st.revealed || 0}|${st.lam || 0}|${Math.round((st.inten || 0) * 100)}|${st.round || 0}|${Math.round((st.U || 0) * 50)}`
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
    }
    bump()
  }

  const PRIMARY_IDLE = [
    '▶ 演示：紫外光照射锌板 → 光电子逸出 → 光电流',
    '▶ 演示：紫光 400 nm 不行，紫外 300 nm 才行',
    '▶ 演示：反向电压增大 → 光电流减小到 0',
    '▶ 演示：测 5 组 Uc–ν 数据 → 斜率求 h',
  ]
  const PRIMARY_RUN = [
    '正在演示：300 nm 紫外光照射 → 弱光 → 强光…',
    '正在演示：400 nm 紫光（光强 100%）→ 300 nm 紫外…',
    '正在演示：反向电压增大 → 光电流减小 → 0…',
    '正在演示：逐个换波长测 Uc → 拟合 Uc–ν 直线…',
  ]
  const primaryLabel = !s.run ? PRIMARY_IDLE[step] : done ? '↺ 再演示一次' : PRIMARY_RUN[step]

  const liveItems = step === 0
    ? [
      ['入射光', compact ? '300 nm' : '300 nm 紫外光', C_PURPLE],
      [compact ? '光强 → I' : '光强 → I_sat', `${Math.round(st.inten * 100)}% → ${st.I.toFixed(2)} ${compact ? '' : 'μA'}`.trim(), C_BLUE],
      [compact ? 'E_km' : '最大初动能 E_km', compact ? '0.79 eV' : 'hν − W₀ = 0.79 eV', C_ORANGE],
    ]
    : step === 1
      ? [
        ['入射光', compact ? `${st.lam} nm` : `${st.lam} nm ${st.lam === LAM_UV ? '紫外' : '紫光'}`, C_PURPLE],
        compact ? ['ν', `${(freqOf(st.lam) / 1e14).toFixed(2)}×10¹⁴`, C_BLUE] : ['频率 ν', `${(freqOf(st.lam) / 1e14).toFixed(2)}×10¹⁴ Hz`, C_BLUE],
        ['光电子', st.emit ? (compact ? `逸出 ${I_60_UV.toFixed(2)}μA` : `逸出（I = ${I_60_UV.toFixed(2)} μA）`) : (compact ? '不逸出' : '不逸出（I = 0）'), st.emit ? '#2E7D32' : C_RED],
      ]
      : step === 2
        ? [
          ['反向电压 U', `${st.U < -0.004 ? '−' : ''}${Math.abs(st.U).toFixed(2)} V`, C_BLUE],
          ['光电流 I', `${st.I.toFixed(2)} μA`, C_TEAL],
          ['光强', `${st.inten}%`, C_ORANGE],
        ]
        : [
          ['数据点', `${st.revealed}/5 组`, C_BLUE],
          ['斜率 k', `${(FIT3.slope * 1e15).toFixed(2)}×10⁻¹⁵${compact ? '' : ' V·s'}`, C_TEAL],
          [compact ? 'h' : '普朗克常量 h', `${(FIT3.h * 1e34).toFixed(2)}×10⁻³⁴${compact ? '' : ' J·s'}`, C_ORANGE],
        ]

  const footNote = '锌 W₀ = 3.34 eV · h = 6.626×10⁻³⁴ J·s · e = 1.602×10⁻¹⁹ C · hc ≈ 1240 eV·nm'
  const title = '光电效应与普朗克常量测定'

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
        <NbPhotoelectricLab key={labKey} />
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
                <div style={styles.panelTitle}>⚡ 光电效应与普朗克常量测定</div>
                <div style={styles.panelSub}>光子能量 · 截止频率 · 遏止电压 · Uc–ν 图像</div>
              </div>
              <span style={styles.badge}>高二提高</span>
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
                  <span style={compact ? { fontSize: 9 } : null}>{k}</span>
                  <b style={{ color, ...(compact ? { fontSize: 10, whiteSpace: 'nowrap' } : null) }}>{v}</b>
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