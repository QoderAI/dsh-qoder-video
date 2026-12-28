import {
  areEditorDocumentsEqual,
  createEditorTextDocument,
  getEditorDocumentText,
  normalizeEditorDocument,
  replaceEditorDocumentRange,
  updateEditorInlineControl,
} from "./editorDocument.js"
import {
  normalizeEditorDocumentNewlines,
  normalizeEditorNewlines,
  normalizeEditorTextSelection,
} from "./editorTextNormalization.js"
import type {
  EditorCommands,
  EditorCoreLike,
  EditorDocument,
  EditorDocumentNode,
  EditorDocumentSnapshot,
  EditorEvent,
  EditorExternalEffect,
  EditorInlineControlNode,
  EditorPlugin,
  EditorSelection,
  EditorSnapshot,
} from "./editorTypes.js"

interface HistoryEntry {
  readonly before: EditorDocumentSnapshot
  readonly after: EditorDocumentSnapshot
  readonly effect?: EditorExternalEffect
  readonly undoToken?: symbol
}

export interface EditorUndoHandle {
  canUndo(): boolean
  undo(): boolean
}

const collapsedStart: EditorSelection = { anchor: 0, focus: 0 }

export class EditorCore implements EditorCoreLike {
  private document: EditorDocumentSnapshot
  private snapshot: EditorSnapshot | undefined
  private readonly undoStack: HistoryEntry[] = []
  private readonly redoStack: HistoryEntry[] = []
  private readonly listeners = new Set<(snapshot: EditorSnapshot) => void>()
  private readonly plugins: EditorPlugin[] = []

  readonly commands: EditorCommands & {
    /** 刷新外部元数据，同时更新历史投影，不创建用户编辑事务。 */
    syncInlineControls(
      resolve: (node: EditorInlineControlNode) => Pick<EditorInlineControlNode, "value" | "text"> | null,
    ): void
    /** 提交一次编辑，并提供只可撤销该事务的句柄。 */
    setDocumentWithUndoHandle(
      document: EditorDocument,
      options?: {
        readonly selection?: EditorSelection
        readonly undoSelection?: EditorSelection
        readonly effect?: EditorExternalEffect
      },
    ): EditorUndoHandle | undefined
  } = {
    syncInlineControls: (resolve) => {
      const refresh = (snapshot: EditorDocumentSnapshot): EditorDocumentSnapshot => {
        let document = snapshot.document
        let selection = snapshot.selection
        for (const node of snapshot.document.nodes) {
          if (node.type !== "inlineControl") continue
          const update = resolve(node)
          if (!update || (update.text === node.text && update.value === node.value)) continue
          const result = updateEditorInlineControl(document, node.id, update)
          if (!result) continue
          document = result.document
          selection = transformSelection(selection, result.start, result.end, update.text.length)
        }
        return document === snapshot.document ? snapshot : createDocumentSnapshot(document, selection)
      }
      for (const stack of [this.undoStack, this.redoStack]) {
        for (let index = 0; index < stack.length; index += 1) {
          const entry = stack[index]!
          stack[index] = { ...entry, before: refresh(entry.before), after: refresh(entry.after) }
        }
      }
      const next = refresh(this.document)
      if (next !== this.document) this.replaceDocument(next)
    },
    setValue: (value, selection) => {
      this.setDocument(createEditorTextDocument(value), selection)
    },
    setDocument: (document, selection) => {
      this.setDocument(document, selection)
    },
    setDocumentWithUndoHandle: (document, options) => {
      const value = getEditorDocumentText(document)
      const next = createDocumentSnapshot(document, options?.selection ?? collapsedAtEnd(value))
      if (areEditorDocumentsEqual(this.document.document, next.document)) return undefined
      const undoToken = Symbol()
      const before = options?.undoSelection
        ? { ...this.document, selection: clampSelection(options.undoSelection, this.document.value.length) }
        : this.document
      if (!this.apply(next, options?.effect, before, undoToken)) return undefined
      return {
        canUndo: () => this.undoStack.at(-1)?.undoToken === undoToken,
        undo: () => this.undo(undoToken),
      }
    },
    syncDomValue: (before, value, selection, effect) => {
      const normalizedBefore = normalizeDocumentSnapshot(before)
      selection = normalizeEditorTextSelection(value, selection)
      value = normalizeEditorNewlines(value)
      const after = reconcileDomValue(normalizedBefore, value, selection)
      if (sameDocumentSnapshot(normalizedBefore, after)) {
        this.replaceDocument(after)
        return
      }
      this.apply(after, effect, normalizedBefore)
    },
    insertText: (text) => {
      const { start, end } = orderedSelection(this.document.selection)
      this.commands.replaceRange(start, end, text)
    },
    replaceRange: (start, end, replacement, effect) => {
      this.replaceRangeWithNodes(start, end, replacement ? [{ type: "text", text: replacement }] : [], effect)
    },
    replaceRangeWithNodes: (start, end, replacement, effect) => {
      this.replaceRangeWithNodes(start, end, replacement, effect)
    },
    updateInlineControl: (id, update, effect) => {
      const result = updateEditorInlineControl(this.document.document, id, update)
      if (!result) return
      const selection = transformSelection(this.document.selection, result.start, result.end, update.text.length)
      this.apply(createDocumentSnapshot(result.document, selection), effect)
    },
    setSelection: (selection) => {
      const nextSelection = clampSelection(selection, this.document.value.length)
      if (
        nextSelection.anchor === this.document.selection.anchor &&
        nextSelection.focus === this.document.selection.focus
      ) {
        return
      }
      this.replaceDocument({
        ...this.document,
        selection: nextSelection,
      })
    },
    selectAll: () => {
      if (this.document.selection.anchor === 0 && this.document.selection.focus === this.document.value.length) return
      this.replaceDocument({
        ...this.document,
        selection: { anchor: 0, focus: this.document.value.length },
      })
    },
    clear: () => {
      this.apply(createDocumentSnapshot(createEditorTextDocument(), collapsedStart))
    },
    reset: (value = "") => {
      const document = typeof value === "string" ? createEditorTextDocument(value) : value
      const text = getEditorDocumentText(document)
      this.undoStack.length = 0
      this.redoStack.length = 0
      this.replaceDocument(createDocumentSnapshot(document, collapsedAtEnd(text)))
    },
    undo: () => this.undo(),
    redo: () => this.redo(),
    recordExternalEffect: (effect) => {
      this.undoStack.push({ before: this.document, after: this.document, effect })
      this.redoStack.length = 0
      this.emit()
    },
  }

  constructor(initialValue: string | EditorDocument = "") {
    const document = typeof initialValue === "string" ? createEditorTextDocument(initialValue) : initialValue
    const value = getEditorDocumentText(document)
    this.document = createDocumentSnapshot(document, collapsedAtEnd(value))
  }

  getSnapshot(): EditorSnapshot {
    if (this.snapshot) return this.snapshot
    this.snapshot = {
      ...this.document,
      canUndo: this.undoStack.length > 0,
      canRedo: this.redoStack.length > 0,
      hasContent: this.document.value.trim().length > 0,
    }
    return this.snapshot
  }

  captureDocument(): EditorDocumentSnapshot {
    return {
      value: this.document.value,
      document: this.document.document,
      selection: { ...this.document.selection },
    }
  }

  subscribe(listener: (snapshot: EditorSnapshot) => void): () => void {
    this.listeners.add(listener)
    listener(this.getSnapshot())
    return () => this.listeners.delete(listener)
  }

  registerPlugin(plugin: EditorPlugin): () => void {
    this.plugins.push(plugin)
    this.plugins.sort((left, right) => (right.priority ?? 0) - (left.priority ?? 0))
    return () => {
      const index = this.plugins.indexOf(plugin)
      if (index >= 0) this.plugins.splice(index, 1)
    }
  }

  async dispatch(event: EditorEvent): Promise<boolean> {
    for (const plugin of this.plugins) {
      if (await plugin.handle(event, { core: this, commands: this.commands })) return true
    }
    return false
  }

  private setDocument(document: EditorDocument, selection?: EditorSelection): void {
    const value = getEditorDocumentText(document)
    this.apply(createDocumentSnapshot(document, selection ?? collapsedAtEnd(value)))
  }

  private replaceRangeWithNodes(
    start: number,
    end: number,
    replacement: readonly EditorDocumentNode[],
    effect?: EditorExternalEffect,
  ): void {
    const result = replaceEditorDocumentRange(this.document.document, start, end, replacement)
    const replacementLength = replacement.reduce((total, node) => total + node.text.length, 0)
    const offset = result.start + replacementLength
    this.apply(createDocumentSnapshot(result.document, { anchor: offset, focus: offset }), effect)
  }

  private apply(
    next: EditorDocumentSnapshot,
    effect?: EditorExternalEffect,
    before = this.document,
    undoToken?: symbol,
  ): boolean {
    const normalizedNext = normalizeDocumentSnapshot(next)
    const normalizedBefore = normalizeDocumentSnapshot(before)
    if (!effect && sameDocumentSnapshot(normalizedBefore, normalizedNext)) {
      this.replaceDocument(normalizedNext)
      return false
    }
    const entry = { before: normalizedBefore, after: normalizedNext, effect }
    this.undoStack.push(undoToken ? { ...entry, undoToken } : entry)
    this.redoStack.length = 0
    this.replaceDocument(normalizedNext)
    return true
  }

  private undo(expectedToken?: symbol): boolean {
    if (expectedToken && this.undoStack.at(-1)?.undoToken !== expectedToken) return false
    const entry = this.undoStack.pop()
    if (!entry) return false
    entry.effect?.undo()
    this.redoStack.push(entry)
    this.replaceDocument(entry.before)
    return true
  }

  private redo(): boolean {
    const entry = this.redoStack.pop()
    if (!entry) return false
    entry.effect?.redo?.()
    this.undoStack.push(entry)
    this.replaceDocument(entry.after)
    return true
  }

  private replaceDocument(document: EditorDocumentSnapshot): void {
    this.document = normalizeDocumentSnapshot(document)
    this.emit()
  }

  private emit(): void {
    this.snapshot = undefined
    const snapshot = this.getSnapshot()
    for (const listener of this.listeners) listener(snapshot)
  }
}

function createDocumentSnapshot(document: EditorDocument, selection: EditorSelection): EditorDocumentSnapshot {
  const sourceDocument = normalizeEditorDocument(document)
  const sourceValue = getEditorDocumentText(sourceDocument)
  const normalizedDocument = normalizeEditorDocumentNewlines(sourceDocument)
  const value = normalizedDocument === sourceDocument ? sourceValue : getEditorDocumentText(normalizedDocument)
  return {
    value,
    document: normalizedDocument,
    selection: clampSelection(normalizeEditorTextSelection(sourceValue, selection), value.length),
  }
}

function normalizeDocumentSnapshot(document: EditorDocumentSnapshot): EditorDocumentSnapshot {
  return createDocumentSnapshot(document.document, document.selection)
}

function reconcileDomValue(
  before: EditorDocumentSnapshot,
  value: string,
  selection: EditorSelection,
): EditorDocumentSnapshot {
  if (before.value === value) return createDocumentSnapshot(before.document, selection)
  const change = findSingleReplacement(before.value, value)
  const replacement = change.replacement ? [{ type: "text" as const, text: change.replacement }] : []
  const result = replaceEditorDocumentRange(before.document, change.start, change.end, replacement)
  return createDocumentSnapshot(result.document, selection)
}

function findSingleReplacement(
  before: string,
  after: string,
): { readonly start: number; readonly end: number; readonly replacement: string } {
  let start = 0
  while (start < before.length && start < after.length && before[start] === after[start]) start += 1
  let beforeEnd = before.length
  let afterEnd = after.length
  while (beforeEnd > start && afterEnd > start && before[beforeEnd - 1] === after[afterEnd - 1]) {
    beforeEnd -= 1
    afterEnd -= 1
  }
  return { start, end: beforeEnd, replacement: after.slice(start, afterEnd) }
}

function transformSelection(
  selection: EditorSelection,
  start: number,
  end: number,
  replacementLength: number,
): EditorSelection {
  return {
    anchor: transformOffset(selection.anchor, start, end, replacementLength),
    focus: transformOffset(selection.focus, start, end, replacementLength),
  }
}

function transformOffset(offset: number, start: number, end: number, replacementLength: number): number {
  if (offset <= start) return offset
  if (offset >= end) return offset + replacementLength - (end - start)
  return start + replacementLength
}

function clampSelection(selection: EditorSelection, length: number): EditorSelection {
  return {
    anchor: clampOffset(selection.anchor, length),
    focus: clampOffset(selection.focus, length),
  }
}

function clampOffset(offset: number, length: number): number {
  return Math.max(0, Math.min(Number.isFinite(offset) ? Math.trunc(offset) : 0, length))
}

function collapsedAtEnd(value: string): EditorSelection {
  return { anchor: value.length, focus: value.length }
}

function orderedSelection(selection: EditorSelection): { start: number; end: number } {
  return {
    start: Math.min(selection.anchor, selection.focus),
    end: Math.max(selection.anchor, selection.focus),
  }
}

function sameDocumentSnapshot(left: EditorDocumentSnapshot, right: EditorDocumentSnapshot): boolean {
  return (
    left.value === right.value &&
    areEditorDocumentsEqual(left.document, right.document) &&
    left.selection.anchor === right.selection.anchor &&
    left.selection.focus === right.selection.focus
  )
}
