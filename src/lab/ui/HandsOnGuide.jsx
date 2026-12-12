/**
 * HandsOnGuide — Tab2「自己动手」任务条
 *
 * 明确告诉学生要拖哪些器材、按什么顺序搭建、观察什么，
 * 避免进入 Tab2 后只看到一块空白画布。
 *
 * 手机上（紧凑态）默认压成一行：任务一句话 + 「详情」，
 * 因为横屏 390 高时这条提示会把实验区挤掉三分之一。
 */
import { useState } from 'react'
import { useCompactUI } from '../utils/compactUI'

export default function HandsOnGuide({ task, apparatus, tips }) {
  const compact = useCompactUI()
  const [open, setOpen] = useState(false)

  if (compact && !open) {
    return (
      <div style={{ ...styles.wrap, ...styles.wrapCompact }}>
        <span style={styles.badge}>🧩 动手任务</span>
        <span style={styles.taskCompact}>{task}</span>
        {(apparatus || tips) && (
          <button type="button" style={styles.more} onClick={() => setOpen(true)}>详情</button>
        )}
      </div>
    )
  }

  return (
    <div style={styles.wrap}>
      <span style={styles.badge}>🧩 动手任务</span>
      <span style={styles.task}>{task}</span>
      {apparatus && <span style={styles.meta}><b>建议器材：</b>{apparatus}</span>}
      {tips && <span style={styles.meta}><b>提示：</b>{tips}</span>}
      {compact && open && (
        <button type="button" style={styles.more} onClick={() => setOpen(false)}>收起</button>
      )}
    </div>
  )
}

const styles = {
  wrap: {
    flexShrink: 0,
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
    padding: '5px 10px',
    background: '#FFF8E1',
    borderBottom: '1px solid #FFE0B2',
    fontSize: 11,
    color: '#5D4037',
  },
  wrapCompact: {
    gap: 6,
    padding: '3px 8px',
    fontSize: 10.5,
    flexWrap: 'nowrap',
    overflow: 'hidden',
  },
  badge: {
    fontWeight: 700,
    color: '#E65100',
    background: '#FFE0B2',
    borderRadius: 4,
    padding: '2px 6px',
    whiteSpace: 'nowrap',
  },
  task: { color: '#4E342E', fontWeight: 600 },
  taskCompact: {
    flex: '1 1 auto',
    minWidth: 0,
    color: '#4E342E',
    fontWeight: 600,
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  more: {
    flexShrink: 0,
    border: '1px solid #E0B36A',
    background: '#fff',
    color: '#8D6E63',
    borderRadius: 4,
    padding: '1px 7px',
    fontSize: 10,
    cursor: 'pointer',
  },
  meta: { color: '#6D4C41' },
}