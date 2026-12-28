import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import type { ChatInputSuggestionMenuItem } from "./index"

const detailOpenDelay = 360
const truncatedLabelOpenDelay = 500
type PreviewMode = "follow" | "instant"

function hasDetail(item: ChatInputSuggestionMenuItem | undefined) {
  return Boolean(item?.tooltip || item?.renderDetail || item?.detailTitle || item?.detailDescription || item?.detailFooter)
}

/** 只管理临时详情预览；候选选择、键盘导航与数据映射仍由原消费方负责。 */
export function useSuggestionDetailPreview(
  items: readonly ChatInputSuggestionMenuItem[],
  activeIndex: number,
  keyboardDetailOpen: boolean,
  virtualOffsets?: ReadonlyMap<string, number>,
) {
  const anchorRef = useRef<HTMLDivElement>(null)
  const itemRefs = useRef(new Map<string, HTMLButtonElement>())
  const labelPreviewRowRef = useRef<HTMLButtonElement | null>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const [localPreview, setLocalPreview] = useState<{ id: string; mode: PreviewMode } | null>(null)
  const [alignOffset, setAlignOffset] = useState(0)
  const virtualized = virtualOffsets !== undefined
  const candidate = keyboardDetailOpen ? items[activeIndex] : items.find((item) => item.id === localPreview?.id)
  const visibleCandidate = candidate && (!virtualOffsets || virtualOffsets.has(candidate.id)) ? candidate : undefined
  const overflowCandidate = visibleCandidate?.showTruncatedLabel && !hasDetail(visibleCandidate) ? visibleCandidate : undefined
  const [labelClipped, setLabelClipped] = useState(false)
  // 只观察正在预览的标题，面板宽度变化时复用同一行锚点更新提示。
  useLayoutEffect(() => {
    const label = overflowCandidate && itemRefs.current.get(overflowCandidate.id)?.querySelector<HTMLElement>('[data-slot="suggestion-label"]')
    if (!label) {
      setLabelClipped(false)
      return
    }
    const measure = () => setLabelClipped(label.scrollWidth > label.clientWidth)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(label)
    return () => observer.disconnect()
  }, [overflowCandidate, virtualized])
  const tooltip = visibleCandidate?.tooltip || (labelClipped ? overflowCandidate?.label : undefined)
  const item = tooltip || hasDetail(visibleCandidate) ? visibleCandidate : undefined
  const mode: PreviewMode = keyboardDetailOpen ? "instant" : localPreview?.mode ?? "follow"

  const cancelPending = useCallback(() => {
    clearTimeout(timerRef.current)
    timerRef.current = undefined
  }, [])
  const close = useCallback(() => {
    cancelPending()
    labelPreviewRowRef.current = null
    setLocalPreview(null)
  }, [cancelPending])

  useEffect(() => cancelPending, [cancelPending])
  useEffect(() => {
    if (localPreview && virtualOffsets && !virtualOffsets.has(localPreview.id)) close()
  }, [virtualOffsets, localPreview, close])
  useEffect(() => {
    // 高亮更新也会重建候选数组；只要原来的标题行仍挂载，就保留它的全文提示和等待计时。
    if (labelPreviewRowRef.current?.isConnected) return
    close()
  }, [items, close])
  useEffect(() => {
    // 键盘接管后取消鼠标等待，退出键盘详情时不能复活之前的鼠标卡片。
    if (keyboardDetailOpen) close()
  }, [keyboardDetailOpen, activeIndex, close])

  useLayoutEffect(() => {
    const anchor = anchorRef.current
    const row = item ? itemRefs.current.get(item.id) : undefined
    // 行的 offsetParent 是相对定位的内容锚点；不把外层菜单入场缩放算进纵向偏移。
    if (anchor && row) setAlignOffset((item ? virtualOffsets?.get(item.id) ?? 0 : 0) + row.offsetTop)
  }, [item, items, virtualOffsets])

  const preview = (candidate: ChatInputSuggestionMenuItem, mode: PreviewMode) => {
    cancelPending()
    labelPreviewRowRef.current = candidate.showTruncatedLabel ? itemRefs.current.get(candidate.id) ?? null : null
    if (!candidate.showTruncatedLabel && !hasDetail(candidate)) {
      setLocalPreview(null)
      return
    }
    const show = () => {
      if (itemRefs.current.get(candidate.id)?.isConnected) setLocalPreview({ id: candidate.id, mode })
    }
    if (item || mode === "instant") show()
    else timerRef.current = setTimeout(show, candidate.showTruncatedLabel && !hasDetail(candidate) ? truncatedLabelOpenDelay : detailOpenDelay)
  }

  return {
    item,
    tooltip,
    mode,
    alignOffset,
    anchorRef,
    itemRefs,
    preview,
    cancelPending,
    onOpenChange: (open: boolean) => {
      // 原来受控打开的键盘详情也不因指针离开而关闭；首次鼠标打开由候选行计时。
      if (!open && !keyboardDetailOpen) close()
    },
  }
}
