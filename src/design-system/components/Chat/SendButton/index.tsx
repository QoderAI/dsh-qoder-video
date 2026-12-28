/**
  * [INPUT]: (SendButtonProps)
  * [OUTPUT]: (JSX.Element)
  * [POS]: components/Chat/SendButton
 *
 * [PROTOCOL]:
 * 1. 文件逻辑变更时必须同步更新此 Header
 * 2. 更新后必须上浮检查 L2（components/CLAUDE.md）、L1（qoder-design/CLAUDE.md）文档
  * 3. Token 使用检查：所有颜色是否使用 token
 * 4. 类型导出检查：SendButtonProps 是否完整导出
 *
 * 圆角实现：发送/停止按钮属于图标按钮体系，使用与 Button 一致的 squircle 外形。
 */
import { LoadingIcon } from '../../LoadingIcon'
import type { ButtonHTMLAttributes, Ref } from 'react'
import { clsx } from 'clsx'
import {
  QoderArrowUpLine,
  QoderStopFill
} from '@ali/qoder-icon'

export interface SendButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /**
   * 按钮状态
   * @default 'normal'
   */
  status?: 'normal' | 'generating' | 'loading'
  /**
   * 是否禁用
   * @default false
   */
  disabled?: boolean
  mode?: 'agent' | 'plan'
  ref?: Ref<HTMLButtonElement>
}

const LoadingSpinner = () => (
  <LoadingIcon className="size-4">
  <svg className="size-full" viewBox="0 0 24 24" fill="none">
    <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth={3} strokeLinecap="round" opacity={0.2} />
    <path d="M12 2C6.48 2 2 6.48 2 12" stroke="currentColor" strokeWidth={3} strokeLinecap="round" />
  </svg>
  </LoadingIcon>
)

export function SendButton({
  status = 'normal',
  disabled = false,
  mode = 'agent',
  className,
  ref,
  ...props
}: SendButtonProps) {
  const baseStyles = clsx(
    'inline-flex items-center justify-center',
    'squircle-2xl',
    'p-1.5',
    'transition-[color,background-color,opacity,transform] duration-150 motion-reduce:transition-none',
    disabled && 'cursor-not-allowed',
    !disabled && ['cursor-pointer', 'active:scale-95', 'active:translate-y-[1px]', 'motion-reduce:active:transform-none'],
    status === 'normal'
      ? clsx(
          mode === 'plan'
            ? clsx('bg-warning', !disabled && 'hover:bg-warning-hover')
            : clsx('bg-primary', !disabled && 'hover:bg-primary-hover'),
          !disabled && 'active:opacity-80',
        )
      : status === 'loading'
        ? clsx('bg-bg-tertiary', !disabled && 'hover:bg-bg-tertiary-hover')
        : clsx('bg-primary', !disabled && 'hover:bg-primary-hover', !disabled && 'active:opacity-80'),
  )
  const iconColor = status === 'normal'
    ? 'text-text-on-primary'
    : status === 'loading' ? 'text-text-secondary' : 'text-text-on-primary'

  return (
    <button ref={ref} type="button" data-send-button={status} className={clsx(baseStyles, className)} disabled={disabled} {...props}>
      <span className={clsx('size-4 flex items-center justify-center', iconColor)}>
        {status === 'normal' ? <QoderArrowUpLine className="size-4" /> : status === 'loading' ? <LoadingSpinner /> : <QoderStopFill className="size-4" />}
      </span>
    </button>
  )
}

SendButton.displayName = 'SendButton'
