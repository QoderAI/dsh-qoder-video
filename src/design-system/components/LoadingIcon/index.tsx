import { QoderLoadingLine } from '@ali/qoder-icon'
import { createContext, useContext, type HTMLAttributes, type ReactNode } from 'react'
import { cn } from '../../lib/cn'
import { useAnimationVisibilityRef } from '../../lib/animationVisibility'

export interface LoadingIconProps extends HTMLAttributes<HTMLSpanElement> {
  /** 保留调用方原有的状态图形。 */
  icon?: typeof QoderLoadingLine
  /** 关闭旋转后仍展示图标，适用于刷新按钮的空闲态。 */
  active?: boolean
  /** 显式像素尺寸；默认继承文字大小，也可使用尺寸类名。 */
  size?: number
  /** 独立状态图标的可访问名称；位于已有标签的控件内时省略。 */
  label?: string
  children?: ReactNode
}

// 旋转若在宿主透明度过渡期间启动，Chromium 可能把亚像素偏移锁进合成层，使圆环绕偏离圆心的点转动。
const LoadingIconEntranceContext = createContext(true)

export interface LoadingIconEntranceGateProps {
  /** 宿主的入场过渡是否已结束；结束前内部加载图标保持静止。 */
  entered: boolean
  children?: ReactNode
}

/** 宿主播放淡入等入场过渡时包裹内容，过渡结束后内部加载图标才开始旋转。 */
export function LoadingIconEntranceGate({ entered, children }: LoadingIconEntranceGateProps) {
  const parentEntered = useContext(LoadingIconEntranceContext)
  return (
    <LoadingIconEntranceContext.Provider value={parentEntered && entered}>{children}</LoadingIconEntranceContext.Provider>
  )
}

/** 保留加载反馈；仅让 HTML 容器旋转，文档隐藏或离屏时暂停绘制，窗口失焦不暂停。 */
export function LoadingIcon({
  icon: Icon = QoderLoadingLine,
  active = true,
  size,
  label,
  children,
  className,
  style,
  ...props
}: LoadingIconProps) {
  const ref = useAnimationVisibilityRef<HTMLSpanElement>()
  const entered = useContext(LoadingIconEntranceContext)
  const spinning = active && entered
  return (
    <span
      ref={ref}
      data-slot="loading-icon"
      data-spinning={spinning ? '' : undefined}
      className={cn('inline-flex size-[1em] shrink-0 items-center justify-center', className)}
      style={{ ...(size === undefined ? {} : { width: size, height: size }), ...style }}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      {...props}
    >
      <span className={cn('inline-flex size-full items-center justify-center', spinning && 'animate-spin motion-reduce:animate-none')}>
        {children ?? <Icon className="size-full" />}
      </span>
    </span>
  )
}
