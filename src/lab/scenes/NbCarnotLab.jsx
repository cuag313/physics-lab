import { useState } from 'react'
import { useCompactUI } from '../utils/compactUI'
import { CARNOT } from './carnotModel'
import NbCarnotBench from './NbCarnotBench'

/**
 * NbCarnotLab — 「卡诺循环与热机效率」Tab2「自己动手」容器
 *   高温热源 T₁ 可选 400 K（127 ℃）/ 500 K（227 ℃）/ 600 K（327 ℃），低温热源固定 T₂ = 300 K（27 ℃）。
 *   换 T₁ 会整块重挂载 NbCarnotBench（循环几何随 T₁ 变化，重新走一个循环）；
 *   已完成的效率记录 runs 存在本容器里，切换 T₁ 后仍保留，方便比较不同热源温度下的效率。
 * 顶部「重置」会让父组件换 key 重挂载本组件，把所选 T₁ 记在模块里，重置后仍停在当前温度。
 */

const OPTIONS = CARNOT.T1_LIST.map(T1 => ({
  T1,
  label: `${T1} K`,
  full: `T₁ = ${T1} K（${T1 - 273} ℃）`,
}))

let persistedT1 = CARNOT.T1_DEFAULT

export default function NbCarnotLab() {
  const [T1, setT1] = useState(persistedT1)
  const [runs, setRuns] = useState([])
  const compact = useCompactUI()
  const pick = (v) => { persistedT1 = v; setT1(v) }
  const onFinish = (sum) => {
    setRuns(prev => [...prev.filter(r => r.T1 !== sum.T1), sum].sort((a, b) => a.T1 - b.T1))
  }
  return (
    <div className="nbcl" style={styles.wrap}>
      <div style={{ ...styles.bar, ...(compact ? styles.barCompact : null) }}>
        {!compact && <span style={styles.barLabel}>自己动手 · 高温热源 T₁：</span>}
        <div style={styles.tabs}>
          {OPTIONS.map(o => (
            <button
              key={o.T1}
              type="button"
              title={o.full}
              style={T1 === o.T1 ? styles.tabOn : styles.tab}
              onClick={() => pick(o.T1)}
            >
              {compact ? o.label : o.full}
            </button>
          ))}
        </div>
        {!compact && <span style={styles.barHint}>低温热源 T₂ = 300 K（27 ℃）不变 · 走完 4 个过程 → 求效率 η = W净/Q₁</span>}
      </div>
      <div style={styles.body}>
        <NbCarnotBench key={T1} T1={T1} runs={runs} onFinish={onFinish} active />
      </div>
    </div>
  )
}

const styles = {
  wrap: { display: 'flex', flexDirection: 'column', width: '100%', height: '100%', minHeight: 0, background: '#F6FAFC' },
  bar: {
    flex: '0 0 auto',
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '6px 12px 6px 118px',
    background: '#fff',
    borderBottom: '1px solid #DDE5ED',
    minWidth: 0,
  },
  barCompact: { padding: '4px 8px 4px 104px', gap: 5 },
  barLabel: { fontSize: 11.5, fontWeight: 800, color: '#546E7A', whiteSpace: 'nowrap' },
  tabs: { display: 'flex', gap: 6, minWidth: 0, flexWrap: 'wrap' },
  tab: {
    border: '1px solid #CFD8DC',
    background: '#FAFCFE',
    color: '#546E7A',
    borderRadius: 999,
    padding: '5px 12px',
    fontSize: 12,
    fontWeight: 600,
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  },
  tabOn: {
    border: '1px solid #1565C0',
    background: '#E3F2FD',
    color: '#0D47A1',
    borderRadius: 999,
    padding: '5px 12px',
    fontSize: 12,
    fontWeight: 800,
    cursor: 'pointer',
    whiteSpace: 'nowrap',
    boxShadow: '0 1px 0 rgba(21,101,192,0.18)',
  },
  barHint: { marginLeft: 'auto', fontSize: 10.5, color: '#90A4AE', whiteSpace: 'nowrap' },
  body: { flex: '1 1 auto', minHeight: 0, position: 'relative', display: 'flex' },
}