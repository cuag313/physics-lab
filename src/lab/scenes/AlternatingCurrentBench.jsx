import React, { useRef, useState } from 'react'
import BuilderSVG from '../simple3d/BuilderSVG.jsx'
import BuilderPalette from '../ui/BuilderPalette.jsx'
import InfoDock from '../ui/InfoDock.jsx'
import { TYPES } from './electricSvgInstruments.js'

/**
 * 交流电的产生与描述 · Tab2 🔧 自己动手（电学第 25 项）
 *
 * 一台 NB 风格 1:1 实物台：器材从右侧器材栏拖进桌面、点接线柱连线、按「摇起来」转飞轮。
 * 与第 17 项「手摇发电机」的区别（避免两台一模一样）：
 *   · 这一课讲「描述」，台面右上带一块【交流电四要素】实时读数卡：
 *     f = 转速（线圈每转一圈电流变向两次，一周一个完整周期）、T = 1/f、
 *     εm = 1.0 V/(r/s) × n、U = εm/√2 ≈ 0.707 εm；
 *   · 器材栏同时给交流款与直流款，摇起来对比「滑环 vs 换向器」的差别。
 */
const RATE = 1.0        // CFG.HANDGEN_V_PER_RS：6 r/s ↔ 6 V 峰值
const K2 = Math.SQRT1_2 // 1/√2

function thumb(type) {
  const t = TYPES[type]
  if (!t) return null
  const svg = t.render({ id: `acp-${type}`, f: 0.4 }, { I: 0, bright: 0.5, frac: 0 })
  return <span dangerouslySetInnerHTML={{ __html: svg }} />
}

export default function AlternatingCurrentBench({ compact }) {
  const builderRef = useRef(null)
  const [spinOn, setSpinOn] = useState(false)
  const [spinSpeed, setSpinSpeed] = useState(5)
  const [wireColor, setWireColor] = useState('#dc2626')

  const em = RATE * spinSpeed
  const T = 1 / spinSpeed

  return (
    <div style={S.wrap}>
      <div style={S.bar}>
        <button
          type="button"
          data-ctrl="ac-spin"
          onClick={() => setSpinOn((v) => !v)}
          style={chip(spinOn, '#16A34A')}
          title="电路接好后按这里，飞轮按右边设定的转速自动转（再按停止）"
        >
          {spinOn ? '⏸ 停止' : '▶ 摇起来'}
        </button>
        <label style={S.lab}>
          转速
          <input
            type="range" min={0.5} max={6} step={0.5} value={spinSpeed}
            onChange={(e) => setSpinSpeed(Number(e.target.value))}
            style={{ width: compact ? 88 : 116, accentColor: '#2563EB' }}
          />
          <b data-role="rps" style={{ minWidth: 44, display: 'inline-block' }}>{spinSpeed.toFixed(1)} r/s</b>
        </label>
        {!compact && (
          <span style={S.tip}>
            {spinOn
              ? `飞轮 ${spinSpeed.toFixed(1)} r/s —— 电流每秒变向 ${(spinSpeed * 2).toFixed(0)} 次，6 r/s 时灯泡最亮`
              : '拖器材到桌面 → 点接线柱连线 → 按「摇起来」或按住飞轮拖'}
          </span>
        )}
        {/* 手机横屏：四要素压成一行，避免与记录卡/提示条抢地方 */}
        {compact && (
          <span data-role="ac-strip" style={S.strip}>
            f <b>{spinSpeed.toFixed(1)}</b>Hz · T <b>{(T * 1000).toFixed(0)}</b>ms · εm <b>{em.toFixed(1)}</b>V · U <b>{(em * K2).toFixed(2)}</b>V ｜ 点「全览」看整桌
          </span>
        )}
      </div>

      <div style={S.stage}>
        {/* 手机横屏：器材栏底部让出「记录 / 全览」浮层的高度，最后几件也能滚出来 */}
        {/* 手机横屏：器材栏让出「记录 / 全览」浮层，『全览』按钮也往左让开器材栏 */}
        {compact && <style>{'.toolbox-list{padding-bottom:72px!important}.mz-tools{right:118px!important}'}</style>}
        <BuilderSVG
          ref={builderRef}
          wireColor={wireColor}
          autoSpin={spinOn}
          spinSpeed={spinSpeed}
          emptyHint="从右侧器材栏拖入「手摇发电机」和用电器，再点接线柱连线"
        />
        <InfoDock
          align="left"
          offset={{ left: 18, top: 8 }}
          purpose="自己把器材拖进桌面搭电路：摇多快电流就多快、灯泡为什么半亮、指针为什么来回摆 —— 都由你的接法和转速决定。"
          steps={[
            '① 拖「手摇发电机」和「灵敏电流计」进桌面（点一下也能加进来）',
            '② 点一个接线柱 → 再点另一个接线柱，把两台接成一个圈。交流款的柱色只是标记，没有固定正负极',
            '③ 按「▶ 摇起来」：2~3 r/s 慢摇时指针以 0 为中心左右摆，一眼看出电流方向在变',
            '④ 把转速从 1 r/s 慢慢调到 6 r/s：看右上角 f、T 怎么跟着变（f = 转速，T = 1/f）',
            '⑤ 换成「手摇发电机（直流）」再摇：换向器把交流整成脉动直流，指针只朝一边偏',
            '⑥ 想换器材：点器材右上角 ✕ 删；点导线浮出红 ✕ 可拆；「重置」清空桌面',
          ]}
          hint={`手摇发电机峰值 εm = 1.0 V/(r/s) × 转速：3 r/s 时 εm = 3 V、有效值 U = εm/√2 ≈ ${(3 * K2).toFixed(1)} V。交流的大小一直在变，说「几伏」一律指有效值 —— 家用 220 V 就是有效值，峰值约 ${(220 / K2).toFixed(0)} V。线圈每转一圈电流变向两次，一个周期刚好转一圈，所以 f（Hz）= 转速（r/s）。`}
          hintTitle="操作说明"
        />
        <BuilderPalette
          side="right"
          items={[
            { type: 'handGenerator', name: '手摇发电机', icon: thumb('handGenerator') },
            { type: 'handGeneratorDC', name: '手摇发电机（直流）', icon: thumb('handGeneratorDC') },
            { type: 'galvanometer', name: '灵敏电流计', icon: thumb('galvanometer') },
            { type: 'bulb6', name: '小灯泡（6 V）', icon: thumb('bulb6') },
            { type: 'switch', name: '开关', icon: thumb('switch') },
            { type: 'voltmeter', name: '电压表', icon: thumb('voltmeter') },
          ]}
          wireColor={wireColor}
          onPickColor={setWireColor}
          onAdd={(type) => { builderRef.current?.add(type) }}
          onDropAt={(type, cx, cy) => { builderRef.current?.addAt(type, cx, cy) }}
          hint="点选或拖到桌面加入"
        />

        {/* 本课独有：交流电四要素实时读数 */}
        {!compact && (
          <div data-role="ac-readout" style={S.readout}>
            <div style={S.rdHead}>交流电四要素</div>
            <div style={S.rdRow}><span>频率 f</span><b style={{ color: '#0E4B86' }}>{spinSpeed.toFixed(1)} Hz</b></div>
            <div style={S.rdRow}><span>周期 T</span><b style={{ color: '#0E4B86' }}>{(T * 1000).toFixed(0)} ms</b></div>
            <div style={S.rdRow}><span>峰值 εm</span><b style={{ color: '#B3261E' }}>{em.toFixed(1)} V</b></div>
            <div style={S.rdRow}><span>有效值 U</span><b style={{ color: '#B3261E' }}>{(em * K2).toFixed(2)} V</b></div>
            <div style={S.rdNote}>每转一圈电流变向 2 次</div>
          </div>
        )}
      </div>
    </div>
  )
}

const chip = (on, color = '#2563EB') => ({
  background: on ? color : '#fff',
  color: on ? '#fff' : '#374151',
  border: `1px solid ${on ? color : '#D0D7DE'}`,
  borderRadius: 8,
  padding: '6px 10px',
  fontSize: 12,
  fontWeight: 600,
  cursor: 'pointer',
  whiteSpace: 'nowrap',
})

const S = {
  wrap: { display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, minWidth: 0, width: '100%' },
  bar: {
    display: 'flex', alignItems: 'center', gap: 12, padding: '8px 12px',
    borderBottom: '1px solid #E5EBF0', background: '#fff', flexWrap: 'nowrap', overflow: 'hidden',
  },
  lab: { display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#374151', whiteSpace: 'nowrap' },
  tip: { fontSize: 12, color: '#6B7280', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  stage: { position: 'relative', display: 'flex', flexDirection: 'row', flex: 1, minHeight: 0, minWidth: 0 },
  readout: {
    position: 'absolute', left: 14, bottom: 54, width: 178, padding: '10px 12px',
    background: 'rgba(255,255,255,0.96)', border: '1px solid #DCE5EA', borderRadius: 10,
    boxShadow: '0 4px 14px rgba(15,40,70,0.08)', pointerEvents: 'none',
  },
  strip: { fontSize: 12, color: '#374151', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
  rdHead: { fontSize: 12, fontWeight: 700, color: '#2C3E50', marginBottom: 6 },
  rdRow: { display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#5A6B77', lineHeight: '20px' },
  rdNote: { marginTop: 4, fontSize: 11, color: '#8A959C' },
}