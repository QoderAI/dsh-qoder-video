/**
 * [INPUT]: (ScrollbarProps) - 子元素、类名、样式、最大高度、父级高度约束、可见性、边界渐隐、浮层滑块交互与双轴目标配置
 * [OUTPUT]: (JSX.Element) - 支持父级收缩、边界渐隐、4px 柔化浮层、抓取铺色、比例或紧凑滑块，以及独立拖拽热区
 * [POS]: components/Scrollbar - 统一的滚动条组件
 *
 * [PROTOCOL]:
 * 1. 文件逻辑变更时必须同步更新此 Header
 * 2. 更新后必须上浮检查 src/index.ts 导出
 * 3. Token 使用检查：普通滑块使用 --color-fill，代码预览通过 scrollbarThumbColor 使用 --color-scrollbar-thumb
 * 4. 类型导出检查：ScrollbarProps 是否完整导出
 */
import { forwardRef, useCallback, useEffect, useId, useImperativeHandle, useRef, useState } from 'react'
import type { CSSProperties, PointerEventHandler, UIEventHandler } from 'react'
import type { ScrollbarProps } from './scrollbarTypes'
import { clsx } from 'clsx'
import { BidirectionalScrollbar } from './BidirectionalScrollbar'
import { resolveOverlayThumbLength as resolveOverlayThumbHeight } from './overlayScrollbarGeometry'
import { resolveScrollbarEdgeFadeMask, useScrollbarEdgeFade } from './scrollbarEdgeFade'
import { resolveNativeScrollbarStyles, resolveSoftThumbMaskStyle } from './scrollbarPresentation'
import { bindOverlayThumbWheel } from './scrollbarWheel'
import './styles.css'

export type { ScrollbarProps } from './scrollbarTypes'

const VerticalScrollbar = forwardRef<HTMLDivElement, ScrollbarProps>(
  function Scrollbar(
    {
      children,
      className,
      style,
      maxHeight,
      fitContainer = false,
      edgeFade = false,
      edgeFadeSize = 'min(12%, 40px)',
      scrollbarVisibility = 'auto',
      scrollbarWidth: configuredScrollbarWidth,
      scrollbarThumbColor = 'var(--color-fill)',
      onOverlayOverflowChange: _onOverlayOverflowChange,
      overlayAxis: _overlayAxis,
      overlayScrollTargets: _overlayScrollTargets,
      overlay = false,
      overlayVariant = 'default',
      overlayTrackInset = 0,
      overlayThumbDraggable = false,
      overlayThumbSizing = 'proportional',
      onScroll,
      onPointerMove,
      ...props
    },
    ref
  ) {
    const scrollId = useId().replace(/:/g, '')
    const scrollClassName = `Scrollbar-${scrollId}`
    const [isScrolling, setIsScrolling] = useState(false)
    const [isHovering, setIsHovering] = useState(false)
    const [isHoveringThumb, setIsHoveringThumb] = useState(false)
    const [isHoveringEdge, setIsHoveringEdge] = useState(false)
    const [isDraggingThumb, setIsDraggingThumb] = useState(false)
    const edgeHoverRef = useRef(false)
    const edgeBoundsRef = useRef<DOMRect | null>(null)
    const scrollEndTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
    const scrollRef = useRef<HTMLDivElement | null>(null)
    const thumbRef = useRef<HTMLDivElement | null>(null)
    const { state: edgeFadeState, update: updateEdgeFade } = useScrollbarEdgeFade(scrollRef, edgeFade)
    const thumbDragRef = useRef<{
      pointerId: number
      startClientY: number
      startScrollTop: number
      scrollPerPixel: number
      target: HTMLDivElement
    } | null>(null)
    useImperativeHandle(ref, () => scrollRef.current as HTMLDivElement)

    const resolvedOverlayTrackInset = Math.max(overlayTrackInset, 0)
    const softOverlay = overlay && overlayVariant === 'soft'
    const scrollbarWidth = configuredScrollbarWidth ?? (softOverlay ? 4 : 6)
    const overlayThumbHitWidth = overlayThumbDraggable ? Math.max(16, scrollbarWidth) : scrollbarWidth
    const [thumb, setThumb] = useState({ top: 0, height: 0, visible: false })

    const updateEdgeHover = useCallback((hovering: boolean) => {
      if (edgeHoverRef.current === hovering) return
      edgeHoverRef.current = hovering
      setIsHoveringEdge(hovering)
    }, [])

    const handleOverlayPointerMove: PointerEventHandler<HTMLDivElement> = (event) => {
      if (!softOverlay || scrollbarVisibility === 'hidden' || !thumb.visible) return
      // 边界仅在进入或尺寸改变后读取；指针移动只比较缓存坐标。
      const bounds = edgeBoundsRef.current ?? event.currentTarget.getBoundingClientRect()
      edgeBoundsRef.current = bounds
      updateEdgeHover(event.clientX >= bounds.right - overlayThumbHitWidth && event.clientX <= bounds.right
        && event.clientY >= bounds.top && event.clientY <= bounds.bottom)
    }

    const computeThumb = useCallback(() => {
      const el = scrollRef.current
      if (!el) return
      const { scrollTop, scrollHeight, clientHeight } = el
      const trackHeight = Math.max(clientHeight - resolvedOverlayTrackInset * 2, 0)
      if (scrollHeight <= clientHeight + 1 || trackHeight === 0) {
        setThumb((previous) => previous.visible ? { top: 0, height: 0, visible: false } : previous)
        return
      }
      const height = resolveOverlayThumbHeight(trackHeight, clientHeight, scrollHeight, overlayThumbSizing)
      const maxTop = trackHeight - height
      const top = resolvedOverlayTrackInset + (scrollTop / (scrollHeight - clientHeight)) * maxTop
      setThumb((previous) => previous.top === top && previous.height === height && previous.visible
        ? previous : { top, height, visible: true })
    }, [resolvedOverlayTrackInset, overlayThumbSizing])

    useEffect(() => {
      return () => {
        if (scrollEndTimerRef.current) clearTimeout(scrollEndTimerRef.current)
        const drag = thumbDragRef.current
        thumbDragRef.current = null
        if (drag?.target.hasPointerCapture?.(drag.pointerId)) drag.target.releasePointerCapture(drag.pointerId)
      }
    }, [])

    useEffect(() => {
      if (!overlay) return
      const el = scrollRef.current
      if (!el) return
      computeThumb()
      const observer = new ResizeObserver(() => {
        edgeBoundsRef.current = null
        computeThumb()
      })
      observer.observe(el)
      const child = el.firstElementChild
      if (child) observer.observe(child)
      return () => observer.disconnect()
    }, [overlay, computeThumb])

    useEffect(() => {
      if (overlay && overlayThumbDraggable && scrollbarVisibility !== 'hidden' && thumb.visible) return
      const drag = thumbDragRef.current
      if (!drag) return
      thumbDragRef.current = null
      if (drag.target.hasPointerCapture?.(drag.pointerId)) drag.target.releasePointerCapture(drag.pointerId)
      setIsDraggingThumb(false)
      setIsHoveringThumb(false)
      updateEdgeHover(false)
      if (scrollEndTimerRef.current) clearTimeout(scrollEndTimerRef.current)
      scrollEndTimerRef.current = null
      setIsScrolling(false)
    }, [overlay, overlayThumbDraggable, scrollbarVisibility, thumb.visible, updateEdgeHover])

    useEffect(() => {
      if (!overlay || !overlayThumbDraggable || scrollbarVisibility === 'hidden') return
      const target = thumbRef.current
      const viewport = scrollRef.current
      if (target && viewport) return bindOverlayThumbWheel(target, viewport)
    }, [overlay, overlayThumbDraggable, scrollbarVisibility, thumb.visible])

    const scheduleScrollEnd = () => {
      if (scrollbarVisibility !== 'scrolling') return
      setIsScrolling(true)
      if (scrollEndTimerRef.current) clearTimeout(scrollEndTimerRef.current)
      scrollEndTimerRef.current = setTimeout(() => {
        setIsScrolling(false)
        scrollEndTimerRef.current = null
      }, softOverlay ? 500 : 700)
    }

    const handleScroll: UIEventHandler<HTMLDivElement> = (event) => {
      if (edgeFade) updateEdgeFade()
      if (overlay) computeThumb()
      onScroll?.(event)
      scheduleScrollEnd()
    }

    const handleOverlayThumbPointerDown: PointerEventHandler<HTMLDivElement> = (event) => {
      if (!overlayThumbDraggable || event.button !== 0 || scrollbarVisibility === 'hidden') return
      const viewport = scrollRef.current
      if (!viewport) return
      const scrollRange = viewport.scrollHeight - viewport.clientHeight
      const trackHeight = Math.max(viewport.clientHeight - resolvedOverlayTrackInset * 2, 0)
      const thumbHeight = resolveOverlayThumbHeight(trackHeight, viewport.clientHeight, viewport.scrollHeight, overlayThumbSizing)
      const thumbTravel = trackHeight - thumbHeight
      if (scrollRange <= 0 || thumbTravel <= 0) return

      event.preventDefault()
      event.stopPropagation()
      if (scrollEndTimerRef.current) clearTimeout(scrollEndTimerRef.current)
      scrollEndTimerRef.current = null
      if (softOverlay) setIsScrolling(false)
      thumbDragRef.current = {
        pointerId: event.pointerId,
        startClientY: event.clientY,
        startScrollTop: viewport.scrollTop,
        scrollPerPixel: scrollRange / thumbTravel,
        target: event.currentTarget,
      }
      setIsDraggingThumb(true)
      event.currentTarget.setPointerCapture?.(event.pointerId)
    }

    const handleOverlayThumbPointerMove: PointerEventHandler<HTMLDivElement> = (event) => {
      const drag = thumbDragRef.current
      const viewport = scrollRef.current
      if (!drag || drag.pointerId !== event.pointerId || !viewport) return
      const scrollRange = viewport.scrollHeight - viewport.clientHeight
      viewport.scrollTop = Math.min(
        Math.max(drag.startScrollTop + (event.clientY - drag.startClientY) * drag.scrollPerPixel, 0),
        scrollRange,
      )
      computeThumb()
    }

    const finishOverlayThumbDrag: PointerEventHandler<HTMLDivElement> = (event) => {
      const drag = thumbDragRef.current
      if (!drag || drag.pointerId !== event.pointerId) return
      thumbDragRef.current = null
      setIsDraggingThumb(false)
      if (softOverlay) {
        const bounds = edgeBoundsRef.current
        updateEdgeHover(Boolean(bounds && event.type === 'pointerup'
          && event.clientX >= bounds.right - overlayThumbHitWidth && event.clientX <= bounds.right
          && event.clientY >= bounds.top && event.clientY <= bounds.bottom))
        setIsHoveringThumb(false)
        scheduleScrollEnd()
      }
      if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId)
      }
    }

    const nativeStyles = resolveNativeScrollbarStyles({ scrollClassName, overlay, scrollbarVisibility, isScrolling, scrollbarThumbColor, scrollbarWidth })

    const resolvedEdgeFadeSize =
      typeof edgeFadeSize === 'number' ? `${Math.max(edgeFadeSize, 0)}px` : edgeFadeSize
    const edgeFadeMask = edgeFade
      ? resolveScrollbarEdgeFadeMask(edgeFadeState, resolvedEdgeFadeSize)
      : undefined
    const computedStyle: CSSProperties = {
      ...style,
      maxHeight: maxHeight,
      ...(edgeFade
        ? {
            WebkitMaskImage: edgeFadeMask,
            maskImage: edgeFadeMask,
            WebkitMaskSize: edgeFadeMask ? '100% 100%' : undefined,
            maskSize: edgeFadeMask ? '100% 100%' : undefined,
            WebkitMaskRepeat: edgeFadeMask ? 'no-repeat' : undefined,
            maskRepeat: edgeFadeMask ? 'no-repeat' : undefined,
          }
        : {}),
    }

    if (overlay) {
      const overlayThumbVisible = thumb.visible && scrollbarVisibility !== 'hidden' && (
        scrollbarVisibility === 'always'
        || (scrollbarVisibility === 'scrolling' && isScrolling)
        || (scrollbarVisibility === 'auto' && isHovering)
        || (overlayThumbDraggable && isHoveringThumb)
        || (softOverlay && isHoveringEdge)
        || isDraggingThumb
      )
      return (
        <>
          <style>{nativeStyles}</style>
          <div
            className={clsx('relative', fitContainer && 'flex min-h-0 flex-auto flex-col')}
            data-overlay-track-inset={resolvedOverlayTrackInset || undefined}
            data-overlay-variant={overlayVariant}
            style={{ maxHeight, height: style?.height }}
            onMouseEnter={() => setIsHovering(true)}
            onMouseLeave={() => setIsHovering(false)}
            onPointerMove={handleOverlayPointerMove}
            onPointerLeave={() => {
              edgeBoundsRef.current = null
              updateEdgeHover(false)
            }}
          >
            <div
              ref={scrollRef}
              className={clsx(scrollClassName, 'overflow-y-auto', fitContainer && 'min-h-0 flex-auto', className)}
              style={computedStyle}
              onScroll={handleScroll}
              onPointerMove={onPointerMove}
              {...props}
              data-scrollbar-edge-fade={edgeFade ? 'vertical' : undefined}
              data-scrollbar-edge-fade-top={edgeFade && edgeFadeState.top ? 'true' : undefined}
              data-scrollbar-edge-fade-bottom={edgeFade && edgeFadeState.bottom ? 'true' : undefined}
            >
              {children}
            </div>
            {thumb.visible && (
              <div
                ref={thumbRef}
                aria-hidden
                data-overlay-scrollbar-thumb
                data-overlay-thumb-draggable={overlayThumbDraggable ? 'true' : 'false'}
                data-state={overlayThumbVisible ? 'visible' : 'hidden'}
                className="absolute transition-opacity duration-200 motion-reduce:transition-none"
                style={{
                  top: thumb.top,
                  right: 0,
                  height: thumb.height,
                  width: overlayThumbHitWidth,
                  opacity: overlayThumbVisible ? 1 : 0,
                  pointerEvents: overlayThumbDraggable && scrollbarVisibility !== 'hidden' ? 'auto' : 'none',
                  cursor: overlayThumbDraggable ? (isDraggingThumb ? 'grabbing' : 'grab') : undefined,
                  touchAction: overlayThumbDraggable ? 'none' : undefined,
                }}
                onPointerEnter={() => setIsHoveringThumb(true)}
                onPointerLeave={() => {
                  if (!isDraggingThumb || softOverlay) setIsHoveringThumb(false)
                }}
                onPointerDown={handleOverlayThumbPointerDown}
                onPointerMove={handleOverlayThumbPointerMove}
                onPointerUp={finishOverlayThumbDrag}
                onPointerCancel={finishOverlayThumbDrag}
                onLostPointerCapture={finishOverlayThumbDrag}
              >
                {/* 热区与绘制分离，避免扩大命中范围时抵消滑块左侧圆角。 */}
                <div
                  data-overlay-scrollbar-visual
                  className={clsx('pointer-events-none absolute right-0 top-0 h-full', softOverlay && 'qoder-scrollbar-soft-visual')}
                  style={{
                    width: scrollbarWidth,
                    borderRadius: Math.max(scrollbarWidth / 2, 2),
                    backgroundColor: scrollbarThumbColor,
                    opacity: softOverlay ? (isDraggingThumb ? .32 : isHoveringEdge || isHoveringThumb ? .24 : .18) : undefined,
                    ...(softOverlay ? resolveSoftThumbMaskStyle(thumb.height, isDraggingThumb) : {}),
                  }}
                />
              </div>
            )}
          </div>
        </>
      )
    }

    return (
      <>
        <style>{nativeStyles}</style>
        <div
          ref={scrollRef}
          className={clsx(scrollClassName, 'overflow-y-auto', fitContainer && 'min-h-0 flex-auto', className)}
          style={computedStyle}
          onScroll={handleScroll}
          onPointerMove={onPointerMove}
          {...props}
          data-scrollbar-edge-fade={edgeFade ? 'vertical' : undefined}
          data-scrollbar-edge-fade-top={edgeFade && edgeFadeState.top ? 'true' : undefined}
          data-scrollbar-edge-fade-bottom={edgeFade && edgeFadeState.bottom ? 'true' : undefined}
        >
          {children}
        </div>
      </>
    )
  }
)

/** 双轴扩展独立分支，未启用的既有消费者保持原来的几何与生命周期。 */
export const Scrollbar = forwardRef<HTMLDivElement, ScrollbarProps>(function Scrollbar(props, ref) {
  return props.overlay && props.overlayAxis === 'both'
    ? <BidirectionalScrollbar {...props} ref={ref} />
    : <VerticalScrollbar {...props} ref={ref} />
})

Scrollbar.displayName = 'Scrollbar'
