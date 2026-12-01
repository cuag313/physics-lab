  // ── 布局：舞台铺满整页；Tab1 的卡片画在舞台内右侧 ──────
  function layout(W, H) {
    const PAD = 10
    const s = S.current
    // Tab2 仍用右侧控制面板（待按新方案重做）；Tab1 铺满整个页面
    const palW = s.tab === 2 ? clamp(W * 0.21, 210, 250) : 0
    const top = 10
    const stage = { x: PAD, y: top, w: W - palW - PAD * (palW ? 3 : 2), h: H - top - 14 }
    const pal = { x: W - palW - PAD, y: top, w: palW, h: H - top - 14 }
    return { W, H, stage, pal, palW }
  }

  function pushArea(a) { canvasRef.current._clickAreas.push(a) }

  function arrow(ctx, x1, y1, x2, y2, color, width = 1.8, head = 8) {
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round'
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke()
    const ang = Math.atan2(y2 - y1, x2 - x1)
    ctx.beginPath()
    ctx.moveTo(x2, y2)
    ctx.lineTo(x2 - head * Math.cos(ang - 0.42), y2 - head * Math.sin(ang - 0.42))
    ctx.lineTo(x2 - head * Math.cos(ang + 0.42), y2 - head * Math.sin(ang + 0.42))
    ctx.closePath(); ctx.fillStyle = color; ctx.fill()
  }

  /* 三次贝塞尔取点与切向（用于磁感线箭头的正确定向） */
  function bez(p0, p1, p2, p3, t) {
    const u = 1 - t
    const x = u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0]
    const y = u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]
    const dx = 3 * u * u * (p1[0] - p0[0]) + 6 * u * t * (p2[0] - p1[0]) + 3 * t * t * (p3[0] - p2[0])
    const dy = 3 * u * u * (p1[1] - p0[1]) + 6 * u * t * (p2[1] - p1[1]) + 3 * t * t * (p3[1] - p2[1])
    return { x, y, dx, dy }
  }

  // ══════════════════════════════════════════════════════════
  //  Tab1：磁铁 + 悬挂铝环（对照演示视频：来拒去留 / 增反减同）
  // ══════════════════════════════════════════════════════════
  const FIG = { w: 1040, h: 520 }

  /** 条形磁铁：S 蓝在左、N 红在右（与参考视频同向） */
  function drawMagnet(ctx, mx, my, mw, mh) {
    const x = mx - mw / 2, y = my - mh / 2, half = mw / 2
    ctx.save()
    ctx.shadowColor = 'rgba(20,30,40,0.25)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 4
    const gS = ctx.createLinearGradient(0, y, 0, y + mh)
    gS.addColorStop(0, '#4E90CE'); gS.addColorStop(0.35, '#2C6FAF'); gS.addColorStop(1, '#173F6B')
    ctx.fillStyle = gS; ctx.fillRect(x, y, half, mh)
    const gN = ctx.createLinearGradient(0, y, 0, y + mh)
    gN.addColorStop(0, '#EE6B5C'); gN.addColorStop(0.35, '#C62828'); gN.addColorStop(1, '#7E1713')
    ctx.fillStyle = gN; ctx.fillRect(x + half, y, half, mh)
    ctx.restore()
    ctx.strokeStyle = 'rgba(10,20,30,0.45)'; ctx.lineWidth = 1.2
    ctx.strokeRect(x, y, mw, mh)
    setFont(ctx, 22, 'bold'); ctx.fillStyle = '#fff'
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText('S', x + half / 2, my + 1)
    ctx.fillText('N', x + half * 1.5, my + 1)
  }

  /** 磁感线：从 N 极面出发、绕过外侧回到 S 极面 */
  function drawFieldLines(ctx, mx, my, mw, alpha = 1) {
    ctx.save()
    ctx.globalAlpha = alpha
    const halfM = mw / 2
    for (let k = 1; k <= 5; k++) {
      const dy = 16 + k * 5
      const bulge = 118 + k * 56
      for (const sg of [-1, 1]) {
        const p0 = [mx + halfM - 6, my + sg * dy]
        const p1 = [mx + halfM + bulge * 0.55, my + sg * (bulge + 40)]
        const p2 = [mx - halfM - bulge * 0.55, my + sg * (bulge + 40)]
        const p3 = [mx - halfM + 6, my + sg * dy]
        ctx.beginPath(); ctx.moveTo(p0[0], p0[1])
        ctx.bezierCurveTo(p1[0], p1[1], p2[0], p2[1], p3[0], p3[1])
        ctx.strokeStyle = sg > 0 ? 'rgba(214,164,60,0.85)' : 'rgba(214,164,60,0.85)'
        ctx.lineWidth = 1.5; ctx.stroke()
        // 箭头：指向 S（向左）
        for (const tt of [0.34, 0.62]) {
          const q = bez(p0, p1, p2, p3, tt)
          const len = Math.hypot(q.dx, q.dy) || 1
          const ux = -q.dx / len, uy = -q.dy / len
          const h = 7
          ctx.beginPath()
          ctx.moveTo(q.x, q.y)
          ctx.lineTo(q.x - ux * h - uy * h * 0.55, q.y - uy * h + ux * h * 0.55)
          ctx.lineTo(q.x - ux * h + uy * h * 0.55, q.y - uy * h - ux * h * 0.55)
          ctx.closePath(); ctx.fillStyle = 'rgba(198,146,42,0.95)'; ctx.fill()
        }
      }
    }
    ctx.restore()
  }

  /** 悬挂铝环：正视细椭圆环 + 吊线 + 支架 */
  function drawRing(ctx, cx, cy, rx, ry, swing) {
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(swing)
    // 支架吊线
    ctx.strokeStyle = '#9FB0B8'; ctx.lineWidth = 1.4
    ctx.beginPath(); ctx.moveTo(0, -ry); ctx.lineTo(0, -ry - 62); ctx.stroke()
    // 环体（金属渐变）
    for (const [ox, w] of [[-2.6, 5.2]]) {
      ctx.beginPath(); ctx.ellipse(ox, 0, rx, ry, 0, 0, Math.PI * 2)
      ctx.strokeStyle = 'rgba(120,140,150,0.55)'; ctx.lineWidth = w + 2.2; ctx.stroke()
      ctx.beginPath(); ctx.ellipse(ox, 0, rx, ry, 0, 0, Math.PI * 2)
      const g = ctx.createLinearGradient(-rx, -ry, rx, ry)
      g.addColorStop(0, '#F4F8FA'); g.addColorStop(0.45, '#B9C8D0'); g.addColorStop(1, '#7E9199')
      ctx.strokeStyle = g; ctx.lineWidth = w; ctx.stroke()
    }
    ctx.restore()
  }

  /** 环上的感应电流箭头（从磁铁一侧看 CCW → 上端向左、下端向右） */
  function drawRingCurrent(ctx, cx, cy, rx, ry, ccw, alpha = 1) {
    ctx.save()
    ctx.globalAlpha = alpha
    const dir = ccw ? -1 : 1
    const arcs = [
      [-Math.PI * 0.72, -Math.PI * 0.18],
      [Math.PI * 0.18, Math.PI * 0.72],
    ]
    for (const [a0, a1] of arcs) {
      const s0 = dir > 0 ? a0 : a1
      const s1 = dir > 0 ? a1 : a0
      ctx.beginPath(); ctx.ellipse(cx, cy, rx + 8, ry + 8, 0, s0, s1, dir < 0)
      ctx.strokeStyle = C.tealDark; ctx.lineWidth = 3.4; ctx.lineCap = 'round'; ctx.stroke()
      // 箭头在末端
      const ae = s1
      const px = cx + (rx + 8) * Math.cos(ae), py = cy + (ry + 8) * Math.sin(ae)
      const tdx = -(rx + 8) * Math.sin(ae) * dir, tdy = (ry + 8) * Math.cos(ae) * dir
      const len = Math.hypot(tdx, tdy) || 1
      const ux = tdx / len, uy = tdy / len
      const h = 9
      ctx.beginPath()
      ctx.moveTo(px, py)
      ctx.lineTo(px - ux * h - uy * h * 0.6, py - uy * h + ux * h * 0.6)
      ctx.lineTo(px - ux * h + uy * h * 0.6, py - uy * h - ux * h * 0.6)
      ctx.closePath(); ctx.fillStyle = C.tealDark; ctx.fill()
    }
    ctx.restore()
  }

  /** 环内磁场箭头（水平），len 按强度 */
  function drawInnerB(ctx, cx, cy, len, color, dir, label) {
    const x1 = cx - (len / 2) * dir, x2 = cx + (len / 2) * dir
    arrow(ctx, x1, cy, x2, cy, color, 3, 11)
    if (label) {
      setFont(ctx, 12, 'bold'); ctx.fillStyle = color
      ctx.textAlign = 'center'
      ctx.textBaseline = dir > 0 ? 'bottom' : 'top'
      ctx.fillText(label, cx, cy + (dir > 0 ? -10 : 10))
    }
  }

  /** Tab1 图形区（设计坐标系 1040×520） */
  function drawBoardFigure(ctx, box) {
    const s = S.current
    const step = s.step
    const pol = s.boardPol
    const ph = s.phase          // 0..1 循环
    const my = 250              // 轴线 y
    const magW = 300, magH = 66
    const mxHome = 330
    const ringX = 790, ringY = my

    // 磁铁位置：step0 来回运动；step1/2 靠近；step3 远离
    let mx = mxHome
    if (step === 0) mx = mxHome + 46 * Math.sin(ph * Math.PI * 2)
    else if (step <= 2) mx = mxHome + 62
    else mx = mxHome - 34

    const near = step === 0 ? Math.sin(ph * Math.PI * 2) >= 0 : step <= 2
    // 环的目标摆角：靠近被推开（右）、远离被吸回（左）
    const swing = ((s.ringSwing || 0) * Math.PI) / 180

    ctx.save()
    ctx.translate(box.x, box.y)
    const sc = Math.min(box.w / FIG.w, box.h / FIG.h)
    ctx.translate((box.w - FIG.w * sc) / 2, (box.h - FIG.h * sc) / 2)
    ctx.scale(sc, sc)

    // 顶部支架横梁
    ctx.strokeStyle = '#B7C6CD'; ctx.lineWidth = 6; ctx.lineCap = 'round'
    ctx.beginPath(); ctx.moveTo(ringX - 96, 62); ctx.lineTo(ringX + 64, 62); ctx.stroke()
    ctx.strokeStyle = '#D6E0E4'; ctx.lineWidth = 2
    ctx.beginPath(); ctx.moveTo(ringX - 96, 66); ctx.lineTo(ringX + 64, 66); ctx.stroke()

    // 磁感线（在磁铁下层）
    drawFieldLines(ctx, mx, my, magW, 1)

    // 铝环（吊线从横梁到环顶）
    drawRing(ctx, ringX + swing * 26, ringY, 20, 82, swing)

    // 磁铁
    drawMagnet(ctx, mx, my, magW, magH)
    // 磁铁标签
    setFont(ctx, 12.5, 'bold'); ctx.fillStyle = '#7A8790'
    ctx.textAlign = 'center'; ctx.textBaseline = 'top'
    ctx.fillText('条形磁铁', mx, my + magH / 2 + 14)
    setFont(ctx, 13, 'bold'); ctx.fillStyle = '#8A5A2B'
    ctx.textBaseline = 'bottom'
    ctx.fillText('铝环（悬挂，可自由摆动）', ringX, ringY - 104)

    // 运动方向箭头
    if (step === 0 || step === 3) {
      const dir = step === 3 ? -1 : (near ? 1 : -1)
      const from = mx + dir * (magW / 2 + 16)
      arrow(ctx, from, my - magH / 2 - 22, from + dir * 54, my - magH / 2 - 22, C.gold, 2.6, 10)
      setFont(ctx, 12, 'bold'); ctx.fillStyle = '#B07E1E'
      ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'
      ctx.fillText(dir > 0 ? '靠近' : '远离', from + dir * 27, my - magH / 2 - 30)
    }

    // ── 按步骤叠加标注 ──
    if (step === 0) {
      // 现象：来拒 / 去留
      const rep = near
      const tx = ringX + 60
      setFont(ctx, 15, 'bold'); ctx.fillStyle = rep ? C.red : C.blue
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
      ctx.fillText(rep ? '环被推开' : '环被吸回', tx, ringY - 44)
      setFont(ctx, 13); ctx.fillStyle = C.ink
      ctx.fillText(rep ? '磁铁靠近 → 环远离（来拒）' : '磁铁远离 → 环靠近（去留）', tx, ringY - 20)
      arrow(ctx, ringX + 34, ringY + 24, ringX + 34 + (rep ? 46 : -46), ringY + 24, rep ? C.red : C.blue, 2.6, 10)
    } else if (step === 1) {
      // Φ 增 → B′ 反向
      drawInnerB(ctx, ringX, ringY + 4, 96, 'rgba(198,40,40,0.9)', 1, 'B（原磁场）')
      drawInnerB(ctx, ringX, ringY + 74, 96, C.tealDark, -1, 'B′（感应磁场）')
      setFont(ctx, 14, 'bold'); ctx.fillStyle = C.red
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
      ctx.fillText('磁铁靠近 → Φ 增大', ringX + 66, ringY - 60)
      setFont(ctx, 14, 'bold'); ctx.fillStyle = C.tealDark
      ctx.fillText('B′ 与原磁场反向 ⇒ 增反', ringX + 66, ringY - 36)
      // 磁通量提示
      setFont(ctx, 12.5); ctx.fillStyle = C.sub
      ctx.textAlign = 'center'; ctx.textBaseline = 'top'
      ctx.fillText('穿过环的磁感线变多 → Φ ↑', ringX, ringY + 112)
    } else if (step === 2) {
      // 右手螺旋定则 → 电流方向
      const res = lenzJudge({ polarity: pol, motion: 'approach', closed: true })
      drawRingCurrent(ctx, ringX + swing * 26, ringY, 20, 82, res.inducedCurrent === 'CCW')
      drawInnerB(ctx, ringX, ringY + 78, 84, C.tealDark, -1, "B′")
      setFont(ctx, 14, 'bold'); ctx.fillStyle = C.tealDark
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
      ctx.fillText('右手螺旋定则：拇指指 B′，四指绕向 = 感应电流', ringX + 66, ringY - 60)
      setFont(ctx, 13); ctx.fillStyle = C.ink
      ctx.fillText(`从磁铁一侧看：${res.inducedCurrent === 'CCW' ? '逆时针 ↺' : '顺时针 ↻'}`, ringX + 66, ringY - 34)
    } else {
      // 安培力：来拒 / 去留 + 增缩减扩
      const res = lenzJudge({ polarity: pol, motion: 'leave', closed: true })
      setFont(ctx, 14, 'bold'); ctx.fillStyle = C.red
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
      ctx.fillText('磁铁远离 → Φ 减小 → B′ 同向（减同）', ringX + 66, ringY - 60)
      setFont(ctx, 14, 'bold'); ctx.fillStyle = C.blue
      ctx.fillText('安培力把环拉回 → 去留', ringX + 66, ringY - 36)
      drawInnerB(ctx, ringX, ringY + 78, 90, C.blue, 1, 'B′（同向）')
      setFont(ctx, 13); ctx.fillStyle = C.sub
      ctx.fillText('拓展：增缩减扩 —— 环面积有变小/变大来对抗 Φ 变化的趋势', ringX + 66, ringY + 128)
    }

    // 底部一句话
    setFont(ctx, 13.5, 'bold'); ctx.fillStyle = '#37474F'
    ctx.textAlign = 'center'; ctx.textBaseline = 'top'
    const tips = [
      '现象版：靠近就推开、远离就吸回 —— 俗称「渣男定律」，本质是感应电流在阻碍磁通量的变化',
      '第一步：Φ 增大 → 感应磁场 B′ 与原磁场反向（增反）；Φ 减小 → 同向（减同）',
      '第二步：右手握住铝环，拇指指向 B′，四指环绕方向就是感应电流方向',
      '第三步：用左手/安培力判定环受力 —— 靠近被斥、远离被吸，与「来拒去留」完全吻合',
    ]
    ctx.fillText(tips[step], FIG.w / 2, FIG.h - 46)
    ctx.restore()
  }

  /** 底部步骤条 + 控制按钮 */
  function drawBoardBar(ctx, box) {
    const s = S.current
    const y = box.y + box.h - 34
    const steps = ['① 现象：来拒去留', '② 增反减同', '③ 右手定则定电流', '④ 安培力验证']
    const gap = 8
    const ctrlW = 210
    const bw = (box.w - ctrlW - gap * (steps.length + 1)) / steps.length
    steps.forEach((lb, i) => {
      const x = box.x + i * (bw + gap)
      const on = s.step === i
      ctx.beginPath(); ctx.roundRect(x, y, bw, 30, 8)
      ctx.fillStyle = on ? C.teal : '#F4F9FA'; ctx.fill()
      ctx.strokeStyle = on ? C.tealDark : '#D6E4E9'; ctx.lineWidth = 1; ctx.stroke()
      setFont(ctx, 12, 'bold'); ctx.fillStyle = on ? '#fff' : '#5D7079'
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(lb, x + bw / 2, y + 16)
      pushArea({ n: `boardStep:${i}`, x, y, w: bw, h: 30, onClick: () => { s.step = i; s.boardPlaying = false; s.phase = 0 } })
    })
    // 控制按钮
    const cx0 = box.x + box.w - ctrlW
    const bw2 = (ctrlW - gap * 2) / 3
    const plays = [
      [s.boardPlaying ? '⏸ 暂停' : '▶ 播放', () => { s.boardPlaying = !s.boardPlaying; s.boardTimer = 0 }],
      ['↺ 重放', () => { s.step = 0; s.phase = 0; s.boardPlaying = true; s.boardTimer = 0 }],
      [`磁极 ${s.boardPol}`, () => { s.boardPol = s.boardPol === 'N' ? 'S' : 'N' }],
    ]
    plays.forEach(([lb, fn], i) => {
      const x = cx0 + i * (bw2 + gap)
      ctx.beginPath(); ctx.roundRect(x, y, bw2, 30, 8)
      ctx.fillStyle = i === 0 ? C.tealDark : '#FFFFFF'; ctx.fill()
      ctx.strokeStyle = i === 0 ? C.tealDark : '#D6E4E9'; ctx.lineWidth = 1; ctx.stroke()
      setFont(ctx, 12, 'bold'); ctx.fillStyle = i === 0 ? '#fff' : '#5D7079'
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(lb, x + bw2 / 2, y + 16)
      pushArea({ n: `boardBtn:${i}`, x, y, w: bw2, h: 30, onClick: fn })
    })
  }

  function drawBoard(ctx, A) {
    const cardW = clamp(A.stage.w * 0.285, 330, 440)
    const card = { x: A.stage.x + A.stage.w - cardW - 12, y: A.stage.y + 12, w: cardW, h: A.stage.h - 24 }
    const box = {
      x: A.stage.x + 12, y: A.stage.y + 12,
      w: A.stage.w - cardW - 36, h: A.stage.h - 24,
    }
    drawBoardFigure(ctx, box)
    drawBoardBar(ctx, { ...box, y: box.y, h: box.h })
    const out = drawKnowledgeCard(ctx, card, BOARD_SECTIONS, {
      title: '📖 楞次定律知识',
      scroll: S.current.cardScroll,
    })
    canvasRef.current._cardBox = out
      ? { x: card.x, y: card.y + 2, w: card.w, h: out.cardH, maxScroll: out.maxScroll, scroll: out.scroll }
      : null
  }

