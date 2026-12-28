/**
 * [INPUT]: 当前问题、选中、推荐、可选单选前导图标、选项确认后的实际去向和焦点重置状态、选项操作
 * [OUTPUT]: Ask User Question 的可键盘上下浏览选项列表，以 Checkbox 表达多选状态，单行选项按描述、推荐标签、label 的顺序收缩并为截断文本提供 Tooltip
 * [POS]: components/Chat/UserQuestion - UserQuestion 的纯展示子组件
 */
import { QoderArrowRightLine, QoderCheckLine, QoderCornerDownLeftLine } from "@ali/qoder-icon"
import { clsx } from "clsx"
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react"
import type { ReactNode } from "react"
import type { KeyboardEvent } from "react"
import { Checkbox } from "../../Checkbox"
import { ChatStepCard } from "../ChatStepCard"
import type { UserQuestionItem, UserQuestionLabels, UserQuestionOption } from "./index"
import { UserQuestionOverflowText } from "./UserQuestionOverflowText"

type Option = UserQuestionOption & { readonly value?: string }
type Question = Omit<UserQuestionItem, "options"> & { readonly options: readonly Option[] }
const labelValue = (option: Option) => option.label

export interface UserQuestionOptionsProps {
  embedded?: boolean
  density?: "compact"
  getOptionValue?: (option: Option) => string
  question: Question
  selectedAnswers: readonly string[]
  recommendedLabels: ReadonlySet<string>
  labels: Pick<Required<UserQuestionLabels>, "recommend">
  isSubmitting: boolean
  willSubmitOnSelect: boolean
  hasCustomInput: boolean
  /** 单选题的 Custom 输入已有有效内容；开启时降低预设选项权重。 */
  customInputHasValue?: boolean
  singleSelectLeadingIcon?: ReactNode
  /** 按选项提供单选前导图标；缺失项回落到 singleSelectLeadingIcon。 */
  singleSelectLeadingIcons?: readonly ReactNode[]
  /** 选项标题与说明的排版；UserQuestion 默认保持同行展示。 */
  optionContentLayout?: "inline" | "stacked"
  focusKey: string
  onSelect: (value: string, interaction: "pointer" | "keyboard") => void
  onContinue: (value: string, interaction: "pointer" | "keyboard") => void
  onFocusCustomInput: () => void
}

export interface UserQuestionOptionsHandle {
  clearActiveOption: () => void
  focusFirstOption: () => void
  focusLastOption: () => void
}

export const UserQuestionOptions = forwardRef<UserQuestionOptionsHandle, UserQuestionOptionsProps>(function UserQuestionOptions({
  question,
  embedded = false,
  density,
  getOptionValue = labelValue,
  selectedAnswers,
  recommendedLabels,
  labels,
  isSubmitting,
  willSubmitOnSelect,
  hasCustomInput,
  customInputHasValue = false,
  singleSelectLeadingIcon,
  singleSelectLeadingIcons,
  optionContentLayout = "inline",
  focusKey,
  onSelect,
  onContinue,
  onFocusCustomInput,
}, ref) {
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([])
  const [activeOptionIndex, setActiveOptionIndex] = useState(() =>
    getInitialActiveOptionIndex(question, selectedAnswers, recommendedLabels, getOptionValue),
  )
  const [hoveredOptionIndex, setHoveredOptionIndex] = useState<number | null>(null)
  const [keyboardVisualActive, setKeyboardVisualActive] = useState(true)
  const shouldDeemphasizeOptions = !question.multiSelect && customInputHasValue

  const focusOptionAtIndex = useCallback(
    (nextIndex: number) => {
      const optionCount = question.options.length
      if (optionCount === 0) return

      const normalizedIndex = (nextIndex + optionCount) % optionCount
      setKeyboardVisualActive(true)
      setActiveOptionIndex(normalizedIndex)
      const optionElement = optionRefs.current[normalizedIndex]
      optionElement?.focus()
      optionElement?.scrollIntoView?.({ block: "nearest" })
    },
    [question.options.length],
  )

  const clearActiveOption = useCallback(() => {
    setActiveOptionIndex(-1)
    setHoveredOptionIndex(null)
    setKeyboardVisualActive(false)
  }, [])

  useImperativeHandle(
    ref,
    () => ({
      clearActiveOption,
      focusFirstOption: () => focusOptionAtIndex(0),
      focusLastOption: () => focusOptionAtIndex(question.options.length - 1),
    }),
    [clearActiveOption, focusOptionAtIndex, question.options.length],
  )

  useEffect(() => {
    const nextActiveOptionIndex = getInitialActiveOptionIndex(question, selectedAnswers, recommendedLabels, getOptionValue)
    setActiveOptionIndex(nextActiveOptionIndex)
    setHoveredOptionIndex(null)
    setKeyboardVisualActive(true)
    if (!isSubmitting && nextActiveOptionIndex >= 0) {
      optionRefs.current[nextActiveOptionIndex]?.focus()
    }
    // focusKey 表示当前题和整次工具交互的焦点边界；选中变化不应抢回用户正在移动的焦点。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusKey])

  const handleOptionKeyDown = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>, optionIndex: number, value: string) => {
      if (isSubmitting) return

      if (event.key === "ArrowDown") {
        event.preventDefault()
        if (hasCustomInput && optionIndex === question.options.length - 1) {
          clearActiveOption()
          onFocusCustomInput()
          return
        }
        focusOptionAtIndex(optionIndex + 1)
        return
      }

      if (event.key === "ArrowUp") {
        event.preventDefault()
        if (hasCustomInput && optionIndex === 0) {
          clearActiveOption()
          onFocusCustomInput()
          return
        }
        focusOptionAtIndex(optionIndex - 1)
        return
      }

      if (event.key === "Home") {
        event.preventDefault()
        focusOptionAtIndex(0)
        return
      }

      if (event.key === "End") {
        event.preventDefault()
        focusOptionAtIndex(question.options.length - 1)
        return
      }

      if (event.key !== "Enter" && event.key !== " ") return

      event.preventDefault()
      if (question.multiSelect) {
        if (event.key !== " ") return
        onSelect(value, "keyboard")
        return
      }

      onContinue(value, "keyboard")
    },
    [
      clearActiveOption,
      focusOptionAtIndex,
      hasCustomInput,
      isSubmitting,
      onContinue,
      onFocusCustomInput,
      onSelect,
      question.multiSelect,
      question.options.length,
    ],
  )

  const handlePointerEnterOption = useCallback((optionIndex: number) => {
    setKeyboardVisualActive(false)
    setHoveredOptionIndex(optionIndex)
  }, [])

  return (
    <ChatStepCard.Options
      presentation={embedded ? "embedded" : "card"}
      className={density === "compact" ? clsx("!pb-1", !embedded && "!px-2") : undefined}
      role="listbox"
      aria-multiselectable={question.multiSelect || undefined}
      onPointerLeave={() => setHoveredOptionIndex(null)}
    >
      {question.options.map((option, optionIndex) => {
        const value = getOptionValue(option)
        const selected = selectedAnswers.includes(value)
        const recommended = recommendedLabels.has(option.label)
        const keyboardActive = activeOptionIndex === optionIndex
        const hoverActive = hoveredOptionIndex === optionIndex
        const visuallyActive = hoverActive || (keyboardVisualActive && keyboardActive)
        const showKeyboardActiveBackground = keyboardVisualActive && keyboardActive
        const hasDescription = Boolean(option.description)
        const hasSupplementalContent = recommended || hasDescription
        return (
          <ChatStepCard.Option
            key={value}
            presentation={embedded ? "embedded" : "card"}
            selected={!question.multiSelect && selected}
            highlighted={showKeyboardActiveBackground}
            className={clsx(
              !embedded && density === "compact" && "!min-h-9",
              shouldDeemphasizeOptions && "opacity-60 hover:opacity-100 focus-within:opacity-100",
            )}
            onPointerLeave={() => setHoveredOptionIndex(null)}
            onPointerEnter={() => handlePointerEnterOption(optionIndex)}
            data-visual-state={selected ? "selected" : visuallyActive ? "active" : "idle"}
            data-custom-input-active={shouldDeemphasizeOptions ? "true" : "false"}
          >
            {question.multiSelect ? (
              <Checkbox
                checked={selected}
                tabIndex={-1}
                aria-hidden
                className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2"
              />
            ) : null}
            <button
              ref={(element) => {
                optionRefs.current[optionIndex] = element
              }}
              type="button"
              role="option"
              aria-selected={selected}
              tabIndex={keyboardActive ? 0 : -1}
              className={clsx(
                "flex min-w-0 flex-1 cursor-pointer items-center rounded-[inherit] text-left focus-visible:outline-none",
                density === "compact" ? "gap-2 py-1" : "gap-3 py-2",
                question.multiSelect && "pl-7",
              )}
              disabled={isSubmitting}
              onClick={(event) => {
                setActiveOptionIndex(optionIndex)
                if (question.multiSelect) {
                  onSelect(value, event.detail > 0 ? "pointer" : "keyboard")
                  return
                }
                onContinue(value, event.detail > 0 ? "pointer" : "keyboard")
              }}
              onKeyDown={(event) => handleOptionKeyDown(event, optionIndex, value)}
            >
              {!question.multiSelect ? (
                <ChatStepCard.Leading data-slot="user-question-option-leading" selected={selected} className={density === "compact" ? "!size-5" : undefined}>
                  {singleSelectLeadingIcons?.[optionIndex] ?? singleSelectLeadingIcon ?? optionIndex + 1}
                </ChatStepCard.Leading>
              ) : null}
              {optionContentLayout === "stacked" ? (
                <span className="flex min-w-0 flex-1 flex-col overflow-hidden">
                  <span className="flex min-w-0 items-center gap-2 overflow-hidden">
                    <UserQuestionOverflowText
                      className="min-w-0 flex-1"
                      textClassName="w-full text-[13px] font-medium leading-5 text-text"
                      dataSlot="user-question-option-label"
                    >
                      {option.label}
                    </UserQuestionOverflowText>
                    {recommended ? (
                      <UserQuestionOverflowText
                        className="min-w-8 flex-[0_10000_auto]"
                        textClassName="w-full rounded-full bg-fill-secondary px-2 py-0.5 text-[11px] leading-4 text-text-secondary"
                        dataSlot="user-question-option-recommendation"
                      >
                        {labels.recommend}
                      </UserQuestionOverflowText>
                    ) : null}
                  </span>
                  {option.description ? (
                    <UserQuestionOverflowText
                      className="min-w-0"
                      textClassName="w-full text-[12px] leading-4 text-text-tertiary"
                      dataSlot="user-question-option-description"
                    >
                      {option.description}
                    </UserQuestionOverflowText>
                  ) : null}
                </span>
              ) : (
                <span className="flex min-w-0 flex-1 items-baseline gap-2 overflow-hidden">
                  {/* flex-shrink 会按内容基准尺寸加权，数量级隔离可避免后序内容因亚像素分摊而提前截断。 */}
                  <UserQuestionOverflowText
                    className={hasSupplementalContent ? "min-w-0 flex-[0_1_auto]" : "min-w-0 flex-1"}
                    textClassName="w-full text-[13px] font-medium leading-5 text-text"
                    dataSlot="user-question-option-label"
                  >
                    {option.label}
                  </UserQuestionOverflowText>
                  {recommended ? (
                    <UserQuestionOverflowText
                      className="min-w-8 flex-[0_10000_auto]"
                      textClassName="w-full rounded-full bg-fill-secondary px-2 py-0.5 text-[11px] leading-4 text-text-secondary"
                      dataSlot="user-question-option-recommendation"
                    >
                      {labels.recommend}
                    </UserQuestionOverflowText>
                  ) : null}
                  {option.description ? (
                    <UserQuestionOverflowText
                      className="min-w-12 flex-[1_100000000_auto]"
                      textClassName="w-full text-[13px] leading-5 text-text-tertiary"
                      dataSlot="user-question-option-description"
                    >
                      {option.description}
                    </UserQuestionOverflowText>
                  ) : null}
                </span>
              )}
            </button>
            {!question.multiSelect ? (
              <span
                className={clsx(
                  "flex size-7 shrink-0 items-center justify-center transition-opacity duration-150",
                  selected
                    ? "text-primary opacity-100"
                    : "text-text-tertiary opacity-0 group-hover:opacity-100",
                  !selected && visuallyActive && "opacity-100",
                )}
                aria-hidden
                data-action={!selected ? (willSubmitOnSelect ? "submit" : "continue") : undefined}
                data-state={selected ? "selected" : visuallyActive ? "active" : "idle"}
              >
                {selected ? (
                  <QoderCheckLine className="size-4" />
                ) : willSubmitOnSelect ? (
                  <QoderCornerDownLeftLine className="size-4" />
                ) : (
                  <QoderArrowRightLine className="size-4" />
                )}
              </span>
            ) : null}
          </ChatStepCard.Option>
        )
      })}
    </ChatStepCard.Options>
  )
})

function getInitialActiveOptionIndex(
  question: Question,
  selectedAnswers: readonly string[],
  recommendedLabels: ReadonlySet<string>,
  getOptionValue: (option: Option) => string,
) {
  if (question.options.length === 0) return -1

  const selectedOptionIndex = question.options.findIndex(option => selectedAnswers.includes(getOptionValue(option)))
  if (selectedOptionIndex >= 0) return selectedOptionIndex

  const recommendedOptionIndex = question.options.findIndex((option) => recommendedLabels.has(option.label))
  if (recommendedOptionIndex >= 0) return recommendedOptionIndex

  return 0
}
