import type { CSSProperties } from 'react'
import type { ScrollbarProps } from './scrollbarTypes'

/** 长渐隐仍为短滑块保留可辨识的中段，不改变拖拽几何。 */
export function resolveSoftThumbFadeLength(thumbHeight: number) {
  return Math.min(thumbHeight * 0.30, Math.max(0, (thumbHeight - 24) / 2))
}

export function resolveSoftThumbMaskStyle(thumbHeight: number, dragging: boolean): CSSProperties {
  // 只移动渐隐前沿，实色中段向两端铺开；滑块与命中区域始终保持原几何。
  return { '--qoder-scrollbar-feather': `${dragging ? 0 : resolveSoftThumbFadeLength(thumbHeight)}px` } as CSSProperties
}

/** 原生模式的伪元素样式由组件独占；浮层模式不保留原生滚动槽。 */
export function resolveNativeScrollbarStyles({
  scrollClassName, overlay, scrollbarVisibility, isScrolling, scrollbarThumbColor, scrollbarWidth,
}: {
  scrollClassName: string
  overlay: boolean
  scrollbarVisibility: NonNullable<ScrollbarProps['scrollbarVisibility']>
  isScrolling: boolean
  scrollbarThumbColor: string
  scrollbarWidth: number
}) {
  if (overlay || scrollbarVisibility === 'hidden') {
    return `.${scrollClassName}::-webkit-scrollbar { display: none; }
      .${scrollClassName} { scrollbar-width: none; }`
  }
  const thumbColor = scrollbarVisibility === 'always' || (scrollbarVisibility === 'scrolling' && isScrolling)
    ? scrollbarThumbColor : 'transparent'
  const hoverStyles = scrollbarVisibility === 'auto'
    ? `.${scrollClassName}:hover::-webkit-scrollbar-thumb { background-color: ${scrollbarThumbColor}; }`
    : ''
  // Chrome 121+ 同时设置标准滚动条属性会禁用 WebKit 伪元素，因此仅使用后者。
  return `
    .${scrollClassName}::-webkit-scrollbar { width: ${scrollbarWidth}px !important; height: ${scrollbarWidth}px !important; }
    .${scrollClassName}::-webkit-scrollbar-track { background: transparent; }
    .${scrollClassName}::-webkit-scrollbar-thumb {
      background-color: ${thumbColor};
      border-radius: ${Math.max(scrollbarWidth / 2, 2)}px;
      min-height: 30px;
      transition: background-color 160ms ease;
    }
    ${hoverStyles}
    .${scrollClassName}::-webkit-scrollbar-corner { background: transparent; }
  `
}
