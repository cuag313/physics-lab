      // v = v₀ + v_y 三角
      arrow(ctx, ex, ey, ex + len, ey, C.blue, 1.8, 8)
      arrow(ctx, ex + len, ey, ex + len, ey + dir * vyLen, C.blue, 1.8, 8)
      arrow(ctx, ex, ey, ex + len, ey + dir * vyLen, C.red, 2.6, 9)
      drawVectorLabel(ctx, ex + len * 0.46, ey - dir * 15, 'v₀', C.blue, 11)
      drawVectorLabel(ctx, ex + len + 15, ey + dir * vyLen * 0.5, 'v_y', C.blue, 11)
      drawVectorLabel(ctx, ex + len * 0.55, ey + dir * vyLen * 0.55 + dir * 17, 'v', C.red, 12)

      // θ 角弧
      const th = Math.atan(slope)
      ctx.save()
      ctx.strokeStyle = C.red; ctx.lineWidth = 1.6
      ctx.beginPath()
      if (dir > 0) ctx.arc(ex, ey, 34, 0, th, false)
      else ctx.arc(ex, ey, 34, 0, -th, true)
      ctx.stroke()
      ctx.restore()
      drawVectorLabel(ctx, ex + 41, ey + dir * 9, 'θ', C.red, 11.5)

      // y 偏移（出板处竖直双箭头）
      const yx = ex - 16
      ctx.save()
      ctx.setLineDash([5, 5]); ctx.strokeStyle = 'rgba(198,40,40,0.5)'; ctx.lineWidth = 1.2
      ctx.beginPath(); ctx.moveTo(yx, cy); ctx.lineTo(yx + 10, cy); ctx.stroke()
      ctx.restore()
      const red = 'rgba(198,40,40,0.9)'
      ctx.strokeStyle = red; ctx.lineWidth = 1.4
      ctx.beginPath(); ctx.moveTo(yx, cy + dir * 20); ctx.lineTo(yx, ey - dir * 20); ctx.stroke()
      arrow(ctx, yx, cy + dir * 9, yx, cy, red, 1.4, 6)
      arrow(ctx, yx, ey - dir * 9, yx, ey, red, 1.4, 6)
      drawVectorLabel(ctx, yx - 14, (cy + ey) / 2, 'y', red, 12)

      // 出板口径
      setFont(ctx, 11.6, 'bold'); ctx.fillStyle = C.tealDark
      ctx.textAlign = 'left'; ctx.textBaseline = 'top'
      const tx0 = ex + len + 26
      ctx.fillText('③ 出板：tanθ = v_y/v₀', tx0, ey - 66)
      setFont(ctx, 10.2); ctx.fillStyle = C.sub
      ctx.fillText(`y = ${ph.y1mm.toFixed(2)} mm`, tx0, ey - 44)
      ctx.fillText(`tanθ = ${ph.tanT.toFixed(3)}`, tx0, ey - 26)
      ctx.fillText(`θ ≈ ${(ph.theta * 180 / Math.PI).toFixed(1)}°`, tx0, ey - 8)
      ctx.fillText('出板后无场：沿 v 匀速', tx0, ey + 10)
