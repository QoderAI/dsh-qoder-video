/**
 * [INPUT]: (ButtonProps)
 * [OUTPUT]: (JSX.Element) - 基础按钮与可选快捷键标识
 * [POS]: components/Button
 *
 * [PROTOCOL]:
 * 1. 文件逻辑变更时必须同步更新此 Header
 * 2. 更新后必须上浮检查 L2（components/CLAUDE.md）、L1（qoder-design/CLAUDE.md）文档
 * 3. Token 使用检查：所有颜色是否使用 token
 * 4. 类型导出检查：ButtonProps 是否完整导出
 *
 * 设计规范（Qoder Design）:
 * - Size: Small (20px, 12px) | Middle (6px 12px, 13px) | Large (兼容) | Custom (尺寸与水平对齐由组合组件决定)
 * - Type: Primary | Secondary | Tertiary | Tertiary+Destructive | Ghost | Text | TextPrimary | TextSuccess | Link | Outline | Raised | Destructive
 * - Rounded: square (16px squircle) | pill (全圆角 squircle) | conversation (22px 普通圆角引用条) | none (由组合组件决定)
 * - Ghost 位移期间可关闭鼠标悬停反馈，点击和键盘焦点能力保持可用。
 * - Link 只在文字下方展示交互态细虚线，沿用行内 Select 的淡入淡出反馈，图标不带线。
 * - Shortcut 只展示按键提示；标准尺寸统一提示块上下与末端留白，不注册按键处理。
 *
 * 圆角实现：当前 Electron 基线使用 CSS 原生 corner-shape: squircle；
 * border-radius 只定义几何尺寸并作为非基线浏览器降级。不使用 JS 测量或 clip-path。
 */
import { forwardRef } from 'react'
import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { clsx } from 'clsx'
import { cn } from '../../lib/cn'
import { Kbd } from '../Kbd'
import './styles.css'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /**
   * 按钮类型
   * @default 'ghost'
   */
  variant?:
    | 'primary'
    | 'secondary'
    | 'tertiary'
    | 'tertiaryDestructive'
    | 'ghost'
    | 'text'
    | 'textPrimary'
    | 'textSuccess'
    | 'link'
    | 'outline'
    | 'raised'
    | 'destructive'
  /**
   * 按钮内容
   */
  children: ReactNode
  /**
   * 按钮尺寸
   * @default 'md'
   */
  size?: 'sm' | 'md' | 'lg' | 'custom'
  /**
   * 纯文字按钮（无 padding，等同于 variant="text"）
   * @default false
   */
  textButton?: boolean
  /**
   * 左侧图标
   */
  prefixIcon?: ReactNode
  /**
   * 右侧图标
   */
  suffixIcon?: ReactNode
  /** 快捷键文字或图标，仅用于展示；实际按键处理与 aria-keyshortcuts 由调用方提供，不传交互控件。 */
  shortcut?: ReactNode
  /**
   * 圆角样式：square 为 16px 连续曲率，pill 为全圆角连续曲率，conversation 为对话引用的 22px 普通圆角，none 不设圆角。
   * @default 'square'
   */
  rounded?: 'square' | 'pill' | 'conversation' | 'none'
  /**
   * 是否禁用
   * @default false
   */
  disabled?: boolean
  /** ghost 入口位移时可暂停鼠标悬停反馈，仍保留点击与键盘焦点反馈。 */
  ghostHoverFeedback?: boolean
  /** 链接式操作是否显示鼠标悬停下划线；关闭后仍保留键盘聚焦提示。 */
  linkHoverUnderline?: boolean
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'ghost',
      children,
      size = 'md',
      textButton = false,
      prefixIcon,
      suffixIcon,
      shortcut,
      rounded = 'square',
      disabled = false,
      ghostHoverFeedback = true,
      linkHoverUnderline = true,
      className,
      ...props
    },
    ref
  ) => {
    const effectiveVariant = textButton ? 'text' : variant
    const isTextLayout = effectiveVariant === 'text' || effectiveVariant === 'textPrimary' || effectiveVariant === 'textSuccess' || effectiveVariant === 'link'
    const hasShortcut = shortcut != null && shortcut !== false

    const baseStyles = clsx(
      'inline-flex items-center transition-[color,background-color,outline-color,text-decoration-color,fill,stroke] duration-150 motion-reduce:transition-none focus:outline-none',
      size !== 'custom' && 'justify-center',
      rounded === 'pill' && 'squircle-full',
      rounded === 'conversation' && 'rounded-[22px] [corner-shape:round]',
      rounded === 'square' && 'squircle-2xl'
    )

    const sizeStyles = {
      sm: clsx(
        isTextLayout
          ? 'gap-1 py-0.5 text-xs font-medium leading-4'
          : 'h-5 gap-1 px-2 py-0.5 text-xs font-medium leading-4'
      ),
      md: clsx(
        isTextLayout
          ? 'gap-1.5 py-1.5 text-[13px] font-medium leading-4'
          : clsx(
              'h-7 gap-1.5 text-[13px] font-medium leading-4',
              prefixIcon ? 'pl-2.5 pr-3.5' : 'px-3'
            )
      ),
      lg: clsx(
        isTextLayout
          ? 'gap-2 py-2 text-sm font-medium'
          : 'h-9 gap-2 px-4 py-2 text-sm font-medium'
      ),
      custom: '',
    }

    // 复用标准控件高度与间距；自定义组合的尺寸仍由调用方负责。
    const shortcutSizeStyles = {
      sm: 'h-5 py-0.5 pr-0.5',
      md: 'h-7 py-1 pr-1',
      lg: 'h-9 py-1 pr-1',
      custom: '',
    }

    const variantStyles = {
      primary: clsx(
        'bg-primary text-text-on-primary',
        !disabled && 'hover:bg-primary-hover focus-visible:bg-primary-active cursor-pointer',
        disabled && 'opacity-50 cursor-not-allowed'
      ),
      secondary: clsx(
        'bg-bg-highlight text-text-on-primary',
        !disabled && 'hover:bg-bg-highlight-hover focus-visible:bg-bg-highlight-hover cursor-pointer',
        disabled && 'opacity-50 cursor-not-allowed'
      ),
      tertiary: clsx(
        'bg-fill-secondary text-text',
        !disabled && 'hover:bg-fill focus-visible:bg-fill cursor-pointer',
        disabled && 'opacity-50 cursor-not-allowed'
      ),
      /** 三级危险：浅红底 + 错误色字（与 Tag danger、error-bg token 一致，非灰色 tertiary 填充） */
      tertiaryDestructive: clsx(
        'bg-error-bg text-error',
        !disabled && 'hover:bg-error-bg-hover focus-visible:bg-error-bg-hover cursor-pointer',
        disabled && 'opacity-50 cursor-not-allowed'
      ),
      ghost: clsx(
        'bg-transparent text-text-secondary',
        !disabled && ghostHoverFeedback && 'hover:bg-fill-secondary hover:text-text',
        !disabled && 'focus-visible:bg-fill-secondary focus-visible:text-text cursor-pointer',
        disabled && 'opacity-50 cursor-not-allowed'
      ),
      text: clsx(
        'bg-transparent text-text-secondary',
        !disabled && 'hover:text-text focus-visible:text-primary cursor-pointer',
        disabled && 'opacity-50 cursor-not-allowed'
      ),
      textPrimary: clsx(
        'bg-transparent text-primary',
        !disabled && 'hover:text-primary-hover focus-visible:text-primary-active cursor-pointer',
        disabled && 'opacity-50 cursor-not-allowed'
      ),
      textSuccess: clsx(
        'bg-transparent text-success',
        !disabled && 'hover:text-success-hover focus-visible:text-success-hover cursor-pointer',
        disabled && 'opacity-50 cursor-not-allowed'
      ),
      link: clsx(
        'qoder-link-button bg-transparent text-link',
        !disabled && 'cursor-pointer',
        disabled && 'opacity-50 cursor-not-allowed'
      ),
      outline: clsx(
        'border border-border-tertiary bg-bg-base text-text',
        !disabled && 'hover:bg-fill-secondary hover:text-text focus-visible:border-primary-border focus-visible:bg-fill-secondary cursor-pointer',
        disabled && 'opacity-50 cursor-not-allowed'
      ),
      raised: clsx(
        'bg-button-raised-bg text-text shadow-button-raised transition-[color,background-color,box-shadow,transform] duration-[120ms]',
        !disabled && 'hover:bg-button-raised-bg-hover focus-visible:bg-button-raised-bg-hover focus-visible:shadow-button-raised-focus active:scale-[0.96] motion-reduce:active:scale-100 cursor-pointer',
        disabled && 'opacity-50 cursor-not-allowed'
      ),
      destructive: clsx(
        'bg-error text-text-on-primary',
        !disabled && 'hover:bg-error/90 focus-visible:bg-error-hover cursor-pointer',
        disabled && 'opacity-50 cursor-not-allowed'
      ),
    }

    return (
      <button
        ref={ref}
        className={cn(
          baseStyles,
          sizeStyles[size],
          variantStyles[effectiveVariant],
          hasShortcut && shortcutSizeStyles[size],
          className
        )}
        disabled={disabled}
        data-link-hover-underline={effectiveVariant === 'link' && !linkHoverUnderline ? 'false' : undefined}
        {...props}
      >
        {prefixIcon && (
          <span className="inline-flex shrink-0 items-center justify-center [&>*]:block [&>*]:leading-none">
            {prefixIcon}
          </span>
        )}
        {effectiveVariant === 'link' ? <span className="qoder-link-button-label">{children}</span> : children}
        {suffixIcon && (
          <span className="inline-flex shrink-0 items-center justify-center [&>*]:block [&>*]:leading-none">
            {suffixIcon}
          </span>
        )}
        {hasShortcut && (
          <Kbd
            variant="light"
            data-slot="button-shortcut"
            aria-hidden="true"
            className={clsx(
              'shrink-0 font-normal !text-inherit',
              size !== 'custom' && '!h-auto self-stretch',
              (effectiveVariant === 'primary' || effectiveVariant === 'secondary' || effectiveVariant === 'destructive') && '!bg-current/15'
            )}
          >
            {shortcut}
          </Kbd>
        )}
      </button>
    )
  }
)

Button.displayName = 'Button'
