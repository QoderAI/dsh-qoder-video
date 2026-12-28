/**
 * [INPUT]: (PopoverContentProps) - Radix 属性、实色与两档毛玻璃材质、内容内距与可选入场动效
 * [OUTPUT]: (JSX.Element) - 渲染弹出框，支持上移淡入与减少动态效果
 * [POS]: components/Popover/index.tsx - 弹出框组件（Radix UI 封装）
 *
 * [PROTOCOL]:
 * 1. 文件逻辑变更时必须同步更新此 Header
 * 2. 更新后必须上浮检查 L2（components/CLAUDE.md）、L1（qoder-design/CLAUDE.md）文档
 * 3. Token 使用检查：所有颜色是否使用 token
 * 4. 导出检查：是否正确导出所有 Popover 子组件
 */
import * as React from "react"
import * as PopoverPrimitive from "@radix-ui/react-popover"
import { clsx } from "clsx"
import { motion, useReducedMotion } from "framer-motion"
import { floatingLayerSurfaceStyles, glassSurfaceClassName, type FloatingLayerSurface } from "../GlassSurface"

const Popover = PopoverPrimitive.Root

const PopoverTrigger = PopoverPrimitive.Trigger

const PopoverAnchor = PopoverPrimitive.Anchor

const PopoverClose = PopoverPrimitive.Close

const floatingLayerClassName =
  `border-border-tertiary text-text ${glassSurfaceClassName}`
const solidLayerClassName = "bg-bg-container"

export interface PopoverContentProps
  extends React.ComponentPropsWithoutRef<typeof PopoverPrimitive.Content> {
  /**
   * 强制使用深色主题
   */
  forceDark?: boolean
  /**
   * 浮层材质，默认保持原有玻璃效果。glass-subtle 使用更实的底色和更轻的模糊。
   */
  surface?: FloatingLayerSurface
  /** 自带完整表面的内容可选择无内距；默认保留菜单式上下内距。 */
  padding?: "default" | "none"
  /** 默认保留缩放动效；slide-up 从下方 4px 淡入，不缩放。 */
  animation?: "scale" | "slide-up"
}

const PopoverContent = React.forwardRef<
  React.ElementRef<typeof PopoverPrimitive.Content>,
  PopoverContentProps
>(
  (
    {
      className,
      align = "center",
      sideOffset = 4,
      collisionPadding = 16,
      forceDark = true,
      surface = "glass",
      padding = "default",
      animation = "scale",
      children,
      style,
      ...props
    },
    ref
  ) => {
    const reduceMotion = useReducedMotion() ?? false
    const hidden = animation === "slide-up"
      ? { opacity: 0, y: 4 }
      : { opacity: 0, scale: 0.95, y: -4 }
    const visible = animation === "slide-up"
      ? { opacity: 1, y: 0 }
      : { opacity: 1, scale: 1, y: 0 }
    return (
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          ref={ref}
          align={align}
          sideOffset={sideOffset}
          collisionPadding={collisionPadding}
          asChild
          data-popover="true"
          {...props}
        >
          <motion.div
            className={clsx(
              "z-50 min-w-[200px] overflow-hidden rounded-lg border text-sm",
              padding === "default" && "py-1",
              floatingLayerClassName,
              surface === "solid" && solidLayerClassName,
              forceDark && "dark",
              className
            )}
            style={{
              ...floatingLayerSurfaceStyles[surface],
              ...style,
            }}
            initial={reduceMotion ? false : hidden}
            animate={visible}
            exit={hidden}
            transition={{ duration: reduceMotion ? 0 : 0.15, ease: [0.16, 1, 0.3, 1] }}
          >
            {children}
          </motion.div>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    )
  }
)
PopoverContent.displayName = PopoverPrimitive.Content.displayName

export { Popover, PopoverTrigger, PopoverContent, PopoverAnchor, PopoverClose }
