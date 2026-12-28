/**
 * [INPUT]: (ChatContextTagProps) label、可选类型 icon 与移除回调
 * [OUTPUT]: (JSX.Element) 字号跟随所在正文、在 Windows 按字号调整行高的聊天上下文标签
 * [POS]: components/Chat/ChatContextTag
 *
 * [PROTOCOL]:
 * 1. 文件逻辑变更时必须同步更新此 Header
 * 2. 更新后必须上浮检查 L2（components/CLAUDE.md）、L1（qoder-design/CLAUDE.md）文档
 * 3. Token 使用检查：所有颜色是否使用 token
 * 4. 类型导出检查：ChatContextTagProps 是否完整导出
 */
import { forwardRef } from 'react'
import type { HTMLAttributes, ReactNode } from 'react'
import { clsx } from 'clsx'

export interface ChatContextTagProps extends Omit<HTMLAttributes<HTMLSpanElement>, 'children'> {
  /**
   * 标签展示文本。
   */
  label: ReactNode
  /**
   * 左侧类型图标。
   */
  icon?: ReactNode
  /**
   * 点击移除按钮时触发；不传时不展示移除按钮。
   */
  onRemove?: () => void
  /**
   * 移除按钮的无障碍标签。
   * @default 'Remove context'
   */
  removeLabel?: string
}

export const ChatContextTag = forwardRef<HTMLSpanElement, ChatContextTagProps>(
  (
    {
      label,
      icon,
      onRemove,
      removeLabel = '移除上下文',
      className,
      ...props
    },
    ref,
  ) => {
    return (
      <span
        ref={ref}
        className={clsx(
          'inline-flex max-w-[180px] items-center gap-1 overflow-hidden rounded-lg',
          'bg-info-bg px-1.5 py-[3px] text-[length:inherit] leading-4 text-info',
          '[:root[data-platform=win32]_&]:leading-[round(up,1.25em,2px)]',
          className,
        )}
        {...props}
      >
        {icon ? (
          <span className="inline-flex h-3 w-3 shrink-0 items-center justify-center text-current [&>svg]:h-3 [&>svg]:w-3">
            {icon}
          </span>
        ) : null}
        <span className="min-w-0 truncate">{label}</span>
        {onRemove ? (
          <button
            type="button"
            aria-label={removeLabel}
            className={clsx(
              'ml-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded',
              'text-info/70 hover:bg-info/10 hover:text-info',
            )}
            onClick={(event) => {
              event.stopPropagation()
              onRemove()
            }}
          >
            &times;
          </button>
        ) : null}
      </span>
    )
  },
)

ChatContextTag.displayName = 'ChatContextTag'
