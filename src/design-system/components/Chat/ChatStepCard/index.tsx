/**
 * [INPUT]: 对话步骤内容、页码、选项强调状态和操作
 * [OUTPUT]: 问答和分步确认共用的卡片外框、翻页、选项表面与操作区
 * [POS]: components/Chat/ChatStepCard
 */
import { QoderArrowLeftSLine, QoderArrowRightSLine } from "@ali/qoder-icon"
import { clsx } from "clsx"
import { forwardRef, type ButtonHTMLAttributes, type ComponentProps, type HTMLAttributes, type MouseEventHandler } from "react"
import { IconButton } from "../../IconButton"

type StepCardPresentation = { presentation?: "card" | "embedded" }

export type ChatStepCardProps = ComponentProps<"section"> & StepCardPresentation

const ChatStepCardRoot = forwardRef<HTMLElement, Omit<ChatStepCardProps, "ref">>(function ChatStepCardRoot(
  { presentation = "card", className, ...props }, ref,
) {
  return <section ref={ref} className={clsx(
    presentation === "embedded"
      ? "min-w-0"
      : "overflow-hidden rounded-[28px] border border-border-tertiary bg-bg-base shadow-[0_10px_32px_-20px_var(--color-shadow-lg)] [corner-shape:squircle]",
    className,
  )} {...props} />
})

function Header({ presentation = "card", collapsed, className, ...props }: HTMLAttributes<HTMLElement> & StepCardPresentation & {
  collapsed?: boolean
}) {
  return <header className={clsx(
    "flex items-center gap-4",
    presentation === "embedded" ? "min-h-8 pb-2" : "min-h-[52px] px-5",
    presentation !== "embedded" && (collapsed ? "py-2" : "pb-2 pt-3"),
    className,
  )} {...props} />
}

const Title = forwardRef<HTMLHeadingElement, HTMLAttributes<HTMLHeadingElement> & { compact?: boolean }>(function Title(
  { compact, className, ...props }, ref,
) {
  return <h2 ref={ref} className={clsx("min-w-0 font-medium leading-5 text-text", compact ? "text-[13px]" : "text-[14px]", className)} {...props} />
})

export interface ChatStepCardPaginationProps {
  current: number
  total: number
  progressLabel?: string
  previousLabel: string
  nextLabel: string
  onPrevious?: MouseEventHandler<HTMLButtonElement>
  onNext?: MouseEventHandler<HTMLButtonElement>
}

function Pagination({ current, total, progressLabel, previousLabel, nextLabel, onPrevious, onNext }: ChatStepCardPaginationProps) {
  return <div className="flex shrink-0 items-center gap-1 text-text-tertiary">
    {total > 1 ? <IconButton size="sm" variant="ghost" type="button" aria-label={previousLabel}
      icon={<QoderArrowLeftSLine className="size-4" aria-hidden />} disabled={current <= 1 || !onPrevious} onClick={onPrevious} /> : null}
    <span role="status" className="min-w-8 text-center text-xs leading-4">
      {progressLabel ? <span className="sr-only">{progressLabel}</span> : null}
      <span aria-hidden={progressLabel ? true : undefined}>{current}/{total}</span>
    </span>
    {total > 1 ? <IconButton size="sm" variant="ghost" type="button" aria-label={nextLabel}
      icon={<QoderArrowRightSLine className="size-4" aria-hidden />} disabled={current >= total || !onNext} onClick={onNext} /> : null}
  </div>
}

function Options({ presentation = "card", className, ...props }: HTMLAttributes<HTMLDivElement> & StepCardPresentation) {
  return <div className={clsx(
    "max-h-[min(42vh,320px)] space-y-1 overflow-y-auto pb-2",
    presentation === "embedded" ? "-mx-2" : "px-3",
    className,
  )} {...props} />
}

function optionSurface(presentation: StepCardPresentation["presentation"]) {
  return clsx(
    "group relative flex items-center gap-2 px-2 transition-[background-color,opacity] duration-[120ms] ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none",
    presentation === "embedded" ? "min-h-10 rounded-lg" : "min-h-12 squircle-2xl",
  )
}

function Option({ as: Element = "div", presentation, selected, highlighted, highlightOnFocus, interactive = true, className, ...props }:
  HTMLAttributes<HTMLElement> & StepCardPresentation & {
    as?: "div" | "label"
    selected?: boolean
    highlighted?: boolean
    highlightOnFocus?: boolean
    interactive?: boolean
  },
) {
  return <Element className={clsx(
    optionSurface(presentation),
    selected ? "bg-fill-tertiary" : [
      interactive && "hover:bg-fill-quaternary",
      highlighted && "bg-fill-quaternary",
      highlightOnFocus && "has-[:focus-visible]:bg-fill-quaternary",
    ],
    className,
  )} {...props} />
}

const Action = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & StepCardPresentation>(function Action(
  { presentation, className, type = "button", disabled, ...props }, ref,
) {
  return <button type={type} ref={ref} disabled={disabled} className={clsx(
    optionSurface(presentation),
    "w-full py-2 text-left focus-visible:outline-none",
    disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer hover:bg-fill-quaternary focus-visible:bg-fill-quaternary",
    className,
  )} {...props} />
})

function Leading({ selected, className, ...props }: HTMLAttributes<HTMLSpanElement> & { selected?: boolean }) {
  return <span className={clsx(
    "flex size-7 shrink-0 items-center justify-center rounded-full border text-xs leading-4",
    selected ? "border-border-secondary bg-bg-elevated text-text" : "border-border-tertiary bg-fill-quaternary text-text-tertiary",
    className,
  )} {...props} />
}

function Footer({ presentation = "card", className, ...props }: HTMLAttributes<HTMLElement> & StepCardPresentation) {
  return <footer className={clsx(
    "flex items-center gap-2",
    presentation === "embedded" ? "min-h-10" : "min-h-14 pb-3 pl-3 pr-4 pt-0",
    className,
  )} {...props} />
}

/** 只提供步骤卡片的展示结构；问答和分步确认分别拥有自己的提交与导航状态。 */
export const ChatStepCard = Object.assign(ChatStepCardRoot, { Header, Title, Pagination, Options, Option, Action, Leading, Footer })
