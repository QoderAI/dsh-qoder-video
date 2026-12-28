// 共享组件统一使用短促、可预测的缓动；调用方仍需在减少动效模式下将时长设为 0。
export const EASE_OUT = [0.2, 0.8, 0.2, 1] as const

export const MICRO_TRANSITION = {
  type: "tween",
  duration: 0.15,
  ease: EASE_OUT,
} as const

export const LAYOUT_TRANSITION = {
  type: "tween",
  duration: 0.22,
  ease: EASE_OUT,
} as const
