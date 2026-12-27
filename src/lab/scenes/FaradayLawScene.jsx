import { useEffect, useRef, useState } from 'react'
import SceneShell from '../ui/SceneShell'
import { eventToCanvas } from '../utils/pointerPos'
import { drawKnowledgeCard } from '../ui/knowledgeCard'
import { emfFromMotion, emfFromCurrent, emfFromRod } from '../physics/faraday'

/**
 * FaradayLawScene — 法拉第电磁感应定律（选修 3-2 / 选择性必修第二册）
 *
 * 教学结构（Tab2 是 Tab1 板书要在真实装置上复现的结果）：
 *  Tab1「🔬 实验演示」：顶部三个标签按钮（磁铁插线圈 / 原副边双线圈 / 导轨金属棒切割），
 *    左侧画布暂清空待逐场景重画；右侧沿用暖色知识卡（drawKnowledgeCard）：实验目的 / 器材 /
 *    原理推导 / 定律表达式与变形式 / 影响因素 / 主要结论 / 注意事项，富文本高亮、可滚动。
 *  Tab2「🔧 设备操作」：内嵌 PhET 官方 Faraday's Electromagnetic Lab 离线单文件 sim
 *    （感应线圈 Pickup Coil 屏）。磁铁可拖拽、灯泡/电压表切换、匝数/面积/磁场强度调节、
 *    磁感线/电子/指南针开关，均由官方 sim 提供，交互与观感与官网一致。
 *
 * 物理口径：ε = N·ΔΦ/Δt = N·A·ΔB/Δt（SI）；ε 与 N、A、ΔB/Δt 成正比，与 Φ 静态大小无关；
 *  ΔΦ/Δt=0 → ε=0。切割磁感线特例：E = BLv（B、L、v 两两垂直）。判定内核见 physics/faraday.js。
 */

const FONT = '"PingFang SC","Microsoft YaHei",system-ui,-apple-system,sans-serif'
const C = {
  bg: '#EDF2F5', card: '#FFFFFF', line: '#DFE8EC',
  pos: '#DE453F', neg: '#2C6FAF', coil: '#3A4650', ink: '#22313A', red: '#C62828',
}

function setFont(ctx, size, weight = '') { ctx.font = `${weight ? weight + ' ' : ''}${size}px ${FONT}` }

/* ── 实拍器材图（public/assets/iconsnewname）：线圈 / 灵敏电流计 / 电池 ──
 * 与 bulbBenchPhoto 同一套做法：new Image() 预载，加载完回调触发重绘。 */
const FIG = '/physics-lab/assets'
// 素材版本号：改动图标文件后递增，避免浏览器/开发服务器用旧图
const ART_VER = '?v=20261201a'
const ART_SRC = {
  coil: 'iconsnewname/线圈_6.png',
  meter: 'iconsnewname/14灵敏电流计.png',
  battery: 'iconsnewname/4电池.png',
  // 单向开关原图是"断开"姿态，这里用同款素材的闭合姿态（刀片水平搭在右接点上）
  switch: 'faraday/switch-closed.png',
  switchOpen: 'iconsnewname/2.单向开关.png',
  // 变阻器原图顶部带两块布纹装饰，已清成透明（其余像素与原图一致）
  rheostat: 'faraday/rheostat-clean.png',
}
const ART = {}
let ART_NOTIFY = null
function ensureArt(cb) {
  if (cb) ART_NOTIFY = cb
  for (const key of Object.keys(ART_SRC)) {
    if (ART[key]) continue
    const e = { img: new Image(), ok: false, bad: false }
    e.img.onload = () => { e.ok = true; if (ART_NOTIFY) ART_NOTIFY() }
    e.img.onerror = () => { e.bad = true; if (ART_NOTIFY) ART_NOTIFY() }
    e.img.src = `${FIG}/${ART_SRC[key]}${ART_VER}`
    ART[key] = e
  }
}

const BOARD_SECTIONS = [
  {
    t: '① 实验目的', c: '#B3261E',
    items: [
      [['弄清 ε 由', ], ['磁通量的变化率', '#B3261E', 1], ['决定，而不是由 Φ 本身大小决定。']],
      [['会用 ', ], ['ε = N·ΔΦ/Δt', '#B3261E', 1], [' 比较 ε 大小；知道切割特例 ', ], ['E = BLv', '#0E4B86', 1], ['。']],
    ],
  },
  {
    t: '② 实验器材', c: '#8A5A2B',
    items: [
      [['条形磁铁、多匝线圈、灵敏电流计、电池组、开关、滑线变阻器、导线。']],
      [['可改变：匝数 N、线圈面积 A、磁铁插拔', ], ['快慢', '#1E6B3B', 1], ['与磁场强弱。']],
    ],
  },
  {
    t: '③ 原理：变化才生电', c: '#1E6B3B',
    items: [
      [['磁通量 ', ], ['Φ = B·A', '#0E4B86', 1], ['（线圈平面与 B 垂直）。']],
      [['磁铁静止、磁场不变 → ', ], ['ΔΦ = 0 → ε = 0', '#B3261E', 1], ['，Φ 大也不生电。']],
      [['同样的 ΔΦ 用时越短 → ', ], ['ΔΦ/Δt 越大 → ε 越大', '#B3261E', 1], ['；N 匝串联相加。']],
      [['变形式：', ], ['ε = N·A·ΔB/Δt', '#B3261E', 1], ['；面积变时 ', ], ['ε = N·B·ΔA/Δt', '#B3261E', 1], ['。']],
    ],
  },
  {
    t: '④ 主要结论', c: '#15803D',
    items: [
      [['感应电动势等于匝数乘以磁通量的变化率——', ], ['看变得快慢，不看磁通多大', '#15803D', 1], ['。']],
      [['有感应电动势不一定有感应电流：回路闭合才有电流。']],
    ],
  },
  {
    t: '⚠ 注意事项', c: '#DC2626',
    items: [
      [['用', ], ['控制变量法', '#DC2626', 1], ['：每次只变一个量（N / A / 快慢），其余不变再比较。']],
      [['单位统一：A 用 m²、B 用 T、ε 用 V；cm² 先乘 10⁻⁴。']],
      [['只有插入 / ', ], ['拔出瞬间', '#DC2626', 1], ['才有脉冲电动势，磁铁停在线圈里电流归零。']],
    ],
  },
]

// PhET 官方离线 sim 地址（public/phet 下的单文件，含全部物理逻辑/动画/多语言资源）
const PHET_SIM_URL = '/physics-lab/phet/faradays-electromagnetic-lab.html?locale=zh_CN&homeScreen=false&initialScreen=2'

// 三个感应情景标签：① 磁铁插线圈 ② 原副边双线圈 ③ 导轨金属棒切割（画布示意图待重画）
const THREE_CASES = [
  { kind: 'MAG', title: '磁铁插入线圈', color: '#0E4B86' },
  { kind: 'COIL', title: '小线圈套入大线圈', color: '#1E6B3B' },
  { kind: 'ROD', title: '金属棒切割磁感线', color: '#B3261E' },
]

const chipStyle = (on, color = '#2563EB') => ({
  background: on ? color : '#fff',
  color: on ? '#fff' : '#374151',
  border: `1px solid ${on ? color : '#D0D7DE'}`,
  borderRadius: 8,
  padding: '6px 10px',
  fontSize: 12,
  fontWeight: 600,
  cursor: 'pointer',
  whiteSpace: 'nowrap',
})

export default function FaradayLawScene() {
  const canvasRef = useRef(null)
  const [, forceUpdate] = useState(0)
  const [, setTabState] = useState(1)
  const [conclusionOpen, setConclusionOpen] = useState(false)

  const S = useRef({
    // Tab1 情景：0 磁铁插线圈 → 1 原副边双线圈 → 2 导轨金属棒切割
    step: 0,
    toast: null,
    tab: 1,
    cardScroll: 0,
    cardDrag: null,
    // 场景一交互：磁铁深度 / 瞬时速度 / 拖动状态 / 指针位置 / 当前电动势
    magDepth: 0,
    magVel: 0,
    magDrag: null,
    magLast: 0,
    magTravel: 100,
    needle: 0,
    emfNow: 0,
    // 场景二交互：滑片位置(0~1) / 滑片速度 / 拖动状态 / 原边电流
    rhRatio: 0.35,
    rhVel: 0,
    rhDrag: null,
    rhLast: 0,
    iPrimary: 0,
    iLast: 0,
    // 开关通断：闭合才有电流；通断瞬间 ΔI/Δt 最大 → 指针猛摆一下
    swClosed: true,
    // 场景三交互：金属棒位置(0~1 沿导轨行程) / 瞬时速度 / 拖动状态 / 回路电流
    rodX: 0.72,
    rodVel: 0,
    rodDrag: null,
    rodLast: 0,
    iRod: 0,
  })

  function say(text) { S.current.toast = { text, until: Date.now() + 2400 } }

  function reset() {
    Object.assign(S.current, {
      step: 0, toast: null, cardScroll: 0, cardDrag: null,
      magDepth: 0, magVel: 0, magDrag: null, magLast: 0, needle: 0, emfNow: 0,
      rhRatio: 0.35, rhVel: 0, rhDrag: null, rhLast: 0, iPrimary: 0, iLast: 0, swClosed: true,
      rodX: 0.72, rodVel: 0, rodDrag: null, rodLast: 0, iRod: 0,
    })
    say('参数已复位')
  }

  /* 场景一物理步进：拖动速度 → ΔB/Δt → ε → 指针目标位置（每帧调用） */
  function stepMagPhysics() {
    const s = S.current
    const now = Date.now()
    if (!s.magDrag && Math.abs(s.magVel) > 0.01) {
      s.magVel *= 0.82
      if (Math.abs(s.magVel) < 0.02) s.magVel = 0
    }
    if (s.magDrag && now - s.magLast > 90 && Math.abs(s.magVel) > 0.01) {
      s.magVel *= 0.5
      if (Math.abs(s.magVel) < 0.02) s.magVel = 0
    }
    const r = emfFromMotion({ N: 200, A: 20, Bmag: 1, depth: Math.max(0, s.magDepth), v: s.magVel, k: 2 })
    s.emfNow = Math.abs(r.emf)
    // 指针量程按实测峰值标定：常见拖动 ε ≈ 1~2.5 V，落在 0.4~0.95 偏幅，
    // 只有极快一插才打满，学生才看得出「越慢偏幅越小」（旧口径 /1.5 时两档都打满）
    const target = Math.max(-1, Math.min(1, r.emf / 2.6))
    s.needle += (target - s.needle) * 0.18
    if (Math.abs(target - s.needle) < 0.004) s.needle = target
  }

  /* 场景二物理步进：开关通断 + 滑片位置 → R → 原边电流 I(t) → ΔI/Δt → B 中 ε → 指针 */
  function stepMutualPhysics() {
    const s = S.current
    const U = 3, Rmin = 2, Rmax = 22
    const R = Rmin + s.rhRatio * (Rmax - Rmin)
    const iTarget = s.swClosed ? U / R : 0
    // 原边线圈有自感：I 不能瞬变，按时间常数 τ 逼近目标值（τ 越大，通断时 ΔI/Δt 越小）
    const now = performance.now()
    const dt = Math.min(0.05, Math.max(0.004, (now - (s.iLast || now)) / 1000))
    s.iLast = now
    const tau = 0.06
    const iNext = s.iPrimary + (iTarget - s.iPrimary) * (1 - Math.exp(-dt / tau))
    const dIdt = (iNext - s.iPrimary) / dt
    s.iPrimary = iNext
    if (!s.swClosed && s.iPrimary < 0.004) s.iPrimary = 0
    if (Math.abs(s.iPrimary - iTarget) < 0.004) s.iPrimary = iTarget
    // ΔI/Δt 既有滑片移动的贡献，也有通断瞬间的贡献：停手/电流稳定 → ΔI/Δt=0 → ε=0
    const r = emfFromCurrent({ N: 400, A: 12, dIdt, k: 0.9 })
    s.emfNow = Math.abs(r.emf)
    const target = Math.max(-1, Math.min(1, r.emf / 0.85))
    s.needle += (target - s.needle) * 0.22
    if (Math.abs(target - s.needle) < 0.004) s.needle = target
  }

  /* 场景三物理步进：金属棒拖动速度 v → ε = BLv → 回路电流 → 指针 */
  function stepRodPhysics() {
    const s = S.current
    const now = Date.now()
    if (!s.rodDrag && Math.abs(s.rodVel) > 0.005) {
      s.rodVel *= 0.80
      if (Math.abs(s.rodVel) < 0.01) s.rodVel = 0
    }
    if (s.rodDrag && now - s.rodLast > 90 && Math.abs(s.rodVel) > 0.005) {
      s.rodVel *= 0.45
      if (Math.abs(s.rodVel) < 0.01) s.rodVel = 0
    }
    // rodVel 是“归一化行程/秒”，整段行程对应 0.9 m → 换成 m/s
    const v = s.rodVel * 0.9
    const r = emfFromRod({ B: 0.8, L: 0.5, v, R: 2 })
    s.emfNow = r.emfAbs
    s.iRod = r.currentAbs
    const target = Math.max(-1, Math.min(1, r.emf / 0.75))
    s.needle += (target - s.needle) * 0.20
    if (Math.abs(target - s.needle) < 0.004) s.needle = target
  }

  // ── 布局：左侧舞台 + 右侧知识卡面板 ───────────────────
  //  窄屏（手机横屏 844×274 / 竖持横转 844×270）也要给出知识卡：文字区不能整块消失，
  //  只是面板变窄、装置区变紧凑（顺序：左装置、右知识卡，与桌面同一套阅读顺序）
  function layout(W, H) {
    const PAD = 10
    const compact = W < 1000 || H < 540
    const panelW = compact
      ? Math.round(Math.max(250, Math.min(W * 0.40, 340)))
      : Math.max(306, Math.min(W * 0.34, 430))
    // 手机端右下角那颗「查看结论」浮在画布上，知识卡要给让出 38px，否则末两行被压住
    const panel = { x: W - PAD - panelW, y: 10, w: panelW, h: H - 20 - (compact ? 38 : 0) }
    const stage = { x: PAD, y: 10, w: panel.x - PAD - 12, h: H - 20 }
    return { W, H, stage, panel, panelW, compact }
  }

  // ══════════════════════════════════════════════════════════
  //  Tab1：实验演示
  // ══════════════════════════════════════════════════════════

  /* 导线：标准电路折线 */
  function wire(ctx, pts, color = C.ink, lw = 2.2) {
    ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(pts[0][0], pts[0][1])
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1])
    ctx.stroke()
  }

  function arrow(ctx, x1, y1, x2, y2, color, width = 1.8, head = 7) {
    ctx.strokeStyle = color; ctx.lineWidth = width
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke()
    const ang = Math.atan2(y2 - y1, x2 - x1)
    ctx.beginPath()
    ctx.moveTo(x2, y2)
    ctx.lineTo(x2 - head * Math.cos(ang - 0.45), y2 - head * Math.sin(ang - 0.45))
    ctx.lineTo(x2 - head * Math.cos(ang + 0.45), y2 - head * Math.sin(ang + 0.45))
    ctx.closePath(); ctx.fillStyle = color; ctx.fill()
  }

  /* 灵敏电流计指针：frac ∈ [-1,1] 表示偏转比例（0=中心零位）
   * crop 可选：说明表头贴图的实际裁切框与转轴位置（默认按场景一/二的裁切框）*/
  function drawGalvoNeedle(ctx, meterLeft, meterTop, meterW, meterH, frac, crop) {
    const c = crop || { x: 12, y: 0, w: 116, h: 196, pvx: 61, pvy: 130, len: 0.30 }
    const pvx = meterLeft + meterW * ((c.pvx - c.x) / c.w)
    const pvy = meterTop + meterH * ((c.pvy - c.y) / c.h)
    const needleLen = meterH * (c.len || 0.30)
    const f = Math.max(-1, Math.min(1, frac))
    const ang = (-Math.PI / 2) + f * 0.62
    ctx.save()
    ctx.lineCap = 'round'
    ctx.strokeStyle = 'rgba(200,40,32,0.28)'; ctx.lineWidth = 4.5
    ctx.beginPath(); ctx.moveTo(pvx, pvy); ctx.lineTo(pvx + Math.cos(ang) * needleLen, pvy + Math.sin(ang) * needleLen); ctx.stroke()
    ctx.strokeStyle = '#C62828'; ctx.lineWidth = 2
    ctx.beginPath(); ctx.moveTo(pvx, pvy); ctx.lineTo(pvx + Math.cos(ang) * needleLen, pvy + Math.sin(ang) * needleLen); ctx.stroke()
    ctx.fillStyle = '#2A3138'
    ctx.beginPath(); ctx.arc(pvx, pvy, 3.4, 0, Math.PI * 2); ctx.fill()
    ctx.restore()
  }

  /* 条形磁铁：N 红上、S 蓝下，带柱面高光，比例 1:3.4 */
  // lbl 可选：{ n, s } 指定极标纵坐标，s 传 null 表示不画（深插时 S 极已入筒）
  function barMagnet(ctx, cx, cy, mw, mh, lbl) {
    const x = cx - mw / 2, y = cy - mh / 2
    const half = mh / 2
    ctx.save()
    ctx.shadowColor = 'rgba(20,30,40,0.28)'
    ctx.shadowBlur = 8
    ctx.shadowOffsetY = 3
    // N 极（红）
    const gN = ctx.createLinearGradient(x, 0, x + mw, 0)
    gN.addColorStop(0, '#8E1F1B'); gN.addColorStop(0.28, '#E0483F'); gN.addColorStop(0.55, '#F2705F'); gN.addColorStop(1, '#8E1F1B')
    ctx.fillStyle = gN; ctx.fillRect(x, y, mw, half)
    // S 极（蓝）
    const gS = ctx.createLinearGradient(x, 0, x + mw, 0)
    gS.addColorStop(0, '#14406F'); gS.addColorStop(0.28, '#2C6FAF'); gS.addColorStop(0.55, '#5A9BD8'); gS.addColorStop(1, '#14406F')
    ctx.fillStyle = gS; ctx.fillRect(x, y + half, mw, half)
    ctx.restore()
    ctx.strokeStyle = 'rgba(10,20,30,0.45)'; ctx.lineWidth = 1.2
    ctx.strokeRect(x, y, mw, mh)
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1
    ctx.beginPath(); ctx.moveTo(x, y + half); ctx.lineTo(x + mw, y + half); ctx.stroke()
    setFont(ctx, Math.round(mw * 0.62), 'bold'); ctx.fillStyle = '#fff'
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText('N', cx, lbl && lbl.n != null ? lbl.n : y + half * 0.5)
    const sY = lbl ? lbl.s : y + half * 1.5
    if (sY != null) ctx.fillText('S', cx, sY)
  }

  /* 场景一：线圈（实拍图）+ 磁铁（可拖动，插入时被筒身遮挡）+ 灵敏电流计（实拍图）+ 实时指针
   * o.compact：手机横屏/竖持的紧凑版式（器件缩小、字号乘 F、底部两行长提示省略）*/
  function drawCaseMag(ctx, B, o = {}) {
    const { x0, y0, w, h } = B
    const cpt = !!o.compact
    const F = cpt ? 0.80 : 1

    // ── 器件尺寸：统一高度、底边对齐，保证比例不失调 ──
    const devH = cpt ? Math.min(Math.max(h * 0.48, 96), 168) : Math.min(Math.max(h * 0.44, 160), 250)
    // 磁铁（全长 mh）在 depth=0 时顶端会冲出画布顶边 → 整组器件按需下移，磁铁不再被裁
    const mhHead = devH * 0.74
    const coilTopHead = y0 + h * (cpt ? 0.62 : 0.63) - devH
    const dyShift = Math.max(0, (y0 + 6) - (coilTopHead + devH * 0.13 - mhHead))

    // 线圈：素材 256×256（1:1）
    const coilW = devH, coilH = devH
    const coilCX = x0 + w * 0.33
    const coilLeft = coilCX - coilW / 2
    const coilTop = coilTopHead + dyShift
    const devBottom = coilTop + coilH

    // 灵敏电流计：源图 128×256，有效内容 y≤190，左侧 x<12 有一道多余红线 → 裁切
    const mSX = 12, mSW = 116, mSH = 196
    const meterH = devH
    const meterW = meterH * mSW / mSH
    const meterCX = x0 + w * 0.70
    const meterLeft = meterCX - meterW / 2
    const meterTop = coilTop + devH * 0.05

    // ── 接线柱（素材像素实测 → 舞台坐标）──
    const coilNeg = [coilLeft + coilW * (80 / 256), coilTop + coilH * (226 / 256)]
    const coilPos = [coilLeft + coilW * (170 / 256), coilTop + coilH * (232 / 256)]
    const mNeg = [meterLeft + meterW * ((30 - mSX) / mSW), meterTop + meterH * (168 / mSH)]
    const mPos = [meterLeft + meterW * ((96 - mSX) / mSW), meterTop + meterH * (168 / mSH)]

    // ── 回路：线圈两柱 → 下行 → 水平 → 上行到 G 表两柱 ──
    const busY1 = devBottom + (cpt ? 14 : 34)
    const busY2 = devBottom + (cpt ? 26 : 56)
    wire(ctx, [coilNeg, [coilNeg[0], busY1], [mNeg[0], busY1], mNeg], '#2A3138', 2.4)
    wire(ctx, [coilPos, [coilPos[0], busY2], [mPos[0], busY2], mPos], '#B03A2E', 2.4)

    // ── 孔口几何（素材逐行像素实测：孔腔中心 127,17.5，半轴 41×8.5，相对 256）──
    const holeCX = coilLeft + coilW * (127 / 256)
    const holeCY = coilTop + coilH * (17.5 / 256)
    const holeRX = coilW * (41 / 256)
    const holeRY = coilH * (8.5 / 256)
    const mouthY = holeCY + holeRY // 前缘内弧最低点，即磁铁可见下沿
    const rimArc = []
    for (let i = 0; i <= 32; i++) {
      const a = Math.PI - (Math.PI * i) / 32 // π→0，沿孔洞下半弧（前缘内圆）
      rimArc.push([holeCX + holeRX * Math.cos(a), holeCY + holeRY * Math.sin(a)])
    }

    // ── 磁铁（先画满，随后线圈实拍图覆盖筒身，只保留孔口一段）──
    const mh = devH * 0.74, mw = mh * 0.21
    const depth = S.current.magDepth
    const travel = devH * 0.30
    S.current.magTravel = travel
    // depth = 0 → 磁铁下端已越过孔口、被前缘内弧切断；1.85 → S 极整段没入，只留 N 极在外
    const magBottom = coilTop + devH * (0.13 + depth * 0.30)
    const magCY = magBottom - mh / 2
    // 极标跟随可见段，避免深插时字被孔口切掉一半
    const visTop = magCY - mh / 2
    const visBot = Math.min(magBottom, mouthY)
    const lblPad = mh * 0.13
    const nLbl = Math.min(Math.max(visTop + mh * 0.25, visTop + lblPad), Math.max(visTop + lblPad, visBot - lblPad))
    const sNom = visTop + mh * 0.75
    const sLbl = sNom <= visBot - lblPad ? sNom : null
    barMagnet(ctx, coilCX, magCY, mw, mh, { n: nLbl, s: sLbl })

    // 虚线框：紧贴磁铁与线圈（参考图同款）
    ctx.save()
    ctx.strokeStyle = 'rgba(120,135,144,0.75)'; ctx.lineWidth = 1.4; ctx.setLineDash([7, 5])
    const bx = coilLeft - 12, bt = Math.min(magCY - mh / 2 - 12, coilTop - 14)
    ctx.strokeRect(bx, bt, coilW + 24, devBottom + 8 - bt)
    ctx.restore()

    // ── 线圈实拍图（覆盖磁铁下半段）──
    const art = ART.coil
    if (art && art.ok) ctx.drawImage(art.img, coilLeft, coilTop, coilW, coilH)
    else { ctx.fillStyle = '#D9CFC2'; ctx.fillRect(coilLeft, coilTop, coilW, coilH) }

    // ── 孔口合成：三步①孔腔统一压暗 ②磁铁插入孔口（遮住远侧法兰面、被近侧前缘内弧切断）
    //    ③补前缘金属边。旧做法直接用素材孔洞，右侧高光会让“可见的孔”看起来偏左
    ctx.save()
    ctx.beginPath()
    ctx.ellipse(holeCX, holeCY, holeRX, holeRY * 1.02, 0, 0, Math.PI * 2)
    const gBore = ctx.createLinearGradient(0, holeCY - holeRY, 0, holeCY + holeRY)
    gBore.addColorStop(0, 'rgba(20,26,32,0.88)')
    gBore.addColorStop(0.6, 'rgba(28,34,40,0.74)')
    gBore.addColorStop(1, 'rgba(56,62,68,0.5)')
    ctx.fillStyle = gBore
    ctx.fill()
    ctx.restore()

    ctx.save()
    ctx.beginPath()
    ctx.moveTo(holeCX - holeRX, coilTop - devH)
    ctx.lineTo(holeCX - holeRX, holeCY)
    for (const [px, py] of rimArc) ctx.lineTo(px, py)
    ctx.lineTo(holeCX + holeRX, coilTop - devH)
    ctx.closePath()
    ctx.clip()
    barMagnet(ctx, coilCX, magCY, mw, mh, { n: nLbl, s: sLbl })
    // 入孔段纵向压暗：越深越暗，做出“沉进筒里”的层次
    const shade = 0.14 + Math.min(0.42, Math.max(0, depth) * 0.22)
    const gShade = ctx.createLinearGradient(0, holeCY - holeRY, 0, holeCY + holeRY * 1.6)
    gShade.addColorStop(0, 'rgba(8,12,18,0)')
    gShade.addColorStop(1, 'rgba(8,12,18,' + shade.toFixed(3) + ')')
    ctx.fillStyle = gShade
    ctx.fillRect(coilCX - mw, holeCY - holeRY, mw * 2, holeRY * 2.4)
    ctx.restore()

    // 前缘金属边：压在磁铁断口上，交代“磁铁从这道边后面下去”
    ctx.save()
    ctx.beginPath()
    ctx.moveTo(rimArc[0][0], rimArc[0][1])
    for (const [px, py] of rimArc) ctx.lineTo(px, py)
    ctx.strokeStyle = 'rgba(18,24,30,0.42)'
    ctx.lineWidth = 2.2
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(rimArc[0][0], rimArc[0][1] + 1.6)
    for (const [px, py] of rimArc) ctx.lineTo(px, py + 1.6)
    ctx.strokeStyle = 'rgba(214,220,226,0.55)'
    ctx.lineWidth = 1.6
    ctx.stroke()
    ctx.restore()

    // 拖动热区（磁铁露出线圈之上的部分）
    const magRect = {
      x: coilCX - mw, y: magCY - mh / 2 - 8, w: mw * 2, h: Math.max(40, magBottom - (magCY - mh / 2)),
      onDrag: (mx, my) => {
        S.current.magDrag = { y0: my, depth0: S.current.magDepth }
        S.current.magLast = Date.now()
      },
    }
    canvasRef.current._clickAreas.push(magRect)
    canvasRef.current._magRect = magRect
    // ── 灵敏电流计实拍图 ──
    const mArt = ART.meter
    if (mArt && mArt.ok) {
      ctx.drawImage(mArt.img, mSX, 0, mSW, mSH, meterLeft, meterTop, meterW, meterH)
    } else { ctx.fillStyle = '#39424A'; ctx.fillRect(meterLeft, meterTop, meterW, meterH) }

    // ── 指针（叠在表盘上，随感应电动势偏转）──
    drawGalvoNeedle(ctx, meterLeft, meterTop, meterW, meterH, S.current.needle)

    // ── 电流方向 I（下方回路黑线上，向右）──
    const iy = busY1
    const ix = (coilNeg[0] + mNeg[0]) / 2
    setFont(ctx, 15 * F, 'bold'); ctx.fillStyle = '#2A3138'
    ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'
    ctx.fillText('I', ix + 20, iy - 7)
    arrow(ctx, ix - 22, iy, ix + 12, iy, '#2A3138', 2, 8)

    // ── ΔΦ 标注（筒身中部右侧，红色箭头指向筒身）──
    const phiY = coilTop + devH * 0.52
    setFont(ctx, 17 * F, 'bold'); ctx.fillStyle = C.red
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
    ctx.fillText('ΔΦ', coilCX + coilW * 0.46, phiY)
    arrow(ctx, coilCX + coilW * 0.42, phiY, coilCX + coilW * 0.20, phiY, C.red, 1.8, 8)

    // ── 实时读数（感应电动势，置于 G 表右侧）──
    const emfNow = S.current.emfNow || 0
    setFont(ctx, 13 * F, 'bold'); ctx.fillStyle = emfNow > 0.02 ? '#B3261E' : '#7A8790'
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
    ctx.fillText(`ε ≈ ${emfNow.toFixed(2)} V`, meterLeft + meterW + 16 * F, meterTop + meterH * 0.52)

    // ── 底部物理逻辑 + 操作提示（紧凑版式省略，信息在顶部 purpose 行与知识卡里）──
    if (!cpt) {
      setFont(ctx, 12.5); ctx.fillStyle = '#37474F'
      ctx.textAlign = 'center'; ctx.textBaseline = 'top'
      ctx.fillText('按住磁铁上下拖动：插入 / 拔出线圈 → 磁通量 ΔΦ 变化 → 产生感应电动势，G 表指针偏转', x0 + w / 2, y0 + h - 54)
      ctx.fillText('插得越快（ΔΦ/Δt 越大）→ 指针偏幅越大；停住不动（ΔΦ/Δt = 0）→ 指针归零', x0 + w / 2, y0 + h - 32)
    }
  }

  /* 场景二：小线圈 A 套进大线圈 B —— 电源/开关/滑线变阻器驱动 A，B 外接灵敏电流计 G
   * 交互：拖动滑线变阻器滑片 → A 中电流变化 → B 中磁通量变化 → G 指针偏转；
   * 滑片移动越快（ΔI/Δt 越大）偏幅越大，滑片停住（ΔI/Δt=0）指针归零。 */
  function drawCaseMutual(ctx, B, o = {}) {
    if (o.compact) { drawCaseMutualCompact(ctx, B); return }
    const { x0, y0, w, h } = B
    const devH = Math.min(Math.max(h * 0.40, 150), 240)
    const art = ART.coil
    const coilImg = (l, t, ww, hh) => {
      if (art && art.ok) ctx.drawImage(art.img, l, t, ww, hh)
      else { ctx.fillStyle = '#D9CFC2'; ctx.fillRect(l, t, ww, hh) }
    }
    // 同一枚线圈素材上下翻转：把接线柱从底部翻到顶部，才能整只塞进 B 的筒腔
    const coilImgFlip = (l, t, ww, hh) => {
      if (!(art && art.ok)) { ctx.fillStyle = '#D9CFC2'; ctx.fillRect(l, t, ww, hh); return }
      ctx.save()
      ctx.translate(l, t + hh)
      ctx.scale(1, -1)
      ctx.drawImage(art.img, 0, 0, ww, hh)
      ctx.restore()
    }
    // 素材实物图裁切绘制（源矩形 → 目标矩形）
    const photo = (key, sx, sy, sw, sh, dx, dy, dw, dh) => {
      const a = ART[key]
      if (a && a.ok) ctx.drawImage(a.img, sx, sy, sw, sh, dx, dy, dw, dh)
      else { ctx.fillStyle = '#D8DEE3'; ctx.fillRect(dx, dy, dw, dh) }
    }

    // ── 大线圈 B（实拍图）──
    const bW = devH, bH = devH
    const cxB = x0 + w * 0.55
    const bLeft = cxB - bW / 2
    const bBottom = y0 + h * 0.70
    const bTop = bBottom - bH

    // 孔口几何（同场景一标定，相对 256）
    const holeCX = bLeft + bW * (127 / 256)
    const holeCY = bTop + bH * (17.5 / 256)
    const holeRX = bW * (41 / 256)
    const holeRY = bH * (8.5 / 256)
    const rimArc = []
    for (let i = 0; i <= 32; i++) {
      const a = Math.PI - (Math.PI * i) / 32
      rimArc.push([holeCX + holeRX * Math.cos(a), holeCY + holeRY * Math.sin(a)])
    }

    // ── 小线圈 A：同款素材 0.46 倍、上下翻转（接线柱朝上），整只插进 B 的筒腔 ──
    const aH = devH * 0.46, aW = aH
    const cxA = cxB
    const aLeft = cxA - aW / 2
    const aTop = bTop - devH * 0.075
    // 翻转后两只接线柱落在上法兰正面（素材底部 (80,226)/(170,232) 的镜像）
    const aLeadL = [aLeft + aW * 0.3125, aTop + aH * 0.117]
    const aLeadR = [aLeft + aW * 0.6641, aTop + aH * 0.0938]

    // ── 原边器件：电池座 / 单向开关（闭合）/ 滑线变阻器，全部用素材实物图 ──
    const yBench = y0 + h * 0.305                 // 桌线：电池座与开关底座落在同一水平线上
    const batW = w * 0.163, batH = batW * (51 / 249)
    const batLeft = x0 + w * 0.200
    const batTop = yBench - batH
    const batNeg = [batLeft + batW * 0.080, batTop + batH * 0.49]
    const batPos = [batLeft + batW * 0.924, batTop + batH * 0.49]

    const swW = w * 0.135, swH = swW * (194 / 724)
    const swLeft = x0 + w * 0.028
    const swTop = yBench - swH * 0.975
    const swL = [swLeft + swW * 0.141, swTop + swH * 0.42]
    const swR = [swLeft + swW * 0.880, swTop + swH * 0.47]

    const rhW = w * 0.290, rhH = rhW * (98 / 232)
    const rhLeft = x0 + w * 0.072
    const rhTop = y0 + h * 0.520
    const rhPostL = [rhLeft + rhW * 0.125, rhTop + rhH * 0.633]   // 左下黑柱（线圈一端）
    const rhRodR = [rhLeft + rhW * 0.922, rhTop + rhH * 0.245]    // 右上滑杆端（红帽）
    const rhRodY = rhTop + rhH * 0.245
    const rodXA = rhLeft + rhW * 0.118
    const rodXB = rhLeft + rhW * 0.895

    // ── 副边：B 两柱 → G 两柱 ──
    const mSX = 12, mSW = 116, mSH = 196
    const meterH = devH * 0.95
    const meterW = meterH * mSW / mSH
    const cxG = x0 + w * 0.855
    const meterTop = bTop - devH * 0.12
    const meterLeft = cxG - meterW / 2
    const bNeg = [bLeft + bW * (80 / 256), bTop + bH * (226 / 256)]
    const bPos = [bLeft + bW * (170 / 256), bTop + bH * (232 / 256)]
    const gNeg = [meterLeft + meterW * ((30 - mSX) / mSW), meterTop + meterH * (168 / mSH)]
    const gPos = [meterLeft + meterW * ((96 - mSX) / mSW), meterTop + meterH * (168 / mSH)]
    const bus1 = bBottom + 26, bus2 = bBottom + 48
    wire(ctx, [bNeg, [bNeg[0], bus1], [gNeg[0], bus1], gNeg], '#2A3138', 2.2)
    wire(ctx, [bPos, [bPos[0], bus2], [gPos[0], bus2], gPos], '#B03A2E', 2.2)

    // ── 原边导线：电池 − → 开关 → 变阻器线圈端 → 滑杆端 → A 左柱；A 右柱 → 顶轨 → 电池 + ──
    const xBus1 = bLeft - 18
    const yTop = y0 + h * 0.062
    const xBatR = batPos[0] + 26
    const xMidSw = (swR[0] + batNeg[0]) / 2
    wire(ctx, [batNeg, [xMidSw, batNeg[1]], [xMidSw, swR[1]], swR], '#2A3138', 2.2)
    wire(ctx, [swL, [swL[0], rhPostL[1]], rhPostL], '#2A3138', 2.2)
    wire(ctx, [rhRodR, [xBus1, rhRodR[1]], [xBus1, aLeadL[1]], aLeadL], '#2A3138', 2.2)
    wire(ctx, [aLeadR, [aLeadR[0], yTop], [xBatR, yTop], [xBatR, batPos[1]], batPos], '#2A3138', 2.2)

    // ── 线圈：B → 孔腔压暗 → A（按筒口近侧内弧裁剪）→ 孔口金属边 ──
    coilImg(bLeft, bTop, bW, bH)

    ctx.save()
    ctx.beginPath()
    ctx.ellipse(holeCX, holeCY, holeRX, holeRY * 1.02, 0, 0, Math.PI * 2)
    const gBore = ctx.createLinearGradient(0, holeCY - holeRY, 0, holeCY + holeRY)
    gBore.addColorStop(0, 'rgba(20,26,32,0.88)')
    gBore.addColorStop(0.6, 'rgba(28,34,40,0.74)')
    gBore.addColorStop(1, 'rgba(56,62,68,0.5)')
    ctx.fillStyle = gBore
    ctx.fill()
    ctx.restore()

    // A 的可见区域：筒口平面以上全露；以下只在孔口内（被近侧前缘内弧切断）
    const yNear = (px) => {
      const dx = Math.min(1, Math.abs(px - holeCX) / holeRX)
      return holeCY + holeRY * Math.sqrt(Math.max(0, 1 - dx * dx))
    }
    ctx.save()
    ctx.beginPath()
    ctx.moveTo(aLeft - 2, aTop - 60)
    ctx.lineTo(aLeft - 2, yNear(aLeft - 2))
    for (let i = 1; i <= 24; i++) {
      const px = aLeft - 2 + ((aW + 4) * i) / 24
      ctx.lineTo(px, yNear(px))
    }
    ctx.lineTo(aLeft + aW + 2, yNear(aLeft + aW + 2))
    ctx.lineTo(aLeft + aW + 2, aTop - 60)
    ctx.closePath()
    ctx.clip()
    coilImgFlip(aLeft, aTop, aW, aH)
    ctx.restore()

    ctx.save()
    ctx.beginPath()
    ctx.moveTo(rimArc[0][0], rimArc[0][1])
    for (const [px, py] of rimArc) ctx.lineTo(px, py)
    ctx.strokeStyle = 'rgba(18,24,30,0.42)'
    ctx.lineWidth = 2.2
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(rimArc[0][0], rimArc[0][1] + 1.6)
    for (const [px, py] of rimArc) ctx.lineTo(px, py + 1.6)
    ctx.strokeStyle = 'rgba(214,220,226,0.55)'
    ctx.lineWidth = 1.6
    ctx.stroke()
    ctx.restore()

    // ── 原边器件：电池座 / 单向开关（可点击开合）/ 滑线变阻器（素材实物图）──
    photo('battery', 3, 106, 249, 51, batLeft, batTop, batW, batH)
    if (S.current.swClosed) {
      photo('switch', 0, 0, 724, 194, swLeft, yBench - swH, swW, swH)
    } else {
      const oh = swW * (158 / 226)
      photo('switchOpen', 3, 57, 226, 158, swLeft, yBench - oh, swW, oh)
    }
    photo('rheostat', 2, 62, 232, 98, rhLeft, rhTop, rhW, rhH)

    // 开关点击热区：单击开合
    canvasRef.current._swRect = { x: swLeft - 6, y: yBench - swW * 0.78, w: swW + 12, h: swW * 0.80 }
    canvasRef.current._clickAreas.push({
      x: swLeft - 6, y: yBench - swW * 0.78, w: swW + 12, h: swW * 0.80,
      onClick: () => {
        S.current.swClosed = !S.current.swClosed
        say(S.current.swClosed
          ? '开关闭合：原边电流从 0 起跳，B 中磁通量突变 → 指针猛摆一下'
          : '开关断开：原边电流归零，磁通量再次突变 → 指针反向摆一下')
      },
    })

    // 滑片：素材左下角那枚独立渲染的滑片，沿滑杆平移（素材原比例）
    const ratio = S.current.rhRatio
    const fs = rhW / 232
    const sxNow = rodXA + ratio * (rodXB - rodXA)
    // 滑片：上端卡在滑杆上（方块骑在杆上），下端接触脚压在线圈表面
    photo('rheostat', 3, 173, 28, 49, sxNow - (28 * fs) / 2, rhRodY - 16 * fs, 28 * fs, 49 * fs)

    // 器件名称（素材图没有字，补小号标注）
    setFont(ctx, 11.5); ctx.fillStyle = '#6B7A83'
    ctx.textAlign = 'center'; ctx.textBaseline = 'top'
    ctx.fillText('电池组 3 V', batLeft + batW / 2, yBench + 9)
    ctx.fillStyle = S.current.swClosed ? '#6B7A83' : '#B3261E'
    ctx.fillText(S.current.swClosed ? '开关（合）· 可点' : '开关（断）· 可点', swLeft + swW * 0.52, yBench + 9)
    ctx.fillStyle = '#6B7A83'
    ctx.textBaseline = 'bottom'
    ctx.fillText('滑动变阻器', rhLeft + rhW * 0.5, rhTop - 10)

    // R 读数牌（同参考图：深底绿字）
    const rNow = 2 + S.current.rhRatio * 20
    const rBw = 106, rBh = 28
    const rBx = rhLeft + rhW * 0.5 - rBw / 2, rBy = rhTop + rhH * 1.06
    ctx.beginPath(); ctx.roundRect(rBx, rBy, rBw, rBh, 8)
    ctx.fillStyle = '#20303A'; ctx.fill()
    setFont(ctx, 14, 'bold'); ctx.fillStyle = '#4FE08B'
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText(`R = ${rNow.toFixed(1)} Ω`, rBx + rBw / 2, rBy + rBh / 2 + 0.5)

    // 滑片拖动热区（滑片本体 + 整条滑杆）
    const startSliderDrag = () => {
      S.current.rhDrag = { trackL: rodXA, trackW: rodXB - rodXA }
      S.current.rhLast = Date.now()
    }
    canvasRef.current._clickAreas.push({
      x: sxNow - 22 * fs, y: rhRodY - 14 * fs, w: 44 * fs, h: 56 * fs, onDrag: startSliderDrag,
    })
    canvasRef.current._clickAreas.push({
      x: rodXA - 14, y: rhRodY - 15 * fs, w: rodXB - rodXA + 28, h: 32 * fs, onDrag: startSliderDrag,
    })
    canvasRef.current._sliderRect = { x: sxNow, y: rhRodY }

    // 滑片移动提示（贴在滑片正上方）
    setFont(ctx, 14, 'bold'); ctx.fillStyle = '#8A9AA4'
    ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'
    ctx.fillText('↔', sxNow, rhRodY - 13 * fs)

    // ── 灵敏电流计实拍图 + 指针 + 读数 ──
    const mArt = ART.meter
    if (mArt && mArt.ok) ctx.drawImage(mArt.img, mSX, 0, mSW, mSH, meterLeft, meterTop, meterW, meterH)
    else { ctx.fillStyle = '#39424A'; ctx.fillRect(meterLeft, meterTop, meterW, meterH) }
    drawGalvoNeedle(ctx, meterLeft, meterTop, meterW, meterH, S.current.needle)

    const emfNow = S.current.emfNow || 0
    // 读数放表体右侧空白（偏移收进 6px，避免右端越过 stage 被知识卡裁掉）
    setFont(ctx, 12, 'bold')
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255,255,255,0.95)'
    ctx.strokeText(`ε ≈ ${emfNow.toFixed(2)} V`, meterLeft + meterW + 6, meterTop + meterH * 0.5)
    ctx.fillStyle = emfNow > 0.02 ? '#B3261E' : '#5A6872'
    ctx.fillText(`ε ≈ ${emfNow.toFixed(2)} V`, meterLeft + meterW + 6, meterTop + meterH * 0.5)

    // ── 线圈标号 A / B（压在筒身上，白色描边）──
    const badge = (txt, cx, cy) => {
      setFont(ctx, Math.round((txt === 'A' ? aW : bW) * 0.11), 'bold')
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(30,30,30,0.55)'
      ctx.strokeText(txt, cx, cy)
      ctx.fillStyle = '#fff'
      ctx.fillText(txt, cx, cy)
    }
    badge('A', aLeft - aW * 0.14, aTop + aH * 0.30)
    badge('B', cxB - bW * 0.30, bTop + bH * 0.60)

    // ── 原边电流 I（滑杆端 → A 左柱的横线上）──
    const ix = xBus1 - 48
    arrow(ctx, ix - 22, rhRodR[1], ix + 12, rhRodR[1], '#2A3138', 2, 8)
    setFont(ctx, 15, 'bold'); ctx.fillStyle = '#2A3138'
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle'
    ctx.fillText('I', xBus1 - 6, rhRodR[1] - 22)
    const iNow = S.current.iPrimary || 0
    setFont(ctx, 12, 'bold'); ctx.fillStyle = '#37474F'
    ctx.textAlign = 'right'; ctx.textBaseline = 'top'
    ctx.fillText(`I ≈ ${iNow.toFixed(2)} A`, xBus1 - 6, rhRodR[1] + 8)

    // ── ΔΦ 标注（B 筒身右侧，红箭头指向筒身）──
    const phiY = bTop + bH * 0.52
    setFont(ctx, 17, 'bold'); ctx.fillStyle = C.red
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
    ctx.fillText('ΔΦ', bLeft + bW * 1.04, phiY)
    arrow(ctx, bLeft + bW * 1.00, phiY, bLeft + bW * 0.86, phiY, C.red, 1.8, 8)

    // ── 底部物理逻辑 + 操作提示 ──
    setFont(ctx, 12.5); ctx.fillStyle = '#37474F'
    ctx.textAlign = 'center'; ctx.textBaseline = 'top'
    ctx.fillText('点开关通断 / 拖滑线变阻器滑片：原边电流 I 变化 → 大线圈 B 中磁通量 ΔΦ 变化 → B 中产生感应电动势，G 表指针偏转', x0 + w / 2, y0 + h - 54)
    ctx.fillText('电流变化越快（ΔI/Δt 越大）→ 指针偏幅越大；电流稳定（ΔI/Δt = 0）→ 指针归零', x0 + w / 2, y0 + h - 32)
  }

  /* 场景二·紧凑版（手机横屏/竖持）：空间只够两行 ——
   *  上排：符号化原边「电池 — 开关 — 变阻器」串成一条直线（保持可点开合、可拖滑片）
   *  下排：实拍件副边「大线圈 B（内套小线圈 A）→ 灵敏电流计 G」
   *  原边两条引线从左右两侧下来接 A 的两柱，不走线圈内部，避免与副边导线交叉 */
  function drawCaseMutualCompact(ctx, B) {
    const { x0, y0, w, h } = B
    const F = 0.86
    const art = ART.coil
    const coilImg = (l, t, ww, hh, flip) => {
      if (!(art && art.ok)) { ctx.fillStyle = '#D9CFC2'; ctx.fillRect(l, t, ww, hh); return }
      if (!flip) { ctx.drawImage(art.img, l, t, ww, hh); return }
      ctx.save(); ctx.translate(l, t + hh); ctx.scale(1, -1); ctx.drawImage(art.img, 0, 0, ww, hh); ctx.restore()
    }

    // ── 上排符号：电池 / 开关 / 变阻器（三件都排在 A 的正上方，引线才不用横穿整个场景）──
    const yLine = y0 + h * 0.115
    const cxBat = x0 + w * 0.09
    const cxSw = x0 + w * 0.22
    const rhW = Math.min(92, w * 0.22), rhH = rhW * 0.42
    const rhLeft = x0 + w * 0.34, rhMid = rhLeft + rhW / 2
    const swHalf = 15

    ctx.save()
    ctx.strokeStyle = '#2A3138'; ctx.lineWidth = 2; ctx.lineCap = 'round'
    // 电池符号：长线（+，右）短粗线（−，左）
    ctx.beginPath()
    ctx.moveTo(cxBat - 7, yLine - 9); ctx.lineTo(cxBat - 7, yLine + 9)
    ctx.moveTo(cxBat + 3, yLine - 5); ctx.lineTo(cxBat + 3, yLine + 5)
    ctx.stroke()
    // 变阻器符号：矩形 + 内部折线 + 上方滑片箭头
    ctx.strokeRect(rhLeft, yLine - rhH / 2, rhW, rhH)
    ctx.beginPath()
    for (let i = 0; i <= 5; i++) {
      const px = rhLeft + (rhW * i) / 5
      if (i === 0) ctx.moveTo(px, yLine - rhH / 2 + 2)
      else ctx.lineTo(px, yLine + rhH / 2 - 2)
    }
    ctx.stroke()
    ctx.restore()

    // ── 上排引线：电池− → 开关左；开关右 → 变阻器左端 ──
    wire(ctx, [[cxBat - 7, yLine], [cxSw - swHalf, yLine]], '#2A3138', 2.2)
    if (S.current.swClosed) {
      wire(ctx, [[cxSw - swHalf, yLine], [cxSw + swHalf, yLine]], '#2A3138', 2.2)
    } else {
      wire(ctx, [[cxSw - swHalf, yLine], [cxSw + swHalf, yLine - 9]], '#2A3138', 2.2)
    }
    wire(ctx, [[cxSw + swHalf, yLine], [rhLeft, yLine]], '#2A3138', 2.2)

    // 开关热区（点开合）
    canvasRef.current._swRect = { x: cxSw - swHalf - 6, y: yLine - 13, w: swHalf * 2 + 12, h: 26 }
    canvasRef.current._clickAreas.push({
      x: cxSw - swHalf - 6, y: yLine - 13, w: swHalf * 2 + 12, h: 26,
      onClick: () => {
        S.current.swClosed = !S.current.swClosed
        say(S.current.swClosed
          ? '开关闭合：原边电流从 0 起跳，B 中磁通量突变 → 指针猛摆一下'
          : '开关断开：原边电流归零，磁通量再次突变 → 指针反向摆一下')
      },
    })

    // ── 下排：大线圈 B（内套小线圈 A）──
    const devH = Math.min(Math.max(h * 0.46, 92), 150)
    const cxB = x0 + w * 0.40
    const bLeft = cxB - devH / 2
    const bTop = y0 + h * 0.40
    const bH = devH
    const holeCX = bLeft + devH * (127 / 256)
    const holeCY = bTop + bH * (17.5 / 256)
    const holeRX = devH * (41 / 256)
    const holeRY = bH * (8.5 / 256)
    const rimArc = []
    for (let i = 0; i <= 32; i++) {
      const a = Math.PI - (Math.PI * i) / 32
      rimArc.push([holeCX + holeRX * Math.cos(a), holeCY + holeRY * Math.sin(a)])
    }

    // 小线圈 A：同款素材 0.46 倍、上下翻转，柱朝上
    const aH = devH * 0.46, aLeft = cxB - aH / 2, aTop = bTop - devH * 0.055
    const aLeadL = [aLeft + aH * 0.3125, aTop + aH * 0.117]
    const aLeadR = [aLeft + aH * 0.6641, aTop + aH * 0.0938]

    // 副边：B 两柱 → 下行 → G 两柱
    const meterH = devH * 0.92
    const meterW = meterH * 116 / 196
    const meterLeft = x0 + w * 0.80 - meterW / 2
    const meterTop = bTop + devH * 0.10
    const bNeg = [bLeft + devH * (80 / 256), bTop + bH * (226 / 256)]
    const bPos = [bLeft + devH * (170 / 256), bTop + bH * (232 / 256)]
    const gNeg = [meterLeft + meterW * (18 / 116), meterTop + meterH * (168 / 196)]
    const gPos = [meterLeft + meterW * (84 / 116), meterTop + meterH * (168 / 196)]
    const bus1 = y0 + h * 0.90, bus2 = y0 + h * 0.90 + 13
    wire(ctx, [bNeg, [bNeg[0], bus1], [gNeg[0], bus1], gNeg], '#2A3138', 2.2)
    wire(ctx, [bPos, [bPos[0], bus2], [gPos[0], bus2], gPos], '#B03A2E', 2.2)

    // 大线圈 B → 孔腔压暗 → A（按筒口前缘裁剪）→ 孔口金属边
    coilImg(bLeft, bTop, devH, bH)
    ctx.save()
    ctx.beginPath(); ctx.ellipse(holeCX, holeCY, holeRX, holeRY * 1.02, 0, 0, Math.PI * 2)
    const gBore = ctx.createLinearGradient(0, holeCY - holeRY, 0, holeCY + holeRY)
    gBore.addColorStop(0, 'rgba(20,26,32,0.88)')
    gBore.addColorStop(0.6, 'rgba(28,34,40,0.74)')
    gBore.addColorStop(1, 'rgba(56,62,68,0.5)')
    ctx.fillStyle = gBore; ctx.fill(); ctx.restore()

    const yNear = (px) => {
      const dx = Math.min(1, Math.abs(px - holeCX) / holeRX)
      return holeCY + holeRY * Math.sqrt(Math.max(0, 1 - dx * dx))
    }
    ctx.save()
    ctx.beginPath()
    ctx.moveTo(aLeft - 2, aTop - 40)
    ctx.lineTo(aLeft - 2, yNear(aLeft - 2))
    for (let i = 1; i <= 24; i++) {
      const px = aLeft - 2 + ((aH + 4) * i) / 24
      ctx.lineTo(px, yNear(px))
    }
    ctx.lineTo(aLeft + aH + 2, yNear(aLeft + aH + 2))
    ctx.lineTo(aLeft + aH + 2, aTop - 40)
    ctx.closePath(); ctx.clip()
    coilImg(aLeft, aTop, aH, aH, true)
    ctx.restore()

    ctx.save()
    ctx.beginPath()
    ctx.moveTo(rimArc[0][0], rimArc[0][1])
    for (const [px, py] of rimArc) ctx.lineTo(px, py)
    ctx.strokeStyle = 'rgba(18,24,30,0.42)'; ctx.lineWidth = 2.2; ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(rimArc[0][0], rimArc[0][1] + 1.6)
    for (const [px, py] of rimArc) ctx.lineTo(px, py + 1.6)
    ctx.strokeStyle = 'rgba(214,220,226,0.55)'; ctx.lineWidth = 1.6; ctx.stroke()
    ctx.restore()

    // ── 原边两条引线：左＝电池− 绕左边缘上来横到 A 左柱；右＝变阻器下端直接下到 A 右柱
    //    （都不沿 A 顶盖高度横穿、也不从最右边绕回来，避免线穿过线圈或横切整个场景）──
    const yLead = aTop - 12
    wire(ctx, [[cxBat - 7, yLine], [x0 + 3, yLine], [x0 + 3, yLead], [aLeadL[0], yLead], aLeadL], '#2A3138', 2.2)
    wire(ctx, [[rhLeft + rhW, yLine], [rhLeft + rhW, aLeadR[1] - 14], [aLeadR[0], aLeadR[1] - 14], aLeadR], '#2A3138', 2.2)

    // ── 变阻器滑片（在符号矩形内平移）──
    const ratio = S.current.rhRatio
    const slotL = rhLeft + 6, slotR = rhLeft + rhW - 6
    const sxNow = slotL + ratio * (slotR - slotL)
    ctx.save()
    ctx.strokeStyle = '#2563EB'; ctx.lineWidth = 2.2
    ctx.beginPath(); ctx.moveTo(sxNow, yLine - rhH / 2 - 7); ctx.lineTo(sxNow, yLine + rhH / 2 + 1); ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(sxNow, yLine - rhH / 2 - 7); ctx.lineTo(sxNow - 4, yLine - rhH / 2 - 13); ctx.lineTo(sxNow + 4, yLine - rhH / 2 - 13)
    ctx.closePath(); ctx.fillStyle = '#2563EB'; ctx.fill()
    ctx.restore()
    canvasRef.current._sliderRect = { x: sxNow, y: yLine }
    canvasRef.current._clickAreas.push({
      x: sxNow - 16, y: yLine - rhH / 2 - 16, w: 32, h: rhH + 24,
      onDrag: () => { S.current.rhDrag = { trackL: slotL, trackW: slotR - slotL }; S.current.rhLast = Date.now() },
    })
    canvasRef.current._clickAreas.push({
      x: slotL - 10, y: yLine - rhH / 2 - 14, w: slotR - slotL + 20, h: rhH + 22,
      onDrag: () => { S.current.rhDrag = { trackL: slotL, trackW: slotR - slotL }; S.current.rhLast = Date.now() },
    })

    // ── 器件标注（符号条下方一行小字）──
    setFont(ctx, 9.5 * F, 'bold'); ctx.textAlign = 'center'; ctx.textBaseline = 'top'
    ctx.fillStyle = '#6B7A83'
    ctx.fillText('电池组 3 V', cxBat, yLine + 12)
    ctx.fillStyle = S.current.swClosed ? '#6B7A83' : '#B3261E'
    ctx.fillText(S.current.swClosed ? '开关（合）' : '开关（断）', cxSw, yLine + 12)
    ctx.fillStyle = '#6B7A83'
    const rNow = 2 + ratio * 20
    ctx.fillText(`变阻器 ${rNow.toFixed(1)} Ω`, rhMid, yLine + rhH / 2 + 12)

    // ── 电流计 + 指针 + 读数 ──
    const mArt = ART.meter
    if (mArt && mArt.ok) ctx.drawImage(mArt.img, 12, 0, 116, 196, meterLeft, meterTop, meterW, meterH)
    else { ctx.fillStyle = '#39424A'; ctx.fillRect(meterLeft, meterTop, meterW, meterH) }
    drawGalvoNeedle(ctx, meterLeft, meterTop, meterW, meterH, S.current.needle)
    const emfNow = S.current.emfNow || 0
    setFont(ctx, 11 * F, 'bold'); ctx.fillStyle = emfNow > 0.02 ? '#B3261E' : '#7A8790'
    ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'
    ctx.fillText(`ε ≈ ${emfNow.toFixed(2)} V`, meterLeft + meterW / 2, meterTop - 4)

    // ── 线圈标号 A / B ──
    const badge = (txt, cx, cy, size) => {
      setFont(ctx, size, 'bold')
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(30,30,30,0.55)'; ctx.strokeText(txt, cx, cy)
      ctx.fillStyle = '#fff'; ctx.fillText(txt, cx, cy)
    }
    badge('A', aLeft - aH * 0.16, aTop + aH * 0.42, 12)
    badge('B', bLeft + devH * 0.12, bTop + bH * 0.55, 13)

    // ── ΔΦ 标在 B 与 G 之间 ──
    const phiY = bTop + bH * 0.42
    setFont(ctx, 13 * F, 'bold'); ctx.fillStyle = C.red
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText('ΔΦ', bLeft + devH + 26, phiY)
    arrow(ctx, bLeft + devH + 12, phiY, bLeft + devH + 1, phiY, C.red, 1.6, 7)
  }

  /* 场景三：向纸内磁场 ✕ + 两根裸导轨 + 左端灵敏电流计 G + 可拖动金属棒（E = BLv） */
  function drawCaseRod(ctx, B, o = {}) {
    const { x0, y0, w, h } = B
    const cpt = !!o.compact
    const F = cpt ? 0.82 : 1

    // ── 关键几何先算：磁场区 / 导轨 / 表头 ──
    const fx0 = x0 + w * 0.012, fx1 = x0 + w * 0.958
    const fy0 = y0 + h * 0.098, fy1 = y0 + h * 0.900

    const rt = Math.max(8, h * 0.014)
    const railTopY = y0 + h * 0.250
    const railBotY = y0 + h * 0.752
    const xRailL = x0 + w * 0.235
    const xRailR = x0 + w * 0.908

    // 表头：素材 128×256 中表壳实际内容框 x12..120 y58..178，按内容框裁切才是真实比例
    const MBOX = { x: 12, y: 58, w: 108, h: 120, pvx: 61, pvy: 130, len: 0.32 }
    const meterH = Math.min(h * 0.24, 176)
    const meterW = meterH * MBOX.w / MBOX.h
    // 整只表头都落在磁场背景内：左边界从磁场区左边距推出来，不贴画布边缘
    const meterLeft = fx0 + w * 0.032
    const mCx = meterLeft + meterW / 2
    // 表头插在左侧回路里：上下各留出引线空间，顶边接上导轨引线、底边接下导轨引线
    const mSlotTop = railTopY + h * 0.022, mSlotBot = railBotY - h * 0.022
    const meterTop = (mSlotTop + mSlotBot) / 2 - meterH / 2

    // ── 磁场区：垂直纸面向里（✕ 阵列）──
    ctx.save()
    ctx.beginPath(); ctx.roundRect(fx0, fy0, fx1 - fx0, fy1 - fy0, 10)
    ctx.fillStyle = 'rgba(223,240,247,0.60)'; ctx.fill()
    ctx.restore()

    const cols = 8, rows = 4
    const cw = (fx1 - fx0) / cols, ch = (fy1 - fy0) / rows
    const arm = Math.max(8, Math.min(13, Math.min(cw, ch) * 0.085))
    ctx.save()
    ctx.strokeStyle = 'rgba(42,108,150,0.55)'; ctx.lineWidth = 1.9; ctx.lineCap = 'round'
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cx = fx0 + cw * (c + 0.5), cy = fy0 + ch * (r + 0.5)
        // 只避让表头本体所在的那几格，表头上下左右仍保留磁场记号
        if (cx > meterLeft - 12 && cx < meterLeft + meterW + 12
          && cy > meterTop - 12 && cy < meterTop + meterH + 12) continue
        ctx.beginPath()
        ctx.moveTo(cx - arm, cy - arm); ctx.lineTo(cx + arm, cy + arm)
        ctx.moveTo(cx + arm, cy - arm); ctx.lineTo(cx - arm, cy + arm)
        ctx.stroke()
      }
    }
    ctx.restore()

    // ── 两根裸导轨（金属条，横向平放）──
    const drawRail = (yy) => {
      ctx.beginPath(); ctx.roundRect(xRailL, yy + 3, xRailR - xRailL, rt, rt / 2)
      ctx.fillStyle = 'rgba(24,40,50,0.13)'; ctx.fill()
      const g = ctx.createLinearGradient(0, yy, 0, yy + rt)
      g.addColorStop(0, '#F7FBFC'); g.addColorStop(0.20, '#D2E0E7')
      g.addColorStop(0.56, '#9DB0BB'); g.addColorStop(1, '#6F838F')
      ctx.beginPath(); ctx.roundRect(xRailL, yy, xRailR - xRailL, rt, rt / 2)
      ctx.fillStyle = g; ctx.fill()
      ctx.strokeStyle = 'rgba(40,56,66,0.62)'; ctx.lineWidth = 1.1; ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(xRailL + rt / 2, yy + rt * 0.30); ctx.lineTo(xRailR - rt / 2, yy + rt * 0.30)
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.5; ctx.stroke()
    }
    drawRail(railTopY)
    drawRail(railBotY)

    // 有效长度 L 的标注（导轨间距）
    const lx = xRailR + 34
    ctx.save()
    ctx.strokeStyle = '#2A6C96'; ctx.lineWidth = 1.6; ctx.lineCap = 'round'
    ctx.beginPath(); ctx.moveTo(lx, railTopY + rt); ctx.lineTo(lx, railBotY); ctx.stroke()
    arrow(ctx, lx, railTopY + rt + 12, lx, railTopY + rt, '#2A6C96', 1.6, 7)
    arrow(ctx, lx, railBotY - 12, lx, railBotY, '#2A6C96', 1.6, 7)
    ctx.restore()
    setFont(ctx, 14 * F, 'bold'); ctx.fillStyle = '#2A6C96'
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
    ctx.fillText('L', lx + 9, (railTopY + railBotY) / 2 + rt / 2)

    // ── 灵敏电流计（实拍图，插在左侧回路里；几何在函数开头已算好）──
    canvasRef.current._meterBox = { x: meterLeft, y: meterTop, w: meterW, h: meterH }

    // 引线（画在表壳之前，进城处被表壳盖住，视觉上就是“接入”回路）
    wire(ctx, [[xRailL, railTopY], [mCx, railTopY], [mCx, meterTop + 2]], '#2A3138', 2.4)
    wire(ctx, [[mCx, meterTop + meterH - 2], [mCx, railBotY], [xRailL, railBotY]], '#2A3138', 2.4)

    // ── 金属棒（可拖动，铜棒柱面高光）──
    const rodW = Math.max(13, w * 0.023)
    const rodExt = h * 0.052
    const rodTop = railTopY - rodExt, rodBot = railBotY + rodExt
    const rodMin = xRailL + w * 0.035
    const rodMax = xRailR - w * 0.055
    const rx = rodMin + S.current.rodX * (rodMax - rodMin)

    ctx.save()
    ctx.shadowColor = 'rgba(30,20,10,0.20)'; ctx.shadowBlur = 7; ctx.shadowOffsetX = 3; ctx.shadowOffsetY = 2
    const gr = ctx.createLinearGradient(rx - rodW / 2, 0, rx + rodW / 2, 0)
    gr.addColorStop(0, '#6B3D1B'); gr.addColorStop(0.2, '#AE7440'); gr.addColorStop(0.42, '#E9BC84')
    gr.addColorStop(0.56, '#C98A4A'); gr.addColorStop(1, '#5E3417')
    ctx.beginPath(); ctx.roundRect(rx - rodW / 2, rodTop, rodW, rodBot - rodTop, rodW / 2)
    ctx.fillStyle = gr; ctx.fill()
    ctx.restore()
    ctx.beginPath(); ctx.roundRect(rx - rodW / 2, rodTop, rodW, rodBot - rodTop, rodW / 2)
    ctx.strokeStyle = 'rgba(58,32,12,0.55)'; ctx.lineWidth = 1; ctx.stroke()
    // 柱面高光 + 两端端面
    ctx.beginPath()
    ctx.moveTo(rx - rodW * 0.20, rodTop + rodW * 0.5); ctx.lineTo(rx - rodW * 0.20, rodBot - rodW * 0.5)
    ctx.strokeStyle = 'rgba(255,255,255,0.42)'; ctx.lineWidth = rodW * 0.18; ctx.lineCap = 'round'; ctx.stroke()
    ctx.save()
    ctx.beginPath(); ctx.ellipse(rx, rodBot - rodW * 0.46, rodW * 0.40, rodW * 0.20, 0, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(60,34,12,0.35)'; ctx.fill()
    ctx.beginPath(); ctx.ellipse(rx, rodTop + rodW * 0.46, rodW * 0.40, rodW * 0.20, 0, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(255,232,196,0.35)'; ctx.fill()
    ctx.restore()

    // 拖动提示
    setFont(ctx, 15 * F, 'bold'); ctx.fillStyle = '#8A9AA4'
    ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'
    ctx.fillText('↔', rx, rodTop - 6)

    // 拖动热区（整根棒 + 上下各留余量）
    canvasRef.current._rodRect = { x: rx, y: (rodTop + rodBot) / 2, w: rodW, h: rodBot - rodTop }
    canvasRef.current._clickAreas.push({
      x: rx - rodW * 1.5, y: rodTop - 8, w: rodW * 3.0, h: rodBot - rodTop + 16,
      onDrag: (mx) => {
        S.current.rodDrag = { x0: mx, rod0: S.current.rodX, trackW: rodMax - rodMin }
        S.current.rodLast = Date.now()
      },
    })

    // ── 电流方向箭头（棒向右 → 回路逆时针：上边向左、下边向右；棒向左则相反）──
    const vNow = S.current.rodVel || 0
    const axA = mCx + 16, axB = xRailL - 16
    if (Math.abs(vNow) > 0.02) {
      if (vNow > 0) {
        arrow(ctx, axB, railTopY - 9, axA, railTopY - 9, '#B3261E', 2, 9)
        arrow(ctx, axA, railBotY + 9, axB, railBotY + 9, '#B3261E', 2, 9)
      } else {
        arrow(ctx, axA, railTopY - 9, axB, railTopY - 9, '#B3261E', 2, 9)
        arrow(ctx, axB, railBotY + 9, axA, railBotY + 9, '#B3261E', 2, 9)
      }
      // 棒上的电流方向（与上下边构成闭合回路）
      const ry1 = rodTop + (rodBot - rodTop) * 0.30, ry2 = rodTop + (rodBot - rodTop) * 0.70
      if (vNow > 0) arrow(ctx, rx + rodW * 0.9, ry2, rx + rodW * 0.9, ry1, '#B3261E', 2, 8)
      else arrow(ctx, rx + rodW * 0.9, ry1, rx + rodW * 0.9, ry2, '#B3261E', 2, 8)
      // 感应电流标号
      const ixMid = (axA + axB) / 2
      setFont(ctx, 14 * F, 'bold'); ctx.fillStyle = '#B3261E'
      ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'
      ctx.fillText('I', ixMid, railTopY - 22)
      ctx.textBaseline = 'top'
      ctx.fillText('I', ixMid, railBotY + 22)
    }

    // ── 表头实拍图 + 指针 + 读数 ──
    const mArt = ART.meter
    if (mArt && mArt.ok) ctx.drawImage(mArt.img, MBOX.x, MBOX.y, MBOX.w, MBOX.h, meterLeft, meterTop, meterW, meterH)
    else { ctx.fillStyle = '#39424A'; ctx.fillRect(meterLeft, meterTop, meterW, meterH) }
    drawGalvoNeedle(ctx, meterLeft, meterTop, meterW, meterH, S.current.needle, MBOX)

    const emfNow = S.current.emfNow || 0
    const iRod = S.current.iRod || 0
    if (cpt) {
      // 紧凑版两行读数挪到表体正下方，加白描边压在 ✕ 记号上也读得清
      setFont(ctx, 13 * F, 'bold')
      ctx.textAlign = 'center'; ctx.textBaseline = 'top'
      ctx.lineWidth = 3.2; ctx.strokeStyle = 'rgba(255,255,255,0.92)'
      const emfTxt = `ε ≈ ${emfNow.toFixed(2)} V`
      const iTxt = `I ≈ ${iRod.toFixed(2)} A`
      ctx.strokeText(emfTxt, mCx, meterTop + meterH + 6)
      ctx.strokeText(iTxt, mCx, meterTop + meterH + 6 + 15 * F)
      ctx.fillStyle = emfNow > 0.02 ? '#B3261E' : '#7A8790'
      ctx.fillText(emfTxt, mCx, meterTop + meterH + 6)
      ctx.fillStyle = iRod > 0.01 ? '#B3261E' : '#7A8790'
      ctx.fillText(iTxt, mCx, meterTop + meterH + 6 + 15 * F)
    } else {
      setFont(ctx, 13, 'bold'); ctx.fillStyle = emfNow > 0.02 ? '#B3261E' : '#7A8790'
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
      ctx.fillText(`ε ≈ ${emfNow.toFixed(2)} V`, meterLeft + meterW + 12, meterTop + meterH * 0.30)
      ctx.fillStyle = iRod > 0.01 ? '#B3261E' : '#7A8790'
      ctx.fillText(`I ≈ ${iRod.toFixed(2)} A`, meterLeft + meterW + 12, meterTop + meterH * 0.30 + 22)
    }

    // ── 标注（白描边，压在磁场记号上仍清晰）──
    const haloText = (txt, tx, ty, color = '#5C6B75', size = 12.5, weight = '', align = 'center', base = 'top') => {
      setFont(ctx, size, weight)
      ctx.textAlign = align; ctx.textBaseline = base
      ctx.lineWidth = 3.4; ctx.strokeStyle = 'rgba(255,255,255,0.92)'
      ctx.strokeText(txt, tx, ty)
      ctx.fillStyle = color
      ctx.fillText(txt, tx, ty)
    }
    if (cpt) {
      // 紧凑版：表头标签挪到表壳上方，避免贴画布底边被裁；「裸金属导轨」省略（会与磁场口径压字）
      haloText('灵敏电流计 G', mCx, meterTop - 10, '#5C6B75', 12.5 * F, '', 'center', 'bottom')
      haloText('金属棒', rx + rodW * 1.6, (rodTop + rodBot) / 2, '#5C6B75', 12.5 * F, '', 'left', 'middle')
    } else {
      haloText('灵敏电流计 G', mCx, meterTop + meterH * 0.985 + 8)
      haloText('金属棒', rx, rodBot + 8)
      haloText('裸金属导轨', xRailL + w * 0.045, railTopY - 24, '#5C6B75', 12.5)
    }
    // 磁场口径
    setFont(ctx, 13 * F, 'bold'); ctx.fillStyle = '#2A6C96'
    ctx.textAlign = 'left'; ctx.textBaseline = 'top'
    ctx.fillText('磁场 B：垂直纸面向里 ⊗', fx0 + 18, fy0 + 14)
    // 速度读数
    const vAbs = Math.abs(vNow) * 0.9
    setFont(ctx, 12.5 * F, 'bold'); ctx.fillStyle = vAbs > 0.05 ? '#B3261E' : '#7A8790'
    if (cpt) {
      // 紧凑版：贴在棒左侧中下段，避开顶部导轨
      ctx.textAlign = 'right'; ctx.textBaseline = 'middle'
      ctx.lineWidth = 3.2; ctx.strokeStyle = 'rgba(255,255,255,0.92)'
      const vTxt = `v ≈ ${vAbs.toFixed(2)} m/s`
      ctx.strokeText(vTxt, rx - rodW * 0.9, rodBot - 24)
      ctx.fillText(vTxt, rx - rodW * 0.9, rodBot - 24)
    } else {
      ctx.textAlign = 'center'; ctx.textBaseline = 'top'
      ctx.fillText(`v ≈ ${vAbs.toFixed(2)} m/s`, rx, rodTop - 26)
    }

    // ── 底部物理逻辑 + 操作提示（紧凑版式省略）──
    if (!cpt) {
      setFont(ctx, 12.5); ctx.fillStyle = '#37474F'
      ctx.textAlign = 'center'; ctx.textBaseline = 'top'
      ctx.fillText('左右拖动金属棒：棒切割磁感线 → 回路面积变化，产生感应电动势 ε = BLv，G 表指针偏转', x0 + w / 2, y0 + h - 54)
      ctx.fillText('拖得越快（v 越大）→ ε、I 越大；棒停下（v = 0）→ 指针归零；反方向移动 → 电流方向相反', x0 + w / 2, y0 + h - 32)
    }
  }

  function drawBoardCard(ctx, A) {
    if (!A.panel) return
    const out = drawKnowledgeCard(ctx, A.panel, BOARD_SECTIONS, {
      title: '📖 法拉第定律知识',
      scroll: S.current.cardScroll,
      touch: !!A.compact,   // 手机端用「上下滑动看」的提示口径
    })
    canvasRef.current._cardBox = out
      ? { x: A.panel.x, y: A.panel.y + 2, w: A.panel.w, h: out.cardH, maxScroll: out.maxScroll, scroll: out.scroll }
      : null
  }

  function drawBoard(ctx, A) {
    ctx.beginPath(); ctx.roundRect(A.stage.x, A.stage.y, A.stage.w, A.stage.h, 10)
    ctx.fillStyle = C.card; ctx.fill(); ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.stroke()
    const B = { x0: A.stage.x + (A.compact ? 8 : 16), y0: A.stage.y + (A.compact ? 6 : 16), w: A.stage.w - (A.compact ? 16 : 32), h: A.stage.h - (A.compact ? 12 : 32) }
    const cpt = !!A.compact
    if (S.current.step === 0) drawCaseMag(ctx, B, { compact: cpt })
    else if (S.current.step === 1) drawCaseMutual(ctx, B, { compact: cpt })
    else drawCaseRod(ctx, B, { compact: cpt })
    drawBoardCard(ctx, A)
  }

  // ── 主渲染（仅 Tab1 板书需要 Canvas）──────────────────────
  function render(R2) {
    const ctx = R2.ctx, W = R2.W, H = R2.H
    const s = S.current
    if (!canvasRef.current || !W || !H) return
    ctx.clearRect(0, 0, W, H)
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H)
    canvasRef.current._clickAreas = []
    const A = layout(W, H)
    if (s.tab === 1) {
      if (s.step === 0) stepMagPhysics()
      else if (s.step === 1) stepMutualPhysics()
      else stepRodPhysics()
      drawBoard(ctx, A)
    }
    canvasRef.current._sceneState = { tab: s.tab, step: s.step }
    if (s.toast && Date.now() < s.toast.until) {
      setFont(ctx, 10.5, 'bold')
      const tw = ctx.measureText(s.toast.text).width + 28
      const x = (W - tw) / 2, y = A.stage.y + 10
      ctx.beginPath(); ctx.roundRect(x, y, tw, 24, 12)
      ctx.fillStyle = 'rgba(24,40,48,0.92)'; ctx.fill()
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(s.toast.text, x + tw / 2, y + 12)
    }
  }

  const renderRef = useRef(null)
  renderRef.current = render
  const rerender = () => forceUpdate((n) => n + 1)

  // 调试：把场景实例挂到 window，供探针直接调用
  useEffect(() => {
    window.__faradayScene = {
      getState: () => ({
        tab: S.current.tab,
        step: S.current.step,
        needle: +S.current.needle.toFixed(3),
        emf: +S.current.emfNow.toFixed(3),
        depth: +S.current.magDepth.toFixed(3),
        rhRatio: +S.current.rhRatio.toFixed(3),
        iPrimary: +S.current.iPrimary.toFixed(3),
        swClosed: !!S.current.swClosed,
        rodX: +S.current.rodX.toFixed(3),
        rodVel: +S.current.rodVel.toFixed(3),
        iRod: +S.current.iRod.toFixed(3),
        rodRect: canvasRef.current && canvasRef.current._rodRect
          ? (() => {
            const r = canvasRef.current._rodRect
            const b = canvasRef.current.getBoundingClientRect()
            return { x: b.left + r.x, y: b.top + r.y + r.h / 2, w: r.w, h: r.h }
          })()
          : null,
        swRect: canvasRef.current && canvasRef.current._swRect
          ? (() => {
            const r = canvasRef.current._swRect
            const b = canvasRef.current.getBoundingClientRect()
            return { x: b.left + r.x + r.w / 2, y: b.top + r.y + r.h / 2 }
          })()
          : null,
        sliderRect: canvasRef.current && canvasRef.current._sliderRect
          ? (() => {
            const r = canvasRef.current._sliderRect
            const b = canvasRef.current.getBoundingClientRect()
            return { x: b.left + r.x, y: b.top + r.y }
          })()
          : null,
        magRect: canvasRef.current && canvasRef.current._magRect
          ? (() => { const r = canvasRef.current._magRect; const b = canvasRef.current.getBoundingClientRect(); return { x: b.left + r.x + r.w / 2, y: b.top + r.y + r.h / 2, w: r.w, h: r.h } })()
          : null,
      }),
      setTab: (t) => { S.current.step = 0; setTabState(t); S.current.tab = t; rerender(); const cvs = canvasRef.current; if (cvs && cvs._R) renderRef.current(cvs._R) },
    }
    return () => { delete window.__faradayScene }
  }, [])

  useEffect(() => {
    const cvs = canvasRef.current
    if (!cvs) return
    ensureArt(() => rerender())
    const R2 = { canvas: cvs, ctx: cvs.getContext('2d'), W: 0, H: 0 }
    const resize = () => {
      cvs.width = cvs.clientWidth * devicePixelRatio
      cvs.height = cvs.clientHeight * devicePixelRatio
      R2.ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0)
      R2.W = cvs.clientWidth; R2.H = cvs.clientHeight
    }
    resize(); cvs._R = R2
    renderRef.current(R2)
    let raf = 0
    const loop = () => {
      renderRef.current(R2)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    const ro = new ResizeObserver(() => { resize(); renderRef.current(R2) })
    ro.observe(cvs)
    return () => { cancelAnimationFrame(raf); ro.disconnect() }
  })

  const hitArea = (a, x, y) => x >= a.x && x <= a.x + a.w && y >= a.y && y <= a.y + a.h

  function handleDown(e) {
    // 触摸事件没有 button 字段（undefined），不能拿 !==0 把手机端挡在门外
    if (e.button != null && e.button !== 0) return
    const { x, y } = eventToCanvas(canvasRef.current, e)
    const box = canvasRef.current._cardBox
    if (box && box.maxScroll > 0 && x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h) {
      S.current.cardDrag = { y0: y, s0: S.current.cardScroll }
      return
    }
    for (const a of canvasRef.current._clickAreas || []) {
      if (!hitArea(a, x, y)) continue
      if (a.onDrag) { a.onDrag(x, y); return }
      if (a.onClick) { a.onClick(x, y); return }
    }
  }

  function handleMove(e) {
    const { x, y } = eventToCanvas(canvasRef.current, e)
    const rdr = S.current.rodDrag
    if (rdr) {
      const s = S.current
      const nr = Math.max(0, Math.min(1, rdr.rod0 + (x - rdr.x0) / Math.max(60, rdr.trackW)))
      const now = Date.now()
      const dt = Math.max(8, now - s.rodLast) / 1000
      s.rodVel = Math.max(-3.5, Math.min(3.5, (nr - s.rodX) / dt))
      s.rodX = nr
      s.rodLast = now
      return
    }
    const rd = S.current.rhDrag
    if (rd) {
      const s = S.current
      const nr = Math.max(0, Math.min(1, (x - rd.trackL) / Math.max(40, rd.trackW)))
      const now = Date.now()
      const dt = Math.max(8, now - s.rhLast) / 1000
      s.rhVel = Math.max(-4, Math.min(4, (nr - s.rhRatio) / dt))
      s.rhRatio = nr
      s.rhLast = now
      return
    }
    const md = S.current.magDrag
    if (md) {
      const s = S.current
      const nd = Math.max(-0.75, Math.min(1.85, md.depth0 + (y - md.y0) / Math.max(40, s.magTravel)))
      const now = Date.now()
      const dt = Math.max(8, now - s.magLast) / 1000
      s.magVel = Math.max(-6, Math.min(6, (nd - s.magDepth) / dt))
      s.magDepth = nd
      s.magLast = now
      return
    }
    const d = S.current.cardDrag
    if (!d) return
    const box = canvasRef.current._cardBox
    S.current.cardScroll = Math.max(0, Math.min(box?.maxScroll || 0, d.s0 - (y - d.y0)))
    rerender()
  }

  function handleUp() {
    S.current.cardDrag = null
    S.current.magDrag = null
    S.current.rhDrag = null
    S.current.rodDrag = null
  }

  function handleWheel(e) {
    const box = canvasRef.current?._cardBox
    if (!box || !box.maxScroll) return
    const { x, y } = eventToCanvas(canvasRef.current, e)
    if (x < box.x || x > box.x + box.w || y < box.y || y > box.y + box.h) return
    S.current.cardScroll = Math.max(0, Math.min(box.maxScroll, S.current.cardScroll + e.deltaY))
    rerender()
  }

  const purposeText = S.current.tab === 1
    ? '探究感应电动势大小：理解 ε 由磁通量变化率决定，掌握法拉第定律 ε = N·ΔΦ/Δt。'
    : '在官方感应线圈装置中：拖动条形磁铁靠近/远离线圈，切换灯泡/电压表指示器，调节匝数、线圈面积与磁场强度，观察感应电流与电动势。'

  const desc = S.current.tab === 1
    ? '感应电动势正比于磁通量变化率：ε = N·ΔΦ/Δt = N·A·ΔB/Δt；切割磁感线特例 E = BLv；Φ 不变时 ε=0。'
    : '按住磁铁左右拖动：越靠近、匝数越多、面积越大、磁场越强，灯泡越亮、表针偏幅越大；松手停留电流归零。装置内嵌自 PhET 官方模拟。'

  return (
    <SceneShell
      title="法拉第电磁感应定律"
      tab={S.current.tab}
      onTabChange={(t) => {
        S.current.step = 0
        setTabState(t)
        S.current.tab = t
        rerender()
        const cvs = canvasRef.current
        if (cvs && cvs._R) renderRef.current(cvs._R)
      }}
      tab1Label="🔬 实验演示"
      tab2Label="🔧 设备操作"
      onReset={reset}
      purpose={purposeText}
      desc={desc}
      toolbarExtra={(
        S.current.tab === 1 && (
          <>
            {THREE_CASES.map((cs, i) => (
              <button
                key={cs.kind}
                type="button"
                onClick={() => { S.current.step = i; rerender() }}
                style={chipStyle(S.current.step === i, cs.color)}
              >
                {`${i + 1}·${cs.title}`}
              </button>
            ))}
          </>
        )
      )}
      conclusionOpen={conclusionOpen}
      onConclusionToggle={() => setConclusionOpen((o) => !o)}
      conclusion={{
        phenomenon: '拖动磁铁越快、匝数越多、线圈面积越大、磁场越强，灯泡越亮、表针偏幅越大；停在线圈中指针归零。',
        formula: 'ε = N·ΔΦ/Δt = N·A·ΔB/Δt；ε 与 N、A、ΔB/Δt 成正比，与 Φ 静态大小无关。',
        summary: '法拉第定律：感应电动势等于匝数乘以磁通量的变化率——看变得快慢，不看磁通多大。',
      }}
    >
      {S.current.tab === 1 ? (
        <>
          {/* 手机端「⤢ 全览」与「查看结论」按钮重叠、点它还会把画布缩到 0.7×，窄屏隐藏 */}
          <style>{'.mz-fit{display:none!important}'}</style>
          <canvas
            ref={canvasRef}
            style={{ width: '100%', height: '100%', display: 'block', touchAction: 'none' }}
            onMouseDown={handleDown}
            onMouseMove={handleMove}
            onMouseUp={handleUp}
            onMouseLeave={handleUp}
            onWheel={handleWheel}
            /* 手机端：同一套命中/拖动逻辑，吃原生 touch（eventToCanvas 内部会取 touches[0]） */
            onTouchStart={(e) => { e.preventDefault(); handleDown(e) }}
            onTouchMove={(e) => { e.preventDefault(); handleMove(e) }}
            onTouchEnd={handleUp}
            onTouchCancel={handleUp}
          />
        </>
      ) : (
        <iframe
          title="PhET 法拉第电磁感应：感应线圈"
          src={PHET_SIM_URL}
          style={{ width: '100%', height: '100%', border: '0', display: 'block', background: '#000' }}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; microphone; web-share"
        />
      )}
    </SceneShell>
  )
}



