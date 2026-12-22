import React, { useRef, useEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import SceneShell from '../ui/SceneShell'
import RichText from '../ui/RichText'
import NbCosmicVelocityLab from './NbCosmicVelocityLab'
import {
  R_E, V1, V2, V3, V_EARTH_ORBIT, V_ESC_SUN, V3_INF_NEED,
  orbitFromSpeed, orbitCurve, orbitTimeAtRadius, syncOrbit,
} from './cosmicVelocityModel'
import {
  CV_PANEL_W,
  cvLayout, cvGeom, drawCvDarkSpace, drawCvPath, drawCvSun, drawCvArcArrow, orbitPosNormalized,
  rr, txt, FONT, MONO, drawEarth, drawSatellite, drawGvArrow, drawGvTag, hexA,
} from './cosmicVelocityRig'

const COL = {
  blue: '#1565C0', red: '#C62828', orange: '#E65100', green: '#2E7D32', purple: '#6A1B9A',
  ink: '#263238', gray: '#78909C', teal: '#00897B', gold: '#FFD54F',
}
const PW = CV_PANEL_W

/* ================================================================== */
/* 时间轴                                                              */
/* ================================================================== */
const T0 = { GO: 0.4, FIRE: 1.1, ORBIT: 5.6, CONC: 6.9 }
const DUR0 = 9.0
const T1 = { GO: 0.4, ELL: 1.2, ELL1: 4.3, PAR: 4.4, PAR1: 6.9, HYP: 7.0, HYP1: 9.6, CONC: 9.8 }
const DUR1 = 11.2
const T2 = { GO: 0.4, SPIN: 0.9, RING: 2.4, RAD: 3.6, H: 4.6, V: 5.6, CONC: 7.4 }
const DUR2 = 10.4
const T3 = { GO: 0.3, SUN: 0.9, EORB: 1.7, LAUNCH: 2.5, INF: 3.9, VH: 5.2, ESC: 6.4, CONC: 7.4 }
const DUR3 = 10.6
const DUR = [DUR0, DUR1, DUR2, DUR3]

const MODE_ORBITS = [orbitFromSpeed(9.0), orbitFromSpeed(11.2), orbitFromSpeed(13.0)]
const SYNC = syncOrbit(24)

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
    const mk = (f, at, dur, g0) => {
      const o = audioCtx.createOscillator()
      const g = audioCtx.createGain()
      o.type = 'sine'
      o.frequency.value = f
      g.gain.setValueAtTime(0.0001, audioCtx.currentTime + at)
      g.gain.exponentialRampToValueAtTime(g0 * vol, audioCtx.currentTime + at + 0.015)
      g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + at + dur)
      o.connect(g); g.connect(audioCtx.destination)
      o.start(audioCtx.currentTime + at); o.stop(audioCtx.currentTime + at + dur + 0.02)
    }
    mk(1568, 0, 0.12, 0.06)
    mk(2093, 0.08, 0.16, 0.05)
  } catch { /* ignore */ }
}

const clamp01 = (u) => Math.min(1, Math.max(0, u))
/** 数学坐标逆时针转 90°：近地点 (R, 0) → 顶部 (0, R) */
const ROT = (p) => ({ x: -p.y, y: p.x })

/* ================================================================== */
/* 文案（RichText：**加粗** 只给条件/数值/易错词）                       */
/* ================================================================== */
const LESSON = {
  purpose: '知道**第一宇宙速度 7.9 km/s** 的含义，会由 **GMm/R² = mv²/R** 推导 v₁ = √(GM/R) = √(gR)；知道**第二宇宙速度 11.2 km/s** 与**第三宇宙速度 16.7 km/s**；会推导**同步卫星**的 r = ∛(GMT²/4π²) = **4.22×10⁷ m**、h ≈ **3.6×10⁴ km**、v ≈ **3.07 km/s**；会用万有引力提供向心力分析卫星的轨道与速度。',
  principle: '① 万有引力提供向心力：**GMm/r² = mv²/r = mω²r = m·4π²r/T²**（M 为中心天体质量，r 为卫星轨道半径）。\n② **第一宇宙速度**：卫星**贴近地面**（r ≈ R）做匀速圆周运动 → **v₁ = √(GM/R) = √(gR) = 7.9 km/s**，T = 2π√(R³/GM) ≈ **84.4 min**。它是**最小的发射速度**，也是**最大的环绕速度**（由 v = √(GM/r)：r 越大 v 越小）。\n③ **第二宇宙速度**：从地面发射恰好挣脱地球引力（到无穷远 v∞ = 0）→ 能量 **½mv₂² − GMm/R = 0** → **v₂ = √2·v₁ = 11.2 km/s**。\n④ **第三宇宙速度**：还要挣脱太阳引力。地球公转 v公 = 29.78 km/s，在地球轨道处逃出太阳系需日心速度 vH ≥ √2·v公 = 42.12 km/s → 地球系还需 v∞ = (√2 − 1)v公 = 12.34 km/s；**顺地球公转方向**发射：**v₃ = √(v₂² + v∞²) = √(11.2² + 12.34²) = 16.7 km/s**。\n⑤ **同步卫星**：周期 T = 地球自转周期（恒星日 23 h 56 min 04 s = 86164 s）；GMm/r² = m·4π²r/T² → **r = ∛(GMT²/4π²) = 4.22×10⁷ m ≈ 6.6 R**，**h = r − R ≈ 3.58×10⁷ m ≈ 3.6×10⁴ km**，**v = 2πr/T = √(GM/r) ≈ 3.07 km/s**；必须在**赤道平面内、自西向东**运行。',
  apparatus: '① 地球（R = 6 371 km，GM = 3.986×10¹⁴ m³/s²）+ **牛顿大炮**（地面切线发射）\n② 发射速度档位：**4.0**（落回地面）/ **7.9**（贴地圆轨道）/ **9.0**（椭圆）/ **11.2**（抛物线）/ **13.0 km/s**（双曲线）\n③ 同步卫星：地球自转箭头 + 轨道环（r = 6.62 R）+ 高度标注 h + 半径标注 r + 速度矢量 v\n④ 第三宇宙速度：太阳 + 地球公转轨道 + 地球（v公 = 29.78 km/s）+ 探测器（顺 / 逆行）+ 速度对比\n⑤ 读数卡（与画布同源）：v₁、T、e、r_a、v∞、r、h、v、vH；数值按真实常量实时计算，画面为示意并已在画布标注。',
}

const STEPS = [
  { short: '① 第一宇宙速度' },
  { short: '② 第二宇宙速度' },
  { short: '③ 同步卫星' },
  { short: '④ 第三宇宙速度' },
]
const TOP_TITLE = [
  '① 第一宇宙速度：贴着地面飞行的圆轨道（7.9 km/s）',
  '② 第二宇宙速度：挣脱地球的三种轨道（11.2 km/s）',
  '③ 同步卫星：与地球自转同步的轨道（T = 24 h）',
  '④ 第三宇宙速度：飞出太阳系（16.7 km/s）',
]
const CHIPS = [
  ['v₁ = √(GM/R)', '7.9 km/s', 'T = 84.4 min', '最大环绕速度'],
  ['9.0 椭圆', '11.2 抛物线', '13.0 双曲线', 'v₂ = √2·v₁ = 11.2'],
  ['T = 23 h 56 min 04 s', 'r = 4.22×10⁷ m', 'h = 3.58×10⁴ km', 'v = 3.07 km/s'],
  ['v公 = 29.78 km/s', 'v∞ = 12.34 km/s', 'v₃ = 16.7 km/s', '顺行发射'],
]
const RIGHT_TIP = '人教必修二 7.4 · 宇宙航行'

const STEP_CANVAS = [
  [
    '牛顿大炮：从地面沿切线方向发射，速度 v 由小到大',
    'v 不够 → 落回地面（橙色虚线）；v = 7.9 km/s → 贴地圆轨道（青色）',
    '万有引力提供向心力：GMm/R² = mv²/R',
    '得 v₁ = √(GM/R) = 7.9 km/s；T = 2π√(R³/GM) = 84.4 min',
  ],
  [
    '三发：9.0 km/s 椭圆 → 11.2 km/s 抛物线 → 13.0 km/s 双曲线',
    '9.0：v₁ < v < v₂ → 椭圆（e = 0.295，发射点 = 近地点）',
    '11.2 = v₂：恰好挣脱地球（v∞ = 0，抛物线）',
    '13.0 > v₂：双曲线，v∞ = √(v² − v₂²) = 6.62 km/s',
  ],
  [
    '同步 = 卫星绕行周期等于地球自转周期（恒星日 23 h 56 min 04 s）',
    '万有引力提供向心力：GMm/r² = m·4π²r/T²',
    'r = ∛(GMT²/4π²) = 4.22×10⁷ m ≈ 6.62 R',
    'h = r − R = 3.58×10⁴ km；v = 2πr/T = 3.07 km/s',
  ],
  [
    '地球以 v公 = 29.78 km/s 绕太阳公转',
    '逃出太阳系需日心速度 vH ≥ √2·v公 = 42.12 km/s',
    '地球系还需 v∞ = (√2 − 1)v公 = 12.34 km/s',
    '顺地球公转方向发射：v₃ = √(v₂² + v∞²) = 16.7 km/s',
  ],
]

const STEP_GUIDE = [
  [
    '认识**牛顿大炮**：在地面高塔上沿**切线方向**发射炮弹，速度越大落点越远 —— 速度达到 **7.9 km/s** 时，炮弹绕地球一圈也落不下来，成为**近地卫星**。',
    '点「▶ 演示」：先看到 v 不够时“落回地面”的橙色虚线，再看到 v = 7.9 km/s 的青色圆轨道绕地球一周。',
    '列方程：万有引力提供向心力 **GMm/R² = mv₁²/R** → **v₁ = √(GM/R) = √(gR) = 7.9 km/s**。',
    '算周期：T = 2πR/v₁ = 2π√(R³/GM) = **84.4 min ≈ 85 min**（近地卫星绕一圈约 85 分钟）。',
  ],
  [
    '控制发射点相同（地面切线发射，发射点即**近地点**），只改变发射速度：**9.0 → 11.2 → 13.0 km/s**。',
    '9.0 km/s（v₁ < v < v₂）：轨道变成**椭圆**，e = v²/v₁² − 1 = 0.295，远地点 r_a = 1.17×10⁴ km，T = 142.4 min。',
    '11.2 km/s（= v₂）：**抛物线**，恰好挣脱地球，到无穷远速度 v∞ = 0 —— 这就是**第二宇宙速度 v₂ = √2·v₁ = 11.2 km/s**。',
    '13.0 km/s（> v₂）：**双曲线**逃逸，v∞ = √(v² − v₂²) = 6.62 km/s，一去不返。',
  ],
  [
    '同步卫星：相对地面**静止** → 它的周期必须等于地球自转周期 **T = 23 h 56 min 04 s = 86164 s**（恒星日）。',
    '列方程：**GMm/r² = m·4π²r/T²** → **r = ∛(GMT²/4π²) = 4.22×10⁷ m ≈ 6.62 R**。',
    '求高度：**h = r − R = 3.58×10⁷ m ≈ 3.6×10⁴ km**；求速度：**v = 2πr/T = √(GM/r) = 3.07 km/s**。',
    '看画布：卫星和地球自转箭头同步转一圈 → 卫星始终在地面同一点的正上方（必须在**赤道平面内、自西向东**）。',
  ],
  [
    '地球带着 **v公 = 29.78 km/s** 的公转速度绕太阳跑；逃出太阳系需在地球轨道处达到日心速度 **vH ≥ √2·v公 = 42.12 km/s**。',
    '还差 **v∞ = (√2 − 1)v公 = 12.34 km/s** —— 这是探测器离开地球引力范围后**相对地球**还要剩的速度。',
    '先挣脱地球（v₂ = 11.2 km/s），再叠加 v∞（顺地球公转方向发射）：**v₃ = √(v₂² + v∞²) = √(11.19² + 12.34²) = 16.7 km/s**。',
    '检验：vH = v公 + v∞ = 29.78 + 12.34 = 42.12 km/s = √2·v公 → 恰好逃出太阳系 ✓。若**逆行**发射，vH = v公 − v∞ = 17.4 km/s，逃不出去！',
  ],
]

const STEP_NOTES = [
  [
    '**v₁ = 7.9 km/s 是“贴着地面”的圆轨道**（r = R）；实际卫星轨道在几百 km 以上，速度略小于 7.9 km/s（如 300 km 高约 7.7 km/s）。',
    '第一宇宙速度的两层含义：① 发射航天器的**最小发射速度**；② 绕地球做圆周运动的**最大环绕速度**（r 越大 v = √(GM/r) 越小）。',
    '卫星的 a、v、ω、T 只由**中心天体质量 M 和轨道半径 r** 决定，与卫星自身质量 m 无关。',
  ],
  [
    '**v₂ = √2·v₁ 与卫星质量无关**：由 ½mv₂² − GMm/R = 0 消去 m 得到。它是从**地面**发射的逃逸速度（相对于地球）。',
    'v₁ < v < v₂ 时轨道是**椭圆**（发射点 = 近地点）；v = v₂ 时是**抛物线**（刚好挣脱，v∞ = 0）；v > v₂ 时是**双曲线**（v∞ > 0）。',
    '**11.2 km/s 不是“脱离太阳系”**：它只挣脱地球引力；要飞出太阳系需要第三宇宙速度 16.7 km/s。',
  ],
  [
    '同步卫星的**周期、半径、高度、速度都是唯一确定的**：T = 86164 s → r ≈ 4.22×10⁷ m、h ≈ 3.6×10⁴ km、v ≈ 3.07 km/s；所有同步卫星都在同一个圆轨道上。',
    '**必须在赤道平面内、自西向东**运行：否则卫星会相对地面南北摆动，不能“静止”在一点上方。',
    '注意单位：T 用**秒**（86164 s，不是 86400 s，也不是 24×3600 的误差很小但不严谨）；r = r_m + h。',
  ],
  [
    '**16.7 km/s 是相对地球的发射速度**（顺地球公转方向）；日心速度 vH = v公 + v∞ = 42.12 km/s。',
    '若**逆着**地球公转方向发射，vH = v公 − v∞ = 17.4 km/s（甚至小于 29.78 km/s），不能逃出太阳系 —— 所以必须**顺着地球公转方向**发射。',
    '“第一宇宙速度 = 环绕速度；第二宇宙速度 = 逃逸地球；第三宇宙速度 = 逃出太阳系”—— 三者的参考天体不同，不要混淆。',
  ],
]

const CONCLUSION = [
  '万有引力提供向心力：GMm/R² = mv²/R → **v₁ = √(GM/R) = √(gR) = 7.9 km/s**（**最大的环绕速度**、最小的发射速度）；近地卫星周期 **T = 2π√(R³/GM) = 84.4 min**。',
  '从地面切线发射：v₁ < v < v₂ → **椭圆**（9.0 km/s：e = 0.295、r_a = 1.17×10⁴ km、T = 142.4 min）；v = v₂ → **抛物线**（刚好挣脱）；v > v₂ → **双曲线**（13.0 km/s：v∞ = 6.62 km/s）；**v₂ = √2·v₁ = 11.2 km/s**。',
  '同步卫星：T = 23 h 56 min 04 s = 86164 s；GMm/r² = m·4π²r/T² → **r = ∛(GMT²/4π²) = 4.22×10⁷ m ≈ 6.62 R**，**h = r − R = 3.58×10⁴ km**，**v = 2πr/T = √(GM/r) = 3.07 km/s**；在赤道平面内自西向东运行。',
  '第三宇宙速度：v∞ = (√2 − 1)v公 = 12.34 km/s，顺地球公转方向发射 **v₃ = √(v₂² + v∞²) = √(11.2² + 12.34²) = 16.7 km/s**；此时日心速度 vH = v公 + v∞ = 42.12 km/s = √2·v公，恰好逃出太阳系。',
]

const HANDS_ON = {
  goal: '自己动手：三个方案 ① 环绕发射（4.0 落回 / 7.9 圆 / 9.0 椭圆 / 11.2 抛物线 / 13.0 双曲线）② 同步卫星（12 / 24 / 48 h）③ 第三宇宙速度（11.2 / 14.0 / 16.7 / 18.0 km/s × 顺行 / 逆行）。每方案按顺序点装 4 件 → 调参数 → 「▶ 演示」→ 读 4 张卡 → 「📌 记录数据」（同参数只记 1 次）；达标：① ≥3 档且含圆 / 椭圆 / 逃逸、② 12 / 24 / 48 h、③ 顺行 16.7 逃出 + 至少 1 组未逃出对照 → 「✓ 得出结论」。',
  apparatus: [
    '方案 ① 环绕发射：地球（真实半径 R 比例）→ 轨道预测环 → 探测器 → 速度矢量 v（切向发射）',
    '方案 ② 同步卫星：地球 → 自转方向箭头 → 轨道环（r = 6.62 R）→ 同步卫星',
    '方案 ③ 第三宇宙速度：太阳 → 地球公转轨道 → 地球（v公 = 29.78 km/s）→ 探测器（顺 / 逆行）',
    '读数卡（与画布同源）：① v / 轨道类型 + e / 远地点 r_a / 周期 T；② T / r / h / v；③ v / v∞ / vH / 能否逃出太阳系',
    '口径：人教 2019 必修二 7.4《宇宙航行》；GM = 3.986004×10¹⁴ m³/s²，R = 6.371×10⁶ m，v₁ = 7.910、v₂ = 11.187、v₃ = 16.652 km/s（教材 7.9 / 11.2 / 16.7），v公 = 29.78 km/s；同步卫星用恒星日 86164 s',
  ],
  steps: [
    '选方案（① 环绕发射 / ② 同步卫星 / ③ 第三宇宙速度）→ 按顺序点装 4 件（点错会提示「先装…」），也可以点橙色按钮一件一件装。',
    '调参数：① 发射速度 v（4.0 / 7.9 / 9.0 / 11.2 / 13.0 km/s）；② 目标周期 T（12 / 24 / 48 h）；③ 发射速度 v（11.2 / 14.0 / 16.7 / 18.0）与方向（顺行 / 逆行）。',
    '点「▶ 演示」（可 ⏸ 暂停 / ▶ 继续 / ↺ 回起点）：① 轨道按真实开普勒方程绘制；② 卫星 1 圈 = 1 恒星日；③ 探测器顺 / 逆行日心轨迹。',
    '读 4 张读数卡（与画布同源）→ 演示结束后点「📌 记录数据」（同参数只记 1 次）。',
    '达标闸门：① 环绕发射 ≥3 档且含圆 / 椭圆 / 逃逸；② 同步卫星 12 / 24 / 48 h；③ 第三宇宙速度 顺行 16.7 逃出 + 一组未逃出对照 → 点「✓ 得出结论」（缺哪组会提示还差多少）。',
  ],
  note: '口径：人教 2019 必修二 7.4《宇宙航行》。GM = 3.986004×10¹⁴ m³/s²，R = 6.371×10⁶ m；v₁ = √(GM/R) = 7.910 km/s（教材 7.9），v₂ = √2·v₁ = 11.187 km/s（教材 11.2），v₃ = √(v₂² + (√2−1)²v公²) = 16.65 km/s（教材 16.7，v公 = 29.78 km/s，逃出太阳系需日心速度 vH ≥ √2·v公 = 42.12 km/s）。① 切向发射（发射点 = 近地点）：v = 7.9 圆轨道 T = 84.4 min；9.0 椭圆 e = 0.295、r_a = 1.17×10⁴ km、T = 142.4 min；11.2 抛物线刚好挣脱（v∞ = 0）；13.0 双曲线 v∞ = 6.62 km/s；4.0 落回地面。② 同步卫星用恒星日 T = 86164 s：12 h → r = 2.66×10⁷ m、v = 3.87 km/s；24 h（同步）→ r = 4.216×10⁷ m = 6.62 R、h = 3.579×10⁷ m、v = 3.075 km/s；48 h → r = 6.71×10⁷ m、v = 2.44 km/s。③ 第三宇宙速度：地球系 v∞ = √(v² − v₂²)，日心速度 vH = v公 ± v∞；16.7 顺行 → vH = 42.18 逃出 ✓；16.7 逆行 → 17.38 不能；14 顺行 → 38.20 不能。轨道动画按真实开普勒方程计算，画面比例尺为示意并已在画布标注。',
}

/* ================================================================== */
/* 画布辅助（暗场卡片，与 UniversalGravitationScene 同一套）             */
/* ================================================================== */
function darkPanel(ctx, x, y, w, h, r = 11) {
  rr(ctx, x, y, w, h, r)
  ctx.fillStyle = 'rgba(16,26,44,0.90)'; ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.13)'; ctx.lineWidth = 1.1; ctx.stroke()
}

function drawTopBar(ctx, L, G, title, chips, tip) {
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.55)'
  ctx.shadowBlur = 6
  txt(ctx, title, L.left + 16, L.top + 22, { color: '#FFFFFF', fs: 14.2, weight: 900 })
  ctx.restore()
  let cx = L.left + 16
  const cy = L.top + 44
  const maxX = G.panelX - 10
  ctx.save()
  ctx.font = `800 9.4px ${FONT}`
  chips.forEach((s) => {
    const tw = ctx.measureText(s).width + 18
    if (cx + tw > maxX) return
    rr(ctx, cx, cy - 10, tw, 20, 10)
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 1; ctx.stroke()
    txt(ctx, s, cx + tw / 2, cy + 0.5, { color: '#ECEFF1', fs: 9.4, weight: 800, align: 'center' })
    cx += tw + 6
  })
  ctx.restore()
  ctx.save()
  ctx.font = `700 8.2px ${FONT}`
  const tW = ctx.measureText(tip).width
  ctx.restore()
  if (cx + 10 + tW < maxX) {
    txt(ctx, tip, G.panelX - 12, L.top + 44, { color: '#78909C', fs: 8.2, weight: 700, align: 'right' })
  }
}

function pillDark(ctx, x, y, text, color, fs = 8.6, maxW = 0) {
  ctx.save(); ctx.font = `800 ${fs}px ${FONT}`
  let tw = ctx.measureText(text).width + 20
  let f = fs
  if (maxW && tw > maxW) {
    f = Math.max(6.6, (fs * (maxW - 20)) / (tw - 20))
    ctx.font = `800 ${f}px ${FONT}`
    tw = ctx.measureText(text).width + 20
  }
  ctx.restore()
  rr(ctx, x - tw / 2, y - 11, tw, 22, 11)
  ctx.fillStyle = 'rgba(10,18,32,0.88)'; ctx.fill()
  ctx.strokeStyle = hexA(color, 0.55); ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, text, x, y + 0.5, { color, fs: f, weight: 800, align: 'center' })
}

function drawStepsDark(ctx, x, y, w, title, lines, activeIdx) {
  const lh = 12.8
  const h = 16 + lines.length * lh + 6
  darkPanel(ctx, x, y, w, h)
  txt(ctx, title, x + 12, y + 15, { color: '#FFD54F', fs: 9.6, weight: 900 })
  const maxW = w - 24
  lines.forEach((ln, i) => {
    const on = i === activeIdx
    ctx.save(); ctx.font = `800 8.4px ${FONT}`
    const tw = ctx.measureText(ln).width
    ctx.restore()
    const fs = tw > maxW ? Math.max(6.2, (8.4 * maxW) / tw) : 8.4
    txt(ctx, ln, x + 12, y + 15 + (i + 1) * lh - 0.4, { color: on ? '#FFE082' : '#90A4AE', fs, weight: on ? 900 : 700 })
  })
  return h
}

function drawLiveFormulaDark(ctx, x, y, w, title, live, lines, hint) {
  const lh = 13
  const h = 20 + lines.length * lh + 8
  rr(ctx, x, y, w, h, 11)
  ctx.fillStyle = live ? 'rgba(27,94,32,0.42)' : 'rgba(255,255,255,0.05)'; ctx.fill()
  ctx.strokeStyle = live ? 'rgba(129,199,132,0.85)' : 'rgba(255,255,255,0.12)'; ctx.lineWidth = live ? 1.5 : 1; ctx.stroke()
  txt(ctx, title, x + 11, y + 14, { color: live ? '#C8E6C9' : '#90A4AE', fs: 10, weight: 900 })
  if (!live) {
    txt(ctx, hint, x + w / 2, y + h / 2 + 9, { color: '#607D8B', fs: 8.4, weight: 700, align: 'center' })
    return h
  }
  const maxW = w - 22
  lines.forEach((ln, i) => {
    ctx.save(); ctx.font = `800 8.6px ${MONO}`
    const tw = ctx.measureText(ln).width
    ctx.restore()
    const fs = tw > maxW ? Math.max(6.2, (8.6 * maxW) / tw) : 8.6
    txt(ctx, ln, x + 11, y + 26 + i * lh, { color: i === lines.length - 1 ? '#C8E6C9' : '#A5D6A7', fs, weight: 800, font: MONO })
  })
  return h
}

function drawClipRowsDark(ctx, x, y, w, { title, sub, rows, rowH = 36 }) {
  const h = 20 + (sub ? 12 : 0) + rows.length * rowH + 4
  darkPanel(ctx, x, y, w, h)
  txt(ctx, title, x + 11, y + 14, { color: '#ECEFF1', fs: 9.8, weight: 900 })
  let ry = y + 26
  if (sub) { txt(ctx, sub, x + 11, ry, { color: '#90A4AE', fs: 7.9, weight: 700 }); ry += 12 }
  rows.forEach((r, i) => {
    const yy = ry + i * rowH
    rr(ctx, x + 7, yy, w - 14, rowH - 4, 7)
    ctx.fillStyle = r.done ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.035)'; ctx.fill()
    ctx.strokeStyle = r.done ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.08)'; ctx.lineWidth = 0.9; ctx.stroke()
    ctx.fillStyle = r.done ? r.col : '#455A64'
    rr(ctx, x + 11, yy + 5, 3, rowH - 14, 1.5); ctx.fill()
    txt(ctx, r.title, x + 19, yy + 9.5, { color: r.done ? '#ECEFF1' : '#78909C', fs: 8.6, weight: 900 })
    if (r.done) {
      ctx.save(); ctx.font = `900 ${r.rcol ? 8.0 : 8.0}px ${r.rcol ? FONT : MONO}`
      const tw = ctx.measureText(r.right).width
      ctx.restore()
      const fs = tw > w * 0.52 ? Math.max(6.4, (8.0 * w * 0.52) / tw) : 8.0
      txt(ctx, r.right, x + w - 12, yy + 9.5, { color: r.rcol || '#FFE082', fs, weight: 900, align: 'right', font: r.rcol ? FONT : MONO })
    } else {
      txt(ctx, '待揭晓', x + w - 12, yy + 9.5, { color: '#607D8B', fs: 8.0, weight: 900, align: 'right', font: MONO })
    }
    const line = r.done ? r.line : r.hint
    ctx.save(); ctx.font = `${r.done ? 800 : 700} 7.8px ${r.done ? MONO : FONT}`
    const lw = ctx.measureText(line).width
    ctx.restore()
    const lfs = lw > w - 30 ? Math.max(6.2, (7.8 * (w - 30)) / lw) : 7.8
    txt(ctx, line, x + 19, yy + 22.5, { color: r.done ? '#CFD8DC' : '#607D8B', fs: lfs, weight: r.done ? 800 : 700, font: r.done ? MONO : FONT })
  })
  return h
}

function drawNoteDark(ctx, x, y, w, title, lines) {
  const lh = 12.6
  const h = 20 + lines.length * lh + 8
  darkPanel(ctx, x, y, w, h)
  txt(ctx, title, x + 11, y + 14, { color: '#FFD54F', fs: 9.6, weight: 900 })
  lines.forEach((ln, i) => {
    ctx.save(); ctx.font = `700 8.3px ${FONT}`
    const tw = ctx.measureText(ln).width
    ctx.restore()
    const fs = tw > w - 22 ? Math.max(6.4, (8.3 * (w - 22)) / tw) : 8.3
    txt(ctx, ln, x + 11, y + 27 + i * lh, { color: '#CFD8DC', fs, weight: 700 })
  })
  return h
}

const MISTAKE_V3 = [
  ['v₃ 挣脱地球', '✗ 是逃出太阳系'],
  ['v₂ 逃出太阳系', '✗ 只挣脱地球'],
  ['任意方向都行', '✗ 须顺公转方向'],
  ['v₁ 随高度增大', '✗ 越高 v 越小'],
]
function drawMistakeDark(ctx, x, y, w, lit, rows = MISTAKE_V3, title = '⚠️ 易错辨析（划掉的是错误说法）') {
  const rowH = 24
  const h = 20 + 2 * rowH + 4
  darkPanel(ctx, x, y, w, h)
  txt(ctx, title, x + 11, y + 14, { color: '#ECEFF1', fs: 9.6, weight: 900 })
  rows.forEach((s, i) => {
    const col = i % 2
    const row = Math.floor(i / 2)
    const pw2 = (w - 14) / 2 - 3
    const px2 = x + 7 + col * ((w - 14) / 2)
    const py = y + 21 + row * rowH
    rr(ctx, px2, py, pw2, rowH - 4, 7)
    ctx.fillStyle = lit ? 'rgba(255,235,238,0.14)' : 'rgba(255,255,255,0.04)'; ctx.fill()
    ctx.strokeStyle = lit ? 'rgba(239,154,154,0.55)' : 'rgba(255,255,255,0.08)'; ctx.lineWidth = 0.9; ctx.stroke()
    txt(ctx, s[0], px2 + 7, py + (rowH - 4) / 2, { color: lit ? '#FFCDD2' : '#607D8B', fs: 8.0, weight: 900 })
    txt(ctx, s[1], px2 + pw2 - 6, py + (rowH - 4) / 2, { color: lit ? '#EF9A9A' : '#607D8B', fs: 7.3, weight: 800, align: 'right' })
  })
  return h
}

/* ================================================================== */
/* 第 ① 步：第一宇宙速度（牛顿大炮 + 贴地圆轨道）                       */
/* ================================================================== */
function drawStep0(ctx, L, t) {
  const G = cvGeom(L, { panelW: PW })
  drawCvDarkSpace(ctx, L)
  const cx = G.cx
  const cy = G.cy + 8
  const er = 64
  const r = er * 1.1
  const lx = cx
  const ly = cy - r
  const n = t < T0.GO ? 0 : t < T0.FIRE ? 1 : t < T0.ORBIT ? 2 : t < T0.CONC ? 3 : 4
  drawEarth(ctx, cx, cy, er)
  // 牛顿大炮底座
  rr(ctx, cx - 15, cy - er - 7, 26, 8, 3); ctx.fillStyle = '#78909C'; ctx.fill()
  ctx.save(); ctx.fillStyle = '#546E7A'; ctx.beginPath(); ctx.arc(cx - 10, cy - er - 1, 3, 0, Math.PI * 2); ctx.fill(); ctx.restore()

  // v 不够 → 落回地面（橙色虚线）
  const fall = []
  for (let i = 0; i <= 40; i += 1) {
    const s = i / 40
    const x = r * 0.98 * s
    const y = -r + 0.88 * r * s * s
    const sx = cx + x
    const sy = cy + y
    if (Math.hypot(sx - cx, sy - cy) <= er + 0.5) { fall.push({ x: sx, y: sy }); break }
    fall.push({ x: sx, y: sy })
  }
  if (n >= 2) {
    ctx.save(); ctx.strokeStyle = '#FF8A65'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 4])
    ctx.beginPath(); fall.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.stroke(); ctx.restore()
    const fe = fall[fall.length - 1]
    ctx.save(); ctx.fillStyle = '#FF8A65'; ctx.beginPath(); ctx.arc(fe.x, fe.y, 3, 0, Math.PI * 2); ctx.fill(); ctx.restore()
    drawGvTag(ctx, 'v 小了 → 落回地面', cx + r + 10, cy - 12, '#FF8A65', { fs: 7.6, dark: true, align: 'left' })
  }
  // 轨道（虚线）
  ctx.save(); ctx.strokeStyle = 'rgba(77,208,225,0.35)'; ctx.lineWidth = 1.3; ctx.setLineDash([5, 5])
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke(); ctx.restore()

  // 轨道点亮
  const u = clamp01((t - T0.FIRE) / (T0.ORBIT - T0.FIRE))
  if (n >= 2 && u > 0) {
    const a0 = -Math.PI / 2
    const a = a0 + Math.PI * 2 * u
    ctx.save(); ctx.strokeStyle = '#4DD0E1'; ctx.lineWidth = 2.6; ctx.lineCap = 'round'
    ctx.beginPath(); ctx.arc(cx, cy, r, a0, a); ctx.stroke(); ctx.restore()
    const px = cx + r * Math.cos(a)
    const py = cy + r * Math.sin(a)
    const ang = Math.atan2(Math.cos(a), -Math.sin(a))
    drawGvArrow(ctx, px + Math.cos(ang) * 9, py + Math.sin(ang) * 9, px + Math.cos(ang) * 32, py + Math.sin(ang) * 32, '#4DD0E1', 2.0, 6)
    drawSatellite(ctx, px, py, 4.0, '#FFB300', { dark: true })
  }
  // 半径标注
  ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.1; ctx.setLineDash([3, 3])
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(lx, ly); ctx.stroke(); ctx.restore()
  drawGvTag(ctx, 'r ≈ R = 6 371 km', cx - r - 8, cy + 10, '#FFD54F', { fs: 7.8, dark: true, align: 'right' })
  drawGvTag(ctx, '牛顿大炮（切线发射）', lx, ly - 17, '#FFB74D', { fs: 7.8, dark: true })

  /* ----- 顶部揭晓药丸 ----- */
  const maxW = G.stageW - 6
  if (n >= 1) pillDark(ctx, cx, G.stageTop + 22, '牛顿大炮：从地面沿切线方向发射炮弹，速度越大射得越远', '#FFB74D', 8.8, maxW)
  if (n >= 2) pillDark(ctx, cx, G.stageTop + 46, 'v 不够就落回地面；v = 7.9 km/s 时“绕地球一圈也落不下来”→ 近地圆轨道', '#4DD0E1', 8.8, maxW)
  if (n >= 3) pillDark(ctx, cx, G.stageTop + 70, 'GMm/R² = mv₁²/R → v₁ = √(GM/R) = √(gR) = 7.9 km/s（最大环绕速度）', '#FFD54F', 8.8, maxW)
  if (n >= 4) pillDark(ctx, cx, G.stageTop + 94, `T = 2π√(R³/GM) = ${(orbitFromSpeed(7.9).T / 60).toFixed(1)} min ≈ 85 min（近地卫星绕一圈约 85 分钟）`, '#81C784', 8.8, maxW)

  /* ----- 右侧读数栏 ----- */
  const px = G.panelX
  const pw = G.panelW
  let y = L.top + 16
  y += drawStepsDark(ctx, px, y, pw, '🧭 本步演示', STEP_CANVAS[0], n >= 4 ? 3 : n >= 2 ? 2 : n >= 1 ? 1 : 0) + 8
  y += drawLiveFormulaDark(ctx, px, y, pw, 'GMm/R² = mv₁²/R（实时）', n >= 3, [
    'v₁ = √(GM/R) = √(3.986×10¹⁴ / 6.371×10⁶)',
    '   = 7.910 km/s ≈ 7.9 km/s',
    'T = 2π√(R³/GM) = 84.4 min ≈ 85 min',
  ], '点「▶ 演示」：炮弹终于绕地球飞了起来') + 8
  y += drawClipRowsDark(ctx, px, y, pw, {
    title: '📐 第一宇宙速度（最大环绕速度）',
    rows: [
      { title: '动力学方程', right: 'GMm/R² = mv²/R', line: 'r = R（贴近地面）· 万有引力提供向心力', done: n >= 3, col: '#FFD54F', hint: '演示后揭晓方程' },
      { title: '环绕速度 v₁', right: '7.910 km/s', line: 'v₁ = √(GM/R) = √(gR) = 7.9 km/s', done: n >= 3, col: '#4DD0E1', hint: '演示后揭晓 v₁' },
      { title: '近地卫星周期 T', right: '84.4 min', line: 'T = 2π√(R³/GM) = 5 061 s ≈ 85 min', done: n >= 4, col: '#81C784', hint: '演示后揭晓 T' },
    ],
  }) + 8
  drawNoteDark(ctx, px, y, pw, '💡 想一想：v₁ 为什么是“最大”环绕速度？', [
    '由 GMm/r² = mv²/r 得 v = √(GM/r)：轨道半径 r 越大，',
    '环绕速度 v 越小。贴着地面 r = R 时 r 最小 → v 最大 = 7.9 km/s。',
    '实际卫星轨道在几百 km 以上，速度略小于 7.9 km/s',
    '（如 300 km 高处约 7.7 km/s）；它是发射的最小速度。',
  ])
}

/* ================================================================== */
/* 第 ② 步：第二宇宙速度（椭圆 → 抛物线 → 双曲线）                      */
/* ================================================================== */
function drawStep1(ctx, L, t) {
  const G = cvGeom(L, { panelW: PW })
  drawCvDarkSpace(ctx, L)
  const halfW = G.stageW / 2
  const halfH = (G.stageBot - G.stageTop) / 2
  const halfMin = Math.min(halfW, halfH)
  const rMaxR = 2.45
  const s = halfMin / (rMaxR * 1.04)
  const cx = G.cx
  const cy = G.cy
  const er = s * 0.86
  drawEarth(ctx, cx, cy, er)

  const segs = [
    { o: MODE_ORBITS[0], t0: T1.ELL, t1: T1.ELL1, col: '#4DD0E1' },
    { o: MODE_ORBITS[1], t0: T1.PAR, t1: T1.PAR1, col: '#FFD54F' },
    { o: MODE_ORBITS[2], t0: T1.HYP, t1: T1.HYP1, col: '#FF8A65' },
  ]
  segs.forEach((sg) => {
    const u = clamp01((t - sg.t0) / (sg.t1 - sg.t0))
    if (t < sg.t0) return
    const o = sg.o
    const curve = orbitCurve(o, { rMaxR }).map(ROT)
    const tEnd = o.kind === 'ellipse' ? o.T : orbitTimeAtRadius(o, rMaxR * R_E)
    // 虚线整轨
    drawCvPath(ctx, cx, cy, s, curve, { color: hexA(sg.col, 0.4), lw: 1.3, dash: [4, 4] })
    // 点亮轨迹
    const nPts = 44
    const tr = []
    for (let i = 0; i <= nPts; i += 1) tr.push(ROT(orbitPosNormalized(o, (u * tEnd * i) / nPts)))
    drawCvPath(ctx, cx, cy, s, tr, { color: sg.col, lw: 2.4 })
    // 探测器 + 速度箭头
    const p = ROT(orbitPosNormalized(o, u * tEnd))
    const q = ROT(orbitPosNormalized(o, Math.min(tEnd, u * tEnd + tEnd * 0.006)))
    const px = cx + p.x * s
    const py = cy - p.y * s
    const ang = Math.atan2(-(q.y - p.y), q.x - p.x)
    drawGvArrow(ctx, px + Math.cos(ang) * 9, py + Math.sin(ang) * 9, px + Math.cos(ang) * 30, py + Math.sin(ang) * 30, sg.col, 2.0, 6)
    drawSatellite(ctx, px, py, 4.0, '#FFB300', { dark: true })
  })

  // 发射点（近地点，顶部）
  ctx.save(); ctx.fillStyle = '#FFB74D'; ctx.beginPath(); ctx.arc(cx, cy - s, 3, 0, Math.PI * 2); ctx.fill(); ctx.restore()
  drawGvTag(ctx, '发射点（近地点）', cx + 44, cy - s - 14, '#FFB74D', { fs: 7.6, dark: true })
  if (t >= T1.ELL) {
    const o = MODE_ORBITS[0]
    const apY = cy + (o.ra / R_E) * s
    ctx.save(); ctx.strokeStyle = 'rgba(77,208,225,0.6)'; ctx.lineWidth = 1.1; ctx.setLineDash([3, 3])
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx, apY); ctx.stroke(); ctx.restore()
    ctx.save(); ctx.fillStyle = '#4DD0E1'; ctx.beginPath(); ctx.arc(cx, apY, 2.6, 0, Math.PI * 2); ctx.fill(); ctx.restore()
    drawGvTag(ctx, `远地点 ${(o.raKm / 1e4).toFixed(2)}×10⁴ km`, cx, apY + 13, '#4DD0E1', { fs: 7.6, dark: true })
  }

  /* ----- 顶部药丸 ----- */
  const maxW = G.stageW - 6
  const oE = MODE_ORBITS[0]
  const oH = MODE_ORBITS[2]
  if (t >= T1.ELL) pillDark(ctx, cx, G.stageTop + 22, `9.0 km/s → 椭圆轨道（e = ${oE.e.toFixed(3)}，r_a = ${(oE.raKm / 1e4).toFixed(2)}×10⁴ km，T = ${(oE.T / 60).toFixed(1)} min）`, '#4DD0E1', 8.6, maxW)
  if (t >= T1.PAR) pillDark(ctx, cx, G.stageTop + 46, '11.2 km/s = v₂ → 抛物线：恰好挣脱地球（v∞ = 0）—— 第二宇宙速度', '#FFD54F', 8.6, maxW)
  if (t >= T1.HYP) pillDark(ctx, cx, G.stageTop + 70, `13.0 km/s > v₂ → 双曲线逃逸：v∞ = √(v² − v₂²) = ${oH.vInfKm.toFixed(2)} km/s`, '#FF8A65', 8.6, maxW)
  if (t >= T1.CONC) pillDark(ctx, cx, G.stageTop + 94, 'v₂ = √2·v₁ = √(2GM/R) = 11.2 km/s —— 从地面发射挣脱地球所需的最小速度', '#81C784', 8.6, maxW)

  /* ----- 右侧读数栏 ----- */
  const px = G.panelX
  const pw = G.panelW
  let y = L.top + 16
  const stageIdx = t < T1.ELL ? -1 : t < T1.PAR ? 0 : t < T1.HYP ? 1 : 2
  y += drawStepsDark(ctx, px, y, pw, '🧭 本步演示', STEP_CANVAS[1], stageIdx < 0 ? 0 : stageIdx + 1) + 8
  const live = stageIdx >= 0
  const liveLines = stageIdx <= 0
    ? ['E = ½mv² − GMm/R', `e = v²/v₁² − 1 = ${oE.e.toFixed(3)}`, `r_a = R·v²/(2v₁² − v²) = ${(oE.raKm / 1e4).toFixed(2)}×10⁴ km`]
    : stageIdx === 1
      ? ['E = ½mv₂² − GMm/R = 0', 'v₂ = √2·v₁ = 11.187 km/s', '抛物线：刚好到无穷远，v∞ = 0']
      : ['v∞ = √(v² − v₂²) = 6.62 km/s', `e = 1 + R·v∞²/(GM) = ${oH.e.toFixed(3)}`, `a = GM/v∞² = ${(oH.a / 1e6).toFixed(2)}×10⁶ m`]
  y += drawLiveFormulaDark(ctx, px, y, pw, 'E = ½mv² − GMm/R（实时）', live, liveLines, '点「▶ 演示」：三发炮弹依次出膛') + 8
  y += drawClipRowsDark(ctx, px, y, pw, {
    title: '📐 三个宇宙速度（挣脱地球）',
    rows: [
      { title: '椭圆轨道 9.0 km/s', right: 'e = 0.295 · T = 142.4 min', line: 'v₁ < v < v₂：绕地球椭圆，发射点 = 近地点', done: t >= T1.ELL, col: '#4DD0E1', hint: '看第 1 发炮弹' },
      { title: '第二宇宙速度 v₂', right: '11.2 km/s', line: 'v₂ = √2·v₁ = √(2GM/R) = 11.187 km/s', done: t >= T1.PAR, col: '#FFD54F', hint: '看第 2 发炮弹' },
      { title: '双曲线逃逸 13.0', right: 'v∞ = 6.62 km/s', line: 'v > v₂：v∞ = √(v² − v₂²) = 6.62 km/s，一去不返', done: t >= T1.HYP, col: '#FF8A65', hint: '看第 3 发炮弹' },
    ],
  }) + 8
  drawNoteDark(ctx, px, y, pw, '💡 想一想：为什么 v 越大轨道越“开”？', [
    'v 越大，需要的向心力 mv²/R 越大，引力“不够让它转弯”，',
    '物体就离地球越来越远：圆 → 椭圆 → 抛物线 → 双曲线。',
    'v = v₂ 时总能恰好飞到无穷远、v∞ = 0（抛物线）；',
    'v > v₂ 时到无穷远还有剩余速度 v∞（双曲线）。',
  ])
}

/* ================================================================== */
/* 第 ③ 步：同步卫星                                                    */
/* ================================================================== */
function drawStep2(ctx, L, t) {
  const G = cvGeom(L, { panelW: PW })
  drawCvDarkSpace(ctx, L)
  const halfW = G.stageW / 2
  const halfH = (G.stageBot - G.stageTop) / 2
  const halfMin = Math.min(halfW, halfH)
  const s = halfMin / (SYNC.rOverR * 1.26)
  const er = s
  const Rorb = SYNC.rOverR * s
  const cx = G.cx
  const cy = G.cy + 34
  drawEarth(ctx, cx, cy, er)

  const n = t < T2.GO ? 0 : t < T2.SPIN ? 1 : t < T2.RING ? 2 : t < T2.RAD ? 3 : t < T2.H ? 4 : t < T2.V ? 5 : t < T2.CONC ? 6 : 7
  const uRun = clamp01((t - T2.GO) / (DUR2 - T2.GO - 0.4))

  // 轨道环
  ctx.save(); ctx.strokeStyle = hexA('#BA68C8', 0.35); ctx.lineWidth = 1.4; ctx.setLineDash([5, 5])
  ctx.beginPath(); ctx.arc(cx, cy, Rorb, 0, Math.PI * 2); ctx.stroke(); ctx.restore()

  // 地球自转箭头
  if (n >= 1) {
    const sa = -Math.PI / 2 + Math.PI * 2 * uRun
    drawCvArcArrow(ctx, cx, cy, er + 10, sa - 0.75, sa, '#FFB74D', 2.0, { head: 5 })
    drawGvTag(ctx, '地球自转（西→东）', cx, cy + er + 24, '#FFB74D', { fs: 7.6, dark: true })
  }
  // 卫星 + 轨迹
  const a0 = -Math.PI / 2
  const ang = a0 + Math.PI * 2 * uRun
  if (n >= 2 && uRun > 0.002) {
    ctx.save(); ctx.strokeStyle = '#CE93D8'; ctx.lineWidth = 2.4; ctx.lineCap = 'round'
    ctx.beginPath(); ctx.arc(cx, cy, Rorb, a0, ang); ctx.stroke(); ctx.restore()
  }
  if (n >= 2) {
    const sx = cx + Rorb * Math.cos(ang)
    const sy = cy + Rorb * Math.sin(ang)
    const vx = -Math.sin(ang)
    const vy = Math.cos(ang)
    drawGvArrow(ctx, sx + vx * 9, sy + vy * 9, sx + vx * 30, sy + vy * 30, '#80DEEA', 2.0, 6)
    drawSatellite(ctx, sx, sy, 4.6, '#CE93D8', { dark: true })
    drawGvTag(ctx, '同步卫星', sx + (Math.cos(ang) < 0 ? -18 : 18), sy - 14, '#CE93D8', { fs: 7.6, dark: true })
  }
  // 半径标注
  if (n >= 3) {
    ctx.save(); ctx.strokeStyle = 'rgba(206,147,216,0.7)'; ctx.lineWidth = 1.2; ctx.setLineDash([3, 3])
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Rorb, cy); ctx.stroke(); ctx.restore()
    ctx.save(); ctx.fillStyle = '#CE93D8'; ctx.beginPath(); ctx.arc(cx + Rorb, cy, 2.4, 0, Math.PI * 2); ctx.fill(); ctx.restore()
    drawGvTag(ctx, `r = ${(SYNC.r / 1e7).toFixed(3)}×10⁷ m（≈ ${SYNC.rOverR.toFixed(2)} R）`, cx + Rorb / 2 + 4, cy - 14, '#CE93D8', { fs: 7.8, dark: true })
  }
  // 高度标注
  if (n >= 4) {
    ctx.save(); ctx.strokeStyle = '#FFB74D'; ctx.lineWidth = 1.3; ctx.setLineDash([3, 3])
    ctx.beginPath(); ctx.moveTo(cx, cy + er); ctx.lineTo(cx, cy + Rorb); ctx.stroke(); ctx.restore()
    drawGvArrow(ctx, cx, cy + er + 4, cx, cy + Rorb - 4, '#FFB74D', 1.8, 5.5)
    drawGvArrow(ctx, cx, cy + Rorb - 4, cx, cy + er + 4, '#FFB74D', 1.8, 5.5)
    drawGvTag(ctx, `h = ${(SYNC.hKm / 1e4).toFixed(2)}×10⁴ km`, cx + 30, cy + (er + Rorb) / 2, '#FFB74D', { fs: 7.8, dark: true })
  }
  if (n >= 5) {
    const sx = cx + Rorb * Math.cos(ang)
    const sy = cy + Rorb * Math.sin(ang)
    drawGvTag(ctx, `v = ${SYNC.vKm.toFixed(2)} km/s`, sx, sy + 20, '#80DEEA', { fs: 7.8, dark: true })
  }

  /* ----- 顶部药丸 ----- */
  const maxW = G.stageW - 6
  if (n >= 1) pillDark(ctx, cx, G.stageTop + 22, '同步：卫星绕行周期 = 地球自转周期 T = 23 h 56 min 04 s（恒星日 86164 s）', '#CE93D8', 8.6, maxW)
  if (n >= 2) pillDark(ctx, cx, G.stageTop + 46, 'GMm/r² = m·4π²r/T² → r = ∛(GMT²/4π²) = 4.22×10⁷ m ≈ 6.62 R', '#FFD54F', 8.6, maxW)
  if (n >= 4) pillDark(ctx, cx, G.stageTop + 70, 'h = r − R = 3.58×10⁷ m ≈ 3.6×10⁴ km（约 3.6 万公里）', '#FFB74D', 8.6, maxW)
  if (n >= 5) pillDark(ctx, cx, G.stageTop + 94, 'v = 2πr/T = √(GM/r) = 3.07 km/s（卫星与地球自转同步转一圈）', '#80DEEA', 8.6, maxW)
  if (n >= 7) pillDark(ctx, cx, G.stageBot - 14, '必须：① 赤道平面内 ② 自西向东 ③ 高度约 3.6×10⁴ km —— 同步卫星轨道唯一确定', '#81C784', 8.6, maxW)

  /* ----- 右侧读数栏 ----- */
  const px = G.panelX
  const pw = G.panelW
  let y = L.top + 16
  y += drawStepsDark(ctx, px, y, pw, '🧭 本步演示', STEP_CANVAS[2], n >= 5 ? 3 : n >= 3 ? 2 : n >= 1 ? 1 : 0) + 8
  y += drawLiveFormulaDark(ctx, px, y, pw, 'GMm/r² = m·4π²r/T²（实时）', n >= 2, [
    'r = ∛(GM·T² / 4π²)',
    '  = ∛(3.986×10¹⁴ × 86164² / 4π²)',
    '  = 4.216×10⁷ m ≈ 6.62 R',
  ], '点「▶ 演示」：地球自转，卫星跟上') + 8
  y += drawClipRowsDark(ctx, px, y, pw, {
    title: '📐 同步卫星读数（T = 86164 s）',
    rows: [
      { title: '轨道半径 r', right: '4.22×10⁷ m', line: 'r = ∛(GMT²/4π²) = 4.216×10⁷ m ≈ 6.62 R', done: n >= 3, col: '#CE93D8', hint: '演示后揭晓 r' },
      { title: '离地高度 h', right: '3.58×10⁴ km', line: 'h = r − R = 3.579×10⁷ m ≈ 3.6×10⁴ km', done: n >= 4, col: '#FFB74D', hint: '演示后揭晓 h' },
      { title: '线速度 v', right: '3.07 km/s', line: 'v = 2πr/T = √(GM/r) = 3.075 km/s', done: n >= 5, col: '#80DEEA', hint: '演示后揭晓 v' },
    ],
  }) + 8
  drawNoteDark(ctx, px, y, pw, '💡 想一想：同步卫星为什么必须在赤道上方？', [
    '同步卫星相对地面静止 → 它随地球一起转，圆心必须是地心、',
    '轨道平面与赤道平面重合（否则会相对地面南北摆动）。',
    'T 固定 → r 唯一确定 ≈ 4.22×10⁷ m；h ≈ 3.6×10⁴ km；',
    'v ≈ 3.07 km/s，比第一宇宙速度 7.9 km/s 小（r 越大 v 越小）。',
  ])
}

/* ================================================================== */
/* 第 ④ 步：第三宇宙速度                                                */
/* ================================================================== */
function drawStep3(ctx, L, t) {
  const G = cvGeom(L, { panelW: PW })
  drawCvDarkSpace(ctx, L)
  const halfW = G.stageW / 2
  const halfH = (G.stageBot - G.stageTop) / 2
  const halfMin = Math.min(halfW, halfH)
  const Rorb = halfMin * 0.47
  const sunR = Math.max(14, Rorb * 0.24)
  const cx = G.cx
  const cy = G.cy + 26
  const n = t < T3.GO ? 0 : t < T3.SUN ? 1 : t < T3.EORB ? 2 : t < T3.LAUNCH ? 3 : t < T3.INF ? 4 : t < T3.VH ? 5 : t < T3.ESC ? 6 : 7

  drawCvSun(ctx, cx, cy, sunR, { dark: true })
  drawGvTag(ctx, '太阳', cx, cy + sunR + 13, '#FFD54F', { fs: 7.8, dark: true })
  // 地球公转轨道
  ctx.save(); ctx.strokeStyle = 'rgba(144,164,174,0.75)'; ctx.lineWidth = 1.4; ctx.setLineDash([5, 4])
  ctx.beginPath(); ctx.arc(cx, cy, Rorb, 0, Math.PI * 2); ctx.stroke(); ctx.restore()

  // 地球位置
  const uAll = clamp01((t - T3.GO) / (DUR3 - T3.GO))
  const th0 = -0.9
  const thE = th0 - 1.05 * uAll
  const ex = cx + Rorb * Math.cos(thE)
  const ey = cy + Rorb * Math.sin(thE)
  const er = Math.max(9, Rorb * 0.14)
  drawEarth(ctx, ex, ey, er)
  // 地球公转速度箭头（切向，北极上空俯视：逆时针）
  const vdx = Math.sin(thE)
  const vdy = -Math.cos(thE)
  if (n >= 1) {
    drawGvArrow(ctx, ex + vdx * (er + 3), ey + vdy * (er + 3), ex + vdx * (er + 26), ey + vdy * (er + 26), '#64B5F6', 2.1, 6)
    if (n < 6) drawGvTag(ctx, 'v公 = 29.78 km/s', ex + vdx * (er + 40), ey + vdy * (er + 40), '#64B5F6', { fs: 7.6, dark: true })
  }

  // 探测器（从 LAUNCH 起飞出）
  if (t >= T3.EORB) {
    const uOut = clamp01((t - T3.LAUNCH) / (DUR3 - T3.LAUNCH))
    const rAt = (uu) => Rorb * (1 + 0.92 * Math.pow(uu, 1.15))
    const thAt = (uu) => thE - 0.18 - 0.6 * uu
    ctx.save(); ctx.strokeStyle = '#FFB74D'; ctx.lineWidth = 2.3; ctx.lineCap = 'round'; ctx.beginPath()
    const nP = 40
    for (let i = 0; i <= nP; i += 1) {
      const uu = uOut * (i / nP)
      const rr2 = rAt(uu)
      const tt = thAt(uu)
      const x = cx + rr2 * Math.cos(tt)
      const y = cy + rr2 * Math.sin(tt)
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y)
    }
    ctx.stroke(); ctx.restore()
    const rp = rAt(uOut)
    const tp = thAt(uOut)
    const pxp = cx + rp * Math.cos(tp)
    const pyp = cy + rp * Math.sin(tp)
    const ang = Math.atan2(-Math.cos(tp), Math.sin(tp))
    drawGvArrow(ctx, pxp + Math.cos(ang) * 9, pyp + Math.sin(ang) * 9, pxp + Math.cos(ang) * 30, pyp + Math.sin(ang) * 30, '#FFB74D', 2.0, 6)
    drawSatellite(ctx, pxp, pyp, 4.0, '#FFB300', { dark: true })
    drawGvTag(ctx, n >= 6 ? '探测器（逃出太阳系）' : '探测器（顺地球公转方向）', pxp + 6, pyp - 15, '#FFB74D', { fs: 7.4, dark: true })
  }

  /* ----- 顶部药丸 ----- */
  const maxW = G.stageW - 6
  if (n >= 2) pillDark(ctx, cx, G.stageTop + 22, '要逃出太阳系：在地球轨道处日心速度须 vH ≥ √2·v公 = 42.12 km/s', '#FFD54F', 8.6, maxW)
  if (n >= 4) pillDark(ctx, cx, G.stageTop + 46, `还需地球系 v∞ = (√2 − 1)v公 = ${(V3_INF_NEED / 1000).toFixed(2)} km/s（先挣脱地球 v₂ = 11.2 km/s）`, '#4DD0E1', 8.6, maxW)
  if (n >= 5) pillDark(ctx, cx, G.stageTop + 70, `顺地球公转方向发射：v₃ = √(v₂² + v∞²) = √(11.19² + 12.34²) = ${(V3 / 1000).toFixed(1)} km/s`, '#FF8A65', 8.6, maxW)
  if (n >= 6) pillDark(ctx, cx, G.stageTop + 94, `检验：vH = v公 + v∞ = 29.78 + ${(V3_INF_NEED / 1000).toFixed(2)} = ${(V_ESC_SUN / 1000).toFixed(2)} km/s = √2·v公 → 恰好逃出太阳系 ✓`, '#81C784', 8.6, maxW)

  /* ----- 右侧读数栏 ----- */
  const px = G.panelX
  const pw = G.panelW
  let y = L.top + 16
  y += drawStepsDark(ctx, px, y, pw, '🧭 本步演示', STEP_CANVAS[3], n >= 6 ? 3 : n >= 4 ? 2 : n >= 2 ? 1 : 0) + 8
  y += drawLiveFormulaDark(ctx, px, y, pw, 'v₃ = √(v₂² + v∞²)（实时）', n >= 4, [
    `v∞ = (√2 − 1)·v公 = 0.4142 × ${(V_EARTH_ORBIT / 1000).toFixed(2)} = ${(V3_INF_NEED / 1000).toFixed(2)} km/s`,
    `v₃ = √(11.19² + 12.34²) = ${(V3 / 1000).toFixed(2)} ≈ 16.7 km/s`,
    `vH = 29.78 + 12.34 = ${(V_ESC_SUN / 1000).toFixed(2)} ≥ 42.12 → 逃出 ✓`,
  ], '点「▶ 演示」：探测器随地球出发') + 8
  y += drawClipRowsDark(ctx, px, y, pw, {
    title: '📐 第三宇宙速度（飞出太阳系）',
    rows: [
      { title: '地球公转 v公', right: '29.78 km/s', line: '日心参考系：vH = v公 ± v∞（顺行取 +、逆行取 −）', done: n >= 1, col: '#64B5F6', hint: '演示后揭晓 v公' },
      { title: '所需地球系 v∞', right: '12.34 km/s', line: 'v∞ = (√2 − 1)v公 = 12.336 km/s', done: n >= 4, col: '#4DD0E1', hint: '演示后揭晓 v∞' },
      { title: '第三宇宙速度 v₃', right: '16.7 km/s', line: 'v₃ = √(v₂² + v∞²) = 16.65 km/s（顺行发射）', done: n >= 5, col: '#FF8A65', hint: '演示后揭晓 v₃' },
    ],
  }) + 8
  drawMistakeDark(ctx, px, y, pw, n >= 7, MISTAKE_V3, '⚠️ 易错辨析（划掉的是错误说法）')
}

function drawScene(ctx, L, step, t) {
  const G = cvGeom(L, { panelW: PW })
  if (step === 0) drawStep0(ctx, L, t)
  else if (step === 1) drawStep1(ctx, L, t)
  else if (step === 2) drawStep2(ctx, L, t)
  else drawStep3(ctx, L, t)
  drawTopBar(ctx, L, G, TOP_TITLE[step], CHIPS[step], RIGHT_TIP)
}

/* ================================================================== */
/* React 组件                                                          */
/* ================================================================== */
export default function CosmicVelocityScene() {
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

  useEffect(() => {
    if (tab !== 1) return undefined
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    let last = performance.now()
    const loop = (now) => {
      const s = S.current
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      if (s.run) {
        s.t += dt
        const dur = DUR[s.step] || 0
        if (s.t >= dur) s.t = dur
      }
      const done = s.run && s.t >= DUR[s.step]
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      if (w && h) {
        const dpr = Math.min(devicePixelRatio || 1, 2)
        const cw = Math.round(w * dpr)
        const ch = Math.round(h * dpr)
        if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch }
        const L = cvLayout(w, h)
        const sc = L.k * dpr
        ctx.save()
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        ctx.setTransform(sc, 0, 0, sc, canvas.width / 2, canvas.height / 2)
        try {
          drawScene(ctx, L, s.step, s.t)
        } catch (err) {
          ctx.fillStyle = '#B71C1C'
          ctx.font = '12px sans-serif'
          ctx.fillText(String(err && err.message ? err.message : err), -320, -200)
        }
        ctx.restore()
      }
      if (s.run && done && !s.dinged) {
        s.dinged = true
        ding(1)
      }
      const key = `${s.step}|${done ? 1 : 0}|${s.run ? 1 : 0}|${Math.floor(s.t * 10)}`
      if (key !== lastKey.current) {
        lastKey.current = key
        flushSync(bump)
      }
      animRef.current = requestAnimationFrame(loop)
    }
    animRef.current = requestAnimationFrame(loop)
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current)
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
  const done = s.run && s.t >= DUR[step]
  const running = s.run && !done
  const t = s.t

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
    '▶ 演示：牛顿大炮 —— 7.9 km/s 的贴地圆轨道',
    '▶ 演示：9.0 椭圆 → 11.2 抛物线 → 13.0 双曲线',
    '▶ 演示：同步卫星 —— 轨道半径、高度与速度',
    '▶ 演示：16.7 km/s 怎样飞出太阳系',
  ]
  const PRIMARY_RUN = [
    '正在演示：炮弹沿地面切线发射，绕地球飞起来…',
    '正在演示：三发炮弹依次出膛，轨道越来越“开”…',
    '正在演示：地球自转，卫星同步跟上…',
    '正在演示：地球带着探测器绕太阳公转…',
  ]
  const primaryLabel = !s.run ? PRIMARY_IDLE[step] : done ? '↺ 再演示一次' : PRIMARY_RUN[step]

  // 侧栏 live 卡（3 项；不提前剧透）
  let liveItems
  if (step === 0) {
    const n = t < T0.GO ? 0 : t < T0.FIRE ? 1 : t < T0.ORBIT ? 2 : t < T0.CONC ? 3 : 4
    liveItems = [
      ['状态', n === 0 ? '待播放' : t < T0.FIRE ? '炮弹发射…' : t < T0.ORBIT ? '绕地球飞行…' : '读数完成', n >= 2 ? COL.green : COL.orange],
      ['v₁ = √(GM/R)', n >= 3 ? '7.910 km/s' : '—', n >= 3 ? COL.blue : COL.gray],
      ['近地卫星 T', n >= 4 ? '84.4 min' : '—', n >= 4 ? COL.purple : COL.gray],
    ]
  } else if (step === 1) {
    const k = t < T1.ELL ? -1 : t < T1.PAR ? 0 : t < T1.HYP ? 1 : 2
    liveItems = [
      ['当前轨道', k < 0 ? '待播放' : ['椭圆', '抛物线', '双曲线'][k], k >= 0 ? COL.green : COL.orange],
      ['发射速度 v', k < 0 ? '—' : ['9.0', '11.2', '13.0'][k] + ' km/s', k >= 0 ? COL.blue : COL.gray],
      ['地球系 v∞', k < 0 ? '—' : k < 2 ? '0（未挣脱 / 刚好挣脱）' : '6.62 km/s', k >= 0 ? COL.purple : COL.gray],
    ]
  } else if (step === 2) {
    const n = t < T2.GO ? 0 : t < T2.SPIN ? 1 : t < T2.RING ? 2 : t < T2.RAD ? 3 : t < T2.H ? 4 : t < T2.V ? 5 : 6
    liveItems = [
      ['轨道半径 r', n >= 3 ? '4.22×10⁷ m' : '—', n >= 3 ? COL.blue : COL.gray],
      ['离地高度 h', n >= 4 ? '3.58×10⁴ km' : '—', n >= 4 ? COL.orange : COL.gray],
      ['线速度 v', n >= 5 ? '3.07 km/s' : '—', n >= 5 ? COL.purple : COL.gray],
    ]
  } else {
    const n = t < T3.GO ? 0 : t < T3.SUN ? 1 : t < T3.EORB ? 2 : t < T3.LAUNCH ? 3 : t < T3.INF ? 4 : t < T3.VH ? 5 : t < T3.ESC ? 6 : 7
    liveItems = [
      ['地球系 v∞', n >= 4 ? '12.34 km/s' : '—', n >= 4 ? COL.blue : COL.gray],
      ['日心速度 vH', n >= 6 ? '42.12 km/s' : '—', n >= 6 ? COL.orange : COL.gray],
      ['逃出太阳系', n >= 6 ? '能 ✓' : '—', n >= 6 ? COL.green : COL.gray],
    ]
  }

  const footNote = compact
    ? '口径：v₁ = √(GM/R) = 7.910 km/s（教材 7.9）、v₂ = √2·v₁ = 11.187（11.2）、v₃ = √(v₂²+(√2−1)²v公²) = 16.65（16.7）；同步卫星 T = 86164 s → r = 4.216×10⁷ m、h = 3.579×10⁷ m、v = 3.075 km/s'
    : `口径：人教 2019 必修二 7.4《宇宙航行》。GM = 3.986004×10¹⁴ m³/s²，R = 6.371×10⁶ m；v₁ = √(GM/R) = ${(V1 / 1000).toFixed(3)} km/s（教材 7.9），v₂ = √2·v₁ = ${(V2 / 1000).toFixed(3)} km/s（教材 11.2），v₃ = √(v₂² + (√2−1)²v公²) = ${(V3 / 1000).toFixed(2)} km/s（教材 16.7，v公 = ${(V_EARTH_ORBIT / 1000).toFixed(2)} km/s）。① 切向发射（发射点 = 近地点）：v = 7.9 圆轨道 T = 84.4 min；9.0 椭圆 e = 0.295、r_a = ${(MODE_ORBITS[0].raKm / 1e4).toFixed(2)}×10⁴ km、T = ${(MODE_ORBITS[0].T / 60).toFixed(1)} min；11.2 抛物线刚好挣脱（v∞ = 0）；13.0 双曲线 v∞ = ${MODE_ORBITS[2].vInfKm.toFixed(2)} km/s；4.0 落回地面。② 同步卫星用恒星日 T = 86164 s：r = ${(SYNC.r / 1e7).toFixed(3)}×10⁷ m = ${SYNC.rOverR.toFixed(2)} R、h = ${(SYNC.hKm / 1e4).toFixed(2)}×10⁴ km、v = ${SYNC.vKm.toFixed(3)} km/s；12 h → r = 2.66×10⁷ m、v = 3.87 km/s；48 h → r = 6.71×10⁷ m、v = 2.44 km/s。③ 第三宇宙速度：地球系 v∞ = √(v² − v₂²)，日心速度 vH = v公 ± v∞，逃出需 vH ≥ √2·v公 = ${(V_ESC_SUN / 1000).toFixed(2)} km/s（v∞ 需 ${(V3_INF_NEED / 1000).toFixed(2)} km/s）。轨道动画按真实开普勒方程（椭圆偏近点角 / 抛物线 Barker / 双曲线双曲开普勒）计算，画面为示意并已在画布标注。`
  const title = '三大宇宙速度与同步卫星'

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
        <NbCosmicVelocityLab key={labKey} />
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
              <div style={{ minWidth: 0 }}>
                <div style={{ ...styles.panelTitle, ...(compact ? { fontSize: 14.5, whiteSpace: 'nowrap' } : null) }}>{compact ? '三大宇宙速度' : '🚀 三大宇宙速度与同步卫星'}</div>
                <div style={{ ...styles.panelSub, ...(compact ? { fontSize: 10, whiteSpace: 'nowrap' } : null) }}>{compact ? 'v₁ 7.9 · v₂ 11.2 · v₃ 16.7 km/s' : '人教版必修二 7.4 · v₁ = 7.9 km/s · v₂ = 11.2 km/s · v₃ = 16.7 km/s · 同步卫星'}</div>
              </div>
              <span style={{ ...styles.badge, ...(compact ? { fontSize: 9.2, padding: '3px 7px' } : null) }}>增强 · 模型定量</span>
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
                  <b style={{ color, fontWeight: 800, fontSize: compact ? 10.2 : 13.2, whiteSpace: 'normal', lineHeight: 1.35 }}>{v}</b>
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

          <div style={{ ...styles.sideFooter, ...(compact ? { padding: '6px 12px 8px' } : null) }}>
            <button
              type="button"
              style={{ ...styles.primary, ...(compact ? { fontSize: 12.5, padding: '7px 10px' } : null), ...(running ? styles.busy : null) }}
              disabled={running}
              onClick={primaryFn}
            >
              {primaryLabel}
            </button>
            <div style={{ ...styles.footNote, ...(compact ? { fontSize: 9.5 } : null) }}>{footNote}</div>
          </div>
        </aside>
      </div>
    </SceneShell>
  )
}

function Section({ title, color, children }) {
  return (
    <section style={styles.section}>
      <div style={{ ...styles.sectionTitle, color }}>
        <span style={{ ...styles.sectionBar, background: color }} />
        {title}
      </div>
      <div style={styles.sectionBody}>{children}</div>
    </section>
  )
}

/* ================================================================== */
/* 样式（全幅场景画布 + 加宽侧栏，与 UniversalGravitationScene 同一套）   */
/* ================================================================== */
const styles = {
  workspace: { display: 'flex', width: '100%', height: '100%', minHeight: 0, position: 'relative', background: '#F8FAFC' },
  workspaceStack: { flexDirection: 'column' },
  demoPane: { position: 'relative', flex: '1 1 auto', minWidth: 0, minHeight: 0, padding: 8, boxSizing: 'border-box', display: 'flex', flexDirection: 'column' },
  demoPaneStack: { flex: '0 0 auto', height: '38vh', minHeight: 250 },
  canvasWrap: { position: 'relative', flex: '1 1 auto', minHeight: 0 },
  canvasAbs: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', display: 'block', borderRadius: 14, background: '#070D1A', touchAction: 'none', boxShadow: '0 2px 12px rgba(30,60,90,0.10)' },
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
  panelHead: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10, marginBottom: 14 },
  panelTitle: { fontSize: 18, fontWeight: 900, color: '#1E2A32', letterSpacing: 0.2, lineHeight: 1.35 },
  panelSub: { fontSize: 12.5, color: '#78909C', marginTop: 4, lineHeight: 1.5 },
  badge: { fontSize: 11, fontWeight: 700, color: '#6A1B9A', background: '#F3E5F5', borderRadius: 999, padding: '4px 10px', whiteSpace: 'nowrap', flex: '0 0 auto' },
  stepRow: { display: 'flex', gap: 7, marginBottom: 14, flexWrap: 'wrap' },
  stepBtn: { flex: '1 1 21%', border: '1px solid #D5DEE6', background: '#F8FAFC', color: '#546E7A', borderRadius: 10, padding: '9px 4px', fontSize: 12.5, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' },
  stepOn: { flex: '1 1 21%', border: '1px solid #FB8C00', background: 'linear-gradient(180deg,#FFF8EF,#FFEFD6)', color: '#E65100', borderRadius: 10, padding: '9px 4px', fontSize: 12.5, fontWeight: 800, cursor: 'pointer', whiteSpace: 'nowrap', boxShadow: '0 2px 8px rgba(251,140,0,0.18)' },
  section: { borderTop: '1px solid #EEF2F6', padding: '11px 0 7px' },
  sectionTitle: { display: 'flex', alignItems: 'center', gap: 7, fontSize: 13.8, fontWeight: 800, letterSpacing: 0.3, marginBottom: 6 },
  sectionBar: { width: 4, height: 14, borderRadius: 2, flex: '0 0 auto' },
  sectionBody: { fontSize: 13.5, lineHeight: 1.8, color: '#37474F', whiteSpace: 'pre-wrap' },
  ol: { margin: 0, paddingLeft: 20 },
  ul: { margin: 0, paddingLeft: 19 },
  liveCard: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, background: 'linear-gradient(180deg,#F8FBFF,#F1F6FB)', border: '1px solid #DFE9F3', borderRadius: 12, padding: '11px 13px', marginTop: 2, marginBottom: 4 },
  liveCardCompact: { gridTemplateColumns: 'repeat(3, 1fr)', padding: '7px 9px', gap: 6 },
  liveItem: { display: 'flex', flexDirection: 'column', gap: 3, fontSize: 11.5, color: '#78909C', minWidth: 0 },
  railBtn: { border: '1px solid #CFD8DC', background: 'rgba(255,255,255,0.92)', color: '#546E7A', borderRadius: 999, padding: '5px 10px', fontSize: 11, cursor: 'pointer', whiteSpace: 'nowrap', boxShadow: '0 1px 4px rgba(38,50,56,0.08)' },
  railOn: { border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', fontWeight: 700 },
  railGo: { border: '1px solid #FB8C00', background: 'rgba(255,243,224,0.95)', color: '#E65100', fontWeight: 700 },
  primary: { width: '100%', border: '1px solid #FB8C00', background: 'linear-gradient(180deg,#FFF8EC,#FFEFD6)', color: '#E65100', borderRadius: 11, padding: '12px 10px', fontSize: 14.5, fontWeight: 800, cursor: 'pointer', boxShadow: '0 2px 10px rgba(251,140,0,0.16)', lineHeight: 1.45 },
  busy: { opacity: 0.62, cursor: 'default' },
  footNote: { marginTop: 8, fontSize: 11, lineHeight: 1.6, color: '#90A4AE', textAlign: 'left' },
}