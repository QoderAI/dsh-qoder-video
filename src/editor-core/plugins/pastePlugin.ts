import type { EditorExternalEffect, EditorPlugin } from "../editorTypes.js"

export function createPastePlugin(options: {
  readonly largeTextThreshold?: number
  readonly preferTextOverImages?: boolean
  readonly onAddFiles?: (files: readonly File[]) => EditorExternalEffect | void | Promise<EditorExternalEffect | void>
  readonly onAddLargeText?: (text: string) => EditorExternalEffect | void | Promise<EditorExternalEffect | void>
}): EditorPlugin {
  const threshold = options.largeTextThreshold ?? 10_000
  return {
    id: "paste",
    priority: 90,
    async handle(event, context) {
      if (event.type !== "paste") return false
      const { files, text } = event.payload
      const preferText = options.preferTextOverImages && text.length > 0 && files.every((file) => file.type.startsWith("image/"))
      if (files.length > 0 && !preferText) {
        const effect = await options.onAddFiles?.(event.payload.files)
        if (effect) context.commands.recordExternalEffect(effect)
        return true
      }
      if (text.length === 0) return true
      if (event.payload.text.length >= threshold && options.onAddLargeText) {
        const effect = await options.onAddLargeText(event.payload.text)
        if (effect) context.commands.recordExternalEffect(effect)
        return true
      }
      context.commands.insertText(event.payload.text)
      return true
    },
  }
}
