import { useEffect, useRef, useState } from 'react'
import { RIG, drawBeaker } from './thermalRig'
import {
  FONT, chip, drawMicroscope, drawView, drawRigPhoto,
  makeParticle, makeMolecules, stepMolecules, stepWalk,
} from './brownianRig'

/**
 * BrownianLab — 布朗运动「自己动手」
 *
 * 按实验顺序一步步来：清水 → 滴墨 → 玻璃棒搅匀 = 悬浊液；
 * 胶头滴管吸液 → 载玻片滴液放上载物台 → 盖盖玻片；
 * 转粗准焦螺旋调焦 → 开始观察，每 3 s 记录一次颗粒位置 → 连成折线。
 * 冷水 / 热水可切换，重做一遍比较剧烈程度。
 */

const PHONE = typeof window !== 'undefined' && window.matchMedia
  ? window.matchMedia('(max-height: 560px), (max-width: 700px)').matches
  : false
void PHONE

const MARK_INTERVAL = 3
const UM_PER_PX = 0.5

const emptyStage = () => ({
  beaker: false, ink: false, stirred: false,
  piped: false, slide: false, cover: false, focus: 0,
})

const ICO = {
  beaker: ['M6 4h12', 'M6 4v13a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V4', 'M6 12h12'],
  ink: ['M9 3h6v4l2 3v9a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2v-9l2-3V3z'],
  rod: ['M7 20L17 4'],
  dropper: ['M9 4h6', 'M9 4v5l3 4 3-4V4', 'M12 13v6'],
  slide: ['M4 7h16v10H4z', 'M4 11h16'],
  cover: ['M4 9h16v6H4z'],
  knob: ['M12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12', 'M12 2v2', 'M12 20v2', 'M2 12h2', 'M20 12h2'],
}

function Ico({ kind }) {
  const paths = ICO[kind] || []
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" className="nbbr-svgico">
      {paths.map((d, i) => (
        <path key={i} d={d} fill="none" stroke="#4b5d68" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </svg>
  )
}

export default function BrownianLab() {
  const [stage, setStage] = useState(emptyStage)
  const [temp, setTemp] = useState(20)
  const [running, setRunning] = useState(false)
  const [records, setRecords] = useState([])
  const [tableOpen, setTableOpen] = useState(false)
  const [toast, setToast] = useState('')
  const [ui, setUi] = useState(0)

  const toastTimer = useRef(null)
  const stirTimer = useRef(null)
  const [stirring, setStirring] = useState(false)

  const S = useRef({
    p: makeParticle({ x: -8, y: 4, r: 6.4, seed: 2.1 }),
    mol: makeMolecules(30, 98, 2.1),
    t: 0,
    mark: 0,
  })

  const stageRef = useRef(stage)
  stageRef.current = stage
  const tempRef = useRef(temp)
  tempRef.current = temp
  const runningRef = useRef(running)
  runningRef.current = running

  const canvasRef = useRef(null)
  const viewRef = useRef(null)   // { W, H, k, render }

  function showToast(msg) {
    setToast(msg)
    clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(''), 2400)
  }

  function clearRun(restart = true) {
    const s = S.current
    s.p = makeParticle({ x: -8, y: 4, r: 6.4, seed: Math.random() * 6 })
    s.p.marks = [{ x: s.p.x, y: s.p.y }]
    s.t = 0
    s.mark = 0
    setRecords([])
    setRunning(false)
    if (restart) setUi(v => v + 1)
  }

  function resetAll() {
    clearTimeout(stirTimer.current)
    setStage(emptyStage())
    setStirring(false)
    setTemp(20)
    setRunning(false)
    setTableOpen(false)
    clearRun()
  }

  useEffect(() => {
    document.addEventListener('nb-brownian-reset', resetAll)
    return () => {
      document.removeEventListener('nb-brownian-reset', resetAll)
      clearTimeout(toastTimer.current)
      clearTimeout(stirTimer.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* 画布：循环里推进颗粒与分子，每 3 s 记一个点 */
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    const R = { canvas, ctx, W: 0, H: 0, k: 1 }

    R.resize = () => {
      const width = canvas.clientWidth
      const height = canvas.clientHeight
      if (!width || !height) return
      const dpr = Math.min(devicePixelRatio || 1, 2)
      canvas.width = width * dpr
      canvas.height = height * dpr
      const k = Math.max(0.45, Math.min(1, height / 360))
      R.k = k
      ctx.setTransform(dpr * k, 0, 0, dpr * k, 0, 0)
      R.W = width / k
      R.H = height / k
    }
    R.resize()
    R.render = () => render(R)
    viewRef.current = R

    let last = performance.now()
    let raf = 0
    const loop = now => {
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      const s = S.current
      const st = stageRef.current
      if (st.focus >= 3 && st.cover) {
        /* 调焦清楚后颗粒就开始无规则运动（还没点“开始观察”时只是观察，不计时不记点） */
        stepWalk(s.p, dt, { tempC: tempRef.current, radiusUm: 0.32, bound: 96 })
        stepMolecules(s.mol, dt, 96, 1 + tempRef.current / 80)
        if (runningRef.current) {
          s.t += dt
          const due = Math.floor(s.t / MARK_INTERVAL)
          if (due > s.mark) {
            s.mark = due
            const m0 = s.p.marks[0]
            s.p.marks.push({ x: s.p.x, y: s.p.y })
            setRecords(prev => [...prev, {
              n: prev.length + 1,
              t: due * MARK_INTERVAL,
              x: +((s.p.x - m0.x) * UM_PER_PX).toFixed(1),
              y: +((s.p.y - m0.y) * UM_PER_PX).toFixed(1),
            }])
            setUi(v => v + 1)
          }
        }
      }
      render(R)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)

    const onResize = () => R.resize()
    window.addEventListener('resize', onResize)
    let ro = null
    if (typeof ResizeObserver !== 'undefined' && canvas.parentElement) {
      ro = new ResizeObserver(onResize)
      ro.observe(canvas.parentElement)
    }
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', onResize)
      if (ro) ro.disconnect()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* ---------------- 器材卡 ---------------- */

  function addBeaker() {
    if (stage.beaker) { showToast('烧杯已经在实验台上，里面是 40 mL 清水'); return }
    setStage(v => ({ ...v, beaker: true }))
    showToast('倒入 40 mL 清水，烧杯放到实验台上')
  }

  function addInk() {
    if (!stage.beaker) { showToast('先点“清水烧杯”，把水放到实验台上'); return }
    if (stage.ink) { showToast('已经滴过墨汁，现在是一杯悬浊液'); return }
    setStage(v => ({ ...v, ink: true }))
    showToast('滴入一滴墨汁：清水里悬浮着大量小碳粒，这就是悬浊液')
  }

  function stir() {
    if (!stage.ink) { showToast('先滴一滴墨汁，再搅拌'); return }
    if (stirring) return
    if (stage.stirred) { showToast('悬浊液已经搅匀了，可以做标本了'); return }
    setStirring(true)
    showToast('用玻璃棒轻轻搅匀，让碳粒悬浮得更均匀')
    stirTimer.current = setTimeout(() => {
      setStirring(false)
      setStage(v => ({ ...v, stirred: true }))
      showToast('悬浊液制好了：小碳粒悬浮在水中，不会沉底')
    }, 1500)
  }

  function pipette() {
    if (!stage.stirred) { showToast('先用玻璃棒把悬浊液搅匀'); return }
    if (stage.piped) { showToast('滴管里已经有悬浊液了'); return }
    setStage(v => ({ ...v, piped: true }))
    showToast('胶头滴管吸取少量悬浊液')
  }

  function putSlide() {
    if (!stage.piped) { showToast('先用胶头滴管吸取悬浊液'); return }
    if (stage.slide) { showToast('载玻片已经在载物台上，滴好液滴了'); return }
    setStage(v => ({ ...v, slide: true }))
    showToast('把载玻片放到载物台，滴一滴悬浊液在中央')
  }

  function putCover() {
    if (!stage.slide) { showToast('先把载玻片放到载物台上并滴上悬浊液'); return }
    if (stage.cover) { showToast('盖玻片已经盖好了'); return }
    setStage(v => ({ ...v, cover: true }))
    showToast('盖上盖玻片：标本做好了，可以放到物镜下面观察')
  }

  function adjustFocus() {
    if (!stage.cover) { showToast('先把盖玻片盖好，再调焦'); return }
    if (stage.focus >= 3) { showToast('已经调清楚了，看它自己乱动；要数据就点“开始计时记点”'); return }
    const next = stage.focus + 1
    setStage(v => ({ ...v, focus: next }))
    showToast(next >= 3 ? '视野清楚了！看，小碳粒在不停歇地无规则运动' : '转动粗准焦螺旋，视野一点点变清楚…')
  }

  function switchTemp(next) {
    if (next === temp) return
    setTemp(next)
    clearRun(false)
    setRecords([])
    setUi(v => v + 1)
    showToast(next >= 55 ? '换成热水重做：水温高了，颗粒会动得更凶' : '换成冷水重做：水温低了，颗粒动得慢一些')
  }

  function toggleRun() {
    if (!stage.cover) { showToast('先把标本做好：载玻片 + 盖玻片'); return }
    if (stage.focus < 3) { showToast('视野还没调清楚，先转粗准焦螺旋'); return }
    const next = !running
    setRunning(next)
    if (next && S.current.t === 0) {
      S.current.p.marks = [{ x: S.current.p.x, y: S.current.p.y }]
      setRecords([])
    }
    showToast(next ? `开始观察：每 ${MARK_INTERVAL} s 记一次颗粒位置` : '已暂停观察，数据保留')
  }

  function manualRecord() {
    const s = S.current
    if (!stage.cover || stage.focus < 3) { showToast('先把标本做好并调清视野'); return }
    const m0 = s.p.marks[0]
    setRecords(prev => [...prev, {
      n: prev.length + 1,
      t: +s.t.toFixed(1),
      x: +((s.p.x - m0.x) * UM_PER_PX).toFixed(1),
      y: +((s.p.y - m0.y) * UM_PER_PX).toFixed(1),
    }])
    showToast('已记录当前位置')
  }

  /* ---------------- 绘制 ---------------- */

  function render(R) {
    const { ctx, W, H } = R
    if (!W || !H) return
    const st = stageRef.current
    const s = S.current
    ctx.clearRect(0, 0, W, H)
    ctx.fillStyle = '#F7FAFD'
    ctx.fillRect(0, 0, W, H)

    const portrait = typeof window !== 'undefined' && window.innerWidth <= 700 && window.innerHeight > window.innerWidth
    if (portrait) {
      renderPortrait(ctx, W, H, st, s)
      return
    }

    const sc = Math.min((H - 12) / 360, W / 760)
    ctx.save()
    ctx.translate(W * 0.5, H * 0.52)
    ctx.scale(sc, sc)

    /* 视野 */
    const cx = -62
    const cy = -62
    const r = 104
    const blur = st.cover ? (3 - Math.min(3, st.focus)) * 2.4 : 0
    drawView(ctx, cx, cy, r, {
      temp: tempRef.current,
      particles: st.cover && st.focus >= 1 ? [s.p] : [],
      tone: 'ink',
      blur: st.focus >= 3 ? 0 : blur,
      showPath: true,
      label: st.cover ? '显微镜视野' : '显微镜视野（无标本）',
    })

    /* 放大光路 */
    ctx.save()
    ctx.setLineDash([5, 4])
    ctx.strokeStyle = 'rgba(120,144,156,0.5)'
    ctx.lineWidth = 1.1
    ctx.beginPath()
    ctx.moveTo(150, 18)
    ctx.lineTo(cx + r, cy - 40)
    ctx.moveTo(150, 18)
    ctx.lineTo(cx + r, cy + 40)
    ctx.stroke()
    ctx.restore()

    /* 显微镜 */
    drawMicroscope(ctx, { x: 150, y: 34, scale: 0.86, slide: st.slide, wet: st.cover })

    /* 烧杯 + 悬浊液 */
    if (st.beaker) {
      const liquid = st.ink
        ? { top: 'rgba(196,214,222,0.95)', bot: 'rgba(120,150,164,0.96)' }
        : { top: '#cdeefb', bot: '#8bd0e9' }
      ctx.save()
      ctx.translate(-248, 62)
      drawBeaker(ctx, {
        beaker: RIG.beaker,
        glass: 'photo',
        liquid,
        levelY: RIG.beaker.waterY,
        bottomY: RIG.beaker.bottomY,
        decorate: g => {
          if (!st.ink) return
          // 悬浮的小碳粒
          for (let i = 0; i < 26; i++) {
            const px = -44 + ((i * 37) % 88)
            const py = -6 + ((i * 53) % 30)
            g.beginPath()
            g.arc(px, py, 1.1 + (i % 2) * 0.6, 0, Math.PI * 2)
            g.fillStyle = `rgba(32,36,40,${stirring ? 0.5 : 0.34})`
            g.fill()
          }
        },
      })
      /* 玻璃棒：斜插在杯里，搅拌时轻轻晃动（写实素材版） */
      const wig = stirring ? Math.sin(performance.now() / 120) * 0.05 : 0
      ctx.save()
      ctx.rotate(0.02 + wig)
      if (!drawRigPhoto(ctx, 'rod', { x: -16, y: -19, w: 104, rot: 1.29 })) {
        ctx.beginPath()
        ctx.moveTo(-56, -84)
        ctx.lineTo(14, 26)
        ctx.strokeStyle = 'rgba(214,232,242,0.95)'
        ctx.lineWidth = 5
        ctx.lineCap = 'round'
        ctx.stroke()
        ctx.strokeStyle = 'rgba(47,42,38,0.45)'
        ctx.lineWidth = 1
        ctx.stroke()
      }
      ctx.restore()
      ctx.restore()
    } else {
      // 空位虚线框
      ctx.save()
      ctx.setLineDash([4, 4])
      ctx.strokeStyle = 'rgba(255,182,60,0.7)'
      ctx.lineWidth = 1.4
      ctx.beginPath()
      ctx.rect(-312, 2, 128, 128)
      ctx.stroke()
      ctx.restore()
      chip(ctx, -248, 108, 46, 16, '烧杯', { fs: 8.4, fill: 'rgba(255,248,225,0.9)', stroke: 'rgba(255,182,60,0.8)', color: '#B26A00' })
      // 空位里的烧杯剪影
      ctx.save()
      ctx.translate(-248, 62)
      ctx.beginPath()
      ctx.moveTo(-46, -46)
      ctx.lineTo(-46, 26)
      ctx.quadraticCurveTo(-46, 30, -42, 30)
      ctx.lineTo(42, 30)
      ctx.quadraticCurveTo(46, 30, 46, 26)
      ctx.lineTo(46, -46)
      ctx.strokeStyle = 'rgba(176,190,197,0.75)'
      ctx.lineWidth = 2
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(-45, -6)
      ctx.lineTo(45, -6)
      ctx.strokeStyle = 'rgba(147,196,220,0.85)'
      ctx.lineWidth = 1.6
      ctx.stroke()
      ctx.restore()
    }

    /* 墨汁瓶：深色玻璃墨水瓶（渐变瓶身 + 瓶颈 + 瓶盖 + 玻璃高光 + 标签） */
    ctx.save()
    const inkGrad = ctx.createLinearGradient(-136, 0, -106, 0)
    inkGrad.addColorStop(0, '#4a5057')
    inkGrad.addColorStop(0.3, '#252a2e')
    inkGrad.addColorStop(0.74, '#121518')
    inkGrad.addColorStop(1, '#31373c')
    /* 瓶身（瓶底略窄、肩部收口） */
    ctx.beginPath()
    ctx.moveTo(-135, 100)
    ctx.lineTo(-135, 66)
    ctx.quadraticCurveTo(-135, 60, -129, 59)
    ctx.lineTo(-113, 59)
    ctx.quadraticCurveTo(-107, 60, -107, 66)
    ctx.lineTo(-107, 100)
    ctx.closePath()
    ctx.fillStyle = inkGrad
    ctx.fill()
    /* 瓶颈 */
    ctx.beginPath()
    ctx.roundRect(-127, 47, 15, 13, 2)
    ctx.fillStyle = '#2b3035'
    ctx.fill()
    /* 瓶盖 */
    ctx.beginPath()
    ctx.roundRect(-130.5, 40, 22, 8, 2.5)
    ctx.fillStyle = '#525961'
    ctx.fill()
    /* 玻璃高光 */
    ctx.beginPath()
    ctx.roundRect(-130.5, 68, 4.2, 26, 2)
    ctx.fillStyle = 'rgba(255,255,255,0.22)'
    ctx.fill()
    /* 瓶身标签纸 */
    ctx.beginPath()
    ctx.roundRect(-131, 80, 20, 13, 1.6)
    ctx.fillStyle = 'rgba(236,239,241,0.86)'
    ctx.fill()
    /* 接触阴影 */
    ctx.beginPath()
    ctx.ellipse(-121, 100.5, 17, 2.6, 0, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(40,48,54,0.2)'
    ctx.fill()
    ctx.restore()
    chip(ctx, -121, 108, 36, 14, '墨汁', { fs: 7.6, fill: 'rgba(255,255,255,0.9)' })

    /* 滴管（吸好液后悬在烧杯上方，写实素材版） */
    if (st.piped && !st.slide) {
      if (!drawRigPhoto(ctx, 'drop', { x: -248, y: -6, w: 44 })) {
        ctx.save()
        ctx.translate(-248, -30)
        ctx.beginPath()
        ctx.roundRect(-7, 0, 14, 58, 4)
        ctx.fillStyle = 'rgba(226,240,248,0.9)'
        ctx.fill()
        ctx.strokeStyle = 'rgba(47,42,38,0.55)'
        ctx.lineWidth = 1.1
        ctx.stroke()
        ctx.beginPath()
        ctx.ellipse(0, -6, 13, 9, 0, 0, Math.PI * 2)
        ctx.fillStyle = '#9aa3aa'
        ctx.fill()
        ctx.stroke()
        ctx.beginPath()
        ctx.roundRect(-3, 58, 6, 10, 2)
        ctx.fillStyle = 'rgba(60,70,80,0.8)'
        ctx.fill()
        // 液柱
        ctx.beginPath()
        ctx.roundRect(-4, 10, 8, 34, 3)
        ctx.fillStyle = 'rgba(90,110,120,0.55)'
        ctx.fill()
        ctx.restore()
      }
    }

    /* 烧杯图注放在器材之后，避免玻璃棒/滴管压住文字 */
    if (st.beaker) {
      chip(ctx, -248, -70, 108, 18, st.ink ? '悬浊液（墨汁 + 水）' : '清水 40 mL', {
        fill: st.ink ? 'rgba(236,239,241,0.97)' : 'rgba(227,242,253,0.97)',
        stroke: st.ink ? 'rgba(84,110,122,0.4)' : 'rgba(21,101,192,0.35)',
        color: st.ink ? '#37474F' : '#1565C0',
        fs: 8.6,
      })
    }

    ctx.restore()

    /* 窄屏（侧栏收窄）：画布内补计时 / 水温 / 记点 */
    if (typeof window !== 'undefined' && window.innerWidth <= 900) {
      chip(ctx, W * 0.5, H - 20, 300, 18, `计时 ${Math.floor(s.t)} s · 水温 ${tempRef.current} ℃ · 记点 ${s.p.marks.length}`, {
        fs: 8.6,
        fill: 'rgba(255,255,255,0.95)',
        stroke: 'rgba(176,190,197,0.7)',
        color: '#546E7A',
      })
    }
  }

  /* 竖屏：器材排在下半部抽屉上方的可见区域里（世界坐标不缩放，图注字号保持可读） */
  function renderPortrait(ctx, W, H, st, s) {
    ctx.save()
    ctx.translate(W * 0.5, 0)
    const VH = H
    const cy = VH * 0.38
    const r = Math.min(W * 0.42, VH * 0.26)
    const blur = st.cover ? (3 - Math.min(3, st.focus)) * 2.4 : 0
    drawView(ctx, 0, cy, r, {
      temp: tempRef.current,
      particles: st.cover && st.focus >= 1 ? [s.p] : [],
      tone: 'ink',
      blur: st.focus >= 3 ? 0 : blur,
      showPath: true,
      label: st.cover ? '显微镜视野' : '显微镜视野（无标本）',
    })

    const sx = -44
    const sy = VH * 0.8
    const scSize = 0.38
    ctx.save()
    ctx.setLineDash([5, 4])
    ctx.strokeStyle = 'rgba(120,144,156,0.5)'
    ctx.lineWidth = 1.1
    ctx.beginPath()
    ctx.moveTo(sx, sy - 70 * scSize)
    ctx.lineTo(r * 0.72, cy + r * 0.62)
    ctx.stroke()
    ctx.restore()
    drawMicroscope(ctx, { x: sx, y: sy, scale: scSize, slide: st.slide, wet: st.cover })

    const bx = -W * 0.5 + 50
    const by = VH * 0.82
    const bs = 0.5
    if (st.beaker) {
      const liquid = st.ink
        ? { top: 'rgba(196,214,222,0.95)', bot: 'rgba(120,150,164,0.96)' }
        : { top: '#cdeefb', bot: '#8bd0e9' }
      ctx.save()
      ctx.translate(bx, by)
      ctx.scale(bs, bs)
      drawBeaker(ctx, {
        beaker: RIG.beaker,
        glass: 'photo',
        liquid,
        levelY: RIG.beaker.waterY,
        bottomY: RIG.beaker.bottomY,
        decorate: g => {
          if (!st.ink) return
          for (let i = 0; i < 26; i++) {
            const px = -44 + ((i * 37) % 88)
            const py = -6 + ((i * 53) % 30)
            g.beginPath()
            g.arc(px, py, 1.1 + (i % 2) * 0.6, 0, Math.PI * 2)
            g.fillStyle = `rgba(32,36,40,${stirring ? 0.5 : 0.34})`
            g.fill()
          }
        },
      })
      ctx.save()
      ctx.rotate(0.02)
      if (!drawRigPhoto(ctx, 'rod', { x: -16, y: -19, w: 104, rot: 1.29 })) {
        ctx.beginPath()
        ctx.moveTo(-56, -84)
        ctx.lineTo(14, 26)
        ctx.strokeStyle = 'rgba(214,232,242,0.95)'
        ctx.lineWidth = 5
        ctx.lineCap = 'round'
        ctx.stroke()
      }
      ctx.restore()
      ctx.restore()
    } else {
      ctx.save()
      ctx.translate(bx, by)
      ctx.scale(bs, bs)
      ctx.beginPath()
      ctx.moveTo(-46, -46)
      ctx.lineTo(-46, 26)
      ctx.quadraticCurveTo(-46, 30, -42, 30)
      ctx.lineTo(42, 30)
      ctx.quadraticCurveTo(46, 30, 46, 26)
      ctx.lineTo(46, -46)
      ctx.strokeStyle = 'rgba(176,190,197,0.8)'
      ctx.lineWidth = 2
      ctx.stroke()
      ctx.restore()
      chip(ctx, bx, by + 34, 44, 15, '烧杯', { fs: 8.2, fill: 'rgba(255,248,225,0.92)', stroke: 'rgba(255,182,60,0.8)', color: '#B26A00' })
    }

    /* 墨汁瓶：深色玻璃瓶（瓶身渐变 + 瓶颈 + 瓶盖 + 高光） */
    ctx.save()
    const ibx = bx + 47
    const iby = by - 30
    const bodyGrad = ctx.createLinearGradient(ibx, 0, ibx + 22, 0)
    bodyGrad.addColorStop(0, '#454b52')
    bodyGrad.addColorStop(0.32, '#23282c')
    bodyGrad.addColorStop(0.74, '#121518')
    bodyGrad.addColorStop(1, '#2d3338')
    /* 瓶身（下宽上收） */
    ctx.beginPath()
    ctx.moveTo(ibx + 1, iby + 34)
    ctx.lineTo(ibx + 1, iby + 13)
    ctx.quadraticCurveTo(ibx + 1, iby + 10, ibx + 5, iby + 9)
    ctx.lineTo(ibx + 17, iby + 9)
    ctx.quadraticCurveTo(ibx + 21, iby + 10, ibx + 21, iby + 13)
    ctx.lineTo(ibx + 21, iby + 34)
    ctx.closePath()
    ctx.fillStyle = bodyGrad
    ctx.fill()
    /* 瓶颈 */
    ctx.beginPath()
    ctx.roundRect(ibx + 7.5, iby + 2, 7, 8, 1.4)
    ctx.fillStyle = '#2a2f34'
    ctx.fill()
    /* 瓶盖 */
    ctx.beginPath()
    ctx.roundRect(ibx + 5.5, iby - 2, 11, 5, 1.6)
    ctx.fillStyle = '#4d545b'
    ctx.fill()
    /* 玻璃高光 */
    ctx.beginPath()
    ctx.roundRect(ibx + 4.4, iby + 14.5, 2.6, 15, 1.4)
    ctx.fillStyle = 'rgba(255,255,255,0.2)'
    ctx.fill()
    /* 瓶身标签 */
    ctx.beginPath()
    ctx.roundRect(ibx + 4, iby + 20, 14, 8, 1.2)
    ctx.fillStyle = 'rgba(236,239,241,0.82)'
    ctx.fill()
    ctx.restore()
    chip(ctx, bx + 47, by + 14, 32, 13, '墨汁', { fs: 7.2, fill: 'rgba(255,255,255,0.9)' })

    if (st.piped && !st.slide) {
      if (!drawRigPhoto(ctx, 'drop', { x: bx, y: by - 46, w: 30 })) {
        ctx.save()
        ctx.translate(bx, by - 70)
        ctx.beginPath()
        ctx.roundRect(-6, 0, 12, 48, 4)
        ctx.fillStyle = 'rgba(226,240,248,0.9)'
        ctx.fill()
        ctx.strokeStyle = 'rgba(47,42,38,0.55)'
        ctx.lineWidth = 1.1
        ctx.stroke()
        ctx.beginPath()
        ctx.ellipse(0, -6, 11, 8, 0, 0, Math.PI * 2)
        ctx.fillStyle = '#9aa3aa'
        ctx.fill()
        ctx.restore()
      }
    }

    /* 烧杯图注放最后，避免玻璃棒/滴管压住文字 */
    if (st.beaker) {
      chip(ctx, bx, by - 48, 100, 16, st.ink ? '悬浊液（墨汁 + 水）' : '清水 40 mL', {
        fill: st.ink ? 'rgba(236,239,241,0.97)' : 'rgba(227,242,253,0.97)',
        stroke: st.ink ? 'rgba(84,110,122,0.4)' : 'rgba(21,101,192,0.35)',
        color: st.ink ? '#37474F' : '#1565C0',
        fs: 8.2,
      })
    }

    ctx.restore()
  }

  const checklist = [
    { label: '清水 + 墨汁', on: stage.beaker && stage.ink },
    { label: '搅匀成悬浊液', on: stage.stirred },
    { label: '滴管吸液', on: stage.piped },
    { label: '载玻片滴液', on: stage.slide },
    { label: '盖盖玻片', on: stage.cover },
    { label: '调焦清楚', on: stage.focus >= 3 },
  ]

  const cards = [
    { id: 'beaker', name: '清水烧杯', icon: 'beaker', onClick: addBeaker, on: stage.beaker },
    { id: 'ink', name: '墨汁', icon: 'ink', onClick: addInk, on: stage.ink },
    { id: 'rod', name: '玻璃棒', icon: 'rod', onClick: stir, on: stage.stirred, busy: stirring },
    { id: 'pipette', name: '胶头滴管', icon: 'dropper', onClick: pipette, on: stage.piped },
    { id: 'slide', name: '载玻片', icon: 'slide', onClick: putSlide, on: stage.slide },
    { id: 'cover', name: '盖玻片', icon: 'cover', onClick: putCover, on: stage.cover },
    { id: 'focus', name: '调焦螺旋', icon: 'knob', onClick: adjustFocus, on: stage.focus >= 3, extra: `×${stage.focus}` },
  ]

  void ui

  return (
    <div className="nb-brownian">
      <div className="nbbr-stagewrap">
        <canvas ref={canvasRef} className="nbbr-canvas" />
        <div className="nbbr-tablebtn">
          <button type="button" onClick={() => setTableOpen(v => !v)}>▦ 数据表</button>
        </div>
      </div>

      <aside className="nbbr-side">
        <div className="nbbr-sidehead">
          <div>
            <div className="nbbr-title">用显微镜观察布朗运动</div>
            <div className="nbbr-sub">墨汁 · 悬浊液 · 每隔 {MARK_INTERVAL} s 记一个位置</div>
          </div>
        </div>

        <div className="nbbr-check">
          {checklist.map((it, i) => (
            <span key={it.label} className={`nbbr-step${it.on ? ' is-on' : ''}`}>
              <b>{i + 1}</b>{it.label}
            </span>
          ))}
        </div>

        <div className="nbbr-temp">
          <button type="button" className={`nbbr-tbtn${temp < 55 ? ' is-on' : ''}`} onClick={() => switchTemp(20)}>❄ 冷水 20 ℃</button>
          <button type="button" className={`nbbr-tbtn${temp >= 55 ? ' is-on' : ''}`} onClick={() => switchTemp(80)}>🔥 热水 80 ℃</button>
        </div>

        <div className="nbbr-cards">
          {cards.map(c => (
            <button key={c.id} type="button" className={`nbbr-card${c.on ? ' is-on' : ''}`} onClick={c.onClick}>
              <span className="nbbr-icon"><Ico kind={c.icon} /></span>
              <span className="nbbr-cname">{c.name}{c.extra ? ` ${c.extra}` : ''}</span>
              {c.busy && <span className="nbbr-busy">搅拌中…</span>}
            </button>
          ))}
        </div>

        <div className="nbbr-live">
          <div><span>观察时间</span><b>{Math.floor(S.current.t)} s</b></div>
          <div><span>水温</span><b>{temp} ℃</b></div>
          <div><span>轨迹点</span><b>{S.current.p.marks.length}</b></div>
        </div>

        <div className="nbbr-actions">
          <button type="button" className={running ? 'nbbr-btn is-run' : 'nbbr-btn'} onClick={toggleRun}>
            {running ? '⏸ 暂停计时' : '▶ 开始计时记点'}
          </button>
          <button type="button" className="nbbr-btn" onClick={manualRecord}>记录一次</button>
          <button type="button" className="nbbr-btn" onClick={() => { clearRun(); showToast('轨迹已清空，重新观察') }}>清空轨迹</button>
        </div>
        <div className="nbbr-note">红线只是每 {MARK_INTERVAL} s 取样连线，真实路径是淡红色那团乱麻。</div>
      </aside>

      {toast && <div className="nbbr-toast">{toast}</div>}

      {tableOpen && (
        <div className="nbbr-modal">
          <div className="nbbr-mhead">
            <b>颗粒位置记录表</b>
            <button type="button" onClick={() => setTableOpen(false)}>×</button>
          </div>
          <table>
            <thead>
              <tr><th>序号</th><th>t / s</th><th>x / μm</th><th>y / μm</th></tr>
            </thead>
            <tbody>
              {records.length === 0 && <tr><td colSpan={4}>还没有记录，点“开始计时记点”后每 3 s 自动记一次</td></tr>}
              {records.map(r => (
                <tr key={r.n}>
                  <td>{r.n}</td>
                  <td>{r.t}</td>
                  <td>{r.x.toFixed(1)}</td>
                  <td>{r.y.toFixed(1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="nbbr-mfoot">把表里的点按顺序连起来，就是视野里那条折线</div>
        </div>
      )}

      <style>{`
.nb-brownian { position: relative; display: flex; width: 100%; height: 100%; min-height: 0; background: #F7FAFD; font-family: ${FONT}; }
.nbbr-stagewrap { position: relative; flex: 1 1 auto; min-width: 0; min-height: 0; }
.nbbr-canvas { display: block; width: 100%; height: 100%; touch-action: none; }
.nbbr-tablebtn { position: absolute; right: 10px; top: 10px; z-index: 3; }
.nbbr-tablebtn button { border: 1px solid #CFD8DC; background: rgba(255,255,255,0.95); color: #455A64; border-radius: 8px; padding: 5px 10px; font-size: 11px; cursor: pointer; }
.nbbr-side { flex: 0 0 232px; width: 232px; border-left: 1px solid #DDE5ED; background: #fff; display: flex; flex-direction: column; gap: 8px; padding: 10px 10px 12px; box-sizing: border-box; min-height: 0; overflow-y: auto; }
.nbbr-title { font-size: 13px; font-weight: 800; color: #263238; }
.nbbr-sub { font-size: 10px; color: #78909C; margin-top: 2px; line-height: 1.5; }
.nbbr-check { display: flex; flex-wrap: wrap; gap: 5px; }
.nbbr-step { display: inline-flex; align-items: center; gap: 4px; font-size: 10.5px; color: #78909C; background: #F5F7FA; border: 1px solid #E3EAF2; border-radius: 999px; padding: 3px 8px; }
.nbbr-step b { display: inline-flex; width: 13px; height: 13px; border-radius: 50%; background: #CFD8DC; color: #fff; font-size: 8.5px; align-items: center; justify-content: center; }
.nbbr-step.is-on { color: #2E7D32; border-color: #C8E6C9; background: #F1F8E9; }
.nbbr-step.is-on b { background: #43A047; }
.nbbr-temp { display: flex; gap: 6px; }
.nbbr-tbtn { flex: 1 1 0; border: 1px solid #CFD8DC; background: #FAFCFE; color: #546E7A; border-radius: 8px; padding: 6px 4px; font-size: 10.5px; cursor: pointer; }
.nbbr-tbtn.is-on { border-color: #FB8C00; background: #FFF3E0; color: #E65100; font-weight: 700; }
.nbbr-cards { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
.nbbr-card { position: relative; display: flex; flex-direction: column; align-items: center; gap: 3px; border: 1px solid #CFD8DC; background: #FAFCFE; border-radius: 9px; padding: 6px 2px 5px; cursor: pointer; }
.nbbr-card.is-on { border-color: #66BB6A; background: #F1F8E9; }
.nbbr-card:hover { border-color: #90A4AE; }
.nbbr-icon { display: inline-flex; align-items: center; justify-content: center; height: 20px; }
.nbbr-svgico { display: block; }
.nbbr-cname { font-size: 10.5px; color: #455A64; text-align: center; }
.nbbr-busy { position: absolute; bottom: 1px; font-size: 8px; color: #B26A00; }
.nbbr-live { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 4px; background: #F8FAFC; border: 1px solid #E3EAF2; border-radius: 9px; padding: 6px 8px; }
.nbbr-live div { display: flex; flex-direction: column; gap: 1px; font-size: 9.5px; color: #78909C; }
.nbbr-live b { font-size: 11.5px; color: #263238; }
.nbbr-actions { display: flex; flex-direction: column; gap: 5px; margin-top: auto; }
.nbbr-btn { border: 1px solid #FB8C00; background: #FFF3E0; color: #E65100; border-radius: 8px; padding: 7px 8px; font-size: 11.5px; font-weight: 700; cursor: pointer; }
.nbbr-btn.is-run { border-color: #C62828; background: #FDECEA; color: #C62828; }
.nbbr-note { font-size: 10px; color: #8497a0; line-height: 1.55; }
.nbbr-toast { position: absolute; left: 50%; bottom: 18px; transform: translateX(-50%); background: rgba(20,24,28,0.9); color: #fff; border-radius: 999px; padding: 7px 16px; font-size: 12px; z-index: 40; box-shadow: 0 6px 18px rgba(0,0,0,0.25); }
.nbbr-modal { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); width: 340px; max-height: calc(100% - 32px); background: #fff; border: 1px solid #DDE5ED; border-radius: 10px; box-shadow: 0 14px 34px rgba(38,50,56,0.18); z-index: 50; display: flex; flex-direction: column; overflow: hidden; }
.nbbr-mhead { display: flex; align-items: center; justify-content: space-between; padding: 8px 12px; border-bottom: 1px solid #EEF2F6; font-size: 12px; color: #263238; }
.nbbr-mhead button { border: 0; background: transparent; font-size: 18px; color: #90A4AE; cursor: pointer; }
.nbbr-modal table { border-collapse: collapse; width: 100%; font-size: 11px; }
.nbbr-modal th, .nbbr-modal td { border: 1px solid #EEF2F6; padding: 5px 4px; text-align: center; color: #455A64; }
.nbbr-modal th { background: #F7FAFD; color: #546E7A; font-weight: 700; }
.nbbr-modal tbody { display: block; max-height: 240px; overflow-y: auto; width: 100%; }
.nbbr-modal thead { display: table; width: 100%; table-layout: fixed; }
.nbbr-modal tbody tr { display: table; width: 100%; table-layout: fixed; }
.nbbr-mfoot { padding: 6px 10px; font-size: 9.5px; color: #90A4AE; border-top: 1px solid #EEF2F6; }
@media (max-width: 1100px) { .nbbr-side { flex-basis: 200px; width: 200px; padding: 8px; } }
@media (max-height: 560px), (max-width: 700px) {
  .nbbr-side { flex-basis: 132px; width: 132px; padding: 6px 5px 46px; gap: 5px; }
  .nbbr-title { font-size: 10px; }
  .nbbr-sub { display: none; }
  .nbbr-check { display: none; }
  .nbbr-cards { grid-template-columns: 1fr 1fr; gap: 3px; }
  .nbbr-card { padding: 3px 1px; border-radius: 7px; }
  .nbbr-icon { height: 14px; }
  .nbbr-svgico { width: 14px; height: 14px; }
  .nbbr-cname { font-size: 8px; }
  .nbbr-tbtn { font-size: 9px; padding: 4px 2px; white-space: nowrap; }
  .nbbr-live { display: none; }
  .nbbr-btn { padding: 5px 4px; font-size: 10px; }
  .nbbr-note { display: none; }
  .nbbr-tablebtn { right: 6px; top: 6px; }
  .nbbr-modal { left: 8px; right: 8px; width: auto; top: 34px; }
}
@media (pointer: coarse) and (orientation: portrait) and (max-width: 700px) {
  .nb-brownian { flex-direction: column; height: auto; min-height: 0; }
  .nbbr-stagewrap { flex: 0 0 auto; height: 58vh; min-height: 300px; max-height: 560px; }
  .nbbr-side { position: static; width: 100% !important; height: auto; max-height: none; flex: 0 0 auto; min-height: 0; border-left: none; border-top: 1px solid #DDE5ED; }
  .nbbr-check { display: none; }
  .nbbr-title { font-size: 12px; }
  .nbbr-sub { display: block; }
  .nbbr-check { display: flex; }
  .nbbr-live { display: grid; }
  .nbbr-cards { grid-template-columns: repeat(4, 1fr); gap: 5px; }
  .nbbr-card { padding: 5px 2px; border-radius: 8px; }
  .nbbr-icon { height: 18px; }
  .nbbr-svgico { width: 18px; height: 18px; }
  .nbbr-cname { font-size: 9px; }
  .nbbr-tbtn { font-size: 10px; padding: 5px 3px; }
  .nbbr-btn { padding: 7px 8px; font-size: 11px; }
  .nbbr-modal { left: 50%; top: 42%; transform: translate(-50%, -50%); width: min(340px, 92%); right: auto; }
}
`}</style>
    </div>
  )
}
