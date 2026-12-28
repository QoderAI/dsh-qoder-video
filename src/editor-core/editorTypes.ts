export interface EditorSelection {
  readonly anchor: number
  readonly focus: number
}

export interface EditorTextNode {
  readonly type: "text"
  readonly text: string
}

export interface EditorInlineControlNode {
  readonly type: "inlineControl"
  /** 文档内稳定身份；渲染、更新、撤销和草稿恢复均以此定位。 */
  readonly id: string
  /** 宿主中立的控件类型；具体 UI 与选项仍由 Consumer Shell 提供。 */
  readonly controlType: string
  readonly value: string | null
  /** 发送、复制和无渲染降级时使用的纯文本投影。 */
  readonly text: string
}

export type EditorDocumentNode = EditorTextNode | EditorInlineControlNode

export interface EditorDocument {
  readonly nodes: readonly EditorDocumentNode[]
}

export interface EditorSnapshot {
  readonly value: string
  readonly document: EditorDocument
  readonly selection: EditorSelection
  readonly canUndo: boolean
  readonly canRedo: boolean
  readonly hasContent: boolean
}

export interface EditorExternalEffect {
  undo(): void
  redo?(): void
}

export interface EditorKeyboardEvent {
  readonly key: string
  readonly code: string
  readonly altKey: boolean
  readonly ctrlKey: boolean
  readonly metaKey: boolean
  readonly shiftKey: boolean
  readonly isComposing: boolean
}

export interface EditorPastePayload {
  readonly text: string
  /** 结构化 Consumer 可以选择解析；普通粘贴插件继续只消费 text/files。 */
  readonly html?: string
  readonly files: readonly File[]
}

export type EditorEvent =
  | { readonly type: "keyDown"; readonly event: EditorKeyboardEvent }
  | { readonly type: "paste"; readonly payload: EditorPastePayload }

export interface EditorPluginContext {
  readonly core: EditorCoreLike
  readonly commands: EditorCommands
}

export interface EditorPlugin {
  readonly id: string
  readonly priority?: number
  handle(event: EditorEvent, context: EditorPluginContext): boolean | Promise<boolean>
}

export interface EditorCommands {
  setValue(value: string, selection?: EditorSelection): void
  setDocument(document: EditorDocument, selection?: EditorSelection): void
  syncDomValue(
    before: EditorDocumentSnapshot,
    value: string,
    selection: EditorSelection,
    effect?: EditorExternalEffect,
  ): void
  insertText(text: string): void
  replaceRange(start: number, end: number, replacement: string, effect?: EditorExternalEffect): void
  replaceRangeWithNodes(
    start: number,
    end: number,
    replacement: readonly EditorDocumentNode[],
    effect?: EditorExternalEffect,
  ): void
  updateInlineControl(
    id: string,
    update: Pick<EditorInlineControlNode, "value" | "text">,
    effect?: EditorExternalEffect,
  ): void
  setSelection(selection: EditorSelection): void
  selectAll(): void
  clear(): void
  reset(value?: string | EditorDocument): void
  undo(): boolean
  redo(): boolean
  recordExternalEffect(effect: EditorExternalEffect): void
}

export interface EditorDocumentSnapshot {
  readonly value: string
  readonly document: EditorDocument
  readonly selection: EditorSelection
}

export interface EditorCoreLike {
  readonly commands: EditorCommands
  getSnapshot(): EditorSnapshot
  captureDocument(): EditorDocumentSnapshot
  subscribe(listener: (snapshot: EditorSnapshot) => void): () => void
  registerPlugin(plugin: EditorPlugin): () => void
  dispatch(event: EditorEvent): Promise<boolean>
}
