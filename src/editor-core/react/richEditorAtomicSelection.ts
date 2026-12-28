import type { EditorSelection } from "../editorTypes.js"

export interface EditorAtomicRange {
  readonly start: number
  readonly end: number
}

/**
 * 把浏览器产生的鼠标或键盘选择区收敛到原子内容边界。
 * Why: Shift+点击、双击、三击、拖选和扩展选区都由浏览器决定自然范围，但 Mention 等 Tag 不能只选中一部分。
 */
export function normalizeSelectionAcrossAtomicRanges(
  selection: EditorSelection,
  ranges: readonly EditorAtomicRange[],
): EditorSelection {
  if (selection.anchor === selection.focus) {
    const range = ranges.find((candidate) => candidate.start < selection.anchor && candidate.end > selection.anchor)
    if (!range) return selection
    const offset = selection.anchor <= (range.start + range.end) / 2 ? range.start : range.end
    return { anchor: offset, focus: offset }
  }

  let start = Math.min(selection.anchor, selection.focus)
  let end = Math.max(selection.anchor, selection.focus)
  for (const range of ranges) {
    if (range.start >= end || range.end <= start) continue
    start = Math.min(start, range.start)
    end = Math.max(end, range.end)
  }
  return selection.anchor <= selection.focus ? { anchor: start, focus: end } : { anchor: end, focus: start }
}

/** 将左右方向键经过的相邻原子 Tag 视为一个字符或一个单词。 */
export function moveSelectionAcrossAdjacentAtomicRange(options: {
  readonly value: string
  readonly selection: EditorSelection
  readonly ranges: readonly EditorAtomicRange[]
  readonly direction: "backward" | "forward"
  readonly extend: boolean
  readonly byWord: boolean
}): EditorSelection | undefined {
  const { value, selection, ranges, direction, extend, byWord } = options
  if (!extend && selection.anchor !== selection.focus) return undefined
  const focus = selection.focus
  const boundary = byWord ? skipWhitespace(value, focus, direction) : focus
  const range = ranges.find((candidate) =>
    direction === "backward" ? candidate.end === boundary : candidate.start === boundary,
  )
  if (!range) return undefined
  const nextFocus = direction === "backward" ? range.start : range.end
  const next = extend ? { anchor: selection.anchor, focus: nextFocus } : { anchor: nextFocus, focus: nextFocus }
  return normalizeSelectionAcrossAtomicRanges(next, ranges)
}

/**
 * 只解析会跨过原子 Tag 的按词删除；普通文本继续交给浏览器原生编辑行为。
 * 返回范围包含光标与 Tag 之间的空白，保持常见的按词删除手感。
 */
export function resolveAdjacentAtomicWordDeletion(options: {
  readonly value: string
  readonly selection: EditorSelection
  readonly ranges: readonly EditorAtomicRange[]
  readonly direction: "backward" | "forward"
}): { readonly start: number; readonly end: number } | undefined {
  const { value, selection, ranges, direction } = options
  if (selection.anchor !== selection.focus) return undefined
  const boundary = skipWhitespace(value, selection.focus, direction)
  const range = ranges.find((candidate) =>
    direction === "backward" ? candidate.end === boundary : candidate.start === boundary,
  )
  if (!range) return undefined
  return direction === "backward"
    ? { start: range.start, end: selection.focus }
    : { start: selection.focus, end: range.end }
}

function skipWhitespace(value: string, offset: number, direction: "backward" | "forward"): number {
  let next = Math.max(0, Math.min(offset, value.length))
  if (direction === "backward") {
    while (next > 0) {
      const previous = previousCodePointStart(value, next)
      if (!/^\s$/u.test(value.slice(previous, next))) break
      next = previous
    }
    return next
  }
  while (next < value.length) {
    const following = nextCodePointEnd(value, next)
    if (!/^\s$/u.test(value.slice(next, following))) break
    next = following
  }
  return next
}

function previousCodePointStart(value: string, offset: number): number {
  const codePoint = Array.from(value.slice(0, offset)).at(-1)
  return Math.max(0, offset - (codePoint?.length ?? 0))
}

function nextCodePointEnd(value: string, offset: number): number {
  const codePoint = Array.from(value.slice(offset))[0]
  return Math.min(value.length, offset + (codePoint?.length ?? 0))
}
