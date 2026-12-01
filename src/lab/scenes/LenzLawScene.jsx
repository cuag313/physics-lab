import { useEffect, useRef, useState } from 'react'
import SceneShell from '../ui/SceneShell'
import { lenzJudge, lenzTable } from '../physics/lenzLaw'
import { eventToCanvas } from '../utils/pointerPos'

/**
 * LenzLawScene — 楞次定律探究
 *
 * 教学结构（Tab2 是 Tab1 板书要在真实装置上复现的结果）：
 *  Tab1「符号板书」：黑板式符号图 + 目的 / 原理分步推导 / 结论 / 注意事项，不可调参。
 *    GGB 式分步：① 原磁场穿过线圈 → ② Φ 增/减 → ③ 感应磁场增反减同 → ④ 右手螺旋定则定电流 → 来拒去留。
 *  Tab2「实物装置」：一台接好线的闭合回路——立式灵敏电流计 G、铜绕螺线管、条形磁铁、红黑导线；
 *    选磁铁极性、靠近/远离、回路通断，每个操作即时给出 Φ 变化、感应电流旋向、近端感应极性、
 *    受力（来拒/去留）、检流计偏转；右侧四象限记录表。
 *
 *  物理口径：感应电流磁场阻碍引起感应电流的磁通量变化（增反减同、来拒去留）；
 *  回路断开时只有感应电动势、无感应电流与作用力。判定内核见 physics/lenzLaw.js（单测覆盖）。
 */

const FONT = '"PingFang SC","Microsoft YaHei",system-ui,-apple-system,sans-serif'
const C = {
  bg: '#EDF2F5', card: '#FFFFFF', line: '#DFE8EC', teal: '#12A69B', tealDark: '#0B7F77',
  pos: '#DE453F', neg: '#2C6FAF', gold: '#E2A33C', ink: '#22313A', sub: '#5D7079', faint: '#93A5AD',
  blue: '#2C6FAF', red: '#C62828', green: '#2E7D32', coil: '#B97A3A',
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
function setFont(ctx, size, weight = '') { ctx.font = `${weight ? weight + ' ' : ''}${size}px ${FONT}` }
function wrap(ctx, text, maxW) {
  const lines = []; let cur = ''
  for (const ch of text) {
    if (ctx.measureText(cur + ch).width > maxW && cur) { lines.push(cur); cur = ch } else cur += ch
  }
  if (cur) lines.push(cur)
  return lines
}

const BOARD_TEXT = {
  purpose: '探究感应电流的方向：磁铁插入/拔出线圈时，感应电流磁场如何阻碍磁通量的变化，理解楞次定律与“来拒去留”。',
  principle: [
    ['① 原磁场穿过线圈', '条形磁铁产生的磁场穿过闭合线圈，在线圈内部形成原磁场 B；磁铁不动时 Φ 不变。'],
    ['② 磁通量发生变化', '磁铁靠近（插入）→ Φ 增大；远离（拔出）→ Φ 减小。只有 Φ 变化才产生感应电动势。'],
    ['③ 感应磁场：增反减同', 'Φ 增大时感应磁场 B′ 与原磁场反向（增反）；Φ 减小时同向（减同）——B′ 总要阻碍 Φ 的变化。'],
    ['④ 右手螺旋定则定电流', '右手握住螺线管，大拇指指向 B′ 方向，四指环绕方向即感应电流方向；靠近时同名极相斥（来拒），远离时异名极相吸（去留）。'],
  ],
  conclusion: [
    '感应电流的磁场总要阻碍引起感应电流的磁通量变化（楞次定律）。',
    '增反减同、来拒去留；ε = −dΦ/dt，方向由阻碍关系判定，与速度大小无关。',
  ],
  notes: [
    '回路必须闭合才有感应电流；断开时只有感应电动势，无电流、无磁场作用力。',
    '感应电流是短暂脉冲：磁铁停止运动，电流随即消失；来回运动则输出交流电。',
    '因果顺序：Φ 变化 → 感应电动势 → 感应电流 → 感应磁场 → 阻碍变化，不可颠倒。',
  ],
}

export default function LenzLawScene() {
  const canvasRef = useRef(null)
  const [, forceUpdate] = useState(0)
  const [, setTab] = useState(1)
  const [conclusionOpen, setConclusionOpen] = useState(false)

  const S = useRef({
    tab: 1,
    phase: 0,
    // Tab1 分步：0 原磁场 → 1 Φ 变化 → 2 感应磁场 → 3 电流与受力
    step: 0,
    boardPlaying: false,
    boardTimer: 0,
    boardPol: 'N', // 板书演示用磁极
    toast: null,
    // Tab2 设备状态
    polarity: 'N',      // 磁铁朝向线圈的一端
    motion: 'approach', // approach | leave | hold
    closed: true,
    speed: 1,
  })

  function say(text) { S.current.toast = { text, until: Date.now() + 2400 } }

  function reset() {
    Object.assign(S.current, {
      polarity: 'N', motion: 'approach', closed: true, speed: 1,
      step: 0, boardPlaying: false, boardTimer: 0, boardPol: 'N', phase: 0,
    })
    say('参数已复位')
  }

  // ── 布局 ──────────────────────────────────────────────────
  function layout(W, H) {
    const PAD = 10
    const palW = clamp(W * 0.21, 210, 250)
    const top = 50
    const stage = { x: PAD, y: top, w: W - palW - PAD * 3, h: H - top - 14 }
    const pal = { x: W - palW - PAD, y: top, w: palW, h: H - top - 14 }
    return { W, H, stage, pal, palW }
  }

  function pushArea(a) { canvasRef.current._clickAreas.push(a) }

  // ══════════════════════════════════════════════════════════
  //  Tab1：符号板书
  // ══════════════════════════════════════════════════════════
  function boardLayout(A) {
    const x0 = A.stage.x + 16, y0 = A.stage.y + 16
    const w = A.stage.w - 32, h = A.stage.h - 32
    const figW = clamp(w * 0.46, 360, 520)
    const textX = x0 + figW + 24
    const textW = w - figW - 24
    return { x0, y0, w, h, figW, textX, textW }
  }

  function arrow(ctx, x1, y1, x2, y2, color, width = 1.6, head = 6) {
    ctx.strokeStyle = color; ctx.lineWidth = width
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke()
    const ang = Math.atan2(y2 - y1, x2 - x1)
    ctx.beginPath()
    ctx.moveTo(x2, y2)
    ctx.lineTo(x2 - head * Math.cos(ang - 0.45), y2 - head * Math.sin(ang - 0.45))
    ctx.lineTo(x2 - head * Math.cos(ang + 0.45), y2 - head * Math.sin(ang + 0.45))
    ctx.closePath(); ctx.fillStyle = color; ctx.fill()
  }

  function drawBoardFigure(ctx, B) {
    const { x0, y0, figW } = B
    const step = S.current.step
    const pol = S.current.boardPol
    const cy = y0 + 130

    // 线圈（螺线管）：右侧一组竖直椭圆环
    const coilCX = x0 + figW * 0.58
    const coilR = 34
    ctx.strokeStyle = C.coil; ctx.lineWidth = 2
    for (let i = 0; i < 7; i++) {
      const lx = coilCX - 24 + i * 8
      ctx.beginPath()
      ctx.ellipse(lx, cy, 7, coilR, 0, 0, Math.PI * 2)
      ctx.stroke()
    }
    // 线圈骨架
    ctx.strokeStyle = '#8C9AA2'; ctx.lineWidth = 1
    ctx.beginPath(); ctx.moveTo(coilCX - 28, cy - coilR); ctx.lineTo(coilCX + 28, cy - coilR)
    ctx.moveTo(coilCX - 28, cy + coilR); ctx.lineTo(coilCX + 28, cy + coilR); ctx.stroke()

    // 磁铁（左侧，N/S 朝线圈）
    const magX = x0 + figW * 0.16, magW = 64, magH = 22
    const nColor = C.pos, sColor = C.neg
    const nearLabel = pol
    const farLabel = pol === 'N' ? 'S' : 'N'
    const nearColor = pol === 'N' ? nColor : sColor
    const farColor = pol === 'N' ? sColor : nColor
    ctx.fillStyle = farColor
    ctx.beginPath(); ctx.roundRect(magX - magW / 2, cy - magH / 2, magW / 2, magH, 3); ctx.fill()
    ctx.fillStyle = nearColor
    ctx.beginPath(); ctx.roundRect(magX, cy - magH / 2, magW / 2, magH, 3); ctx.fill()
    setFont(ctx, 11, 'bold'); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText(farLabel, magX - magW / 4, cy + 1)
    ctx.fillText(nearLabel, magX + magW / 4, cy + 1)

    // ① 原磁场 B：N 极朝线圈时向右（离 N），S 极朝线圈时向左（指 S）
    if (step >= 0) {
      const origDir = pol === 'N' ? 1 : -1
      for (let i = 0; i < 3; i++) {
        const yy = cy - coilR + 12 + i * (coilR - 12)
        const bx1 = coilCX - coilR * 0.6, bx2 = coilCX + coilR * 0.6
        arrow(ctx, origDir > 0 ? bx1 : bx2, yy, origDir > 0 ? bx2 : bx1, yy, 'rgba(44,111,175,0.55)', 1.3, 5)
      }
      setFont(ctx, 9, 'bold'); ctx.fillStyle = C.blue; ctx.textAlign = 'center'
      ctx.fillText('原磁场 B', coilCX, cy - coilR - 12)
    }

    // ② Φ 变化：靠近增大 / 远离减小（板书固定演示“靠近→增大”）
    if (step >= 1) {
      setFont(ctx, 10, 'bold'); ctx.fillStyle = C.ink; ctx.textAlign = 'center'
      ctx.fillText('磁铁靠近 → Φ 增大', coilCX, cy + coilR + 16)
      // 运动方向箭头（磁铁指向线圈）
      arrow(ctx, magX + magW / 2 + 4, cy, coilCX - coilR - 6, cy, C.gold, 2, 7)
    }

    // ③ 感应磁场 B′：增反（与原磁场反向）
    if (step >= 2) {
      const origDir = pol === 'N' ? 1 : -1
      const indDir = -origDir // 增反
      for (let i = 0; i < 3; i++) {
        const yy = cy - coilR + 12 + i * (coilR - 12)
        const bx1 = coilCX - coilR * 0.6, bx2 = coilCX + coilR * 0.6
        arrow(ctx, indDir > 0 ? bx1 : bx2, yy, indDir > 0 ? bx2 : bx1, yy, 'rgba(46,125,50,0.7)', 1.3, 5)
      }
      setFont(ctx, 9, 'bold'); ctx.fillStyle = C.green; ctx.textAlign = 'center'
      ctx.fillText('感应磁场 B′（增反）', coilCX, cy - coilR - 28)
    }

    // ④ 电流旋向 + 感应极性 + 受力
    if (step >= 3) {
      const res = lenzJudge({ polarity: pol, motion: 'approach' })
      // 线圈近端感应极性：标在绕组内部左侧，不压外轮廓
      const indPole = res.inducedPole
      const ipx = coilCX - 20
      ctx.fillStyle = indPole === 'N' ? nColor : sColor
      ctx.beginPath(); ctx.roundRect(ipx - 11, cy - 12, 22, 24, 5); ctx.fill()
      setFont(ctx, 10, 'bold'); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(indPole, ipx, cy + 1)
      // 电流旋向弧线
      setFont(ctx, 13, 'bold'); ctx.fillStyle = C.tealDark; ctx.textAlign = 'center'
      ctx.fillText(`感应电流 ${res.currentSymbol}`, coilCX + 4, cy + coilR + 34)
      // 受力标注
      setFont(ctx, 9.5, 'bold'); ctx.fillStyle = C.red
      ctx.fillText('来拒（排斥）：同名极相斥', coilCX, cy + coilR + 50)
    }
  }

  function drawBoardText(ctx, B) {
    const x = B.textX, w = B.textW
    let y = B.y0 + 6
    const maxY = B.y0 + B.h - 120
    const secs = [
      { title: '🎯 实验目的', color: C.blue, lines: [BOARD_TEXT.purpose] },
      { title: '📐 实验原理', color: C.green, lines: BOARD_TEXT.principle },
      { title: '✅ 主要结论', color: C.gold, lines: BOARD_TEXT.conclusion },
      { title: '⚠ 注意事项', color: C.red, lines: BOARD_TEXT.notes },
    ]
    for (const sec of secs) {
      setFont(ctx, 10.5, 'bold'); ctx.fillStyle = sec.color
      ctx.textAlign = 'left'; ctx.textBaseline = 'top'
      ctx.fillText(sec.title, x, y); y += 18
      for (const ln of sec.lines) {
        const head = Array.isArray(ln) ? ln[0] : null
        const body = Array.isArray(ln) ? ln[1] : ln
        if (y > maxY) break
        if (head) {
          setFont(ctx, 9, 'bold'); ctx.fillStyle = C.ink
          ctx.fillText(head, x, y); y += 14
        }
        setFont(ctx, 8.6); ctx.fillStyle = '#37474F'
        const lines = wrap(ctx, body, w - 4)
        for (const l of lines) { if (y > maxY) break; ctx.fillText(l, x, y); y += 13 }
        y += 4
      }
      y += 8
    }
    // 对照小卡
    const cy = B.y0 + B.h - 104
    ctx.fillStyle = '#F5F9F5'
    ctx.beginPath(); ctx.roundRect(x, cy, w, 74, 8); ctx.fill()
    ctx.strokeStyle = '#D7E4DA'; ctx.lineWidth = 1; ctx.stroke()
    setFont(ctx, 9.5, 'bold'); ctx.fillStyle = C.green
    ctx.fillText('🔗 规律速记', x + 12, cy + 12)
    const cmp = [
      '增反：Φ 增大 → 感应磁场与原磁场反向。',
      '减同：Φ 减小 → 感应磁场与原磁场同向。',
      '来拒去留：靠近排斥，远离吸引。',
    ]
    cmp.forEach((t, i) => { setFont(ctx, 8.4); ctx.fillStyle = '#37474F'; ctx.fillText(t, x + 12, cy + 30 + i * 15) })
  }

  const BOARD_STEPS = [
    { head: '① 原磁场穿过线圈', body: '磁铁产生的磁场穿过闭合线圈，形成原磁场 B；磁铁不动时磁通量 Φ 不变。' },
    { head: '② 磁通量发生变化', body: '磁铁靠近（插入）Φ 增大，远离（拔出）Φ 减小；只有 Φ 变化才产生感应电动势。' },
    { head: '③ 感应磁场：增反减同', body: 'Φ 增大时 B′ 与原磁场反向，Φ 减小时同向；B′ 总要阻碍 Φ 的变化。' },
    { head: '④ 右手螺旋定则定电流', body: '大拇指指向 B′，四指环绕即电流方向；靠近同名极相斥（来拒），远离异名极相吸（去留）。' },
  ]

  function drawBoardStepBar(ctx, B) {
    const s = S.current
    const x = B.x0, y = B.y0 + B.h - 58
    const w = B.w
    const labels = ['原磁场', 'Φ 变化', '感应磁场', '电流受力']

    // Start 自动分步
    const startW = 104, polW = 104, gap = 10
    ctx.beginPath(); ctx.roundRect(x, y, startW, 26, 13)
    ctx.fillStyle = s.boardPlaying ? C.gold : C.teal
    ctx.fill(); ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.stroke()
    setFont(ctx, 10, 'bold'); ctx.fillStyle = '#fff'
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText(s.boardPlaying ? '⏸ 暂停' : (s.step === 3 ? '▶ 重放' : '▶ Start'), x + startW / 2, y + 13)
    pushArea({ n: 'boardStart', x, y, w: startW, h: 26, onClick: () => {
      if (s.boardPlaying) { s.boardPlaying = false }
      else { if (s.step >= 3) s.step = 0; s.boardPlaying = true; s.boardTimer = 0 }
      forceUpdate((n) => n + 1)
    } })
    s.boardDbg = { step: s.step, pol: s.boardPol, playing: s.boardPlaying }

    // 板书磁极切换
    const polX = x + startW + gap
    const pols = [['N', 'N 极朝线圈'], ['S', 'S 极朝线圈']]
    pols.forEach(([k, label], i) => {
      const px = polX + i * ((polW - 6) / 2)
      const pw = (polW - 6) / 2
      const on = s.boardPol === k
      ctx.beginPath(); ctx.roundRect(px, y, pw, 26, 13)
      ctx.fillStyle = on ? C.teal : '#EEF3F5'
      ctx.fill(); ctx.strokeStyle = on ? C.teal : C.line; ctx.lineWidth = 1; ctx.stroke()
      setFont(ctx, 9.5, on ? 'bold' : '')
      ctx.fillStyle = on ? '#fff' : C.sub
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(label, px + pw / 2, y + 13)
      pushArea({ n: `boardPol:${k}`, x: px, y, w: pw, h: 26, onClick: () => { s.boardPol = k; forceUpdate((n) => n + 1) } })
    })

    // 步骤胶囊
    const stepsX = polX + polW + gap
    const stepW = (x + w - stepsX - gap * 3) / 4
    for (let i = 0; i < 4; i++) {
      const bx = stepsX + i * (stepW + gap)
      const on = s.step === i
      ctx.beginPath(); ctx.roundRect(bx, y, stepW, 26, 13)
      ctx.fillStyle = on ? C.tealDark : '#EEF3F5'
      ctx.fill(); ctx.strokeStyle = on ? C.tealDark : C.line; ctx.lineWidth = 1; ctx.stroke()
      setFont(ctx, 9, on ? 'bold' : '')
      ctx.fillStyle = on ? '#fff' : C.sub
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(`${i + 1}·${labels[i]}`, bx + stepW / 2, y + 13)
      pushArea({ n: `boardStep:${i}`, x: bx, y, w: stepW, h: 26, onClick: () => { s.boardPlaying = false; s.step = i; forceUpdate((n) => n + 1) } })
    }

    setFont(ctx, 9, 'bold'); ctx.fillStyle = C.ink; ctx.textAlign = 'left'; ctx.textBaseline = 'top'
    ctx.fillText(BOARD_STEPS[s.step].head, x, y + 34)
    setFont(ctx, 8.6); ctx.fillStyle = '#37474F'
    const lines = wrap(ctx, BOARD_STEPS[s.step].body, w - 4)
    lines.forEach((l, i) => ctx.fillText(l, x, y + 34 + 13 + i * 12))
  }

  function drawBoard(ctx, A) {
    const B = boardLayout(A)
    ctx.beginPath(); ctx.roundRect(A.stage.x, A.stage.y, A.stage.w, A.stage.h, 10)
    ctx.fillStyle = C.card; ctx.fill(); ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.stroke()
    drawBoardFigure(ctx, B)
    drawBoardText(ctx, B)
    drawBoardStepBar(ctx, B)
  }

  // ══════════════════════════════════════════════════════════
  //  Tab2：一台接好线的可操作设备
  // ══════════════════════════════════════════════════════════
  function deviceGeom(A) {
    const org = { x: A.stage.x + 14, y: A.stage.y + 52 }
    const aw = A.stage.w - 28, ah = A.stage.h - 66
    const sc = clamp(Math.min(aw / 920, ah / 500), 1, 1.3)
    return { org, aw, ah, sc }
  }

  // 立式灵敏电流计（参考实物：白底表盘、G 标、左右刻度、红黑接线柱）
  function drawGalvanometer(ctx, gx, gy, needle, galv) {
    const gw = 150, gh = 128
    // 底座外壳
    ctx.fillStyle = '#F2F5F7'
    ctx.beginPath(); ctx.roundRect(gx - gw / 2, gy, gw, gh, 10); ctx.fill()
    ctx.strokeStyle = '#C8D4DA'; ctx.lineWidth = 1; ctx.stroke()
    // 表盘
    const cx = gx, cy = gy + 46, R = 38
    ctx.fillStyle = '#fff'
    ctx.beginPath(); ctx.arc(cx, cy, R, Math.PI, 0); ctx.fill()
    ctx.strokeStyle = '#C8D4DA'; ctx.lineWidth = 1; ctx.stroke()
    // 刻度
    ctx.strokeStyle = '#93A5AD'; ctx.lineWidth = 1
    for (let i = -5; i <= 5; i++) {
      const a = Math.PI + (i + 5) * (Math.PI / 10)
      ctx.beginPath()
      ctx.moveTo(cx + (R - 6) * Math.cos(a), cy - (R - 6) * Math.sin(a))
      ctx.lineTo(cx + R * Math.cos(a), cy - R * Math.sin(a))
      ctx.stroke()
    }
    // 中心 G
    setFont(ctx, 10, 'bold'); ctx.fillStyle = C.sub; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText('G', cx, cy - 4)
    // 指针：右偏 / 左偏 / 居中
    const needleAngle = galv === 'right' ? Math.PI * 1.15 : galv === 'left' ? Math.PI * 1.85 : Math.PI * 1.5
    ctx.strokeStyle = C.red; ctx.lineWidth = 2
    ctx.beginPath(); ctx.moveTo(cx, cy)
    ctx.lineTo(cx + (R - 8) * Math.cos(needleAngle), cy - (R - 8) * Math.sin(needleAngle)); ctx.stroke()
    ctx.beginPath(); ctx.arc(cx, cy, 3, 0, Math.PI * 2); ctx.fillStyle = '#333'; ctx.fill()
    // 接线柱（红 / 黑）
    const postY = gy + gh - 16
    ctx.fillStyle = C.pos; ctx.beginPath(); ctx.arc(gx - 26, postY, 6, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#333'; ctx.beginPath(); ctx.arc(gx + 26, postY, 6, 0, Math.PI * 2); ctx.fill()
    setFont(ctx, 8.5); ctx.fillStyle = C.sub; ctx.textAlign = 'center'
    ctx.fillText('灵敏电流计', gx, gy + gh - 4)
  }

  // 铜绕螺线管（黑底座 + 铜色环）
  function drawCoil(ctx, cx, cy, res) {
    const h = 74
    // 底座
    ctx.fillStyle = '#2E3A40'
    ctx.beginPath(); ctx.roundRect(cx - 40, cy + h / 2, 80, 14, 4); ctx.fill()
    // 绕组
    ctx.strokeStyle = C.coil; ctx.lineWidth = 2.2
    for (let i = 0; i < 9; i++) {
      const lx = cx - 28 + i * 7
      ctx.beginPath(); ctx.ellipse(lx, cy, 7, h / 2, 0, 0, Math.PI * 2); ctx.stroke()
    }
    // 绕组标签
    setFont(ctx, 8.5); ctx.fillStyle = C.sub; ctx.textAlign = 'center'
    ctx.fillText('螺线管（闭合回路）', cx, cy + h / 2 + 26)
    // 感应电流旋向（有电流时）
    if (res.inducedCurrent) {
      setFont(ctx, 13, 'bold'); ctx.fillStyle = C.tealDark
      ctx.fillText(res.currentSymbol, cx, cy - h / 2 - 8)
    }
    // 近端感应极性：磁铁在左，近端为线圈左端；标在绕组内部左侧，不压外轮廓
    if (res.inducedPole) {
      const nColor = C.pos, sColor = C.neg
      const px = cx - 20
      ctx.fillStyle = res.inducedPole === 'N' ? nColor : sColor
      ctx.beginPath(); ctx.roundRect(px - 11, cy - 12, 22, 24, 5); ctx.fill()
      setFont(ctx, 10, 'bold'); ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle'
      ctx.fillText(res.inducedPole, px, cy + 1)
    }
  }

  // 条形磁铁（左侧可移动示意）
  function drawMagnet(ctx, mx, cy, polarity, motion, closed) {
    const magW = 64, magH = 22
    const nColor = C.pos, sColor = C.neg
    const nearColor = polarity === 'N' ? nColor : sColor
    const farColor = polarity === 'N' ? sColor : nColor
    const nearLabel = polarity, farLabel = polarity === 'N' ? 'S' : 'N'
    ctx.fillStyle = farColor
    ctx.beginPath(); ctx.roundRect(mx - magW / 2, cy - magH / 2, magW / 2, magH, 3); ctx.fill()
    ctx.fillStyle = nearColor
    ctx.beginPath(); ctx.roundRect(mx, cy - magH / 2, magW / 2, magH, 3); ctx.fill()
    setFont(ctx, 11, 'bold'); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText(farLabel, mx - magW / 4, cy + 1)
    ctx.fillText(nearLabel, mx + magW / 4, cy + 1)
    // 运动方向箭头
    if (motion !== 'hold') {
      const dir = motion === 'approach' ? 1 : -1
      const ay = cy - magH / 2 - 14
      arrow(ctx, mx, ay, mx + dir * 26, ay, C.gold, 2, 7)
    }
    if (!closed) {
      setFont(ctx, 8.5); ctx.fillStyle = C.red; ctx.textAlign = 'center'
      ctx.fillText('回路断开：无感应电流', mx, cy + magH / 2 + 14)
    }
  }

  function drawDeviceStage(ctx, A, dy) {
    const G = deviceGeom(A)
    const dw = G.aw / G.sc, dh = G.ah / G.sc
    ctx.save(); ctx.translate(G.org.x, G.org.y); ctx.scale(G.sc, G.sc)
    ctx.beginPath(); ctx.roundRect(0, 0, dw, dh, 12)
    ctx.fillStyle = '#EEF2F4'; ctx.fill(); ctx.strokeStyle = '#D5DEE3'; ctx.lineWidth = 1; ctx.stroke()

    const res = lenzJudge(dy)

    // 坐标：磁铁左、线圈中、电流计右
    const magX = dw * 0.18, coilX = dw * 0.46, galvX = dw * 0.8, cy = dh * 0.46

    // 导线（红/黑）：线圈两端 → 电流计两接线柱（走线在设备下方，不压绕组）
    const wireY = cy + 64
    ctx.strokeStyle = C.neg; ctx.lineWidth = 2
    ctx.beginPath(); ctx.moveTo(coilX - 28, cy + 18); ctx.lineTo(coilX - 28, wireY)
    ctx.lineTo(galvX - 26, wireY); ctx.lineTo(galvX - 26, cy + 20); ctx.stroke()
    ctx.strokeStyle = C.pos; ctx.lineWidth = 2
    ctx.beginPath(); ctx.moveTo(coilX + 28, cy + 18); ctx.lineTo(coilX + 28, wireY + 10)
    ctx.lineTo(galvX + 26, wireY + 10); ctx.lineTo(galvX + 26, cy + 20); ctx.stroke()

    drawMagnet(ctx, magX, cy, dy.polarity, dy.motion, dy.closed)
    drawCoil(ctx, coilX, cy, res)
    drawGalvanometer(ctx, galvX, cy - 56, res.inducedCurrent, res.galv)

    // 中部状态条
    const statusY = dh - 46
    ctx.fillStyle = '#F5F9F5'
    ctx.beginPath(); ctx.roundRect(16, statusY, dw - 32, 34, 8); ctx.fill()
    ctx.strokeStyle = '#D7E4DA'; ctx.lineWidth = 1; ctx.stroke()
    setFont(ctx, 10, 'bold'); ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
    if (!dy.closed) {
      ctx.fillStyle = C.red
      ctx.fillText('回路断开：Φ 虽变化，但无感应电流、无磁场作用力，检流计不偏转。', 28, statusY + 17)
    } else if (dy.motion === 'hold') {
      ctx.fillStyle = C.sub
      ctx.fillText('磁铁静止：Φ 不变，无感应电流，检流计指针居中。', 28, statusY + 17)
    } else {
      ctx.fillStyle = C.ink
      const txt = `${dy.polarity} 极${dy.motion === 'approach' ? '靠近' : '远离'} → Φ ${res.fluxChange} → 感应${res.inducedPole}极 ${res.currentSymbol} → ${res.forceLabel} → 检流计${res.galvLabel}`
      ctx.fillText(txt, 28, statusY + 17)
    }
    ctx.restore()
  }

  function drawSegmented(ctx, x, y, w, options, value, onPick, name) {
    const gap = 6
    const bw = (w - gap * (options.length - 1)) / options.length
    options.forEach(([k, label], i) => {
      const px = x + i * (bw + gap)
      const on = value === k
      ctx.beginPath(); ctx.roundRect(px, y, bw, 26, 7)
      ctx.fillStyle = on ? C.teal : '#F3F8F9'
      ctx.fill(); ctx.strokeStyle = on ? C.tealDark : '#D2E1E6'; ctx.lineWidth = 1; ctx.stroke()
      setFont(ctx, 9, 'bold'); ctx.fillStyle = on ? '#fff' : C.sub
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(label, px + bw / 2, y + 13)
      pushArea({ n: `${name}:${k}`, x: px, y, w: bw, h: 26, onClick: () => onPick(k) })
    })
  }

  function drawDevicePanel(ctx, A, dy) {
    const x = A.pal.x, w = A.pal.w, y = A.pal.y, h = A.pal.h
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 10)
    ctx.fillStyle = C.card; ctx.fill(); ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.stroke()
    let ky = y + 14
    setFont(ctx, 11.5, 'bold'); ctx.fillStyle = C.ink; ctx.textAlign = 'left'; ctx.textBaseline = 'top'
    ctx.fillText('设备面板', x + 12, ky); ky += 26

    // 磁铁极性
    setFont(ctx, 9.5, 'bold'); ctx.fillStyle = C.sub; ctx.fillText('磁铁朝向线圈的一端', x + 12, ky); ky += 16
    drawSegmented(ctx, x + 12, ky, w - 24, [['N', 'N 极'], ['S', 'S 极']], dy.polarity, (k) => { dy.polarity = k; say(`${k} 极朝线圈`) }, 'diyPol')
    ky += 38

    // 运动方式
    setFont(ctx, 9.5, 'bold'); ctx.fillStyle = C.sub; ctx.fillText('运动方式', x + 12, ky); ky += 16
    drawSegmented(ctx, x + 12, ky, w - 24, [['approach', '靠近'], ['hold', '静止'], ['leave', '远离']], dy.motion, (k) => { dy.motion = k }, 'diyMotion')
    ky += 38

    // 回路通断
    setFont(ctx, 9.5, 'bold'); ctx.fillStyle = C.sub; ctx.fillText('回路', x + 12, ky); ky += 16
    drawSegmented(ctx, x + 12, ky, w - 24, [[true, '闭合'], [false, '断开']], dy.closed, (k) => { dy.closed = k; say(k ? '回路闭合，可产生感应电流' : '回路断开，无感应电流') }, 'diyClosed')
    ky += 38

    // 四象限记录表
    setFont(ctx, 9.5, 'bold'); ctx.fillStyle = C.sub; ctx.fillText('四象限规律记录', x + 12, ky); ky += 14
    const rows = lenzTable()
    const colW = (w - 24) / 5
    const head = ['磁铁', '运动', 'Φ', '电流', '受力']
    ctx.font = '8px ' + FONT; ctx.fillStyle = C.faint
    head.forEach((hd, i) => ctx.fillText(hd, x + 12 + i * colW, ky))
    ky += 14
    rows.forEach((r) => {
      const active = r.pol === dy.polarity && r.motion === dy.motion
      ctx.fillStyle = active ? '#E8F4F1' : 'transparent'
      ctx.fillRect(x + 8, ky - 9, w - 16, 16)
      setFont(ctx, 8.5, active ? 'bold' : '')
      ctx.fillStyle = active ? C.tealDark : C.ink
      const cells = [
        `${r.pol}极`,
        r.motion === 'approach' ? '靠近' : '远离',
        r.fluxChange,
        r.currentSymbol,
        r.force === 'repel' ? '排斥' : '吸引',
      ]
      cells.forEach((v, i) => ctx.fillText(v, x + 12 + i * colW, ky))
      ky += 16
    })
  }

  // ── 主渲染 ────────────────────────────────────────────────
  function render(R2) {
    const ctx = R2.ctx, W = R2.W, H = R2.H
    const s = S.current
    ctx.clearRect(0, 0, W, H)
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H)
    canvasRef.current._clickAreas = []
    const A = layout(W, H)

    if (s.tab === 1) drawBoard(ctx, A)
    else { drawDeviceStage(ctx, A, S.current); drawDevicePanel(ctx, A, S.current) }

    // Toast
    if (s.toast && Date.now() < s.toast.until) {
      setFont(ctx, 10.5, 'bold')
      const tw = ctx.measureText(s.toast.text).width + 28
      const x = (W - tw) / 2, y = A.stage.y + A.stage.h - 34
      ctx.beginPath(); ctx.roundRect(x, y, tw, 24, 12)
      ctx.fillStyle = 'rgba(24,40,48,0.92)'; ctx.fill()
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(s.toast.text, x + tw / 2, y + 12)
    }

    canvasRef.current._dbg = (() => {
      const dbg = { tab: s.tab, areas: canvasRef.current._clickAreas.map((a) => ({ n: a.n || '', x: Math.round(a.x), y: Math.round(a.y), w: Math.round(a.w), h: Math.round(a.h) })) }
      if (s.tab === 1) dbg.board = { step: s.step, pol: s.boardPol, playing: s.boardPlaying }
      if (s.tab === 2) {
        const r = lenzJudge(S.current)
        dbg.diy = { polarity: s.polarity, motion: s.motion, closed: s.closed, result: { fluxChange: r.fluxChange, current: r.inducedCurrent, pole: r.inducedPole, force: r.force, galv: r.galv } }
      }
      return dbg
    })()
  }

  const renderRef = useRef(null)
  renderRef.current = render
  useEffect(() => {
    const cvs = canvasRef.current
    if (!cvs) return
    const R2 = { canvas: cvs, ctx: cvs.getContext('2d'), W: 0, H: 0 }
    const resize = () => {
      cvs.width = cvs.clientWidth * devicePixelRatio
      cvs.height = cvs.clientHeight * devicePixelRatio
      R2.ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0)
      R2.W = cvs.clientWidth; R2.H = cvs.clientHeight
    }
    resize(); cvs._R = R2
    let last = performance.now()
    let raf = 0
    const loop = (now) => {
      const dt = Math.min((now - last) / 1000, 0.05); last = now
      const s = S.current
      // Tab1 分步自动播放：每步停留 1.6s，走完停在最后一步
      if (s.boardPlaying) {
        s.boardTimer += dt
        if (s.boardTimer >= 1.6) {
          s.boardTimer = 0
          if (s.step < 3) s.step += 1
          else s.boardPlaying = false
        }
      }
      renderRef.current(R2)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    const ro = new ResizeObserver(() => { resize(); renderRef.current(R2) })
    ro.observe(cvs)
    return () => { cancelAnimationFrame(raf); ro.disconnect() }
  }, [])

  function getPos(e) { return eventToCanvas(canvasRef.current, e) }
  const hitArea = (a, x, y) => x >= a.x && x <= a.x + a.w && y >= a.y && y <= a.y + a.h

  function handleDown(e) {
    if (e.button !== 0) return
    const { x, y } = getPos(e)
    for (const a of canvasRef.current._clickAreas || []) {
      if (!hitArea(a, x, y)) continue
      if (a.onClick) { a.onClick(); return }
    }
  }

  const purposeText = S.current.tab === 1
    ? BOARD_TEXT.purpose
    : '把设备接成闭合回路：选磁铁极性与运动方式，观察检流计偏转、感应电流方向与线圈受力，验证楞次定律。'

  const desc = S.current.tab === 1
    ? '感应电流磁场阻碍引起感应电流的磁通量变化：增反减同、来拒去留；ε = −dΦ/dt。'
    : '操作设备：换磁极、靠近/远离、通断回路，即时读 Φ 变化、感应电流旋向、感应极性、受力与检流计偏转。'

  return (
    <SceneShell
      title="楞次定律探究"
      tab={S.current.tab}
      onTabChange={(t) => { S.current.tab = t; S.current.step = 0; setTab(t); forceUpdate((n) => n + 1) }}
      tab1Label="📈 符号板书"
      tab2Label="🔧 设备操作"
      onReset={reset}
      purpose={purposeText}
      desc={desc}
      conclusionOpen={conclusionOpen}
      onConclusionToggle={() => setConclusionOpen((o) => !o)}
      conclusion={{
        phenomenon: '靠近时线圈被推开（来拒），远离时被吸回（去留）；检流计偏转方向随磁极与运动翻转。',
        formula: 'ε = −dΦ/dt；感应电流磁场 B′ 阻碍 Φ 的变化（增反减同）。',
        summary: '感应电流的磁场总要阻碍引起感应电流的磁通量变化——这就是楞次定律。',
      }}
    >
      <canvas
        ref={canvasRef}
        style={{ width: '100%', height: '100%', display: 'block', touchAction: 'none' }}
        onMouseDown={handleDown}
        onMouseMove={() => {}}
        onMouseUp={() => {}}
        onMouseLeave={() => {}}
      />
    </SceneShell>
  )
}
