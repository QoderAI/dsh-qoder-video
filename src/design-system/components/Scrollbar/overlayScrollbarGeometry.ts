export interface OverlayAxisMetrics {
  readonly offset: number
  readonly length: number
  readonly travel: number
  readonly scrollRange: number
}

/** 保留既有单轴的长度公式，两轴仅复用纯几何，不共享监听与状态。 */
export function resolveOverlayThumbLength(track: number, viewport: number, content: number, sizing?: 'proportional' | 'compact') {
  const maximum = sizing === 'compact' ? Math.max(24, Math.round(track / 3) * 2) : Infinity
  return Math.min(track, maximum, Math.max(track * (viewport / content), 24))
}

/** 两轴共用几何定义；交汇处为另一轴的拖拽热区让出空间。 */
export function overlayAxisMetrics(
  viewport: number,
  content: number,
  scroll: number,
  inset: number,
  corner: number,
  compact: boolean,
  trackViewport = viewport,
): OverlayAxisMetrics {
  const scrollRange = Math.max(0, content - viewport)
  const track = Math.max(0, trackViewport - inset * 2 - corner)
  if (scrollRange <= 1 || track === 0) return { offset: inset, length: 0, travel: 0, scrollRange: 0 }
  const length = resolveOverlayThumbLength(track, viewport, content, compact ? 'compact' : 'proportional')
  const travel = track - length
  return {
    offset: inset + Math.min(scrollRange, Math.max(0, scroll)) / scrollRange * travel,
    length,
    travel,
    scrollRange,
  }
}
