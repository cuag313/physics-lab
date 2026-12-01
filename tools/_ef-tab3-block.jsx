  // ══════════════════════════════════════════════════════════
  //  Tab3：示波器原理（偏转量 ∝ 电压 → 光点位置表示电压；X 锯齿 = 时间轴）
  // ══════════════════════════════════════════════════════════
  /** U_Y(t)：正弦；U_X(t)：锯齿（扫描）或正弦（利萨茹） */
  function princVolt(t, n, xMode) {
    const uy = Math.sin(2 * Math.PI * n * t)
    const ux = xMode === 'sin' ? Math.sin(2 * Math.PI * t) : 2 * t - 1
    return { uy, ux }
  }

  /** 小面板卡 */
  function drawPanelCard(ctx, x, y, w, h, title) {
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 10)
    ctx.fillStyle = '#FFFFFF'; ctx.fill()
    ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.stroke()
    if (title) {
      setFont(ctx, 10.4, 'bold'); ctx.fillStyle = C.tealDark
      ctx.textAlign = 'left'; ctx.textBaseline = 'top'
      ctx.fillText(title, x + 12, y + 10)
    }
  }

  /** U–t 小图：画一条 u(t) 曲线 + 当前时刻竖线 */
  function drawVoltChart(ctx, box, kind, n, xMode, tCur, color) {
    const px0 = box.x + 40, px1 = box.x + box.w - 16
    const py0 = box.y + 30, py1 = box.y + box.h - 30
    const yMid = (py0 + py1) / 2
    const amp = (py1 - py0) / 2 - 6
    // 坐标轴
    ctx.strokeStyle = 'rgba(90,110,120,0.55)'; ctx.lineWidth = 1
    ctx.beginPath(); ctx.moveTo(px0 - 6, yMid); ctx.lineTo(px1, yMid); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(px0, py0 - 4); ctx.lineTo(px0, py1 + 4); ctx.stroke()
    setFont(ctx, 8.6, 'bold'); ctx.fillStyle = '#5D7079'
    ctx.textAlign = 'left'; ctx.textBaseline = 'bottom'
    ctx.fillText(kind === 'y' ? 'U_Y' : 'U_X', box.x + 10, py0 + 4)
    setFont(ctx, 8.4); ctx.fillStyle = '#93A5AD'
    ctx.textAlign = 'left'; ctx.textBaseline = 'top'
    ctx.fillText('O', px0 - 12, yMid + 2)
    ctx.textAlign = 'right'; ctx.textBaseline = 'top'
    ctx.fillText('t', px1, yMid + 3)

    // 曲线
    const val = (u) => {
      if (kind === 'y') return Math.sin(2 * Math.PI * n * u)
      return xMode === 'sin' ? Math.sin(2 * Math.PI * u) : 2 * u - 1
    }
    ctx.beginPath()
    for (let i = 0; i <= 160; i++) {
      const u = i / 160
      const xx = px0 + u * (px1 - px0)
      const yy = yMid - val(u) * amp
      if (i === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy)
    }
    ctx.strokeStyle = color; ctx.lineWidth = 1.8; ctx.lineJoin = 'round'; ctx.stroke()

    // 当前时刻
    if (tCur != null) {
      const xx = px0 + tCur * (px1 - px0)
      ctx.save()
      ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(80,100,110,0.55)'; ctx.lineWidth = 1
      ctx.beginPath(); ctx.moveTo(xx, py0 - 6); ctx.lineTo(xx, py1 + 6); ctx.stroke()
      ctx.restore()
      const yy = yMid - val(tCur) * amp
      ctx.beginPath(); ctx.arc(xx, yy, 3.6, 0, Math.PI * 2)
      ctx.fillStyle = color; ctx.fill()
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2; ctx.stroke()
    }
  }

  /** 正视荧光屏（带 +X/−X/+Y/−Y 电极标注） */
  function drawPrincScreen(ctx, g, n, xMode, tCur) {
    const { cx, cy, r } = g
    // 玻璃
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2)
    const gg = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.05, cx, cy, r)
    gg.addColorStop(0, '#3F6B4C'); gg.addColorStop(0.68, '#22402C'); gg.addColorStop(1, '#132018')
    ctx.fillStyle = gg; ctx.fill()
    ctx.save()
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip()
    // 网格
    ctx.strokeStyle = 'rgba(150,225,175,0.16)'; ctx.lineWidth = 1
    for (let i = 1; i < 8; i++) {
      const tt = -1 + (2 * i) / 8
      ctx.beginPath(); ctx.moveTo(cx + tt * r, cy - r); ctx.lineTo(cx + tt * r, cy + r); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(cx - r, cy + tt * r); ctx.lineTo(cx + r, cy + tt * r); ctx.stroke()
    }
    ctx.strokeStyle = 'rgba(180,240,200,0.4)'
    ctx.beginPath(); ctx.moveTo(cx - r, cy); ctx.lineTo(cx + r, cy); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(cx, cy - r); ctx.lineTo(cx, cy + r); ctx.stroke()

    // 轨迹（0 → 当前）
    if (tCur > 0.002) {
      ctx.beginPath()
      const N = 160
      for (let i = 0; i <= N; i++) {
        const u = (i / N) * tCur
        const { uy, ux } = princVolt(u, n, xMode)
        const xx = cx + ux * r * 0.82
        const yy = cy - uy * r * 0.8
        if (i === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy)
      }
      ctx.strokeStyle = 'rgba(224,255,130,0.95)'
      ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
      ctx.shadowColor = 'rgba(220,255,120,0.75)'; ctx.shadowBlur = 12
      ctx.stroke()
    }
    // 光点
    const cur = princVolt(tCur, n, xMode)
    const px2 = cx + cur.ux * r * 0.82
    const py2 = cy - cur.uy * r * 0.8
    const sp = ctx.createRadialGradient(px2, py2, 0.5, px2, py2, 14)
    sp.addColorStop(0, 'rgba(240,255,190,1)')
    sp.addColorStop(0.4, 'rgba(215,255,130,0.7)')
    sp.addColorStop(1, 'rgba(190,255,110,0)')
    ctx.fillStyle = sp
    ctx.beginPath(); ctx.arc(px2, py2, 14, 0, Math.PI * 2); ctx.fill()
    ctx.beginPath(); ctx.arc(px2, py2, 2.6, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(250,255,220,1)'; ctx.fill()
    ctx.restore()

    // 玻璃边
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.strokeStyle = 'rgba(120,145,132,0.8)'; ctx.lineWidth = 3; ctx.stroke()
    const bez = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r)
    bez.addColorStop(0, 'rgba(226,238,241,0.9)'); bez.addColorStop(0.5, 'rgba(146,164,171,0.9)'); bez.addColorStop(1, 'rgba(226,238,241,0.9)')
    ctx.strokeStyle = bez; ctx.lineWidth = 6
    ctx.beginPath(); ctx.arc(cx, cy, r + 4, 0, Math.PI * 2); ctx.stroke()

    // 电极标注
    setFont(ctx, 9.4, 'bold'); ctx.fillStyle = '#4A5A63'
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText('+X', cx + r + 25, cy)
    ctx.fillText('−X', cx - r - 25, cy)
    ctx.fillText('+Y', cx, cy - r - 22)
    ctx.fillText('−Y', cx, cy + r + 22)
    for (const [dx2, dy2] of [[1, 0], [-1, 0], [0, -1], [0, 1]]) {
      ctx.beginPath()
      ctx.arc(cx + dx2 * (r + 10), cy + dy2 * (r + 10), 4, 0, Math.PI * 2)
      ctx.fillStyle = '#9FB0B8'; ctx.fill()
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1; ctx.stroke()
    }
  }

  /** Tab3 主体 */
  function drawPrinciple(ctx, A) {
    const s = S.current
    const t = s.p3
    const n = s.princN
    const xMode = s.princX
    const st = A.stage

    const ax = st.x + 16, ay = st.y + 12
    const aw = st.w * 0.295, ah = st.h * 0.60
    const bx = ax + aw + 16, bw = st.w * 0.275
    const ch = st.h * 0.415
    const gx = bx + bw + 16
    const gw = st.x + st.w - 14 - gx

    // ── 区 A：示波管结构 ──
    drawPanelCard(ctx, ax, ay, aw, ah, '① 示波管里发生了什么')
    const yMid = ay + ah * 0.50
    const tubeL = ax + 30, tubeR = ax + aw - 30
    const gunX = tubeL + 6
    const accA = tubeL + aw * 0.16, accB = tubeL + aw * 0.235
    const ypA = tubeL + aw * 0.40, ypB = tubeL + aw * 0.55
    const scrX = tubeR - 6
    const plateH = ah * 0.115

    // 轴线
    ctx.save()
    ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(120,140,150,0.45)'; ctx.lineWidth = 1
    ctx.beginPath(); ctx.moveTo(tubeL, yMid); ctx.lineTo(scrX, yMid); ctx.stroke()
    ctx.restore()

    // 电子枪
    ctx.beginPath(); ctx.roundRect(gunX, yMid - 9, 22, 18, 4)
    ctx.fillStyle = '#B9C7CE'; ctx.fill(); ctx.strokeStyle = '#7C8C95'; ctx.lineWidth = 1; ctx.stroke()
    setFont(ctx, 8.6, 'bold'); ctx.fillStyle = '#4A5A63'
    ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'
    ctx.fillText('电子枪', gunX + 11, yMid - 12)

    // 加速极板 A / B
    for (const [xx, lb] of [[accA, 'A'], [accB, 'B']]) {
      ctx.beginPath(); ctx.moveTo(xx, yMid - 26); ctx.lineTo(xx, yMid - 8); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(xx, yMid + 8); ctx.lineTo(xx, yMid + 26); ctx.stroke()
      ctx.strokeStyle = '#2C6FAF'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.stroke()
      setFont(ctx, 8.4, 'bold'); ctx.fillStyle = '#2C6FAF'; ctx.textAlign = 'center'; ctx.textBaseline = 'top'
      ctx.fillText(lb, xx, yMid + 29)
    }
    setFont(ctx, 8.2); ctx.fillStyle = '#5D7079'; ctx.textAlign = 'center'; ctx.textBaseline = 'top'
    ctx.fillText('加速极板 U₀', (accA + accB) / 2, yMid + 43)

    // Y 偏转板（上下）
    ctx.fillStyle = '#C9D5DA'; ctx.strokeStyle = '#7C8C95'; ctx.lineWidth = 1
    ctx.beginPath(); ctx.roundRect(ypA, yMid - plateH, ypB - ypA, 7, 3); ctx.fill(); ctx.stroke()
    ctx.beginPath(); ctx.roundRect(ypA, yMid + plateH - 7, ypB - ypA, 7, 3); ctx.fill(); ctx.stroke()
    setFont(ctx, 8.6, 'bold'); ctx.fillStyle = '#C62828'
    ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'
    ctx.fillText('+Y', (ypA + ypB) / 2, yMid - plateH - 4)
    ctx.textBaseline = 'top'
    ctx.fillText('−Y', (ypA + ypB) / 2, yMid + plateH + 4)
    setFont(ctx, 8.2); ctx.fillStyle = '#5D7079'
    ctx.fillText('Y 偏转板', (ypA + ypB) / 2, yMid + plateH + 18)

    // X 偏转板（左右，透视画法）
    const xpA = ypB + aw * 0.06, xpB = xpA + aw * 0.10
    for (const [xx, lb, al] of [[xpA, '−X', -1], [xpB, '+X', 1]]) {
      ctx.beginPath()
      ctx.moveTo(xx, yMid - plateH * 1.1); ctx.lineTo(xx + 5 * al, yMid - plateH * 0.4)
      ctx.lineTo(xx + 5 * al, yMid + plateH * 0.4); ctx.lineTo(xx, yMid + plateH * 1.1)
      ctx.closePath()
      ctx.fillStyle = '#B7C6CD'; ctx.fill(); ctx.strokeStyle = '#7C8C95'; ctx.lineWidth = 1; ctx.stroke()
      setFont(ctx, 8, 'bold'); ctx.fillStyle = '#1F8A70'
      ctx.textAlign = 'center'; ctx.textBaseline = 'top'
      ctx.fillText(lb, xx + 2 * al, yMid + plateH * 1.15)
    }
    setFont(ctx, 8.2); ctx.fillStyle = '#5D7079'; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'
    ctx.fillText('X 偏转板', (xpA + xpB) / 2, yMid + plateH * 1.55)

    // 荧光屏（侧视小屏）
    const scrH = ah * 0.34
    ctx.beginPath(); ctx.roundRect(scrX - 5, yMid - scrH / 2, 9, scrH, 3)
    ctx.fillStyle = '#2E4A36'; ctx.fill(); ctx.strokeStyle = '#7C8C95'; ctx.lineWidth = 1; ctx.stroke()
    setFont(ctx, 8.4, 'bold'); ctx.fillStyle = '#2E7D6B'; ctx.textAlign = 'center'; ctx.textBaseline = 'top'
    ctx.fillText('荧光屏', scrX - 1, yMid + scrH / 2 + 4)

    // 电子轨迹（当前 t 的 y 偏转）
    const { uy } = princVolt(t, n, xMode)
    const yOff = -uy * plateH * 0.42
    const yEnd = yMid + yOff * 1.9
    ctx.beginPath()
    ctx.moveTo(gunX + 24, yMid)
    ctx.lineTo(accA, yMid)
    ctx.lineTo(ypA, yMid)
    ctx.quadraticCurveTo((ypA + ypB) / 2, yEnd * 0.35 + yMid * 0.65, ypB, yMid + yOff)
    ctx.lineTo(scrX - 4, Math.min(yMid + scrH / 2 - 4, Math.max(yMid - scrH / 2 + 4, yEnd)))
    ctx.strokeStyle = 'rgba(31,138,112,0.9)'; ctx.lineWidth = 1.8; ctx.lineCap = 'round'
    ctx.stroke()
    // 落点
    ctx.beginPath(); ctx.arc(scrX - 1, Math.min(yMid + scrH / 2 - 4, Math.max(yMid - scrH / 2 + 4, yEnd)), 4, 0, Math.PI * 2)
    ctx.fillStyle = '#DCFF7E'; ctx.fill()

    // 公式区
    setFont(ctx, 9.6, 'bold'); ctx.fillStyle = C.ink
    ctx.textAlign = 'left'; ctx.textBaseline = 'top'
    const fy = ay + ah * 0.76
    ctx.fillText('y = ½at²，t = L / v₀ 不变', ax + 18, fy)
    setFont(ctx, 9.6); ctx.fillStyle = C.tealDark
    ctx.fillText('⇒ y ∝ a ∝ U　⇒　屏上偏移 Y ∝ U', ax + 18, fy + 18)
    setFont(ctx, 8.8); ctx.fillStyle = C.sub
    ctx.fillText('落点位置 = 偏转电压的"指针"，这就是示波器能读电压的原因。', ax + 18, fy + 38)

    // ── 区 B：U_Y 与 U_X ──
    drawPanelCard(ctx, bx, ay, bw, ch, '② 加在两对板上的电压')
    drawVoltChart(ctx, { x: bx + 4, y: ay + 24, w: bw - 8, h: ch - 34 }, 'y', n, xMode, t, '#C62828')
    setFont(ctx, 8.4); ctx.fillStyle = '#8A6A6A'; ctx.textAlign = 'right'; ctx.textBaseline = 'top'
    ctx.fillText('正弦：Y 方向往复', bx + bw - 12, ay + ch - 20)

    const by2 = ay + ch + 14
    drawPanelCard(ctx, bx, by2, bw, ch, '③ 扫描电压把时间拉开')
    drawVoltChart(ctx, { x: bx + 4, y: by2 + 24, w: bw - 8, h: ch - 34 }, 'x', n, xMode, t, '#1F8A70')
    setFont(ctx, 8.4); ctx.fillStyle = '#3F6B5E'; ctx.textAlign = 'right'; ctx.textBaseline = 'top'
    ctx.fillText(xMode === 'sin' ? '正弦：X 也往复 → 利萨茹图形' : '锯齿波：光点匀速右移，即扫描', bx + bw - 12, by2 + ch - 20)

    // ── 区 C：荧光屏 ──
    const r = Math.min(gw * 0.40, st.h * 0.36)
    const g = { cx: gx + gw / 2, cy: ay + r + 26, r }
    drawPrincScreen(ctx, g, n, xMode, t)

    // 屏下说明
    setFont(ctx, 10.4, 'bold'); ctx.fillStyle = C.tealDark
    ctx.textAlign = 'center'; ctx.textBaseline = 'top'
    const capY = g.cy + r + 34
    const cap = xMode === 'sin'
      ? `X 也加正弦：屏上出现利萨茹图形（${n}:1）`
      : `扫描周期 = 信号周期 × ${n}　→　屏上 ${n} 个完整正弦`
    ctx.fillText(cap, g.cx, capY)
    setFont(ctx, 9); ctx.fillStyle = C.sub
    ctx.fillText('横向位移代表时间，纵向位移代表电压', g.cx, capY + 17)

    // 控件：每屏周期数 + X 输入类型
    const btnY = capY + 40
    const bw1 = 34
    let bx2 = g.cx - (3 * (bw1 + 6) + 130) / 2
    setFont(ctx, 9, 'bold'); ctx.fillStyle = '#4A5A63'
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
    ctx.fillText('每屏周期数', bx2, btnY + 12)
    bx2 += 64
    ;[1, 2, 3].forEach((k) => {
      const on = n === k
      ctx.beginPath(); ctx.roundRect(bx2, btnY, bw1, 24, 7)
      ctx.fillStyle = on ? C.teal : '#FFFFFF'; ctx.fill()
      ctx.strokeStyle = on ? C.tealDark : '#D6E0E4'; ctx.lineWidth = 1; ctx.stroke()
      setFont(ctx, 10, 'bold'); ctx.fillStyle = on ? '#fff' : '#5D7079'
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(String(k), bx2 + bw1 / 2, btnY + 12)
      pushArea({ n: `princN:${k}`, x: bx2, y: btnY, w: bw1, h: 24, onClick: () => { s.princN = k; say(`扫描周期 = 信号周期 × ${k}`) } })
      bx2 += bw1 + 6
    })
    bx2 += 10
    ;[['saw', 'X 锯齿'], ['sin', 'X 正弦']].forEach(([k, lb]) => {
      const on = xMode === k
      const w2 = 56
      ctx.beginPath(); ctx.roundRect(bx2, btnY, w2, 24, 12)
      ctx.fillStyle = on ? '#2C6FAF' : '#FFFFFF'; ctx.fill()
      ctx.strokeStyle = on ? '#1B4F80' : '#D6E0E4'; ctx.lineWidth = 1; ctx.stroke()
      setFont(ctx, 9.4, 'bold'); ctx.fillStyle = on ? '#fff' : '#5D7079'
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(lb, bx2 + w2 / 2, btnY + 12)
      pushArea({
        n: `princX:${k}`, x: bx2, y: btnY, w: w2, h: 24,
        onClick: () => { s.princX = k; say(k === 'sin' ? 'X 也加正弦：出现利萨茹图形' : 'X 加锯齿：光点匀速扫描，时间被拉开') },
      })
      bx2 += w2 + 8
    })
  }

