import * as React from "react"
import type { VariantProps } from "class-variance-authority"
import { QoderCloseLargeLine } from "@ali/qoder-icon"
import { cn } from "../../lib"
import { tagVariants } from "./variants"

export interface TagProps
  extends Omit<React.HTMLAttributes<HTMLSpanElement>, "color">,
    VariantProps<typeof tagVariants> {
  closable?: boolean
  onClose?: (event: React.MouseEvent<HTMLButtonElement> | React.KeyboardEvent<HTMLButtonElement>) => void
  closeAriaLabel?: string
  closeIcon?: React.ReactNode
}

const dotColors = {
  primary: "bg-primary", success: "bg-success", warning: "bg-warning", error: "bg-error",
  info: "bg-info", link: "bg-link", pink: "bg-pink", purple: "bg-purple",
  yellow: "bg-yellow", orange: "bg-orange", teal: "bg-teal", blue: "bg-blue",
  "blue-on-dark": "bg-blue-on-dark",
  mauve: "bg-mauve", slate: "bg-text-quaternary", lavender: "bg-lavender", sage: "bg-sage", mint: "bg-mint",
}

export const Tag = React.forwardRef<HTMLSpanElement, TagProps>(function Tag(
  {
    className,
    size = "md",
    appearance = "filled",
    color = "primary",
    closable = false,
    onClose,
    closeAriaLabel = "关闭标签",
    closeIcon,
    children,
    ...props
  },
  ref,
) {
  const showClose = closable && typeof onClose === "function"
  const hasStatusDot = appearance === "subtle" || appearance === "plain"
  const handleClose = (event: React.MouseEvent<HTMLButtonElement> | React.KeyboardEvent<HTMLButtonElement>) => {
    event.preventDefault()
    event.stopPropagation()
    onClose?.(event)
  }

  return (
    <span
      ref={ref}
      className={cn(tagVariants({ size, appearance, color }), showClose && "pr-1.5", className)}
      title={hasStatusDot && typeof children === "string" ? children : undefined}
      {...props}
    >
      {hasStatusDot ? <>
        <span className={cn("size-1 shrink-0 rounded-full", dotColors[color ?? "slate"])} aria-hidden />
        <span className="min-w-0 truncate">{children}</span>
      </> : children}
      {showClose && (
        <span
          className="ml-0.5 flex w-4 min-w-0 shrink-0"
        >
          <button
            type="button"
            aria-label={closeAriaLabel}
            className="inline-flex size-4 items-center justify-center rounded-sm text-current hover:text-current focus:outline-none focus-visible:bg-bg-base/40 focus-visible:text-current"
            onClick={handleClose}
          >
            {closeIcon ?? <QoderCloseLargeLine size={12} aria-hidden />}
          </button>
        </span>
      )}
    </span>
  )
})
