import { useEffect, useRef, useState } from 'react'
import SceneShell from '../ui/SceneShell'
import { useCompactUI } from '../utils/compactUI'
import NbSoundPipeLab from './NbSoundPipeLab'
import { chip } from './brownianRig'
import { createPipeTone } from './pipeTone'
import { shapeAt, nodePositions, antinodePositions } from './soundPipeModel'

/**
 * SoundPipeScene — 「管内驻波」（高中提高 · 机械波 / 声波驻波）
 *
 * Tab1 实验演示（墨线手绘，620×380，四步，带同步音效），声速统一取 v = 340 m/s（约 15 ℃ 空气）：
 *   ① 驻波的形成（闭管）：入射声波（→）+ 反射声波（←）叠加 → 开口端波腹、封闭端波节，
 *      相邻波节与波腹间距 = λ/4（相邻两波节间距 = λ/2）
 *   ② 闭管（左端开口、右端封闭）：L = 0.85 m → f₁ = v/(4L) = 100 Hz；f = 100 / 300 / 500 Hz
 *      依次为第 1 / 3 / 5 次谐波（只含奇次谐波），管内分别 1 / 2 / 3 个波腹
 *   ③ 开管（两端开口）：同管长 L = 0.85 m → f₁ = v/(2L) = 200 Hz；f = 200 / 400 / 600 / 800 Hz
 *      为第 1 / 2 / 3 / 4 次谐波（含全部谐波，奇次 + 偶次）——同长时开管 f₁ 是闭管的 2 倍
 *   ④ 共鸣管测声速：固定 f = 500 Hz（λ = v/f = 0.68 m），改变封闭端位置使空气柱长
 *      L = 0.17 / 0.51 / 0.85 m（= n·λ/4，n = 1, 3, 5）时共鸣、声音最强；
 *      相邻共鸣管长差 ΔL = 0.34 m = λ/2 → λ = 2ΔL = 0.68 m → v = f·λ = 340 m/s
 *
 * Tab2 自己动手：NbSoundPipeLab（共鸣管写实实验台，1 cm = 4 px）。
 * 物理口径统一在 soundPipeModel.js；音效统一在 pipeTone.js。
 */

const DESIGN_W = 620
const DESIGN_H = 380
const FONT = '"Microsoft YaHei", sans-serif'
const MONO = '"Consolas","Courier New",monospace'
const INK = '#2F2A26'

const C_BLUE = '#1565C0'
const C_ORANGE = '#E65100'
const C_RED = '#C62828'
const C_GREEN = '#2E7D32'
const C_TEAL = '#00838F'
const C_PURPLE = '#6A1B9A'

const V_S = 340 // m/s（约 15 ℃ 空气）
const L0 = 0.85 // m（步骤②③ 同一根 0.85 m 共鸣管）
const F1_CLOSED = V_S / (4 * L0) // 100 Hz
const F1_OPEN = V_S / (2 * L0) // 200 Hz
const S3_F = 500 // Hz（步骤④ 声源频率，λ = v/f = 0.68 m）

const DUR = [6.2, 7.5, 7.8, 7.4]

const STEPS = [
  { short: '① 驻波的形成', name: '① 驻波的形成：入射声波与反射声波叠加，开口端波腹、封闭端波节，相邻波节与波腹间距 λ/4' },
  { short: '② 闭管', name: '② 闭管（一端封闭）：L = n·λ/4，只含奇次谐波 n = 1, 3, 5…' },
  { short: '③ 开管', name: '③ 开管（两端开口）：L = n·λ/2，含全部谐波 n = 1, 2, 3…' },
  { short: '④ 共鸣管测声速', name: '④ 共鸣管测声速：固定 f，相邻共鸣管长差 ΔL = λ/2，v = f·λ' },
]

const STEP_GUIDE = {
  0: [
    '声源在管内持续发出声波：入射声波向右传播，遇到封闭端（或管口）反射回来，形成振幅、频率相同、传播方向相反的反射声波。',
    '两列声波叠加：在波节处两列波振动方向始终相反、互相抵消，空气位移始终为 0；在波腹处振动方向始终相同、振幅最大。',
    '以闭管（左端开口、右端封闭）为例：开口端空气自由往返 → 波腹；封闭端空气被挡住不能振动 → 波节。叠加后波形原地振动、不向前传播，这就是驻波。',
    '从开口端（波腹）到相邻波节的距离是 λ/4；相邻两个波节（或相邻两个波腹）的距离是 λ/2。',
    '结论：驻波是入射声波与反射声波叠加形成的；开口端是波腹、封闭端是波节，相邻波节与波腹间距为 λ/4。',
  ],
  1: [
    '取一根长 L = 0.85 m 的闭管：左端开口、右端封闭（插软塞），空气中的声速 v 取 340 m/s。',
    '闭管要求封闭端为波节、开口端为波腹：管长 L 只能是 λ/4 的奇数倍——L = n·λ/4（n = 1, 3, 5…），所以 λ = 4L/n。',
    '基频（第 1 次谐波）f₁ = v/(4L) = 340/(4×0.85) = 100 Hz：管内 1 个波腹、1 个波节（封闭端），λ = 4L = 3.40 m。',
    '提高频率：f = 300 Hz 时是第 3 次谐波（λ = 4L/3 = 1.13 m），管内 2 个波腹、2 个波节；f = 500 Hz 时是第 5 次谐波（λ = 4L/5 = 0.68 m），3 个波腹、3 个波节。',
    '结论：闭管只能激发奇次谐波 f_n = n·v/(4L)（n = 1, 3, 5…），不存在 200 Hz、400 Hz 这样的偶次谐波。',
  ],
  2: [
    '把同一根 0.85 m 长的管两端都打开（开管），右端的软塞拔掉。',
    '开管两端都是波腹，要求 L = n·λ/2（n = 1, 2, 3…），所以 λ = 2L/n；基频 f₁ = v/(2L) = 340/(2×0.85) = 200 Hz。',
    'f = 200 Hz（第 1 次谐波，λ = 2L = 1.70 m）：管内 2 个波腹（两端）、1 个波节；f = 400 Hz（第 2 次谐波，λ = L = 0.85 m）：3 个波腹、2 个波节。',
    'f = 600 Hz（第 3 次谐波，λ = 2L/3 = 0.567 m）：4 个波腹、3 个波节；f = 800 Hz（第 4 次谐波，λ = 2L/4 = 0.425 m）：5 个波腹、4 个波节。',
    '结论：开管含全部谐波（奇次、偶次都有）f_n = n·v/(2L)（n = 1, 2, 3…）；同样是 0.85 m，开管基频 200 Hz 是闭管基频 100 Hz 的 2 倍。',
  ],
  3: [
    '共鸣管实验：左端开口处放声源（音叉/扬声器）发出 f = 500 Hz 的声波，右端用可移动活塞封闭空气柱；由 λ = v/f 得波长约为 340/500 = 0.68 m。',
    '调节空气柱长度 L，当 L 等于 λ/4 的奇数倍（L = n·λ/4，n = 1, 3, 5…）时管内形成稳定驻波，空气柱振动最强、听到的声音最响——这就是共鸣。',
    '第一次共鸣：L₁ = λ/4 = 0.17 m（n = 1）；第二次共鸣：L₂ = 3λ/4 = 0.51 m（n = 3）；第三次共鸣：L₃ = 5λ/4 = 0.85 m（n = 5）。',
    '相邻两次共鸣的管长差：ΔL = L₂ − L₁ = L₃ − L₂ = 0.34 m，而 ΔL = λ/2 → λ = 2ΔL = 0.68 m。',
    '结论：v = f·λ = 500 × 0.68 = 340 m/s，与 15 ℃ 空气中的声速一致；用相邻共鸣的管长差求波长，可以不用知道共振级次 n，减小系统误差。',
  ],
}

const STEP_NOTES = {
  0: [
    '理想化模型：忽略“管口修正”，认为开口端就是波腹、封闭端就是波节；实际开口端波腹的位置在管口外侧约 0.6 倍管半径处。',
    '管内声波是纵波（空气沿管方向振动），图中用横向位移曲线示意振幅分布，并不是空气真的上下跑。',
    '驻波不是空气“不动”：每个位置的空气都在平衡位置附近振动，只是波节不动、波腹振幅最大（为单列波的 2 倍），波形不向前传播。',
    '相邻波节间距 = 相邻波腹间距 = λ/2；相邻波节与波腹间距 = λ/4。画面按慢动 0.55 Hz 播放。',
  ],
  1: [
    '闭管：封闭端必为波节、开口端必为波腹，所以管长必须是四分之一波长的奇数倍：L = (2k−1)·λ/4，记为 L = n·λ/4（n = 1,3,5…）。',
    '本演示 L = 0.85 m、v = 340 m/s → f₁ = v/(4L) = 100 Hz；f₃ = 300 Hz；f₅ = 500 Hz（f_n = n·f₁，n 为奇次）。',
    'n = 3 时 λ = 4L/3 = 1.133 m，管内 2 个波腹、2 个波节；n = 5 时 λ = 4L/5 = 0.68 m，3 个波腹、3 个波节（波腹、波节数都含端面）。',
    '音效为对应频率 100 / 300 / 500 Hz 的近似管音（含少量 2 次泛音），频率是真实数值；画面驻波按慢动 1.6 Hz 播放。',
  ],
  2: [
    '开管：两端都开口，都是波腹，所以管长是半波长的整数倍：L = n·λ/2（n = 1,2,3…），λ = 2L/n。',
    '本演示同长 L = 0.85 m → f₁ = v/(2L) = 200 Hz，f₂ = 400 Hz，f₃ = 600 Hz，f₄ = 800 Hz：奇次、偶次谐波都存在。',
    'n 次谐波：波腹数 = n + 1（含两端），波节数 = n；如 n = 4 时 5 个波腹、4 个波节。',
    '同管长对比：闭管 f₁ = 100 Hz，开管 f₁ = 200 Hz，开管基频是闭管的 2 倍；开管波腹间距 λ/2 = L/n，闭管开口端到第一个波节 λ/4 = L/n。',
  ],
  3: [
    '共鸣管测声速需要固定声源频率 f（本演示 f = 500 Hz）；实际实验可用音叉或信号发生器驱动小扬声器，f 由频率计读出。',
    '理想模型忽略管口修正：L = n·λ/4（n = 1,3,5…），λ = 4L/n；如第一次共鸣 λ/4 = 0.17 m → λ = 0.68 m → v = 500×0.68 = 340 m/s。',
    '更精确的做法：测相邻两次共鸣的管长差 ΔL = L₂ − L₁ = λ/2，λ = 2ΔL，可消除管口修正等系统误差。',
    '画面按慢动 1.6 Hz 播放；500 Hz 音效为近似管音，只在共鸣时音量最大（音量随振幅变化，仅作示意）。',
  ],
}

const CONCLUSION = {
  0: '声波在管内传播，遇到封闭端（或管口）反射，入射声波与反射声波叠加形成驻波：波节处空气位移始终为 0，波腹处振幅最大；闭管中开口端是波腹、封闭端是波节，相邻波节与波腹间距为 λ/4，相邻两波节（或两波腹）间距为 λ/2。',
  1: '闭管（一端开口一端封闭）：两端分别要求波腹与波节，L = n·λ/4（n = 1, 3, 5…），λ_n = 4L/n，f_n = n·v/(4L) = n·f₁，只含奇次谐波。L = 0.85 m 时 f₁ = 100 Hz，依次出现 100 Hz（第 1 次，1 波腹 1 波节）、300 Hz（第 3 次，2 波腹 2 波节）、500 Hz（第 5 次，3 波腹 3 波节）。',
  2: '开管（两端开口）：两端都是波腹，L = n·λ/2（n = 1, 2, 3…），λ_n = 2L/n，f_n = n·v/(2L) = n·f₁，含全部谐波（奇次 + 偶次）。同长 0.85 m 的开管 f₁ = 200 Hz，是闭管 f₁ = 100 Hz 的 2 倍；n 次谐波管内 n+1 个波腹、n 个波节。',
  3: '共鸣管实验：固定 f = 500 Hz，空气柱长 L = λ/4、3λ/4、5λ/4 即 0.17 / 0.51 / 0.85 m 时依次共鸣、声音最强。相邻两次共鸣管长差 ΔL = 0.34 m = λ/2 → λ = 2ΔL = 0.68 m → v = f·λ = 500×0.68 = 340 m/s；用差值法求波长还能消除管口修正带来的系统误差。',
}

const LESSON = {
  purpose: '声波在管内为什么也能形成驻波？开管与闭管形成驻波的条件有什么不同？为什么闭管只能发出奇次谐波？怎样用共鸣管测出空气中的声速？',
  principle: '声速 v = 340 m/s（约 15 ℃ 空气，本演示统一取值）。声波在管端反射，入射声波与反射声波叠加成驻波：波节处空气位移始终为 0，波腹处振幅最大。理想化模型（忽略管口修正）：开口端为波腹、封闭端为波节。开管（两端开口）L = n·λ/2（n = 1,2,3…），λ_n = 2L/n，f_n = n·v/(2L) = n·f₁，f₁ = v/(2L)，含全部谐波；闭管（一端开口一端封闭）L = n·λ/4（n = 1,3,5…），λ_n = 4L/n，f_n = n·v/(4L) = n·f₁，f₁ = v/(4L)，只含奇次谐波。同管长时开管基频是闭管的 2 倍。相邻波节间距 = 相邻波腹间距 = λ/2，相邻波节与波腹间距 = λ/4。共鸣管测声速：固定声源频率 f，相邻两次共鸣管长差 ΔL = λ/2 → λ = 2ΔL → v = f·λ。',
  apparatus: '演示：墨线手绘共鸣管（透明管 + 软塞 + 声源 + 管内位移驻波分布 + 刻度尺 + 数据记录表）；动手：共鸣管写实实验台（木质刻度底座 0~100 cm，分度 1 cm + 透明共鸣管外径 Ø5 cm / 内径 Ø4.4 cm + 可滑动端（闭管插软塞、开管两端开口）+ 扬声器 + 音频信号发生器 50~2000 Hz 可调），1 cm = 4 px 写实画法。',
}

const HANDS_ON = {
  task: '点右侧橙色「▶」按钮（或直接点画布上亮着的虚线框），按顺序装好「刻度底座 → 透明共鸣管 → 扬声器 → 信号发生器」，然后：① 选管型：「开管（两端开口）」或「闭管（一端封闭）」；② 拖动滑块调「管长 L」（0.30~1.00 m）；③ 拖动「声源频率 f」滑块（50~2000 Hz），或点「📶 自动扫频」；④ 点「▶ 开始发声」——调 f 使管内出现稳定驻波（f = n·f₁ 时振幅最大、声音最响），自动记一行数据；⑤ 试一试：同一 L 下换成闭管，f₁ 变成多少？闭管能出现 2·f₁、4·f₁ 吗？记录 n、f、λ 与 f·λ，看是否都等于 340 m/s。',
  apparatus: '共鸣管：木质底座 + 0~100 cm 刻度尺（分度 1 cm，1 cm = 4 px）+ 透明亚克力共鸣管（外径 Ø5 cm、内径 Ø4.4 cm，管长随 L 在 30~100 cm 调节）+ 右端软塞（闭管时塞住 = 封闭端波节；开管时取下，两端开口均为波腹）+ 左端扬声器（Ø5 cm 喇叭对着管口，不封管口）+ 音频信号发生器（面板显示输出频率，红黑导线接扬声器）。默认：开管、L = 0.60 m → f₁ = 340/(2×0.60) = 283.33 Hz；v 取 340 m/s（约 15 ℃ 空气）。',
  tips: '按顺序装配（顺序不对会提示；点橙色按钮或直接点画布虚线框都能装）。开管谐波 n = 1,2,3…（含偶次），f₁ = v/(2L)；闭管谐波 n = 1,3,5…（只含奇次），f₁ = v/(4L)。声源频率 f 满足 |f − n·f₁|/(n·f₁) ≤ 1% 时判为驻波（共振），稳定 0.45 s 后自动记一行；自动扫频 8 s，依次扫过量程内各允许谐波并停在最后一个共振峰上继续发声。画面振幅已放大示意（最大 9 px），管内曲线为空气位移驻波示意（纵波以横向曲线画出），按慢动播放；音效频率为真实数值，音量随振幅变化，仅作示意。',
}

/* ---------- 小工具 ---------- */
const clamp01 = v => Math.max(0, Math.min(1, v))

/* ---------- 四步演示数据 ---------- */
const ST1 = [
  { h: 1, f: 100, t0: 0.3, t1: 2.4 },
  { h: 3, f: 300, t0: 2.6, t1: 4.9 },
  { h: 5, f: 500, t0: 5.1, t1: 7.4 },
]
const ST2 = [
  { h: 1, f: 200, t0: 0.3, t1: 2.0 },
  { h: 2, f: 400, t0: 2.1, t1: 3.8 },
  { h: 3, f: 600, t0: 3.9, t1: 5.6 },
  { h: 4, f: 800, t0: 5.7, t1: 7.6 },
]
const ST3 = [
  { k: 1, n: 1, L: 0.17, t0: 0.3, t1: 2.4 },
  { k: 2, n: 3, L: 0.51, t0: 2.6, t1: 4.7 },
  { k: 3, n: 5, L: 0.85, t0: 4.9, t1: 7.2 },
]

function demoState(step, t, run) {
  const dur = DUR[step]
  const done = run && t >= dur
  const running = run && t < dur
  const tt = run ? Math.min(t, dur) : 0
  const base = {
    step, time: tt, done, running, u: clamp01(tt / dur), events: [],
    hold: { on: false, freq: 220, level: 0 },
  }

  if (step === 0) {
    const events = run ? [{ id: 't0', t: 0.3, kind: 'tick', level: 0.45 }] : []
    return { ...base, events }
  }

  if (step === 1) {
    let cur = -1
    for (let i = 0; i < ST1.length; i++) {
      if (tt >= ST1[i].t0 && tt < ST1[i].t1) { cur = i; break }
    }
    const stage = cur >= 0 ? ST1[cur] : null
    const hold = stage ? { on: true, freq: stage.f, level: 0.22 } : { on: false, freq: 220, level: 0 }
    const events = run ? ST1.map((s, i) => ({ id: `c${i}`, t: s.t0, kind: 'tick', level: 0.45 })) : []
    return { ...base, cur, hold, events }
  }

  if (step === 2) {
    let cur = -1
    for (let i = 0; i < ST2.length; i++) {
      if (tt >= ST2[i].t0 && tt < ST2[i].t1) { cur = i; break }
    }
    const stage = cur >= 0 ? ST2[cur] : null
    const hold = stage ? { on: true, freq: stage.f, level: 0.22 } : { on: false, freq: 220, level: 0 }
    const events = run ? ST2.map((s, i) => ({ id: `o${i}`, t: s.t0, kind: 'tick', level: 0.45 })) : []
    return { ...base, cur, hold, events }
  }

  /* step 3：共鸣管测声速 */
  let cur = -1
  for (let i = 0; i < ST3.length; i++) {
    if (tt >= ST3[i].t0 && tt < ST3[i].t1) { cur = i; break }
  }
  const events = run ? ST3.map((s, i) => ({ id: `r${i}`, t: s.t0, kind: 'tick', level: 0.45 })) : []
  const hold = cur >= 0 ? { on: true, freq: S3_F, level: 0.26 } : { on: false, freq: 220, level: 0 }
  const played = ST3.map(s => tt >= s.t0)
  return { ...base, cur, hold, events, played }
}

function summaryText(step, st) {
  if (step === 0) {
    if (!st.running && !st.done) return '声波在管里传播、反射、叠加：哪里空气始终不振动？哪里振动最强？'
    return '叠加成驻波（闭管）：开口端是波腹、封闭端是波节；相邻波节与波腹间距 = λ/4，波形不向前传播'
  }
  if (step === 1) {
    if (st.cur < 0) {
      return st.done
        ? '结论：闭管只含奇次谐波 f = n·v/(4L)（n = 1,3,5…），基频 f₁ = 100 Hz'
        : '点下方按钮：闭管依次取 f₁、f₃、f₅ = 100 / 300 / 500 Hz，看管内驻波（只有奇次谐波）'
    }
    const s = ST1[st.cur]
    const tagTxt = s.h === 1 ? 'f₁' : s.h === 3 ? 'f₃' : 'f₅'
    return `f = ${tagTxt} = ${s.f} Hz：第 ${s.h} 次谐波（奇次），${(s.h + 1) / 2} 个波腹、${(s.h + 1) / 2} 个波节，λ = 4L/${s.h} = ${(4 * L0 / s.h).toFixed(2)} m`
  }
  if (step === 2) {
    if (st.cur < 0) {
      return st.done
        ? '结论：开管含全部谐波（奇次 + 偶次）；同管长时开管 f₁ = 200 Hz 是闭管（100 Hz）的 2 倍'
        : '点下方按钮：开管依次取 f₁~f₄ = 200 / 400 / 600 / 800 Hz，看管内驻波（奇次、偶次都有）'
    }
    const s = ST2[st.cur]
    const tagTxt = ['f₁', 'f₂', 'f₃', 'f₄'][st.cur]
    return `f = ${tagTxt} = ${s.f} Hz：第 ${s.h} 次谐波，${s.h + 1} 个波腹、${s.h} 个波节，λ = 2L/${s.h} = ${(2 * L0 / s.h).toFixed(3)} m`
  }
  if (st.cur >= 0) {
    const s = ST3[st.cur]
    return `第 ${s.k} 次共鸣：L = ${s.n} × (λ/4) = ${s.L.toFixed(2)} m（n = ${s.n}）：管内 ${(s.n + 1) / 2} 个波腹、${(s.n + 1) / 2} 个波节，听到声音最强`
  }
  if (st.done) return '三次共鸣 L = 0.17 / 0.51 / 0.85 m → ΔL = 0.34 m = λ/2 → λ = 0.68 m → v = f·λ = 500×0.68 = 340 m/s'
  return '点下方按钮：固定 f = 500 Hz（λ ≈ 0.68 m），调空气柱长 L = 0.17 / 0.51 / 0.85 m 找共鸣，测声速'
}

/* ---------- 画布小工具 ---------- */
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}
function lbl(ctx, text, x, y, { color = INK, fs = 11, weight = 700, align = 'left', font = FONT } = {}) {
  ctx.save()
  ctx.font = `${weight} ${fs}px ${font}`
  ctx.textAlign = align
  ctx.textBaseline = 'middle'
  ctx.fillStyle = color
  ctx.fillText(text, x, y)
  ctx.restore()
}
function tag(ctx, x, y, text, {
  bg = '#FFF8E7', stroke = '#E6C37A', color = '#8A5A00', fs = 10.5, h = 21, padX = 9,
} = {}) {
  ctx.save()
  ctx.font = `800 ${fs}px ${FONT}`
  const w = ctx.measureText(text).width + padX * 2
  rr(ctx, x, y, w, h, h / 2)
  ctx.fillStyle = bg
  ctx.fill()
  if (stroke) {
    ctx.strokeStyle = stroke
    ctx.lineWidth = 1.1
    ctx.stroke()
  }
  ctx.fillStyle = color
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, x + padX, y + h / 2 + 0.5)
  ctx.restore()
  return w
}
function card(ctx, x, y, w, h, { fill = '#FFFFFF', stroke = '#CFD8DC', lw = 1.3 } = {}) {
  rr(ctx, x, y, w, h, 10)
  ctx.fillStyle = fill
  ctx.fill()
  ctx.strokeStyle = stroke
  ctx.lineWidth = lw
  ctx.stroke()
}
/** 括号线（带两端小竖线） */
function bracket(ctx, x1, x2, y, { color = '#546E7A', lw = 1.2, tick = 4 } = {}) {
  ctx.save()
  ctx.strokeStyle = color
  ctx.lineWidth = lw
  ctx.beginPath()
  ctx.moveTo(x1, y - tick)
  ctx.lineTo(x1, y)
  ctx.lineTo(x2, y)
  ctx.lineTo(x2, y - tick)
  ctx.stroke()
  ctx.restore()
}

/** 透明共鸣管（墨线示意）：x1..x2，中心线 cy，内半径 R；rightClosed 时右端画软塞 */
function drawTube(ctx, x1, x2, cy, R, { rightClosed = false, fill = 'rgba(207,232,250,0.55)' } = {}) {
  const wall = 3.2
  ctx.save()
  /* 管腔 */
  rr(ctx, x1, cy - R, x2 - x1, R * 2, 2)
  ctx.fillStyle = fill
  ctx.fill()
  /* 管壁（上下两条透明玻璃壁） */
  ctx.fillStyle = 'rgba(144,202,249,0.55)'
  ctx.fillRect(x1, cy - R - wall, x2 - x1, wall)
  ctx.fillRect(x1, cy + R, x2 - x1, wall)
  ctx.strokeStyle = '#1E3A4C'
  ctx.lineWidth = 1.3
  ctx.beginPath()
  ctx.moveTo(x1, cy - R - wall)
  ctx.lineTo(x2, cy - R - wall)
  ctx.moveTo(x1, cy + R + wall)
  ctx.lineTo(x2, cy + R + wall)
  ctx.moveTo(x1, cy - R)
  ctx.lineTo(x2, cy - R)
  ctx.moveTo(x1, cy + R)
  ctx.lineTo(x2, cy + R)
  ctx.stroke()
  /* 左端开口椭圆 */
  ctx.beginPath()
  ctx.ellipse(x1, cy, 3.6, R + wall, 0, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(227,242,253,0.75)'
  ctx.fill()
  ctx.strokeStyle = '#1E3A4C'
  ctx.lineWidth = 1.2
  ctx.stroke()
  /* 右端：封闭（软塞）或开口 */
  if (rightClosed) {
    const pw = 11
    rr(ctx, x2 - 3, cy - R - wall - 2.5, pw, (R + wall + 2.5) * 2, 2.2)
    const g = ctx.createLinearGradient(0, cy - R, 0, cy + R)
    g.addColorStop(0, '#D7A86E')
    g.addColorStop(0.5, '#B98752')
    g.addColorStop(1, '#8E6238')
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = '#4E342E'
    ctx.lineWidth = 1.2
    ctx.stroke()
    /* 软塞上的小斜线纹理 */
    ctx.strokeStyle = 'rgba(78,52,30,0.45)'
    ctx.lineWidth = 0.8
    ctx.beginPath()
    ctx.moveTo(x2, cy - R * 0.5)
    ctx.lineTo(x2 + 4, cy - R * 0.15)
    ctx.moveTo(x2, cy + R * 0.25)
    ctx.lineTo(x2 + 4, cy + R * 0.6)
    ctx.stroke()
  } else {
    ctx.beginPath()
    ctx.ellipse(x2, cy, 3.6, R + wall, 0, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(227,242,253,0.45)'
    ctx.fill()
    ctx.strokeStyle = '#1E3A4C'
    ctx.lineWidth = 1.2
    ctx.stroke()
  }
  ctx.restore()
}

/** 管内位移驻波（横向曲线示意）：type = 'open' | 'closed'，h 为谐波次数 */
function drawStanding(ctx, {
  x1, x2, cy, A, h, type, phase, showHint = false, markerR = 3.2, alpha = 1, hintText = '',
}) {
  const len = x2 - x1
  const sh = u => shapeAt(type, h, u)
  const c = Math.cos(phase)
  ctx.save()
  /* 平衡位置 */
  ctx.strokeStyle = 'rgba(120,144,156,0.35)'
  ctx.lineWidth = 0.9
  ctx.setLineDash([3, 3])
  ctx.beginPath()
  ctx.moveTo(x1, cy)
  ctx.lineTo(x2, cy)
  ctx.stroke()
  ctx.setLineDash([])
  if (showHint) {
    lbl(ctx, hintText, (x1 + x2) / 2, cy, { fs: 8.6, weight: 700, color: '#90A4AE', align: 'center' })
    ctx.restore()
    return
  }
  ctx.globalAlpha = alpha
  /* 包络虚线（±A·|形状|） */
  ctx.setLineDash([4, 3])
  ctx.strokeStyle = 'rgba(198,40,40,0.42)'
  ctx.lineWidth = 1.1
  for (const sgn of [-1, 1]) {
    ctx.beginPath()
    for (let i = 0; i <= 120; i++) {
      const u = i / 120
      const yy = cy - sgn * A * sh(u)
      const xx = x1 + len * u
      if (i === 0) ctx.moveTo(xx, yy)
      else ctx.lineTo(xx, yy)
    }
    ctx.stroke()
  }
  ctx.setLineDash([])
  /* 驻波曲线 */
  ctx.strokeStyle = C_BLUE
  ctx.lineWidth = 2.4
  ctx.lineJoin = 'round'
  ctx.beginPath()
  for (let i = 0; i <= 160; i++) {
    const u = i / 160
    const yy = cy - A * sh(u) * c
    const xx = x1 + len * u
    if (i === 0) ctx.moveTo(xx, yy)
    else ctx.lineTo(xx, yy)
  }
  ctx.stroke()
  /* 波节：蓝点 */
  for (const u of nodePositions(type, h)) {
    if (u < -1e-6 || u > 1 + 1e-6) continue
    const xx = x1 + len * u
    ctx.beginPath()
    ctx.arc(xx, cy, markerR, 0, Math.PI * 2)
    ctx.fillStyle = C_BLUE
    ctx.fill()
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = 1.3
    ctx.stroke()
  }
  /* 波腹：红点（随曲线振动 + 脉冲圈） */
  const pul = 1 + 0.16 * Math.abs(Math.sin(phase + 0.6))
  for (const u of antinodePositions(type, h)) {
    if (u < -1e-6 || u > 1 + 1e-6) continue
    const xx = x1 + len * u
    const yy = cy - A * sh(u) * c
    ctx.beginPath()
    ctx.arc(xx, yy, markerR * pul, 0, Math.PI * 2)
    ctx.fillStyle = C_RED
    ctx.fill()
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = 1.3
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(xx, cy, Math.max(5, A * 0.42) * pul, 0, Math.PI * 2)
    ctx.strokeStyle = 'rgba(198,40,40,0.35)'
    ctx.lineWidth = 1
    ctx.stroke()
  }
  ctx.restore()
}

/* ============================================================
 * 步骤 ① 驻波的形成（闭管示意）
 * ============================================================ */
function drawStep0(ctx, st) {
  const TOP = -132
  card(ctx, -300, TOP, 600, 200)
  lbl(ctx, '入射声波 + 反射声波（振幅、频率相同，相向传播）叠加 → 驻波（以闭管为例）', -289, TOP + 15, { fs: 9.2, weight: 800, color: '#37474F' })

  const t = st.time
  const om = 2 * Math.PI * 0.55
  const A_M = 11

  /* 两列行波 */
  const miniDefs = [
    { x: -290, title: '入射声波（行波：向右传播 →）', color: C_BLUE, dir: 1 },
    { x: 10, title: '反射声波（行波：向左传播 ←）', color: C_TEAL, dir: -1 },
  ]
  miniDefs.forEach(d => {
    const y = TOP + 26
    const w = 280
    const h = 46
    rr(ctx, d.x, y, w, h, 8)
    ctx.fillStyle = '#F8FAFC'
    ctx.fill()
    ctx.strokeStyle = '#E1E8EF'
    ctx.lineWidth = 1.1
    ctx.stroke()
    lbl(ctx, d.title, d.x + 9, y + 10, { fs: 8.2, weight: 800, color: d.color })
    const y0 = y + 30
    const x1 = d.x + 16
    const x2 = d.x + w - 16
    ctx.save()
    ctx.strokeStyle = 'rgba(120,144,156,0.35)'
    ctx.lineWidth = 0.9
    ctx.setLineDash([3, 3])
    ctx.beginPath()
    ctx.moveTo(x1, y0)
    ctx.lineTo(x2, y0)
    ctx.stroke()
    ctx.setLineDash([])
    ctx.strokeStyle = d.color
    ctx.lineWidth = 2.1
    ctx.lineJoin = 'round'
    ctx.beginPath()
    const N = 48
    for (let i = 0; i <= N; i++) {
      const u = i / N
      const yy = y0 - A_M * Math.sin(2 * Math.PI * u - d.dir * om * t)
      const xx = x1 + (x2 - x1) * u
      if (i === 0) ctx.moveTo(xx, yy)
      else ctx.lineTo(xx, yy)
    }
    ctx.stroke()
    ctx.restore()
  })

  /* 合成驻波（闭管基频：左端开口波腹，右端封闭波节，L = λ/4） */
  const PY = TOP + 78
  const PW = 580
  const PH = 114
  rr(ctx, -290, PY, PW, PH, 8)
  ctx.fillStyle = '#FFFDF8'
  ctx.fill()
  ctx.strokeStyle = '#E6D9BE'
  ctx.lineWidth = 1.1
  ctx.stroke()
  lbl(ctx, '合成驻波（波节不动，波腹振幅最大）', -279, PY + 12, { fs: 8.4, weight: 800, color: '#37474F' })

  const cy = PY + 60
  const sx1 = -180
  const sx2 = 180
  const AC = 23
  drawTube(ctx, sx1, sx2, cy, AC + 6, { rightClosed: true })
  drawStanding(ctx, { x1: sx1, x2: sx2, cy, A: AC, h: 1, type: 'closed', phase: om * t, markerR: 4 })

  /* 顶部标签 */
  lbl(ctx, '开口端 = 波腹', sx1 - 4, PY + 26, { fs: 7.8, weight: 800, color: C_RED, align: 'left' })
  lbl(ctx, '封闭端 = 波节', sx2 + 6, PY + 26, { fs: 7.8, weight: 800, color: C_BLUE, align: 'right' })
  lbl(ctx, '管内是空气位移驻波（示意：纵波以横向曲线画出）', 0, PY + 26, { fs: 7.4, weight: 700, color: '#78909C', align: 'center' })

  /* λ/4 括号 */
  bracket(ctx, sx1, sx2, PY + PH - 14, { color: '#546E7A' })
  lbl(ctx, 'L = λ/4（开口端波腹 → 相邻波节；相邻两波节间距为 λ/2）', 0, PY + PH - 7, { fs: 7.2, weight: 700, color: '#546E7A', align: 'center' })

  /* 底部三卡 */
  const by = 76
  const bh = 40
  const boxes = [
    { x: -300, w: 196, title: '波节', color: C_BLUE, t1: '空气位移始终为 0（如闭管封闭端）' },
    { x: -98, w: 196, title: '波腹', color: C_RED, t1: '空气位移振幅最大（如开口端附近）' },
    { x: 104, w: 196, title: '相邻波节与波腹', color: C_ORANGE, t1: '间距 λ/4（相邻两波节间距 λ/2）' },
  ]
  boxes.forEach(b => {
    rr(ctx, b.x, by, b.w, bh, 8)
    ctx.fillStyle = '#FFFFFF'
    ctx.fill()
    ctx.strokeStyle = '#CFD8DC'
    ctx.lineWidth = 1.2
    ctx.stroke()
    lbl(ctx, b.title, b.x + 10, by + 13, { fs: 8.8, weight: 800, color: b.color })
    lbl(ctx, b.t1, b.x + 10, by + 28, { fs: 7.8, weight: 600, color: '#546E7A' })
  })
  lbl(ctx, '驻波 = 入射声波 + 反射声波；波形原地振动、不向前平移（慢动示意 0.55 Hz）', 0, 131, { fs: 8.4, weight: 700, color: '#455A64', align: 'center' })
}

/* ============================================================
 * 步骤 ② 闭管：只含奇次谐波（L = n·λ/4，n = 1,3,5）
 * ============================================================ */
function drawStep1(ctx, st) {
  const TOP = -132
  const LX = -300
  const LW = 404
  const RX = 112
  const RW = 188
  card(ctx, LX, TOP, LW, 228)
  card(ctx, RX, TOP, RW, 228)
  lbl(ctx, '闭管（左端开口、右端封闭）：L = n·λ/4，只含奇次谐波 n = 1, 3, 5…', LX + 11, TOP + 14, { fs: 8.2, weight: 800, color: '#37474F' })

  const cur = st.cur
  const stage = cur >= 0 ? ST1[cur] : null
  const h = stage ? stage.h : 1
  const x1 = LX + 44 // −256
  const x2 = 62
  const cy = -6
  const R = 28
  const A = 22

  drawTube(ctx, x1, x2, cy, R, { rightClosed: true })
  /* 端面标签 */
  lbl(ctx, '开口端（波腹）', x1 + 2, TOP + 40, { fs: 7.6, weight: 800, color: C_RED })
  lbl(ctx, '封闭端（波节）', x2 + 10, TOP + 40, { fs: 7.6, weight: 800, color: C_BLUE, align: 'right' })

  if (!stage) {
    drawStanding(ctx, {
      x1, x2, cy, A, h: 1, type: 'closed', phase: 0, showHint: true,
      hintText: st.done ? '闭管只含奇次谐波：100 / 300 / 500 Hz' : '点下方按钮：闭管依次取 f = f₁、f₃、f₅',
    })
  } else {
    const om = 2 * Math.PI * 1.6
    drawStanding(ctx, { x1, x2, cy, A, h, type: 'closed', phase: om * st.time, markerR: 3.4 })
    /* λ/4 括号：开口端 → 第一个波节 */
    const nodeU = 1 / h
    const xN = x1 + (x2 - x1) * nodeU
    bracket(ctx, x1, xN, cy + R + 24, { color: '#1565C0' })
    lbl(ctx, `λ/4 = L/n = ${(L0 / h).toFixed(3)} m`, (x1 + xN) / 2, cy + R + 33, { fs: 7.4, weight: 800, color: '#1565C0', align: 'center' })
    /* 图例 */
    const nb = nodePositions('closed', h).length
    const na = antinodePositions('closed', h).length
    lbl(ctx, `● 波节（含封闭端）${nb} 个`, x1, 78, { fs: 7.6, weight: 700, color: C_BLUE })
    lbl(ctx, `● 波腹（含开口端）${na} 个`, x1 + 186, 78, { fs: 7.6, weight: 700, color: C_RED })
  }
  lbl(ctx, 'L = 0.85 m，v = 340 m/s，f₁ = v/(4L) = 100 Hz；慢动示意（1.6 Hz），音效为真实频率', LX + LW / 2, 90, { fs: 7, weight: 600, color: '#90A4AE', align: 'center' })

  /* 右侧：频率 + 谐波列表 */
  lbl(ctx, '🔊 闭管谐波', RX + 10, TOP + 15, { fs: 8.6, weight: 800, color: C_PURPLE })
  lbl(ctx, stage ? `${stage.f} Hz` : '— Hz', RX + 10, TOP + 42, { fs: 21, weight: 800, color: C_ORANGE, font: MONO })
  tag(ctx, RX + 10, TOP + 56, stage ? `第 ${stage.h} 次谐波（奇次 ✓）` : '未驱动', { bg: '#FFF3E0', stroke: '#FB8C00', color: '#E65100', fs: 7.8, h: 15, padX: 6 })

  for (let n = 1; n <= 5; n++) {
    const yy = TOP + 96 + (n - 1) * 17
    const on = stage && stage.h === n
    const odd = n % 2 === 1
    if (on) {
      rr(ctx, RX + 6, yy - 7.5, RW - 12, 15, 5)
      ctx.fillStyle = '#FFF3E0'
      ctx.fill()
      ctx.strokeStyle = '#FB8C00'
      ctx.lineWidth = 0.9
      ctx.stroke()
    }
    lbl(ctx, `n=${n}`, RX + 10, yy, { fs: 7.8, weight: 800, color: on ? C_ORANGE : odd ? '#455A64' : '#B0BEC5', font: MONO })
    lbl(ctx, `${n * F1_CLOSED} Hz`, RX + 40, yy, { fs: 7.8, weight: 700, color: on ? C_ORANGE : odd ? '#455A64' : '#B0BEC5', font: MONO })
    lbl(ctx, odd ? '✓ 存在' : '✗ 不存在', RX + RW - 10, yy, { fs: 7.4, weight: 700, color: odd ? (on ? C_ORANGE : C_GREEN) : '#B0BEC5', align: 'right' })
  }
  lbl(ctx, '奇次谐波：n = 1, 3, 5…', RX + 10, TOP + 194, { fs: 7.6, weight: 800, color: '#37474F' })
  lbl(ctx, 'f = n·v/(4L)，λ = 4L/n', RX + 10, TOP + 208, { fs: 7.4, weight: 700, color: '#546E7A', font: MONO })

  /* 卡片下的两行说明 */
  lbl(ctx, '闭管基频 f₁ = v/(4L) = 340/(4×0.85) = 100 Hz；只激发奇次谐波 f_n = n·f₁（n = 1, 3, 5…）', -300, 112, { fs: 8, weight: 700, color: '#455A64' })
  if (stage) {
    lbl(ctx, `第 ${h} 次谐波：λ = 4L/${h} = ${(4 * L0 / h).toFixed(3)} m，管内 ${(h + 1) / 2} 个波腹、${(h + 1) / 2} 个波节（含端面）`, -300, 128, { fs: 8, weight: 700, color: '#455A64' })
  } else {
    lbl(ctx, '为什么没有 200 Hz、400 Hz？因为“封闭端波节 + 开口端波腹”要求 L 只能是 λ/4 的奇数倍', -300, 128, { fs: 8, weight: 700, color: '#455A64' })
  }
}

/* ============================================================
 * 步骤 ③ 开管：含全部谐波（L = n·λ/2，n = 1,2,3,4）
 * ============================================================ */
function drawStep2(ctx, st) {
  const TOP = -132
  const LX = -300
  const LW = 404
  const RX = 112
  const RW = 188
  card(ctx, LX, TOP, LW, 228)
  card(ctx, RX, TOP, RW, 228)
  lbl(ctx, '开管（两端开口）：L = n·λ/2，含全部谐波 n = 1, 2, 3, 4（奇次 + 偶次）', LX + 11, TOP + 14, { fs: 8.2, weight: 800, color: '#37474F' })

  const cur = st.cur
  const stage = cur >= 0 ? ST2[cur] : null
  const h = stage ? stage.h : 1
  const x1 = LX + 22 // −278
  const x2 = 64
  const cy = -6
  const R = 28
  const A = 22

  drawTube(ctx, x1, x2, cy, R, { rightClosed: false })
  lbl(ctx, '开口端（波腹）', x1 + 2, TOP + 40, { fs: 7.6, weight: 800, color: C_RED })
  lbl(ctx, '开口端（波腹）', x2 + 9, TOP + 40, { fs: 7.6, weight: 800, color: C_RED, align: 'right' })

  if (!stage) {
    drawStanding(ctx, {
      x1, x2, cy, A, h: 1, type: 'open', phase: 0, showHint: true,
      hintText: st.done ? '开管含全部谐波：200 / 400 / 600 / 800 Hz' : '点下方按钮：开管依次取 f = f₁、f₂、f₃、f₄',
    })
  } else {
    const om = 2 * Math.PI * 1.6
    drawStanding(ctx, { x1, x2, cy, A, h, type: 'open', phase: om * st.time, markerR: 3.4 })
    /* λ/2 括号：左端波腹 → 相邻波腹 */
    const antiU = 1 / h
    const xN = x1 + (x2 - x1) * antiU
    bracket(ctx, x1, xN, cy + R + 24, { color: '#1565C0' })
    lbl(ctx, `λ/2 = L/n = ${(L0 / h).toFixed(3)} m`, (x1 + xN) / 2, cy + R + 33, { fs: 7.4, weight: 800, color: '#1565C0', align: 'center' })
    const nb = nodePositions('open', h).length
    const na = antinodePositions('open', h).length
    lbl(ctx, `● 波节 ${nb} 个`, x1, 78, { fs: 7.6, weight: 700, color: C_BLUE })
    lbl(ctx, `● 波腹（含两端）${na} 个`, x1 + 186, 78, { fs: 7.6, weight: 700, color: C_RED })
  }
  lbl(ctx, '同管长 L = 0.85 m，v = 340 m/s，f₁ = v/(2L) = 200 Hz；慢动示意（1.6 Hz），音效为真实频率', LX + LW / 2, 90, { fs: 7, weight: 600, color: '#90A4AE', align: 'center' })

  /* 右侧 */
  lbl(ctx, '🔊 开管谐波', RX + 10, TOP + 15, { fs: 8.6, weight: 800, color: C_PURPLE })
  lbl(ctx, stage ? `${stage.f} Hz` : '— Hz', RX + 10, TOP + 42, { fs: 21, weight: 800, color: C_ORANGE, font: MONO })
  tag(ctx, RX + 10, TOP + 56, stage ? `第 ${stage.h} 次谐波 ✓` : '未驱动', { bg: '#FFF3E0', stroke: '#FB8C00', color: '#E65100', fs: 7.8, h: 15, padX: 6 })

  for (let n = 1; n <= 4; n++) {
    const yy = TOP + 94 + (n - 1) * 19
    const on = stage && stage.h === n
    if (on) {
      rr(ctx, RX + 6, yy - 8.5, RW - 12, 17, 5)
      ctx.fillStyle = '#FFF3E0'
      ctx.fill()
      ctx.strokeStyle = '#FB8C00'
      ctx.lineWidth = 0.9
      ctx.stroke()
    }
    lbl(ctx, `n=${n}`, RX + 10, yy, { fs: 8, weight: 800, color: on ? C_ORANGE : '#455A64', font: MONO })
    lbl(ctx, `${n * F1_OPEN} Hz`, RX + 42, yy, { fs: 8, weight: 700, color: on ? C_ORANGE : '#455A64', font: MONO })
    lbl(ctx, n % 2 === 0 ? '偶次 ✓' : '奇次 ✓', RX + RW - 10, yy, { fs: 7.2, weight: 700, color: on ? C_ORANGE : n % 2 === 0 ? '#00838F' : C_GREEN, align: 'right' })
  }
  lbl(ctx, '全部谐波：奇次 + 偶次都有', RX + 10, TOP + 180, { fs: 7.6, weight: 800, color: '#37474F' })
  lbl(ctx, '同长开管 f₁ = 200 Hz = 2×闭管 100 Hz', RX + 10, TOP + 195, { fs: 7.2, weight: 700, color: C_ORANGE })
  lbl(ctx, 'f = n·v/(2L)，λ = 2L/n', RX + 10, TOP + 209, { fs: 7.4, weight: 700, color: '#546E7A', font: MONO })

  lbl(ctx, '开管基频 f₁ = v/(2L) = 340/(2×0.85) = 200 Hz —— 同管长时是闭管（100 Hz）的 2 倍', -300, 112, { fs: 8, weight: 700, color: '#455A64' })
  if (stage) {
    lbl(ctx, `第 ${h} 次谐波：λ = 2L/${h} = ${(2 * L0 / h).toFixed(3)} m，管内 ${h + 1} 个波腹、${h} 个波节（含端面）`, -300, 128, { fs: 8, weight: 700, color: '#455A64' })
  } else {
    lbl(ctx, '两端都是波腹：L 只要是 λ/2 的整数倍就行——所以奇次、偶次谐波都能存在', -300, 128, { fs: 8, weight: 700, color: '#455A64' })
  }
}

/* ============================================================
 * 步骤 ④ 共鸣管测声速（f = 500 Hz 固定，L = 0.17 / 0.51 / 0.85 m）
 * ============================================================ */
function drawStep3(ctx, st) {
  const TOP = -132
  const LX = -300
  const LW = 376
  const RX = 84
  const RW = 216
  card(ctx, LX, TOP, LW, 228)
  card(ctx, RX, TOP, RW, 228)
  lbl(ctx, '共鸣管：f = 500 Hz 固定，调节空气柱长 L 找共鸣', LX + 11, TOP + 13, { fs: 8.2, weight: 800, color: '#37474F' })

  const cur = st.cur
  const stage = cur >= 0 ? ST3[cur] : null
  const SC = 250 // px/m（0~1.00 m = 250 px）
  const xA = -262 // 0.00 m
  const xBMax = xA + SC // −12
  const Lshow = stage ? stage.L : 0.5
  const xB = xA + SC * Lshow
  const cy = -64
  const R = 17

  /* 声源（小扬声器，贴着左管口外侧，不封住管口） */
  rr(ctx, xA - 36, cy - 19, 32, 38, 4)
  const sg = ctx.createLinearGradient(0, cy - 19, 0, cy + 19)
  sg.addColorStop(0, '#546E7A')
  sg.addColorStop(1, '#263238')
  ctx.fillStyle = sg
  ctx.fill()
  ctx.strokeStyle = '#102027'
  ctx.lineWidth = 1.2
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(xA - 18, cy, 11, 0, Math.PI * 2)
  ctx.fillStyle = '#37474F'
  ctx.fill()
  ctx.strokeStyle = '#90A4AE'
  ctx.lineWidth = 1.1
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(xA - 18, cy, 4, 0, Math.PI * 2)
  ctx.fillStyle = '#90A4AE'
  ctx.fill()
  lbl(ctx, '声源', xA - 20, cy - 27, { fs: 7.2, weight: 800, color: '#455A64', align: 'center' })

  /* 管体 + 活塞（封闭端） */
  drawTube(ctx, xA, xB, cy, R, { rightClosed: true })
  /* 活塞杆 */
  ctx.save()
  ctx.strokeStyle = '#455A64'
  ctx.lineWidth = 2.4
  ctx.beginPath()
  ctx.moveTo(xB + 8, cy)
  ctx.lineTo(Math.min(xBMax + 8, xB + 22), cy)
  ctx.stroke()
  ctx.restore()
  lbl(ctx, '活塞（封闭端）', Math.min(xBMax, xB + 10), cy - 27, { fs: 7.2, weight: 800, color: C_BLUE, align: 'right' })

  /* 驻波 */
  if (!stage) {
    drawStanding(ctx, {
      x1: xA + 3, x2: xB - 2, cy, A: 11, h: 1, type: 'closed', phase: 0, showHint: true,
      hintText: st.done ? '三次共鸣：L = 0.17 / 0.51 / 0.85 m' : '点下方按钮：调 L 找共鸣（声音最强）', markerR: 2.4,
    })
  } else {
    const h = stage.n // 1, 3, 5
    const om = 2 * Math.PI * 1.6
    drawStanding(ctx, { x1: xA, x2: xB, cy, A: 11, h, type: 'closed', phase: om * st.time, markerR: 2.4 })
    /* λ/4 括号：开口端 → 第一个波节 */
    const xN = xA + (xB - xA) / h
    bracket(ctx, xA, xN, cy + R + 15, { color: '#1565C0', tick: 3 })
    lbl(ctx, `λ/4 = L/${h} = ${(Lshow / h).toFixed(2)} m`, (xA + xN) / 2, cy + R + 23, { fs: 7.2, weight: 800, color: '#1565C0', align: 'center' })
    /* L 括号（在管上方） */
    bracket(ctx, xA, xB, cy - R - 20, { color: '#E65100', tick: 3 })
    lbl(ctx, `L = ${h} × λ/4 = ${Lshow.toFixed(2)} m（n = ${h}）`, (xA + xB) / 2, cy - R - 29, { fs: 7.4, weight: 800, color: C_ORANGE, align: 'center' })
  }

  /* 刻度尺：0~1.00 m */
  const ry = 10
  const rh = 13
  rr(ctx, xA - 3, ry, SC + 6, rh, 1.5)
  ctx.fillStyle = '#FBF3DF'
  ctx.fill()
  ctx.strokeStyle = '#3B2A16'
  ctx.lineWidth = 0.9
  ctx.stroke()
  ctx.save()
  ctx.strokeStyle = '#2A2018'
  for (let i = 0; i <= 20; i++) {
    const m = i * 0.05
    const xx = xA + SC * m
    const major = i % 2 === 0
    ctx.lineWidth = major ? 1 : 0.65
    ctx.beginPath()
    ctx.moveTo(xx, ry)
    ctx.lineTo(xx, ry + (major ? 8 : 4.5))
    ctx.stroke()
    if (major) lbl(ctx, m.toFixed(1), xx, ry + rh + 8, { fs: 6.4, weight: 700, color: '#455A64', align: 'center', font: MONO })
  }
  ctx.restore()
  lbl(ctx, 'L / m', xA + SC + 10, ry + rh + 8, { fs: 6.8, weight: 700, color: '#78909C' })

  /* 共鸣位置标记（已出现的） */
  ST3.forEach((s, i) => {
    if (!st.played || !st.played[i]) return
    const xx = xA + SC * s.L
    ctx.beginPath()
    ctx.arc(xx, ry - 1, (stage && cur === i ? 3.4 : 2.4), 0, Math.PI * 2)
    ctx.fillStyle = stage && cur === i ? C_RED : C_ORANGE
    ctx.fill()
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = 1
    ctx.stroke()
  })

  /* 图例 + 说明 */
  lbl(ctx, '● 波节（活塞端）', xA - 34, 52, { fs: 7.2, weight: 700, color: C_BLUE })
  lbl(ctx, '● 波腹（开口端）', xA + 110, 52, { fs: 7.2, weight: 700, color: C_RED })
  lbl(ctx, '共鸣时声音最强、振幅最大；慢动示意（1.6 Hz），音效 500 Hz 为真实频率', LX + LW / 2, 72, { fs: 7, weight: 600, color: '#90A4AE', align: 'center' })

  /* 右侧：数据表 + 结论 */
  lbl(ctx, '📋 数据记录', RX + 10, TOP + 14, { fs: 8.6, weight: 800, color: C_PURPLE })
  const cols = [RX + 14, RX + 56, RX + 110, RX + 196]
  lbl(ctx, '次数', cols[0], TOP + 34, { fs: 7.4, weight: 800, color: '#78909C' })
  lbl(ctx, 'L / m', cols[1], TOP + 34, { fs: 7.4, weight: 800, color: '#78909C' })
  lbl(ctx, '对应', cols[2], TOP + 34, { fs: 7.4, weight: 800, color: '#78909C' })
  lbl(ctx, '等级 n', cols[3], TOP + 34, { fs: 7.4, weight: 800, color: '#78909C', align: 'right' })
  ST3.forEach((s, i) => {
    const yy = TOP + 52 + i * 19
    const on = cur === i
    const show = st.played && st.played[i]
    if (on) {
      rr(ctx, RX + 6, yy - 8.5, RW - 12, 17, 5)
      ctx.fillStyle = '#FFF3E0'
      ctx.fill()
      ctx.strokeStyle = '#FB8C00'
      ctx.lineWidth = 0.9
      ctx.stroke()
    }
    const c = show ? (on ? C_ORANGE : '#455A64') : '#B0BEC5'
    lbl(ctx, `第 ${s.k} 次`, cols[0], yy, { fs: 7.4, weight: 700, color: c })
    lbl(ctx, show ? s.L.toFixed(2) : '—', cols[1], yy, { fs: 8.4, weight: 800, color: c, font: MONO })
    lbl(ctx, s.n === 1 ? 'λ/4' : s.n === 3 ? '3λ/4' : '5λ/4', cols[2], yy, { fs: 8, weight: 700, color: c, font: MONO })
    lbl(ctx, `n=${s.n}`, cols[3], yy, { fs: 7.6, weight: 700, color: c, align: 'right', font: MONO })
  })

  /* 结论框 */
  const cy0 = TOP + 116
  rr(ctx, RX + 8, cy0, RW - 16, 58, 7)
  ctx.fillStyle = st.done ? '#E8F5E9' : '#F8FAFC'
  ctx.fill()
  ctx.strokeStyle = st.done ? '#66BB6A' : '#CFD8DC'
  ctx.lineWidth = 1.1
  ctx.stroke()
  const cc = st.done ? '#1B5E20' : '#90A4AE'
  lbl(ctx, '相邻共鸣管长差：ΔL = 0.34 m', RX + 14, cy0 + 12, { fs: 7.4, weight: 800, color: cc })
  lbl(ctx, 'ΔL = λ/2 → λ = 2ΔL = 0.68 m', RX + 14, cy0 + 26, { fs: 7.4, weight: 800, color: cc, font: MONO })
  lbl(ctx, 'v = f·λ = 500×0.68 = 340 m/s ✓', RX + 14, cy0 + 41, { fs: 7.4, weight: 800, color: cc, font: MONO })
  lbl(ctx, '理论值 340 m/s（15 ℃ 空气）', RX + 14, cy0 + 53, { fs: 6.6, weight: 600, color: cc })

  /* 原理框 */
  const py0 = TOP + 182
  rr(ctx, RX + 8, py0, RW - 16, 42, 7)
  ctx.fillStyle = '#FFF8E1'
  ctx.fill()
  ctx.strokeStyle = '#FFCC80'
  ctx.lineWidth = 1
  ctx.stroke()
  lbl(ctx, '共鸣：闭管 L = n·λ/4（n = 1,3,5…）', RX + 14, py0 + 11, { fs: 6.8, weight: 800, color: '#8A5A00' })
  lbl(ctx, '形成驻波、空气柱振幅最大 → 声音最响', RX + 14, py0 + 23, { fs: 6.8, weight: 600, color: '#8A5A00' })
  lbl(ctx, '测相邻两次管长差，免去管口修正误差', RX + 14, py0 + 35, { fs: 6.8, weight: 600, color: '#8A5A00' })

  /* 卡片下两行 */
  lbl(ctx, '第 k 次共鸣：L = n·λ/4（n = 1、3、5…）—— 空气柱发生共振，听到声音最强', -300, 112, { fs: 8, weight: 700, color: '#455A64' })
  lbl(ctx, '相邻两次共鸣管长差 ΔL = 0.51 − 0.17 = 0.34 m = λ/2 → λ = 2ΔL = 0.68 m → v = f·λ = 500×0.68 = 340 m/s', -300, 128, { fs: 8, weight: 700, color: '#455A64' })
}

/* ============================================================
 * 场景总绘制
 * ============================================================ */
function drawScene(ctx, R, st, step) {
  const W = R.W
  const H = R.H
  ctx.fillStyle = '#F8FAFC'
  ctx.fillRect(-W / 2, -H / 2, W, H)
  const sky = ctx.createLinearGradient(0, -190, 0, 120)
  sky.addColorStop(0, '#EEF5FB')
  sky.addColorStop(1, '#F9FCFE')
  ctx.fillStyle = sky
  ctx.fillRect(-310, -190, 620, 310)

  ctx.fillStyle = INK
  ctx.font = `800 15px ${FONT}`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText('管内驻波 · 实验演示', -300, -177)
  tag(ctx, -300, -166, STEPS[step].name, {
    bg: '#FFF8E7', stroke: '#E6C37A', color: '#8A5A00', fs: 10.5, h: 21,
  })

  if (step === 0) drawStep0(ctx, st)
  else if (step === 1) drawStep1(ctx, st)
  else if (step === 2) drawStep2(ctx, st)
  else drawStep3(ctx, st)

  /* 底部总结胶囊（长句自动缩字号） */
  const sum = summaryText(step, st)
  const chipFont = fs => `700 ${fs}px ${FONT}`
  ctx.save()
  ctx.font = chipFont(10.5)
  const rawW = ctx.measureText(sum).width
  const sumFs = rawW + 30 > 586 ? Math.max(6.8, (10.5 * (586 - 30)) / rawW) : 10.5
  ctx.font = chipFont(sumFs)
  const sumW = Math.min(586, ctx.measureText(sum).width + 30)
  ctx.restore()
  chip(ctx, 0, 172, sumW, 24, sum, {
    fill: 'rgba(255,255,255,0.95)',
    stroke: 'rgba(120,144,156,0.45)',
    color: '#37474F',
    fs: sumFs,
  })
}

/* ================= React 组件 ================= */

export default function SoundPipeScene() {
  const canvasRef = useRef(null)
  const animRef = useRef(null)
  const toneRef = useRef(null)
  const S = useRef({ tab: 1, step: 0, t: 0, run: false, fired: {}, lastHold: 'off' })
  const getTone = () => {
    if (!toneRef.current) toneRef.current = createPipeTone()
    return toneRef.current
  }

  const [tab, setTab] = useState(1)
  const compact = useCompactUI()
  const [portrait, setPortrait] = useState(() => typeof window !== 'undefined'
    && window.matchMedia('(orientation: portrait)').matches)
  const [, setUi] = useState(0)
  const bump = () => setUi(v => v + 1)
  const [labKey, setLabKey] = useState(0)
  const lastKey = useRef('')

  useEffect(() => {
    const onResize = () => setPortrait(window.matchMedia('(orientation: portrait)').matches)
    window.addEventListener('resize', onResize)
    window.addEventListener('orientationchange', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      window.removeEventListener('orientationchange', onResize)
    }
  }, [])

  useEffect(() => () => {
    if (toneRef.current) {
      toneRef.current.close()
      toneRef.current = null
    }
  }, [])

  useEffect(() => {
    if (tab !== 1) return undefined
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    const R = { W: DESIGN_W, H: DESIGN_H, k: 1 }
    const resize = () => {
      const width = canvas.clientWidth
      const height = canvas.clientHeight
      if (!width || !height) return
      const dpr = Math.min(devicePixelRatio || 1, 2)
      canvas.width = width * dpr
      canvas.height = height * dpr
      const k = Math.min(width / DESIGN_W, height / DESIGN_H) || 1
      R.k = k
      ctx.setTransform(dpr * k, 0, 0, dpr * k, 0, 0)
      R.W = width / k
      R.H = height / k
    }
    resize()
    window.addEventListener('resize', resize)

    let last = performance.now()
    const loop = (now) => {
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      const s = S.current
      if (s.run) {
        s.t += dt
        const dur = DUR[s.step] || 0
        if (s.t >= dur) s.t = dur
      }
      const st = demoState(s.step, s.t, s.run)
      ctx.save()
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.restore()
      ctx.save()
      ctx.translate(R.W / 2, R.H / 2)
      drawScene(ctx, R, st, s.step)
      ctx.restore()

      /* 同步音效 */
      const tone = toneRef.current
      if (tone) {
        if (s.run && !st.done) {
          for (const ev of st.events) {
            if (s.t >= ev.t && !s.fired[ev.id]) {
              s.fired[ev.id] = true
              if (ev.kind === 'tick') tone.tick(ev.level || 0.4)
              else if (ev.kind === 'tone' || ev.kind === 'chime') tone.tone(ev.freq, ev.level || 0.5, { dur: ev.dur || 0.6 })
            }
          }
        }
        const hKey = st.hold && st.hold.on ? `${st.hold.freq.toFixed(1)}|${st.hold.level.toFixed(2)}` : 'off'
        if (hKey !== s.lastHold) {
          s.lastHold = hKey
          if (st.hold && st.hold.on) tone.hold(st.hold.freq, st.hold.level)
          else tone.stopHold()
        }
      }

      const phase = st.done ? 'd' : st.running ? 'r' : 'i'
      const key = `${s.step}|${phase}|${st.cur ?? ''}|${st.stage ?? ''}|${st.played ? st.played.map(v => (v ? 1 : 0)).join('') : ''}`
      if (key !== lastKey.current) {
        lastKey.current = key
        bump()
      }
      animRef.current = requestAnimationFrame(loop)
    }
    animRef.current = requestAnimationFrame(loop)
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => resize()) : null
    if (ro) ro.observe(canvas)
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current)
      window.removeEventListener('resize', resize)
      if (ro) ro.disconnect()
      if (toneRef.current) toneRef.current.stop()
      S.current.lastHold = 'off'
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab])

  function chooseStep(i) {
    const s = S.current
    s.step = i
    s.t = 0
    s.run = false
    s.fired = {}
    s.lastHold = 'off'
    if (toneRef.current) toneRef.current.stop()
    lastKey.current = ''
    bump()
  }

  function changeTab(next) {
    S.current.tab = next
    setTab(next)
    if (next === 1) chooseStep(0)
    if (toneRef.current) toneRef.current.stop()
    S.current.lastHold = 'off'
    bump()
  }

  function resetAll() {
    if (S.current.tab === 2) {
      setLabKey(k => k + 1)
      bump()
      return
    }
    chooseStep(0)
  }

  const s = S.current
  const step = s.step
  const st = demoState(step, s.t, s.run)
  const { done, running } = st

  function primaryFn() {
    const cur = S.current
    const d = DUR[cur.step]
    if (!cur.run || cur.t >= d) {
      cur.t = 0
      cur.run = true
      cur.fired = {}
    }
    getTone().unlock()
    bump()
  }

  const PRIMARY_IDLE = [
    '▶ 演示：入射声波 + 反射声波 → 驻波',
    '▶ 闭管：f₁ → f₃ → f₅（100 / 300 / 500 Hz）',
    '▶ 开管：f₁ → f₂ → f₃ → f₄（200 / 400 / 600 / 800 Hz）',
    '▶ 共鸣管：f = 500 Hz 调 L 找共鸣',
  ]
  const PRIMARY_RUN = [
    '入射声波 + 反射声波 → 叠加成驻波…',
    '闭管：f = 100 → 300 → 500 Hz…',
    '开管：f = 200 → 400 → 600 → 800 Hz…',
    '共鸣管：f = 500 Hz，调 L 找共鸣…',
  ]
  const primaryLabel = !s.run
    ? PRIMARY_IDLE[step]
    : done
      ? '↺ 再演示一次'
      : PRIMARY_RUN[step]

  const liveItems = step === 0
    ? [
      ['波节', '空气位移始终为 0', C_BLUE],
      ['波腹', '空气位移振幅最大', C_RED],
      ['相邻波节与波腹', 'λ / 4', C_ORANGE],
    ]
    : step === 1
      ? [
        ['驱动频率 f', st.cur >= 0 ? `${ST1[st.cur].f} Hz` : '— Hz', C_BLUE],
        ['谐波次数 n', st.cur >= 0 ? `第 ${ST1[st.cur].h} 次（奇）` : '—', C_ORANGE],
        ['波长 λ = 4L/n', st.cur >= 0 ? `${(4 * L0 / ST1[st.cur].h).toFixed(2)} m` : '—', C_GREEN],
      ]
      : step === 2
        ? [
          ['驱动频率 f', st.cur >= 0 ? `${ST2[st.cur].f} Hz` : '— Hz', C_BLUE],
          ['谐波次数 n', st.cur >= 0 ? `第 ${ST2[st.cur].h} 次` : '—', C_ORANGE],
          ['波长 λ = 2L/n', st.cur >= 0 ? `${(2 * L0 / ST2[st.cur].h).toFixed(3)} m` : '—', C_GREEN],
        ]
        : [
          ['声源频率 f', '500 Hz', C_BLUE],
          ['空气柱长 L', st.cur >= 0 ? `${ST3[st.cur].L.toFixed(2)} m` : '— m', C_ORANGE],
          ['波速 v = f·λ', st.played && st.played[2] ? '340 m/s' : '—', C_GREEN],
        ]

  const footNote = step === 0
    ? '驻波 = 入射声波 + 反射声波；开口端波腹、封闭端波节'
    : step === 1
      ? '闭管：L = n·λ/4（n = 1,3,5…），只含奇次谐波'
      : step === 2
        ? '开管：L = n·λ/2（n = 1,2,3…），同长 f₁ 为闭管 2 倍'
        : 'ΔL = λ/2 → λ = 2ΔL，v = f·λ'

  const title = '管内驻波'

  if (tab === 2) {
    return (
      <SceneShell
        title={title}
        tab={tab}
        onTabChange={changeTab}
        onReset={resetAll}
        tab1Label="📊 实验演示"
        tab2Label="🔧 自己动手"
        handsOn={HANDS_ON}
      >
        <NbSoundPipeLab key={labKey} />
      </SceneShell>
    )
  }

  return (
    <SceneShell
      title={title}
      tab={tab}
      onTabChange={changeTab}
      onReset={resetAll}
      tab1Label="📊 实验演示"
      tab2Label="🔧 自己动手"
    >
      <div className="mp-diff" style={{ ...styles.workspace, ...(compact && portrait ? styles.workspaceStack : null) }}>
        <div className="mp-demo" style={{ ...styles.demoPane, ...(compact && portrait ? styles.demoPaneStack : null) }}>
          {compact && (
            <div className="sh-step-rail" style={styles.railRow}>
              {STEPS.map((item, i) => (
                <button
                  key={item.short}
                  type="button"
                  style={{ ...styles.railBtn, ...(i === step ? styles.railOn : null) }}
                  onClick={() => chooseStep(i)}
                >
                  {item.short}
                </button>
              ))}
              <button
                type="button"
                style={{ ...styles.railBtn, ...styles.railGo, ...(running ? styles.busy : null) }}
                disabled={running}
                onClick={primaryFn}
              >
                {primaryLabel}
              </button>
            </div>
          )}
          <div style={styles.canvasWrap}>
            <canvas ref={canvasRef} style={styles.canvasAbs} />
          </div>
        </div>

        <aside className="scene-side" style={{ ...styles.side, ...(compact ? (portrait ? styles.sideStack : styles.sideCompact) : null) }}>
          <div style={styles.sideScroll}>
            <div style={styles.panelHead}>
              <div>
                <div style={styles.panelTitle}>🔊 管内驻波</div>
                <div style={styles.panelSub}>开管与闭管 · 谐波规律 · 共鸣管测声速</div>
              </div>
              <span style={styles.badge}>高中提高</span>
            </div>

            {!compact && (
              <div style={styles.stepRow}>
                {STEPS.map((item, i) => (
                  <button key={item.short} type="button" style={i === step ? styles.stepOn : styles.stepBtn} onClick={() => chooseStep(i)}>
                    {item.short}
                  </button>
                ))}
              </div>
            )}

            <div style={{ ...styles.liveCard, ...(compact ? styles.liveCardCompact : null) }}>
              {liveItems.map(([k, v, color]) => (
                <div key={k} style={styles.liveItem}>
                  <span>{k}</span>
                  <b style={{ color }}>{v}</b>
                </div>
              ))}
            </div>

            {!compact && (
              <>
                <Section title="实验目的" color="#1565C0">{LESSON.purpose}</Section>
                <Section title="实验原理" color="#6A1B9A">{LESSON.principle}</Section>
                <Section title="实验器材" color="#0277BD">{LESSON.apparatus}</Section>
              </>
            )}
            <Section title="操作步骤" color="#2E7D32">
              <ol style={styles.ol}>
                {STEP_GUIDE[step].map((line, i) => <li key={i}>{line}</li>)}
              </ol>
            </Section>
            <Section title="注意事项" color="#C62828">
              <ul style={styles.ul}>
                {STEP_NOTES[step].map((line, i) => <li key={i}>{line}</li>)}
              </ul>
            </Section>
            <Section title="实验结论" color="#E65100"><div>{CONCLUSION[step]}</div></Section>
          </div>

          <div style={styles.sideFooter}>
            <button
              type="button"
              style={{ ...styles.primary, ...(running ? styles.busy : null) }}
              disabled={running}
              onClick={primaryFn}
            >
              {primaryLabel}
            </button>
            <div style={styles.footNote}>{footNote}</div>
          </div>
        </aside>
      </div>
    </SceneShell>
  )
}

function Section({ title, color, children }) {
  return (
    <section style={styles.section}>
      <div style={{ ...styles.sectionTitle, color }}>{title}</div>
      <div style={styles.sectionBody}>{children}</div>
    </section>
  )
}

const styles = {
  workspace: { display: 'flex', width: '100%', height: '100%', minHeight: 0, position: 'relative', background: '#F8FAFC' },
  workspaceStack: { flexDirection: 'column' },
  demoPane: { position: 'relative', flex: '1 1 auto', minWidth: 0, minHeight: 0, padding: 8, boxSizing: 'border-box', display: 'flex', flexDirection: 'column' },
  demoPaneStack: { flex: '0 0 auto', height: '38vh', minHeight: 250 },
  canvasWrap: { position: 'relative', flex: '1 1 auto', minHeight: 0 },
  canvasAbs: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', display: 'block', borderRadius: 12, background: '#F8FAFC', touchAction: 'none' },
  railRow: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 6, flex: '0 0 auto' },
  side: {
    width: 350,
    flex: '0 0 350px',
    minHeight: 0,
    background: '#fff',
    borderLeft: '1px solid #DDE5ED',
    boxShadow: '-6px 0 18px rgba(38,50,56,0.04)',
    display: 'flex',
    flexDirection: 'column',
  },
  sideCompact: { width: 284, flex: '0 0 284px' },
  sideStack: {
    width: '100%',
    flex: '1 1 auto',
    maxHeight: 'none',
    minHeight: 0,
    borderLeft: 'none',
    borderTop: '1px solid #DDE5ED',
    boxShadow: '0 -6px 18px rgba(38,50,56,0.10)',
  },
  sideScroll: { flex: '1 1 auto', minHeight: 0, overflowY: 'auto', padding: '12px 14px 10px', boxSizing: 'border-box' },
  sideFooter: { flex: '0 0 auto', padding: '8px 14px 12px', borderTop: '1px solid #EEF2F6', background: '#fff' },
  panelHead: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, marginBottom: 10 },
  panelTitle: { fontSize: 15, fontWeight: 800, color: '#263238' },
  panelSub: { fontSize: 11, color: '#78909C', marginTop: 3 },
  badge: { fontSize: 10, color: '#1565C0', background: '#E3F2FD', borderRadius: 999, padding: '3px 8px', whiteSpace: 'nowrap' },
  stepRow: { display: 'flex', gap: 5, marginBottom: 10, flexWrap: 'wrap' },
  stepBtn: { flex: '1 1 21%', border: '1px solid #CFD8DC', background: '#FAFCFE', color: '#546E7A', borderRadius: 7, padding: '7px 2px', fontSize: 10.2, cursor: 'pointer', whiteSpace: 'nowrap' },
  stepOn: { flex: '1 1 21%', border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 7, padding: '7px 2px', fontSize: 10.2, fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' },
  section: { borderTop: '1px solid #EEF2F6', padding: '6px 0 5px' },
  sectionTitle: { fontSize: 11, fontWeight: 800, letterSpacing: 0.4, marginBottom: 4 },
  sectionBody: { fontSize: 11.5, lineHeight: 1.65, color: '#455A64' },
  ol: { margin: 0, paddingLeft: 17 },
  ul: { margin: 0, paddingLeft: 16 },
  liveCard: { display: 'grid', gridTemplateColumns: '1fr 1fr 1.1fr', gap: 6, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '7px 9px', marginTop: 4 },
  liveCardCompact: { gridTemplateColumns: '1fr 1fr 1.05fr' },
  liveItem: { display: 'flex', flexDirection: 'column', gap: 2, fontSize: 10, color: '#78909C', minWidth: 0 },
  railBtn: { border: '1px solid #CFD8DC', background: 'rgba(255,255,255,0.92)', color: '#546E7A', borderRadius: 999, padding: '5px 10px', fontSize: 11, cursor: 'pointer', whiteSpace: 'nowrap', boxShadow: '0 1px 4px rgba(38,50,56,0.08)' },
  railOn: { border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', fontWeight: 700 },
  railGo: { border: '1px solid #FB8C00', background: 'rgba(255,243,224,0.95)', color: '#E65100', fontWeight: 700 },
  primary: { width: '100%', border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 8, padding: '10px 8px', fontSize: 13, fontWeight: 700, cursor: 'pointer' },
  busy: { opacity: 0.62, cursor: 'default' },
  footNote: { marginTop: 6, fontSize: 10, color: '#90A4AE', textAlign: 'center' },
}