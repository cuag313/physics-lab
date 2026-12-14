import { useState, useRef, useEffect } from 'react'
import SceneShell from '../ui/SceneShell'
import { useCompactUI } from '../utils/compactUI'
import { THERMAL_LESSONS, THERMAL_HANDS_ON } from './thermalLessons'
import NbHeatLab from './NbHeatLab'
import {
  RIG,
  drawIronStand,
  drawThermoClamp,
  drawGauze,
  drawBurner,
  drawFlame,
  drawBeaker,
  drawThermometer,
} from './thermalRig'

/**
 * SpecificHeatScene — 探究不同物质吸热能力
 *
 * ① 控制变量  — 相同的烧杯、相同的酒精灯、质量相等的水和食用油
 * ② 加热相同时间比升温 — 油的温度升得更快
 * ③ 升高相同温度比加热时间 — 水要的时间更长，吸热能力更强
 */
const LESSON = THERMAL_LESSONS.specificHeat
const DESIGN_H = 360
const STEPS = [{ short: '① 控制变量' }, { short: '② 同时间比升温' }, { short: '③ 同升温比时间' }]

const STEP_GUIDE = {
  0: ['取两只相同的烧杯，分别装入质量相等的水和食用油（各 100 g：水 100 mL、油 125 mL，油的液面更高）。', '用两盏相同规格的酒精灯（或同一个加热器），保证供热快慢相同。', '两杯液体的初温相同，都从 20 ℃ 开始。', '控制变量：只让“物质的种类”不同，其余条件全部相同。'],
  1: ['同时点燃两盏酒精灯，开始计时。', '加热相同时间（如 2 min），比较两杯液体升高的温度。', '食用油升温快、水升温慢。', '相同质量、吸收相同热量时，升温慢的物质吸热能力强。'],
  2: ['让水和食用油都从 20 ℃ 升到 30 ℃。', '水用的时间约为食用油的 2 倍。', '升高相同的温度，水吸收的热量更多。', '用 c = Q/(mΔt) 算出比热容，c水 = 4.2×10³ J/(kg·℃)。'],
}
const STEP_NOTES = {
  0: ['质量不相等，比较就没有意义。', '两只酒精灯的火焰大小要一样。', '温度计玻璃泡全部浸入液体，不碰杯壁和杯底。'],
  1: ['必须同时开始加热、同时读数。', '用加热时间的长短表示吸收热量的多少（转换法）。', '读数时视线与液柱上表面相平。'],
  2: ['水和油都要升到同一末温，末温要读准。', '热量有散失，实测值会略大于理论值。'],
}
const STEP_CAPTION = {
  0: '两只相同烧杯、两盏相同酒精灯；各装 100 g，油 125 mL 液面更高',
  1: '加热相同时间：油的温度升得快，说明水吸热能力强',
  2: '升高相同温度：水用的时间约为油的 2 倍',
}
const CONCLUSION = '质量相等的水和食用油，吸收相同热量时水升温慢；升高相同温度时水吸热多。水的比热容大，c水 = 4.2×10³ J/(kg·℃)。'

const C_WATER = 4200
const C_OIL = 2100
const MASS = 0.1 // kg
const POWER = 100 // W
const T0 = 20
const ARM = 145 // 两台装置中心 x

const LIQ = {
  water: {
    name: '水',
    color: '#1565C0',
    top: 'rgba(203,238,252,0.96)',
    bot: 'rgba(126,201,231,0.96)',
    c: C_WATER,
    g: 'c水 = 4.2×10³ J/(kg·℃)',
    vol: '100 g / 100 mL',
    levelY: RIG.beaker.waterY,
  },
  oil: {
    name: '食用油',
    color: '#C77700',
    top: 'rgba(255,239,196,0.96)',
    bot: 'rgba(242,199,92,0.96)',
    c: C_OIL,
    g: 'c油 = 2.1×10³ J/(kg·℃)',
    vol: '100 g / 125 mL',
    // 同质量 100 g：油密度小、体积大（125 mL），液面比水高 13 px（液柱 52→65）
    levelY: RIG.beaker.waterY - 13,
  },
}

/* 器材几何一律取自共享模块 thermalRig（与「沸腾」「温度计」同一套坐标与笔触） */
const G = {
  baseY: RIG.base.y,
  baseBot: RIG.base.y + RIG.base.h,
  liqY: RIG.beaker.waterY,
  bkHalf: RIG.beaker.halfW,
  tubeTop: RIG.tube.scaleTop,
  bulbY: RIG.tube.bulbY,
  barY: RIG.topBar.y,
}

export default function SpecificHeatScene() {
  const canvasRef = useRef(null)
  const animRef = useRef(null)

  const S = useRef({
    tab: 1,
    step: 0,
    heating: false,
    t: 0, // 秒
    tw: T0,
    to: T0,
  })

  const [tab, setTab] = useState(1)
  const compact = useCompactUI()
  const [narrow, setNarrow] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-height: 560px), (max-width: 700px)').matches)
  /* 竖持手机进实验会被整页 rotate(90deg) 成横屏：#root 实际是 852×393，
     此时 window.innerWidth<innerHeight 仍成立，不能据此改成上下堆叠 */
  const [rotated, setRotated] = useState(() => typeof document !== 'undefined'
    && document.documentElement.classList.contains('force-landscape'))
  const [ui, setUi] = useState(0)
  const lastUiAt = useRef(0)
  const bump = () => setUi(v => v + 1)

  useEffect(() => {
    const onResize = () => {
      setNarrow(window.matchMedia('(max-height: 560px), (max-width: 700px)').matches)
      setRotated(document.documentElement.classList.contains('force-landscape'))
    }
    window.addEventListener('resize', onResize)
    window.addEventListener('orientationchange', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      window.removeEventListener('orientationchange', onResize)
    }
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const R = {
      canvas,
      ctx: canvas.getContext('2d'),
      W: 0,
      H: 0,
      k: 1,
      resize() {
        const width = canvas.clientWidth
        const height = canvas.clientHeight
        if (!width || !height) return
        const dpr = Math.min(devicePixelRatio || 1, 2)
        canvas.width = width * dpr
        canvas.height = height * dpr
        const k = Math.min(1, height / DESIGN_H) || 1
        this.k = k
        this.ctx.setTransform(dpr * k, 0, 0, dpr * k, 0, 0)
        this.W = width / k
        this.H = height / k
      },
    }
    R.resize()
    R.render = () => render(R)

    let last = performance.now()
    const loop = now => {
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      const s = S.current
      if (s.heating) {
        s.t += dt
        const { tw, to } = tempOf(s)
        s.tw = tw
        s.to = to
        // 画布由 rAF 重画，但侧栏/手机读数的数字是 React 渲染的，得隔一会儿推一次
        if (now - lastUiAt.current > 240) {
          lastUiAt.current = now
          setUi(v => v + 1)
        }
      } else {
        // 停火后缓慢回落一点，保持“液体有热惯性”的观感
        const { tw, to } = tempOf(s)
        s.tw = tw
        s.to = to
      }
      R.render()
      animRef.current = requestAnimationFrame(loop)
    }
    animRef.current = requestAnimationFrame(loop)

    const onResize = () => R.resize()
    window.addEventListener('resize', onResize)
    let ro = null
    if (typeof ResizeObserver !== 'undefined' && canvas.parentElement) {
      ro = new ResizeObserver(onResize)
      ro.observe(canvas.parentElement)
    }
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current)
      window.removeEventListener('resize', onResize)
      if (ro) ro.disconnect()
    }
  }, [tab])

  /* 吸热升温：ΔT = P·t /(c·m) */
  function tempOf(s) {
    const rise = v => Math.min(72, (POWER * s.t) / (v * MASS))
    return { tw: T0 + rise(C_WATER), to: T0 + rise(C_OIL) }
  }

  function changeTab(next) {
    const s = S.current
    s.tab = next
    if (next === 1) {
      s.step = 0
      s.heating = false
      s.t = 0
      s.tw = T0
      s.to = T0
    }
    setTab(next)
    bump()
  }

  function resetAll() {
    const s = S.current
    if (s.tab === 2) {
      document.dispatchEvent(new CustomEvent('nb-heat-reset'))
      return
    }
    s.step = 0
    s.heating = false
    s.t = 0
    s.tw = T0
    s.to = T0
    bump()
  }

  function chooseStep(i) {
    const s = S.current
    s.step = i
    if (i !== 1) s.heating = false
    // 手机上侧栏收成药丸，点火按钮在悬浮条上；点②就直接点火计时，省一步
    if (i === 1 && compact) s.heating = true
    if (i === 2) {
      // 第③步是“升高相同温度”的静态对比：两杯都停在 30 ℃
      s.t = 0
      s.tw = T0 + 10
      s.to = T0 + 10
    } else if (i === 0) {
      s.t = 0
      s.tw = T0
      s.to = T0
    }
    bump()
  }

  function toggleHeat() {
    const s = S.current
    s.heating = !s.heating
    if (s.heating && s.t === 0) s.step = 1
    bump()
  }

  /* ---------------- 绘制 ---------------- */
  function render(R) {
    const { ctx, W, H } = R
    if (!W || !H) return
    ctx.clearRect(0, 0, W, H)
    ctx.fillStyle = '#F7FAFD'
    ctx.fillRect(0, 0, W, H)

    const s = S.current
    // 两台装置并排；器材比原来大一圈（与沸腾一致），按内容包围盒居中
    const wide = W >= 700 && H >= 380
    let sc, cx, cy
    if (wide) {
      sc = Math.min((H - 46) / 410, (W * 0.96) / 530, 1.9)
      cx = W / 2 + 43 * sc
      cy = H / 2 + 14 * sc
    } else {
      sc = Math.max(0.42, Math.min((H - 16) / 360, (W * 0.94) / 530))
      cx = W / 2 + 43 * sc
      cy = H / 2 + 4 * sc
    }

    ctx.save()
    ctx.translate(cx, cy)
    ctx.scale(sc, sc)

    drawRig(ctx, -ARM, 'water', s.tw, s.heating)
    drawRig(ctx, ARM, 'oil', s.to, s.heating)
    // 手机横屏画布太矮：只留液面等高虚线，其余图注交给右侧栏，避免压住器材与杯名
    drawAnnotations(ctx, s, H < 430)

    ctx.restore()

    drawCaption(ctx, W, H, s)
  }

  /* 一套装置：全部调用共享器材模块（thermalRig），与「沸腾」「温度计」同一套画法 */
  function drawRig(ctx, x, kind, temp, lit) {
    const L = LIQ[kind]
    ctx.save()
    ctx.translate(x, 0)

    drawIronStand(ctx) // 底座 + 立杆 + 顶部十字夹 + 中部十字夹
    drawThermoClamp(ctx) // 顶杆末端的温度计夹头（通孔 + 夹爪咬口 + 紧固旋钮）
    drawBurner(ctx, { capOff: lit })
    drawGauze(ctx, 'back')
    drawBeaker(ctx, {
      liquid: { top: L.top, bot: L.bot },
      levelY: L.levelY,
      bottomY: RIG.beaker.bottomY + 3, // 杯底弧线正好落在石棉网上
      decorate: g => drawBubbles(g, temp, L.levelY),
      // 温度计在杯体玻璃之前画，管身被玻璃压住 = 插在液体里
      tube: () => drawThermometer(ctx, { x: RIG.tube.x, temp, top: RIG.tube.top, bulbY: RIG.tube.bulbY, labels: true }),
    })
    drawGauze(ctx, 'front')
    drawFlame(ctx, { on: lit, t: performance.now() / 1000, seed: kind === 'oil' ? 1.7 : 0 })

    // 杯名 + 比热容
    ctx.fillStyle = L.color
    ctx.font = '700 9.4px "Microsoft YaHei", sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(`${L.name} ${L.vol}`, 0, G.baseBot + 20)
    ctx.fillStyle = 'rgba(84,110,122,0.95)'
    ctx.font = '600 7.4px "Microsoft YaHei", sans-serif'
    ctx.fillText(L.g, 0, G.baseBot + 31)

    ctx.restore()
  }

  /* 液体里上升的小气泡（升温后才有）；裁在液体内部由共享模块负责 */
  function drawBubbles(ctx, temp, levelY = RIG.beaker.waterY) {
    const hot = Math.min(1, Math.max(0, (temp - T0) / 40))
    if (hot <= 0.05) return
    const half = RIG.beaker.halfW
    const bottom = RIG.beaker.bottomY
    const level = levelY
    const span = Math.max(6, bottom - level - 6)
    const tnow = performance.now() / 1000
    for (let i = 0; i < 8; i++) {
      const ph = (tnow * 0.5 + i * 0.31) % 1
      const bx = -half + 10 + ((i * 37) % (half * 2 - 20))
      const by = bottom - 4 - ph * span
      ctx.beginPath()
      ctx.arc(bx, by, 1 + (i % 3) * 0.55, 0, Math.PI * 2)
      ctx.fillStyle = `rgba(255,255,255,${0.34 * hot * (1 - ph * 0.5)})`
      ctx.fill()
      ctx.strokeStyle = `rgba(70,110,135,${0.3 * hot})`
      ctx.lineWidth = 0.7
      ctx.stroke()
    }
  }
  /* 三步的图注 */
  function drawAnnotations(ctx, s, tiny = false) {
    const chip = (x, y, w, h, text, fill, stroke, color, fs = 9) => {
      if (tiny) return
      ctx.beginPath()
      ctx.roundRect(x - w / 2, y - h / 2, w, h, h / 2)
      ctx.fillStyle = fill
      ctx.fill()
      ctx.strokeStyle = stroke
      ctx.lineWidth = 1.2
      ctx.stroke()
      ctx.fillStyle = color
      ctx.font = `700 ${fs}px "Microsoft YaHei", sans-serif`
      ctx.textAlign = 'center'
      ctx.fillText(text, x, y + fs * 0.36)
    }

    // 步骤①：每条液面上画一小段虚线（只在本杯宽度内）
    if (s.step === 0) {
      ;[[-ARM, LIQ.water.levelY, 'rgba(21,101,192,0.45)'], [ARM, LIQ.oil.levelY, 'rgba(198,40,40,0.42)']].forEach(([cx, ly, sc]) => {
        ctx.beginPath()
        ctx.moveTo(cx - G.bkHalf - 4, ly)
        ctx.lineTo(cx + G.bkHalf + 4, ly)
        ctx.strokeStyle = sc
        ctx.lineWidth = 1
        ctx.setLineDash([5, 4])
        ctx.stroke()
        ctx.setLineDash([])
      })
    }

    if (tiny) return

    if (s.step === 0) {
      chip(0, -196, 200, 18, '两只相同的烧杯 · 两盏相同规格的酒精灯', 'rgba(255,255,255,0.96)', 'rgba(120,144,156,0.55)', '#37474F', 8.6)
      chip(0, G.liqY - 44, 216, 16, '同质量 100 g：油 125 mL，液面更高', 'rgba(232,242,252,0.98)', 'rgba(21,101,192,0.45)', '#1565C0', 8)
    } else if (s.step === 1) {
      chip(0, -196, 140, 18, `已加热 ${Math.floor(s.t)} s（同时加热）`, 'rgba(255,255,255,0.96)', 'rgba(120,144,156,0.55)', '#37474F', 8.6)
      chip(-ARM, -196, 116, 17, `水 20.0→${s.tw.toFixed(1)} ℃`, 'rgba(227,242,253,0.98)', 'rgba(21,101,192,0.5)', '#1565C0', 8.2)
      chip(ARM, -196, 116, 17, `油 20.0→${s.to.toFixed(1)} ℃`, 'rgba(255,243,224,0.98)', 'rgba(230,145,0,0.55)', '#B26A00', 8.2)
    } else {
      chip(0, -196, 168, 18, '都从 20 ℃ 升到 30 ℃（Δt 相同）', 'rgba(255,255,255,0.96)', 'rgba(120,144,156,0.55)', '#37474F', 8.4)

      // 每台装置旁画一支 Δt = 10 ℃ 的标注尺（刻度与共享温度计一致）
      const y0 = G.bulbY - 7
      const span = y0 - (G.tubeTop + 14)
      const yOfT = t => y0 - (t / 100) * span
      const y20 = yOfT(T0)
      const y30 = yOfT(T0 + 10)
      ;[[-ARM, '#1565C0'], [ARM, '#B26A00']].forEach(([rx, color]) => {
        const bx = rx + G.bkHalf + 14
        ctx.beginPath()
        ctx.moveTo(bx, y20)
        ctx.lineTo(bx, y30)
        ctx.strokeStyle = color
        ctx.lineWidth = 1.2
        ctx.stroke()
        ;[y20, y30].forEach(yy => {
          ctx.beginPath()
          ctx.moveTo(bx - 3.4, yy)
          ctx.lineTo(bx + 3.4, yy)
          ctx.stroke()
        })
        ctx.fillStyle = color
        ctx.font = '700 7.4px "Microsoft YaHei", sans-serif'
        ctx.textAlign = 'left'
        ctx.fillText('Δt', bx + 4.6, (y20 + y30) / 2 - 1)
        ctx.fillText('10 ℃', bx + 4.6, (y20 + y30) / 2 + 7.6)
      })

      chip(-ARM, -196, 108, 17, '水 约 42 s', 'rgba(227,242,253,0.98)', 'rgba(21,101,192,0.5)', '#1565C0', 8.2)
      chip(ARM, -196, 108, 17, '油 约 21 s', 'rgba(255,243,224,0.98)', 'rgba(230,145,0,0.55)', '#B26A00', 8.2)
    }
  }

  function drawCaption(ctx, W, H, s) {
    if (H < 430) return // 手机横屏画布太矮，图注交给右侧栏
    const text = STEP_CAPTION[s.step]
    ctx.font = '700 11px "Microsoft YaHei", sans-serif'
    const w = ctx.measureText(text).width
    ctx.textAlign = 'left'
    ctx.beginPath()
    ctx.roundRect(W - w - 34, H - 34, w + 20, 22, 11)
    ctx.fillStyle = 'rgba(255,255,255,0.94)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(120,144,156,0.4)'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.fillStyle = '#37474F'
    ctx.fillText(text, W - w - 24, H - 18.5)
  }

  const s = S.current
  const dW = Math.max(0, s.tw - T0)
  const dO = Math.max(0, s.to - T0)

  if (tab === 2) {
    return (
      <SceneShell
        title="探究不同物质吸热能力"
        tab={tab}
        onTabChange={changeTab}
        onReset={resetAll}
        tab1Label="📊 实验演示"
        tab2Label="🔧 自己动手"
        handsOn={THERMAL_HANDS_ON.specificHeat}
      >
        <NbHeatLab />
      </SceneShell>
    )
  }

  // 只有「真竖屏」（没被整页旋转）才上下堆叠；强制横屏时保持左右横排，画布占满
  const stacked = !rotated && (compact || narrow) && typeof window !== 'undefined' && window.innerWidth < window.innerHeight

  return (
    <SceneShell
      title="探究不同物质吸热能力"
      tab={tab}
      onTabChange={changeTab}
      onReset={resetAll}
      tab1Label="📊 实验演示"
      tab2Label="🔧 自己动手"
    >
      <div className="mp-heat" style={{ ...styles.workspace, flexDirection: stacked ? 'column' : 'row' }}>
        <div className="mp-demo" style={{ ...styles.demoPane, ...(stacked ? styles.demoPaneNarrow : null) }}>
          <canvas ref={canvasRef} style={styles.canvasFlex} />
          {/* 手机：侧栏收成药丸，三步切换悬浮在画布左侧空白处，不用开抽屉 */}
          {(compact && rotated) && (
            <div className="sh-step-rail" style={styles.stepRail}>
              {STEPS.map((item, i) => (
                <button
                  key={item.short}
                  type="button"
                  style={{ ...styles.railBtn, ...(i === s.step ? styles.railOn : null) }}
                  onClick={() => chooseStep(i)}
                >
                  {item.short}
                </button>
              ))}
              {s.step === 1 && (
                <button
                  type="button"
                  style={{ ...styles.railBtn, ...styles.railFire, ...(s.heating ? styles.railFireOn : null) }}
                  onClick={toggleHeat}
                >
                  {s.heating ? '⏸ 暂停加热' : '🔥 点燃两灯'}
                </button>
              )}
            </div>
          )}
          {/* 手机：画布顶部放不下读数胶囊，改成右上角一张小卡（侧栏收起来也看得见） */}
          {(compact && rotated) && (
            <div className="sh-readout" style={styles.readout}>
              <div style={styles.readoutRow}><span>加热</span><b>{Math.floor(s.t)} s</b></div>
              <div style={styles.readoutRow}><span>水</span><b style={{ color: '#1565C0' }}>{s.tw.toFixed(1)} ℃</b></div>
              <div style={styles.readoutRow}><span>油</span><b style={{ color: '#B26A00' }}>{s.to.toFixed(1)} ℃</b></div>
            </div>
          )}
        </div>

        <aside className="scene-side" style={{ ...styles.side, ...(stacked ? styles.sideNarrow : null) }}>
          <div style={styles.sideScroll}>
            <div style={styles.panelHead}>
              <div>
                <div style={styles.panelTitle}>🔥 探究不同物质吸热能力</div>
                <div style={styles.panelSub}>同质量 · 同热源 · 比升温</div>
              </div>
              <span style={styles.badge}>九年级</span>
            </div>

            <div style={styles.stepRow}>
              {STEPS.map((item, i) => (
                <button key={item.short} type="button" style={i === s.step ? styles.stepOn : styles.stepBtn} onClick={() => chooseStep(i)}>
                  {item.short}
                </button>
              ))}
            </div>

            <div style={styles.liveCard}>
              <div style={styles.liveItem}><span>加热时间</span><b style={{ color: '#37474F' }}>{Math.floor(s.t)} s</b></div>
              <div style={styles.liveItem}><span>水</span><b style={{ color: '#1565C0' }}>{s.tw.toFixed(1)} ℃ / +{dW.toFixed(1)}</b></div>
              <div style={styles.liveItem}><span>食用油</span><b style={{ color: '#B26A00' }}>{s.to.toFixed(1)} ℃ / +{dO.toFixed(1)}</b></div>
            </div>

            <Section title="实验目的" color="#1565C0">{LESSON.purpose}</Section>
            <Section title="实验原理" color="#6A1B9A">{LESSON.principle}</Section>
            <Section title="实验器材" color="#0277BD">{LESSON.apparatus}</Section>
            <Section title="操作步骤" color="#2E7D32">
              <ol style={styles.ol}>
                {STEP_GUIDE[s.step].map((line, i) => <li key={i}>{line}</li>)}
              </ol>
            </Section>
            <Section title="注意事项" color="#C62828">
              <ul style={styles.ul}>
                {STEP_NOTES[s.step].map((line, i) => <li key={i}>{line}</li>)}
              </ul>
            </Section>
            <Section title="实验结论" color="#E65100"><div>{CONCLUSION}</div></Section>

          </div>

          <div style={styles.sideFooter}>
            {s.step === 2 ? (
              <div style={styles.staticNote}>两只温度计都升到 30 ℃　Δt 相同，比较加热时间</div>
            ) : (
              <button type="button" style={s.heating ? styles.primaryOn : styles.primary} onClick={toggleHeat}>
                {s.heating ? '⏸ 暂停加热' : '🔥 同时点燃两盏酒精灯'}
              </button>
            )}
            <div style={styles.footNote}>Q = cmΔt　c水 = 4.2×10³　c油 = 2.1×10³ J/(kg·℃)</div>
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
  workspace: { display: 'flex', width: '100%', height: '100%', minHeight: 0, position: 'relative', background: '#F7FAFD' },
  demoPane: { position: 'relative', flex: '1 1 auto', minWidth: 0, minHeight: 0, padding: 8, boxSizing: 'border-box' },
  demoPaneNarrow: { flex: '0 0 48%', height: '48%', padding: 6 },
  canvasFlex: { width: '100%', height: '100%', display: 'block', borderRadius: 12, background: '#F7FAFD', touchAction: 'none' },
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
  sideNarrow: { width: '100%', flex: '1 1 auto', borderLeft: 'none', borderTop: '1px solid #DDE5ED', boxShadow: '0 -6px 18px rgba(38,50,56,0.04)' },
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
  liveCard: { display: 'grid', gridTemplateColumns: '0.8fr 1.1fr 1.1fr', gap: 6, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '7px 9px', marginTop: 8 },
  liveItem: { display: 'flex', flexDirection: 'column', gap: 2, fontSize: 10, color: '#78909C' },
  stepRail: {
    position: 'absolute',
    left: 8,
    top: '50%',
    transform: 'translateY(-50%)',
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
    zIndex: 4,
  },
  railBtn: { border: '1px solid #CFD8DC', background: 'rgba(255,255,255,0.92)', color: '#546E7A', borderRadius: 999, padding: '5px 10px', fontSize: 11, cursor: 'pointer', whiteSpace: 'nowrap', boxShadow: '0 1px 4px rgba(38,50,56,0.08)' },
  railOn: { border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', fontWeight: 700 },
  railFire: { border: '1px solid #FB8C00', background: 'rgba(255,243,224,0.95)', color: '#E65100', fontWeight: 700 },
  railFireOn: { border: '1px solid #C62828', background: 'rgba(253,236,234,0.96)', color: '#C62828' },
  readout: {
    position: 'absolute',
    right: 8,
    top: 8,
    display: 'flex',
    flexDirection: 'column',
    gap: 1,
    padding: '6px 9px',
    background: 'rgba(255,255,255,0.93)',
    border: '1px solid #E3EAF2',
    borderRadius: 9,
    boxShadow: '0 1px 6px rgba(38,50,56,0.08)',
    zIndex: 4,
  },
  readoutRow: { display: 'flex', alignItems: 'baseline', gap: 6, fontSize: 10, color: '#90A4AE', whiteSpace: 'nowrap' },
  primary: { width: '100%', border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 8, padding: '10px 8px', fontSize: 13, fontWeight: 700, cursor: 'pointer' },
  primaryOn: { width: '100%', border: '1px solid #C62828', background: '#FDECEA', color: '#C62828', borderRadius: 8, padding: '10px 8px', fontSize: 13, fontWeight: 700, cursor: 'pointer' },
  staticNote: { width: '100%', border: '1px solid #CFD8DC', background: '#F4F7FA', color: '#455A64', borderRadius: 8, padding: '10px 10px', fontSize: 12, textAlign: 'center', lineHeight: 1.5 },
  footNote: { marginTop: 6, fontSize: 10, color: '#90A4AE', textAlign: 'center' },
}

