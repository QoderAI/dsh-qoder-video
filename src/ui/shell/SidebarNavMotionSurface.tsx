import { forwardRef, type ReactNode } from "react"
import { motion, useReducedMotion, type Variants, type HTMLMotionProps } from "framer-motion"
import { DEFAULT_WORKBENCH_SECONDARY_MOTION, cn } from "@qoder-space/design-system"

const sidebarNavMotionTransition = {
  type: "tween" as const,
  duration: DEFAULT_WORKBENCH_SECONDARY_MOTION.durationMs / 1000,
  ease: [...DEFAULT_WORKBENCH_SECONDARY_MOTION.easing] as [number, number, number, number],
}

/** 侧栏导航与对象条目共享背景和选中态，领域操作由调用方提供。 */
const sidebarNavMotionVariants: Variants = {
  rest: {
    opacity: 0,
    scale: 0.96,
    transition: sidebarNavMotionTransition,
  },
  selected: {
    opacity: 1,
    scale: 1,
    transition: sidebarNavMotionTransition,
  },
  hover: {
    opacity: 1,
    scale: 1,
    transition: sidebarNavMotionTransition,
  },
}

const sidebarNavReducedMotionVariants: Variants = {
  rest: { opacity: 0, scale: 0.9, transition: { duration: 0 } },
  selected: { opacity: 1, scale: 1, transition: { duration: 0 } },
  hover: { opacity: 1, scale: 1, transition: { duration: 0 } },
}

/** 宽幅项目行使用较小缩放幅度，避免背景动效过于明显。 */
const subtleMotionVariants: Variants = {
  rest: { opacity: 0, scale: 0.985, transition: sidebarNavMotionTransition },
  selected: { opacity: 1, scale: 1, transition: sidebarNavMotionTransition },
  hover: { opacity: 1, scale: 1, transition: sidebarNavMotionTransition },
}

export const SidebarNavMotionSurface = forwardRef<
  HTMLDivElement,
  Omit<HTMLMotionProps<"div">, "children"> & {
    active: boolean
    children: ReactNode
    motionIntensity?: "default" | "subtle"
    shape?: "default" | "inherit"
    appearance?: "default" | "compact"
  }
>(function SidebarNavMotionSurface({ active, children, className, motionIntensity = "default", shape = "default", appearance = "default", ...props }, ref) {
  return (
    <motion.div
      {...props}
      ref={ref}
      className={cn("group/sidebar-nav-item relative", shape === "inherit" ? "rounded-[inherit] [corner-shape:inherit]" : appearance === "compact" ? "squircle-4" : "squircle-lg", className)}
      initial={false}
      animate={active ? "selected" : "rest"}
      whileHover="hover"
    >
      <SidebarNavMotionBackground active={active} motionIntensity={motionIntensity} appearance={appearance} />
      {children}
    </motion.div>
  )
})

function SidebarNavMotionBackground({
  active,
  motionIntensity,
  appearance,
}: {
  active: boolean
  motionIntensity: "default" | "subtle"
  appearance: "default" | "compact"
}) {
  const shouldReduceMotion = useReducedMotion()
  const activeBackground = appearance === "compact" ? "var(--color-fill)" : "var(--loop-sidebar-active-bg)"
  const backgroundColor = active ? activeBackground : "var(--loop-sidebar-hover-bg)"

  return (
    <motion.span
      className="pointer-events-none absolute inset-0 rounded-[inherit] [corner-shape:inherit]"
      style={{
        backgroundColor,
      }}
      variants={
        shouldReduceMotion
          ? sidebarNavReducedMotionVariants
          : motionIntensity === "subtle"
            ? subtleMotionVariants
            : sidebarNavMotionVariants
      }
      aria-hidden
    />
  )
}
