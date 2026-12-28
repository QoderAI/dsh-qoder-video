/**
 * [INPUT]: (TextareaProps) - 多行文本输入框属性
 * [OUTPUT]: (JSX.Element) - 渲染支持统一外形、滚动条、错误语义与可选装饰焦点反馈的原生多行文本输入框
 * [POS]: components/Textarea/index.tsx - 多行文本输入框组件
 *
 * [PROTOCOL]:
 * 1. 文件逻辑变更时必须同步更新此 Header
 * 2. 更新后必须上浮检查 L2（components/CLAUDE.md）、L1（qoder-design/CLAUDE.md）文档
 * 3. Token 使用检查：所有颜色是否使用 token
 */
import * as React from "react"
import { clsx } from "clsx"

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  /**
   * 错误状态
   */
  error?: boolean
  /**
   * 是否使用默认最小高度 80px；设为 false 时可由 className 完全控制高度（如 QuickPick 单行 56px）
   * @default true
   */
  defaultMinHeight?: boolean
  /**
   * 是否关闭 focus 时的环/边框高亮（绿色）；设为 true 时聚焦无视觉变化
   * @default false
   */
  disableFocusHighlight?: boolean
  /**
   * 焦点反馈；shadow 仅用于已确认且预留外扩安全区的装饰场景
   * @default "border"
   */
  focusVariant?: "border" | "shadow"
}

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, error, defaultMinHeight = true, disableFocusHighlight = false, focusVariant = "border", "aria-invalid": ariaInvalid, ...props }, ref) => {
    const invalid = Boolean(error) || (ariaInvalid != null && ariaInvalid !== false && ariaInvalid !== "false")
    const resolvedAriaInvalid = error ? true : ariaInvalid

    return (
      <textarea
        aria-invalid={resolvedAriaInvalid}
        className={clsx(
          "flex w-full squircle-2xl border bg-bg-container px-3 py-2 text-[13px] font-normal leading-5 text-text transition-[color,background-color,border-color,box-shadow,opacity] duration-150 motion-reduce:transition-none",
          defaultMinHeight && "min-h-[80px]",
          "placeholder:text-text-quaternary",
          "disabled:cursor-not-allowed disabled:opacity-50",
          "resize-none overflow-y-auto",
          "[&::-webkit-scrollbar]:size-1.5",
          "[&::-webkit-scrollbar-track]:my-2 [&::-webkit-scrollbar-track]:bg-transparent",
          "[&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-transparent",
          "[&::-webkit-scrollbar-thumb]:transition-[background-color] [&::-webkit-scrollbar-thumb]:duration-150",
          "hover:[&::-webkit-scrollbar-thumb]:bg-fill focus:[&::-webkit-scrollbar-thumb]:bg-fill",
          "motion-reduce:[&::-webkit-scrollbar-thumb]:transition-none",
          disableFocusHighlight
            ? "focus:outline-none focus:ring-0 focus:border-0"
            : invalid
              ? "focus:outline-none focus:ring-0 focus:border-error"
              : focusVariant === "shadow"
                ? "focus:outline-none focus:ring-0 focus:border-transparent focus:shadow-input-focus"
                : "focus:outline-none focus:ring-0 focus:border-border",
          invalid
            ? "border-error"
            : "border-border-tertiary",
          className
        )}
        ref={ref}
        {...props}
      />
    )
  }
)
Textarea.displayName = "Textarea"

export { Textarea }
