/**
 * [INPUT]: (ChatInputSuggestionMenuProps) - 对话输入菜单的锚点、所属输入、分类导航、可带行内标签的候选项、状态文案和选择回调
 * [OUTPUT]: (JSX.Element) - 虚拟化候选列表，支持按内容撑开且上限跟随输入框宽度、顶部横向无滚动条导航（按需左右渐隐、滚轮横滚与选中项自动滚入视口）、简短提示、按需展示截断标题和共享 HoverCard 详情
 * [POS]: components/Chat/ChatInputSuggestionMenu，承载 @、/ 等对话输入候选菜单
 *
 * [PROTOCOL]:
 * 1. 文件逻辑变更时必须同步更新此 Header
 * 2. Token 使用检查：所有颜色必须使用设计 Token
 * 3. 类型导出检查：ChatInputSuggestionMenuProps、ChatInputSuggestionMenuItem、ChatInputSuggestionMenuLabels 是否完整导出
 * 4. 用户可见文案必须由业务侧通过 labels 或 item 字段传入
 */
import { LoadingIcon } from '../../LoadingIcon'
import { useCallback, useLayoutEffect, useMemo, useRef, type ReactNode } from "react"
import { defaultRangeExtractor, useVirtualizer, type Range } from "@tanstack/react-virtual"
import { QoderProgress4Line } from "@ali/qoder-icon"
import { cn } from "../../../lib/cn"
import { Button } from "../../Button"
import { Scrollbar } from "../../Scrollbar"
import { Tag, type TagProps } from "../../Tag"
import { Tooltip } from "../../Tooltip"
import { useSuggestionDetailPreview } from "./useSuggestionDetailPreview"
import { useSuggestionHeaderScroll } from "./useSuggestionHeaderScroll"
import { selectVirtualWidthSampleItem } from "./virtualWidthSample"
import { SuggestionDetailContent } from "./SuggestionDetailContent"
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "../../HoverCard"
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
} from "../../Popover"

export interface ChatInputSuggestionMenuLabels {
  readonly ariaLabel: string
  readonly loading: string
  readonly empty: string
  /** 空状态下的辅助引导说明；省略时仅显示单行主句。 */
  readonly emptyDescription?: string
  readonly hint: ReactNode
  readonly error?: string
}

export interface ChatInputSuggestionMenuItem {
  readonly id: string
  readonly label: string
  /** 标题后的紧凑状态标签，省略时描述直接跟随标题。 */
  readonly tag?: { readonly label: string; readonly color?: TagProps["color"] }
  readonly ariaLabel?: string
  readonly description?: string
  readonly icon?: ReactNode
  readonly groupKey?: string
  /** 悬停或键盘浏览时显示的简短说明；提供时优先于详情，避免同时弹出两种提示。 */
  readonly tooltip?: string
  /** 无其他预览时，仅在标题实际截断后提示全文。 */
  readonly showTruncatedLabel?: boolean
  /** 详情打开时才挂载，允许消费方提供独立的资源预览；预览按内容定高，与内置详情共用整卡限高和滚动。 */
  readonly renderDetail?: () => ReactNode
  readonly detailTitle?: string
  readonly detailDescription?: string
  readonly detailFooter?: string
  readonly disabled?: boolean
}

interface ChatInputSuggestionMenuContentProps {
  /** 可选的分类导航，固定在候选列表上方。 */
  readonly header?: ReactNode
  /** 固定候选视口的行数；空态同高，超出内容在视口内滚动。 */
  readonly visibleRowCount?: number
  readonly labels: ChatInputSuggestionMenuLabels
  readonly items: readonly ChatInputSuggestionMenuItem[]
  readonly activeIndex: number
  readonly loading?: boolean
  readonly keyboardDetailOpen?: boolean
  readonly loadingIcon?: ReactNode
  readonly listClassName?: string
  readonly detailClassName?: string
  readonly dataAttribute?: string
  readonly onActiveIndexChange: (index: number) => void
  readonly onSelect: (item: ChatInputSuggestionMenuItem, index: number) => void
}

export interface ChatInputSuggestionMenuSurfaceProps extends ChatInputSuggestionMenuContentProps {
  readonly className?: string
}

export interface ChatInputSuggestionMenuProps extends ChatInputSuggestionMenuContentProps {
  readonly open: boolean
  readonly anchor?: ReactNode
  readonly className?: string
  /** 返回菜单所属的输入元素；焦点回到该输入不视为离开菜单，鼠标点击外部仍会关闭。 */
  readonly getInputElement?: () => HTMLElement | null | undefined
  readonly onOpenChange: (open: boolean) => void
}

export function ChatInputSuggestionMenuSurface({
  className,
  ...props
}: ChatInputSuggestionMenuSurfaceProps) {
  return (
    <div
      className={cn(
        "flex max-h-[min(480px,calc(100vh-32px))] w-fit min-w-[min(560px,100%,calc(100vw-32px))] max-w-[min(100%,calc(100vw-32px))] flex-col overflow-hidden squircle-xl border border-border-tertiary py-0 text-sm text-text shadow-[0_8px_18px_-8px_var(--color-shadow-lg),0_18px_42px_-20px_var(--color-shadow-md),inset_0_1px_0_color-mix(in_srgb,var(--color-bg-base)_72%,transparent)]",
        className,
      )}
      style={{
        background: "var(--loop-floating-layer-bg)",
        backdropFilter: "var(--loop-floating-layer-backdrop-filter)",
        WebkitBackdropFilter: "var(--loop-floating-layer-backdrop-filter)",
      }}
      data-chat-input-suggestion-menu
      data-composer-suggestion-menu={props.dataAttribute === "composer" ? true : undefined}
    >
      <ChatInputSuggestionMenuContent {...props} />
    </div>
  )
}

export function ChatInputSuggestionMenu({
  open,
  labels,
  items,
  activeIndex,
  loading = false,
  keyboardDetailOpen = false,
  loadingIcon,
  header,
  visibleRowCount,
  anchor,
  className,
  listClassName,
  detailClassName,
  dataAttribute,
  getInputElement,
  onOpenChange,
  onActiveIndexChange,
  onSelect,
}: ChatInputSuggestionMenuProps) {
  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverAnchor asChild>
        {anchor ?? <span className="pointer-events-none absolute inset-y-0 left-3 right-3" aria-hidden />}
      </PopoverAnchor>
      <PopoverContent
        side="top"
        align="start"
        sideOffset={8}
        avoidCollisions
        className={cn(
          "flex max-h-[min(480px,calc(var(--radix-popover-content-available-height,480px)-16px))] w-fit min-w-[min(560px,var(--radix-popover-trigger-width,560px),calc(100vw-32px))] max-w-[min(var(--radix-popover-trigger-width,560px),calc(100vw-32px))] flex-col overflow-hidden squircle-xl p-0 !py-0",
          className,
        )}
        onOpenAutoFocus={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => event.preventDefault()}
        onFocusOutside={(event) => {
          // 菜单内操作完成后宿主会把焦点送回输入，这仍属于同一次选择，不能当作离开菜单。
          const target = event.target
          if (target instanceof Node && getInputElement?.()?.contains(target)) event.preventDefault()
        }}
        aria-label={labels.ariaLabel}
        data-chat-input-suggestion-menu
        data-composer-suggestion-menu={dataAttribute === "composer" ? true : undefined}
      >
        <ChatInputSuggestionMenuContent
          header={header}
          visibleRowCount={visibleRowCount}
          labels={labels}
          items={items}
          activeIndex={activeIndex}
          loading={loading}
          keyboardDetailOpen={keyboardDetailOpen}
          loadingIcon={loadingIcon}
          listClassName={listClassName}
          detailClassName={detailClassName}
          dataAttribute={dataAttribute}
          onActiveIndexChange={onActiveIndexChange}
          onSelect={onSelect}
        />
      </PopoverContent>
    </Popover>
  )
}

function ChatInputSuggestionMenuContent({
  labels,
  items,
  activeIndex,
  loading = false,
  keyboardDetailOpen = false,
  loadingIcon,
  header,
  visibleRowCount,
  listClassName,
  detailClassName,
  onActiveIndexChange,
  onSelect,
}: ChatInputSuggestionMenuContentProps) {
  const activeItemRef = useRef<HTMLButtonElement | null>(null)
  const pointerActiveIndexRef = useRef<number | null>(null)
  const previousSelectionRef = useRef<{ index: number; id: string | undefined } | null>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const releaseWheelRef = useRef<(() => void) | null>(null)
  const headerScroll = useSuggestionHeaderScroll(header)
  const virtualized = items.length > 20
  const estimateSize = useCallback((index: number) =>
    28 + (index > 0 && items[index - 1]?.groupKey !== items[index]?.groupKey ? 9 : 0), [items])
  const getItemKey = useCallback((index: number) => items[index]!.id, [items])
  const activeRange = useCallback((range: Range) => {
    const indices = defaultRangeExtractor(range)
    // 键盘跨窗口定位时保留目标行，详情继续复用同一张卡片，不经历卸载再打开。
    if (activeIndex >= 0 && activeIndex < items.length && !indices.includes(activeIndex)) indices.push(activeIndex)
    return indices.sort((a, b) => a - b)
  }, [activeIndex, items.length])
  const virtualizer = useVirtualizer<HTMLDivElement, HTMLDivElement>({
    count: items.length,
    getScrollElement: () => listRef.current,
    getItemKey,
    estimateSize,
    initialRect: { height: 28 * (visibleRowCount ?? 10), width: 1 },
    initialOffset: () => listRef.current?.scrollTop ?? 0,
    overscan: 6,
    rangeExtractor: keyboardDetailOpen ? activeRange : defaultRangeExtractor,
    enabled: virtualized,
    useFlushSync: false,
  })
  const virtualRows = virtualizer.getVirtualItems()
  const offsets = useMemo(() => virtualized
    ? new Map(virtualRows.map(row => [items[row.index]!.id, row.start])) : undefined, [virtualized, virtualRows, items])
  const detail = useSuggestionDetailPreview(items, activeIndex, keyboardDetailOpen, offsets)
  const renderedRows = virtualized ? virtualRows : items.map((_item, index) => ({ index, start: 0 }))
  const virtualWidthSampleItem = useMemo(
    () => (virtualized ? selectVirtualWidthSampleItem(items) : undefined),
    [virtualized, items],
  )
  const activeItemId = items[activeIndex]?.id

  useLayoutEffect(() => {
    const previous = previousSelectionRef.current
    previousSelectionRef.current = { index: activeIndex, id: activeItemId }
    // 续页只改变挂载方式，当前选择未变时保留用户的滚动位置。
    if (previous?.index === activeIndex && previous.id === activeItemId) return
    // 悬停仅更新选中项，不能把手动滚动后的部分可见行拉回视口。
    const pointerActiveIndex = pointerActiveIndexRef.current
    pointerActiveIndexRef.current = null
    if (pointerActiveIndex === activeIndex) return
    if (virtualized && activeIndex >= 0 && activeIndex < items.length) {
      virtualizer.scrollToIndex(activeIndex, { align: "auto" })
      return
    }
    if (typeof activeItemRef.current?.scrollIntoView !== "function") return
    activeItemRef.current.scrollIntoView({ block: "nearest" })
  }, [activeIndex, activeItemId, virtualized, virtualizer])

  // 随列表容器挂载绑定，覆盖加载/空态转候选及重新挂载；容器也包含浮层滑块热区。
  const bindListWheel = useCallback((container: HTMLDivElement | null) => {
    releaseWheelRef.current?.()
    releaseWheelRef.current = null
    if (!container) return
    const keepWheelInList = (event: WheelEvent) => {
      const list = listRef.current
      if (!list || event.ctrlKey) return
      // Portal 可能位于 Dialog 滚动锁之外；手动滚动后取消默认行为，避免重复位移。
      event.stopPropagation()
      event.preventDefault()
      const unit = event.deltaMode === 1 ? 28 : event.deltaMode === 2 ? list.clientHeight : 1
      list.scrollTop += event.deltaY * unit
    }
    container.addEventListener("wheel", keepWheelInList, { passive: false })
    releaseWheelRef.current = () => container.removeEventListener("wheel", keepWheelInList)
  }, [])

  const content = items.length > 0 ? (
    <div ref={bindListWheel} className="flex min-h-0 flex-auto flex-col overflow-hidden">
    <Scrollbar
      ref={listRef}
      overlay
      overlayThumbDraggable
      fitContainer
      className={cn("overscroll-contain p-1", listClassName)}
      role="listbox"
      aria-label={labels.ariaLabel}
    >
      <Tooltip
        content={detail.tooltip}
        open={Boolean(detail.tooltip)}
        placement={detail.item?.showTruncatedLabel && !detail.item.tooltip ? "top" : "right"}
        popupClassName={detail.item?.showTruncatedLabel && !detail.item.tooltip ? "pointer-events-none" : undefined}
        triggerAs="div"
        className="w-full"
        getAnchorRect={() => detail.item ? detail.itemRefs.current.get(detail.item.id)?.getBoundingClientRect() ?? null : null}
      >
      <HoverCard open={Boolean(detail.item && !detail.tooltip)} onOpenChange={detail.onOpenChange} openDelay={0} closeDelay={100}>
        <HoverCardTrigger asChild>
          <div ref={detail.anchorRef} className="relative w-full" onPointerLeave={detail.cancelPending}
            style={virtualized ? { height: virtualizer.getTotalSize() } : undefined}>
            {virtualized && virtualWidthSampleItem ? (
              <div
                aria-hidden
                data-slot="chat-input-suggestion-menu-width-sizer"
                className="pointer-events-none invisible flex h-0 w-full items-center gap-2 overflow-hidden px-2.5 select-none"
              >
                {virtualWidthSampleItem.icon ? (
                  <span className="size-3.5 shrink-0" />
                ) : null}
                <span className="flex min-h-0 min-w-0 flex-1 items-center gap-2">
                  <span
                    data-sizer-text={virtualWidthSampleItem.label}
                    className="block truncate text-[13px] font-normal leading-[18px] before:content-[attr(data-sizer-text)]"
                  />
                  {virtualWidthSampleItem.tag ? (
                    <span
                      data-sizer-text={virtualWidthSampleItem.tag.label}
                      className="inline-flex h-5 shrink-0 items-center px-1.5 text-xs font-medium before:content-[attr(data-sizer-text)]"
                    />
                  ) : null}
                  {virtualWidthSampleItem.description ? (
                    <span
                      data-sizer-text={virtualWidthSampleItem.description}
                      className="block min-w-0 flex-1 truncate text-[11px] font-normal leading-4 before:content-[attr(data-sizer-text)]"
                    />
                  ) : null}
                </span>
              </div>
            ) : null}
            {renderedRows.map(row => {
              const index = row.index
              const item = items[index]!
              const separated = index > 0 && items[index - 1]?.groupKey !== item.groupKey
              const selected = index === activeIndex
              return (
                <div key={item.id} data-index={index} ref={virtualized ? virtualizer.measureElement : undefined}
                  onPointerEnter={(event) => {
                    // 原生禁用按钮不派发 mouseenter，外层仍须让鼠标接管键盘预览。
                    if (!item.tooltip || event.pointerType === "touch") return
                    if (index !== activeIndex) pointerActiveIndexRef.current = index
                    onActiveIndexChange(index)
                  }}
                  style={virtualized ? { position: "absolute", top: 0, left: 0, width: "100%", transform: `translateY(${row.start}px)` } : undefined}>
                  {separated ? <div className="mx-2.5 my-1 h-px bg-border-tertiary" aria-hidden /> : null}
                  <Button
                    ref={(node) => {
                      if (selected) activeItemRef.current = node
                      if (node) detail.itemRefs.current.set(item.id, node)
                      else detail.itemRefs.current.delete(item.id)
                    }}
                    type="button"
                    variant="text"
                    role="option"
                    aria-selected={selected}
                    aria-posinset={index + 1}
                    aria-setsize={items.length}
                    aria-label={item.ariaLabel ?? item.label}
                    aria-description={item.tag?.label}
                    title={item.tooltip || item.detailTitle || item.showTruncatedLabel ? undefined : item.description}
                    disabled={item.disabled}
                    className={cn(
                      "!flex !h-7 !w-full !justify-start !gap-2 !rounded-md !px-2.5 !py-0 !text-left",
                      selected && "!bg-fill-tertiary-glass",
                    )}
                    onMouseDown={(event) => event.preventDefault()}
                    onMouseEnter={() => {
                      // 悬停当前项不会触发状态变化，不留下影响下一次键盘导航的标记。
                      if (index !== activeIndex) pointerActiveIndexRef.current = index
                      onActiveIndexChange(index)
                    }}
                    onPointerEnter={(event) => {
                      if (event.pointerType !== "touch") detail.preview(item, "follow")
                    }}
                    onPointerLeave={() => {
                      detail.cancelPending()
                      if (item.tooltip || item.showTruncatedLabel) detail.onOpenChange(false)
                    }}
                    onFocus={() => detail.preview(item, "instant")}
                    onBlur={() => { if (item.tooltip || item.showTruncatedLabel) detail.onOpenChange(false) }}
                    onClick={() => {
                      if (!item.disabled) onSelect(item, index)
                    }}
                  >
                    {item.icon ? (
                      <span
                        className="flex size-3.5 shrink-0 self-center items-center justify-center text-text-tertiary [&_svg]:size-3.5"
                        data-slot="chat-input-suggestion-menu-icon"
                      >
                        {item.icon}
                      </span>
                    ) : null}
                    <span className="flex min-h-0 min-w-0 flex-1 items-center gap-2 self-center">
                      <span data-slot="suggestion-label" className="block truncate text-[13px] font-normal leading-[18px] text-text">{item.label}</span>
                      {item.tag && <Tag size="sm" color={item.tag.color} className="shrink-0">{item.tag.label}</Tag>}
                      {item.description ? (
                        <span className="block min-w-0 flex-1 truncate text-[11px] font-normal leading-4 text-text-tertiary">
                          {item.description}
                        </span>
                      ) : null}
                    </span>
                  </Button>
                </div>
              )
            })}
          </div>
        </HoverCardTrigger>
        {detail.item && !detail.tooltip ? <HoverCardContent
          side="right"
          align="start"
          alignOffset={detail.alignOffset}
          sideOffset={8}
          collisionPadding={12}
          animateOnOpen={detail.mode !== "instant"}
          layoutMotion={detail.mode}
          className={cn("w-80 py-3", detailClassName)}
          data-chat-input-suggestion-detail
        >
          <SuggestionDetailContent key={detail.item.id} item={detail.item} />
        </HoverCardContent> : null}
      </HoverCard>
      </Tooltip>
    </Scrollbar>
    </div>
  ) : loading ? (
    <div className="flex h-24 items-center justify-center gap-2 text-xs text-text-tertiary" role="status">
      {loadingIcon ?? <LoadingIcon icon={QoderProgress4Line} className="size-4" aria-hidden />}
      {labels.loading}
    </div>
  ) : (
    <div className="mx-auto flex max-w-[360px] flex-col items-center gap-1 px-6 py-7 text-center">
      <p
        className={cn(
          "m-0 text-xs leading-4",
          labels.emptyDescription ? "font-medium text-text-secondary" : "text-text-tertiary",
        )}
      >
        {labels.empty}
      </p>
      {labels.emptyDescription ? (
        <p className="m-0 text-xs leading-4 text-text-tertiary">{labels.emptyDescription}</p>
      ) : null}
    </div>
  )

  return (
    <div className="flex min-h-0 flex-col bg-fill-secondary p-1 pb-0">
      <div className="flex min-h-0 flex-col overflow-hidden squircle-lg bg-bg-base shadow-natural-sm">
      {header ? (
        <div
          ref={headerScroll.ref}
          onScroll={headerScroll.onScroll}
          style={headerScroll.maskStyle}
          className="shrink-0 overflow-x-auto overflow-y-hidden px-2 pt-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          data-chat-input-suggestion-header
        >
          {header}
        </div>
      ) : null}
      {visibleRowCount !== undefined ? (
        <div
          className="flex min-h-0 shrink flex-col justify-center overflow-hidden"
          style={{ height: `${Math.max(1, Math.min(20, visibleRowCount)) * 1.75 + 0.5}rem` }}
        >
          {content}
        </div>
      ) : content}
      {labels.error ? (
        <p className="m-0 border-t border-border-tertiary px-3 py-2 text-[11px] text-warning" role="status">
          {labels.error}
        </p>
      ) : null}
      </div>
      <div className="shrink-0 px-2 py-2 text-[11px] text-text-quaternary">
        {labels.hint}
      </div>
    </div>
  )
}
