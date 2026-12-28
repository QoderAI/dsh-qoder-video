import { createContext, forwardRef, useContext } from "react"
import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from "react"
import { clsx } from "clsx"
import { cn } from "../../lib/cn"
import { usePointerFocus } from "../../lib/usePointerFocus"
import { Button, type ButtonProps } from "../Button"

type SplitButtonVariant = NonNullable<ButtonProps["variant"]>
type SplitButtonSize = NonNullable<ButtonProps["size"]>
type SplitButtonRounded = NonNullable<ButtonProps["rounded"]>

interface SplitButtonContextValue {
  readonly variant: SplitButtonVariant
  readonly size: SplitButtonSize
  readonly rounded: SplitButtonRounded
  readonly disabled: boolean
}

const SplitButtonContext = createContext<SplitButtonContextValue | null>(null)

const defaultContext: SplitButtonContextValue = {
  variant: "outline",
  size: "md",
  rounded: "square",
  disabled: false,
}

const containerRoundedClassNames: Record<SplitButtonRounded, string> = {
  square: "squircle-2xl",
  pill: "squircle-full",
  conversation: "rounded-[22px] [corner-shape:round]",
  none: "",
}

const outlineContainerClassNames = "border border-border-tertiary bg-bg-base focus-within:border-primary-border"

const triggerSizeClassNames: Record<SplitButtonSize, string> = {
  sm: "w-5 px-0",
  md: "w-7 px-0",
  lg: "w-9 px-0",
  custom: "",
}

// 菜单关闭后的程序化焦点可能命中 :focus-visible；鼠标已移开时恢复原层级，仍悬停时保留 hover 反馈。
const pointerFocusClassNames: Record<SplitButtonVariant, string> = {
  primary: "data-[pointer-focus]:focus-visible:not-hover:bg-primary",
  secondary: "data-[pointer-focus]:focus-visible:not-hover:bg-bg-highlight",
  tertiary: "data-[pointer-focus]:focus-visible:not-hover:bg-fill-secondary",
  tertiaryDestructive: "data-[pointer-focus]:focus-visible:not-hover:bg-error-bg",
  ghost: "data-[pointer-focus]:focus-visible:not-hover:bg-transparent data-[pointer-focus]:focus-visible:not-hover:text-text-secondary",
  text: "data-[pointer-focus]:focus-visible:not-hover:text-text-secondary",
  textPrimary: "data-[pointer-focus]:focus-visible:not-hover:text-primary",
  textSuccess: "data-[pointer-focus]:focus-visible:not-hover:text-success",
  link: "",
  outline: "data-[pointer-focus]:focus-visible:not-hover:bg-transparent data-[pointer-focus]:focus-visible:not-hover:text-text-secondary",
  raised: "data-[pointer-focus]:focus-visible:not-hover:bg-button-raised-bg data-[pointer-focus]:focus-visible:shadow-button-raised",
  destructive: "data-[pointer-focus]:focus-visible:not-hover:bg-error",
}

function useSplitButtonContext() {
  return useContext(SplitButtonContext) ?? defaultContext
}

export interface SplitButtonProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode
  variant?: SplitButtonVariant
  size?: SplitButtonSize
  rounded?: SplitButtonRounded
  disabled?: boolean
  label?: string
}

export const SplitButton = forwardRef<HTMLDivElement, SplitButtonProps>(
  (
    {
      children,
      variant = defaultContext.variant,
      size = defaultContext.size,
      rounded = defaultContext.rounded,
      disabled = defaultContext.disabled,
      label,
      className,
      "aria-label": ariaLabel,
      ...props
    },
    ref,
  ) => {
    return (
      <SplitButtonContext.Provider value={{ variant, size, rounded, disabled }}>
        <div
          ref={ref}
          role="group"
          aria-label={ariaLabel ?? label}
          aria-disabled={disabled || undefined}
          className={cn(
            "inline-flex shrink-0 items-stretch overflow-hidden",
            containerRoundedClassNames[rounded],
            variant === "outline" && outlineContainerClassNames,
            className,
          )}
          {...props}
        >
          {children}
        </div>
      </SplitButtonContext.Provider>
    )
  },
)

SplitButton.displayName = "SplitButton"

export interface SplitButtonActionProps
  extends Omit<ButtonProps, "variant" | "tone" | "size" | "rounded" | "disabled"> {
  disabled?: boolean
}

export const SplitButtonAction = forwardRef<HTMLButtonElement, SplitButtonActionProps>(
  ({ className, disabled = false, ...props }, ref) => {
    const context = useSplitButtonContext()
    const effectiveVariant = context.variant === "outline" ? "ghost" : context.variant

    return (
      <Button
        ref={ref}
        variant={effectiveVariant}
        size={context.size}
        rounded="none"
        disabled={context.disabled || disabled}
        className={cn(
          context.variant === "outline" &&
            "text-text hover:bg-fill-secondary hover:text-text focus-visible:bg-fill-secondary focus-visible:text-text",
          className,
        )}
        {...props}
      />
    )
  },
)

SplitButtonAction.displayName = "SplitButtonAction"

export interface SplitButtonTriggerProps
  extends Omit<ButtonProps, "variant" | "tone" | "size" | "rounded" | "disabled" | "prefixIcon" | "suffixIcon"> {
  disabled?: boolean
}

export const SplitButtonTrigger = forwardRef<HTMLButtonElement, SplitButtonTriggerProps>(
  ({ className, disabled = false, ...props }, ref) => {
    const context = useSplitButtonContext()
    const effectiveVariant = context.variant === "outline" ? "ghost" : context.variant
    const pointerFocus = usePointerFocus(true)

    return (
      <Button
        ref={ref}
        data-pointer-focus={pointerFocus || undefined}
        variant={effectiveVariant}
        size={context.size}
        rounded="none"
        disabled={context.disabled || disabled}
        className={cn(
          "justify-center",
          triggerSizeClassNames[context.size],
          pointerFocusClassNames[context.variant],
          context.variant === "outline" &&
            "text-text-secondary hover:bg-fill-secondary hover:text-text focus-visible:bg-fill-secondary focus-visible:text-text",
          className,
        )}
        {...props}
      />
    )
  },
)

SplitButtonTrigger.displayName = "SplitButtonTrigger"

export type SplitButtonSeparatorProps = HTMLAttributes<HTMLDivElement>

export const SplitButtonSeparator = forwardRef<HTMLDivElement, SplitButtonSeparatorProps>(
  ({ className, ...props }, ref) => {
    const context = useSplitButtonContext()

    return (
      <div
        ref={ref}
        aria-hidden
        className={cn(
          "w-px shrink-0",
          context.variant === "tertiary"
            ? "bg-transparent"
            : clsx(
                "my-1",
                context.variant === "primary" || context.variant === "destructive"
                  ? "bg-text-on-primary/30"
                  : "bg-border-tertiary",
              ),
          className,
        )}
        {...props}
      />
    )
  },
)

SplitButtonSeparator.displayName = "SplitButtonSeparator"
