/**
 * [INPUT]: (IconButtonProps)，selectionTone 控制 ghost 按钮的选中填充
 * [OUTPUT]: (JSX.Element) - 图标按钮
 * [POS]: components/IconButton
 *
 * [PROTOCOL]:
 * 1. 文件逻辑变更时必须同步更新此 Header
 * 2. 更新后必须上浮检查 L2（components/CLAUDE.md）、L1（qoder-design/CLAUDE.md）文档
 * 3. Token 使用检查：所有颜色是否使用 token
 * 4. 类型导出检查：IconButtonProps 是否完整导出
 * 5. 自定义尺寸只允许组合组件决定几何尺寸；图标默认居中仍由 IconButton 保证
 *
 * 圆角实现：图标按钮与基础按钮保持同一 squircle 家族；
 * 不提供纯圆默认外形，避免紧凑操作与按钮系统割裂。
 */
import { forwardRef } from 'react'
import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { clsx } from 'clsx'
import { glassControlStyle } from '../GlassSurface'

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /**
   * 按钮类型
   * @default 'secondary'
   */
  variant?: 'primary' | 'secondary' | 'tertiaryDestructive' | 'ghost' | 'toolbar'
  /** ghost 按钮的选中填充；默认中性色，primary 使用浅主题色。 */
  selectionTone?: 'neutral' | 'primary'
  /**
   * 图标内容
   */
  icon: ReactNode
  /**
   * 按钮尺寸（图标尺寸）
   * @default 'md'
   */
  size?: 'sm' | 'md' | 'lg' | 'custom'
  /**
   * 圆角样式：square (16px + corner-shape squircle) | none (无默认圆角)
   * @default 'square'
   */
  rounded?: 'square' | 'none'
  /**
   * 是否禁用
   * @default false
   */
  disabled?: boolean
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(
  (
    {
      variant = 'secondary',
      selectionTone = 'neutral',
      icon,
      size = 'md',
      rounded = 'square',
      disabled = false,
      className,
      style,
      ...props
    },
    ref
  ) => {
    const baseStyles = clsx(
      'inline-flex items-center justify-center duration-150 ease-out focus:outline-none',
      'transition-[color,background-color,border-color,box-shadow,opacity] motion-reduce:transition-none',
      'focus-visible:outline-none',
      rounded === 'square' && 'squircle-2xl'
    )

    const variantStyles = {
      primary: clsx(
        'bg-primary',
        'text-text-on-primary',
        'hover:bg-primary-hover',
        'active:bg-primary-active',
        'focus-visible:bg-primary-active',
        !disabled && 'cursor-pointer',
        disabled && 'opacity-50 cursor-not-allowed'
      ),
      secondary: clsx(
        'border border-border-tertiary',
        'bg-bg-base',
        'hover:bg-fill-tertiary',
        'active:bg-fill-secondary',
        'focus-visible:border-primary-border focus-visible:bg-fill-tertiary',
        !disabled && 'cursor-pointer',
        disabled && 'opacity-50 cursor-not-allowed'
      ),
      tertiaryDestructive: clsx(
        'bg-error-bg text-error',
        !disabled && 'hover:bg-error-bg-hover focus-visible:bg-error-bg-hover cursor-pointer',
        disabled && 'opacity-50 cursor-not-allowed'
      ),
      ghost: clsx(
        'bg-transparent',
        'hover:bg-fill-tertiary',
        'active:bg-fill-secondary',
        'focus-visible:bg-fill-tertiary focus-visible:text-text',
        'aria-pressed:text-text',
        selectionTone === 'primary'
          ? 'aria-pressed:bg-primary-bg aria-pressed:hover:bg-primary-bg-hover aria-pressed:active:bg-primary-bg-hover aria-pressed:focus-visible:bg-primary-bg-hover'
          : 'aria-pressed:bg-fill-tertiary',
        !disabled && 'cursor-pointer',
        disabled && 'opacity-50 cursor-not-allowed'
      ),

      toolbar: clsx(
        'box-border h-7 min-h-7 min-w-7 shrink-0 p-0',
        '[&_svg:not([class*="size-"])]:size-4',
        // 径向顶光 + 底色：浅色/深色下都比单纯 linear(fill*) 更不易上下颠倒「凹/凸」
        'bg-[radial-gradient(ellipse_125%_85%_at_50%_-52%,var(--color-highlight-md),transparent_56%),var(--color-fill-tertiary)]',
        'text-text-secondary',
        'border border-border-tertiary',
        'focus-visible:border-primary-border focus-visible:text-text',
        // 分层外阴影 + 顶部内高光（体积感）
        'shadow-[0_1px_2px_-0.5px_var(--color-shadow-md),0_2px_6px_-3px_var(--color-shadow-sm),inset_0_1px_0_0_var(--color-highlight-md)]',
        !disabled &&
          clsx(
            'cursor-pointer',
            'hover:border-[color-mix(in_srgb,var(--color-border-secondary)_92%,var(--color-bg-base))]',
            'hover:bg-[radial-gradient(ellipse_125%_85%_at_50%_-52%,var(--color-highlight-lg),transparent_56%),var(--color-fill-secondary)]',
            'hover:text-text',
            // hover：略抬升 + 外扩柔光（btn-glow-on-neutral 的等价物）
            'hover:shadow-[0_3px_8px_-2px_var(--color-shadow-lg),0_0_18px_-6px_var(--color-shadow-md),inset_0_1px_0_0_var(--color-highlight-lg)]',
            'active:bg-fill active:shadow-[inset_0_2px_4px_var(--color-shadow-md)] active:[background-image:none]'
          ),
        disabled && 'opacity-50 cursor-not-allowed disabled:[&_svg]:opacity-50'
      ),
    }

    const sizeStyles = {
      sm: 'size-5 p-1.5',
      md: variant === 'toolbar' ? '' : 'size-7 p-1.5',
      lg: 'size-9 p-2',
      custom: '',
    }

    const iconSizeStyles = {
      sm: 'text-xs',
      md: 'text-base',
      lg: 'text-lg',
      custom: '',
    }

    return (
      <button
        ref={ref}
        className={clsx(
          baseStyles,
          variantStyles[variant],
          sizeStyles[size],
          iconSizeStyles[size],
          className
        )}
        style={{ ...(variant === 'toolbar' ? glassControlStyle : undefined), ...style }}
        disabled={disabled}
        {...props}
      >
        <span className="inline-flex items-center justify-center leading-none [&>*]:block [&>*]:leading-none">
          {icon}
        </span>
      </button>
    )
  }
)

IconButton.displayName = 'IconButton'
