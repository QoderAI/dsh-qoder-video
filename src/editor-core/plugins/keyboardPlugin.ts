import type { EditorPlugin } from "../editorTypes.js"

export function createKeyboardPlugin(options: {
  readonly onSubmit: () => void | Promise<void>
  /** 带 ⌘/Ctrl 的 Enter 提交；未提供时与普通 Enter 一致，由消费侧决定差异化语义。 */
  readonly onModifierEnterSubmit?: () => void | Promise<void>
}): EditorPlugin {
  return {
    id: "keyboard",
    priority: 100,
    handle(event, context) {
      if (event.type !== "keyDown" || event.event.isComposing) return false
      const key = event.event.key.toLowerCase()
      const modifier = event.event.metaKey || event.event.ctrlKey

      if (modifier && key === "z" && !event.event.shiftKey) {
        context.commands.undo()
        return true
      }
      if (modifier && ((key === "z" && event.event.shiftKey) || key === "y")) {
        context.commands.redo()
        return true
      }
      if (event.event.key === "Enter" && !event.event.shiftKey && !event.event.altKey) {
        if (modifier) {
          void (options.onModifierEnterSubmit ?? options.onSubmit)()
          return true
        }
        void options.onSubmit()
        return true
      }
      if (event.event.key === "Enter" && (event.event.shiftKey || event.event.altKey)) {
        context.commands.insertText("\n")
        return true
      }
      return false
    },
  }
}
