import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'

/** 浮层不受祖先裁剪，因此单独维护锚点可见性和滚动后的隐藏状态。 */
export function useTooltipVisibility(
  triggerRef: RefObject<HTMLElement | null>,
  open: boolean,
  controlled: boolean,
  dismiss: () => void,
) {
  const [scrollDismissed, setScrollDismissed] = useState(false)
  const [clipped, setClipped] = useState(false)
  const dismissRef = useRef(dismiss)
  useLayoutEffect(() => { dismissRef.current = dismiss })

  useEffect(() => {
    const onScroll = (event: Event) => {
      const trigger = triggerRef.current
      const target = event.target
      // 只处理锚点祖先；提示内容和相邻列表的滚动不能关闭当前提示。
      if (!trigger || !(target === trigger.ownerDocument || target === trigger.ownerDocument.defaultView ||
        (target instanceof Element && target.contains(trigger)))) return
      if (!controlled) {
        setScrollDismissed(true)
        dismissRef.current()
      }
    }
    // 即使尚在延迟显示阶段也监听，以免滚动后计时器再次打开提示。
    window.addEventListener('scroll', onScroll, true)
    return () => window.removeEventListener('scroll', onScroll, true)
  }, [controlled, triggerRef])

  useEffect(() => {
    const trigger = triggerRef.current
    if (!open || !trigger || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(([entry]) => {
      if (entry) setClipped(!entry.isIntersecting)
    })
    observer.observe(trigger)
    return () => observer.disconnect()
  }, [open, triggerRef])

  return {
    hidden: clipped || (!controlled && scrollDismissed),
    restore: () => setScrollDismissed(false),
  }
}
