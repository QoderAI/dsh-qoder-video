import type { EditorCoreLike, EditorSelection } from "../editorTypes.js"
import { normalizeSelectionAcrossAtomicRanges, type EditorAtomicRange } from "./richEditorAtomicSelection.js"
import {
  measureRichEditorDomOperation,
  measureRichEditorSelectionOperation,
  type RichEditorSelectionSynchronizationReason,
} from "./richEditorPerformance.js"
import { RichEditorPositionIndex } from "./richEditorPositionIndex.js"
import { revealEditorCaret } from "./richEditorScroll.js"
import { getSelectionOffsets, setSelectionOffsets } from "./richEditorSelection.js"

/**
 * 协调 EditorCore 逻辑选区与浏览器原生 Selection。
 * Why: selectionchange、IME、命令式写入和迟到事件共享同一重入与取消边界，不能继续由多个 Hook/ref 分别推断。
 */
export class RichEditorSelectionController {
  private editor: HTMLElement | null = null
  private positionIndex: RichEditorPositionIndex | null = null
  private atomicRanges: readonly EditorAtomicRange[] = []
  private composing = false
  private domMutationPending = false
  private synchronizing = false
  private synchronizationRelease: number | null = null
  private resynchronization: number | null = null
  private revealFrame: number | null = null

  public constructor(private readonly core: EditorCoreLike) {}

  public get isComposing(): boolean {
    return this.composing
  }

  public connect(editor: HTMLElement): void {
    if (this.editor === editor) return
    this.disconnect()
    this.editor = editor
    this.positionIndex = new RichEditorPositionIndex(editor)
    editor.ownerDocument.addEventListener("selectionchange", this.handleSelectionChange)
  }

  public disconnect(): void {
    const editor = this.editor
    if (editor) editor.ownerDocument.removeEventListener("selectionchange", this.handleSelectionChange)
    this.cancelScheduledWork()
    this.editor = null
    this.positionIndex = null
    this.composing = false
    this.domMutationPending = false
    this.synchronizing = false
  }

  public setAtomicRanges(ranges: readonly EditorAtomicRange[]): void {
    this.atomicRanges = ranges
  }

  public rebuildPositionIndex(): void {
    this.positionIndex?.rebuild()
    this.domMutationPending = false
  }

  public ensurePositionIndex(): void {
    if (!this.positionIndex?.isValid) this.rebuildPositionIndex()
  }

  public beginDomMutation(): void {
    this.domMutationPending = true
    this.positionIndex?.invalidate()
  }

  public beginComposition(): EditorSelection | undefined {
    const selection = this.readSelection()
    this.composing = true
    this.beginDomMutation()
    this.cancelResynchronization()
    return selection
  }

  public finishComposition(acceptCurrentDom: boolean): EditorSelection | undefined {
    this.composing = false
    if (!acceptCurrentDom) return undefined
    return this.readSelectionAfterDomMutation()
  }

  public readSelectionAfterDomMutation(): EditorSelection | undefined {
    this.rebuildPositionIndex()
    return this.readIndexedSelection()
  }

  public readSelection(): EditorSelection | undefined {
    if (this.domMutationPending) return undefined
    this.ensurePositionIndex()
    let selection = this.readIndexedSelection()
    if (selection || !this.positionIndex?.isValid) return selection
    // 未登记端点表示 DOM 在既有事件边界外被改写；只在本次显式读取中重建一次。
    this.rebuildPositionIndex()
    selection = this.readIndexedSelection()
    return selection
  }

  public acceptCurrentBrowserSelection(): EditorSelection | undefined {
    const selection = this.readSelection()
    if (!selection) return undefined
    this.acceptBrowserSelection(selection)
    return selection
  }

  public focusAndSynchronize(selection: EditorSelection): void {
    const editor = this.editor
    if (!editor) return
    this.ensurePositionIndex()
    measureRichEditorSelectionOperation(
      "imperative-focus",
      () => {
        // focus 也可能同步派发 selectionchange，必须和随后写入 Selection 共用同一重入边界。
        this.runSelectionWrite(() => {
          editor.focus()
          if (this.hasDifferentSelection(selection)) this.writeSelection(editor, selection)
        })
        if (selection.anchor === selection.focus) this.requestCaretReveal()
      },
      () => this.selectionPerformanceDetail(editor, selection),
    )
  }

  public synchronize(
    selection: EditorSelection,
    reason: RichEditorSelectionSynchronizationReason,
    force = false,
  ): void {
    const editor = this.editor
    if (!editor || this.composing) return
    this.ensurePositionIndex()
    measureRichEditorSelectionOperation(
      reason,
      () => {
        if (!force && !this.hasDifferentSelection(selection)) return
        this.runSelectionWrite(() => this.writeSelection(editor, selection))
        if (selection.anchor === selection.focus) this.requestCaretReveal()
      },
      () => this.selectionPerformanceDetail(editor, selection),
    )
  }

  public requestCaretReveal(): void {
    const editor = this.editor
    const view = editor?.ownerDocument.defaultView
    if (!editor || !view || this.revealFrame !== null) return
    this.revealFrame = view.requestAnimationFrame(() => {
      this.revealFrame = null
      if (this.editor !== editor || this.composing) return
      measureRichEditorDomOperation(
        "caret-reveal",
        () => revealEditorCaret(editor),
        () => ({ domNodeCount: editor.querySelectorAll("*").length }),
      )
    })
  }

  private readonly handleSelectionChange = (): void => {
    const editor = this.editor
    if (!editor || !this.ownsBrowserSelection(editor) || this.composing || this.domMutationPending) return
    if (this.synchronizing) {
      if (this.resynchronization !== null) return
      const view = editor.ownerDocument.defaultView
      if (!view) return
      this.resynchronization = view.setTimeout(() => {
        this.resynchronization = null
        const currentEditor = this.editor
        if (
          currentEditor !== editor ||
          !this.ownsBrowserSelection(editor) ||
          this.composing ||
          this.domMutationPending
        ) {
          return
        }
        this.synchronize(this.core.getSnapshot().selection, "selectionchange-resync")
      }, 0)
      return
    }
    this.acceptCurrentBrowserSelection()
  }

  private readIndexedSelection(): EditorSelection | undefined {
    const editor = this.editor
    const positionIndex = this.positionIndex
    return editor && positionIndex?.isValid ? getSelectionOffsets(editor, positionIndex) : undefined
  }

  private acceptBrowserSelection(browserSelection: EditorSelection): void {
    const editor = this.editor
    const positionIndex = this.positionIndex
    if (!editor || !positionIndex?.isValid) return
    const selection = normalizeSelectionAcrossAtomicRanges(browserSelection, this.atomicRanges)
    const current = this.core.getSnapshot().selection
    if (current.anchor !== selection.anchor || current.focus !== selection.focus) {
      this.core.commands.setSelection(selection)
    }
    const nativeSelection = editor.ownerDocument.getSelection()
    const hasAtomicDomEndpoint = [nativeSelection?.anchorNode, nativeSelection?.focusNode].some((node) =>
      Boolean(positionIndex.inlineTokenForNode(node ?? null)),
    )
    if (
      selection.anchor === browserSelection.anchor &&
      selection.focus === browserSelection.focus &&
      !hasAtomicDomEndpoint
    ) {
      return
    }
    this.synchronize(selection, "normalize-browser-selection", hasAtomicDomEndpoint)
  }

  private hasDifferentSelection(selection: EditorSelection): boolean {
    const editor = this.editor
    const positionIndex = this.positionIndex
    if (!editor || !positionIndex?.isValid) return true
    let current = getSelectionOffsets(editor, positionIndex)
    if (!current) {
      this.rebuildPositionIndex()
      current = this.positionIndex ? getSelectionOffsets(editor, this.positionIndex) : undefined
    }
    if (current?.anchor !== selection.anchor || current.focus !== selection.focus) return true
    if (selection.anchor !== selection.focus || !positionIndex.hasLinkStartCaret(selection.anchor)) return false
    return !positionIndex.isNodeInLinkStartCaret(
      selection.anchor,
      editor.ownerDocument.getSelection()?.anchorNode ?? null,
    )
  }

  private writeSelection(editor: HTMLElement, selection: EditorSelection): void {
    if (this.positionIndex && setSelectionOffsets(editor, selection, this.positionIndex)) return
    this.rebuildPositionIndex()
    if (this.positionIndex) setSelectionOffsets(editor, selection, this.positionIndex)
  }

  private selectionPerformanceDetail(editor: HTMLElement, selection: EditorSelection) {
    return {
      selectionCollapsed: selection.anchor === selection.focus,
      domNodeCount: editor.querySelectorAll("*").length,
      linkStartCaretCount: editor.querySelectorAll('[data-editor-link-start-caret="true"]').length,
      positionSegmentCount: this.positionIndex?.segmentCount ?? 0,
      positionIndexGeneration: this.positionIndex?.currentGeneration ?? 0,
    }
  }

  private runSelectionWrite(operation: () => void): void {
    const editor = this.editor
    const view = editor?.ownerDocument.defaultView
    if (!view) return
    if (this.synchronizationRelease !== null) view.clearTimeout(this.synchronizationRelease)
    this.synchronizing = true
    try {
      operation()
    } finally {
      // Chromium 可能延后派发 selectionchange；保护必须跨过当前 JavaScript 调用栈。
      this.synchronizationRelease = view.setTimeout(() => {
        this.synchronizing = false
        this.synchronizationRelease = null
      }, 0)
    }
  }

  private ownsBrowserSelection(editor: HTMLElement): boolean {
    if (editor.ownerDocument.activeElement === editor) return true
    const selection = editor.ownerDocument.getSelection()
    if (!selection?.anchorNode || !selection.focusNode) return false
    return editor.contains(selection.anchorNode) && editor.contains(selection.focusNode)
  }

  private cancelResynchronization(): void {
    const view = this.editor?.ownerDocument.defaultView
    if (view && this.resynchronization !== null) view.clearTimeout(this.resynchronization)
    this.resynchronization = null
  }

  private cancelScheduledWork(): void {
    const view = this.editor?.ownerDocument.defaultView
    if (view) {
      if (this.synchronizationRelease !== null) view.clearTimeout(this.synchronizationRelease)
      if (this.resynchronization !== null) view.clearTimeout(this.resynchronization)
      if (this.revealFrame !== null) view.cancelAnimationFrame(this.revealFrame)
    }
    this.synchronizationRelease = null
    this.resynchronization = null
    this.revealFrame = null
  }
}
