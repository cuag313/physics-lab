import { useState } from 'react'
import { useCompactUI } from '../utils/compactUI'
import NbFirstLawBench from './NbFirstLawBench'

/**
 * NbFirstLawLab — 「热力学第一定律」Tab2「自己动手」：四个过程可切换
 *   ① 绝热压缩 adiabatic  ：绝热套 Q = 0，向下拖活塞 → Q = 0、ΔU = W
 *   ② 等容加热 isochoric  ：活塞锁定 W = 0，电热板加热 → ΔU = Q
 *   ③ 等压膨胀 isobaric   ：轻活塞 p = 100 kPa 不变，加热膨胀 → ΔU = Q + W（W < 0）
 *   ④ 等温压缩 isothermal ：浸在 27 ℃ 恒温槽中缓慢压缩 → ΔU = 0，Q = −W
 * 四个子实验常驻挂载、只显隐切换：切走再切回来，已记的数据和图像都还在。
 * 读数口径 / 数据表 / U–T 图全部来自 thermoFirstModel.js。
 */

const PROCS = [
  { id: 'adiabatic', label: '① 绝热', full: '① 绝热压缩 Q = 0' },
  { id: 'isochoric', label: '② 等容', full: '② 等容加热 W = 0' },
  { id: 'isobaric', label: '③ 等压', full: '③ 等压膨胀 p = p₀' },
  { id: 'isothermal', label: '④ 等温', full: '④ 等温压缩 ΔU = 0' },
]

/* 顶部「重新开始」会让父组件换 key 重挂载本组件，把所选过程记在模块里，重置后仍停在当前过程 */
let persistedProc = 'adiabatic'

export default function NbFirstLawLab() {
  const [proc, setProc] = useState(persistedProc)
  const compact = useCompactUI()
  const pick = (id) => { persistedProc = id; setProc(id) }
  return (
    <div style={styles.wrap}>
      <div style={{ ...styles.bar, ...(compact ? styles.barCompact : null) }}>
        {!compact && <span style={styles.barLabel}>自己动手 · 选一个过程：</span>}
        <div style={styles.tabs}>
          {PROCS.map(p => (
            <button
              key={p.id}
              type="button"
              title={p.full}
              style={proc === p.id ? styles.tabOn : styles.tab}
              onClick={() => pick(p.id)}
            >
              {compact ? p.label : p.full}
            </button>
          ))}
        </div>
        {!compact && <span style={styles.barHint}>每个过程 6 组数据 → U–T 作图 → 验证 ΔU = Q + W</span>}
      </div>
      {/* 四个子实验常驻挂载、只显隐切换：切到另一过程再切回来，已记的数据和图像都还在 */}
      <div style={styles.body}>
        {PROCS.map(p => (
          <div key={p.id} style={proc === p.id ? styles.slot : styles.slotHidden}>
            <NbFirstLawBench variant={p.id} active={proc === p.id} />
          </div>
        ))}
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
  slot: { flex: '1 1 auto', minWidth: 0, minHeight: 0, display: 'flex' },
  slotHidden: { display: 'none' },
}