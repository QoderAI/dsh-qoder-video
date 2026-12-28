/**
 * [INPUT]: 当前题内容、翻页方向、动效开关与高度适配状态
 * [OUTPUT]: 支持等高定向位移、变高淡化、减弱动效和退出态隔离的 UserQuestion 翻页边界
 * [POS]: components/Chat/UserQuestion - 问题标题与内容的结构性过渡
 */
import { forwardRef } from "react"
import type { ReactNode } from "react"
import { motion, useIsPresent, usePresenceData } from "framer-motion"
import { ChatStepCard } from "../ChatStepCard"
import { UserQuestionOverflowText } from "./UserQuestionOverflowText"

const MotionStepTitle = motion.create(ChatStepCard.Title)

export interface UserQuestionTransitionState {
  direction: -1 | 1
  shouldAnimate: boolean
  shouldSlide: boolean
}

interface UserQuestionTransitionProps {
  children: ReactNode
  transitionState: UserQuestionTransitionState
  hiddenFromAccessibility?: boolean
  compact?: boolean
}

interface UserQuestionTransitionPageProps extends Omit<UserQuestionTransitionProps, "hiddenFromAccessibility"> {
  inert?: boolean
  hiddenFromAccessibility?: boolean
}

export const UserQuestionTransitionTitle = forwardRef<
  HTMLHeadingElement,
  UserQuestionTransitionProps
>(function UserQuestionTransitionTitle(
  { children, transitionState, hiddenFromAccessibility = false, compact = false },
  ref,
) {
  const isPresent = useIsPresent()
  const presenceState = (usePresenceData() as UserQuestionTransitionState | undefined) ?? transitionState

  return (
    <MotionStepTitle
      ref={ref}
      compact={compact}
      initial={getQuestionInitialState(transitionState)}
      animate={getQuestionAnimateState(transitionState.shouldAnimate)}
      exit={getQuestionExitState(presenceState)}
      aria-hidden={!isPresent || hiddenFromAccessibility ? true : undefined}
      className="col-start-1 row-start-1 overflow-hidden"
    >
      <UserQuestionOverflowText
        className="min-w-0 max-w-full"
        textClassName="w-full"
        dataSlot="user-question-expanded-title-text"
        lines={3}
      >
        {children}
      </UserQuestionOverflowText>
    </MotionStepTitle>
  )
})

export const UserQuestionTransitionPage = forwardRef<
  HTMLDivElement,
  UserQuestionTransitionPageProps
>(function UserQuestionTransitionPage(
  { children, transitionState, inert = false, hiddenFromAccessibility = false },
  ref,
) {
  const isPresent = useIsPresent()
  const presenceState = (usePresenceData() as UserQuestionTransitionState | undefined) ?? transitionState

  return (
    <motion.div
      ref={ref}
      initial={getQuestionInitialState(transitionState)}
      animate={getQuestionAnimateState(transitionState.shouldAnimate)}
      exit={getQuestionExitState(presenceState)}
      aria-hidden={!isPresent || hiddenFromAccessibility ? true : undefined}
      inert={!isPresent || inert}
      data-slot="user-question-transition-page"
      data-current={isPresent ? "true" : "false"}
      data-direction={transitionState.direction > 0 ? "next" : "previous"}
      data-motion={transitionState.shouldAnimate ? "enabled" : "disabled"}
      data-slide={transitionState.shouldSlide ? "enabled" : "disabled"}
      className="relative col-start-1 row-start-1 min-w-0 will-change-transform"
    >
      {children}
    </motion.div>
  )
})

export function getQuestionTransition(shouldAnimate: boolean) {
  if (!shouldAnimate) return { duration: 0 }
  return {
    duration: 0.25,
    ease: [0.22, 1, 0.36, 1] as const,
  }
}

function getQuestionInitialState({ direction, shouldAnimate }: UserQuestionTransitionState) {
  return shouldAnimate
    ? {
        opacity: 0,
        transform: `translateX(calc(var(--user-question-slide-distance, 0px) * ${direction}))`,
        filter: "blur(3px)",
      }
    : { opacity: 1, transform: "translateX(0px)", filter: "blur(0px)" }
}

function getQuestionAnimateState(shouldAnimate: boolean) {
  return {
    opacity: 1,
    transform: "translateX(0px)",
    filter: "blur(0px)",
    transition: getQuestionTransition(shouldAnimate),
  }
}

function getQuestionExitState({ direction, shouldAnimate }: UserQuestionTransitionState) {
  return shouldAnimate
    ? {
        opacity: 0,
        transform: `translateX(calc(var(--user-question-slide-distance, 0px) * ${-direction}))`,
        filter: "blur(3px)",
        transition: getQuestionTransition(true),
      }
    : {
        opacity: 0,
        transform: "translateX(0px)",
        filter: "blur(0px)",
        transition: getQuestionTransition(false),
      }
}
