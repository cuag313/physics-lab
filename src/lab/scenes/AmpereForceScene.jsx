import { useState, useRef, useEffect, useCallback } from 'react'
import { eventToCanvas } from '../utils/pointerPos'
import SceneShell from '../ui/SceneShell'
import InfoDock from '../ui/InfoDock'
import RichText from '../ui/RichText'
import { drawKnowledgeCard } from '../ui/knowledgeCard'
import { useStageLayout } from '../utils/stageLayout'
import {
  rr, T, chip, softCard, clamp, line, drawButton,
} from './labArtKit'
import { drawChart } from './ampereArt'
import { drawAmpereBench } from './ampereBenchPhoto'
import { drawAmpScene, afLayout, AF_DUR, AF_STEPS } from './ampereTab1Rig.js'
import {
  CFG, WIRES, MODES as AMP_MODES, readAt, fitLine, DEMO_I, DEMO_A,
} from './ampereModel.js'

/**
 * AmpereForceScene — ⚡ 探究安培力影响因素
 *
 * 版式照「测量电源电动势和内阻 / 多用电表」：双页 Tab1 认识、Tab2 动手。
 * 器材与做法 1:1 对标抖音实验视频（上海中将 数字化实验室）：
 *   · 安培力实验支架（上方角度盘）+ U 形磁铁压在 0.01 g 无线电子天平上
 *   · 可调直流电源 + 电流传感器/电流表；l1/l2/l3 三根单匝导线
 *   · 原理：导线受竖直向上安培力 F，反作用力 F′ 竖直向下压磁铁，
 *     天平读数 m 就代表 F 的大小（m = F/g）
 *   · 三个探究（控制变量）：F–I、F–L、F–sinα；角度 α 是「导线与磁场」的夹角
 *
 * 物理口径：B = 1.0 T（U 形磁铁缝隙），g = 9.8 m/s²，l1/l2/l3 = 1/2/3 cm，
 *           I = 0.20…1.20 A，α = 0…90°，m(g) = B I L sinα / g × 1000。
 *           例：I=1.0 A、L=3 cm、α=90° → F=3.0×10⁻² N → m=3.06 g（与视频 2.93 g 同量级）。
 */

/* 物理口径唯一来源：src/lab/scenes/ampereModel.js（改数值只改那边，并同步文案与单测） */
const GRAV = CFG.G
const I_MIN = CFG.I_MIN
const I_MAX = CFG.I_MAX
const LEN = WIRES
const MODES = AMP_MODES

const TASK_DEFS = [
  { id: 'tare', t: '通电前给天平置零', d: '先开天平、点「置零」去皮：把磁铁和支架的自重扣掉，读数才是安培力' },
  { id: 'first', t: '合闸，记录第 1 组', d: '合上电源开关，点「记录这一组」：天平读数是 m(g)，换算 F = mg' },
  { id: 'cur', t: '研究 F–I：改 4 次电流', d: '模式切到「F–I」，转电源旋钮拉开电流，记 4 组以上，点会自动连成直线' },
  { id: 'len', t: '换 l1 / l2 / l3 三根导线', d: '模式切到「F–l」，分别换 1 cm、2 cm、3 cm 的单匝导线各记一组' },
  { id: 'ang', t: '研究 F–sinα：改 4 个角度', d: '模式切到「F–sinα」，拖角度盘改 0°/30°/60°/90°，记 4 组，横轴用 sinα' },
  { id: 'off', t: '断开电源收尾', d: '三个探究都做完，断开开关：天平回零、导线不再受力' },
]

function jitter(seed, amp) {
  const v = ((seed * 9301 + 49297) % 233280) / 233280
  return (v - 0.5) * 2 * amp
}

/* Tab1 右栏六栏文案（精炼版：目的 ≤40 字、原理 ≤150 字、每步 ≤60 字） */
const LESSON = {
  purpose: '会用天平称安培力，探究 F 与 I、l、α 的关系。',
  principle: '**F = BIl sinα**。导线受向上 F，磁铁受向下 F′，天平读数 m 即安培力。\n**F = mg**，g = 9.8 N/kg。',
  apparatus: '可调电源、闸刀、电流表 0–3 A、支架 + U 形磁铁、单匝导线 l₁/l₂/l₃、**0.01 g 电子天平**。',
  steps: [
    ['按 ①–⑥ 认全六件器材。', '导线插支架，底边落在磁铁缝里，**开关断开**。'],
    ['先置零，扣掉磁铁自重 **12.34 g**。', '合闸，读 m 再换算 **F = mg**。'],
    ['只改 I 记 6 组；只改 l，换三根线。', '只改 α，看 m 与 **sinα** 成正比。'],
    ['三条都过原点 → 成正比。', '得 **F = BIl sinα**。'],
  ],
  notes: [
    ['⚠ 天平量程 5 g，最大读数 3.67 g。'],
    ['⚠ 不置零，读数混着磁铁自重。'],
    ['⚠ 换 l、改 α 前先断电。'],
    ['⚠ m 是质量不是力，**F = mg**。'],
  ],
  conclusion: [
    '天平读数的变化量，就是安培力的「秤」。',
    '**F = mg**。I=0.60 A、l=3 cm、α=90° → 1.80×10⁻² N。',
    '**m ∝ I、m ∝ l、m ∝ sinα**，三图都过原点。',
    '**F = BIl sinα**；α=90° 时 F = BIl。',
  ],
}

const TAB1 = '📊 实验演示'
const TAB2 = '🔧 自己动手'

/* Tab2 虚拟板尺寸与版式（设计坐标，最终整板按 stage 自适应缩放） */
const BOARD_W = 1000
const BOARD_H = 760
const BOARD_H_COMPACT = 380
const GEO_DESK = {
  bench: { x: 0, y: 0, w: 600, h: 760 },
  rd: { x: 620, y: 16, w: 360, h: 116 },
  ch: { x: 620, y: 146, w: 360, h: 300 },
  tb: { x: 620, y: 458, w: 360, h: 150 },
  rc: { x: 620, y: 618, w: 360, h: 132 },
  fs: 1,
}
/* 紧凑板（手机横屏）：器材台固定 300×380 在左，右侧两列卡片；板宽随画布宽高比自适应，
   这样 844 宽与 667 窄屏都能按「高度铺满」缩放，不会因为板定死 1000 宽而整幅缩小 */
const COMPACT_BENCH_W = 300
const compactGeo = (BW) => {
  const cw = (BW - COMPACT_BENCH_W - 6 - 12) / 2
  const x2 = COMPACT_BENCH_W + 6 + cw + 12
  return {
    bench: { x: 0, y: 0, w: COMPACT_BENCH_W, h: 380 },
    rd: { x: COMPACT_BENCH_W + 6, y: 6, w: cw, h: 104 },
    tb: { x: COMPACT_BENCH_W + 6, y: 116, w: cw, h: 156 },
    btns: { x: COMPACT_BENCH_W + 6, y: 278, w: cw, h: 92 },
    ch: { x: x2, y: 6, w: cw, h: 250 },
    rc: { x: x2, y: 262, w: cw, h: 110 },
    fs: 1.15,
  }
}

export default function AmpereForceScene() {
  const canvasRef = useRef(null)
  const animRef = useRef(null)
  const lastKey = useRef('')
  const [, forceUpdate] = useState(0)
  const [tab, setTab] = useState(1)
  const { compact, portrait } = useStageLayout()

  const S = useRef({
    tab: 1,
    mode: 'I',
    I: 0.8,
    lenIdx: 2,
    theta: 90,
    closed: false,
    tare: false,
    records: [],
    seed: 5,
    learnClosed: true,
    learnAlpha: 90,
    hintText: '',
    drag: null,
    cardScroll: 0,
    cardDrag: null,
    tasks: {},
    seen: {},
    /* Tab1 四步 */
    step: 0,
    t: 0,
    run: false,
    manual: false,
    clock: 0,
  })

  /* 虚拟板：桌面用 1000×760（竖排实物台 + 一列卡片）；
     手机横屏（画布 844×304）换 1000×380 的紧凑板，器材台缩到左侧 300×380、卡片拆成两列，
     否则按 760 高缩放只剩 0.266 倍，实物台缩成中间一小块、读数卡窄到看不清。 */
  const layout = useCallback((W, H) => {
    const compact = W < 1000 || H < 540
    const RAIL = 44
    const panelW = compact ? 0 : Math.max(306, Math.min(W * 0.285, 420))
    const panel = compact ? null : { x: W - 10 - RAIL - panelW, y: 10, w: panelW, h: H - 20 }
    // 紧凑界面右侧留 56 px 给 InfoDock 的实/操/提气泡，别让气泡压住卡片
    const stage = {
      x: 8,
      y: 8,
      w: compact ? W - 16 - 56 : panel.x - 18,
      h: H - 16,
    }
    // 之前这里给手机让了 86 px 的「工具栏遮挡」，实测工具栏在画布上方、并不重叠，纯属浪费高度
    const vh = compact ? BOARD_H_COMPACT : BOARD_H
    // 紧凑档板宽随画布宽高比走（窄屏不再被固定 1000 宽拖成 0.6 倍），上下限保证卡片列宽不至于挤成一团
    const vw = compact
      ? Math.round(Math.max(780, Math.min(1040, (vh * stage.w) / stage.h)))
      : BOARD_W
    const ss = Math.max(0.3, Math.min(1.32, Math.min(stage.w / vw, stage.h / vh)))
    const dw = vw * ss
    const dh = vh * ss
    const ox = stage.x + (stage.w - dw) / 2
    const oy = stage.y + (stage.h - dh) / 2
    return {
      compact, panel, stage, s: ss, ox, oy, vw, vh,
      X: (v) => ox + v * ss,
      Y: (v) => oy + v * ss,
      R: (x, y, w, h) => ({ x: ox + x * ss, y: oy + y * ss, w: w * ss, h: h * ss }),
      V: (v) => v * ss,
    }
  }, [])

  /* ================================================================
   *  物理读数
   * ================================================================ */
  function measure(s) {
    const w = LEN[s.lenIdx]
    const r = readAt({ I: s.I, Lcm: w.cm, theta: s.theta, closed: s.closed, tare: s.tare })
    return { ...r, Lcm: w.cm, L: w.cm / 100, theta: s.theta, I: s.I }
  }

  function modePoints(s, mode) {
    const M = MODES[mode]
    const list = s.records.filter((p) => p.mode === mode)
    return list.map((p) => ({ x: M.x(p), y: p.m, p }))
  }

  function modeFit(s, mode) {
    return fitLine(modePoints(s, mode))
  }

  function setMode(s, mode) {
    s.mode = mode
    if (mode === 'I') { s.lenIdx = 2; s.theta = 90 }
    if (mode === 'L') { s.I = 0.8; s.theta = 90 }
    if (mode === 'A') { s.I = 0.8; s.lenIdx = 2 }
    s.hintText = `已切到「${MODES[mode].label}」：其余两个量固定，只改这一个`
  }

  /* 改东西之前自动断电：真实操作也是先断再换，省得点不动 */
  function dropPower(s) {
    if (!s.closed) return false
    s.closed = false
    return true
  }
  function doTare(s) {
    const dropped = dropPower(s)
    if (s.tare) { s.hintText = '天平已经置零过了，直接合闸读数就行'; return }
    s.tare = true
    s.hintText = dropped
      ? '已自动断开电源再置零：读数从现在起就是纯安培力'
      : '天平已置零：读数从现在起就是导线对磁铁的压力（安培力）'
  }
  function doMode(s, key) {
    const dropped = dropPower(s)
    setMode(s, key)
    if (dropped) s.hintText = `已自动断电，切到「${MODES[key].label}」`
  }
  function doLen(s, i) {
    let pre = ''
    if (s.mode !== 'L') { doMode(s, 'L'); pre = '已自动切到「F–l」；' }
    else if (dropPower(s)) pre = '已自动断电；'
    s.lenIdx = i
    s.hintText = `${pre}换上 ${LEN[i].id}（${LEN[i].cm} cm）`
  }

  function recordPoint(s) {
    if (!s.tare) return '先点天平上的「置零」去皮，再合闸记录'
    if (!s.closed) return '先合上电源开关，导线通电才有安培力'
    const list = s.records.filter((p) => p.mode === s.mode)
    if (list.length >= 4) return `「${MODES[s.mode].label}」已经记满 4 组，换下一个探究`
    if (s.records.length >= 12) return '数据够多了，先清空或收尾'
    const m = measure(s)
    const dup = list.some((p) => (
      Math.abs(p.I - s.I) < 0.04
      && p.Lcm === m.Lcm
      && Math.abs(Math.sin((p.theta * Math.PI) / 180) - Math.sin((m.theta * Math.PI) / 180)) < 0.03
    ))
    if (dup) return '这一组和刚才的点几乎重合，把变量改一改再记'
    s.seed += 1
    s.records.push({
      mode: s.mode,
      I: s.I,
      Lcm: m.Lcm,
      theta: s.theta,
      m: Math.round((m.m + jitter(s.seed, 0.003)) * 100) / 100,
    })
    return null
  }

  /* ================================================================
   *  绘制入口
   * ================================================================ */
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const R = { canvas, ctx: canvas.getContext('2d'), W: 0, H: 0 }
    /* 位图尺寸每帧按真实显示尺寸同步：两个 Tab 的可用宽度不同（Tab1 有右栏），
       切 Tab 不会触发 window resize，只在挂载时量一次会把画面横向拉伸 */
    const syncSize = () => {
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      if (!w || !h) return false
      const dpr = Math.min(devicePixelRatio || 1, 2)
      const cw = Math.round(w * dpr)
      const ch = Math.round(h * dpr)
      if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch }
      R.ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      R.W = w
      R.H = h
      return true
    }
    syncSize()
    canvas._R = R
    let last = performance.now()
    const loop = (now) => {
      const dt = Math.min(Math.max(0, (now - last) / 1000), 0.05)
      last = now
      tickTab1(dt)
      if (syncSize()) render(R)
      animRef.current = requestAnimationFrame(loop)
    }
    animRef.current = requestAnimationFrame(loop)
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function render(R) {
    const ctx = R.ctx
    const { W, H } = R
    if (!W || !H) return
    ctx.clearRect(0, 0, W, H)
    const bg = ctx.createLinearGradient(0, 0, W * 0.3, H)
    bg.addColorStop(0, '#F7FAF6')
    bg.addColorStop(0.55, '#EEF3ED')
    bg.addColorStop(1, '#E6EDE5')
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, W, H)
    const glow = ctx.createRadialGradient(W * 0.28, H * 0.3, 20, W * 0.28, H * 0.3, Math.max(W, H) * 0.75)
    glow.addColorStop(0, 'rgba(255,255,255,0.62)')
    glow.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, W, H)

    R._hits = []
    R._cardBox = null
    if (S.current.tab === 1) {
      const isCompact = W < 700 || H < 460
      const L = afLayout(W, H, isCompact)
      ctx.save()
      ctx.translate(W / 2, H / 2)
      ctx.scale(L.k, L.k)
      const ui = learnUi(S.current)
      const hits = drawAmpScene(ctx, L, S.current.step, S.current.t, ui)
      ctx.restore()
      R._hits = hits.map((h) => ({
        x: W / 2 + h.x * L.k,
        y: H / 2 + h.y * L.k,
        w: h.w * L.k,
        h: h.h * L.k,
        cursor: 'pointer',
        onClick: () => onHit(h.id),
      }))
    } else {
      const lay = layout(W, H)
      renderPractice(ctx, R, lay)
    }
    R.canvas._hits = R._hits
    R.canvas._cardBox = R._cardBox
    R.canvas._st = S.current
  }

  /* ================================================================
   *  Tab 1：四步暗场（仪表读数一律走 ampereModel）
   * ================================================================ */
  function learnUi(s) {
    const r = readAt({ I: s.I, Lcm: LEN[s.lenIdx].cm, theta: s.theta, closed: s.closed, tare: s.tare })
    return { I: s.I, lenCm: LEN[s.lenIdx].cm, theta: s.theta, closed: s.closed, tare: s.tare, F: r.F, m: r.m, reading: r.reading }
  }

  function tickTab1(dt) {
    const s = S.current
    if (s.tab !== 1) return
    s.clock += dt
    if (s.run) {
      const dur = AF_DUR[s.step]
      s.t = Math.min(dur, s.t + dt)
      const tt = s.t
      if (s.step === 0) { s.tare = false; s.closed = false }
      if (s.step === 1) { s.tare = tt > 2.6; s.closed = tt > 5.0 }
      if (s.step === 2) {
        s.tare = true
        s.closed = true
        const s3 = dur / 3
        if (tt < s3) {
          s.I = DEMO_I[Math.min(DEMO_I.length - 1, Math.floor((tt / s3) * DEMO_I.length))]
          s.lenIdx = 2
          s.theta = 90
        } else if (tt < s3 * 2) {
          s.I = 1.0
          s.lenIdx = Math.min(2, Math.floor(((tt - s3) / s3) * 3))
          s.theta = 90
        } else {
          s.I = 1.0
          s.lenIdx = 2
          s.theta = DEMO_A[Math.min(DEMO_A.length - 1, Math.floor(((tt - s3 * 2) / s3) * DEMO_A.length))]
        }
      }
      if (s.step === 3) { s.tare = true; s.closed = true; s.I = 1.0; s.lenIdx = 2; s.theta = 90 }
    }
    const key = `${s.step}|${s.t.toFixed(1)}|${s.closed ? 1 : 0}|${s.tare ? 1 : 0}|${s.I}|${s.lenIdx}|${s.theta}`
    if (key !== lastKey.current) {
      lastKey.current = key
      forceUpdate((n) => n + 1)
    }
  }

  function onHit(id) {
    const s = S.current
    s.run = false
    s.manual = true
    if (id === 'switch') s.closed = !s.closed
    if (id === 'dial') s.theta = s.theta >= 90 ? 0 : s.theta + 30
    if (id === 'wire') s.lenIdx = (s.lenIdx + 1) % LEN.length
    lastKey.current = ''
    forceUpdate((n) => n + 1)
  }

  function chooseStep(i) {
    const s = S.current
    s.step = i
    s.t = 0
    s.run = false
    s.manual = false
    if (i === 0) { s.closed = false; s.tare = false }
    if (i >= 2) { s.closed = true; s.tare = true; s.I = 1.0; s.lenIdx = 2; s.theta = 90 }
    lastKey.current = ''
    forceUpdate((n) => n + 1)
  }

  function primaryFn() {
    const s = S.current
    const d = AF_DUR[s.step]
    if (!s.run || s.t >= d) { s.t = 0; s.run = true; s.manual = false } else { s.t = d; s.run = true }
    lastKey.current = ''
    forceUpdate((n) => n + 1)
  }

  /* ================================================================
   *  Tab 2：自己动手
   * ================================================================ */
  function renderPractice(ctx, R, lay) {
    const s = S.current
    const k = lay.s
    const m = measure(s)
    const G = lay.compact ? compactGeo(lay.vw) : GEO_DESK
    const fs = (v) => v * G.fs

    ctx.save()
    ctx.translate(lay.ox, lay.oy)
    ctx.scale(k, k)

/* ---------- NB 风格 1:1 实物台（ampereBenchPhoto.js）----------
       电流表 / 闸刀用 NB 原厂实拍件；可调电源、支架+角度盘+U 形磁铁、
       0.01 g 电子天平、三根单匝导线按 1:1 矢量复刻；走线全部顺接、零交叉。 */
    const benchHits = []
    const act = {
      toggleSwitch: () => {
        s.closed = !s.closed
        s.hintText = s.closed
          ? '已合闸：导线通电，天平读数开始代表安培力'
          : '已断电：导线不再受安培力，读数回自重'
        forceUpdate((n) => n + 1)
      },
      setIByDrag: (dI) => {
        if (s.mode !== 'I') doMode(s, 'I')
        s.I = clamp(Math.round((s.I + dI) * 50) / 50, I_MIN, I_MAX)
      },
      focusI: () => { if (s.mode !== 'I') { doMode(s, 'I'); forceUpdate((n) => n + 1) } },
      tare: () => { doTare(s); forceUpdate((n) => n + 1) },
      setLen: (i) => { doLen(s, i); forceUpdate((n) => n + 1) },
      setAngle: (a) => {
        if (s.mode !== 'A') doMode(s, 'A')
        if (dropPower(s) && s.mode === 'A') s.hintText = '已自动断电再转导线，转到位后重新合闸'
        s.theta = Math.round(a / 5) * 5
      },
      focusA: () => { if (s.mode !== 'A') { doMode(s, 'A'); forceUpdate((n) => n + 1) } },
    }
    drawAmpereBench(ctx, G.bench, {
      closed: s.closed,
      I: s.I,
      theta: s.theta,
      lenIdx: s.lenIdx,
      lenCm: LEN[s.lenIdx].cm,
      tare: s.tare,
      reading: m.reading,
    }, k, { act, hits: benchHits, compact: !!lay.compact })
    for (const h of benchHits) {
      R._hits.push({
        ...lay.R(h.x, h.y, h.w, h.h),
        cursor: h.cursor,
        onClick: h.onClick,
        onDrag: h.onDrag
          ? (x, y, dy) => h.onDrag((x - lay.ox) / k, (y - lay.oy) / k, dy / k)
          : undefined,
      })
    }
    /* ---------- 读数卡 ---------- */
    /* 文字按卡片实际宽度自适应：紧凑档窄屏时省掉尾巴、缩一档字号，绝不让字出框 */
    const estW = (str, size) => {
      let w = 0
      for (const c of str) w += c.charCodeAt(0) < 0x2000 ? size * 0.56 : size * 1.0
      return w
    }
    const fitTxt = (str, maxW, size) => {
      if (estW(str, size) <= maxW) return str
      let out = ''
      for (const c of str) {
        if (estW(`${out}${c}…`, size) > maxW) break
        out += c
      }
      return `${out}…`
    }
    const rd = G.rd
    const rdInner = rd.w - 28
    softCard(ctx, rd.x, rd.y, rd.w, rd.h, '#FFFFFF', '#DFE7EC')
    T(ctx, '⚡ 当前读数', rd.x + 14, rd.y + 20, { size: fs(11), bold: true, color: '#25313A' })
    if (lay.compact) {
      // 手机：任务进度只能放这里（动手任务卡在紧凑界面不画）
      const doneN = TASK_DEFS.filter((d) => s.tasks[d.id]).length
      chip(ctx, rd.x + rd.w - 96, rd.y + 7, 84, 26, `任务 ${doneN}/6`, doneN === TASK_DEFS.length ? '#15803D' : '#8A6D3B', fs(1))
    } else {
      chip(ctx, rd.x + 104, rd.y + 8, 84, 24, s.closed ? '已通电' : '断电', s.closed ? '#15803D' : '#8A9AA4', 1)
      chip(ctx, rd.x + 196, rd.y + 8, 100, 24, s.tare ? '天平已置零' : '天平未置零', s.tare ? '#15803D' : '#B3261E', 1)
    }
    T(ctx, `m = ${m.reading.toFixed(2)} g`, rd.x + 14, rd.y + 54, {
      size: fs(14), color: '#1E6B3B', bold: true, mono: true,
    })
    const fTxt = s.tare ? `F = mg = ${(m.m / 1000 * GRAV).toFixed(4)} N` : 'F = mg（先置零）'
    const fSize = fs(s.tare ? 11 : 9.6)
    T(ctx, fTxt, rd.x + rd.w * 0.5, rd.y + 54, {
      size: estW(fTxt, fSize) > rd.w * 0.5 - 24 ? Math.max(fs(8.6), (fSize * (rd.w * 0.5 - 24)) / estW(fTxt, fSize)) : fSize,
      color: s.tare ? '#C2410C' : '#8A959C', bold: true, mono: true,
    })
    const dimFull = `I = ${s.I.toFixed(2)} A　l = ${LEN[s.lenIdx].cm} cm　α = ${Math.round(s.theta)}°　l sinα = ${(LEN[s.lenIdx].cm * Math.sin((s.theta * Math.PI) / 180)).toFixed(2)} cm`
    const dimShort = `I = ${s.I.toFixed(2)} A　l = ${LEN[s.lenIdx].cm} cm　α = ${Math.round(s.theta)}°`
    T(ctx, estW(dimFull, fs(8.8)) <= rdInner ? dimFull : dimShort, rd.x + 14, rd.y + 80, {
      size: fs(8.8), color: '#4B5A66', mono: true,
    })
    // 手机：底部一行改成操作提示（没地方再放独立提示条）
    const noteFull = lay.compact && s.hintText
      ? s.hintText
      : (s.tare ? '读数即安培力对应的质量；画面宽度是投影 l·sinα' : '未置零：显示的是磁铁+支架自重 12.34 g')
    T(ctx, fitTxt(noteFull, rdInner, fs(8.4)), rd.x + 14, rd.y + rd.h - 12, {
      size: fs(8.4), color: lay.compact && s.hintText ? '#B9772E' : (s.tare ? '#6B7A83' : '#B3261E'),
    })

    /* ---------- 图表卡 ---------- */
    const ch = G.ch
    softCard(ctx, ch.x, ch.y, ch.w, ch.h, '#FFFFFF', '#DFE7EC')
    T(ctx, '📈 m–x 图像（m 代表 F）', ch.x + 14, ch.y + 20, { size: fs(11), bold: true, color: '#25313A' })
    // 紧凑档卡片窄，「三个探究各画各的」会挤到标题上，直接不画
    if (!lay.compact) T(ctx, '三个探究各画各的', ch.x + ch.w - 14, ch.y + 20, { size: fs(8.2), color: '#8A959C', align: 'right' })
    const tabW = (ch.w - 42) / 3
    for (const key of Object.keys(MODES)) {
      const on = s.mode === key
      const bx = ch.x + 14 + Object.keys(MODES).indexOf(key) * (tabW + 7)
      ctx.fillStyle = on ? '#1E6B3B' : '#EEF3F6'
      rr(ctx, bx, ch.y + 34, tabW, 24, 5)
      ctx.fill()
      T(ctx, MODES[key].t, bx + tabW / 2, ch.y + 46, {
        size: fs(9.4), color: on ? '#fff' : '#5B7182', align: 'center', bold: on,
      })
      R._hits.push({
        ...lay.R(bx, ch.y + 34, tabW, 24),
        cursor: 'pointer',
        onClick: () => {
          doMode(s, key)
          forceUpdate((n) => n + 1)
        },
      })
    }
    const pts = modePoints(s, s.mode)
    const fit = modeFit(s, s.mode)
    const M = MODES[s.mode]
    drawChart(ctx, { x: ch.x + 4, y: ch.y + 66, w: ch.w - 8, h: ch.h - 96 }, k, {
      points: pts, fit, xMax: M.xMax, yMax: 4, xTicks: M.xTicks, xLabel: M.xLabel, xUnit: M.unit, xDec: M.dec,
    })
    T(ctx, `「${M.label}」已记 ${pts.length}/4 组`, ch.x + 14, ch.y + ch.h - 10, {
      size: fs(8.4), color: '#6B7A83',
    })
    if (fit) {
      const concl = s.mode === 'I' ? 'F ∝ I' : s.mode === 'L' ? 'F ∝ l' : 'F ∝ sinα'
      T(ctx, `直线拟合 → ${concl}`, ch.x + ch.w - 14, ch.y + ch.h - 10, {
        size: fs(8.6), color: '#1E6B3B', align: 'right', bold: true,
      })
    }

    /* ---------- 记录表 ---------- */
    const tb = G.tb
    softCard(ctx, tb.x, tb.y, tb.w, tb.h, '#FFFFFF', '#DFE7EC')
    T(ctx, '📋 记录表', tb.x + 14, tb.y + 18, { size: fs(10.6), bold: true, color: '#25313A' })
    T(ctx, s.records.length > 5 ? `${s.records.length} 组 · 列最近 5` : `${s.records.length} 组`, tb.x + tb.w - 14, tb.y + 18, { size: fs(8.4), color: '#6B7A83', align: 'right' })
    // 列位置按卡片宽度取比例（原来是绝对 16/92/152/214，窄卡片下会挤到「探究」列）
    const cols = [tb.x + tb.w * 0.045, tb.x + tb.w * 0.255, tb.x + tb.w * 0.42, tb.x + tb.w * 0.60]
    const heads = ['I / A', 'l / cm', 'α / °', 'm / g']
    heads.forEach((h, i) => {
      T(ctx, h, cols[i], tb.y + 40, { size: fs(8.2), color: '#8A959C', bold: true })
    })
    T(ctx, '探究', tb.x + tb.w - 16, tb.y + 40, { size: fs(8.2), color: '#8A959C', align: 'right', bold: true })
    const rows = s.records.slice(-5)
    if (!rows.length) {
      T(ctx, '通电、置零、点「记录这一组」', tb.x + 16, tb.y + 68, { size: fs(9), color: '#B9C4CB' })
    }
    rows.forEach((p, i) => {
      const yy = tb.y + 60 + i * 18
      line(ctx, tb.x + 12, yy - 9, tb.x + tb.w - 12, yy - 9, 'rgba(120,150,170,0.16)', 1)
      T(ctx, p.I.toFixed(2), cols[0], yy, { size: fs(8.6), color: '#4B5A66', mono: true })
      T(ctx, String(p.Lcm), cols[1], yy, { size: fs(8.6), color: '#4B5A66', mono: true })
      T(ctx, String(p.theta), cols[2], yy, { size: fs(8.6), color: '#4B5A66', mono: true })
      T(ctx, p.m.toFixed(2), cols[3], yy, { size: fs(8.6), color: '#1E6B3B', mono: true, bold: true })
      T(ctx, MODES[p.mode].t, tb.x + tb.w - 16, yy, { size: fs(8), color: '#8A959C', align: 'right' })
    })

    /* ---------- 结果卡 + 按钮 ---------- */
    const rc = G.rc
    softCard(ctx, rc.x, rc.y, rc.w, rc.h, '#FFFFFF', '#DFE7EC')
    T(ctx, '🔍 三条关系', rc.x + 14, rc.y + 20, { size: fs(10.6), bold: true, color: '#25313A' })
    const fI = modeFit(s, 'I')
    const fL = modeFit(s, 'L')
    const fA = modeFit(s, 'A')
    const lineTxt = (lab, f, ok) => `${lab}  ${f ? (ok ? '✅ 过原点直线' : '⚠ 点太散') : '—'}`
    T(ctx, lineTxt('F ∝ I ', fI, fI && fI.b > 0), rc.x + 14, rc.y + 44, { size: fs(9), color: fI ? '#1E6B3B' : '#8A959C' })
    T(ctx, lineTxt('F ∝ l ', fL, fL && fL.b > 0), rc.x + 14, rc.y + 62, { size: fs(9), color: fL ? '#1E6B3B' : '#8A959C' })
    T(ctx, lineTxt('F ∝ sinα', fA, fA && fA.b > 0), rc.x + 14, rc.y + 80, { size: fs(9), color: fA ? '#1E6B3B' : '#8A959C' })

    /* 按钮：桌面在结果卡内一行；手机另起一张卡、两行通栏（手指好按） */
    const btnPos = []
    if (lay.compact) {
      const bt = G.btns
      btnPos.push({ x: bt.x, y: bt.y, w: bt.w, h: 40 })
      btnPos.push({ x: bt.x, y: bt.y + 50, w: bt.w, h: 40 })
    } else {
      const bw = (rc.w - 40) / 2
      const by = rc.y + rc.h - 34
      btnPos.push({ x: rc.x + 14, y: by, w: bw, h: 26 })
      btnPos.push({ x: rc.x + 26 + bw, y: by, w: bw, h: 26 })
    }
    const [bOk, bClr] = btnPos
    drawButton(ctx, bOk.x, bOk.y, bOk.w, bOk.h, '📌 记录这一组', '#15803D', s.closed && s.tare, 1)
    drawButton(ctx, bClr.x, bClr.y, bClr.w, bClr.h, '🧹 清空数据', '#94A3B8', s.records.length > 0, 1)
    R._hits.push({
      ...lay.R(bOk.x, bOk.y, bOk.w, bOk.h),
      cursor: 'pointer',
      onClick: () => {
        const err = recordPoint(s)
        s.hintText = err || `已记第 ${s.records.length} 组：m = ${s.records[s.records.length - 1].m.toFixed(2)} g`
        forceUpdate((n) => n + 1)
      },
    })
    R._hits.push({
      ...lay.R(bClr.x, bClr.y, bClr.w, bClr.h),
      cursor: 'pointer',
      onClick: () => {
        s.records = []
        s.seed = 5
        s.hintText = ''
        forceUpdate((n) => n + 1)
      },
    })

    // 任务判定
    const done = evaluateTasks(s, { fI, fL, fA })
    let newly = 0
    for (const def of TASK_DEFS) {
      if (!s.tasks[def.id] && done[def.id]) {
        s.tasks[def.id] = true
        newly += 1
      }
    }
    if (newly) setTimeout(() => forceUpdate((n) => n + 1), 0)

    // 操作提示条：任何“点不动”都会在这里给出可见反馈（紧凑界面已并入读数卡底部，不再占一条）
    if (s.hintText && !lay.compact) {
      const t = { x: 232, y: 18, w: 366, h: 34 }
      ctx.fillStyle = 'rgba(255,250,238,0.97)'
      rr(ctx, t.x, t.y, t.w, t.h, 8)
      ctx.fill()
      ctx.strokeStyle = '#E3C48B'
      ctx.lineWidth = 1
      rr(ctx, t.x, t.y, t.w, t.h, 8)
      ctx.stroke()
      ctx.fillStyle = '#C08A3E'
      ctx.beginPath()
      ctx.arc(t.x + 17, t.y + 17, 7.5, 0, Math.PI * 2)
      ctx.fill()
      T(ctx, 'i', t.x + 17, t.y + 18, { size: 9, color: '#fff', align: 'center', bold: true })
      const txt = s.hintText.length > 30 ? s.hintText.slice(0, 30) + '…' : s.hintText
      T(ctx, txt, t.x + 30, t.y + 18, { size: 8.8, color: '#7A5320', bold: false })
    }

    ctx.restore()
    if (lay.panel) {
      const out = drawKnowledgeCard(ctx, lay.panel, buildTaskSections(s, m, done), {
        title: '🔧 动手任务',
        scroll: s.cardScroll,
        tip: (c2, tx, ty) => {
          c2.fillStyle = '#B08954'
          c2.font = '11.5px "Microsoft YaHei", sans-serif'
          c2.textAlign = 'left'
          c2.textBaseline = 'middle'
          c2.fillText(`m=${m.reading.toFixed(2)} g　I=${s.I.toFixed(2)} A　l=${LEN[s.lenIdx].cm} cm　α=${Math.round(s.theta)}°`, tx, ty + 10)
        },
      })
      R._cardBox = out ? { x: lay.panel.x, y: lay.panel.y + 2, w: lay.panel.w, h: out.cardH, maxScroll: out.maxScroll, scroll: out.scroll } : null
    }
  }

  function evaluateTasks(s, fits = {}) {
    const fI = fits.fI || modeFit(s, 'I')
    const _fL = fits.fL || modeFit(s, 'L')
    const _fA = fits.fA || modeFit(s, 'A')
    const lens = new Set(s.records.filter((p) => p.mode === 'L').map((p) => p.Lcm))
    const angles = new Set(s.records.filter((p) => p.mode === 'A').map((p) => p.theta))
    const cI = s.records.filter((p) => p.mode === 'I').length
    const cL = s.records.filter((p) => p.mode === 'L').length
    const cA = s.records.filter((p) => p.mode === 'A').length
    return {
      tare: s.tare,
      first: s.records.length >= 1,
      cur: cI >= 4 && !!fI && fI.b > 0,
      len: cL >= 3 && lens.size >= 3,
      ang: cA >= 4 && angles.size >= 4,
      off: !s.closed && cI >= 4 && cL >= 3 && cA >= 4,
    }
  }

  /* ================================================================
   *  Tab 2 知识卡
   * ================================================================ */
  function buildTaskSections(s, m, done) {
    return [
      {
        t: `任务 ${TASK_DEFS.filter((d) => done[d.id]).length}/${TASK_DEFS.length}`, c: '#1E6B3B',
        items: TASK_DEFS.map((d) => [
          [done[d.id] ? '✅ ' : '○ ', done[d.id] ? '#15803D' : '#8A959C'],
          [d.t, done[d.id] ? '#15803D' : '#25313A', 1],
        ]),
      },
      {
        t: '当前状态', c: '#0E4B86',
        items: [
          [['模式：', ], [MODES[s.mode].label, '#0E4B86', 1]],
          [['天平：', ], [s.tare ? '已置零' : '未置零（显示 12.34 g 自重）', s.tare ? '#15803D' : '#B3261E', 1]],
          [['电路：', ], [s.closed ? '已通电' : '断开', s.closed ? '#15803D' : '#8A6D3B', 1]],
          [['读数：', ], [`m = ${m.reading.toFixed(2)} g`, '#1E6B3B', 1]],
          [['记录：', ], [`${s.records.length} 组（每个探究最多 4 组）`, '#4B5A66', 1]],
        ],
      },
      {
        t: '记录后怎么读图', c: '#8A5A2B',
        items: [
          [['数据点连成一条过原点的直线（不要连折线）→ 说明成正比。']],
          [['F–α 用角度做横轴会画成曲线；换 ', ], ['sinα', '#B3261E', 1], [' 才变直线。']],
          [['m 的数值虽小（零点几克），仍要读到 0.01 g，误差才压得住。']],
        ],
      },
    ]
  }

  /* ================================================================
   *  鼠标交互
   * ================================================================ */
  const getPos = (e) => eventToCanvas(canvasRef.current, e)

  const handleMouseDown = useCallback((e) => {
    if (e.button !== 0) return
    const { x, y } = getPos(e)
    const cv = canvasRef.current
    const s = S.current
    const box = cv._cardBox
    if (box && box.maxScroll > 0 && x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h) {
      s.cardDrag = { y0: y, s0: s.cardScroll }
      return
    }
    for (const a of cv._hits) {
      if (x >= a.x && x <= a.x + a.w && y >= a.y && y <= a.y + a.h) {
        if (a.onDrag) {
          s.drag = { area: a, x0: x, y0: y, moved: false }
          if (a.pickFirstOnDown !== false) a.onDrag(x, y, 0, 0)
          return
        }
        a.onClick?.(x, y)
        return
      }
    }
  }, [])

  const handleMouseMove = useCallback((e) => {
    const { x, y } = getPos(e)
    const s = S.current
    const cv = canvasRef.current
    if (s.cardDrag) {
      const box = cv._cardBox
      s.cardScroll = Math.max(0, Math.min(box?.maxScroll || 0, s.cardDrag.s0 - (y - s.cardDrag.y0)))
      return
    }
    if (s.drag) {
      if (Math.abs(x - s.drag.x0) > 1.5 || Math.abs(y - s.drag.y0) > 1.5) s.drag.moved = true
      s.drag.lastX = x
      s.drag.lastY = y
      s.drag.area.onDrag(x, y, y - s.drag.y0, x - s.drag.x0)
      s.drag.y0 = y
      return
    }
    let hit = null
    for (const a of cv._hits) {
      if (x >= a.x && x <= a.x + a.w && y >= a.y && y <= a.y + a.h) { hit = a; break }
    }
    cv.style.cursor = hit ? (hit.cursor || 'pointer') : 'default'
  }, [])

  const handleMouseUp = useCallback(() => {
    const s = S.current
    if (s.drag && !s.drag.moved && s.drag.area.onClick) {
      s.drag.area.onClick(s.drag.lastX ?? s.drag.x0, s.drag.lastY ?? s.drag.y0)
    } else if (s.drag && s.drag.moved && s.drag.area.onEnd) {
      s.drag.area.onEnd()
    }
    s.drag = null
    s.cardDrag = null
  }, [])

  const handleWheel = useCallback((e) => {
    const box = canvasRef.current?._cardBox
    if (!box || !box.maxScroll) return
    const { x, y } = getPos(e)
    if (x < box.x || x > box.x + box.w || y < box.y || y > box.y + box.h) return
    S.current.cardScroll = Math.max(0, Math.min(box.maxScroll, S.current.cardScroll + e.deltaY))
  }, [])

  /* ================================================================
   *  React 渲染
   * ================================================================ */
  const s = S.current
  const doneCount = TASK_DEFS.filter((d) => s.tasks[d.id]).length
  const _m = measure(s)

  const toolbar = (
    <>
      {tab === 2 && (
        <>
          <button
            type="button"
            onClick={() => {
              s.closed = !s.closed
              s.hintText = s.closed ? '电源接通' : '已断电'
              forceUpdate((n) => n + 1)
            }}
            style={{ fontSize: 12, padding: '4px 10px', borderRadius: 8, border: '1px solid #c9d6e2', background: s.closed ? '#15803D' : '#fff', color: s.closed ? '#fff' : '#33526e', cursor: 'pointer' }}
          >
            {s.closed ? '⏻ 断开电源' : '⏻ 合上电源'}
          </button>
          <button
            type="button"
            onClick={() => { doTare(s); forceUpdate((n) => n + 1) }}
            style={{ fontSize: 12, padding: '4px 10px', borderRadius: 8, border: '1px solid #c9d6e2', background: '#fff', color: '#33526e', cursor: 'pointer' }}
          >
            ⚖ 置零
          </button>
          <button
            type="button"
            onClick={() => {
              const err = recordPoint(s)
              s.hintText = err || `已记第 ${s.records.length} 组`
              forceUpdate((n) => n + 1)
            }}
            style={{ fontSize: 12, padding: '4px 10px', borderRadius: 8, border: '1px solid #c9d6e2', background: '#fff', color: '#33526e', cursor: 'pointer' }}
          >
            📌 记录
          </button>
          <button
            type="button"
            onClick={() => { s.records = []; s.seed = 5; forceUpdate((n) => n + 1) }}
            style={{ fontSize: 12, padding: '4px 10px', borderRadius: 8, border: '1px solid #c9d6e2', background: '#fff', color: '#33526e', cursor: 'pointer' }}
          >
            🧹 清空
          </button>
          <span style={{ fontSize: 12, color: doneCount === TASK_DEFS.length ? '#15803D' : '#8a6d3b', fontWeight: 600 }}>
            任务 {doneCount}/{TASK_DEFS.length}
          </span>
        </>
      )}
      {tab === 1 && (
        <>
          <span style={{ fontSize: 12, color: '#555' }}>单匝导线 + 0.01 g 天平：用读数代替安培力</span>
          <span style={{ fontSize: 12, color: '#8a6d3b' }}>B = 1.0 T · g = 9.8</span>
        </>
      )}
    </>
  )

  return (
    <SceneShell
      title="⚡ 探究安培力影响因素"
      tab={tab}
      onTabChange={(t) => {
        S.current.tab = t
        S.current.drag = null
        S.current.cardDrag = null
        setTab(t)
      }}
      tab1Label={TAB1}
      tab2Label={TAB2}
      onReset={() => {
        S.current = {
          ...S.current, tab,
          mode: 'I', I: 0.8, lenIdx: 2, theta: 90, closed: false, tare: false,
          records: [], seed: 5, learnClosed: true, learnAlpha: 90, tasks: {}, seen: {}, cardScroll: 0, hintText: '',
          step: tab === 1 ? 0 : S.current.step, t: 0, run: false, manual: false,
        }
        lastKey.current = ''
        forceUpdate((n) => n + 1)
      }}
      toolbarExtra={toolbar}
      desc={(
        <>
          <b>探究安培力影响因素</b>
          <span style={{ marginLeft: 12, color: '#555', fontSize: 13 }}>
            置零 → 合闸 → 改 I → 换 l → 改 α → 三条正比
          </span>
        </>
      )}
    >
      <div style={{ display: 'flex', flexDirection: 'row', flex: 1, minHeight: 0, width: '100%', position: 'relative' }}>
        <div style={{ position: 'relative', flex: '1 1 auto', minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
          <canvas
            ref={canvasRef}
            className="canvas-fill"
            style={{ width: '100%', flex: 1, minHeight: 0, display: 'block', touchAction: 'none' }}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            onWheel={handleWheel}
          />
          {tab === 2 && (
            <InfoDock
              purpose="照着视频做三个探究：先置零，再用天平读数 m 代替安培力，分别改电流、换导线长度、改角度，各记 3–4 组看是否成正比。"
              steps={[
                '开天平，点「置零」去皮（不置零读数里混着 12.34 g 自重）',
                '合上电源开关；确认天平读数变成零点几克（= 安培力）',
                '模式「F–I」：转电源旋钮把电流拉开，记 4 组',
                '模式「F–l」：换 l1/l2/l3 各记一组，看 m 随 l 成倍变化',
                '模式「F–sinα」：拖角度盘 0/30/60/90°，记 4 组',
                '断开电源收尾：天平回零，任务全部打勾',
              ]}
              hint="操作要点：磁铁放秤盘、导线插支架、电源—导线—电流表串联；通电前必须置零；换线、改角度先断电。"
            />
          )}
        </div>
        {tab === 1 && (
          <aside
            className="scene-side"
            data-mp-keep="1"
            style={{ ...styles.side, ...(compact ? (portrait ? styles.sideStack : styles.sideCompact) : null) }}
          >
            <div style={styles.sideScroll}>
              <div style={styles.panelHead}>
                <div style={styles.panelTitle}>{compact ? '安培力 · 天平称力' : '⚡ 探究安培力 · 天平称力'}</div>
                {!compact && <span style={styles.badge}>电学 · 控制变量</span>}
              </div>
              <div style={{ ...styles.stepRow, ...(compact ? styles.stepRowCompact : null) }}>
                {AF_STEPS.map((item, i) => (
                  <button key={item.short} type="button" data-step={i} style={{ ...(i === s.step ? styles.stepOn : styles.stepBtn), ...(compact ? styles.stepBtnCompact : null) }} onClick={() => chooseStep(i)}>
                    {item.short}
                  </button>
                ))}
              </div>
              <div data-role="live" style={{ ...styles.liveCard, ...(compact ? styles.liveCardCompact : null) }}>
                {[
                  ['I / A', s.I.toFixed(2), '#B3261E'],
                  ['m / g', (s.tare ? _m.m : _m.reading).toFixed(2), '#1E6B3B'],
                  ['F / N', _m.F.toFixed(4), '#0E4B86'],
                  ['开关', s.closed ? '闭合' : '断开', s.closed ? '#15803D' : '#8A959C'],
                ].map(([k, v, color]) => (
                  <div key={k} style={styles.liveItem}>
                    <span>{k}</span>
                    <b style={{ ...styles.liveVal, color }}>{v}</b>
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
                  {LESSON.steps[s.step].map((line, i) => <li key={i}><RichText text={line} /></li>)}
                </ol>
              </Section>
              <Section title="注意事项" color="#C62828">
                <ul style={styles.ul}>
                  {LESSON.notes[s.step].map((line, i) => <li key={i}><RichText text={line} /></li>)}
                </ul>
              </Section>
              <Section title="实验结论" color="#E65100"><RichText text={LESSON.conclusion[s.step]} /></Section>
            </div>
            <div style={{ ...styles.sideFooter, ...(compact ? { padding: '6px 12px 54px' } : null) }}>
              <button type="button" data-act="primary" style={styles.primary} onClick={primaryFn}>
                {s.run && s.t < AF_DUR[s.step] ? '演示中…' : s.t >= AF_DUR[s.step] && s.run ? '↺ 再演示' : '▶ 演示本步'}
              </button>
            </div>
          </aside>
        )}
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

/* 与电学暗场模板同一套样式（voltAmpereMethodHS / emf 一致） */
const styles = {
  side: {
    width: 'clamp(400px, 34vw, 560px)', flex: '0 0 clamp(400px, 34vw, 560px)', minHeight: 0,
    background: 'linear-gradient(180deg, #FFFFFF 0%, #FAFCFE 100%)', borderLeft: '1px solid #DDE5ED',
    boxShadow: '-8px 0 24px rgba(38,50,56,0.06)', display: 'flex', flexDirection: 'column',
  },
  sideCompact: { width: 284, flex: '0 0 284px' },
  sideStack: { width: '100%', flex: '1 1 auto', maxHeight: 'none', minHeight: 0, borderLeft: 'none', borderTop: '1px solid #DDE5ED', boxShadow: '0 -6px 18px rgba(38,50,56,0.10)' },
  sideScroll: { flex: '1 1 auto', minHeight: 0, overflowY: 'auto', padding: '14px 18px 10px', boxSizing: 'border-box' },
  sideFooter: { flex: '0 0 auto', padding: '8px 18px 12px', borderTop: '1px solid #ECF1F6', background: '#FFFFFF' },
  panelHead: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10, marginBottom: 12 },
  panelTitle: { fontSize: 17, fontWeight: 900, color: '#1E2A32', letterSpacing: 0.2, lineHeight: 1.35 },
  badge: { fontSize: 11, fontWeight: 700, color: '#6A1B9A', background: '#F3E5F5', borderRadius: 999, padding: '4px 10px', whiteSpace: 'nowrap', flex: '0 0 auto' },
  stepRow: { display: 'flex', gap: 6, marginBottom: 12, flexWrap: 'wrap' },
  stepRowCompact: { gap: 3, marginBottom: 5 },
  stepBtnCompact: { fontSize: 9.5, padding: '4px 1px', borderRadius: 7, flex: '1 1 0' },
  stepBtn: { flex: '1 1 21%', border: '1px solid #D5DEE6', background: '#F8FAFC', color: '#546E7A', borderRadius: 10, padding: '8px 4px', fontSize: 12, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' },
  stepOn: { flex: '1 1 21%', border: '1px solid #FB8C00', background: 'linear-gradient(180deg,#FFF8EF,#FFEFD6)', color: '#E65100', borderRadius: 10, padding: '8px 4px', fontSize: 12, fontWeight: 800, cursor: 'pointer', whiteSpace: 'nowrap', boxShadow: '0 2px 8px rgba(251,140,0,0.18)' },
  section: { borderTop: '1px solid #EEF2F6', padding: '10px 0 6px' },
  sectionTitle: { display: 'flex', alignItems: 'center', gap: 7, fontSize: 13.5, fontWeight: 800, letterSpacing: 0.3, marginBottom: 5 },
  sectionBar: { width: 4, height: 14, borderRadius: 2, flex: '0 0 auto' },
  sectionBody: { fontSize: 13, lineHeight: 1.75, color: '#37474F', whiteSpace: 'pre-wrap' },
  ol: { margin: 0, paddingLeft: 19 },
  ul: { margin: 0, paddingLeft: 18 },
  liveCard: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8, background: 'linear-gradient(180deg,#F8FBFF,#F1F6FB)', border: '1px solid #DFE9F3', borderRadius: 12, padding: '10px 12px', marginBottom: 4 },
  liveCardCompact: { gridTemplateColumns: 'repeat(2, 1fr)', padding: '6px 8px', gap: 5 },
  liveItem: { display: 'flex', flexDirection: 'column', gap: 2, fontSize: 11, color: '#78909C', minWidth: 0 },
  liveVal: { fontSize: 13, fontWeight: 800, lineHeight: 1.3 },
  primary: { width: '100%', border: '1px solid #FB8C00', background: 'linear-gradient(180deg,#FFF8EC,#FFEFD6)', color: '#E65100', borderRadius: 11, padding: '11px 10px', fontSize: 14, fontWeight: 800, cursor: 'pointer', boxShadow: '0 2px 10px rgba(251,140,0,0.16)', lineHeight: 1.4 },
}
