/**
 * [INPUT]: (UserQuestionProps) - 待回答问题、推荐答案、独立或嵌入式呈现、提交与停止回调
 * [OUTPUT]: (JSX.Element) - 可替换对话输入框的结构化问答组件，支持选项、custom 输入、可逆折叠、状态互斥的标题命中、可操作标题提示、定向翻页、输入法与快捷键隔离及 footer 回答/停止操作状态反馈；停止操作收纳在更多操作菜单中
 * [POS]: components/Chat/UserQuestion - 基于 ChatStepCard 的 Agent 问答输入态
 *
 * [PROTOCOL]:
 * 1. 文件逻辑变更时必须同步更新此 Header
 * 2. 更新后必须上浮检查 src/index.ts 导出
 * 3. 颜色只使用语义 Token
 * 4. 用户可见文案由 labels 注入
 */
import {
  forwardRef,
  memo,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import type { KeyboardEvent as ReactKeyboardEvent } from "react"
import { QoderCollapseDiagonalLine, QoderExpandDiagonalLine } from "@ali/qoder-icon"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import type { MotionStyle } from "framer-motion"
import { clsx } from "clsx"
import { Checkbox } from "../../Checkbox"
import { Button } from "../../Button"
import { IconButton } from "../../IconButton"
import { Tooltip } from "../../Tooltip"
import { ChatStepCard } from "../ChatStepCard"
import type { UserQuestionRecommendedAnswers } from "./recommendation"
import {
  formatUserQuestionAnswers,
  hasUserQuestionAnswer,
  isCustomInputAnswerActive,
  isUserQuestionComplete,
  skipUserQuestion,
  updateAnswersForOptionClick,
  updateCustomInput,
} from "./state"
import type { UserQuestionAnswerState } from "./state"
import { measureUserQuestionDraft, useUserQuestionDraft, type UserQuestionDraftStorage } from "./draft"
import { UserQuestionOptions } from "./UserQuestionOptions"
import type { UserQuestionOptionsHandle } from "./UserQuestionOptions"
import { UserQuestionFooterAction } from "./UserQuestionFooterAction"
import { UserQuestionStopAction } from "./UserQuestionStopAction"
import type { UserQuestionFooterActionItem } from "./UserQuestionFooterAction"
import {
  getQuestionTransition,
  UserQuestionTransitionPage,
  UserQuestionTransitionTitle,
} from "./UserQuestionTransition"
import type { UserQuestionTransitionState } from "./UserQuestionTransition"
import { CustomInputWritingPen } from "./CustomInputWritingPen"
import { UserQuestionOverflowText } from "./UserQuestionOverflowText"

export type { UserQuestionRecommendedAnswers } from "./recommendation"
export type { UserQuestionSelectedAnswers } from "./state"
export { measureUserQuestionDraft }
export type { UserQuestionDraft, UserQuestionDraftStorage } from "./draft"

export interface UserQuestionOption {
  label: string
  description?: string
}

export interface UserQuestionItem {
  question: string
  header?: string
  options: UserQuestionOption[]
  multiSelect?: boolean
  allowCustomInput?: boolean
}

export interface UserQuestionLabels {
  multiSelect?: string
  singleSelect?: string
  questionHeader?: string
  skipAll?: string
  continue?: string
  submit?: string
  sending?: string
  customInputPlaceholder?: string
  customInputSelectionHint?: string
  recommend?: string
  previousQuestion?: string
  nextQuestion?: string
  collapse?: string
  expand?: string
  collapsedTitle?: string
  moreActions?: string
  stop?: string
  stopping?: string
}

const DEFAULT_LABELS: Required<UserQuestionLabels> = {
  multiSelect: "Multiple choices",
  singleSelect: "Single choice",
  questionHeader: "Question",
  skipAll: "Skip",
  continue: "Next",
  submit: "Send answer",
  sending: "Sending…",
  customInputPlaceholder: "Type another answer",
  customInputSelectionHint: "Enter content to select automatically",
  recommend: "Recommended",
  previousQuestion: "Previous question",
  nextQuestion: "Next question",
  collapse: "Collapse question",
  expand: "Expand question",
  collapsedTitle: "",
  moreActions: "More actions",
  stop: "Stop response",
  stopping: "Stopping…",
}

type UserQuestionInteraction = "pointer" | "keyboard"
const MotionChatStepCard = motion.create(ChatStepCard)

export interface UserQuestionProps {
  /** 嵌入已有详情容器时由宿主提供外框与留白。 */
  presentation?: "card" | "embedded"
  questions: UserQuestionItem[]
  /** 单题嵌入已有页面标题时可隐藏头部；多题始终保留导航。 */
  showHeader?: boolean
  /** 标题栏右侧、操作区之前的辅助提示。 */
  headerHint?: string
  /** 标题栏辅助提示点击回调；提供后提示以文字按钮呈现。 */
  onHeaderHintClick?: () => void
  /** 禁止折叠时内容始终展开。 */
  collapsible?: boolean
  resetKey?: string
  /** 由宿主按交互身份保存未提交的答案和当前题。 */
  draftStorage?: UserQuestionDraftStorage
  recommendedAnswers?: UserQuestionRecommendedAnswers
  onAnswer: (answers: Record<string, string>) => void | Promise<void>
  onStop?: () => void
  isStopping?: boolean
  /** @deprecated 跳过状态现在统一作为无偏好答案随整份回答提交。 */
  onSkip?: () => void
  labels?: UserQuestionLabels
  className?: string
}

export interface UserQuestionHandle {
  getAnswers: () => Record<string, string>
}

export const UserQuestion = memo(
  forwardRef<UserQuestionHandle, UserQuestionProps>(function UserQuestion(
    {
      questions,
      presentation = "card",
      resetKey,
      draftStorage,
      showHeader = true,
      headerHint,
      onHeaderHintClick,
      collapsible = true,
      recommendedAnswers,
      onAnswer,
      onStop,
      isStopping = false,
      labels: labelsProp,
      className,
    },
    ref,
  ) {
    const labels = { ...DEFAULT_LABELS, ...labelsProp }
    const collapsedTitle =
      labels.collapsedTitle ||
      (questions.length === 1
        ? "1 question awaiting your response"
        : `${questions.length} questions awaiting your response`)
    const shouldReduceMotion = useReducedMotion()
    const { draft: formDraft, setCurrentQuestionIndex, setAnswerState, resetDraft } = useUserQuestionDraft(draftStorage)
    const { answerState } = formDraft
    const currentQuestionIndex = Math.min(formDraft.questionIndex, Math.max(questions.length - 1, 0))
    const [collapsed, setIsCollapsed] = useState(false)
    const headerVisible = showHeader || questions.length > 1
    const isCollapsed = headerVisible && collapsible && collapsed
    const [shouldAnimateDisclosure, setShouldAnimateDisclosure] = useState(false)
    const [isSubmitting, setIsSubmitting] = useState(false)
    const interactionPending = isSubmitting || isStopping
    const [shouldAnimateFooterAction, setShouldAnimateFooterAction] = useState(false)
    const [penAnimationCycle, setPenAnimationCycle] = useState(0)
    const [questionTransition, setQuestionTransition] = useState<UserQuestionTransitionState>({
      direction: 1,
      shouldAnimate: false,
      shouldSlide: false,
    })
    const cardRef = useRef<HTMLElement>(null)
    const previousCardHeightRef = useRef<number | null>(null)
    const customInputRef = useRef<HTMLInputElement>(null)
    const optionsRef = useRef<UserQuestionOptionsHandle>(null)
    const shouldAnimatePenOnFocusRef = useRef(false)
    const contentId = useId()
    const currentQuestion = questions[currentQuestionIndex]
    const answers = answerState.answers
    const customInputs = answerState.customInputs

    const setCurrentCustomInputRef = useCallback((element: HTMLInputElement | null) => {
      if (!element) return
      customInputRef.current = element
      return () => {
        if (customInputRef.current === element) {
          customInputRef.current = null
        }
      }
    }, [])

    const setCurrentOptionsRef = useCallback((handle: UserQuestionOptionsHandle | null) => {
      if (!handle) return
      optionsRef.current = handle
      return () => {
        if (optionsRef.current === handle) {
          optionsRef.current = null
        }
      }
    }, [])

    useImperativeHandle(
      ref,
      () => ({
        getAnswers: () => formatUserQuestionAnswers({ questions, answers, customInputs }),
      }),
      [answers, customInputs, questions],
    )

    useEffect(() => {
      resetDraft()
      setIsCollapsed(false)
      setShouldAnimateDisclosure(false)
      setIsSubmitting(false)
      setShouldAnimateFooterAction(false)
      setPenAnimationCycle(0)
      previousCardHeightRef.current = null
      setQuestionTransition({ direction: 1, shouldAnimate: false, shouldSlide: false })
      // resetKey 是一次工具交互的稳定身份；问题内容属于同一次交互，不单独触发重置。
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [resetKey])

    useEffect(() => {
      setShouldAnimateFooterAction(false)
      setShouldAnimateDisclosure(false)
    }, [currentQuestionIndex])

    useLayoutEffect(() => {
      const card = cardRef.current
      const previousHeight = previousCardHeightRef.current
      if (!card || !questionTransition.shouldAnimate || previousHeight === null) return

      const updateSlideState = () => {
        const shouldSlide = Math.abs(card.offsetHeight - previousHeight) <= 1
        setQuestionTransition((state) =>
          state.shouldSlide === shouldSlide ? state : { ...state, shouldSlide },
        )
      }

      updateSlideState()
    }, [currentQuestionIndex, questionTransition.shouldAnimate])

    const recommendedLabels = useMemo(() => {
      if (!currentQuestion || !recommendedAnswers) return new Set<string>()
      const recommendation = recommendedAnswers[currentQuestion.question]
      return new Set(Array.isArray(recommendation) ? recommendation : recommendation ? [recommendation] : [])
    }, [currentQuestion, recommendedAnswers])

    const submitAnswers = useCallback(
      async (nextAnswers: Record<string, string>) => {
        if (interactionPending) return
        setIsSubmitting(true)
        try {
          await onAnswer(nextAnswers)
        } catch (error) {
          setIsSubmitting(false)
          throw error
        }
      },
      [interactionPending, onAnswer],
    )

    const navigateToQuestion = useCallback(
      (nextQuestionIndex: number, interaction: UserQuestionInteraction) => {
        if (nextQuestionIndex === currentQuestionIndex) return
        const shouldAnimate = interaction === "pointer" && !shouldReduceMotion
        setShouldAnimateDisclosure(false)
        previousCardHeightRef.current = shouldAnimate ? (cardRef.current?.offsetHeight ?? null) : null
        setShouldAnimateFooterAction(false)
        setPenAnimationCycle(0)
        setQuestionTransition({
          direction: nextQuestionIndex > currentQuestionIndex ? 1 : -1,
          shouldAnimate,
          // 新题完成布局测量前保持零水平位移，避免高度变化时闪过错误方向的一帧。
          shouldSlide: false,
        })
        setCurrentQuestionIndex(nextQuestionIndex)
      },
      [currentQuestionIndex, setCurrentQuestionIndex, shouldReduceMotion],
    )

    const moveToNextUnansweredOrSubmit = useCallback(
      (state: UserQuestionAnswerState, interaction: UserQuestionInteraction = "keyboard") => {
        const formattedAnswers = formatUserQuestionAnswers({
          questions,
          answers: state.answers,
          customInputs: state.customInputs,
        })
        const nextSequentialQuestionIndex = currentQuestionIndex + 1
        if (nextSequentialQuestionIndex < questions.length) {
          navigateToQuestion(nextSequentialQuestionIndex, interaction)
          return
        }
        const nextQuestionIndex = questions.findIndex(
          (question, index) =>
            index > currentQuestionIndex &&
            !isUserQuestionComplete(question, state.answers, state.customInputs),
        )
        if (nextQuestionIndex >= 0) {
          navigateToQuestion(nextQuestionIndex, interaction)
          return
        }
        const firstUnansweredIndex = questions.findIndex(
          (question) => !isUserQuestionComplete(question, state.answers, state.customInputs),
        )
        if (firstUnansweredIndex >= 0) {
          navigateToQuestion(firstUnansweredIndex, interaction)
          return
        }
        void submitAnswers(formattedAnswers)
      },
      [currentQuestionIndex, navigateToQuestion, questions, submitAnswers],
    )

    const focusCustomInput = useCallback((shouldAnimatePen: boolean) => {
      shouldAnimatePenOnFocusRef.current = shouldAnimatePen
      customInputRef.current?.focus()
      shouldAnimatePenOnFocusRef.current = false
    }, [])

    const handleCustomInputFocus = useCallback(() => {
      optionsRef.current?.clearActiveOption()
      if (shouldAnimatePenOnFocusRef.current && !shouldReduceMotion && !currentQuestion?.multiSelect) {
        setPenAnimationCycle((cycle) => cycle + 1)
      }
      shouldAnimatePenOnFocusRef.current = false
    }, [currentQuestion?.multiSelect, shouldReduceMotion])

    const selectOption = useCallback(
      (optionLabel: string, interaction: "pointer" | "keyboard") => {
        if (!currentQuestion || interactionPending) return
        setShouldAnimateFooterAction(interaction === "pointer")
        setAnswerState((state) =>
          updateAnswersForOptionClick({
            state,
            question: currentQuestion,
            optionLabel,
          }),
        )
      },
      [currentQuestion, interactionPending, setAnswerState],
    )

    const selectOptionAndContinue = useCallback(
      (optionLabel: string, interaction: "pointer" | "keyboard") => {
        if (!currentQuestion || interactionPending) return
        setShouldAnimateFooterAction(interaction === "pointer")
        const nextState = answers[currentQuestion.question]?.includes(optionLabel)
          ? answerState
          : updateAnswersForOptionClick({
              state: answerState,
              question: currentQuestion,
              optionLabel,
            })
        setAnswerState(nextState)
        moveToNextUnansweredOrSubmit(nextState, interaction)
      },
      [answerState, answers, currentQuestion, interactionPending, moveToNextUnansweredOrSubmit, setAnswerState],
    )

    const skip = useCallback((interaction: UserQuestionInteraction) => {
      if (!currentQuestion || interactionPending) return
      const nextState = skipUserQuestion({
        state: answerState,
        question: currentQuestion,
      })
      setAnswerState(nextState)
      moveToNextUnansweredOrSubmit(nextState, interaction)
    }, [answerState, currentQuestion, interactionPending, moveToNextUnansweredOrSubmit, setAnswerState])

    const handleOptionShortcut = useCallback(
      (event: ReactKeyboardEvent<HTMLElement>) => {
        if (!currentQuestion || interactionPending || event.altKey || event.ctrlKey || event.metaKey) return
        if (isEditableEventTarget(event.target)) return

        const optionIndex = Number(event.key) - 1
        if (!Number.isInteger(optionIndex) || optionIndex < 0) {
          return
        }

        event.preventDefault()
        if (currentQuestion.allowCustomInput !== false && optionIndex === currentQuestion.options.length) {
          optionsRef.current?.clearActiveOption()
          focusCustomInput(true)
          return
        }

        if (optionIndex >= currentQuestion.options.length) return

        const optionLabel = currentQuestion.options[optionIndex]?.label
        if (!optionLabel) return

        if (currentQuestion.multiSelect) {
          selectOption(optionLabel, "keyboard")
          return
        }

        selectOptionAndContinue(optionLabel, "keyboard")
      },
      [currentQuestion, focusCustomInput, interactionPending, selectOption, selectOptionAndContinue],
    )

    if (!currentQuestion || questions.length === 0) return null

    const selectedAnswers = answers[currentQuestion.question] ?? []
    const customInputActive = isCustomInputAnswerActive(currentQuestion, answers, customInputs)
    const customInputValue = customInputs[currentQuestion.question] ?? ""
    const customInputHasValue = customInputValue.trim().length > 0
    const customInputChecked = customInputActive && customInputHasValue
    const hasCurrentQuestionAnswer = hasUserQuestionAnswer(currentQuestion, answers, customInputs)
    const shouldShowSkip = !hasCurrentQuestionAnswer
    const allQuestionsComplete = questions.every((question) =>
      isUserQuestionComplete(question, answers, customInputs),
    )
    const isLastQuestion = currentQuestionIndex === questions.length - 1
    const willSubmitOnOptionSelect =
      isLastQuestion &&
      questions.every(
        (question, index) =>
          index === currentQuestionIndex ||
          isUserQuestionComplete(question, answers, customInputs),
      )
    let footerAction: UserQuestionFooterActionItem | null = null
    if (isSubmitting) {
      footerAction = {
        actionKey: "primary",
        label: labels.sending,
        variant: "tertiary",
        disabled: true,
      }
    } else if (shouldShowSkip) {
      footerAction = {
        actionKey: "skip",
        label: labels.skipAll,
        variant: "tertiary",
        disabled: isStopping,
        onClick: skip,
      }
    } else if (hasCurrentQuestionAnswer) {
      footerAction = {
        actionKey: "primary",
        label: isLastQuestion && allQuestionsComplete ? labels.submit : labels.continue,
        variant: "primary",
        disabled: isStopping,
        onClick: (interaction) => moveToNextUnansweredOrSubmit(answerState, interaction),
      }
    }

    return (
      <MotionChatStepCard
        presentation={presentation}
        ref={cardRef}
        layout
        style={{
          originY: 1,
          "--user-question-slide-distance": questionTransition.shouldSlide ? "8px" : "0px",
        } as MotionStyle & { "--user-question-slide-distance": string }}
        initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={
          shouldReduceMotion
            ? { duration: 0 }
            : {
                duration: 0.2,
                ease: [0.2, 0.8, 0.2, 1],
                layout: getQuestionTransition(questionTransition.shouldAnimate),
              }
        }
        aria-label={isCollapsed ? collapsedTitle : (headerVisible ? (currentQuestion.header ?? labels.questionHeader) : currentQuestion.question)}
        onKeyDown={isCollapsed ? undefined : handleOptionShortcut}
        data-disclosure-motion={shouldAnimateDisclosure ? "enabled" : "disabled"}
        className={clsx(
          !headerVisible && "pt-3",
          className,
        )}
      >
        {headerVisible && <ChatStepCard.Header presentation={presentation} collapsed={isCollapsed}>
          <div className="relative grid min-w-0 flex-1">
            <div
              data-slot="user-question-expanded-title"
              className={clsx(
                "col-start-1 row-start-1 grid min-w-0",
                shouldAnimateDisclosure &&
                  "duration-120 transition-opacity ease-[cubic-bezier(0.22,1,0.36,1)]",
                isCollapsed
                  ? "pointer-events-none absolute inset-x-0 top-0 opacity-0"
                  : "pointer-events-auto relative opacity-100",
              )}
            >
              <AnimatePresence initial={false} custom={questionTransition} mode="popLayout">
                <UserQuestionTransitionTitle
                  key={`${resetKey ?? "default"}:${currentQuestionIndex}`}
                  transitionState={questionTransition}
                  hiddenFromAccessibility={isCollapsed}
                  compact={presentation === "embedded"}
                >
                  {currentQuestion.question}
                </UserQuestionTransitionTitle>
              </AnimatePresence>
            </div>
            <h2
              data-slot="user-question-collapsed-title"
              aria-hidden={isCollapsed ? undefined : true}
              className={clsx(
                "col-start-1 row-start-1 min-w-0 overflow-hidden text-[14px] font-medium leading-5 text-text",
                shouldAnimateDisclosure &&
                  "duration-120 transition-opacity ease-[cubic-bezier(0.22,1,0.36,1)]",
                isCollapsed
                  ? "pointer-events-auto relative opacity-100"
                  : "pointer-events-none absolute inset-x-0 top-0 opacity-0",
              )}
            >
              <UserQuestionOverflowText
                className="min-w-0 max-w-full"
                textClassName="w-full"
                dataSlot="user-question-collapsed-title-text"
              >
                {collapsedTitle}
              </UserQuestionOverflowText>
            </h2>
          </div>
          {headerHint && onHeaderHintClick ? (
            <Button
              type="button"
              variant="text"
              size="custom"
              rounded="none"
              className="max-w-[45%] shrink truncate text-xs font-normal leading-4 text-text-tertiary"
              title={headerHint}
              onClick={onHeaderHintClick}
            >
              {headerHint}
            </Button>
          ) : headerHint ? (
            <span
              className="max-w-[45%] shrink truncate text-xs font-normal leading-4 text-text-tertiary"
              title={headerHint}
            >
              {headerHint}
            </span>
          ) : null}
          <div className="flex shrink-0 items-center gap-1 text-text-tertiary">
            {questions.length > 1 && !isCollapsed ? <ChatStepCard.Pagination
              current={currentQuestionIndex + 1}
              total={questions.length}
              previousLabel={labels.previousQuestion}
              nextLabel={labels.nextQuestion}
              onPrevious={interactionPending ? undefined : event => navigateToQuestion(currentQuestionIndex - 1, event.detail > 0 ? "pointer" : "keyboard")}
              onNext={interactionPending ? undefined : event => navigateToQuestion(currentQuestionIndex + 1, event.detail > 0 ? "pointer" : "keyboard")}
            /> : null}
            {collapsible && <IconButton
              size="sm"
              variant="ghost"
              icon={
                isCollapsed ? (
                  <QoderExpandDiagonalLine className="size-4" aria-hidden />
                ) : (
                  <QoderCollapseDiagonalLine className="size-4" aria-hidden />
                )
              }
              aria-label={isCollapsed ? labels.expand : labels.collapse}
              aria-controls={contentId}
              aria-expanded={!isCollapsed}
              disabled={interactionPending}
              onClick={(event) => {
                setQuestionTransition((state) =>
                  state.shouldAnimate || state.shouldSlide
                    ? { ...state, shouldAnimate: false, shouldSlide: false }
                    : state,
                )
                setShouldAnimateDisclosure(event.detail > 0 && !shouldReduceMotion)
                setIsCollapsed((collapsed) => !collapsed)
              }}
            />}
          </div>
        </ChatStepCard.Header>}

        <div
          id={contentId}
          className={clsx(
            "grid",
            shouldAnimateDisclosure &&
              "duration-[250ms] transition-[grid-template-rows] ease-[cubic-bezier(0.22,1,0.36,1)]",
            isCollapsed ? "grid-rows-[0fr]" : "grid-rows-[1fr]",
          )}
          onTransitionEnd={(event) => {
            if (event.target === event.currentTarget && event.propertyName === "grid-template-rows") {
              setShouldAnimateDisclosure(false)
            }
          }}
        >
          <div
            data-slot="user-question-disclosure-content"
            className={clsx(
              "min-h-0 overflow-hidden",
              presentation === "embedded" && "-mx-2 px-2",
              shouldAnimateDisclosure &&
                "duration-[250ms] transition-[opacity,filter] ease-[cubic-bezier(0.22,1,0.36,1)]",
              isCollapsed ? "opacity-0 blur-[2px]" : "opacity-100 blur-0",
            )}
          >
            <AnimatePresence initial={false} custom={questionTransition} mode="popLayout">
              <UserQuestionTransitionPage
                key={`${resetKey ?? "default"}:${currentQuestionIndex}`}
                transitionState={questionTransition}
                inert={isCollapsed}
                hiddenFromAccessibility={isCollapsed}
              >
              <UserQuestionOptions
                ref={setCurrentOptionsRef}
                embedded={presentation === "embedded"}
                question={currentQuestion}
                selectedAnswers={selectedAnswers}
                recommendedLabels={recommendedLabels}
                labels={labels}
                isSubmitting={interactionPending}
                willSubmitOnSelect={willSubmitOnOptionSelect}
                hasCustomInput={currentQuestion.allowCustomInput !== false}
                customInputHasValue={customInputHasValue}
                focusKey={`${resetKey ?? "default"}:${currentQuestionIndex}`}
                onSelect={selectOption}
                onContinue={selectOptionAndContinue}
                onFocusCustomInput={() => focusCustomInput(false)}
              />

              <ChatStepCard.Footer presentation={presentation}>
                {currentQuestion.allowCustomInput !== false ? (
                  <div className={clsx("squircle-2xl flex min-w-0 flex-1 items-center gap-3 transition-colors", presentation !== "embedded" && "px-2")}>
                {currentQuestion.multiSelect ? (
                  <Tooltip
                    content={labels.customInputSelectionHint}
                    placement="top"
                    disabled={customInputHasValue}
                    className="relative size-4 shrink-0"
                  >
                    <Checkbox
                      checked={customInputChecked}
                      tabIndex={-1}
                      aria-hidden
                      className="pointer-events-none absolute inset-0"
                    />
                    <button
                      type="button"
                      className="absolute inset-0 cursor-pointer rounded focus-visible:bg-fill-secondary focus-visible:outline-none"
                      aria-label={labels.customInputPlaceholder}
                      disabled={interactionPending}
                      onClick={() => customInputRef.current?.focus()}
                    />
                  </Tooltip>
                ) : (
                  <button
                    type="button"
                    className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border-tertiary bg-fill-quaternary text-text-tertiary focus-visible:bg-fill-secondary focus-visible:outline-none"
                    aria-label={labels.customInputPlaceholder}
                    disabled={interactionPending}
                    onClick={(event) => focusCustomInput(event.detail > 0)}
                  >
                    <CustomInputWritingPen
                      animationCycle={penAnimationCycle}
                      shouldReduceMotion={Boolean(shouldReduceMotion)}
                    />
                  </button>
                )}
                <span className="relative min-w-0 flex-1">
                  <input
                    ref={setCurrentCustomInputRef}
                    value={customInputValue}
                    placeholder={labels.customInputPlaceholder}
                    disabled={interactionPending}
                    className="h-10 w-full min-w-0 bg-transparent text-[13px] leading-5 text-text outline-none placeholder:text-text-tertiary"
                    onPointerDown={() => {
                      if (!interactionPending && !currentQuestion.multiSelect) {
                        shouldAnimatePenOnFocusRef.current = true
                      }
                    }}
                    onPointerUp={() => {
                      shouldAnimatePenOnFocusRef.current = false
                    }}
                    onFocus={handleCustomInputFocus}
                    onChange={(event) => {
                      setShouldAnimateFooterAction(false)
                      setAnswerState((state) =>
                        updateCustomInput({
                          state,
                          question: currentQuestion,
                          value: event.target.value,
                        }),
                      )
                    }}
                    onKeyDown={(event) => {
                      // 部分输入法在 Electron/Chromium 中只通过 229 表达合成状态，必须优先把按键留给输入法。
                      if (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return

                      if (event.key === "ArrowDown") {
                        event.preventDefault()
                        optionsRef.current?.focusFirstOption()
                        return
                      }

                      if (event.key === "ArrowUp") {
                        event.preventDefault()
                        optionsRef.current?.focusLastOption()
                        return
                      }

                      if (event.key !== "Enter" || !customInputValue.trim()) return
                      event.preventDefault()
                      moveToNextUnansweredOrSubmit(answerState, "keyboard")
                    }}
                  />
                  <span
                    aria-hidden
                    data-slot="custom-input-underline"
                    className="pointer-events-none absolute inset-x-0 bottom-1 h-px border-b border-dashed border-border-tertiary"
                  />
                </span>
                  </div>
                ) : (
                  <div className="flex-1" />
                )}
                <UserQuestionFooterAction
                  action={footerAction}
                  shouldAnimate={Boolean(shouldAnimateFooterAction && !shouldReduceMotion)}
                  onInteraction={setShouldAnimateFooterAction}
                  menu={onStop ? (
                    <UserQuestionStopAction
                      moreActionsLabel={labels.moreActions}
                      stopLabel={isStopping ? labels.stopping : labels.stop}
                      isStopping={isStopping}
                      disabled={interactionPending}
                      onStop={onStop}
                    />
                  ) : null}
                />
              </ChatStepCard.Footer>
              </UserQuestionTransitionPage>
            </AnimatePresence>
          </div>
        </div>
      </MotionChatStepCard>
    )
  }),
)

UserQuestion.displayName = "UserQuestion"

function isEditableEventTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  return Boolean(target.closest("input, textarea, select, [contenteditable]:not([contenteditable='false'])"))
}
