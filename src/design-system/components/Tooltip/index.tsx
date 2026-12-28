/**
  * [INPUT]: (TooltipProps)
  * [OUTPUT]: (JSX.Element)
  * [POS]: components/Tooltip
 *
 * [PROTOCOL]:
 * 1. 文件逻辑变更时必须同步更新此 Header
 * 2. 更新后必须上浮检查 L2（components/CLAUDE.md）、L1（qoder-design/CLAUDE.md）文档
  * 3. Token 使用检查：所有颜色是否使用 token
 * 4. 类型导出检查：TooltipProps 是否完整导出
 * 5. 激活触发器后隐藏提示，菜单归还焦点不重新显示；新的指针移动或 Tab 导航恢复提示。
 * 6. 定位坐标未变化时不更新状态，避免动态内容触发重复布局提交。
 * 7. 触发区域与提示的间距可配置，默认间距保持兼容。
 * 8. 祖先滚动立即关闭非受控提示并取消延迟显示；锚点被裁剪时隐藏浮层。
 * 9. 支持显式 Portal 宿主，原生模态层内可将提示挂载到当前 dialog；默认仍为 body。
 * 10. 可选定位范围只改变浮层位置；未提供或返回空值时继续跟随触发器。
 */
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { ReactNode } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Scrollbar } from '../Scrollbar'
import { useTooltipVisibility } from './useTooltipVisibility'

export interface TooltipProps {
  /** 提示浮层的挂载容器；原生模态弹窗可传入 dialog。默认使用 document.body。 */
  container?: HTMLElement | null
  /**
   * 提示内容
   */
  content: ReactNode
  /**
   * 触发元素
   */
  children: ReactNode
  /**
   * 触发元素外层标签
   * @default 'span'
   */
  triggerAs?: 'span' | 'div'
  /**
   * 弹出方向
   * @default 'top'
   */
  placement?: 'top' | 'bottom' | 'left' | 'right'
  /** 提示与触发区域之间的间距，默认 8px；紧凑列表可缩短间距。 */
  sideOffset?: number
  /**
   * 定位时读取的视口坐标范围；未提供或返回 null 时使用触发器。
   * 用于触发器内部的局部区域，仅影响位置；触发、关闭和可见性判断仍跟随原触发器。
   * 不适用于另一个独立滚动区域中的目标。
   */
  getAnchorRect?: () => DOMRect | null
  /**
   * Tooltip 容器额外类名
   */
  className?: string
  /**
   * Tooltip 内容额外类名
   */
  contentClassName?: string
  /**
   * 弹出层容器额外类名（用于覆盖 z-index 等，如在 dropdown 内使用时需更高层级）
   */
  popupClassName?: string
  /**
   * 是否禁用
   * @default false
   */
  disabled?: boolean
  /**
   * 受控模式：为 true 时强制显示，为 false 时强制隐藏，undefined 时由 hover 控制
   */
  open?: boolean
  /**
   * 是否可交互（鼠标可以移动到 tooltip 内容上而不关闭）
   * @default false
   */
  interactive?: boolean
  /**
   * 鼠标悬停多久后显示 tooltip（毫秒）
   * @default 0
   */
  delayDuration?: number
}

export const Tooltip = ({
  content,
  children,
  container,
  triggerAs = 'span',
  placement = 'top',
  sideOffset = 8,
  getAnchorRect,
  className = '',
  contentClassName = '',
  popupClassName = '',
  disabled = false,
  open: controlledOpen,
  interactive = false,
  delayDuration = 0,
}: TooltipProps) => {
  const tooltipId = useId()
  const [hoverOpen, setHoverOpen] = useState(false)
  const [contentHover, setContentHover] = useState(false)
  const contextMenuSuppressedRef = useRef(false)
  const activationSuppressedRef = useRef(false)
  const closeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const openTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const open = controlledOpen !== undefined ? controlledOpen : (hoverOpen || (interactive && contentHover))
  const triggerRef = useRef<HTMLElement>(null)
  const tooltipRef = useRef<HTMLSpanElement>(null)
  const [pos, setPos] = useState({ top: 0, left: 0 })
  const [isDarkTheme, setIsDarkTheme] = useState(false)
  // 实际生效的弹出方向（可能因边界翻转而与 placement prop 不同）
  const [resolvedPlacement, setResolvedPlacement] = useState(placement)

  const offset = Math.max(0, sideOffset)
  const visibility = useTooltipVisibility(triggerRef, open, controlledOpen !== undefined, () => {
    if (openTimeoutRef.current) clearTimeout(openTimeoutRef.current)
    if (closeTimeoutRef.current) clearTimeout(closeTimeoutRef.current)
    openTimeoutRef.current = null
    closeTimeoutRef.current = null
    setHoverOpen(false)
    setContentHover(false)
  })

  // Tab 可能从其他控件发起；捕获整页导航，避免激活后的抑制状态阻止再次聚焦。
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Tab') activationSuppressedRef.current = false
    }
    document.addEventListener('keydown', handleKeyDown, true)
    return () => {
      document.removeEventListener('keydown', handleKeyDown, true)
      if (closeTimeoutRef.current) {
        clearTimeout(closeTimeoutRef.current)
      }
      if (openTimeoutRef.current) {
        clearTimeout(openTimeoutRef.current)
      }
    }
  }, [])

  // 监听 data-theme 变化（暗色模式 tooltip 需用深色背景）
  useEffect(() => {
    const root = document.documentElement
    const computeIsDark = () => {
      const theme = root.getAttribute('data-theme') || ''
      return theme?.endsWith('-dark') === true
    }

    setIsDarkTheme(computeIsDark())

    const observer = new MutationObserver(() => {
      setIsDarkTheme(computeIsDark())
    })
    observer.observe(root, { attributes: true, attributeFilter: ['data-theme'] })
    return () => observer.disconnect()
  }, [])

  const handleTriggerMouseEnter = () => {
    if (controlledOpen !== undefined || contextMenuSuppressedRef.current || activationSuppressedRef.current) return
    visibility.restore()
    // Clear any pending close timeout
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current)
      closeTimeoutRef.current = null
    }
    if (delayDuration > 0) {
      openTimeoutRef.current = setTimeout(() => {
        setHoverOpen(true)
      }, delayDuration)
    } else {
      setHoverOpen(true)
    }
  }

  const handleTriggerMouseLeave = () => {
    if (controlledOpen !== undefined) return
    contextMenuSuppressedRef.current = false
    if (openTimeoutRef.current) {
      clearTimeout(openTimeoutRef.current)
      openTimeoutRef.current = null
    }
    if (interactive) {
      // Delay closing to allow mouse to move to tooltip content
      closeTimeoutRef.current = setTimeout(() => {
        setHoverOpen(false)
      }, 100)
    } else {
      setHoverOpen(false)
    }
  }

  const handleContentMouseEnter = () => {
    if (!interactive) return
    // Clear any pending close timeout
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current)
      closeTimeoutRef.current = null
    }
    setContentHover(true)
  }

  const handleContentMouseLeave = () => {
    if (!interactive) return
    // 延迟关闭，避免鼠标移出时 tooltip 立即消失
    closeTimeoutRef.current = setTimeout(() => {
      setContentHover(false)
    }, 150)
  }

  const handleTriggerContextMenu = () => {
    if (controlledOpen !== undefined) return
    contextMenuSuppressedRef.current = true
    if (openTimeoutRef.current) {
      clearTimeout(openTimeoutRef.current)
      openTimeoutRef.current = null
    }
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current)
      closeTimeoutRef.current = null
    }
    setHoverOpen(false)
    setContentHover(false)
  }

  const handleTriggerActivation = () => {
    if (controlledOpen !== undefined) return
    handleTriggerContextMenu()
    contextMenuSuppressedRef.current = false
    activationSuppressedRef.current = true
  }

  const handleTriggerMouseMove = () => {
    if (!activationSuppressedRef.current || triggerRef.current?.querySelector('[aria-expanded="true"]')) return
    activationSuppressedRef.current = false
    handleTriggerMouseEnter()
  }

  const computePosition = () => {
    const triggerEl = triggerRef.current
    const tooltipEl = tooltipRef.current
    if (!triggerEl || !tooltipEl) return

    const t = getAnchorRect?.() ?? triggerEl.getBoundingClientRect()
    const tip = tooltipEl.getBoundingClientRect()

    const padding = 16

    // 计算指定方向的坐标
    const calcPos = (p: typeof placement) => {
      if (p === 'bottom') {
        return { top: t.bottom + offset, left: t.left + (t.width - tip.width) / 2 }
      } else if (p === 'left') {
        return { top: t.top + (t.height - tip.height) / 2, left: t.left - tip.width - offset }
      } else if (p === 'right') {
        return { top: t.top + (t.height - tip.height) / 2, left: t.right + offset }
      } else {
        return { top: t.top - tip.height - offset, left: t.left + (t.width - tip.width) / 2 }
      }
    }

    // 检查指定方向是否溢出视口主轴
    const overflows = (p: typeof placement) => {
      const pos = calcPos(p)
      if (p === 'right') return pos.left + tip.width + padding > window.innerWidth
      if (p === 'left') return pos.left < padding
      if (p === 'bottom') return pos.top + tip.height + padding > window.innerHeight
      return pos.top < padding
    }

    const opposite = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' } as const

    // 首选方向溢出时翻转到对立方向
    let actualPlacement: typeof placement = placement
    if (overflows(placement)) {
      const flipped = opposite[placement]
      if (!overflows(flipped)) {
        actualPlacement = flipped
      }
    }

    const computed = calcPos(actualPlacement)
    let { top, left } = computed

    // 最终 clamp（翻转后仍需边界保护）
    const maxLeft = window.innerWidth - tip.width - padding
    const maxTop = window.innerHeight - tip.height - padding
    left = Math.min(Math.max(left, padding), maxLeft)
    top = Math.min(Math.max(top, padding), maxTop)

    setResolvedPlacement(actualPlacement)
    setPos((previous) => previous.top === top && previous.left === left ? previous : { top, left })
  }

  const shouldShow = !disabled && open && content != null && content !== ''

  const getAnimationVariants = () => {
    const distance = 4
    // 使用实际生效的方向（可能经过翻转），确保动画方向与位置一致
    switch (resolvedPlacement) {
      case 'top':
        return {
          initial: { opacity: 0, y: distance, scale: 0.96 },
          animate: { opacity: 1, y: 0, scale: 1 },
          exit: { opacity: 0, y: distance, scale: 0.96 },
        }
      case 'bottom':
        return {
          initial: { opacity: 0, y: -distance, scale: 0.96 },
          animate: { opacity: 1, y: 0, scale: 1 },
          exit: { opacity: 0, y: -distance, scale: 0.96 },
        }
      case 'left':
        return {
          initial: { opacity: 0, x: distance, scale: 0.96 },
          animate: { opacity: 1, x: 0, scale: 1 },
          exit: { opacity: 0, x: distance, scale: 0.96 },
        }
      case 'right':
        return {
          initial: { opacity: 0, x: -distance, scale: 0.96 },
          animate: { opacity: 1, x: 0, scale: 1 },
          exit: { opacity: 0, x: -distance, scale: 0.96 },
        }
    }
  }

  const animationVariants = getAnimationVariants()

  useLayoutEffect(() => {
    if (!shouldShow) return
    computePosition()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shouldShow, placement, content, offset, visibility.hidden, container, getAnchorRect])

  useEffect(() => {
    if (!shouldShow) return
    const onUpdate = () => computePosition()
    window.addEventListener('scroll', onUpdate, true)
    window.addEventListener('resize', onUpdate)
    return () => {
      window.removeEventListener('scroll', onUpdate, true)
      window.removeEventListener('resize', onUpdate)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shouldShow, placement, content, offset, container, getAnchorRect])

  const Trigger = triggerAs

  return (
    <Trigger
      ref={(node) => {
        triggerRef.current = node
      }}
      className={`inline-flex ${className}`}
      onMouseEnter={handleTriggerMouseEnter}
      onMouseLeave={handleTriggerMouseLeave}
      onContextMenu={handleTriggerContextMenu}
      onPointerDownCapture={(event) => {
        // Portal 内的可交互提示内容不属于触发器，点击内容不应被提前关闭。
        if (event.currentTarget.contains(event.target as Node)) handleTriggerActivation()
      }}
      onMouseMove={handleTriggerMouseMove}
      onKeyDownCapture={(event) => {
        if (!event.currentTarget.contains(event.target as Node)) return
        if (event.key === 'Enter' || event.key === ' ') handleTriggerActivation()
      }}
      onFocus={() => {
        if (controlledOpen !== undefined || contextMenuSuppressedRef.current || activationSuppressedRef.current) return
        visibility.restore()
        setHoverOpen(true)
      }}
      onBlur={() => controlledOpen === undefined && setHoverOpen(false)}
      aria-describedby={shouldShow && !visibility.hidden ? tooltipId : undefined}
    >
      {children}

      {createPortal(
        !visibility.hidden && <AnimatePresence>
          {shouldShow && (
            <motion.span
              id={tooltipId}
              role="tooltip"
              ref={tooltipRef}
              className={`fixed z-[1000] w-max ${popupClassName}`.trim()}
              style={{ top: pos.top, left: pos.left }}
              initial={animationVariants.initial}
              animate={animationVariants.animate}
              exit={animationVariants.exit}
              transition={{
                duration: 0.15,
                ease: [0.16, 1, 0.3, 1], // 自定义缓动曲线，优雅的缓出效果
              }}
              onMouseEnter={handleContentMouseEnter}
              onMouseLeave={handleContentMouseLeave}
            >
              <Scrollbar
                maxHeight={320}
                scrollbarVisibility="always"
                className={`tooltip-content inline-block max-w-[240px] whitespace-normal break-words rounded-md px-2 py-1.5 text-xs leading-[14px] shadow-lg ${
                  isDarkTheme
                    ? 'bg-neutral-900 text-text border border-border-tertiary'
                    : 'bg-bg-highlight text-text-on-primary'
                } ${contentClassName}`}
              >
                {content}
              </Scrollbar>
            </motion.span>
          )}
        </AnimatePresence>,
        container ?? document.body
      )}
    </Trigger>
  )
}

Tooltip.displayName = 'Tooltip'
