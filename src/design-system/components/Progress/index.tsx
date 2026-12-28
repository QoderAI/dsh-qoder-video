/**
 * Progress - 基于 Radix UI Progress 的进度条组件
 *
 * [INPUT]: (ProgressProps) - value、max、variant 等
 * [OUTPUT]: (JSX.Element) - 符合 ARIA progressbar 的进度条
 *
 * [PROTOCOL]:
 * 1. variant="bar"：基于 @radix-ui/react-progress，Figma 56-2308 样式
 * 2. variant="block"：小块块进度（Figma 79-2262），2×16px 块、2px 间距，块数随容器宽度动态计算
 * 3. value 为 null/undefined 时 bar 为 indeterminate
 */
import * as React from 'react'
import * as ProgressPrimitive from '@radix-ui/react-progress'
import { clsx } from 'clsx'

const BLOCK_WIDTH = 2
const BLOCK_GAP = 2
const BLOCK_UNIT = BLOCK_WIDTH + BLOCK_GAP

export interface ProgressProps
  extends Omit<
    React.ComponentPropsWithoutRef<typeof ProgressPrimitive.Root>,
    'value'
  > {
  /**
   * 进度 0–max，传 null 为 indeterminate（仅 bar 模式）
   */
  value?: number | null
  /**
   * 最大值
   * @default 100
   */
  max?: number
  /**
   * 展示形式：bar 连续条 / block 小块块（Figma 79-2262）
   * @default "bar"
   */
  variant?: 'bar' | 'block'
  /**
   * 轨道/指示条容器额外类名
   */
  className?: string
}

const Progress = React.forwardRef<
  HTMLDivElement,
  ProgressProps
>(({ className, value, max = 100, variant = 'bar', ...rootProps }, ref) => {
  const safeMax = Number.isFinite(max) && max > 0 ? max : 100
  const clampedValue = value != null ? Math.min(safeMax, Math.max(0, value)) : undefined
  const percent = clampedValue != null ? (clampedValue / safeMax) * 100 : undefined
  const containerRef = React.useRef<HTMLDivElement>(null)
  const [blockCount, setBlockCount] = React.useState(8)
  const mergedRef = React.useCallback(
    (el: HTMLDivElement | null) => {
      (containerRef as React.MutableRefObject<HTMLDivElement | null>).current = el
      if (typeof ref === 'function') ref(el)
      else if (ref) (ref as React.MutableRefObject<HTMLDivElement | null>).current = el
    },
    [ref]
  )

  React.useEffect(() => {
    if (variant !== 'block') return
    const el = containerRef.current
    if (!el) return

    const updateCount = () => {
      const w = el.offsetWidth
      const count = Math.max(1, Math.floor(w / BLOCK_UNIT))
      setBlockCount((prev) => (prev !== count ? count : prev))
    }

    updateCount()
    const ro = new ResizeObserver(updateCount)
    ro.observe(el)
    return () => ro.disconnect()
  }, [variant])

  if (variant === 'block') {
    const filledCount =
      percent != null
        ? Math.round((percent / 100) * blockCount)
        : 0
    return (
      <div
        ref={mergedRef}
        role="progressbar"
        aria-valuenow={clampedValue}
        aria-valuemin={0}
        aria-valuemax={safeMax}
        aria-valuetext={percent != null ? `${Math.round(percent)}%` : undefined}
        className={clsx('flex flex-row items-center gap-0.5 w-full min-w-0', className)}
        {...rootProps}
      >
        {Array.from({ length: blockCount }).map((_, i) => (
          <div
            key={i}
            className={clsx(
              'shrink-0 rounded-sm transition-colors duration-200',
              i < filledCount ? 'bg-text-quaternary' : 'bg-fill-tertiary'
            )}
            style={{ width: BLOCK_WIDTH, height: 12 }}
          />
        ))}
      </div>
    )
  }

  return (
    <ProgressPrimitive.Root
      ref={ref as React.RefObject<HTMLDivElement>}
      value={clampedValue ?? null}
      max={safeMax}
      className={clsx(
        'relative h-1 w-full overflow-hidden rounded-full bg-fill-secondary',
        className
      )}
      style={{ height: 4 }}
      {...rootProps}
    >
      <ProgressPrimitive.Indicator
        className={clsx(
          'h-full rounded-full bg-text-quaternary transition-[width] duration-200 ease-out',
          percent == null && 'animate-indeterminate absolute left-0'
        )}
        style={
          percent != null
            ? { width: `${percent}%` }
            : { width: '40%' }
        }
      />
    </ProgressPrimitive.Root>
  )
})
Progress.displayName = 'Progress'

export { Progress }
