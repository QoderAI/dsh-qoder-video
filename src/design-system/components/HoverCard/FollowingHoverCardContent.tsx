import * as React from "react"
import * as HoverCardPrimitive from "@radix-ui/react-hover-card"
import { motion, useReducedMotion } from "framer-motion"
import type { HoverCardContentProps } from "./index"
import { useHoverCardPositionMotion } from "./useHoverCardPositionMotion"

/** 共享预览只对位置做跟随，尺寸随内容立即变化；保留 Radix 的定位、关闭、指针及焦点语义。 */
export const FollowingHoverCardContent = React.forwardRef<HTMLDivElement, HoverCardContentProps>(
  function FollowingHoverCardContent(
    { className, children, layoutMotion, animateOnOpen = true, forceDark: _forceDark, container, ...props },
    forwardedRef,
  ) {
    const [content, setContent] = React.useState<HTMLDivElement | null>(null)
    const reduceMotion = useReducedMotion()
    const follow = layoutMotion === "follow" && !reduceMotion
    const ref = React.useCallback((node: HTMLDivElement | null) => {
      setContent(node)
      if (typeof forwardedRef === "function") return forwardedRef(node)
      if (forwardedRef) forwardedRef.current = node
    }, [forwardedRef])
    useHoverCardPositionMotion(content, follow)

    return (
      <HoverCardPrimitive.Portal container={container}>
        <HoverCardPrimitive.Content {...props} asChild ref={ref}>
          <div className="z-50" data-hover-card-layout={follow ? "follow" : "instant"}>
            <motion.div
              className={className}
              data-hover-card-surface
              initial={animateOnOpen && !reduceMotion ? { opacity: 0, scale: 0.97, y: 4 } : false}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
            >
              <div>{children}</div>
            </motion.div>
          </div>
        </HoverCardPrimitive.Content>
      </HoverCardPrimitive.Portal>
    )
  },
)
