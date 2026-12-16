import { useState } from 'react'
import { useCompactUI } from '../utils/compactUI'
import NbBoyleLab from './NbBoyleLab'
import NbHeatGasLab from './NbHeatGasLab'

/**
 * NbGasLawLab — 「气体实验定律」Tab2「自己动手」：三定律可切换
 *   ① 玻意耳（等温）    NB AirTempExp 素材 1:1：刻度管 + 压力表，拖活塞测 p、V → p–V / p–1/V 图
 *   ② 查理（等容）      NB SensorTempAndPascal 素材 1:1：带塞试管水浴 + 温度/压强传感器 + NB 玻璃酒精灯 → p–T 图
 *   ③ 盖-吕萨克（等压） 自画写实玻璃筒 + 水浴 + 轻活塞（p = p₀ 不变）→ V–T 图
 * 三条定律的读数口径、数据表、图像配置都来自 gasLawModel.js，6 组数据可逐条对照。
 */

const LAWS = [
  { id: 'boyle', label: '① 玻意耳', full: '① 玻意耳（等温）pV = C' },
  { id: 'charles', label: '② 查理', full: '② 查理（等容）p/T = C' },
  { id: 'gay', label: '③ 盖-吕萨克', full: '③ 盖-吕萨克（等压）V/T = C' },
]

/* 顶栏「重新开始」会让父组件重挂载本组件（key 变化），把所选定律记在模块里，重置后仍停在当前定律 */
let persistedLaw = 'boyle'

export default function NbGasLawLab() {
  const [law, setLaw] = useState(persistedLaw)
  const compact = useCompactUI()
  const pick = (id) => { persistedLaw = id; setLaw(id) }
  return (
    <div style={styles.wrap}>
      <div style={{ ...styles.bar, ...(compact ? styles.barCompact : null) }}>
        {!compact && <span style={styles.barLabel}>自己动手 · 选一个定律：</span>}
        <div style={styles.tabs}>
          {LAWS.map(l => (
            <button
              key={l.id}
              type="button"
              title={l.full}
              style={law === l.id ? styles.tabOn : styles.tab}
              onClick={() => pick(l.id)}
            >
              {compact ? l.label : l.full}
            </button>
          ))}
        </div>
        {!compact && <span style={styles.barHint}>每个定律测 6 组数据 → 连线作图 → 得出结论</span>}
      </div>
      {/* 三个子实验常驻挂载、只显隐切换：切到另一条定律再切回来，已记的数据和图像都还在 */}
      <div style={styles.body}>
        <div style={law === 'boyle' ? styles.slot : styles.slotHidden}><NbBoyleLab active={law === 'boyle'} /></div>
        <div style={law === 'charles' ? styles.slot : styles.slotHidden}>
          <NbHeatGasLab key="charles" variant="charles" active={law === 'charles'} />
        </div>
        <div style={law === 'gay' ? styles.slot : styles.slotHidden}>
          <NbHeatGasLab key="gay" variant="gay" active={law === 'gay'} />
        </div>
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