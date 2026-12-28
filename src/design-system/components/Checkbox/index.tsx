/**
 * [INPUT]: (CheckboxProps) - 复选框属性、sm/md/lg 尺寸（继承自 Radix UI）
 * [OUTPUT]: (Checkbox, CheckboxCheckIndicator) - 渲染复选框并复用可逆勾选描边动效
 * [POS]: components/Checkbox/index.tsx - 复选框组件（Radix UI 封装与状态动效）
 *
 * [PROTOCOL]:
 * 1. 文件逻辑变更时必须同步更新此 Header
 * 2. 更新后必须上浮检查 L2（components/CLAUDE.md）、L1（qoder-design/CLAUDE.md）文档
 * 3. Token 使用检查：所有颜色是否使用 token
 */
import * as React from "react"
import * as CheckboxPrimitive from "@radix-ui/react-checkbox"
import { clsx } from "clsx"

export type CheckboxProps = Omit<
  React.ComponentPropsWithoutRef<typeof CheckboxPrimitive.Root>,
  "size"
> & {
  /**
   * 复选框尺寸
   * @default "md"
   */
  size?: "sm" | "md" | "lg"
}

const checkboxSizeClassNames = {
  sm: {
    root: "size-3.5",
    indicator: "size-2",
  },
  md: {
    root: "size-4",
    indicator: "size-[10px]",
  },
  lg: {
    root: "size-5 rounded-md",
    indicator: "size-3",
  },
} as const

export function CheckboxCheckIndicator({
  className,
  ...props
}: React.SVGAttributes<SVGSVGElement>) {
  return (
    <svg
      className={className}
      viewBox="0 0 10 10"
      fill="none"
      aria-hidden
      {...props}
    >
      <path
        data-slot="checkbox-check"
        d="M1 5.1L3.7 7.8L9 1.5"
        pathLength="11"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="[stroke-dasharray:11] [stroke-dashoffset:11] transition-[stroke-dashoffset] duration-[100ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-data-[state=checked]/checkbox-indicator:[stroke-dashoffset:0] group-data-[state=checked]/checkbox-indicator:duration-200 motion-reduce:transition-none"
      />
    </svg>
  )
}

const Checkbox = React.forwardRef<
  React.ElementRef<typeof CheckboxPrimitive.Root>,
  CheckboxProps
>(({ className, size = "md", ...props }, ref) => {
  const sizeClassNames = checkboxSizeClassNames[size]

  return (
    <CheckboxPrimitive.Root
      ref={ref}
      className={clsx(
        "peer shrink-0 cursor-pointer rounded border border-border-tertiary bg-bg-container transition-[background-color,border-color] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
        "focus-visible:outline-none focus-visible:border-primary-border focus-visible:bg-primary-bg data-[state=checked]:focus-visible:bg-primary-active",
        "disabled:cursor-not-allowed disabled:data-[state=unchecked]:bg-fill-secondary disabled:data-[state=checked]:opacity-50 disabled:data-[state=indeterminate]:opacity-50",
        "data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=checked]:text-white",
        "data-[state=indeterminate]:border-primary data-[state=indeterminate]:bg-primary data-[state=indeterminate]:text-white",
        sizeClassNames.root,
        className,
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator
        forceMount
        className="group/checkbox-indicator relative flex size-full items-center justify-center text-[var(--color-text-on-primary)]"
      >
        {/* 常驻描边路径让快速取消选中时可以从当前进度平滑反向收回。 */}
        <CheckboxCheckIndicator className={sizeClassNames.indicator} />
        <svg
          className={clsx(
            "absolute opacity-0 group-data-[state=indeterminate]/checkbox-indicator:opacity-100",
            sizeClassNames.indicator,
          )}
          viewBox="0 0 10 10"
          fill="none"
          aria-hidden
        >
          <path
            data-slot="checkbox-indeterminate"
            d="M2 5H8"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  )
})
Checkbox.displayName = CheckboxPrimitive.Root.displayName

export { Checkbox }
