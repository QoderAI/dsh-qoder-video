const RICH_EDITOR_SLOW_OPERATION_THRESHOLD_MS = 8
const MAX_RETAINED_MEASURES = 50
const measureCounts = new Map<string, number>()

export type RichEditorSelectionSynchronizationReason =
  | "imperative-focus"
  | "layout-effect"
  | "selectionchange-resync"
  | "command-document-start"
  | "command-select-all"
  | "normalize-browser-selection"
  | "arrow-collapse"
  | "inline-token-move"

export interface RichEditorSelectionPerformanceDetail {
  readonly reason: RichEditorSelectionSynchronizationReason
  readonly selectionCollapsed: boolean
  readonly domNodeCount: number
  readonly linkStartCaretCount: number
  readonly positionSegmentCount?: number
  readonly positionIndexGeneration?: number
}

export interface RichEditorDomPerformanceDetail {
  readonly domNodeCount: number
  readonly projectionRebuilt?: boolean
}

/**
 * 只保留明显侵占一帧预算的编辑器选择检查，并限制 User Timing 缓冲区大小。
 * Why: 选择变化是高频路径，逐次记录会反向制造卡顿；8ms 足以捕获需要进一步剖析的慢检查。
 * Side Effects: 向浏览器 User Timing 写入不含正文与标识符的聚合详情；不支持 Performance API 时静默跳过。
 */
export function measureRichEditorSelectionOperation<T>(
  reason: RichEditorSelectionSynchronizationReason,
  operation: () => T,
  detail: () => Omit<RichEditorSelectionPerformanceDetail, "reason">,
): T {
  if (typeof performance === "undefined" || typeof performance.now !== "function") return operation()
  const startedAt = performance.now()
  const result = operation()
  const endedAt = performance.now()
  if (endedAt - startedAt < RICH_EDITOR_SLOW_OPERATION_THRESHOLD_MS || typeof performance.measure !== "function") {
    return result
  }

  const name = "qoder.rich-editor.selection-sync"
  try {
    const count = measureCounts.get(name) ?? 0
    if (count >= MAX_RETAINED_MEASURES && typeof performance.clearMeasures === "function") {
      performance.clearMeasures(name)
      measureCounts.set(name, 0)
    }
    performance.measure(name, {
      start: startedAt,
      end: endedAt,
      detail: { reason, ...detail() },
    })
    measureCounts.set(name, (measureCounts.get(name) ?? 0) + 1)
  } catch {
    // User Timing 是诊断旁路，不得影响输入、选区或焦点语义。
  }
  return result
}

/**
 * 记录明显超出单帧预算的 DOM 投影或光标布局读取；快速路径不创建 measure，也不额外扫描 DOM。
 * Side Effects: 慢操作向 User Timing 写入不含正文的节点数量和投影重建状态。
 */
export function measureRichEditorDomOperation<T>(
  operationName: "dom-projection" | "caret-reveal",
  operation: () => T,
  detail: () => RichEditorDomPerformanceDetail,
): T {
  if (typeof performance === "undefined" || typeof performance.now !== "function") return operation()
  const startedAt = performance.now()
  const result = operation()
  const endedAt = performance.now()
  if (endedAt - startedAt < RICH_EDITOR_SLOW_OPERATION_THRESHOLD_MS || typeof performance.measure !== "function") {
    return result
  }

  const name = `qoder.rich-editor.${operationName}`
  try {
    const count = measureCounts.get(name) ?? 0
    if (count >= MAX_RETAINED_MEASURES && typeof performance.clearMeasures === "function") {
      performance.clearMeasures(name)
      measureCounts.set(name, 0)
    }
    performance.measure(name, { start: startedAt, end: endedAt, detail: detail() })
    measureCounts.set(name, (measureCounts.get(name) ?? 0) + 1)
  } catch {
    // User Timing 是诊断旁路，不得影响输入、选区或焦点语义。
  }
  return result
}
