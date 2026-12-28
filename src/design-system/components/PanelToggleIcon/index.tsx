import { clsx } from "clsx"

export type PanelToggleIconPosition = "bottom" | "left" | "right"

export interface PanelToggleIconProps {
  readonly active?: boolean
  readonly position?: PanelToggleIconPosition
  readonly size?: number
  readonly className?: string
}

export function PanelToggleIcon({
  active = false,
  position = "bottom",
  size = 16,
  className,
}: PanelToggleIconProps) {
  const panelClassName = active
    ? "fill-text-secondary stroke-text-secondary"
    : "fill-text-quaternary/50 stroke-text-quaternary/50"

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={clsx("shrink-0", className)}
      aria-hidden
    >
      <rect x="3" y="5" width="18" height="14" rx="1" />
      {position === "bottom" ? (
        <path d="M6 14H18V16H6V14Z" className={panelClassName} />
      ) : position === "left" ? (
        <path d="M6 8H9V16H6V8Z" className={panelClassName} />
      ) : (
        <path d="M15 8H18V16H15V8Z" className={panelClassName} />
      )}
    </svg>
  )
}
