/**
 * noiseTone — 「噪声的防治」共用的 Web Audio 音源（Tab1 实验演示 + Tab2 自己动手）
 *
 * 两个声道：
 *   噪声声道：固定种子白噪声循环缓冲 → 低通滤波（cutoff 可调，戴耳罩时变闷）→ 增益
 *   乐声道：  振荡器（默认正弦；广场音响用三角波）→ 增益
 * 全部节点懒创建，只有 unlock()（用户手势内）之后才创建 AudioContext；异常静默降级。
 */

export function createNoiseTone() {
  let ctx = null
  let master = null
  let noiseGain = null
  let lp = null
  let osc = null
  let oscGain = null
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
        /* 限幅：白噪声叠加方波/锯齿谐波时避免刺耳 */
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

  function ensureNoise() {
    const c = ensure()
    if (!c) return null
    try {
      if (!noiseGain) {
        const len = Math.floor(c.sampleRate * 2)
        const buf = c.createBuffer(1, len, c.sampleRate)
        const data = buf.getChannelData(0)
        /* 固定种子 LCG 伪随机白噪声：各频率能量均匀，听感为“沙沙”的噪声 */
        let seed = 0x2F6E2B1
        for (let i = 0; i < len; i++) {
          seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
          data[i] = (seed / 4294967296) * 2 - 1
        }
        const src = c.createBufferSource()
        src.buffer = buf
        src.loop = true
        lp = c.createBiquadFilter()
        lp.type = 'lowpass'
        lp.frequency.value = 6000
        lp.Q.value = 0.7
        noiseGain = c.createGain()
        noiseGain.gain.value = 0
        src.connect(lp)
        lp.connect(noiseGain)
        noiseGain.connect(master)
        src.start()
      }
      return { noiseGain, lp }
    } catch (_e) {
      return null
    }
  }

  function ensureOsc() {
    const c = ensure()
    if (!c) return null
    try {
      if (!osc) {
        osc = c.createOscillator()
        osc.type = 'sine'
        osc.frequency.value = 440
        oscGain = c.createGain()
        oscGain.gain.value = 0
        osc.connect(oscGain)
        oscGain.connect(master)
        osc.start()
      }
      return { osc, oscGain }
    } catch (_e) {
      return null
    }
  }

  /** 噪声声道：level 0..1，cutoff 低通截止频率 Hz（越小越闷） */
  function setNoise(level, cutoff = 6000) {
    if (!ctx || closed) return
    const lv = Math.max(0, Math.min(1, level))
    if (lv <= 0.004) {
      if (noiseGain) {
        try { noiseGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05) } catch (_e) { /* 忽略 */ }
      }
      return
    }
    const n = ensureNoise()
    if (!n) return
    try {
      const t = ctx.currentTime
      n.noiseGain.gain.setTargetAtTime(lv * 0.34, t, 0.04)
      n.lp.frequency.setTargetAtTime(Math.max(120, cutoff), t, 0.06)
    } catch (_e) { /* 忽略 */ }
  }

  /** 乐声道：type 波形、freq Hz、level 0..1 */
  function setTone(type, freq, level) {
    if (!ctx || closed) return
    const lv = Math.max(0, Math.min(1, level))
    if (lv <= 0.004) {
      if (oscGain) {
        try { oscGain.gain.setTargetAtTime(0, ctx.currentTime, 0.045) } catch (_e) { /* 忽略 */ }
      }
      return
    }
    const n = ensureOsc()
    if (!n) return
    try {
      const t = ctx.currentTime
      if (n.osc.type !== type) n.osc.type = type
      n.osc.frequency.setTargetAtTime(freq, t, 0.015)
      const trim = type === 'triangle' ? 0.16 : 0.2
      n.oscGain.gain.setTargetAtTime(lv * trim, t, 0.03)
    } catch (_e) { /* 忽略 */ }
  }

  function stop() {
    try { setNoise(0) } catch (_e) { /* 忽略 */ }
    try { setTone('sine', 440, 0) } catch (_e) { /* 忽略 */ }
  }

  function close() {
    closed = true
    if (ctx) {
      try { ctx.close() } catch (_e) { /* 忽略 */ }
    }
    ctx = null
    noiseGain = null
    lp = null
    osc = null
    oscGain = null
  }

  return { unlock, setNoise, setTone, stop, close }
}