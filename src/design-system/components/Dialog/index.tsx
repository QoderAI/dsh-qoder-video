/**
 * [INPUT]: (DialogContentProps, DialogOverlayProps) - 支持默认、加深与沉浸式遮罩、模糊开关、受限的沉浸式全屏呈现、减少动效、右键事件边界与 data-qoder-dialog-ignore-outside 外部关闭保护
 * [OUTPUT]: (JSX.Element) - 带普通及全屏过渡、统一模态层级、Portal 事件隔离和窗口级呈现登记的通用对话框组件
 * [POS]: components/Dialog
 *
 * [PROTOCOL]:
 * 1. 文件逻辑变更时必须同步更新此 Header
 * 2. 基于 @radix-ui/react-dialog，支持点击遮罩关闭
 * 3. 与 AlertDialog 的区别：AlertDialog 用于需要明确响应的场景，不支持点击外部关闭
 * 4. fullscreen 使用短促纯淡入淡出衔接沉浸式内容，减少动效时即时切换
 */
import * as React from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { clsx } from 'clsx'
import { motion, useReducedMotion } from 'framer-motion'
import { QoderCloseLine } from '@ali/qoder-icon'
import { LAYOUT_TRANSITION, MICRO_TRANSITION } from '../../lib/motion'
import { IconButton } from '../IconButton'
import { useDialogPresenceRef } from '../../lib/useDialogPresenceRef'

const Dialog = DialogPrimitive.Root
const DialogTrigger = DialogPrimitive.Trigger
const DialogPortal = DialogPrimitive.Portal
const DialogClose = DialogPrimitive.Close
const DIALOG_OUTSIDE_INTERACTION_GUARD_SELECTOR = '[data-qoder-dialog-ignore-outside]'

type ContentSize = 'default' | 'sm' | 'lg' | 'xl'
type ContentPadding = 'default' | 'none'
type ContentPresentation = 'dialog' | 'fullscreen'
type OverlayAppearance = 'default' | 'dimmed' | 'immersive'

function isGuardedOutsideInteraction(event: Event & { detail?: { originalEvent?: Event } }) {
  const targets = [event.target, event.detail?.originalEvent?.target]
  return targets.some((target) => (
    target instanceof Element &&
    Boolean(target.closest(DIALOG_OUTSIDE_INTERACTION_GUARD_SELECTOR))
  ))
}

export interface DialogOverlayProps extends React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay> {
  /**
   * 是否启用默认遮罩的背景模糊；沉浸式遮罩始终使用不透明三级填充色，不启用模糊。
   * @default true
   */
  backdropBlur?: boolean
  /**
   * 遮罩视觉层级。dimmed 压低后方内容亮度，immersive 用于需要不透明背景的全屏媒体或画布。
   * @default 'default'
   */
  appearance?: OverlayAppearance
  presentation?: ContentPresentation
}

const DialogOverlay = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Overlay>,
  DialogOverlayProps
>(({ className, style, backdropBlur = true, appearance = 'default', presentation = 'dialog', ...props }, ref) => {
  const presenceRef = useDialogPresenceRef(ref, !props.hidden)
  return (
    <DialogPrimitive.Overlay
      ref={presenceRef}
      data-qoder-backdrop-blur={appearance !== 'immersive' && backdropBlur ? 'true' : 'false'}
      data-dialog-overlay-appearance={appearance}
      className={clsx(
        'fixed inset-0 z-50',
        appearance === 'default' && 'bg-bg-mask/60',
        appearance === 'dimmed' && 'bg-shadow-scrim',
        appearance === 'immersive' && 'bg-fill-tertiary',
        'data-[state=open]:animate-in data-[state=closed]:animate-out',
        'data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0',
        presentation === 'fullscreen' && [
          'data-[state=open]:duration-[160ms] data-[state=closed]:duration-[120ms]',
          'ease-[cubic-bezier(0.2,0.8,0.2,1)]',
          'motion-reduce:animate-none motion-reduce:duration-0',
        ],
        className
      )}
      data-dialog-overlay-presentation={presentation}
      style={{
        ...(appearance !== 'immersive'
          ? {
            backdropFilter: backdropBlur ? 'var(--loop-dialog-overlay-backdrop-filter)' : 'none',
            WebkitBackdropFilter: backdropBlur ? 'var(--loop-dialog-overlay-backdrop-filter)' : 'none',
          }
          : {}),
        ...style,
      }}
      {...props}
    />
  )
})
DialogOverlay.displayName = DialogPrimitive.Overlay.displayName

interface DialogContentBaseProps
  extends React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> {
  /**
   * 关闭按钮的无障碍名称，由调用方根据当前语言提供。
   */
  closeLabel: string
  /** 仅为当前弹窗遮罩补充宿主交互样式。 */
  overlayClassName?: string
  /**
   * 控制内容区内边距，由自定义容器接管布局时使用 none。
   * @default 'default'
   */
  padding?: ContentPadding
  /**
   * 是否显示关闭按钮
   * @default true
   */
  showCloseButton?: boolean
  /**
   * 是否启用默认遮罩的背景模糊；沉浸式遮罩始终使用不透明三级填充色，不启用模糊。
   * @default true
   */
  backdropBlur?: boolean
}

export type DialogContentProps = DialogContentBaseProps & (
  | {
    /**
     * 普通居中弹窗；适用于表单、短流程和一般内容。
     * @default 'dialog'
     */
    presentation?: Extract<ContentPresentation, 'dialog'>
    /**
     * 控制普通居中弹窗尺寸。
     * @default 'default'
     */
    size?: ContentSize
    /** 默认为 default。后方内容过亮时可使用 dimmed。 */
    overlayAppearance?: Extract<OverlayAppearance, 'default' | 'dimmed'>
  }
  | {
    /**
     * 沉浸式全屏呈现；仅用于媒体预览、画布等需要独占宿主窗口的内容。
     */
    presentation: Extract<ContentPresentation, 'fullscreen'>
    /** 全屏呈现占满宿主窗口，不接受固定弹窗尺寸。 */
    size?: never
    /**
     * 全屏遮罩视觉层级；媒体或画布需要不透明纯色背景时使用 immersive。
     * @default 'default'
     */
    overlayAppearance?: Extract<OverlayAppearance, 'default' | 'immersive'>
  }
)

const DialogContent = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Content>,
  DialogContentProps
>(({
  className,
  children,
  presentation = 'dialog',
  size = 'default',
  padding = 'default',
  showCloseButton = true,
  backdropBlur = true,
  overlayAppearance = 'default',
  closeLabel,
  overlayClassName,
  onPointerDownOutside,
  onFocusOutside,
  onInteractOutside,
  onContextMenu,
  ...props
}, ref) => {
  const reduceMotion = useReducedMotion() ?? false
  const presenceRef = useDialogPresenceRef(ref, !props.hidden)

  return (
    <DialogPortal>
      <DialogOverlay
        className={overlayClassName}
        appearance={overlayAppearance}
        backdropBlur={backdropBlur}
        presentation={presentation}
      />
      <DialogPrimitive.Content
        ref={presenceRef}
        asChild
        {...props}
        aria-modal="true"
        onPointerDownOutside={(event) => {
          if (isGuardedOutsideInteraction(event)) {
            event.preventDefault()
            return
          }
          onPointerDownOutside?.(event)
        }}
        onFocusOutside={(event) => {
          if (isGuardedOutsideInteraction(event)) {
            event.preventDefault()
            return
          }
          onFocusOutside?.(event)
        }}
        onInteractOutside={(event) => {
          if (isGuardedOutsideInteraction(event)) {
            event.preventDefault()
            return
          }
          onInteractOutside?.(event)
        }}
      >
        <motion.div
          initial={presentation === 'fullscreen' || reduceMotion ? false : { opacity: 0, scale: 0.95, y: 8 }}
          animate={presentation === 'fullscreen'
            ? undefined
            : reduceMotion
              ? { opacity: 1, transition: { duration: 0 } }
              : { opacity: 1, scale: 1, y: 0, transition: LAYOUT_TRANSITION }}
          exit={presentation === 'fullscreen'
            ? undefined
            : reduceMotion
              ? { opacity: 0, transition: { duration: 0 } }
              : { opacity: 0, scale: 0.95, y: 8, transition: MICRO_TRANSITION }}
          onContextMenu={(event) => {
            // React Portal 中的事件仍按组件树冒泡；对话框应作为独立交互边界，
            // 避免右键误触背景工作面的径向菜单，同时保留消费方回调。
            event.stopPropagation()
            onContextMenu?.(event)
          }}
          className={clsx(
            'fixed text-text',
            // 沉浸背景只改变材质；与后打开的模态弹窗同层，由 Portal 顺序决定前后。
            'z-50',
            // 非模态查看器不渲染 Radix Overlay，内容层仍需持有沉浸背景。
            overlayAppearance === 'immersive' ? 'bg-fill-tertiary' : 'bg-bg-base',
            presentation === 'dialog' && [
              'left-1/2 top-1/2 w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2',
              'rounded-xl border border-border-tertiary shadow-lg',
            ],
            presentation === 'fullscreen' && [
              'inset-0 h-full w-full overflow-hidden',
              'data-[state=open]:animate-in data-[state=closed]:animate-out',
              'data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0',
              'data-[state=open]:duration-[160ms] data-[state=closed]:duration-[120ms]',
              'ease-[cubic-bezier(0.2,0.8,0.2,1)]',
              'motion-reduce:animate-none motion-reduce:duration-0',
              'will-change-[opacity] motion-reduce:will-change-auto',
            ],
            padding === 'default' && 'p-6',
            padding === 'none' && 'p-0',
            presentation === 'dialog' && size === 'sm' && 'max-w-sm',
            presentation === 'dialog' && size === 'default' && 'max-w-lg',
            presentation === 'dialog' && size === 'lg' && 'max-w-2xl',
            presentation === 'dialog' && size === 'xl' && 'max-w-4xl',
            className
          )}
        >
          {children}
          {showCloseButton && (
            <DialogPrimitive.Close asChild>
              <IconButton
                type="button"
                variant="ghost"
                size="md"
                icon={<QoderCloseLine className="size-4" />}
                aria-label={closeLabel}
                className="absolute right-4 top-[21px]"
              />
            </DialogPrimitive.Close>
          )}
        </motion.div>
      </DialogPrimitive.Content>
    </DialogPortal>
  )
})
DialogContent.displayName = DialogPrimitive.Content.displayName

const DialogHeader = ({
  className,
  align = 'start',
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { align?: 'start' | 'center' }) => (
  <div className={clsx('mb-2 flex flex-col gap-1', align === 'center' && 'text-center', className)} {...props} />
)
DialogHeader.displayName = 'DialogHeader'

const DialogFooter = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={clsx(
      'mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end',
      className
    )}
    {...props}
  />
)
DialogFooter.displayName = 'DialogFooter'

const DialogTitle = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={clsx('text-sm font-medium leading-[22px] text-text', className)}
    {...props}
  />
))
DialogTitle.displayName = DialogPrimitive.Title.displayName

const DialogDescription = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Description
    ref={ref}
    className={clsx('text-xs leading-4 text-text-tertiary', className)}
    {...props}
  />
))
DialogDescription.displayName = DialogPrimitive.Description.displayName

export {
  Dialog,
  DialogTrigger,
  DialogPortal,
  DialogClose,
  DialogOverlay,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
}
