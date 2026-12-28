/**
 * [INPUT]: (HoverCard primitive / list props) - 悬停卡片属性、可选挂载容器、入场/共享布局动效与列表复合件
 * [OUTPUT]: (JSX.Element) - 默认保持原有悬停卡片；显式启用时支持共享浮层的连续布局
 * [POS]: components/HoverCard/index.tsx - 悬停卡片组件（Radix UI 封装）
 *
 * [PROTOCOL]:
 * 1. 文件逻辑变更时必须同步更新此 Header
 * 2. 更新后必须上浮检查 L2（components/CLAUDE.md）、L1（qoder-design/CLAUDE.md）文档
 * 3. Token 使用检查：所有颜色是否使用 token
 * 4. 导出检查：是否正确导出所有 HoverCard 子组件（含 ListContent / List / ListItem）
 */
import * as React from "react"
import * as HoverCardPrimitive from "@radix-ui/react-hover-card"
import { motion } from "framer-motion"
import { cn } from "../../lib"
import { FollowingHoverCardContent } from "./FollowingHoverCardContent"
import {
  HOVER_CARD_LIST_ITEM_ACTIONS_RESERVE,
  HOVER_CARD_LIST_ITEM_ACTIONS_WIDTH,
  HOVER_CARD_LIST_ITEM_ESTIMATE_SIZE,
  HOVER_CARD_LIST_MAX_HEIGHT,
  HOVER_CARD_LIST_WIDTH,
  HoverCardList,
  HoverCardListItem,
  type HoverCardListItemProps,
  type HoverCardListItemType,
  type HoverCardListProps,
} from "./list"

const HoverCard = HoverCardPrimitive.Root
const HoverCardTrigger = HoverCardPrimitive.Trigger

export interface HoverCardContentProps
  extends React.ComponentPropsWithoutRef<typeof HoverCardPrimitive.Content> {
  /** 浮层挂载容器；模态弹窗内可指定弹窗内容，省略时挂载到 document.body。 */
  container?: HTMLElement | null
  /**
   * 强制使用深色主题
   */
  forceDark?: boolean
  /** 是否播放本次挂载的入场动效；默认开启，连续浏览时可显式关闭。 */
  animateOnOpen?: boolean
  /** 显式启用共享浮层布局：follow 平滑跟随，instant 供键盘立即切换；省略时保留原有实现。 */
  layoutMotion?: "follow" | "instant"
}

const HoverCardContent = React.forwardRef<
  React.ElementRef<typeof HoverCardPrimitive.Content>,
  HoverCardContentProps
>(
  (
    { className, align = "center", sideOffset = 4, collisionPadding = 16, forceDark = false, animateOnOpen = true, layoutMotion, container, children, ...props },
    ref,
  ) => layoutMotion !== undefined ? (
    <FollowingHoverCardContent
      ref={ref}
      container={container}
      align={align}
      sideOffset={sideOffset}
      collisionPadding={collisionPadding}
      layoutMotion={layoutMotion}
      animateOnOpen={animateOnOpen}
      className={cn(
        "z-50 w-64 overflow-hidden rounded-lg border border-border-tertiary bg-bg-base text-sm text-text shadow-lg",
        forceDark && "dark",
        className,
      )}
      {...props}
    >
      {children}
    </FollowingHoverCardContent>
  ) : (
    <HoverCardPrimitive.Portal container={container}>
      <HoverCardPrimitive.Content
        ref={ref}
        align={align}
        sideOffset={sideOffset}
        collisionPadding={collisionPadding}
        asChild
        {...props}
      >
        <motion.div
          className={cn(
            "z-50 w-64 overflow-hidden rounded-lg border border-border-tertiary bg-bg-base text-sm text-text shadow-lg",
            forceDark && "dark",
            className,
          )}
          initial={animateOnOpen ? { opacity: 0, scale: 0.97, y: 4 } : false}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.97, y: 4 }}
          transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
        >
          {children}
        </motion.div>
      </HoverCardPrimitive.Content>
    </HoverCardPrimitive.Portal>
  ),
)
HoverCardContent.displayName = HoverCardPrimitive.Content.displayName

export type HoverCardListContentProps = HoverCardContentProps

/**
 * HoverCard 列表专用浮层：按列表内容自然撑开宽度，并统一移除内容区内边距。
 * 业务侧无需再通过 className 或 style 同步 HoverCardList 的尺寸。
 */
const HoverCardListContent = React.forwardRef<
  React.ElementRef<typeof HoverCardPrimitive.Content>,
  HoverCardListContentProps
>(({ className, ...props }, ref) => (
  <HoverCardContent
    ref={ref}
    data-slot="hover-card-list-content"
    className={cn("w-max p-0", className)}
    {...props}
  />
))
HoverCardListContent.displayName = "HoverCardListContent"

export {
  HoverCard,
  HoverCardTrigger,
  HoverCardContent,
  HoverCardListContent,
  HoverCardList,
  HoverCardListItem,
  HOVER_CARD_LIST_WIDTH,
  HOVER_CARD_LIST_MAX_HEIGHT,
  HOVER_CARD_LIST_ITEM_ESTIMATE_SIZE,
  HOVER_CARD_LIST_ITEM_ACTIONS_WIDTH,
  HOVER_CARD_LIST_ITEM_ACTIONS_RESERVE,
}
export type {
  HoverCardListItemProps,
  HoverCardListItemType,
  HoverCardListProps,
}
