/* 卡诺循环与热机效率 —— Tab1「实验演示」按抖音科普视频《卡诺热机的原理》的讲法重做
 *
 * 统一口径（carnotModel.js）：高温热源 T₁ = 600 K（327 ℃）、低温热源 T₂ = 300 K（27 ℃），
 * nR = 0.20 J/K、cU = 0.30 J/K、γ = 5/3、U = 0.30T，V₁ = 200 mL。
 *   A(600 K, 200 mL, 600 kPa, U 180 J) →①等温膨胀 → B(600 K, 256.8 mL, 467.3 kPa)
 *   →②绝热膨胀 → C(300 K, 726.4 mL, 82.6 kPa, U 90 J) →③等温压缩 → D(300 K, 565.7 mL, 106.1 kPa)
 *   →④绝热压缩 → A；Q₁ = +30 J，Q₂ = −15 J，W净 = 15 J，η = 50% = 1 − T₂/T₁。
 *
 * 12 个章节（侧栏可跳转）：问题 → 换热底座 → ①等温膨胀 → ②绝热膨胀 → ③等温压缩 → ④绝热压缩
 *   → 循环净功 → 熵平衡 → 100 焦耳的去向 → 卡诺效率 → 不可逆损耗 → 电站冷端。
 * 画面：深青底 + 斜色带、左上衬线大标题、横置玻璃气缸（缸底换热底座切换）+ 右侧奶油色 p–V 卡片、
 *   底部进度图例条 + 字幕带；浅色底章节（循环净功 / 熵平衡）改用深色字。
 * 物理量一律由 carnotModel.stateAt / cycleConsts / pvCurve 现算，画布读数与侧栏同帧一致。
 */
import { useEffect, useRef, useState } from 'react'
import SceneShell from '../ui/SceneShell'
import { useCompactUI } from '../utils/compactUI'
import { THERMAL_LESSONS, THERMAL_HANDS_ON } from './thermalLessons'
import NbCarnotLab from './NbCarnotLab'
import { CARNOT, stateAt, cycleConsts, pvCurve, fmtSign } from './carnotModel'

const DESIGN_W = 620
const DESIGN_H = 380
const FONT = '"Noto Sans SC","PingFang SC","HarmonyOS Sans SC","Microsoft YaHei",system-ui,sans-serif'
const SERIF = '"Noto Serif SC","Songti SC","STSong","SimSun",serif'

const T1 = 600
const T2 = CARNOT.T2
const CONST = cycleConsts(T1)

const C = {
  cream: '#F2ECDA',
  dim: 'rgba(242,236,218,0.62)',
  hot: '#E4553B',
  cold: '#4FC3C7',
  gold: '#F0B64B',
  card: '#EFE3C7',
  cardInk: '#22343A',
}

const DUR = [1.0, 1.0, 4.0, 3.8, 4.0, 3.8, 5.0, 3.0, 5.2, 4.6, 1.4, 1.0]

const CHAPTERS = [
  { short: '提出问题', rail: '问题', title: '卡诺热机' },
  { short: '换热底座', rail: '底座', title: '换热底座' },
  { short: '① 等温膨胀', rail: '①等温胀', title: '等温膨胀' },
  { short: '② 绝热膨胀', rail: '②绝热胀', title: '绝热膨胀' },
  { short: '③ 等温压缩', rail: '③等温缩', title: '等温压缩' },
  { short: '④ 绝热压缩', rail: '④绝热缩', title: '绝热压缩' },
  { short: '循环净功', rail: '净功', title: '循环净功' },
  { short: '熵平衡', rail: '熵', title: '熵平衡' },
  { short: '100 J 去向', rail: '去向', title: '100 焦耳的去向' },
  { short: '卡诺效率', rail: '效率', title: '卡诺效率' },
  { short: '不可逆损耗', rail: '损耗', title: '不可逆损耗' },
  { short: '电站冷端', rail: '冷端', title: '电站冷端' },
]

const PRIMARY = [
  ['▶ 提出问题：100 J 能全变成功吗', '演示中…'],
  ['▶ 认识换热底座', '演示中…'],
  ['🔥 接触高温热源，等温膨胀', '等温膨胀中…'],
  ['🧱 换上隔热垫，绝热膨胀', '绝热膨胀中…'],
  ['❄️ 接触低温热源，等温压缩', '等温压缩中…'],
  ['🧱 再次隔热，绝热压缩', '绝热压缩中…'],
  ['▶ 描出循环，看净功面积', '描线中…'],
  ['▶ 天平：两边的熵', '演示中…'],
  ['▶ 追踪 100 J 的去向', '追踪中…'],
  ['▶ 把热源升到 750 K', '升温中…'],
  ['▶ 看真实热机的损耗', '演示中…'],
  ['▶ 河边的电站', '演示中…'],
]

const GUIDE = [
  [
    '锅炉送来 100 J 热量。热机能不能把这 100 J 全部变成对外做的功？',
    '如果能，低温热源就不需要了——但自然界里所有热机都必须向冷源排放一部分热量。',
    '卡诺给出了答案：工作在高温热源 T₁ 与低温热源 T₂ 之间的理想热机，效率最高只有 η = 1 − T₂/T₁。',
    '下面用 600 K 高温热源和 300 K 低温热源，跟着四个过程走完一个循环。',
  ],
  [
    '气缸底部是换热底座：高温热源（红，600 K）、低温热源（青，300 K）、隔热垫（斜纹）三块可切换。',
    '气缸内封着一定质量的理想气体（nR = 0.20 J/K，内能 U = 0.30T J），活塞无摩擦。',
    '接热源：缸内气体偏暖、分子运动加快；接冷源：缸内偏青、向外放热；接隔热垫：Q = 0，不交换热量。',
    '四个过程就是底座四次切换：热源 → 隔热垫 → 冷源 → 隔热垫。',
  ],
  [
    '初态 A：T₁ = 600 K（327 ℃）、V₁ = 200 mL、p₁ = 600 kPa、U = 0.30 × 600 = 180 J。',
    '气缸接触 600 K 高温热源，缓慢让活塞右移：气体一边吸热一边对外做功，温度保持 600 K（等温）。',
    '体积由 200 mL 增大到 256.8 mL（V₂/V₁ = e^0.25 ≈ 1.284），吸热 Q₁ = +30 J，气体对外做功 30 J（W = −30 J）。',
    'ΔU = Q + W = (+30 J) + (−30 J) = 0：吸的热全部用来对外做功，到达状态 B。',
  ],
  [
    '状态 B：600 K、256.8 mL、467.3 kPa。换上隔热垫，气缸与外界不再交换热量（Q = 0）。',
    '让气体继续膨胀：没有热量补充，气体对外做功只能消耗内能。',
    '体积由 256.8 mL 增大到 726.4 mL，气体对外做功 90 J（W = −90 J），ΔU = −90 J。',
    '温度由 600 K 降到 300 K（327 → 27 ℃），压强降到 82.6 kPa，到达状态 C。',
  ],
  [
    '状态 C：300 K、726.4 mL、82.6 kPa。把缸底换成 300 K 低温热源，温度保持 300 K（等温）。',
    '缓慢向左压活塞：外界对气体做功，气体同时把等量的热量放给冷源。',
    '体积由 726.4 mL 压缩到 565.7 mL（V₄ = V₃ / e^0.25），外界做功 15 J（W = +15 J），放热 Q₂ = −15 J。',
    'ΔU = Q + W = (−15 J) + (+15 J) = 0：外界做的功全部以热量形式排给冷源，到达状态 D。',
  ],
  [
    '状态 D：300 K、565.7 mL、106.1 kPa。再次换上隔热垫（Q = 0）。',
    '继续向左压活塞：外界做功，热量无处可逃，全部变成气体内能。',
    '体积由 565.7 mL 压回 200 mL，外界做功 90 J（W = +90 J），ΔU = +90 J。',
    '温度由 300 K 升回 600 K（27 → 327 ℃），压强回到 600 kPa，回到初态 A：循环闭合。',
  ],
  [
    '看一个循环在 p–V 图上的闭合路径 A→B→C→D→A（顺时针）。',
    '上方路径 A→B→C 是膨胀过程（dV > 0）：气体对外做功，曲线下的面积是膨胀做功。',
    '下方路径 C→D→A 是压缩过程（dV < 0）：外界对气体做功（压缩耗功），面积比上方小。',
    '两条路径围出的闭合面积 = 每循环一次的净功 W净 = ∮p dV = 15 J（= Q₁ − Q₂）。',
  ],
  [
    '气体走完一圈回到起点：内能回到 180 J，熵也回到起点。',
    '高温热源交出的熵：Q₁/T₁ = 30 J ÷ 600 K = 0.05 J/K。',
    '低温热源收到的熵：Q₂/T₂ = 15 J ÷ 300 K = 0.05 J/K。',
    '可逆循环两者相等：Q₁/T₁ = Q₂/T₂ —— 由此立即得到 Q₂/Q₁ = T₂/T₁，η = 1 − T₂/T₁。',
  ],
  [
    '按比例把吸热看成 100 份：每 100 J 吸热中有多少变成净功？',
    '冷源温度 300 K 是热源 600 K 的一半，所以放热 Q₂ = Q₁ × T₂/T₁ = 50 J。',
    '剩下的 100 − 50 = 50 J 就是对外做的净功。',
    '本实验 Q₁ = 30 J：放热 15 J、净功 15 J，比例同样是 50% : 50%。',
  ],
  [
    '卡诺效率只由两个热源的热力学温度决定：η = 1 − T₂/T₁（T 用 K）。',
    'T₂ = 300 K、T₁ = 600 K：η = 1 − 300/600 = 50%，与实测 W净/Q₁ = 15/30 = 50% 一致。',
    '保持冷源 300 K 不变，把高温热源升到 750 K：η = 1 − 300/750 = 60%。',
    '热源温度越高、冷源温度越低，卡诺效率越高，但永远小于 100%。',
  ],
  [
    '真实热机达不到卡诺线（η = 1 − T₂/T₁）。',
    '摩擦：机械能变成热，白白损失一部分可用于做功的能量。',
    '有限温差传热：热量从高温物体传给温度明显更低的物体，会产生熵。',
    '实际热机效率总比卡诺效率低；减小摩擦、降低传热温差，才能向卡诺线靠近。',
  ],
  [
    '电站（火电厂 / 核电站）本质上就是一台热机：锅炉或反应堆是高温热源，冷却水或冷却塔是低温热源。',
    '蒸汽推动汽轮机做功后，废热由冷却水带走，排入江河或冷却塔。',
    '冷端温度越低、循环越接近卡诺循环，发电效率越高；但冷端也要足够热，才能把热量排出去。',
    '所以冷端和锅炉同样重要：它决定了理论上限 η = 1 − T₂/T₁。',
  ],
]

const NOTES = [
  ['热机必须有两个热源：从高温热源吸热，向低温热源放热，差额才是对外做的净功。', '100 J 是提问用的整数；本实验装置的实际吸热是 Q₁ = 30 J，比例相同。', '卡诺热机是理想模型：无摩擦、准静态、可逆。'],
  ['温度必须用开尔文：600 K = 327 ℃，300 K = 27 ℃。', '换底座 = 改变边界条件；同一时刻只有一块底座接触缸底。', '理想气体：nR = 0.20 J/K、cU = 0.30 J/K、γ = 5/3、U = 0.30T J。'],
  ['等温膨胀要缓慢进行，让气体随时与高温热源充分换热，T 才能恒为 600 K。', '符号约定：吸热 Q > 0、放热 Q < 0；外界对气体做功 W > 0（压缩为正、膨胀为负）。', '等温：ΔU = 0，Q = −W。'],
  ['绝热：Q = 0，ΔU = W；气体对外做功 W 为负，内能减少、温度下降。', '绝热线比等温线更陡：V 增大时 p 下降更快（256.8 → 726.4 mL，467.3 → 82.6 kPa）。', '分子平均速率随温度降低而变小（图中分子变慢）。'],
  ['等温压缩：ΔU = 0，Q = −W；Q 为负表示放热。', '压缩产生的热量要及时交给低温热源，温度才能保持 300 K。', '放热不可避免：不放热，气体回不到初态。'],
  ['绝热压缩：Q = 0，ΔU = W = +90 J，温度升高。', '压缩升温是柴油机压燃的原理。', '循环一周回到初态：ΔU总 = 0，净功只能来自吸热与放热之差。'],
  ['p–V 图上一个循环沿顺时针方向进行，围的面积就是对外净功。', '净功 = 膨胀功 − 压缩耗功（都取绝对值）。', '本实验 Q₁ = 30 J、Q₂ = 15 J，W净 = 30 − 15 = 15 J，与图像面积一致。'],
  ['（拓展）熵是状态量，可逆循环一周工作物质的熵变为 0。', '热源交出的熵与冷源收到的熵相等，天平才平衡。', '两侧热量要各除以对应的热力学温度（开尔文），不是摄氏温度。'],
  ['放热 50 J、净功 50 J 是对 100 J 吸热的比例说明；实验读数按 30 J 计。', '放热是卡诺循环的必然结果：低温热源温度越低，放热占比越小。'],
  ['公式里的温度必须用开尔文：300 K = 27 ℃，750 K = 477 ℃。', '卡诺效率与工作物质、体积比无关，只由 T₁、T₂ 决定。', '100% 效率要求 T₂ = 0 K，做不到；而且 T₂ 须高于环境温度才便于放热。'],
  ['卡诺热机是理想化模型：无摩擦、慢过程、可逆。', '摩擦 + 有限温差传热 = 不可逆损耗，效率只能更低。', '减少摩擦、缩小传热温差，是提高实际热机效率的方向。'],
  ['冷却水带走余热不是浪费，而是热机循环必需的放热过程。', '冷却水温度升高会影响水生生境，所以电站要建冷却塔或控制温排水。'],
]

const CONCL = [
  '热机不可能把吸收的热量全部变成功：一定有一部分热量要放给低温热源。卡诺热机给出了效率的理论上限。',
  '换热底座的三块模块决定气缸是否吸热、放热或绝热；四个过程就是底座四次切换。',
  '等温膨胀 A→B：ΔU = 0，Q₁ = +30 J，W = −30 J —— 从高温热源吸热 30 J 全部对外做功；T = 600 K 不变，V 200 → 256.8 mL，p 600 → 467.3 kPa。',
  '绝热膨胀 B→C：Q = 0，W = −90 J，ΔU = −90 J —— 对外做功 90 J 全靠内能减少，温度 600 → 300 K，V 256.8 → 726.4 mL。',
  '等温压缩 C→D：ΔU = 0，W = +15 J，Q₂ = −15 J —— 外界做功 15 J，向 300 K 冷源放出 15 J；V 726.4 → 565.7 mL。',
  '绝热压缩 D→A：Q = 0，W = +90 J，ΔU = +90 J —— 温度 300 → 600 K，回到初态；循环净功 W净 = Q₁ − Q₂ = 30 − 15 = 15 J，η = 15/30 = 50% = 1 − T₂/T₁。',
  '循环净功 W净 = ∮p dV = p–V 图闭合面积 = 15 J = Q₁ − Q₂；所以必须向冷源放热，否则循环无法闭合。',
  '可逆循环的熵平衡：Q₁/T₁ = Q₂/T₂ = 0.05 J/K；热量之比等于两热源的热力学温度之比，这是卡诺效率公式的来源。',
  '每吸收 100 J 热量，卡诺热机最多把 50 J 变成功，另外 50 J 必须交给冷源（本实验 30 J → 15 J + 15 J）。',
  'η = 1 − T₂/T₁ 是热机效率的理论上限：600 K / 300 K → 50%；热源升到 750 K → 60%。',
  '不可逆损耗（摩擦、有限温差传热）使真实热机效率低于卡诺效率；卡诺效率是理论上限而不是实际能达到的值。',
  '电站的冷端与炉火同样重要：低温热源 T₂ 越低，η = 1 − T₂/T₁ 的上限越高；冷却水带走的是必须排出的 Q₂。',
]

const FOOT = [
  '先提出问题：100 J 吸热能全变成功吗？',
  '三块换热底座，对应四个过程的边界条件',
  '等温：ΔU = 0，Q₁ = +30 J 全部对外做功（W = −30 J）',
  '绝热：Q = 0，ΔU = W = −90 J，90 J 对外做功靠内能减少',
  '等温：ΔU = 0，外界做功 15 J 全部放给冷源（Q₂ = −15 J）',
  '绝热：Q = 0，ΔU = W = +90 J，温度回到 600 K，循环闭合',
  'W净 = ∮p dV = 15 J = Q₁ − Q₂，就是闭合曲线围的面积',
  'Q₁/T₁ = Q₂/T₂ = 0.05 J/K —— 可逆循环的熵平衡',
  'Q₂/Q₁ = T₂/T₁ = 1/2：每 100 J 吸热 → 放热 50 J + 净功 50 J',
  'η = 1 − T₂/T₁：600 K → 50%，750 K → 60%（T 用 K）',
  '卡诺线 = 理论上限；摩擦、有限温差传热让真实效率更低',
  '冷却水 = 低温热源：它带走必须放出的 Q₂',
]

/* ───────────── 小工具 ───────────── */
const clamp01 = v => Math.max(0, Math.min(1, v))
const lerp = (a, b, k) => a + (b - a) * k
const ease = k => k * k * (3 - 2 * k)

function arrowHead(ctx, x0, y0, x1, y1, color, size) {
  const a = Math.atan2(y1 - y0, x1 - x0)
  ctx.save()
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(x1, y1)
  ctx.lineTo(x1 - Math.cos(a - 0.42) * size, y1 - Math.sin(a - 0.42) * size)
  ctx.lineTo(x1 - Math.cos(a + 0.42) * size, y1 - Math.sin(a + 0.42) * size)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

function alongPolyline(pts, d) {
  let rem = d
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1]
    const [x1, y1] = pts[i]
    const seg = Math.hypot(x1 - x0, y1 - y0)
    if (rem <= seg) return [x0 + (x1 - x0) * (rem / seg), y0 + (y1 - y0) * (rem / seg)]
    rem -= seg
  }
  return null
}

function polylineLen(pts) {
  let l = 0
  for (let i = 1; i < pts.length; i++) l += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
  return l
}

/* ───────────── 画面公共部分 ───────────── */
function drawBackdrop(ctx, W, H, light) {
  const x0 = -W / 2
  const y0 = -H / 2
  const g = ctx.createLinearGradient(0, y0, 0, y0 + H)
  if (light) {
    g.addColorStop(0, '#F2E7CD')
    g.addColorStop(1, '#E4D3B1')
  } else {
    g.addColorStop(0, '#1B4453')
    g.addColorStop(1, '#0B232E')
  }
  ctx.fillStyle = g
  ctx.fillRect(x0, y0, W, H)
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(x0 + W * 0.52, y0)
  ctx.lineTo(x0 + W * 0.86, y0)
  ctx.lineTo(x0 + W * 0.36, y0 + H)
  ctx.lineTo(x0 + W * 0.02, y0 + H)
  ctx.closePath()
  ctx.fillStyle = light ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.035)'
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(x0 + W * 0.92, y0)
  ctx.lineTo(x0 + W * 1.02, y0)
  ctx.lineTo(x0 + W * 0.52, y0 + H)
  ctx.lineTo(x0 + W * 0.42, y0 + H)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

function drawTitle(ctx, text, dark, size = 32) {
  ctx.save()
  ctx.font = `900 ${size}px ${SERIF}`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = dark ? '#22343A' : C.cream
  ctx.fillText(text, -296, -152)
  ctx.restore()
}

function drawCaption(ctx, main, sub) {
  ctx.save()
  ctx.fillStyle = 'rgba(4,16,22,0.82)'
  ctx.fillRect(-310, 138, 620, 52)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#F4EEDF'
  ctx.font = `700 11.6px ${FONT}`
  ctx.fillText(main, 0, sub ? 154 : 164)
  if (sub) {
    ctx.font = `600 9.4px ${FONT}`
    ctx.fillStyle = 'rgba(244,238,223,0.64)'
    ctx.fillText(sub, 0, 173.5)
  }
  ctx.restore()
}

function drawLegend(ctx, activeIdx) {
  const names = ['等温膨胀', '绝热膨胀', '等温压缩', '绝热压缩']
  const cols = [C.hot, '#E3A23F', C.cold, '#D9C35A']
  ctx.save()
  ctx.textBaseline = 'middle'
  for (let i = 0; i < 4; i++) {
    const cx = -216 + i * 144
    const on = i === activeIdx
    ctx.strokeStyle = on ? cols[i] : 'rgba(242,236,218,0.28)'
    ctx.lineWidth = 2.4
    ctx.beginPath()
    ctx.moveTo(cx - 48, 122)
    ctx.lineTo(cx - 22, 122)
    ctx.stroke()
    ctx.font = `700 9.6px ${FONT}`
    ctx.textAlign = 'left'
    ctx.fillStyle = on ? cols[i] : 'rgba(242,236,218,0.42)'
    ctx.fillText(names[i], cx - 18, 122)
  }
  ctx.restore()
}

/* ───────────── 换热底座（缸底热源 / 冷源 / 隔热垫） ───────────── */
function drawBlock(ctx, x, y, w, h, kind, clock, waves, radius = 4) {
  ctx.save()
  if (kind === 'ins') {
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, radius)
    ctx.fillStyle = '#C9A57F'
    ctx.fill()
    ctx.save()
    ctx.clip()
    ctx.strokeStyle = '#4A3A32'
    ctx.lineWidth = Math.max(1.1, w / 34)
    const step = Math.max(6.5, w / 5)
    for (let k = -h; k < w + h; k += step) {
      ctx.beginPath()
      ctx.moveTo(x + k, y + h)
      ctx.lineTo(x + k + h, y)
      ctx.stroke()
    }
    ctx.restore()
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, radius)
    ctx.strokeStyle = '#2A1F18'
    ctx.lineWidth = 1.7
    ctx.stroke()
    ctx.restore()
    return
  }
  const g = ctx.createLinearGradient(0, y, 0, y + h)
  if (kind === 'hot') {
    g.addColorStop(0, '#F28066')
    g.addColorStop(0.45, '#E4553B')
    g.addColorStop(1, '#A9331F')
  } else {
    g.addColorStop(0, '#9AE3E3')
    g.addColorStop(0.45, '#4FC3C7')
    g.addColorStop(1, '#1E7C86')
  }
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, radius)
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#241512'
  ctx.lineWidth = 1.7
  ctx.stroke()
  const n = w > 50 ? 5 : 4
  const big = w > 50
  ctx.lineCap = 'round'
  ctx.strokeStyle = kind === 'hot' ? 'rgba(255,200,176,0.82)' : 'rgba(232,252,252,0.88)'
  ctx.lineWidth = big ? 5 : 3
  const padX = big ? 14 : 8
  for (let i = 0; i < n; i++) {
    const yy = y + h * (0.18 + (i * 0.62) / (n - 1))
    ctx.beginPath()
    ctx.moveTo(x + padX, yy)
    ctx.lineTo(x + w - padX, yy)
    ctx.stroke()
  }
  if (waves) {
    const col = kind === 'hot' ? '255,150,110' : '150,232,232'
    ctx.lineWidth = big ? 2 : 1.5
    const xs = big ? [x + w * 0.28, x + w * 0.5, x + w * 0.72] : [x + 8, x + 18, x + 28]
    for (let i = 0; i < xs.length; i++) {
      for (const sgn of [-1, 1]) {
        const y0 = sgn < 0 ? y : y + h
        ctx.beginPath()
        for (let k = 0; k <= 6; k++) {
          const yy = y0 + sgn * (3 + k * (big ? 3.2 : 2.6))
          const px = xs[i] + Math.sin(clock * 6 + k * 0.9 + i * 1.1 + (sgn > 0 ? 1.6 : 0)) * (big ? 3 : 2.4)
          if (k === 0) ctx.moveTo(px, yy)
          else ctx.lineTo(px, yy)
        }
        ctx.strokeStyle = `rgba(${col},${0.5 + 0.3 * Math.sin(clock * 5 + i)})`
        ctx.stroke()
      }
    }
  }
  ctx.restore()
}

function drawReservoir(ctx, res, clock, active) {
  drawBlock(ctx, -292, -44, 36, 88, res, clock, active && res !== 'ins', 4)
}

/* ───────────── 横置气缸 + 活塞 + 缸底 + 做功箭头 ───────────── */
const ENG = {
  xL: -256,
  xR: 52,
  xInL: -250,
  yT: -36,
  yB: 36,
  yInT: -28,
  yInB: 28,
  pxMl: 0.36, // 内长 288 px ↔ 800 mL
}

const MOLS = Array.from({ length: 16 }, (_, i) => {
  const a = i * 2.399963
  return {
    u: (i * 0.6180339) % 1,
    v: (i * 0.381966 + 0.13) % 1,
    vx: Math.cos(a) * (16 + (i % 3) * 5),
    vy: Math.sin(a) * (14 + (i % 4) * 4),
  }
})

function drawWorkDashed(ctx, face, dir) {
  const y = 64
  const x0 = dir === 'out' ? face + 16 : Math.min(face + 92, 88)
  const x1 = dir === 'out' ? Math.min(face + 92, 88) : face + 16
  if (Math.abs(x1 - x0) < 20) return
  ctx.save()
  ctx.strokeStyle = C.gold
  ctx.lineWidth = 3
  ctx.lineCap = 'round'
  ctx.setLineDash([7, 5])
  ctx.beginPath()
  ctx.moveTo(x0, y)
  ctx.lineTo(x1, y)
  ctx.stroke()
  ctx.setLineDash([])
  arrowHead(ctx, x1, y, x1 + (dir === 'out' ? 1 : -1), y, C.gold, 8)
  ctx.font = `700 9.6px ${FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = C.gold
  ctx.fillText(dir === 'out' ? '气体对外做功' : '外界对气体做功', (x0 + x1) / 2, y + 15)
  ctx.restore()
}

function drawEngine(ctx, { V, T, res, clock, active, work }) {
  const face = ENG.xInL + V * ENG.pxMl
  ctx.save()
  ctx.lineJoin = 'round'
  // 支架
  ctx.fillStyle = '#1C4250'
  ctx.strokeStyle = 'rgba(242,236,218,0.72)'
  ctx.lineWidth = 1.3
  const legs = [
    [[-242, 36], [-206, 36], [-198, 88], [-252, 88]],
    [[4, 36], [38, 36], [46, 88], [-8, 88]],
  ]
  for (const leg of legs) {
    ctx.beginPath()
    leg.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
  }
  // 底座横板
  ctx.beginPath()
  ctx.roundRect(-280, 88, 358, 12, 3)
  ctx.fillStyle = '#1F4755'
  ctx.fill()
  ctx.stroke()
  // 玻璃气缸
  ctx.beginPath()
  ctx.roundRect(ENG.xL, ENG.yT, ENG.xR - ENG.xL, ENG.yB - ENG.yT, 5)
  const cg = ctx.createLinearGradient(0, ENG.yT, 0, ENG.yB)
  cg.addColorStop(0, 'rgba(42,88,104,0.92)')
  cg.addColorStop(0.5, 'rgba(26,64,78,0.94)')
  cg.addColorStop(1, 'rgba(16,44,56,0.96)')
  ctx.fillStyle = cg
  ctx.fill()
  ctx.strokeStyle = '#E9E2D0'
  ctx.lineWidth = 1.8
  ctx.stroke()
  // 右端喇叭口
  ctx.beginPath()
  ctx.moveTo(ENG.xR, ENG.yT)
  ctx.lineTo(ENG.xR + 11, ENG.yT - 8)
  ctx.lineTo(ENG.xR + 11, ENG.yB + 8)
  ctx.lineTo(ENG.xR, ENG.yB)
  ctx.strokeStyle = '#E9E2D0'
  ctx.lineWidth = 1.8
  ctx.stroke()
  // 气体
  const gw = Math.max(2, face - ENG.xInL - 1)
  const w = clamp01((T - T2) / (T1 - T2))
  const gr = Math.round(lerp(58, 226, w))
  const gg = Math.round(lerp(136, 158, w))
  const gb = Math.round(lerp(154, 102, w))
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(ENG.xInL + 1, ENG.yInT, gw, ENG.yInB - ENG.yInT, [2, 1, 1, 2])
  const grad = ctx.createLinearGradient(0, ENG.yInT, 0, ENG.yInB)
  grad.addColorStop(0, `rgb(${Math.min(255, gr + 16)},${Math.min(255, gg + 14)},${Math.min(255, gb + 10)})`)
  grad.addColorStop(0.55, `rgb(${gr},${gg},${gb})`)
  grad.addColorStop(1, `rgb(${Math.max(0, gr - 26)},${Math.max(0, gg - 22)},${Math.max(0, gb - 16)})`)
  ctx.fillStyle = grad
  ctx.fill()
  ctx.clip()
  // 分子
  const f = Math.sqrt(T / 300)
  const gx0 = ENG.xInL + 5
  const spX = Math.max(6, gw - 10)
  const gy0 = ENG.yInT + 6
  const spY = ENG.yInB - ENG.yInT - 12
  for (let i = 0; i < MOLS.length; i++) {
    const m = MOLS[i]
    const px = (((m.u * spX + m.vx * f * clock) % (2 * spX)) + 2 * spX) % (2 * spX)
    const py = (((m.v * spY + m.vy * f * clock) % (2 * spY)) + 2 * spY) % (2 * spY)
    const mx = gx0 + (px > spX ? 2 * spX - px : px)
    const my = gy0 + (py > spY ? 2 * spY - py : py)
    ctx.beginPath()
    ctx.arc(mx, my, 1.9, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(26,40,44,0.62)'
    ctx.fill()
  }
  ctx.restore()
  // 玻璃高光
  ctx.fillStyle = 'rgba(255,255,255,0.16)'
  ctx.fillRect(ENG.xL + 4, ENG.yT + 4, ENG.xR - ENG.xL - 8, 2.4)

  // 活塞 + 连杆 + 手柄
  const rodEnd = face + 8 + 64
  const rg = ctx.createLinearGradient(0, -4, 0, 4)
  rg.addColorStop(0, '#6E858F')
  rg.addColorStop(0.45, '#DCE5E8')
  rg.addColorStop(1, '#6E858F')
  ctx.beginPath()
  ctx.roundRect(face + 7.4, -3.6, 66, 7.2, 2)
  ctx.fillStyle = rg
  ctx.fill()
  ctx.strokeStyle = 'rgba(24,34,38,0.75)'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.beginPath()
  ctx.roundRect(rodEnd, -13, 7.5, 26, 2.6)
  const hg = ctx.createLinearGradient(0, -13, 0, 13)
  hg.addColorStop(0, '#F8D987')
  hg.addColorStop(0.5, '#EBAA4C')
  hg.addColorStop(1, '#C9802E')
  ctx.fillStyle = hg
  ctx.fill()
  ctx.strokeStyle = '#38261A'
  ctx.lineWidth = 1.3
  ctx.stroke()
  ctx.beginPath()
  ctx.roundRect(face, ENG.yInT - 1, 8, ENG.yInB - ENG.yInT + 2, 2.2)
  const pg = ctx.createLinearGradient(face, 0, face + 8, 0)
  pg.addColorStop(0, '#FCE7A8')
  pg.addColorStop(0.5, '#EDB054')
  pg.addColorStop(1, '#C9802E')
  ctx.fillStyle = pg
  ctx.fill()
  ctx.strokeStyle = '#38261A'
  ctx.lineWidth = 1.4
  ctx.stroke()

  // 换热底座 + 做功箭头
  drawReservoir(ctx, res, clock, active)
  if (work) drawWorkDashed(ctx, face, work)
  ctx.restore()
}

/* ───────────── p–V 卡片（过程章节右上角） ───────────── */
const PV_COL = ['#D8432C', '#B86A18', '#158B95', '#7C7420']
const PV_TAG = ['A', 'B', 'C', 'D']
const PV_OFF = [[-11, -3], [6, -4], [8, 0], [-12, 4]]

function drawPvCard(ctx, { stage, u, done }) {
  const card = { x: 96, y: -140, w: 202, h: 202 }
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(card.x, card.y, card.w, card.h, 9)
  ctx.fillStyle = C.card
  ctx.fill()
  ctx.strokeStyle = 'rgba(50,38,26,0.4)'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.fillStyle = C.cardInk
  ctx.font = `700 10.5px ${FONT}`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText('压强 - 体积图', card.x + 12, card.y + 15)

  const px = card.x + 30
  const py = card.y + 32
  const pw = 148
  const ph = 112
  const X = v => px + v * (pw / 800)
  const Y = p => py + ph - p * (ph / 700)

  // 坐标轴
  ctx.strokeStyle = C.cardInk
  ctx.lineWidth = 1.3
  ctx.beginPath()
  ctx.moveTo(px, py + ph)
  ctx.lineTo(px, py - 12)
  ctx.moveTo(px, py + ph)
  ctx.lineTo(px + pw + 12, py + ph)
  ctx.stroke()
  arrowHead(ctx, px, py + ph, px, py - 16, C.cardInk, 5)
  arrowHead(ctx, px, py + ph, px + pw + 16, py + ph, C.cardInk, 5)
  ctx.font = `700 9.5px ${FONT}`
  ctx.textAlign = 'left'
  ctx.fillText('p', px - 10, py - 6)
  ctx.fillText('V', px + pw + 6, py + ph + 9)

  // 虚线参考循环
  ctx.setLineDash([3, 3])
  ctx.strokeStyle = 'rgba(34,52,58,0.42)'
  ctx.lineWidth = 1.1
  for (let s = 0; s < 4; s++) {
    const pts = pvCurve(T1, s, 0, 1, 22)
    ctx.beginPath()
    pts.forEach((pt, i) => (i ? ctx.lineTo(X(pt.V), Y(pt.p)) : ctx.moveTo(X(pt.V), Y(pt.p))))
    ctx.stroke()
  }
  ctx.setLineDash([])
  // 实线：已走完 + 当前
  for (let s = 0; s < 4; s++) {
    const uTo = s < stage ? 1 : s === stage ? (done ? 1 : u) : 0
    if (uTo <= 0.004) continue
    const pts = pvCurve(T1, s, 0, uTo, Math.max(3, Math.ceil(20 * uTo)))
    ctx.beginPath()
    pts.forEach((pt, i) => (i ? ctx.lineTo(X(pt.V), Y(pt.p)) : ctx.moveTo(X(pt.V), Y(pt.p))))
    ctx.strokeStyle = PV_COL[s]
    ctx.lineWidth = 2.4
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    ctx.stroke()
  }
  // 角点与字母
  CONST.states.forEach((sp, i) => {
    const dx = X(sp.V)
    const dy = Y(sp.p)
    ctx.beginPath()
    ctx.arc(dx, dy, 2.2, 0, Math.PI * 2)
    ctx.fillStyle = C.cardInk
    ctx.fill()
    ctx.font = `800 8.6px ${FONT}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = C.cardInk
    ctx.fillText(PV_TAG[i], dx + PV_OFF[i][0], dy + PV_OFF[i][1])
  })
  // 当前游标
  const st = stateAt(T1, stage, done ? 1 : u)
  const cx = X(st.V)
  const cy = Y(st.p)
  ctx.beginPath()
  ctx.arc(cx, cy, 5.2, 0, Math.PI * 2)
  ctx.fillStyle = '#FFF8E7'
  ctx.fill()
  ctx.beginPath()
  ctx.arc(cx, cy, 3.3, 0, Math.PI * 2)
  ctx.fillStyle = PV_COL[stage]
  ctx.fill()
  ctx.strokeStyle = 'rgba(34,52,58,0.7)'
  ctx.lineWidth = 1
  ctx.stroke()

  // 底部：当前温度 + 吸 / 放热
  const rowY = card.y + card.h - 16
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = C.cardInk
  ctx.font = `800 17px ${FONT}`
  ctx.fillText(`${Math.round(st.T)} K`, card.x + 14, rowY)
  ctx.textAlign = 'right'
  ctx.font = `800 12px ${FONT}`
  if (stage === 0) {
    ctx.fillStyle = '#C7351E'
    ctx.fillText('吸热', card.x + card.w - 12, rowY)
  } else if (stage === 2) {
    ctx.fillStyle = '#147E88'
    ctx.fillText('放热', card.x + card.w - 12, rowY)
  } else {
    ctx.fillStyle = C.cardInk
    ctx.fillText('Q = 0', card.x + card.w - 12, rowY)
  }
  ctx.restore()
}

/* ───────────── 章节 0：卡诺热机（问题） ───────────── */
function drawWheel(ctx, cx, cy, R, rot) {
  ctx.save()
  ctx.beginPath()
  ctx.arc(cx, cy, R - 6, 0, Math.PI * 2)
  ctx.strokeStyle = C.hot
  ctx.lineWidth = 11
  ctx.stroke()
  for (let i = 0; i < 6; i++) {
    const a = rot + (i * Math.PI) / 3
    ctx.save()
    ctx.translate(cx + Math.cos(a + 0.42) * (R * 0.5), cy + Math.sin(a + 0.42) * (R * 0.5))
    ctx.rotate(a + 1.15)
    ctx.beginPath()
    ctx.ellipse(0, 0, R * 0.33, R * 0.115, 0, 0, Math.PI * 2)
    ctx.fillStyle = C.hot
    ctx.fill()
    ctx.restore()
  }
  ctx.beginPath()
  ctx.arc(cx, cy, R * 0.22, 0, Math.PI * 2)
  ctx.fillStyle = '#17323B'
  ctx.fill()
  ctx.strokeStyle = 'rgba(242,236,218,0.8)'
  ctx.lineWidth = 1.6
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(cx, cy, R * 0.11, 0, Math.PI * 2)
  ctx.fillStyle = C.gold
  ctx.fill()
  ctx.restore()
}

function drawIntroScene(ctx, clock) {
  drawTitle(ctx, '卡诺热机', false, 34)
  ctx.save()
  const cx = 8
  const cy = 10
  const R = 64
  // 来自锅炉的红色热管
  const pg = ctx.createLinearGradient(0, -4, 0, 26)
  pg.addColorStop(0, '#F4905A')
  pg.addColorStop(0.5, '#E4553B')
  pg.addColorStop(1, '#A9331F')
  ctx.fillStyle = pg
  ctx.fillRect(-310, -4, 258, 30)
  ctx.fillStyle = 'rgba(58,26,18,0.85)'
  ctx.fillRect(-310, -4, 258, 3)
  ctx.fillRect(-310, 23, 258, 3)
  // 100 J 标牌
  ctx.beginPath()
  ctx.roundRect(-282, -80, 74, 34, 5)
  ctx.fillStyle = 'rgba(9,26,33,0.72)'
  ctx.fill()
  ctx.strokeStyle = C.gold
  ctx.lineWidth = 1.5
  ctx.stroke()
  ctx.fillStyle = C.cream
  ctx.font = `800 17px ${FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('100 J', -245, -62)
  // 底座
  ctx.fillStyle = '#1F4A58'
  ctx.strokeStyle = 'rgba(242,236,218,0.8)'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.moveTo(cx - 58, cy + R + 8)
  ctx.lineTo(cx + 58, cy + R + 8)
  ctx.lineTo(cx + 72, cy + R + 22)
  ctx.lineTo(cx - 72, cy + R + 22)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  // 飞轮
  drawWheel(ctx, cx, cy, R, clock * 0.3)
  // 绳 + 滑轮 + 重物
  const px = 152
  const py = -78
  const pr = 7
  ctx.strokeStyle = '#D9C9A4'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.moveTo(cx + 18, cy - R + 12)
  ctx.lineTo(px, py - pr)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(px + pr - 0.5, py)
  ctx.lineTo(px + pr - 0.5, py + 42)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(px, py, pr, 0, Math.PI * 2)
  ctx.fillStyle = '#DCE5E8'
  ctx.fill()
  ctx.strokeStyle = '#22343A'
  ctx.lineWidth = 1.4
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(px, py, 2, 0, Math.PI * 2)
  ctx.fillStyle = '#22343A'
  ctx.fill()
  const wy = py + 42
  ctx.beginPath()
  ctx.moveTo(px - 14, wy)
  ctx.lineTo(px + 13, wy)
  ctx.lineTo(px + 22, wy + 32)
  ctx.lineTo(px - 23, wy + 32)
  ctx.closePath()
  const wg = ctx.createLinearGradient(0, wy, 0, wy + 32)
  wg.addColorStop(0, '#F8D27E')
  wg.addColorStop(1, '#C9862E')
  ctx.fillStyle = wg
  ctx.fill()
  ctx.strokeStyle = '#3A2A18'
  ctx.lineWidth = 1.6
  ctx.stroke()
  ctx.fillStyle = '#2A1E10'
  ctx.font = `800 11px ${FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('净功?', px - 1, wy + 16)
  ctx.strokeStyle = C.gold
  ctx.lineWidth = 1.6
  ctx.lineCap = 'round'
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI * 0.86 + i * 0.42
    const r0 = 24
    const r1 = 30 + 2 * Math.sin(clock * 5 + i)
    ctx.beginPath()
    ctx.moveTo(px - 2 + Math.cos(a) * r0, wy + 4 + Math.sin(a) * r0)
    ctx.lineTo(px - 2 + Math.cos(a) * r1, wy + 4 + Math.sin(a) * r1)
    ctx.stroke()
  }
  ctx.restore()
}

/* ───────────── 章节 1：换热底座 ───────────── */
function drawPartsScene(ctx, clock) {
  drawTitle(ctx, '换热底座', false, 34)
  const items = [
    { x: -170, kind: 'hot', label: '600 K', sub: '高温热源' },
    { x: 0, kind: 'cold', label: '300 K', sub: '低温热源' },
    { x: 170, kind: 'ins', label: '隔热', sub: '隔热垫 Q = 0' },
  ]
  ctx.save()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (const it of items) {
    drawBlock(ctx, it.x - 38, -58, 76, 132, it.kind, clock, it.kind !== 'ins', 6)
    ctx.fillStyle = C.cream
    ctx.font = `800 19px ${FONT}`
    ctx.fillText(it.label, it.x, 96)
    ctx.font = `600 10.5px ${FONT}`
    ctx.fillStyle = C.dim
    ctx.fillText(it.sub, it.x, 116)
  }
  ctx.restore()
}

/* ───────────── 章节 6：循环净功 ───────────── */
function drawSeries(ctx, pts, X, Y, color, lw) {
  if (!pts || pts.length < 2) return
  ctx.beginPath()
  pts.forEach((pt, i) => (i ? ctx.lineTo(X(pt.V), Y(pt.p)) : ctx.moveTo(X(pt.V), Y(pt.p))))
  if (color) {
    ctx.strokeStyle = color
    ctx.lineWidth = lw
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    ctx.stroke()
  }
}

function drawWorkScene(ctx, t) {
  drawTitle(ctx, '循环净功', true, 34)
  const ox = -252
  const oy = 98
  const w = 300
  const h = 200
  const X = v => ox + v * (w / 800)
  const Y = p => oy - p * (h / 700)
  ctx.save()
  ctx.strokeStyle = C.cardInk
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.moveTo(ox, oy)
  ctx.lineTo(ox, oy - h - 10)
  ctx.moveTo(ox, oy)
  ctx.lineTo(ox + w + 16, oy)
  ctx.stroke()
  arrowHead(ctx, ox, oy, ox, oy - h - 16, C.cardInk, 6)
  arrowHead(ctx, ox, oy, ox + w + 22, oy, C.cardInk, 6)
  ctx.fillStyle = C.cardInk
  ctx.font = `800 13px ${FONT}`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText('p', ox - 14, oy - h - 2)
  ctx.fillText('V', ox + w + 12, oy + 14)
  // 虚线参考
  ctx.setLineDash([4, 4])
  ctx.strokeStyle = 'rgba(34,52,58,0.45)'
  ctx.lineWidth = 1.3
  for (let s = 0; s < 4; s++) drawSeries(ctx, pvCurve(T1, s, 0, 1, 26), X, Y, null, 1.3)
  ctx.setLineDash([])
  // 角点
  CONST.states.forEach((sp, i) => {
    ctx.beginPath()
    ctx.arc(X(sp.V), Y(sp.p), 2.8, 0, Math.PI * 2)
    ctx.fillStyle = C.cardInk
    ctx.fill()
    ctx.font = `800 11px ${FONT}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(PV_TAG[i], X(sp.V) + PV_OFF[i][0], Y(sp.p) + PV_OFF[i][1] - 1)
  })
  const p1 = clamp01(t / 1.6)
  const p2 = clamp01((t - 1.6) / 1.6)
  const p3 = clamp01((t - 3.2) / 1.5)
  // ①+② 膨胀路径
  if (p1 > 0) {
    const q = p1 * 2
    drawSeries(ctx, pvCurve(T1, 0, 0, Math.min(1, q), 16), X, Y, '#D8432C', 3.2)
    if (q > 1) drawSeries(ctx, pvCurve(T1, 1, 0, Math.min(1, q - 1), 22), X, Y, '#8F5A2E', 3.2)
  }
  // ③+④ 压缩路径
  if (p2 > 0) {
    const q = p2 * 2
    drawSeries(ctx, pvCurve(T1, 2, 0, Math.min(1, q), 22), X, Y, '#1E9AA3', 3.2)
    if (q > 1) drawSeries(ctx, pvCurve(T1, 3, 0, Math.min(1, q - 1), 22), X, Y, '#2C5D66', 3.2)
  }
  // 闭环面积
  if (p3 > 0) {
    const pts = []
    for (const s of [0, 1, 2, 3]) for (const pt of pvCurve(T1, s, 0, 1, 22)) pts.push(pt)
    ctx.save()
    ctx.beginPath()
    pts.forEach((pt, i) => (i ? ctx.lineTo(X(pt.V), Y(pt.p)) : ctx.moveTo(X(pt.V), Y(pt.p))))
    ctx.closePath()
    ctx.fillStyle = `rgba(240,182,75,${0.42 * p3})`
    ctx.fill()
    ctx.clip()
    ctx.strokeStyle = `rgba(176,116,24,${0.6 * p3})`
    ctx.lineWidth = 1.1
    for (let k = -260; k < 620; k += 6) {
      ctx.beginPath()
      ctx.moveTo(k, oy + 6)
      ctx.lineTo(k + 240, oy - h - 20)
      ctx.stroke()
    }
    ctx.restore()
  }
  // 右侧说明
  const rx = 66
  let head = '膨胀做功'
  let subline = 'dV > 0'
  let lineCol = '#D8432C'
  if (t >= 3.2) {
    head = '闭环面积'
    subline = 'W = ∮ p dV'
    lineCol = '#C98A1E'
  } else if (t >= 1.6) {
    head = '压缩耗功'
    subline = 'dV < 0'
    lineCol = '#1E9AA3'
  }
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = C.cardInk
  ctx.font = `800 19px ${FONT}`
  ctx.fillText(head, rx, -74)
  ctx.strokeStyle = lineCol
  ctx.lineWidth = 3.4
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(rx + 2, -60)
  ctx.lineTo(rx + 96, -60)
  ctx.stroke()
  ctx.fillStyle = C.cardInk
  ctx.font = `700 16px ${FONT}`
  ctx.fillText(subline, rx + 14, -36)
  if (t >= 3.2 && p3 > 0.25) {
    ctx.fillStyle = '#A9660F'
    ctx.font = `800 15px ${FONT}`
    ctx.fillText('W净 = 15 J', rx + 2, -8)
    ctx.fillStyle = 'rgba(34,52,58,0.72)'
    ctx.font = `600 11px ${FONT}`
    ctx.fillText('p–V 图所围面积', rx + 2, 14)
  }
  ctx.restore()
}

/* ───────────── 章节 7：熵平衡 ───────────── */
function drawPan(ctx, ex, ey, left, k) {
  const cx = ex
  const rimY = ey + 24
  ctx.strokeStyle = '#22343A'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.moveTo(ex, ey)
  ctx.lineTo(cx - 38, rimY)
  ctx.moveTo(ex, ey)
  ctx.lineTo(cx + 38, rimY)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(cx - 42, rimY)
  ctx.lineTo(cx + 42, rimY)
  ctx.lineTo(cx + 27, rimY + 13)
  ctx.lineTo(cx - 27, rimY + 13)
  ctx.closePath()
  ctx.fillStyle = left ? '#E4553B' : '#4FC3C7'
  ctx.fill()
  ctx.strokeStyle = '#22343A'
  ctx.lineWidth = 1.5
  ctx.stroke()
  for (let i = 0; i < 4; i++) {
    const bx = cx + (i - 1.5) * 20 - 7
    const by = rimY - 12
    ctx.beginPath()
    ctx.roundRect(bx, by, 14, 12, 2)
    ctx.fillStyle = left ? '#F2925C' : k > 0.9 ? '#8FE0E2' : '#BFF0F0'
    ctx.fill()
    ctx.strokeStyle = left ? '#8E2F22' : '#1F6E78'
    ctx.lineWidth = 1.1
    ctx.stroke()
  }
}

function drawEntropyScene(ctx, t) {
  drawTitle(ctx, '熵平衡', true, 34)
  const k = ease(clamp01(t / 0.9))
  const tilt = 0.14 * (1 - k)
  const py = 58
  const half = 150
  const lx = -half * Math.cos(tilt)
  const ly = py + half * Math.sin(tilt)
  const rx = half * Math.cos(tilt)
  const ry = py - half * Math.sin(tilt)
  ctx.save()
  // 支点
  ctx.beginPath()
  ctx.moveTo(-20, 92)
  ctx.lineTo(20, 92)
  ctx.lineTo(0, py - 2)
  ctx.closePath()
  ctx.fillStyle = '#E8B04A'
  ctx.fill()
  ctx.strokeStyle = '#22343A'
  ctx.lineWidth = 1.6
  ctx.stroke()
  // 横梁
  ctx.strokeStyle = '#22343A'
  ctx.lineWidth = 6
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(lx, ly)
  ctx.lineTo(rx, ry)
  ctx.stroke()
  // 托盘
  drawPan(ctx, lx, ly, true, k)
  drawPan(ctx, rx, ry, false, k)
  // 名称
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#22343A'
  ctx.font = `700 12.5px ${FONT}`
  ctx.fillText('热源交出的熵', -112, -32)
  ctx.fillText('冷源收到的熵', 112, -32)
  // 等号与公式
  const a1 = clamp01((t - 0.9) / 0.4)
  if (a1 > 0) {
    ctx.globalAlpha = a1
    ctx.font = `800 34px ${FONT}`
    ctx.fillText('=', 0, -6)
    ctx.font = `800 13px ${FONT}`
    ctx.fillText('Q₁ / T₁', -150, 122)
    ctx.fillText('Q₂ / T₂', 150, 122)
    ctx.globalAlpha = 1
  }
  ctx.restore()
}

/* ───────────── 章节 8：100 焦耳的去向 ───────────── */
const FLOW_UP = [[-40, 8], [-16, -26], [10, -52], [264, -52]]
const FLOW_LO = [[-40, 8], [-16, 40], [10, 66], [264, 66]]
const FLOW_MAIN = [[-258, 8], [-40, 8]]
const FLOW_MAIN_LEN = polylineLen(FLOW_MAIN)
const FLOW_UP_LEN = polylineLen(FLOW_UP)
const FLOW_LO_LEN = polylineLen(FLOW_LO)

function drawFlowScene(ctx, t, done) {
  drawTitle(ctx, '100 焦耳的去向', false, 34)
  const yM = 8
  const ringX = -40
  const ringY = yM
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  // 主热管
  ctx.strokeStyle = '#D8432C'
  ctx.lineWidth = 11
  ctx.beginPath()
  ctx.moveTo(-270, yM)
  ctx.lineTo(ringX - 18, yM)
  ctx.stroke()
  ctx.strokeStyle = '#F0765C'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(-266, yM - 3.4)
  ctx.lineTo(ringX - 22, yM - 3.4)
  ctx.stroke()
  // 两条支管
  ctx.strokeStyle = C.cold
  ctx.lineWidth = 8.5
  ctx.beginPath()
  FLOW_UP.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
  ctx.stroke()
  ctx.strokeStyle = C.gold
  ctx.beginPath()
  FLOW_LO.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
  ctx.stroke()
  // 分流环
  ctx.beginPath()
  ctx.arc(ringX, ringY, 17, 0, Math.PI * 2)
  ctx.fillStyle = '#22414C'
  ctx.fill()
  ctx.strokeStyle = '#E9E2D0'
  ctx.lineWidth = 2
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(ringX, ringY, 8, 0, Math.PI * 2)
  ctx.fillStyle = '#3A6E7C'
  ctx.fill()
  ctx.strokeStyle = 'rgba(233,226,208,0.7)'
  ctx.lineWidth = 1.2
  ctx.stroke()
  // 能量标字
  ctx.fillStyle = C.cream
  ctx.font = `800 17px ${FONT}`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText('100 J', -268, -28)
  ctx.fillStyle = C.dim
  ctx.font = `600 10px ${FONT}`
  ctx.fillText('热源 600 K', -268, 32)
  ctx.fillText('冷源 300 K', -268, 48)

  // 小球（每颗 10 J）
  const speed = 95
  const dot = (x, y, fill) => {
    ctx.beginPath()
    ctx.arc(x, y, 4.2, 0, Math.PI * 2)
    ctx.fillStyle = fill
    ctx.fill()
    ctx.strokeStyle = 'rgba(30,20,16,0.55)'
    ctx.lineWidth = 1
    ctx.stroke()
  }
  if (!done) {
    for (let i = 0; i < 10; i++) {
      if (t <= 0) {
        dot(-250 + i * 19, yM, i < 5 ? '#FFE9B0' : '#FFD9A8')
        continue
      }
      const d = speed * t - i * 15
      if (d < 0) continue
      if (d <= FLOW_MAIN_LEN) {
        const pos = alongPolyline(FLOW_MAIN, d)
        if (pos) dot(pos[0], pos[1], i < 5 ? '#FFD9A8' : '#FFE9B0')
      } else {
        const db = d - FLOW_MAIN_LEN
        const isUp = i < 5
        const pts = isUp ? FLOW_UP : FLOW_LO
        const lim = isUp ? FLOW_UP_LEN : FLOW_LO_LEN
        if (db <= lim) {
          const pos = alongPolyline(pts, db)
          if (pos) dot(pos[0], pos[1], isUp ? '#E6FBFB' : '#FFE9B0')
        }
      }
    }
  } else {
    for (let i = 0; i < 5; i++) {
      dot(232 + i * 7, -52, '#E6FBFB')
      dot(232 + i * 7, 66, '#FFE9B0')
    }
  }
  // 到达后点亮的结果标签
  const al = done ? 1 : clamp01((t - 2.4) / 0.5)
  if (al > 0) {
    ctx.globalAlpha = al
    ctx.textAlign = 'center'
    ctx.font = `800 15px ${FONT}`
    ctx.fillStyle = '#8FE0E2'
    ctx.fillText('放热 50 J', 150, -72)
    ctx.fillStyle = C.gold
    ctx.fillText('净功 50 J', 150, 88)
    ctx.globalAlpha = 1
  }
  ctx.restore()
}

/* ───────────── 章节 9：卡诺效率 ───────────── */
function drawEtaScene(ctx, t) {
  drawTitle(ctx, '卡诺效率', false, 34)
  const k = ease(clamp01((t - 0.4) / 3.0))
  const T1v = lerp(600, 750, k)
  const eta = 1 - T2 / T1v
  ctx.save()
  // 读数
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.font = `600 10.5px ${FONT}`
  ctx.fillStyle = C.dim
  ctx.fillText('高温热源 T₁', -294, -102)
  ctx.fillText('低温热源 T₂', -176, -102)
  ctx.font = `800 22px ${FONT}`
  ctx.fillStyle = '#F0765C'
  ctx.fillText(`${Math.round(T1v)} K`, -294, -78)
  ctx.fillStyle = '#7FD6D8'
  ctx.fillText('300 K', -176, -78)
  // 公式
  ctx.fillStyle = C.cream
  ctx.font = `800 30px ${FONT}`
  ctx.fillText('η = 1 −', -296, -14)
  ctx.strokeStyle = C.cream
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(-160, -12)
  ctx.lineTo(-100, -12)
  ctx.stroke()
  ctx.textAlign = 'center'
  ctx.font = `800 26px ${FONT}`
  ctx.fillStyle = '#7FD6D8'
  ctx.fillText('T₂', -130, -38)
  ctx.fillStyle = '#F0765C'
  ctx.fillText('T₁', -130, 18)
  ctx.textAlign = 'left'
  ctx.font = `600 10px ${FONT}`
  ctx.fillStyle = C.dim
  ctx.fillText('温度单位 K', -294, 46)
  ctx.font = `600 11px ${FONT}`
  ctx.fillStyle = 'rgba(242,236,218,0.78)'
  ctx.fillText('本实验：600 K / 300 K → 50% = W净 / Q₁', -294, 72)

  // 表盘
  const cx = 156
  const cy = 20
  const R = 76
  ctx.lineCap = 'butt'
  ctx.beginPath()
  ctx.arc(cx, cy, R, Math.PI, Math.PI * 2)
  ctx.strokeStyle = 'rgba(13,38,48,0.92)'
  ctx.lineWidth = 13
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(cx, cy, R, Math.PI, Math.PI + eta * Math.PI)
  ctx.strokeStyle = C.gold
  ctx.lineWidth = 13
  ctx.stroke()
  // 刻度
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI + (i / 10) * Math.PI
    const major = i % 5 === 0
    ctx.strokeStyle = 'rgba(242,236,218,0.7)'
    ctx.lineWidth = major ? 1.8 : 1.1
    ctx.beginPath()
    ctx.moveTo(cx + Math.cos(a) * (R - 9), cy + Math.sin(a) * (R - 9))
    ctx.lineTo(cx + Math.cos(a) * (R + (major ? 9 : 7)), cy + Math.sin(a) * (R + (major ? 9 : 7)))
    ctx.stroke()
  }
  // 指针
  const an = Math.PI + eta * Math.PI
  ctx.strokeStyle = '#E4553B'
  ctx.lineWidth = 3.4
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(cx + Math.cos(an) * 8, cy + Math.sin(an) * 8)
  ctx.lineTo(cx + Math.cos(an) * (R - 20), cy + Math.sin(an) * (R - 20))
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(cx, cy, 7.5, 0, Math.PI * 2)
  ctx.fillStyle = C.gold
  ctx.fill()
  ctx.strokeStyle = '#3A2A1A'
  ctx.lineWidth = 1.5
  ctx.stroke()
  // 百分比
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = C.gold
  ctx.font = `800 30px ${FONT}`
  ctx.fillText(`${Math.round(eta * 100)}%`, cx, cy + 84)
  ctx.fillStyle = C.dim
  ctx.font = `600 10.5px ${FONT}`
  ctx.fillText('效率上限', cx, cy + 106)
  ctx.restore()
}

/* ───────────── 章节 10：不可逆损耗 ───────────── */
function drawLossScene(ctx, clock) {
  drawTitle(ctx, '不可逆损耗', false, 34)
  ctx.save()
  const cx = -158
  const cy = 14
  const R = 50
  // 底座
  ctx.fillStyle = '#1F4755'
  ctx.strokeStyle = 'rgba(242,236,218,0.8)'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.moveTo(cx - 60, 88)
  ctx.lineTo(cx + 60, 88)
  ctx.lineTo(cx + 74, 100)
  ctx.lineTo(cx - 74, 100)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(cx - 16, 62)
  ctx.lineTo(cx + 16, 62)
  ctx.lineTo(cx + 30, 88)
  ctx.lineTo(cx - 30, 88)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  drawWheel(ctx, cx, cy, R + 8, clock * 0.45)
  // 摩擦块 + 杠杆（沿法线方向压住轮缘）
  const ang = -0.42
  const px = cx + Math.cos(ang) * (R + 20)
  const py = cy + Math.sin(ang) * (R + 20)
  ctx.save()
  ctx.translate(px, py)
  ctx.rotate(ang)
  const lg = ctx.createLinearGradient(0, -5, 0, 5)
  lg.addColorStop(0, '#DCE5E8')
  lg.addColorStop(1, '#7F97A2')
  ctx.fillStyle = lg
  ctx.strokeStyle = 'rgba(24,34,38,0.8)'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.roundRect(9, -4.5, 58, 9, 2)
  ctx.fill()
  ctx.stroke()
  ctx.beginPath()
  ctx.roundRect(-9, -27, 18, 54, 3)
  ctx.fillStyle = '#C9A57F'
  ctx.fill()
  ctx.save()
  ctx.clip()
  ctx.strokeStyle = '#4A3A32'
  ctx.lineWidth = 1.3
  for (let k = -60; k < 80; k += 6) {
    ctx.beginPath()
    ctx.moveTo(-9 + k, 27)
    ctx.lineTo(-9 + k + 54, -27)
    ctx.stroke()
  }
  ctx.restore()
  ctx.beginPath()
  ctx.roundRect(-9, -27, 18, 54, 3)
  ctx.strokeStyle = '#2A1F18'
  ctx.lineWidth = 1.6
  ctx.stroke()
  ctx.restore()
  // 接触点火花
  const hx = cx + Math.cos(ang) * R
  const hy = cy + Math.sin(ang) * R
  ctx.strokeStyle = C.gold
  ctx.lineWidth = 1.7
  ctx.lineCap = 'round'
  for (let i = 0; i < 5; i++) {
    const a2 = ang + (i - 2) * 0.3
    const l0 = 7
    const l1 = 13 + 4 * Math.abs(Math.sin(clock * 14 + i * 1.7))
    ctx.beginPath()
    ctx.moveTo(hx + Math.cos(a2) * l0, hy + Math.sin(a2) * l0)
    ctx.lineTo(hx + Math.cos(a2) * l1, hy + Math.sin(a2) * l1)
    ctx.stroke()
  }
  // 文字
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = C.cream
  ctx.font = `800 22px ${FONT}`
  ctx.fillText('摩擦', 16, -28)
  ctx.fillText('有限温差传热', 16, 8)
  ctx.fillStyle = C.dim
  ctx.font = `600 11px ${FONT}`
  ctx.fillText('→ 真实热机效率 < 卡诺效率（50%）', 16, 48)
  ctx.restore()
}

/* ───────────── 章节 11：电站冷端 ───────────── */
function drawPlantScene(ctx, W, H, clock) {
  const x0 = -W / 2
  const y0 = -H / 2
  ctx.save()
  // 夜空
  const sky = ctx.createLinearGradient(0, y0, 0, 60)
  sky.addColorStop(0, '#0C2531')
  sky.addColorStop(0.6, '#1A4553')
  sky.addColorStop(1, '#27545E')
  ctx.fillStyle = sky
  ctx.fillRect(x0, y0, W, 60 - y0)
  // 远山
  ctx.fillStyle = '#123440'
  ctx.beginPath()
  ctx.moveTo(x0, 56)
  ctx.lineTo(-200, 28)
  ctx.lineTo(-120, 42)
  ctx.lineTo(-30, 32)
  ctx.lineTo(60, 42)
  ctx.lineTo(310, 22)
  ctx.lineTo(310, 56)
  ctx.closePath()
  ctx.fill()
  // 水面
  const water = ctx.createLinearGradient(0, 54, 0, 190)
  water.addColorStop(0, '#143B48')
  water.addColorStop(1, '#0A1F29')
  ctx.fillStyle = water
  ctx.fillRect(x0, 54, W, 136)
  // 厂房主体
  ctx.fillStyle = '#16333D'
  ctx.strokeStyle = 'rgba(8,20,24,0.8)'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.moveTo(56, 54)
  ctx.lineTo(56, -6)
  ctx.lineTo(176, -58)
  ctx.lineTo(296, -6)
  ctx.lineTo(296, 54)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  // 左副楼
  ctx.fillStyle = '#122D37'
  ctx.beginPath()
  ctx.moveTo(20, 54)
  ctx.lineTo(20, 16)
  ctx.lineTo(56, 2)
  ctx.lineTo(56, 54)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  // 屋顶高光
  ctx.strokeStyle = 'rgba(120,170,175,0.4)'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.moveTo(60, -7)
  ctx.lineTo(176, -57)
  ctx.lineTo(292, -7)
  ctx.stroke()
  // 拱窗暖光
  const glow = ctx.createRadialGradient(244, 32, 4, 244, 32, 56)
  glow.addColorStop(0, 'rgba(255,186,90,0.55)')
  glow.addColorStop(1, 'rgba(255,186,90,0)')
  ctx.fillStyle = glow
  ctx.beginPath()
  ctx.arc(244, 32, 56, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(220, 54)
  ctx.lineTo(220, 22)
  ctx.arc(244, 22, 24, Math.PI, 0)
  ctx.lineTo(268, 54)
  ctx.closePath()
  const wg = ctx.createLinearGradient(0, 0, 0, 54)
  wg.addColorStop(0, '#FFE08A')
  wg.addColorStop(1, '#E8893A')
  ctx.fillStyle = wg
  ctx.fill()
  ctx.strokeStyle = '#3A2A1A'
  ctx.lineWidth = 2
  ctx.stroke()
  ctx.strokeStyle = 'rgba(58,42,26,0.8)'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.moveTo(235, 2)
  ctx.lineTo(235, 54)
  ctx.moveTo(253, 2)
  ctx.lineTo(253, 54)
  ctx.moveTo(220, 34)
  ctx.lineTo(268, 34)
  ctx.moveTo(220, 45)
  ctx.lineTo(268, 45)
  ctx.stroke()
  // 小窗
  ctx.fillStyle = '#F2B450'
  for (let i = 0; i < 3; i++) {
    const wx = 72 + i * 16
    ctx.beginPath()
    ctx.roundRect(wx, 8, 9, 26, [4, 4, 0, 0])
    ctx.fill()
  }
  // 烟囱
  const chimney = (bx, tx, topY, botY) => {
    const g = ctx.createLinearGradient(bx, 0, tx, 0)
    g.addColorStop(0, '#8E4B24')
    g.addColorStop(0.45, '#E09A55')
    g.addColorStop(1, '#9A5428')
    ctx.beginPath()
    ctx.moveTo(bx, botY)
    ctx.lineTo(tx, botY)
    ctx.lineTo(tx - 3, topY)
    ctx.lineTo(bx + 3, topY)
    ctx.closePath()
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = 'rgba(40,22,14,0.8)'
    ctx.lineWidth = 1.2
    ctx.stroke()
    ctx.fillStyle = '#5E3220'
    ctx.fillRect(tx - 3.5, topY - 1, bx - tx + 7, 6)
  }
  chimney(120, 140, -140, -18)
  chimney(170, 194, -156, -34)
  // 烟雾（柔光团）
  const smoke = (sx, sy, r, a) => {
    const sg = ctx.createRadialGradient(sx, sy, r * 0.15, sx, sy, r)
    sg.addColorStop(0, `rgba(140,178,170,${a})`)
    sg.addColorStop(1, 'rgba(140,178,170,0)')
    ctx.fillStyle = sg
    ctx.beginPath()
    ctx.arc(sx, sy, r, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.save()
  ctx.beginPath()
  ctx.rect(x0, y0, W, 120 - y0)
  ctx.clip()
  for (let k = 0; k < 6; k++) {
    const drift = ((clock * 5 + k * 17) % 34) - 17
    smoke(190 + k * 26 + drift * 0.4, -168 - k * 10 + drift * 0.3, 24 + k * 11, 0.42 * (1 - k / 7))
    smoke(138 + k * 20 + drift * 0.3, -152 - k * 8 - drift * 0.2, 18 + k * 8, 0.34 * (1 - k / 7.5))
  }
  ctx.restore()

  // 倒影
  for (let i = 0; i < 9; i++) {
    const yy = 62 + i * 8
    const ww = 44 + i * 7
    ctx.fillStyle = `rgba(240,160,60,${0.32 - i * 0.026})`
    ctx.fillRect(244 - ww / 2 + Math.sin(i * 1.3) * 4, yy, ww, 2.6)
    ctx.fillStyle = `rgba(120,190,190,${0.16 - i * 0.012})`
    ctx.fillRect(120 - ww * 0.3, yy + 3, ww * 0.6, 1.8)
  }
  // 水波
  ctx.strokeStyle = 'rgba(255,255,255,0.05)'
  ctx.lineWidth = 1
  for (let i = 0; i < 8; i++) {
    const yy = 70 + i * 9
    ctx.beginPath()
    ctx.moveTo(-300, yy)
    for (let xx = -300; xx <= 300; xx += 20) ctx.lineTo(xx, yy + Math.sin(xx * 0.05 + i + clock * 0.6) * 1.2)
    ctx.stroke()
  }
  // 左岸
  ctx.fillStyle = '#0B2530'
  ctx.beginPath()
  ctx.moveTo(x0, 54)
  ctx.lineTo(-130, 54)
  ctx.lineTo(-176, 42)
  ctx.lineTo(x0, 38)
  ctx.closePath()
  ctx.fill()
  const tree = (tx, ty, r) => {
    ctx.beginPath()
    ctx.arc(tx, ty, r, 0, Math.PI * 2)
    ctx.fillStyle = '#0B2530'
    ctx.fill()
  }
  tree(-274, 8, 30)
  tree(-238, 14, 24)
  tree(-298, 22, 26)
  ctx.fillStyle = '#081B24'
  ctx.fillRect(-244, 28, 4, 26)
  ctx.fillRect(-278, 20, 5, 34)
  // 冷却水管道（虚线）
  ctx.strokeStyle = C.cold
  ctx.lineWidth = 5
  ctx.lineJoin = 'round'
  ctx.lineCap = 'butt'
  ctx.setLineDash([9, 7])
  ctx.beginPath()
  ctx.moveTo(-304, 78)
  ctx.lineTo(-76, 78)
  ctx.lineTo(-76, 98)
  ctx.lineTo(-20, 98)
  ctx.lineTo(-20, 118)
  ctx.lineTo(62, 118)
  ctx.stroke()
  ctx.setLineDash([])
  ctx.fillStyle = '#8FE0E2'
  ctx.font = `700 11px ${FONT}`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText('冷却水带走余热', -296, 62)
  ctx.restore()
}

/* ───────────── 侧栏同帧数据 ───────────── */
function liveOf(step, t, run) {
  const u = run ? clamp01(t / DUR[step]) : 0
  if (step >= 2 && step <= 5) {
    const st = stateAt(T1, step - 2, u)
    return [
      ['Q 吸放热', `${fmtSign(Math.round(st.Q))} J`, '#D32F2F'],
      ['W 外界做功', `${fmtSign(Math.round(st.W))} J`, '#1565C0'],
      ['ΔU 内能', `${fmtSign(Math.round(st.dU))} J`, '#2E7D32'],
    ]
  }
  switch (step) {
    case 0:
      return [
        ['Q₁ 吸热', '100 J', '#D32F2F'],
        ['W净 净功', '?', '#B8730F'],
        ['Q₂ 放热', '?', '#1D8A92'],
      ]
    case 1:
      return [
        ['T₁ 高温热源', '600 K', '#D8432C'],
        ['T₂ 低温热源', '300 K', '#1D8A92'],
        ['隔热垫', 'Q = 0', '#455A64'],
      ]
    case 6:
      return [
        ['Q₁ 吸热', '+30 J', '#D32F2F'],
        ['W净 净功', '+15 J', '#B8730F'],
        ['Q₂ 放热', '−15 J', '#1D8A92'],
      ]
    case 7:
      return [
        ['Q₁/T₁', '0.05 J/K', '#D8432C'],
        ['Q₂/T₂', '0.05 J/K', '#1D8A92'],
        ['ΔS 循环', '0', '#2E7D32'],
      ]
    case 8:
      return [
        ['Q₁ 吸热', '100 J', '#D32F2F'],
        ['Q₂ 放热', '50 J', '#1D8A92'],
        ['W净 净功', '50 J', '#B8730F'],
      ]
    case 9: {
      const k = ease(clamp01((t - 0.4) / 3.0))
      const T1v = run ? lerp(600, 750, k) : 600
      const eta = 1 - T2 / T1v
      return [
        ['T₁ 热源', `${Math.round(T1v)} K`, '#D8432C'],
        ['T₂ 冷源', '300 K', '#1D8A92'],
        ['η 上限', `${Math.round(eta * 100)}%`, '#B8730F'],
      ]
    }
    case 10:
      return [
        ['η 卡诺上限', '50%', '#B8730F'],
        ['η 实际热机', '< 50%', '#D32F2F'],
        ['损耗来源', '摩擦·温差', '#455A64'],
      ]
    default:
      return [
        ['高温热源', '锅炉 T₁', '#D8432C'],
        ['低温热源', '河水 T₂', '#1D8A92'],
        ['上限 η', '1 − T₂/T₁', '#B8730F'],
      ]
  }
}

function captionOf(step, t, run, done) {
  switch (step) {
    case 0:
      return ['锅炉送来 100 J 热量，一台完美的热机能把它全变成功吗？', '卡诺热机：工作在高温热源 T₁ 与低温热源 T₂ 之间的理想热机 · η = 1 − T₂/T₁']
    case 1:
      return ['热源、冷源、隔热垫，依次接入气缸。', '红：高温热源 600 K（327 ℃）· 青：低温热源 300 K（27 ℃）· 斜纹：隔热垫 Q = 0']
    case 2:
      if (!run) return ['点「接触高温热源」：把气缸接上 600 K 热源，让气体缓慢膨胀。', null]
      if (!done) return ['气体一边吸热，一边对外做功，温度保持 600 K 不变——这叫等温膨胀。', null]
      return ['吸热 Q₁ = +30 J，对外做功 30 J，ΔU = 0：V 200 → 256.8 mL，到达状态 B。', null]
    case 3:
      if (!run) return ['换上隔热垫（Q = 0）：让气体继续膨胀。', null]
      if (!done) return ['没有热量穿过边界：对外做功靠消耗内能，分子变慢，温度下降。', null]
      return ['Q = 0，W = −90 J，ΔU = −90 J：对外做功 90 J，温度 600 → 300 K，到达状态 C。', null]
    case 4:
      if (!run) return ['接上 300 K 低温热源：慢慢把活塞压回去。', null]
      if (!done) return ['外界对气体做功，等量的能量以热量排给冷源，气体保持 300 K。', null]
      return ['放热 Q₂ = −15 J，外界做功 15 J，ΔU = 0：V 726.4 → 565.7 mL，到达状态 D。', null]
    case 5:
      if (!run) return ['再次隔热（Q = 0）：继续压缩活塞。', null]
      if (!done) return ['热量无处可逃：外界做的功全部变成内能，气体温度升高。', null]
      return ['W = +90 J，ΔU = +90 J：温度回到 600 K，活塞回到起点，循环闭合。', null]
    case 6:
      if (t < 1.6) return ['看压强–体积图上留下的轨迹：沿上方路径膨胀时，气体对外做功（dV > 0）。', null]
      if (t < 3.2) return ['沿下方路径压缩时，在相同体积下压强更低——压缩耗功比膨胀做功少。', null]
      return ['两条路径围出的面积，就是每循环一次得到的净功 W净 = ∮p dV = 15 J。', 'W净 = Q₁ − Q₂ = 30 J − 15 J = 15 J']
    case 7:
      return t < 0.9
        ? ['为什么必须放出一部分热？气体走完一圈回到起点，内能、熵都回到起点。', null]
        : ['可逆循环中，吸热带入的熵等于放热带走的熵：Q₁/T₁ = Q₂/T₂。', 'Q₁/T₁ = 30 J ÷ 600 K = 0.05 J/K　·　Q₂/T₂ = 15 J ÷ 300 K = 0.05 J/K']
    case 8:
      return t < 2.6
        ? ['冷源的绝对温度是热源的一半，所以它接收的热量也是吸热的一半。', '本实验 Q₁ = 30 J → 放热 15 J + 净功 15 J（比例 50% : 50%）']
        : ['最初的 100 J 中，50 J 交给冷源，另外 50 J 成为净功。', '本实验 Q₁ = 30 J → 放热 15 J + 净功 15 J（比例 50% : 50%）']
    case 9:
      return t < 3.4
        ? ['这就是卡诺效率：一减去冷源温度与热源温度之比，温度要用开尔文。', '本实验：T₁ = 600 K、T₂ = 300 K → η = 1 − 300/600 = 50% = W净/Q₁ = 15/30']
        : ['冷源维持 300 K，把热源升到 750 K，效率上限就从 50% 升到 60%。', '本实验：T₁ = 600 K、T₂ = 300 K → η = 50%；若 T₁ = 750 K → η = 60%']
    case 10:
      return ['真实热机达不到这条线：摩擦和有限温差下的传热都会产生熵。', '卡诺效率 η = 1 − T₂/T₁ 是理论上限，实际热机 η 更低']
    default:
      return ['所以下次看见河边的电站，也想想它的冷端——冷端和炉火同样重要。', '冷却水带走的是必须放给低温热源的那部分热量 Q₂']
  }
}

/* ───────────── 页面 ───────────── */
export default function CarnotEngineScene() {
  const canvasRef = useRef(null)
  const animRef = useRef(null)
  const S = useRef({ tab: 1, step: 0, t: 0, run: false })
  const lastKey = useRef('')
  const [tab, setTab] = useState(1)
  const compact = useCompactUI()
  const [portrait, setPortrait] = useState(() => typeof window !== 'undefined' && window.innerHeight > window.innerWidth)
  const [, setUi] = useState(0)
  const bump = () => setUi(v => v + 1)
  const [labKey, setLabKey] = useState(0)

  useEffect(() => {
    const onResize = () => setPortrait(window.innerHeight > window.innerWidth)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  useEffect(() => {
    if (tab !== 1) return undefined
    const cvs = canvasRef.current
    if (!cvs) return undefined
    const ctx = cvs.getContext('2d')
    let raf = 0
    let last = performance.now()
    let R = { k: 1, W: DESIGN_W, H: DESIGN_H }

    const resize = () => {
      const rect = cvs.getBoundingClientRect()
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const W = Math.max(1, rect.width)
      const H = Math.max(1, rect.height)
      cvs.width = Math.round(W * dpr)
      cvs.height = Math.round(H * dpr)
      R = { k: Math.min(W / DESIGN_W, H / DESIGN_H), W, H, dpr }
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(cvs)

    const render = () => {
      const s = S.current
      const step = s.step
      const dur = DUR[step]
      const done = s.run && s.t >= dur
      const clock = performance.now() / 1000
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, cvs.width, cvs.height)
      ctx.fillStyle = '#0B232E'
      ctx.fillRect(0, 0, cvs.width, cvs.height)
      ctx.save()
      ctx.translate(cvs.width / 2, cvs.height / 2)
      ctx.scale(R.k * (R.dpr || 1), R.k * (R.dpr || 1))
      const light = step === 6 || step === 7
      drawBackdrop(ctx, R.W / R.k, R.H / R.k, light)
      if (step === 0) drawIntroScene(ctx, clock)
      else if (step === 1) drawPartsScene(ctx, clock)
      else if (step >= 2 && step <= 5) {
        const stage = step - 2
        const u = s.run ? clamp01(s.t / dur) : 0
        const st = stateAt(T1, stage, u)
        const res = stage === 0 ? 'hot' : stage === 2 ? 'cold' : 'ins'
        drawTitle(ctx, ['等温膨胀', '绝热膨胀', '等温压缩', '绝热压缩'][stage], false, 32)
        ctx.fillStyle = C.cream
        ctx.font = `800 15px ${FONT}`
        ctx.textAlign = 'right'
        ctx.textBaseline = 'middle'
        ctx.fillText(['A → B', 'B → C', 'C → D', 'D → A'][stage], 298, -150)
        drawEngine(ctx, { V: st.V, T: st.T, res, clock, active: s.run, work: s.run ? (stage < 2 ? 'out' : 'in') : null })
        drawPvCard(ctx, { stage, u, done })
        drawLegend(ctx, stage)
      } else if (step === 6) drawWorkScene(ctx, s.run ? s.t : 0)
      else if (step === 7) drawEntropyScene(ctx, s.run ? s.t : 0)
      else if (step === 8) drawFlowScene(ctx, s.run ? s.t : 0, done)
      else if (step === 9) drawEtaScene(ctx, s.run ? s.t : 0)
      else if (step === 10) drawLossScene(ctx, clock)
      else drawPlantScene(ctx, R.W, R.H, clock)
      const [cap, sub] = captionOf(step, s.run ? s.t : 0, s.run, done)
      drawCaption(ctx, cap, sub)
      ctx.restore()

      const live = liveOf(step, s.t, s.run)
      const key = `${step}|${done ? 'd' : s.run ? 'r' : 'i'}|${live.map(v => v[1]).join(',')}`
      if (key !== lastKey.current) {
        lastKey.current = key
        bump()
      }
    }

    const loop = now => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const s = S.current
      if (s.run) {
        s.t = Math.min(DUR[s.step], s.t + dt)
      }
      render()
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      animRef.current = null
    }
  }, [tab, labKey])

  const start = () => {
    const s = S.current
    if (s.run && s.t < DUR[s.step]) return
    s.t = 0
    s.run = true
    lastKey.current = ''
    bump()
  }

  const chooseStep = i => {
    const s = S.current
    if (s.step === i && s.run && s.t < DUR[i]) return
    s.step = i
    s.t = 0
    s.run = false
    lastKey.current = ''
    bump()
  }

  const lesson = THERMAL_LESSONS.carnotEngine
  const handsOn = THERMAL_HANDS_ON.carnotEngine
  const s = S.current
  const step = s.step
  const dur = DUR[step]
  const done = s.run && s.t >= dur
  const liveItems = liveOf(step, s.t, s.run)

  const resetAll = () => {
    const cur = S.current
    cur.t = 0
    cur.run = false
    lastKey.current = ''
    if (tab === 2) setLabKey(k => k + 1)
    bump()
  }

  const sideTab = (
    <div>
      <Section title="📘 实验说明" defaultOpen>
        <p style={styles.purpose}>{lesson.purpose}</p>
        <p style={styles.subHead}>实验原理</p>
        <p style={styles.p}>{lesson.principle}</p>
        <p style={styles.subHead}>器材</p>
        <p style={styles.p}>{lesson.apparatus}</p>
      </Section>
      {tab === 1 && (
        <>
          <Section title={`🪜 ${CHAPTERS[step].short}`} defaultOpen>
            <ol style={styles.ol}>
              {GUIDE[step].map((g, i) => (
                <li key={i} style={styles.li}>
                  {g}
                </li>
              ))}
            </ol>
          </Section>
          <Section title="⚠️ 注意事项" defaultOpen>
            <ul style={styles.ul}>
              {NOTES[step].map((n, i) => (
                <li key={i} style={styles.li}>
                  {n}
                </li>
              ))}
            </ul>
          </Section>
          <Section title="✅ 实验结论" defaultOpen>
            <p style={styles.p}>{CONCL[step]}</p>
          </Section>
        </>
      )}
    </div>
  )

  const tab2Content = (
    <div style={styles.tab2Wrap}>
      <div style={styles.tab2Lay}>
        <div style={styles.tab2Main}>
          <NbCarnotLab key={labKey} />
        </div>
        <aside style={styles.side}>{sideTab}</aside>
      </div>
    </div>
  )

  return (
    <SceneShell
      title="卡诺循环与热机效率"
      tab={tab}
      tab2Label="🔧 自己动手"
      handsOn={handsOn}
      onTabChange={t => {
        setTab(t)
        const cur = S.current
        cur.tab = t
        cur.t = 0
        cur.run = false
        lastKey.current = ''
        bump()
      }}
      onReset={resetAll}
    >
      {tab === 1 && (
        <div style={{ ...styles.wrap, ...(compact ? styles.wrapCompact : null) }}>
          {portrait && (
            <div style={styles.rotTip}>
              <span style={styles.rotIco}>📱</span>
              <span>请横屏观看效果更佳</span>
            </div>
          )}
          <div style={compact ? styles.demoPaneCompact : styles.demoPane}>
            <canvas ref={canvasRef} style={styles.canvas} aria-label="卡诺循环实验演示" />
          </div>
          {compact ? (
            <div style={styles.railCompact}>
              <div style={styles.railRow}>
                {CHAPTERS.map((c, i) => (
                  <button
                    key={c.rail}
                    type="button"
                    onClick={() => chooseStep(i)}
                    style={{ ...styles.railBtn, ...(i === step ? styles.railBtnOn : null) }}
                  >
                    {c.rail}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={start}
                disabled={s.run && !done}
                style={{ ...styles.primary, ...(s.run && !done ? styles.primaryOff : null) }}
              >
                {!s.run ? PRIMARY[step][0] : done ? '↺ 再演示一次' : PRIMARY[step][1]}
              </button>
            </div>
          ) : (
            <aside style={styles.side}>
              <div style={styles.stepRow}>
                {CHAPTERS.map((c, i) => (
                  <button
                    key={c.short}
                    type="button"
                    onClick={() => chooseStep(i)}
                    style={{ ...styles.stepBtn, ...(i === step ? styles.stepBtnOn : null) }}
                  >
                    {c.short}
                  </button>
                ))}
              </div>
              <div style={styles.liveCard}>
                {liveItems.map(([l, v, col]) => (
                  <div key={l} style={styles.liveItem}>
                    <span style={styles.liveL}>{l}</span>
                    <span style={{ ...styles.liveV, color: col }}>{v}</span>
                  </div>
                ))}
              </div>
              <div style={styles.mainRow}>
                <button
                  type="button"
                  onClick={start}
                  disabled={s.run && !done}
                  style={{ ...styles.primary, ...(s.run && !done ? styles.primaryOff : null) }}
                >
                  {!s.run ? PRIMARY[step][0] : done ? '↺ 再演示一次' : PRIMARY[step][1]}
                </button>
              </div>
              <p style={styles.footNote}>{FOOT[step]}</p>
              {sideTab}
            </aside>
          )}
        </div>
      )}
      {tab === 2 && tab2Content}
    </SceneShell>
  )
}

function Section({ title, children, defaultOpen }) {
  const [open, setOpen] = useState(defaultOpen !== false)
  return (
    <div style={styles.section}>
      <button type="button" onClick={() => setOpen(o => !o)} style={styles.sectionHead}>
        <span>{title}</span>
        <span style={{ fontSize: 11, color: '#8a8f96' }}>{open ? '▾' : '▸'}</span>
      </button>
      {open && <div style={styles.sectionBody}>{children}</div>}
    </div>
  )
}

const styles = {
  wrap: { display: 'flex', flexDirection: 'row', width: '100%', height: '100%', minWidth: 0, minHeight: 0, background: '#0b232e' },
  wrapCompact: { flexDirection: 'column' },
  rotTip: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    padding: '4px 0',
    fontSize: 11,
    color: '#7a6a58',
    background: '#fdf6e8',
    borderBottom: '1px solid #ecdec8',
    flex: '0 0 auto',
  },
  rotIco: { fontSize: 13 },
  demoPane: { position: 'relative', flex: '1 1 auto', minWidth: 0, minHeight: 0, overflow: 'hidden', background: '#0b232e' },
  demoPaneCompact: { position: 'relative', flex: '1 1 0', minWidth: 0, minHeight: 0, overflow: 'hidden', background: '#0b232e' },
  canvas: { display: 'block', width: '100%', height: '100%' },
  railCompact: { flex: '0 0 auto', padding: '6px 8px 8px', background: '#fbf8f2', borderTop: '1px solid #e6ddd0' },
  railRow: { display: 'flex', flexWrap: 'nowrap', overflowX: 'auto', gap: 5, marginBottom: 6, paddingBottom: 2 },
  railBtn: {
    flex: '0 0 auto',
    padding: '4px 8px',
    fontSize: 10.5,
    borderRadius: 999,
    border: '1px solid #d8cfc2',
    background: '#fff',
    color: '#5b5348',
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  },
  railBtnOn: { background: '#22343a', border: '1px solid #22343a', color: '#fff', fontWeight: 700 },
  side: { width: 336, flex: '0 0 336px', minHeight: 0, overflowY: 'auto', padding: '12px 14px 18px', background: '#fbf8f2', boxSizing: 'border-box' },
  stepRow: { display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 10 },
  stepBtn: {
    flex: '1 1 21%',
    padding: '5px 4px',
    fontSize: 10.5,
    lineHeight: 1.25,
    borderRadius: 7,
    border: '1px solid #dccfbf',
    background: '#f2ebe1',
    color: '#6a5c4c',
    cursor: 'pointer',
    fontWeight: 500,
    whiteSpace: 'nowrap',
  },
  stepBtnOn: { background: '#22343a', border: '1px solid #22343a', color: '#fff', fontWeight: 700 },
  liveCard: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: 4,
    marginBottom: 10,
    padding: '8px 6px',
    background: '#fff',
    borderRadius: 10,
    border: '1px solid #eadcc4',
  },
  liveItem: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1, minWidth: 0 },
  liveL: { fontSize: 9.5, color: '#8a7a66', lineHeight: 1.2, textAlign: 'center' },
  liveV: { fontSize: 13.5, fontWeight: 800, lineHeight: 1.25, whiteSpace: 'nowrap' },
  mainRow: { display: 'flex', gap: 8, marginBottom: 10 },
  primary: {
    flex: 1,
    padding: '10px 12px',
    fontSize: 13.5,
    lineHeight: 1.35,
    fontWeight: 700,
    borderRadius: 10,
    border: 'none',
    background: 'linear-gradient(176deg, #c2512e 0%, #8f3320 100%)',
    color: '#fff8ee',
    cursor: 'pointer',
    boxShadow: '0 2px 6px rgba(143,51,32,.25)',
  },
  primaryOff: { background: '#a99f92', boxShadow: 'none', cursor: 'default' },
  footNote: { margin: '0 0 10px', fontSize: 10.5, lineHeight: 1.5, color: '#8a7a66' },
  section: { marginBottom: 10, background: '#fff', borderRadius: 10, border: '1px solid #eadcc4', overflow: 'hidden' },
  sectionHead: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    padding: '9px 12px',
    fontSize: 12.5,
    fontWeight: 700,
    color: '#4a3f33',
    background: '#f9f1e1',
    border: 'none',
    borderBottom: '1px solid #f0e4cf',
    cursor: 'pointer',
    textAlign: 'left',
  },
  sectionBody: { padding: '8px 12px 10px' },
  purpose: { margin: '0 0 8px', fontSize: 12, lineHeight: 1.7, color: '#4a4640' },
  subHead: { margin: '8px 0 4px', fontSize: 11.5, fontWeight: 700, color: '#7a5a2e' },
  p: { margin: '0 0 6px', fontSize: 11.5, lineHeight: 1.7, color: '#4a4640' },
  ol: { margin: '0 0 6px', paddingLeft: 18 },
  ul: { margin: '0 0 6px', paddingLeft: 18 },
  li: { fontSize: 11.5, lineHeight: 1.7, color: '#4a4640', marginBottom: 2 },
  tab2Wrap: { display: 'flex', flexDirection: 'column', width: '100%', height: '100%', minWidth: 0, minHeight: 0 },
  tab2Lay: { display: 'flex', flex: '1 1 auto', minWidth: 0, minHeight: 0 },
  tab2Main: { flex: '1 1 auto', minWidth: 0, minHeight: 0, display: 'flex' },
}
