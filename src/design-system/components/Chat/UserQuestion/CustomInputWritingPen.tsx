/**
 * [INPUT]: 指针激活动效轮次与减少动态效果偏好
 * [OUTPUT]: UserQuestion 系列 custom 输入共用的铅笔书写微动效
 * [POS]: components/Chat/UserQuestion - custom 输入图标的共享动效原语
 */
import { QoderPencilLine } from "@ali/qoder-icon"
import { motion, useAnimationControls } from "framer-motion"
import { useEffect } from "react"

export function CustomInputWritingPen({
  animationCycle,
  shouldReduceMotion,
}: {
  animationCycle: number
  shouldReduceMotion: boolean
}) {
  const controls = useAnimationControls()

  useEffect(() => {
    if (animationCycle <= 0 || shouldReduceMotion) {
      controls.set({ x: 0, y: 0, rotate: 0 })
      return
    }

    void controls.start({
      x: [0, 0.85, 0.25, -0.6, 0],
      y: [0, -0.6, -0.15, 0.45, 0],
      rotate: [0, -2, -0.65, 1.25, 0],
      transition: {
        duration: 0.5,
        times: [0, 0.24, 0.48, 0.74, 1],
        ease: [0.2, 0.8, 0.2, 1],
      },
    })
  }, [animationCycle, controls, shouldReduceMotion])

  return (
    <motion.span
      data-slot="custom-input-writing-pen"
      data-animation-cycle={animationCycle}
      data-motion={shouldReduceMotion ? "disabled" : "enabled"}
      initial={false}
      animate={controls}
      className="inline-flex origin-[50%_80%] will-change-transform"
    >
      <QoderPencilLine className="size-3.5" aria-hidden />
    </motion.span>
  )
}
