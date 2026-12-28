import { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react'
import type { PointerEvent, UIEventHandler } from 'react'
import { clsx } from 'clsx'
import type { ScrollbarProps } from './index'
import { overlayAxisMetrics, type OverlayAxisMetrics } from './overlayScrollbarGeometry'
import { resolveScrollbarEdgeFadeMask, useScrollbarEdgeFade } from './scrollbarEdgeFade'
import { useScrollbarViewport } from './useScrollbarViewport'

type Axis = 'x' | 'y'
const emptyAxis: OverlayAxisMetrics = { offset: 0, length: 0, travel: 0, scrollRange: 0 }

/** 仅显式双轴预览启用；监听与层叠样式不进入既有单轴路径。 */
export const BidirectionalScrollbar = forwardRef<HTMLDivElement, ScrollbarProps>(
  function BidirectionalScrollbar({
    children, className, style, maxHeight, fitContainer = false,
    edgeFade = false, edgeFadeSize = 'min(12%, 40px)',
    scrollbarVisibility = 'auto', scrollbarWidth = 6, scrollbarThumbColor = 'var(--color-fill)',
    overlay: _overlay, overlayAxis: _overlayAxis, overlayScrollTargets, overlayTrackInset = 0,
    overlayThumbDraggable = false, overlayThumbSizing = 'proportional',
    onScroll, onPointerMove, onOverlayOverflowChange, ...props
  }, ref) {
    const viewportRef = useRef<HTMLDivElement>(null)
    useImperativeHandle(ref, () => viewportRef.current as HTMLDivElement)
    const { scrollbarClassName, scrollbarStyles } = useScrollbarViewport({ scrollbarVisibility: 'hidden' })
    const { state: fade, update: updateFade } = useScrollbarEdgeFade(viewportRef, edgeFade, overlayScrollTargets?.vertical)
    const [metrics, setMetrics] = useState({ x: emptyAxis, y: emptyAxis })
    const [hovering, setHovering] = useState(false)
    const [scrolling, setScrolling] = useState(false)
    const [dragging, setDragging] = useState<Axis | null>(null)
    const overflowRef = useRef({ horizontal: false, vertical: false })
    const overflowCallback = useRef(onOverlayOverflowChange)
    overflowCallback.current = onOverlayOverflowChange
    const frameRef = useRef<number | null>(null)
    const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
    const dragRef = useRef<{
      axis: Axis; pointerId: number; position: number; scroll: number
      target: HTMLDivElement; ratio: number
    } | null>(null)
    const inset = Math.max(0, overlayTrackInset)
    const hitWidth = overlayThumbDraggable ? Math.max(16, scrollbarWidth) : scrollbarWidth
    const hitHeight = overlayThumbDraggable ? Math.max(8, scrollbarWidth) : scrollbarWidth
    const horizontalTarget = overlayScrollTargets?.horizontal
    const verticalTarget = overlayScrollTargets?.vertical
    const external = overlayScrollTargets !== undefined
    const getTarget = useCallback((axis: Axis) => external
      ? (axis === 'x' ? horizontalTarget : verticalTarget) ?? null
      : viewportRef.current, [external, horizontalTarget, verticalTarget])

    const measure = useCallback(() => {
      const viewport = viewportRef.current
      if (!viewport) return
      const x = getTarget('x')
      const y = getTarget('y')
      const horizontalOverflow = Boolean(x && x.scrollWidth > x.clientWidth + 1)
      const verticalOverflow = Boolean(y && y.scrollHeight > y.clientHeight + 1)
      if (overflowRef.current.horizontal !== horizontalOverflow || overflowRef.current.vertical !== verticalOverflow) {
        overflowRef.current = { horizontal: horizontalOverflow, vertical: verticalOverflow }
        overflowCallback.current?.(overflowRef.current)
      }
      const next = {
        x: x ? overlayAxisMetrics(x.clientWidth, x.scrollWidth, x.scrollLeft, inset,
          verticalOverflow ? hitWidth : 0, overlayThumbSizing === 'compact', viewport.clientWidth) : emptyAxis,
        y: y ? overlayAxisMetrics(y.clientHeight, y.scrollHeight, y.scrollTop, inset,
          horizontalOverflow ? hitHeight : 0, overlayThumbSizing === 'compact', viewport.clientHeight) : emptyAxis,
      }
      setMetrics(current => (['x', 'y'] as const).every(axis =>
        (Object.keys(next[axis]) as (keyof OverlayAxisMetrics)[]).every(key => current[axis][key] === next[axis][key]),
      ) ? current : next)
    }, [getTarget, hitWidth, hitHeight, inset, overlayThumbSizing])

    const scheduleMeasure = useCallback(() => {
      if (frameRef.current !== null) return
      frameRef.current = requestAnimationFrame(() => {
        frameRef.current = null
        measure()
      })
    }, [measure])

    const noteScroll = useCallback(() => {
      scheduleMeasure()
      if (scrollbarVisibility !== 'scrolling') return
      setScrolling(true)
      if (timerRef.current) clearTimeout(timerRef.current)
      timerRef.current = setTimeout(() => setScrolling(false), 700)
    }, [scheduleMeasure, scrollbarVisibility])

    useLayoutEffect(() => {
      const viewport = viewportRef.current
      if (!viewport) return
      const observer = new ResizeObserver(scheduleMeasure)
      const targets = Array.from(new Set([viewport, getTarget('x'), getTarget('y')].filter((node): node is HTMLElement => node !== null)))
      const observe = () => {
        observer.disconnect()
        for (const target of targets) {
          observer.observe(target)
          if (target.firstElementChild) observer.observe(target.firstElementChild)
        }
        scheduleMeasure()
      }
      // 内容替换后重新绑定直接子层；虚拟行或文本变化只合并一次几何读取，不扫描整棵树。
      const mutationObserver = new MutationObserver(records => {
        if (records.some(record => targets.includes(record.target as HTMLElement))) observe()
        else scheduleMeasure()
      })
      for (const target of targets) {
        if (!external || target !== viewport) mutationObserver.observe(target, { childList: true, characterData: true, subtree: true })
        target.addEventListener('scroll', noteScroll, { passive: true })
      }
      observe()
      return () => {
        observer.disconnect()
        mutationObserver.disconnect()
        for (const target of targets) target.removeEventListener('scroll', noteScroll)
        const drag = dragRef.current
        dragRef.current = null
        if (drag?.target.hasPointerCapture?.(drag.pointerId)) drag.target.releasePointerCapture(drag.pointerId)
        setDragging(null)
        if (frameRef.current !== null) cancelAnimationFrame(frameRef.current)
        frameRef.current = null
      }
    }, [external, getTarget, measure, noteScroll, scheduleMeasure])

    useEffect(() => () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }, [])

    const handleScroll: UIEventHandler<HTMLDivElement> = event => {
      if (edgeFade) updateFade()
      onScroll?.(event)
    }

    const startDrag = (axis: Axis, event: PointerEvent<HTMLDivElement>) => {
      const viewport = getTarget(axis)
      const metric = metrics[axis]
      if (!viewport || !overlayThumbDraggable || event.button !== 0 || metric.travel <= 0) return
      event.preventDefault()
      event.stopPropagation()
      dragRef.current = {
        axis, pointerId: event.pointerId, target: event.currentTarget,
        position: axis === 'x' ? event.clientX : event.clientY,
        scroll: axis === 'x' ? viewport.scrollLeft : viewport.scrollTop,
        ratio: metric.scrollRange / metric.travel,
      }
      setDragging(axis)
      event.currentTarget.setPointerCapture?.(event.pointerId)
    }
    const moveDrag = (event: PointerEvent<HTMLDivElement>) => {
      const drag = dragRef.current
      const viewport = drag ? getTarget(drag.axis) : null
      if (!drag || !viewport || drag.pointerId !== event.pointerId) return
      const horizontal = drag.axis === 'x'
      const range = horizontal ? viewport.scrollWidth - viewport.clientWidth : viewport.scrollHeight - viewport.clientHeight
      const position = horizontal ? event.clientX : event.clientY
      viewport[horizontal ? 'scrollLeft' : 'scrollTop'] = Math.max(0, Math.min(range,
        drag.scroll + (position - drag.position) * drag.ratio))
      scheduleMeasure()
    }
    const finishDrag = (event: PointerEvent<HTMLDivElement>) => {
      const drag = dragRef.current
      if (!drag || drag.pointerId !== event.pointerId) return
      dragRef.current = null
      setDragging(null)
      if (event.currentTarget.hasPointerCapture?.(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
    }
    const visible = scrollbarVisibility !== 'hidden' && (dragging !== null ||
      scrollbarVisibility === 'always' ||
      (scrollbarVisibility === 'auto' && hovering) ||
      (scrollbarVisibility === 'scrolling' && scrolling))
    const fadeSize = typeof edgeFadeSize === 'number' ? `${Math.max(0, edgeFadeSize)}px` : edgeFadeSize
    const mask = edgeFade ? resolveScrollbarEdgeFadeMask(fade, fadeSize) : undefined

    return (
      <>
        <style>{scrollbarStyles}</style>
        <div className={clsx('relative isolate min-w-0', fitContainer && 'flex min-h-0 flex-auto flex-col')}
          data-overlay-track-inset={inset || undefined}
          style={{ maxHeight, height: style?.height }}
          onMouseEnter={() => setHovering(true)} onMouseLeave={() => setHovering(false)}>
          <div {...props} ref={viewportRef}
            className={clsx(!external && scrollbarClassName, !external && 'overflow-auto', fitContainer && 'min-h-0 flex-auto', className)}
            style={{ ...style, maxHeight, WebkitMaskImage: mask, maskImage: mask }}
            onScroll={handleScroll} onPointerMove={onPointerMove}
            data-scrollbar-edge-fade={edgeFade ? 'vertical' : undefined}
            data-scrollbar-edge-fade-top={edgeFade && fade.top ? 'true' : undefined}
            data-scrollbar-edge-fade-bottom={edgeFade && fade.bottom ? 'true' : undefined}>
            {children}
          </div>
          {(['x', 'y'] as const).map(axis => {
            const metric = metrics[axis]
            if (!metric.length) return null
            const horizontal = axis === 'x'
            return <div key={axis} aria-hidden data-overlay-scrollbar-thumb data-overlay-scrollbar-axis={axis}
              data-overlay-thumb-draggable={overlayThumbDraggable ? 'true' : 'false'}
              className="absolute z-10 transition-opacity duration-200 motion-reduce:transition-none"
              style={{
                ...(horizontal ? { left: metric.offset, bottom: 0, width: metric.length, height: hitHeight }
                  : { top: metric.offset, right: 0, height: metric.length, width: hitWidth }),
                opacity: visible ? 1 : 0,
                pointerEvents: visible && overlayThumbDraggable ? 'auto' : 'none',
                cursor: overlayThumbDraggable ? (dragging === axis ? 'grabbing' : 'grab') : undefined,
                touchAction: overlayThumbDraggable ? 'none' : undefined,
              }}
              onPointerDown={event => startDrag(axis, event)} onPointerMove={moveDrag}
              onPointerUp={finishDrag} onPointerCancel={finishDrag} onLostPointerCapture={finishDrag}>
              <div data-overlay-scrollbar-visual className="pointer-events-none absolute bottom-0 right-0" style={{
                width: horizontal ? '100%' : scrollbarWidth, height: horizontal ? scrollbarWidth : '100%',
                borderRadius: Math.max(scrollbarWidth / 2, 2),
                backgroundColor: scrollbarThumbColor,
              }} />
            </div>
          })}
        </div>
      </>
    )
  },
)
