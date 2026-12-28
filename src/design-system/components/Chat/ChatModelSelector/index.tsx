import { useEffect, useId, useRef, useState, type ReactNode } from "react"
import { clsx } from "clsx"
import {
  QoderArrowDownSLine,
  QoderBrainAi3Line,
  QoderCheckboxCircleFill,
  QoderClaudeFill,
  QoderDeepseekFill,
  QoderGeminiFill,
  QoderKimiFill,
  QoderMinimaxFill,
  QoderModelAutoLine,
  QoderModelEfficientLine,
  QoderModelPerformanceLine,
  QoderModelUltimateLine,
  QoderOpenaiFill,
  QoderQwenAiFill,
  QoderZhipuAiFill,
} from "@ali/qoder-icon"
import { Button } from "../../Button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../../DropdownMenu"
import { Scrollbar } from "../../Scrollbar"
import { Tooltip } from "../../Tooltip"
import { usePointerFocus } from "../../../lib/usePointerFocus"
import "./trigger.css"

export interface ChatModelSelectorOption {
  readonly value: string
  readonly label: string
  readonly providerKey?: string
  readonly description?: string
  readonly suffix?: string
  readonly tags?: readonly string[]
  readonly icon?: ReactNode
  readonly disabled?: boolean
}

export interface ChatModelSelectorProviderTab {
  readonly key: string
  readonly label: string
}

export interface ChatModelSelectorProps {
  readonly ariaLabel: string
  readonly value?: string
  readonly fallbackLabel: string
  readonly options: readonly ChatModelSelectorOption[]
  readonly disabled?: boolean
  readonly loading?: boolean
  readonly align?: "start" | "center" | "end"
  /** 文字入口无内边距和背景反馈，内置图标与文字一起变色。 */
  readonly triggerVariant?: "ghost" | "text"
  /** auto 在最近的 CSS 查询容器宽度不超过 280px 时仅展示图标；无查询容器时保持完整名称。 */
  readonly triggerDisplay?: "full" | "icon" | "auto"
  readonly triggerMaxWidth?: number
  readonly triggerClassName?: string
  readonly providerTabs?: readonly ChatModelSelectorProviderTab[]
  readonly activeProviderTabKey?: string
  readonly onProviderTabChange?: (key: string) => void
  readonly providerTabsAriaLabel?: string
  readonly onOpenChange?: (open: boolean) => void
  readonly onSelect?: (value: string) => void
  readonly onRestoreFocus?: () => void
}

export function ChatModelSelector({
  ariaLabel,
  value,
  fallbackLabel,
  options,
  disabled = false,
  loading = false,
  align = "end",
  triggerVariant = "ghost",
  triggerDisplay = "full",
  triggerMaxWidth,
  triggerClassName,
  providerTabs = [],
  activeProviderTabKey,
  onProviderTabChange,
  providerTabsAriaLabel,
  onOpenChange,
  onSelect,
  onRestoreFocus,
}: ChatModelSelectorProps) {
  const modelLabelId = useId()
  const pointerFocus = usePointerFocus(triggerVariant === "text")
  const shouldRestoreFocusRef = useRef(false)
  const modelListRef = useRef<HTMLDivElement | null>(null)
  const providerAnchorRefs = useRef<Record<string, HTMLDivElement | null>>({})
  const [open, setOpen] = useState(false)
  const wasOpenRef = useRef(open)
  const hasProviderTabs = providerTabs.length > 1
  const selectedProviderTabKey = activeProviderTabKey ?? providerTabs[0]?.key
  const selected = options.find((option) => option.value === value)
  const label = loading ? "加载中…" : selected?.label ?? fallbackLabel
  const providerTabKeys = new Set(providerTabs.map((tab) => tab.key))
  const groupedOptions = hasProviderTabs
    ? providerTabs
        .map((tab) => ({
          tab,
          options: options.filter((option) => option.providerKey === tab.key),
        }))
        .filter((group) => group.options.length > 0)
    : []
  const uncategorizedOptions = hasProviderTabs
    ? options.filter((option) => !option.providerKey || !providerTabKeys.has(option.providerKey))
    : options

  const scrollToProvider = (key: string, behavior: ScrollBehavior = "smooth") => {
    const scroller = modelListRef.current
    const anchor = providerAnchorRefs.current[key]
    if (!scroller || !anchor) return

    // offsetTop 的参照元素不一定是滚动容器，统一换算为滚动容器内部坐标。
    const top = scroller.scrollTop + anchor.getBoundingClientRect().top - scroller.getBoundingClientRect().top
    scroller.scrollTo({
      top: Math.max(0, top),
      behavior,
    })
  }

  useEffect(() => {
    const wasOpen = wasOpenRef.current
    wasOpenRef.current = open
    if (!open || wasOpen || !hasProviderTabs || !selectedProviderTabKey) return undefined

    const frame = window.requestAnimationFrame(() => {
      scrollToProvider(selectedProviderTabKey, "auto")
    })
    return () => window.cancelAnimationFrame(frame)
  }, [hasProviderTabs, open, selectedProviderTabKey])

  const renderOption = (option: ChatModelSelectorOption) => {
    const isSelected = option.value === value
    return (
      <DropdownMenuItem
        key={option.value}
        disabled={option.disabled}
        className={clsx("group min-h-10 items-center gap-2 rounded-md px-2 py-1.5", isSelected && "bg-fill-tertiary")}
        onSelect={() => {
          shouldRestoreFocusRef.current = true
          onSelect?.(option.value)
        }}
      >
        <span
          className={clsx(
            "squircle-xl relative flex size-7 shrink-0 items-center justify-center border bg-bg-base text-text-tertiary",
            isSelected ? "border-primary text-text" : "border-border-tertiary",
          )}
        >
          {renderModelIcon(option, "size-4")}
          {isSelected ? (
            <QoderCheckboxCircleFill
              className="absolute -bottom-1 -right-1 size-3.5 rounded-full bg-bg-elevated text-primary"
              aria-hidden
            />
          ) : null}
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex min-w-0 items-center gap-1.5">
            <span className="truncate text-xs font-medium">{option.label}</span>
            {option.tags?.map((tag) => (
              <span
                key={tag}
                className="shrink-0 rounded bg-fill-tertiary px-1.5 py-0.5 text-[10px] font-medium leading-none text-text-secondary"
              >
                {tag}
              </span>
            ))}
          </span>
          {option.description ? (
            <span className="truncate text-[11px] leading-4 text-text-tertiary">{option.description}</span>
          ) : null}
        </span>
        <span className="flex shrink-0 items-center gap-2">
          {option.suffix ? <span className="font-mono text-[11px] text-text-quaternary">{option.suffix}</span> : null}
        </span>
      </DropdownMenuItem>
    )
  }

  const trigger = (
    <DropdownMenuTrigger asChild>
      <Button
        type="button"
        variant={triggerVariant}
        size={triggerVariant === "text" ? "custom" : "sm"}
        rounded="square"
        aria-label={ariaLabel}
        aria-describedby={modelLabelId}
        data-display={triggerDisplay}
        data-pointer-focus={pointerFocus || undefined}
        style={triggerMaxWidth === undefined ? undefined : { maxWidth: `min(100%, ${triggerMaxWidth}px)` }}
        disabled={disabled || loading || options.length === 0}
        className={clsx(
          "qoder-chat-model-selector-trigger min-w-0 gap-1 text-xs font-normal leading-4",
          triggerDisplay === "auto" ? "max-w-full" : "max-w-[180px]",
          triggerVariant === "text"
            ? "p-0 focus-visible:text-text data-[pointer-focus]:focus-visible:not-hover:text-text-secondary"
            : "px-2 hover:bg-fill-tertiary",
          "disabled:pointer-events-none",
          triggerClassName,
        )}
      >
        {renderModelIcon(selected, clsx("size-3.5 shrink-0", triggerVariant !== "text" && "text-text-tertiary"), triggerVariant === "text")}
        <span className="qoder-chat-model-selector-label truncate whitespace-nowrap">{label}</span>
        <QoderArrowDownSLine className={clsx("qoder-chat-model-selector-arrow size-3 shrink-0", triggerVariant !== "text" && "text-text-tertiary")} aria-hidden />
      </Button>
    </DropdownMenuTrigger>
  )

  return (
    <DropdownMenu
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen)
        onOpenChange?.(nextOpen)
      }}
    >
      {triggerDisplay !== "full" || triggerMaxWidth !== undefined ? (
        <Tooltip content={label} disabled={open} className="inline-flex min-w-0 max-w-full justify-end">{trigger}</Tooltip>
      ) : trigger}
      <span id={modelLabelId} className="sr-only">{label}</span>
      <DropdownMenuContent
        side="top"
        align={align}
        collisionPadding={12}
        className={clsx(hasProviderTabs ? "w-[300px] max-w-[300px]" : "w-[min(320px,calc(100vw-24px))]", "p-1")}
        onCloseAutoFocus={(event) => {
          if (!shouldRestoreFocusRef.current || !onRestoreFocus) return
          shouldRestoreFocusRef.current = false
          event.preventDefault()
          requestAnimationFrame(() => onRestoreFocus())
        }}
      >
        {hasProviderTabs ? (
          <div className="-mx-1 px-1 pb-1">
            <div
              role="tablist"
              aria-label={providerTabsAriaLabel}
              aria-orientation="horizontal"
              data-orientation="horizontal"
              data-fill="true"
              data-variant="segmented"
              className="group/tabs-list flex h-7 min-w-0 w-full items-center gap-0.5 overflow-hidden squircle-xl bg-fill-secondary p-0.5"
            >
              {providerTabs.map((tab) => {
                const selectedTab = tab.key === selectedProviderTabKey
                return (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={selectedTab}
                    data-state={selectedTab ? "active" : "inactive"}
                    data-orientation="horizontal"
                    className={clsx(
                      "h-6 min-w-0 shrink cursor-pointer overflow-hidden text-ellipsis whitespace-nowrap squircle-lg px-2 py-0 text-center text-[11px] leading-4 font-medium outline-none transition-colors",
                      "group-data-[fill=true]/tabs-list:min-w-0 group-data-[fill=true]/tabs-list:flex-1",
                      "focus-visible:bg-fill-secondary focus-visible:outline-none",
                      "disabled:cursor-default disabled:pointer-events-none disabled:opacity-50",
                      "data-[state=inactive]:text-text-tertiary data-[state=inactive]:hover:text-text-secondary",
                      "data-[state=active]:text-text",
                      "data-[state=active]:bg-bg-base data-[state=active]:shadow-sm",
                    )}
                    onClick={() => {
                      if (tab.key !== selectedProviderTabKey) onProviderTabChange?.(tab.key)
                      scrollToProvider(tab.key)
                    }}
                  >
                    {tab.label}
                  </button>
                )
              })}
            </div>
          </div>
        ) : null}
        <Scrollbar
          ref={modelListRef}
          className="overscroll-contain"
          maxHeight="min(300px, calc(100vh - 96px))"
          scrollbarVisibility="scrolling"
          scrollbarWidth={4}
          overlay
          data-chat-model-selector-list
        >
          {hasProviderTabs ? (
            <>
              {groupedOptions.map((group, index) => (
                <div key={group.tab.key}>
                  {index > 0 ? <DropdownMenuSeparator /> : null}
                  <div
                    ref={(node) => {
                      providerAnchorRefs.current[group.tab.key] = node
                    }}
                    data-chat-model-selector-provider-anchor={group.tab.key}
                  >
                    <DropdownMenuLabel className="text-[11px] font-normal text-text-tertiary">
                      {group.tab.label}
                    </DropdownMenuLabel>
                  </div>
                  {group.options.map(renderOption)}
                </div>
              ))}
              {uncategorizedOptions.length > 0 ? (
                <>
                  {groupedOptions.length > 0 ? <DropdownMenuSeparator /> : null}
                  {uncategorizedOptions.map(renderOption)}
                </>
              ) : null}
            </>
          ) : (
            uncategorizedOptions.map(renderOption)
          )}
        </Scrollbar>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function renderModelIcon(option: ChatModelSelectorOption | undefined, className: string, inheritColor = false) {
  if (option?.icon) return option.icon
  const key = `${option?.value ?? ""} ${option?.label ?? ""}`.toLowerCase()
  if (key.includes("auto")) return <QoderModelAutoLine className={className} aria-hidden />
  if (key.includes("ultimate")) return <QoderModelUltimateLine className={className} aria-hidden />
  if (key.includes("performance")) return <QoderModelPerformanceLine className={className} aria-hidden />
  if (key.includes("efficient")) return <QoderModelEfficientLine className={className} aria-hidden />
  if (key.includes("qwen")) return <QoderQwenAiFill className={clsx(className, !inheritColor && "text-cobalt")} aria-hidden />
  if (key.includes("kimi")) return <QoderKimiFill className={clsx(className, !inheritColor && "text-text")} aria-hidden />
  if (key.includes("deepseek")) return <QoderDeepseekFill className={clsx(className, !inheritColor && "text-info")} aria-hidden />
  if (key.includes("minimax")) return <QoderMinimaxFill className={clsx(className, !inheritColor && "text-error")} aria-hidden />
  if (key.includes("glm") || key.includes("zhipu")) return <QoderZhipuAiFill className={clsx(className, !inheritColor && "text-text")} aria-hidden />
  if (key.includes("claude")) return <QoderClaudeFill className={clsx(className, !inheritColor && "text-orange")} aria-hidden />
  if (key.includes("gemini")) return <QoderGeminiFill className={clsx(className, !inheritColor && "text-purple")} aria-hidden />
  if (key.includes("gpt") || key.includes("openai")) return <QoderOpenaiFill className={clsx(className, !inheritColor && "text-text")} aria-hidden />
  return <QoderBrainAi3Line className={className} aria-hidden />
}
