import { useEffect, useRef } from "react"
import { clsx } from "clsx"
import { ValueSwap } from "./ValueSwap"

export interface DynamicCountProps {
  readonly value: number
  /** 隐藏时仍跟踪数值，重新出现时延续增减方向。 */
  readonly visible?: boolean
  readonly className?: string
  /** 标签后的计数可保留括号。 */
  readonly parenthesized?: boolean
  /** 正整数上限；超过时显示「上限+」，省略或无效时保留完整数值。 */
  readonly max?: number
  /** badge 使用侧栏计数的中性底色、边框与紧凑尺寸。 */
  readonly variant?: "plain" | "badge"
}

export function DynamicCount({ value, visible = true, className, parenthesized = false, max, variant = "plain" }: DynamicCountProps) {
  const previousValue = useRef(value)
  const direction = value < previousValue.current ? -1 : 1
  useEffect(() => { previousValue.current = value }, [value])
  const limit = max !== undefined && Number.isSafeInteger(max) && max > 0 ? max : undefined
  const displayValue = limit !== undefined && value > limit ? `${limit}+` : String(value)
  const text = parenthesized ? `(${displayValue})` : displayValue

  const count = (
    <ValueSwap transitionKey={displayValue} direction={direction}
      motionType={direction === -1 ? "crossfade" : "roll"} overlap
      className={clsx("tabular-nums", variant === "plain" && className)}>
      {visible ? text : null}
    </ValueSwap>
  )

  if (variant === "plain") return count
  // 外层只处理整个徽标的进出，数字更新仍由内层处理，避免底色随数值滚动。
  return (
    <ValueSwap transitionKey="badge" direction={direction}
      motionType={visible ? "roll" : "crossfade"} overlap className={clsx("pointer-events-none", className)}>
      {visible ? <span className={clsx(
        "pointer-events-none grid h-4 shrink-0 place-items-center overflow-hidden rounded-[4px] border border-border-quaternary bg-bg-container text-center text-[10px] leading-3 tabular-nums text-text-quaternary",
        text.length === 1 ? "w-4 px-0" : "min-w-5 px-1",
      )}>
        {count}
      </span> : null}
    </ValueSwap>
  )
}
