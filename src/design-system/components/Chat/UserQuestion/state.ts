export type UserQuestionSelectedAnswers = Record<string, string[]>

export interface UserQuestionStateQuestion {
  question: string
  multiSelect?: boolean
}

export interface UserQuestionAnswerState {
  answers: UserQuestionSelectedAnswers
  customInputs: Record<string, string>
}

export interface UpdateAnswersForOptionClickInput {
  state: UserQuestionAnswerState
  question: UserQuestionStateQuestion
  optionLabel: string
}

export interface UpdateCustomInputInput {
  state: UserQuestionAnswerState
  question: UserQuestionStateQuestion
  value: string
}

export interface SkipUserQuestionInput {
  state: UserQuestionAnswerState
  question: UserQuestionStateQuestion
}

export interface FormatUserQuestionAnswersInput {
  questions: UserQuestionStateQuestion[]
  answers: UserQuestionSelectedAnswers
  customInputs: Record<string, string>
}

const NO_PREFERENCE_VALUE = "[No preference]"

function getActiveAnswerParts(
  question: UserQuestionStateQuestion,
  selected: string[],
  customInput: string | undefined,
): string[] {
  const trimmedCustomInput = customInput?.trim()

  if (question.multiSelect) {
    return trimmedCustomInput ? [...selected, trimmedCustomInput] : selected
  }

  if (selected.length > 0) {
    return selected
  }

  return trimmedCustomInput ? [trimmedCustomInput] : []
}

export function updateAnswersForOptionClick({
  state,
  question,
  optionLabel,
}: UpdateAnswersForOptionClickInput): UserQuestionAnswerState {
  const { answers } = state
  const currentAnswers = (answers[question.question] || []).filter(
    (answer) => answer !== NO_PREFERENCE_VALUE,
  )

  if (question.multiSelect) {
    if (currentAnswers.includes(optionLabel)) {
      return {
        ...state,
        answers: {
          ...answers,
          [question.question]: currentAnswers.filter((label) => label !== optionLabel),
        },
      }
    }

    return {
      ...state,
      answers: {
        ...answers,
        [question.question]: [...currentAnswers, optionLabel],
      },
    }
  }

  if (currentAnswers.includes(optionLabel)) {
    return {
      ...state,
      answers: {
        ...answers,
        [question.question]: [],
      },
    }
  }

  return {
    ...state,
    answers: {
      ...answers,
      [question.question]: [optionLabel],
    },
  }
}

export function updateCustomInput({
  state,
  question,
  value,
}: UpdateCustomInputInput): UserQuestionAnswerState {
  const hasCustomInput = Boolean(value.trim())
  const customInputs = {
    ...state.customInputs,
    [question.question]: value,
  }

  if (question.multiSelect || !hasCustomInput) {
    return {
      ...state,
      answers: hasCustomInput
        ? {
            ...state.answers,
            [question.question]: (state.answers[question.question] || []).filter(
              (answer) => answer !== NO_PREFERENCE_VALUE,
            ),
          }
        : state.answers,
      customInputs,
    }
  }

  return {
    answers: {
      ...state.answers,
      [question.question]: [],
    },
    customInputs,
  }
}

export function skipUserQuestion({
  state,
  question,
}: SkipUserQuestionInput): UserQuestionAnswerState {
  return {
    answers: {
      ...state.answers,
      [question.question]: [NO_PREFERENCE_VALUE],
    },
    customInputs: {
      ...state.customInputs,
      [question.question]: "",
    },
  }
}

export function formatUserQuestionAnswers({
  questions,
  answers,
  customInputs,
}: FormatUserQuestionAnswersInput): Record<string, string> {
  const formattedAnswers: Record<string, string> = {}

  for (const question of questions) {
    const selected = answers[question.question] || []
    const parts = getActiveAnswerParts(
      question,
      selected,
      customInputs[question.question],
    )

    if (parts.length > 0) {
      formattedAnswers[question.question] = parts.join(', ')
    }
  }

  return formattedAnswers
}

export function hasUserQuestionAnswer(
  question: UserQuestionStateQuestion,
  answers: UserQuestionSelectedAnswers,
  customInputs: Record<string, string>,
): boolean {
  return getActiveAnswerParts(
    question,
    (answers[question.question] || []).filter((answer) => answer !== NO_PREFERENCE_VALUE),
    customInputs[question.question],
  ).length > 0
}

export function isUserQuestionComplete(
  question: UserQuestionStateQuestion,
  answers: UserQuestionSelectedAnswers,
  customInputs: Record<string, string>,
): boolean {
  return (
    (answers[question.question] || []).includes(NO_PREFERENCE_VALUE) ||
    hasUserQuestionAnswer(question, answers, customInputs)
  )
}

export function isCustomInputAnswerActive(
  question: UserQuestionStateQuestion,
  answers: UserQuestionSelectedAnswers,
  customInputs: Record<string, string>,
): boolean {
  const customInput = customInputs[question.question]?.trim()
  if (!customInput) return false

  return question.multiSelect || (answers[question.question] || []).length === 0
}
