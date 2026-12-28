export interface RichEditorDomPosition {
  readonly node: Node
  readonly offset: number
}

interface NodePositionRecord {
  readonly logicalStart: number
  readonly logicalEnd: number
  readonly childBoundaries?: readonly number[]
  readonly ignoredOffsetCharacters?: boolean
  readonly token?: InlineTokenRecord
}

interface TextSegment {
  readonly node: Text
  readonly logicalStart: number
  readonly logicalEnd: number
  readonly ignoredOffsetCharacters: boolean
}

interface InlineTokenRecord {
  readonly element: HTMLElement
  readonly logicalStart: number
  readonly logicalEnd: number
  readonly parent: Node
  readonly childIndex: number
  previousEditableText?: Text
}

type CaretKind = "empty" | "trailing-line" | "between-token" | "link-start" | "trailing-token"

/**
 * 当前 RichEditor DOM 投影的位置索引。
 * Why: 选择同步是高频路径；投影建立时一次线性遍历，可以把后续逻辑／DOM 端点互查限制为局部计算。
 * Lifecycle: 仅绑定一个已挂载 editor；浏览器原生改写前失效，接受改写后从当前 DOM 重建。
 */
export class RichEditorPositionIndex {
  private records = new WeakMap<Node, NodePositionRecord>()
  private textSegments: TextSegment[] = []
  private tokens: InlineTokenRecord[] = []
  private carets = new Map<CaretKind, Map<number, RichEditorDomPosition>>()
  private lastEditableText: Text | undefined
  private valid = false
  private generation = 0

  public constructor(private readonly root: HTMLElement) {}

  public get isValid(): boolean {
    return this.valid
  }

  public get currentGeneration(): number {
    return this.generation
  }

  public get segmentCount(): number {
    return this.textSegments.length + this.tokens.length
  }

  public invalidate(): void {
    this.valid = false
  }

  public rebuild(): void {
    this.records = new WeakMap()
    this.textSegments = []
    this.tokens = []
    this.carets = new Map()
    this.lastEditableText = undefined
    this.visit(this.root, 0, false)
    this.attachTokenBoundaries()
    this.valid = true
    this.generation += 1
  }

  public offsetFromDom(node: Node | null, offset: number): number | undefined {
    if (!this.valid || !node || (!this.root.contains(node) && node !== this.root)) return undefined
    const record = this.records.get(node)
    if (record?.token) return this.tokenOffset(record.token, node, offset)
    if (!record) {
      const token = this.findRegisteredToken(node)
      return token ? this.tokenOffset(token, node, offset) : undefined
    }
    if (node.nodeType === Node.TEXT_NODE) {
      const text = node as Text
      const boundary = Math.max(0, Math.min(offset, text.data.length))
      return record.logicalStart + logicalTextLength(text.data.slice(0, boundary), record.ignoredOffsetCharacters)
    }
    const childBoundaries = record.childBoundaries
    if (!childBoundaries) return record.logicalStart
    const boundary = Math.max(0, Math.min(offset, childBoundaries.length - 1))
    return childBoundaries[boundary]
  }

  public positionFromOffset(offset: number): RichEditorDomPosition | undefined {
    if (!this.valid) return undefined
    const normalizedOffset = Math.max(0, offset)
    const special =
      (normalizedOffset === 0 ? this.carets.get("empty")?.get(0) : undefined) ??
      this.carets.get("trailing-line")?.get(normalizedOffset) ??
      this.carets.get("between-token")?.get(normalizedOffset) ??
      this.carets.get("link-start")?.get(normalizedOffset) ??
      this.carets.get("trailing-token")?.get(normalizedOffset)
    if (special) return special

    const token = this.findTokenAtOffset(normalizedOffset)
    if (token) {
      const afterMidpoint = normalizedOffset > (token.logicalStart + token.logicalEnd) / 2
      if (!afterMidpoint && token.previousEditableText) {
        return { node: token.previousEditableText, offset: token.previousEditableText.data.length }
      }
      return { node: token.parent, offset: token.childIndex + (afterMidpoint ? 1 : 0) }
    }

    const segment = this.findTextSegmentAtOffset(normalizedOffset)
    if (segment) {
      return {
        node: segment.node,
        offset: domTextOffset(
          segment.node.data,
          normalizedOffset - segment.logicalStart,
          segment.ignoredOffsetCharacters,
        ),
      }
    }
    return this.lastEditableText
      ? { node: this.lastEditableText, offset: this.lastEditableText.data.length }
      : { node: this.root, offset: 0 }
  }

  public inlineTokenForNode(node: Node | null): HTMLElement | undefined {
    if (!this.valid || !node) return undefined
    return this.records.get(node)?.token?.element ?? this.findRegisteredToken(node)?.element
  }

  public inlineTokenBoundary(token: HTMLElement, boundary: "start" | "end"): number | undefined {
    if (!this.valid) return undefined
    const record = this.records.get(token)?.token
    if (!record) return undefined
    return boundary === "start" ? record.logicalStart : record.logicalEnd
  }

  public hasLinkStartCaret(offset: number): boolean {
    return this.valid && this.carets.get("link-start")?.has(offset) === true
  }

  public isNodeInLinkStartCaret(offset: number, node: Node | null): boolean {
    if (!this.valid || !node) return false
    const position = this.carets.get("link-start")?.get(offset)
    if (!position) return false
    return position.node === node || (position.node.parentElement?.contains(node) ?? false)
  }

  private visit(node: Node, logicalStart: number, ignoredOffsetCharacters: boolean, childIndexInParent = 0): number {
    if (node instanceof HTMLElement && node.dataset.editorInlineToken !== undefined) {
      const logicalEnd = logicalStart + (node.dataset.editorInlineTokenSource ?? node.textContent ?? "").length
      const parent = node.parentNode
      const token: InlineTokenRecord = {
        element: node,
        logicalStart,
        logicalEnd,
        parent: parent ?? this.root,
        childIndex: childIndexInParent,
      }
      this.tokens.push(token)
      this.registerTokenSubtree(node, token)
      return logicalEnd
    }

    if (node.nodeType === Node.TEXT_NODE) {
      const text = node as Text
      const logicalEnd = logicalStart + logicalTextLength(text.data, ignoredOffsetCharacters)
      this.records.set(node, { logicalStart, logicalEnd, ignoredOffsetCharacters })
      if (logicalEnd > logicalStart) {
        this.textSegments.push({ node: text, logicalStart, logicalEnd, ignoredOffsetCharacters })
        if (!ignoredOffsetCharacters) this.lastEditableText = text
      }
      return logicalEnd
    }

    const ignoresOffsets =
      ignoredOffsetCharacters || (node instanceof HTMLElement && node.dataset.editorOffsetIgnored === "true")
    const childBoundaries = [logicalStart]
    let logicalEnd = logicalStart
    let childIndex = 0
    for (const child of node.childNodes) {
      logicalEnd = this.visit(child, logicalEnd, ignoresOffsets, childIndex)
      childBoundaries.push(logicalEnd)
      childIndex += 1
    }
    this.records.set(node, { logicalStart, logicalEnd, childBoundaries })
    if (node instanceof HTMLElement) this.registerCaret(node)
    return logicalEnd
  }

  private registerTokenSubtree(node: Node, token: InlineTokenRecord): void {
    this.records.set(node, {
      logicalStart: token.logicalStart,
      logicalEnd: token.logicalEnd,
      token,
    })
    for (const child of node.childNodes) this.registerTokenSubtree(child, token)
  }

  private registerCaret(element: HTMLElement): void {
    const firstChild = element.firstChild
    if (!firstChild) return
    const entry = caretEntry(element)
    if (!entry) return
    let offsets = this.carets.get(entry.kind)
    if (!offsets) {
      offsets = new Map()
      this.carets.set(entry.kind, offsets)
    }
    offsets.set(entry.offset, { node: firstChild, offset: firstChild.textContent?.length ?? 0 })
  }

  private attachTokenBoundaries(): void {
    let textIndex = 0
    let previousText: Text | undefined
    for (const token of this.tokens) {
      while (textIndex < this.textSegments.length) {
        const segment = this.textSegments[textIndex]
        if (!segment || segment.logicalEnd > token.logicalStart) break
        if (!segment.ignoredOffsetCharacters) previousText = segment.node
        textIndex += 1
      }
      token.previousEditableText = previousText
    }
  }

  private findRegisteredToken(node: Node): InlineTokenRecord | undefined {
    let current: Node | null = node
    while (current && current !== this.root) {
      const token = this.records.get(current)?.token
      if (token) return token
      current = current.parentNode
    }
    return undefined
  }

  private tokenOffset(token: InlineTokenRecord, node: Node, offset: number): number {
    if (node === token.element) return offset <= 0 ? token.logicalStart : token.logicalEnd
    const visualOffset = descendantTextBoundaryOffset(token.element, node, offset)
    const visualLength = domTextLength(token.element)
    return visualOffset !== undefined && visualOffset <= visualLength / 2 ? token.logicalStart : token.logicalEnd
  }

  private findTokenAtOffset(offset: number): InlineTokenRecord | undefined {
    let low = 0
    let high = this.tokens.length - 1
    while (low <= high) {
      const middle = (low + high) >> 1
      const token = this.tokens[middle]
      if (!token) return undefined
      if (offset < token.logicalStart) high = middle - 1
      else if (offset > token.logicalEnd) low = middle + 1
      else return token
    }
    return undefined
  }

  private findTextSegmentAtOffset(offset: number): TextSegment | undefined {
    let low = 0
    let high = this.textSegments.length - 1
    let match: TextSegment | undefined
    while (low <= high) {
      const middle = (low + high) >> 1
      const segment = this.textSegments[middle]
      if (!segment) return match
      if (offset > segment.logicalEnd) low = middle + 1
      else {
        match = segment
        high = middle - 1
      }
    }
    return match && offset >= match.logicalStart ? match : undefined
  }
}

function caretEntry(element: HTMLElement): { readonly kind: CaretKind; readonly offset: number } | undefined {
  if (element.dataset.editorEmptyCaret === "true") return { kind: "empty", offset: 0 }
  if (element.dataset.editorTrailingLineBreak === "true") {
    return finiteCaret("trailing-line", element.dataset.editorTrailingLineBreakOffset)
  }
  if (element.dataset.editorBetweenTokenCaret === "true") {
    return finiteCaret("between-token", element.dataset.editorBetweenTokenCaretOffset)
  }
  if (element.dataset.editorLinkStartCaret === "true") {
    return finiteCaret("link-start", element.dataset.editorLinkStartCaretOffset)
  }
  if (element.dataset.editorTrailingTokenCaret === "true") {
    return finiteCaret("trailing-token", element.dataset.editorTrailingTokenCaretOffset)
  }
  return undefined
}

function finiteCaret(
  kind: CaretKind,
  value: string | undefined,
): { readonly kind: CaretKind; readonly offset: number } | undefined {
  const offset = Number(value)
  return Number.isFinite(offset) ? { kind, offset } : undefined
}

function logicalTextLength(value: string, ignoredOffsetCharacters = false): number {
  return ignoredOffsetCharacters ? value.replaceAll("\u200B", "").length : value.length
}

function domTextOffset(value: string, logicalOffset: number, ignoredOffsetCharacters: boolean): number {
  if (!ignoredOffsetCharacters) return Math.max(0, Math.min(logicalOffset, value.length))
  let logical = 0
  let dom = 0
  const target = Math.max(0, logicalOffset)
  while (dom < value.length && logical < target) {
    if (value[dom] !== "\u200B") logical += 1
    dom += 1
  }
  return dom
}

function descendantTextBoundaryOffset(root: Node, target: Node, offset: number): number | undefined {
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
          if (child) localOffset += domTextLength(child)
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

function domTextLength(node: Node): number {
  if (isDomTextIgnored(node)) return 0
  if (node.nodeType === Node.TEXT_NODE) return (node as Text).data.length
  let length = 0
  for (const child of node.childNodes) length += domTextLength(child)
  return length
}

function isDomTextIgnored(node: Node): boolean {
  return node instanceof HTMLElement && node.getAttribute("aria-hidden") === "true"
}
