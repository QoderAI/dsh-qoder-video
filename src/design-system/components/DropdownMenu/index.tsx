/**
 * [INPUT]: (DropdownMenu primitive props) - Radix 菜单属性、实色与两档毛玻璃材质
 * [OUTPUT]: (JSX.Element) - 渲染带动画、局部呈现登记与右键事件边界的菜单；嵌套选择面板按统一内轮廓绘制当前项与高亮
 * [POS]: components/DropdownMenu/index.tsx - 下拉菜单组件（Radix UI 封装）
 *
 * [PROTOCOL]:
 * 1. 文件逻辑变更时必须同步更新此 Header
 * 2. 更新后必须上浮检查 L2（components/CLAUDE.md）、L1（qoder-design/CLAUDE.md）文档
  * 3. Token 使用检查：所有颜色是否使用 token
 * 4. 导出检查：是否正确导出所有 DropdownMenu 子组件
 */
import * as React from "react"
import * as DropdownMenuPrimitive from "@radix-ui/react-dropdown-menu"
import { clsx } from "clsx"
import { motion } from "framer-motion"
import { useDialogPresenceRef } from "../../lib/useDialogPresenceRef"
import { floatingLayerSurfaceStyles, glassSurfaceClassName, type FloatingLayerSurface } from "../GlassSurface"
import { KBD_FONT_FAMILY } from "../Kbd"
import "../../insetSurface.css"

type DropdownMenuSize = "md" | "sm"

const DropdownMenu = DropdownMenuPrimitive.Root

const DropdownMenuTrigger = DropdownMenuPrimitive.Trigger

const DropdownMenuGroup = DropdownMenuPrimitive.Group

const DropdownMenuPortal = DropdownMenuPrimitive.Portal

const DropdownMenuSub = DropdownMenuPrimitive.Sub

const DropdownMenuRadioGroup = DropdownMenuPrimitive.RadioGroup

const DropdownMenuSizeContext = React.createContext<DropdownMenuSize>("md")
const DropdownMenuShapeContext = React.createContext<"default" | "nested">("default")
const DropdownMenuSurfaceContext =
  React.createContext<FloatingLayerSurface>("solid")

const floatingLayerBaseClassName =
  `border-border-tertiary text-text ${glassSurfaceClassName}`
const solidLayerClassName = "bg-bg-container"

const DropdownMenuSubTrigger = React.forwardRef<
  React.ElementRef<typeof DropdownMenuPrimitive.SubTrigger>,
  React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.SubTrigger> & {
    inset?: boolean
  }
>(({ className, inset, children, ...props }, ref) => {
  const size = React.useContext(DropdownMenuSizeContext)
  return (
    <DropdownMenuPrimitive.SubTrigger
      ref={ref}
      className={clsx(
        "flex w-full cursor-pointer select-none items-center outline-none hover:bg-fill-secondary focus:bg-fill-secondary data-[highlighted]:bg-fill-secondary data-[state=open]:bg-fill-secondary data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
        size === "sm"
          ? "gap-1.5 rounded-md px-1.5 py-1.5 text-[12px] leading-4 [&>svg]:h-3.5 [&>svg]:w-3.5"
          : "gap-2 rounded-sm p-2 text-xs [&>svg]:h-3.5 [&>svg]:w-3.5",
        "[&>svg]:shrink-0",
        inset && (size === "sm" ? "pl-6" : "pl-8"),
        className
      )}
      {...props}
    >
      {children}
      <svg
        className={clsx("ml-auto", size === "sm" ? "size-3.5" : "size-4")}
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        viewBox="0 0 24 24"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M9 5l7 7-7 7"
        />
      </svg>
    </DropdownMenuPrimitive.SubTrigger>
  )
})
DropdownMenuSubTrigger.displayName =
  DropdownMenuPrimitive.SubTrigger.displayName

const DropdownMenuSubContent = React.forwardRef<
  React.ElementRef<typeof DropdownMenuPrimitive.SubContent>,
  React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.SubContent> & {
    size?: DropdownMenuSize
    /** 省略时沿用父菜单的浮层材质。 */
    surface?: FloatingLayerSurface
  }
>(({ className, children, collisionPadding = 16, size = "md", surface, style, onContextMenu, ...props }, ref) => {
  const parentSurface = React.useContext(DropdownMenuSurfaceContext)
  const resolvedSurface = surface ?? parentSurface
  const presenceRef = useDialogPresenceRef(ref, !props.hidden, false, "bounds")

  return (
    <DropdownMenuPrimitive.SubContent
      ref={presenceRef}
      collisionPadding={collisionPadding}
      asChild
      {...props}
    >
      <motion.div
        className={clsx(
          /* p-1 与 Item p-2 组合：四边到文案均为 4px+8px=12px */
          "z-50 w-fit min-w-[8rem] overflow-hidden rounded-lg border p-1",
          floatingLayerBaseClassName,
          resolvedSurface === "solid" && solidLayerClassName,
          className
        )}
        style={{
          ...floatingLayerSurfaceStyles[resolvedSurface],
          ...style,
        }}
        initial={{ opacity: 0, scale: 0.95, y: -4 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: -4 }}
        transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
        onContextMenu={(event) => {
          event.stopPropagation()
          onContextMenu?.(event)
        }}
      >
        <DropdownMenuSurfaceContext.Provider value={resolvedSurface}>
          <DropdownMenuShapeContext.Provider value="default">
            <DropdownMenuSizeContext.Provider value={size}>
              {children}
            </DropdownMenuSizeContext.Provider>
          </DropdownMenuShapeContext.Provider>
        </DropdownMenuSurfaceContext.Provider>
      </motion.div>
    </DropdownMenuPrimitive.SubContent>
  )
})
DropdownMenuSubContent.displayName =
  DropdownMenuPrimitive.SubContent.displayName

const DropdownMenuContent = React.forwardRef<
  React.ElementRef<typeof DropdownMenuPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Content> & {
    size?: DropdownMenuSize
    /** 浮层材质，默认实色。glass-subtle 使用更实的底色和更轻的模糊。 */
    surface?: FloatingLayerSurface
    /** 嵌套选择面板使用连续曲率外框，行背景按统一留白内缩；省略时保留普通菜单外观。 */
    shape?: "default" | "nested"
    /** 悬停等非主动打开场景可 preventDefault，保留原输入焦点；默认仍自动聚焦菜单。 */
    onOpenAutoFocus?: (event: Event) => void
    /** 默认自动向宿主登记浮层呈现；manual 时由消费方按实际覆盖范围自行通知宿主，用于不一定覆盖宿主原生内容的菜单。 */
    hostPresence?: "auto" | "manual"
  }
>(({ className, children, sideOffset = 4, collisionPadding = 16, size = "md", surface = "solid", shape = "default", hostPresence = "auto", style, onContextMenu, ...props }, ref) => {
  const presenceRef = useDialogPresenceRef(ref, !props.hidden && hostPresence === "auto", false, "bounds")
  return (
    <DropdownMenuPrimitive.Portal>
      <DropdownMenuPrimitive.Content
        ref={presenceRef}
        sideOffset={sideOffset}
        collisionPadding={collisionPadding}
        asChild
        {...props}
      >
        <motion.div
          className={clsx(
            "z-50 w-fit min-w-[8rem] overflow-hidden rounded-lg border p-1",
            shape === "nested" && "qoder-nested-menu",
            floatingLayerBaseClassName,
            surface === "solid" && solidLayerClassName,
            className
          )}
          style={{
            ...floatingLayerSurfaceStyles[surface],
            ...style,
          }}
          initial={{ opacity: 0, scale: 0.95, y: -4 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: -4 }}
          transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
          onContextMenu={(event) => {
            event.stopPropagation()
            onContextMenu?.(event)
          }}
        >
          <DropdownMenuSurfaceContext.Provider value={surface}>
            <DropdownMenuShapeContext.Provider value={shape}>
              <DropdownMenuSizeContext.Provider value={size}>
                {children}
              </DropdownMenuSizeContext.Provider>
            </DropdownMenuShapeContext.Provider>
          </DropdownMenuSurfaceContext.Provider>
        </motion.div>
      </DropdownMenuPrimitive.Content>
    </DropdownMenuPrimitive.Portal>
  )
})
DropdownMenuContent.displayName = DropdownMenuPrimitive.Content.displayName

const DropdownMenuItem = React.forwardRef<
  React.ElementRef<typeof DropdownMenuPrimitive.Item>,
  React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Item> & {
    inset?: boolean
    variant?: "default" | "destructive"
    /** 表达选择器的当前项；嵌套面板中与悬浮、键盘高亮共用同一背景轮廓。 */
    selected?: boolean
  }
>(({ className, inset, variant = "default", selected = false, ...props }, ref) => {
  const size = React.useContext(DropdownMenuSizeContext)
  const nested = React.useContext(DropdownMenuShapeContext) === "nested"
  return (
    <DropdownMenuPrimitive.Item
      ref={ref}
      data-selected={selected || undefined}
      data-variant={variant}
      className={clsx(
        "relative flex w-full min-w-0 cursor-pointer select-none items-center whitespace-nowrap outline-none transition-colors [&_svg]:shrink-0 data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
        size === "sm"
          ? "gap-1.5 rounded-md px-1.5 py-1.5 text-[12px] leading-4 [&_svg]:h-3.5 [&_svg]:w-3.5"
          : "gap-2 rounded-sm p-2 text-xs [&_svg]:h-3.5 [&_svg]:w-3.5",
        nested && "qoder-inset-surface qoder-nested-menu-item",
        !nested && selected && "bg-fill-tertiary",
        variant === "default" && (nested
          ? "focus:text-text data-[highlighted]:text-text"
          : "hover:bg-fill-secondary focus:bg-fill-secondary focus:text-text data-[highlighted]:bg-fill-secondary data-[highlighted]:text-text"),
        variant === "destructive" && (nested
          ? "text-error focus:text-error data-[highlighted]:text-error"
          : "text-error hover:bg-error-bg focus:bg-error-bg focus:text-error data-[highlighted]:bg-error-bg data-[highlighted]:text-error"),
        inset && (size === "sm" ? "pl-6" : "pl-8"),
        className
      )}
      {...props}
    />
  )
})
DropdownMenuItem.displayName = DropdownMenuPrimitive.Item.displayName

const DropdownMenuCheckboxItem = React.forwardRef<
  React.ElementRef<typeof DropdownMenuPrimitive.CheckboxItem>,
  React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.CheckboxItem>
>(({ className, children, checked, ...props }, ref) => {
  const size = React.useContext(DropdownMenuSizeContext)
  return (
    <DropdownMenuPrimitive.CheckboxItem
      ref={ref}
      className={clsx(
        "relative flex w-full min-w-0 cursor-pointer select-none items-center whitespace-nowrap outline-none transition-colors [&_svg]:shrink-0 hover:bg-fill-secondary focus:bg-fill-secondary focus:text-text data-[highlighted]:bg-fill-secondary data-[highlighted]:text-text data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
        size === "sm"
          ? "gap-1.5 rounded-md py-1.5 pl-1.5 pr-6 text-[12px] leading-4 [&_svg]:h-3.5 [&_svg]:w-3.5"
          : "gap-2 rounded-sm py-2 pl-2 pr-8 text-xs [&_svg]:h-3.5 [&_svg]:w-3.5",
        className
      )}
      checked={checked}
      {...props}
    >
      {children}
      <span className={clsx("absolute flex items-center justify-center", size === "sm" ? "right-1.5 size-3.5" : "right-2 size-3.5")}>
        <DropdownMenuPrimitive.ItemIndicator>
          <svg
            className={size === "sm" ? "size-3.5" : "size-4"}
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M5 13l4 4L19 7"
            />
          </svg>
        </DropdownMenuPrimitive.ItemIndicator>
      </span>
    </DropdownMenuPrimitive.CheckboxItem>
  )
})
DropdownMenuCheckboxItem.displayName =
  DropdownMenuPrimitive.CheckboxItem.displayName

const DropdownMenuRadioItem = React.forwardRef<
  React.ElementRef<typeof DropdownMenuPrimitive.RadioItem>,
  React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.RadioItem>
>(({ className, children, ...props }, ref) => {
  const size = React.useContext(DropdownMenuSizeContext)
  return (
    <DropdownMenuPrimitive.RadioItem
      ref={ref}
      className={clsx(
        "relative flex w-full min-w-0 cursor-pointer select-none items-center whitespace-nowrap outline-none transition-colors [&_svg]:shrink-0 hover:bg-fill-secondary focus:bg-fill-secondary focus:text-text data-[highlighted]:bg-fill-secondary data-[highlighted]:text-text data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
        size === "sm"
          ? "gap-1.5 rounded-md py-1.5 pl-1.5 pr-6 text-[12px] leading-4 [&_svg]:h-3.5 [&_svg]:w-3.5"
          : "gap-2 rounded-sm py-2 pl-2 pr-8 text-xs [&_svg]:h-3.5 [&_svg]:w-3.5",
        className
      )}
      {...props}
    >
      {children}
      <span className={clsx("absolute flex items-center justify-center", size === "sm" ? "right-1.5 size-3.5" : "right-2 size-3.5")}>
        <DropdownMenuPrimitive.ItemIndicator>
          <svg
            className={size === "sm" ? "size-3.5" : "size-4"}
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M5 13l4 4L19 7"
            />
          </svg>
        </DropdownMenuPrimitive.ItemIndicator>
      </span>
    </DropdownMenuPrimitive.RadioItem>
  )
})
DropdownMenuRadioItem.displayName = DropdownMenuPrimitive.RadioItem.displayName

const DropdownMenuLabel = React.forwardRef<
  React.ElementRef<typeof DropdownMenuPrimitive.Label>,
  React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Label> & {
    inset?: boolean
    variant?: "default" | "compact"
  }
>(({ className, inset, variant = "default", ...props }, ref) => {
  const size = React.useContext(DropdownMenuSizeContext)
  return (
    <DropdownMenuPrimitive.Label
      ref={ref}
      className={clsx(
        size === "sm" ? "px-1.5" : "px-2",
        "text-text-secondary",
        variant === "compact"
          ? "py-1 text-[11px] font-medium leading-4"
          : clsx("font-semibold", size === "sm" ? "py-1 text-[12px] leading-4" : "py-2 text-xs"),
        inset && (size === "sm" ? "pl-6" : "pl-8"),
        className
      )}
      {...props}
    />
  )
})
DropdownMenuLabel.displayName = DropdownMenuPrimitive.Label.displayName

export interface DropdownMenuSeparatorProps extends React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Separator> {
  /** 分隔线样式；默认保持实线，虚线用于区分选项与后续操作。 */
  variant?: "solid" | "dashed"
}

const DropdownMenuSeparator = React.forwardRef<
  React.ElementRef<typeof DropdownMenuPrimitive.Separator>,
  DropdownMenuSeparatorProps
>(({ className, variant = "solid", ...props }, ref) => (
  <DropdownMenuPrimitive.Separator
    ref={ref}
    className={clsx(
      "mx-1 my-1 h-px",
      variant === "dashed" ? "border-t border-dashed border-border-tertiary" : "bg-[var(--color-border-tertiary)]",
      className,
    )}
    {...props}
  />
))
DropdownMenuSeparator.displayName = DropdownMenuPrimitive.Separator.displayName

const DropdownMenuShortcut = ({
  className,
  style,
  ...props
}: React.HTMLAttributes<HTMLSpanElement>) => {
  const size = React.useContext(DropdownMenuSizeContext)
  return (
    <span
      className={clsx("ml-auto text-text-tertiary", size === "sm" ? "text-[11px] leading-4 tracking-wide" : "text-xs tracking-widest", className)}
      style={{ fontFamily: KBD_FONT_FAMILY, ...style }}
      {...props}
    />
  )
}
DropdownMenuShortcut.displayName = "DropdownMenuShortcut"

export {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuCheckboxItem,
  DropdownMenuRadioItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuGroup,
  DropdownMenuPortal,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuRadioGroup,
}
