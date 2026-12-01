  function boardLayout(A) {
    const x0 = A.stage.x + 18, y0 = A.stage.y + 16
    const w = A.stage.w - 36, h = A.stage.h - 32
    // 加速段 + 偏转段并排（同参考图构图），右侧留文字栏
    const figW = clamp(w * 0.715, 660, 1000)
    const textX = x0 + figW + 24
    const textW = w - figW - 24
    return { x0, y0, w, h, figW, textX, textW }
  }

  /* 矢量标签：白描边，压在场线/轨迹上也清楚 */
  function drawVectorLabel(ctx, x, y, label, color, size = 10.5) {
    setFont(ctx, size, 'bold')
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.lineWidth = 3.4; ctx.strokeStyle = 'rgba(255,255,255,0.92)'
    ctx.strokeText(label, x, y)
    ctx.fillStyle = color
    ctx.fillText(label, x, y)
  }

  /* 两段模型的物理量（与 Tab2 默认参数一致：U₁ = 4 kV、U₂ = 240 V、L = 60 mm、d = 14 mm） */
  function boardPhys(particle) {
    const U1 = 4000, U2 = 240, Lm = 0.06, d = 0.014
    const ratio = particle === 'proton' ? 1836 : 1
    const v0 = Math.sqrt((2 * E_CHARGE * U1) / (M_ELECTRON * ratio))   // 动能定理 qU₁ = ½mv₀²
    const a = (E_CHARGE * U2) / (d * M_ELECTRON * ratio)               // a = qU₂/(md)
    const t1 = Lm / v0
    const y1 = 0.5 * a * t1 * t1
    const vy = a * t1
    const tanT = vy / v0
    return { U1, U2, Lm, d, v0, a, t1, y1, y1mm: y1 * 1000, vy, tanT, theta: Math.atan(tanT), ratio }
  }

  /* 板书图：① 加速段（A/B 竖板 + U₁ + E/F）→ ② 偏转段（横板 + U₂ + 类平抛）→ ③ 出板速度分解
   * 整幅按 900×460 设计坐标系绘制，再等比缩放居中，保证与参考图同一构图比例。 */
  function drawBoardFigure(ctx, B) {
    const { x0, y0, figW: fw, h: fh } = B
    const s = S.current
    const step = s.step
    const electron = s.boardParticle !== 'proton'
    const dir = electron ? 1 : -1          // 屏幕坐标 y 向下为正：电子向下偏，质子向上偏
    const ph = boardPhys(s.boardParticle)

    const DW = 900, DH = 460
    const k = Math.min(fw / DW, (fh - 16) / DH)
    ctx.save()
    ctx.translate(x0 + (fw - DW * k) / 2, y0 + (fh - DH * k) / 2)
    ctx.scale(k, k)

    const cy = 238
    // 加速段
    const axA = 62, axB = 152
    const accTop = 128, accBot = 350
    const accH = accBot - accTop
    const yBat = 418
    const bxMid = (axA + axB) / 2
    // 偏转段
    const px0 = 298, px1 = 608
    const dTop = 138, dBot = 338
    const bend = 66
    const ex = px1, ey = cy + dir * bend
    const slope = (2 * bend) / (px1 - px0)
    const len = 84
    const vyLen = len * slope

    const accOn = step === 0 ? 1 : 0.45
    const defOn = step === 0 ? 0.45 : 1

    const metalFill = (x, y, ww, hh, vertical) => {
      const g = vertical
        ? ctx.createLinearGradient(x, 0, x + ww, 0)
        : ctx.createLinearGradient(0, y, 0, y + hh)
      g.addColorStop(0, '#8FA0A9'); g.addColorStop(0.30, '#E7EEF1')
      g.addColorStop(0.62, '#BAC7CE'); g.addColorStop(1, '#7B8D96')
      ctx.beginPath(); ctx.roundRect(x, y, ww, hh, 2.5)
      ctx.fillStyle = g; ctx.fill()
      ctx.strokeStyle = 'rgba(58,78,88,0.45)'; ctx.lineWidth = 1; ctx.stroke()
    }
    const haloText = (txt, tx, ty, color, size = 11, weight = '', align = 'left') => {
      setFont(ctx, size, weight)
      ctx.textAlign = align; ctx.textBaseline = 'middle'
      ctx.lineWidth = 3.4; ctx.strokeStyle = 'rgba(255,255,255,0.92)'
      ctx.strokeText(txt, tx, ty)
      ctx.fillStyle = color
      ctx.fillText(txt, tx, ty)
    }

    // ══ ① 加速段 ══
    ctx.save()
    ctx.globalAlpha = accOn
    ctx.fillStyle = 'rgba(196,222,240,0.32)'
    ctx.fillRect(axA + 4, accTop, axB - axA - 8, accH)
    metalFill(axA - 4, accTop, 8, accH, true)
    metalFill(axB - 4, accTop, 8, accH, true)

    // E 场线：由高电位板指向低电位板
    const eFrom = electron ? axB - 8 : axA + 8
    const eTo = electron ? axA + 8 : axB - 8
    for (let i = 0; i < 3; i++) {
      const yy = cy - accH * 0.28 + i * accH * 0.28
      arrow(ctx, eFrom, yy, eTo, yy, 'rgba(44,111,175,0.85)', 1.5, 6)
    }
    drawVectorLabel(ctx, (axA + axB) / 2, accTop + 16, 'E', C.blue, 11)

    // 电池 U₁：两板底部分别引线到电池
    ctx.strokeStyle = '#22313A'; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(axA, accBot); ctx.lineTo(axA, yBat); ctx.lineTo(bxMid - 6, yBat)
    ctx.moveTo(bxMid + 6, yBat); ctx.lineTo(axB, yBat); ctx.lineTo(axB, accBot)
    ctx.stroke()
    ctx.lineWidth = 2.6
    ctx.beginPath(); ctx.moveTo(bxMid - 6, yBat - 15); ctx.lineTo(bxMid - 6, yBat + 15); ctx.stroke()
    ctx.lineWidth = 1.7
    ctx.beginPath(); ctx.moveTo(bxMid + 6, yBat - 8); ctx.lineTo(bxMid + 6, yBat + 8); ctx.stroke()

    // 板名 / 极性 / 电压
    setFont(ctx, 12, 'bold'); ctx.fillStyle = C.ink
    ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'
    ctx.fillText('A', axA, accTop - 7)
    ctx.fillText('B', axB, accTop - 7)
    setFont(ctx, 15, 'bold'); ctx.textBaseline = 'middle'
    ctx.fillStyle = C.neg
    ctx.fillText(electron ? '−' : '+', axA - 18, cy)
    ctx.fillStyle = C.pos
    ctx.fillText(electron ? '+' : '−', axB + 18, cy)
    setFont(ctx, 12.5, 'bold'); ctx.fillStyle = C.blue
    ctx.textAlign = 'left'
    ctx.fillText('U₁', bxMid + 18, yBat + 1)

    // 分段标题 + 读数
    setFont(ctx, 12, 'bold'); ctx.fillStyle = C.tealDark
    ctx.textAlign = 'left'; ctx.textBaseline = 'top'
    ctx.fillText('① 加速：qU₁ = ½mv₀²（动能定理）', axA - 26, 16)
    setFont(ctx, 10.5); ctx.fillStyle = C.sub
    ctx.fillText(`v₀ = √(2qU₁/m) = ${sci(ph.v0, 1)} m/s`, axA - 26, 36)
    ctx.restore()

    // ══ ② 偏转段 ══
    ctx.save()
    ctx.globalAlpha = defOn
    ctx.fillStyle = 'rgba(196,222,240,0.24)'
    ctx.fillRect(px0, dTop, px1 - px0, dBot - dTop)
    // 上板背面（虚线，同参考图）
    ctx.save()
    ctx.setLineDash([7, 5]); ctx.strokeStyle = 'rgba(120,140,150,0.5)'; ctx.lineWidth = 1
    ctx.beginPath(); ctx.moveTo(px0, dTop - 16); ctx.lineTo(px1, dTop - 16); ctx.stroke()
    ctx.restore()
    metalFill(px0, dTop - 9, px1 - px0, 9, false)
    metalFill(px0, dBot, px1 - px0, 9, false)

    // 极板极性
    const upSign = electron ? '−' : '+'
    const dnSign = electron ? '+' : '−'
    haloText(upSign, px0 + 16, dTop + 20, upSign === '+' ? C.pos : C.neg, 14, 'bold', 'center')
    haloText(dnSign, px0 + 16, dBot - 20, dnSign === '+' ? C.pos : C.neg, 14, 'bold', 'center')

    // 板内 E 场线（竖直，正板 → 负板）
    const vFrom = electron ? dBot - 12 : dTop + 12
    const vTo = electron ? dTop + 12 : dBot - 12
    for (let i = 0; i < 4; i++) {
      const xx = px0 + (px1 - px0) * (0.14 + i * 0.225)
      arrow(ctx, xx, vFrom, xx, vTo, 'rgba(44,111,175,0.55)', 1.4, 6)
    }
    drawVectorLabel(ctx, px0 + (px1 - px0) * 0.36 - 14, cy - 4, 'E', C.blue, 11)

    // U₂ 电势差（右侧）
    const ux = px1 + 30
    ctx.strokeStyle = C.blue; ctx.lineWidth = 1.6
    ctx.beginPath(); ctx.moveTo(ux, dTop - 9); ctx.lineTo(ux, dBot + 9); ctx.stroke()
    arrow(ctx, ux, dTop + 4, ux, dTop - 9, C.blue, 1.6, 7)
    arrow(ctx, ux, dBot - 4, ux, dBot + 9, C.blue, 1.6, 7)
    drawVectorLabel(ctx, ux + 14, (dTop + dBot) / 2, 'U₂', C.blue, 12)

    // 板长 L
    const lY = dBot + 34
    ctx.strokeStyle = C.faint; ctx.lineWidth = 1.2
    ctx.beginPath(); ctx.moveTo(px0, lY); ctx.lineTo(px1, lY); ctx.stroke()
    arrow(ctx, px0 + 10, lY, px0, lY, C.faint, 1.2, 6)
    arrow(ctx, px1 - 10, lY, px1, lY, C.faint, 1.2, 6)
    setFont(ctx, 11, 'bold'); ctx.fillStyle = C.faint
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText('L', (px0 + px1) / 2, lY + 13)

    // 分段标题 + 分解口径
    setFont(ctx, 12, 'bold'); ctx.fillStyle = C.tealDark
    ctx.textAlign = 'left'; ctx.textBaseline = 'top'
    ctx.fillText('② 偏转：类平抛分解', px0 - 34, 16)
    setFont(ctx, 10.5); ctx.fillStyle = C.sub
    ctx.fillText('沿板方向 x = v₀t（匀速）· 垂直板方向 y = ½at²（a = qU₂/md）', px0 - 34, 36)
    ctx.restore()

    // ══ 轨迹：光轴 + 板内抛物线 + 出板直线 ══
    ctx.save()
    ctx.setLineDash([7, 6]); ctx.strokeStyle = 'rgba(120,140,150,0.55)'; ctx.lineWidth = 1
    ctx.beginPath(); ctx.moveTo(axB, cy); ctx.lineTo(ex + len + 44, cy); ctx.stroke()
    ctx.restore()

    if (step >= 1) {
      ctx.save()
      ctx.strokeStyle = '#E8843C'; ctx.lineWidth = 2.8; ctx.lineCap = 'round'
      ctx.beginPath()
      for (let i = 0; i <= 48; i++) {
        const u = i / 48
        const xx = px0 + (px1 - px0) * u
        const yy = cy + dir * bend * u * u
        if (i === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy)
      }
      ctx.stroke()
      ctx.restore()
      // 板内受力方向（与偏转同向）
      const fx = px0 + (px1 - px0) * 0.42
      const fEnd = dir > 0 ? dBot - 16 : dTop + 16
      arrow(ctx, fx, cy, fx, fEnd, C.red, 2.2, 8)
      drawVectorLabel(ctx, fx + 16, cy + dir * 22, 'F', C.red, 11)
    }

    // ══ ③ 出板：速度分解 ══
    if (step >= 2) {
      ctx.save()
      ctx.strokeStyle = '#E8843C'; ctx.lineWidth = 2.6; ctx.lineCap = 'round'
      ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(ex + len, ey + dir * vyLen); ctx.stroke()
      ctx.restore()
      ctx.beginPath(); ctx.arc(ex, ey, 4.6, 0, Math.PI * 2)
      ctx.fillStyle = '#E8843C'; ctx.fill()
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.stroke()

      // v = v₀ + v_y 三角
      arrow(ctx, ex, ey, ex + len, ey, C.blue, 1.8, 8)
      arrow(ctx, ex + len, ey, ex + len, ey + dir * vyLen, C.blue, 1.8, 8)
      arrow(ctx, ex, ey, ex + len, ey + dir * vyLen, C.red, 2.4, 9)
      drawVectorLabel(ctx, ex + len * 0.45, ey + dir * 16, 'v₀', C.blue, 11)
      drawVectorLabel(ctx, ex + len + 16, ey + dir * vyLen * 0.55, 'v_y', C.blue, 11)
      drawVectorLabel(ctx, ex + len * 0.62, ey + dir * vyLen * 0.62 + dir * 15, 'v', C.red, 12)

      // θ 角弧
      ctx.save()
      ctx.strokeStyle = C.red; ctx.lineWidth = 1.5
      ctx.beginPath()
      if (dir > 0) ctx.arc(ex, ey, 32, 0, Math.atan(slope), false)
      else ctx.arc(ex, ey, 32, 0, -Math.atan(slope), true)
      ctx.stroke()
      ctx.restore()
      drawVectorLabel(ctx, ex + 44, ey + dir * 13, 'θ', C.red, 11.5)

      // y 偏移（出板处竖直双箭头）
      const yx = ex - 12
      ctx.save()
      ctx.setLineDash([5, 5]); ctx.strokeStyle = 'rgba(198,40,40,0.5)'; ctx.lineWidth = 1.2
      ctx.beginPath(); ctx.moveTo(yx, cy); ctx.lineTo(yx, ey); ctx.stroke()
      ctx.restore()
      const red = 'rgba(198,40,40,0.9)'
      ctx.strokeStyle = red; ctx.lineWidth = 1.4
      ctx.beginPath(); ctx.moveTo(yx, cy + dir * 22); ctx.lineTo(yx, ey - dir * 22); ctx.stroke()
      arrow(ctx, yx, cy + dir * 10, yx, cy, red, 1.4, 6)
      arrow(ctx, yx, ey - dir * 10, yx, ey, red, 1.4, 6)
      drawVectorLabel(ctx, yx - 15, (cy + ey) / 2, 'y', red, 12)

      // 出板口径
      setFont(ctx, 12, 'bold'); ctx.fillStyle = C.tealDark
      ctx.textAlign = 'left'; ctx.textBaseline = 'top'
      ctx.fillText('③ 出板：tanθ = v_y/v₀', ex + len + 34, ey - 62)
      setFont(ctx, 10.5); ctx.fillStyle = C.sub
      ctx.fillText(`y = ${ph.y1mm.toFixed(2)} mm`, ex + len + 34, ey - 40)
      ctx.fillText(`tanθ = ${ph.tanT.toFixed(3)}（θ ≈ ${(ph.theta * 180 / Math.PI).toFixed(1)}°）`, ex + len + 34, ey - 22)
      ctx.fillText('出板后无场：沿 v 匀速直线', ex + len + 34, ey - 4)
    }

    // ══ 粒子：加速段 → 板内抛物线 → 出板直线 ══
    let px = axA, py = cy
    if (step === 0) {
      const u = s.phase % 1
      px = axA + 6 + (axB - axA - 12) * u
      py = cy
    } else if (step === 1) {
      const u = s.phase % 1
      px = px0 + (px1 - px0) * u
      py = cy + dir * bend * u * u
    } else {
      const u = s.phase % 1
      if (u < 0.70) {
        const uu = u / 0.70
        px = px0 + (px1 - px0) * uu
        py = cy + dir * bend * uu * uu
      } else {
        const uu = (u - 0.70) / 0.30
        px = ex + len * 0.9 * uu
        py = ey + dir * vyLen * 0.9 * uu
      }
    }
    ctx.save()
    const pg = ctx.createRadialGradient(px - 2, py - 2, 1, px, py, 7)
    pg.addColorStop(0, electron ? '#CFE9FF' : '#FFD9CF')
    pg.addColorStop(1, electron ? '#2C6FAF' : '#C62828')
    ctx.beginPath(); ctx.arc(px, py, 7, 0, Math.PI * 2)
    ctx.fillStyle = pg; ctx.fill()
    ctx.strokeStyle = 'rgba(20,40,55,0.45)'; ctx.lineWidth = 1; ctx.stroke()
    ctx.restore()

    // 加速段受力（F 与运动同向）
    if (step === 0) {
      arrow(ctx, px + 10, py, px + 52, py, C.red, 2.2, 8)
      drawVectorLabel(ctx, px + 62, py - 14, 'F', C.red, 12)
    }

    // 入射速度 v₀（B 板右侧 → 偏转板左端）
    arrow(ctx, axB + 12, cy, px0 - 10, cy, C.teal, 2.2, 8)
    drawVectorLabel(ctx, (axB + px0) / 2, cy - 16, 'v₀', C.teal, 12)

    ctx.restore()
  }
