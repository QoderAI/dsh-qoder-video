import { useCallback, useRef, useState, type SetStateAction } from "react"
import type { UserQuestionAnswerState } from "./state"

export interface UserQuestionDraft {
  readonly questionIndex: number
  readonly answerState: UserQuestionAnswerState
}

export interface UserQuestionDraftStorage {
  read(): UserQuestionDraft | undefined
  write(draft: UserQuestionDraft): void
}

const emptyDraft: UserQuestionDraft = { questionIndex: 0, answerState: { answers: {}, customInputs: {} } }

export function measureUserQuestionDraft(draft: UserQuestionDraft): number {
  let characters = 0
  for (const [question, values] of Object.entries(draft.answerState.answers)) {
    characters += question.length
    for (const value of values) characters += value.length
  }
  for (const [question, value] of Object.entries(draft.answerState.customInputs)) {
    characters += question.length + value.length
  }
  return characters
}

export function useUserQuestionDraft(storage: UserQuestionDraftStorage | undefined) {
  const [draft, setDraft] = useState(() => storage?.read() ?? emptyDraft)
  const latest = useRef(draft)
  const resetDraft = () => {
    latest.current = storage?.read() ?? emptyDraft
    setDraft(latest.current)
  }
  const update = useCallback((apply: (draft: UserQuestionDraft) => UserQuestionDraft) => {
    const next = apply(latest.current)
    latest.current = next
    setDraft(next)
    // 同一个操作可连续更新答案和题号，两次更新都以最新草稿为准。
    storage?.write(next)
  }, [storage])
  const setCurrentQuestionIndex = useCallback((questionIndex: number) => {
    update(draft => ({ ...draft, questionIndex }))
  }, [update])
  const setAnswerState = useCallback((change: SetStateAction<UserQuestionAnswerState>) => {
    update(draft => ({
      ...draft,
      answerState: typeof change === "function" ? change(draft.answerState) : change,
    }))
  }, [update])
  return { draft, setCurrentQuestionIndex, setAnswerState, resetDraft }
}
