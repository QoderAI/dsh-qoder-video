/**
 * [INPUT]: (InputProps) - 单行文本输入框属性
 * [OUTPUT]: (JSX.Element) - 渲染支持 outline / filled、错误语义与可选装饰焦点反馈的单行文本输入框
 * [POS]: components/Input/index.tsx - 单行文本输入框组件
 *
 * [PROTOCOL]:
 * 1. 文件逻辑变更时必须同步更新此 Header
 * 2. 更新后必须上浮检查 L2（components/CLAUDE.md）、L1（qoder-design/CLAUDE.md）文档
 * 3. Token 使用检查：所有颜色是否使用 token
 */
import * as React from "react"
import { clsx } from "clsx"
import type { ButtonProps } from "../Button"

export interface InputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "size"> {
  /**
   * 输入框视觉类型
   * @default "outline"
   */
  variant?: "outline" | "filled"
  /**
   * 输入框尺寸；API 与 Button 对齐。
   * @default "md"
   */
  size?: ButtonProps["size"]
  /**
   * 原生 input size 属性
   */
  htmlSize?: number
  /**
   * 错误状态
   */
  error?: boolean
  /**
   * outline 类型的焦点反馈；shadow 仅用于已确认且预留外扩安全区的装饰场景
   * @default "border"
   */
  focusVariant?: "border" | "shadow"
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, variant = "outline", size = "md", htmlSize, error, focusVariant = "border", "aria-invalid": ariaInvalid, ...props }, ref) => {
    const invalid = Boolean(error) || (ariaInvalid != null && ariaInvalid !== false && ariaInvalid !== "false")
    const resolvedAriaInvalid = error ? true : ariaInvalid
    const sizeStyles = {
      sm: "h-5 px-2 text-xs leading-4",
      md: "h-7 px-3 text-[13px] leading-4",
      lg: "h-9 px-4 text-sm leading-5",
      custom: "",
    }
    const variantStyles = {
      outline: "bg-bg-container",
      filled: "border-transparent bg-fill-tertiary hover:bg-fill-secondary focus:border-transparent focus:bg-fill-secondary",
    }

    return (
      <input
        type={type}
        ref={ref}
        size={htmlSize}
        aria-invalid={resolvedAriaInvalid}
        className={clsx(
          "flex w-full squircle-2xl border py-0 text-text transition-[color,background-color,border-color,box-shadow,opacity] duration-150 motion-reduce:transition-none",
          sizeStyles[size],
          variantStyles[variant],
          "placeholder:text-text-quaternary",
          "focus:outline-none focus:ring-0",
          "disabled:cursor-not-allowed disabled:opacity-50",
          // search 类型样式
          type === "search" &&
            "[&::-webkit-search-cancel-button]:appearance-none [&::-webkit-search-decoration]:appearance-none [&::-webkit-search-results-button]:appearance-none [&::-webkit-search-results-decoration]:appearance-none",
          // file 类型样式
          type === "file" &&
            "p-0 pr-3 italic text-text-tertiary file:me-3 file:h-full file:border-0 file:border-r file:border-solid file:border-border-tertiary file:bg-transparent file:px-3 file:text-sm file:font-medium file:not-italic file:text-text",
          // number 类型样式
          type === "number" &&
            "[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none",
          // 错误状态
          invalid
            ? "border-error focus:border-error"
            : variant === "outline" && [
                "border-border-tertiary",
                focusVariant === "shadow"
                  ? "focus:border-transparent focus:shadow-input-focus"
                  : "focus:border-border",
              ],
          className
        )}
        {...props}
      />
    )
  }
)
Input.displayName = "Input"

export { Input }
