/**
 * [INPUT]: tags 节点列表与容器宽度
 * [OUTPUT]: 单行 tag 平铺；按实测宽度整颗收纳，溢出以同款胶囊 +N 计数
 * [POS]: components/HoverCard/listTags.tsx
 *
 * [PROTOCOL]:
 * 1. 文件逻辑变更时必须同步更新此 Header
 * 2. 更新后必须上浮检查 HoverCard/list.tsx 消费方
 * 3. Token 使用检查：胶囊背景/文字使用 token；outline 遵循图片描边约定时不在此文件
 */
import * as React from "react"
import { cn } from "../../lib"

/** Line1 tag 间距，对应 Tailwind gap-1 */
export const HOVER_CARD_LIST_TAG_GAP = 4

const tagPillClassName =
  "inline-flex h-4 shrink-0 items-center justify-center whitespace-nowrap rounded-full bg-fill-secondary px-1.5 font-mono text-[11px] leading-4 text-text-secondary"

/**
 * 在可用宽度内计算最多可完整展示的 tag 数量（不含半个 tag）。
 * 若有收起项，会预留对应 `+N` 胶囊宽度与间距。
 */
export function resolveVisibleTagCount(
  tagWidths: readonly number[],
  getPlusNWidth: (hiddenCount: number) => number,
  availableWidth: number,
  gap = HOVER_CARD_LIST_TAG_GAP,
): number {
  const total = tagWidths.length
  if (total === 0 || availableWidth <= 0) return 0

  let allWidth = 0
  for (let index = 0; index < total; index += 1) {
    allWidth += tagWidths[index] + (index > 0 ? gap : 0)
  }
  if (allWidth <= availableWidth) return total

  for (let visible = total - 1; visible >= 0; visible -= 1) {
    const hidden = total - visible
    let width = getPlusNWidth(hidden)
    for (let index = 0; index < visible; index += 1) {
      width += tagWidths[index] + (index > 0 ? gap : 0)
    }
    if (visible > 0) width += gap
    if (width <= availableWidth) return visible
  }

  return 0
}

export function HoverCardListItemTagRow({
  tags,
  className,
}: {
  readonly tags: readonly React.ReactNode[]
  readonly className?: string
}) {
  const containerRef = React.useRef<HTMLDivElement>(null)
  const measureRef = React.useRef<HTMLDivElement>(null)
  const [visibleCount, setVisibleCount] = React.useState(tags.length)

  const recompute = React.useCallback(() => {
    const container = containerRef.current
    const measure = measureRef.current
    if (!container || !measure || tags.length === 0) {
      setVisibleCount(0)
      return
    }

    const availableWidth = container.clientWidth
    const tagWidths = Array.from(
      measure.querySelectorAll<HTMLElement>("[data-measure-tag]"),
      (element) => element.getBoundingClientRect().width,
    )
    const plusWidths = new Map<number, number>()
    measure.querySelectorAll<HTMLElement>("[data-measure-plus]").forEach((element) => {
      const count = Number(element.dataset.measurePlus)
      if (Number.isFinite(count)) {
        plusWidths.set(count, element.getBoundingClientRect().width)
      }
    })

    setVisibleCount(
      resolveVisibleTagCount(
        tagWidths,
        (hiddenCount) => plusWidths.get(hiddenCount) ?? 0,
        availableWidth,
        HOVER_CARD_LIST_TAG_GAP,
      ),
    )
  }, [tags])

  React.useLayoutEffect(() => {
    recompute()
    const container = containerRef.current
    if (!container || typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver(() => recompute())
    observer.observe(container)
    return () => observer.disconnect()
  }, [recompute])

  if (tags.length === 0) return null

  const hiddenCount = Math.max(0, tags.length - visibleCount)
  const visibleTags = tags.slice(0, visibleCount)

  return (
    <div ref={containerRef} className={cn("relative min-w-0", className)}>
      <div
        ref={measureRef}
        aria-hidden
        className="pointer-events-none absolute left-0 top-0 flex h-4 flex-nowrap items-center gap-1 opacity-0"
      >
        {tags.map((item, index) => (
          <span key={`measure-tag-${index}`} data-measure-tag className={tagPillClassName}>
            {item}
          </span>
        ))}
        {tags.map((_, index) => {
          const count = index + 1
          return (
            <span key={`measure-plus-${count}`} data-measure-plus={count} className={tagPillClassName}>
              +{count}
            </span>
          )
        })}
      </div>

      <div
        data-hover-card-list-tags="visible"
        className="flex min-w-0 flex-nowrap items-center gap-1 overflow-hidden"
      >
        {visibleTags.map((item, index) => (
          <span key={`tag-${index}`} className={tagPillClassName}>
            {item}
          </span>
        ))}
        {hiddenCount > 0 ? (
          <span className={tagPillClassName} aria-label={`还有 ${hiddenCount} 个标签`}>
            +{hiddenCount}
          </span>
        ) : null}
      </div>
    </div>
  )
}
