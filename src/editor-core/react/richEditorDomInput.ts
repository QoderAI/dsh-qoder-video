import type { EditorDocumentSnapshot, EditorSelection } from "../editorTypes.js"
import { normalizeEditorNewlines, normalizeEditorTextSelection } from "../editorTextNormalization.js"
import { stripIgnoredEditorOffsetCharacters } from "./richEditorSelection.js"

export function readEditorText(editor: HTMLElement): string {
  const controlledText = readControlledEditorText(editor)
  if (controlledText !== undefined) return controlledText

  if (!editor.querySelector("[data-editor-inline-token], [data-editor-offset-ignored]")) {
    return readRenderedEditorText(editor)
  }

  const clone = editor.cloneNode(true) as HTMLElement
  clone.removeAttribute("contenteditable")
  clone.setAttribute("aria-hidden", "true")
  clone.querySelectorAll<HTMLElement>('[data-editor-link-favicon="true"]').forEach((element) => element.remove())
  stripIgnoredEditorOffsetCharacters(clone)
  for (const token of clone.querySelectorAll<HTMLElement>("[data-editor-inline-token]")) {
    token.replaceWith(document.createTextNode(token.dataset.editorInlineTokenSource ?? token.textContent ?? ""))
  }
  const trailingLineBreak = clone.querySelector<HTMLElement>("[data-editor-trailing-line-break]")
  if (trailingLineBreak && !(trailingLineBreak.textContent ?? "")) trailingLineBreak.remove()
  // innerText 只有进入渲染树后才会保留 contenteditable 产生的块级换行。
  clone.style.cssText =
    "position:fixed;left:-100000px;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none;white-space:pre-wrap;"
  document.body.append(clone)
  const value = readRenderedEditorText(clone)
  clone.remove()
  return value
}

function readControlledEditorText(editor: HTMLElement): string | undefined {
  const parts: string[] = []

  const visit = (node: Node): boolean => {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = node as Text
      // 仅编辑器生成的锚点不计入正文；用户粘贴的零宽字符必须与选区采用同一坐标。
      parts.push(
        text.parentElement?.closest('[data-editor-offset-ignored="true"]')
          ? text.data.replaceAll("\u200B", "")
          : text.data,
      )
      return true
    }
    if (!(node instanceof HTMLElement)) return false
    if (node.dataset.editorInlineToken !== undefined) {
      parts.push(node.dataset.editorInlineTokenSource ?? node.textContent ?? "")
      return true
    }
    if (node.dataset.editorLinkFavicon === "true") return true
    if (node !== editor && node.tagName !== "SPAN" && !(node.tagName === "A" && node.dataset.editorLink === "true")) {
      return false
    }
    for (const child of node.childNodes) {
      if (!visit(child)) return false
    }
    return true
  }

  return visit(editor) ? parts.join("") : undefined
}

function readRenderedEditorText(editor: HTMLElement): string {
  const textContent = editor.textContent ?? ""
  const visibleText = editor.innerText ?? textContent
  if (visibleText || !textContent) return visibleText
  // Linux Electron 可能对可见编辑器或离屏副本返回空 innerText；此时至少保留 DOM 中的真实输入。
  return textContent
}

export function normalizeDomInputSelection(
  before: EditorDocumentSnapshot,
  value: string,
  selection: EditorSelection,
): EditorSelection {
  const beforeValue = normalizeEditorNewlines(before.value)
  const beforeSelection = normalizeEditorTextSelection(before.value, before.selection)
  const normalizedValue = normalizeEditorNewlines(value)
  const normalizedSelection = normalizeEditorTextSelection(value, selection)
  if (
    beforeValue === normalizedValue ||
    beforeSelection.anchor !== beforeSelection.focus ||
    normalizedSelection.anchor !== normalizedSelection.focus ||
    normalizedSelection.anchor !== beforeSelection.anchor
  ) {
    return selection
  }
  let start = 0
  while (
    start < beforeValue.length &&
    start < normalizedValue.length &&
    beforeValue[start] === normalizedValue[start]
  ) {
    start += 1
  }
  let beforeEnd = beforeValue.length
  let valueEnd = normalizedValue.length
  while (beforeEnd > start && valueEnd > start && beforeValue[beforeEnd - 1] === normalizedValue[valueEnd - 1]) {
    beforeEnd -= 1
    valueEnd -= 1
  }
  if (beforeEnd !== start || start !== beforeSelection.anchor || valueEnd <= start) return selection
  // Chromium 可能已插入字符却仍报告原子节点后的旧光标；只在纯插入且位置完全未动时按实际文本推进。
  // 调用方仍提交原始 DOM 文本，补偿结果也保留原始坐标，避免内核再次换算时向前偏移。
  const offset = restoreDomTextOffset(value, valueEnd)
  return { anchor: offset, focus: offset }
}

function restoreDomTextOffset(value: string, normalizedOffset: number): number {
  if (!value.includes("\r")) return normalizedOffset
  let offset = 0
  for (let normalized = 0; normalized < normalizedOffset && offset < value.length; normalized += 1) {
    if (value[offset] === "\r" && value[offset + 1] === "\n") offset += 1
    offset += 1
  }
  return offset
}
