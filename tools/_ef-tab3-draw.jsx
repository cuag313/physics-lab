  /** Tab3 主体 */
  function drawPrinciple(ctx, A) {
    const s = S.current
    const t = s.p3
    const n = s.princN
    const xMode = s.princX
    const st = A.stage

    const ax = st.x + 16, ay = st.y + 12
    const aw = st.w * 0.30
    const ah = st.h * 0.925
    const bx = ax + aw + 16, bw = st.w * 0.275
    const bh = (st.h * 0.925 - 14) / 2
    const gx = bx + bw + 16
    const gw = st.x + st.w - 14 - gx

    // ── 区 A：示波管结构 ──
    drawPanelCard(ctx, ax, ay, aw, ah, '① 示波管里发生了什么')
    const tubeL = ax + 26, tubeR = ax + aw - 26
    const yMid = ay + ah * 0.36
    const plateH = ah * 0.085
    const gunW = 24
    const accA = tubeL + aw * 0.155, accB = tubeL + aw * 0.225
    const ypA = tubeL + aw * 0.335, ypB = ypA + aw * 0.175
    const xpA = tubeL + aw * 0.60, xpB = xpA + aw * 0.055
    const scrX = tubeR - 6

    // 轴线
    ctx.save()
    ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(120,140,150,0.45)'; ctx.lineWidth = 1
    ctx.beginPath(); ctx.moveTo(tubeL, yMid); ctx.lineTo(scrX, yMid); ctx.stroke()
    ctx.restore()

    // 电子枪
    ctx.beginPath(); ctx.roundRect(tubeL + 2, yMid - 10, gunW, 20, 4)
    ctx.fillStyle = '#B9C7CE'; ctx.fill(); ctx.strokeStyle = '#7C8C95'; ctx.lineWidth = 1; ctx.stroke()
    ctx.beginPath(); ctx.arc(tubeL + 7, yMid, 3, 0, Math.PI * 2)
    ctx.fillStyle = '#E8A33D'; ctx.fill()
    setFont(ctx, 9, 'bold'); ctx.fillStyle = '#4A5A63'
    ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'
    ctx.fillText('电子枪', tubeL + 13, yMid - 14)

    // 加速极板 A / B
    for (const [xx, lb] of [[accA, 'A'], [accB, 'B']]) {
      ctx.beginPath(); ctx.moveTo(xx, yMid - 28); ctx.lineTo(xx, yMid - 9); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(xx, yMid + 9); ctx.lineTo(xx, yMid + 28); ctx.stroke()
      ctx.strokeStyle = '#2C6FAF'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.stroke()
      setFont(ctx, 8.8, 'bold'); ctx.fillStyle = '#2C6FAF'; ctx.textAlign = 'center'; ctx.textBaseline = 'top'
      ctx.fillText(lb, xx, yMid + 31)
    }
    setFont(ctx, 8.6); ctx.fillStyle = '#5D7079'; ctx.textAlign = 'center'; ctx.textBaseline = 'top'
    ctx.fillText('加速极板 U₀', (accA + accB) / 2, yMid + 46)

    // Y 偏转板（上下两片）
    ctx.fillStyle = '#C9D5DA'; ctx.strokeStyle = '#7C8C95'; ctx.lineWidth = 1
    ctx.beginPath(); ctx.roundRect(ypA, yMid - plateH, ypB - ypA, 7, 3); ctx.fill(); ctx.stroke()
    ctx.beginPath(); ctx.roundRect(ypA, yMid + plateH - 7, ypB - ypA, 7, 3); ctx.fill(); ctx.stroke()
    setFont(ctx, 9, 'bold'); ctx.fillStyle = '#C62828'
    ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'
    ctx.fillText('+Y', (ypA + ypB) / 2, yMid - plateH - 4)
    ctx.textBaseline = 'top'
    ctx.fillText('−Y', (ypA + ypB) / 2, yMid + plateH + 4)
    setFont(ctx, 8.6); ctx.fillStyle = '#5D7079'
    ctx.fillText('Y 偏转板', (ypA + ypB) / 2, yMid + plateH + 20)

    // X 偏转板（左右两片，透视）
    for (const [xx, lb, al] of [[xpA, '−X', -1], [xpB, '+X', 1]]) {
      ctx.beginPath()
      ctx.moveTo(xx, yMid - plateH * 1.15); ctx.lineTo(xx + 6 * al, yMid - plateH * 0.45)
      ctx.lineTo(xx + 6 * al, yMid + plateH * 0.45); ctx.lineTo(xx, yMid + plateH * 1.15)
      ctx.closePath()
      ctx.fillStyle = '#B7C6CD'; ctx.fill(); ctx.strokeStyle = '#7C8C95'; ctx.lineWidth = 1; ctx.stroke()
      setFont(ctx, 8.4, 'bold'); ctx.fillStyle = '#1F8A70'
      ctx.textAlign = 'center'; ctx.textBaseline = 'top'
      ctx.fillText(lb, xx + 3 * al, yMid + plateH * 1.2)
    }
    setFont(ctx, 8.6); ctx.fillStyle = '#5D7079'; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'
    ctx.fillText('X 偏转板', (xpA + xpB) / 2, yMid + plateH * 1.85)

    // 荧光屏（侧视）
    const scrH = ah * 0.30
    ctx.beginPath(); ctx.roundRect(scrX - 5, yMid - scrH / 2, 10, scrH, 3)
    ctx.fillStyle = '#2E4A36'; ctx.fill(); ctx.strokeStyle = '#7C8C95'; ctx.lineWidth = 1; ctx.stroke()
    const hitY = yMid + Math.max(-scrH / 2 + 5, Math.min(scrH / 2 - 5, -princVolt(t, n, xMode).uy * scrH * 0.32 * 1.9))
    ctx.beginPath(); ctx.arc(scrX - 1, hitY, 4.4, 0, Math.PI * 2)
    ctx.fillStyle = '#DCFF7E'; ctx.fill()
    setFont(ctx, 8.8, 'bold'); ctx.fillStyle = '#2E7D6B'; ctx.textAlign = 'center'; ctx.textBaseline = 'top'
    ctx.fillText('荧光屏', scrX - 1, yMid + scrH / 2 + 6)

    // 电子轨迹
    const yAtY = hitY
    ctx.beginPath()
    ctx.moveTo(tubeL + 2 + gunW, yMid)
    ctx.lineTo(accA, yMid)
    ctx.lineTo(accB, yMid)
    ctx.lineTo(ypA, yMid)
    ctx.quadraticCurveTo((ypA + ypB) / 2, yAtY - (yAtY - yMid) * 0.25, ypB, yAtY)
    ctx.lineTo(scrX - 5, yAtY)
    ctx.strokeStyle = 'rgba(31,138,112,0.85)'; ctx.lineWidth = 1.8; ctx.lineCap = 'round'
    ctx.stroke()

    // 公式区
    const fy = ay + ah * 0.575
    ctx.beginPath(); ctx.moveTo(ax + 18, fy - 14); ctx.lineTo(ax + aw - 18, fy - 14)
    ctx.strokeStyle = 'rgba(160,180,188,0.55)'; ctx.lineWidth = 1; ctx.stroke()
    setFont(ctx, 10.4, 'bold'); ctx.fillStyle = C.ink
    ctx.textAlign = 'left'; ctx.textBaseline = 'top'
    ctx.fillText('板内类平抛：y = ½at²', ax + 18, fy)
    ctx.fillStyle = C.sub
    setFont(ctx, 10, 'normal')
    ctx.fillText('水平匀速 t = L / v₀ 不变 → y ∝ a', ax + 18, fy + 22)
    setFont(ctx, 10, 'bold'); ctx.fillStyle = C.tealDark
    ctx.fillText('a = qU / (md)　→　y ∝ U', ax + 18, fy + 44)
    ctx.fillText('出板后匀速直线 → 屏上 Y ∝ y ∝ U', ax + 18, fy + 66)
    setFont(ctx, 9.4, 'normal'); ctx.fillStyle = '#8A6A2F'
    ctx.fillText('所以：屏上亮点的位置，就是偏转电压的"指针"。', ax + 18, fy + 94)

    // ── 区 B：U_Y 与 U_X ──
    drawPanelCard(ctx, bx, ay, bw, bh, '② Y 板上加待测电压（正弦）')
    drawVoltChart(ctx, { x: bx + 4, y: ay + 24, w: bw - 8, h: bh - 34 }, 'y', n, xMode, t, '#C62828')
    setFont(ctx, 8.8); ctx.fillStyle = '#8A6A6A'; ctx.textAlign = 'right'; ctx.textBaseline = 'top'
    ctx.fillText('电压往复 → 光点上下往复', bx + bw - 12, ay + bh - 18)

    const by2 = ay + bh + 14
    drawPanelCard(ctx, bx, by2, bw, bh, xMode === 'sin' ? '③ X 板也加正弦（利萨茹）' : '③ X 板加锯齿扫描电压')
    drawVoltChart(ctx, { x: bx + 4, y: by2 + 24, w: bw - 8, h: bh - 34 }, 'x', n, xMode, t, '#1F8A70')
    setFont(ctx, 8.8); ctx.fillStyle = '#3F6B5E'; ctx.textAlign = 'right'; ctx.textBaseline = 'top'
    ctx.fillText(xMode === 'sin' ? '两个正弦合成 → 利萨茹图形' : '电压匀速上升 → 光点匀速右移', bx + bw - 12, by2 + bh - 18)

    // ── 区 C：荧光屏 ──
    const r = Math.min(gw * 0.395, st.h * 0.375)
    const g = { cx: gx + gw / 2, cy: ay + r + 30, r }
    drawPrincScreen(ctx, g, n, xMode, t)

    const capY = g.cy + r + 36
    setFont(ctx, 11.4, 'bold'); ctx.fillStyle = C.tealDark
    ctx.textAlign = 'center'; ctx.textBaseline = 'top'
    const cap = xMode === 'sin'
      ? `X 也加正弦：屏上出现利萨茹图形（Y:X = ${n}:1）`
      : `扫描周期 = 信号周期 × ${n}　→　屏上 ${n} 个完整正弦`
    ctx.fillText(cap, g.cx, capY)
    setFont(ctx, 9.6); ctx.fillStyle = C.sub
    ctx.fillText('横向位移代表时间，纵向位移代表电压', g.cx, capY + 20)

    // 控件：每屏周期数 + X 输入类型
    const btnY = capY + 46
    const bw1 = 36
    let bx2 = g.cx - (3 * (bw1 + 6) + 132) / 2
    setFont(ctx, 9.6, 'bold'); ctx.fillStyle = '#4A5A63'
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
    ctx.fillText('每屏周期数', bx2, btnY + 13)
    bx2 += 68
    ;[1, 2, 3].forEach((k) => {
      const on = n === k
      ctx.beginPath(); ctx.roundRect(bx2, btnY, bw1, 26, 7)
      ctx.fillStyle = on ? C.teal : '#FFFFFF'; ctx.fill()
      ctx.strokeStyle = on ? C.tealDark : '#D6E0E4'; ctx.lineWidth = 1; ctx.stroke()
      setFont(ctx, 10.4, 'bold'); ctx.fillStyle = on ? '#fff' : '#5D7079'
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(String(k), bx2 + bw1 / 2, btnY + 13)
      pushArea({ n: `princN:${k}`, x: bx2, y: btnY, w: bw1, h: 26, onClick: () => { s.princN = k; say(`扫描周期 = 信号周期 × ${k}`) } })
      bx2 += bw1 + 6
    })
    bx2 += 10
    ;[['saw', 'X 锯齿'], ['sin', 'X 正弦']].forEach(([k, lb]) => {
      const on = xMode === k
      const w2 = 58
      ctx.beginPath(); ctx.roundRect(bx2, btnY, w2, 26, 13)
      ctx.fillStyle = on ? '#2C6FAF' : '#FFFFFF'; ctx.fill()
      ctx.strokeStyle = on ? '#1B4F80' : '#D6E0E4'; ctx.lineWidth = 1; ctx.stroke()
      setFont(ctx, 9.8, 'bold'); ctx.fillStyle = on ? '#fff' : '#5D7079'
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(lb, bx2 + w2 / 2, btnY + 13)
      pushArea({
        n: `princX:${k}`, x: bx2, y: btnY, w: w2, h: 26,
        onClick: () => { s.princX = k; say(k === 'sin' ? 'X 也加正弦：出现利萨茹图形' : 'X 加锯齿：光点匀速扫描，时间被拉开') },
      })
      bx2 += w2 + 8
    })
  }

