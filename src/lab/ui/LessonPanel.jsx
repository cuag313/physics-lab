import { useState } from 'react'
import { useCompactUI } from '../utils/compactUI.js'

/**
 * LessonPanel — 实验教学说明卡
 *
 * Tab1 统一展示四段：实验目的 / 实验原理 / 实验器材 / 注意事项。
 * 默认展开，可收起，避免遮挡演示区。
 */
export default function LessonPanel({
  purpose,
  principle,
  apparatus,
  notes,
  defaultOpen = true,
}) {
  // 手机上默认收起：一行「展开实验说明」，别让说明卡把演示区顶到屏幕外
  const compact = useCompactUI()
  const [open, setOpen] = useState(defaultOpen && !compact)

  if (!open) {
    return (
      <button type="button" style={styles.closed} onClick={() => setOpen(true)}>
        📖 展开实验说明（目的 / 原理 / 器材 / 注意事项）
      </button>
    )
  }

  return (
    <div style={styles.wrap}>
      <div style={styles.head}>
        <span style={styles.title}>📖 实验说明</span>
        <button type="button" style={styles.toggle} onClick={() => setOpen(false)}>收起 ▲</button>
      </div>
      <div style={styles.grid}>
        <section style={styles.cell}>
          <span style={{ ...styles.label, color: '#1565C0' }}>实验目的</span>
          <p style={styles.text}>{purpose}</p>
        </section>
        <section style={styles.cell}>
          <span style={{ ...styles.label, color: '#6A1B9A' }}>实验原理</span>
          <p style={styles.text}>{principle}</p>
        </section>
        <section style={styles.cell}>
          <span style={{ ...styles.label, color: '#2E7D32' }}>实验器材</span>
          <p style={styles.text}>{apparatus}</p>
        </section>
        <section style={styles.cell}>
          <span style={{ ...styles.label, color: '#C62828' }}>注意事项</span>
          <p style={{ ...styles.text, color: '#8E1B1B' }}>{notes}</p>
        </section>
      </div>
    </div>
  )
}

const styles = {
  wrap: {
    flexShrink: 0,
    background: '#fff',
    borderBottom: '1px solid #d8e2ec',
    padding: '5px 10px 7px',
  },
  head: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 3,
  },
  title: { fontSize: 12, fontWeight: 700, color: '#37474F' },
  toggle: {
    border: 'none',
    background: 'transparent',
    color: '#607D8B',
    fontSize: 11,
    cursor: 'pointer',
    padding: '1px 4px',
  },
  grid: {
    display: 'flex',
    gap: 8,
    alignItems: 'stretch',
    flexWrap: 'wrap',
  },
  cell: {
    flex: '1 1 220px',
    minWidth: 180,
    background: '#F8FAFC',
    border: '1px solid #E3EAF2',
    borderRadius: 6,
    padding: '4px 8px 5px',
  },
  label: {
    display: 'block',
    fontSize: 10,
    fontWeight: 700,
    letterSpacing: 0.4,
    marginBottom: 2,
  },
  text: {
    margin: 0,
    fontSize: 11,
    lineHeight: 1.45,
    color: '#455A64',
  },
  closed: {
    flexShrink: 0,
    width: '100%',
    textAlign: 'left',
    border: 'none',
    borderBottom: '1px solid #d8e2ec',
    background: '#EEF6FF',
    color: '#1a5a8a',
    fontSize: 12,
    padding: '7px 12px',
    cursor: 'pointer',
  },
}

