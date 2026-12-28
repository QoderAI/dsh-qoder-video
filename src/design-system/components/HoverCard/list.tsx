/**
 * [INPUT]: (HoverCardList / HoverCardListItem props)
 * [OUTPUT]: (JSX.Element) HoverCard 内定宽列表：最大高度、溢出边缘淡出、可选拖动的 overlay 滚动条，items 模式启用虚拟滚动
 * [POS]: components/HoverCard/list.tsx
 *
 * [PROTOCOL]:
 * 1. 文件逻辑变更时必须同步更新此 Header
 * 2. 更新后必须上浮检查 L2（components/CLAUDE.md）、L1（qoder-design/CLAUDE.md）文档
 * 3. Token 使用检查：所有颜色是否使用 token
 * 4. 导出检查：是否与 HoverCard 原语一并导出
 *
 * 列表项通过 type 扩展形态；element 展示缩略图与标签，file 展示路径，text 展示最多四行的首尾预览与可选底部操作。
 * 可选操作：默认 edit/close 轻量 16px 图标按钮，与 Line1 标签同行右置；
 * hover / focus-within 显示；始终占位避免标签测量与文案宽度跳动。
 * 列表浮层统一使用 HoverCardListContent，由内容宽度自然撑开浮层并管理内边距。
 */
import * as React from "react"
import { QoderCloseLargeLine, QoderEditLine } from "@ali/qoder-icon"
import { useVirtualizer } from "@tanstack/react-virtual"
import { cn, getFileIconByFilename } from "../../lib"
import { Scrollbar } from "../Scrollbar"
import { HoverCardListItemTagRow } from "./listTags"
import { TextPreviewLabel } from "./TextPreviewLabel"

/** 列表型 HoverCard 默认宽度（px），HoverCardListContent 会按内容自然撑开 */
export const HOVER_CARD_LIST_WIDTH = 332
/** 列表可视区最大高度（px），超出后 overlay 滚动 */
export const HOVER_CARD_LIST_MAX_HEIGHT = 260
/** 列表底部滚动淡出高度，提高默认占比并保留紧凑列表的自适应能力 */
const HOVER_CARD_LIST_BOTTOM_FADE_SIZE = "min(15%, 40px)"
/** 列表项预估高度：上下 padding 12 + 内容 40 */
export const HOVER_CARD_LIST_ITEM_ESTIMATE_SIZE = 64
/** 默认双操作按钮占位宽度（px）：两个 16px 图标 + 间距 8 */
export const HOVER_CARD_LIST_ITEM_ACTIONS_WIDTH = 40
/**
 * Line1 标签区为操作区预留的总宽度（px）：同行 gap 8 + ACTIONS_WIDTH 40
 * 开启操作时由 flex 占位保证，避免 tag 测量随 hover 跳动
 */
export const HOVER_CARD_LIST_ITEM_ACTIONS_RESERVE = 48

/**
 * HoverCard 列表项类型。新增形态时在此联合类型扩展，并在 HoverCardListItem 内补齐渲染分支。
 */
export type HoverCardListItemType = "element" | "file" | "text"

interface HoverCardListItemContextValue {
  /** 由虚拟列表注入；未托管时分隔线交给静态 ul 的 CSS */
  managed?: boolean
  isLast?: boolean
}

const HoverCardListItemContext = React.createContext<HoverCardListItemContextValue>({})

export interface HoverCardListItemProps extends Omit<React.ComponentPropsWithoutRef<"li">, "children"> {
  /**
   * 列表项形态；决定默认插槽布局
   * @default "element"
   */
  type?: HoverCardListItemType
  /**
   * 受控高亮（选中/当前项）。交互悬停由组件自身 hover 态表达，无需靠 active 模拟。
   * @default false
   */
  active?: boolean
  /**
   * 是否显示底部分隔线。未传时由列表上下文推断末项。
   * @default true
   */
  divider?: boolean
  /**
   * 左侧媒体。element 类型下会放入 40×40 圆角容器（内侧 1px/8% 黑白 outline）；传字符串时作为图片 src
   * file 类型忽略此属性。
   */
  media?: React.ReactNode
  /**
   * Line1 标签：单个或数组。单行平铺；按可用宽度整颗测量，放不下的以同款胶囊 +N 计数收起。
   * 仅用于 element 类型；file 类型由 filePath 生成首行。
   */
  tag?: React.ReactNode | readonly React.ReactNode[]
  /**
   * 文件路径。file 类型下用于生成 12px Seti 图标与 11px/16px 路径首行；溢出时保留路径末端。
   */
  filePath?: string
  /**
   * 主文案
   */
  label?: React.ReactNode
  /** text 类型的正文下方内容，可放置次要操作。 */
  footer?: React.ReactNode
  /**
   * 编辑操作。与 onClose 一起构成默认双按钮；传入 actions 时被覆盖。
   * 默认内容下与首行同行右置；text 按实际按钮宽度占位，element 和 file 保留双按钮宽度。
   */
  onEdit?: () => void
  /**
   * 关闭/移除操作。使用 × 图标；传入 actions 时被覆盖。
   */
  onClose?: () => void
  /**
   * 编辑按钮无障碍名称；业务侧应传入 i18n 文案
   * @default "Edit"
   */
  editLabel?: string
  /**
   * 关闭按钮无障碍名称；业务侧应传入 i18n 文案
   * @default "Close"
   */
  closeLabel?: string
  /**
   * 自定义操作；传入后覆盖默认 edit/close。text 按内容占位，其他形态保留默认 40px 占位。
   */
  actions?: React.ReactNode
  /**
   * 完全自定义内容；传入后忽略 type 默认插槽。
   * 若同时提供操作回调/actions，操作区仍作为列表项末尾兄弟节点渲染（不嵌入自定义内容内部）。
   */
  children?: React.ReactNode
}

type HoverCardListSharedProps = {
  /**
   * 列表定宽
   * @default 332
   */
  width?: number | string
  /**
   * 可视区最大高度，超出后滚动
   * @default 260
   */
  maxHeight?: number | string
  /** 允许拖动浮层滑块，并为拖拽热区预留内容内距；默认关闭。 */
  overlayThumbDraggable?: boolean
  /**
   * 虚拟列表预估行高
   * @default 64
   */
  estimateSize?: number
  /**
   * 虚拟列表 overscan
   * @default 4
   */
  overscan?: number
  /**
   * 滚动容器类名
   */
  className?: string
  /**
   * 内部 ul 类名
   */
  listClassName?: string
}

export type HoverCardListProps<T = unknown> = HoverCardListSharedProps & (
  | {
      items: readonly T[]
      renderItem: (item: T, index: number) => React.ReactNode
      getItemKey?: (item: T, index: number) => string | number
      children?: never
    }
  | {
      items?: undefined
      renderItem?: undefined
      getItemKey?: undefined
      children?: React.ReactNode
    }
)

function normalizeTags(tag?: React.ReactNode | readonly React.ReactNode[]): React.ReactNode[] {
  if (tag == null || tag === false || tag === true) return []
  return Array.isArray(tag) ? tag.filter((item) => item != null && item !== false && item !== true) : [tag]
}

function ElementListItemContent({
  media,
  tag,
  label,
  actions,
}: {
  media?: React.ReactNode
  tag?: React.ReactNode | readonly React.ReactNode[]
  label?: React.ReactNode
  actions?: React.ReactNode
}) {
  const tags = normalizeTags(tag)
  const showLine1 = tags.length > 0 || actions != null

  return (
    <>
      {media != null ? (
        <div className="relative size-10 shrink-0 overflow-hidden rounded-md bg-bg-container outline outline-1 -outline-offset-1 outline-black/8 dark:outline-white/8">
          {typeof media === "string" ? (
            <img src={media} alt="" aria-hidden className="size-full object-cover" />
          ) : (
            media
          )}
        </div>
      ) : null}
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {showLine1 ? (
          <div className="flex min-w-0 items-center gap-2">
            {tags.length > 0 ? (
              <HoverCardListItemTagRow tags={tags} className="min-w-0 flex-1" />
            ) : (
              <div className="min-w-0 flex-1" />
            )}
            {actions}
          </div>
        ) : null}
        {label != null ? (
          // flex 子项需 min-w-0，否则内容宽度撑开后 truncate 不生效
          <span
            data-hover-card-list-label=""
            className="block min-w-0 max-w-full truncate text-[13px] leading-5 text-text"
          >
            {label}
          </span>
        ) : null}
      </div>
    </>
  )
}

function FileListItemContent({
  filePath,
  label,
  actions,
}: {
  filePath: string
  label?: React.ReactNode
  actions?: React.ReactNode
}) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1">
      <div className="flex min-w-0 items-center gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-1">
          <span
            data-hover-card-list-file-icon=""
            className="flex size-3 shrink-0 items-center justify-center"
          >
            {getFileIconByFilename(filePath, "size-3")}
          </span>
          <span
            data-hover-card-list-file-path=""
            className="block min-w-0 flex-1 overflow-hidden text-left text-[11px] leading-4 text-ellipsis whitespace-nowrap text-text-secondary [direction:rtl]"
            title={filePath}
          >
            <bdi dir="ltr">{filePath}</bdi>
          </span>
        </div>
        {actions}
      </div>
      {label != null ? (
        <span
          data-hover-card-list-label=""
          className="block min-w-0 max-w-full truncate text-[13px] leading-5 text-text"
        >
          {label}
        </span>
      ) : null}
    </div>
  )
}

function TextListItemContent({ label, footer, actions }: Pick<HoverCardListItemProps, "label" | "footer" | "actions">) {
  return (
    <div className="flex min-w-0 flex-1 items-start gap-2">
      <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
        <TextPreviewLabel>{label}</TextPreviewLabel>
        {footer}
      </div>
      {actions && <div className="flex min-h-5 shrink-0 items-center">{actions}</div>}
    </div>
  )
}

function HoverCardListItemActionButton({
  label,
  onClick,
  children,
}: {
  label: string
  onClick?: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      className={cn(
        "inline-flex size-4 shrink-0 cursor-pointer items-center justify-center border-0 bg-transparent p-0",
        "text-text-tertiary transition-colors duration-150 ease-out motion-reduce:transition-none",
        "hover:text-text focus:outline-none focus-visible:text-text",
      )}
      onClick={(event) => {
        event.stopPropagation()
        onClick?.()
      }}
    >
      {children}
    </button>
  )
}

function HoverCardListItemActions({
  actions,
  fitContent,
  onEdit,
  onClose,
  editLabel,
  closeLabel,
}: {
  actions?: React.ReactNode
  fitContent: boolean
  onEdit?: () => void
  onClose?: () => void
  editLabel: string
  closeLabel: string
}) {
  return (
    <div
      data-hover-card-list-actions=""
      className={cn("flex shrink-0 items-center justify-end", !fitContent && "w-10")}
      onPointerDownCapture={(event) => event.preventDefault()}
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
    >
      <div
        className={cn(
          // 用 opacity 而非 invisible：隐藏时仍可被键盘聚焦，focus-within 才能显示操作区
          "flex items-center gap-2 opacity-0 transition-opacity duration-150 motion-reduce:transition-none",
          "group-hover:opacity-100 group-focus-within:opacity-100",
        )}
      >
        {actions ?? (
          <>
            {onEdit ? (
              <HoverCardListItemActionButton label={editLabel} onClick={onEdit}>
                <QoderEditLine className="size-3.5" aria-hidden />
              </HoverCardListItemActionButton>
            ) : null}
            {onClose ? (
              <HoverCardListItemActionButton label={closeLabel} onClick={onClose}>
                <QoderCloseLargeLine className="size-3.5" aria-hidden />
              </HoverCardListItemActionButton>
            ) : null}
          </>
        )}
      </div>
    </div>
  )
}

export const HoverCardListItem = React.forwardRef<HTMLLIElement, HoverCardListItemProps>(
  function HoverCardListItem(
    {
      className,
      type = "element",
      active = false,
      divider,
      media,
      tag,
      filePath = "",
      label,
      footer,
      onEdit,
      onClose,
      editLabel = "Edit",
      closeLabel = "Close",
      actions,
      children,
      ...props
    },
    ref,
  ) {
    const itemContext = React.useContext(HoverCardListItemContext)
    const showDivider = divider ?? (itemContext.managed ? !itemContext.isLast : false)
    const hasActions = actions != null || onEdit != null || onClose != null
    const actionSlot = hasActions ? (
      <HoverCardListItemActions
        actions={actions}
        fitContent={type === "text" && children == null}
        onEdit={onEdit}
        onClose={onClose}
        editLabel={editLabel}
        closeLabel={closeLabel}
      />
    ) : null

    let content = children
    if (content == null) {
      switch (type) {
        case "text":
          content = <TextListItemContent label={label} footer={footer} actions={actionSlot} />
          break
        case "file":
          content = <FileListItemContent filePath={filePath} label={label} actions={actionSlot} />
          break
        default:
          content = <ElementListItemContent media={media} tag={tag} label={label} actions={actionSlot} />
      }
    }

    return (
      <li
        ref={ref}
        data-type={type}
        data-active={active || undefined}
        className={cn(
          "group flex cursor-pointer items-center gap-2 bg-bg-container p-3 transition-colors duration-150 motion-reduce:transition-none",
          "hover:bg-fill-tertiary focus:outline-none focus-visible:bg-fill-tertiary",
          active && "bg-fill-tertiary",
          showDivider && "border-b border-border-tertiary",
          className,
        )}
        {...props}
      >
        {content}
        {/* children 自定义形态时，操作区仍作为末尾兄弟，避免侵入自定义 DOM */}
        {children != null ? actionSlot : null}
      </li>
    )
  },
)
HoverCardListItem.displayName = "HoverCardListItem"

function HoverCardListVirtualBody<T>({
  items,
  renderItem,
  getItemKey,
  estimateSize,
  overscan,
  listClassName,
  scrollRef,
  viewportWidth,
  viewportHeight,
}: {
  items: readonly T[]
  renderItem: (item: T, index: number) => React.ReactNode
  getItemKey?: (item: T, index: number) => string | number
  estimateSize: number
  overscan: number
  listClassName?: string
  scrollRef: React.RefObject<HTMLDivElement | null>
  viewportWidth: number
  viewportHeight: number
}) {
  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => estimateSize,
    overscan,
    initialRect: { width: viewportWidth, height: viewportHeight },
  })
  const virtualItems = virtualizer.getVirtualItems()
  const totalSize = virtualizer.getTotalSize()
  const paddingTop = virtualItems.length > 0 ? virtualItems[0].start : 0
  const paddingBottom =
    virtualItems.length > 0
      ? totalSize - virtualItems[virtualItems.length - 1].end
      : 0

  return (
    <ul className={cn("m-0 list-none p-0", listClassName)}>
      {paddingTop > 0 ? (
        <li aria-hidden className="pointer-events-none border-0 p-0" style={{ height: paddingTop }} />
      ) : null}
      {virtualItems.map((virtualItem) => {
        const item = items[virtualItem.index]
        const key = getItemKey?.(item, virtualItem.index) ?? virtualItem.key
        return (
          <HoverCardListItemContext.Provider
            key={key}
            value={{ managed: true, isLast: virtualItem.index === items.length - 1 }}
          >
            {renderItem(item, virtualItem.index)}
          </HoverCardListItemContext.Provider>
        )
      })}
      {paddingBottom > 0 ? (
        <li aria-hidden className="pointer-events-none border-0 p-0" style={{ height: paddingBottom }} />
      ) : null}
    </ul>
  )
}

function HoverCardListInner<T>(
  {
    width = HOVER_CARD_LIST_WIDTH,
    maxHeight = HOVER_CARD_LIST_MAX_HEIGHT,
    overlayThumbDraggable = false,
    estimateSize = HOVER_CARD_LIST_ITEM_ESTIMATE_SIZE,
    overscan = 4,
    className,
    listClassName,
    items,
    renderItem,
    getItemKey,
    children,
  }: HoverCardListProps<T>,
  ref: React.ForwardedRef<HTMLDivElement>,
) {
  const scrollRef = React.useRef<HTMLDivElement | null>(null)
  const [hasOverflow, setHasOverflow] = React.useState(true)
  React.useImperativeHandle(ref, () => scrollRef.current as HTMLDivElement)

  React.useLayoutEffect(() => {
    const scrollContainer = scrollRef.current
    if (!scrollContainer) return
    let frameId: number | undefined
    const updateOverflow = () => {
      if (scrollContainer.clientHeight <= 0) return
      setHasOverflow(scrollContainer.scrollHeight - scrollContainer.clientHeight > 1)
    }
    const scheduleOverflowUpdate = () => {
      if (frameId !== undefined) cancelAnimationFrame(frameId)
      frameId = requestAnimationFrame(() => {
        frameId = undefined
        updateOverflow()
      })
    }

    updateOverflow()
    scheduleOverflowUpdate()
    const observer =
      typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(scheduleOverflowUpdate)
    observer?.observe(scrollContainer)
    if (observer && scrollContainer.firstElementChild instanceof HTMLElement) {
      observer.observe(scrollContainer.firstElementChild)
    }

    return () => {
      if (frameId !== undefined) cancelAnimationFrame(frameId)
      observer?.disconnect()
    }
  }, [children, className, items, listClassName, maxHeight, width])

  const resolvedWidth = typeof width === "number" ? `${width}px` : width
  const virtualized = Array.isArray(items) && typeof renderItem === "function"

  return (
    <div className={cn("min-w-0", className)} style={{ width: resolvedWidth }}>
      <Scrollbar
        ref={scrollRef}
        overlay
        overlayThumbDraggable={overlayThumbDraggable}
        maxHeight={maxHeight}
        scrollbarVisibility="auto"
        // 允许点击正文后用方向键阅读，同时不增加 Tab 停靠点。
        tabIndex={overlayThumbDraggable && hasOverflow ? -1 : undefined}
        className={cn("w-full", overlayThumbDraggable && "px-1", hasOverflow && "scroll-fade-y")}
        style={
          hasOverflow
            ? ({ "--scroll-fade-b-size": HOVER_CARD_LIST_BOTTOM_FADE_SIZE } as React.CSSProperties)
            : undefined
        }
      >
        {virtualized ? (
          <HoverCardListVirtualBody
            items={items}
            renderItem={renderItem}
            getItemKey={getItemKey}
            estimateSize={estimateSize}
            overscan={overscan}
            listClassName={listClassName}
            scrollRef={scrollRef}
            viewportWidth={typeof width === "number" ? width : HOVER_CARD_LIST_WIDTH}
            viewportHeight={typeof maxHeight === "number" ? maxHeight : HOVER_CARD_LIST_MAX_HEIGHT}
          />
        ) : (
          <ul
            className={cn(
              "m-0 flex list-none flex-col p-0",
              "[&>li]:border-b [&>li]:border-border-tertiary [&>li:last-child]:border-b-0",
              listClassName,
            )}
          >
            {children}
          </ul>
        )}
      </Scrollbar>
    </div>
  )
}

export const HoverCardList = React.forwardRef(HoverCardListInner) as <T = unknown>(
  props: HoverCardListProps<T> & { ref?: React.Ref<HTMLDivElement> },
) => React.ReactElement | null

;(HoverCardList as React.FC).displayName = "HoverCardList"
