/**
 * soundFx — 「声音的产生与传播」共用的轻量 Web Audio 音效（Tab1 实验演示 + Tab2 自己动手）
 *
 * 四个声道均为常驻节点 + 增益调制（setTargetAtTime 平滑过渡，不会咔哒）：
 * - setFork(level)    音叉 512 Hz 锡音（+ 弱三次谐波 1536 Hz）
 * - setBell(level)    电铃：620 Hz 方波 + 1240 Hz 三角波，22 Hz 方波 LFO 模拟小锤敲击
 * - setPump(on)       抽气机：76 Hz 锯齿波经 300 Hz 低通
 * - setSpeaker(level) 扬声器纸盆振动：440 Hz 正弦（+ 弱 880 Hz）
 *
 * 所有节点懒创建：只有 unlock() 被用户手势触发后才会创建 AudioContext；
 * 任何环境异常（无 AudioContext / 自动播放策略）都静默降级，不影响画面。
 */

export function createSoundFx() {
  let ctx = null
  let master = null
  let forkN = null
  let bellN = null
  let pumpN = null
  let speakerN = null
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
        master.connect(ctx.destination)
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

  function ensureFork() {
    const c = ensure()
    if (!c) return null
    try {
      if (!forkN) {
        const g = c.createGain()
        g.gain.value = 0
        g.connect(master)
        const o1 = c.createOscillator()
        o1.type = 'sine'
        o1.frequency.value = 512
        const o2 = c.createOscillator()
        o2.type = 'sine'
        o2.frequency.value = 1536
        const g2 = c.createGain()
        g2.gain.value = 0.16
        o1.connect(g)
        o2.connect(g2)
        g2.connect(g)
        o1.start()
        o2.start()
        forkN = { g }
      }
      return forkN
    } catch (_e) {
      return null
    }
  }

  function setFork(amp) {
    if (!ctx || closed) return
    if (amp <= 0.004) {
      if (forkN) {
        try { forkN.g.gain.setTargetAtTime(0, ctx.currentTime, 0.03) } catch (_e) { /* 忽略 */ }
      }
      return
    }
    const n = ensureFork()
    if (!n) return
    try { n.g.gain.setTargetAtTime(Math.max(0, Math.min(1, amp)) * 0.2, ctx.currentTime, 0.03) } catch (_e) { /* 忽略 */ }
  }

  function ensureBell() {
    const c = ensure()
    if (!c) return null
    try {
      if (!bellN) {
        const out = c.createGain()
        out.gain.value = 0
        out.connect(master)
        const shaper = c.createGain()
        shaper.gain.value = 0.5
        const lp = c.createBiquadFilter()
        lp.type = 'lowpass'
        lp.frequency.value = 2400
        const o1 = c.createOscillator()
        o1.type = 'square'
        o1.frequency.value = 620
        const o2 = c.createOscillator()
        o2.type = 'triangle'
        o2.frequency.value = 1240
        const g2 = c.createGain()
        g2.gain.value = 0.4
        o1.connect(shaper)
        o2.connect(g2)
        g2.connect(shaper)
        shaper.connect(lp)
        lp.connect(out)
        const lfo = c.createOscillator()
        lfo.type = 'square'
        lfo.frequency.value = 22
        const lg = c.createGain()
        lg.gain.value = 0.42
        lfo.connect(lg)
        lg.connect(shaper.gain)
        o1.start()
        o2.start()
        lfo.start()
        bellN = { out }
      }
      return bellN
    } catch (_e) {
      return null
    }
  }

  function setBell(level) {
    if (!ctx || closed) return
    if (level <= 0.004) {
      if (bellN) {
        try { bellN.out.gain.setTargetAtTime(0, ctx.currentTime, 0.05) } catch (_e) { /* 忽略 */ }
      }
      return
    }
    const n = ensureBell()
    if (!n) return
    try { n.out.gain.setTargetAtTime(Math.max(0, Math.min(1, level)) * 0.16, ctx.currentTime, 0.05) } catch (_e) { /* 忽略 */ }
  }

  function ensurePump() {
    const c = ensure()
    if (!c) return null
    try {
      if (!pumpN) {
        const out = c.createGain()
        out.gain.value = 0
        out.connect(master)
        const lp = c.createBiquadFilter()
        lp.type = 'lowpass'
        lp.frequency.value = 300
        const o1 = c.createOscillator()
        o1.type = 'sawtooth'
        o1.frequency.value = 76
        const o2 = c.createOscillator()
        o2.type = 'triangle'
        o2.frequency.value = 152
        const g2 = c.createGain()
        g2.gain.value = 0.35
        o1.connect(lp)
        o2.connect(g2)
        g2.connect(lp)
        lp.connect(out)
        o1.start()
        o2.start()
        pumpN = { out }
      }
      return pumpN
    } catch (_e) {
      return null
    }
  }

  function setPump(on) {
    if (!ctx || closed) return
    if (!on) {
      if (pumpN) {
        try { pumpN.out.gain.setTargetAtTime(0, ctx.currentTime, 0.06) } catch (_e) { /* 忽略 */ }
      }
      return
    }
    const n = ensurePump()
    if (!n) return
    try { n.out.gain.setTargetAtTime(0.11, ctx.currentTime, 0.06) } catch (_e) { /* 忽略 */ }
  }

  function ensureSpeaker() {
    const c = ensure()
    if (!c) return null
    try {
      if (!speakerN) {
        const g = c.createGain()
        g.gain.value = 0
        g.connect(master)
        const o1 = c.createOscillator()
        o1.type = 'sine'
        o1.frequency.value = 440
        const o2 = c.createOscillator()
        o2.type = 'triangle'
        o2.frequency.value = 880
        const g2 = c.createGain()
        g2.gain.value = 0.18
        o1.connect(g)
        o2.connect(g2)
        g2.connect(g)
        o1.start()
        o2.start()
        speakerN = { g }
      }
      return speakerN
    } catch (_e) {
      return null
    }
  }

  function setSpeaker(level) {
    if (!ctx || closed) return
    if (level <= 0.004) {
      if (speakerN) {
        try { speakerN.g.gain.setTargetAtTime(0, ctx.currentTime, 0.05) } catch (_e) { /* 忽略 */ }
      }
      return
    }
    const n = ensureSpeaker()
    if (!n) return
    try { n.g.gain.setTargetAtTime(Math.max(0, Math.min(1, level)) * 0.11, ctx.currentTime, 0.05) } catch (_e) { /* 忽略 */ }
  }

  function stopAll() {
    try { setFork(0) } catch (_e) { /* 忽略 */ }
    try { setBell(0) } catch (_e) { /* 忽略 */ }
    try { setPump(false) } catch (_e) { /* 忽略 */ }
    try { setSpeaker(0) } catch (_e) { /* 忽略 */ }
  }

  function close() {
    closed = true
    if (ctx) {
      try { ctx.close() } catch (_e) { /* 忽略 */ }
    }
    ctx = null
    forkN = null
    bellN = null
    pumpN = null
    speakerN = null
  }

  return { unlock, setFork, setBell, setPump, setSpeaker, stopAll, close }
}