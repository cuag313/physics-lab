/**
 * waveTone — 「声波可视化与发声」共用的 Web Audio 波形发生器（Tab1 实验演示 + Tab2 自己动手）
 *
 * 主声道：oscillator(type ∈ sine/square/triangle/sawtooth) + 增益 → 总线
 * 第二声道：正弦（用于拍频 f₂ = f₁ + Δf）
 * 全部节点懒创建，只有 unlock()（用户手势内）之后才会有 AudioContext；异常静默降级。
 */

export function createWaveTone() {
  let ctx = null
  let master = null
  let osc1 = null
  let g1 = null
  let osc2 = null
  let g2 = null
  let closed = false

  function ensure() {
    if (closed) return null
    try {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext
        if (!AC) return null
        ctx = new AC()
        master = ctx.createGain()
        master.gain.value = 0.9
        /* 限制最大输出，方波/锯齿波谐波多，避免刺耳 */
        const limiter = ctx.createDynamicsCompressor()
        limiter.threshold.value = -10
        limiter.knee.value = 6
        limiter.ratio.value = 8
        limiter.attack.value = 0.003
        limiter.release.value = 0.08
        master.connect(limiter)
        limiter.connect(ctx.destination)
      }
      if (ctx.state === 'suspended') ctx.resume().catch(() => { /* 忽略 */ })
      return ctx
    } catch (_e) {
      return null
    }
  }

  function unlock() {
    ensure()
  }

  function ensureNodes() {
    const c = ensure()
    if (!c) return null
    try {
      if (!osc1) {
        osc1 = c.createOscillator()
        osc1.type = 'sine'
        osc1.frequency.value = 440
        g1 = c.createGain()
        g1.gain.value = 0
        osc1.connect(g1)
        g1.connect(master)
        osc1.start()
      }
      if (!osc2) {
        osc2 = c.createOscillator()
        osc2.type = 'sine'
        osc2.frequency.value = 444
        g2 = c.createGain()
        g2.gain.value = 0
        osc2.connect(g2)
        g2.connect(master)
        osc2.start()
      }
    } catch (_e) {
      return null
    }
    return { osc1, g1, osc2, g2 }
  }

  /** 主声道：type 波形、freq 频率 Hz、level 0..1（0 → 静音） */
  function setMain(type, freq, level) {
    if (!ctx || closed) return
    if (level <= 0.004) {
      if (g1) {
        try { g1.gain.setTargetAtTime(0, ctx.currentTime, 0.035) } catch (_e) { /* 忽略 */ }
      }
      return
    }
    const n = ensureNodes()
    if (!n) return
    try {
      const t = ctx.currentTime
      if (n.osc1.type !== type) n.osc1.type = type
      n.osc1.frequency.setTargetAtTime(freq, t, 0.012)
      /* 方波/锯齿波能量更大，适当降低增益避免过响 */
      const trim = type === 'square' || type === 'sawtooth' ? 0.11 : 0.2
      n.g1.gain.setTargetAtTime(Math.max(0, Math.min(1, level)) * trim, t, 0.025)
    } catch (_e) { /* 忽略 */ }
  }

  /** 第二声道（拍频）：正弦 freq Hz、level 0..1 */
  function setSecond(freq, level) {
    if (!ctx || closed) return
    if (level <= 0.004) {
      if (g2) {
        try { g2.gain.setTargetAtTime(0, ctx.currentTime, 0.035) } catch (_e) { /* 忽略 */ }
      }
      return
    }
    const n = ensureNodes()
    if (!n) return
    try {
      const t = ctx.currentTime
      n.osc2.frequency.setTargetAtTime(freq, t, 0.012)
      n.g2.gain.setTargetAtTime(Math.max(0, Math.min(1, level)) * 0.2, t, 0.025)
    } catch (_e) { /* 忽略 */ }
  }

  function stop() {
    try { setMain('sine', 440, 0) } catch (_e) { /* 忽略 */ }
    try { setSecond(440, 0) } catch (_e) { /* 忽略 */ }
  }

  function close() {
    closed = true
    if (ctx) {
      try { ctx.close() } catch (_e) { /* 忽略 */ }
    }
    ctx = null
    osc1 = null
    g1 = null
    osc2 = null
    g2 = null
  }

  return { unlock, setMain, setSecond, stop, close }
}