import { useLayoutEffect, useRef } from "react"
import { animate } from "framer-motion"

/** 将 Radix 的最终定位转为可打断的 FLIP 位移；不接管碰撞计算，不逐帧重新布局。 */
export function useHoverCardPositionMotion(content: HTMLDivElement | null, enabled: boolean) {
  const enabledRef = useRef(enabled)
  const resetRef = useRef<(() => void) | undefined>(undefined)

  useLayoutEffect(() => {
    enabledRef.current = enabled
    if (!enabled) resetRef.current?.()
  }, [enabled])

  useLayoutEffect(() => {
    const positioner = content?.parentElement
    if (!content || !positioner?.hasAttribute("data-radix-popper-content-wrapper")) return
    let previous: { x: number; y: number; side: string | undefined } | undefined
    let animation: ReturnType<typeof animate> | undefined
    const reset = () => {
      // cancel 不保留动画中途样式；stop 会在后续渲染帧回写偏移，影响键盘立即落位。
      animation?.cancel()
      animation = undefined
      content.style.transform = ""
    }
    resetRef.current = reset

    const update = () => {
      // Radix 首次测量阶段暂时放在屏幕外，此时不能播放跟随动效。
      if (positioner.style.transform.includes("-200%")) return
      const rect = positioner.getBoundingClientRect()
      const next = { x: rect.x, y: rect.y, side: content.dataset.side }
      if (previous && previous.x === next.x && previous.y === next.y && previous.side === next.side) return
      if (previous && previous.side === next.side && enabledRef.current) {
        // 从当前屏幕位置继续；快速反向时不回到上一目标的起点。
        const matrix = new DOMMatrixReadOnly(getComputedStyle(content).transform)
        const x = previous.x + matrix.m41 - next.x
        const y = previous.y + matrix.m42 - next.y
        reset()
        content.style.transform = `translate(${x}px, ${y}px)`
        animation = animate(content, { transform: [`translate(${x}px, ${y}px)`, "translate(0px, 0px)"] }, {
          duration: 0.14,
          ease: [0.2, 0.8, 0.2, 1],
        })
      } else {
        // 首次定位、键盘操作以及左右翻转直接落位，避免跨越菜单移动。
        reset()
      }
      previous = next
    }
    const onViewportChange = () => {
      reset()
      previous = undefined
    }
    const observer = new MutationObserver(update)
    observer.observe(positioner, { attributes: true, attributeFilter: ["style"] })
    observer.observe(content, { attributes: true, attributeFilter: ["data-side"] })
    window.addEventListener("resize", onViewportChange)
    window.addEventListener("scroll", onViewportChange, true)
    update()
    return () => {
      observer.disconnect()
      window.removeEventListener("resize", onViewportChange)
      window.removeEventListener("scroll", onViewportChange, true)
      reset()
      resetRef.current = undefined
    }
  }, [content])
}
