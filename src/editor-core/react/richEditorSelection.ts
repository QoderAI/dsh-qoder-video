import type { EditorSelection } from "../editorTypes.js"
import type { RichEditorPositionIndex } from "./richEditorPositionIndex.js"

export function selectAllEditorContents(editor: HTMLElement): void {
  const selection = window.getSelection()
  if (!selection) return
  const range = document.createRange()
  range.selectNodeContents(editor)
  selection.removeAllRanges()
  selection.addRange(range)
}

export function getSelectionOffsets(
  root: HTMLElement,
  positionIndex?: RichEditorPositionIndex,
): EditorSelection | undefined {
  const selection = window.getSelection()
  if (!selection || selection.rangeCount === 0) return undefined
  const indexed = positionIndex?.isValid === true
  let anchor = indexed
    ? positionIndex.offsetFromDom(selection.anchorNode, selection.anchorOffset)
    : getNodeOffset(root, selection.anchorNode, selection.anchorOffset)
  let focus = selection.isCollapsed
    ? anchor
    : indexed
      ? positionIndex.offsetFromDom(selection.focusNode, selection.focusOffset)
      : getNodeOffset(root, selection.focusNode, selection.focusOffset)
  if (anchor === undefined || focus === undefined) return undefined
  if (!selection.isCollapsed) {
    const forward = isDomSelectionForward(selection)
    const anchorToken = indexed
      ? positionIndex.inlineTokenForNode(selection.anchorNode)
      : findInlineToken(root, selection.anchorNode)
    const focusToken = indexed
      ? positionIndex.inlineTokenForNode(selection.focusNode)
      : findInlineToken(root, selection.focusNode)
    const atomicAnchor = anchorToken
      ? indexed
        ? positionIndex.inlineTokenBoundary(anchorToken, forward ? "start" : "end")
        : getInlineTokenBoundaryOffset(root, anchorToken, forward ? "start" : "end")
      : undefined
    const atomicFocus = focusToken
      ? indexed
        ? positionIndex.inlineTokenBoundary(focusToken, forward ? "end" : "start")
        : getInlineTokenBoundaryOffset(root, focusToken, forward ? "end" : "start")
      : undefined
    if (atomicAnchor !== undefined) anchor = atomicAnchor
    if (atomicFocus !== undefined) focus = atomicFocus
  }
  return { anchor, focus }
}

function findInlineToken(root: HTMLElement, node: Node | null): HTMLElement | undefined {
  const element = node instanceof Element ? node : node?.parentElement
  const token = element?.closest<HTMLElement>("[data-editor-inline-token]")
  return token && root.contains(token) ? token : undefined
}

function getInlineTokenBoundaryOffset(
  root: HTMLElement,
  token: HTMLElement,
  boundary: "start" | "end",
): number | undefined {
  return getNodeOffset(root, token, boundary === "start" ? 0 : token.childNodes.length)
}

function isDomSelectionForward(selection: Selection): boolean {
  const { anchorNode, focusNode } = selection
  if (!anchorNode || !focusNode) return true
  const anchorRange = document.createRange()
  const focusRange = document.createRange()
  anchorRange.setStart(anchorNode, selection.anchorOffset)
  anchorRange.collapse(true)
  focusRange.setStart(focusNode, selection.focusOffset)
  focusRange.collapse(true)
  return anchorRange.compareBoundaryPoints(Range.START_TO_START, focusRange) <= 0
}

function getNodeOffset(root: HTMLElement, node: Node | null, offset: number): number | undefined {
  if (!node || (!root.contains(node) && node !== root)) return undefined
  let logicalOffset = 0

  const visit = (current: Node): boolean => {
    if (current === node) {
      logicalOffset += getLogicalBoundaryOffset(current, offset)
      return true
    }
    if (current instanceof HTMLElement && current.dataset.editorInlineToken !== undefined) {
      if (current.contains(node)) {
        // 折叠光标落在原子 Token 内部时吸附到最近的可见边界。
        const visualOffset = getDescendantTextBoundaryOffset(current, node, offset)
        const visualLength = getDomTextLength(current)
        if (visualOffset === undefined || visualOffset > visualLength / 2) {
          logicalOffset += getLogicalNodeLength(current)
        }
        return true
      }
      logicalOffset += getLogicalNodeLength(current)
      return false
    }
    if (current.nodeType === Node.TEXT_NODE) {
      logicalOffset += getLogicalTextLength(current as Text)
      return false
    }
    for (const child of current.childNodes) {
      if (visit(child)) return true
    }
    return false
  }

  return visit(root) ? logicalOffset : undefined
}

function getDescendantTextBoundaryOffset(root: Node, target: Node, offset: number): number | undefined {
  let result: number | undefined
  let textOffset = 0
  const visit = (current: Node): boolean => {
    if (isDomTextIgnored(current) && current !== target) return false
    if (current === target) {
      if (current.nodeType === Node.TEXT_NODE) {
        result = textOffset + Math.max(0, Math.min(offset, (current as Text).data.length))
      } else {
        const boundary = Math.max(0, Math.min(offset, current.childNodes.length))
        let localOffset = 0
        for (let index = 0; index < boundary; index += 1) {
          const child = current.childNodes[index]
          if (child) localOffset += getDomTextLength(child)
        }
        result = textOffset + localOffset
      }
      return true
    }
    if (current.nodeType === Node.TEXT_NODE) {
      textOffset += (current as Text).data.length
      return false
    }
    for (const child of current.childNodes) {
      if (visit(child)) return true
    }
    return false
  }
  visit(root)
  return result
}

function getDomTextLength(node: Node): number {
  if (isDomTextIgnored(node)) return 0
  if (node.nodeType === Node.TEXT_NODE) return (node as Text).data.length
  let length = 0
  for (const child of node.childNodes) length += getDomTextLength(child)
  return length
}

function isDomTextIgnored(node: Node): boolean {
  return node instanceof HTMLElement && node.getAttribute("aria-hidden") === "true"
}

function getLogicalBoundaryOffset(node: Node, offset: number): number {
  if (node.nodeType === Node.TEXT_NODE) {
    const text = node as Text
    return getLogicalTextLength(text, Math.max(0, Math.min(offset, text.data.length)))
  }
  if (node instanceof HTMLElement && node.dataset.editorInlineToken !== undefined) {
    return offset <= 0 ? 0 : getLogicalNodeLength(node)
  }
  let logicalOffset = 0
  const boundary = Math.max(0, Math.min(offset, node.childNodes.length))
  for (let index = 0; index < boundary; index += 1) {
    const child = node.childNodes[index]
    if (child) logicalOffset += getLogicalNodeLength(child)
  }
  return logicalOffset
}

function getLogicalNodeLength(node: Node): number {
  if (node instanceof HTMLElement && node.dataset.editorInlineToken !== undefined) {
    return (node.dataset.editorInlineTokenSource ?? node.textContent ?? "").length
  }
  if (node.nodeType === Node.TEXT_NODE) return getLogicalTextLength(node as Text)
  let length = 0
  for (const child of node.childNodes) length += getLogicalNodeLength(child)
  return length
}

function getLogicalTextLength(node: Text, end = node.data.length): number {
  const value = node.data.slice(0, end)
  return node.parentElement?.closest('[data-editor-offset-ignored="true"]')
    ? value.replaceAll("\u200B", "").length
    : value.length
}

export function stripIgnoredEditorOffsetCharacters(root: ParentNode): void {
  for (const ignored of root.querySelectorAll<HTMLElement>('[data-editor-offset-ignored="true"]')) {
    // 只移除锚点自身的零宽字符；如果用户正好在锚点中键入，真实输入仍需进入文档。
    ignored.textContent = (ignored.textContent ?? "").replaceAll("\u200B", "")
  }
}

export function setSelectionOffsets(
  root: HTMLElement,
  selection: EditorSelection,
  positionIndex?: RichEditorPositionIndex,
): boolean {
  const indexed = positionIndex?.isValid === true
  const anchor = indexed ? positionIndex.positionFromOffset(selection.anchor) : findTextPosition(root, selection.anchor)
  const focus =
    selection.anchor === selection.focus
      ? anchor
      : indexed
        ? positionIndex.positionFromOffset(selection.focus)
        : findTextPosition(root, selection.focus)
  if (!anchor || !focus) return false
  const browserSelection = window.getSelection()
  if (!browserSelection) return false
  if (selection.anchor === selection.focus) {
    // 折叠光标直接写入已解析的端点，避免先清空 Selection 再创建和扩展同一点。
    browserSelection.collapse(anchor.node, anchor.offset)
    return true
  }
  browserSelection.removeAllRanges()
  const range = document.createRange()
  range.setStart(anchor.node, anchor.offset)
  range.collapse(true)
  browserSelection.addRange(range)
  if (browserSelection.extend) browserSelection.extend(focus.node, focus.offset)
  return true
}

function findTextPosition(root: HTMLElement, offset: number): { node: Node; offset: number } {
  const emptyCaret = root.querySelector<HTMLElement>('[data-editor-empty-caret="true"]')
  if (offset === 0 && emptyCaret?.firstChild) {
    return { node: emptyCaret.firstChild, offset: emptyCaret.firstChild.textContent?.length ?? 0 }
  }
  const trailingLine = root.querySelector<HTMLElement>('[data-editor-trailing-line-break="true"]')
  if (Number(trailingLine?.dataset.editorTrailingLineBreakOffset) === offset && trailingLine?.firstChild) {
    return { node: trailingLine.firstChild, offset: trailingLine.firstChild.textContent?.length ?? 0 }
  }
  const betweenTokenCaret = root.querySelector<HTMLElement>(
    `[data-editor-between-token-caret="true"][data-editor-between-token-caret-offset="${offset}"]`,
  )
  if (betweenTokenCaret?.firstChild) {
    return { node: betweenTokenCaret.firstChild, offset: betweenTokenCaret.firstChild.textContent?.length ?? 0 }
  }
  const linkStartCaret = root.querySelector<HTMLElement>(
    `[data-editor-link-start-caret="true"][data-editor-link-start-caret-offset="${offset}"]`,
  )
  if (linkStartCaret?.firstChild) {
    return { node: linkStartCaret.firstChild, offset: linkStartCaret.firstChild.textContent?.length ?? 0 }
  }
  const trailingCaret = root.querySelector<HTMLElement>('[data-editor-trailing-token-caret="true"]')
  if (Number(trailingCaret?.dataset.editorTrailingTokenCaretOffset) === offset && trailingCaret?.firstChild) {
    return { node: trailingCaret.firstChild, offset: trailingCaret.firstChild.textContent?.length ?? 0 }
  }
  const tokenBoundary = findInlineTokenBoundary(root, offset)
  if (tokenBoundary) return tokenBoundary
  let visibleOffset = Math.max(0, offset)
  for (const token of root.querySelectorAll<HTMLElement>("[data-editor-inline-token]")) {
    const start = Number(token.dataset.editorInlineTokenStart)
    const end = Number(token.dataset.editorInlineTokenEnd)
    if (!Number.isFinite(start) || !Number.isFinite(end) || start >= offset) continue
    visibleOffset -= end - start - (token.textContent ?? "").length
  }
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  let remaining = visibleOffset
  let lastText: Text | undefined
  while (walker.nextNode()) {
    const node = walker.currentNode as Text
    const logicalData = node.parentElement?.closest('[data-editor-offset-ignored="true"]')
      ? node.data.replaceAll("\u200B", "")
      : node.data
    if (!logicalData.length) continue
    lastText = node
    if (remaining <= logicalData.length) {
      if (logicalData === node.data) return { node, offset: remaining }
      let logicalOffset = 0
      let domOffset = 0
      while (domOffset < node.data.length && logicalOffset < remaining) {
        if (node.data[domOffset] !== "\u200B") logicalOffset += 1
        domOffset += 1
      }
      return { node, offset: domOffset }
    }
    remaining -= logicalData.length
  }
  return lastText ? { node: lastText, offset: lastText.data.length } : { node: root, offset: 0 }
}

function findInlineTokenBoundary(root: HTMLElement, offset: number): { node: Node; offset: number } | undefined {
  for (const token of root.querySelectorAll<HTMLElement>("[data-editor-inline-token]")) {
    const start = Number(token.dataset.editorInlineTokenStart)
    const end = Number(token.dataset.editorInlineTokenEnd)
    const parent = token.parentNode
    if (!Number.isFinite(start) || !Number.isFinite(end) || !parent || offset < start || offset > end) continue
    const tokenIndex = Array.prototype.indexOf.call(parent.childNodes, token) as number
    if (tokenIndex < 0) continue
    if (offset <= (start + end) / 2) {
      const previousText = findEditableTextBefore(root, token)
      if (previousText) return { node: previousText, offset: previousText.data.length }
    }
    return {
      node: parent,
      offset: tokenIndex + (offset > (start + end) / 2 ? 1 : 0),
    }
  }
  return undefined
}

function findEditableTextBefore(root: HTMLElement, node: Node): Text | undefined {
  let current: Node | null = node
  while (current && current !== root) {
    let sibling = current.previousSibling
    while (sibling) {
      const text = lastEditableText(sibling)
      if (text) return text
      sibling = sibling.previousSibling
    }
    current = current.parentNode
  }
  return undefined
}

function lastEditableText(root: Node): Text | undefined {
  if (root.nodeType === Node.TEXT_NODE) return root as Text
  if (!(root instanceof Element)) return undefined
  if (root.closest("[data-editor-inline-token], [data-editor-offset-ignored]")) return undefined
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  let last: Text | undefined
  while (walker.nextNode()) last = walker.currentNode as Text
  return last
}
