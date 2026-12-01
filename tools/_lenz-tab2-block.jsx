  // ══════════════════════════════════════════════════════════
  //  Tab2：拖动磁铁 · 悬挂环（铜 / 铝 / 塑料 对照）
  // ══════════════════════════════════════════════════════════
  const FIG2 = { w: 1200, h: 640 }
  const T2 = {
    axisY: 230, magW: 320, magH: 84,
    magHome: 300, magMin: 170, magMax: 404,
    ringX: 610, ringRx: 36, ringRy: 150, strLen: 4, pivotY: 76,
    armY: 76, rodX: 700, baseY: 520,
  }
  const MATS = {
    cu: { name: '铜环', cond: 1, g0: '#FFE3C2', g1: '#C9782F', g2: '#8A4A16' },
    al: { name: '铝环', cond: 0.55, g0: '#F8FCFE', g1: '#BAC9D1', g2: '#7E9199' },
    pe: { name: '塑料环', cond: 0, g0: '#EAF4FF', g1: '#A6C9EA', g2: '#6D9BC9' },
  }

  function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r) }

  /** 铁架台（底座 + 立杆 + 横臂 + 夹头） */
  function drawT2Stand(ctx) {
    const { rodX, armY, baseY, ringX } = T2
    ctx.beginPath(); ctx.ellipse(rodX, baseY, 72, 13, 0, 0, Math.PI * 2)
    const gb = ctx.createLinearGradient(0, baseY - 13, 0, baseY + 13)
    gb.addColorStop(0, '#6A7C86'); gb.addColorStop(0.45, '#455761'); gb.addColorStop(1, '#2B3941')
    ctx.fillStyle = gb; ctx.fill()
    ctx.strokeStyle = 'rgba(18,28,34,0.4)'; ctx.lineWidth = 1; ctx.stroke()

    const gr = ctx.createLinearGradient(rodX - 7, 0, rodX + 7, 0)
    gr.addColorStop(0, '#8C9BA3'); gr.addColorStop(0.32, '#E6EDF1')
    gr.addColorStop(0.68, '#9EAEB6'); gr.addColorStop(1, '#68787F')
    ctx.fillStyle = gr
    ctx.fillRect(rodX - 6, armY, 12, baseY - armY)
    ctx.beginPath(); ctx.roundRect(ringX - 22, armY - 5, rodX - ringX + 28, 10, 5); ctx.fill()
    ctx.fillStyle = '#3A4A53'
    ctx.beginPath(); ctx.roundRect(rodX - 13, armY - 10, 26, 20, 4); ctx.fill()
    ctx.fillStyle = '#8E9EA6'; ctx.beginPath(); ctx.roundRect(rodX - 4, armY - 6, 8, 12, 3); ctx.fill()
  }

  /** 悬挂环：绕横臂吊点旋转；开口环的缺口朝磁铁一侧 */
  function drawHangRing(ctx, matKey, theta, closed) {
    const m = MATS[matKey] || MATS.al
    const { ringX, pivotY, ringRx, ringRy, strLen } = T2
    const cy = strLen + ringRy
    ctx.save()
    ctx.translate(ringX, pivotY)
    ctx.rotate(theta)
    ctx.strokeStyle = '#A9B7BE'; ctx.lineWidth = 1.6
    ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(0, strLen + 2); ctx.stroke()
    const a0 = closed ? 0 : Math.PI * 0.68
    const a1 = closed ? Math.PI * 2 : Math.PI * 1.32
    ctx.beginPath(); ctx.ellipse(0, cy, ringRx, ringRy, 0, a0, a1)
    ctx.lineCap = 'round'
    ctx.strokeStyle = 'rgba(90,110,120,0.30)'; ctx.lineWidth = 12; ctx.stroke()
    const g = ctx.createLinearGradient(-ringRx, 0, ringRx, cy * 2)
    g.addColorStop(0, m.g0); g.addColorStop(0.45, m.g1); g.addColorStop(1, m.g2)
    ctx.strokeStyle = g; ctx.lineWidth = 8; ctx.stroke()
    ctx.restore()
    ctx.fillStyle = '#8E9EA6'
    ctx.beginPath(); ctx.arc(ringX, pivotY - 4, 3.6, 0, Math.PI * 2); ctx.fill()
  }

  /** 左下：一句话现象提示（随状态变化） */
  function drawT2Caption(ctx, t2) {
    const res = t2.res || {}
    const hold = t2.motion === 'hold'
    const away = t2.theta < -0.015
    const back = t2.theta > 0.015
    let main, sub, col
    if (hold) {
      main = Math.abs(t2.theta) < 0.015 ? '磁铁静止：Φ 不变，环也静止' : '磁铁停下：电流立即消失，环靠惯性摆动'
      sub = '楞次定律只对「正在变化」的磁通量起作用'
      col = C.sub
    } else if (t2.motion === 'approach') {
      main = '靠近 → Φ 增大 → 环被推开（来拒）'
      sub = 'B′ 与原磁场反向（增反），安培力把环往外顶'
      col = C.red
    } else {
      main = '远离 → Φ 减小 → 环被吸回（去留）'
      sub = 'B′ 与原磁场同向（减同），安培力把环往回拉'
      col = C.blue
    }
    if (t2.mat === 'pe') {
      main = '塑料环不导电 → 无感应电流 → 环纹丝不动'
      sub = '换成铜环 / 铝环再试一次，对比一下'
      col = '#8A5A2B'
    } else if (!t2.closed) {
      main = '环开口 → 有感应电动势、没有电流 → 也没有受力'
      sub = '把环合上（闭合），环才会动'
      col = '#8A5A2B'
    }
    const x = 60, y = 424
    setFont(ctx, 19, 'bold'); ctx.fillStyle = col; ctx.textAlign = 'left'; ctx.textBaseline = 'top'
    ctx.fillText(main, x, y)
    setFont(ctx, 13.5); ctx.fillStyle = C.sub
    ctx.fillText(sub, x, y + 32)
    if (away || back) {
      setFont(ctx, 13, 'bold'); ctx.fillStyle = away ? C.red : C.blue
      ctx.fillText(away ? '环的摆动方向：远离磁铁 ↗' : '环的摆动方向：朝向磁铁 ↖', x, y + 58)
    }
  }

  /** 右侧上：实时读数 */
  function drawT2Readout(ctx, t2) {
    const x = 838, y = 70, w = 338, h = 238
    rr(ctx, x, y, w, h, 12)
    ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill()
    ctx.strokeStyle = '#DCE7EB'; ctx.lineWidth = 1; ctx.stroke()
    const m = MATS[t2.mat] || MATS.al
    setFont(ctx, 14, 'bold'); ctx.fillStyle = C.ink; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
    ctx.fillText('实时读数', x + 16, y + 20)
    setFont(ctx, 12, 'bold'); ctx.fillStyle = C.tealDark; ctx.textAlign = 'right'
    ctx.fillText(`${m.name} · ${t2.closed ? '闭合' : '开口'}`, x + w - 16, y + 20)
    ctx.beginPath(); ctx.moveTo(x + 14, y + 34); ctx.lineTo(x + w - 14, y + 34)
    ctx.strokeStyle = '#EDF2F4'; ctx.lineWidth = 1; ctx.stroke()

    const res = t2.res || {}
    const hold = t2.motion === 'hold'
    const rows = [
      ['Φ 磁通量', hold ? '不变' : t2.motion === 'approach' ? '增加 ↑' : '减小 ↓', hold ? C.sub : t2.motion === 'approach' ? C.red : C.blue],
      ['B′ 感应磁场', res.inducedB == null ? '—' : res.inducedB > 0 ? '向右 →' : '向左 ←', C.tealDark],
      ['I 感应电流', res.inducedCurrent == null
        ? (t2.closed ? '无' : '无（环开口）')
        : res.inducedCurrent === 'CCW' ? '逆时针 ↺' : '顺时针 ↻', C.tealDark],
      ['F 环受力', res.forceLabel || '—', res.force === 'repel' ? C.red : res.force === 'attract' ? C.blue : C.sub],
      ['环的状态', Math.abs(t2.theta) < 0.012 ? '静止'
        : t2.theta < 0 ? '被推开（来拒）' : '向磁铁摆回（去留）',
        Math.abs(t2.theta) < 0.012 ? C.sub : t2.theta < 0 ? C.red : C.blue],
    ]
    rows.forEach(([k, v, col], i) => {
      const ry = y + 54 + i * 28
      setFont(ctx, 12.5); ctx.fillStyle = C.sub; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
      ctx.fillText(k, x + 16, ry)
      setFont(ctx, 13, 'bold'); ctx.fillStyle = col; ctx.textAlign = 'right'
      ctx.fillText(v, x + w - 16, ry)
    })
    const by = y + h - 30, bx = x + 16, bw = w - 96
    setFont(ctx, 12); ctx.fillStyle = C.sub; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
    ctx.fillText('电流强度', bx, by - 12)
    rr(ctx, bx, by, bw, 8, 4); ctx.fillStyle = '#E8EFF2'; ctx.fill()
    const p = clamp(t2.intensity || 0, 0, 1)
    if (p > 0.01) {
      rr(ctx, bx, by, Math.max(6, bw * p), 8, 4)
      const gg = ctx.createLinearGradient(bx, 0, bx + bw, 0)
      gg.addColorStop(0, '#7FC9C2'); gg.addColorStop(1, C.tealDark)
      ctx.fillStyle = gg; ctx.fill()
    }
    setFont(ctx, 12, 'bold'); ctx.fillStyle = C.tealDark; ctx.textAlign = 'right'
    ctx.fillText(`${Math.round(p * 100)}%`, x + w - 16, by + 3)
  }

  /** 右侧下：四象限记录（当前状态高亮） */
  function drawT2QuadTable(ctx, t2) {
    const x = 838, y = 322, w = 338, h = 238
    rr(ctx, x, y, w, h, 12)
    ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill()
    ctx.strokeStyle = '#DCE7EB'; ctx.lineWidth = 1; ctx.stroke()
    setFont(ctx, 14, 'bold'); ctx.fillStyle = C.ink; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
    ctx.fillText('四象限规律记录', x + 16, y + 20)
    ctx.beginPath(); ctx.moveTo(x + 14, y + 34); ctx.lineTo(x + w - 14, y + 34)
    ctx.strokeStyle = '#EDF2F4'; ctx.lineWidth = 1; ctx.stroke()

    const colX = [16, 68, 118, 166, 222]
    const head = ['磁极', '运动', 'Φ', '电流', '受力']
    setFont(ctx, 11.5, 'bold'); ctx.fillStyle = C.faint; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
    head.forEach((hd, i) => ctx.fillText(hd, x + colX[i], y + 50))

    lenzTable().forEach((r, i) => {
      const ry = y + 76 + i * 36
      const active = r.pol === t2.pol && r.motion === t2.motion
      if (active) {
        rr(ctx, x + 8, ry - 16, w - 16, 32, 7)
        ctx.fillStyle = 'rgba(18,166,155,0.12)'; ctx.fill()
      }
      const cells = [
        `${r.pol} 极`,
        r.motion === 'approach' ? '靠近' : '远离',
        r.fluxChange === '增加' ? '↑' : '↓',
        r.currentSymbol,
        r.force === 'repel' ? '来拒' : '去留',
      ]
      cells.forEach((v, k) => {
        setFont(ctx, 12.5, active ? 'bold' : ''); ctx.fillStyle = active ? C.tealDark : C.ink
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
        ctx.fillText(v, x + colX[k], ry)
      })
    })
    setFont(ctx, 11.5); ctx.fillStyle = C.faint; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
    ctx.fillText('拖动磁铁，当前状态自动高亮', x + 16, y + h - 16)
  }

  /** 底部控制条（设计坐标内） */
  function drawT2Bar(ctx, t2, P) {
    const x = 24, y = 592, h = 36, w = FIG2.w - 48
    rr(ctx, x, y, w, h, 10)
    ctx.fillStyle = 'rgba(255,255,255,0.98)'; ctx.fill()
    ctx.strokeStyle = '#DCE7EB'; ctx.lineWidth = 1; ctx.stroke()

    const sy = y + 6, sh = 24
    const seg = (sx, sw, items, cur, onPick, name) => {
      const gap = 6
      const bw = (sw - gap * (items.length - 1)) / items.length
      items.forEach(([k, lb], i) => {
        const px = sx + i * (bw + gap)
        const on = cur === k
        rr(ctx, px, sy, bw, sh, 7)
        ctx.fillStyle = on ? C.teal : '#F2F7F9'; ctx.fill()
        ctx.strokeStyle = on ? C.tealDark : '#D6E4E9'; ctx.lineWidth = 1; ctx.stroke()
        setFont(ctx, 12.5, 'bold'); ctx.fillStyle = on ? '#fff' : C.sub
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
        ctx.fillText(lb, px + bw / 2, sy + sh / 2 + 1)
        pushArea({ n: `${name}:${k}`, ...P(px, sy, bw, sh), onClick: () => onPick(k) })
      })
      return sx + sw
    }
    const label = (lx, text, lw) => {
      setFont(ctx, 12); ctx.fillStyle = C.sub; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
      ctx.fillText(text, lx, sy + sh / 2)
      return lx + lw
    }

    let cx = x + 14
    cx = seg(label(cx, '环材质', 44), 190, [['cu', '铜'], ['al', '铝'], ['pe', '塑料']], t2.mat, (k) => {
      S.current.t2.mat = k
      say(k === 'pe' ? '塑料环：不导电，无感应电流、无受力' : `${MATS[k].name}：导电，可产生感应电流`)
    }, 't2mat') + 22
    cx = seg(label(cx, '回路', 36), 148, [[true, '闭合'], [false, '开口']], t2.closed, (k) => {
      S.current.t2.closed = k
      say(k ? '环闭合：可形成感应电流' : '环开口：有电动势、无电流、无受力')
    }, 't2closed') + 20
    cx = seg(label(cx, '磁极', 36), 148, [['N', 'N 极'], ['S', 'S 极']], t2.pol, (k) => {
      S.current.t2.pol = k
    }, 't2pol') + 24

    const btn = (bx, bw, lb, on, fn, name) => {
      rr(ctx, bx, sy, bw, sh, 7)
      ctx.fillStyle = on ? C.tealDark : '#FFFFFF'; ctx.fill()
      ctx.strokeStyle = on ? C.tealDark : '#D6E4E9'; ctx.lineWidth = 1; ctx.stroke()
      setFont(ctx, 12.5, 'bold'); ctx.fillStyle = on ? '#fff' : C.sub
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(lb, bx + bw / 2, sy + sh / 2 + 1)
      pushArea({ n: name, ...P(bx, sy, bw, sh), onClick: fn })
    }
    btn(cx, 132, t2.auto ? '⏸ 停止演示' : '▶ 自动演示', !!t2.auto, () => {
      const t = S.current.t2
      t.auto = !t.auto; t.autoT = 0
      say(t.auto ? '自动演示：磁铁来回靠近 / 远离' : '已停止自动演示')
    }, 't2auto')
    btn(cx + 142, 92, '↺ 复位', false, () => {
      const t = S.current.t2
      t.magX = T2.magHome; t.auto = false; t.autoT = 0
      t.theta = 0; t.omega = 0; t.dFlux = 0; t.intensity = 0
    }, 't2reset')

    setFont(ctx, 12); ctx.fillStyle = C.faint; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
    ctx.fillText('👆 拖动磁铁试试', cx + 250, sy + sh / 2)
  }

  /** Tab2 主绘制：整页舞台 */
  function drawDevice(ctx, A) {
    const t2 = S.current.t2
    const box = { x: A.stage.x + 8, y: A.stage.y + 8, w: A.stage.w - 16, h: A.stage.h - 16 }
    const sc = Math.min(box.w / FIG2.w, box.h / FIG2.h)
    const x0 = box.x + (box.w - FIG2.w * sc) / 2
    const y0 = box.y + (box.h - FIG2.h * sc) / 2
    canvasRef.current._t2map = { x0, y0, sc }
    const P = (dx, dy, dw, dh) => ({ x: x0 + dx * sc, y: y0 + dy * sc, w: dw * sc, h: dh * sc })

    ctx.save()
    ctx.translate(x0, y0); ctx.scale(sc, sc)
    rr(ctx, 0, 0, FIG2.w, FIG2.h, 16)
    const gbg = ctx.createLinearGradient(0, 0, 0, FIG2.h)
    gbg.addColorStop(0, '#FFFFFF'); gbg.addColorStop(1, '#F4F8FA')
    ctx.fillStyle = gbg; ctx.fill()
    ctx.strokeStyle = '#DCE7EB'; ctx.lineWidth = 1; ctx.stroke()

    drawT2Stand(ctx)
    drawFieldLines(ctx, t2.magX, T2.axisY, T2.magW, t2.pol, 0.8, { kn: 4, cxb: 110, cxs: 44, cyb: 46, cys: 20 })
    drawHangRing(ctx, t2.mat, t2.theta, t2.closed)
    drawBarMagnet(ctx, t2.magX, T2.axisY, T2.magW, T2.magH, t2.pol)

    setFont(ctx, 12.5, 'bold'); ctx.fillStyle = '#7A8790'; ctx.textAlign = 'center'; ctx.textBaseline = 'top'
    ctx.fillText('条形磁铁（可拖动）', t2.magX, T2.axisY + T2.magH / 2 + 14)
    {
      const pw = 96, ph = 22, px = t2.magX - pw / 2, py = T2.axisY - T2.magH / 2 - 34
      rr(ctx, px, py, pw, ph, 11)
      ctx.fillStyle = t2.dragging ? 'rgba(18,166,155,0.95)' : 'rgba(255,255,255,0.9)'
      ctx.fill(); ctx.strokeStyle = t2.dragging ? C.tealDark : '#D6E4E9'; ctx.lineWidth = 1; ctx.stroke()
      setFont(ctx, 12, 'bold'); ctx.fillStyle = t2.dragging ? '#fff' : C.sub
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText('⇄ 拖动', t2.magX, py + ph / 2 + 1)
    }
    {
      const lb = `${MATS[t2.mat].name} · ${t2.closed ? '闭合' : '开口'}`
      setFont(ctx, 12.5, 'bold')
      const tw = ctx.measureText(lb).width + 22
      const px = T2.ringX - tw / 2, py = 30
      rr(ctx, px, py, tw, 24, 12)
      ctx.fillStyle = '#FFF6E8'; ctx.fill()
      ctx.strokeStyle = '#EBD3AC'; ctx.lineWidth = 1; ctx.stroke()
      ctx.fillStyle = '#8A5A2B'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(lb, T2.ringX, py + 13)
    }

    drawT2Caption(ctx, t2)
    drawT2Readout(ctx, t2)
    drawT2QuadTable(ctx, t2)
    drawT2Bar(ctx, t2, P)
    ctx.restore()
  }

