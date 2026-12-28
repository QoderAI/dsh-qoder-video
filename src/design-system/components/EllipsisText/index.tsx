/**
 * [INPUT]: (EllipsisTextProps)
 * [OUTPUT]: (JSX.Element)
 * 支持按实际截断状态与可选悬停延迟展示全文提示。
 * [POS]: components/EllipsisText
 *
 * [PROTOCOL]:
 * 1. 文件逻辑变更时必须同步更新此 Header
 * 2. 更新后必须上浮检查 L2（components/CLAUDE.md）、L1（qoder-design/CLAUDE.md）文档
 * 3. Token 使用检查：所有颜色是否使用 token
 * 4. 类型导出检查：EllipsisTextProps 是否完整导出
 */
import { useCallback, useEffect, useRef, useState, type ReactNode, type CSSProperties } from 'react'
import { Tooltip } from '../Tooltip'

export interface EllipsisTextProps {
  /**
   * 要显示的文本内容
   */
  children: ReactNode
  /**
   * 最大显示行数，超出会显示省略号
   * @default 1
   */
  lines?: number
  /**
   * 容器额外类名
   */
  className?: string
  /**
   * Tooltip 弹出方向
   * @default 'top'
   */
  placement?: 'top' | 'bottom' | 'left' | 'right'
  /**
   * Tooltip 内容额外类名
   */
  tooltipClassName?: string
  /**
   * 自定义 tooltip 内容，默认使用 children
   */
  tooltipContent?: ReactNode
  /**
   * 是否禁用 tooltip
   * @default false
   */
  disabled?: boolean
  /** 鼠标悬停后展示全文提示的延迟，单位毫秒；默认保持立即显示。 */
  delayDuration?: number
  /**
   * 容器行内样式
   */
  style?: CSSProperties
  /**
   * 文本元素的标签类型
   * @default 'span'
   */
  as?: 'span' | 'div' | 'p'
}

/**
 * 超长省略文本组件，当文本溢出时 hover 显示 tooltip
 *
 * 特性：
 * - 自动检测文本是否溢出
 * - 支持单行/多行省略
 * - 仅在文本溢出时显示 tooltip
 * - 自适应容器宽度
 * - 超长内容 tooltip 支持滚动查看
 */
export const EllipsisText = ({
  children,
  lines = 1,
  className = '',
  placement = 'top',
  tooltipClassName = '',
  tooltipContent,
  disabled = false,
  delayDuration = 0,
  style,
  as: Component = 'span',
}: EllipsisTextProps) => {
  const textRef = useRef<HTMLElement>(null)
  const [isOverflowing, setIsOverflowing] = useState(false)

  // 检测文本是否溢出
  const checkOverflow = useCallback(() => {
    const el = textRef.current
    if (!el) return

    let overflowing = false
    if (lines === 1) {
      // 单行省略：比较 scrollWidth 和 clientWidth
      overflowing = el.scrollWidth > el.clientWidth
    } else {
      // 多行省略：比较 scrollHeight 和 clientHeight
      overflowing = el.scrollHeight > el.clientHeight
    }
    setIsOverflowing(overflowing)
  }, [lines])

  // 监听内容变化和窗口 resize
  useEffect(() => {
    checkOverflow()

    const el = textRef.current
    if (!el) return

    const resizeObserver = new ResizeObserver(() => {
      checkOverflow()
    })
    resizeObserver.observe(el)

    window.addEventListener('resize', checkOverflow)

    return () => {
      resizeObserver.disconnect()
      window.removeEventListener('resize', checkOverflow)
    }
  }, [checkOverflow, children])

  // 构建省略样式
  const ellipsisStyle: CSSProperties =
    lines === 1
      ? {
          display: 'block',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
          ...style,
        }
      : {
          overflow: 'hidden',
          display: '-webkit-box',
          WebkitLineClamp: lines,
          WebkitBoxOrient: 'vertical',
          ...style,
        }

  return (
    <Tooltip
      content={tooltipContent ?? children}
      triggerAs={Component === 'span' ? 'span' : 'div'}
      placement={placement}
      contentClassName={tooltipClassName}
      disabled={!isOverflowing || disabled}
      delayDuration={delayDuration}
      interactive
      className={`min-w-0 max-w-full ${className}`.trim()}
    >
      <Component
        ref={textRef as React.RefObject<HTMLSpanElement & HTMLDivElement & HTMLParagraphElement>}
        className={className}
        style={ellipsisStyle}
      >
        {children}
      </Component>
    </Tooltip>
  )
}

EllipsisText.displayName = 'EllipsisText'
