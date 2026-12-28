import {
  forwardRef,
  useEffect,
  useRef,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type Key,
  type ReactNode,
} from "react"
import { QoderCloseLine } from "@ali/qoder-icon"
import { clsx } from "clsx"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import { Tooltip } from "../Tooltip"

type PanelTabButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children" | "onClick" | "title">
  & Record<`data-${string}`, string | undefined>

type PanelTabCloseButtonProps = Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  "aria-label" | "children" | "className" | "onClick" | "title"
> & Record<`data-${string}`, string | undefined>

export type PanelTabWidth = "sm" | "md" | "lg"
export type PanelTabTrailingTransition = "text" | "number"

export interface PanelTabProps extends HTMLAttributes<HTMLDivElement> {
  readonly active?: boolean
  readonly tone?: "default" | "terminalDark"
  readonly closeVisibility?: "activeOrHover" | "hover"
  readonly width?: PanelTabWidth
  readonly icon?: ReactNode
  readonly label: ReactNode
  readonly trailing?: ReactNode
  /** 提供后仅在 key 变化时播放 trailing 退出与进入动效。 */
  readonly trailingTransitionKey?: Key
  /** number 会根据数值增减切换滚动方向；此时 trailingTransitionKey 应传入当前数值。 */
  readonly trailingTransition?: PanelTabTrailingTransition
  readonly title?: string
  readonly onSelect?: () => void
  readonly onClose?: () => void
  readonly closeLabel?: string
  readonly tabProps?: PanelTabButtonProps
  readonly closeButtonProps?: PanelTabCloseButtonProps
}

const WIDTH_CLASS_NAMES: Record<PanelTabWidth, string> = {
  sm: "min-w-20 max-w-36",
  md: "min-w-24 max-w-44",
  lg: "min-w-28 max-w-56",
}

export const PanelTab = forwardRef<HTMLDivElement, PanelTabProps>(function PanelTab(
  {
    active = false,
    tone = "default",
    closeVisibility = "hover",
    width = "lg",
    icon,
    label,
    trailing,
    trailingTransitionKey,
    trailingTransition = "text",
    title,
    onSelect,
    onClose,
    closeLabel,
    tabProps,
    closeButtonProps,
    className,
    ...props
  },
  ref,
) {
  const dark = tone === "terminalDark"
  const activeCloseVisible = active && closeVisibility === "activeOrHover"
  const previousTrailingTransitionKeyRef = useRef<Key | undefined>(trailingTransitionKey)
  const previousTrailingTransitionKey = previousTrailingTransitionKeyRef.current
  const trailingDirection: PanelTabTrailingDirection =
    trailingTransition === "number"
    && typeof previousTrailingTransitionKey === "number"
    && typeof trailingTransitionKey === "number"
    && trailingTransitionKey < previousTrailingTransitionKey
      ? -1
      : 1
  const trailingMotion: PanelTabTrailingMotion =
    trailingTransition === "number" && trailingDirection === -1 ? "crossfade" : "roll"

  useEffect(() => {
    previousTrailingTransitionKeyRef.current = trailingTransitionKey
  }, [trailingTransitionKey])

  const closeButton =
    onClose && closeLabel ? (
      <button
        {...closeButtonProps}
        type="button"
        aria-label={closeLabel}
        className={clsx(
          "ml-2 grid size-3.5 shrink-0 place-items-center squircle-lg bg-transparent p-0 outline-none transition-[color,background-color] duration-150 ease-in-out hover:bg-error-bg hover:text-error focus-visible:bg-fill-secondary focus-visible:text-text group-hover/panel-tab:text-text-secondary motion-reduce:transition-none",
          dark ? "text-[var(--terminal-ansi-bright-black)]" : "text-text-quaternary",
        )}
        onClick={(event) => {
          event.stopPropagation()
          onClose()
        }}
      >
        <span
          className={clsx(
            "col-start-1 row-start-1 grid size-3.5 place-items-center transition-opacity duration-150 ease-in-out motion-reduce:transition-none",
            activeCloseVisible
              ? "opacity-0"
              : "opacity-100 group-hover/panel-tab:opacity-0 group-focus-within/panel-tab:opacity-0",
          )}
          data-panel-tab-icon
        >
          {icon}
        </span>
        <QoderCloseLine
          className={clsx(
            "col-start-1 row-start-1 size-3.5 transition-opacity duration-150 ease-in-out motion-reduce:transition-none",
            activeCloseVisible
              ? "opacity-100"
              : "opacity-0 group-hover/panel-tab:opacity-100 group-focus-within/panel-tab:opacity-100",
          )}
          aria-hidden
          data-panel-tab-close-icon
        />
      </button>
    ) : null

  return (
    <div
      ref={ref}
      className={clsx(
        "group/panel-tab flex h-7 shrink-0 items-center squircle-xl text-xs transition-[color,background-color] duration-150 ease-in-out motion-reduce:transition-none",
        WIDTH_CLASS_NAMES[width],
        dark
          ? active
            ? "bg-[var(--terminal-chrome-fill)] text-[var(--terminal-foreground)]"
            : "text-[var(--terminal-ansi-bright-black)] hover:bg-[var(--terminal-chrome-fill)] hover:text-[var(--terminal-foreground)]"
          : active
            ? "bg-fill-secondary text-text"
            : "text-text-tertiary hover:bg-fill-secondary hover:text-text",
        className,
      )}
      data-active={active || undefined}
      data-panel-tab-trailing-direction={
        trailingTransition === "number" ? (trailingDirection === 1 ? "increase" : "decrease") : undefined
      }
      data-panel-tab-trailing-motion={trailingTransitionKey === undefined ? undefined : trailingMotion}
      {...props}
    >
      {closeButton ? (
        <Tooltip content={closeLabel} placement="top">
          {closeButton}
        </Tooltip>
      ) : (
        <span className="ml-2 grid size-3.5 shrink-0 place-items-center text-text-tertiary" aria-hidden>
          {icon}
        </span>
      )}
      <button
        type="button"
        role="tab"
        aria-selected={active}
        title={title}
        className="flex h-full min-w-0 flex-1 items-center gap-1.5 bg-transparent py-0 pl-1.5 pr-2 text-left text-inherit shadow-none outline-none hover:bg-transparent focus-visible:bg-transparent"
        onClick={onSelect}
        {...tabProps}
      >
        <span className="min-w-0 flex-1 truncate">{label}</span>
        {trailingTransitionKey === undefined ? (
          trailing
        ) : (
          <PanelTabTrailingSwap
            transitionKey={trailingTransitionKey}
            direction={trailingDirection}
            motionType={trailingMotion}
            overlap={trailingTransition === "number"}
          >
            {trailing}
          </PanelTabTrailingSwap>
        )}
      </button>
    </div>
  )
})

type PanelTabTrailingDirection = -1 | 1
type PanelTabTrailingMotion = "crossfade" | "roll"
type PanelTabTrailingMotionContext = {
  readonly direction: PanelTabTrailingDirection
  readonly motionType: PanelTabTrailingMotion
}

const TRAILING_SWAP_REST = { filter: "blur(0px)", opacity: 1, transform: "translateY(0px)" } as const
const TRAILING_SWAP_VARIANTS = {
  enter: ({ direction, motionType }: PanelTabTrailingMotionContext) => ({
    filter: motionType === "crossfade" ? "blur(0px)" : "blur(2px)",
    opacity: 0,
    transform: motionType === "crossfade" ? "translateY(0px)" : `translateY(${direction * 4}px)`,
  }),
  rest: TRAILING_SWAP_REST,
  exit: ({ direction, motionType }: PanelTabTrailingMotionContext) => ({
    filter: motionType === "crossfade" ? "blur(0px)" : "blur(2px)",
    opacity: 0,
    transform: motionType === "crossfade" ? "translateY(0px)" : `translateY(${direction * -4}px)`,
  }),
} as const

function PanelTabTrailingSwap({
  children,
  transitionKey,
  direction,
  motionType,
  overlap,
}: {
  readonly children: ReactNode
  readonly transitionKey: Key
  readonly direction: PanelTabTrailingDirection
  readonly motionType: PanelTabTrailingMotion
  readonly overlap: boolean
}) {
  const shouldReduceMotion = useReducedMotion() ?? false
  const motionContext: PanelTabTrailingMotionContext = { direction, motionType }

  return (
    <span
      className={clsx("inline-grid shrink-0 empty:hidden", overlap && "font-mono")}
      data-panel-tab-trailing-slot
    >
      <AnimatePresence initial={false} mode={overlap ? "sync" : "wait"} custom={motionContext}>
        {children == null ? null : (
          <motion.span
            key={transitionKey}
            className="col-start-1 row-start-1 inline-block shrink-0"
            custom={motionContext}
            variants={TRAILING_SWAP_VARIANTS}
            initial={shouldReduceMotion ? false : "enter"}
            animate="rest"
            exit={shouldReduceMotion ? undefined : "exit"}
            transition={{ duration: shouldReduceMotion ? 0 : 0.12, ease: "easeInOut" }}
            data-panel-tab-trailing-swap
          >
            {children}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  )
}
