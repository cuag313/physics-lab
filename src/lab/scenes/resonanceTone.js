/**
 * resonanceTone.js — 「共振实验」音效发生器（WebAudio，懒惰创建）
 *
 * API：
 *   unlock()                           —— 用户手势里调用，创建/恢复 AudioContext
 *   tone(freq, level, { dur, delay, type }) —— 短纯音（演示提示）
 *   fork(freq, { delay, level })       —— 音叉“叮”（基频 + 2.76f、5.4f 泛音，指数衰减；用于“声音的共鸣”音效）
 *   motorSet(rateHz, level)            —— 电动机嗡鸣（连续）：LFO 频率 = 电机转速（Hz，随驱动力频率变化），
 *                                          音量随振子振幅变化（共振时最响），level = 0 即静音
 *   tick(level)                        —— 轻提示音
 *   stop()                             —— 停掉所有一次性声音与电机嗡鸣
 *   close()                            —— 释放 AudioContext
 *
 * 说明：电机嗡鸣是课堂音效（真实电机声的基频并不等于转速），音量仅作示意，不代表真实声压级。
 * 频率参数为真实数值，不做慢放或变调。
 */

export function createResonanceTone() {
  let ctx = null
  let master = null
  let mot = null // { gain, lfo, osc: [...] }
  const live = new Set()

  function ensure() {
    if (!ctx) {
      const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext)
      if (!AC) return null
      ctx = new AC()
      master = ctx.createGain()
      master.gain.value = 0.9
      master.connect(ctx.destination)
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

  function tone(freq = 440, level = 0.5, { dur = 0.8, delay = 0, type = 'sine' } = {}) {
    const c = ensure()
    if (!c) return
    const f = Math.max(30, Math.min(12000, freq))
    const t0 = c.currentTime + Math.max(0, delay)
    const d = Math.max(0.08, dur)
    const lv = Math.max(0.001, Math.min(1, level)) * 0.38
    const g = c.createGain()
    g.gain.setValueAtTime(0.0001, t0)
    g.gain.exponentialRampToValueAtTime(lv, t0 + 0.025)
    g.gain.setValueAtTime(lv, t0 + Math.max(0.03, d - 0.1))
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + d)
    g.connect(master)
    const o = c.createOscillator()
    o.type = type
    o.frequency.setValueAtTime(f, t0)
    o.connect(g)
    o.start(t0)
    o.stop(t0 + d + 0.04)
    track(o)
  }

  function fork(freq = 440, { delay = 0, level = 0.8 } = {}) {
    const c = ensure()
    if (!c) return
    const t0 = c.currentTime + Math.max(0, delay)
    const dur = 1.5
    const lv = Math.max(0.01, Math.min(1, level)) * 0.5
    const g = c.createGain()
    g.gain.setValueAtTime(0.0001, t0)
    g.gain.exponentialRampToValueAtTime(lv, t0 + 0.006)
    g.gain.exponentialRampToValueAtTime(Math.max(0.0003, lv * 0.5), t0 + 0.3)
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
    g.connect(master)
    const parts = [[1, 1], [2.756, 0.32], [5.404, 0.14]]
    const oscs = []
    for (const [ratio, w] of parts) {
      const o = c.createOscillator()
      o.type = 'sine'
      o.frequency.setValueAtTime(Math.min(12000, freq * ratio), t0)
      const gp = c.createGain()
      gp.gain.value = w
      o.connect(gp)
      gp.connect(g)
      o.start(t0)
      o.stop(t0 + dur + 0.05)
      oscs.push(o)
    }
    track(...oscs)
  }

  function ensureMotor(c) {
    if (mot) return mot
    /* 嗡鸣：低频锯齿 + 低八度正弦 → 低通 → LFO 幅度调制（LFO 频率 = 转速）→ 总增益 */
    const g = c.createGain()
    g.gain.value = 0.0001
    g.connect(master)

    const lp = c.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 340
    lp.Q.value = 0.7
    lp.connect(g)

    const trem = c.createGain()
    trem.gain.value = 0.62
    trem.connect(lp)

    const lfo = c.createOscillator()
    lfo.type = 'sine'
    lfo.frequency.value = 2
    const lfoGain = c.createGain()
    lfoGain.gain.value = 0.36
    lfo.connect(lfoGain)
    lfoGain.connect(trem.gain)

    const o1 = c.createOscillator()
    o1.type = 'sawtooth'
    o1.frequency.value = 92
    const g1 = c.createGain()
    g1.gain.value = 0.55
    o1.connect(g1)
    g1.connect(trem)

    const o2 = c.createOscillator()
    o2.type = 'triangle'
    o2.frequency.value = 46
    const g2 = c.createGain()
    g2.gain.value = 0.8
    o2.connect(g2)
    g2.connect(trem)

    lfo.start()
    o1.start()
    o2.start()
    mot = { gain: g, lfo, osc: [lfo, o1, o2] }
    return mot
  }

  /** 电机嗡鸣：rateHz = 驱动频率（Hz），level = 0~1（0 静音） */
  function motorSet(rateHz, level) {
    const c = ensure()
    if (!c) return
    const m = ensureMotor(c)
    const now = c.currentTime
    const lv = Math.max(0, Math.min(1, level))
    m.lfo.frequency.setTargetAtTime(Math.max(0.3, Math.min(8, rateHz || 1)), now, 0.05)
    m.gain.gain.setTargetAtTime(Math.max(0.0001, lv * 0.17), now, 0.05)
  }

  function tick(level = 0.4) {
    const c = ensure()
    if (!c) return
    const t0 = c.currentTime
    const o = c.createOscillator()
    o.type = 'sine'
    o.frequency.setValueAtTime(1320, t0)
    o.frequency.exponentialRampToValueAtTime(880, t0 + 0.05)
    const g = c.createGain()
    const lv = Math.max(0, Math.min(1, level)) * 0.24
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
    if (mot && ctx) {
      mot.gain.gain.cancelScheduledValues(ctx.currentTime)
      mot.gain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.03)
    }
  }

  function close() {
    stop()
    if (mot) {
      for (const o of mot.osc) {
        try { o.stop() } catch { /* ignore */ }
      }
      mot = null
    }
    if (ctx) {
      try { ctx.close() } catch { /* ignore */ }
      ctx = null
      master = null
    }
  }

  return { unlock, tone, fork, motorSet, tick, stop, close }
}