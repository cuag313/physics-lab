/**
 * MillikanScene.jsx — 「密立根油滴实验」Tab1 实验演示（四步墨线动画）+ Tab2 壳（NbMillikanLab）
 *
 * 步骤① 平衡 mg = qE：带电油滴在平行极板间先下落，加电压 U 后受向上电场力 qE = qU/d，
 *         调到 U = 240.0 V 时 qE = mg 油滴静止 → q = mgd/U（E = U/d = 4.80×10⁴ V/m，mg = 1.54×10⁻¹⁴ N）
 * 步骤② 断电测 v_f：U = 0 油滴匀速下落，从刻度线 A 到 B（l = 1.00 mm）用时 t_f = 16.75 s →
 *         v_f = l/t = 59.7 μm/s → r = √[9ηv_f/(2(ρ油−ρ空)g)] = 0.747 μm → m = 1.57×10⁻¹⁵ kg
 * 步骤③ 求电荷 q：6 颗油滴 q = mgd/U_bal = 3.20、4.81、6.41、8.01、1.60、3.20 ×10⁻¹⁹ C，
 *         q/e = 2.00、3.00、4.00、5.00、1.00、2.00 —— 全是整数：q = n·e
 * 步骤④ 测定 e：e_i = q_i/n_i ≈ 1.602×10⁻¹⁹ C，平均 ē = 1.602×10⁻¹⁹ C（现代值 1.602176634×10⁻¹⁹ C）
 *         —— 电荷是量子化的（密立根 1913，1923 年诺贝尔物理学奖）
 *
 * 物理口径见 millikanModel.js（单测已覆盖）。Tab2 见 NbMillikanLab.jsx。
 */
import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import SceneShell from '../ui/SceneShell'
import { useCompactUI } from '../utils/compactUI'
import NbMillikanLab from './NbMillikanLab'
import { chip } from './brownianRig'
import { E_CHARGE, D_PLATE, L_FALL, OIL_DROPS, electricField } from './millikanModel'

const DESIGN_W = 620
const DESIGN_H = 380
const FONT = '"Microsoft YaHei", "PingFang SC", sans-serif'
const MONO = '"Consolas", "Menlo", monospace'

const INK = '#37474F'
const C_RED = '#C62828'
const C_BLUE = '#1565C0'
const C_TEAL = '#00838F'
const C_ORANGE = '#E65100'
const C_PURPLE = '#6A1B9A'

const clamp01 = v => Math.max(0, Math.min(1, v))

/* ---- 物理数值（全部来自 millikanModel.js） ---- */
const ALL = OIL_DROPS // 6 颗油滴 A–F
const DA = OIL_DROPS[0] // 步骤①②的主角：油滴 A（U_bal = 240 V，n = 2）
const A_UBAL = DA.uBal
const A_MG = DA.gravity
const A_QF = DA.charge * 1 // C
const D_MM = (D_PLATE * 1000).toFixed(2)
const EI_MEAN = ALL.reduce((a, d) => a + d.charge / d.n, 0) / ALL.length
const REL_ERR = Math.abs((EI_MEAN - E_CHARGE) / E_CHARGE)

function sup(n) {
  const map = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' }
  return String(n).split('').map(ch => map[ch] || ch).join('')
}
function sci(x, digits = 2) {
  if (!(x > 0)) return '0'
  const e = Math.floor(Math.log10(x))
  const m = x / 10 ** e
  return `${m.toFixed(digits)}×10${sup(e)}`
}
const fmtU = v => (Math.abs(v - Math.round(v)) < 0.05 ? String(Math.round(v)) : v.toFixed(1))

/* ---- 演示时长与时间节点 ---- */
const DUR = [8.4, 8.4, 8.8, 8.6]
const T_SPRAY = 0.9 // 步骤① 喷雾器喷油时长
const T_VON = 2.0 // 步骤① 开始升高电压时刻
const T_VDUR = 1.6 // 步骤① 电压 0 → 240 V 用时
const T_BAL = 4.2 // 步骤① 油滴到位（平衡）时刻
const T_FALL0 = 0.9 // 步骤② 断电开始下落时刻
const T_FALL_DUR = 5.7 // 步骤② A → B（1.00 mm，t_f = 16.75 s）示意用时
const PT_TIMES2 = [0.8, 1.6, 2.4, 3.2, 4.0, 4.8] // 步骤③ 6 根柱子出现时刻
const PT_TIMES3 = [0.8, 1.5, 2.2, 2.9, 3.6, 4.3] // 步骤④ 6 个点出现时刻

const STEPS = [
  { short: '① 平衡 mg = qE', name: '① 调节电压使油滴平衡：mg = qE = qU/d → q = mgd/U' },
  { short: '② 断电测 v_f', name: '② 断电测速：油滴匀速下落 v_f = l/t → 半径 r → 质量 m' },
  { short: '③ 求电荷 q', name: '③ 求电荷 q = mgd/U：6 颗油滴的 q 都是 e 的整数倍' },
  { short: '④ 测定 e', name: '④ 测定元电荷 e：e = q/n 多次平均 ≈ 1.60×10⁻¹⁹ C，电荷是量子化的' },
]

const LESSON = {
  purpose: '知道密立根油滴实验的原理和方法（静态平衡法）：① 用平行极板间的匀强电场 E = U/d 控制带电油滴，调节电压使油滴静止，此时 qE = mg，得 q = mgd/U；② 断开电场后，油滴受重力与空气黏滞阻力平衡而匀速下落，由 mg = 6πηr·v_f 和 v_f = l/t 测出下落速度，反求半径 r 和质量 m；③ 代入求得油滴电荷 q，测多颗油滴发现 q 总是某一最小电荷量 e ≈ 1.602×10⁻¹⁹ C 的整数倍 q = n·e，从而测定元电荷 e 并证明电荷是量子化的；了解密立根 1913 年测得 e = 1.592×10⁻¹⁹ C、获 1923 年诺贝尔物理学奖。',
  principle: '① 平衡（静态法）：喷油时摩擦使油滴带负电（−q），上极板接正、下极板接负，极板间匀强电场 E = U/d 方向向下，负油滴受向上的电场力 F = qE = qU/d 与向下的重力 mg（已扣浮力的有效重力）。调节电压使油滴静止（a = 0）：qE = mg → q = mgd/U。电压偏高 → qE > mg 油滴上升；电压偏低 → qE < mg 油滴下落。② 断电测速：断开电压（U = 0），极小的油滴在空气中受斯托克斯黏滞阻力 F = 6πηr·v（空气黏度 η = 1.83×10⁻⁵ Pa·s），很快达到二力平衡：mg = 6πηr·v_f，匀速下落。用读数显微镜测下落距离 l = 1.00 mm 与时间 t，得 v_f = l/t。③ 求半径与质量：把有效质量 m = (4/3)πr³(ρ油 − ρ空) 代入 mg = 6πηr·v_f，得 v_f = 2(ρ油 − ρ空)g r² / (9η)，反解 r = √[9ηv_f / (2(ρ油 − ρ空)g)]，再求 m = (4/3)πr³(ρ油 − ρ空)（ρ油 = 900 kg/m³，ρ空 = 1.20 kg/m³，g = 9.80 m/s²）。④ 求电荷：q = mgd/U_bal（d = 5.00 mm，U_bal 为平衡电压）。⑤ 电荷量子化：测多颗油滴的 q，发现 q 只能取某一最小电荷量 e 的整数倍：q = n·e（n = 1, 2, 3…），e_i = q_i/n_i 多次平均得元电荷 e。⑥ 误差来源：浮力修正（用 ρ油 − ρ空）、平衡电压判读（±1 V 约带来 1% 误差）、油滴蒸发质量变小、布朗运动抖动、空气黏度随温度变化、对 1 μm 油滴须做坎宁安滑移修正；本模型为理想化教学模型，未计坎宁安修正。⑦ 历史：密立根与弗莱彻 1909–1913 年完成油滴实验，测得 e = 1.592×10⁻¹⁹ C（偏差约 0.6%），同时验证了电荷量子化，获 1923 年诺贝尔物理学奖。',
  apparatus: '演示动画（墨线示意）：① 平行极板盒侧视图（上极板 +、下极板 −、喷雾器、油滴 A 受力箭头 mg/qE、电压读数、极板间距 d）；② 显微镜视场（刻度线 A、B，l = 1.00 mm）油滴匀速下落、秒表计时、受力 mg = 6πηr·v_f；③ 6 颗油滴 A–F 的电荷 q 柱状图（橙色虚线为 e 的整数倍）与 q/e 速查表；④ e_i = q_i/n_i 散点图、理论值虚线、平均值。实验台（见「自己动手」）：① 油滴喷雾器；② 平行极板盒（d = 5.00 mm）；③ 读数显微镜（刻度线 A/B，l = 1.00 mm）；④ 高压直流电源（0–600 V，电压表）。',
}

const HANDS_ON = {
  goal: '装配「密立根油滴实验仪」：按顺序把油滴喷雾器、平行极板盒、读数显微镜、高压电源装好；点「💨 喷入油滴」得到 6 颗油滴（A–F）→ 选一颗 → 拖「极板电压 U」滑块让它静止（平衡 mg = qE，记下平衡电压 U）→ 点「▶ 断电测下落」：电场断开（U = 0），油滴从刻度线 A 匀速下落到 B（l = 1.00 mm），实验计时（示意 ×8 快进），自动算出 v_f、r、m、q、q/e 并写入记录表；换一颗再测（6 颗油滴的平衡电压各不相同），观察 6 颗的 q/e 都是整数，最后求平均元电荷 e ≈ 1.602×10⁻¹⁹ C。',
  apparatus: '① 油滴喷雾器（橡胶球 + 金属喷管 + 钟表油瓶）：压缩空气把钟表油雾化成直径约 1 μm 的微小油滴，油滴在摩擦中带上少量负电荷（−ne）；② 平行极板盒（d = 5.00 mm，透明有机玻璃罩）：上极板接正、下极板接负，极板间是匀强电场 E = U/d；③ 读数显微镜（带刻度线 A、B 的视场，间距 l = 1.00 mm）：把半径约 0.7–0.8 μm 的油滴放大成视场亮点，测匀速下落距离；④ 高压直流电源（0–600 V，带电压表、调压旋钮、红/黑接线柱）：给极板提供可调电压 U。',
  steps: [
    '按顺序装配 4 件器材：① 油滴喷雾器 → ② 平行极板盒 → ③ 读数显微镜 → ④ 高压电源（点右侧橙色「▶」按钮，或直接点画布上亮着的虚线框；点错顺序会有提示）。',
    '四件装好后点「💨 喷入油滴」：极板间喷入 6 颗油滴（A–F），都停在刻度线 A 处。点视场里的一颗亮点或按「🎯 选/换油滴」选中它（选中后描绿色旋转环，侧视图显示它的受力箭头 mg、qE；初始电压 0 V，油滴下落）。',
    '调平衡：拖「⚡ 极板电压 U」滑块（0–600 V，步进 0.5 V）—— 油滴下落说明电场力偏小（电压偏低）；向上飘说明电场力偏大（电压偏高）；调到油滴静止不动，即 qE = mg（|U − U平衡| ≤ 1.0 V 判为平衡，出现「平衡 ✓」提示，mg 与 qE 箭头等长）。油滴 A 的平衡电压在 240 V 附近（自己找，界面不显示答案）。',
    '点「▶ 断电测下落」：电压变为 0 V，油滴从 A 线匀速下落到 B 线（1.00 mm），显微镜读数卡显示实验计时 t（示意 ×8 快进，约 2 s 实时跑完 16–20 s 实验计时）；跑完自动写入记录表（U、t_f、q/e、n）并给出该颗油滴的结论（q = ne）。',
    '换一颗油滴重复（每颗油滴的平衡电压不同，在 90–360 V 之间）：先「🎯 选/换油滴」或点亮点，再拖滑块找它自己的平衡电压，然后「▶ 断电测下落」。测满 6 颗看记录表：q/e = 2、3、4、5、1、2 全是整数 → q = ne；下方给出平均 ē ≈ 1.602×10⁻¹⁹ C（理想示意，相对现代值偏差 < 0.01%）。',
  ],
  note: '实验台为中学教学示意：油滴半径 0.65–0.85 μm、断电匀速下落速度约 50–70 μm/s，下落 1.00 mm 实验计时 14–20 s（界面注明「示意加速 ×8：1 s 实时 ≈ 8 s 实验计时」）。简化处理：① 只追踪选中的那一颗油滴，其余油滴冻结在视场里作背景；② 油滴到达视场上下边缘即停在边缘（不吸收消失），便于调压 —— 真实实验调压不当时油滴会撞到极板被吸收，需重新喷入；③ 未计坎宁安滑移修正（真实 1 μm 油滴须修正）；④ 滑块 0.5 V 步进、平衡容差 ±1.0 V，单颗 e_i 相对误差 ≤ 1.2%；⑤ 计时法为静态法：油滴低速匀速下落（排除匀速前加速段），本示意忽略极短的加速弛豫过程（~10⁻⁶ s）。易错：油滴带负电、上极板为正；油滴上升 → 电压偏高；质量用有效质量 m = (4/3)πr³(ρ油 − ρ空)；q = mgd/U 中 d 要化成 m；t_f 是实验计时（A→B 1.00 mm），不是秒表屏幕时间。',
}

const STEP_GUIDE = [
  [
    '点击「▶ 演示」：平行极板盒侧视图里，喷雾器先从左上角喷入带电油滴（带负电 −q），油滴 A 向下加速下落（此时电压 0，只受重力 mg）。',
    't = 2.0 s 起电压从 0 V 缓慢升高到 240 V：极板间出现向下的匀强电场 E = U/d（蓝色电场线变亮），油滴受向上的电场力 qE = qU/d —— 油滴减速。',
    't = 4.2 s 时 qE = mg（红色 mg 与蓝色 qE 箭头等长），油滴静止在极板中间 —— 平衡！此时 U = 240.0 V，E = U/d = 4.80×10⁴ V/m，mg = qE = 1.54×10⁻¹⁴ N。',
    '记住平衡条件：mg = qE = qU/d → q = mgd/U —— d、U 已知，只差油滴质量 m；下一步“断电”让它匀速下落求 m。',
  ],
  [
    '点击「▶ 演示」：显微镜视场（放大示意）中，油滴 A 已在平衡电压下静止在刻度线 A 上；t = 0.9 s 时断开电场（U = 0），油滴从 A 线开始下落。',
    '看油滴：它沿直线从 A 线匀速落到 B 线（l = 1.00 mm），身后拖出淡金色轨迹 —— 速度不变，说明重力 mg 与空气黏滞阻力 6πηr·v_f 平衡。',
    '看秒表：实验计时从 0 走到 t_f = 16.75 s —— 下落 1.00 mm 用时 16.75 s，所以 v_f = l/t = 1.00×10⁻³ m / 16.75 s = 59.7 μm/s。',
    '看右侧卡片：由 v_f 依次算出半径 r = √[9ηv_f/(2(ρ油−ρ空)g)] = 0.747 μm 和质量 m = (4/3)πr³(ρ油−ρ空) = 1.57×10⁻¹⁵ kg（η = 1.83×10⁻⁵ Pa·s，ρ油 = 900 kg/m³，ρ空 = 1.20 kg/m³）。',
  ],
  [
    '点击「▶ 演示」：把 6 颗油滴 A–F 测得的电荷 q = mgd/U_bal 画成柱状图，柱子按 A→F 依次长出。',
    '看柱子：q 分别是 3.20、4.81、6.41、8.01、1.60、3.20（×10⁻¹⁹ C）—— 各不相同，但柱顶都落在橙色虚线 1e、2e、3e、4e、5e（e = 1.60×10⁻¹⁹ C 的整数倍）上。',
    '看右侧表格：每颗油滴的 q/e = 2.00、3.00、4.00、5.00、1.00、2.00 —— 全是整数！油滴带电量只能是 e 的 1、2、3、4、5 倍：q = n·e。',
    '体会方法：同一颗油滴的电荷量不变；不同油滴带电量不同，但“步长”相同 —— 最小电荷单元 e ≈ 1.6×10⁻¹⁹ C。',
  ],
  [
    '点击「▶ 演示」：把 6 颗油滴的 e_i = q_i/n_i 依次点在 e–油滴图上，红色虚线是理论值 e = 1.602176634×10⁻¹⁹ C。',
    '看点：6 个点都落在理论虚线上（理想模型 e_i ≈ 1.602×10⁻¹⁹ C）；绿色带是平均值 ē —— 每颗油滴算出的 e_i 都相同！',
    '看右侧结论：① 任意带电体的电荷量都是 e 的整数倍 q = n·e；② e = 1.60×10⁻¹⁹ C（密立根 1913 年测得 1.592×10⁻¹⁹ C，现代精确值 1.602176634×10⁻¹⁹ C）；③ 经典“电荷连续”被否定，电荷是“分立的阶梯”（量子化）。',
    '历史意义：密立根–弗莱彻 1909–1913 年用油滴实验精确测定元电荷 e，并直接证实电荷量子化，密立根获 1923 年诺贝尔物理学奖。',
  ],
]

const STEP_NOTES = [
  [
    '油滴带负电：喷油时摩擦起电，油滴从喷嘴出来带负电荷（−q）；上极板接正（红）、下极板接负（蓝），电场方向向下（从上极板指向下极板），负油滴受向上的电场力 qE。',
    '平衡判据：调节电压使油滴“静止不动”，此时加速度为 0，受力平衡 qE = mg；平衡电压与油滴所带电荷量有关：同一颗油滴半径不变，带 2e 的油滴平衡电压是带 1e 的一半。',
    '电压调节方向易错：电压偏高 → E 偏大 → qE > mg → 油滴向上加速；电压偏低 → qE < mg → 油滴向下加速；本台滑块步进 0.5 V，|U − U平衡| ≤ 1.0 V 判为平衡（误差 ≤ 1.2%）。',
    '适用条件：油滴非常小（r ~ 0.7 μm），极板间是匀强电场（忽略边缘效应）；油滴在空气中达到收尾速度极快（弛豫时间 ~10⁻⁶ s），可认为瞬时匀速。',
  ],
  [
    '为什么断电后是匀速：重力 mg 向下、空气黏滞阻力 F = 6πηr·v 向上（v 越大阻力越大）；油滴加速到 v_f 时两力平衡，之后匀速下落（斯托克斯定律）。',
    '由 v_f 反求半径：mg = 6πηr·v_f 与 m = (4/3)πr³(ρ油−ρ空) 联立 → v_f = 2(ρ油−ρ空)g r²/(9η) → r = √[9ηv_f/(2(ρ油−ρ空)g)]；v_f 越大油滴越大。',
    '单位统一：l = 1.00 mm = 1.00×10⁻³ m，t_f 用秒，v_f 单位 m/s（再换成 μm/s 更直观：59.7 μm/s = 5.97×10⁻⁵ m/s）；η 单位 Pa·s。',
    '误差来源提醒：真实实验要计浮力（用 ρ油 − ρ空）、空气黏度随温度变化、油滴蒸发使质量变小、布朗运动抖动；对 1 μm 油滴还需坎宁安滑移修正 —— 本模型为理想化教学模型，均未计。',
  ],
  [
    '柱高为何这样：q = mgd/U_bal —— 半径越大（m 越大）q 越大，且 U_bal 还取决于带电量 n；本示意的 6 颗油滴按模型反推半径（u₁ = 480、540、600、450、360、400 V）后电荷恰为 2e、3e、4e、5e、1e、2e。',
    '注意 q 与 U_bal 的关系：q = mgd/U_bal，只有 m、d 已知时才能由 U_bal 算 q；m 是上一步由断电下落 v_f 测出的，不能用理论半径替代。',
    '真实实验中每颗油滴的平衡电压可能从几伏到几百伏，带电量 n·e（n 通常 1–10）；要选带电量尽量少、半径均匀的油滴，多次测量使各次 e_i 接近后取平均。',
    '易错：① q 是油滴带电量的绝对值，油滴带负电；② 不是“测了 6 次 e”，而是“测了 6 颗油滴的 q，再分别除以其整数 n_i 得 e_i”。',
  ],
  [
    '为什么 e_i 都一样：e 是自然界电荷的“最小单元”，任何油滴带的电荷 q = ne（n 为整数），所以 q/n 都回到同一个 e —— 这正是“电荷量子化”的实验证据（密立根实验的第二个重大发现）。',
    '真实数据与示意：真实每颗油滴算出的 e_i 会在 1.58–1.62×10⁻¹⁹ C 间有约 1% 的离散（主要来自 U_bal 判读 ±1 V 和计时误差），所以要多颗油滴求平均并做误差分析；本台示意取理想值，单颗在 ±1 V 内偏差 ≤ 1.2%。',
    '与现代值对比：e = 1.602176634×10⁻¹⁹ C（2019 年 SI 定义后的精确值），密立根 1913 年值 1.592×10⁻¹⁹ C 偏差约 0.6%，主要来自当时空气黏度 η 取值的系统误差。',
    '易错：① e_i = q_i/n_i 不是 q_i·n_i；② e 的单位是库仑 C，不是“元电荷的能量”；③ 电荷量子化的表述是“电荷量只能是 e 的整数倍”，不是“带电体只有正、负两种”。',
  ],
]

const CONCLUSION = [
  '调节平行极板电压使油滴静止（平衡）：qE = mg，即 qU/d = mg → q = mgd/U（本演示油滴 A：U = 240.0 V，E = 4.80×10⁴ V/m，mg = qE = 1.54×10⁻¹⁴ N）。',
  '断开电场后油滴匀速下落，mg = 6πηr·v_f；由 v_f = l/t = 59.7 μm/s 反求半径 r = √[9ηv_f/(2(ρ油−ρ空)g)] = 0.747 μm、质量 m = (4/3)πr³(ρ油−ρ空) = 1.57×10⁻¹⁵ kg。',
  '测 6 颗油滴的电荷 q 总是 e = 1.60×10⁻¹⁹ C 的整数倍：q = n·e（n = 1, 2, 3, 4, 5 …），由 e_i = q_i/n_i 平均得 e ≈ 1.602×10⁻¹⁹ C。',
  '电荷是量子化的：任何带电体的电荷量都是元电荷 e 的整数倍（密立根 1913 年，获 1923 年诺贝尔物理学奖）。',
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
    st.sprayP = clamp01(tt / T_SPRAY)
    st.uFrac = clamp01((tt - T_VON) / T_VDUR)
    st.uVis = A_UBAL * st.uFrac
    const decelP = clamp01((tt - T_VON) / (T_BAL - T_VON))
    const fallP = clamp01((tt - 0.6) / (T_VON - 0.6))
    st.dropY = tt < 0.6 ? -40 : tt < T_VON ? -40 + 28 * fallP : -12 + 34 * (1 - (1 - decelP) * (1 - decelP))
    st.balanced = tt >= T_BAL
  } else if (step === 1) {
    st.fallP = clamp01((tt - T_FALL0) / T_FALL_DUR)
    st.tSim = st.fallP * DA.tFall
    const tEnd = T_FALL0 + T_FALL_DUR
    st.showV = tt >= tEnd
    st.showR = tt >= tEnd + 0.35
    st.showM = tt >= tEnd + 0.7
  } else if (step === 2) {
    st.nShown = PT_TIMES2.filter(t0 => tt >= t0).length
    st.rowsShown = PT_TIMES2.filter(t0 => tt >= t0 + 0.35).length
    st.showConcl = tt >= 5.7
  } else {
    st.nShown = PT_TIMES3.filter(t0 => tt >= t0).length
    st.showMean = tt >= 5.0
    st.showConcl = tt >= 5.35
  }
  return st
}

function summaryText(step, st) {
  if (step === 0) {
    if (!st.running && !st.done && st.time === 0) return '带电油滴在平行极板间下落，怎样让它静止？加电压 U 产生电场 E = U/d —— 点「▶ 演示」'
    if (st.running) {
      if (st.uFrac <= 0) return '喷雾器喷入带电油滴（带负电 −q），此时 U = 0，油滴只受重力 mg 向下加速下落……'
      if (!st.balanced) return `电压升到 U = ${st.uVis.toFixed(1)} V：出现向下的电场 E = U/d，负油滴受向上电场力 qE = qU/d，油滴减速下落……`
      return '调好了！U = 240.0 V 时 qE = mg（两箭头等长），油滴静止 —— 平衡条件 mg = qE = qU/d → q = mgd/U'
    }
    return '结论：调节电压使油滴静止 → mg = qE = qU/d，所以 q = mgd/U（U = 240.0 V，E = 4.80×10⁴ V/m，mg = 1.54×10⁻¹⁴ N）'
  }
  if (step === 1) {
    if (!st.running && !st.done && st.time === 0) return '断开电场后油滴匀速下落：测下落 1.00 mm 的时间 t，求 v_f → 半径 r → 质量 m —— 点「▶ 演示」'
    if (st.running) return `断电 U = 0：油滴匀速下落（mg = 6πηr·v_f），已落 ${(st.fallP * 1.00).toFixed(2)} mm，实验计时 t = ${st.tSim.toFixed(2)} s……`
    return '结论：v_f = l/t = 59.7 μm/s → r = √[9ηv_f/(2(ρ油−ρ空)g)] = 0.747 μm → m = 1.57×10⁻¹⁵ kg'
  }
  if (step === 2) {
    if (!st.running && !st.done && st.time === 0) return '6 颗油滴的电荷 q = mgd/U_bal 会是多少？它们之间有没有共同点？点「▶ 演示」'
    if (st.running) return `逐颗算出电荷 q（已测 ${st.nShown}/6 颗）：q 各不相同，但 q/e = ${ALL.slice(0, st.nShown).map(d => (d.charge / E_CHARGE).toFixed(2)).join('、') || '…'}`
    return '结论：6 颗油滴的 q 都是 e 的整数倍 q = n·e（q/e = 2、3、4、5、1、2 全为整数），最小电荷单元 e ≈ 1.6×10⁻¹⁹ C'
  }
  if (!st.running && !st.done && st.time === 0) return '每颗油滴的 e_i = q_i/n_i 都一样吗？点「▶ 演示」求 6 颗油滴的平均元电荷'
  if (st.running) return `逐颗求 e_i = q_i/n_i（已取 ${st.nShown}/6 个点）：都落在理论虚线 e = 1.6022×10⁻¹⁹ C 上${st.showMean ? ' → 平均 ē = 1.602×10⁻¹⁹ C' : ''}`
  return '结论：e = q/n = 1.602×10⁻¹⁹ C，任何电荷都是它的整数倍 q = n·e —— 电荷是量子化的（密立根 1913）'
}

/* ============================================================
 * 墨线工具
 * ============================================================ */
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}
function lbl(ctx, text, x, y, { color = INK, fs = 11, weight = 700, align = 'left', font = FONT, alpha = 1 } = {}) {
  ctx.save()
  ctx.globalAlpha = alpha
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
function fitFs(ctx, s, maxW, fs, weight = 700) {
  ctx.save()
  ctx.font = `${weight} ${fs}px ${FONT}`
  const w = ctx.measureText(s).width
  ctx.restore()
  return w > maxW ? Math.max(6.0, (fs * maxW) / w) : fs
}
function chipTxt(ctx, text, x, y, { fs = 7.2, color = INK, bg = 'rgba(255,255,255,0.94)', stroke = null, weight = 800, padX = 6, alpha = 1, align = 'center', font = FONT } = {}) {
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.font = `${weight} ${fs}px ${font}`
  const w = ctx.measureText(text).width + padX * 2
  const x0 = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x
  rr(ctx, x0, y - fs * 0.78, w, fs * 1.62, fs * 0.8)
  ctx.fillStyle = bg
  ctx.fill()
  if (stroke) {
    ctx.strokeStyle = stroke
    ctx.lineWidth = 1
    ctx.stroke()
  }
  ctx.fillStyle = color
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, x0 + w / 2, y + 0.4)
  ctx.restore()
  return w
}
function arrowLine(ctx, x0, y0, x1, y1, { color = INK, lw = 1.1, head = 3.6, both = false } = {}) {
  ctx.save()
  ctx.strokeStyle = color
  ctx.lineWidth = lw
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(x0, y0)
  ctx.lineTo(x1, y1)
  ctx.stroke()
  const a = Math.atan2(y1 - y0, x1 - x0)
  const ends = both ? [[x0, y0, 1], [x1, y1, -1]] : [[x1, y1, -1]]
  for (const [x, y, sign] of ends) {
    ctx.beginPath()
    ctx.moveTo(x + Math.cos(a + 0.45) * head * sign, y + Math.sin(a + 0.45) * head * sign)
    ctx.lineTo(x, y)
    ctx.lineTo(x + Math.cos(a - 0.45) * head * sign, y + Math.sin(a - 0.45) * head * sign)
    ctx.stroke()
  }
  ctx.restore()
}
function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`
}
function glowDot(ctx, x, y, r, color, a = 1) {
  ctx.save()
  ctx.globalAlpha = a
  const g = ctx.createRadialGradient(x, y, 0, x, y, r * 2.6)
  g.addColorStop(0, hexA(color, 0.55))
  g.addColorStop(1, hexA(color, 0))
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(x, y, r * 2.6, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}
function hDivider(ctx, x0, x1, y) {
  ctx.save()
  ctx.strokeStyle = '#E3EAF2'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(x0, y)
  ctx.lineTo(x1, y)
  ctx.stroke()
  ctx.restore()
}
function lblBg(ctx, text, x, y, color, align = 'left', fs = 9.8) {
  ctx.save()
  ctx.font = `800 ${fs}px ${FONT}`
  const w = ctx.measureText(text).width + 8
  const x0 = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x
  rr(ctx, x0, y - 8, w, 16, 5)
  ctx.fillStyle = 'rgba(248,250,252,0.9)'
  ctx.fill()
  ctx.fillStyle = color
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, x0 + w / 2, y + 0.5)
  ctx.restore()
}

/* ============================================================
 * 步骤①：调节电压使油滴平衡（平行极板侧视图）
 * ============================================================ */
function drawStep0(ctx, st) {
  card(ctx, -300, -136, 362, 286)
  lbl(ctx, '平行极板 · 油滴平衡（侧视示意）', -288, -124, { color: C_BLUE, fs: 11, weight: 800 })
  chipTxt(ctx, `U = ${st.uVis.toFixed(1)} V`, 52, -104, { align: 'right', fs: 10.4, color: '#C62828', bg: '#FFEBEE', stroke: '#EF9A9A', font: MONO })

  /* 匀强电场线（向下） */
  const uf = st.uFrac
  if (uf > 0.01) {
    ctx.save()
    ctx.strokeStyle = hexA('#1565C0', 0.10 + 0.36 * uf)
    ctx.fillStyle = hexA('#1565C0', 0.16 + 0.40 * uf)
    ctx.lineWidth = 1.0
    for (let x = -262; x <= -30; x += 29) {
      if (Math.abs(x + 140) < 11) continue
      ctx.beginPath()
      ctx.moveTo(x, -74)
      ctx.lineTo(x, 74)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(x, 24)
      ctx.lineTo(x - 3, 17)
      ctx.lineTo(x + 3, 17)
      ctx.closePath()
      ctx.fill()
    }
    ctx.restore()
  }

  /* 极板 */
  const plate = (y, col) => {
    const g = ctx.createLinearGradient(0, y, 0, y + 10)
    g.addColorStop(0, '#CFD8DC')
    g.addColorStop(1, '#78909C')
    rr(ctx, -274, y, 256, 10, 3)
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = '#37474F'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.fillStyle = col
    ctx.fillRect(-268, y + (y < 0 ? 1.2 : 6.8), 244, 2)
  }
  plate(-88, '#E53935')
  plate(78, '#1E88E5')
  lbl(ctx, '上极板 +', -270, -100, { color: '#C62828', fs: 9.4, weight: 800 })
  lbl(ctx, '下极板 −', -270, 99, { color: '#1565C0', fs: 9.4, weight: 800 })
  chipTxt(ctx, 'E = U/d 匀强电场（向下）', -262, -71, { align: 'left', fs: 8.4, color: '#1565C0', bg: '#E3F2FD', stroke: '#90CAF9' })

  /* 极板间距 d 标注 */
  arrowLine(ctx, 16, -83, 16, 83, { color: '#78909C', lw: 1.2, head: 4.5, both: true })
  ctx.strokeStyle = '#78909C'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.moveTo(10, -83)
  ctx.lineTo(22, -83)
  ctx.moveTo(10, 83)
  ctx.lineTo(22, 83)
  ctx.stroke()
  ctx.save()
  ctx.translate(38, 0)
  ctx.rotate(-Math.PI / 2)
  ctx.font = `800 9.6px ${MONO}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#607D8B'
  ctx.fillText(`d = ${D_MM} mm`, 0, 0)
  ctx.restore()

  /* 喷雾嘴 + 喷油雾团 */
  rr(ctx, -298, -48, 20, 12, 3)
  ctx.fillStyle = '#90A4AE'
  ctx.fill()
  ctx.strokeStyle = '#455A64'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(-278, -47)
  ctx.lineTo(-270, -44)
  ctx.lineTo(-270, -40)
  ctx.lineTo(-278, -37)
  ctx.closePath()
  ctx.fillStyle = '#B0BEC5'
  ctx.fill()
  ctx.stroke()
  lbl(ctx, '喷雾器', -296, -59, { fs: 8.4, color: '#607D8B', weight: 700 })
  if (st.time < 1.5 && st.sprayP > 0) {
    const sp = clamp01(st.time / 0.95)
    const fade = Math.sin(Math.PI * Math.min(1, sp * 1.08))
    if (fade > 0) {
      ctx.save()
      for (let i = 0; i < 14; i++) {
        const u = (((i * 0.6180339) % 1) + sp * 1.25) % 1
        const px = -270 + u * 126
        if (px > -146) continue
        const py = -42 + (i % 2 ? 1 : -1) * ((i * 0.37) % 1) * (2 + u * 15)
        ctx.globalAlpha = (1 - u) * fade * 0.9
        ctx.beginPath()
        ctx.arc(px, py, 1.5 + (i % 3) * 0.5, 0, Math.PI * 2)
        ctx.fillStyle = '#F9A825'
        ctx.fill()
      }
      ctx.restore()
    }
  }

  /* 油滴 A + 受力箭头 */
  const dx = -140
  const dy = st.dropY
  if (st.time >= 0.6) {
    if (st.balanced) {
      const pr = 0.5 + 0.5 * Math.sin(st.time * 5)
      ctx.save()
      ctx.setLineDash([4, 3])
      ctx.lineDashOffset = -st.time * 14
      ctx.strokeStyle = hexA('#2E7D32', 0.5 + 0.3 * pr)
      ctx.lineWidth = 1.4
      ctx.beginPath()
      ctx.arc(dx, dy, 15 + pr * 2, 0, Math.PI * 2)
      ctx.stroke()
      ctx.restore()
    }
    glowDot(ctx, dx, dy, 9, '#F9A825', 0.6)
    const dg = ctx.createRadialGradient(dx - 2, dy - 2, 0.6, dx, dy, 8)
    dg.addColorStop(0, '#FFF3C4')
    dg.addColorStop(0.55, '#FFC94D')
    dg.addColorStop(1, '#D98A12')
    ctx.beginPath()
    ctx.arc(dx, dy, 7.4, 0, Math.PI * 2)
    ctx.fillStyle = dg
    ctx.fill()
    ctx.strokeStyle = st.balanced ? '#2E7D32' : 'rgba(90,50,6,0.9)'
    ctx.lineWidth = st.balanced ? 1.6 : 1.1
    ctx.stroke()
    lbl(ctx, '−', dx, dy + 0.6, { color: '#5D3A00', fs: 12, weight: 900, align: 'center' })
    lblBg(ctx, '油滴 A', dx - 19, dy - 14, '#8D6E63', 'right', 9.2)

    const Lg = 22
    arrowLine(ctx, dx, dy + 11, dx, dy + 11 + Lg, { color: '#C62828', lw: 2.6, head: 6.5 })
    lblBg(ctx, 'mg', dx + 7, dy + 11 + Lg - 6, '#C62828', 'left', 9.6)
    const Le = Lg * uf
    if (Le > 1.5) {
      arrowLine(ctx, dx, dy - 11, dx, dy - 11 - Le, { color: '#1565C0', lw: 2.6, head: 6.5 })
      lblBg(ctx, 'qE = qU/d', dx - 7, dy - 11 - Le - 9, '#1565C0', 'right', 9.6)
    }
    if (st.balanced) {
      chipTxt(ctx, 'mg = qE ✓ 静止', dx, dy - 56, { fs: 10.2, color: '#2E7D32', bg: '#E8F5E9', stroke: '#A5D6A7', weight: 800 })
    }
  }

  lbl(ctx, 'F合 = qE − mg = 0  →  q = mgd / U', -288, 136, { color: '#455A64', fs: 10.2, weight: 700 })
}

function drawStep0Side(ctx, st) {
  card(ctx, 72, -136, 226, 286)
  lbl(ctx, '平衡条件', 84, -124, { color: C_BLUE, fs: 11.4, weight: 800 })
  lbl(ctx, 'mg = qE = qU/d', 84, -100, { fs: 16.5, weight: 800, color: INK })
  lbl(ctx, '→ q = mgd / U', 84, -75, { fs: 13.5, weight: 800, color: C_ORANGE })
  hDivider(ctx, 84, 294, -61)
  const E = electricField(st.uVis)
  const Fq = (A_QF * st.uVis) / D_PLATE
  const rows = [
    ['平衡电压 U', `${st.uVis.toFixed(1)} V`, '#C62828'],
    ['极板间距 d', `${D_MM} mm`, '#37474F'],
    ['电场 E = U/d', `${sci(E)} V/m`, '#1565C0'],
    ['油滴 A 重力 mg', `${(A_MG * 1e14).toFixed(2)}×10⁻¹⁴ N`, '#C62828'],
    ['电场力 qE', `${(Fq * 1e14).toFixed(2)}×10⁻¹⁴ N${st.balanced ? ' ✓' : ''}`, st.balanced ? '#2E7D32' : '#1565C0'],
  ]
  rows.forEach(([k, v, col], i) => {
    const y = -44 + i * 22
    lbl(ctx, k, 84, y, { fs: 9.6, color: '#78909C', weight: 600 })
    lbl(ctx, v, 294, y, { fs: 10.6, color: col, weight: 800, align: 'right', font: MONO })
    if (i < rows.length - 1) hDivider(ctx, 84, 294, y + 11)
  })
  const note1 = '油滴带负电（−q）；上极板为正、下极板为负，'
  const note2 = '电场方向向下，负油滴受向上的电场力 qE。'
  lbl(ctx, note1, 84, 74, { fs: fitFs(ctx, note1, 210, 8.8, 600), color: '#78909C', weight: 600 })
  lbl(ctx, note2, 84, 88, { fs: fitFs(ctx, note2, 210, 8.8, 600), color: '#78909C', weight: 600 })
  rr(ctx, 84, 104, 202, 36, 7)
  ctx.fillStyle = '#FFF8E1'
  ctx.fill()
  ctx.strokeStyle = '#FFE082'
  ctx.lineWidth = 1.1
  ctx.stroke()
  const tip1 = '已知 U、d，只要再测出油滴质量 m，'
  const tip2 = '就能求电荷 q（下一步：断电测下落）。'
  const tfs = Math.min(fitFs(ctx, tip1, 186, 8.9, 700), fitFs(ctx, tip2, 186, 8.9, 700))
  lbl(ctx, tip1, 92, 115, { fs: tfs, color: '#8D6E63', weight: 700 })
  lbl(ctx, tip2, 92, 130, { fs: tfs, color: '#8D6E63', weight: 700 })
}

/* ============================================================
 * 步骤②：显微镜视场 · 油滴匀速下落
 * ============================================================ */
function drawStep1(ctx, st) {
  card(ctx, -300, -136, 362, 286)
  lbl(ctx, '显微镜视场 · 油滴匀速下落（放大）', -288, -124, { color: C_PURPLE, fs: 11, weight: 800 })

  const cx = -160
  const cy = 4
  const r = 92
  const yA = cy - 44
  const yB = cy + 30 // A→B = 74 px ↔ l = 1.00 mm

  ctx.beginPath()
  ctx.arc(cx, cy, r + 5, 0, Math.PI * 2)
  ctx.fillStyle = '#263238'
  ctx.fill()
  ctx.beginPath()
  ctx.arc(cx, cy, r + 3, 0, Math.PI * 2)
  ctx.strokeStyle = '#607D8B'
  ctx.lineWidth = 4
  ctx.stroke()

  ctx.save()
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.clip()
  const bg = ctx.createRadialGradient(cx, cy, 6, cx, cy, r)
  bg.addColorStop(0, '#243430')
  bg.addColorStop(0.6, '#152320')
  bg.addColorStop(1, '#0B1414')
  ctx.fillStyle = bg
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2)
  /* 目镜十字丝 */
  ctx.strokeStyle = 'rgba(180,220,235,0.12)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(cx - r, cy)
  ctx.lineTo(cx + r, cy)
  ctx.moveTo(cx, cy - r)
  ctx.lineTo(cx, cy + r)
  ctx.stroke()
  /* 左侧目镜标尺：0.1 mm 一小格（7.4 px），0.5 mm 一大格 */
  const rx = cx - 78
  for (let i = -2; i <= 12; i++) {
    const py = yA + i * 7.4
    if (Math.abs(py - cy) > r * 0.92) continue
    const major = i % 5 === 0
    ctx.strokeStyle = `rgba(160,205,225,${major ? 0.55 : 0.28})`
    ctx.lineWidth = major ? 1.0 : 0.7
    ctx.beginPath()
    ctx.moveTo(rx, py)
    ctx.lineTo(rx + (major ? 7 : 3.6), py)
    ctx.stroke()
  }
  /* 刻度线 A / B */
  ctx.save()
  ctx.setLineDash([4.5, 3.5])
  ctx.lineWidth = 1.3
  ctx.strokeStyle = 'rgba(255,183,77,0.85)'
  ctx.beginPath()
  ctx.moveTo(cx - r * 0.93, yA)
  ctx.lineTo(cx + r * 0.93, yA)
  ctx.moveTo(cx - r * 0.93, yB)
  ctx.lineTo(cx + r * 0.93, yB)
  ctx.stroke()
  ctx.restore()
  lbl(ctx, 'A', cx - 60, yA - 8.5, { fs: 10, color: '#FFB74D', weight: 800, align: 'left' })
  lbl(ctx, 'B', cx - 60, yB + 8.5, { fs: 10, color: '#FFB74D', weight: 800, align: 'left' })
  /* 右侧括号标 l = 1.00 mm */
  const bx = cx + 66
  ctx.strokeStyle = 'rgba(255,183,77,0.85)'
  ctx.lineWidth = 1.0
  ctx.beginPath()
  ctx.moveTo(bx, yA)
  ctx.lineTo(bx, yB)
  ctx.moveTo(bx - 4, yA)
  ctx.lineTo(bx + 4, yA)
  ctx.moveTo(bx - 4, yB)
  ctx.lineTo(bx + 4, yB)
  ctx.stroke()
  lbl(ctx, 'l = 1.00 mm', cx + 20, yA - 12, { fs: 9.2, color: '#FFD180', weight: 800, align: 'center' })

  /* 油滴 + 轨迹 */
  const xd = cx - 10
  const dy = yA + 74 * st.fallP
  if (st.fallP > 0) {
    for (let i = 1; i <= 16; i++) {
      const yy = yA + (dy - yA) * (i / 16)
      ctx.beginPath()
      ctx.arc(xd, yy, 1.0 + 1.5 * (i / 16), 0, Math.PI * 2)
      ctx.fillStyle = `rgba(255,213,79,${0.08 + 0.34 * (i / 16)})`
      ctx.fill()
    }
  }
  glowDot(ctx, xd, dy, 4.4, '#FFC107', 0.85)
  ctx.beginPath()
  ctx.arc(xd, dy, 3.6, 0, Math.PI * 2)
  ctx.fillStyle = '#FFF6D0'
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,160,40,0.9)'
  ctx.lineWidth = 1
  ctx.stroke()
  lbl(ctx, '油滴 A', xd - 13, dy - 11, { fs: 8.8, color: '#FFE0B2', weight: 800, align: 'right' })
  ctx.restore()

  /* 视场右侧：断电提示 / 秒表 / 匀速受力 */
  if (st.time >= T_FALL0) chipTxt(ctx, '断电 U = 0', -60, -82, { align: 'left', fs: 9.4, color: '#C62828', bg: '#FFEBEE', stroke: '#EF9A9A' })
  else chipTxt(ctx, '平衡：U = 240.0 V', -60, -82, { align: 'left', fs: 9.0, color: '#2E7D32', bg: '#E8F5E9', stroke: '#A5D6A7' })
  lbl(ctx, `t = ${st.tSim.toFixed(2)} s`, -60, -48, { fs: 16.5, color: C_ORANGE, weight: 800, font: MONO })
  lbl(ctx, 'v_f = l / t_f', -60, -24, { fs: 10.6, color: '#455A64', weight: 700 })
  if (st.showV) lbl(ctx, `= ${(DA.vf * 1e6).toFixed(1)} μm/s`, -60, -5, { fs: 12.4, color: '#2E7D32', weight: 800 })
  /* 匀速受力小图 */
  if (st.time >= T_FALL0) {
    const xf = -12
    const yf = 40
    glowDot(ctx, xf, yf, 4, '#FFC107', 0.7)
    ctx.beginPath()
    ctx.arc(xf, yf, 4.2, 0, Math.PI * 2)
    ctx.fillStyle = '#FFD54F'
    ctx.fill()
    ctx.strokeStyle = 'rgba(90,50,6,0.9)'
    ctx.lineWidth = 0.9
    ctx.stroke()
    arrowLine(ctx, xf, yf + 6, xf, yf + 26, { color: '#C62828', lw: 2.2, head: 5.5 })
    lbl(ctx, 'mg', xf + 6, yf + 22, { fs: 9.2, color: '#C62828', weight: 800 })
    arrowLine(ctx, xf, yf - 6, xf, yf - 26, { color: '#00838F', lw: 2.2, head: 5.5 })
    lbl(ctx, '6πηr·v_f', xf + 6, yf - 22, { fs: 9.0, color: '#00838F', weight: 800 })
  }
  const ft = '匀速：mg = 6πηr·v_f'
  lbl(ctx, ft, -62, 72, { fs: fitFs(ctx, ft, 116, 9.4, 800), color: '#455A64', weight: 800 })

  const foot = st.showV ? `t_f = ${DA.tFall.toFixed(2)} s → v_f = l/t = ${(DA.vf * 1e6).toFixed(1)} μm/s` : '从刻度线 A 落到 B 计时（示意加速 ×8）'
  lbl(ctx, foot, -288, 136, { fs: 10, color: '#455A64', weight: 700 })
}

function drawStep1Side(ctx, st) {
  card(ctx, 72, -136, 226, 286)
  lbl(ctx, '由 v_f 求半径 r 和质量 m', 84, -124, { color: C_PURPLE, fs: 11, weight: 800 })

  lbl(ctx, '① 断电匀速下落：v_f = l / t_f', 84, -102, { fs: fitFs(ctx, '① 断电匀速下落：v_f = l / t_f', 208, 10, 800), color: '#455A64', weight: 800 })
  lbl(ctx, `= ${sci(L_FALL)} m / ${DA.tFall.toFixed(2)} s`, 92, -84, { fs: 10.2, color: st.showV ? '#37474F' : '#B0BEC5', weight: 700, font: MONO })
  lbl(ctx, `= ${(DA.vf * 1e6).toFixed(1)} μm/s`, 92, -66, { fs: 12.6, color: st.showV ? C_ORANGE : '#B0BEC5', weight: 800 })
  hDivider(ctx, 84, 294, -46)

  lbl(ctx, '② r = √[9η·v_f / (2(ρ油−ρ空)g)]', 84, -33, { fs: fitFs(ctx, '② r = √[9η·v_f / (2(ρ油−ρ空)g)]', 208, 10, 800), color: '#455A64', weight: 800 })
  lbl(ctx, `= ${(DA.r * 1e6).toFixed(3)} μm`, 92, -15, { fs: 11.8, color: st.showR ? C_PURPLE : '#B0BEC5', weight: 800 })
  hDivider(ctx, 84, 294, 5)

  lbl(ctx, '③ m = (4/3)πr³(ρ油−ρ空)', 84, 18, { fs: fitFs(ctx, '③ m = (4/3)πr³(ρ油−ρ空)', 208, 10, 800), color: '#455A64', weight: 800 })
  lbl(ctx, `= ${(DA.m * 1e15).toFixed(2)}×10⁻¹⁵ kg`, 92, 34, { fs: 11.2, color: st.showM ? C_TEAL : '#B0BEC5', weight: 800 })

  rr(ctx, 84, 48, 202, 42, 6)
  ctx.fillStyle = '#F8FAFC'
  ctx.fill()
  ctx.strokeStyle = '#E3EAF2'
  ctx.lineWidth = 1
  ctx.stroke()
  lbl(ctx, 'η = 1.83×10⁻⁵ Pa·s', 92, 58, { fs: 8.6, color: '#546E7A', weight: 600 })
  lbl(ctx, 'ρ油 = 900 kg/m³，ρ空 = 1.20 kg/m³', 92, 70, { fs: 8.6, color: '#546E7A', weight: 600 })
  lbl(ctx, 'g = 9.80 m/s²，l = 1.00 mm', 92, 82, { fs: 8.6, color: '#546E7A', weight: 600 })

  rr(ctx, 84, 98, 202, 40, 7)
  ctx.fillStyle = '#FFF8E1'
  ctx.fill()
  ctx.strokeStyle = '#FFE082'
  ctx.lineWidth = 1.1
  ctx.stroke()
  lbl(ctx, '匀速条件：mg = 6πηr·v_f', 92, 111, { fs: 9.8, color: '#8D6E63', weight: 800 })
  lbl(ctx, '重力与空气黏滞阻力等大反向', 92, 126, { fs: 8.4, color: '#8D6E63', weight: 600 })
}

/* ============================================================
 * 步骤③：6 颗油滴的电荷 q = mgd/U_bal（柱状图 + 速查表）
 * ============================================================ */
function drawStep2(ctx, st) {
  card(ctx, -300, -136, 362, 286)
  lbl(ctx, '6 颗油滴的电荷 q（e 的整数倍）', -288, -124, { color: C_TEAL, fs: 11, weight: 800 })
  const sub = '柱高 q = mgd/U_bal（m 由断电下落测得）· 橙色虚线为 e 的整数倍'
  lbl(ctx, sub, -288, -104, { fs: fitFs(ctx, sub, 342, 8.8, 600), color: '#78909C', weight: 600 })

  const x0 = -272
  const x1 = 26
  const yb = 96
  const unit = 15.4 // px per 10⁻¹⁹ C
  /* 坐标轴 */
  ctx.strokeStyle = '#607D8B'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.moveTo(x0, yb)
  ctx.lineTo(x1, yb)
  ctx.moveTo(x0, yb)
  ctx.lineTo(x0, -46)
  ctx.stroke()
  lbl(ctx, 'q / 10⁻¹⁹ C', x0 + 2, -52, { fs: 8.4, color: '#546E7A', weight: 700 })
  for (const v of [0, 2, 4, 6, 8]) {
    const py = yb - v * unit
    ctx.strokeStyle = 'rgba(144,164,174,0.32)'
    ctx.lineWidth = 0.9
    ctx.beginPath()
    ctx.moveTo(x0, py)
    ctx.lineTo(x1, py)
    ctx.stroke()
    lbl(ctx, String(v), x0 - 5, py, { fs: 8.4, color: '#78909C', align: 'right', weight: 700, font: MONO })
  }
  /* e 的整数倍参考虚线 */
  ctx.save()
  ctx.setLineDash([5, 4])
  ctx.strokeStyle = 'rgba(230,81,0,0.55)'
  ctx.lineWidth = 1.1
  for (let k = 1; k <= 5; k++) {
    const py = yb - E_CHARGE * 1e19 * k * unit
    ctx.beginPath()
    ctx.moveTo(x0 + 22, py)
    ctx.lineTo(x1 - 2, py)
    ctx.stroke()
    lbl(ctx, `${k}e`, x1 + 3, py, { fs: 8.0, color: '#E65100', weight: 800 })
  }
  ctx.restore()

  /* 6 根柱子 */
  const slot = (x1 + 26 - x0) / 6
  ALL.forEach((d, i) => {
    const cx = x0 + slot * (i + 0.5)
    const grow = clamp01((st.time - PT_TIMES2[i]) / 0.5)
    const q = d.charge * 1e19
    const fullH = q * unit
    const h = fullH * (1 - (1 - grow) * (1 - grow))
    if (grow > 0.01) {
      const g = ctx.createLinearGradient(0, yb - h, 0, yb)
      g.addColorStop(0, '#26C6DA')
      g.addColorStop(1, '#00838F')
      rr(ctx, cx - 13.5, yb - h, 27, h, 4)
      ctx.fillStyle = g
      ctx.fill()
      ctx.strokeStyle = '#006064'
      ctx.lineWidth = 1
      ctx.stroke()
    }
    if (grow >= 1) {
      lbl(ctx, q.toFixed(2), cx, yb - fullH - 9, { fs: 8.8, color: '#006064', weight: 800, align: 'center', font: MONO })
      lbl(ctx, (d.charge / E_CHARGE).toFixed(2), cx, yb + 22, { fs: 7.8, color: '#2E7D32', weight: 800, align: 'center', font: MONO })
    }
    lbl(ctx, d.key, cx, yb + 10, { fs: 9.8, color: '#455A64', weight: 800, align: 'center' })
  })

  if (st.showConcl) {
    rr(ctx, -274, 126, 322, 21, 6)
    ctx.fillStyle = '#FFF3E0'
    ctx.fill()
    ctx.strokeStyle = '#FFB74D'
    ctx.lineWidth = 1.1
    ctx.stroke()
    const tt = 'q/e = 2.00 3.00 4.00 5.00 1.00 2.00 —— 全是整数！'
    lbl(ctx, tt, -113, 136.8, { fs: fitFs(ctx, tt, 308, 9.4, 800), color: '#E65100', weight: 800, align: 'center' })
  } else {
    lbl(ctx, '柱子下方绿色数字为 q/e —— 看它们有什么共同点？', -288, 136, { fs: fitFs(ctx, '柱子下方绿色数字为 q/e —— 看它们有什么共同点？', 340, 9.2, 600), color: '#90A4AE', weight: 600 })
  }
}

function drawStep2Side(ctx, st) {
  card(ctx, 72, -136, 226, 286)
  lbl(ctx, '逐颗油滴求 q = mgd/U_bal', 84, -124, { color: C_ORANGE, fs: fitFs(ctx, '逐颗油滴求 q = mgd/U_bal', 206, 11, 800), weight: 800 })
  const cols = [96, 152, 206, 264]
  const head = ['油滴', 'U_bal/V', 'q/10⁻¹⁹C', 'q/e']
  head.forEach((h, i) => lbl(ctx, h, cols[i], -102, { fs: i === 2 ? 7.2 : 8.4, color: '#90A4AE', weight: 700, align: 'center' }))
  hDivider(ctx, 84, 290, -93)
  ALL.forEach((d, i) => {
    const y = -82 + i * 18
    if (st.time >= PT_TIMES2[i] + 0.35) {
      if (i % 2 === 0) {
        rr(ctx, 84, y - 8, 206, 16, 4)
        ctx.fillStyle = 'rgba(0,131,143,0.06)'
        ctx.fill()
      }
      lbl(ctx, d.key, cols[0], y, { fs: 10, color: '#455A64', weight: 800, align: 'center' })
      lbl(ctx, fmtU(d.uBal), cols[1], y, { fs: 9.8, color: '#37474F', weight: 700, align: 'center', font: MONO })
      lbl(ctx, (d.charge * 1e19).toFixed(2), cols[2], y, { fs: 9.8, color: '#006064', weight: 700, align: 'center', font: MONO })
      lbl(ctx, (d.charge / E_CHARGE).toFixed(2), cols[3], y, { fs: 9.8, color: '#2E7D32', weight: 800, align: 'center', font: MONO })
    } else {
      lbl(ctx, '·', cols[0], y, { fs: 10, color: '#CFD8DC', align: 'center' })
    }
  })
  rr(ctx, 84, 26, 202, 58, 8)
  ctx.fillStyle = '#FFF3E0'
  ctx.fill()
  ctx.strokeStyle = '#FFB74D'
  ctx.lineWidth = 1.2
  ctx.stroke()
  lbl(ctx, 'q = n·e（n = 1, 2, 3, 4, 5…）', 94, 42, { fs: fitFs(ctx, 'q = n·e（n = 1, 2, 3, 4, 5…）', 184, 10.4, 800), color: '#E65100', weight: 800 })
  lbl(ctx, '最小电荷单元', 94, 58, { fs: 8.8, color: '#8D6E63', weight: 600 })
  lbl(ctx, 'e ≈ 1.6×10⁻¹⁹ C', 94, 73, { fs: 13.5, color: '#E65100', weight: 900 })
  rr(ctx, 84, 92, 202, 42, 7)
  ctx.fillStyle = '#F1F8E9'
  ctx.fill()
  ctx.strokeStyle = '#C5E1A5'
  ctx.lineWidth = 1
  ctx.stroke()
  const g1 = '每颗油滴带的电荷量 q 不同，'
  const g2 = '但 q/e 都是整数 → 电荷分“份”！'
  lbl(ctx, g1, 92, 105, { fs: fitFs(ctx, g1, 188, 8.8, 700), color: '#33691E', weight: 700 })
  lbl(ctx, g2, 92, 120, { fs: fitFs(ctx, g2, 188, 8.8, 700), color: '#33691E', weight: 700 })
}

/* ============================================================
 * 步骤④：e_i = q_i / n_i → 平均元电荷 e
 * ============================================================ */
function drawStep3(ctx, st) {
  card(ctx, -300, -136, 362, 286)
  lbl(ctx, '由每颗油滴反推 e_i = q_i / n_i（×10⁻¹⁹ C）', -288, -124, { color: C_RED, fs: 11, weight: 800 })
  const sub = '理想模型：各颗 e_i ≈ 1.602×10⁻¹⁹ C（真实实验每颗有 ≤1% 离散）'
  lbl(ctx, sub, -288, -104, { fs: fitFs(ctx, sub, 342, 8.8, 600), color: '#78909C', weight: 600 })

  const x0 = -266
  const x1 = 30
  const top = -50
  const bot = 90
  const vLo = 1.58
  const vHi = 1.62
  const yOf = v => bot - ((v - vLo) / (vHi - vLo)) * (bot - top)
  const yTheory = yOf(E_CHARGE * 1e19)
  const yMean = yOf(EI_MEAN * 1e19)

  ctx.strokeStyle = '#607D8B'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.moveTo(x0, bot)
  ctx.lineTo(x1, bot)
  ctx.moveTo(x0, bot)
  ctx.lineTo(x0, top)
  ctx.stroke()
  for (const v of [1.58, 1.59, 1.60, 1.61, 1.62]) {
    const py = yOf(v)
    ctx.strokeStyle = 'rgba(144,164,174,0.32)'
    ctx.lineWidth = 0.9
    ctx.beginPath()
    ctx.moveTo(x0, py)
    ctx.lineTo(x1, py)
    ctx.stroke()
    lbl(ctx, v.toFixed(2), x0 - 5, py, { fs: 8.2, color: '#78909C', align: 'right', weight: 700, font: MONO })
  }
  lbl(ctx, 'e_i / 10⁻¹⁹ C', x0 + 2, top - 1, { fs: 8.4, color: '#546E7A', weight: 700 })

  /* 理论值虚线 */
  ctx.save()
  ctx.setLineDash([5, 4])
  ctx.strokeStyle = '#C62828'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(x0, yTheory)
  ctx.lineTo(x1, yTheory)
  ctx.stroke()
  ctx.restore()
  chipTxt(ctx, '理论 e = 1.6022', x1 - 2, bot - 12, { align: 'right', fs: 8.2, color: '#C62828', bg: 'rgba(248,250,252,0.92)', padX: 3.5 })

  /* 平均值绿色带 */
  if (st.showMean) {
    rr(ctx, x0, yMean - 5.5, x1 - x0, 11, 5)
    ctx.fillStyle = 'rgba(46,125,50,0.25)'
    ctx.fill()
    ctx.strokeStyle = '#2E7D32'
    ctx.lineWidth = 2.0
    ctx.beginPath()
    ctx.moveTo(x0, yMean)
    ctx.lineTo(x1, yMean)
    ctx.stroke()
  }

  /* 6 个数据点 */
  const slot = (x1 - x0) / 6
  ALL.forEach((d, i) => {
    const cx = x0 + slot * (i + 0.5)
    const eVal = d.charge / d.n
    const py = yOf(eVal * 1e19)
    ctx.strokeStyle = 'rgba(21,101,192,0.16)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(cx, py)
    ctx.lineTo(cx, bot)
    ctx.stroke()
    if (st.time >= PT_TIMES3[i]) {
      const pop = clamp01((st.time - PT_TIMES3[i]) / 0.25)
      const rr0 = 5.2 * (0.55 + 0.45 * pop)
      ctx.beginPath()
      ctx.arc(cx, py, rr0, 0, Math.PI * 2)
      ctx.fillStyle = '#1565C0'
      ctx.fill()
      ctx.strokeStyle = '#FFFFFF'
      ctx.lineWidth = 1.6
      ctx.stroke()
      if (pop >= 1) lbl(ctx, (eVal * 1e19).toFixed(3), cx, py - 13, { fs: 7.8, color: '#1565C0', weight: 800, align: 'center', font: MONO })
    }
    lbl(ctx, d.key, cx, bot + 11, { fs: 9.6, color: '#455A64', weight: 800, align: 'center' })
  })

  /* 底部结论条 */
  if (st.showMean) {
    rr(ctx, -274, 110, 322, 26, 7)
    ctx.fillStyle = '#E8F5E9'
    ctx.fill()
    ctx.strokeStyle = '#A5D6A7'
    ctx.lineWidth = 1.1
    ctx.stroke()
    const tt = 'ē = 1.602×10⁻¹⁹ C（6 颗平均）· 理论 e = 1.602176634×10⁻¹⁹ C'
    lbl(ctx, tt, -113, 123.4, { fs: fitFs(ctx, tt, 306, 9.2, 800), color: '#2E7D32', weight: 800, align: 'center' })
  } else {
    rr(ctx, -274, 110, 322, 26, 7)
    ctx.fillStyle = '#FFF8E1'
    ctx.fill()
    ctx.strokeStyle = '#FFE082'
    ctx.lineWidth = 1.1
    ctx.stroke()
    const tt = '依次取点：e_i = q_i / n_i（点随演示出现在理论线上）…'
    lbl(ctx, tt, -113, 123.4, { fs: fitFs(ctx, tt, 306, 9.2, 700), color: '#8D6E63', weight: 700, align: 'center' })
  }
}

function drawStep3Side(ctx, st) {
  card(ctx, 72, -136, 226, 286)
  lbl(ctx, '结论：电荷是量子化的', 84, -124, { color: C_PURPLE, fs: 11, weight: 800 })
  const lines = [
    ['① 带电体的电荷量 q 都是', '#455A64', 9.4, 700],
    ['   元电荷 e 的整数倍：', '#455A64', 9.4, 700],
    ['   q = n·e（n = 1, 2, 3…）', C_ORANGE, 10.8, 800],
    ['② 元电荷 e = 1.602×10⁻¹⁹ C', '#455A64', 9.4, 700],
    ['   密立根 1913 年测得 1.592×10⁻¹⁹ C', '#78909C', 8.4, 600],
    ['   现代精确值 1.602176634×10⁻¹⁹ C', '#78909C', 8.4, 600],
    ['③ 经典“电荷连续”观点 ✗', '#C62828', 9.4, 700],
    ['   油滴实验：“分立阶梯”（量子化）✓', '#2E7D32', 9.4, 800],
    ['④ 密立根获 1923 年诺贝尔物理学奖', '#455A64', 9.4, 700],
  ]
  let y = -101
  for (const [tx, col, fs, w] of lines) {
    lbl(ctx, tx, 84, y, { fs: fitFs(ctx, tx, 208, fs, w), color: col, weight: w })
    y += 16.4
  }
  rr(ctx, 84, 54, 202, 44, 6)
  ctx.fillStyle = '#F3E5F5'
  ctx.fill()
  ctx.strokeStyle = '#CE93D8'
  ctx.lineWidth = 1
  ctx.stroke()
  const m1 = '意义：电荷量不能任意连续变化，'
  const m2 = '自然界存在最小电荷单元 ——'
  const m3 = '元电荷 e。'
  lbl(ctx, m1, 92, 65, { fs: fitFs(ctx, m1, 188, 8.8, 600), color: '#6A1B9A', weight: 600 })
  lbl(ctx, m2, 92, 78, { fs: fitFs(ctx, m2, 188, 8.8, 600), color: '#6A1B9A', weight: 600 })
  lbl(ctx, m3, 92, 90, { fs: 8.8, color: '#6A1B9A', weight: 600 })
  rr(ctx, 84, 108, 202, 30, 7)
  ctx.fillStyle = '#FFF3E0'
  ctx.fill()
  ctx.strokeStyle = st.showConcl ? '#FB8C00' : '#FFB74D'
  ctx.lineWidth = st.showConcl ? 2 : 1.2
  ctx.stroke()
  lbl(ctx, '电荷量子化：q = n·e ✓', 185, 123.5, { fs: 12, color: '#E65100', weight: 900, align: 'center' })
}

/* ============================================================
 * 整帧绘制
 * ============================================================ */
function drawScene(ctx, R, st, step) {
  const W = R.W
  const H = R.H
  ctx.fillStyle = '#F8FAFC'
  ctx.fillRect(-W / 2, -H / 2, W, H)
  const sky = ctx.createLinearGradient(0, -190, 0, 120)
  sky.addColorStop(0, '#F1F7FB')
  sky.addColorStop(1, '#F9FCFE')
  ctx.fillStyle = sky
  ctx.fillRect(-310, -190, 620, 310)

  lbl(ctx, '密立根油滴实验 · 实验演示', -300, -177, { color: INK, fs: 15, weight: 800 })
  tag(ctx, -300, -166, STEPS[step].name, { bg: '#E1F5FE', stroke: '#81D4FA', color: '#01579B', fs: 9.4, h: 21 })

  if (step === 0) {
    drawStep0(ctx, st)
    drawStep0Side(ctx, st)
  } else if (step === 1) {
    drawStep1(ctx, st)
    drawStep1Side(ctx, st)
  } else if (step === 2) {
    drawStep2(ctx, st)
    drawStep2Side(ctx, st)
  } else {
    drawStep3(ctx, st)
    drawStep3Side(ctx, st)
  }

  /* 底部总结胶囊（长句自动缩字号） */
  const sum = summaryText(step, st)
  ctx.save()
  ctx.font = `700 10.5px ${FONT}`
  const rawW = ctx.measureText(sum).width
  const sumFs = rawW + 30 > 586 ? Math.max(6.4, (10.5 * (586 - 30)) / rawW) : 10.5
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
export default function MillikanScene() {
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
    const loop = now => {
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

      /* 侧栏刷新键（运行态随状态变化刷新） */
      let key
      const mode = st.done ? 'd' : st.running ? 'r' : 'i'
      if (s.step === 0) key = `0|${mode}|${Math.round(st.uVis)}|${st.balanced ? 1 : 0}`
      else if (s.step === 1) key = `1|${mode}|${Math.round(st.fallP * 40)}`
      else if (s.step === 2) key = `2|${mode}|${st.nShown}|${st.rowsShown}|${st.showConcl ? 1 : 0}`
      else key = `3|${mode}|${st.nShown}|${st.showMean ? 1 : 0}`
      if (key !== lastKey.current) {
        lastKey.current = key
        flushSync(bump)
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
    '▶ 演示：加电压使油滴平衡（mg = qE）',
    '▶ 演示：断电测油滴匀速下落的 v_f',
    '▶ 演示：测 6 颗油滴的电荷 q',
    '▶ 演示：多颗油滴求平均元电荷 e',
  ]
  const PRIMARY_RUN = [
    '正在演示：喷入油滴 → 加电压 → 油滴平衡…',
    '正在演示：断电 → 油滴匀速下落 A→B 计时…',
    '正在演示：6 颗油滴 q 柱状图与 q/e…',
    '正在演示：e_i = q_i/n_i → 求平均元电荷…',
  ]
  const primaryLabel = !s.run ? PRIMARY_IDLE[step] : done ? '↺ 再演示一次' : PRIMARY_RUN[step]

  const liveItems = step === 0
    ? [
      ['平衡电压 U', `${st.uVis.toFixed(1)} V`, C_RED],
      ['电场强度 E', `${sci(electricField(st.uVis))} V/m`, C_BLUE],
      ['状态', st.balanced ? 'mg = qE ✓' : (st.time > 0 ? '调节中…' : '待演示'), st.balanced ? '#2E7D32' : C_ORANGE],
    ]
    : step === 1
      ? [
        ['下落距离 l', '1.00 mm', C_PURPLE],
        ['实验计时 t', `${st.tSim.toFixed(2)} s`, C_ORANGE],
        ['速度 v_f', st.showV ? `${(DA.vf * 1e6).toFixed(1)} μm/s` : '…', C_TEAL],
      ]
      : step === 2
        ? [
          ['已测油滴', `${st.nShown}/6`, C_TEAL],
          ['q/e 范围', '1 ~ 5（整数）', C_ORANGE],
          ['结论', 'q = n·e', '#2E7D32'],
        ]
        : [
          ['平均元电荷 ē', `${(EI_MEAN * 1e19).toFixed(3)}×10⁻¹⁹ C`, C_RED],
          ['现代值 e', '1.6022×10⁻¹⁹ C', C_TEAL],
          ['相对偏差', REL_ERR < 1e-4 ? '<0.01%' : `${(REL_ERR * 100).toFixed(3)}%`, C_PURPLE],
        ]

  const footNote = compact
    ? 'mg = qE = qU/d → q = mgd/U · mg = 6πηr·v_f → r、m · q = n·e，e = 1.602×10⁻¹⁹ C'
    : 'mg = qE = qU/d → q = mgd/U · v_f = 2(ρ油−ρ空)g r²/(9η) · q = n·e，e = 1.602176634×10⁻¹⁹ C · 数值由 millikanModel.js 精确给出'
  const title = '密立根油滴实验 — 测元电荷 e'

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
        <NbMillikanLab key={labKey} />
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
                <div style={styles.panelTitle}>🔬 密立根油滴实验 · 测元电荷 e</div>
                <div style={styles.panelSub}>平衡 mg = qE · 断电测 v_f → r、m · q = mgd/U = ne · 电荷量子化</div>
              </div>
              <span style={styles.badge}>高二挑战</span>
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
                  <b style={{ color, ...(compact ? { fontSize: v.length > 11 ? 7.8 : v.length > 6 ? 8.6 : 10, whiteSpace: 'nowrap' } : null) }}>{v}</b>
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
  panelTitle: { fontSize: 13.8, fontWeight: 800, color: '#263238', whiteSpace: 'nowrap' },
  panelSub: { fontSize: 11, color: '#78909C', marginTop: 3 },
  badge: { fontSize: 10, color: '#6A1B9A', background: '#F3E5F5', borderRadius: 999, padding: '3px 8px', whiteSpace: 'nowrap' },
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