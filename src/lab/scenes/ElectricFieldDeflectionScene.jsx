import React, { useRef, useEffect, useState } from 'react'
import SceneShell from '../ui/SceneShell'
import RichText from '../ui/RichText'
import { useStageLayout } from '../utils/stageLayout'
import {
  DF, deflect, sensitivity, hitLimit, scanFreq, scanPeriod,
  scopeSpot, scopeWave, v0Of, fmtSpeed, fmtV, fmtMm,
} from './electricFieldDeflectionModel.js'
import {
  DFC, SLOT, T2_KEYS, drawBenchT2,
  tubeGeom, drawTubeProfile, drawScreenFace, drawMiniWave, drawSpotGlow,
  tubeSolid, drawTubeReal, hvSolid, drawHv, dsrcSolid, drawDsrc, meterSolid, drawMeter,
  swSolid, drawSwitch, wirePath,
  rr, txt, MONO, EFC, efLayout, efStage, efGeom,
  drawSpace, drawCard, drawBanner, drawHead, drawJunction, drawGhost, hexA,
} from './electricFieldDeflectionRig.js'
import {
  OSC_INIT, ATTEN_LABELS, SCAN_LABELS, oscModel, oscPreset, oscGuideStep,
  setKnobRatio, drawOscView, drawPrincView,
} from './electricFieldDeflectionViews.js'

/**
 * ElectricFieldDeflectionScene — 带电粒子在电场中的偏转（电学第 19 项 / 高中电磁学第 6 项）
 *
 *   两个 Tab。Tab1 里按用户要求把**老版三栏原样收成三个子项**（子项条在演示区上方，左右仍是「演示区 + 文字区」两栏）：
 *
 *   Tab1 📊 实验演示
 *     子项① 📈 分步演示（暗场四步，示波管剖面 + 荧光屏正视）：
 *       ① 认识示波管：阴极 K → 加速极 A → Y 偏转板 → 荧光屏，四处依次高亮
 *       ② 加速：qUₐ = ½mv₀² ⇒ v₀ = 1.88×10⁷ m/s，板内只待 2.1 ns
 *       ③ 偏转：板内类平抛 y₁ = 1.50 mm，出板 4.3°，屏上 Y = 9.00 mm
 *       ④ 示波器：Y 板正弦 + X 板锯齿 ⇒ 屏上 n 个波形（n = 1/2/3）
 *     子项② 📺 示波器（老 Tab2 原样回来）：1:1 教学型示波器面板 —— 灰度 / 聚焦 / 辅助聚焦 /
 *       垂直·水平位移 / Y·X 增益 / 扫描微调 / 衰减 5 档（含 ∿ 机内 50 Hz）/ 扫描范围 6 档 /
 *       同步 / DC·AC / 电源 + 放大圆屏 + 8 条气泡指南，旋钮可拖、档位可点，屏上即时变化
 *     子项③ 🔬 示波器原理（老 Tab3 原样回来）：示波管结构 + U_Y 正弦 / U_X 锯齿（或正弦）双曲线 +
 *       大圆屏（扫描周期 = n × 信号周期 ⇒ n 个正弦；X 也加正弦 ⇒ 利萨如）
 *
 *   Tab2 🔧 自己动手（1:1 实物台，三阶段）：
 *     ① 拖动装配 6 件：示波管 / 直流高压电源 / 偏转电压源 / 数字万用表 / 单刀开关 / 导线
 *     ② 合闸 + 换 Uₐ 档：屏心亮点、v₀ 随之变化
 *     ③ 加 U_d 看亮点上移下移、读屏上 Y，记录成表 ⇒ Y ∝ U_d、Y ∝ 1/Uₐ；U_d 超过 0.08·Uₐ 打板
 *
 *   物理口径唯一来源：electricFieldDeflectionModel.js（L 40 mm、d 8 mm、L′ 100 mm、屏 Ø60）；
 *   示波器子项的口径与画法在 electricFieldDeflectionViews.js。
 */

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

/* ==================== 时间轴 ==================== */
const DUR = [9.6, 10.4, 11.6, 12.4]

const TOP_TITLE = [
  '① 认识示波管：阴极发射 → 加速极加速 → Y 板偏转 → 荧光屏显形',
  '② 加速：qUₐ = ½mv₀² —— Uₐ 越大，电子进入偏转板越快',
  '③ 偏转：板内类平抛，出板后匀速直线，屏上 Y ∝ U_d / Uₐ',
  '④ 示波器：X 板锯齿把时间摊平，Y 板电压画成波形',
]
const SUBS = [
  '按真实比例画的示波管剖面（管长 245 mm、屏 Ø60 mm）',
  '同一根管子，这一步只看加速极 A 与它两端的 Uₐ',
  '电子在两板之间只待 2.1 ns，横向位移已被放大画出来',
  '扫描周期 = n × 信号周期时，屏上出现 n 个稳定正弦',
]
const STEPS = [{ short: '① 认识示波管' }, { short: '② 加速' }, { short: '③ 偏转' }, { short: '④ 示波器' }]

const STEP_CANVAS = [
  '示波管四件套：阴极 K 发射电子、加速极 A 把它拉快、Y 板让它偏、荧光屏把落点显示出来',
  'Uₐ = 1.00 kV 时电子速度 1.88×10⁷ m/s，穿过 40 mm 的偏转板只用 2.1 ns',
  '板内 y₁ = 1.50 mm、出板方向偏离 4.3°，到屏上已经放大成 9.00 mm',
  'Y 板加正弦、X 板加锯齿：光点横扫一次画出一个周期，扫 n 次就是 n 个波形',
]

/* ==================== 六栏 ==================== */
const LESSON = {
  purpose: '会算带电粒子在电场中的**加速**（qUₐ = ½mv₀²）与**偏转**（类平抛），会用 **Y = U_d·L(L+2L′)/(4dUₐ)** 求屏上偏转量，看懂**示波器**怎么把电压画成波形。',
  principle: [
    '**① 加速**：电子经电压 Uₐ 加速，qUₐ = ½mv₀² ⇒ **v₀ = √(2eUₐ/m)**，Uₐ 越大入射越快。',
    '**② 偏转**：板内类平抛 —— 沿板方向 x = v₀t 匀速，垂直方向 a = eU_d/(md) 匀加速，**y₁ = ½at₁² = U_d·L²/(4dUₐ)**。',
    '**③ 出板**：板外无场，沿出射方向**匀速直线**；tanθ = v_y/v₀ = U_d·L/(2dUₐ)，屏上 **Y = U_d·L(L+2L′)/(4dUₐ)**。',
    '**④ 示波器**：Y 板加待测电压、X 板加锯齿扫描，光点 (X, Y) ∝ (U_X, U_Y)；扫描周期 = n × 信号周期时，屏上稳定出现 **n 个完整波形**。',
  ].join('\n'),
  apparatus:
    'Tab1：示波管剖面（阴极 K、加速极 A、Y 偏转板、荧光屏）。Tab2：**示波管**（管长 245 mm、屏 Ø60 mm、管座 4 柱 K/A/Y₁/Y₂）、**直流高压电源 0~1500 V**（供 Uₐ，NB 实拍件）、**偏转电压源 0~50 V**（供 U_d）、**数字万用表**（读 U_d）、**单刀开关**、导线。',
  steps: [
    [
      '认清四个部位：**阴极 K**（发射电子）、**加速极 A**（加 Uₐ）、**Y 偏转板**（加 U_d）、**荧光屏**（显形）。',
      '没加电压时屏上没有亮点 —— 屏上那一点就是电子束的落点。',
      '记住：**偏转只发生在两板之间**，出板以后走直线。',
    ],
    [
      '把 Uₐ 从 **400 V 调到 1000 V**：v₀ 由 1.19×10⁷ 变 **1.88×10⁷ m/s**。',
      '同时看板内时间：t₁ = L/v₀，电压越高，穿过 40 mm 只用 **2.1 ns**。',
      '此时 U_d = 0，亮点停在屏心（屏上 Y = 0）。',
    ],
    [
      '加 U_d = **30 V**：板内 1.50 mm、出板 4.3°、屏上 **9.00 mm**。',
      '把偏转电压**反接**：亮点移到中心下方，位移大小不变。',
      '把 U_d 加倍：Y 也加倍 —— **Y ∝ U_d**；Uₐ 加倍则 Y 减半。',
    ],
    [
      'X 板加**锯齿**：光点从左匀扫到右，把 U_Y 的瞬时值摊成横轴。',
      '把扫描调成 **n = 1 / 2 / 3**：屏上就出现 1 / 2 / 3 个完整正弦。',
      '扫描周期不是信号周期的整数倍时，波形会左右**跑动**，这就是“没同步”。',
    ],
  ],
  notes: [
    [
      '⚠ 电子带负电、**被正极板吸引**：下板为正 → 电子向下偏；上板为正 → 向上偏。',
      '⚠ 荧光屏只有被电子打到的位置才发光，亮点就是电子束落点。',
    ],
    [
      '⚠ 加速电压是**高压**（本课 400~1200 V），真实实验先接好线再加压。',
      '⚠ **v₀ ∝ √Uₐ**，不是 ∝ Uₐ：Uₐ 变 4 倍，v₀ 才变 2 倍。',
    ],
    [
      '⚠ **y₁ ≥ d/2 就打在极板上**：本教具 Uₐ = 400 V 时 U_d 超过 **32 V** 就打板。',
      '⚠ 出板后**不再偏转**，抛物线的反向延长线过板中点（作图要用）。',
    ],
    [
      '⚠ 波形稳定要求扫描周期**严格**是信号周期的整数倍。',
      '⚠ 屏上 X 是时间轴、Y 是电压轴，不是 y–x 的函数图像。',
    ],
  ],
  conclusion: [
    '示波管四件：阴极 K 发射、加速极 A 加速、Y 板偏转、荧光屏显形。',
    'v₀ = √(2eUₐ/m)：Uₐ = 1.00 kV 时 v₀ = 1.88×10⁷ m/s，穿过板只用 t₁ = 2.1 ns。',
    'y₁ = 1.50 mm、tanθ = 0.075、屏上 Y = 9.00 mm —— **Y ∝ U_d/Uₐ**，与 q、m 无关。',
    'Y 板正弦 + X 板锯齿，扫描周期 = n × 信号周期 ⇒ 屏上 n 个波形，这就是示波器“看电压”。',
  ],
  primaryIdle: ['▶ 演示：四处结构依次点亮', '▶ 演示：加速到 1.88×10⁷ m/s', '▶ 演示：偏转 9.00 mm', '▶ 演示：画出 2 个波形'],
  primaryDone: ['↺ 再演示：结构', '↺ 再演示：加速', '↺ 再演示：偏转', '↺ 再演示：波形'],
}

/* ==================== Tab1 三个子项（老版三栏原样） ==================== */
const SUB_TABS = [
  { k: 0, full: '📈 分步演示', short: '分步' },
  { k: 1, full: '📺 示波器', short: '示波器' },
  { k: 2, full: '🔬 示波器原理', short: '原理' },
]

const SUB_TITLE = [
  null,
  '📺 示波器：8 个旋钮各管什么 —— 拖旋钮、点档位，屏上立刻变',
  '🔬 示波器原理：光点位置表示电压，锯齿把时间摊平成横轴',
]

/* 子项②示波器：右侧六栏里的操作步骤 / 注意事项 / 结论 */
const LESSON_OSC = {
  canvas: '左侧是教学型示波器 1:1 面板，右侧圆屏是同一台仪器的荧光屏放大 —— 拖旋钮、点档位，屏上轨迹即时变化。',
  steps: [
    '**开机前归位**：灰度逆时针到底、位移居中、衰减放 **×1000**、扫描范围放「**外X**」。',
    '按下**电源**，预热约 1 s，屏中央出现一个亮点。',
    '调「**灰度**」看清亮点，再用「**聚焦**」「**辅助聚焦**」把它收成小而圆的一点。',
    '「**衰减**」转到 **∿** 档：接入机内 50 Hz 正弦 —— 这一档不是衰减，是信号源。',
    '「**扫描范围**」放 **10 Hz**，慢转「**扫描微调**」，把扫描频率配到 50 Hz ÷ n。',
    '扫描是信号频率的整数分之一 ⇒ 波形**停住**，屏上 n 个完整正弦；不成整数比就左右跑动。',
  ],
  notes: [
    '⚠ 灰度别开太大：亮点长时间打在一点会把荧光粉烧出暗斑。',
    '⚠ **∿ 档是机内信号，不是衰减**；×1…×1000 是 Y 输入衰减，本台外部没接信号 ⇒ 屏上一条水平亮线。',
    '⚠ 位移旋钮只**平移**波形，不改形状；Y/X 增益才改幅度与宽窄。',
    '⚠ **DC 耦合**保留直流分量（波形整体偏上）；**AC 耦合**去掉直流分量（波形回中心）。',
    '⚠ 同步只改「从正半周还是负半周起扫」：扫描是整数倍时看不出差别，滚动时能减少跑动。',
  ],
  conclusion: '示波器 = **Y 板看电压 + X 板看时间**：扫描频率与信号成整数比时，屏上出现 n 个稳定波形；此时每格既是电压刻度也是时间刻度。',
}

/* 子项③示波器原理：三块面板的文字版 */
const LESSON_PRINC = {
  canvas: '左边是示波管结构（电子枪 → 加速极 → Y 板 → X 板 → 屏），中间两根曲线是加在两对板上的电压，右边圆屏就是屏上画出来的东西。',
  steps: [
    '**Y 板加正弦**：光点上下往复，位移 ∝ 电压 —— 屏上纵坐标就是电压（Y ∝ U）。',
    '**X 板加锯齿**：光点从左匀速扫到右，横坐标变成时间（X ∝ t）。',
    '**两者同时加**：光点一边上下、一边横扫，屏上画出的就是 U–t 曲线 = 波形。',
    '把每屏周期数改成 **1 / 2 / 3**：扫描周期 = n × 信号周期 ⇒ 屏上 n 个正弦。',
    '把 X 输入换成**正弦**：横轴不再是时间而是另一个正弦 ⇒ 出现**利萨如图形**（Y:X = n:1）。',
  ],
  notes: [
    '⚠ 屏上画的是**电压—时间曲线**，不是电子的飞行轨迹（电子打到屏上就被吸收了）。',
    '⚠ 锯齿回扫那一段要**消隐**，否则屏上会多一条回扫线。',
    '⚠ X 加正弦时看的是**频率比**（利萨如），不要再当波形读。',
    '⚠ 屏上共有两对板：Y 板管上下、X 板管左右，互不干扰（都是匀强电场、类平抛）。',
  ],
  conclusion: '屏上 **X 是时间、Y 是电压** —— 示波器把「电压随时间的变化」原样翻译成一条曲线，这就是它能“看见”电信号的原因。',
}

const FOOT_FULL = `L = 40 mm · d = 8 mm · L′ = 100 mm · 屏 Ø60 mm；Uₐ = 400~1200 V；灵敏度 S = L(L+2L′)/(4dUₐ) = ${sensitivity(1000).toFixed(2)} mm/V（Uₐ = 1.00 kV）。`
const FOOT_COMPACT = '½mv₀² = eUₐ · Y = U_d·L(L+2L′)/(4dUₐ) · 扫描 T = n·T信号'
const TAB1 = '📊 实验演示'
const TAB2 = '🔧 自己动手'
const RIGHT_TIP = '人教版必修三 · 第十章 第 5 节 带电粒子在电场中的运动'

const GHOST_NAME = { tube: '示波管', hv: '高压电源', dsrc: '偏转电源', meter: '万用表', sw: '单刀开关' }
const NAMES = {
  tube: '示波管', hv: '直流高压电源', dsrc: '偏转电压源', meter: '数字万用表', sw: '单刀开关', wire: '导线',
}
const INST_DESC = {
  tube: { n: '示波管', d: '管长 245 mm · 屏 Ø60 mm · 4 柱' },
  hv: { n: '直流高压电源', d: '0~1500 V，供加速电压 Uₐ' },
  dsrc: { n: '偏转电压源', d: '0~50 V，供 Y 板 U_d' },
  meter: { n: '数字万用表', d: 'DC 200 V 档读 U_d' },
  sw: { n: '单刀开关', d: 'NB 实拍底座 + 矢量刀身' },
  wire: { n: '导线（一对）', d: '装上才接通回路' },
}

export default function ElectricFieldDeflectionScene() {
  const canvasRef = useRef(null)
  const { compact, portrait } = useStageLayout()
  const lastKey = useRef('')
  const [, bump] = useState(0)
  const [tab, setTabState] = useState(1)

  const S = useRef({
    tab: 1,
    sub: 0,            // Tab1 子项：0 分步演示 / 1 示波器 / 2 示波器原理
    step: 0,
    t: 0,
    run: false,
    dinged: false,
    Ua: DF.UA_DEFAULT,
    Ud: DF.UD_DEFAULT,
    scopeN: 2,
    /* 子项②示波器 */
    osc: { ...OSC_INIT },
    oscT: 0,
    /* 子项③示波器原理 */
    p3: 0,
    princX: 'saw',
    /* 画布命中区（每帧重算）与当前拖动中的旋钮 */
    areas: [],
    dragKnob: null,
    /* Tab2 */
    stage: 1,
    inst: { tube: false, hv: false, dsrc: false, meter: false, sw: false, wire: false },
    closed: false,
    t2Ua: DF.UA_DEFAULT,
    t2Ud: DF.UD_DEFAULT,
    records: [],
    msg: '',
    anim: 0,
    /* 拖拽 */
    drag: null,
  })

  /* ---------------- 渲染循环 ---------------- */
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    let raf = 0
    let last = performance.now()
    const loop = (now) => {
      const st = S.current
      const dt = Math.min((now - last) / 1000, 0.06)
      last = now
      if (st.tab === 1) {
        if (st.sub === 0 && st.run) {
          st.t += dt
          const d = DUR[st.step]
          if (st.t >= d) {
            st.t = d
            if (!st.dinged) st.dinged = true
          }
        }
        if (st.sub === 1) {
          st.oscT += dt
          if (st.osc.power && st.osc.warm < 1) st.osc.warm = Math.min(1, st.osc.warm + dt / 1.2)
        }
        if (st.sub === 2) st.p3 = (st.p3 + dt / 4.2) % 1
      } else {
        st.anim += dt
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
        const L = efLayout(w, h)
        ctx.save()
        ctx.setTransform(dpr * L.k, 0, 0, dpr * L.k, (dpr * w) / 2, (dpr * h) / 2)
        ctx.clearRect(-L.W / 2, -L.H / 2, L.W, L.H)
        try {
          if (st.tab === 1) {
            drawT1(ctx, L.W, L.H, st)
            const o = st.osc
            key = st.sub === 0
              ? `1|0|${st.step}|${Math.floor(st.t * 14)}|${st.run ? 1 : 0}|${st.scopeN}`
              : st.sub === 1
                ? `1|1|${o.power ? 1 : 0}|${Math.floor(o.warm * 10)}|${o.bright.toFixed(2)}|${o.focus.toFixed(2)}|${o.aux.toFixed(2)}|${o.yPos.toFixed(2)}|${o.xPos.toFixed(2)}|${o.yGain.toFixed(2)}|${o.xGain.toFixed(2)}|${o.fine.toFixed(2)}|${o.atten}|${o.scan}|${o.sync}|${o.acdc}|${o.guide}|${Math.floor(st.oscT * 6)}`
                : `1|2|${st.scopeN}|${st.princX}|${Math.floor(st.p3 * 24)}`
          } else {
            drawT2(ctx, L.W, L.H, st)
            const cnt = Object.values(st.inst).filter(Boolean).length
            key = `2|${st.stage}|${cnt}|${st.closed ? 1 : 0}|${st.t2Ua}|${st.t2Ud}|${st.records.length}|${Math.floor(st.anim * 8)}|${st.msg}`
          }
        } catch (e) {
          if (!st._err) {
            st._err = true
            console.warn('electricFieldDeflection render:', e)
          }
        }
        ctx.restore()
      }
      if (key !== lastKey.current) {
        lastKey.current = key
        bump((v) => v + 1)
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [tab, compact])

  /* ---------------- Tab1 绘制：三个子项 ---------------- */
  function drawT1(ctx, W, H, st) {
    st.areas = []
    if (st.sub === 1) {
      drawSpace(ctx, W, H)
      const L = efLayout(W, H)
      const stage = efStage(L, { top: 58, bot: 40, pad: 10 })
      drawHead(ctx, stage, SUB_TITLE[1], '老版 Tab2 原样回来：8 个旋钮 + 5 档衰减 + 6 档扫描范围 + 同步 + DC/AC，屏上即时变化')
      drawOscView(ctx, stage, st.osc, st.areas, st.oscT, compact)
      return
    }
    if (st.sub === 2) {
      drawSpace(ctx, W, H)
      const L = efLayout(W, H)
      const stage = efStage(L, { top: 58, bot: 40, pad: 10 })
      drawHead(ctx, stage, SUB_TITLE[2], '老版 Tab3 原样回来：Y 板加正弦、X 板加锯齿（或正弦），屏上就是电压—时间曲线')
      drawPrincView(ctx, stage, { n: st.scopeN, xMode: st.princX, t01: st.p3 })
      return
    }
    drawDemo(ctx, W, H, st)
  }

  /* ---------------- 子项①：分步演示 ---------------- */
  function drawDemo(ctx, W, H, st) {
    drawSpace(ctx, W, H)
    const L = efLayout(W, H)
    const stage = efStage(L, { top: 56, bot: 34, pad: 10 })
    drawHead(ctx, stage, TOP_TITLE[st.step], SUBS[st.step])

    const step = st.step
    const Ua = st.Ua
    const Ud = step <= 1 ? 0 : st.Ud
    const r = deflect(Ua, Math.abs(Ud))
    const sgn = step === 2 ? (st.Ud >= 0 ? 1 : -1) : 1

    const scrR = clamp(stage.h * 0.30, 58, 88)
    const leftW = stage.w - scrR * 2 - 26
    const tubeCy = stage.top + stage.h * (step === 3 ? 0.27 : 0.50)
    const sub = {
      x0: stage.x0, x1: stage.x0 + leftW, top: stage.top, bot: stage.bot,
      w: leftW, h: stage.h, cx: stage.x0 + leftW / 2, cy: tubeCy,
    }
    const tg = tubeGeom(sub, { padX: 10, cy: tubeCy })
    const scrC = { x: stage.x1 - scrR - 4, y: tubeCy }

    /* ---- 顶部读数药丸 ---- */
    let pills
    if (step === 0) {
      pills = [
        { t: `Uₐ = ${(Ua / 1000).toFixed(2)} kV`, c: DFC.accel },
        { t: 'U_d = 0 V', c: DFC.field },
        { t: '电子束：未偏转', c: DFC.beam },
      ]
    } else if (step === 1) {
      pills = [
        { t: `Uₐ = ${(Ua / 1000).toFixed(2)} kV`, c: DFC.accel },
        { t: `v₀ = ${fmtSpeed(v0Of(Ua))}`, c: DFC.beam },
        { t: `t₁ = L/v₀ = ${(r.t1 * 1e9).toFixed(2)} ns`, c: EFC.cyan },
      ]
    } else if (step === 2) {
      pills = [
        { t: `U_d = ${fmtV(Ud * sgn)}`, c: DFC.field },
        { t: `y₁ = ${fmtMm(r.y1mm)}`, c: DFC.phosphor },
        { t: `tanθ = ${r.tanAbs.toFixed(3)}`, c: EFC.cyan },
        { t: `屏上 Y = ${fmtMm(r.Ymm * sgn)}`, c: DFC.phosphor },
      ]
    } else {
      const n = st.scopeN
      pills = [
        { t: `信号 f = ${DF.F_SIGNAL} Hz`, c: DFC.field },
        { t: `扫描 f = ${scanFreq(n).toFixed(1)} Hz`, c: DFC.beam },
        { t: `每屏 n = ${n} 个周期`, c: DFC.phosphor },
        { t: `T扫 = ${(scanPeriod(n) * 1000).toFixed(1)} ms`, c: EFC.cyan },
      ]
    }
    let px = stage.x0 + 4
    const py = stage.top + 11
    for (const p of pills) {
      const fs = 8.6
      ctx.save()
      ctx.font = `800 ${fs}px ${MONO}`
      const tw = Math.max(56, ctx.measureText(p.t).width + 18)
      ctx.fillStyle = 'rgba(10,18,30,0.86)'
      rr(ctx, px, py - fs * 1.05, tw, fs * 2.1, fs * 1.05)
      ctx.fill()
      ctx.strokeStyle = hexA(p.c, 0.55)
      ctx.lineWidth = 1
      ctx.stroke()
      txt(ctx, p.t, px + tw / 2, py + 0.3, { color: p.c, fs, align: 'center', weight: 800, font: MONO })
      ctx.restore()
      px += tw + 7
    }

    /* ---- 左：示波管剖面 ---- */
    let hl = null
    if (step === 0) {
      const seq = ['K', 'A', 'Y', 'SCR']
      hl = seq[Math.min(3, Math.floor(st.t / 1.9))]
      if (!st.run) hl = 'Y'
    } else if (step === 1) hl = 'A'
    else if (step === 2) hl = 'Y'
    else hl = null

    /* 电子束：板内横向位移按 U_d/Uₐ 缩放（示意、放大 1.6 倍左右），
       打到屏上的高度一律按真实 mm 折算，这样右侧「屏上 Y」与网格读数对得上 */
    const relUd = (Math.abs(Ud) / DF.UD_DEFAULT) * (DF.UA_DEFAULT / Ua)
    const bendCap = tg.d * 0.46
    const yScrOf = (ymm) => tg.cy + (ymm / 30) * tg.rScreen * 0.94
    let beam = null
    let beamDot = null
    const on = step === 0 ? 0 : 1
    if (step === 1) {
      beam = [{ x: tg.K, y: tg.cy }, { x: tg.scr, y: tg.cy }]
      const u = ((st.run ? st.t : 0) % 3.2) / 3.2
      beamDot = { x: tg.K + (tg.scr - tg.K) * u, y: tg.cy }
    } else if (step === 2) {
      const bend = clamp(tg.d * 0.30 * relUd, -bendCap, bendCap) * sgn
      beam = beamPath(tg, bend, yScrOf(r.Ymm * sgn))
      const u = ((st.run ? st.t : 0) % 4.4) / 4.4
      beamDot = pointOnPolyline(beam, 0.74 + u * 0.24)
    } else if (step === 3) {
      const sp = scopeSpot(st.scopeN, scopePhase(st))
      beam = beamPath(tg, clamp(tg.d * 0.40 * sp.y, -bendCap, bendCap), yScrOf(sp.y * 30))
      beamDot = pointOnPolyline(beam, 0.9)
    }

    drawTubeProfile(ctx, tg, {
      hl,
      field: step === 2 ? 1 : 0,
      accel: step === 1 ? 1 : 0,
      /* 极性：sgn > 0 是电子向下偏 ⇒ 正极板在下 ⇒ 上板标 '−'（电子被正极板吸引，不是被排斥） */
      polarity: Ud * sgn >= 0 ? '−' : '+',
      beam,
      beamDot,
      labels: step === 0 || step === 2,
      fs: 8.4,
      alpha: 1,
      dimOthers: step === 0,
    })

    /* ---- 右：荧光屏正视 ---- */
    const spotN = step === 3
      ? scopeSpot(st.scopeN, scopePhase(st))
      : step === 2
        ? { x: 0, y: -clamp((r.Ymm * sgn) / 30, -0.96, 0.96) }
        : { x: 0, y: 0 }
    drawScreenFace(ctx, scrC.x, scrC.y, scrR, {
      wave: step === 3 ? scopeWave(st.scopeN, 120) : null,
      spot: on ? spotN : null,
      label: '荧光屏（正视）· 每格 5 mm',
      grid: 5,
      fs: 8,
    })
    if (step === 2) {
      /* 屏上 Y 的标注：从屏心拉到亮点 */
      const yPix = -spotN.y * scrR * 0.94
      ctx.save()
      ctx.strokeStyle = 'rgba(185,255,107,0.75)'
      ctx.lineWidth = 1.2
      ctx.setLineDash([4, 3])
      ctx.beginPath()
      ctx.moveTo(scrC.x, scrC.y)
      ctx.lineTo(scrC.x + scrR * 0.14, scrC.y + yPix)
      ctx.stroke()
      ctx.restore()
      ctx.save()
      const tx = scrC.x + scrR * 0.22
      const ty = scrC.y + yPix * 0.55
      ctx.font = `900 8.2px ${MONO}`
      const label = `Y = ${fmtMm(r.Ymm * sgn)}`
      const tw = ctx.measureText(label).width + 12
      ctx.fillStyle = 'rgba(8,20,14,0.82)'
      rr(ctx, tx - 4, ty - 7, tw, 14, 7)
      ctx.fill()
      txt(ctx, label, tx + tw / 2 - 4, ty + 0.4, { color: DFC.phosphor, fs: 8.2, align: 'center', weight: 900, font: MONO })
      ctx.restore()
    }

    /* ---- 第④步底部：U–t 双曲线 ---- */
    if (step === 3) {
      const wb = { x: stage.x0 + 2, y: stage.top + stage.h * 0.53, w: leftW - 4, h: Math.max(58, stage.h * 0.40) }
      drawMiniWave(ctx, wb.x, wb.y, wb.w, wb.h, {
        n: st.scopeN, um: DF.UM, t01: scopePhase(st) * st.scopeN, cursor: true, fs: 7.6,
      })
      drawBanner(ctx, wb.x + wb.w / 2, wb.y + wb.h + 12, wb.w, `扫描一次画出 1 个正弦 · 扫 ${st.scopeN} 次 ⇒ 屏上 ${st.scopeN} 个波形`, { color: EFC.green, fs: 9 })
    }

    /* ---- 第③步：底部结论条 ---- */
    if (step === 2) {
      drawBanner(ctx, stage.cx - scrR * 0.6, stage.bot - 12, Math.min(stage.w * 0.7, 380),
        `Y = U_d·L(L+2L′)/(4dUₐ) = ${r.Ymm.toFixed(2)} mm —— 与 q、m 无关`, { color: EFC.green, fs: 9.4 })
    }
    if (step === 0) {
      drawBanner(ctx, stage.cx, stage.bot - 12, Math.min(stage.w * 0.62, 360),
        '偏转只发生在两板之间 · 出板后沿初速方向做匀速直线', { color: EFC.cyan, fs: 9.2 })
    }
    if (step === 1) {
      drawBanner(ctx, stage.cx - scrR * 0.5, stage.bot - 12, Math.min(stage.w * 0.66, 380),
        `qUₐ = ½mv₀² ⇒ v₀ = ${fmtSpeed(v0Of(Ua))}`, { color: DFC.accel, fs: 9.4 })
    }
    /* 四件套流程条（①~③步底部，弥补下半区空白） */
    if (step <= 2) drawFlowStrip(ctx, stage, leftW, hl, stage.bot - 73)
  }

  /** 阴极 K → 加速极 A → Y 偏转板 → 荧光屏：一条流程条，当前步的部件高亮 */
  function drawFlowStrip(ctx, stage, leftW, active, cy) {
    const nodes = [
      { k: 'K', t: '阴极 K', s: '发射电子' },
      { k: 'A', t: '加速极 A', s: 'qUₐ = ½mv₀²' },
      { k: 'Y', t: 'Y 偏转板', s: 'y₁ = ½at₁²' },
      { k: 'SCR', t: '荧光屏', s: '亮点 = 落点' },
    ]
    const x0 = stage.x0 + 24
    const x1 = stage.x0 + leftW - 24
    const gap = (x1 - x0) / (nodes.length - 1)
    const bw = Math.min(gap - 30, 104)
    const bh = 34
    nodes.forEach((n, i) => {
      const cx = x0 + gap * i
      const on = active === n.k
      ctx.save()
      ctx.fillStyle = on ? 'rgba(255,201,77,0.16)' : 'rgba(16,28,44,0.86)'
      rr(ctx, cx - bw / 2, cy - bh / 2, bw, bh, 9)
      ctx.fill()
      ctx.strokeStyle = on ? hexA(DFC.field, 0.9) : 'rgba(120,170,215,0.34)'
      ctx.lineWidth = on ? 1.6 : 1
      ctx.stroke()
      txt(ctx, `${i + 1} ${n.t}`, cx, cy - 6, { color: on ? DFC.field : EFC.ink, fs: 8.6, align: 'center', weight: 900 })
      txt(ctx, n.s, cx, cy + 8, { color: on ? 'rgba(255,225,150,0.92)' : 'rgba(198,218,240,0.72)', fs: 7.6, align: 'center', weight: 700 })
      ctx.restore()
      if (i < nodes.length - 1) {
        const ax = cx + bw / 2 + 4
        const bx = cx + gap - bw / 2 - 4
        ctx.save()
        ctx.strokeStyle = 'rgba(140,190,230,0.5)'
        ctx.lineWidth = 1.3
        ctx.beginPath()
        ctx.moveTo(ax, cy)
        ctx.lineTo(bx - 5, cy)
        ctx.stroke()
        ctx.beginPath()
        ctx.moveTo(bx, cy)
        ctx.lineTo(bx - 6, cy - 3.4)
        ctx.lineTo(bx - 6, cy + 3.4)
        ctx.closePath()
        ctx.fillStyle = 'rgba(140,190,230,0.6)'
        ctx.fill()
        ctx.restore()
      }
    })
  }

  /* ---------------- Tab2 绘制 ---------------- */
  function drawT2(ctx, W, H, st) {
    drawSpace(ctx, W, H)
    const L = efLayout(W, H)
    const stage = efStage(L, { top: 74, bot: 30, pad: 8 })
    const g = efGeom(stage, { cw: 52, ch: 23.6 })
    drawBenchT2(ctx, g)

    const cnt = Object.values(st.inst).filter(Boolean).length
    drawHead(ctx, stage, '① 拖器材上台 → ② 合闸调 Uₐ → ③ 加 U_d 读屏上 Y', '器材按 1:1 实物摆放；每件落到同名虚框就位')

    /* 顶部状态药丸 */
    const Ua = st.t2Ua
    const Ud = st.t2Ud
    const r = deflect(Ua, Math.abs(Ud))
    const sgn = Ud >= 0 ? 1 : -1
    /* 亮点只在「6 件装齐 + 已合闸 + 没打板」时成立；读数药丸必须跟它同源，不能装 5 件也报 Y */
    const lit = st.closed && cnt === 6 && !r.hit
    const yPill = !st.closed
      ? { t: '屏上 Y = —（未合闸）', c: EFC.amber }
      : cnt < 6
        ? { t: '屏上 Y = —（器材未装齐）', c: EFC.amber }
        : r.hit
          ? { t: '⚠ 电子打在偏转板上', c: EFC.pos }
          : { t: `屏上 Y = ${fmtMm(r.Ymm * sgn)}`, c: DFC.phosphor }
    const pills = [
      { t: `已装 ${cnt}/6`, c: cnt === 6 ? EFC.green : EFC.amber },
      { t: `Uₐ = ${(Ua / 1000).toFixed(2)} kV`, c: DFC.accel },
      { t: `U_d = ${Ud.toFixed(0)} V`, c: DFC.field },
      yPill,
    ]
    let px = stage.x0 + 4
    const py = stage.top + 11
    for (const p of pills) {
      const fs = 8.6
      ctx.save()
      ctx.font = `800 ${fs}px ${MONO}`
      const tw = Math.max(64, ctx.measureText(p.t).width + 18)
      ctx.fillStyle = 'rgba(10,18,30,0.86)'
      rr(ctx, px, py - fs * 1.05, tw, fs * 2.1, fs * 1.05)
      ctx.fill()
      ctx.strokeStyle = hexA(p.c, 0.55)
      ctx.lineWidth = 1
      ctx.stroke()
      txt(ctx, p.t, px + tw / 2, py + 0.3, { color: p.c, fs, align: 'center', weight: 800, font: MONO })
      ctx.restore()
      px += tw + 7
    }

    /* 虚框（未装） */
    for (const k of T2_KEYS) {
      if (k === 'wire' || st.inst[k]) continue
      const s = SLOT[k]
      const x = g.X(s.cx - s.w / 2)
      const y = g.Y(s.cy + s.h / 2)
      const w = s.w * g.s
      const h = s.h * g.s
      const over = st.drag && st.drag.key === k && st.drag.over === k
      drawGhost(ctx, { x, y, w, h, label: GHOST_NAME[k] || NAMES[k], round: 8 })
      if (over) {
        ctx.save()
        ctx.setLineDash([7, 4])
        ctx.strokeStyle = 'rgba(255,214,102,0.95)'
        ctx.lineWidth = 2
        rr(ctx, x - 3, y - 3, w + 6, h + 6, 9)
        ctx.stroke()
        ctx.restore()
        txt(ctx, '松手放这里', x + w / 2, y - 9, { color: '#FFD666', fs: 8, align: 'center', weight: 900 })
      }
    }

    /* 已装件 + 导线（导线最后画，压在实拍件之上） */
    const T = tubeSolid(g, SLOT.tube)
    const HV = hvSolid(g, SLOT.hv)
    const DS = dsrcSolid(g, SLOT.dsrc)
    const MT = meterSolid(g, SLOT.meter)
    const SW = swSolid(g, SLOT.sw)

    /* 示波管：电子束（只在本步已装齐 + 合闸时出现；lit 在上方药丸前已算） */
    const spNorm = r.hit ? null : { x: 0, y: -clamp(r.Ymm * sgn, -30, 30) / 30 }
    let tubeBeam = null
    if (lit) {
      const bendPx = (r.y1mm / (DF.D / 2 * 1e3)) * (T.rNeck * 0.5) * sgn
      tubeBeam = [
        { x: T.P(20), y: T.cy },
        { x: T.P(100), y: T.cy },
        { x: T.P(140), y: T.cy + bendPx },
        { x: T.P(234), y: T.cy + bendPx + (bendPx / (T.P(140) - T.P(100))) * (T.P(234) - T.P(140)) },
      ]
    }
    if (st.inst.tube) {
      drawTubeReal(ctx, g, { beam: tubeBeam, spot: lit ? spNorm : null, on: lit ? 1 : 0, label: !compact })
    }

    if (st.inst.hv) drawHv(ctx, g, { Ua })
    if (st.inst.dsrc) drawDsrc(ctx, g, { Ud })
    if (st.inst.meter) drawMeter(ctx, g, { Ud })
    if (st.inst.sw) drawSwitch(ctx, g, { closed: st.closed })

    /* 导线 */
    const yL = (cm) => g.Y(cm)
    if (st.inst.wire && st.inst.tube && st.inst.hv && st.inst.dsrc && st.inst.meter && st.inst.sw) {
      /* 走线：七根线各占一条横母线，相邻 0.7 cm（原来挤在 2 cm 里，7 根并成一根粗线看不清——
         用户判词「电路不明显」就是这个原因）。从上到下：阴极回线 → 加速 → 合闸 → 偏转/表笔 */
      const BUS = { hvNeg: 4.1, accel: 3.4, hvPos: 2.7, dsPos: 1.9, mtPos: 1.2, dsNeg: 0.5, mtNeg: -0.2 }
      /* 每根线先「横着让开本机外壳」再往上走：接线柱在仪器正面下部，直接从柱子往上会穿过表盘/液晶 */
      const out = (p, x) => [{ x: p.x, y: p.y }, { x, y: p.y }]
      const w1 = [...out(HV.pos, HV.x1 + 7), { x: HV.x1 + 7, y: yL(BUS.hvPos) }, { x: SW.hinge.x, y: yL(BUS.hvPos) }, SW.hinge]
      const w2 = [SW.hit, { x: SW.hit.x, y: yL(BUS.accel) }, { x: T.A.x, y: yL(BUS.accel) }, T.A]
      const w3 = [...out(HV.neg, HV.x1 + 16), { x: HV.x1 + 16, y: yL(BUS.hvNeg) }, { x: T.K.x, y: yL(BUS.hvNeg) }, T.K]
      const w4 = [...out(DS.pos, DS.x0 - 7), { x: DS.x0 - 7, y: yL(BUS.dsPos) }, { x: T.Y1.x, y: yL(BUS.dsPos) }, T.Y1]
      const w5 = [...out(DS.neg, DS.x1 + 7), { x: DS.x1 + 7, y: yL(BUS.dsNeg) }, { x: T.Y2.x, y: yL(BUS.dsNeg) }, T.Y2]
      const w6 = [...out(MT.pos, MT.x1 + 7), { x: MT.x1 + 7, y: yL(BUS.mtPos) }, { x: T.Y1.x, y: yL(BUS.mtPos) }]
      const w7 = [...out(MT.neg, MT.x0 - 7), { x: MT.x0 - 7, y: yL(BUS.mtNeg) }, { x: T.Y2.x, y: yL(BUS.mtNeg) }]
      /* 先给整束线压一层暗底，交叉处才看得清哪根在上面 */
      ctx.save()
      ctx.strokeStyle = 'rgba(14,10,8,0.66)'
      ctx.lineWidth = 4.6
      ctx.lineJoin = 'round'
      ctx.lineCap = 'round'
      for (const w of [w1, w2, w3, w4, w5, w6, w7]) {
        ctx.beginPath()
        ctx.moveTo(w[0].x, w[0].y)
        for (let i = 1; i < w.length; i += 1) ctx.lineTo(w[i].x, w[i].y)
        ctx.stroke()
      }
      ctx.restore()
      const hot = st.closed ? 1 : 0
      for (const w of [w3, w4, w5, w6, w7]) wirePath(ctx, w, { on: 0, w: 1.9, color: 'rgba(198,78,60,0.92)' })
      wirePath(ctx, w1, { on: hot, w: 2.1, color: null })
      wirePath(ctx, w2, { on: hot, w: 2.1, color: null })
      /* 结点：万用表两支并在 Y 板那根母线上，必须在对应母线高度上打点（写死旧高度会飘到线外） */
      for (const p of [[T.Y1.x, yL(BUS.mtPos)], [T.Y2.x, yL(BUS.mtNeg)]]) {
        drawJunction(ctx, p[0], p[1], 'rgba(226,90,70,0.95)')
      }
    }

    /* 放大荧光屏 */
    const cardX = g.X(6.2)
    const cardY = g.Y(12.6)
    const cardW = g.X(25.2) - cardX
    const cardH = g.Y(0.6) - cardY
    drawCard(ctx, cardX, cardY, cardW, cardH, { title: '荧光屏（放大）· 每格 5 mm', accent: DFC.phosphor, fs: 8 })
    const scrC = { x: cardX + cardW * 0.5, y: cardY + cardH * 0.52 }
    const scrR2 = Math.min(cardH * 0.38, cardW * 0.42)
    drawScreenFace(ctx, scrC.x, scrC.y, scrR2, {
      spot: lit ? spNorm : null,
      label: '',
      grid: 5,
      fs: 7.6,
      tone: lit ? 1 : 0.5,
    })
    if (lit) drawSpotGlow(ctx, scrC.x, scrC.y - spNorm.y * scrR2 * 0.94, scrR2 * 0.17, DFC.phosphor)
    txt(ctx, r.hit ? '⚠ 打板：电子打在偏转板上，屏上没有亮点' : lit ? `亮点在屏心${r.Ymm * sgn >= 0 ? '下' : '上'}方 ${Math.abs(r.Ymm).toFixed(2)} mm` : '合闸后屏上出现亮点', scrC.x, cardY + cardH - 11, {
      color: r.hit ? EFC.pos : lit ? DFC.phosphor : 'rgba(198,218,240,0.8)', fs: 8, align: 'center', weight: 800,
    })

    /* 底部提示条 */
    if (cnt < 6) {
      drawBanner(ctx, stage.cx, stage.bot - 8, Math.min(stage.w * 0.72, 420), `按住右边器材，拖到台面同名虚框里松手（还差 ${6 - cnt} 件）`, { color: EFC.amber, fs: 9 })
    } else if (!st.closed) {
      drawBanner(ctx, stage.cx, stage.bot - 8, Math.min(stage.w * 0.66, 400), '器材齐了：点台面上的开关（或右边「合闸」）→ 屏上出现亮点', { color: EFC.green, fs: 9 })
    }
  }

  /* ---------------- 交互：Tab1 ---------------- */
  function chooseStep(i) {
    const st = S.current
    st.step = clamp(i, 0, 3)
    st.t = DUR[st.step]
    st.run = false
    st.dinged = false
    lastKey.current = ''
    bump((v) => v + 1)
  }

  function primaryFn() {
    const st = S.current
    /* 子项②：一键按 8 步指南开机 / 复位到开机前 */
    if (st.tab === 1 && st.sub === 1) {
      const o = st.osc
      Object.assign(o, o.power && o.atten === 4 ? OSC_INIT : oscPreset())
      lastKey.current = ''
      bump((v) => v + 1)
      return
    }
    /* 子项③：从头再扫一遍 */
    if (st.tab === 1 && st.sub === 2) {
      st.p3 = 0
      lastKey.current = ''
      bump((v) => v + 1)
      return
    }
    const d = DUR[st.step]
    if (!st.run || st.t >= d) {
      st.t = 0
      st.run = true
      st.dinged = false
    } else {
      st.t = d
      st.run = true
    }
    lastKey.current = ''
    bump((v) => v + 1)
  }

  function setScope(n) {
    S.current.scopeN = n
    lastKey.current = ''
    bump((v) => v + 1)
  }

  /* ---------------- 交互：Tab2 ---------------- */
  const lastDrop = useRef(0)
  const [dragUI, setDragUI] = useState(null)
  const dragRef = useRef(null)

  function install(key) {
    const st = S.current
    st.inst[key] = !st.inst[key]
    const cnt = Object.values(st.inst).filter(Boolean).length
    st.msg = st.inst[key] ? `已装上「${NAMES[key]}」　台面 ${cnt}/6` : `已取下「${NAMES[key]}」　台面 ${cnt}/6`
    if (cnt === 6 && st.stage === 1) {
      st.stage = 2
      st.msg = '器材齐了：点台面上的开关（或按「合闸」）—— 屏上出现亮点'
    }
    lastKey.current = ''
    bump((v) => v + 1)
  }

  function toggleSwitch() {
    const st = S.current
    const cnt = Object.values(st.inst).filter(Boolean).length
    if (cnt < 6) {
      st.msg = '器材还没装齐，先按顺序装好 6 件'
      lastKey.current = ''
      bump((v) => v + 1)
      return
    }
    st.closed = !st.closed
    if (st.closed && st.stage === 1) st.stage = 2
    const r = deflect(st.t2Ua, Math.abs(st.t2Ud))
    st.msg = st.closed
      ? (r.hit ? '合闸：U_d 太大，电子打在偏转板上，屏上没有亮点' : `合闸：亮点在屏上 Y = ${fmtMm(r.Ymm * (st.t2Ud >= 0 ? 1 : -1))}`)
      : '断开：电子束消失，屏上亮点熄灭'
    lastKey.current = ''
    bump((v) => v + 1)
  }

  function stepUa(dir) {
    const st = S.current
    const list = DF.UA_LIST
    const i = list.indexOf(st.t2Ua)
    const ni = clamp((i < 0 ? 2 : i) + dir, 0, list.length - 1)
    st.t2Ua = list[ni]
    if (st.stage < 3) st.stage = 2
    const r = deflect(st.t2Ua, Math.abs(st.t2Ud))
    st.msg = `Uₐ = ${(st.t2Ua / 1000).toFixed(2)} kV → v₀ = ${fmtSpeed(v0Of(st.t2Ua))}，屏上 Y = ${fmtMm(r.Ymm * (st.t2Ud >= 0 ? 1 : -1))}${r.hit ? '（已打板）' : ''}`
    lastKey.current = ''
    bump((v) => v + 1)
  }

  function stepUd(dir) {
    const st = S.current
    st.t2Ud = clamp(st.t2Ud + dir * 10, -DF.UD_MAX, DF.UD_MAX)
    if (st.stage < 3) st.stage = 3
    const r = deflect(st.t2Ua, Math.abs(st.t2Ud))
    st.msg = r.hit
      ? `U_d = ${st.t2Ud} V 超过打板临界 ${hitLimit(st.t2Ua).toFixed(0)} V —— 电子撞在偏转板上，屏上没有亮点`
      : `U_d = ${st.t2Ud} V → 屏上 Y = ${fmtMm(r.Ymm * (st.t2Ud >= 0 ? 1 : -1))}`
    lastKey.current = ''
    bump((v) => v + 1)
  }

  function record() {
    const st = S.current
    const r = deflect(st.t2Ua, Math.abs(st.t2Ud))
    const row = {
      ua: `${(st.t2Ua / 1000).toFixed(2)} kV`,
      ud: `${st.t2Ud} V`,
      y: r.hit ? '打板' : `${(r.Ymm * (st.t2Ud >= 0 ? 1 : -1)).toFixed(2)} mm`,
      v0: fmtSpeed(v0Of(st.t2Ua)),
    }
    st.records = [...st.records, row].slice(-8)
    st.msg = `已记录：Uₐ = ${row.ua}、U_d = ${row.ud} → Y = ${row.y}`
    lastKey.current = ''
    bump((v) => v + 1)
  }

  function clearRecords() {
    S.current.records = []
    S.current.msg = '记录已清空'
    lastKey.current = ''
    bump((v) => v + 1)
  }

  function slotCM(clientX, clientY) {
    const canvas = canvasRef.current
    if (!canvas) return null
    const rect = canvas.getBoundingClientRect()
    if (!rect.width || !rect.height) return null
    if (clientX < rect.left - 6 || clientX > rect.right + 6 || clientY < rect.top - 6 || clientY > rect.bottom + 6) return null
    const L = efLayout(rect.width, rect.height)
    const sx = (clientX - rect.left - rect.width / 2) / L.k
    const sy = (clientY - rect.top - rect.height / 2) / L.k
    const stage = efStage(L, { top: 74, bot: 30, pad: 8 })
    const g = efGeom(stage, { cw: 52, ch: 23.6 })
    return { x: (sx - g.ox) / g.s, y: (g.oy - sy) / g.s }
  }

  function hitKey(p, key) {
    const s = SLOT[key]
    if (!p || !s) return null
    return Math.abs(p.x - s.cx) <= s.w / 2 + 2.6 && Math.abs(p.y - s.cy) <= s.h / 2 + 2.6 ? key : null
  }

  function startDrag(key, e) {
    const st = S.current
    if (st.tab !== 2 || st.inst[key]) return
    dragRef.current = { key, x0: e.clientX, y0: e.clientY, moved: false, over: null }
    setDragUI({ key, x: e.clientX, y: e.clientY, over: null })
    st.drag = { key, over: null }
    lastKey.current = ''
  }

  useEffect(() => {
    const onMove = (ev) => {
      const d = dragRef.current
      if (!d) return
      if (Math.hypot(ev.clientX - d.x0, ev.clientY - d.y0) > 6) d.moved = true
      const over = d.key === 'wire' ? d.key : hitKey(slotCM(ev.clientX, ev.clientY), d.key)
      d.over = over
      S.current.drag = { key: d.key, over }
      setDragUI({ key: d.key, x: ev.clientX, y: ev.clientY, over })
      lastKey.current = ''
      if (d.moved && ev.cancelable) ev.preventDefault()
    }
    const onUp = (ev) => {
      const d = dragRef.current
      if (!d) return
      dragRef.current = null
      lastDrop.current = performance.now()
      S.current.drag = null
      setDragUI(null)
      lastKey.current = ''
      const over = d.key === 'wire' ? 'wire' : hitKey(slotCM(ev.clientX, ev.clientY), d.key)
      if (!d.moved || over === d.key) {
        install(d.key)
      } else {
        S.current.msg = `「${NAMES[d.key]}」要落在台面同名的虚框里 —— 看虚框在哪儿再拖一次`
        bump((v) => v + 1)
      }
    }
    window.addEventListener('pointermove', onMove, { passive: false })
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
    }
  }, [])

  function tapCanvas(e) {
    const st = S.current
    const canvas = canvasRef.current
    if (!canvas || st.tab !== 2) return
    if (Object.values(st.inst).filter(Boolean).length < 6) return
    const rect = canvas.getBoundingClientRect()
    const L = efLayout(rect.width, rect.height)
    const sx = (e.clientX - rect.left - rect.width / 2) / L.k
    const sy = (e.clientY - rect.top - rect.height / 2) / L.k
    const stage = efStage(L, { top: 74, bot: 30, pad: 8 })
    const g = efGeom(stage, { cw: 52, ch: 23.6 })
    const SW = swSolid(g, SLOT.sw)
    const pad = SW.w * 0.1
    if (sx > SW.x0 - pad && sx < SW.x1 + pad && sy > SW.y0 - pad && sy < SW.y1 + pad) toggleSwitch()
  }

  /* ---------------- Tab1 子项②：面板旋钮 / 档位 / 指南 ---------------- */
  function t1Pos(e) {
    const canvas = canvasRef.current
    if (!canvas) return null
    const rect = canvas.getBoundingClientRect()
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    if (!w || !h) return null
    const L = efLayout(w, h)
    return { x: (e.clientX - rect.left - w / 2) / L.k, y: (e.clientY - rect.top - h / 2) / L.k }
  }

  function t1Down(e) {
    const st = S.current
    if (st.tab !== 1 || st.sub !== 1) return
    const p = t1Pos(e)
    if (!p) return
    const a = (st.areas || []).find((q) => p.x >= q.x && p.x <= q.x + q.w && p.y >= q.y && p.y <= q.y + q.h)
    if (!a) return
    if (e.cancelable) e.preventDefault()
    if (e.pointerId !== undefined && e.currentTarget.setPointerCapture) {
      try { e.currentTarget.setPointerCapture(e.pointerId) } catch (err) { /* 老浏览器无捕获 */ }
    }
    if (a.kind === 'knob') {
      st.dragKnob = a
      setKnobRatio(st.osc, a.key, clamp(1 - (p.y - a.top) / (a.bot - a.top), 0, 1))
    } else if (a.fn) {
      a.fn()
    }
    lastKey.current = ''
    bump((v) => v + 1)
  }

  function t1Move(e) {
    const st = S.current
    if (!st.dragKnob) return
    const p = t1Pos(e)
    if (!p) return
    const a = st.dragKnob
    setKnobRatio(st.osc, a.key, clamp(1 - (p.y - a.top) / (a.bot - a.top), 0, 1))
    if (e.cancelable) e.preventDefault()
    lastKey.current = ''
  }

  function t1Up() {
    const st = S.current
    if (!st.dragKnob) return
    st.dragKnob = null
    lastKey.current = ''
    bump((v) => v + 1)
  }

  function chooseSub(k) {
    const st = S.current
    st.sub = k
    st.dragKnob = null
    if (k === 0) {
      st.t = st.step === 0 ? DUR[0] : st.t
      st.run = false
    }
    lastKey.current = ''
    bump((v) => v + 1)
  }

  function changeTab(t) {
    const st = S.current
    st.tab = t
    if (t === 1 && st.sub === 0) {
      st.t = DUR[st.step]
      st.run = false
    }
    st.dragKnob = null
    lastKey.current = ''
    setTabState(t)
    bump((v) => v + 1)
  }

  function resetAll() {
    const st = S.current
    st.sub = 0
    st.step = 0
    st.t = 0
    st.run = true
    st.dinged = false
    st.Ua = DF.UA_DEFAULT
    st.Ud = DF.UD_DEFAULT
    st.scopeN = 2
    Object.assign(st.osc, OSC_INIT)
    st.oscT = 0
    st.p3 = 0
    st.princX = 'saw'
    st.dragKnob = null
    st.stage = 1
    st.inst = { tube: false, hv: false, dsrc: false, meter: false, sw: false, wire: false }
    st.closed = false
    st.t2Ua = DF.UA_DEFAULT
    st.t2Ud = DF.UD_DEFAULT
    st.records = []
    st.msg = ''
    lastKey.current = ''
    bump((v) => v + 1)
  }

  /* ---------------- 派生 UI 值 ---------------- */
  const st = S.current
  const sub = st.sub
  const step = st.step
  const done = st.run && st.t >= DUR[step]
  const running = sub === 0 && st.run && !done
  const r1 = deflect(st.Ua, step <= 1 ? 0 : st.Ud)
  const cnt = Object.values(st.inst).filter(Boolean).length
  const r2 = deflect(st.t2Ua, Math.abs(st.t2Ud))
  /* 与画面同源：只有 6 件装齐 + 合闸 + 没打板，屏上才有亮点（DOM 钩子也给空串，避免脚本读到「不存在的读数」） */
  const t2Lit = st.closed && cnt === 6 && !r2.hit
  const oscM = oscModel(st.osc)
  const oscCur = oscGuideStep(st.osc, oscM)

  const liveItems = tab === 2
    ? [['Uₐ', `${(st.t2Ua / 1000).toFixed(2)} kV`, DFC.accel, 'ua'], ['U_d', `${st.t2Ud} V`, DFC.field, 'ud'], ['屏上 Y', r2.hit ? '打板' : fmtMm(r2.Ymm * (st.t2Ud >= 0 ? 1 : -1)), r2.hit ? EFC.pos : DFC.phosphor, 'y']]
    : sub === 1
      ? [
        ['f扫描', oscM.fScan > 0 ? `${oscM.fScan.toFixed(1)} Hz` : '外X', EFC.cyan, 'fscan'],
        ['每屏', st.osc.atten === 4 && oscM.n > 0 ? `${oscM.n.toFixed(2)} 个` : '—', DFC.phosphor, 'n'],
        ['状态', !st.osc.power ? '关机' : st.osc.warm < 1 ? '预热' : !oscM.internal ? '无信号' : oscM.noSeq ? '无扫描' : oscM.stable ? '稳定' : '滚动', !st.osc.power || !oscM.stable ? EFC.amber : EFC.green, 'st'],
      ]
      : sub === 2
        ? [
          ['每屏', `${st.scopeN} 个`, DFC.phosphor, 'n'],
          ['X 输入', st.princX === 'saw' ? '锯齿' : '正弦', EFC.cyan, 'xm'],
          ['扫描周期', `${(1 / scanFreq(st.scopeN) * 1000).toFixed(1)} ms`, EFC.green, 'tp'],
        ]
        : (step === 0
          ? [['Uₐ', `${(st.Ua / 1000).toFixed(2)} kV`, DFC.accel, 'ua'], ['U_d', '0 V', DFC.field, 'ud'], ['状态', '未偏转', DFC.beam, 'y']]
          : step === 1
            ? [['Uₐ', `${(st.Ua / 1000).toFixed(2)} kV`, DFC.accel, 'ua'], ['v₀', fmtSpeed(v0Of(st.Ua)), DFC.beam, 'v0'], ['t₁', `${(r1.t1 * 1e9).toFixed(2)} ns`, EFC.cyan, 't1']]
            : step === 2
              ? [['U_d', `${st.Ud} V`, DFC.field, 'ud'], ['y₁', fmtMm(r1.y1mm), DFC.phosphor, 'y1'], ['屏上 Y', fmtMm(r1.Ymm), DFC.phosphor, 'y']]
              : [['f信号', `${DF.F_SIGNAL} Hz`, DFC.field, 'fs'], ['f扫描', `${scanFreq(st.scopeN).toFixed(1)} Hz`, DFC.beam, 'fscan'], ['每屏', `${st.scopeN} 个周期`, DFC.phosphor, 'n']])

  function oscPatch(fn) {
    fn(S.current.osc)
    lastKey.current = ''
    bump((v) => v + 1)
  }

  const ctrlRow = tab === 2
    ? (
      <div style={styles.ctrlRow}>
        <button type="button" data-act="toggle" style={{ ...styles.ctrlBtn, ...styles.ctrlGo }} onClick={toggleSwitch}>
          {st.closed ? '断开开关' : '合闸'}
        </button>
        <button type="button" data-act="ua-down" style={styles.ctrlBtn} onClick={() => stepUa(-1)}>Uₐ −</button>
        <button type="button" data-act="ua-up" style={styles.ctrlBtn} onClick={() => stepUa(+1)}>Uₐ ＋</button>
        <button type="button" data-act="ud-down" style={styles.ctrlBtn} onClick={() => stepUd(-1)}>U_d −</button>
        <button type="button" data-act="ud-up" style={styles.ctrlBtn} onClick={() => stepUd(+1)}>U_d ＋</button>
        <button type="button" data-act="record" style={{ ...styles.ctrlBtn, ...styles.ctrlGo }} onClick={record}>＋ 记录</button>
        <button type="button" data-act="clear" style={styles.ctrlBtn} onClick={clearRecords}>清空</button>
      </div>
    )
    : sub === 1
      ? (
        <div style={styles.ctrlRow}>
          <button type="button" data-act="osc-power" style={styles.ctrlBtn} onClick={() => oscPatch((o) => { o.power = !o.power; o.warm = 0 })}>
            {st.osc.power ? '关电源' : '开电源'}
          </button>
          <button type="button" data-act="atten" style={styles.ctrlBtn} onClick={() => oscPatch((o) => { o.atten = (o.atten + 1) % ATTEN_LABELS.length })}>
            衰减 {ATTEN_LABELS[st.osc.atten]} →
          </button>
          <button type="button" data-act="scan" style={styles.ctrlBtn} onClick={() => oscPatch((o) => { o.scan = (o.scan + 1) % SCAN_LABELS.length })}>
            扫描 {SCAN_LABELS[st.osc.scan]} →
          </button>
          <button type="button" data-act="acdc" style={styles.ctrlBtn} onClick={() => oscPatch((o) => { o.acdc = o.acdc === 'DC' ? 'AC' : 'DC' })}>
            耦合 {st.osc.acdc}
          </button>
        </div>
      )
      : sub === 2
        ? (
          <div style={styles.ctrlRow}>
            {[1, 2, 3].map((n) => (
              <button key={n} type="button" data-ctrl="n" data-n={n} style={{ ...styles.ctrlBtn, ...(st.scopeN === n ? styles.ctrlOn : null) }} onClick={() => setScope(n)}>
                {`每屏 ${n} 个`}
              </button>
            ))}
            <button type="button" data-act="xmode" style={{ ...styles.ctrlBtn, ...(st.princX === 'sin' ? styles.ctrlOn : null) }} onClick={() => { S.current.princX = st.princX === 'saw' ? 'sin' : 'saw'; lastKey.current = ''; bump((v) => v + 1) }}>
              X 用{st.princX === 'saw' ? '正弦' : '锯齿'}
            </button>
          </div>
        )
        : (
          <div style={styles.ctrlRow}>
            {step === 3 && (
              <>
                {[1, 2, 3].map((n) => (
                  <button key={n} type="button" data-ctrl="n" data-n={n} style={{ ...styles.ctrlBtn, ...(st.scopeN === n ? styles.ctrlOn : null) }} onClick={() => setScope(n)}>
                    {`每屏 ${n} 个`}
                  </button>
                ))}
                <span style={styles.hintInline}>扫描周期 = {st.scopeN} × 信号周期 ⇒ 屏上 {st.scopeN} 个波形</span>
              </>
            )}
            {step !== 3 && <span style={styles.hintInline}>{step === 2 ? `U_d 固定在 ${DF.UD_DEFAULT} V；到 Tab2 可自己调到 ±${DF.UD_MAX} V` : '点右边橙色按钮，看这一步的分步演示'}</span>}
          </div>
        )

  const primaryLabel = tab === 2
    ? '▶ 演示'
    : sub === 1
      ? (st.osc.power && st.osc.atten === 4 ? '↺ 复位到开机前' : '▶ 按 8 步指南开机')
      : sub === 2
        ? '▶ 再看一遍扫描'
        : (!st.run ? LESSON.primaryIdle[step] : done ? LESSON.primaryDone[step] : '正在演示：看左边画布…')

  const subSteps = sub === 0 ? LESSON.steps[step] : sub === 1 ? LESSON_OSC.steps : LESSON_PRINC.steps
  const subNotes = sub === 0 ? LESSON.notes[step] : sub === 1 ? LESSON_OSC.notes : LESSON_PRINC.notes
  const subConcl = sub === 0 ? LESSON.conclusion[step] : sub === 1 ? LESSON_OSC.conclusion : LESSON_PRINC.conclusion
  const subCanvasNote = sub === 0 ? STEP_CANVAS[step] : sub === 1 ? LESSON_OSC.canvas : LESSON_PRINC.canvas

  const stageBtns = ['① 组装', '② 通电调 Uₐ', '③ 加 U_d 读 Y']

  return (
    <SceneShell title="带电粒子在电场中的偏转" tab={tab} onTabChange={changeTab} onReset={resetAll} tab1Label={TAB1} tab2Label={TAB2}>
      {tab === 1 ? (
        <div style={styles.mainCol}>
          <div className="dm-diff" style={{ ...styles.workspace, ...(compact && portrait ? styles.workspaceStack : null) }}>
            <div className="dm-demo" style={{ ...styles.demoPane, ...(compact && portrait ? styles.demoPaneStack : null) }}>
              <div style={styles.subRow}>
                {SUB_TABS.map((s) => (
                  <button key={s.k} type="button" data-sub={s.k} style={{ ...styles.subBtn, ...(sub === s.k ? styles.subOn : null) }} onClick={() => chooseSub(s.k)}>
                    {compact ? s.short : s.full}
                  </button>
                ))}
                <span style={styles.subHint}>
                  {sub === 0 ? '四步：认识 → 加速 → 偏转 → 示波器' : sub === 1 ? '拖旋钮 / 点档位，屏上即时变化' : 'n = 每屏周期数，X 可换正弦'}
                </span>
              </div>
              {compact && sub === 0 && (
                <div className="sh-step-rail" style={styles.railRow}>
                  {STEPS.map((item, i) => (
                    <button key={item.short} type="button" data-step={i} style={{ ...styles.railBtn, ...(i === step ? styles.railOn : null) }} onClick={() => chooseStep(i)}>
                      {item.short}
                    </button>
                  ))}
                  <button type="button" data-act="primary" style={{ ...styles.railBtn, ...styles.railGo, ...(running ? styles.busy : null) }} disabled={running} onClick={primaryFn}>
                    {running ? '演示中…' : done ? '↺ 再演示' : '▶ 演示'}
                  </button>
                </div>
              )}
              <div style={styles.canvasWrap}>
                <canvas
                  ref={canvasRef}
                  style={{ ...styles.canvasAbs, touchAction: sub === 1 ? 'none' : 'auto' }}
                  data-sub={sub}
                  data-step={step}
                  data-t={st.t.toFixed(2)}
                  data-done={sub === 0 && done ? '1' : '0'}
                  data-run={st.run ? '1' : '0'}
                  data-ua={st.Ua}
                  data-ud={step <= 1 ? 0 : st.Ud}
                  data-v0={v0Of(st.Ua).toExponential(3)}
                  data-y1={r1.y1mm.toFixed(3)}
                  data-y={r1.Ymm.toFixed(3)}
                  data-n={st.scopeN}
                  data-fscan={scanFreq(st.scopeN).toFixed(3)}
                  data-osc-power={st.osc.power ? '1' : '0'}
                  data-osc-atten={st.osc.atten}
                  data-osc-scan={st.osc.scan}
                  data-osc-fine={st.osc.fine.toFixed(2)}
                  data-osc-fs={oscM.fScan.toFixed(2)}
                  data-osc-n={oscM.n.toFixed(3)}
                  data-osc-stable={oscM.stable ? '1' : '0'}
                  data-osc-guide={oscCur}
                  data-bright={st.osc.bright.toFixed(2)}
                  data-focus={st.osc.focus.toFixed(2)}
                  data-acdc={st.osc.acdc}
                  data-xmode={st.princX}
                  onPointerDown={t1Down}
                  onPointerMove={t1Move}
                  onPointerUp={t1Up}
                  onPointerCancel={t1Up}
                  onPointerLeave={t1Up}
                />
              </div>
            </div>

            <aside className="scene-side" data-mp-keep="1" style={{ ...styles.side, ...(compact ? (portrait ? styles.sideStack : styles.sideCompact) : null) }}>
              <div style={styles.sideScroll}>
                <div style={styles.panelHead}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ ...styles.panelTitle, fontSize: compact ? 14.5 : 16.4, whiteSpace: 'nowrap' }}>{compact ? '带电粒子偏转' : '⚡ 带电粒子在电场中的偏转'}</div>
                    <div style={{ ...styles.panelSub, fontSize: compact ? 10 : 12.5, whiteSpace: 'nowrap' }}>{compact ? 'Y = U_d·L(L+2L′)/(4dUₐ)' : RIGHT_TIP}</div>
                  </div>
                  {!compact && <span style={styles.badge}>电学 · 实验课</span>}
                </div>

                {!compact && sub === 0 && (
                  <div style={styles.stepRow}>
                    {STEPS.map((item, i) => (
                      <button key={item.short} type="button" data-step-btn={i} style={i === step ? styles.stepOn : styles.stepBtn} onClick={() => chooseStep(i)}>
                        {item.short}
                      </button>
                    ))}
                  </div>
                )}

                {/* 手机横屏（compact）子项①的分步演示在顶栏步骤条已有唯一 ▶ 演示入口，不再重复；子项②/③仍用右侧按钮 */}
                {!(compact && sub === 0) && (
                  <div style={styles.btnRow}>
                    <button type="button" data-act="primary-side" style={{ ...styles.primaryBtn, ...(running ? styles.busy : null) }} disabled={running} onClick={primaryFn}>
                      {primaryLabel}
                    </button>
                  </div>
                )}
                {ctrlRow}

                <div style={styles.liveRow}>
                  {liveItems.map(([k, v, c, id]) => (
                    <div key={k} data-live={id} style={styles.liveChip}>
                      <span style={styles.liveK}>{k}</span>
                      <b style={{ ...styles.liveV, color: c }}>{v}</b>
                    </div>
                  ))}
                </div>

                <div style={styles.canvasNote}>{subCanvasNote}</div>

                <Section title="实验目的" color="#1565C0"><RichText text={LESSON.purpose} /></Section>
                <Section title="实验原理" color="#6A1B9A"><RichText text={LESSON.principle} /></Section>
                <Section title="实验器材" color="#0277BD"><RichText text={LESSON.apparatus} /></Section>
                <Section title="操作步骤" color="#2E7D32">
                  <ol style={styles.ol}>
                    {subSteps.map((line, i) => <li key={i}><RichText text={line} /></li>)}
                  </ol>
                </Section>
                <Section title="注意事项" color="#C62828">
                  <ul style={styles.ul}>
                    {subNotes.map((line, i) => <li key={i}><RichText text={line} /></li>)}
                  </ul>
                </Section>
                <Section title="实验结论" color="#E65100"><div><RichText text={subConcl} /></div></Section>
              </div>
            </aside>
          </div>
          <div style={styles.foot}>{compact ? FOOT_COMPACT : FOOT_FULL}</div>
        </div>
      ) : (
        <>
          {dragUI && (
            <div style={{
              position: 'fixed',
              left: Math.round(dragUI.x + 14),
              top: Math.round(dragUI.y + 12),
              zIndex: 999,
              pointerEvents: 'none',
              background: dragUI.over ? 'rgba(46,125,50,0.96)' : 'rgba(21,101,192,0.96)',
              color: '#fff',
              borderRadius: 9,
              padding: '5px 10px',
              fontSize: 11.6,
              fontWeight: 800,
              whiteSpace: 'nowrap',
              boxShadow: '0 6px 16px rgba(0,0,0,0.3)',
            }}
            >
              {NAMES[dragUI.key]}{dragUI.over ? '　松手就位 ✓' : '　拖到台面虚框'}
            </div>
          )}
          <div style={styles.mainCol}>
            <div className="dm-diff" style={{ ...styles.workspace, ...(compact && portrait ? styles.workspaceStack : null) }}>
              <div className="dm-demo" style={{ ...styles.demoPane, ...(compact && portrait ? styles.demoPaneStack : null) }}>
                <div style={styles.canvasWrap}>
                  <canvas
                    ref={canvasRef}
                    data-role="diy-canvas"
                    style={{ ...styles.canvasAbs, touchAction: 'none' }}
                    onPointerDown={tapCanvas}
                    data-stage={st.stage}
                    data-inst={cnt}
                    data-closed={st.closed ? 1 : 0}
                    data-ua={st.t2Ua}
                    data-ud={st.t2Ud}
                    data-y={t2Lit ? (r2.Ymm * (st.t2Ud >= 0 ? 1 : -1)).toFixed(3) : ''}
                    data-hit={r2.hit ? 1 : 0}
                    data-rec={st.records.length}
                  />
                </div>
              </div>

              <aside className="scene-side" data-mp-keep="1" style={{ ...styles.side, ...(compact ? (portrait ? styles.sideStack : styles.sideCompact) : null) }}>
                <div style={styles.sideScroll}>
                  <div style={styles.panelHead}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ ...styles.panelTitle, fontSize: compact ? 14.5 : 16.4, whiteSpace: 'nowrap' }}>🔧 自己动手</div>
                      <div style={{ ...styles.panelSub, fontSize: compact ? 10 : 12.5, whiteSpace: 'nowrap' }}>组装 → 通电 → 偏转</div>
                    </div>
                    {!compact && <span style={styles.badge}>示波管实验台</span>}
                  </div>

                  <div style={styles.stageRow}>
                    {stageBtns.map((label, i) => (
                      <button
                        key={label}
                        type="button"
                        data-stage-btn={i + 1}
                        style={{ ...styles.stageBtn, ...(st.stage === i + 1 ? styles.stageOn : null), ...(i + 1 > 1 && cnt < 6 ? styles.disabled : null) }}
                        disabled={i + 1 > 1 && cnt < 6}
                        onClick={() => {
                          S.current.stage = i + 1
                          if (i + 1 === 2 && cnt === 6) S.current.closed = true
                          lastKey.current = ''
                          bump((v) => v + 1)
                        }}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <div style={styles.subTitle}>器材区　{cnt}/6　（按住拖到台面虚框）</div>
                  {T2_KEYS.map((k, i) => (
                    <button
                      key={k}
                      type="button"
                      data-install={k}
                      style={{
                        ...styles.paletteItem,
                        ...(st.inst[k] ? styles.paletteOn : null),
                        touchAction: 'none',
                        userSelect: 'none',
                        cursor: st.inst[k] ? 'pointer' : 'grab',
                        opacity: dragUI && dragUI.key === k ? 0.45 : 1,
                      }}
                      onPointerDown={(e) => startDrag(k, e)}
                      onClick={() => {
                        if (performance.now() - lastDrop.current < 500) return
                        install(k)
                      }}
                      onDragStart={(e) => e.preventDefault()}
                    >
                      <span style={styles.paletteNo}>{st.inst[k] ? '✓' : i + 1}</span>
                      <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', minWidth: 0 }}>
                        <b style={{ fontSize: compact ? 11.6 : 12.6, color: st.inst[k] ? '#1B5E20' : '#37474F', whiteSpace: 'nowrap' }}>{INST_DESC[k].n}</b>
                        {!compact && <span style={{ fontSize: 10.6, color: '#78909C' }}>{INST_DESC[k].d}</span>}
                      </span>
                      <span style={{ marginLeft: 'auto', fontSize: compact ? 10.2 : 11, color: st.inst[k] ? '#2E7D32' : '#607D8B', whiteSpace: 'nowrap' }}>
                        {st.inst[k] ? (compact ? '已装' : '已装·点取下') : (compact ? '拖' : '⠿ 拖过去')}
                      </span>
                    </button>
                  ))}

                  {cnt < 6 && (
                    <div style={{ ...styles.tipBox, marginTop: 4 }}>
                      <b>怎么装</b>
                      <div>按住左边一件器材，拖到台面上的同名虚框里再松手 —— 落下就摆好，不用等。</div>
                      <div>导线没有虚框，直接点/拖都算装上；6 件齐了才能合闸。</div>
                    </div>
                  )}

                  <div style={styles.subTitle}>电源与开关（也可以点台面上的开关本体）</div>
                  {ctrlRow}

                  <div style={styles.readout} data-role="live">
                    <div><span>加速电压　</span><b style={{ color: '#6A1B9A' }}>{`${(st.t2Ua / 1000).toFixed(2)} kV`}</b><span>　v₀ = </span><b style={{ color: '#0277BD' }}>{fmtSpeed(v0Of(st.t2Ua))}</b></div>
                    <div><span>偏转电压　</span><b style={{ color: '#B26A00' }}>{`${st.t2Ud} V`}</b><span>　打板临界 = </span><b style={{ color: '#C62828' }}>{hitLimit(st.t2Ua).toFixed(0)} V</b></div>
                    <div><span>板内位移 y₁　</span><b style={{ color: '#2E7D32' }}>{fmtMm(r2.y1mm)}</b><span>　屏上 Y = </span><b style={{ color: '#2E7D32' }}>{r2.hit ? '打板' : fmtMm(r2.Ymm * (st.t2Ud >= 0 ? 1 : -1))}</b></div>
                  </div>

                  <div style={styles.recWrap}>
                    <table style={styles.recTable}>
                      <thead>
                        <tr>
                          <th style={styles.th}>#</th>
                          <th style={styles.th}>Uₐ</th>
                          <th style={styles.th}>U_d</th>
                          <th style={styles.th}>屏上 Y</th>
                        </tr>
                      </thead>
                      <tbody>
                        {st.records.length === 0 && (
                          <tr><td style={styles.td} colSpan={4}>还没有记录：调好一组，点「＋ 记录」</td></tr>
                        )}
                        {st.records.map((r0, i) => (
                          <tr key={i}>
                            <td style={styles.td}>{i + 1}</td>
                            <td style={styles.td}>{r0.ua}</td>
                            <td style={styles.td}>{r0.ud}</td>
                            <td style={styles.td}>{r0.y}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div style={styles.tipBox}>
                    <b>看结论</b>
                    <div>**Y ∝ U_d**：U_d 从 10 V 加到 30 V，屏上位移也变 3 倍</div>
                    <div>**Y ∝ 1/Uₐ**：Uₐ 从 400 V 提到 1200 V，Y 缩到 1/3</div>
                    <div>打板临界 **U_d = 0.08·Uₐ**：Uₐ = 400 V 时超过 32 V 就打板</div>
                    <div>示波器就是把这套装置装进真空管：Y 板看电压、X 板看时间</div>
                  </div>

                  <div style={styles.msgLine}>{st.msg || '①按住器材拖到台面虚框；②合闸调 Uₐ；③加 U_d 看亮点上下移动并读 Y'}</div>
                </div>
              </aside>
            </div>
            <div style={styles.foot}>{compact ? FOOT_COMPACT : FOOT_FULL}</div>
          </div>
        </>
      )}
    </SceneShell>
  )
}

/* ---------------- 小工具 ---------------- */
/** 第④步：光点在屏上走过的扫描相位（0~1，循环） */
function scopePhase(st) {
  const tt = st.run ? st.t : 0
  return (tt * 0.42) % 1
}

/**
 * 示波管剖面里的电子束折线
 *   dy   = 出板处的横向位移（px，向下为正；示意量，按 U_d/Uₐ 缩放）
 *   yScr = 打到屏上的高度（px，向下为正；**按真实 mm 折算**，屏上读数与网格一致）
 */
function beamPath(tg, dy, yScr) {
  const { cy, yb0, yb1, scr, K } = tg
  const pts = [{ x: K, y: cy }, { x: yb0, y: cy }]
  for (let i = 1; i <= 12; i += 1) {
    const u = i / 12
    pts.push({ x: yb0 + (yb1 - yb0) * u, y: cy + dy * u * u })
  }
  pts.push({ x: scr, y: yScr })
  return pts
}

/** 折线上按弧长比例取点 */
function pointOnPolyline(pts, f) {
  let total = 0
  for (let i = 1; i < pts.length; i += 1) total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y)
  let want = Math.max(0, Math.min(1, f)) * total
  for (let i = 1; i < pts.length; i += 1) {
    const d = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y)
    if (want <= d) {
      const u = d > 0 ? want / d : 0
      return { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * u, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * u }
    }
    want -= d
  }
  return pts[pts.length - 1]
}

function Section({ title, color, children }) {
  return (
    <div style={styles.section}>
      <div style={{ ...styles.sectionHead, color }}>{title}</div>
      <div style={styles.sectionBody}>{children}</div>
    </div>
  )
}

const styles = {
  /* .scene-main 是 flex 行容器：左右两栏 + 底部脚注必须一起包在同一个列容器里，
     否则脚注会被当成第三列，右侧多出一块空白区 */
  mainCol: { flex: 1, minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column' },
  workspace: { display: 'flex', flex: 1, minHeight: 0, gap: 8, padding: 8 },
  workspaceStack: { flexDirection: 'column' },
  demoPane: { flex: '1 1 62%', minWidth: 0, display: 'flex', flexDirection: 'column', minHeight: 0 },
  demoPaneStack: { flex: '1 1 46%' },
  canvasWrap: { position: 'relative', flex: '1 1 auto', minHeight: 0 },
  canvasAbs: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', display: 'block', borderRadius: 14, background: '#070D1A', boxShadow: '0 2px 12px rgba(30,60,90,0.10)' },
  side: { flex: '0 0 322px', minWidth: 264, maxWidth: 380, display: 'flex', flexDirection: 'column', background: '#fff', borderRadius: 12, border: '1px solid #e3e9ef', overflow: 'hidden' },
  sideCompact: { flex: '0 0 40%', minWidth: 210, maxWidth: '46%' },
  sideStack: { flex: '1 1 54%', maxWidth: 'none', width: '100%' },
  sideScroll: { overflowY: 'auto', padding: '10px 12px 14px', minHeight: 0 },
  railRow: { display: 'flex', gap: 6, padding: '4px 2px 6px', overflowX: 'auto', flexShrink: 0 },
  /* Tab1 三个子项（老版三栏）：演示区顶部一行，不与文字栏抢位 */
  subRow: { display: 'flex', alignItems: 'center', gap: 5, padding: '3px 2px 6px', overflowX: 'auto', flexShrink: 0 },
  subBtn: { flex: '0 0 auto', background: 'rgba(16,28,44,0.92)', color: '#9FB6CC', border: '1px solid rgba(120,170,215,0.34)', borderRadius: 13, padding: '4px 10px', fontSize: 11.6, fontWeight: 800, whiteSpace: 'nowrap', cursor: 'pointer' },
  subOn: { background: 'linear-gradient(180deg,#1E88E5,#1565C0)', color: '#fff', borderColor: '#64B5F6' },
  subHint: { marginLeft: 'auto', flex: '0 0 auto', color: 'rgba(214,232,250,0.90)', fontSize: 10.4, fontWeight: 700, whiteSpace: 'nowrap' },
  railBtn: { flex: '0 0 auto', background: '#fff', color: '#455A64', border: '1px solid #cfd8dc', borderRadius: 14, padding: '4px 9px', fontSize: 11, fontWeight: 700, whiteSpace: 'nowrap' },
  railOn: { background: '#0D47A1', color: '#fff', borderColor: '#0D47A1' },
  railGo: { background: '#2E7D32', color: '#fff', borderColor: '#2E7D32' },
  busy: { opacity: 0.6 },
  panelHead: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, marginBottom: 8 },
  panelTitle: { fontWeight: 800, color: '#102A43', letterSpacing: 0.2 },
  panelSub: { color: '#78909C', marginTop: 2 },
  badge: { background: '#E3F2FD', color: '#1565C0', borderRadius: 10, padding: '2px 8px', fontSize: 10.5, fontWeight: 700, whiteSpace: 'nowrap' },
  stepRow: { display: 'flex', gap: 5, marginBottom: 8, flexWrap: 'wrap' },
  stepBtn: { flex: '1 1 auto', background: '#F5F7FA', color: '#546E7A', border: '1px solid #E0E6EC', borderRadius: 8, padding: '5px 6px', fontSize: 11, fontWeight: 700 },
  stepOn: { flex: '1 1 auto', background: '#1565C0', color: '#fff', border: '1px solid #1565C0', borderRadius: 8, padding: '5px 6px', fontSize: 11, fontWeight: 700 },
  btnRow: { marginBottom: 6 },
  primaryBtn: { width: '100%', background: '#FB8C00', color: '#fff', border: 'none', borderRadius: 9, padding: '9px 10px', fontSize: 12.6, fontWeight: 800, cursor: 'pointer' },
  ctrlRow: { display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 },
  ctrlBtn: { flex: '1 1 auto', background: '#F5F7FA', color: '#37474F', border: '1px solid #DDE4EA', borderRadius: 8, padding: '7px 8px', fontSize: 11.6, fontWeight: 700, cursor: 'pointer' },
  ctrlOn: { background: '#1565C0', borderColor: '#1565C0', color: '#fff' },
  ctrlGo: { background: '#1E88E5', borderColor: '#1E88E5', color: '#fff' },
  hintInline: { fontSize: 11.2, color: '#78909C', lineHeight: 1.5 },
  liveRow: { display: 'flex', gap: 6, marginBottom: 10 },
  liveChip: { flex: 1, background: '#0F1B2C', borderRadius: 9, padding: '6px 8px', display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 },
  liveK: { fontSize: 9.6, color: 'rgba(198,218,240,0.7)' },
  liveV: { fontSize: 13, fontFamily: MONO, whiteSpace: 'nowrap' },
  canvasNote: { fontSize: 11.2, color: '#546E7A', lineHeight: 1.55, background: '#F2F7FC', borderLeft: '3px solid #90CAF9', borderRadius: 6, padding: '6px 8px', marginBottom: 8 },
  section: { borderTop: '1px solid #EDF1F5', paddingTop: 8, marginTop: 8 },
  sectionHead: { fontSize: 12.2, fontWeight: 800, marginBottom: 4 },
  sectionBody: { fontSize: 11.8, color: '#37474F', lineHeight: 1.62 },
  ol: { margin: 0, paddingLeft: 18 },
  ul: { margin: 0, paddingLeft: 16 },
  stageRow: { display: 'flex', gap: 5, marginBottom: 9, flexWrap: 'wrap' },
  stageBtn: { flex: '1 1 auto', background: '#F5F7FA', color: '#546E7A', border: '1px solid #E0E6EC', borderRadius: 8, padding: '6px 5px', fontSize: 11, fontWeight: 700, whiteSpace: 'nowrap' },
  stageOn: { background: '#00897B', color: '#fff', borderColor: '#00897B' },
  disabled: { opacity: 0.45 },
  subTitle: { fontSize: 11.4, fontWeight: 800, color: '#546E7A', margin: '2px 0 5px' },
  paletteItem: { width: '100%', display: 'flex', alignItems: 'center', gap: 8, background: '#FAFCFE', border: '1px solid #E3E9EF', borderRadius: 9, padding: '6px 8px', marginBottom: 5, cursor: 'pointer', textAlign: 'left' },
  paletteOn: { background: '#E8F5E9', borderColor: '#A5D6A7' },
  paletteNo: { width: 18, height: 18, borderRadius: 9, background: '#ECEFF1', color: '#546E7A', fontSize: 10.5, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  readout: { background: '#F7FAFC', border: '1px dashed #CFD8DC', borderRadius: 9, padding: '7px 9px', fontSize: 11.6, color: '#37474F', display: 'flex', flexDirection: 'column', gap: 3, marginBottom: 8 },
  recWrap: { overflowX: 'auto', marginBottom: 8 },
  recTable: { width: '100%', borderCollapse: 'collapse', fontSize: 11 },
  th: { textAlign: 'left', padding: '4px 6px', background: '#EEF3F7', color: '#546E7A', fontWeight: 800, borderBottom: '1px solid #DDE4EA', whiteSpace: 'nowrap' },
  td: { padding: '4px 6px', borderBottom: '1px solid #F0F4F7', color: '#37474F', whiteSpace: 'nowrap' },
  tipBox: { background: '#FFF8E1', border: '1px solid #FFE082', borderRadius: 9, padding: '7px 9px', fontSize: 11.2, color: '#5D4037', lineHeight: 1.6, marginBottom: 8 },
  msgLine: { fontSize: 11.2, color: '#607D8B', lineHeight: 1.5, marginTop: 4 },
  foot: { padding: '5px 12px', background: '#F5F7FA', borderTop: '1px solid #e3e9ef', fontSize: 11, color: '#607D8B' },
}