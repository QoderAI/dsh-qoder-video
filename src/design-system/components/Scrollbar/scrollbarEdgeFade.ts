import { useCallback, useLayoutEffect, useRef, useState, type RefObject } from 'react'

export interface ScrollbarEdgeFadeState {
  readonly top: boolean
  readonly bottom: boolean
}

const hiddenEdgeFadeState: ScrollbarEdgeFadeState = { top: false, bottom: false }
const edgeTolerance = 1

export function resolveScrollbarEdgeFadeState({
  scrollTop,
  scrollHeight,
  clientHeight,
}: {
  readonly scrollTop: number
  readonly scrollHeight: number
  readonly clientHeight: number
}): ScrollbarEdgeFadeState {
  const maximumScrollTop = Math.max(scrollHeight - clientHeight, 0)
  if (maximumScrollTop <= edgeTolerance) return hiddenEdgeFadeState

  const resolvedScrollTop = Math.min(Math.max(scrollTop, 0), maximumScrollTop)
  return {
    top: resolvedScrollTop > edgeTolerance,
    bottom: maximumScrollTop - resolvedScrollTop > edgeTolerance,
  }
}

export function resolveScrollbarEdgeFadeMask(
  state: ScrollbarEdgeFadeState,
  size: string,
): string | undefined {
  if (state.top && state.bottom) {
    return `linear-gradient(to bottom, transparent, black ${size}, black calc(100% - ${size}), transparent)`
  }
  if (state.top) return `linear-gradient(to bottom, transparent, black ${size})`
  if (state.bottom) return `linear-gradient(to top, transparent, black ${size})`
  return undefined
}

export function useScrollbarEdgeFade(
  scrollRef: RefObject<HTMLDivElement | null>,
  enabled: boolean,
  scrollTarget?: HTMLElement | null,
): {
  readonly state: ScrollbarEdgeFadeState
  readonly update: () => void
} {
  const stateRef = useRef<ScrollbarEdgeFadeState>(hiddenEdgeFadeState)
  const [state, setState] = useState<ScrollbarEdgeFadeState>(hiddenEdgeFadeState)

  const update = useCallback(() => {
    if (!enabled) return
    const viewport = scrollTarget === undefined ? scrollRef.current : scrollTarget
    if (!viewport) return

    const next = resolveScrollbarEdgeFadeState(viewport)
    const current = stateRef.current
    if (current.top === next.top && current.bottom === next.bottom) return
    stateRef.current = next
    setState(next)
  }, [enabled, scrollRef, scrollTarget])

  useLayoutEffect(() => {
    if (!enabled) {
      stateRef.current = hiddenEdgeFadeState
      setState((current) =>
        current.top || current.bottom ? hiddenEdgeFadeState : current,
      )
      return
    }

    const viewport = scrollTarget === undefined ? scrollRef.current : scrollTarget
    if (!viewport) return
    update()
    if (scrollTarget) viewport.addEventListener('scroll', update, { passive: true })

    const resizeObserver =
      typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(update)
    const observeChildren = () => {
      resizeObserver?.disconnect()
      resizeObserver?.observe(viewport)
      for (const child of viewport.children) resizeObserver?.observe(child)
    }
    observeChildren()

    const mutationObserver =
      typeof MutationObserver === 'undefined'
        ? undefined
        : new MutationObserver(() => {
            observeChildren()
            update()
          })
    mutationObserver?.observe(viewport, { childList: true })

    return () => {
      if (scrollTarget) viewport.removeEventListener('scroll', update)
      resizeObserver?.disconnect()
      mutationObserver?.disconnect()
    }
  }, [enabled, scrollRef, scrollTarget, update])

  return { state, update }
}
