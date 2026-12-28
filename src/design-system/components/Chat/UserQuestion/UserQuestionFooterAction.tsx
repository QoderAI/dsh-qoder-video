/**
 * [INPUT]: 当前 footer 操作、可选更多菜单、动效开关与点击回调
 * [OUTPUT]: 支持品牌色或中性层级的拆分按钮，或无菜单时的独立操作按钮
 * [POS]: components/Chat/UserQuestion - footer 操作状态的视觉过渡边界
 */
import type { MouseEvent, ReactNode } from "react"
import { AnimatePresence, motion, useIsPresent } from "framer-motion"
import { Button } from "../../Button"
import { SplitButton, SplitButtonAction, SplitButtonSeparator } from "../../SplitButton"

export interface UserQuestionFooterActionItem {
  actionKey: "skip" | "primary"
  label: string
  variant: "primary" | "secondary" | "tertiary"
  disabled?: boolean
  onClick?: (interaction: "pointer" | "keyboard") => void
}

interface UserQuestionFooterActionProps {
  action: UserQuestionFooterActionItem | null
  shouldAnimate: boolean
  onInteraction: (isPointerInteraction: boolean) => void
  menu?: ReactNode
}

const ACTION_VARIANTS = {
  initial: (shouldAnimate: boolean) => shouldAnimate
    ? { opacity: 0, y: 2, scale: 0.98 }
    : { opacity: 1, y: 0, scale: 1 },
  animate: { opacity: 1, y: 0, scale: 1 },
  exit: (shouldAnimate: boolean) => shouldAnimate
    ? { opacity: 0, y: 1, scale: 0.99 }
    : { opacity: 0, y: 0, scale: 1 },
}

const LABEL_VARIANTS = {
  initial: (shouldAnimate: boolean) => shouldAnimate
    ? { opacity: 0, y: 1 }
    : { opacity: 1, y: 0 },
  animate: { opacity: 1, y: 0 },
  exit: (shouldAnimate: boolean) => shouldAnimate
    ? { opacity: 0, y: -1 }
    : { opacity: 0, y: 0 },
}

export function UserQuestionFooterAction({
  action,
  shouldAnimate,
  onInteraction,
  menu,
}: UserQuestionFooterActionProps) {
  const split = Boolean(menu)
  // 拆分按钮保留主操作节点，让两段背景共用同一色彩过渡；操作变化只触发下方文字动画。
  const actionContent = (
    <div className="grid shrink-0 items-center justify-items-end">
      <AnimatePresence initial={false} custom={shouldAnimate}>
        {action ? (
          <FooterActionButton
            key={split ? "split" : action.actionKey}
            action={action}
            shouldAnimate={shouldAnimate}
            onInteraction={onInteraction}
            split={split}
          />
        ) : null}
      </AnimatePresence>
    </div>
  )

  return split && action ? (
    <SplitButton variant={action.variant} size="md" disabled={action.disabled} label={action.label}>
      {actionContent}
      <SplitButtonSeparator />
      {menu}
    </SplitButton>
  ) : actionContent
}

function FooterActionButton({
  action,
  shouldAnimate,
  onInteraction,
  split,
}: {
  action: UserQuestionFooterActionItem
  shouldAnimate: boolean
  onInteraction: (isPointerInteraction: boolean) => void
  split: boolean
}) {
  const isPresent = useIsPresent()
  const ActionButton = split ? SplitButtonAction : Button
  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    onInteraction(event.detail > 0)
    action.onClick?.(event.detail > 0 ? "pointer" : "keyboard")
  }

  return (
    <motion.div
      custom={shouldAnimate}
      variants={ACTION_VARIANTS}
      initial="initial"
      animate="animate"
      exit="exit"
      transition={
        shouldAnimate
          ? { duration: isPresent ? 0.16 : 0.1, ease: [0.2, 0.8, 0.2, 1] }
          : { duration: 0 }
      }
      className="col-start-1 row-start-1 flex shrink-0 origin-right items-center gap-2"
      aria-hidden={!isPresent || undefined}
      data-slot="user-question-footer-action"
      data-action={action.actionKey}
      data-motion={shouldAnimate ? "enabled" : "disabled"}
    >
      <ActionButton
        {...(split ? {} : { variant: action.variant, size: "md" as const })}
        aria-label={action.label}
        disabled={action.disabled || !isPresent}
        tabIndex={isPresent ? undefined : -1}
        onClick={handleClick}
      >
        <span className="grid place-items-center">
          <AnimatePresence initial={false} custom={shouldAnimate}>
            <motion.span
              key={action.label}
              aria-hidden
              custom={shouldAnimate}
              variants={LABEL_VARIANTS}
              initial="initial"
              animate="animate"
              exit="exit"
              transition={shouldAnimate ? { duration: 0.12, ease: [0.2, 0.8, 0.2, 1] } : { duration: 0 }}
              className="col-start-1 row-start-1 inline-block"
            >
              {action.label}
            </motion.span>
          </AnimatePresence>
        </span>
      </ActionButton>
    </motion.div>
  )
}
