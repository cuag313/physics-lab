const fs = require('fs')
const FILE = 'src/lab/scenes/LenzLawScene.jsx'
const BLOCK = 'tools/_lenz-tab2-block.jsx'

let t = fs.readFileSync(FILE, 'utf8').replace(/\r\n/g, '\n')
const block = fs.readFileSync(BLOCK, 'utf8').replace(/\r\n/g, '\n')

const startMark = '  // ══════════════════════════════════════════════════════════\n  //  Tab2：一台接好线的可操作设备'
const endMark = '  // ── 主渲染 ──'
const i0 = t.indexOf(startMark)
const i1 = t.indexOf(endMark)
if (i0 < 0 || i1 < 0 || i1 < i0) { console.error('marker miss', i0, i1); process.exit(1) }
t = t.slice(0, i0) + block + t.slice(i1)

const rep = (from, to, label) => {
  const before = t
  t = t.split(from).join(to)
  if (t === before) { console.error('[norep]', label); process.exitCode = 1 }
}

rep(`    // Tab2 设备状态
    polarity: 'N',      // 磁铁朝向线圈的一端
    motion: 'approach', // approach | leave | hold
    closed: true,
    speed: 1,
`,
`    // Tab2 拖动式装置状态
    t2: {
      magX: 330, dragging: false, grabDX: 0,
      flux: 0, dFlux: 0, intensity: 0,
      mat: 'al', closed: true, pol: 'N',
      theta: 0, omega: 0, auto: false, autoT: 0,
      motion: 'hold', res: null,
    },
`, 'state')

rep(`    Object.assign(S.current, {
      polarity: 'N', motion: 'approach', closed: true, speed: 1,
      step: 0, boardPlaying: false, boardTimer: 0, boardPol: 'N', phase: 0, ringSwing: 0, cardScroll: 0,
    })`,
`    Object.assign(S.current, {
      step: 0, boardPlaying: false, boardTimer: 0, boardPol: 'N', phase: 0, ringSwing: 0, cardScroll: 0,
    })
    Object.assign(S.current.t2, {
      magX: 330, dragging: false, flux: 0, dFlux: 0, intensity: 0,
      mat: 'al', closed: true, pol: 'N', theta: 0, omega: 0, auto: false, autoT: 0, motion: 'hold',
    })`, 'reset')

rep(`  function layout(W, H) {
    const PAD = 10
    const s = S.current
    // Tab2 仍用右侧控制面板（待按新方案重做）；Tab1 铺满整个页面
    const palW = s.tab === 2 ? clamp(W * 0.21, 210, 250) : 0
    const top = 10
    const stage = { x: PAD, y: top, w: W - palW - PAD * (palW ? 3 : 2), h: H - top - 14 }
    const pal = { x: W - palW - PAD, y: top, w: palW, h: H - top - 14 }
    return { W, H, stage, pal, palW }
  }`,
`  function layout(W, H) {
    const PAD = 10
    const top = 10
    // 两个标签页都铺满整个页面
    const stage = { x: PAD, y: top, w: W - PAD * 2, h: H - top - 14 }
    return { W, H, stage }
  }`, 'layout')

rep(`    if (s.tab === 1) drawBoard(ctx, A)
    else { drawDeviceStage(ctx, A, S.current); drawDevicePanel(ctx, A, S.current) }`,
`    if (s.tab === 1) drawBoard(ctx, A)
    else drawDevice(ctx, A)`, 'render')

rep(`      if (s.tab === 2) {
        const r = lenzJudge(S.current)
        dbg.diy = { polarity: s.polarity, motion: s.motion, closed: s.closed, result: { fluxChange: r.fluxChange, current: r.inducedCurrent, pole: r.inducedPole, force: r.force, galv: r.galv } }
      }`,
`      if (s.tab === 2) {
        const t2 = s.t2
        dbg.t2 = {
          magX: Math.round(t2.magX), mat: t2.mat, closed: t2.closed, pol: t2.pol,
          theta: +(t2.theta * 57.3).toFixed(1), dFlux: +t2.dFlux.toFixed(2),
          intensity: +t2.intensity.toFixed(2), motion: t2.motion,
          areas: canvasRef.current._clickAreas.filter((a) => String(a.n).startsWith('t2')).map((a) => a.n),
        }
      }`, 'dbg')

rep(`  const purposeText = S.current.tab === 1
    ? '一根磁铁、一个悬挂的铝环：靠近它就躲、离开它就追——把「来拒去留」拆成 Φ 变化、感应磁场、感应电流、安培力四步看清楚。'
    : '把设备接成闭合回路：选磁铁极性与运动方式，观察检流计偏转、感应电流方向与线圈受力，验证楞次定律。'

  const desc = S.current.tab === 1
    ? '磁铁靠近 → Φ 增大 → B′ 反向（增反）→ 右手螺旋定则定电流 → 安培力把环推开；远离则减同、被吸回。'
    : '操作设备：换磁极、靠近/远离、通断回路，即时读 Φ 变化、感应电流旋向、感应极性、受力与检流计偏转。'`,
`  const purposeText = S.current.tab === 1
    ? '一根磁铁、一个悬挂的铝环：靠近它就躲、离开它就追——把「来拒去留」拆成 Φ 变化、感应磁场、感应电流、安培力四步看清楚。'
    : '自己上手：用鼠标拖动磁铁靠近或远离悬挂的环，看环怎么躲、怎么追；换材质、切开环，验证楞次定律。'

  const desc = S.current.tab === 1
    ? '磁铁靠近 → Φ 增大 → B′ 反向（增反）→ 右手螺旋定则定电流 → 安培力把环推开；远离则减同、被吸回。'
    : '拖动磁铁 → Φ 变化 → 感应电流 → 安培力 → 环被推开（来拒）或被吸回（去留）；塑料环、开口环则纹丝不动。'`, 'texts')

rep(`        phenomenon: '靠近时线圈被推开（来拒），远离时被吸回（去留）；检流计偏转方向随磁极与运动翻转。',`,
`        phenomenon: '靠近时环被推开（来拒），远离时被吸回（去留）；换磁极只改电流旋向，不改「来拒去留」。',`, 'concl')

fs.writeFileSync(FILE, t.replace(/\n/g, '\n'))
console.log('done')
