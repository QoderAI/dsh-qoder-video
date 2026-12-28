import { useEffect, useLayoutEffect, useRef } from "react"
import { Scrollbar } from "../../Scrollbar"
import type { ChatInputSuggestionMenuItem } from "./index"

/** 建议详情（含消费方自定义预览）独立限高；滚动条靠卡片边缘、文字单独留白，来源固定在滚动区外。 */
export function SuggestionDetailContent({ item }: { readonly item: ChatInputSuggestionMenuItem }) {
  const hasBody = Boolean(item.renderDetail || item.detailTitle || item.detailDescription)
  const layoutRef = useRef<HTMLDivElement>(null)
  const sourceRef = useRef<HTMLParagraphElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const viewport = scrollRef.current
    if (!viewport) return
    const keepWheelInDetail = (event: WheelEvent) => {
      if (event.ctrlKey) return
      // 详情通过 Portal 挂载在 Dialog 外，需和候选列表一样隔离外层滚动锁。
      // 同时取消默认滚动，避免非 Dialog 场景被浏览器再滚动一次；保留缩放手势。
      event.stopPropagation()
      event.preventDefault()
      const unit = event.deltaMode === 1 ? 20 : event.deltaMode === 2 ? viewport.clientHeight : 1
      viewport.scrollTop += event.deltaY * unit
    }
    viewport.addEventListener("wheel", keepWheelInDetail, { passive: false })
    return () => viewport.removeEventListener("wheel", keepWheelInDetail)
  }, [hasBody])

  useLayoutEffect(() => {
    const layout = layoutRef.current
    const source = sourceRef.current
    if (!layout) return
    layout.style.removeProperty("--suggestion-detail-source-height")
    if (!source || !hasBody) return
    // 来源可能换行，用实际布局高度扣除固定区域，避免写死行数或修改 Scrollbar 的通用结构。
    const updateSourceHeight = () => {
      layout.style.setProperty("--suggestion-detail-source-height", `${source.offsetHeight + 8}px`)
    }
    updateSourceHeight()
    const observer = new ResizeObserver(updateSourceHeight)
    observer.observe(source)
    return () => observer.disconnect()
  }, [hasBody, item.detailFooter])

  return (
    <div
      ref={layoutRef}
      className="space-y-2"
      data-chat-input-suggestion-detail-layout
    >
      {hasBody ? (
        <Scrollbar
          ref={scrollRef}
          overlay
          edgeFade
          scrollbarVisibility="auto"
          // 整卡预算扣除上下内边距 24px、边框 2px，以及实际来源区（含间距）。
          maxHeight="max(0px, calc(min(240px, var(--radix-hover-card-content-available-height, calc(100vh - 24px))) - 26px - var(--suggestion-detail-source-height, 0px)))"
          className="overscroll-contain"
          data-chat-input-suggestion-detail-scroll
        >
          {/* 滚动条贴卡片内边缘，文字独立保留 12px 留白，避免被 6px 滑块覆盖。 */}
          {item.renderDetail ? (
            <div className="px-3">{item.renderDetail()}</div>
          ) : (
            <div className="space-y-2 px-3 [overflow-wrap:anywhere]">
              {item.detailTitle ? <p className="m-0 text-sm font-medium text-text">{item.detailTitle}</p> : null}
              {item.detailDescription ? (
                <p className="m-0 whitespace-pre-wrap text-xs leading-5 text-text-secondary">
                  {item.detailDescription}
                </p>
              ) : null}
            </div>
          )}
        </Scrollbar>
      ) : null}
      {item.detailFooter ? (
        <p ref={sourceRef} className="m-0 break-all px-3 text-[11px] leading-4 text-text-quaternary" data-chat-input-suggestion-detail-source>
          {item.detailFooter}
        </p>
      ) : null}
    </div>
  )
}
