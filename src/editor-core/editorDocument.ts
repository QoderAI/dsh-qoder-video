import type { EditorDocument, EditorDocumentNode, EditorInlineControlNode, EditorTextNode } from "./editorTypes.js"

export interface EditorDocumentNodeRange {
  readonly node: EditorDocumentNode
  readonly start: number
  readonly end: number
}

export function createEditorTextDocument(text = ""): EditorDocument {
  return { nodes: text ? [{ type: "text", text }] : [] }
}

export function getEditorDocumentText(document: EditorDocument): string {
  return document.nodes.map(getEditorDocumentNodeText).join("")
}

export function getEditorDocumentNodeText(node: EditorDocumentNode): string {
  return node.text
}

export function getEditorDocumentNodeRanges(document: EditorDocument): readonly EditorDocumentNodeRange[] {
  const ranges: EditorDocumentNodeRange[] = []
  let offset = 0
  for (const node of document.nodes) {
    const start = offset
    offset += getEditorDocumentNodeText(node).length
    ranges.push({ node, start, end: offset })
  }
  return ranges
}

export function normalizeEditorDocument(document: EditorDocument): EditorDocument {
  const nodes: EditorDocumentNode[] = []
  const inlineControlIds = new Set<string>()
  for (const candidate of document.nodes) {
    if (candidate.type === "text") {
      appendTextNode(nodes, candidate.text)
      continue
    }
    if (!isValidInlineControl(candidate) || inlineControlIds.has(candidate.id)) continue
    inlineControlIds.add(candidate.id)
    nodes.push({ ...candidate })
  }
  if (areEditorDocumentNodesEqual(document.nodes, nodes)) return document
  return { nodes }
}

export function areEditorDocumentsEqual(left: EditorDocument, right: EditorDocument): boolean {
  return left === right || areEditorDocumentNodesEqual(left.nodes, right.nodes)
}

export function trimEditorDocument(document: EditorDocument): EditorDocument {
  const text = getEditorDocumentText(document)
  const start = text.length - text.trimStart().length
  const end = text.trimEnd().length
  if (start === 0 && end === text.length) return document
  const withoutSuffix = replaceEditorDocumentRange(document, end, text.length, []).document
  return replaceEditorDocumentRange(withoutSuffix, 0, start, []).document
}

export function replaceEditorDocumentRange(
  document: EditorDocument,
  requestedStart: number,
  requestedEnd: number,
  replacement: readonly EditorDocumentNode[],
): { readonly document: EditorDocument; readonly start: number; readonly end: number } {
  const length = getEditorDocumentText(document).length
  let start = clampOffset(Math.min(requestedStart, requestedEnd), length)
  let end = clampOffset(Math.max(requestedStart, requestedEnd), length)
  const ranges = getEditorDocumentNodeRanges(document)

  if (start === end) {
    const containingControl = ranges.find(
      (range) => range.node.type === "inlineControl" && range.start < start && range.end > start,
    )
    if (containingControl) start = end = containingControl.end
  } else {
    for (const range of ranges) {
      if (range.node.type !== "inlineControl" || range.start >= end || range.end <= start) continue
      start = Math.min(start, range.start)
      end = Math.max(end, range.end)
    }
  }

  const nodes = [
    ...sliceEditorDocumentNodes(document, 0, start),
    ...replacement,
    ...sliceEditorDocumentNodes(document, end, length),
  ]
  return { document: normalizeEditorDocument({ nodes }), start, end }
}

export function updateEditorInlineControl(
  document: EditorDocument,
  id: string,
  update: Pick<EditorInlineControlNode, "value" | "text">,
): { readonly document: EditorDocument; readonly start: number; readonly end: number } | null {
  const range = getEditorDocumentNodeRanges(document).find(
    (candidate): candidate is EditorDocumentNodeRange & { readonly node: EditorInlineControlNode } =>
      candidate.node.type === "inlineControl" && candidate.node.id === id,
  )
  if (!range) return null
  const replacement: EditorInlineControlNode = { ...range.node, ...update }
  return replaceEditorDocumentRange(document, range.start, range.end, [replacement])
}

function sliceEditorDocumentNodes(
  document: EditorDocument,
  requestedStart: number,
  requestedEnd: number,
): readonly EditorDocumentNode[] {
  const length = getEditorDocumentText(document).length
  const start = clampOffset(Math.min(requestedStart, requestedEnd), length)
  const end = clampOffset(Math.max(requestedStart, requestedEnd), length)
  if (start === end) return []
  const nodes: EditorDocumentNode[] = []
  for (const range of getEditorDocumentNodeRanges(document)) {
    if (range.start >= end || range.end <= start) continue
    if (range.node.type === "inlineControl") {
      if (range.start >= start && range.end <= end) nodes.push(range.node)
      continue
    }
    const localStart = Math.max(start, range.start) - range.start
    const localEnd = Math.min(end, range.end) - range.start
    appendTextNode(nodes, range.node.text.slice(localStart, localEnd))
  }
  return nodes
}

function appendTextNode(nodes: EditorDocumentNode[], text: string): void {
  if (!text) return
  const previous = nodes.at(-1)
  if (previous?.type === "text") {
    nodes[nodes.length - 1] = { type: "text", text: previous.text + text }
    return
  }
  const node: EditorTextNode = { type: "text", text }
  nodes.push(node)
}

function isValidInlineControl(node: EditorInlineControlNode): boolean {
  return Boolean(node.id.trim() && node.controlType.trim() && node.text)
}

function areEditorDocumentNodesEqual(
  left: readonly EditorDocumentNode[],
  right: readonly EditorDocumentNode[],
): boolean {
  return (
    left.length === right.length &&
    left.every((node, index) => {
      const candidate = right[index]
      if (!candidate || node.type !== candidate.type || node.text !== candidate.text) return false
      return (
        node.type === "text" ||
        (candidate.type === "inlineControl" &&
          node.id === candidate.id &&
          node.controlType === candidate.controlType &&
          node.value === candidate.value)
      )
    })
  )
}

function clampOffset(offset: number, length: number): number {
  return Math.max(0, Math.min(Number.isFinite(offset) ? Math.trunc(offset) : 0, length))
}
