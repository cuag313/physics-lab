import { useEffect, useRef, useState } from 'react'
import SceneShell from '../ui/SceneShell'
import { useCompactUI } from '../utils/compactUI'
import { THERMAL_HANDS_ON } from './thermalLessons'
import NbPhaseChangeLab from './NbPhaseChangeLab'
import { chip } from './brownianRig'
import {
  RIG,
  drawIronStand,
  drawGauze,
  drawBeaker,
  drawThermometer,
  drawBurner,
  drawFlame,
  drawTestTubeReal,
  drawPaperLid,
  drawClampBlock,
} from './thermalRig'
import {
  drawIceChunks,
  drawBoilingBubbles,
  drawSteam,
  drawGlassPlate,
  drawIodineHammer,
  drawTTCurve,
} from './phaseChangeRig'
import { drawPhaseSummary } from './phaseChangeSummary'

/**
 * PhaseChangeScene — 物态变化综合
 *
 * Tab1 三步全景（器材画法与「熔化 / 沸腾」同一套 thermalRig + 轻微俯视偏右透视）：
 *   ① 熔化·凝固：碎冰装试管、插进盛水烧杯水浴加热 → 0 ℃ 平台（固液共存）→ 化成水再升温；
 *      改成冷却 → 水降到 0 ℃ 又出现平台（凝固），说明晶体熔点 = 凝固点。
 *   ② 汽化·液化：水加热到 100 ℃ 沸腾，气泡上升变大、水面翻腾；
 *      杯口斜放一块冷玻璃片，白气遇冷液化成小水珠挂在玻璃片下表面。
 *   ③ 升华·凝华：碘锤放进热水（≤100 ℃，低于碘熔点 113.7 ℃），碘颗粒直接变成紫色碘蒸气；
 *      取出放进冰水（0 ℃，杯里浮冰 → 冰水混合物），蒸气又直接凝华成针状碘晶体 —— 全程不出现液态碘。
 *
 * Tab2 自己动手：碘锤实验（NbPhaseChangeLab）。
 */

const DESIGN_W = 680
const DESIGN_H = 420
const BENCH = 150
const SC = 1.0

/* 状态条宽度跟着字数走，短句不再拉成一条空长条 */
const autoW = (text, fs, lo, hi) => Math.min(hi, Math.max(lo, text.length * fs * 1.02 + 28))

const STEPS = [
  { short: '① 熔化·凝固', tiny: '① 熔化', name: '冰 ⇄ 水' },
  { short: '② 汽化·液化', tiny: '② 汽化', name: '水 ⇄ 水蒸气' },
  { short: '③ 升华·凝华', tiny: '③ 升华', name: '碘 ⇄ 碘蒸气' },
  { short: '④ 知识总表', tiny: '④ 总表', name: '六种变化' },
]

const STEP_GUIDE = {
  0: [
    '碎冰装进试管，试管插进盛水的烧杯做水浴；温度计玻璃泡全埋进碎冰，不碰管壁和管底。',
    '点燃酒精灯加热烧杯里的水（水浴受热均匀、升温平缓），冰吸热升温，曲线一路升高。',
    '升到 0 ℃ 后温度不再上升，出现一段平台：冰在熔化，管里冰水共存。',
    '冰全部化成水后温度又上升；换成冰盐水冷却，降到 0 ℃ 又出现平台：水在凝固。',
  ],
  1: [
    '烧杯装水，温度计浸入水中，用酒精灯外焰加热。',
    '水温升到 100 ℃ 时开始沸腾：气泡从杯底冒出、上升途中越变越大，到水面破裂。',
    '继续加热，温度一直停在 100 ℃ —— 曲线出现沸腾平台。',
    '杯口斜放一块冷玻璃片，升起的“白气”遇冷液化成小水珠挂在玻璃片下表面。',
  ],
  2: [
    '碘锤是密封的玻璃管，底部装着暗紫色的固态碘颗粒。',
    '把碘锤放进热水（约 96 ℃，低于碘的熔点 113.7 ℃）。',
    '管内很快充满紫色气体，碘颗粒变少 —— 固态碘直接升华成碘蒸气（吸热）。',
    '取出放进冰水（0 ℃），紫色变淡、内壁长出针状晶体 —— 碘蒸气直接凝华（放热），全程没有液态碘。',
  ],
  3: [
    '先看左边的三态图：只有三条路 —— 固⇄液、液⇄气、固⇄气，六个名字都挂在这三条路上。',
    '再看右边的总表：每个变化对应“方向 + 吸放热 + 生活实例”，吸热三个（熔化、汽化、升华），放热三个（凝固、液化、凝华）。',
    '晶体与非晶体的区别只在“有没有平台”：冰、海波等晶体有熔点，松香、玻璃等非晶体温度一直升高。',
    '把现象往回套：雾、露、白气是液化（气→液）；雪、霜、冰花是凝华（气→固）。',
  ],
}

const STEP_NOTES = {
  0: [
    '温度计玻璃泡全部埋进碎冰中，不碰试管壁、试管底。',
    '晶体熔化时吸热但温度不变，此时是固液共存状态。',
    '同一种晶体，熔点与凝固点相同，都是 0 ℃（冰）。',
  ],
  1: [
    '沸腾要同时满足两个条件：温度达到沸点 + 继续吸热。',
    '“白气”是小水珠，不是水蒸气；水蒸气是无色看不见的。',
    '液化有两种办法：降低温度、压缩体积。',
  ],
  2: [
    '热水温度不会超过 100 ℃，低于碘的熔点 113.7 ℃，所以碘不可能先熔化。',
    '碘锤必须密封，碘蒸气有刺激性，实验在通风处进行。',
    '升华吸热、凝华放热：干冰、樟脑丸变小是升华，霜、冰花是凝华。',
  ],
  3: [
    '只有一个标准大气压下才是 100 ℃：气压变化，沸点也跟着变。',
    '“白气”不是水蒸气：水蒸气无色看不见，白气是水蒸气液化成的小水珠。',
    '三个“吸热”里，熔化和汽化都要经过液态，升华直接从固态跳到气态。',
  ],
}

const STEP_TIP = {
  0: '0 ℃ 的两段平台：升温时是熔化（吸热），降温时是凝固（放热）。',
  1: '沸腾时持续吸热、温度不变；杯口“白气”遇冷液化成水珠。',
  2: '固态碘 ⇄ 紫色碘蒸气，中间没有液态 —— 升华吸热、凝华放热。',
  3: '六种变化就三条路：熔化⇄凝固（0 ℃）、汽化⇄液化（100 ℃）、升华⇄凝华（如碘）。',
}

const STEP_CONCLUSION = {
  0: '晶体熔化时吸热但温度保持在熔点不变，凝固时放热但温度保持在凝固点不变；同种晶体熔点等于凝固点。非晶体没有固定熔点，熔化时温度一直升高。',
  1: '汽化（蒸发、沸腾）吸热，液化放热。液体沸腾时吸热但温度保持在沸点不变；降低温度或压缩体积都能使气体液化。',
  2: '升华是固态直接变成气态，吸热；凝华是气态直接变成固态，放热。升华和凝华都不经过液态。',
  3: '熔化、汽化、升华吸热，凝固、液化、凝华放热；晶体有固定熔点（冰 0 ℃），液体有固定沸点（水 100 ℃，标准大气压）；晶体熔化与液体沸腾时吸热但温度不变。',
}

const ACCENT = ['#1565C0', '#C62828', '#7B1FA2', '#00695C']

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

/* 温度显示：避免出现 "-0.0 ℃" */
const fmtT = v => (Math.abs(v) < 0.05 ? '0.0' : v.toFixed(1))

export default function PhaseChangeScene() {
  const canvasRef = useRef(null)
  const animRef = useRef(null)

  const S = useRef({
    tab: 1,
    step: 0,
    clock: 0,
    t: 0,
    /* ① 熔化 / 凝固 */
    temp: -12,
    melt: 0,
    heating: false,
    started: false,
    /* 加热到 26 ℃ 自动停火：曲线在 26 ℃ 收尾，不能再拉出一段“假平台” */
    capStop: false,
    /* 水浴温度：烧杯里的水／冰盐水，与试管里的探头温度分开记 */
    bathT: 22,
    /* ② 沸腾 / 液化 */
    drops: 0,
    boiled: 0,
    paused: false,
    /* ③ 碘锤 */
    iod: 'idle',
    vapor: 0,
    crystals: 0,
    move: 0,
    /* 曲线数据（每步各一条） */
    data0: [],
    data1: [],
    lastRec: 0,
  })

  const [tab, setTab] = useState(1)
  const compact = useCompactUI()
  const [, setUi] = useState(0)
  const bump = () => setUi(v => v + 1)
  const lastUiAt = useRef(0)


  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    const R = { W: 0, H: 0, k: 1 }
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

    let last = performance.now()
    const loop = (now) => {
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      const s = S.current
      s.clock = now / 1000
      tick(s, dt)
      draw(ctx, R)
      /* 右侧读数卡与画面上的状态胶囊要同一时刻：刷新间隔压到 70 ms，
         相变那一瞬两者也不会一个写"固液共存"、一个写"固态" */
      if (now - lastUiAt.current > 70) { lastUiAt.current = now; bump() }
      animRef.current = requestAnimationFrame(loop)
    }
    animRef.current = requestAnimationFrame(loop)

    window.addEventListener('resize', resize)
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => resize()) : null
    if (ro) ro.observe(canvas)
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current)
      window.removeEventListener('resize', resize)
      if (ro) ro.disconnect()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* ---------------- 物理 ---------------- */
  function tick(s, dt) {
    if (s.step === 3) return
    if (s.step === 0) tickMelt(s, dt)
    else if (s.step === 1) tickBoil(s, dt)
    else tickIodine(s, dt)

    if (s.started && s.step < 2 && s.t - s.lastRec >= 0.25) {
      s.lastRec = s.t
      const arr = s.step === 0 ? s.data0 : s.data1
      if (arr.length < 1400) arr.push({ t: s.t, temp: s.temp })
    }
  }

  function tickMelt(s, dt) {
    /* 到 26 ℃ 就自动停火：t 不再前进 → 曲线在该点收尾，不会画出第二段平台 */
    if (s.capStop) return
    if (s.started) s.t += dt
    /* 水浴温度：加热时升到 94 ℃，换冰盐水后掉到 −14 ℃ */
    const bathTarget = s.heating ? 94 : (s.started ? -14 : 22)
    s.bathT += (bathTarget - s.bathT) * Math.min(1, dt * 0.55)
    /* 三段清晰可读：
       ① 冰升温（−12 → 0，一直往上涨，不能停）
       ② 0 ℃ 平台：冰在熔化，温度不变、冰量减少、水量增加
       ③ 全化成水后再升温（0 → 26，可见温度继续爬升），到 26 ℃ 自动停火 */
    if (s.heating) {
      if (s.melt <= 0.001 && s.temp < 0) s.temp = Math.min(0, s.temp + 2.6 * dt)
      else if (s.melt < 1) { s.melt = Math.min(1, s.melt + dt / 8); s.temp = 0 }
      else if (s.temp < 26) s.temp = Math.min(26, s.temp + 2.0 * dt)
      else s.capStop = true
    } else {
      /* 换成冰盐水冷却，降温比升温快一些 */
      if (s.melt >= 0.999 && s.temp > 0) s.temp = Math.max(0, s.temp - 3.0 * dt)
      else if (s.melt > 0) { s.melt = Math.max(0, s.melt - dt / 9); s.temp = 0 }
      else if (s.started) s.temp = Math.max(-6, s.temp - 1.4 * dt)
    }
  }

  function tickBoil(s, dt) {
    if (s.started) s.t += dt
    if (s.heating && !s.paused) {
      if (s.temp < 100) s.temp = Math.min(100, s.temp + 3.2 * dt)
      if (s.temp >= 99.9) {
        s.drops = Math.min(1, s.drops + dt / 7)
        s.boiled = Math.min(0.85, s.boiled + dt / 34)
      }
    } else {
      s.temp = Math.max(22, s.temp - 0.5 * dt)
      s.drops = Math.max(0, s.drops - dt / 26)
    }
  }

  function tickIodine(s, dt) {
    s.t += dt
    if (s.iod === 'idle') return
    if (s.iod === 'hot') {
      s.vapor = Math.min(1, s.vapor + dt / 7)
      s.crystals = Math.max(0, s.crystals - dt / 6)
    } else {
      s.vapor = Math.max(0, s.vapor - dt / 8)
      s.crystals = Math.min(1, s.crystals + dt / 7)
    }
    const want = s.iod === 'cold' ? 1 : 0
    s.move += (want - s.move) * Math.min(1, dt * 2.8)
    if (Math.abs(want - s.move) < 0.004) s.move = want
  }

  /* 状态判定留 2% 的回滞：画布 60 fps、右侧读数卡 70 ms 刷一次，
     阈值卡在 0/1 上时两者会一个写"固液共存"、一个写"固态"，差一帧就露馅 */
  function meltPhase(s) {
    if (s.capStop) {
      return { state: '液态（水）', process: '26 ℃ 已停火', hot: false, stopped: true }
    }
    if (s.melt <= 0.02) {
      return { state: s.temp < -0.5 ? '固态（冰）' : '固态（冰）', process: s.heating ? '吸热升温' : '放热降温', hot: s.heating }
    }
    if (s.melt >= 0.98) {
      return { state: '液态（水）', process: s.heating ? '吸热升温' : '放热降温', hot: s.heating }
    }
    return {
      state: '固液共存',
      process: s.heating ? '熔化（吸热）' : '凝固（放热）',
      hot: s.heating,
      plateau: true,
    }
  }

  /* ---------------- 绘制 ---------------- */
  function draw(ctx, R) {
    const W = R.W
    const H = R.H
    ctx.clearRect(0, 0, W, H)
    ctx.fillStyle = '#F7FAFD'
    ctx.fillRect(0, 0, W, H)
    ctx.save()
    ctx.translate(W * 0.5, H * 0.5)
    if (S.current.step === 3) {
      drawPhaseSummary(ctx, { W, H, k: R.k })
      ctx.restore()
      return
    }
    drawBackdrop(ctx, W, H)
    if (S.current.step === 2) drawIodine(ctx, S.current, R)
    else drawMeltBoil(ctx, S.current, R)
    ctx.restore()
  }

  function drawBackdrop(ctx, W, H) {
    const halfW = Math.max(360, W * 0.5 + 40)
    const top = -Math.max(230, H * 0.5 + 40)
    const bot = Math.max(230, H * 0.5 + 40)

    const wg = ctx.createLinearGradient(0, top, 0, BENCH)
    wg.addColorStop(0, 'rgba(240,246,251,0.99)')
    wg.addColorStop(1, 'rgba(226,238,245,0.99)')
    ctx.fillStyle = wg
    ctx.fillRect(-halfW, top, halfW * 2, BENCH - top)

    const tg = ctx.createLinearGradient(0, BENCH, 0, bot)
    tg.addColorStop(0, 'rgba(206,224,234,0.99)')
    tg.addColorStop(0.4, 'rgba(214,230,239,0.92)')
    tg.addColorStop(1, 'rgba(226,238,244,0.7)')
    ctx.fillStyle = tg
    ctx.fillRect(-halfW, BENCH, halfW * 2, bot - BENCH)

    ctx.beginPath()
    ctx.moveTo(-halfW, BENCH)
    ctx.lineTo(halfW, BENCH)
    ctx.strokeStyle = 'rgba(255,255,255,0.92)'
    ctx.lineWidth = 2.2
    ctx.stroke()
    /* 台面前沿的一条暗边，让器材“落”在台面上 */
    ctx.beginPath()
    ctx.moveTo(-halfW, BENCH + 3)
    ctx.lineTo(halfW, BENCH + 3)
    ctx.strokeStyle = 'rgba(96,132,152,0.38)'
    ctx.lineWidth = 2.4
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(-halfW, BENCH + 1.6)
    ctx.lineTo(halfW, BENCH + 1.6)
    ctx.strokeStyle = 'rgba(120,150,164,0.28)'
    ctx.lineWidth = 1
    ctx.stroke()
  }

  /* ---- ①② 铁架台装置 ---- */
  function drawMeltBoil(ctx, s, R) {
    const step = s.step
    const halfH = R.H / 2
    const topY = -halfH + 16
    const bottomY = halfH - 26
    const curveX = Math.max(22, R.W / 2 - 322)
    const cx = -150
    const cy = BENCH - 139 * SC
    /* 试管与温度计都立在烧杯中央偏左：夹头、顶杆跟着它走 */
    const tubeX = -6
    /* 到 26 ℃ 自动停火 → 火焰跟着灭，不能出现“显示已停火、酒精灯还烧着” */
    const lit = step === 0 ? (s.heating && !s.capStop) : (s.heating && !s.paused)
    /* 顶杆只伸到温度计夹头，别留一截空横杆 */
    const RIG_THIS = {
      ...RIG,
      topBar: { ...RIG.topBar, x1: tubeX + 7, y: step === 0 ? -136 : RIG.topBar.y },
    }

    ctx.save()
    ctx.translate(cx, cy)
    ctx.scale(SC, SC)

    drawIronStand(ctx, {
      rig: RIG_THIS,
      jaw: step === 0 ? null : { x: tubeX, y: RIG.topBar.y + RIG.topBar.h / 2, rx: 12, ry: 5.5 },
    })
    drawBurner(ctx, { capOff: lit })
    drawGauze(ctx, 'back')

    /* 沸腾要「持续吸热」：撤火/暂停后水面立刻平静，只剩温度慢慢回落 */
    const boiling = step === 1 ? clamp((s.temp - 62) / 38, 0, 1) : 0
    const boilOn = step === 1 && s.heating && !s.paused && s.temp >= 99.9

    /* 250 mL 烧杯 Ø70×95 mm：本场景 16 单位 = 1 cm，宽 2×56 = 112、通高 152。
       ① 烧杯里装水做水浴，水面固定（碎冰装在试管里，不再直接倒进烧杯）；
       ② 直接给烧杯里的水加热，沸腾时水面随汽化下降 */
    const B = { ...RIG.beaker, rimY: -101.5, waterY: step === 0 ? -68 : -30 }
    const boilLevel = B.waterY + (B.bottomY - B.waterY) * 0.3 * (s.boiled || 0)
    const levelY = step === 0 ? B.waterY : boilLevel

    /* 试管 Ø15×100 mm → 24×160 单位；管里碎冰面随熔化下降，熔完只剩水 */
    const TUBE = { x: tubeX, halfW: 12, top: -146, bot: 14 }
    const ICE_TOP = -84

    drawBeaker(ctx, {
      beaker: B,
      hasWater: true,
      levelY,
      liquid: step === 0
        ? (s.started && !s.heating
          ? { top: 'rgba(188,222,242,0.95)', bot: 'rgba(104,166,202,0.96)' }
          : { top: 'rgba(208,236,250,0.92)', bot: 'rgba(124,186,218,0.95)' })
        : { top: 'rgba(214,240,252,0.92)', bot: 'rgba(146,206,232,0.96)' },
      decorate: step === 1
        ? (c) => {
          drawBoilingBubbles(c, {
            levelY,
            bottomY: B.bottomY,
            halfW: B.halfW,
            intensity: boilOn ? 1 : boiling * 0.6,
            clock: s.clock,
            phase: boilOn ? 'boil' : 'pre',
            bubbleSeed: 3,
          })
        }
        /* ① 停火后水浴换成冰盐水：水面浮一层碎冰，温度才降得到 0 ℃ 以下 */
        : ((s.started && !s.heating)
          ? (c) => {
            drawIceChunks(c, {
              levelY: B.waterY + 1,
              bottomY: B.waterY + 20,
              halfW: B.halfW - 8,
              melt: 0,
              iceTint: 0.3,
              chip: 0.62,
              count: 40,
            })
          }
          : null),
      /* ② 温度计直接插在烧杯的水里；① 的温度计画在试管里（见下） */
      tube: step === 1
        ? () => drawThermometer(ctx, {
          x: tubeX,
          temp: s.temp,
          labels: false,
          ticks: 'coarse',
          tMin: 0,
          tMax: 100,
        })
        : null,
    })

    if (step === 0) {
      /* 试管装碎冰 → 插进盛水烧杯做水浴；温度计玻璃泡全埋进碎冰、不碰管壁管底 */
      drawTestTubeReal(ctx, {
        ...TUBE,
        content: (c, g) => {
          /* 碎冰装到管的 2/3。热从管壁/管底进来，冰从下往上化：
             冰柱顶部固定在 ICE_TOP，冰底随熔化上移，化成的水积在管底（体积约 0.9 倍冰）。
             凝固时反过来：冰从水面往上涨，水越来越浅。 */
          const iceBot0 = g.bot - 3
          const H = iceBot0 - ICE_TOP
          /* 冰 + 水总高度按体积守恒：冰化成水只剩 0.9 倍体积，
             所以整柱顶面随熔化略降，冰层永远压在水的上表面：
             熔化时冰底往上升（水从下面涨），凝固时冰底往下长。 */
          const colTop = iceBot0 - H * (1 - s.melt * 0.1)
          const iceH = H * (1 - s.melt)
          const iceBot = colTop + iceH
          const waterTop = iceBot
          /* 冰化成的水：铺在管底，水面随熔化升高 */
          if (s.melt > 0.008) {
            c.beginPath()
            c.moveTo(g.x - g.halfW, waterTop)
            c.lineTo(g.x - g.halfW, g.bot - 7)
            c.quadraticCurveTo(g.x, g.bot + 1, g.x + g.halfW, g.bot - 7)
            c.lineTo(g.x + g.halfW, waterTop)
            c.closePath()
            c.fillStyle = 'rgba(150,204,232,0.92)'
            c.fill()
            /* 水面高光 */
            c.beginPath()
            c.moveTo(g.x - g.halfW, waterTop)
            c.quadraticCurveTo(g.x, waterTop + 2.6, g.x + g.halfW, waterTop)
            c.strokeStyle = 'rgba(255,255,255,0.85)'
            c.lineWidth = 1.2
            c.stroke()
          }
          /* 冰：一整块近白的冰，顶面起伏；化到最后一点也还看得见 */
          if (s.melt < 0.995) {
            c.beginPath()
            c.moveTo(g.x - g.halfW, iceBot)
            c.lineTo(g.x - g.halfW, colTop + 3)
            c.quadraticCurveTo(g.x - g.halfW * 0.55, colTop - 2.6, g.x, colTop + 0.5)
            c.quadraticCurveTo(g.x + g.halfW * 0.55, colTop + 4.2, g.x + g.halfW, colTop - 1)
            c.lineTo(g.x + g.halfW, iceBot)
            c.quadraticCurveTo(g.x, iceBot + 3.4, g.x - g.halfW, iceBot)
            c.closePath()
            c.fillStyle = '#F3FAFE'
            c.fill()
            c.strokeStyle = 'rgba(122,180,210,0.85)'
            c.lineWidth = 1.1
            c.stroke()
          }
          /* 碎冰质感：小冰粒压在冰块上 */
          if (s.melt < 0.995) {
            c.save()
            c.translate(g.x, 0)
            drawIceChunks(c, {
              levelY: colTop + 8,
              bottomY: iceBot - 2,
              halfW: g.halfW - 1,
              melt: 0,
              iceTint: s.melt,
              chip: 0.5,
              count: 130,
            })
            c.restore()
          }
          drawThermometer(c, {
            x: g.x,
            temp: s.temp,
            top: -150,
            scaleTop: -144,
            zeroY: -59,
            bulbY: -66,
            labels: false,
            ticks: 'coarse',
            tMin: -20,
            tMax: 60,
          })
        },
      })

      /* 铁夹夹头咬住试管颈（画在玻璃之后才读得出“夹住”） */
      drawClampBlock(ctx, tubeX + 12.5, -132.5)

      /* 浸在水浴里的那截压一层水色，读起来才是“泡在水里” */
      ctx.save()
      ctx.beginPath()
      ctx.moveTo(-B.halfW, B.waterY)
      ctx.lineTo(-B.halfW, B.bottomY + 2)
      ctx.quadraticCurveTo(0, B.bottomY + B.ryBot * 2, B.halfW, B.bottomY + 2)
      ctx.lineTo(B.halfW, B.waterY)
      ctx.closePath()
      ctx.fillStyle = 'rgba(128,193,222,0.17)'
      ctx.fill()
      ctx.restore()
    }

    drawGauze(ctx, 'front')
    drawFlame(ctx, { on: lit, t: s.clock })

    /* 水汽 / 白气：在烧杯口之上（不受杯体裁剪） */
    if (step === 1) {
      /* 带孔纸盖：盖住杯口减少散热，只留一个孔让温度计穿过（孔是真挖空的） */
      drawPaperLid(ctx, {
        x: 0,
        y: B.rimY - 2,
        rx: B.halfW + 5,
        ry: 8,
        holeX: tubeX,
        hole: 7,
      })
      /* 白气从纸盖的孔里冒出来，不是整只杯口在冒。
         60~70 ℃ 只有极轻微蒸发，白气要 70 ℃ 以上才明显，沸腾时最浓 */
      const steam = clamp((s.temp - 70) / 28, 0, 1) * (s.heating && !s.paused ? 1 : 0.55)
      if (steam > 0.02) {
        drawSteam(ctx, {
          x: tubeX + 6,
          y: B.rimY - 10,
          intensity: steam,
          clock: s.clock,
          width: 50,
          count: 13,
          rise: 84,
        })
      }
      /* 杯口斜放的冷玻璃片（实物载玻片 75×25 mm → 120×40，本场景 16 单位/cm） */
      drawGlassPlate(ctx, {
        x: 58,
        y: B.rimY - 46,
        w: 120,
        h: 40,
        rot: 0.17,
        drops: s.drops,
        clock: s.clock,
      })
      /* 玻璃片标注，避免它看起来像一张飘着的纸 */
      chip(ctx, 118, B.rimY - 96, 74, 17, '冷玻璃片', {
        fs: 8.2, fill: 'rgba(255,255,255,0.96)', stroke: 'rgba(120,150,164,0.55)', color: '#546E7A',
      })
      ctx.beginPath()
      ctx.moveTo(112, B.rimY - 88)
      ctx.lineTo(92, B.rimY - 56)
      ctx.strokeStyle = 'rgba(120,150,164,0.55)'
      ctx.lineWidth = 0.9
      ctx.stroke()
    }
    ctx.restore()

    /* 温度读数气泡（贴着温度计上端）：带上 ↗/→/↘，让「平台」和「持续上升」一眼分清 */
    const tx = cx + tubeX * SC
    const ty = cy + ((step === 0 ? -158 : RIG.tube.top) - 6) * SC + 20
    const plateau = step === 0
      ? (s.melt > 0.001 && s.melt < 0.999)
      : (s.temp >= 99.9 && s.heating && !s.paused)
    const arrow = !s.started ? '待加热' : (step === 0 && s.capStop) ? '已停火' : plateau ? '→ 不变' : s.heating ? '↑' : '↓'
    /* 读数气泡紧贴温度计上端，别再加引线 —— 引线会压在气泡上，看起来像负号 */
    chip(ctx, tx + 58, ty, 96, 20, `${fmtT(s.temp)} ℃ ${arrow}`, {
      fs: 9.4,
      fill: 'rgba(255,255,255,0.97)',
      stroke: 'rgba(120,144,156,0.5)',
      color: step === 0 ? '#0D47A1' : '#B71C1C',
    })

    /* 顶部状态条 */
    const info = step === 0 ? meltPhase(s) : {
      state: s.temp >= 99.9 ? '液态（沸腾）' : '液态（水）',
      process: s.temp >= 99.9 ? '沸腾（吸热）' : (s.heating && !s.paused ? '吸热升温' : '未加热'),
      hot: s.heating && !s.paused,
    }
    const head = step === 0
      ? (s.started ? `${info.state} · ${info.process}` : '点下方按钮：点燃酒精灯加热水浴')
      : (s.temp >= 99.9 ? '水在沸腾：气泡上升变大，温度不变' : s.heating ? '加热中：看气泡和温度' : '点下方按钮：开始加热')
    chip(ctx, cx - 20, topY, autoW(head, 9.6, 150, 430), 22, head, {
      fs: 9.6,
      fill: info.plateau || (step === 1 && s.temp >= 99.9) ? 'rgba(255,248,225,0.97)' : 'rgba(255,255,255,0.97)',
      stroke: info.plateau || (step === 1 && s.temp >= 99.9) ? 'rgba(230,145,40,0.6)' : 'rgba(120,144,156,0.45)',
      color: info.plateau || (step === 1 && s.temp >= 99.9) ? '#B26A00' : '#455A64',
    })

    /* 曲线 */
    const data = step === 0 ? s.data0 : s.data1
    drawTTCurve(ctx, {
      x: curveX,
      y: topY + 14,
      w: 300,
      h: Math.min(248, R.H - 74),
      data,
      minT: step === 0 ? -20 : 0,
      maxT: step === 0 ? 40 : 110,
      maxS: 50,
      accent: ACCENT[step],
      plateaus: step === 0
        ? [{ temp: 0, label: '熔点 / 凝固点 0 ℃' }]
        : [{ temp: 100, label: '沸点 100 ℃' }],
      title: step === 0 ? '冰的温度—时间图像' : '水的温度—时间图像',
      emptyHint: step === 0 ? '点「点燃酒精灯」开始记录' : '点「开始加热」开始记录',
    })

    /* 底部结论条 */
    chip(ctx, cx + 20, bottomY, autoW(STEP_TIP[step], 9.2, 240, 470), 21, STEP_TIP[step], {
      fs: 9.2,
      fill: 'rgba(255,248,225,0.97)',
      stroke: 'rgba(255,182,60,0.55)',
      color: '#B26A00',
    })
  }

  /* ---- ③ 碘锤 ---- */
  function drawIodine(ctx, s, R) {
    const halfH = R.H / 2
    const topY = -halfH + 16
    const bottomY = halfH - 26
    /* 250 mL 烧杯 Ø70×95 mm：本场景 17.71 单位 = 1 cm（宽 2×62=124 = 7.0 cm），
       通高 (42+9)−(rimY−15) 要等于 168（9.5 cm），所以 rimY = −102（原来 −80，矮了 14%） */
    const BEK = { halfW: 62, rimY: -102, ryRim: 15, ryBot: 9, bottomY: 42, waterY: -28, ryWater: 13 }
    /* 碘锤实物总长 80 mm → 141.6 单位；局部坐标 128 单位 ⇒ 放大 1.107 */
    const HM = 1.107
    const baseY = BENCH - (BEK.bottomY + BEK.ryBot)
    const HOT_X = -196
    const COLD_X = -26

    const drawBath = (bx, hot) => {
      ctx.save()
      ctx.translate(bx, baseY)
      drawBeaker(ctx, {
        beaker: BEK,
        hasWater: true,
        liquid: hot
          ? { top: 'rgba(232,246,252,0.92)', bot: 'rgba(168,214,234,0.95)' }
          : { top: 'rgba(224,244,252,0.94)', bot: 'rgba(150,206,230,0.96)' },
        decorate: hot ? null : (c) => {
          /* 冰水里放两块浮冰：冰的密度小，浮在水面上，不能沉在杯底 */
          ;[[-22, BEK.waterY + 3, 1.0], [15, BEK.waterY - 4, 0.85]].forEach(([ix, iy, sc]) => {
            c.save()
            c.translate(ix, iy)
            c.rotate(0.28 * sc)
            c.beginPath()
            c.roundRect(-11 * sc, -8 * sc, 22 * sc, 16 * sc, 3 * sc)
            const g = c.createLinearGradient(-11, -8, 11, 8)
            g.addColorStop(0, 'rgba(255,255,255,0.95)')
            g.addColorStop(1, 'rgba(178,222,242,0.92)')
            c.fillStyle = g
            c.fill()
            c.strokeStyle = 'rgba(130,180,208,0.8)'
            c.lineWidth = 0.9
            c.stroke()
            c.restore()
          })
        },
        tube: null,
      })
      if (hot) {
        drawSteam(ctx, {
          x: 0, y: BEK.rimY - 3, intensity: 0.85, clock: s.clock, width: 96, count: 7, rise: 74,
        })
      }
      ctx.restore()
    }

    drawBath(HOT_X, true)
    drawBath(COLD_X, false)

    /* 碘锤：在两只烧杯之间移动，取放时略微抬起。锤头朝下浸在水里，细管（柄）朝上 */
    const mv = s.move
    const idle = s.iod === 'idle'
    const hx = idle ? -302 : HOT_X + (COLD_X - HOT_X) * mv
    /* 球头底贴台面 / 贴杯底：1:1 之后球头半径 28，重心位置得跟着抬起来 */
    const hy = idle
      ? baseY + 23
      : baseY + 14 - Math.sin(Math.PI * mv) * 56
    const solid = Math.max(0.35, 1 - s.vapor * 0.62)

    const drawHammerAt = () => {
      drawIodineHammer(ctx, {
        vapor: s.vapor, crystals: s.crystals, solid, clock: s.clock, stemUp: true,
      })
    }
    const at = (bx) => {
      ctx.save()
      ctx.translate(bx, hy)
      ctx.scale(HM, HM)
      /* 柄朝上要单独给 stemUp，整体转 180° 会把管内碘堆翻到球头顶部 */
      ctx.rotate(-0.2)
      drawHammerAt()
      ctx.restore()
    }
    /* 水下 / 水上分开画：水下那截压一层水色，读起来是「泡在水里」 */
    const waterPath = (bx) => {
      ctx.save()
      ctx.translate(bx, baseY)
      ctx.beginPath()
      ctx.moveTo(-BEK.halfW, BEK.waterY)
      ctx.lineTo(-BEK.halfW, BEK.bottomY)
      ctx.quadraticCurveTo(0, BEK.bottomY + BEK.ryBot * 2, BEK.halfW, BEK.bottomY)
      ctx.lineTo(BEK.halfW, BEK.waterY)
      ctx.ellipse(0, BEK.waterY, BEK.halfW, BEK.ryWater, 0, 0, Math.PI, true)
      ctx.closePath()
      ctx.restore()
    }
    const inAir = idle || (mv > 0.06 && mv < 0.94)
    const tank = Math.abs(hx - HOT_X) < Math.abs(hx - COLD_X) ? HOT_X : COLD_X

    if (inAir) {
      at(hx)
    } else {
      ctx.save()
      waterPath(tank)
      ctx.clip()
      at(hx)
      ctx.fillStyle = 'rgba(126,192,222,0.24)'
      ctx.fill()
      ctx.restore()

      ctx.save()
      ctx.beginPath()
      ctx.rect(tank - BEK.halfW - 2, baseY + BEK.rimY - 72, BEK.halfW * 2 + 4, BEK.waterY - BEK.rimY + 72)
      ctx.clip()
      at(hx)
      ctx.restore()
    }

    /* 标注：压在每只烧杯上方，手机端也不会被底部的提示条挡住 */
    chip(ctx, HOT_X, baseY + BEK.rimY - 32, 112, 19, '热水浴 96 ℃', {
      fs: 8.8, fill: 'rgba(255,255,255,0.96)', stroke: 'rgba(230,145,40,0.55)', color: '#B26A00',
    })
    /* 杯里放着浮冰 → 只能是冰水混合物 0 ℃，不能标 12 ℃ */
    chip(ctx, COLD_X, baseY + BEK.rimY - 32, 112, 19, '冰水浴 0 ℃', {
      fs: 8.8, fill: 'rgba(255,255,255,0.96)', stroke: 'rgba(64,148,196,0.55)', color: '#1565C0',
    })

    const headText = s.iod === 'idle'
      ? '碘锤在台面上：底部是暗紫色碘颗粒'
      : s.vapor > 0.25
        ? (s.iod === 'hot' ? '碘在升华：固态 → 紫色碘蒸气（吸热）' : '碘在凝华：碘蒸气 → 针状晶体（放热）')
        : (s.crystals > 0.2 ? '凝华完成：内壁长出针状碘晶体' : '点下方按钮：把碘锤放进热水')
    chip(ctx, -118, topY, autoW(headText, 9.4, 150, 440), 22, headText, {
      fs: 9.4,
      fill: s.vapor > 0.25 ? 'rgba(248,240,252,0.97)' : 'rgba(255,255,255,0.97)',
      stroke: s.vapor > 0.25 ? 'rgba(140,80,160,0.55)' : 'rgba(120,144,156,0.45)',
      color: s.vapor > 0.25 ? '#6A1B9A' : '#455A64',
    })

    drawIodineFlow(ctx, s, R)

    chip(ctx, -118, bottomY, autoW(STEP_TIP[2], 9.2, 240, 470), 21, STEP_TIP[2], {
      fs: 9.2, fill: 'rgba(255,248,225,0.97)', stroke: 'rgba(255,182,60,0.55)', color: '#B26A00',
    })
  }

  /* 右侧：固 → 气 → 固 的流程卡 */
  function drawIodineFlow(ctx, s, R) {
    const x = Math.max(104, R.W / 2 - 340)
    const y = -R.H / 2 + 30
    const w = 236
    const h = Math.min(248, R.H - 74)

    ctx.beginPath()
    ctx.roundRect(x, y, w, h, 10)
    ctx.fillStyle = 'rgba(255,255,255,0.96)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(207,216,220,0.95)'
    ctx.lineWidth = 1
    ctx.stroke()

    ctx.font = '700 9px "PingFang SC","Microsoft YaHei",system-ui'
    ctx.fillStyle = '#37474F'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.fillText('碘锤里发生了什么', x + 10, y + 16)

    const boxW = 156
    const boxH = 36
    const bx = x + (w - boxW) / 2
    const cy0 = y + 56
    const gap = 68
    const layout = [
      { cy: cy0, label: '固态碘（暗紫色颗粒）', tone: 'solid', on: s.vapor < 0.45 || s.iod === 'cold' },
      { cy: cy0 + gap, label: '紫色碘蒸气', tone: 'vapor', on: s.vapor > 0.3 },
      { cy: cy0 + gap * 2, label: '固态碘（针状晶体）', tone: 'crystal', on: s.crystals > 0.15 },
    ]
    for (const r of layout) {
      const active = r.on
      ctx.beginPath()
      ctx.roundRect(bx, r.cy - boxH / 2, boxW, boxH, 8)
      if (r.tone === 'solid') ctx.fillStyle = active ? 'rgba(78,34,88,0.94)' : 'rgba(178,166,182,0.5)'
      else if (r.tone === 'vapor') ctx.fillStyle = active ? 'rgba(148,76,160,0.94)' : 'rgba(186,172,190,0.5)'
      else ctx.fillStyle = active ? 'rgba(78,34,88,0.94)' : 'rgba(178,166,182,0.5)'
      ctx.fill()
      ctx.font = '700 9px "PingFang SC","Microsoft YaHei",system-ui'
      ctx.fillStyle = '#fff'
      ctx.textAlign = 'center'
      ctx.fillText(r.label, bx + boxW / 2, r.cy + 3)
    }

    const arrow = (y1, y2, text, color, up) => {
      ctx.beginPath()
      ctx.moveTo(bx + boxW / 2, y1)
      ctx.lineTo(bx + boxW / 2, y2)
      ctx.strokeStyle = color
      ctx.lineWidth = 1.8
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(bx + boxW / 2, up ? y2 : y2)
      ctx.lineTo(bx + boxW / 2 - 4, up ? y2 + 6 : y2 - 6)
      ctx.lineTo(bx + boxW / 2 + 4, up ? y2 + 6 : y2 - 6)
      ctx.closePath()
      ctx.fillStyle = color
      ctx.fill()
      ctx.font = '700 8.4px "PingFang SC","Microsoft YaHei",system-ui'
      ctx.textAlign = 'left'
      ctx.fillText(text, bx + boxW / 2 + 9, (y1 + y2) / 2 + 3)
    }
    arrow(cy0 + boxH / 2 - 1, cy0 + gap - boxH / 2 - 1, '升华 · 吸热', '#D84315', false)
    arrow(cy0 + gap + boxH / 2 - 1, cy0 + gap * 2 - boxH / 2 - 1, '凝华 · 放热', '#1565C0', false)

    ctx.font = '600 8.4px "PingFang SC","Microsoft YaHei",system-ui'
    ctx.fillStyle = '#78909C'
    ctx.textAlign = 'left'
    ctx.fillText('碘的熔点 113.7 ℃，热水不超过 100 ℃，', x + 12, y + h - 22)
    ctx.fillText('碘颗粒不可能熔化 —— 只能直接升华。', x + 12, y + h - 10)
  }

  /* ---------------- 交互 ---------------- */
  function chooseStep(i) {
    const s = S.current
    s.step = i
    s.t = 0
    s.lastRec = 0
    s.heating = false
    s.paused = false
    s.started = false
    s.capStop = false
    if (i === 0) {
      s.temp = -12
      s.melt = 0
      s.data0 = []
    } else if (i === 1) {
      s.temp = 22
      s.drops = 0
      s.boiled = 0
      s.data1 = []
    } else if (i === 2) {
      s.iod = 'idle'
      s.vapor = 0
      s.crystals = 0
      s.move = 0
      s.started = true
    }
    bump()
  }

  function changeTab(next) {
    S.current.tab = next
    setTab(next)
    bump()
  }

  function primary() {
    const s = S.current
    if (s.step === 3) { chooseStep(0); return }
    if (s.step === 0) {
      s.started = true
      s.capStop = false
      s.heating = !s.heating
    } else if (s.step === 1) {
      if (!s.started) { s.started = true; s.heating = true; s.temp = 22; s.t = 0; s.lastRec = 0 }
      else if (s.temp >= 99.9 && s.drops >= 0.99) { s.heating = false; s.started = true }
      else if (!s.heating) { s.heating = true; s.paused = false }
      else s.paused = !s.paused
    } else {
      s.iod = s.iod === 'idle' ? 'hot' : (s.iod === 'hot' ? 'cold' : 'hot')
    }
    bump()
  }

  function resetAll() {
    const s = S.current
    s.data0 = []
    s.data1 = []
    chooseStep(0)
  }

  const s = S.current
  const step = s.step
  const accent = ACCENT[step]
  const meltInfo = meltPhase(s)

  const primaryLabel = step === 3
    ? '↩ 回到 ① 熔化·凝固'
    : step === 0
      ? (!s.started ? '🔥 点燃酒精灯（水浴）' : (s.heating ? '❄ 换成冰盐水冷却' : '🔥 改成加热'))
      : step === 1
        ? (!s.started ? '🔥 开始加热' : (s.temp >= 99.9 && s.drops >= 0.99 ? '↺ 停止加热' : s.paused ? '▶ 继续加热' : '⏸ 暂停加热'))
        : (s.iod === 'idle' ? '🔥 把碘锤放进热水' : s.iod === 'hot' ? '🧊 取出，放入冰水' : '🔥 再放回热水')

  const footNote = step === 3
    ? '三个吸热（熔化、汽化、升华）｜三个放热（凝固、液化、凝华）'
    : step === 0
    ? '0 ℃ 两段平台：熔化吸热、凝固放热'
    : step === 1
      ? '100 ℃ 沸腾平台；玻璃片下的水珠是“白气”液化来的'
      : '碘熔点 113.7 ℃ ＞ 热水 96 ℃：只能升华'

  const liveItems = step === 3
    ? [
      { k: '冰的熔点', v: '0 ℃', c: '#0D47A1' },
      { k: '水的沸点', v: '100 ℃', c: '#B71C1C' },
      { k: '碘的熔点', v: '113.7 ℃', c: '#6A1B9A' },
    ]
    : step === 0
    ? [
      { k: '温度', v: `${fmtT(s.temp)} ℃`, c: '#0D47A1' },
      { k: '状态', v: meltInfo.state, c: '#2E7D32' },
      { k: '过程', v: meltInfo.process, c: meltInfo.hot ? '#C62828' : '#1565C0' },
    ]
    : step === 1
      ? [
        { k: '温度', v: `${fmtT(s.temp)} ℃`, c: '#B71C1C' },
        { k: '气泡', v: s.temp >= 99.9 ? '上升变大' : s.temp > 90 ? '小而多' : '少量', c: '#2E7D32' },
        { k: '玻璃片', v: s.drops > 0.15 ? `水珠 ${Math.round(s.drops * 100)}%` : '干燥', c: '#1565C0' },
      ]
      : [
        { k: '碘锤', v: s.iod === 'idle' ? '台面上' : (s.iod === 'hot' ? '热水中' : '冰水中'), c: s.iod === 'cold' ? '#1565C0' : '#B26A00' },
        { k: '碘蒸气', v: s.vapor > 0.15 ? `浓度 ${Math.round(s.vapor * 100)}%` : '几乎没有', c: '#7B1FA2' },
        { k: '晶体', v: s.crystals > 0.05 ? `内壁 ${Math.round(s.crystals * 100)}%` : '还没有', c: '#4A148C' },
      ]

  if (tab === 2) {
    return (
      <SceneShell
        title="物态变化综合"
        tab={tab}
        onTabChange={changeTab}
        onReset={resetAll}
        tab1Label="📊 实验演示"
        tab2Label="🔧 自己动手"
        handsOn={THERMAL_HANDS_ON.phaseChange}
      >
        <NbPhaseChangeLab />
      </SceneShell>
    )
  }

  return (
    <SceneShell
      title="物态变化综合"
      tab={tab}
      onTabChange={changeTab}
      onReset={resetAll}
      tab1Label="📊 实验演示"
      tab2Label="🔧 自己动手"
    >
      <div className="scene-split mp-phase" style={styles.workspace}>
        <div className="scene-canvas mp-demo" style={styles.demoPane}>
          {compact && (
            <div className="sh-step-rail" style={styles.railRow}>
              {STEPS.map((item, i) => (
                <button
                  key={item.short}
                  type="button"
                  style={{ ...styles.railBtn, ...(i === step ? styles.railOn : null) }}
                  onClick={() => chooseStep(i)}
                >
                  {item.tiny}
                </button>
              ))}
              <button type="button" style={{ ...styles.railBtn, ...styles.railGo }} onClick={primary}>
                {primaryLabel}
              </button>
            </div>
          )}
          <div style={styles.canvasWrap}>
            <canvas ref={canvasRef} style={styles.canvasAbs} />
          </div>
        </div>

        <aside className="scene-side" style={{ ...styles.side, ...(compact ? styles.sideCompact : null) }}>
          <div style={styles.sideScroll}>
            <div style={styles.panelHead}>
              <div>
                <div style={styles.panelTitle}>♻️ 物态变化综合</div>
                <div style={styles.panelSub}>熔化·凝固 / 汽化·液化 / 升华·凝华</div>
              </div>
              <span style={styles.badge}>八年级</span>
            </div>

            <div style={{ ...styles.stepRow, display: 'grid', gridTemplateColumns: '1fr 1fr' }}>
              {STEPS.map((item, i) => (
                <button key={item.short} type="button" style={i === step ? styles.stepOn : styles.stepBtn} onClick={() => chooseStep(i)}>
                  {compact ? item.tiny : item.short}
                </button>
              ))}
            </div>

            <div style={styles.liveCard}>
              {liveItems.map(it => (
                <div key={it.k} style={styles.liveItem}>
                  <span>{it.k}</span>
                  <b style={{ color: it.c }}>{it.v}</b>
                </div>
              ))}
            </div>

            {!compact && (
              <>
                <Section title="实验目的" color="#1565C0">
                  <div>认识<b>熔化与凝固</b>、<b>汽化与液化</b>、<b>升华与凝华</b>六种物态变化，会用温度—时间图像判断熔点、沸点，理解吸热与放热的规律。</div>
                </Section>
                <Section title="实验原理" color="#6A1B9A">
                  <div>熔化、汽化、升华都要<b>吸热</b>；凝固、液化、凝华都要<b>放热</b>。晶体有固定的熔点和凝固点，熔化时吸热但温度不变；液体沸腾时吸热但温度保持在沸点；升华与凝华不经过液态。</div>
                </Section>
                <Section title="实验器材" color="#0277BD">
                  <div>铁架台、石棉网、250 mL 烧杯、试管（Ø15×100 mm）、玻璃温度计、酒精灯、碎冰、水、带孔纸盖、玻璃片、碘锤、热水、冰水。</div>
                </Section>
              </>
            )}
            <Section title={`${step === 3 ? '复习要点' : `操作步骤 · ${STEPS[step].name}`}`} color="#2E7D32">
              <ol style={styles.ol}>
                {STEP_GUIDE[step].map((line, i) => <li key={i}>{line}</li>)}
              </ol>
            </Section>
            <Section title={step === 3 ? '易错点' : '注意事项'} color="#C62828">
              <ul style={styles.ul}>
                {STEP_NOTES[step].map((line, i) => <li key={i}>{line}</li>)}
              </ul>
            </Section>
            <Section title={step === 3 ? '一句话总结' : '实验结论'} color="#E65100">
              <div>{STEP_CONCLUSION[step]}</div>
            </Section>
            <Section title="六种物态变化" color="#455A64">
              <PhaseChangeTable />
            </Section>
          </div>

          <div style={styles.sideFooter}>
            <button type="button" style={{ ...styles.primary, borderColor: accent, color: accent }} onClick={primary}>{primaryLabel}</button>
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

/* 六种物态变化：给「一眼对照」用的紧凑表 —— 方向 + 吸放热 + 实例，四列定宽 */
const PC_ROWS = [
  ['熔化', '固 → 液', '吸热', '冰化成水、雪化了'],
  ['凝固', '液 → 固', '放热', '水结成冰、铸件成型'],
  ['汽化', '液 → 气', '吸热', '衣服晾干、水烧开'],
  ['液化', '气 → 液', '放热', '雾、露、白气、镜片水雾'],
  ['升华', '固 → 气', '吸热', '干冰变小、樟脑丸变小'],
  ['凝华', '气 → 固', '放热', '霜、雪、雾凇、窗上冰花'],
]

function PhaseChangeTable() {
  return (
    <>
      <table style={styles.pcTable}>
        <colgroup>
          <col style={{ width: '18%' }} />
          <col style={{ width: '24%' }} />
          <col style={{ width: '18%' }} />
          <col style={{ width: '40%' }} />
        </colgroup>
        <thead>
          <tr>
            <th style={styles.pcTh}>变化</th>
            <th style={styles.pcTh}>方向</th>
            <th style={styles.pcTh}>吸/放热</th>
            <th style={styles.pcTh}>实例</th>
          </tr>
        </thead>
        <tbody>
          {PC_ROWS.map(([name, dir, heat, eg], i) => (
            <tr key={name} style={i % 2 === 0 ? styles.pcTrAlt : null}>
              <td style={{ ...styles.pcTd, color: heat === '吸热' ? '#C62828' : '#1565C0', fontWeight: 800 }}>{name}</td>
              <td style={styles.pcTd}>{dir}</td>
              <td style={{ ...styles.pcTd, color: heat === '吸热' ? '#C62828' : '#1565C0', fontWeight: 700 }}>{heat}</td>
              <td style={{ ...styles.pcTd, color: '#546E7A' }}>{eg}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div style={styles.pcFoot}>冰 0 ℃ 熔化（凝固点同为 0 ℃）；水 100 ℃ 沸腾（标准大气压）</div>
    </>
  )
}

const styles = {
  pcTable: { width: '100%', tableLayout: 'fixed', borderCollapse: 'collapse', fontSize: 11 },
  pcTh: {
    textAlign: 'left', padding: '4px 4px', color: '#78909C', fontWeight: 700,
    borderBottom: '1px solid #DCE6EC', fontSize: 10.5, whiteSpace: 'nowrap',
  },
  pcTd: { padding: '5px 4px', borderBottom: '1px solid #EFF4F7', color: '#37474F', lineHeight: 1.35, verticalAlign: 'top' },
  pcTrAlt: { background: '#FAFCFD' },
  pcFoot: { marginTop: 7, fontSize: 10.5, color: '#78909C', lineHeight: 1.5 },
  workspace: { display: 'flex', width: '100%', height: '100%', minHeight: 0, position: 'relative', background: '#F7FAFD' },
  workspaceStack: { flexDirection: 'column' },
  demoPane: { position: 'relative', flex: '1 1 auto', minWidth: 0, minHeight: 0, padding: 8, boxSizing: 'border-box', display: 'flex', flexDirection: 'column' },
  demoPaneStack: { flex: '0 0 auto', height: '38vh', minHeight: 250 },
  canvasWrap: { position: 'relative', flex: '1 1 auto', minHeight: 0, width: '100%', alignSelf: 'stretch' },
  canvasAbs: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', display: 'block', borderRadius: 12, background: '#F7FAFD', touchAction: 'none' },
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
  stepBtn: { flex: '1 1 30%', border: '1px solid #CFD8DC', background: '#FAFCFE', color: '#546E7A', borderRadius: 7, padding: '7px 6px', fontSize: 11, cursor: 'pointer' },
  stepOn: { flex: '1 1 30%', border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 7, padding: '7px 6px', fontSize: 11, fontWeight: 700, cursor: 'pointer' },
  section: { borderTop: '1px solid #EEF2F6', padding: '6px 0 5px' },
  sectionTitle: { fontSize: 11, fontWeight: 800, letterSpacing: 0.4, marginBottom: 4 },
  sectionBody: { fontSize: 11.5, lineHeight: 1.65, color: '#455A64' },
  ol: { margin: 0, paddingLeft: 17 },
  ul: { margin: 0, paddingLeft: 16 },
  liveCard: { display: 'grid', gridTemplateColumns: '0.9fr 1fr 1fr', gap: 6, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '7px 9px', marginTop: 8 },
  liveItem: { display: 'flex', flexDirection: 'column', gap: 2, fontSize: 10, color: '#78909C' },
  railBtn: { border: '1px solid #CFD8DC', background: 'rgba(255,255,255,0.92)', color: '#546E7A', borderRadius: 999, padding: '5px 10px', fontSize: 11, cursor: 'pointer', whiteSpace: 'nowrap', boxShadow: '0 1px 4px rgba(38,50,56,0.08)' },
  railOn: { border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', fontWeight: 700 },
  railGo: { border: '1px solid #FB8C00', background: 'rgba(255,243,224,0.95)', color: '#E65100', fontWeight: 700 },
  primary: { width: '100%', border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 8, padding: '10px 8px', fontSize: 13, fontWeight: 700, cursor: 'pointer' },
  footNote: { marginTop: 6, fontSize: 10, color: '#90A4AE', textAlign: 'center' },
}

















