/**
 * [INPUT]: Radix Slider Root 属性与 sm / md 尺寸
 * [OUTPUT]: 使用 Qoder Token 的单值或区间滑块
 * [POS]: components/Slider - 连续数值设置基础组件
 *
 * [PROTOCOL]:
 * 1. 轨道、范围和 Thumb 只使用语义 Token
 * 2. 焦点反馈限制在 Thumb 自身，不使用外扩 Ring
 * 3. 支持水平、垂直、禁用、键盘、多 Thumb 和紧凑尺寸场景
 */
import * as React from "react"
import * as SliderPrimitive from "@radix-ui/react-slider"
import { cn } from "../../lib"

export interface SliderProps
  extends React.ComponentPropsWithoutRef<typeof SliderPrimitive.Root> {
  className?: string
  /**
   * 滑块视觉尺寸；md 保持默认触控尺寸，sm 用于高度受限的紧凑属性栏。
   * @default "md"
   */
  size?: "sm" | "md"
  /** 低强调用于辅助设置，弱化已选范围和滑钮描边。 */
  emphasis?: "default" | "subtle"
  /** 多 Thumb 场景下分别提供可访问名称；单 Thumb 默认使用 Slider 的 aria-label。 */
  thumbLabels?: string[]
  /** 为各 Thumb 提供语义化当前值，例如“宽”或“默认”。 */
  getValueLabel?: (value: number, index: number) => string
  /** 轨道上的非交互档位点；不改变 step 或可选择范围。 */
  marks?: readonly number[]
}

const Slider = React.forwardRef<
  React.ElementRef<typeof SliderPrimitive.Root>,
  SliderProps
>(({ className, size = "md", emphasis = "default", thumbLabels, getValueLabel, marks, "aria-label": ariaLabel, "aria-labelledby": ariaLabelledBy, ...props }, ref) => {
  const values = props.value ?? props.defaultValue ?? [50]
  const min = props.min ?? 0
  const max = props.max ?? 100
  const vertical = props.orientation === "vertical"
  const visibleMarks = max > min
    ? [...new Set(marks ?? [])].filter((mark) => Number.isFinite(mark) && mark >= min && mark <= max)
    : []

  return (
    <SliderPrimitive.Root
      ref={ref}
      className={cn(
        "relative flex w-full touch-none select-none items-center cursor-pointer data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50",
        "data-[orientation=vertical]:h-full data-[orientation=vertical]:w-auto data-[orientation=vertical]:flex-col",
        className,
      )}
      {...props}
    >
      <SliderPrimitive.Track
        className={cn(
          "relative grow overflow-hidden rounded-full bg-fill-secondary",
          size === "sm"
            ? "data-[orientation=horizontal]:h-1 data-[orientation=horizontal]:w-full data-[orientation=vertical]:h-full data-[orientation=vertical]:w-1"
            : "data-[orientation=horizontal]:h-2 data-[orientation=horizontal]:w-full data-[orientation=vertical]:h-full data-[orientation=vertical]:w-2",
        )}
      >
        <SliderPrimitive.Range
          className={cn(
            "absolute rounded-full",
            emphasis === "subtle" ? "bg-primary/30" : "bg-primary",
            "data-[orientation=horizontal]:h-full",
            "data-[orientation=vertical]:w-full",
          )}
        />
        {visibleMarks.length > 0 ? (
          <span aria-hidden="true" className={cn(
            "pointer-events-none absolute",
            vertical ? ["inset-x-0", size === "sm" ? "inset-y-1.5" : "inset-y-2.5"]
              : ["inset-y-0", size === "sm" ? "inset-x-1.5" : "inset-x-2.5"],
          )}>
            {visibleMarks.map((mark) => {
              const ratio = (mark - min) / (max - min)
              const position = (props.inverted ? 1 - ratio : ratio) * 100
              return <span key={mark} data-slider-mark={mark} className={cn(
                "absolute rounded-full bg-text-quaternary/40",
                size === "sm" ? "size-0.5" : "size-1",
                vertical ? "left-1/2 -translate-x-1/2 -translate-y-1/2"
                  : "top-1/2 -translate-x-1/2 -translate-y-1/2 rtl:translate-x-1/2",
              )} style={vertical ? { top: `${100 - position}%` } : { insetInlineStart: `${position}%` }} />
            })}
          </span>
        ) : null}
      </SliderPrimitive.Track>
      {values.map((value, index) => (
        <SliderPrimitive.Thumb
          key={index}
          aria-label={thumbLabels?.[index] ?? ariaLabel}
          aria-labelledby={ariaLabelledBy}
          aria-disabled={props.disabled || undefined}
          aria-valuetext={getValueLabel?.(value, index)}
          className={cn(
            "block rounded-full bg-bg-base shadow-natural-sm",
            emphasis === "subtle" ? "border-border-secondary" : "border-primary",
            size === "sm" ? "size-3 border" : "size-5 border-2",
            "transition-[background-color,border-color,opacity] duration-150 motion-reduce:transition-none",
            "focus-visible:outline-none",
            emphasis === "subtle" ? "focus-visible:border-text-secondary" : "focus-visible:border-primary-border focus-visible:bg-primary-bg",
            "data-[disabled]:pointer-events-none",
          )}
        />
      ))}
    </SliderPrimitive.Root>
  )
})

Slider.displayName = "Slider"

export { Slider }
