// 通过当前 Document 的显式事件连接 renderer、preload 和独立 React 根；不扫描 DOM 或依赖 ARIA。
const presenceEvent = "qoder-dialog-presence-change"
const requestEvent = "qoder-dialog-presence-request"
const windowControlsPresenceEvent = "qoder-fullscreen-preview-presence-change"
const windowControlsRequestEvent = "qoder-fullscreen-preview-presence-request"

export type DialogLayer =
  | { readonly scope: "window" }
  | { readonly scope: "bounds"; readonly node: Element }

/** 登记已呈现的弹窗、遮罩或下拉菜单；退出动画保留节点期间仍持有登记。 */
export function registerDialogPresence(ownerDocument: Document, hidesWindowControls = false, boundedNode?: Element): () => void {
  const changeEvent = hidesWindowControls ? windowControlsPresenceEvent : presenceEvent
  const replayEvent = hidesWindowControls ? windowControlsRequestEvent : requestEvent
  // getRandomValues 在普通 HTTP 预览中也可用，避免 randomUUID 的安全上下文限制。
  const source = Array.from(globalThis.crypto.getRandomValues(new Uint32Array(4))).join("-")
  const notify = (present: boolean) => {
    // 字符串载荷可以跨 Electron 隔离世界传递，且不包含弹窗内容。
    const EventConstructor = ownerDocument.defaultView?.CustomEvent ?? CustomEvent
    const target = present && boundedNode?.isConnected ? boundedNode : ownerDocument
    target.dispatchEvent(new EventConstructor(changeEvent, {
      bubbles: true,
      composed: true,
      detail: JSON.stringify({ source, present }),
    }))
  }
  const replay = () => notify(true)
  ownerDocument.addEventListener(replayEvent, replay)
  notify(true)
  return () => {
    ownerDocument.removeEventListener(replayEvent, replay)
    notify(false)
  }
}

/**
 * 订阅当前窗口的标准弹窗及下拉菜单呈现状态。已有浮层会立即回放，仅在有/无浮层切换时通知。
 * 登记按 Document 隔离，不要求弹窗和宿主属于同一 React 根或同一份模块实例。
 */
export function subscribeDialogPresence(ownerDocument: Document, onChange: (present: boolean) => void): () => void {
  return subscribePresence(ownerDocument, onChange, presenceEvent, requestEvent)
}

/** 仅订阅要求隐藏窗口按钮的全屏预览；普通弹窗不影响窗口按钮。 */
export function subscribeFullscreenPreviewPresence(ownerDocument: Document, onChange: (present: boolean) => void): () => void {
  return subscribePresence(ownerDocument, onChange, windowControlsPresenceEvent, windowControlsRequestEvent)
}

/** 宿主按实际呈现节点处理局部浮层。模态遮罩和未提供几何的来源依旧作用于当前窗口。 */
export function subscribeDialogLayers(ownerDocument: Document, onChange: (layers: readonly DialogLayer[]) => void): () => void {
  const sources = new Map<string, DialogLayer>()
  let scheduled = false
  let disposed = false
  const publish = () => {
    if (scheduled) return
    scheduled = true
    queueMicrotask(() => {
      scheduled = false
      if (!disposed) onChange(Array.from(sources.values()))
    })
  }
  return subscribePresenceEvents(ownerDocument, presenceEvent, requestEvent, (source, present, event) => {
    if (!present) {
      if (sources.delete(source)) publish()
      return
    }
    const target = event.composedPath()[0]
    const ElementConstructor = ownerDocument.defaultView?.Element
    sources.set(source, ElementConstructor && target instanceof ElementConstructor && target.ownerDocument === ownerDocument
      ? { scope: "bounds", node: target }
      : { scope: "window" })
    publish()
  }, () => {
    disposed = true
    sources.clear()
  })
}

function subscribePresence(ownerDocument: Document, onChange: (present: boolean) => void, presenceEvent: string, requestEvent: string): () => void {
  const sources = new Set<string>()
  let present = false
  let disposed = false
  let releaseQueued = false
  const publish = () => {
    if (disposed) return
    const next = sources.size > 0
    if (present === next) return
    present = next
    onChange(next)
  }
  return subscribePresenceEvents(ownerDocument, presenceEvent, requestEvent, (source, present) => {
    if (present) sources.add(source)
    else sources.delete(source)
    if (sources.size > 0) publish()
    else if (!releaseQueued) {
      // 合并同一提交中的 ref 替换和 StrictMode 清理/重建，避免原生网页短暂恢复。
      releaseQueued = true
      queueMicrotask(() => {
        releaseQueued = false
        publish()
      })
    }
  }, () => {
    disposed = true
    sources.clear()
  })
}

function subscribePresenceEvents(
  ownerDocument: Document,
  presenceEvent: string,
  requestEvent: string,
  callback: (source: string, present: boolean, event: Event) => void,
  dispose: () => void,
): () => void {
  const receive = (event: Event) => {
    const detail: unknown = (event as CustomEvent<unknown>).detail
    if (typeof detail !== "string") return
    let value: { source?: unknown; present?: unknown } | null
    try {
      value = JSON.parse(detail)
    } catch {
      return
    }
    if (value && typeof value.source === "string" && typeof value.present === "boolean") {
      callback(value.source, value.present, event)
    }
  }
  ownerDocument.addEventListener(presenceEvent, receive)
  const EventConstructor = ownerDocument.defaultView?.Event ?? Event
  ownerDocument.dispatchEvent(new EventConstructor(requestEvent))
  return () => {
    ownerDocument.removeEventListener(presenceEvent, receive)
    dispose()
  }
}
