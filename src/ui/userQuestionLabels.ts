import type { UserQuestionLabels } from "@qoder-space/design-system"
import type { StudioLocale } from "./types"

type QuestionCopyTable = {
  multiSelect: string
  singleSelect: string
  questionHeader: string
  skipAll: string
  continue: string
  submit: string
  sending: string
  customInputPlaceholder: string
  customInputSelectionHint: string
  recommend: string
  previousQuestion: string
  nextQuestion: string
  collapse: string
  expand: string
  moreActions: string
  stop: string
  stopping: string
  collapsedTitle: (count: number) => string
}

const QUESTION_COPY: Record<StudioLocale, QuestionCopyTable> = {
  zh: {
    multiSelect: "可多选",
    singleSelect: "单选",
    questionHeader: "Agent 想确认",
    skipAll: "无偏好",
    continue: "下一题",
    submit: "发送答案",
    sending: "正在发送…",
    customInputPlaceholder: "输入其他答案",
    customInputSelectionHint: "输入内容后自动选中",
    recommend: "推荐",
    previousQuestion: "上一题",
    nextQuestion: "下一题",
    collapse: "收起问题",
    expand: "展开问题",
    moreActions: "更多操作",
    stop: "停止生成",
    stopping: "正在停止…",
    collapsedTitle: (count) => `有 ${count} 个问题待你回应`,
  },
  en: {
    multiSelect: "Multiple choices",
    singleSelect: "Single choice",
    questionHeader: "Agent wants to confirm",
    skipAll: "No preference",
    continue: "Next question",
    submit: "Send answer",
    sending: "Sending…",
    customInputPlaceholder: "Enter another answer",
    customInputSelectionHint: "Enter content to select automatically",
    recommend: "Recommended",
    previousQuestion: "Previous question",
    nextQuestion: "Next question",
    collapse: "Collapse question",
    expand: "Expand question",
    moreActions: "More actions",
    stop: "Stop response",
    stopping: "Stopping…",
    collapsedTitle: (count) =>
      count === 1 ? "1 question awaiting your response" : `${count} questions awaiting your response`,
  },
  "zh-HK": {
    multiSelect: "可多選",
    singleSelect: "單選",
    questionHeader: "Agent 想確認",
    skipAll: "無偏好",
    continue: "下一題",
    submit: "發送答案",
    sending: "正在發送…",
    customInputPlaceholder: "輸入其他答案",
    customInputSelectionHint: "輸入內容後自動選取",
    recommend: "推薦",
    previousQuestion: "上一題",
    nextQuestion: "下一題",
    collapse: "收起問題",
    expand: "展開問題",
    moreActions: "更多操作",
    stop: "停止生成",
    stopping: "正在停止…",
    collapsedTitle: (count) => `有 ${count} 個問題待你回應`,
  },
  "ko-KR": {
    multiSelect: "복수 선택",
    singleSelect: "단일 선택",
    questionHeader: "에이전트가 확인을 요청합니다",
    skipAll: "선호 사항 없음",
    continue: "다음 질문",
    submit: "답변 보내기",
    sending: "보내는 중…",
    customInputPlaceholder: "다른 답변 입력",
    customInputSelectionHint: "내용을 입력하면 자동으로 선택됩니다",
    recommend: "추천",
    previousQuestion: "이전 질문",
    nextQuestion: "다음 질문",
    collapse: "질문 접기",
    expand: "질문 펼치기",
    moreActions: "추가 작업",
    stop: "응답 중지",
    stopping: "중지 중…",
    collapsedTitle: (count) => `답변을 기다리는 질문 ${count}개`,
  },
}

/** 同步与异步提问复用同一组 Qoder Desktop 端上文案；特定状态由调用方覆盖。 */
export function createUserQuestionLabels(locale: StudioLocale, count: number): UserQuestionLabels {
  const copy = QUESTION_COPY[locale] ?? QUESTION_COPY.zh
  return {
    questionHeader: copy.questionHeader,
    singleSelect: copy.singleSelect,
    multiSelect: copy.multiSelect,
    skipAll: copy.skipAll,
    submit: copy.submit,
    sending: copy.sending,
    continue: copy.continue,
    previousQuestion: copy.previousQuestion,
    nextQuestion: copy.nextQuestion,
    customInputSelectionHint: copy.customInputSelectionHint,
    customInputPlaceholder: copy.customInputPlaceholder,
    recommend: copy.recommend,
    collapse: copy.collapse,
    moreActions: copy.moreActions,
    stop: copy.stop,
    stopping: copy.stopping,
    expand: copy.expand,
    collapsedTitle: copy.collapsedTitle(count),
  }
}
