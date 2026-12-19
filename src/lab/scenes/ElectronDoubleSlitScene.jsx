/**
 * ElectronDoubleSlitScene.jsx — 「电子双缝干涉（波粒二象性）」Tab1 实验演示（四步墨线动画）+ Tab2 壳（NbElectronDoubleSlitLab）
 *
 * 四步：
 *   ① 粒子性：电子枪逐个发射电子，每个电子打到荧光屏上只留下 1 个亮点，落点看似随机（共 15 个，慢动 9.3 s）；
 *   ② 波动性：3000 个电子逐个累积（每个仍只打 1 个点）→ 屏上出现明暗相间的干涉条纹，落点统计直方图与理论 I(y) 一致；
 *   ③ 波长与条纹：加速电压 U 从 1000 V 升到 10000 V → λ = h/√(2mₑeU) 由 38.79 pm 缩短到 12.27 pm，
 *      Δy = λL/d 同步由 38.79 μm 减小到 12.27 μm —— 条纹变密；
 *   ④ 波粒二象性与路径探测（理想思想实验）：不观测 → 干涉条纹；打开路径探测器 → 条纹抹平、只剩宽亮带 I = ½[sinc²₁ + sinc²₂]。
 *
 * 画布设计坐标 620×380（原点居中），与 BlackbodyScene 版式一致：
 *   标题 (−300,−177)，步骤胶囊 (−300,−166)，主卡 −132..64，底部三卡 y=76..116，总结胶囊 y=172。
 *   模型见 electronDoubleSlitModel.js（λ = h/√(2mₑeU)、Δy = λL/d、I(y) = cos²·sinc²、路径探测非相干叠加、拒绝采样点云、周期拟合）。
 */
import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import SceneShell from '../ui/SceneShell'
import { useCompactUI } from '../utils/compactUI'
import NbElectronDoubleSlitLab from './NbElectronDoubleSlitLab'
import { chip } from './brownianRig'
import {
  U_MIN,
  U_MAX,
  U_DEFAULT,
  D_DEFAULT,
  L_DEFAULT,
  VIEW_HALF_UM,
  N_TARGET,
  deBrogliePm,
  fringeSpacingUm,
  intensityAt,
  interferenceIntensity,
  incoherentIntensity,
  makeElectronCloud,
  electronsAt,
} from './electronDoubleSlitModel'

const DESIGN_W = 620
const DESIGN_H = 380
const FONT = '"Microsoft YaHei", "PingFang SC", sans-serif'

const INK = '#37474F'
const C_RED = '#C62828'
const C_BLUE = '#1565C0'
const C_TEAL = '#00838F'
const C_ORANGE = '#E65100'
const C_PURPLE = '#6A1B9A'

/* 步骤①：电子枪逐个发射（慢动） */
const S0_N = 15
const S0_T0 = 0.35
const S0_GAP = 0.58
const S0_FLY = 0.75
const S0_FLASH = 0.45
/* 步骤②：累积时长（3000 个电子，复用模型前慢后快的时间表） */
const DUR1 = 9.6
/* 步骤③：电压扫描（7.4 s 升完，末尾 0.8 s 停在 10000 V） */
const U_SWEEP_T = 7.4
/* 步骤④：T_OBS 时刻打开路径探测器，0.9 s 内完成过渡 */
const T_OBS = 4.2
const OBS_MORPH = 0.9

const DUR = [S0_T0 + (S0_N - 1) * S0_GAP + S0_FLY + 0.08, DUR1, U_SWEEP_T + 0.8, 8.8]
const clamp01 = v => Math.max(0, Math.min(1, v))

/* 模块级确定性点云：步骤① 的前 15 个电子、步骤② 的 3000 个电子 */
const CLOUD0 = makeElectronCloud({ U: U_DEFAULT, dUm: D_DEFAULT, whichPath: false, n: S0_N, seed: 2024 })
const CLOUD1 = makeElectronCloud({ n: N_TARGET })

const STEPS = [
  { short: '① 粒子性', name: '① 粒子性：电子一个一个打到荧光屏上，每个电子只留下 1 个亮点' },
  { short: '② 波动性', name: '② 波动性：3000 个电子逐个累积 → 明暗相间的干涉条纹' },
  { short: '③ λ 与 Δy', name: '③ 加速电压 → 波长 → 条纹间距：U↑ → λ↓ → Δy↓（条纹变密）' },
  { short: '④ 路径探测', name: '④ 路径探测（思想实验）：不观测是波，观测到路径则条纹消失' },
]

const LESSON = {
  purpose: '通过演示单个电子在荧光屏上逐个留下亮点、并累积成干涉条纹的过程，认识电子的波粒二象性：知道电子经电压 U 加速后的德布罗意波长 λ = h/√(2mₑeU)，理解双缝干涉条纹间距 Δy = λL/d 与 U、d、L 的关系；了解“观测路径则条纹消失”的理想思想实验，体会微观粒子的概率波描述与互补原理。',
  principle: '① 德布罗意波：实物粒子也具有波动性，能量 E = hν、动量 p = h/λ。电子（质量 mₑ = 9.11×10⁻³¹ kg，电荷量 e = 1.60×10⁻¹⁹ C）经电压 U 由静止加速：eU = p²/(2mₑ) → p = √(2mₑeU)，波长 λ = h/p = h/√(2mₑeU)（h = 6.626×10⁻³⁴ J·s，非相对论口径）。U = 1000 V 时 λ ≈ 38.79 pm；U = 5000 V 时 λ ≈ 17.35 pm；U = 10000 V 时 λ ≈ 12.27 pm —— U 越高，电子动量越大，波长越短。② 双缝干涉：单电子通过双缝时，两列概率波相干叠加，屏上偏离中心轴线 y 处找到电子的概率密度 I(y) ∝ |ψ|² = cos²(πdy/λL)·sinc²(πay/λL)（a 为单缝缝宽，d 为缝距，L 为缝到屏距离）。相邻明纹间距 Δy = λL/d。一次只发射一个电子时，每次屏上只出现一个亮点（粒子性）；大量电子逐个累积后，亮点分布呈现明暗相间的干涉条纹（波动性的统计表现）。③ 波粒二象性与路径探测（思想实验）：若用探测装置确定每个电子通过哪条缝（“哪条路径”信息），干涉项消失，屏上分布变为两条单缝强度之和 I = I₁ + I₂ = ½[sinc²₁ + sinc²₂]，只剩一条宽亮带 —— 是否观测路径决定了电子表现为波还是粒子（互补原理）。',
  apparatus: '演示动画：电子枪、双缝板（缝距 d、缝宽 a）、荧光屏（放大显示中央 ±100 μm 视野）、概率分布曲线与电子落点统计直方图。实验台（见「自己动手」）：① 电子枪（加速电压 U 可调）；② 双缝板（缝距 d = 0.5 / 1.0 / 2.0 μm 可换，缝宽 a = 0.2 μm）；③ 荧光屏（局部放大视野 ±100 μm）；④ 数据采集与控制仪（兼路径探测器开关，思想实验）。',
}

const HANDS_ON = {
  goal: '装配「电子双缝干涉实验台」：按顺序把电子枪、双缝板、荧光屏、数据采集与控制仪连好，逐个发射电子并累积到 3000 个，观察单个电子打出的亮点如何逐步“长”成明暗相间的干涉条纹；再用周期拟合法由落点估计条纹间距 Δy，与理论值 Δy = λL/d 对比；改变加速电压 U、缝距 d 验证 λ = h/√(2mₑeU) 与 Δy = λL/d；最后打开路径探测器（思想实验）看条纹是否消失。',
  apparatus: '① 电子枪（热阴极电子源 + 高压加速，加速电压 U = 1000–10000 V 可调，枪口辉光随 U 变亮）；② 双缝板（微纳加工的两条平行窄缝：缝宽 a = 0.2 μm，缝距 d 可换 0.5 / 1.0 / 2.0 μm）；③ 荧光屏（电子逐个打屏留下荧光亮点，只放大显示中央 ±100 μm 的视野）；④ 数据采集与控制仪（显示 U、λ、Δy、已累积电子数 N，高压旋钮，路径探测器开关：开 → 条纹消失）。',
  steps: [
    '按顺序装配 4 件器材：① 电子枪 → ② 双缝板 → ③ 荧光屏 → ④ 数据采集与控制仪（点右侧橙色「▶」按钮，或直接点画布上亮着的虚线框）。',
    '装好后默认 U = 5000 V、d = 1.0 μm、L = 1.00 m：读数卡显示 λ = h/√(2mₑeU) = 17.35 pm，Δy = λL/d = 17.35 μm；上方左卡画出理论概率分布曲线 I(y) = cos²(πdy/λL)·sinc²(πay/λL)（包络第一个零点在 ±86.8 μm，外侧亮纹略暗）。',
    '点「▶ 开始发射电子」：前 2 秒每秒只发射 4 个（慢动示意，屏上每一个亮点都有白色闪烁标记 —— 每个电子只打出一个点），之后加速累积到 3000 个（全程慢动示意 12 s）；中途可点「■ 暂停发射」停住观察，再点「▶ 继续发射」；「↺ 清空重来」清空本次累积（测量记录保留）。',
    '累积完成后屏上出现清晰的明暗相间条纹，测量记录表自动写入一行：理论 Δy 与由 3000 个落点周期拟合得到的 Δy测（≈17.25 μm）吻合。接着拖「加速电压 U」滑块（或换「双缝缝距 d」）再点「▶ 开始发射电子」测几组：U 越大 λ 越短、条纹越密；d 越大条纹越密 —— 每完成一次自动追加一行记录。',
    '点「🔎 路径探测器」开关（理想思想实验）后再发射一次：屏上不再出现明暗条纹，只剩一条宽亮带（两单缝分布的非相干叠加 I = ½[sinc²₁ + sinc²₂]），记录表中该行“路径 = 开”；关掉开关再测一次，条纹恢复 —— 观测路径使干涉消失。',
  ],
  note: '实验台为写实示意画法（侧视，装置沿轴依次排列：电子枪 → 双缝板 → 荧光屏 → 控制仪）。横向尺寸为示意：真实双缝 d ~ μm、屏距 L ~ m、德布罗意波长 λ ~ pm，荧屏上相邻明纹仅约 17 μm，肉眼无法直接分辨，屏面放大显示的是中央 ±100 μm 的局部视野；计算 Δy = λL/d 时 λ、d、L 都用米，算得 Δy（m）再换算成 μm。模型采用非相对论近似（10 kV 时电子速度约 0.2c，波长误差 < 1%）。电子落点由 |ψ|² 概率密度用固定种子的拒绝采样生成（同参数结果可复现）；“一次只发一个电子”与“累积 3000 个电子”都是慢动示意；路径探测器为理想思想实验（真实观测必须与电子发生相互作用，会扰动它的相位）。',
}

const STEP_GUIDE = [
  [
    '点击「▶ 演示」：电子枪每次只发射 1 个电子，沿轴线射向双缝板，最后打在荧光屏上。',
    '盯住荧光屏：每个电子打到屏上只留下 1 个亮点（白色闪一下，随后变成一个绿点）—— 电子是一个一个到达的，不是“半个波”。',
    '看落点位置：前几个电子的落点看起来杂乱无章、不可预测 —— 单个电子的落点只有概率意义（由 |ψ|² 决定）。',
    '思考：如果电子只是一个普通粒子，继续累积下去屏上会不会只是均匀一片？接着看步骤②。',
  ],
  [
    '点击「▶ 演示」：仍然是一个一个地发射电子（前 2 秒每秒 4 个，之后加速），屏上的亮点逐个累积。',
    '盯住荧光屏与右侧“落点统计”直方图：亮点少时杂乱，越累积越呈现出“中间亮、两侧明暗相间”的规则条纹。',
    '累积到 3000 个电子时，直方图与理论曲线 I(y) = cos²(πdy/λL)·sinc²(πay/λL) 吻合 —— 明纹处落点密、暗纹处几乎没有（第一个暗纹在 y = ±8.7 μm）。',
    '注意：每一个电子仍然只打出一个点（粒子性不变），条纹是大量电子统计分布的结果 —— 这是单个电子具有波动性（概率波 |ψ|²）的统计表现。',
  ],
  [
    '点击「▶ 演示」：加速电压 U 从 1000 V 连续升到 10000 V，盯住右上角读数与右图条纹。',
    '读数变化：λ = h/√(2mₑeU)，U 从 1000 V → 5000 V → 10000 V，λ 从 38.79 pm → 17.35 pm → 12.27 pm（缩小为 1/√10 ≈ 0.32 倍）。',
    '条纹变化：Δy = λL/d（d = 1.0 μm、L = 1.00 m），图中 Δy 从 38.79 μm 缩小到 12.27 μm —— 屏幕放大的 ±100 μm 视野内条纹由“稀”变“密”。',
    '结论：U 越高 → 电子动量 p = √(2mₑeU) 越大 → λ = h/p 越短 → 条纹间距 Δy 越小（条纹越密）；U 与 Δy 不是线性关系：U 变为 100 倍，Δy 缩小为 1/10。',
  ],
  [
    '点击「▶ 演示」：前一半时间“不观测”—— 电子同时通过两条缝，两列概率波相干叠加，屏上（左图与右图曲线）是明暗相间的干涉条纹 I ∝ cos²(πdy/λL)·sinc²(πay/λL)。',
    '后一半时间：双缝板旁的路径探测器打开（红色探针 + 红色标记线），每个电子都被“标记”了走哪条缝 → 干涉项消失，条纹被抹平，曲线变成平滑的宽亮带 I = ½[sinc²₁ + sinc²₂]。',
    '对比两幅图：观测路径后，屏上不再有“暗纹”，只剩单缝包络的宽亮带（约 ±87 μm 内缓慢下降到 0）—— 电子表现出粒子性。',
    '这是理想思想实验：现实中任何能辨认“哪条缝”的观测都必须与电子相互作用并扰动它的相位；不观测时是波动性，观测路径时是粒子性 —— 互补原理。',
  ],
]

const STEP_NOTES = [
  [
    '电子是微观粒子：单个电子打到荧光屏上只产生一个亮点（一次激发一点荧光物质），不会出现“分散的半个电子”。',
    '落点位置不可预测，只能说它落在某处的概率大 —— 单个电子的行为具有概率性，这是量子力学与经典力学的根本区别（经典粒子的落点由初始条件唯一决定）。',
    '电子以约 10⁷ m/s 量级高速运动（5000 V 加速约 4.19×10⁷ m/s），真实实验里单个电子从发射到打屏只需不到 1 μs；演示中把“一次只发一个”和“飞行过程”放慢为慢动示意。',
    '荧光屏亮点是电子激发荧光粉发出的光，与电子本身无关；电子打到屏上并不等于“看见电子”—— 实验记录的是落点位置。',
  ],
  [
    '统计口径：条纹只能由大量电子的统计分布得出，单个或几个电子看不出任何条纹 —— 不能说“每个电子自己分裂成两半各过一条缝”。',
    '概率密度：I(y) ∝ |ψ|² = cos²(πdy/λL)·sinc²(πay/λL)。cos² 是双缝干涉项（相邻明纹间距 Δy = λL/d），sinc² 是单缝衍射包络（第一个零点 y = ±λL/a = ±86.8 μm），所以外侧亮纹略暗。',
    '默认口径：U = 5000 V → λ = 17.35 pm；d = 1.0 μm（≈ 头发丝直径的 1/70）；L = 1.00 m → Δy = 17.35 μm。屏上只放大显示中央 ±100 μm 视野；缝距与横向尺寸为放大示意。',
    '演示采用固定随机种子的拒绝采样：同参数结果完全可复现；最后用 3000 个落点做周期拟合（周期图法）得 Δy测 ≈ 17.25 μm，与理论 17.35 μm 相差约 0.5%（统计涨落 + 拟合步长 0.25 μm 的精度）。',
  ],
  [
    'λ = h/√(2mₑeU) 在非相对论近似下成立：10 kV 时电子速度 v ≈ 5.9×10⁷ m/s ≈ 0.2c，相对论修正使 λ 约减小 1%（高中阶段按非相对论处理）。',
    '公式使用规范：λ、d、L 都用米，算得 Δy 单位为米（1 pm = 10⁻¹² m，1 μm = 10⁻⁶ m）。d = 1.0 μm、L = 1.00 m 时，Δy（μm）的数值恰好等于 λ（pm）的数值。',
    '量级自检：U = 1000 V → λ = 38.79 pm → Δy = 38.79 μm；U = 10000 V → λ = 12.27 pm → Δy = 12.27 μm；U 变为 100 倍，Δy 变为 1/√100 = 1/10。',
    '常见错误：以为“电压越高条纹越宽”—— 恰恰相反：U 越高电子动量越大、λ 越短、Δy 越小（条纹越密）。',
  ],
  [
    '路径探测是理想思想实验，体现波粒二象性与互补原理：不观测路径时电子表现为波（干涉条纹），观测路径后表现为粒子（没有条纹、只有单缝分布）。',
    '“观测”不是眼睛看：必须在双缝处用装置获取“哪条缝”的信息，而这种装置必然与电子发生相互作用，破坏两路径之间的相位关系（相干性）。',
    '计算口径：路径已观测（或挡住一条缝）时，两缝的强度不相干叠加：I_wp(y) = ½[sinc²(πa(y−d/2)/λL) + sinc²(πa(y+d/2)/λL)]，在 ±86.8 μm 处下降到 0（单缝包络零点）；不是“条纹间距变成两倍”。',
    '历史注记：1974 年 Merli 等用电子双棱镜首次在电镜下拍到电子干涉条纹，1989 年外村彰（Tonomura）实现了“一次一个电子”的电子双缝干涉实验 —— 累积时间越长，条纹越清晰。',
  ],
]

const CONCLUSION = [
  '单个电子一次只打出一个亮点，落点不可预测 —— 电子是粒子。',
  '大量电子逐个累积后，屏上出现明暗相间的干涉条纹 —— 电子具有波动性，落点是概率波 |ψ|² 的统计表现。',
  'λ = h/√(2mₑeU)、Δy = λL/d：U 从 1000 V 升到 10000 V，λ 由 38.79 pm 缩短到 12.27 pm，Δy 由 38.79 μm 减小到 12.27 μm —— 加速电压越高，条纹越密。',
  '若观测电子从哪条缝通过，干涉条纹消失、只剩宽亮带 I = I₁ + I₂ —— 电子具有波粒二象性：是否观测路径决定看到波动性还是粒子性（互补原理）。',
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
    let launched = 0
    if (tt >= S0_T0) launched = Math.min(S0_N, Math.floor((tt - S0_T0) / S0_GAP + 1e-9) + 1)
    let landed = 0
    for (let i = 0; i < launched; i++) if (S0_T0 + i * S0_GAP + S0_FLY <= tt + 1e-9) landed++
    st.launched = launched
    st.landed = landed
    st.flying = null
    if (launched > 0) {
      const i = launched - 1
      const dtE = tt - (S0_T0 + i * S0_GAP)
      if (dtE < S0_FLY) st.flying = { idx: i, tau: clamp01(dtE / S0_FLY) }
    }
    st.flash = null
    if (landed > 0) {
      const i = landed - 1
      const dtL = tt - (S0_T0 + i * S0_GAP + S0_FLY)
      if (dtL < S0_FLASH) st.flash = { idx: i, tau: clamp01(dtL / S0_FLASH) }
    }
  } else if (step === 1) {
    st.N = electronsAt(tt, DUR1, N_TARGET)
  } else if (step === 2) {
    const U = U_MIN + ((U_MAX - U_MIN) * clamp01(tt / U_SWEEP_T))
    st.U = U
    st.lam = deBrogliePm(U)
    st.dy = fringeSpacingUm(U, D_DEFAULT, L_DEFAULT)
  } else {
    const obs = clamp01((tt - T_OBS) / OBS_MORPH)
    st.obs = obs
    st.observed = tt >= T_OBS
    st.stage = tt >= T_OBS + OBS_MORPH ? 2 : tt >= T_OBS ? 1 : 0
  }
  return st
}

function summaryText(step, st) {
  if (step === 0) {
    if (!st.running && !st.done && st.time === 0) return '电子是一个一个打到荧光屏上的：每个电子在屏上留下什么？点「▶ 演示」'
    if (st.running) return `第 ${st.launched} 个电子正在射向荧光屏…… 每个电子打到屏上只留下 1 个亮点（已落屏 ${st.landed} 个）`
    return '结论：15 个电子逐个打到屏上，每次只出现 1 个亮点、落点看似随机 —— 电子表现出粒子性（单个电子 ≠ 半个波）'
  }
  if (step === 1) {
    if (!st.running && !st.done && st.time === 0) return '让 3000 个电子一个一个通过双缝、逐个累积，屏上会出现什么？点「▶ 演示」'
    if (st.running) return `已累积 ${st.N} / ${N_TARGET} 个电子 —— 落点从“杂乱”逐渐变成明暗相间的条纹……`
    return '结论：3000 个电子逐个累积 → 明暗相间的干涉条纹！单个电子是粒子，大量电子的统计分布是波 —— 概率波 |ψ|²'
  }
  if (step === 2) {
    if (!st.running && !st.done && st.time === 0) return '改变加速电压 U，电子的德布罗意波长 λ 与条纹间距 Δy 会怎样变？点「▶ 演示」'
    if (st.running) return `U = ${Math.round(st.U)} V：λ = ${st.lam.toFixed(2)} pm，Δy = ${st.dy.toFixed(2)} μm —— 盯住条纹：U 越大 λ 越短、条纹越密`
    return '结论：λ = h/√(2mₑeU)，Δy = λL/d —— U 从 1000 V 升到 10000 V：λ 38.79→12.27 pm、Δy 38.79→12.27 μm（缩小为 0.32 倍）→ 条纹变密'
  }
  if (!st.running && !st.done && st.time === 0) return '如果测出每个电子“从哪条缝通过”，干涉条纹还在吗？点「▶ 演示」'
  if (st.stage === 0) return '不观测路径：电子同时经过两条缝 → 相干叠加 → 屏上是明暗相间的干涉条纹（波动性）'
  if (st.stage === 1) return '打开路径探测器：每个电子都被标记了“走哪条缝”的信息 → 相干性被破坏，干涉条纹正在被抹平……'
  return '结论：一旦观测到路径，干涉条纹立刻消失，只剩一条宽亮带（I = I₁ + I₂）—— 观测方式决定看到波动性还是粒子性（互补原理，理想思想实验）'
}

/* ============================================================
 * 墨线工具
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
function fitFs(ctx, s, maxW, fs, weight = 700) {
  ctx.save()
  ctx.font = `${weight} ${fs}px ${FONT}`
  const w = ctx.measureText(s).width
  ctx.restore()
  return w > maxW ? Math.max(6.2, (fs * maxW) / w) : fs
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
    lbl(ctx, b.title, x + 10, by + 13, { fs: fitFs(ctx, b.title, 176, 8.8, 800), weight: 800, color: b.color })
    lbl(ctx, b.t1, x + 10, by + 28, { fs: fitFs(ctx, b.t1, 176, b.fs || 7.6, 600), weight: 600, color: '#546E7A' })
  })
}
function chipTxt(ctx, text, x, y, { fs = 7.2, color = INK, bg = 'rgba(255,255,255,0.94)', stroke = null, weight = 800, padX = 6 } = {}) {
  ctx.save()
  ctx.font = `${weight} ${fs}px ${FONT}`
  const w = ctx.measureText(text).width + padX * 2
  rr(ctx, x - w / 2, y - fs * 0.72, w, fs * 1.5, fs * 0.72)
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
  ctx.fillText(text, x, y + 0.4)
  ctx.restore()
}

/* 画布轮廓箭头（墨线） */
function arrowLine(ctx, x0, y0, x1, y1, { color = INK, lw = 1.1, head = 3.6 } = {}) {
  ctx.save()
  ctx.strokeStyle = color
  ctx.lineWidth = lw
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(x0, y0)
  ctx.lineTo(x1, y1)
  ctx.stroke()
  const a = Math.atan2(y1 - y0, x1 - x0)
  for (const [x, y, sign] of [[x0, y0, 1], [x1, y1, -1]]) {
    ctx.beginPath()
    ctx.moveTo(x + Math.cos(a + 0.45) * head * sign, y + Math.sin(a + 0.45) * head * sign)
    ctx.lineTo(x, y)
    ctx.lineTo(x + Math.cos(a - 0.45) * head * sign, y + Math.sin(a - 0.45) * head * sign)
    ctx.stroke()
  }
  ctx.restore()
}

/* 荧光屏上 y（μm，±100）→ 画布纵坐标 */
const SC0 = { fx: 150, fy: -96, fw: 46, fh: 142, px: 154, py: -92, pw: 38, ph: 134 }
function s0Y(yUm) {
  return SC0.py + (1 - (yUm + VIEW_HALF_UM) / (2 * VIEW_HALF_UM)) * SC0.ph
}

/**
 * 步骤①②共用：电子枪 → 双缝板 → 荧光屏 示意（墨线风）
 * opt: { nDots, cloud, arcsT (null 或时间), flying, flash, hist }
 */
function drawRig(ctx, opt) {
  /* 电子枪 */
  rr(ctx, -298, -14, 40, 28, 5)
  ctx.fillStyle = '#ECEFF1'
  ctx.fill()
  ctx.strokeStyle = '#607D8B'
  ctx.lineWidth = 1.2
  ctx.stroke()
  rr(ctx, -293, -8, 13, 16, 2.5)
  ctx.fillStyle = '#263238'
  ctx.fill()
  ctx.beginPath()
  ctx.arc(-286.5, 0, 2.2, 0, Math.PI * 2)
  ctx.fillStyle = '#4DD0E1'
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(-258, -6)
  ctx.lineTo(-244, -2.5)
  ctx.lineTo(-244, 2.5)
  ctx.lineTo(-258, 6)
  ctx.closePath()
  ctx.fillStyle = '#CFD8DC'
  ctx.fill()
  ctx.strokeStyle = '#607D8B'
  ctx.lineWidth = 1
  ctx.stroke()
  lbl(ctx, '电子枪', -278, 23, { fs: 6.8, color: '#607D8B', align: 'center' })

  /* 电子束：枪口 → 双缝板 */
  if (opt.arcsT != null || opt.flying) {
    ctx.save()
    ctx.strokeStyle = 'rgba(30,136,229,0.75)'
    ctx.lineWidth = 1.2
    ctx.setLineDash([4, 3])
    ctx.lineDashOffset = opt.arcsT != null ? -opt.arcsT * 30 : 0
    ctx.beginPath()
    ctx.moveTo(-242, 0)
    ctx.lineTo(-152, 0)
    ctx.stroke()
    ctx.restore()
  }

  /* 双缝板（两缝 y = ±3，放大示意） */
  ctx.fillStyle = '#90A4AE'
  ctx.strokeStyle = '#546E7A'
  ctx.lineWidth = 1
  for (const [y0, y1] of [[-56, -4], [-2, 2], [4, 46]]) {
    rr(ctx, -150, y0, 6, y1 - y0, 1)
    ctx.fill()
    ctx.stroke()
  }
  lbl(ctx, '双缝板', -147, -66, { fs: 6.8, color: '#607D8B', align: 'center' })

  /* 物质波弧（步骤②与步骤④用；步骤①不画，突出粒子性） */
  if (opt.arcsT != null) {
    ctx.save()
    ctx.beginPath()
    ctx.rect(-142, -94, SC0.fx - 1 + 142, 138)
    ctx.clip()
    for (const sg of [-1, 1]) {
      const cy = sg * 3
      for (let k = 0; k < 6; k++) {
        const r = ((opt.arcsT * 30 + k * 26) % 156) + 3
        const a = 0.32 * (1 - r / 168)
        if (a <= 0.01) continue
        ctx.strokeStyle = `rgba(25,118,210,${a})`
        ctx.lineWidth = 1.05
        ctx.beginPath()
        ctx.arc(-144, cy, r, -0.62, 0.62)
        ctx.stroke()
      }
    }
    ctx.restore()
  }

  /* 荧光屏 */
  lbl(ctx, '荧光屏（视野 ±100 μm）', SC0.fx + SC0.fw / 2, -106, { fs: 6.8, color: '#607D8B', align: 'center' })
  rr(ctx, SC0.fx, SC0.fy, SC0.fw, SC0.fh, 3)
  ctx.fillStyle = '#1B2A26'
  ctx.fill()
  ctx.strokeStyle = '#455A64'
  ctx.lineWidth = 1.2
  ctx.stroke()
  ctx.fillStyle = '#0C1A15'
  ctx.fillRect(SC0.px, SC0.py, SC0.pw, SC0.ph)

  /* 已落屏电子（逐个累积） */
  const nDots = opt.nDots || 0
  if (nDots > 0 && opt.cloud) {
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.fillStyle = 'rgba(105,240,174,0.62)'
    ctx.beginPath()
    for (let k = 0; k < nDots; k++) {
      const x = SC0.px + 3 + ((k * 0.6180339887) % 1) * (SC0.pw - 6)
      const y = s0Y(opt.cloud[k])
      ctx.moveTo(x + 1.25, y)
      ctx.arc(x, y, 1.25, 0, Math.PI * 2)
    }
    ctx.fill()
    ctx.restore()
  }

  /* 刚落屏的亮点闪烁（步骤①） */
  if (opt.flash && opt.cloud) {
    const { idx, tau } = opt.flash
    const x = SC0.px + 3 + ((idx * 0.6180339887) % 1) * (SC0.pw - 6)
    const y = s0Y(opt.cloud[idx])
    ctx.save()
    ctx.strokeStyle = `rgba(255,255,255,${1 - tau})`
    ctx.lineWidth = 1.3
    ctx.beginPath()
    ctx.arc(x, y, 2.4 + tau * 6.5, 0, Math.PI * 2)
    ctx.stroke()
    ctx.fillStyle = `rgba(255,255,255,${0.95 - 0.5 * tau})`
    ctx.beginPath()
    ctx.arc(x, y, 2.1, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  /* 飞行中的电子（步骤①）：枪口 → 屏上落点 */
  if (opt.flying && opt.cloud) {
    const { idx, tau } = opt.flying
    const x1 = SC0.px
    const y1 = s0Y(opt.cloud[idx])
    const x0 = -242
    const y0 = 0
    const e = tau * tau * (3 - 2 * tau)
    const px = x0 + (x1 - x0) * e
    const py = y0 + (y1 - y0) * e
    ctx.save()
    ctx.strokeStyle = 'rgba(30,136,229,0.45)'
    ctx.lineWidth = 1.6
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(x0 + (x1 - x0) * Math.max(0, e - 0.14), y0 + (y1 - y0) * Math.max(0, e - 0.14) * 0.9)
    ctx.lineTo(px, py)
    ctx.stroke()
    ctx.fillStyle = 'rgba(30,136,229,0.25)'
    ctx.beginPath()
    ctx.arc(px, py, 5.2, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#1565C0'
    ctx.beginPath()
    ctx.arc(px, py, 2.6, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  /* 落点统计直方图（步骤②） */
  if (opt.hist && opt.cloud && nDots > 0) {
    const x0 = 200
    const wMax = 82
    const bins = 20
    const bh = SC0.ph / bins
    const hist = new Array(bins).fill(0)
    for (let k = 0; k < nDots; k++) {
      const b = Math.min(bins - 1, Math.max(0, Math.floor(((opt.cloud[k] + VIEW_HALF_UM) / (2 * VIEW_HALF_UM)) * bins)))
      hist[b]++
    }
    const mx = Math.max(1, ...hist)
    ctx.save()
    ctx.strokeStyle = '#B0BEC5'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(x0, SC0.py)
    ctx.lineTo(x0, SC0.py + SC0.ph)
    ctx.stroke()
    hist.forEach((c, b) => {
      if (!c) return
      const w = Math.max(1.2, (c / mx) * wMax)
      ctx.fillStyle = 'rgba(46,125,50,0.72)'
      ctx.fillRect(x0, SC0.py + b * bh + 1.1, w, bh - 2.2)
    })
    ctx.restore()
    lbl(ctx, '落点统计', 243, -106, { fs: 6.8, color: '#607D8B', align: 'center' })
  }
}

/* ============================================================
 * 步骤 ①：粒子性（电子一个一个打屏）
 * ============================================================ */
function drawStep0(ctx, st) {
  card(ctx, -300, -132, 600, 196)
  lbl(ctx, '电子一个一个射向荧光屏：每个电子在屏上留下什么？', -288, -121, { fs: 8.8, weight: 800, color: '#37474F' })
  const status =
    st.launched === 0
      ? '等待发射第 1 个电子'
      : st.flying
        ? `第 ${st.launched} 个电子飞行中……`
        : `第 ${st.launched} 个电子已到达（共 ${S0_N} 个）`
  lbl(ctx, status, 288, -121, { fs: 8.2, weight: 800, color: C_ORANGE, align: 'right' })
  drawRig(ctx, { nDots: st.landed, cloud: CLOUD0, arcsT: null, flying: st.flying, flash: st.flash, hist: false })
  lbl(ctx, `已落屏 ${st.landed} 个电子 —— 每个只打 1 个亮点，落点看似随机（不可预测）`, -110, 56, { fs: 7.6, weight: 700, color: '#546E7A', align: 'center' })
  threeCards(ctx, [
    { title: '① 电子一个一个到达荧光屏', t1: '每次只出现 1 个亮点，不会分成“半个”', color: C_BLUE },
    { title: '② 单个亮点的位置不可预测', t1: '落点只有概率意义 —— 由 |ψ|² 决定', color: C_ORANGE },
    { title: '③ 电子表现出粒子性', t1: '少量落点杂乱无章，看不出任何条纹', color: C_PURPLE },
  ])
}

/* ============================================================
 * 步骤 ②：波动性（3000 个电子逐个累积 → 干涉条纹）
 * ============================================================ */
function drawStep1(ctx, st) {
  card(ctx, -300, -132, 600, 196)
  lbl(ctx, '3000 个电子逐个累积（每个电子仍只打 1 个亮点）→ 屏上出现什么？', -288, -121, { fs: 8.8, weight: 800, color: '#37474F' })
  lbl(ctx, `N = ${st.N} / ${N_TARGET}`, 288, -121, { fs: 8.6, weight: 800, color: C_ORANGE, align: 'right' })
  drawRig(ctx, { nDots: st.N, cloud: CLOUD1, arcsT: st.time, flying: null, flash: null, hist: true })
  const tail = st.done
    ? '累积完成：明暗相间的干涉条纹，与理论 I(y) = cos²(πdy/λL)·sinc²(πay/λL) 一致'
    : st.N < 120
      ? '亮点还太少、杂乱无章 —— 继续累积，看落点怎样“长出”规则条纹……'
      : '累积越多，明纹处（落点密）与暗纹处（落点稀）越分明 —— 明暗相间的干涉条纹正在显现……'
  lbl(ctx, tail, -40, 56, { fs: 7.6, weight: 700, color: st.done ? '#1B5E20' : '#546E7A', align: 'center' })
  threeCards(ctx, [
    { title: '① 每次仍然只有 1 个亮点', t1: '电子逐个到达 —— 粒子性不变', color: C_BLUE },
    { title: '② 3000 个电子累积 → 明暗条纹', t1: '落点密处 = 明纹，落点稀处 = 暗纹', color: C_ORANGE },
    { title: '③ 落点分布 ∝ |ψ|²（概率波）', t1: 'Δy = λL/d = 17.35 μm，暗纹在 ±8.7 μm', color: C_PURPLE },
  ])
}

/* ============================================================
 * 步骤 ③：加速电压 → 德布罗意波长 → 条纹间距
 * ============================================================ */
function drawStep2(ctx, st) {
  card(ctx, -300, -132, 600, 196)
  lbl(ctx, '加速电压 U ↑ → 德布罗意波长 λ ↓ → 条纹间距 Δy ↓（条纹变密）', -288, -121, { fs: 8.8, weight: 800, color: '#37474F' })
  lbl(ctx, `U = ${Math.round(st.U)} V`, 288, -121, { fs: 8.8, weight: 800, color: C_ORANGE, align: 'right' })

  const U = st.U
  const pm = st.lam
  const dy = st.dy
  const B = { x0: -268, x1: 116, y0: -92, y1: 22 }
  const X = y => B.x0 + ((y + VIEW_HALF_UM) / (2 * VIEW_HALF_UM)) * (B.x1 - B.x0)
  const Y = v => B.y1 - clamp01(v) * (B.y1 - B.y0)

  /* 坐标轴 + 刻度 */
  ctx.save()
  ctx.strokeStyle = 'rgba(120,144,156,0.65)'
  ctx.lineWidth = 1.1
  ctx.beginPath()
  ctx.moveTo(B.x0, B.y0 - 3)
  ctx.lineTo(B.x0, B.y1)
  ctx.lineTo(B.x1, B.y1)
  ctx.stroke()
  ctx.restore()
  for (const [v, s2] of [[0, '0'], [0.5, '0.5'], [1, '1']]) {
    const y = Y(v)
    if (v > 0) {
      ctx.save()
      ctx.setLineDash([2, 3])
      ctx.strokeStyle = 'rgba(150,170,185,0.38)'
      ctx.beginPath()
      ctx.moveTo(B.x0, y)
      ctx.lineTo(B.x1, y)
      ctx.stroke()
      ctx.restore()
    }
    lbl(ctx, s2, B.x0 - 5, y, { fs: 6.6, color: '#78909C', align: 'right', weight: 700 })
  }
  for (const yv of [-100, -50, 0, 50, 100]) {
    const x = X(yv)
    ctx.strokeStyle = 'rgba(120,144,156,0.7)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(x, B.y1)
    ctx.lineTo(x, B.y1 + 3)
    ctx.stroke()
    lbl(ctx, yv > 0 ? `+${yv}` : String(yv), x, B.y1 + 10, { fs: 6.6, color: '#78909C', align: yv === -100 ? 'left' : yv === 100 ? 'right' : 'center', weight: 700 })
  }
  lbl(ctx, 'y / μm', B.x1, B.y1 + 20, { fs: 6.6, color: '#78909C', align: 'right', weight: 700 })

  /* 亮纹位置虚线（y = k·Δy）与亮纹圆点 */
  const kmax = Math.ceil(VIEW_HALF_UM / dy)
  for (let k = -kmax; k <= kmax; k++) {
    const yk = k * dy
    if (Math.abs(yk) > VIEW_HALF_UM - 0.5) continue
    const x = X(yk)
    if (k !== 0) {
      ctx.save()
      ctx.setLineDash([2.5, 2.5])
      ctx.strokeStyle = 'rgba(230,145,0,0.38)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(x, Y(1))
      ctx.lineTo(x, B.y1)
      ctx.stroke()
      ctx.restore()
    }
    ctx.beginPath()
    ctx.arc(x, Y(interferenceIntensity(yk, U, D_DEFAULT)), 2.3, 0, Math.PI * 2)
    ctx.fillStyle = '#FFFFFF'
    ctx.fill()
    ctx.strokeStyle = '#E65100'
    ctx.lineWidth = 1.4
    ctx.stroke()
  }

  /* 概率密度曲线（填充 + 主线） */
  ctx.beginPath()
  let first = true
  for (let yv = -VIEW_HALF_UM; yv <= VIEW_HALF_UM + 1e-6; yv += 1) {
    const px = X(yv)
    const py = Y(interferenceIntensity(yv, U, D_DEFAULT))
    if (first) {
      ctx.moveTo(px, py)
      first = false
    } else ctx.lineTo(px, py)
  }
  ctx.lineTo(X(VIEW_HALF_UM), B.y1)
  ctx.lineTo(X(-VIEW_HALF_UM), B.y1)
  ctx.closePath()
  ctx.fillStyle = 'rgba(21,101,192,0.10)'
  ctx.fill()
  ctx.beginPath()
  first = true
  for (let yv = -VIEW_HALF_UM; yv <= VIEW_HALF_UM + 1e-6; yv += 1) {
    const px = X(yv)
    const py = Y(interferenceIntensity(yv, U, D_DEFAULT))
    if (first) {
      ctx.moveTo(px, py)
      first = false
    } else ctx.lineTo(px, py)
  }
  ctx.strokeStyle = C_BLUE
  ctx.lineWidth = 1.9
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  ctx.stroke()

  /* Δy 双箭头（0 级 → 1 级亮纹） */
  const xa = X(0)
  const xb = X(dy)
  const yA = B.y0 - 7
  if (xb - xa >= 8) {
    arrowLine(ctx, xa, yA, xb, yA, { color: '#B26A00', lw: 1.1, head: 3.4 })
  }
  ctx.save()
  ctx.strokeStyle = 'rgba(230,145,0,0.75)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(xa, yA - 3)
  ctx.lineTo(xa, B.y0 - 1)
  ctx.moveTo(xb, yA - 3)
  ctx.lineTo(xb, B.y0 - 1)
  ctx.stroke()
  ctx.restore()
  chipTxt(ctx, `Δy（0 级 → 1 级亮纹）= ${dy.toFixed(2)} μm`, B.x0 + 112, -108, { fs: 7.0, color: '#B26A00', bg: '#FFF8E7', stroke: '#E6C37A', padX: 6 })

  /* 右侧：荧光屏上的电子条纹（放大 ±100 μm） */
  const SX = { x: 138, w: 40, y0: -92, h: 114 }
  rr(ctx, SX.x - 2, SX.y0 - 2, SX.w + 4, SX.h + 4, 3)
  ctx.fillStyle = '#0E1E18'
  ctx.fill()
  const rows = 152
  const rh = SX.h / rows
  for (let i = 0; i < rows; i++) {
    const yv = VIEW_HALF_UM - ((i + 0.5) / rows) * 2 * VIEW_HALF_UM
    const I = intensityAt(yv, U, D_DEFAULT, false)
    ctx.fillStyle = `rgb(${Math.round(14 + 62 * I)},${Math.round(30 + 205 * I)},${Math.round(26 + 130 * I)})`
    ctx.fillRect(SX.x, SX.y0 + i * rh, SX.w, rh + 0.5)
  }
  ctx.strokeStyle = '#455A64'
  ctx.lineWidth = 1.1
  rr(ctx, SX.x - 2, SX.y0 - 2, SX.w + 4, SX.h + 4, 3)
  ctx.stroke()
  lbl(ctx, '屏上电子条纹', SX.x + SX.w / 2, 33, { fs: 6.8, color: '#607D8B', align: 'center' })
  lbl(ctx, '（视野 ±100 μm）', SX.x + SX.w / 2, 42, { fs: 6.2, color: '#90A4AE', align: 'center' })

  /* 底部公式带 */
  rr(ctx, -288, 34, 416, 24, 7)
  ctx.fillStyle = '#EEF6FF'
  ctx.fill()
  ctx.strokeStyle = '#B3D4F5'
  ctx.lineWidth = 1
  ctx.stroke()
  const ftxt = `λ = h/√(2mₑeU) = ${pm.toFixed(2)} pm      Δy = λL/d = ${dy.toFixed(2)} μm   （d = 1.0 μm，L = 1.00 m）`
  lbl(ctx, ftxt, -80, 46.5, { fs: fitFs(ctx, ftxt, 404, 7.6, 700), weight: 700, color: '#0D47A1', align: 'center' })

  threeCards(ctx, [
    { title: '① U = 2000 V → λ = 27.43 pm', t1: 'Δy = 27.43 μm（条纹较疏）', color: C_BLUE },
    { title: '② U = 5000 V → λ = 17.35 pm', t1: 'Δy = 17.35 μm（默认设定）', color: C_ORANGE },
    { title: '③ U = 10000 V → λ = 12.27 pm', t1: 'Δy = 12.27 μm（条纹最密）', color: C_PURPLE },
  ])
}

/* ============================================================
 * 步骤 ④：路径探测（理想思想实验）→ 干涉条纹消失
 * ============================================================ */
function drawStep3(ctx, st) {
  card(ctx, -300, -132, 600, 196)
  lbl(ctx, '观测电子从哪条缝通过？—— 路径探测器（理想思想实验）', -288, -121, { fs: 8.8, weight: 800, color: '#37474F' })

  const obs = st.obs
  const on = st.observed
  const STR = { x: 22, w: 44, y0: -88, h: 124 }
  const mapY = v => STR.y0 + (1 - (v + VIEW_HALF_UM) / (2 * VIEW_HALF_UM)) * STR.h
  const mixI = yv => (1 - obs) * interferenceIntensity(yv, U_DEFAULT, D_DEFAULT) + obs * incoherentIntensity(yv, U_DEFAULT, D_DEFAULT)

  /* 阶段标签 */
  const stgText = st.stage === 0 ? '不观测 → 干涉条纹（波动性）' : st.stage === 1 ? '路径探测器 ON → 条纹正在被抹平……' : '路径探测器 ON → 只剩宽亮带（粒子性）'
  chipTxt(ctx, stgText, 178, -105, {
    fs: 7.6,
    color: st.stage === 0 ? '#0D47A1' : '#B71C1C',
    bg: st.stage === 0 ? '#E3F2FD' : '#FFEBEE',
    stroke: st.stage === 0 ? '#90CAF9' : '#EF9A9A',
    padX: 8,
  })

  /* 左：电子枪 */
  rr(ctx, -298, -12, 44, 26, 4)
  ctx.fillStyle = '#ECEFF1'
  ctx.fill()
  ctx.strokeStyle = '#607D8B'
  ctx.lineWidth = 1.2
  ctx.stroke()
  rr(ctx, -293, -6, 12, 14, 2)
  ctx.fillStyle = '#263238'
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(-254, -6)
  ctx.lineTo(-241, -2.4)
  ctx.lineTo(-241, 2.4)
  ctx.lineTo(-254, 6)
  ctx.closePath()
  ctx.fillStyle = '#CFD8DC'
  ctx.fill()
  ctx.strokeStyle = '#607D8B'
  ctx.lineWidth = 1
  ctx.stroke()
  lbl(ctx, '电子枪', -276, 23, { fs: 6.8, color: '#607D8B', align: 'center' })

  /* 电子束 */
  ctx.save()
  ctx.strokeStyle = 'rgba(30,136,229,0.75)'
  ctx.lineWidth = 1.2
  ctx.setLineDash([4, 3])
  ctx.lineDashOffset = -st.time * 30
  ctx.beginPath()
  ctx.moveTo(-239, 0)
  ctx.lineTo(-199, 0)
  ctx.stroke()
  if (st.observed) {
    ctx.strokeStyle = 'rgba(229,57,53,0.72)'
    ctx.lineWidth = 1.2
    ctx.setLineDash([3, 3])
    ctx.lineDashOffset = -st.time * 30
    ctx.beginPath()
    ctx.moveTo(-193, -70)
    ctx.lineTo(-192, -4)
    ctx.moveTo(-193, -70)
    ctx.lineTo(-192, 4)
    ctx.stroke()
  }
  ctx.restore()

  /* 双缝板 */
  ctx.fillStyle = '#90A4AE'
  ctx.strokeStyle = '#546E7A'
  ctx.lineWidth = 1
  for (const [y0, y1] of [[-50, -4], [-2, 2], [4, 40]]) {
    rr(ctx, -196, y0, 6, y1 - y0, 1)
    ctx.fill()
    ctx.stroke()
  }
  lbl(ctx, '双缝板', -193, -61, { fs: 6.6, color: '#607D8B', align: 'center' })

  /* 路径探测器（理想思想实验） */
  rr(ctx, -228, -88, 70, 17, 4)
  ctx.fillStyle = on ? '#FFCDD2' : '#ECEFF1'
  ctx.fill()
  ctx.strokeStyle = on ? '#E57373' : '#90A4AE'
  ctx.lineWidth = 1.2
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(-218, -79.5, 3, 0, Math.PI * 2)
  ctx.fillStyle = on ? '#E53935' : '#90A4AE'
  ctx.fill()
  lbl(ctx, '路径探测器', -211, -79.5, { fs: 7.2, weight: 800, color: on ? '#B71C1C' : '#546E7A' })
  if (on) {
    ctx.save()
    ctx.strokeStyle = 'rgba(229,57,53,0.5)'
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.arc(-218, -79.5, 6 + 2 * Math.sin(st.time * 8), 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
  }

  /* 屏上图样（左条带） */
  rr(ctx, STR.x - 2, STR.y0 - 2, STR.w + 4, STR.h + 4, 3)
  ctx.fillStyle = '#0E1E18'
  ctx.fill()
  const rows = 150
  const rh = STR.h / rows
  for (let i = 0; i < rows; i++) {
    const yv = VIEW_HALF_UM - ((i + 0.5) / rows) * 2 * VIEW_HALF_UM
    const I = mixI(yv)
    ctx.fillStyle = `rgb(${Math.round(14 + 62 * I)},${Math.round(30 + 205 * I)},${Math.round(26 + 130 * I)})`
    ctx.fillRect(STR.x, STR.y0 + i * rh, STR.w, rh + 0.5)
  }
  ctx.strokeStyle = '#455A64'
  ctx.lineWidth = 1.1
  rr(ctx, STR.x - 2, STR.y0 - 2, STR.w + 4, STR.h + 4, 3)
  ctx.stroke()
  lbl(ctx, '屏上图样', STR.x + STR.w / 2, 45, { fs: 6.8, color: '#607D8B', align: 'center' })

  /* 相对强度曲线（竖直方向对齐条纹） */
  const x0 = 96
  const pw = 186
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(x0, mapY(VIEW_HALF_UM))
  for (let yv = VIEW_HALF_UM; yv >= -VIEW_HALF_UM - 1e-6; yv -= 1) ctx.lineTo(x0 + mixI(yv) * pw, mapY(yv))
  ctx.lineTo(x0, mapY(-VIEW_HALF_UM))
  ctx.closePath()
  ctx.fillStyle = `rgba(${Math.round(21 + obs * 177)},${Math.round(101 + obs * -61)},${Math.round(192 + obs * -152)},0.10)`
  ctx.fill()
  ctx.beginPath()
  let first = true
  for (let yv = VIEW_HALF_UM; yv >= -VIEW_HALF_UM - 1e-6; yv -= 1) {
    const px = x0 + mixI(yv) * pw
    const py = mapY(yv)
    if (first) {
      ctx.moveTo(px, py)
      first = false
    } else ctx.lineTo(px, py)
  }
  ctx.strokeStyle = `rgb(${Math.round(21 + obs * 177)},${Math.round(101 - obs * 61)},${Math.round(192 - obs * 152)})`
  ctx.lineWidth = 1.9
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  ctx.stroke()
  ctx.restore()
  ctx.strokeStyle = 'rgba(120,144,156,0.7)'
  ctx.lineWidth = 1.1
  ctx.beginPath()
  ctx.moveTo(x0, STR.y0)
  ctx.lineTo(x0, STR.y0 + STR.h)
  ctx.stroke()
  for (const [v, s2] of [[0, '0'], [0.5, '0.5'], [1, '1']]) {
    const x = x0 + v * pw
    ctx.strokeStyle = 'rgba(120,144,156,0.6)'
    ctx.beginPath()
    ctx.moveTo(x, STR.y0 + STR.h)
    ctx.lineTo(x, STR.y0 + STR.h + 3)
    ctx.stroke()
    lbl(ctx, s2, x, 45, { fs: 6.6, color: '#78909C', align: 'center', weight: 700 })
  }

  const note = st.stage === 0
    ? '不观测：电子同时经过两条缝 → 两列概率波相干叠加 → 明暗相间的干涉条纹（波动性）'
    : st.stage === 1
      ? '路径探测器打开：每个电子都被标记“走哪条缝” → 相干性被破坏 → 暗纹被填平……'
      : '观测路径后：干涉项消失 → 只剩宽亮带 I = ½[sinc²₁ + sinc²₂]（粒子性）'
  lbl(ctx, note, 0, 57, { fs: fitFs(ctx, note, 580, 7.8, 700), weight: 700, color: st.stage === 0 ? '#0D47A1' : '#B71C1C', align: 'center' })

  threeCards(ctx, [
    { title: '① 不观测：干涉条纹', t1: '两缝相干叠加 I ∝ cos²(πdy/λL)·sinc²', color: C_BLUE },
    { title: '② 观测路径：条纹消失', t1: '只剩单缝包络宽亮带 I = ½[sinc²₁ + sinc²₂]', color: C_RED },
    { title: '③ 波粒二象性 · 互补原理', t1: '观测方式决定看到波动性还是粒子性', color: C_PURPLE },
  ])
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

  lbl(ctx, '电子双缝干涉 · 实验演示', -300, -177, { color: INK, fs: 15, weight: 800 })
  tag(ctx, -300, -166, STEPS[step].name, { bg: '#E1F5FE', stroke: '#81D4FA', color: '#01579B', fs: 9.8, h: 21 })

  if (step === 0) drawStep0(ctx, st)
  else if (step === 1) drawStep1(ctx, st)
  else if (step === 2) drawStep2(ctx, st)
  else drawStep3(ctx, st)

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
export default function ElectronDoubleSlitScene() {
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

      // 侧栏刷新键（运行态随状态变化刷新）
      let key
      const mode = st.done ? 'd' : st.running ? 'r' : 'i'
      if (s.step === 0) key = `0|${mode}|${st.launched}|${st.landed}`
      else if (s.step === 1) key = `1|${mode}|${Math.floor(st.N / 25)}|${st.N === N_TARGET ? 1 : 0}`
      else if (s.step === 2) key = `2|${mode}|${st.U}`
      else key = `3|${mode}|${st.stage}`
      if (key !== lastKey.current) {
        lastKey.current = key
        // 同步提交本帧快照：侧栏读数（U / λ / Δy）与画布画出的数值永远取自同一时刻，不差一帧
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
    '▶ 演示：电子一个一个打屏（每次 1 个亮点）',
    '▶ 演示：3000 个电子逐个累积 → 干涉条纹',
    '▶ 演示：U 1000→10000 V，条纹由疏变密',
    '▶ 演示：不观测（干涉）→ 观测路径（条纹消失）',
  ]
  const PRIMARY_RUN = [
    '正在演示：电子逐个射向荧光屏…',
    '正在演示：3000 个电子的累积过程…',
    '正在演示：U↑ → λ↓ → 条纹变密…',
    '正在演示：不观测 → 打开路径探测器…',
  ]
  const primaryLabel = !s.run ? PRIMARY_IDLE[step] : done ? '↺ 再演示一次' : PRIMARY_RUN[step]

  const liveItems = step === 0
    ? [
      [compact ? '已发射' : '已发射电子', `${st.launched} 个`, C_ORANGE],
      [compact ? '落屏' : '已落屏亮点', `${st.landed} 个`, C_TEAL],
      ['每次落点', '1 个亮点', C_BLUE],
    ]
    : step === 1
      ? [
        ['已累积', `${st.N} / ${N_TARGET}`, C_ORANGE],
        [compact ? '条纹' : '屏上条纹', st.N < 120 ? '未出现' : st.done ? '明暗相间 ✓' : '正在显现…', C_BLUE],
        ['单个电子', '1 个亮点', C_TEAL],
      ]
      : step === 2
        ? [
          [compact ? '电压 U' : '加速电压 U', `${Math.round(st.U)} V`, C_ORANGE],
          ['波长 λ', `${st.lam.toFixed(2)} pm`, '#B26A00'],
          ['条纹 Δy', `${st.dy.toFixed(2)} μm`, C_TEAL],
        ]
        : compact
          ? [
            ['观测', st.stage === 0 ? '不观测' : '已观测', st.stage === 0 ? C_BLUE : C_RED],
            ['屏上条纹', st.stage === 2 ? '消失' : st.stage === 1 ? '抹平中' : '明暗相间', st.stage === 2 ? C_RED : C_BLUE],
            ['电子表现', st.stage === 2 ? '粒子性' : st.stage === 1 ? '过渡' : '波动性', C_PURPLE],
          ]
          : [
            ['观测方式', st.stage === 0 ? '不观测' : '路径探测器 ON', st.stage === 0 ? C_BLUE : C_RED],
            ['屏上条纹', st.stage === 2 ? '消失 → 宽亮带' : st.stage === 1 ? '正在抹平…' : '明暗相间', st.stage === 2 ? C_RED : C_BLUE],
            ['电子表现', st.stage === 2 ? '粒子性' : st.stage === 1 ? '过渡…' : '波动性', C_PURPLE],
          ]

  const footNote = compact
    ? 'λ = h/√(2mₑeU) · Δy = λL/d · 路径探测为理想思想实验'
    : 'λ = h/√(2mₑeU) · Δy = λL/d（L = 1.00 m）· 屏上为中央 ±100 μm 局部放大示意 · 路径探测为理想思想实验'
  const title = '电子双缝干涉 — 波粒二象性'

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
        <NbElectronDoubleSlitLab key={labKey} />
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
                <div style={styles.panelTitle}>⚛ 电子双缝干涉 — 波粒二象性</div>
                <div style={styles.panelSub}>德布罗意波 · 概率波 |ψ|² · 路径探测 · 互补原理</div>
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
                  <b style={{ color, ...(compact ? { fontSize: v.length > 8 ? 8.6 : 10, whiteSpace: 'nowrap' } : null) }}>{v}</b>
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