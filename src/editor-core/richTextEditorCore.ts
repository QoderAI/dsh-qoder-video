import { EditorCore } from "./editorCore.js"
import { getEditorDocumentNodeRanges, getEditorDocumentText } from "./editorDocument.js"
import {
  normalizeEditorDocumentNewlines,
  normalizeEditorNewlines,
  normalizeEditorTextRanges,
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
  EditorPlugin,
  EditorSelection,
  EditorSnapshot,
} from "./editorTypes.js"

export interface EditorRichTextMark {
  readonly id: string
  readonly kind: string
  readonly start: number
  readonly end: number
  readonly value?: string
}

export interface EditorRichTextEntity {
  readonly id: string
  readonly kind: string
  readonly start: number
  readonly end: number
  readonly value?: string
  readonly atomic?: boolean
}

export interface EditorRichTextDocument {
  readonly value: string
  readonly marks: readonly EditorRichTextMark[]
  readonly entities: readonly EditorRichTextEntity[]
}

export interface EditorRichTextInsert {
  readonly text: string
  readonly marks?: readonly Omit<EditorRichTextMark, "id">[]
  readonly entities?: readonly Omit<EditorRichTextEntity, "id">[]
}

export interface EditorRichTextCommands {
  setDocument(document: EditorRichTextDocument, selection?: EditorSelection): void
  replaceSelection(content: EditorRichTextInsert, effect?: EditorExternalEffect): void
  toggleMark(kind: string, value?: string): void
  setMark(kind: string, value?: string): void
  removeMark(kind: string): void
  clearMarks(): void
}

/**
 * 在现有纯文本 EditorCore 上维护受控范围；文字与范围通过同一个 external effect 进入历史栈。
 */
export class RichTextEditorCore implements EditorCoreLike {
  private readonly core: EditorCore
  private marks: readonly EditorRichTextMark[]
  private entities: readonly EditorRichTextEntity[]
  private richTextDocument: EditorRichTextDocument | undefined

  readonly commands: EditorCommands
  readonly richCommands: EditorRichTextCommands

  constructor(initial: EditorRichTextDocument) {
    this.core = new EditorCore(initial.value)
    const length = this.core.getSnapshot().value.length
    this.marks = normalizeMarks(length, normalizeEditorTextRanges(initial.value, initial.marks))
    this.entities = normalizeEntities(length, normalizeEditorTextRanges(initial.value, initial.entities))
    this.commands = {
      setValue: (value, selection) => this.replaceDocumentValue(value, selection),
      setDocument: (document, selection) => this.replaceStructuredDocument(document, selection),
      syncDomValue: (before, value, selection) => this.syncDomValue(before, value, selection),
      insertText: (text) => {
        const selection = this.core.getSnapshot().selection
        this.replaceRange(selection.anchor, selection.focus, text)
      },
      replaceRange: (start, end, replacement, effect) => this.replaceRange(start, end, replacement, effect),
      replaceRangeWithNodes: (start, end, replacement, effect) =>
        this.replaceRangeWithNodes(start, end, replacement, effect),
      updateInlineControl: (id, update, effect) => this.updateInlineControl(id, update, effect),
      setSelection: (selection) => this.core.commands.setSelection(selection),
      selectAll: () => this.core.commands.selectAll(),
      clear: () => this.replaceDocumentValue("", { anchor: 0, focus: 0 }),
      reset: (value = "") => {
        this.marks = []
        this.entities = []
        this.core.commands.reset(value)
      },
      undo: () => this.core.commands.undo(),
      redo: () => this.core.commands.redo(),
      recordExternalEffect: (effect) => this.core.commands.recordExternalEffect(effect),
    }
    this.richCommands = {
      setDocument: (document, selection) => {
        const length = normalizeEditorNewlines(document.value).length
        this.marks = normalizeMarks(length, normalizeEditorTextRanges(document.value, document.marks))
        this.entities = normalizeEntities(length, normalizeEditorTextRanges(document.value, document.entities))
        this.core.commands.reset(document.value)
        if (selection) this.core.commands.setSelection(normalizeEditorTextSelection(document.value, selection))
      },
      replaceSelection: (content, effect) => {
        const selection = this.core.getSnapshot().selection
        this.replaceRange(selection.anchor, selection.focus, content.text, effect, content)
      },
      toggleMark: (kind, value) => this.changeMark(kind, value, "toggle"),
      setMark: (kind, value) => this.changeMark(kind, value, "set"),
      removeMark: (kind) => this.changeMark(kind, undefined, "remove"),
      clearMarks: () => this.clearMarks(),
    }
  }

  getSnapshot(): EditorSnapshot {
    return this.core.getSnapshot()
  }

  getRichTextDocument(): EditorRichTextDocument {
    const value = this.core.getSnapshot().value
    if (
      this.richTextDocument?.value === value &&
      this.richTextDocument.marks === this.marks &&
      this.richTextDocument.entities === this.entities
    ) {
      return this.richTextDocument
    }
    this.richTextDocument = { value, marks: this.marks, entities: this.entities }
    return this.richTextDocument
  }

  captureDocument(): EditorDocumentSnapshot {
    return this.core.captureDocument()
  }

  subscribe(listener: (snapshot: EditorSnapshot) => void): () => void {
    return this.core.subscribe(listener)
  }

  registerPlugin(plugin: EditorPlugin): () => void {
    return this.core.registerPlugin(plugin)
  }

  dispatch(event: EditorEvent): Promise<boolean> {
    return this.core.dispatch(event)
  }

  private syncDomValue(before: EditorDocumentSnapshot, value: string, selection: EditorSelection): void {
    selection = normalizeEditorTextSelection(value, selection)
    value = normalizeEditorNewlines(value)
    if (before.value === value) {
      this.core.commands.syncDomValue(before, value, selection)
      return
    }
    const change = findSingleReplacement(before.value, value)
    const previous = this.captureRanges()
    const transformed = transformRanges(previous, change.start, change.end, change.replacement.length)
    const next = {
      marks: normalizeMarks(value.length, transformed.marks),
      entities: normalizeEntities(value.length, transformed.entities),
    }
    this.restoreRanges(next)
    this.core.commands.syncDomValue(before, value, selection, rangeEffect(this, previous, next))
  }

  private replaceDocumentValue(value: string, selection?: EditorSelection): void {
    const current = this.core.getSnapshot()
    this.replaceRange(0, current.value.length, value)
    if (selection) this.core.commands.setSelection(normalizeEditorTextSelection(value, selection))
  }

  private replaceStructuredDocument(document: EditorDocument, selection?: EditorSelection): void {
    const current = this.core.getSnapshot()
    this.replaceRangeWithNodes(0, current.value.length, document.nodes)
    if (selection)
      this.core.commands.setSelection(normalizeEditorTextSelection(getEditorDocumentText(document), selection))
  }

  private replaceRange(
    start: number,
    end: number,
    replacement: string,
    outerEffect?: EditorExternalEffect,
    inserted?: EditorRichTextInsert,
  ): void {
    if (inserted) {
      inserted = {
        ...inserted,
        marks: normalizeEditorTextRanges(replacement, inserted.marks ?? []),
        entities: normalizeEditorTextRanges(replacement, inserted.entities ?? []),
      }
    }
    replacement = normalizeEditorNewlines(replacement)
    const length = this.core.getSnapshot().value.length
    const requestedStart = Math.max(0, Math.min(Math.min(start, end), length))
    const requestedEnd = Math.max(requestedStart, Math.min(Math.max(start, end), length))
    const atomicRange = resolveAtomicRange(this.entities, requestedStart, requestedEnd)
    const safeStart = atomicRange.start
    const safeEnd = atomicRange.end
    const previous = this.captureRanges()
    const transformed = transformRanges(previous, safeStart, safeEnd, replacement.length)
    const insertedMarks = (inserted?.marks ?? []).map((mark, index) => ({
      ...mark,
      id: `paste-mark:${safeStart}:${index}`,
      start: safeStart + mark.start,
      end: safeStart + mark.end,
    }))
    const insertedEntities = (inserted?.entities ?? []).map((entity, index) => ({
      ...entity,
      id: `paste-entity:${safeStart}:${index}`,
      start: safeStart + entity.start,
      end: safeStart + entity.end,
    }))
    const nextValueLength = length - (safeEnd - safeStart) + replacement.length
    const next = {
      marks: normalizeMarks(nextValueLength, [...transformed.marks, ...insertedMarks]),
      entities: normalizeEntities(nextValueLength, [...transformed.entities, ...insertedEntities]),
    }
    this.restoreRanges(next)
    const effect = combineEffects(rangeEffect(this, previous, next), outerEffect)
    this.core.commands.replaceRange(safeStart, safeEnd, replacement, effect)
  }

  private replaceRangeWithNodes(
    start: number,
    end: number,
    replacement: readonly EditorDocumentNode[],
    outerEffect?: EditorExternalEffect,
  ): void {
    replacement = normalizeEditorDocumentNewlines({ nodes: replacement }).nodes
    const length = this.core.getSnapshot().value.length
    const requestedStart = Math.max(0, Math.min(Math.min(start, end), length))
    const requestedEnd = Math.max(requestedStart, Math.min(Math.max(start, end), length))
    const atomicRange = resolveAtomicRange(this.entities, requestedStart, requestedEnd)
    const replacementLength = getEditorDocumentText({ nodes: replacement }).length
    const previous = this.captureRanges()
    const transformed = transformRanges(previous, atomicRange.start, atomicRange.end, replacementLength)
    const nextLength = length - (atomicRange.end - atomicRange.start) + replacementLength
    const next = {
      marks: normalizeMarks(nextLength, transformed.marks),
      entities: normalizeEntities(nextLength, transformed.entities),
    }
    this.restoreRanges(next)
    const effect = combineEffects(rangeEffect(this, previous, next), outerEffect)
    this.core.commands.replaceRangeWithNodes(atomicRange.start, atomicRange.end, replacement, effect)
  }

  private updateInlineControl(
    id: string,
    update: { readonly value: string | null; readonly text: string },
    outerEffect?: EditorExternalEffect,
  ): void {
    update = { ...update, text: normalizeEditorNewlines(update.text) }
    const range = getEditorDocumentNodeRanges(this.core.getSnapshot().document).find(
      (candidate) => candidate.node.type === "inlineControl" && candidate.node.id === id,
    )
    if (!range) return
    const previous = this.captureRanges()
    const transformed = transformRanges(previous, range.start, range.end, update.text.length)
    const nextLength = this.core.getSnapshot().value.length - (range.end - range.start) + update.text.length
    const next = {
      marks: normalizeMarks(nextLength, transformed.marks),
      entities: normalizeEntities(nextLength, transformed.entities),
    }
    this.restoreRanges(next)
    const effect = combineEffects(rangeEffect(this, previous, next), outerEffect)
    this.core.commands.updateInlineControl(id, update, effect)
  }

  private changeMark(kind: string, value: string | undefined, mode: "toggle" | "set" | "remove"): void {
    const { selection, value: text } = this.core.getSnapshot()
    const start = Math.min(selection.anchor, selection.focus)
    const end = Math.max(selection.anchor, selection.focus)
    if (start === end) return
    const previous = this.captureRanges()
    const fullyCovered = this.marks.some(
      (mark) => mark.kind === kind && mark.value === value && mark.start <= start && mark.end >= end,
    )
    const withoutSelection = removeMarkRange(this.marks, kind, start, end)
    const shouldAdd = mode === "set" || (mode === "toggle" && !fullyCovered)
    const marks = shouldAdd
      ? normalizeMarks(text.length, [
          ...withoutSelection,
          { id: `mark:${kind}:${start}:${end}`, kind, value, start, end },
        ])
      : withoutSelection
    const next = { marks, entities: this.entities }
    this.restoreRanges(next)
    this.core.commands.recordExternalEffect(rangeEffect(this, previous, next))
  }

  private clearMarks(): void {
    const { selection } = this.core.getSnapshot()
    const start = Math.min(selection.anchor, selection.focus)
    const end = Math.max(selection.anchor, selection.focus)
    if (start === end || !this.marks.some((mark) => mark.start < end && mark.end > start)) return
    const previous = this.captureRanges()
    const next = { marks: removeAllMarkRanges(this.marks, start, end), entities: this.entities }
    this.restoreRanges(next)
    this.core.commands.recordExternalEffect(rangeEffect(this, previous, next))
  }

  private captureRanges() {
    return { marks: this.marks, entities: this.entities }
  }

  restoreRanges(value: {
    readonly marks: readonly EditorRichTextMark[]
    readonly entities: readonly EditorRichTextEntity[]
  }): void {
    this.marks = value.marks
    this.entities = value.entities
  }
}

function resolveAtomicRange(
  entities: readonly EditorRichTextEntity[],
  start: number,
  end: number,
): { start: number; end: number } {
  let nextStart = start
  let nextEnd = end
  for (const entity of entities) {
    if (!entity.atomic) continue
    if (start === end && entity.start < start && entity.end > start) {
      return { start: entity.end, end: entity.end }
    }
    if (entity.start < end && entity.end > start) {
      nextStart = Math.min(nextStart, entity.start)
      nextEnd = Math.max(nextEnd, entity.end)
    }
  }
  return { start: nextStart, end: nextEnd }
}

function rangeEffect(
  target: RichTextEditorCore,
  before: { readonly marks: readonly EditorRichTextMark[]; readonly entities: readonly EditorRichTextEntity[] },
  after: { readonly marks: readonly EditorRichTextMark[]; readonly entities: readonly EditorRichTextEntity[] },
): EditorExternalEffect {
  return {
    undo: () => target.restoreRanges(before),
    redo: () => target.restoreRanges(after),
  }
}

function combineEffects(first: EditorExternalEffect, second?: EditorExternalEffect): EditorExternalEffect {
  return {
    undo: () => {
      second?.undo()
      first.undo()
    },
    redo: () => {
      first.redo?.()
      second?.redo?.()
    },
  }
}

function findSingleReplacement(before: string, after: string): { start: number; end: number; replacement: string } {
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

function transformRanges(
  ranges: { readonly marks: readonly EditorRichTextMark[]; readonly entities: readonly EditorRichTextEntity[] },
  start: number,
  end: number,
  replacementLength: number,
) {
  const transform = <T extends EditorRichTextMark | EditorRichTextEntity>(range: T): T | null => {
    const delta = replacementLength - (end - start)
    if (range.end <= start) return range
    if (range.start >= end) return { ...range, start: range.start + delta, end: range.end + delta }
    const beginsBefore = range.start < start
    const endsAfter = range.end > end
    const nextStart = beginsBefore ? range.start : start
    const nextEnd = endsAfter ? range.end + delta : start + (beginsBefore && endsAfter ? replacementLength : 0)
    return nextEnd > nextStart ? { ...range, start: nextStart, end: nextEnd } : null
  }
  return {
    marks: ranges.marks.map(transform).filter((range): range is EditorRichTextMark => Boolean(range)),
    entities: ranges.entities.map(transform).filter((range): range is EditorRichTextEntity => Boolean(range)),
  }
}

function removeMarkRange(
  marks: readonly EditorRichTextMark[],
  kind: string,
  start: number,
  end: number,
): readonly EditorRichTextMark[] {
  const result: EditorRichTextMark[] = []
  for (const mark of marks) {
    if (mark.kind !== kind || mark.end <= start || mark.start >= end) {
      result.push(mark)
      continue
    }
    if (mark.start < start) result.push({ ...mark, id: `${mark.id}:left`, end: start })
    if (mark.end > end) result.push({ ...mark, id: `${mark.id}:right`, start: end })
  }
  return result
}

function removeAllMarkRanges(
  marks: readonly EditorRichTextMark[],
  start: number,
  end: number,
): readonly EditorRichTextMark[] {
  const result: EditorRichTextMark[] = []
  for (const mark of marks) {
    if (mark.end <= start || mark.start >= end) {
      result.push(mark)
      continue
    }
    if (mark.start < start) result.push({ ...mark, id: `${mark.id}:left`, end: start })
    if (mark.end > end) result.push({ ...mark, id: `${mark.id}:right`, start: end })
  }
  return result
}

function normalizeMarks(length: number, marks: readonly EditorRichTextMark[]): readonly EditorRichTextMark[] {
  const sorted = marks
    .filter((mark) => mark.start >= 0 && mark.end > mark.start && mark.end <= length)
    .sort(
      (left, right) =>
        left.kind.localeCompare(right.kind) ||
        (left.value ?? "").localeCompare(right.value ?? "") ||
        left.start - right.start,
    )
  const result: EditorRichTextMark[] = []
  for (const mark of sorted) {
    const previous = result.at(-1)
    if (previous && previous.kind === mark.kind && previous.value === mark.value && previous.end >= mark.start) {
      result[result.length - 1] = { ...previous, end: Math.max(previous.end, mark.end) }
    } else result.push(mark)
  }
  return result
}

function normalizeEntities(length: number, entities: readonly EditorRichTextEntity[]): readonly EditorRichTextEntity[] {
  const sorted = entities
    .filter((entity) => entity.start >= 0 && entity.end > entity.start && entity.end <= length)
    .sort(
      (left, right) => left.start - right.start || entityPriority(left) - entityPriority(right) || right.end - left.end,
    )
  const result: EditorRichTextEntity[] = []
  for (const entity of sorted) {
    const previous = result.at(-1)
    if (previous && previous.kind === entity.kind && previous.value === entity.value && previous.end === entity.start) {
      result[result.length - 1] = { ...previous, end: entity.end }
    } else if (!previous || previous.end <= entity.start) result.push(entity)
  }
  return result
}

function entityPriority(entity: EditorRichTextEntity): number {
  return entity.kind === "link" ? 0 : 1
}
