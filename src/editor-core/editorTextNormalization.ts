import type { EditorDocument, EditorSelection } from "./editorTypes.js"
import { normalizeEditorDocument } from "./editorDocument.js"

/** 文本与所有 UTF-16 范围必须一起归一化，不能只缩短正文后截断选区。 */
export function normalizeEditorNewlines(value: string): string {
  return value.replace(/\r\n?/g, "\n")
}

export function normalizeEditorTextOffset(value: string, offset: number): number {
  const end = Math.max(0, Math.min(Number.isFinite(offset) ? Math.trunc(offset) : 0, value.length))
  return value.includes("\r") ? normalizeEditorNewlines(value.slice(0, end)).length : end
}

export function normalizeEditorTextSelection(value: string, selection: EditorSelection): EditorSelection {
  if (!value.includes("\r")) return selection
  return {
    anchor: normalizeEditorTextOffset(value, selection.anchor),
    focus: normalizeEditorTextOffset(value, selection.focus),
  }
}

export function normalizeEditorTextRanges<T extends { readonly start: number; readonly end: number }>(
  value: string,
  ranges: readonly T[],
): readonly T[] {
  if (!value.includes("\r")) return ranges
  return ranges.map((range) => ({
    ...range,
    start: normalizeEditorTextOffset(value, range.start),
    end: normalizeEditorTextOffset(value, range.end),
  }))
}

export function normalizeEditorDocumentNewlines(document: EditorDocument): EditorDocument {
  if (!document.nodes.some((node) => node.text.includes("\r"))) return document
  // 相邻文本节点可能恰好把 CRLF 分开，先合并再换算长度。
  const source = normalizeEditorDocument(document)
  return { nodes: source.nodes.map((node) => ({ ...node, text: normalizeEditorNewlines(node.text) })) }
}
