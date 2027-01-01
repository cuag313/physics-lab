/**
 * AtmosphericPressureScene.jsx — 「大气压强」场景（Tab1 三小类四步演示 + Tab2 自己动手）
 *
 * Tab1 分三个小类（用户要求 Tab1 内分三个小类，每个小类各自 4 步演示 + 右侧六栏 RichText）：
 *   A 托里拆利实验（水银气压计 / 大气压的测量）
 *      ① 认器材（水银槽 / 玻璃管 / 水银 / 刻度尺逐项点亮）
 *      ② 降到 760 mm（灌满 1 m 玻璃管 → 放开 → 下降 → 停在 760.2 mm，管顶真空）
 *      ③ 粗细 / 倾斜（Ø8/16/24 mm 管径 h 不变；倾斜 0→30°，h 不变、斜长 L 变长）
 *      ④ 易错辨析（斜长≠竖直高度 / 粗管≠更高 / 混入空气偏小）
 *   B 海拔与气压（海拔越高气压越低）
 *      ① 情境（同一只气压计从海平面带到珠峰，读数会变吗？）
 *      ② 逐档升高（0 → 3000 → 6000 → 8848 → 9000 m，读数同步变化）
 *      ③ 读数据（ISA 曲线 + 5 个海拔的读数）
 *      ④ 应用与易错（高原煮饭用高压锅；12 m/mmHg 只是近地面近似）
 *   C 马德堡半球（大气压存在且很大）
 *      ① 历史与器材（1654 年、直径 35.5 cm、每边 8 匹共 16 匹马）
 *      ② 抽成真空（球内 101.3 → 0 kPa，外部大气压箭头压紧半球）
 *      ③ 算一算（S = πR² = 0.1257 m²，Δp = 101325 Pa，F ≈ 12733 N ≈ 12.7 kN）
 *      ④ 易错辨析（是“压”不是“吸”；F ∝ R²；不真空则 F 变小）
 * 画法统一来自 atmosphericRig.js（托里拆利 0.34 px/mm、马德堡 3.2 px/cm，1:1 实物折算）；
 * 物理口径统一来自 atmosphericModel.js。右侧六栏 RichText 关键文字 **加粗**（每段 ≤2 处）。
 */
import React, { useEffect, useRef, useState } from 'react'
import SceneShell from '../ui/SceneShell'
import { useStageLayout } from '../utils/stageLayout'
import RichText from '../ui/RichText'
import NbAtmosphericLab from './NbAtmosphericLab'
import { useHideMobileFit } from '../ui/MobileZoom'
import {
  altitudeInfo, altitudePressurePa, formatKpa, formatHgMm, formatMmH, formatAlt, ALT_DEMO_STAGES, AIR_LEAK_PA,
} from './atmosphericModel'
import {
  drawAtmRoom, drawTorricelli, drawAltSky, drawAltitudeScene, drawAltitudeCurve,
  drawMagdeburg, drawMagPump, drawMagHistory, MAG_PPC,
} from './atmosphericRig'
import { card, txt, rr, tagC } from './densityRig'

const DESIGN_W = 720
const DESIGN_H = 480
const MONO = 'Consolas, "Courier New", monospace'
const C_RED = '#C62828'
const C_BLUE = '#1565C0'
const C_TEAL = '#00695C'
const C_PURPLE = '#6A1B9A'
const C_ORANGE = '#E65100'
const C_GREEN = '#2E7D32'

const SUBS = [
  { key: 'torricelli', pill: 'A 托里拆利', name: '托里拆利实验' },
  { key: 'altitude', pill: 'B 海拔与气压', name: '海拔与气压' },
  { key: 'magdeburg', pill: 'C 马德堡半球', name: '马德堡半球' },
]

const STEPS = {
  torricelli: [
    { short: '① 认器材', name: '认器材' },
    { short: '② 降到760', name: '水银柱降到 760 mm' },
    { short: '③ 粗细/倾斜', name: '管径与倾斜' },
    { short: '④ 易错辨析', name: '易错辨析' },
  ],
  altitude: [
    { short: '① 情境', name: '情境提问' },
    { short: '② 逐档升高', name: '逐档升高海拔' },
    { short: '③ 读数据', name: '读数据找规律' },
    { short: '④ 应用易错', name: '应用与易错' },
  ],
  magdeburg: [
    { short: '① 历史器材', name: '历史与器材' },
    { short: '② 抽成真空', name: '抽成真空' },
    { short: '③ 算一算', name: '算一算拉力' },
    { short: '④ 易错辨析', name: '易错辨析' },
  ],
}

/* 每类 4 步的时长（秒） */
const DUR = {
  torricelli: [4.2, 6.2, 7.2, 6.4],
  altitude: [4.0, 8.0, 5.4, 5.0],
  magdeburg: [4.6, 6.0, 7.0, 6.2],
}

/* ==================== 六栏 RichText（每小类一套；每段 ** 加粗 ≤2 处） ==================== */
const LESSON = {
  torricelli: {
    purpose: '测定**大气压强**的值，认识**托里拆利实验**（水银气压计）。',
    principle: '管内水银柱产生的压强等于大气压：**p外 = ρ汞 g h**（管内真空时）。\nρ汞 = 13.6×10³ kg/m³，g = 9.8 N/kg → h = p外/(ρg) = 101325/(13600×9.8) ≈ **0.760 m = 760 mm**。\n水银柱高度是**竖直高度差 h**：倾斜时斜长 L = h/cosθ 变长，但 h 不变。',
    apparatus: '**水银槽**（Ø200 mm）、**玻璃管**（长 1000 mm、内径 Ø16 mm，一端封闭）、**水银**（ρ = 13.6×10³ kg/m³）、**刻度尺**（0–100 cm）。',
    guide: [
      [
        '逐项点亮器材：**水银槽 → 玻璃管 → 水银 → 刻度尺**。',
        '玻璃管**灌满水银**，堵住管口倒插进槽内（管口没入液面下约 26 mm），放开手指。',
        '管内水银下降后**停在 760 mm**：管顶空出的一段是**真空**。',
      ],
      [
        '灌满 1 m 玻璃管 → 放开 → 管内水银下降。',
        '下降过程：重力使水银下落，大气压从槽面托住液柱，**越降越慢**。',
        '最后停在 **760.2 mm**（课本记 760 mm）：它产生的压强正好等于 1 标准大气压。',
      ],
      [
        '**换管径**：Ø8 → Ø16 → Ø24 mm（管长都是 1000 mm）→ h 都是 760.2 mm。',
        '**倾斜玻璃管**：θ 0° → 30° → 竖直高度 h 不变，斜长 L = h/cosθ 变长。',
        '结论：h 只由 **p外、ρ汞、g** 决定，与管径、倾斜无关。',
      ],
      [
        '✗ 倾斜时变长的是**斜长 L**，大气压仍按竖直高度 h 算，**不能读 L**。',
        '✗ 换粗管水银变多，**液柱高度不变**——h 与管粗细无关。',
        '✗ 管内混入空气：p外 = p气 + ρgh → h 变小（示意 p气 = 20 kPa → h = 610.2 mm），**测得值偏小**。',
      ],
    ],
    notes: [
      [
        '水银有毒：实验在通风处进行，洒落用硫粉覆盖；课堂教学可用**水银气压计**代替。',
        '管顶必须是**真空**、管口**不能离开液面**，否则空气进入 → h 变小。',
      ],
      [
        '**倒插时堵住管口**，管口没入液面以下再放开。',
        '读数时视线与**管内水银面齐平**，量槽内液面到管内液面的竖直高度。',
      ],
      [
        '**只改一个条件**：换管径时不倾斜，倾斜时管径不变。',
        '倾斜角 ≤ 35°：p外 105 kPa 时斜长最大 ≈ 962 mm，仍小于管长 1000 mm，管顶仍是真空。',
      ],
      [
        '判断依据：**p外 = p气 + ρgh**（管内无空气时 p气 = 0）。',
        '长管装水做实验：h = p外/(ρ水 g) ≈ **10.3 m**，所以用水银而不用水。',
      ],
    ],
    conclusion: [
      '**大气压强**托住 760 mm 高的水银柱：p₀ = ρ汞 g h₀ = **1.013×10⁵ Pa**（标准大气压）。',
      '1 标准大气压 = **760 mmHg** = **1.013×10⁵ Pa**（101.325 kPa）。',
      '托里拆利实验：**h 与管径、倾斜无关**；h = p外/(ρ汞 g)。',
      '混入空气 → **测得值偏小**；管口离开液面 → 水银柱下降到底（管内外液面相平）。',
    ],
    foot: '口径：ρ汞 = 13.6×10³ kg/m³，g = 9.8 N/kg → 1 mmHg = 133.28 Pa；p外 = 101.325 kPa → h₀ = 760.24 mm（课本记 760 mm）；p外 = ρgh + p气（真空时 p气 = 0）；倾斜角 ≤ 35° 时斜长 L ≤ 961.8 mm ＜ 管长 1000 mm',
  },
  altitude: {
    purpose: '探究**大气压随海拔**的变化规律，解释高原气压低的现象。',
    principle: '大气压是**空气的重力**产生的：海拔越高，上方空气柱越短、空气越稀薄 → **气压越低**。\n国际标准大气（ISA，海平面 15 ℃）：p(h) = 101325·(1 − 2.25577×10⁻⁵·h)^5.25588（0–11 km）。\n近地面约 **每升高 10–12 m 降 1 mmHg**，但越高降得越慢（不是线性）。',
    apparatus: '**水银气压计**（挂板式，0–100 kPa，可读 mmHg）、**海拔标尺**（0–9000 m）、**高山情境**（海平面、黄山、拉萨、珠峰）。',
    guide: [
      [
        '同一只气压计从**海平面**（0 m）带到高山：只改海拔。',
        '气压计挂板 0–100 kPa（0–760 mmHg），左侧海拔标尺与小旗指示当前海拔。',
        '问题：海拔越高，读数**变大还是变小**？',
      ],
      [
        '海拔逐档升高：0 → 3000 → 6000 → 8848 → 9000 m。',
        '同时读气压计：**101.3 → 70.1 → 47.2 → 31.4 → 30.7 kPa**。',
        '海拔升高，水银柱高度**单调降低**（760 → 526 → 354 → 236 → 231 mmHg）。',
      ],
      [
        '读出各海拔气压：3000 m → 70.1 kPa；6000 m → 47.2 kPa；8848 m → 31.4 kPa。',
        '6000 m 处气压约为海平面的 **46.6%**；珠峰峰顶约 **31%**。',
        '气压随海拔**升高而降低**，且低处降得快、高处降得慢。',
      ],
      [
        '✓ 规律：**海拔越高，大气压越低**（不是越高越大）。',
        '✗ 口诀「每 12 m 降 1 mmHg」只适合近地面：珠峰 8848 m 实际 236 mmHg，按线性会错算成 22 mmHg。',
        '✓ 应用：高原煮饭用**高压锅**；吸管、拔火罐、钢笔吸墨都靠**大气压**。',
      ],
    ],
    notes: [
      [
        '只改**海拔**一个量：同一只气压计、温度按 ISA 15 ℃ 不变。',
        '实际大气压还受天气影响，本实验用 **ISA 标准大气模型**。',
      ],
      [
        '读数随海拔变化**要等稳定**（抬升过程有过渡）。',
        '海拔单位 m；气压同时显示 kPa 与 mmHg（1 mmHg = 133.28 Pa）。',
      ],
      [
        '用**等间距海拔**（0/3000/6000/9000 m）看数值变化快慢。',
        'ISA 是标准模型：真实气压随天气有 ±数 kPa 波动。',
      ],
      [
        '记住因果链：**高海拔 → 低气压 → 水的沸点低**。',
        '760 mmHg 是 1 标准大气压的常用记法；按 g = 9.8 算得 760.24 mmHg。',
      ],
    ],
    conclusion: [
      '大气压随海拔升高而**降低**：空气柱变短、变稀薄 → 压强变小。',
      '标准大气下：0 m 101.3 kPa；3000 m 70.1 kPa；6000 m 47.2 kPa；8848 m 31.4 kPa。',
      '**海拔越高，大气压越低**（递减，且高处降得慢）。',
      '高原气压低 → 水的沸点低 → 用**高压锅**；海拔越高，空气越稀薄。',
    ],
    foot: '口径：国际标准大气 ISA（海平面 15 ℃，0–11 km）：p(h) = 101325·(1 − 2.25577×10⁻⁵·h)^5.25588；0 m 101.3 kPa/760 mmHg、3000 m 70.1/526、6000 m 47.2/354、8848 m 31.4/236、9000 m 30.7/231；实际气压随天气有 ±数 kPa 波动',
  },
  magdeburg: {
    purpose: '证明**大气压存在且很大**，会用 **F = Δp·S** 估算拉开马德堡半球所需的力。',
    principle: '两半球合拢抽成真空后，外面的大气压从四面八方把半球**压紧**：F = Δp·S = (p外 − p内)·πR²。\nR = 20 cm、真空：S = πR² ≈ 0.1257 m²，Δp ≈ 101325 Pa → F ≈ **1.27×10⁴ N ≈ 12.7 kN**。\n半径 ×2 → 面积 ×4 → 压力 ×4，故 **F ∝ R²**。',
    apparatus: '**马德堡半球**（铜质空心半球，可换 R = 10 / 20 / 30 cm）、**橡胶密封圈**、**抽气筒**（带软管接气阀）、**拉力装置 / 马**。',
    guide: [
      [
        '1654 年，德国马德堡市市长**格里克**当众表演。',
        '两只直径 **35.5 cm** 的空心铜半球合拢抽成真空，每边 **8 匹马**共 16 匹向两边拉。',
        '结果：两半球被大气压紧紧压住，**16 匹马才拉开**。',
      ],
      [
        '合上两半球，装好密封圈，抽气筒接到右半球气阀。',
        '抽气：球内气压 101.3 kPa → **0 kPa（真空）**，紫色空气分子逐渐被抽走。',
        '抽气后，外部大气压从四面八方把半球**压紧**（蓝色箭头）。',
      ],
      [
        '受力面积：S = πR² = π×(0.20 m)² ≈ **0.1257 m²**。',
        '压强差：Δp = p外 − p内 = 101325 − 0 = **101325 Pa**。',
        'F = Δp·S ≈ 101325×0.1257 ≈ **12733 N ≈ 12.7 kN**（约 1.27 t 物体的重力）。',
      ],
      [
        '✓ 半球不是被“吸”住的：是**外部大气压**把它们压在一起（内部真空没有气体压）。',
        '✗ 半径 ×2，拉力不是 ×2：面积 ×4 → **拉力 ×4**（F ∝ R²）：R = 10/20/30 cm → 3.2/12.7/28.6 kN。',
        '✗ 没抽成真空也能拉开：Δp = p外 − p内 变小，所需拉力 F = Δp·S 变小。',
      ],
    ],
    notes: [
      [
        '**历史事实**：1654 年、马德堡、直径 35.5 cm、每边 8 匹共 16 匹马。',
        '16 匹马是历史事件，不等于理论最小拉力（与实际密封、摩擦、马匹有关）。',
      ],
      [
        '抽气前先**检查气密性**：密封圈要压紧，软管接紧气阀。',
        '**球内不能有空气**：抽得越空 Δp 越大，F 越大。',
      ],
      [
        '半径用 m 代入：R = 20 cm = **0.20 m**；1 cm² = 10⁻⁴ m²。',
        '这是**理想模型**：F 是拉开所需最小拉力，不计密封圈摩擦、半球自重；吨按 g = 10 N/kg 折算。',
      ],
      [
        '结论的适用条件：**大气压存在且很大**，来自 p外 = 1.013×10⁵ Pa。',
        '液体沸点随气压降低而降低：高原气压低 → 水的沸点低于 100 ℃。',
      ],
    ],
    conclusion: [
      '大气压**存在且很大**：马德堡半球实验直接证明了大气压的巨大压力。',
      '抽成真空后，外部大气压把两半球压紧：**Δp = p外 ≈ 101.3 kPa**。',
      'F = Δp·S = (p外 − p内)·πR²；标准大气压、R = 20 cm、真空 → **F ≈ 1.27×10⁴ N ≈ 12.7 kN**。',
      '大气压很大：**F ∝ R²（S）**，与球内气压 p内 有关（p内 ↑ → Δp ↓ → F ↓）。',
    ],
    foot: '口径：p外 = 101.325 kPa，F = Δp·S = (p外 − p内)·πR²（拉开最小拉力，理想模型不计摩擦）；R = 20 cm 真空：S = 1256.64 cm² = 0.1257 m²，F = 12732.8 N ≈ 12.7 kN；R = 10/30 cm → 3183 N / 28649 N；吨按 g = 10 N/kg 折算；历史：1654 年、直径 35.5 cm、每边 8 匹共 16 匹马',
  },
}

const HANDS_ON = {
  goal: '用托里拆利装置、水银气压计、马德堡半球三张实验台，自己探究大气压的测量（p = ρgh）、大气压随海拔的变化（ISA 模型）、大气压的大小（F = Δp·S）',
  apparatus: [
    '托里拆利装置：水银槽（Ø200 mm）、玻璃管（1000 mm，内径 Ø8/16/24 mm）、水银、刻度尺（0–100 cm）',
    '海拔与气压：水银气压计挂板（0–100 kPa / mmHg）、海拔标尺（0–9000 m）与高山情境',
    '马德堡半球：左半球、右半球（R = 10/20/30 cm）、橡胶密封圈 + 气阀、抽气筒（软管接气阀）与拉力滑杆',
  ],
  steps: [
    '子台 A 托里拆利：按顺序装配 水银槽 → 玻璃管 → 水银 → 刻度尺，调外界气压 / 管径 / 倾角 / 混入空气，点「📏 读数」再「✓ 记录」，对比三类结论',
    '子台 B 海拔与气压：拖动海拔滑块或点快捷点（海平面 / 黄山 / 拉萨 / 珠峰），记录至少 3 个不同海拔',
    '子台 C 马德堡半球：按顺序装配 左半球 → 右半球 → 密封圈 → 抽气筒，先「👐 空球轻拉」检查，再设半径与球内气压 →「🕳 抽气」→ 读数 / 调拉力「💪 用力拉」→「✓ 记录」→「✓ 得出结论」',
    '每张子台点「✓ 得出结论」，核对：托里拆利 h 与管径/倾斜无关、混空气偏小；海拔越高气压越低；F = Δp·πR² 且 F ∝ R²',
  ],
  note: '每次只改一个量（托里拆利：换管径时不倾斜；马德堡：同一 R 换球内气压、或同一气压换 R）；换条件后必须重新「读数 / 抽气」才能记录。',
}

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

/* ---------------- 辅助 ---------------- */
function clamp(v, a = 0, b = 1) { return Math.max(a, Math.min(b, v)) }
function easeInOut(p) { return p < 0.5 ? 2 * p * p : 1 - 2 * (1 - p) * (1 - p) }
function easeOutCubic(p) { return 1 - Math.pow(1 - p, 3) }

function wrapLines(ctx, text, maxW) {
  const tokens = []
  let ascii = ''
  for (const ch of text) {
    if (/[A-Za-z0-9\u2080-\u209c.\-+×/%=≈()]/.test(ch)) ascii += ch
    else {
      if (ascii) { tokens.push(ascii); ascii = '' }
      tokens.push(ch)
    }
  }
  if (ascii) tokens.push(ascii)
  const lines = []
  let cur = ''
  for (const tk of tokens) {
    if (cur && ctx.measureText(cur + tk).width > maxW && !/^[，。；、：）」』！？·→]$/.test(tk)) {
      lines.push(cur.replace(/\s+$/, ''))
      cur = tk === ' ' ? '' : tk
    } else cur += tk
  }
  if (cur.trim()) lines.push(cur.replace(/\s+$/, ''))
  return lines
}

/* 通用信息卡：标题（可折行）+ 若干行（自动折行），返回卡片高度 */
function drawPanel(ctx, x, y, w, { title, lines = [], bg = 'rgba(255,248,231,0.95)', stroke = '#E6C37A', color = '#8A5A00', titleFs = 11.6, fs = 8.8, lineH = 12.6, pad = 9 }) {
  ctx.save()
  ctx.font = `800 ${titleFs}px system-ui, "PingFang SC", "Microsoft YaHei", sans-serif`
  const tl = wrapLines(ctx, title, w - pad * 2)
  ctx.font = `700 ${fs}px system-ui, "PingFang SC", "Microsoft YaHei", sans-serif`
  const all = []
  for (const ln of lines) for (const l of wrapLines(ctx, ln, w - pad * 2)) all.push(l)
  const h = pad + tl.length * (titleFs + 4) + (all.length ? 3 + all.length * lineH : 0) + pad - 4
  ctx.restore()
  card(ctx, x, y, w, h, { r: 12, fill: bg, stroke, lw: 1.3 })
  let ty = y + pad + titleFs * 0.52
  for (const ln of tl) {
    txt(ctx, ln, x + pad, ty, { color, fs: titleFs, weight: 800 })
    ty += titleFs + 4
  }
  ty += 3
  for (const ln of all) {
    txt(ctx, ln, x + pad, ty, { color: '#455A64', fs, weight: 700 })
    ty += lineH
  }
  return h
}

function drawBanner(ctx, title, sub, w = 300) {
  card(ctx, -344, -232, w, 56, { r: 12 })
  txt(ctx, title, -330, -212, { color: '#263238', fs: 14.4, weight: 800 })
  if (sub) txt(ctx, sub, -330, -192, { color: '#E65100', fs: 9.6, weight: 700 })
}

/* ==================== 演示派生状态 ==================== */
const TORR_H0 = 760.24
const TORR_H_LEAK = 610.18
const HL_TXT = {
  trough: ['① 水银槽', ['陶瓷槽 Ø200 mm、深 65 mm', '槽内盛水银到槽口下约 10 mm']],
  tube: ['② 玻璃管', ['长 1000 mm、内径 Ø16 mm，一端封闭', '管口浸入液面下约 26 mm（不能离开液面）']],
  mercury: ['③ 水银', ['ρ = 13.6×10³ kg/m³，密度大 → 液柱只有 760 mm', '若用水：h ≈ 10.3 m，所以要用水银']],
  ruler: ['④ 刻度尺', ['0–100 cm 立在槽右侧', '读数：槽内液面 → 管内水银面的竖直高度 h']],
}
const T3_TXT = [
  { t: '✗ 倾斜：h 变了吗？', l: ['竖直高度 h 仍是 760.2 mm', '变长的是斜长 L ≈ 839 mm', '读数只量竖直高度差 h'] },
  { t: '✗ 换粗管：水银更多更高？', l: ['Ø8 / Ø16 / Ø24 mm：h 都是 760.2 mm', 'h = p外/(ρ汞 g)，与管粗细无关', '管粗只是水银更多、更重'] },
  { t: '✗ 管内混入空气', l: ['p外 = p气 + ρgh → h 变小', '示意 p气 = 20 kPa → h = 610.2 mm', '测得大气压偏小；管顶必须是真空'] },
]
const ALT3_TXT = [
  { t: '✓ 规律：海拔越高 → 气压越低', l: ['空气柱变短、变稀薄 → p 变小', '0 m 101.3 kPa → 8848 m 31.4 kPa', '方向别记反：不是越高越大'] },
  { t: '✗ 「每 12 m 降 1 mmHg」不能算珠峰', l: ['只是近地面近似', '8848 m 实际 236 mmHg', '按线性会错算成 22 mmHg'] },
  { t: '✓ 应用都在用大气压', l: ['高原煮饭：用高压锅（沸点低）', '吸管喝饮料、拔火罐、钢笔吸墨', '活塞式抽水机、离心水泵'] },
]
const MAG3_TXT = [
  { t: '✓ 半球是被“压”住的，不是被“吸”住的', l: ['球内抽成真空，没有气体从里面吸', '外面大气压从四面八方压紧半球', 'Δp = p外 − p内 ≈ 101.3 kPa'] },
  { t: '✗ 半径 ×2，拉力不是 ×2', l: ['S = πR²：R ×2 → S ×4', 'F = Δp·S → F ×4（F ∝ R²）', 'R = 10 / 20 / 30 cm → 3.2 / 12.7 / 28.6 kN'] },
  { t: '✗ 没抽成真空也能拉开', l: ['球内有空气：Δp = p外 − p内 变小', 'F = Δp·S 变小 → 容易拉开', '抽得越空 Δp 越大，F 越大'] },
]

function demoState(sub, step, t, run) {
  const D = DUR[sub]
  const done = run && t >= D[step]
  if (sub === 'torricelli') {
    if (step === 0) {
      return { done, hl: ['trough', 'tube', 'mercury', 'ruler'][Math.min(3, Math.floor(t / 1.0))] }
    }
    if (step === 1) {
      const p = clamp((t - 1.0) / 4.4)
      const h = 1000 - (1000 - TORR_H0) * easeOutCubic(p)
      return { done, h, settled: p >= 1 }
    }
    if (step === 2) {
      const idx = Math.min(3, Math.floor(t / 1.8))
      const local = t - idx * 1.8
      const tilt = idx === 3 ? 30 * easeInOut(clamp(local / 1.2)) : 0
      const tubeMm = idx < 3 ? [8, 16, 24][idx] : 16
      return { done, idx, tubeMm, tilt }
    }
    const idx = Math.min(2, Math.floor(t / 2.13))
    const local = t - idx * 2.13
    const leaking = idx === 2
    const p = leaking ? easeInOut(clamp((local - 0.2) / 1.2)) : 0
    return { done, idx, leak: leaking, gasPa: leaking ? AIR_LEAK_PA : 0, h: TORR_H0 - (TORR_H0 - TORR_H_LEAK) * p, tilt: idx === 0 ? 25 : 0, tubeMm: idx === 1 ? 24 : 16 }
  }
  if (sub === 'altitude') {
    if (step === 0) return { done, altM: 0 }
    if (step === 1) {
      const ST = ALT_DEMO_STAGES
      const idx = Math.min(4, Math.floor(t / 1.55))
      const local = t - idx * 1.55
      const p = easeInOut(clamp(local / 1.0))
      const altM = idx >= 4 ? ST[4] : ST[idx] + (ST[idx + 1] - ST[idx]) * p
      return { done, idx, altM }
    }
    if (step === 2) return { done, altM: 8848, shown: Math.min(5, Math.max(1, Math.floor(t / 1.0) + 1)) }
    const idx = Math.min(2, Math.floor(t / 1.65))
    return { done, idx, altM: 8848 }
  }
  if (step === 0) return { done, pull: 0.5 }
  if (step === 1) {
    const p = easeInOut(clamp((t - 0.4) / 4.0))
    return { done, curKpa: 101.325 * (1 - p), pump: t > 0.4 && t < 4.4, pumping: t >= 0.4 && p < 1 }
  }
  if (step === 2) {
    const rows = [0, 1, 2, 3].filter((i) => t >= 0.8 + i * 1.4).length
    return { done, rows }
  }
  const idx = Math.min(2, Math.floor(t / 2.05))
  return { done, idx }
}

/* ==================== A 托里拆利（720×480 设计坐标） ==================== */
const TX_T = -40
const TY_T = 150
const TABLE_T = 172
function drawTorrT1(ctx, st, step, clock) {
  drawAtmRoom(ctx, 720, 480, TABLE_T)
  ctx.save()
  ctx.translate(TX_T, TY_T)
  let geo
  if (step === 0) {
    geo = drawTorricelli(ctx, { hMm: TORR_H0, tubeMm: 16, tiltDeg: 0, clock, showRuler: true, showArrows: true, showLabels: true, showMouthTag: true, hl: st.hl })
  } else if (step === 1) {
    geo = drawTorricelli(ctx, { hMm: st.h, tubeMm: 16, tiltDeg: 0, clock, showRuler: true, showArrows: true, showLabels: true })
  } else if (step === 2) {
    geo = drawTorricelli(ctx, { hMm: TORR_H0, tubeMm: st.tubeMm, tiltDeg: st.tilt, clock, showRuler: true, showArrows: true, showLabels: true })
  } else {
    geo = drawTorricelli(ctx, { hMm: st.h, tubeMm: st.tubeMm || 16, tiltDeg: st.tilt, leak: st.leak, gasPa: st.gasPa, clock, showRuler: true, showArrows: true, showLabels: true })
  }
  ctx.restore()

  // h 数值浮签
  const tagX = TX_T + geo.bracketX
  const tagY = TABLE_T + 22
  if (step === 1) {
    if (st.settled) tagC(ctx, tagX, tagY, 'h = 760.2 mm · 停止下降', { bg: 'rgba(255,235,238,0.97)', stroke: '#EF9A9A', color: '#C62828', fs: 9.8, h: 20, padX: 10 })
    else if (st.h >= 999) tagC(ctx, tagX, tagY, '灌满 1000 mm（堵住管口）', { bg: 'rgba(227,242,253,0.97)', stroke: '#90CAF9', color: '#0D47A1', fs: 9.4, h: 20, padX: 10 })
    else tagC(ctx, tagX, tagY, `下降中… h = ${st.h.toFixed(0)} mm`, { bg: 'rgba(227,242,253,0.97)', stroke: '#90CAF9', color: '#0D47A1', fs: 9.6, h: 20, padX: 10 })
  } else if (step === 2) {
    const L = st.tilt > 0.5 ? TORR_H0 / Math.cos((st.tilt * Math.PI) / 180) : TORR_H0
    tagC(ctx, tagX, tagY, st.tilt > 0.5 ? `h = 760.2 mm（不变）· L = ${formatMmH(L)}` : `h = 760.2 mm · Ø${st.tubeMm} mm`, { bg: 'rgba(255,235,238,0.97)', stroke: '#EF9A9A', color: '#C62828', fs: 9.6, h: 20, padX: 10 })
  } else if (step === 3) {
    tagC(ctx, tagX, tagY, `h = ${formatMmH(st.h)}${st.leak ? '（混入空气）' : ''}`, { bg: st.leak ? 'rgba(243,229,245,0.97)' : 'rgba(255,235,238,0.97)', stroke: st.leak ? '#CE93D8' : '#EF9A9A', color: st.leak ? '#4A148C' : '#C62828', fs: 9.8, h: 20, padX: 10 })
  } else {
    tagC(ctx, tagX, tagY, 'h = ?（装好后点读数）', { bg: 'rgba(246,248,250,0.97)', stroke: '#CFD8DC', color: '#78909C', fs: 9.2, h: 20, padX: 10 })
  }

  // 左上标题钩子 + 右侧信息卡
  if (step === 0) {
    drawBanner(ctx, '🔬 托里拆利实验', '1 m 玻璃管灌满水银倒插，为什么只降到 760 mm？', 290)
    const info = HL_TXT[st.hl]
    drawPanel(ctx, 106, 6, 234, { title: info[0], lines: info[1] })
  } else if (step === 1) {
    drawBanner(ctx, '🌊 放开手指：水银下降', '重力使水银下落，大气压托住液柱 → 越降越慢', 290)
    drawPanel(ctx, 106, 0, 234, {
      title: st.settled ? '停在 760 mm：p外 = ρ汞 g h' : '水银为什么只降到 760 mm？',
      lines: st.settled
        ? ['h₀ = p外/(ρg) = 101325/(13600×9.8) ≈ 760.2 mm', '管顶空出的一段没有空气 → 真空', '课本记作 760 mm = 1 标准大气压']
        : ['重力使水银下落；大气压从槽面托住液柱', '越降越慢，最后静止：ρgh = p外', '管顶空出的一段没有空气 → 真空'],
    })
  } else if (step === 2) {
    drawBanner(ctx, '📏 换管径 / 倾斜：h 变不变？', 'Ø8 → Ø16 → Ø24 mm；再把玻璃管倾斜到 30°', 290)
    if (st.idx < 3) {
      drawPanel(ctx, 106, -10, 234, {
        title: `换管径：Ø${st.tubeMm} mm（管长 1000 mm）`,
        lines: ['竖直高度 h = 760.2 mm（不变）', '管粗水银多，但托起的高度不变', 'h = p外/(ρ汞 g)：与管径无关'],
      })
    } else {
      const L = TORR_H0 / Math.cos((st.tilt * Math.PI) / 180)
      drawPanel(ctx, 106, -10, 234, {
        title: `倾斜：θ = ${st.tilt.toFixed(0)}°`,
        lines: [`竖直高度 h = 760.2 mm（不变）`, `斜长 L = h/cosθ = ${formatMmH(L)}（变长）`, '变长的是斜长，大气压没有变大'],
        bg: 'rgba(227,242,253,0.95)', stroke: '#90CAF9', color: '#0D47A1',
      })
    }
  } else {
    drawBanner(ctx, '⚠️ 易错辨析', '斜长≠竖直高度 · 粗管≠更高 · 混空气偏小', 290)
    const info = T3_TXT[st.idx]
    drawPanel(ctx, 106, 0, 234, {
      title: info.t, lines: info.l,
      bg: 'rgba(255,235,238,0.95)', stroke: '#EF9A9A', color: '#C62828',
    })
  }
}

/* ==================== B 海拔与气压 ==================== */
function drawAltT1(ctx, st, step, clock) {
  drawAltSky(ctx)
  const showGauge = step === 0 || step === 1
  drawAltitudeScene(ctx, { altM: st.altM, clock, showGauge, showScale: true })
  const info = altitudeInfo(st.altM)
  if (step === 0) {
    drawBanner(ctx, '⛰ 同一只气压计，读数会变吗？', '从海平面（0 m）带到珠峰（8848 m）', 300)
    drawPanel(ctx, 0, -30, 222, {
      title: '海平面 0 m',
      lines: [`大气压 ${formatKpa(info.pressurePa)}（${formatHgMm(info.hgMm)}）`, '只改海拔，气压计是同一只', '猜一猜：带到珠峰，读数变大还是变小？'],
    })
  } else if (step === 1) {
    drawBanner(ctx, '⛰ 逐档升高海拔', `第 ${st.idx + 1}/5 档：0 → 3000 → 6000 → 8848 → 9000 m`, 300)
    drawPanel(ctx, 0, -56, 222, {
      title: `海拔 ${formatAlt(info.altM)}`,
      lines: [`大气压 ${formatKpa(info.pressurePa)}`, `水银柱 ${formatHgMm(info.hgMm)}`, `第 ${st.idx + 1} / 5 档（ISA 标准大气）`],
      bg: 'rgba(227,242,253,0.95)', stroke: '#90CAF9', color: '#0D47A1',
    })
  } else if (step === 2) {
    drawBanner(ctx, '📉 读数据：海拔 ↑ 气压 ↓', 'ISA 标准大气 · 0–9000 m 五个海拔读数', 300)
    card(ctx, 118, -224, 224, 186, { r: 12, fill: 'rgba(255,255,255,0.96)', stroke: '#D6E0EA', lw: 1.3 })
    drawAltitudeCurve(ctx, 128, -216, 204, 118, st.altM, '大气压随海拔的变化（ISA）')
    const rows = [
      [0, '101.3 kPa', '760 mmHg'],
      [3000, '70.1 kPa', '526 mmHg'],
      [6000, '47.2 kPa', '354 mmHg'],
      [8848, '31.4 kPa', '236 mmHg'],
      [9000, '30.7 kPa', '231 mmHg'],
    ]
    const n = st.shown
    rows.forEach((r, i) => {
      if (i >= n) return
      const yy = -86 + i * 9.4
      txt(ctx, `${r[0]} m`.padEnd(8), 136, yy, { color: '#00695C', fs: 7.6, weight: 800, font: MONO })
      txt(ctx, r[1], 214, yy, { color: '#1565C0', fs: 7.6, weight: 800, align: 'center', font: MONO })
      txt(ctx, r[2], 294, yy, { color: '#E65100', fs: 7.6, weight: 800, align: 'center', font: MONO })
    })
    drawPanel(ctx, 118, -30, 224, {
      title: '规律：海拔越高，大气压越低', lines: ['6000 m 约为海平面的 46.6%', '珠峰峰顶约为海平面的 31%', '低处降得快，高处降得慢（非线性）'],
      bg: 'rgba(232,245,233,0.95)', stroke: '#81C784', color: '#1B5E20',
    })
  } else {
    drawBanner(ctx, '⚠️ 应用与易错', '海拔越高 → 气压越低 → 水的沸点越低', 300)
    const inf = ALT3_TXT[st.idx]
    drawPanel(ctx, 20, -40, 312, {
      title: inf.t, lines: inf.l, titleFs: 11.2, fs: 9.4, lineH: 14,
      bg: 'rgba(255,248,231,0.95)', stroke: '#E6C37A', color: '#8A5A00',
    })
  }
}

/* ==================== C 马德堡半球 ==================== */
const MAG_BX = -76
const MAG_BY = 48
const MAG_R = 20 * MAG_PPC // 64 px（R = 20 cm，3.2 px/cm）
function drawMagT1(ctx, st, step, clock) {
  if (step === 0) {
    drawAtmRoom(ctx, 720, 480, 200)
    drawMagHistory(ctx, { clock, pull: st.pull, showAll: true })
    card(ctx, -344, -232, 688, 44, { r: 12 })
    txt(ctx, '🐴 1654 年 · 马德堡半球实验：16 匹马才拉开', -326, -210, { color: '#263238', fs: 14.6, weight: 800 })
    drawPanel(ctx, 34, -152, 292, {
      title: '历史与器材', lines: ['德国马德堡市市长格里克当众表演', '两只直径 35.5 cm 空心铜半球合拢抽成真空', '每边 8 匹马、共 16 匹马向两边拉', '结果：大气压把两半球紧紧压在一起'],
      titleFs: 10.6, fs: 8.8, lineH: 12,
    })
    return
  }
  drawAtmRoom(ctx, 720, 480, 188)
  const hook = { x: MAG_BX + MAG_R * 0.64, y: MAG_BY - MAG_R * 0.68 }
  if (step === 1) {
    const cur = st.curKpa
    ctx.save()
    ctx.translate(MAG_BX, MAG_BY)
    drawMagdeburg(ctx, {
      rCm: 20, clock, pressureArrows: true, cutaway: true,
      showAir: cur > 0.6, airFrac: cur / 101.325, vacuum: cur <= 0.6,
    })
    ctx.restore()
    drawMagPump(ctx, hook.x, hook.y, { pump: st.pump, clock })
    drawBanner(ctx, '🕳 抽成真空：球内 101.3 → 0 kPa', '抽气筒把球内空气抽走；外部大气压从四面八方压紧半球', 400)
    drawPanel(ctx, 54, -20, 286, {
      title: st.pumping ? `抽气中… p内 = ${cur.toFixed(1)} kPa` : (cur <= 0.6 ? '已抽成真空：p内 ≈ 0 kPa' : '接好抽气筒，准备抽气'),
      lines: [`球外大气压 p外 = 101.3 kPa（不变）`, `压强差 Δp = p外 − p内 = ${(101.325 - cur).toFixed(1)} kPa`, '紫色小点 = 球内空气分子，越抽越少', cur <= 0.6 ? '蓝色箭头：外部大气压把两半球压紧' : '球内还有空气时 Δp 较小，还压不紧'],
      bg: 'rgba(243,229,245,0.95)', stroke: '#CE93D8', color: '#4A148C',
    })
    return
  }
  // step 2 / 3：真空半球
  ctx.save()
  ctx.translate(MAG_BX, MAG_BY)
  drawMagdeburg(ctx, { rCm: 20, clock, pressureArrows: true, cutaway: true, vacuum: true })
  ctx.restore()
  if (step === 2) {
    drawBanner(ctx, '🧮 算一算：拉开要多大拉力？', 'R = 20 cm、真空：F = Δp·S = Δp·πR²', 340)
    const rows = [
      ['① 受力面积 S = πR²', 'S = π × (0.20 m)² ≈ 0.1257 m² = 1256.64 cm²'],
      ['② 压强差 Δp = p外 − p内', 'Δp = 101325 Pa − 0 Pa = 101325 Pa'],
      ['③ 拉力 F = Δp · S', 'F ≈ 101325 × 0.1257 ≈ 12733 N ≈ 12.7 kN'],
      ['④ 相当于多重？', '≈ 1.27 t 物体的重力（g = 10 N/kg）'],
    ]
    card(ctx, 18, -150, 322, 246, { r: 12, fill: 'rgba(255,255,255,0.96)', stroke: '#D6E0EA', lw: 1.3 })
    txt(ctx, 'F = Δp·S = (p外 − p内)·πR²', 179, -132, { color: '#263238', fs: 12.4, weight: 800, align: 'center' })
    rows.forEach((r, i) => {
      if (i >= st.rows) return
      const yy = -106 + i * 52
      txt(ctx, r[0], 34, yy, { color: '#00695C', fs: 10, weight: 800 })
      txt(ctx, r[1], 34, yy + 17, { color: i === 3 ? '#E65100' : '#37474F', fs: 9.4, weight: 800, font: MONO })
    })
    if (st.rows === 4) {
      txt(ctx, '理想模型（不计摩擦与自重）：1.27 t 是按 g = 10 折算的重力', 179, 81, { color: '#8A5A00', fs: 8.2, weight: 700, align: 'center' })
    }
  } else {
    drawBanner(ctx, '⚠️ 易错辨析', '是“压”不是“吸” · F ∝ R² · 不真空 F 变小', 340)
    const inf = MAG3_TXT[st.idx]
    drawPanel(ctx, 54, -50, 286, {
      title: inf.t, lines: inf.l, titleFs: 11, fs: 9.2, lineH: 13.6,
      bg: 'rgba(255,235,238,0.95)', stroke: '#EF9A9A', color: '#C62828',
    })
  }
}

/* ==================== 手机横屏 clean 版式（640×352 视口 y=-126..226） ==================== */
const CLEAN_VIEW_W = 640
const CLEAN_TOP = -126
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

function drawCleanCard(ctx, x, y, w, h, { fill = 'rgba(255,255,255,0.96)', stroke = '#D6E0EA', r = 14, lw = 1.3 } = {}) {
  card(ctx, x, y, w, h, { r, fill, stroke, lw })
}

function drawCleanPill(ctx, cx, cy, text, { fs = 11.2, h = 24, padX = 11, bg = 'rgba(255,255,255,0.96)', stroke = '#D6E0EA', color = '#37474F', weight = 800 } = {}) {
  ctx.save()
  ctx.font = `${weight} ${fs}px ${CLEAN_FONT}`
  const tw = ctx.measureText(text).width
  ctx.restore()
  const w = tw + padX * 2
  rr(ctx, cx - w / 2, cy - h / 2, w, h, h / 2)
  ctx.fillStyle = bg
  ctx.fill()
  ctx.strokeStyle = stroke
  ctx.lineWidth = 1.1
  ctx.stroke()
  cleanTxt(ctx, text, cx, cy + 0.4, { fs, weight, color, align: 'center' })
  return w
}

/* -------- A 托里拆利：clean -------- */
const TORR_CLEAN_K = 0.78
const TORR_CLEAN_TX = -220
const TORR_CLEAN_TABLE = 186
const TORR_CLEAN_TY = TORR_CLEAN_TABLE - 22 * TORR_CLEAN_K

function drawTorrCleanBracket(ctx, TX, TY, K, geo) {
  const sx = TX + geo.bracketX * K
  const yBot = TY
  const yTop = Math.max(-91, TY - geo.hPx * K)
  ctx.save()
  ctx.strokeStyle = 'rgba(198,40,40,0.42)'
  ctx.lineWidth = 1.1
  ctx.setLineDash([4, 3])
  ctx.beginPath()
  ctx.moveTo(TX, yTop)
  ctx.lineTo(sx, yTop)
  ctx.stroke()
  ctx.setLineDash([])
  ctx.strokeStyle = '#C62828'
  ctx.fillStyle = '#C62828'
  ctx.lineWidth = 1.7
  ctx.beginPath()
  ctx.moveTo(sx, yBot)
  ctx.lineTo(sx, yTop)
  ctx.moveTo(sx - 5, yBot)
  ctx.lineTo(sx + 5, yBot)
  ctx.moveTo(sx - 5, yTop)
  ctx.lineTo(sx + 5, yTop)
  ctx.stroke()
  ctx.restore()
}

function drawTorrCleanH(ctx, TX, TY, K, geo, hMm, tilt = 0) {
  const sx = TX + geo.bracketX * K
  const yTop = Math.max(-91, TY - geo.hPx * K)
  const cy = Math.max(-44, Math.min(132, (yTop + TY) / 2))
  const tilted = tilt > 0.5
  const cx = tilted ? -255 : -140
  const py = tilted ? 66 : cy
  if (!tilted) {
    ctx.save()
    ctx.strokeStyle = 'rgba(198,40,40,0.6)'
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.moveTo(cx + 48, cy)
    ctx.lineTo(sx, cy)
    ctx.stroke()
    ctx.restore()
  }
  drawCleanPill(ctx, cx, py, `h = ${formatMmH(hMm)}`, {
    fs: 11.2, h: 24, bg: 'rgba(255,235,238,0.97)', stroke: '#EF9A9A', color: '#C62828',
  })
}

function drawTorrCleanVac(ctx, TX, TY, K, geo, hMm, leak, gasPa) {
  if (hMm > 990) return
  const ax = TX + geo.topX * 0.9 * K + 11
  const ay = TY + (9 + (geo.topY - 9) * 0.9) * K - 2
  const cx = -150
  const cy = -72
  const text = leak ? `管顶：空气 ${(gasPa / 1000).toFixed(0)} kPa` : '管顶：真空'
  ctx.save()
  ctx.strokeStyle = leak ? '#8E24AA' : '#2F6FA8'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.moveTo(cx, cy)
  ctx.lineTo(ax, ay)
  ctx.stroke()
  ctx.restore()
  drawCleanPill(ctx, cx, cy, text, leak
    ? { fs: 10.8, h: 24, bg: 'rgba(243,229,245,0.97)', stroke: '#CE93D8', color: '#4A148C' }
    : { fs: 10.8, h: 24, bg: 'rgba(227,242,253,0.97)', stroke: '#90CAF9', color: '#0D47A1' })
}

function drawTorrClean(ctx, st, step, clock) {
  drawAtmRoom(ctx, 644, 480, TORR_CLEAN_TABLE)
  const K = TORR_CLEAN_K
  const TX = TORR_CLEAN_TX
  const TY = TORR_CLEAN_TY
  const hMm = step === 0 || step === 2 ? TORR_H0 : st.h
  let geo
  ctx.save()
  ctx.translate(TX, TY)
  ctx.scale(K, K)
  if (step === 0) {
    geo = drawTorricelli(ctx, { hMm: TORR_H0, tubeMm: 16, tiltDeg: 0, clock, showRuler: true, showArrows: true, showLabels: false, hl: st.hl })
  } else if (step === 1) {
    geo = drawTorricelli(ctx, { hMm: st.h, tubeMm: 16, tiltDeg: 0, clock, showRuler: true, showArrows: true, showLabels: false })
  } else if (step === 2) {
    geo = drawTorricelli(ctx, { hMm: TORR_H0, tubeMm: st.tubeMm, tiltDeg: st.tilt, clock, showRuler: true, showArrows: true, showLabels: false })
  } else {
    geo = drawTorricelli(ctx, { hMm: st.h, tubeMm: st.tubeMm || 16, tiltDeg: st.tilt, leak: st.leak, gasPa: st.gasPa, clock, showRuler: true, showArrows: true, showLabels: false })
  }
  ctx.restore()

  drawTorrCleanBracket(ctx, TX, TY, K, geo)
  drawTorrCleanH(ctx, TX, TY, K, geo, hMm, step === 2 || step === 3 ? (st.tilt || 0) : 0)
  drawTorrCleanVac(ctx, TX, TY, K, geo, hMm, step === 3 && st.leak, st.gasPa || 0)

  if (step === 0) {
    drawCleanTop(ctx, '🔬 托里拆利：认器材', '1 标准大气压 = 760 mmHg', 'info')
    const info = HL_TXT[st.hl]
    drawCleanCard(ctx, -54, -88, 368, 156)
    cleanTxt(ctx, '认器材 · 按顺序逐项点亮', -40, -68, { fs: 10.8, weight: 700, color: '#607D8B', align: 'left' })
    cleanTxt(ctx, info[0], -40, -40, { fs: 16.6, weight: 900, color: C_ORANGE, align: 'left' })
    cleanFitTxt(ctx, info[1][0], -40, -10, 344, { fs: 12.0, weight: 700, color: '#37474F', align: 'left', minFs: 10.4 })
    cleanFitTxt(ctx, info[1][1], -40, 12, 344, { fs: 12.0, weight: 700, color: '#37474F', align: 'left', minFs: 10.4 })
    const names = ['水银槽', '玻璃管', '水银', '刻度尺']
    const keys = ['trough', 'tube', 'mercury', 'ruler']
    const curIdx = Math.max(0, keys.indexOf(st.hl))
    for (let i = 0; i < 4; i += 1) {
      const cx = -40 + i * 86 + 41
      const on = i === curIdx
      rr(ctx, -40 + i * 86, 33, 82, 24, 12)
      ctx.fillStyle = on ? 'rgba(255,243,224,0.98)' : 'rgba(248,250,252,0.96)'
      ctx.fill()
      ctx.strokeStyle = on ? '#FB8C00' : '#CFD8DC'
      ctx.lineWidth = on ? 1.5 : 1
      ctx.stroke()
      cleanTxt(ctx, names[i], cx, 45.4, { fs: 10.8, weight: on ? 900 : 700, color: on ? C_ORANGE : '#78909C' })
    }
    drawCleanSummary(ctx, '认器材：水银槽 + 玻璃管 + 水银 + 刻度尺 → 管内水银柱竖直高度 h = 760.2 mm')
    return
  }

  if (step === 1) {
    drawCleanTop(ctx, '② 灌满 → 放开：水银降到 760 mm', st.settled ? '静止：h = 760.2 mm' : `下降中… h = ${st.h.toFixed(0)} mm`, st.done ? 'ok' : 'info')
    drawCleanCard(ctx, -54, -88, 368, 152, { stroke: '#CFE0EE' })
    cleanTxt(ctx, '管内水银柱竖直高度 h', -40, -68, { fs: 11.0, weight: 700, color: '#546E7A', align: 'left' })
    cleanTxt(ctx, st.settled ? '760.2 mm' : `${st.h.toFixed(0)} mm`, -40, -28, { fs: 34, weight: 900, color: st.settled ? C_RED : C_BLUE, align: 'left', font: MONO })
    cleanTxt(ctx, st.settled ? '静止：ρ汞 g h = p外（大气压托住液柱）' : '重力使水银下落，大气压托住液柱 → 越降越慢', -40, 6, { fs: 11.6, weight: 700, color: '#37474F', align: 'left' })
    const p = clamp((1000 - st.h) / (1000 - TORR_H0))
    rr(ctx, -40, 22, 340, 8, 4)
    ctx.fillStyle = '#E3EAF2'
    ctx.fill()
    if (p > 0.001) {
      rr(ctx, -40, 22, Math.max(4, 340 * p), 8, 4)
      ctx.fillStyle = 'rgba(21,101,192,0.68)'
      ctx.fill()
    }
    cleanTxt(ctx, '灌满 1000 mm', -40, 47, { fs: 10.4, weight: 700, color: '#78909C', align: 'left' })
    cleanTxt(ctx, '停在 760 mm', 300, 47, { fs: 10.4, weight: 700, color: C_RED, align: 'right' })

    drawCleanCard(ctx, -54, 74, 368, 94, { fill: 'rgba(227,242,253,0.95)', stroke: '#90CAF9' })
    cleanTxt(ctx, 'p外 = ρ汞 g h', -40, 94, { fs: 14.2, weight: 900, color: C_BLUE, align: 'left' })
    cleanFitTxt(ctx, '= 13600×9.8×0.760 ≈ 1.013×10⁵ Pa', -40, 118, 344, { fs: 11.6, weight: 800, color: '#37474F', align: 'left', minFs: 10.4 })
    cleanFitTxt(ctx, '管顶空出的一段没有空气 → 真空', -40, 143, 344, { fs: 11.4, weight: 800, color: C_PURPLE, align: 'left', minFs: 10.4 })
    drawCleanSummary(ctx, '放开后水银下降，停在 760 mm：p外 = ρ汞 g h ≈ 1.013×10⁵ Pa，管顶为真空')
    return
  }

  if (step === 2) {
    const L = st.tilt > 0.5 ? TORR_H0 / Math.cos((st.tilt * Math.PI) / 180) : TORR_H0
    drawCleanTop(ctx, '③ 换管径 / 倾斜：h 会变吗？', '竖直高度 h 恒为 760.2 mm', 'info')
    drawCleanCard(ctx, -54, -88, 368, 112, { stroke: '#CFE0EE' })
    cleanTxt(ctx, '当前条件', -40, -70, { fs: 10.8, weight: 700, color: '#607D8B', align: 'left' })
    cleanTxt(ctx, st.tilt > 0.5 ? `Ø${st.tubeMm} mm · 倾斜 θ = ${st.tilt.toFixed(0)}°` : `玻璃管 Ø${st.tubeMm} mm（管长 1000 mm）`, -40, -46, { fs: 16.4, weight: 900, color: '#263238', align: 'left' })
    cleanTxt(ctx, '竖直高度 h', -40, -12, { fs: 10.8, weight: 700, color: '#546E7A', align: 'left' })
    cleanTxt(ctx, '760.2 mm', -40, 10, { fs: 15.4, weight: 900, color: C_BLUE, align: 'left', font: MONO })
    cleanTxt(ctx, '斜长 L', 146, -12, { fs: 10.8, weight: 700, color: '#546E7A', align: 'left' })
    cleanTxt(ctx, formatMmH(L), 146, 10, { fs: 15.4, weight: 900, color: C_ORANGE, align: 'left', font: MONO })

    drawCleanCard(ctx, -54, 32, 368, 136)
    cleanTxt(ctx, '对比：换管径，h 都不变', -40, 52, { fs: 12.2, weight: 800, color: '#263238', align: 'left' })
    const tubes = [8, 16, 24]
    for (let i = 0; i < 3; i += 1) {
      const on = tubes[i] === st.tubeMm
      const yy = 66 + i * 26
      rr(ctx, -42, yy, 344, 23, 8)
      ctx.fillStyle = on ? 'rgba(255,243,224,0.96)' : 'rgba(248,250,252,0.92)'
      ctx.fill()
      ctx.strokeStyle = on ? '#FB8C00' : '#E3EAF2'
      ctx.lineWidth = on ? 1.3 : 0.9
      ctx.stroke()
      cleanTxt(ctx, `Ø${tubes[i]} mm`, -30, yy + 11.7, { fs: 11.6, weight: 800, color: on ? C_ORANGE : '#546E7A', align: 'left' })
      cleanTxt(ctx, 'h = 760.2 mm', 288, yy + 11.7, { fs: 11.6, weight: 800, color: on ? C_BLUE : '#455A64', align: 'right', font: MONO })
    }
    cleanFitTxt(ctx, st.tilt > 0.5
      ? `倾斜 ${st.tilt.toFixed(0)}°：L = h/cosθ ≈ ${formatMmH(L)}（变长的是 L）`
      : '接着倾斜到 30°：变长的是斜长 L，不是 h',
    -40, 150, 344, { fs: 11.0, weight: 800, color: C_ORANGE, align: 'left', minFs: 10.2 })
    if (st.tilt > 0.5) {
      const ax = TX + (geo.topX * 0.45) * K
      const ay = TY + (9 + (geo.topY - 9) * 0.45) * K
      ctx.save()
      ctx.strokeStyle = '#EF6C00'
      ctx.lineWidth = 1.2
      ctx.beginPath()
      ctx.moveTo(-255, 28)
      ctx.lineTo(ax, ay)
      ctx.stroke()
      ctx.restore()
      drawCleanPill(ctx, -255, 28, `斜长 L ≈ ${formatMmH(L)}`, {
        fs: 10.8, h: 24, bg: 'rgba(255,243,224,0.97)', stroke: '#FFB74D', color: '#BF360C',
      })
    }
    drawCleanSummary(ctx, 'h 只由 p外、ρ汞、g 决定：换管径 Ø8/16/24 mm 或倾斜，竖直高度 h 都是 760.2 mm')
    return
  }

  const info = T3_TXT[st.idx]
  drawCleanTop(ctx, '④ 易错辨析：斜长、粗管、混空气', `易错点 ${st.idx + 1}/3`, 'warn')
  drawCleanCard(ctx, -54, -88, 368, 180, { fill: 'rgba(255,245,245,0.97)', stroke: '#EF9A9A' })
  cleanTxt(ctx, `易错辨析 · 第 ${st.idx + 1}/3 点`, -40, -68, { fs: 10.8, weight: 700, color: '#8A5A00', align: 'left' })
  cleanFitTxt(ctx, info.t, -40, -38, 344, { fs: 14.2, weight: 900, color: C_RED, align: 'left', minFs: 12.2 })
  for (let i = 0; i < info.l.length; i += 1) {
    cleanFitTxt(ctx, info.l[i], -40, -6 + i * 26, 344, { fs: 12.0, weight: 700, color: '#37474F', align: 'left', minFs: 10.4 })
  }
  drawCleanCard(ctx, -54, 100, 368, 68, { fill: 'rgba(243,229,245,0.95)', stroke: '#CE93D8' })
  cleanTxt(ctx, '关键：p外 = p气 + ρgh（真空时 p气 = 0）', 130, 119, { fs: 12.6, weight: 900, color: '#4A148C', align: 'center' })
  const subKey = st.idx === 0
    ? '读数只量竖直高度 h，不量斜长 L'
    : st.idx === 1 ? 'h = p外/(ρ汞 g)：与玻璃管粗细无关' : '混入空气 → 测得大气压偏小（h 变小）'
  cleanFitTxt(ctx, subKey, 130, 144, 340, { fs: 11.2, weight: 800, color: '#37474F', align: 'center', minFs: 10.4 })
  drawCleanSummary(ctx, st.idx === 0
    ? '斜长≠竖直高度：倾斜 25° 时 L≈839 mm，但竖直高度 h 仍为 760.2 mm'
    : st.idx === 1 ? '换粗管：Ø8/16/24 mm 的 h 都是 760.2 mm，与管径粗细无关' : '混入空气：p外 = p气 + ρgh → h 降到 610.2 mm，测得值偏小')
}

/* -------- B 海拔与气压：clean -------- */
const ALT_CLEAN_K = 0.79
const ALT_CLEAN_TX = 14
const ALT_CLEAN_TY = 43

function drawAltCleanBackdrop(ctx) {
  drawAltSky(ctx)
  const gy = ALT_CLEAN_TY + 168 * ALT_CLEAN_K
  ctx.fillStyle = '#8FAE7C'
  ctx.fillRect(-322, gy, 644, 12 * ALT_CLEAN_K)
  ctx.fillStyle = 'rgba(60,90,60,0.25)'
  ctx.fillRect(-322, gy + 9 * ALT_CLEAN_K, 644, 3 * ALT_CLEAN_K)
}

function drawAltCleanScaleBadge(ctx) {
  rr(ctx, -28, -96, 46, 27, 7)
  ctx.fillStyle = 'rgba(255,255,255,0.95)'
  ctx.fill()
  ctx.strokeStyle = '#CBD8E2'
  ctx.lineWidth = 1
  ctx.stroke()
  cleanTxt(ctx, '海拔/m', -5, -86.6, { fs: 8.4, weight: 700, color: '#607D8B' })
  cleanTxt(ctx, '9000', -5, -76.2, { fs: 10.2, weight: 900, color: '#263238', font: MONO })
}

function drawAltCleanGaugeTags(ctx, info) {
  const gx = ALT_CLEAN_TX + 262 * ALT_CLEAN_K
  // 用 clean 标题盖住缩放后发虚且相互挤压的挂板内置小字
  rr(ctx, 198, -89, 66, 22, 6)
  ctx.fillStyle = 'rgba(255,255,255,0.98)'
  ctx.fill()
  ctx.strokeStyle = '#CBD8E2'
  ctx.lineWidth = 1.1
  ctx.stroke()
  cleanTxt(ctx, '水银气压计', 231, -78, { fs: 10.4, weight: 800, color: '#37474F' })
  // 盖掉内置极小 “真空” 标注（真空区本就应该留白）
  rr(ctx, 210, -68, 22, 13, 2)
  ctx.fillStyle = 'rgba(255,255,255,0.98)'
  ctx.fill()
  ctx.save()
  ctx.strokeStyle = 'rgba(21,101,192,0.55)'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.moveTo(150, 118)
  ctx.lineTo(gx - 4, 118)
  ctx.moveTo(150, 146)
  ctx.lineTo(gx - 4, 146)
  ctx.stroke()
  ctx.restore()
  drawCleanPill(ctx, 88, 118, `水银气压计 ${formatKpa(info.pressurePa)}`, {
    fs: 11.0, h: 24, bg: 'rgba(227,242,253,0.97)', stroke: '#90CAF9', color: '#0D47A1',
  })
  drawCleanPill(ctx, 88, 146, `水银柱 ${formatHgMm(info.hgMm)}`, {
    fs: 11.0, h: 24, bg: 'rgba(255,248,231,0.97)', stroke: '#E6C37A', color: '#8A5A00',
  })
}

function drawAltCleanReadCard(ctx, info, kicker) {
  drawCleanCard(ctx, -314, -88, 266, 152, { stroke: '#CFE0EE' })
  cleanTxt(ctx, kicker, -298, -68, { fs: 11.0, weight: 700, color: '#546E7A', align: 'left' })
  cleanTxt(ctx, formatAlt(info.altM), -298, -30, { fs: 31, weight: 900, color: C_TEAL, align: 'left', font: MONO })
  ctx.save()
  ctx.strokeStyle = '#E3EAF2'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(-298, -4)
  ctx.lineTo(-64, -4)
  ctx.stroke()
  ctx.restore()
  cleanTxt(ctx, '大气压', -298, 16, { fs: 11.2, weight: 700, color: '#546E7A', align: 'left' })
  cleanTxt(ctx, formatKpa(info.pressurePa), -64, 16, { fs: 16.4, weight: 900, color: C_BLUE, align: 'right' })
  cleanTxt(ctx, '水银柱', -298, 42, { fs: 11.2, weight: 700, color: '#546E7A', align: 'left' })
  cleanTxt(ctx, formatHgMm(info.hgMm), -64, 42, { fs: 16.4, weight: 900, color: C_ORANGE, align: 'right' })
}

function drawAltCleanChart(ctx) {
  drawCleanCard(ctx, -314, -88, 300, 266)
  drawCleanCard(ctx, -4, -88, 318, 266)
  cleanTxt(ctx, 'ISA 标准大气：p 随海拔升高而降低', -300, -71, { fs: 11.4, weight: 800, color: '#263238', align: 'left' })
  const x0 = -292
  const x1 = -34
  const y0 = -44
  const y1 = 134
  const px = (m) => x0 + (Math.min(9000, Math.max(0, m)) / 9000) * (x1 - x0)
  const py = (kpa) => y1 - (Math.min(110, Math.max(0, kpa)) / 110) * (y1 - y0)
  ctx.save()
  // 网格
  ctx.strokeStyle = 'rgba(144,164,174,0.45)'
  ctx.lineWidth = 1
  ctx.setLineDash([3, 3])
  for (const k of [0, 25, 50, 75, 100]) {
    const yy = py(k)
    ctx.beginPath()
    ctx.moveTo(x0, yy)
    ctx.lineTo(x1, yy)
    ctx.stroke()
    cleanTxt(ctx, `${k}`, x0 - 7, yy, { fs: 10.2, weight: 700, color: '#78909C', align: 'right' })
  }
  for (const m of [3000, 6000]) {
    const xx = px(m)
    ctx.beginPath()
    ctx.moveTo(xx, y0)
    ctx.lineTo(xx, y1)
    ctx.stroke()
  }
  ctx.setLineDash([])
  // 坐标轴
  ctx.strokeStyle = '#78909C'
  ctx.lineWidth = 1.3
  ctx.beginPath()
  ctx.moveTo(x0, y0 - 2)
  ctx.lineTo(x0, y1)
  ctx.lineTo(x1 + 2, y1)
  ctx.stroke()
  // 曲线与填充
  ctx.beginPath()
  for (let m = 0; m <= 9000; m += 120) {
    const xx = px(m)
    const yy = py(altitudePressurePa(m) / 1000)
    if (m === 0) ctx.moveTo(xx, yy)
    else ctx.lineTo(xx, yy)
  }
  ctx.strokeStyle = C_BLUE
  ctx.lineWidth = 2.4
  ctx.stroke()
  ctx.lineTo(x1, y1)
  ctx.lineTo(x0, y1)
  ctx.closePath()
  ctx.fillStyle = 'rgba(21,101,192,0.10)'
  ctx.fill()
  ctx.restore()
  cleanTxt(ctx, 'kPa', x0 - 7, y0 - 11, { fs: 10.2, weight: 700, color: '#78909C', align: 'right' })
  for (const m of [0, 3000, 6000, 9000]) {
    cleanTxt(ctx, `${m}`, px(m), y1 + 15, { fs: 10.2, weight: 700, color: '#607D8B', align: 'center' })
  }
  cleanTxt(ctx, '海拔/m', (x0 + x1) / 2, y1 + 35, { fs: 10.4, weight: 700, color: '#607D8B', align: 'center' })

  // 右侧读数表
  cleanTxt(ctx, '五个海拔的读数', 12, -71, { fs: 12.0, weight: 800, color: '#263238', align: 'left' })
  cleanTxt(ctx, '按海拔由低到高', 298, -71, { fs: 10.2, weight: 700, color: '#78909C', align: 'right' })
  cleanTxt(ctx, '海拔', 24, -46, { fs: 10.6, weight: 700, color: '#607D8B', align: 'left' })
  cleanTxt(ctx, '气压', 152, -46, { fs: 10.6, weight: 700, color: '#607D8B', align: 'center' })
  cleanTxt(ctx, '水银柱', 258, -46, { fs: 10.6, weight: 700, color: '#607D8B', align: 'center' })
  return [
    [0, '101.3 kPa', '760 mmHg'],
    [3000, '70.1 kPa', '526 mmHg'],
    [6000, '47.2 kPa', '354 mmHg'],
    [8848, '31.4 kPa', '236 mmHg'],
    [9000, '30.7 kPa', '231 mmHg'],
  ]
}

function drawAltCleanStep3(ctx, idx, info) {
  drawCleanTop(ctx, '④ 应用与易错：海拔越高 → 气压越低', `易错点 ${idx + 1}/3`, 'warn')
  const tabs = ['① 规律方向', '② 12 m 口诀', '③ 生活应用']
  for (let i = 0; i < 3; i += 1) {
    const on = i === idx
    const x = -314 + i * 212
    drawCleanCard(ctx, x, -88, 204, 42, {
      r: 11, fill: on ? 'rgba(255,243,224,0.98)' : 'rgba(255,255,255,0.92)', stroke: on ? '#FB8C00' : '#D6E0EA', lw: on ? 1.6 : 1.1,
    })
    cleanTxt(ctx, tabs[i], x + 102, -66.4, { fs: 12.0, weight: on ? 900 : 700, color: on ? C_ORANGE : '#78909C' })
  }
  drawCleanCard(ctx, -314, -34, 628, 206)
  cleanTxt(ctx, `易错辨析 · 第 ${idx + 1}/3 点`, -298, -14, { fs: 10.8, weight: 700, color: '#8A5A00', align: 'left' })
  cleanFitTxt(ctx, info.t, -298, 13, 326, { fs: 13.4, weight: 900, color: C_RED, align: 'left', minFs: 11.2 })
  ctx.save()
  ctx.strokeStyle = '#E3EAF2'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(34, -22)
  ctx.lineTo(34, 156)
  ctx.stroke()
  ctx.restore()
  for (let i = 0; i < info.l.length; i += 1) {
    cleanFitTxt(ctx, info.l[i], -298, 52 + i * 28, 320, { fs: 12.0, weight: 700, color: '#37474F', align: 'left', minFs: 10.4 })
  }
  // 右侧示意区
  drawCleanCard(ctx, 46, -12, 252, 166, { r: 12, fill: 'rgba(248,250,252,0.96)', stroke: '#DDE5ED' })
  if (idx === 0) {
    drawCleanCard(ctx, 62, 0, 220, 42, { r: 10, fill: 'rgba(255,243,224,0.96)', stroke: '#FFB74D' })
    cleanTxt(ctx, '8848 m · 珠峰', 72, 12, { fs: 10.6, weight: 700, color: '#8A5A00', align: 'left' })
    cleanTxt(ctx, '31.4 kPa', 272, 30, { fs: 16.0, weight: 900, color: C_ORANGE, align: 'right' })
    ctx.save()
    ctx.strokeStyle = C_BLUE
    ctx.fillStyle = C_BLUE
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(86, 100)
    ctx.lineTo(86, 52)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(86, 47)
    ctx.lineTo(80, 57)
    ctx.lineTo(92, 57)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
    cleanTxt(ctx, '海拔 ↑', 100, 64, { fs: 11.0, weight: 800, color: C_BLUE, align: 'left' })
    cleanTxt(ctx, '气压 ↓', 100, 84, { fs: 11.0, weight: 800, color: C_RED, align: 'left' })
    drawCleanCard(ctx, 62, 108, 220, 42, { r: 10, fill: 'rgba(227,242,253,0.96)', stroke: '#90CAF9' })
    cleanTxt(ctx, '0 m · 海平面', 72, 120, { fs: 10.6, weight: 700, color: '#0D47A1', align: 'left' })
    cleanTxt(ctx, '101.3 kPa', 272, 138, { fs: 16.0, weight: 900, color: C_BLUE, align: 'right' })
  } else if (idx === 1) {
    cleanTxt(ctx, '珠峰 8848 m 的气压', 172, 6, { fs: 11.0, weight: 800, color: '#37474F', align: 'center' })
    drawCleanCard(ctx, 60, 22, 224, 54, { r: 10, fill: 'rgba(232,245,233,0.96)', stroke: '#81C784' })
    cleanTxt(ctx, '实际（ISA 标准大气）', 72, 38, { fs: 10.4, weight: 700, color: '#1B5E20', align: 'left' })
    cleanTxt(ctx, '236 mmHg', 272, 60, { fs: 16.4, weight: 900, color: C_GREEN, align: 'right' })
    drawCleanCard(ctx, 60, 86, 224, 54, { r: 10, fill: 'rgba(255,235,238,0.96)', stroke: '#EF9A9A' })
    cleanTxt(ctx, '按“12 m/mmHg”线性算', 72, 102, { fs: 10.4, weight: 700, color: '#B71C1C', align: 'left' })
    cleanTxt(ctx, '22 mmHg', 272, 124, { fs: 16.4, weight: 900, color: C_RED, align: 'right' })
    cleanTxt(ctx, '✗ 错算约 10 倍', 172, 148, { fs: 10.2, weight: 800, color: C_RED, align: 'center' })
  } else {
    cleanTxt(ctx, '大气压的应用', 172, 6, { fs: 11.0, weight: 800, color: '#37474F', align: 'center' })
    const apps = [
      ['🍲 高压锅', '气压高 → 沸点高'], ['🥤 吸管', '大气压压入'],
      ['🫙 拔火罐', '罐内气压低'], ['🖋 钢笔吸墨', '挤出空气再吸墨'],
    ]
    for (let i = 0; i < 4; i += 1) {
      const col = i % 2
      const row = Math.floor(i / 2)
      const x = 58 + col * 116
      const y = 22 + row * 64
      drawCleanCard(ctx, x, y, 110, 54, { r: 10, fill: 'rgba(255,255,255,0.98)', stroke: '#CFD8DC' })
      cleanTxt(ctx, apps[i][0], x + 55, y + 18, { fs: 11.6, weight: 800, color: '#263238', align: 'center' })
      cleanFitTxt(ctx, apps[i][1], x + 55, y + 38, 100, { fs: 10.2, weight: 700, color: '#546E7A', align: 'center', minFs: 9.9 })
    }
  }
}

function drawAltClean(ctx, st, step, clock) {
  drawAltCleanBackdrop(ctx)
  const info = altitudeInfo(st.altM)
  if (step === 0 || step === 1) {
    ctx.save()
    ctx.translate(ALT_CLEAN_TX, ALT_CLEAN_TY)
    ctx.scale(ALT_CLEAN_K, ALT_CLEAN_K)
    drawAltitudeScene(ctx, { altM: st.altM, clock, showGauge: true, showScale: true })
    ctx.restore()
    drawAltCleanScaleBadge(ctx)
    drawAltCleanGaugeTags(ctx, info)
    if (step === 0) {
      drawCleanTop(ctx, '⛰ 同一只气压计，读数会变吗？', '当前：海平面 0 m', 'info')
      drawAltCleanReadCard(ctx, info, '情境 · 海平面')
      drawCleanCard(ctx, -314, 74, 266, 94, { fill: 'rgba(255,248,231,0.96)', stroke: '#E6C37A' })
      cleanFitTxt(ctx, '🤔 带到珠峰，读数怎么变？', -298, 94, 238, { fs: 12.5, weight: 900, color: C_ORANGE, align: 'left', minFs: 11.0 })
      cleanTxt(ctx, '同一只气压计，只改海拔', -298, 120, { fs: 11.4, weight: 700, color: '#455A64', align: 'left' })
      cleanTxt(ctx, '0 → 8848 m，猜变大还是变小？', -298, 144, { fs: 11.4, weight: 800, color: '#263238', align: 'left' })
      drawCleanSummary(ctx, '情境：同一只气压计从海平面带到珠峰，只改海拔，读数会变大还是变小？')
    } else {
      drawCleanTop(ctx, '⛰ 逐档升高海拔：观察读数', `第 ${st.idx + 1}/5 档`, st.done ? 'ok' : 'info')
      drawAltCleanReadCard(ctx, info, `逐档升高 · 第 ${st.idx + 1} / 5 档`)
      drawCleanCard(ctx, -314, 74, 266, 94, st.done
        ? { fill: 'rgba(232,245,233,0.96)', stroke: '#81C784' }
        : { fill: 'rgba(227,242,253,0.95)', stroke: '#90CAF9' })
      cleanFitTxt(ctx, st.done ? '结果：海拔越高，气压越低' : '观察：水银柱怎样变化？', -298, 94, 238, { fs: 12.5, weight: 900, color: st.done ? '#1B5E20' : '#0D47A1', align: 'left', minFs: 11.0 })
      cleanTxt(ctx, '空气柱越短、越稀薄 → 气压越低', -298, 120, { fs: 11.0, weight: 700, color: '#455A64', align: 'left' })
      cleanTxt(ctx, '0 → 9000 m：101.3 → 30.7 kPa', -298, 144, { fs: 11.4, weight: 800, color: C_BLUE, align: 'left', font: MONO })
      drawCleanSummary(ctx, '逐档升高：0→9000 m，气压 101.3→30.7 kPa（水银柱 760→231 mmHg）')
    }
    return
  }
  if (step === 2) {
    drawCleanTop(ctx, '📉 读数据：海拔越高，气压越低', '5 个海拔 · ISA 标准大气', 'info')
    const rows = drawAltCleanChart(ctx)
    const n = st.shown
    for (let i = 0; i < rows.length; i += 1) {
      if (i >= n) continue
      const yy = -16 + i * 40
      rr(ctx, 8, yy - 16, 296, 32, 8)
      ctx.fillStyle = i === n - 1 ? 'rgba(227,242,253,0.94)' : (i % 2 ? 'rgba(248,250,252,0.94)' : 'rgba(255,255,255,0.96)')
      ctx.fill()
      ctx.strokeStyle = i === n - 1 ? '#90CAF9' : '#EEF2F6'
      ctx.lineWidth = 1
      ctx.stroke()
      cleanTxt(ctx, `${rows[i][0]} m`, 22, yy, { fs: 12.6, weight: 800, color: C_TEAL, align: 'left', font: MONO })
      cleanTxt(ctx, rows[i][1], 152, yy, { fs: 12.6, weight: 900, color: C_BLUE, align: 'center', font: MONO })
      cleanTxt(ctx, rows[i][2], 258, yy, { fs: 12.2, weight: 800, color: C_ORANGE, align: 'center', font: MONO })
    }
    // 曲线上的读数点
    const x0 = -292
    const x1 = -34
    const y0 = -44
    const y1 = 134
    for (let i = 0; i < rows.length; i += 1) {
      if (i >= n) continue
      const xx = x0 + (rows[i][0] / 9000) * (x1 - x0)
      const kpa = parseFloat(rows[i][1])
      const yy = y1 - (Math.min(110, kpa) / 110) * (y1 - y0)
      ctx.save()
      ctx.beginPath()
      ctx.arc(xx, yy, 4.2, 0, Math.PI * 2)
      ctx.fillStyle = C_ORANGE
      ctx.fill()
      ctx.strokeStyle = '#FFFFFF'
      ctx.lineWidth = 1.6
      ctx.stroke()
      ctx.restore()
    }
    drawCleanSummary(ctx, '读数规律：0→9000 m 气压 101.3→30.7 kPa；低处降得快，高处降得慢（非线性）')
    return
  }
  drawAltCleanStep3(ctx, st.idx, ALT3_TXT[st.idx])
  drawCleanSummary(ctx, st.idx === 0
    ? '规律：海拔越高，大气压越低（空气柱变短、变稀薄）'
    : st.idx === 1 ? '注意：“每 12 m 降 1 mmHg”只适合近地面；8848 m 实际 236 mmHg'
      : '应用：高原用高压锅；吸管、拔火罐、钢笔吸墨都靠大气压')
}

/* -------- C 马德堡半球：clean -------- */
const MAG_CLEAN_TABLE = 162
const MAG1_CX = -150
const MAG1_CY = 55
const MAG1_K = 1.12
const MAG_R20 = 20 * MAG_PPC
const MAG_HOOK = { x: MAG_R20 * 0.64, y: -MAG_R20 * 0.68 }

function drawMagPumpBlock(ctx, K, cy) {
  const px = MAG_HOOK.x + 46
  const py = MAG_HOOK.y + 54
  const top = py + 29
  const bottom = (MAG_CLEAN_TABLE - cy) / K
  ctx.save()
  const g = ctx.createLinearGradient(px - 25, 0, px + 25, 0)
  g.addColorStop(0, '#C99A61')
  g.addColorStop(0.5, '#E3BE89')
  g.addColorStop(1, '#B8874E')
  rr(ctx, px - 25, top, 50, bottom - top, 4)
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#9A6E38'
  ctx.lineWidth = 1
  ctx.stroke()
  rr(ctx, px - 28, top - 1, 56, 6, 2)
  ctx.fillStyle = '#EBCB9B'
  ctx.fill()
  ctx.strokeStyle = '#9A6E38'
  ctx.lineWidth = 0.9
  ctx.stroke()
  ctx.restore()
}

function drawMagClean(ctx, st, step, clock) {
  if (step === 0) {
    ctx.save()
    ctx.translate(0, -4)
    ctx.scale(1.08, 1.08)
    drawMagHistory(ctx, { clock, pull: st.pull, showAll: true })
    ctx.restore()
    drawCleanTop(ctx, '🐴 1654 年：16 匹马才拉开', '马德堡半球 · Ø35.5 cm', 'info')
    drawCleanPill(ctx, 0, -76.5, '两只直径 35.5 cm 铜半球合拢抽成真空 · 每边 8 匹共 16 匹', {
      fs: 11.0, h: 24, bg: 'rgba(255,248,231,0.96)', stroke: '#E6C37A', color: '#8A5A00',
    })
    drawCleanSummary(ctx, '1654 年马德堡实验：直径 35.5 cm 铜半球抽成真空，每边 8 匹共 16 匹马才拉开')
    return
  }
  drawAtmRoom(ctx, 644, 480, MAG_CLEAN_TABLE)
  if (step === 1) {
    const cur = st.curKpa
    const K = MAG1_K
    const cx = MAG1_CX
    const cy = MAG1_CY
    ctx.save()
    ctx.translate(cx, cy)
    ctx.scale(K, K)
    drawMagdeburg(ctx, {
      rCm: 20, clock, pressureArrows: true, cutaway: true,
      showAir: cur > 0.6, airFrac: cur / 101.325, vacuum: cur <= 0.6,
    })
    drawMagPumpBlock(ctx, K, cy)
    drawMagPump(ctx, MAG_HOOK.x, MAG_HOOK.y, { pump: st.pump, clock })
    ctx.restore()
    drawCleanTop(ctx, '② 抽成真空：球内 101.3 → 0 kPa', st.done ? '已抽成真空 · p内 = 0 kPa' : `抽气中… p内 = ${cur.toFixed(1)} kPa`, st.done ? 'ok' : 'info')
    drawCleanPill(ctx, cx - 4, -77, '外部大气压 101.3 kPa（不变）', {
      fs: 11.0, h: 24, bg: 'rgba(227,242,253,0.97)', stroke: '#90CAF9', color: '#0D47A1',
    })
    drawCleanCard(ctx, -16, -88, 330, 154, { stroke: '#D9C2E2' })
    cleanTxt(ctx, '球内气压 p内（紫色点 = 空气分子）', -2, -68, { fs: 11.0, weight: 700, color: '#6A1B9A', align: 'left' })
    cleanTxt(ctx, `${cur.toFixed(1)} kPa`, -2, -25, { fs: 33, weight: 900, color: C_PURPLE, align: 'left', font: MONO })
    cleanTxt(ctx, '球外大气压 p外 = 101.3 kPa（不变）', -2, 8, { fs: 11.2, weight: 700, color: '#37474F', align: 'left' })
    rr(ctx, -2, 24, 298, 8, 4)
    ctx.fillStyle = '#ECEFF1'
    ctx.fill()
    const ratio = clamp(cur / 101.325)
    if (ratio > 0.002) {
      rr(ctx, -2, 24, Math.max(3, 298 * ratio), 8, 4)
      ctx.fillStyle = 'rgba(106,27,154,0.72)'
      ctx.fill()
    }
    cleanTxt(ctx, '初始 101.3 kPa', -2, 47, { fs: 10.4, weight: 700, color: '#78909C', align: 'left' })
    cleanTxt(ctx, '真空 0 kPa', 296, 47, { fs: 10.4, weight: 700, color: C_PURPLE, align: 'right' })

    drawCleanCard(ctx, -16, 76, 330, 92, { fill: 'rgba(243,229,245,0.95)', stroke: '#CE93D8' })
    cleanTxt(ctx, '压强差 Δp = p外 − p内', -2, 96, { fs: 12.2, weight: 800, color: '#4A148C', align: 'left' })
    cleanTxt(ctx, `= ${(101.325 - cur).toFixed(1)} kPa`, -2, 119, { fs: 19, weight: 900, color: C_BLUE, align: 'left', font: MONO })
    cleanFitTxt(ctx, '紫色小点 = 球内空气，越抽越少；外部箭头把半球压紧', -2, 144, 300, { fs: 10.6, weight: 700, color: '#455A64', align: 'left', minFs: 10.0 })
    drawCleanSummary(ctx, cur <= 0.6 ? '抽成真空：球内 101.3 → 0 kPa，外部大气压从四面八方把两半球压紧' : '抽气中：球内空气分子逐渐减少，外部大气压始终把两半球压紧')
    return
  }

  const K = step === 2 ? 1.2 : 1.1
  const cx = step === 2 ? -162 : -175
  const cy = step === 2 ? 48 : 57.5
  ctx.save()
  ctx.translate(cx, cy)
  ctx.scale(K, K)
  drawMagdeburg(ctx, { rCm: 20, clock, pressureArrows: true, cutaway: true, vacuum: true })
  ctx.restore()

  if (step === 2) {
    drawCleanTop(ctx, '③ 算一算：拉开需要多大拉力？', `R = 20 cm · 真空 · ${st.rows}/4 步`, st.done ? 'ok' : 'info')
    drawCleanCard(ctx, -28, -88, 342, 256)
    cleanTxt(ctx, 'F = Δp·S = (p外 − p内)·πR²', 143, -66, { fs: 14.0, weight: 900, color: '#263238', align: 'center' })
    cleanTxt(ctx, 'R = 0.20 m · 真空 p内 = 0 · S = πR²', 143, -46, { fs: 10.6, weight: 700, color: '#607D8B', align: 'center' })
    const rows = [
      ['① 受力面积 S = πR²', 'S ≈ 0.1257 m² = 1256.64 cm²'],
      ['② 压强差 Δp = p外 − p内', 'Δp = 101325 Pa − 0 = 101325 Pa'],
      ['③ 拉力 F = Δp · S', 'F ≈ 101325 × 0.1257 ≈ 12733 N ≈ 12.7 kN'],
      ['④ 相当于多重？', '≈ 1.27 t 物体的重力（g = 10 N/kg）'],
    ]
    for (let i = 0; i < rows.length; i += 1) {
      if (i >= st.rows) continue
      const yy = -20 + i * 42
      cleanTxt(ctx, rows[i][0], -10, yy, { fs: 11.2, weight: 800, color: i === 3 ? C_ORANGE : '#00695C', align: 'left' })
      cleanFitTxt(ctx, rows[i][1], -10, yy + 18, 306, {
        fs: 10.8, weight: i === 2 || i === 3 ? 900 : 800,
        color: i === 3 ? C_ORANGE : i === 2 ? C_BLUE : '#37474F', align: 'left', minFs: 10.2,
        font: i === 3 ? CLEAN_FONT : MONO,
      })
    }
    if (st.rows === 4) {
      cleanFitTxt(ctx, '理想模型：不计摩擦与自重；吨按 g = 10 N/kg 折算', 143, 148, 310, { fs: 10.2, weight: 700, color: '#8A5A00', align: 'center', minFs: 9.8 })
    }
    drawCleanSummary(ctx, 'F = Δp·S = 101325 Pa × 0.1257 m² ≈ 12733 N ≈ 12.7 kN')
    return
  }

  const info = MAG3_TXT[st.idx]
  drawCleanTop(ctx, '④ 易错辨析：是“压”不是“吸”', `易错点 ${st.idx + 1}/3`, 'warn')
  drawCleanCard(ctx, -50, -88, 364, 256, { fill: 'rgba(255,245,245,0.97)', stroke: '#EF9A9A' })
  const tabs = ['压不是吸', 'F ∝ R²', '不真空']
  for (let i = 0; i < 3; i += 1) {
    const on = i === st.idx
    const x = -40 + i * 115
    rr(ctx, x, -76, 110, 26, 13)
    ctx.fillStyle = on ? 'rgba(255,243,224,0.98)' : 'rgba(255,255,255,0.9)'
    ctx.fill()
    ctx.strokeStyle = on ? '#FB8C00' : '#E0E7EE'
    ctx.lineWidth = on ? 1.5 : 1
    ctx.stroke()
    cleanTxt(ctx, tabs[i], x + 55, -62.6, { fs: 11.0, weight: on ? 900 : 700, color: on ? C_ORANGE : '#78909C' })
  }
  cleanFitTxt(ctx, info.t, -36, -27, 332, { fs: 14.0, weight: 900, color: C_RED, align: 'left', minFs: 12.0 })
  for (let i = 0; i < info.l.length; i += 1) {
    cleanFitTxt(ctx, info.l[i], -36, 10 + i * 23, 332, { fs: 11.8, weight: 700, color: '#37474F', align: 'left', minFs: 10.4 })
  }
  drawCleanCard(ctx, -38, 72, 340, 84, { r: 11, fill: 'rgba(227,242,253,0.82)', stroke: '#BBDEFB' })
  if (st.idx === 0) {
    cleanTxt(ctx, 'Δp = p外 − p内 ≈ 101.3 kPa', 132, 95, { fs: 13.6, weight: 900, color: C_BLUE, align: 'center' })
    cleanTxt(ctx, '外部大气压从四面八方压紧半球', 132, 119, { fs: 11.6, weight: 800, color: '#37474F', align: 'center' })
    cleanTxt(ctx, '内部真空，没有气体从里面“吸”', 132, 140, { fs: 11.0, weight: 700, color: C_PURPLE, align: 'center' })
  } else if (st.idx === 1) {
    cleanTxt(ctx, 'R×2 → S×4 → F×4', 132, 95, { fs: 15.0, weight: 900, color: C_ORANGE, align: 'center' })
    cleanFitTxt(ctx, 'R = 10/20/30 cm → F = 3.2/12.7/28.6 kN', 132, 119, 316, { fs: 11.0, weight: 800, color: C_BLUE, align: 'center', minFs: 10.2 })
    cleanTxt(ctx, 'F = Δp·πR² ∝ R²', 132, 140, { fs: 11.6, weight: 900, color: '#37474F', align: 'center' })
  } else {
    cleanTxt(ctx, 'p内 ↑ → Δp ↓ → F ↓', 132, 95, { fs: 15.0, weight: 900, color: C_PURPLE, align: 'center' })
    cleanTxt(ctx, 'Δp = p外 − p内 变小', 132, 119, { fs: 11.6, weight: 800, color: C_BLUE, align: 'center' })
    cleanTxt(ctx, '没抽成真空也能拉开；抽得越空 F 越大', 132, 140, { fs: 10.8, weight: 800, color: '#37474F', align: 'center' })
  }
  drawCleanSummary(ctx, st.idx === 0
    ? '半球不是被“吸”住：是外部大气压从四面八方把它压紧'
    : st.idx === 1 ? 'F = Δp·πR² ∝ R²：R×2 → 面积×4 → 拉力×4（3.2/12.7/28.6 kN）'
      : '没抽成真空：Δp = p外 − p内 变小 → F 变小；抽得越空 F 越大')
}

function drawScene(ctx, st, sub, step, clock, clean = false) {
  if (clean) {
    if (sub === 'torricelli') drawTorrClean(ctx, st, step, clock)
    else if (sub === 'altitude') drawAltClean(ctx, st, step, clock)
    else drawMagClean(ctx, st, step, clock)
    return
  }
  if (sub === 'torricelli') drawTorrT1(ctx, st, step, clock)
  else if (sub === 'altitude') drawAltT1(ctx, st, step, clock)
  else drawMagT1(ctx, st, step, clock)
}

/* ================================================================== */
export default function AtmosphericPressureScene() {
  const { compact, portrait } = useStageLayout()
  const cleanLandscape = compact && !portrait
  useHideMobileFit(cleanLandscape)
  const cleanRef = useRef(cleanLandscape)
  cleanRef.current = cleanLandscape

  const initialTab = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('tab') === '2' ? 2 : 1
  const [tab, setTab] = useState(initialTab)
  const [labKey, setLabKey] = useState(0)
  const S = useRef({ tab: initialTab, sub: 'torricelli', step: 0, t: 0, run: false, dinged: false })
  const canvasRef = useRef(null)
  const animRef = useRef(0)
  const lastKey = useRef('')
  const compactRef = useRef(compact)
  compactRef.current = compact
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
        const dur = DUR[s.sub][s.step] || 0
        if (s.t >= dur) s.t = dur
      }
      const st = demoState(s.sub, s.step, s.t, s.run)
      ctx.save()
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.restore()
      ctx.save()
      if (cleanRef.current) ctx.translate(R.W / 2, -CLEAN_TOP)
      else ctx.translate(R.W / 2, R.H / 2)
      drawScene(ctx, { ...st, t: s.t }, s.sub, s.step, now / 1000, cleanRef.current)
      ctx.restore()

      if (s.run && st.done && !s.dinged) {
        s.dinged = true
        ding(1)
      }
      const key = `${s.sub}|${s.step}|${st.done ? 1 : 0}|${st.hl || ''}|${st.idx != null ? st.idx : ''}|${st.settled ? 1 : 0}|${st.rows != null ? st.rows : ''}|${st.shown != null ? st.shown : ''}|${Math.floor(s.t * 60)}`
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
  function chooseSub(k) {
    const s = S.current
    if (s.sub === k) return
    s.sub = k
    s.step = 0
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
  const sub = s.sub
  const step = s.step
  const st = demoState(sub, step, s.t, s.run)
  const { done } = st
  const running = s.run && !done
  const L = LESSON[sub]

  function primaryFn() {
    ensureAudio()
    const cur = S.current
    const d = DUR[cur.sub][cur.step]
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

  const PRIMARY_IDLE = {
    torricelli: ['▶ 演示：认器材（水银槽 → 玻璃管 → 水银 → 刻度尺）', '▶ 演示：灌满 → 放开 → 水银降到 760 mm', '▶ 演示：Ø8 → Ø16 → Ø24 mm，再倾斜到 30°', '▶ 演示：易错辨析（斜长 / 粗管 / 混空气）'],
    altitude: ['▶ 演示：同一只气压计，从海平面带到珠峰会怎样？', '▶ 演示：海拔 0 → 3000 → 6000 → 8848 → 9000 m', '▶ 演示：读数据找规律（101.3 → 31.4 kPa）', '▶ 演示：应用与易错（高压锅 / 12 m 口诀）'],
    magdeburg: ['▶ 演示：1654 年马德堡半球（16 匹马）', '▶ 演示：抽气 101.3 → 0 kPa，外部大气压压紧半球', '▶ 演示：算一算 F = Δp·S ≈ 12.7 kN', '▶ 演示：易错辨析（压不是吸 / F ∝ R²）'],
  }
  const PRIMARY_RUN = {
    torricelli: ['正在演示：逐项点亮器材…', '正在演示：水银下降 → 停在 760 mm…', '正在演示：换管径 → 倾斜…', '正在演示：三个易错点…'],
    altitude: ['正在演示：海平面 0 m 情境…', '正在演示：海拔逐档升高…', '正在演示：读出五个海拔的气压…', '正在演示：应用与易错…'],
    magdeburg: ['正在演示：1654 年历史场景…', '正在演示：抽气 → 真空 → 压紧…', '正在演示：面积 → 压强差 → 拉力…', '正在演示：三个易错点…'],
  }
  const primaryLabel = !s.run ? PRIMARY_IDLE[sub][step] : done ? '↺ 再演示一次' : PRIMARY_RUN[sub][step]

  /* ---- 顶栏实时数据（compact 3 项 / 桌面 3 项） ---- */
  let liveItems
  if (sub === 'torricelli') {
    if (step === 0) {
      liveItems = [['水银槽', 'Ø200 mm', C_TEAL], ['玻璃管', '1000 mm', C_BLUE], ['水银', 'ρ = 13.6 g/cm³', C_ORANGE]]
    } else if (step === 1) {
      liveItems = [['管内水银', st.settled ? '760.2 mm' : `下降中 ${st.h.toFixed(0)} mm`, C_BLUE], ['管顶', '真空', C_PURPLE], ['外界气压', '101.3 kPa', C_RED]]
    } else if (step === 2) {
      const Ls = st.tilt > 0.5 ? TORR_H0 / Math.cos((st.tilt * Math.PI) / 180) : TORR_H0
      liveItems = [['管径 / 倾角', `Ø${st.tubeMm} mm · θ${st.tilt.toFixed(0)}°`, C_TEAL], ['竖直高度 h', '760.2 mm', C_BLUE], ['斜长 L', formatMmH(Ls), C_ORANGE]]
    } else {
      liveItems = [['易错点', `${st.idx + 1}/3`, C_RED], ['竖直高度 h', formatMmH(st.h), C_BLUE], ['管内', st.leak ? '混入空气 20 kPa' : '真空', C_PURPLE]]
    }
  } else if (sub === 'altitude') {
    const info = altitudeInfo(st.altM)
    if (step === 0) {
      liveItems = [['海拔', '0 m', C_TEAL], ['大气压', formatKpa(info.pressurePa), C_BLUE], ['水银柱', formatHgMm(info.hgMm), C_ORANGE]]
    } else if (step === 1) {
      liveItems = [['海拔', formatAlt(info.altM), C_TEAL], ['大气压', formatKpa(info.pressurePa), C_BLUE], ['水银柱', formatHgMm(info.hgMm), C_ORANGE]]
    } else if (step === 2) {
      liveItems = [['海拔', '8848 m', C_TEAL], ['大气压', '31.4 kPa', C_BLUE], ['读数点', `${st.shown}/5`, C_ORANGE]]
    } else {
      liveItems = [['规律', '海拔↑ → 气压↓', C_BLUE], ['近地面', '≈12 m/mmHg', C_ORANGE], ['高原煮饭', '用高压锅', C_GREEN]]
    }
  } else if (step === 0) {
    liveItems = [['年份', '1654 年', C_TEAL], ['半球', '直径 35.5 cm', C_ORANGE], ['拉开的马', '16 匹', C_PURPLE]]
  } else if (step === 1) {
    const cur = st.curKpa
    liveItems = [['球内气压', `${cur.toFixed(1)} kPa`, C_PURPLE], ['大气压', '101.3 kPa', C_RED], ['压强差 Δp', `${(101.325 - cur).toFixed(1)} kPa`, C_BLUE]]
  } else if (step === 2) {
    liveItems = [['受力面积 S', '0.1257 m²', C_PURPLE], ['压强差 Δp', '101325 Pa', C_BLUE], ['所需拉力 F', '≈ 12.7 kN', C_ORANGE]]
  } else {
    liveItems = [['易错点', `${st.idx + 1}/3`, C_RED], ['本质', '大气压“压”紧', C_RED], ['F = Δp·πR²', 'F ∝ R²', C_ORANGE]]
  }

  let liveItemsClean
  if (sub === 'torricelli') {
    if (step === 0) {
      liveItemsClean = [['① 水银槽', 'Ø200 mm', C_TEAL], ['② 玻璃管', '1000 mm', C_BLUE], ['③ 水银', 'ρ = 13.6 g/cm³', C_ORANGE], ['④ 刻度尺', '0–100 cm', C_PURPLE]]
    } else if (step === 1) {
      liveItemsClean = [['竖直高度 h', st.settled ? '760.2 mm' : `${st.h.toFixed(0)} mm`, C_BLUE], ['管顶', '真空', C_PURPLE], ['外界气压', '101.3 kPa', C_RED], ['状态', st.settled ? '静止' : '下降中', C_TEAL]]
    } else if (step === 2) {
      const Ls = st.tilt > 0.5 ? TORR_H0 / Math.cos((st.tilt * Math.PI) / 180) : TORR_H0
      liveItemsClean = [['管径', `Ø${st.tubeMm} mm`, C_TEAL], ['倾角 θ', `${st.tilt.toFixed(0)}°`, C_ORANGE], ['竖直高度 h', '760.2 mm', C_BLUE], ['斜长 L', formatMmH(Ls), C_PURPLE]]
    } else {
      liveItemsClean = [['易错点', `${st.idx + 1}/3`, C_RED], ['竖直高度 h', formatMmH(st.h), C_BLUE], ['管内', st.leak ? '混入空气' : '真空', C_PURPLE], ['气体压强', st.leak ? '20 kPa' : '0 kPa', C_ORANGE]]
    }
  } else if (sub === 'altitude') {
    const info = altitudeInfo(st.altM)
    if (step === 0) {
      liveItemsClean = [['海拔', '0 m', C_TEAL], ['大气压', formatKpa(info.pressurePa), C_BLUE], ['水银柱', formatHgMm(info.hgMm), C_ORANGE], ['温度', 'ISA 15 ℃', C_PURPLE]]
    } else if (step === 1) {
      liveItemsClean = [['海拔', formatAlt(info.altM), C_TEAL], ['档位', `${st.idx + 1}/5 档`, C_PURPLE], ['大气压', formatKpa(info.pressurePa), C_BLUE], ['水银柱', formatHgMm(info.hgMm), C_ORANGE]]
    } else if (step === 2) {
      liveItemsClean = [['读点数', `${st.shown}/5`, C_ORANGE], ['海拔点', '8848 m', C_TEAL], ['大气压', '31.4 kPa', C_BLUE], ['水银柱', '236 mmHg', C_PURPLE]]
    } else {
      liveItemsClean = [['规律', '海拔↑ → 气压↓', C_BLUE], ['近地面', '≈12 m/mmHg', C_ORANGE], ['珠峰实际', '236 mmHg', C_PURPLE], ['应用', '高压锅 / 吸管', C_GREEN]]
    }
  } else if (step === 0) {
    liveItemsClean = [['年份', '1654 年', C_TEAL], ['直径', '35.5 cm', C_ORANGE], ['每边', '8 匹', C_PURPLE], ['共', '16 匹马', C_RED]]
  } else if (step === 1) {
    const cur = st.curKpa
    liveItemsClean = [['球内气压', `${cur.toFixed(1)} kPa`, C_PURPLE], ['外界气压', '101.3 kPa', C_RED], ['压强差 Δp', `${(101.325 - cur).toFixed(1)} kPa`, C_BLUE], ['球内空气', `${Math.round((cur / 101.325) * 100)}%`, C_TEAL]]
  } else if (step === 2) {
    liveItemsClean = [['面积 S', '0.1257 m²', C_PURPLE], ['压强差 Δp', '101325 Pa', C_BLUE], ['拉力 F', '12.7 kN', C_ORANGE], ['约', '1.27 t', C_GREEN]]
  } else {
    liveItemsClean = [['本质', '大气压“压”紧', C_RED], ['关系', 'F ∝ R²', C_ORANGE], ['真空 Δp', '101.3 kPa', C_BLUE], ['易错点', `${st.idx + 1}/3`, C_PURPLE]]
  }

  const CLEAN_SUB_PILL = {
    torricelli: 'A 托里拆利',
    altitude: 'B 海拔气压',
    magdeburg: 'C 马德堡',
  }
  const CLEAN_IDLE = {
    torricelli: ['▶ 演示：逐项认器材', '▶ 演示：水银降到 760 mm', '▶ 演示：换管径 → 倾斜', '▶ 演示：三个易错点'],
    altitude: ['▶ 演示：海拔与气压情境', '▶ 演示：海拔逐档升高', '▶ 演示：读数据找规律', '▶ 演示：应用与易错'],
    magdeburg: ['▶ 演示：1654 年历史', '▶ 演示：抽气 → 真空', '▶ 演示：算一算拉力', '▶ 演示：三个易错点'],
  }
  const CLEAN_RUN = {
    torricelli: ['演示中：点亮器材…', '演示中：下降 → 760 mm…', '演示中：换管径 / 倾斜…', '演示中：易错点…'],
    altitude: ['演示中：海平面情境…', '演示中：逐档升高…', '演示中：读出五个读数…', '演示中：应用与易错…'],
    magdeburg: ['演示中：历史场景…', '演示中：抽气 → 真空…', '演示中：计算拉力…', '演示中：易错点…'],
  }
  const cleanPrimaryLabel = !s.run ? CLEAN_IDLE[sub][step] : done ? '↺ 再演示一次' : CLEAN_RUN[sub][step]

  const title = '大气压强'
  const subName = SUBS.find((x) => x.key === sub).name
  const compactLive = compact ? liveItems.map(([k, v, c]) => [k, v, c]) : liveItems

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
        <NbAtmosphericLab key={labKey} />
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
            <div className="sh-step-rail" style={styles.railRow} data-role="sub-rail">
              <div style={styles.subRail}>
                {SUBS.map((x) => (
                  <button
                    key={x.key}
                    type="button"
                    data-sub={x.key}
                    style={{ ...styles.railBtn, ...(sub === x.key ? styles.railOn : null) }}
                    onClick={() => chooseSub(x.key)}
                  >
                    {x.pill}
                  </button>
                ))}
              </div>
              <div style={styles.subRail}>
                {STEPS[sub].map((item, i) => (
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
              </div>
              <button
                type="button"
                style={{ ...styles.railBtn, ...styles.railGo, ...(running ? styles.busy : null) }}
                disabled={running}
                onClick={primaryFn}
              >
                {PRIMARY_IDLE[sub][step]}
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
                <div style={{ ...styles.panelTitle, ...(compact ? { fontSize: 12.8 } : null), ...(cleanLandscape ? { fontSize: 14 } : null) }}>{cleanLandscape ? '🧪 大气压强' : compact ? '🧪 大气压强' : `🧪 大气压强 · ${subName}`}</div>
                {!cleanLandscape && <div style={styles.panelSub}>{compact ? `${subName} · 第 ${step + 1}/4 步` : `${subName} · 第 ${step + 1}/4 步 · 控制变量法`}</div>}
              </div>
              <span style={styles.badge}>八年级</span>
            </div>

            <div style={{ ...styles.subRow, ...(cleanLandscape ? styles.subRowClean : null) }} data-role="subs">
              {SUBS.map((x) => (
                <button
                  key={x.key}
                  type="button"
                  data-sub={x.key}
                  style={{
                    ...styles.subBtn, ...(sub === x.key ? styles.subOn : null),
                    ...(compact ? styles.subBtnCompact : null), ...(cleanLandscape ? styles.subBtnClean : null),
                  }}
                  onClick={() => chooseSub(x.key)}
                >
                  {cleanLandscape ? CLEAN_SUB_PILL[x.key] : x.pill}
                </button>
              ))}
            </div>

            {(!compact || cleanLandscape) && (
              <div style={cleanLandscape ? { ...styles.stepRow, ...styles.stepRowClean } : styles.stepRow}>
                {STEPS[sub].map((item, i) => (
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
              {(cleanLandscape ? liveItemsClean : compactLive).map(([k, v, color]) => (
                <div key={k} style={styles.liveItem}>
                  <span>{k}</span>
                  <b style={{ color, fontWeight: 800, fontSize: cleanLandscape ? 10.6 : compact ? 10 : 11.5, whiteSpace: cleanLandscape ? 'nowrap' : compact ? 'nowrap' : 'normal' }}>{v}</b>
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
                <Section title="实验目的" color="#1565C0"><RichText text={L.purpose} /></Section>
                <Section title="实验原理" color="#6A1B9A"><RichText text={L.principle} /></Section>
                <Section title="实验器材" color="#0277BD"><RichText text={L.apparatus} /></Section>
              </>
            )}
            <Section title="操作步骤" color="#2E7D32">
              <ol style={styles.ol}>
                {L.guide[step].map((line, i) => <li key={i}><RichText text={line} /></li>)}
              </ol>
            </Section>
            <Section title="注意事项" color="#C62828">
              <ul style={styles.ul}>
                {L.notes[step].map((line, i) => <li key={i}><RichText text={line} /></li>)}
              </ul>
            </Section>
            <Section title="实验结论" color="#E65100"><div><RichText text={L.conclusion[step]} /></div></Section>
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
              <div style={styles.footNote}>{L.foot}</div>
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
  railRow: { display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 6, flex: '0 0 auto' },
  subRail: { display: 'flex', gap: 4, flexWrap: 'wrap' },
  side: {
    width: 350, flex: '0 0 350px', minHeight: 0, background: '#fff', borderLeft: '1px solid #DDE5ED',
    boxShadow: '-6px 0 18px rgba(38,50,56,0.04)', display: 'flex', flexDirection: 'column',
  },
  sideCompact: { width: 284, flex: '0 0 284px' },
  sideStack: { width: '100%', flex: '1 1 auto', maxHeight: 'none', minHeight: 0, borderLeft: 'none', borderTop: '1px solid #DDE5ED', boxShadow: '0 -6px 18px rgba(38,50,56,0.10)' },
  sideScroll: { flex: '1 1 auto', minHeight: 0, overflowY: 'auto', padding: '12px 14px 10px', boxSizing: 'border-box' },
  sideScrollCompact: { padding: '9px 11px 6px' },
  sideFooter: { flex: '0 0 auto', padding: '8px 14px 12px', borderTop: '1px solid #EEF2F6', background: '#fff' },
  panelHead: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, marginBottom: 8 },
  panelHeadCompact: { marginBottom: 6 },
  panelTitle: { fontSize: 15, fontWeight: 800, color: '#263238' },
  panelSub: { fontSize: 11, color: '#78909C', marginTop: 3 },
  badge: { fontSize: 10, color: '#1565C0', background: '#E3F2FD', borderRadius: 999, padding: '3px 8px', whiteSpace: 'nowrap' },
  subRow: { display: 'flex', gap: 5, marginBottom: 8, flexWrap: 'wrap' },
  subRowClean: { display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr) minmax(0,1fr)', gap: 4, marginBottom: 6 },
  subBtn: { flex: '1 1 30%', border: '1px solid #CFD8DC', background: '#FAFCFE', color: '#546E7A', borderRadius: 7, padding: '7px 2px', fontSize: 10.4, cursor: 'pointer', whiteSpace: 'nowrap' },
  subBtnCompact: { flex: '1 1 0', minWidth: 0, fontSize: 9.2, padding: '6px 1px' },
  subBtnClean: { flex: 'none', minWidth: 0, width: '100%', boxSizing: 'border-box', padding: '6px 0', fontSize: 10.4, lineHeight: '16px', minHeight: 32, overflow: 'hidden' },
  subOn: { flex: '1 1 30%', border: '1.5px solid #00897B', background: '#E0F2F1', color: '#00695C', borderRadius: 7, padding: '6px 2px', fontSize: 10.4, fontWeight: 800, cursor: 'pointer', whiteSpace: 'nowrap' },
  stepRow: { display: 'flex', gap: 5, marginBottom: 10, flexWrap: 'wrap' },
  stepRowClean: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 5, marginBottom: 8 },
  stepBtn: { flex: '1 1 21%', border: '1px solid #CFD8DC', background: '#FAFCFE', color: '#546E7A', borderRadius: 7, padding: '7px 2px', fontSize: 9.8, cursor: 'pointer', whiteSpace: 'nowrap' },
  stepOn: { flex: '1 1 21%', border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 7, padding: '7px 2px', fontSize: 9.8, fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' },
  stepBtnClean: { flex: 'none', padding: '8px 2px', fontSize: 10.8, lineHeight: '16px', minHeight: 32, boxSizing: 'border-box' },
  stepOnClean: { flex: 'none', padding: '8px 2px', fontSize: 10.8, lineHeight: '16px', minHeight: 32, boxSizing: 'border-box' },
  section: { borderTop: '1px solid #EEF2F6', padding: '6px 0 5px' },
  sectionTitle: { fontSize: 11, fontWeight: 800, letterSpacing: 0.4, marginBottom: 4 },
  sectionBody: { fontSize: 11.5, lineHeight: 1.65, color: '#455A64', whiteSpace: 'pre-wrap' },
  ol: { margin: 0, paddingLeft: 17 },
  ul: { margin: 0, paddingLeft: 16 },
  liveCard: { display: 'grid', gridTemplateColumns: '1fr 1fr 1.1fr', gap: 6, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '7px 9px', marginTop: 4, marginBottom: 6 },
  liveCardCompact: { gridTemplateColumns: '1fr 1fr 1.05fr' },
  liveCardClean4: { gridTemplateColumns: '1fr 1fr', gap: 4, padding: '7px 7px' },
  liveItem: { display: 'flex', flexDirection: 'column', gap: 2, fontSize: 10, color: '#78909C', minWidth: 0 },
  railBtn: { border: '1px solid #CFD8DC', background: 'rgba(255,255,255,0.92)', color: '#546E7A', borderRadius: 999, padding: '5px 10px', fontSize: 11, cursor: 'pointer', whiteSpace: 'nowrap', boxShadow: '0 1px 4px rgba(38,50,56,0.08)' },
  railOn: { border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', fontWeight: 700 },
  railGo: { border: '1px solid #FB8C00', background: 'rgba(255,243,224,0.95)', color: '#E65100', fontWeight: 700 },
  primary: { width: '100%', border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 8, padding: '10px 8px', fontSize: 13, fontWeight: 700, cursor: 'pointer' },
  primaryCompact: { padding: '8px 6px', fontSize: 11.5, lineHeight: 1.35, boxSizing: 'border-box' },
  busy: { opacity: 0.62, cursor: 'default' },
  footNote: { marginTop: 6, fontSize: 10, color: '#90A4AE', textAlign: 'center' },
}