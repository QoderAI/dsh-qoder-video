import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react"

export const HEADER_EDGE_FADE_SIZE = 20
export const EDGE_TOLERANCE = 1

export interface HeaderEdgeFadeState {
  readonly left: boolean
  readonly right: boolean
}

const hiddenHeaderEdgeFadeState: HeaderEdgeFadeState = { left: false, right: false }

/**
 * 根据横向滚动容器当前位置与溢出范围，计算左右两侧是否需要渐隐提示。
 * Why: 无溢出或已贴边时不显示伪渐隐，避免遮挡首尾分类文字。
 */
export function resolveHeaderEdgeFadeState({
  scrollLeft,
  scrollWidth,
  clientWidth,
  rtl = false,
}: {
  readonly scrollLeft: number
  readonly scrollWidth: number
  readonly clientWidth: number
  readonly rtl?: boolean
}): HeaderEdgeFadeState {
  const maxScroll = Math.max(scrollWidth - clientWidth, 0)
  if (maxScroll <= EDGE_TOLERANCE) return hiddenHeaderEdgeFadeState

  if (rtl) {
    const offsetFromRight = Math.min(Math.abs(scrollLeft), maxScroll)
    return {
      left: maxScroll - offsetFromRight > EDGE_TOLERANCE,
      right: offsetFromRight > EDGE_TOLERANCE,
    }
  }

  const clamped = Math.min(Math.max(scrollLeft, 0), maxScroll)
  return {
    left: clamped > EDGE_TOLERANCE,
    right: maxScroll - clamped > EDGE_TOLERANCE,
  }
}

/**
 * 将横向边缘渐隐状态映射为线性渐变遮罩。
 */
export function resolveHeaderEdgeFadeMask(
  state: HeaderEdgeFadeState,
  size = HEADER_EDGE_FADE_SIZE,
): string | undefined {
  if (state.left && state.right) {
    return `linear-gradient(to right, transparent, black ${size}px, black calc(100% - ${size}px), transparent)`
  }
  if (state.left) return `linear-gradient(to right, transparent, black ${size}px)`
  if (state.right) return `linear-gradient(to left, transparent, black ${size}px)`
  return undefined
}

/**
 * 计算将选中分类页签完整带入视口且避开左右渐隐区的目标 scrollLeft。
 */
export function resolveActiveTabScrollLeft({
  scrollLeft,
  clientWidth,
  scrollWidth,
  tabLeft,
  tabRight,
  fadeSize = HEADER_EDGE_FADE_SIZE,
}: {
  readonly scrollLeft: number
  readonly clientWidth: number
  readonly scrollWidth: number
  readonly tabLeft: number
  readonly tabRight: number
  readonly fadeSize?: number
}): number {
  const maxScroll = Math.max(scrollWidth - clientWidth, 0)
  if (maxScroll <= EDGE_TOLERANCE) return 0

  const tabWidth = Math.max(tabRight - tabLeft, 0)
  if (tabWidth >= clientWidth) {
    return Math.min(maxScroll, Math.max(0, Math.floor(tabLeft)))
  }

  const inset = Math.min(fadeSize, Math.max(0, (clientWidth - tabWidth) / 2))
  const minimum = Math.min(maxScroll, Math.ceil(tabRight - clientWidth + inset))
  const maximum = Math.max(0, Math.floor(tabLeft - inset))

  if (scrollLeft < minimum) return minimum
  if (scrollLeft > maximum) return maximum
  return scrollLeft
}

/**
 * 将鼠标滚轮（兼容纵向滚轮 deltaY 与触控板横滑 deltaX）转换为横向滚动增量。
 * Why: 无溢出时不拦截原生事件；存在溢出时返回像素级增量供连续累计，避免丢弃小幅触控板输入。
 */
export function resolveHeaderWheelDelta({
  scrollWidth,
  clientWidth,
  deltaX,
  deltaY,
  deltaMode = 0,
}: {
  readonly scrollWidth: number
  readonly clientWidth: number
  readonly deltaX: number
  readonly deltaY: number
  readonly deltaMode?: number
}): number | null {
  const maxScroll = Math.max(scrollWidth - clientWidth, 0)
  if (maxScroll <= EDGE_TOLERANCE) return null

  const rawDelta = Math.abs(deltaX) > Math.abs(deltaY) ? deltaX : deltaY
  if (rawDelta === 0) return null

  return deltaMode === 1
    ? rawDelta * 16
    : deltaMode === 2
      ? rawDelta * clientWidth
      : rawDelta
}

/**
 * 将鼠标滚轮（兼容纵向滚轮 deltaY 与触控板横滑 deltaX）转换为横向滚动目标位置。
 * Why: 隐藏横向滚动条后，普通鼠标用户仍需能在 Tab 区域内直接滚出视野外的分类。
 */
export function resolveHeaderWheelScrollLeft({
  scrollLeft,
  scrollWidth,
  clientWidth,
  deltaX,
  deltaY,
  deltaMode = 0,
  rtl = false,
}: {
  readonly scrollLeft: number
  readonly scrollWidth: number
  readonly clientWidth: number
  readonly deltaX: number
  readonly deltaY: number
  readonly deltaMode?: number
  readonly rtl?: boolean
}): number | null {
  const delta = resolveHeaderWheelDelta({
    scrollWidth,
    clientWidth,
    deltaX,
    deltaY,
    deltaMode,
  })
  if (delta === null) return null

  const maxScroll = Math.max(scrollWidth - clientWidth, 0)
  if (rtl) {
    return Math.max(-maxScroll, Math.min(0, scrollLeft + delta))
  }
  return Math.max(0, Math.min(maxScroll, scrollLeft + delta))
}

/**
 * 管理建议菜单顶部横向分类栏的按需左右渐隐与选中页签自动滚入视口。
 * Why: 仅在选中页签节点变更或容器/内容几何变化时将其带入视口，避免普通重渲染打断用户手动横向滚动。
 */
export function useSuggestionHeaderScroll(header: ReactNode) {
  const viewportRef = useRef<HTMLDivElement | null>(null)
  const edgeFadeRef = useRef<HeaderEdgeFadeState>(hiddenHeaderEdgeFadeState)
  const lastActiveTabRef = useRef<HTMLElement | null>(null)
  const lastGeometryRef = useRef<{ readonly clientWidth: number; readonly scrollWidth: number } | null>(null)
  const wheelResidualRef = useRef(0)
  const lastWheelDirectionRef = useRef(0)
  const lastWheelScrollLeftRef = useRef<number | null>(null)
  const [edgeFade, setEdgeFade] = useState<HeaderEdgeFadeState>(hiddenHeaderEdgeFadeState)
  const hasHeader = Boolean(header)

  const updateEdgeFade = useCallback(() => {
    const viewport = viewportRef.current
    if (!viewport) return

    const next = resolveHeaderEdgeFadeState({
      scrollLeft: viewport.scrollLeft,
      scrollWidth: viewport.scrollWidth,
      clientWidth: viewport.clientWidth,
      rtl: getComputedStyle(viewport).direction === "rtl",
    })
    const current = edgeFadeRef.current
    if (current.left === next.left && current.right === next.right) return
    edgeFadeRef.current = next
    setEdgeFade(next)
  }, [])

  const revealActiveTab = useCallback(() => {
    const viewport = viewportRef.current
    if (!viewport) return

    const activeTab = viewport.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')
    if (!activeTab) {
      lastActiveTabRef.current = null
      lastGeometryRef.current = null
      return
    }

    const bounds = viewport.getBoundingClientRect()
    if (bounds.width === 0 || viewport.clientWidth === 0) return

    const nextGeometry = {
      clientWidth: viewport.clientWidth,
      scrollWidth: viewport.scrollWidth,
    }
    const geometryChanged =
      lastGeometryRef.current === null ||
      lastGeometryRef.current.clientWidth !== nextGeometry.clientWidth ||
      lastGeometryRef.current.scrollWidth !== nextGeometry.scrollWidth
    if (activeTab === lastActiveTabRef.current && !geometryChanged) return

    lastActiveTabRef.current = activeTab
    lastGeometryRef.current = nextGeometry

    if (getComputedStyle(viewport).direction === "rtl") {
      activeTab.scrollIntoView?.({ block: "nearest", inline: "nearest" })
      wheelResidualRef.current = 0
      lastWheelDirectionRef.current = 0
      lastWheelScrollLeftRef.current = viewport.scrollLeft
      return
    }

    const target = activeTab.getBoundingClientRect()
    const scale = viewport.clientWidth / bounds.width
    const tabLeft = viewport.scrollLeft + (target.left - bounds.left) * scale
    const tabRight = tabLeft + target.width * scale
    const nextScrollLeft = resolveActiveTabScrollLeft({
      scrollLeft: viewport.scrollLeft,
      clientWidth: viewport.clientWidth,
      scrollWidth: viewport.scrollWidth,
      tabLeft,
      tabRight,
    })
    if (nextScrollLeft !== viewport.scrollLeft) {
      viewport.scrollLeft = nextScrollLeft
      wheelResidualRef.current = 0
      lastWheelDirectionRef.current = 0
      lastWheelScrollLeftRef.current = viewport.scrollLeft
    }
  }, [])

  const sync = useCallback(() => {
    revealActiveTab()
    updateEdgeFade()
  }, [revealActiveTab, updateEdgeFade])

  useLayoutEffect(() => {
    if (!hasHeader) {
      lastActiveTabRef.current = null
      lastGeometryRef.current = null
      wheelResidualRef.current = 0
      lastWheelDirectionRef.current = 0
      lastWheelScrollLeftRef.current = null
      edgeFadeRef.current = hiddenHeaderEdgeFadeState
      setEdgeFade((current) => (current.left || current.right ? hiddenHeaderEdgeFadeState : current))
      return
    }

    const viewport = viewportRef.current
    if (!viewport) return

    const resizeObserver = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(sync)
    const observeChildren = () => {
      resizeObserver?.disconnect()
      resizeObserver?.observe(viewport)
      for (const child of viewport.children) resizeObserver?.observe(child)
    }
    observeChildren()

    const mutationObserver = typeof MutationObserver === "undefined"
      ? undefined
      : new MutationObserver(() => {
          observeChildren()
          sync()
        })
    mutationObserver?.observe(viewport, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["aria-selected"],
    })

    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey) return
      const delta = resolveHeaderWheelDelta({
        scrollWidth: viewport.scrollWidth,
        clientWidth: viewport.clientWidth,
        deltaX: event.deltaX,
        deltaY: event.deltaY,
        deltaMode: event.deltaMode,
      })
      if (delta === null) return
      event.preventDefault()
      event.stopPropagation()

      const rtl = getComputedStyle(viewport).direction === "rtl"
      const maxScroll = Math.max(viewport.scrollWidth - viewport.clientWidth, 0)
      const direction = Math.sign(delta)
      if (
        (lastWheelScrollLeftRef.current !== null && viewport.scrollLeft !== lastWheelScrollLeftRef.current) ||
        (lastWheelDirectionRef.current !== 0 && direction !== lastWheelDirectionRef.current)
      ) {
        wheelResidualRef.current = 0
      }

      const minScroll = rtl ? -maxScroll : 0
      const maxTarget = rtl ? 0 : maxScroll
      const before = viewport.scrollLeft
      const accumulated = wheelResidualRef.current + delta
      const target = Math.max(minScroll, Math.min(maxTarget, before + accumulated))
      viewport.scrollLeft = target
      const after = viewport.scrollLeft
      const applied = after - before
      const atBoundary = (accumulated < 0 && before <= minScroll) || (accumulated > 0 && before >= maxTarget)
      wheelResidualRef.current = atBoundary && applied === 0 ? 0 : accumulated - applied
      lastWheelDirectionRef.current = direction
      lastWheelScrollLeftRef.current = after

      if (after !== before) {
        updateEdgeFade()
      }
    }
    viewport.addEventListener("wheel", onWheel, { passive: false })

    return () => {
      viewport.removeEventListener("wheel", onWheel)
      resizeObserver?.disconnect()
      mutationObserver?.disconnect()
    }
  }, [hasHeader, sync, updateEdgeFade])

  useLayoutEffect(() => {
    if (hasHeader) sync()
  }, [header, hasHeader, sync])

  const mask = resolveHeaderEdgeFadeMask(edgeFade)
  const maskStyle: CSSProperties | undefined = mask
    ? { maskImage: mask, WebkitMaskImage: mask }
    : undefined

  return {
    ref: viewportRef,
    onScroll: updateEdgeFade,
    maskStyle,
  }
}
