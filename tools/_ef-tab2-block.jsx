  // ══════════════════════════════════════════════════════════
  //  Tab2：示波器（实机面板 + 气泡操作指南）
  //  面板按教学型示波器实物排布：屏在左上、右侧竖排灰度/聚焦/辅助聚焦 + 电源灯，
  //  中部 ↑↓ / Y 增益 / X 增益 / ←→，下部 衰减（1·10·100·1000·∿）、扫描微调、
  //  扫描范围（10·100·1K·10K·100K·外X），底部 DC·AC·Y 输入 / X 输入·同步。
  // ══════════════════════════════════════════════════════════
  function pushArea(a) { canvasRef.current._clickAreas.push(a) }

  const ATTEN_LABELS = ['1', '10', '100', '1000', '∿']
  const ATTEN_RATIO = [1, 0.1, 0.01, 0.001, 1]      // ∿ = 机内 50 Hz 正弦（不衰减）
  const SCAN_LABELS = ['10', '100', '1K', '10K', '100K', '外X']
  const SCAN_HZ = [10, 100, 1000, 10000, 100000, 0]

  const KNOBS = {
    bright: { label: '灰度', min: 0, max: 1, fmt: (v) => `${Math.round(v * 100)}%` },
    focus: { label: '聚焦', min: 0, max: 1, fmt: (v) => `${Math.round(v * 100)}%` },
    aux: { label: '辅助聚焦', min: 0, max: 1, fmt: (v) => `${Math.round(v * 100)}%` },
    yPos: { label: '垂直位移', min: 0, max: 1, fmt: (v) => `${(v - 0.5).toFixed(2)}` },
    xPos: { label: '水平位移', min: 0, max: 1, fmt: (v) => `${(v - 0.5).toFixed(2)}` },
    yGain: { label: 'Y 增益', min: 0.15, max: 1.6, fmt: (v) => `×${v.toFixed(2)}` },
    xGain: { label: 'X 增益', min: 0.5, max: 1.8, fmt: (v) => `×${v.toFixed(2)}` },
    fine: { label: '扫描微调', min: 0.35, max: 1.7, fmt: (v) => `×${v.toFixed(2)}` },
  }

  /** 视频里的完整操作流程（气泡指南） */
  const STEP_GUIDE = [
    { n: 1, title: '开机前先归位', keys: ['bright', 'atten', 'scan'],
      text: '灰度逆时针到底，位移居中，衰减放 1000，扫描范围放「外X」' },
    { n: 2, title: '开电源预热', keys: ['power'],
      text: '合上电源，预热 1~2 分钟，屏中央先出现一个亮点' },
    { n: 3, title: '把亮斑调小调圆', keys: ['bright', 'focus', 'aux'],
      text: '调「灰度」看清亮点，再用「聚焦」把亮点收成小而圆' },
    { n: 4, title: '取机内 50 Hz 正弦', keys: ['atten'],
      text: '「衰减」转到 ∿ 档：接入机内 50 Hz 正弦，这档不是衰减' },
    { n: 5, title: '配扫描频率', keys: ['scan', 'fine'],
      text: '「扫描范围」放 10~100 Hz，慢转「扫描微调」配上信号频率' },
    { n: 6, title: '得到稳定波形', keys: [],
      text: '扫描频率是信号频率的整数倍，屏上是完整的稳定正弦' },
    { n: 7, title: '平移与增益', keys: ['yPos', 'xPos', 'yGain', 'xGain'],
      text: '「垂直/水平位移」只平移不改形状；「Y/X 增益」改幅度与宽窄' },
    { n: 8, title: '耦合与同步', keys: ['acdc', 'sync'],
      text: 'DC 直通、AC 去直流分量；「同步」选从正半周或负半周起扫' },
  ]

  /** 当前该看哪一条气泡 */
  function guideStep(dy, m) {
    if (!dy.power || dy.warm < 1) return 2
    if (dy.focus < 0.45 || dy.aux < 0.45) return 3
    if (!m.internal) return 4
    if (m.noSeq || !m.stable) return 5
    return 6
  }

  /** 扫描—信号模型：n = 一个扫描周期内的信号周期数；n 非整数时波形滚动 */
  function scopeModel(dy) {
    const internal = dy.atten === 4
    const fSig = 50
    const fScan = SCAN_HZ[dy.scan] * dy.fine
    const n = fScan > 0 ? fSig / fScan : 0
    const ampBase = internal ? 1 : ATTEN_RATIO[dy.atten]
    const amp = 0.36 * ampBase * dy.yGain
    const frac = n - Math.round(n)
    const stable = fScan > 0 && Math.abs(frac) < 0.04
    return { internal, fSig, fScan, n, amp, frac, stable, noSeq: dy.scan === 5 }
  }

  /** 中文按字宽折行 */
  function wrapText(ctx, text, maxW) {
    const lines = []
    let cur = ''
    for (const ch of text) {
      const t = cur + ch
      if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = ch } else cur = t
    }
    if (cur) lines.push(cur)
    return lines
  }

  /** 画圆形荧光屏（面板小屏与大屏共用） */
  function drawScreenFace(ctx, g, dy, model, tSec, opts = {}) {
    const { cx, cy, r } = g
    const small = !!opts.small
    const ticks = opts.ticks !== false && !small
    const on = dy.power && dy.warm >= 1
    ctx.save()
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2)
    const gg = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.35, r * 0.05, cx, cy, r)
    gg.addColorStop(0, on ? '#31513A' : '#2A3A2E')
    gg.addColorStop(0.68, on ? '#1C3324' : '#1B241E')
    gg.addColorStop(1, '#101815')
    ctx.fillStyle = gg; ctx.fill()
    ctx.clip()

    // 网格
    const gN = 8
    ctx.strokeStyle = `rgba(150,220,170,${on ? 0.16 : 0.10})`; ctx.lineWidth = 1
    for (let i = 1; i < gN; i++) {
      const t = -1 + (2 * i) / gN
      ctx.beginPath(); ctx.moveTo(cx + t * r, cy - r); ctx.lineTo(cx + t * r, cy + r); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(cx - r, cy + t * r); ctx.lineTo(cx + r, cy + t * r); ctx.stroke()
    }
    ctx.strokeStyle = `rgba(170,235,190,${on ? 0.34 : 0.14})`
    ctx.beginPath(); ctx.moveTo(cx - r, cy); ctx.lineTo(cx + r, cy); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(cx, cy - r); ctx.lineTo(cx, cy + r); ctx.stroke()
    if (ticks) {
      ctx.fillStyle = `rgba(170,235,190,${on ? 0.22 : 0.10})`
      for (let i = 0; i < 40; i++) {
        const a = (i / 40) * Math.PI * 2
        const rr0 = r * (i % 5 === 0 ? 0.905 : 0.935)
        ctx.beginPath(); ctx.arc(cx + Math.cos(a) * rr0, cy + Math.sin(a) * rr0, i % 5 === 0 ? 1.5 : 0.9, 0, Math.PI * 2); ctx.fill()
      }
    }

    if (!dy.power) {
      setFont(ctx, small ? 8 : 12); ctx.fillStyle = 'rgba(190,215,200,0.55)'
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText('电源关闭', cx, cy + r * 0.66)
    } else if (dy.warm < 1) {
      setFont(ctx, small ? 8 : 12); ctx.fillStyle = 'rgba(214,240,220,0.7)'
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText('预热中…', cx, cy + r * 0.66)
    }

    if (on) {
      const alpha = 0.28 + 0.72 * dy.bright
      const glow = 6 + 12 * dy.bright
      const ox = (dy.xPos - 0.5) * 1.15 * r
      const oy = -(dy.yPos - 0.5) * 1.15 * r
      const sharp = clamp(3.2 + 6 * (1 - dy.focus) + 3 * (1 - dy.aux), 1.4, 12)

      if (model.internal && !model.noSeq) {
        const phi = model.frac * Math.PI * 2 * (tSec * 0.55) + (dy.sync ? Math.PI : 0)
        const spanX = r * 0.88 * dy.xGain
        const N = small ? 60 : 150
        ctx.beginPath()
        for (let i = 0; i <= N; i++) {
          const u = i / N
          const xx = cx + ox + (u - 0.5) * 2 * spanX
          const yy = cy + oy - model.amp * r * Math.sin(2 * Math.PI * model.n * u + phi)
          if (i === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy)
        }
        ctx.save()
        ctx.shadowColor = `rgba(220,255,120,${0.75 * alpha})`; ctx.shadowBlur = glow * (small ? 0.6 : 1)
        ctx.strokeStyle = `rgba(214,255,120,${alpha})`
        ctx.lineWidth = Math.max(1, (small ? 1.1 : 1.5) + 1.5 * (1 - dy.focus) + 0.8 * (1 - dy.aux))
        ctx.lineCap = 'round'; ctx.lineJoin = 'round'
        ctx.stroke()
        ctx.restore()
      } else {
        const sp = ctx.createRadialGradient(cx + ox, cy + oy, 0.5, cx + ox, cy + oy, sharp * 2.4)
        sp.addColorStop(0, `rgba(232,255,150,${alpha})`)
        sp.addColorStop(0.45, `rgba(206,255,120,${alpha * 0.55})`)
        sp.addColorStop(1, 'rgba(190,255,110,0)')
        ctx.fillStyle = sp
        ctx.beginPath(); ctx.arc(cx + ox, cy + oy, sharp * 2.4, 0, Math.PI * 2); ctx.fill()
        ctx.beginPath(); ctx.arc(cx + ox, cy + oy, sharp * 0.55, 0, Math.PI * 2)
        ctx.fillStyle = `rgba(246,255,200,${alpha})`; ctx.fill()
      }
    }
    ctx.restore()

    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.strokeStyle = 'rgba(120,140,130,0.7)'; ctx.lineWidth = small ? 2 : 3; ctx.stroke()
  }

  /** 面板旋钮：竖直拖动改值 */
  function drawKnob(ctx, x, y, rr, ratio, label, hl, onRatio, opts = {}) {
    if (hl) {
      ctx.beginPath(); ctx.arc(x, y, rr + 7, 0, Math.PI * 2)
      ctx.setLineDash([3, 3]); ctx.strokeStyle = 'rgba(226,163,60,0.95)'; ctx.lineWidth = 1.6
      ctx.stroke(); ctx.setLineDash([])
    }
    ctx.beginPath(); ctx.arc(x, y, rr, 0, Math.PI * 2)
    const kg = ctx.createRadialGradient(x - rr * 0.4, y - rr * 0.45, rr * 0.1, x, y, rr)
    kg.addColorStop(0, '#F7FAFB'); kg.addColorStop(0.7, '#D5DEE3'); kg.addColorStop(1, '#A6B4BB')
    ctx.fillStyle = kg; ctx.fill()
    ctx.strokeStyle = 'rgba(52,68,78,0.6)'; ctx.lineWidth = 1; ctx.stroke()
    const a = -Math.PI * 0.75 + clamp(ratio, 0, 1) * Math.PI * 1.5
    ctx.beginPath(); ctx.moveTo(x, y)
    ctx.lineTo(x + Math.cos(a) * rr * 0.78, y + Math.sin(a) * rr * 0.78)
    ctx.strokeStyle = '#2B3940'; ctx.lineWidth = Math.max(1.6, rr * 0.14); ctx.lineCap = 'round'; ctx.stroke()
    ctx.beginPath(); ctx.arc(x, y, rr * 0.24, 0, Math.PI * 2); ctx.fillStyle = '#93A2AA'; ctx.fill()

    if (label) {
      setFont(ctx, opts.small ? 7.4 : 8.6, 'bold'); ctx.fillStyle = '#2F4048'
      ctx.textAlign = 'center'
      if (opts.place === 'top') { ctx.textBaseline = 'bottom'; ctx.fillText(label, x, y - rr - 6) } else { ctx.textBaseline = 'top'; ctx.fillText(label, x, y + rr + (opts.small ? 3 : 4)) }
    }
    if (opts.value) {
      setFont(ctx, 8); ctx.fillStyle = C.tealDark
      ctx.textAlign = 'center'; ctx.textBaseline = 'top'
      ctx.fillText(opts.value, x, y + rr + 15)
    }
    pushArea({
      n: `knob:${label || opts.key}`, x: x - rr - 4, y: y - rr - 4, w: rr * 2 + 8, h: rr * 2 + 8,
      drag: 'knob', setY: (my) => onRatio(clamp(1 - (my - (y - rr)) / (rr * 2), 0, 1)),
    })
  }

  /** 多档旋钮（点击切档）：档位数字环绕，标题在钮上方 */
  function drawRotary(ctx, x, y, rr, idx, labels, title, hl, onNext) {
    setFont(ctx, 8.4, 'bold'); ctx.fillStyle = '#2F4048'
    ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'
    ctx.fillText(title, x, y - rr - 25)

    if (hl) {
      ctx.beginPath(); ctx.arc(x, y, rr + 6, 0, Math.PI * 2)
      ctx.setLineDash([3, 3]); ctx.strokeStyle = 'rgba(226,163,60,0.95)'; ctx.lineWidth = 1.6
      ctx.stroke(); ctx.setLineDash([])
    }
    ctx.beginPath(); ctx.arc(x, y, rr, 0, Math.PI * 2)
    const kg = ctx.createRadialGradient(x - rr * 0.4, y - rr * 0.45, rr * 0.1, x, y, rr)
    kg.addColorStop(0, '#F7FAFB'); kg.addColorStop(0.7, '#D5DEE3'); kg.addColorStop(1, '#A6B4BB')
    ctx.fillStyle = kg; ctx.fill()
    ctx.strokeStyle = 'rgba(52,68,78,0.6)'; ctx.lineWidth = 1; ctx.stroke()

    const a0 = -Math.PI * 0.80, a1 = Math.PI * 0.80
    for (let i = 0; i < labels.length; i++) {
      const a = a0 + (i / (labels.length - 1)) * (a1 - a0)
      setFont(ctx, 7.2, 'bold'); ctx.fillStyle = i === idx ? C.red : '#68787F'
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(labels[i], x + Math.cos(a) * (rr + 10), y + Math.sin(a) * (rr + 10))
    }
    const a = a0 + (idx / (labels.length - 1)) * (a1 - a0)
    ctx.beginPath(); ctx.moveTo(x, y)
    ctx.lineTo(x + Math.cos(a) * rr * 0.80, y + Math.sin(a) * rr * 0.80)
    ctx.strokeStyle = '#2B3940'; ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.stroke()
    pushArea({ n: `rot:${title}`, x: x - rr - 18, y: y - rr - 18, w: rr * 2 + 36, h: rr * 2 + 30, onClick: onNext })
  }

  /** 拨动开关（多档，点击右移） */
  function drawPlateSwitch(ctx, x, y, w, h, labels, idx, hl, onClick, showLabels = true) {
    if (hl) {
      ctx.beginPath(); ctx.roundRect(x - 5, y - 5, w + 10, h + 10, 6)
      ctx.setLineDash([3, 3]); ctx.strokeStyle = 'rgba(226,163,60,0.95)'; ctx.lineWidth = 1.6
      ctx.stroke(); ctx.setLineDash([])
    }
    ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2)
    ctx.fillStyle = '#C7D3D8'; ctx.fill()
    ctx.strokeStyle = 'rgba(90,105,112,0.6)'; ctx.lineWidth = 1; ctx.stroke()
    const stepW = (w - 10) / labels.length
    const hx = x + 5 + stepW * idx + stepW / 2
    ctx.beginPath(); ctx.roundRect(hx - 7, y + 2.5, 14, h - 5, 4)
    ctx.fillStyle = '#5B6C75'; ctx.fill()
    if (showLabels) {
      setFont(ctx, 7.4, 'bold'); ctx.fillStyle = '#3C4B53'
      ctx.textAlign = 'center'; ctx.textBaseline = 'top'
      labels.forEach((t, i) => ctx.fillText(t, x + 5 + stepW * i + stepW / 2, y + h + 2))
    }
    pushArea({ n: `sw:${labels.join('')}`, x: x - 4, y: y - 4, w: w + 8, h: h + 8, onClick })
  }

  /** BNC 接口 */
  function drawBNC(ctx, x, y, r, label) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fillStyle = '#8E9BA2'; ctx.fill()
    ctx.strokeStyle = 'rgba(60,74,82,0.65)'; ctx.lineWidth = 1.2; ctx.stroke()
    ctx.beginPath(); ctx.arc(x, y, r * 0.62, 0, Math.PI * 2)
    ctx.fillStyle = '#DDE6E9'; ctx.fill()
    ctx.beginPath(); ctx.arc(x, y, r * 0.2, 0, Math.PI * 2)
    ctx.fillStyle = '#5C6B73'; ctx.fill()
    if (label) {
      setFont(ctx, 6.8); ctx.fillStyle = '#5A6A72'; ctx.textAlign = 'center'; ctx.textBaseline = 'top'
      ctx.fillText(label, x, y + r + 2)
    }
  }

  /** 面板布局（按实物比例） */
  function panelGeom(A) {
    const ph = A.stage.h - 46
    const pw = ph * 0.78
    const px = A.stage.x + 16, py = A.stage.y + 12
    return { px, py, pw, ph }
  }

  /** 气泡操作指南列 */
  function drawBubbleGuide(ctx, box, dy, model, cur) {
    setFont(ctx, 10.6, 'bold'); ctx.fillStyle = C.ink
    ctx.textAlign = 'left'; ctx.textBaseline = 'top'
    ctx.fillText('操作指南（按视频顺序）', box.x, box.y)
    setFont(ctx, 8.2); ctx.fillStyle = C.sub
    ctx.fillText('橙色气泡＝你现在该做的一步', box.x, box.y + 15)

    const top = box.y + 38
    setFont(ctx, 8.4)
    const items = STEP_GUIDE.map((s) => ({ ...s, lines: wrapText(ctx, s.text, box.w - 44).slice(0, 3) }))
    const heads = items.map((s) => 30 + s.lines.length * 12.5 + 6)
    const sumH = heads.reduce((a, b) => a + b, 0)
    const gap = clamp((box.h - 38 - sumH) / (items.length - 1), 4, 24)

    let by = top
    items.forEach((s, i) => {
      const per = heads[i]
      const y = by
      by += per + gap
      const on = s.n === cur
      // 气泡
      ctx.beginPath(); ctx.roundRect(box.x + 20, y, box.w - 20, per, 9)
      ctx.fillStyle = on ? '#FFF3E0' : '#FFFFFF'
      ctx.fill()
      ctx.strokeStyle = on ? '#E2A33C' : '#DCE6EA'
      ctx.lineWidth = on ? 1.8 : 1
      ctx.stroke()
      // 尾巴指向左侧面板
      ctx.beginPath()
      ctx.moveTo(box.x + 20, y + 12)
      ctx.lineTo(box.x + 9, y + 18)
      ctx.lineTo(box.x + 20, y + 24)
      ctx.closePath()
      ctx.fillStyle = on ? '#FFF3E0' : '#FFFFFF'; ctx.fill()
      ctx.strokeStyle = on ? '#E2A33C' : '#DCE6EA'; ctx.lineWidth = on ? 1.8 : 1; ctx.stroke()
      // 序号
      ctx.beginPath(); ctx.arc(box.x + 36, y + 15, 10, 0, Math.PI * 2)
      ctx.fillStyle = on ? '#E2A33C' : '#CBD8DD'; ctx.fill()
      setFont(ctx, 10, 'bold'); ctx.fillStyle = on ? '#fff' : '#5A6A72'
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(String(s.n), box.x + 36, y + 15)
      // 标题
      setFont(ctx, 9.2, 'bold'); ctx.fillStyle = on ? '#B0741F' : '#33434B'
      ctx.textAlign = 'left'; ctx.textBaseline = 'top'
      ctx.fillText(s.title, box.x + 52, y + 8)
      // 正文
      setFont(ctx, 8.2); ctx.fillStyle = on ? '#6A4A1C' : '#54666F'
      s.lines.forEach((ln, k) => ctx.fillText(ln, box.x + 32, y + 26 + k * 12.5))
    })
  }

  /** Tab2 主体：实机面板 + 放大荧光屏 + 气泡指南 */
  function drawScope(ctx, A) {
    const dy = S.current
    const tSec = Date.now() / 1000
    const model = scopeModel(dy)
    const cur = guideStep(dy, model)
    const hlOf = (k) => {
      const s = STEP_GUIDE.find((g) => g.n === cur)
      return !!s && s.keys.includes(k)
    }

    const { px, py, pw, ph } = panelGeom(A)

    // ── 机身与面板 ──
    ctx.save()
    ctx.shadowColor = 'rgba(30,50,60,0.20)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6
    ctx.beginPath(); ctx.roundRect(px - 8, py - 8, pw + 16, ph + 16, 12)
    ctx.fillStyle = '#2C3238'; ctx.fill()
    ctx.restore()
    ctx.beginPath(); ctx.roundRect(px, py, pw, ph, 7)
    const pg = ctx.createLinearGradient(px, py, px, py + ph)
    pg.addColorStop(0, '#E2EBEE'); pg.addColorStop(1, '#CBD8DD')
    ctx.fillStyle = pg; ctx.fill()
    ctx.strokeStyle = '#94A5AD'; ctx.lineWidth = 1; ctx.stroke()

    // ── 屏幕方框 ──
    const scR = { x: px + pw * 0.05, y: py + ph * 0.03, w: pw * 0.63, h: ph * 0.435 }
    ctx.beginPath(); ctx.roundRect(scR.x, scR.y, scR.w, scR.h, 7)
    ctx.fillStyle = '#3B434A'; ctx.fill()
    ctx.strokeStyle = '#262C31'; ctx.lineWidth = 1.2; ctx.stroke()
    // 四角螺钉
    for (const [cx2, cy2] of [[scR.x + 11, scR.y + 11], [scR.x + scR.w - 11, scR.y + 11], [scR.x + 11, scR.y + scR.h - 11], [scR.x + scR.w - 11, scR.y + scR.h - 11]]) {
      ctx.beginPath(); ctx.arc(cx2, cy2, 4.2, 0, Math.PI * 2); ctx.fillStyle = '#6E7A81'; ctx.fill()
      ctx.strokeStyle = 'rgba(230,238,241,0.55)'; ctx.lineWidth = 1; ctx.stroke()
      ctx.beginPath(); ctx.moveTo(cx2 - 2.2, cy2); ctx.lineTo(cx2 + 2.2, cy2); ctx.stroke()
    }
    const scr = { cx: scR.x + scR.w / 2, cy: scR.y + scR.h / 2, r: Math.min(scR.w, scR.h) / 2 * 0.865 }
    drawScreenFace(ctx, scr, dy, model, tSec, { small: true })

    // ── 右侧竖排：灰度 / 聚焦 / 辅助聚焦 + 电源灯 ──
    const kx = px + pw * 0.805
    const kr = pw * 0.043
    const colKeys = [['bright', '灰度'], ['focus', '聚焦'], ['aux', '辅助']]
    colKeys.forEach(([k, lb], i) => {
      const ky = py + ph * (0.085 + i * 0.082)
      const cfg = KNOBS[k]
      drawKnob(ctx, kx, ky, kr, (dy[k] - cfg.min) / (cfg.max - cfg.min), lb, hlOf(k),
        (r) => { dy[k] = cfg.min + r * (cfg.max - cfg.min) }, { small: true, key: k })
    })
    // 电源指示灯 + 开关
    const py2 = py + ph * 0.325
    ctx.beginPath(); ctx.arc(kx - 12, py2, 4.6, 0, Math.PI * 2)
    ctx.fillStyle = dy.power ? '#E24A3B' : '#8B9AA2'; ctx.fill()
    ctx.beginPath(); ctx.arc(kx + 2, py2, 3.4, 0, Math.PI * 2)
    ctx.fillStyle = dy.power ? '#F5C544' : '#9FAEB6'; ctx.fill()
    setFont(ctx, 8, 'bold'); ctx.fillStyle = '#3F4F57'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
    ctx.fillText('开', kx + 10, py2)

    // 电源按钮（屏右侧竖列下方，紧挨指示灯）
    const pwW = pw * 0.215, pwH = 24
    const pwX = kx - pwW / 2, pwY = py + ph * 0.395
    ctx.beginPath(); ctx.roundRect(pwX, pwY, pwW, pwH, 7)
    ctx.fillStyle = dy.power ? '#2E7D6B' : '#DCE6E9'; ctx.fill()
    ctx.strokeStyle = dy.power ? '#1F6053' : '#B5C4C9'; ctx.lineWidth = 1; ctx.stroke()
    setFont(ctx, 9, 'bold'); ctx.fillStyle = dy.power ? '#fff' : '#5D6E77'
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText(dy.power ? '电源 开' : '电源 关', pwX + pwW / 2, pwY + pwH / 2)
    pushArea({
      n: 'scopePower', x: pwX, y: pwY, w: pwW, h: pwH,
      onClick: () => {
        dy.power = !dy.power
        if (dy.power) { dy.warm = 0; say('电源接通，预热约 1 秒后屏上出现亮点') } else { dy.warm = 0; say('电源关闭') }
      },
    })

    // ── 中部：↑↓ / Y 增益 / X 增益 / ←→ ──
    const midY = py + ph * 0.595
    const mR = pw * 0.042
    const midKeys = [['yPos', '垂直位移'], ['yGain', 'Y 增益'], ['xGain', 'X 增益'], ['xPos', '水平位移']]
    midKeys.forEach(([k, lb], i) => {
      const cfg = KNOBS[k]
      const mx2 = px + pw * [0.13, 0.395, 0.585, 0.865][i]
      const text = k === 'yGain' || k === 'xGain' ? lb + ' ' + cfg.fmt(dy[k]) : lb
      drawKnob(ctx, mx2, midY, mR, (dy[k] - cfg.min) / (cfg.max - cfg.min), text, hlOf(k),
        (r) => { dy[k] = cfg.min + r * (cfg.max - cfg.min) }, { key: k, place: 'top' })
    })

    // ── 下部：衰减 / 扫描微调 / 扫描范围 ──
    const bigY = py + ph * 0.755
    const bigR = pw * 0.098
    drawRotary(ctx, px + pw * 0.235, bigY, bigR, dy.atten, ATTEN_LABELS, '衰减', hlOf('atten'),
      () => { dy.atten = (dy.atten + 1) % ATTEN_LABELS.length; say(dy.atten === 4 ? '衰减旋到 ∿：接入机内 50 Hz 正弦' : `衰减 ×${ATTEN_LABELS[dy.atten]}（外部 Y 输入）`) })

    const fR = pw * 0.040
    const fCfg = KNOBS.fine
    drawKnob(ctx, px + pw * 0.545, py + ph * 0.725, fR, (dy.fine - fCfg.min) / (fCfg.max - fCfg.min), '扫描微调', hlOf('fine'),
      (r) => { dy.fine = fCfg.min + r * (fCfg.max - fCfg.min) }, { small: true, key: 'fine' })

    drawRotary(ctx, px + pw * 0.815, bigY, bigR, dy.scan, SCAN_LABELS, '扫描范围', hlOf('scan'),
      () => { dy.scan = (dy.scan + 1) % SCAN_LABELS.length; say(`扫描范围 ${SCAN_LABELS[dy.scan]}${dy.scan === 5 ? '（外 X：X 用外部输入）' : ' Hz'}`) })

    // ── 底部：DC·AC·Y 输入 / X 输入·同步 ──
    const botY = py + ph * 0.885
    setFont(ctx, 8.4, 'bold'); ctx.fillStyle = '#3F4F57'
    ctx.textAlign = 'left'; ctx.textBaseline = 'bottom'
    ctx.fillText('DC　AC　Y 输入', px + pw * 0.045, botY - 6)
    drawPlateSwitch(ctx, px + pw * 0.045, botY, pw * 0.155, 14, ['DC', 'AC'], dy.acdc === 'DC' ? 0 : 1, hlOf('acdc'),
      () => { dy.acdc = dy.acdc === 'DC' ? 'AC' : 'DC'; say(dy.acdc === 'AC' ? 'AC 耦合：去掉信号里的直流分量' : 'DC 耦合：直通，含直流分量') }, false)
    drawBNC(ctx, px + pw * 0.285, botY + 6, pw * 0.030, 'Y')
    drawBNC(ctx, px + pw * 0.365, botY + 6, pw * 0.030, '')

    setFont(ctx, 8.4, 'bold'); ctx.fillStyle = '#3F4F57'
    ctx.textAlign = 'left'; ctx.textBaseline = 'bottom'
    ctx.fillText('X 输入', px + pw * 0.615, botY - 6)
    drawBNC(ctx, px + pw * 0.665, botY + 6, pw * 0.030, 'X')
    drawPlateSwitch(ctx, px + pw * 0.755, botY, pw * 0.185, 14, ['+', '−'], dy.sync ? 1 : 0, hlOf('sync'),
      () => { dy.sync = dy.sync ? 0 : 1; say(dy.sync ? '同步：负半周起扫' : '同步：正半周起扫') })
    setFont(ctx, 7.6, 'bold'); ctx.fillStyle = '#3F4F57'
    ctx.textAlign = 'center'; ctx.textBaseline = 'top'
    ctx.fillText('同步', px + pw * 0.845, botY + 28)

    setFont(ctx, 8, 'bold'); ctx.fillStyle = 'rgba(70,90,100,0.65)'
    ctx.textAlign = 'right'; ctx.textBaseline = 'bottom'
    ctx.fillText('示波器', px + pw * 0.965, py + ph * 0.995)

    // ── 右侧放大屏 ──
    const gx0 = px + pw + 22
    const bxW = Math.min(300, A.stage.w * 0.20)
    const bx = A.stage.x + A.stage.w - bxW - 14
    const g = {
      cx: (gx0 + bx - 16) / 2,
      cy: A.stage.y + A.stage.h * 0.42,
      r: clamp(Math.min((bx - 16 - gx0) / 2 - 6, A.stage.h * 0.31), 90, 460),
    }
    ctx.beginPath(); ctx.arc(g.cx, g.cy, g.r + 15, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(232,238,240,0.6)'; ctx.fill()
    drawScreenFace(ctx, g, dy, model, tSec, {})

    const ry = g.cy + g.r + 20
    const stateText = !dy.power ? '未开机：先合电源，预热后屏上出现亮点'
      : model.noSeq ? '扫描范围在「外X」：X 无外部输入，屏上只见亮点'
        : !model.internal ? `衰减 ×${ATTEN_LABELS[dy.atten]}：没有 Y 信号，屏上只见亮点`
          : model.stable ? `波形稳定：扫描 ${model.fScan.toFixed(1)} Hz = 信号 50 Hz ÷ ${model.n.toFixed(0)}`
            : `波形在滚动：扫描 ${model.fScan.toFixed(1)} Hz 与 50 Hz 不成整数比`
    setFont(ctx, 10.4, 'bold')
    ctx.fillStyle = dy.power && model.internal && model.stable && !model.noSeq ? '#1F8A70' : C.sub
    ctx.textAlign = 'center'; ctx.textBaseline = 'top'
    ctx.fillText(stateText, g.cx, ry)
    setFont(ctx, 9); ctx.fillStyle = C.sub
    ctx.fillText('Y 轴＝电压（Y 偏转板）　X 轴＝时间（锯齿扫描）　一格同时是电压与时间刻度', g.cx, ry + 17)

    // ── 气泡操作指南 ──
    drawBubbleGuide(ctx, { x: bx, y: A.stage.y + 6, w: bxW, h: A.stage.h - 16 }, dy, model, cur)
  }






