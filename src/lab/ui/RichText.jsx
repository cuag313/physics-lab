import React from 'react'

/**
 * 轻量知识栏文本：支持 **加粗**、`行内代码`、\n 换行。
 * 不解析 HTML，避免注入；未配对的 ** 会按普通文本显示，由校验脚本提前拦截。
 */
export function RichText({ text, className, style }) {
  if (text == null) return null
  const lines = String(text).split('\n')

  return (
    <span className={className} style={style}>
      {lines.map((line, li) => (
        <React.Fragment key={li}>
          {li > 0 && <br />}
          {line
            .split(/(\*\*[^*]+\*\*|`[^`]+`)/g)
            .map((seg, i) => {
              if (seg.startsWith('**') && seg.endsWith('**') && seg.length >= 4) {
                return <strong key={i}>{seg.slice(2, -2)}</strong>
              }
              if (seg.startsWith('`') && seg.endsWith('`') && seg.length >= 2) {
                return <code key={i}>{seg.slice(1, -1)}</code>
              }
              return <React.Fragment key={i}>{seg}</React.Fragment>
            })}
        </React.Fragment>
      ))}
    </span>
  )
}

export default RichText