import type { ReactNode, CSSProperties, HTMLAttributes, PointerEventHandler, UIEventHandler } from 'react'

export interface ScrollbarProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  'children' | 'className' | 'style' | 'onPointerMove' | 'onScroll'
> {
  /**
   * 子元素
   */
  children: ReactNode
  /**
   * 容器类名
   */
  className?: string
  /**
   * 容器样式
   */
  style?: CSSProperties
  /**
   * 最大高度
   */
  maxHeight?: number | string
  /** 在纵向 Flex 布局中随父级收缩，让实际视口承担溢出滚动；默认保持自然布局。 */
  fitContainer?: boolean
  /**
   * 是否在存在隐藏内容的纵向边界展示渐隐。
   * 渐隐只在进入或离开顶部、底部边界时更新，不跟随滚动位置逐帧重算。
   * @default false
   */
  edgeFade?: boolean
  /**
   * 边界渐隐尺寸。
   * 数字按像素处理，字符串按 CSS 长度处理。
   * 仅在 edgeFade 开启时生效。
   * @default 'min(12%, 40px)'
   */
  edgeFadeSize?: number | string
  /**
   * 滚动条可见性
   * - 'auto': hover 时显示滚动条（默认）
   * - 'scrolling': 滚动时显示，停止后延迟隐藏
   * - 'always': 始终显示滚动条
   * - 'hidden': 隐藏滚动条
   * @default 'auto'
   */
  scrollbarVisibility?: 'auto' | 'scrolling' | 'always' | 'hidden'
  /**
   * 滚动条可见宽度；不改变独立拖拽热区。
   * @default soft 浮层为 4，其余模式为 6
   */
  scrollbarWidth?: number
  /**
   * 滚动条滑块颜色（CSS 值，如 var(--color-fill)）
   * @default 'var(--color-fill)'
   */
  scrollbarThumbColor?: string
  /**
   * 是否使用浮层滚动条（覆盖在内容之上，不占据内容宽度）
   * 启用后原生滚动条会被隐藏，自定义 thumb 绝对定位在内容右侧
   * @default false
   */
  overlay?: boolean
  /** 双向浮层保持原生滚动视口，不占用内容宽高；默认仍只有纵向。 */
  overlayAxis?: 'vertical' | 'both'
  /** 双轴浮层的溢出状态变化，供内容按实际需要预留末端空间。 */
  onOverlayOverflowChange?: (overflow: { readonly horizontal: boolean; readonly vertical: boolean }) => void
  /** 双向浮层可绑定已有的独立滚动视口；null 表示该轴尚未挂载。宿主负责隐藏目标的原生滚动条。 */
  overlayScrollTargets?: { readonly horizontal: HTMLElement | null; readonly vertical: HTMLElement | null }
  /**
   * 浮层交互预设。soft 默认使用 4px 细线、两端长渐隐、完整边缘接近显现和 500ms 滚动停留；
   * 可拖拽滑块仅在按下抓取后由中间向两端柔和铺色，释放或取消后收回渐隐，悬停保留渐隐。
   * 仅影响浮层绘制与显隐，不改变比例滑块、拖拽热区或内容布局。
   * @default 'default'
   */
  overlayVariant?: 'default' | 'soft'
  /**
   * 浮层滚动条轨道相对容器上下端点的安全内距。
   * 仅在 overlay 模式下生效，用于避开圆角；不改变滚动条的右侧位置。
   * @default 0
   */
  overlayTrackInset?: number
  /**
   * 是否允许鼠标拖拽浮层滚动条滑块。
   * 启用后保持细窄视觉宽度，并提供至少 16px 的指针命中区域。
   * 仅在 overlay 模式下生效；默认关闭，避免改变既有浮层滚动条交互。
   * @default false
   */
  overlayThumbDraggable?: boolean
  /**
   * 浮层滑块长度策略。compact 适用于紧凑菜单，保留比例计算但将长度限制为轨道的约三分之二。
   * 默认 proportional 保持内容与视口的比例；两种模式均使用实际滑块行程计算拖拽位置。
   * @default 'proportional'
   */
  overlayThumbSizing?: 'proportional' | 'compact'
  /**
   * 滚动容器滚动回调。
   */
  onScroll?: UIEventHandler<HTMLDivElement>
  /**
   * 滚动容器指针移动回调。
   */
  onPointerMove?: PointerEventHandler<HTMLDivElement>
}
