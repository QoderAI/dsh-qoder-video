/**
 * [INPUT]: (KbdProps | KbdGroupProps) - 键盘按键展示属性
 * [OUTPUT]: (JSX.Element) - 渲染键帽与可选分隔符；无分隔符时键帽间距为 4px
 * [POS]: components/Kbd - 用于展示快捷键、热键等键盘输入的原子组件
 *
 * [PROTOCOL]:
 * 1. 文件逻辑变更时必须同步更新此 Header
 * 2. 更新后必须上浮检查 components/index.ts 导出
 * 3. Token 使用检查：边框、背景、文字颜色使用 token
 * 4. 类型导出检查：KbdProps、KbdGroupProps 是否完整导出
 */
import * as React from 'react'
import { clsx } from 'clsx'

export const KBD_FONT_FAMILY =
  'Geist, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'

export interface KbdProps extends React.HTMLAttributes<HTMLSpanElement> {
  /**
   * 变体：default 深色键帽（用于浅色背景），dark 深色键帽（用于 Tooltip 等深色背景），light 浅色键帽（浅底深字，用于 fill-tertiary 等浅色区域）
   * @default 'default'
   */
  variant?: 'default' | 'dark' | 'light'
}

export const Kbd = React.forwardRef<HTMLSpanElement, KbdProps>(
  ({ className, variant = 'default', children, style, ...props }, ref) => {
    return (
      <span
        ref={ref}
        className={clsx(
          'kbd-key inline-flex items-center justify-center min-w-[1.25rem] h-5 px-1.5 rounded text-[11px] leading-4',
          variant === 'default' &&
            'border border-border-tertiary bg-bg-highlight text-text-on-primary shadow-[0_1px_0_0_var(--color-border-tertiary)]',
          variant === 'dark' &&
            'border border-[var(--color-highlight-sm)] bg-bg-highlight text-text-on-primary shadow-[0_1px_0_0_var(--color-highlight-xs)]',
          variant === 'light' &&
            'bg-fill-secondary text-text',
          className
        )}
        style={{ fontFamily: KBD_FONT_FAMILY, ...style }}
        {...props}
      >
        {children}
      </span>
    )
  }
)

Kbd.displayName = 'Kbd'

export interface KbdGroupProps extends React.HTMLAttributes<HTMLSpanElement> {
  /**
   * 多个按键之间的分隔符
   * @default '+'
   */
  separator?: React.ReactNode
  /**
   * 与 Kbd 的 variant 对应，用于暗色背景下的分隔符颜色
   */
  variant?: 'default' | 'dark' | 'light'
}

export const KbdGroup = React.forwardRef<HTMLSpanElement, KbdGroupProps>(
  ({ className, children, separator = '+', variant = 'default', ...props }, ref) => {
    const items = React.Children.toArray(children)
    return (
      <span
        ref={ref}
        className={clsx('inline-flex items-center gap-1', className)}
        {...props}
      >
        {items.map((child, index) => (
          <React.Fragment key={index}>
            {child}
            {index < items.length - 1 && separator != null && separator !== false && separator !== '' && (
              <span
                className={clsx(
                  'text-[10px] leading-4 select-none',
                  variant === 'default' && 'text-text-quaternary',
                  variant === 'dark' && 'text-[var(--color-highlight-xl)]',
                  variant === 'light' && 'text-text-quaternary'
                )}
              >
                {separator}
              </span>
            )}
          </React.Fragment>
        ))}
      </span>
    )
  }
)

KbdGroup.displayName = 'KbdGroup'
