/**
 * pitchTone.js — 「音调与频率」音效发生器（WebAudio，懒惰创建）
 *
 * API：
 *   unlock()                                    —— 在用户手势里调用，创建/恢复 AudioContext
 *   tone(freq, level, { dur, delay, type })     —— 演示用纯音（正弦 + 少量三角波加一点泛音），听音调高低
 *   pluck(freq, level)                          —— 拨动钢尺：锯齿波/三角波泛音 + 低通 + 拨动瞬态噪声 + 指数衰减
 *   tick(level)                                 —— 界面轻提示音（超声/次声不发声时的光标提示）
 *   stop()                                      —— 立即停止所有正在发声的节点
 *   close()                                     —— 释放 AudioContext
 *
 * 说明：所有输出频率均为真实频率（不做慢放）；钢尺低音（如 29 Hz）基频接近听阈，
 * 靠锯齿波丰富的泛音（2f、3f…）才能听到，与真实钢尺“低沉带金属嗡声”听感一致。
 */

export function createPitchTone() {
  let ctx = null
  let master = null
  let muted = false
  const live = new Set()

  function ensure() {
    if (muted) return null
    if (!ctx) {
      const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext)
      if (!AC) return null
      ctx = new AC()
      master = ctx.createGain()
      master.gain.value = 0.85
      const comp = ctx.createDynamicsCompressor()
      master.connect(comp)
      comp.connect(ctx.destination)
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {})
    return ctx
  }

  function track(...srcs) {
    for (const s of srcs) {
      live.add(s)
      s.onended = () => live.delete(s)
    }
  }

  function unlock() {
    ensure()
  }

  /** 演示纯音：正弦为主 + 少量三角波（让手机小喇叭也听得到），平滑起落防“咔哒” */
  function tone(freq = 440, level = 0.5, { dur = 0.8, delay = 0, type = 'sine' } = {}) {
    const c = ensure()
    if (!c) return
    const f = Math.max(20, Math.min(16000, freq))
    const t0 = c.currentTime + Math.max(0, delay)
    const lv = Math.max(0, Math.min(1, level)) * 0.34

    const g = c.createGain()
    g.gain.setValueAtTime(0.0001, t0)
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, lv), t0 + 0.025)
    g.gain.setValueAtTime(Math.max(0.0002, lv * 0.9), t0 + Math.max(0.03, dur - 0.09))
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
    g.connect(master)

    const o1 = c.createOscillator()
    o1.type = type
    o1.frequency.setValueAtTime(f, t0)
    const g1 = c.createGain()
    g1.gain.value = 1
    o1.connect(g1)
    g1.connect(g)

    const o2 = c.createOscillator()
    o2.type = 'triangle'
    o2.frequency.setValueAtTime(f, t0)
    const g2 = c.createGain()
    g2.gain.value = 0.28
    o2.connect(g2)
    g2.connect(g)

    for (const o of [o1, o2]) {
      o.start(t0)
      o.stop(t0 + dur + 0.04)
    }
    track(o1, o2)
  }

  /** 拨动钢尺：泛音丰富的金属振动声，起音带“嗒”的拨动瞬态，随后指数衰减 */
  function pluck(freq = 100, level = 0.75) {
    const c = ensure()
    if (!c) return
    const f = Math.max(25, Math.min(6000, freq))
    const t0 = c.currentTime
    const dur = 1.05
    const lv = Math.max(0, Math.min(1, level)) * 0.55

    const g = c.createGain()
    g.gain.setValueAtTime(0.0001, t0)
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, lv), t0 + 0.008)
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, lv * 0.42), t0 + 0.22)
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
    g.connect(master)

    const lp = c.createBiquadFilter()
    lp.type = 'lowpass'
    lp.Q.value = 0.9
    lp.frequency.setValueAtTime(Math.min(9000, f * 14 + 600), t0)
    lp.frequency.exponentialRampToValueAtTime(Math.max(260, f * 2.4), t0 + dur)
    lp.connect(g)

    const o1 = c.createOscillator()
    o1.type = 'sawtooth'
    o1.frequency.setValueAtTime(f, t0)
    const g1 = c.createGain()
    g1.gain.value = 0.8
    o1.connect(g1)
    g1.connect(lp)

    const o2 = c.createOscillator()
    o2.type = 'triangle'
    o2.frequency.setValueAtTime(f, t0)
    o2.detune.setValueAtTime(4, t0)
    const g2 = c.createGain()
    g2.gain.value = 0.65
    o2.connect(g2)
    g2.connect(lp)

    /* 拨动瞬态：极短的带通噪声“嗒” */
    let noise = null
    try {
      const len = Math.floor(c.sampleRate * 0.03)
      const buf = c.createBuffer(1, len, c.sampleRate)
      const data = buf.getChannelData(0)
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len)
      noise = c.createBufferSource()
      noise.buffer = buf
      const bp = c.createBiquadFilter()
      bp.type = 'bandpass'
      bp.frequency.value = Math.min(5200, Math.max(1200, f * 4))
      bp.Q.value = 1.1
      const gn = c.createGain()
      gn.gain.setValueAtTime(lv * 0.5, t0)
      gn.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.03)
      noise.connect(bp)
      bp.connect(gn)
      gn.connect(master)
    } catch {
      noise = null
    }

    for (const o of [o1, o2]) {
      o.start(t0)
      o.stop(t0 + dur + 0.04)
    }
    if (noise) {
      noise.start(t0)
      noise.stop(t0 + 0.04)
      track(noise)
    }
    track(o1, o2)
  }

  /** 轻提示音（无音高的短促“嗒”） */
  function tick(level = 0.4, { delay = 0 } = {}) {
    const c = ensure()
    if (!c) return
    const t0 = c.currentTime + Math.max(0, delay)
    const o = c.createOscillator()
    o.type = 'sine'
    o.frequency.setValueAtTime(1320, t0)
    o.frequency.exponentialRampToValueAtTime(880, t0 + 0.05)
    const g = c.createGain()
    const lv = Math.max(0, Math.min(1, level)) * 0.25
    g.gain.setValueAtTime(0.0001, t0)
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, lv), t0 + 0.006)
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.07)
    o.connect(g)
    g.connect(master)
    o.start(t0)
    o.stop(t0 + 0.1)
    track(o)
  }

  function stop() {
    for (const src of live) {
      try { src.stop() } catch { /* 已结束 */ }
    }
    live.clear()
  }

  function close() {
    stop()
    if (ctx) {
      try { ctx.close() } catch { /* ignore */ }
      ctx = null
      master = null
    }
  }

  return { unlock, tone, pluck, tick, stop, close }
}