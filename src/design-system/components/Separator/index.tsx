/**
 * [INPUT]: (SeparatorProps) - 分隔符属性
 * [OUTPUT]: (JSX.Element) - 渲染水平或垂直分隔线
 * [POS]: components/Separator/index.tsx - 分隔符组件
 *
 * [PROTOCOL]:
 * 1. 文件逻辑变更时必须同步更新此 Header
 * 2. 更新后必须上浮检查 L2（components/CLAUDE.md）、L1（qoder-design/CLAUDE.md）文档
 * 3. Token 使用检查：所有颜色是否使用 token
 */
import * as React from "react"
import { clsx } from "clsx"

export interface SeparatorProps extends React.HTMLAttributes<HTMLDivElement> {
  /**
   * 分隔线方向
   * @default "horizontal"
   */
  orientation?: "horizontal" | "vertical"
  /**
   * 是否作为装饰性元素（无语义含义）
   * @default true
   */
  decorative?: boolean
}

const Separator = React.forwardRef<HTMLDivElement, SeparatorProps>(
  (
    { className, orientation = "horizontal", decorative = true, ...props },
    ref
  ) => (
    <div
      ref={ref}
      data-slot="separator"
      role={decorative ? "none" : "separator"}
      aria-orientation={decorative ? undefined : orientation}
      data-orientation={orientation}
      className={clsx(
        "shrink-0 bg-border-tertiary",
        orientation === "horizontal" ? "h-px w-full" : "h-full w-px",
        className
      )}
      {...props}
    />
  )
)
Separator.displayName = "Separator"

export { Separator }
