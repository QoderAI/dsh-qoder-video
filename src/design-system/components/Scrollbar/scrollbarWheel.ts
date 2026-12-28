function resolveWheelScale(viewport: HTMLElement, mode: number) {
  if (mode === WheelEvent.DOM_DELTA_PAGE) return { x: viewport.clientWidth, y: viewport.clientHeight }
  if (mode !== WheelEvent.DOM_DELTA_LINE) return { x: 1, y: 1 }
  const style = getComputedStyle(viewport)
  const lineHeight = Number.parseFloat(style.lineHeight) || Number.parseFloat(style.fontSize) * 1.2 || 16
  return { x: lineHeight, y: lineHeight }
}

function resolveScrollPosition(current: number, delta: number, maximum: number) {
  if ((delta > 0 && current < maximum) || (delta < 0 && current > 0)) {
    return Math.min(Math.max(current + delta, 0), maximum)
  }
  return current
}

/** 浮层热区不在滚动元素内，仅在本容器能消费位移时接管滚轮，边界继续交给浏览器链式滚动。 */
export function bindOverlayThumbWheel(thumb: HTMLElement, viewport: HTMLElement) {
  const handleWheel = (event: WheelEvent) => {
    if (event.ctrlKey || event.defaultPrevented || !event.cancelable) return
    const scale = resolveWheelScale(viewport, event.deltaMode)
    const shiftToHorizontal = event.shiftKey && event.deltaX === 0
    const deltaX = (shiftToHorizontal ? event.deltaY : event.deltaX) * scale.x
    const deltaY = (shiftToHorizontal ? 0 : event.deltaY) * scale.y
    const beforeX = viewport.scrollLeft
    const beforeY = viewport.scrollTop
    const nextX = resolveScrollPosition(beforeX, deltaX, Math.max(viewport.scrollWidth - viewport.clientWidth, 0))
    const nextY = resolveScrollPosition(beforeY, deltaY, Math.max(viewport.scrollHeight - viewport.clientHeight, 0))
    if (nextX !== beforeX) viewport.scrollLeft = nextX
    if (nextY !== beforeY) viewport.scrollTop = nextY
    if (viewport.scrollLeft !== beforeX || viewport.scrollTop !== beforeY) event.preventDefault()
  }
  thumb.addEventListener('wheel', handleWheel, { passive: false })
  return () => thumb.removeEventListener('wheel', handleWheel)
}
