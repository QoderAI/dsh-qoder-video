/**
 * [INPUT]: 文本、行数上限、Tooltip 内容与布局样式
 * [OUTPUT]: 截断时展示全文，有补充说明时可悬停或聚焦查看
 * [POS]: components/Chat/UserQuestion - Header 与 Option 共用的溢出文本原语
 */
import { clsx } from "clsx"
import { useCallback, useLayoutEffect, useRef, useState } from "react"
import type { ReactNode } from "react"
import { Tooltip } from "../../Tooltip"

interface UserQuestionOverflowTextProps {
  children: ReactNode
  tooltipDescription?: string
  className?: string
  textClassName?: string
  contentClassName?: string
  dataSlot?: string
  lines?: 1 | 2 | 3
}

export function UserQuestionOverflowText({
  children,
  tooltipDescription,
  className,
  textClassName,
  contentClassName,
  dataSlot,
  lines = 1,
}: UserQuestionOverflowTextProps) {
  const textRef = useRef<HTMLSpanElement>(null)
  const [isOverflowing, setIsOverflowing] = useState(false)

  const measureOverflow = useCallback(() => {
    const element = textRef.current
    if (!element) return

    setIsOverflowing(
      lines > 1
        ? element.scrollHeight > element.clientHeight + 1
        : element.scrollWidth > element.clientWidth + 1,
    )
  }, [lines])

  useLayoutEffect(() => {
    measureOverflow()
    const resizeObserver = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(measureOverflow)
    if (textRef.current) resizeObserver?.observe(textRef.current)
    return () => resizeObserver?.disconnect()
  }, [children, measureOverflow])

  return (
    <Tooltip
      content={tooltipDescription ? <>
        {isOverflowing && <span className="mb-1 block font-medium">{children}</span>}
        <span className="whitespace-pre-wrap">{tooltipDescription}</span>
      </> : children}
      interactive={!!tooltipDescription}
      placement="top"
      disabled={!isOverflowing && !tooltipDescription}
      className={className}
      contentClassName={clsx("text-left", contentClassName)}
    >
      <span
        ref={textRef}
        data-slot={dataSlot}
        tabIndex={tooltipDescription ? 0 : undefined}
        aria-description={tooltipDescription}
        className={clsx(
          "min-w-0 max-w-full",
          lines === 1
            ? "block truncate"
            : lines === 2
              ? "line-clamp-2 break-words"
              : "line-clamp-3 break-words",
          textClassName,
        )}
        onPointerEnter={measureOverflow}
      >
        {children}
      </span>
    </Tooltip>
  )
}
