/**
 * [INPUT]: (LabelProps) - 表单标签属性（继承自 Radix UI Label）
 * [OUTPUT]: (JSX.Element) - 渲染表单标签
 * [POS]: components/Label/index.tsx - 表单标签组件
 *
 * [PROTOCOL]:
 * 1. 文件逻辑变更时必须同步更新此 Header
 * 2. 更新后必须上浮检查 L2（components/CLAUDE.md）、L1（qoder-design/CLAUDE.md）文档
 * 3. Token 使用检查：所有颜色是否使用 token
 */
import * as React from "react"
import * as LabelPrimitive from "@radix-ui/react-label"
import { clsx } from "clsx"

export type LabelProps =
  React.ComponentPropsWithoutRef<typeof LabelPrimitive.Root>

const Label = React.forwardRef<
  React.ElementRef<typeof LabelPrimitive.Root>,
  LabelProps
>(({ className, ...props }, ref) => (
  <LabelPrimitive.Root
    ref={ref}
    data-slot="label"
    className={clsx(
      "flex items-center gap-2 text-xs font-medium leading-[18px] text-text select-none",
      "group-data-[disabled=true]/field:pointer-events-none group-data-[disabled=true]/field:opacity-50",
      "peer-disabled:cursor-not-allowed peer-disabled:opacity-50",
      className
    )}
    {...props}
  />
))
Label.displayName = "Label"

export { Label }
