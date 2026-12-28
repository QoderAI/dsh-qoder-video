import { useCallback, useEffect, useId, useRef, useState } from 'react'

export interface ScrollbarViewportOptions {
  /**
   * 滚动条可见性
   * @default 'auto'
   */
  scrollbarVisibility?: 'auto' | 'scrolling' | 'always' | 'hidden'
  /**
   * 滚动条宽度
   * @default 6
   */
  scrollbarWidth?: number
  /**
   * 滚动条滑块颜色
   * @default 'var(--color-fill)'
   */
  scrollbarThumbColor?: string
}

export function useScrollbarViewport({
  scrollbarVisibility = 'auto',
  scrollbarWidth = 6,
  scrollbarThumbColor = 'var(--color-fill)',
}: ScrollbarViewportOptions = {}) {
  const scrollId = useId().replace(/:/g, '')
  const scrollClassName = `Scrollbar-${scrollId}`
  const [isScrolling, setIsScrolling] = useState(false)
  const scrollEndTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (scrollEndTimerRef.current) clearTimeout(scrollEndTimerRef.current)
    }
  }, [])

  const handleScroll = useCallback(() => {
    if (scrollbarVisibility !== 'scrolling') return
    setIsScrolling(true)
    if (scrollEndTimerRef.current) clearTimeout(scrollEndTimerRef.current)
    scrollEndTimerRef.current = setTimeout(() => {
      setIsScrolling(false)
      scrollEndTimerRef.current = null
    }, 700)
  }, [scrollbarVisibility])

  const thumbColor = scrollbarVisibility === 'always' || (scrollbarVisibility === 'scrolling' && isScrolling)
    ? scrollbarThumbColor
    : 'transparent'
  const hoverStyles = scrollbarVisibility === 'auto'
    ? `
      .${scrollClassName}:hover::-webkit-scrollbar-thumb {
        background-color: ${scrollbarThumbColor};
      }
    `
    : ''
  const scrollbarStyles = scrollbarVisibility === 'hidden'
    ? `
      .${scrollClassName}::-webkit-scrollbar {
        display: none;
      }
      .${scrollClassName} {
        scrollbar-width: none;
      }
    `
    : `
      .${scrollClassName}::-webkit-scrollbar {
        width: ${scrollbarWidth}px !important;
        height: ${scrollbarWidth}px !important;
      }
      .${scrollClassName}::-webkit-scrollbar-track {
        background: transparent;
      }
      .${scrollClassName}::-webkit-scrollbar-thumb {
        background-color: ${thumbColor};
        border-radius: ${Math.max(scrollbarWidth / 2, 2)}px;
        min-height: 30px;
        transition: background-color 160ms ease;
      }
      ${hoverStyles}
      .${scrollClassName}::-webkit-scrollbar-corner {
        background: transparent;
      }
    `

  return {
    scrollbarClassName: scrollClassName,
    scrollbarStyles,
    onScroll: handleScroll,
  }
}
