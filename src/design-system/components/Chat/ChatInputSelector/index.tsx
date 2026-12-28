/**
 * [INPUT]: (ChatInputSelectorProps)
 * [OUTPUT]: (JSX.Element) - Chat Composer 紧凑型选择器
 * [POS]: components/Chat/ChatInputSelector
 *
 * [PROTOCOL]:
 * 1. 文件逻辑变更时必须同步更新此 Header
 * 2. Token 使用检查：所有颜色必须使用设计 Token
 * 3. 模型等长列表必须保留视口限高和内部滚动
 * 4. 图标入口保留当前选项的可访问名称、提示与同一菜单锚点
 * 5. 选项提示色覆盖菜单与已选入口，保留下拉箭头的中性颜色
 */
import { useRef, type ReactNode } from 'react'
import { clsx } from 'clsx'
import { QoderArrowDownSLine, QoderCheckLine } from '@ali/qoder-icon'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '../../DropdownMenu'
import { Button } from '../../Button'
import { Tooltip } from '../../Tooltip'

export interface ChatInputSelectorOption {
  value: string
  label: string
  description?: string
  icon?: ReactNode
  suffix?: string
  disabled?: boolean
  tone?: 'default' | 'danger' | 'elevatedAccess'
}

const toneStyles = {
  default: { text: undefined, focus: undefined },
  danger: { text: '!text-error', focus: 'focus:!text-error' },
  elevatedAccess: { text: '!text-gloaming-foreground', focus: 'focus:!text-gloaming-foreground' },
} as const

export interface ChatInputSelectorProps {
  id?: string
  ariaLabel: string
  value?: string
  fallbackLabel: string
  options: readonly ChatInputSelectorOption[]
  disabled?: boolean
  loading?: boolean
  title?: string
  icon?: ReactNode
  triggerClassName?: string
  /** 有图标时在紧凑空间只展示图标，完整选项保留在提示和菜单中。 */
  iconOnly?: boolean
  align?: 'start' | 'center' | 'end'
  onSelect?: (value: string) => void
  onRestoreFocus?: () => void
}

export function ChatInputSelector({
  id,
  ariaLabel,
  value,
  fallbackLabel,
  options,
  disabled = false,
  loading = false,
  title,
  icon,
  triggerClassName,
  iconOnly,
  align = 'start',
  onSelect,
  onRestoreFocus,
}: ChatInputSelectorProps) {
  const shouldRestoreFocusRef = useRef(false)
  const selected = options.find((option) => option.value === value)
  const selectedTone = toneStyles[selected?.tone ?? 'default']
  const label = loading ? '加载中…' : selected?.label ?? fallbackLabel
  const showIconOnly = iconOnly && Boolean(icon)
  const triggerLabel = showIconOnly ? `${ariaLabel} · ${label}` : ariaLabel

  const trigger = (
    <DropdownMenuTrigger asChild>
      <Button
        id={id}
        type="button"
        variant="ghost"
        size="sm"
        rounded="square"
        aria-label={triggerLabel}
        title={title}
        disabled={disabled || loading || options.length === 0}
        style={{ fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif' }}
        className={clsx(
          'min-w-0 max-w-[180px] px-2 text-xs font-normal leading-4 hover:bg-fill-tertiary',
          'focus:outline-none focus-visible:outline-none focus-visible:ring-0 focus-visible:ring-offset-0',
          'disabled:pointer-events-none',
          selectedTone.text,
          triggerClassName,
          showIconOnly && 'size-7 shrink-0 gap-0 p-0',
        )}
      >
        {icon ? (
          <span className={clsx('shrink-0', selectedTone.text ?? 'text-text-tertiary')}>
            {icon}
          </span>
        ) : null}
        {!showIconOnly && (
          <>
            <span className="truncate whitespace-nowrap">{label}</span>
            {selected?.suffix ? <span className="shrink-0 text-text-quaternary">{selected.suffix}</span> : null}
            <QoderArrowDownSLine className="size-3 shrink-0 text-text-tertiary" aria-hidden />
          </>
        )}
      </Button>
    </DropdownMenuTrigger>
  )

  return (
    <DropdownMenu>
      {iconOnly === undefined ? trigger : (
        <Tooltip content={triggerLabel} disabled={!showIconOnly} className={showIconOnly ? 'shrink-0' : 'min-w-0'}>
          {trigger}
        </Tooltip>
      )}
      <DropdownMenuContent
        side="top"
        align={align}
        collisionPadding={12}
        className="min-w-[260px] overflow-y-auto overscroll-contain"
        onCloseAutoFocus={(event) => {
          if (!shouldRestoreFocusRef.current || !onRestoreFocus) return
          shouldRestoreFocusRef.current = false
          event.preventDefault()
          requestAnimationFrame(() => onRestoreFocus())
        }}
        style={{
          maxHeight: 'min(280px, calc(100vh - 96px), var(--radix-dropdown-menu-content-available-height))',
        }}
      >
        {options.map((option) => {
          const isSelected = option.value === value
          const tone = toneStyles[option.tone ?? 'default']
          return (
            <DropdownMenuItem
              key={option.value}
              data-option-value={option.value}
              disabled={option.disabled}
              className={clsx(
                'items-start pr-8',
                tone.text,
                tone.focus,
              )}
              onSelect={() => {
                shouldRestoreFocusRef.current = true
                onSelect?.(option.value)
              }}
            >
              {option.icon ? (
                <span
                  className={clsx(
                    'mt-0.5 grid size-4 shrink-0 place-items-center',
                    tone.text ?? 'text-text-tertiary',
                  )}
                >
                  {option.icon}
                </span>
              ) : null}
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="flex min-w-0 items-center gap-2">
                  <span className="truncate font-medium">{option.label}</span>
                  {option.suffix ? (
                    <span className="ml-auto shrink-0 text-text-tertiary">{option.suffix}</span>
                  ) : null}
                </span>
                {option.description ? (
                  <span
                    className={clsx(
                      'whitespace-normal text-[11px] leading-4',
                      tone.text ?? 'text-text-tertiary',
                    )}
                  >
                    {option.description}
                  </span>
                ) : null}
              </span>
              {isSelected ? (
                <QoderCheckLine
                  className="absolute right-2 top-1/2 size-3.5 -translate-y-1/2"
                  aria-hidden
                />
              ) : null}
            </DropdownMenuItem>
          )
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
