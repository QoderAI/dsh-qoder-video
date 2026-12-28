/** 恢复受控光标的可见性；只调整最近的实际滚动容器，不把外层页面一起滚动。 */
export function revealEditorCaret(editor: HTMLElement): void {
  const document = editor.ownerDocument
  const view = document.defaultView
  const selection = document.getSelection()
  if (
    !view ||
    document.activeElement !== editor ||
    !selection?.isCollapsed ||
    !selection.focusNode ||
    !editor.contains(selection.focusNode)
  )
    return

  for (
    let container: HTMLElement | null = editor;
    container && container !== document.body && container !== document.documentElement;
    container = container.parentElement
  ) {
    if (container.clientHeight <= 0 || container.scrollHeight <= container.clientHeight) continue
    const style = view.getComputedStyle(container)
    if (style.overflowY !== "auto" && style.overflowY !== "scroll") continue
    const caret = getCaretRect(document, selection)
    if (!caret) return
    const bounds = container.getBoundingClientRect()
    const top = bounds.top + container.clientTop
    const bottom = top + container.clientHeight
    // 使用容器既有内边距留出阅读空间；不依赖 Composer 的尺寸或设计 Token。
    const safeTop = top + (Number.parseFloat(style.paddingTop) || 0)
    const safeBottom = bottom - (Number.parseFloat(style.paddingBottom) || 0)
    const delta = caret.top < safeTop ? caret.top - safeTop : caret.bottom > safeBottom ? caret.bottom - safeBottom : 0
    if (delta) {
      container.scrollTop = Math.max(
        0,
        Math.min(container.scrollHeight - container.clientHeight, container.scrollTop + delta),
      )
    }
    return
  }
}

function getCaretRect(document: Document, selection: Selection): DOMRect | undefined {
  const node = selection.focusNode!
  const offset = selection.focusOffset
  const range = document.createRange()
  range.setStart(node, offset)
  range.collapse(true)
  const caret = Array.from(range.getClientRects()).find((rect) => rect.height > 0)
  if (caret) return caret

  // Chromium 在 DOM 重建后可能把光标放在元素子节点边界，此时折叠 Range 没有行盒。
  // 读取相邻内容的首/末行作为兜底，不插入测量节点，也不改变真实选择区。
  const previous = offset > 0
  if (node.nodeType === Node.TEXT_NODE) {
    const length = node.textContent?.length ?? 0
    if (!length) return undefined
    range.setStart(node, previous ? offset - 1 : 0)
    range.setEnd(node, previous ? offset : 1)
  } else {
    const adjacent = node.childNodes[previous ? offset - 1 : 0]
    if (!adjacent) return undefined
    range.selectNode(adjacent)
  }
  const rects = Array.from(range.getClientRects()).filter((rect) => rect.height > 0)
  return previous ? rects.at(-1) : rects[0]
}
