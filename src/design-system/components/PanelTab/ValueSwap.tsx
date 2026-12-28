import type { Key, ReactNode } from "react"
import { clsx } from "clsx"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"

type ValueDirection = -1 | 1
type ValueMotion = "crossfade" | "roll"
type ValueMotionContext = {
  readonly direction: ValueDirection
  readonly motionType: ValueMotion
}

const TRAILING_SWAP_REST = { filter: "blur(0px)", opacity: 1, transform: "translateY(0px)" } as const
const TRAILING_SWAP_VARIANTS = {
  enter: ({ direction, motionType }: ValueMotionContext) => ({
    filter: motionType === "crossfade" ? "blur(0px)" : "blur(2px)",
    opacity: 0,
    transform: motionType === "crossfade" ? "translateY(0px)" : `translateY(${direction * 4}px)`,
  }),
  rest: TRAILING_SWAP_REST,
  exit: ({ direction, motionType }: ValueMotionContext) => ({
    filter: motionType === "crossfade" ? "blur(0px)" : "blur(2px)",
    opacity: 0,
    transform: motionType === "crossfade" ? "translateY(0px)" : `translateY(${direction * -4}px)`,
  }),
} as const

export function ValueSwap({
  children,
  transitionKey,
  direction,
  motionType,
  overlap,
  className,
}: {
  readonly children: ReactNode
  readonly transitionKey: Key
  readonly direction: ValueDirection
  readonly motionType: ValueMotion
  readonly overlap: boolean
  readonly className?: string
}) {
  const shouldReduceMotion = useReducedMotion() ?? false
  const motionContext: ValueMotionContext = { direction, motionType }

  return (
    <span
      className={clsx("inline-grid shrink-0 empty:hidden", className)}
      data-value-swap-slot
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
            data-value-swap-item
          >
            {children}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  )
}
