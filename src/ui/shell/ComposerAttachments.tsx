import { useCallback, useLayoutEffect, useRef, useState, type ReactNode } from "react"
import { QoderCloseLine, QoderImageLine, QoderWindowLine } from "@ali/qoder-icon"
import { motion, useReducedMotion } from "framer-motion"
import {
  Button,
  cn,
  IconButton,
  Kbd,
  Tooltip,
  type ButtonProps,
  type ThemeMode,
} from "@qoder-space/design-system"

export type SuggestionMotion = "idle" | { readonly phase: "enter" | "exit"; readonly durationMs: number }

/** 行内引用由编辑器外层统一对齐，标签本身沿用正文的字体。 */
export function composerInlineTagPresentation(
  tag: ButtonProps["children"],
  action?: Pick<ButtonProps, "onClick" | "onMouseDown" | "onKeyDown" | "aria-label">,
) {
  return {
    className: "relative -top-px mx-0.5 inline-block max-w-full align-middle",
    render: action ? (
      <Button size="custom" variant="text" rounded="none" {...action}>
        {tag}
      </Button>
    ) : (
      tag
    ),
  }
}

/** 只在轮播切换期间拆分字素，静止时恢复普通文本，保持原来的折行和键帽位置。 */
function FadingSuggestion({ text, motion: motionState }: { text: string; motion: SuggestionMotion }) {
  const label = useRef<HTMLSpanElement>(null)
  const shortcut = useRef<HTMLSpanElement>(null)
  const phase = motionState === "idle" ? "idle" : motionState.phase
  const durationMs = motionState === "idle" ? 0 : motionState.durationMs

  useLayoutEffect(() => {
    if (
      phase === "idle" ||
      !label.current ||
      !shortcut.current ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return
    }
    const letters = Array.from(label.current.querySelectorAll<HTMLElement>("[data-suggestion-letter]"))
    const duration = durationMs * 0.46
    const step = (durationMs - duration) / Math.max(1, letters.length)
    const order: HTMLElement[] = [...letters, shortcut.current]
    if (phase === "exit") order.reverse()
    const animations = order.map((node, index) =>
      node.animate(
        [
          { opacity: 0, filter: "blur(3px)" },
          { opacity: node === shortcut.current ? 0.6 : 1, filter: "blur(0px)" },
        ],
        {
          duration,
          delay: step * index,
          direction: phase === "enter" ? "normal" : "reverse",
          easing: "cubic-bezier(0.42, 0, 0.58, 1)",
          fill: "both",
        },
      ),
    )
    return () => animations.forEach((animation) => animation.cancel())
  }, [text, phase, durationMs])

  // 让最后一个词、标点和快捷键一起折行，切换期间沿用同一排版。
  const words = new Intl.Segmenter(undefined, { granularity: "word" }).segment(text)
  const split = Array.from(words).findLast((word) => word.isWordLike)?.index ?? text.length
  const glyphs = phase === "idle" ? null : new Intl.Segmenter(undefined, { granularity: "grapheme" })
  const render = (part: string) =>
    glyphs
      ? Array.from(glyphs.segment(part), ({ segment, index }) => (
          <span key={index} data-suggestion-letter>
            {segment}
          </span>
        ))
      : part

  return (
    <span ref={label} className="line-clamp-2" data-chat-composer-prompt-suggestion aria-hidden="true">
      {render(text.slice(0, split))}
      <span className="whitespace-nowrap">
        {render(text.slice(split))}
        <Kbd ref={shortcut} variant="light" className="relative -top-px ml-1 align-middle opacity-60">
          Tab
        </Kbd>
      </span>
    </span>
  )
}

export function ComposerPlaceholder({
  suggestion,
  suggestionMotion,
  className,
  children,
}: {
  readonly suggestion?: string
  readonly suggestionMotion?: SuggestionMotion
  readonly className?: string
  readonly children?: ReactNode
}) {
  return (
    <div
      className={cn(
        "pointer-events-none absolute inset-0 overflow-hidden whitespace-pre-wrap text-text-quaternary",
        className,
      )}
      aria-hidden={!suggestion}
      role={suggestion ? "note" : undefined}
      aria-label={suggestion ? `${suggestion} · Tab` : undefined}
      data-chat-composer-placeholder
    >
      {suggestion ? (
        suggestionMotion ? (
          <FadingSuggestion text={suggestion} motion={suggestionMotion} />
        ) : (
          <span className="flex items-baseline-last gap-1" data-chat-composer-prompt-suggestion>
            <span className="min-w-0 line-clamp-2">{suggestion}</span>
            <Kbd variant="light" className="shrink-0 opacity-60">
              Tab
            </Kbd>
          </span>
        )
      ) : (
        children
      )}
    </div>
  )
}

export function ChatImageAttachmentThumbnail({
  name,
  src,
  tooltipContent,
  disabled = false,
  uploading = false,
  removeLabel,
  previewLabel,
  onOpen,
  onRemove,
}: {
  readonly name: string
  readonly src?: string | null
  readonly tooltipContent?: string
  readonly disabled?: boolean
  readonly uploading?: boolean
  readonly removeLabel: string
  readonly previewLabel?: string
  readonly onOpen?: () => void
  readonly onRemove?: () => void
}) {
  const [loadFailed, setLoadFailed] = useState(false)
  const shellClassName = `size-14 squircle-xl relative block overflow-hidden border border-border-tertiary bg-bg-spotlight p-0 text-text-tertiary shadow-none transition-colors ${
    disabled || uploading ? "opacity-60" : ""
  } ${onOpen && !disabled ? "cursor-zoom-in hover:border-border-secondary hover:bg-bg-hover focus-visible:bg-bg-hover" : ""}`

  const imageContent =
    src && !loadFailed ? (
      <img
        key={src}
        src={src}
        onError={() => setLoadFailed(true)}
        alt={name}
        className="size-full object-cover"
      />
    ) : (
      <span className="flex size-full flex-col items-center justify-center gap-1">
        <QoderImageLine size={20} aria-hidden />
      </span>
    )

  const thumbnail = (
    <span className="group/attachment-thumbnail relative block shrink-0">
      {onOpen && !disabled ? (
        <Button
          type="button"
          variant="ghost"
          size="custom"
          rounded="none"
          aria-label={previewLabel ?? name}
          className={shellClassName}
          onClick={onOpen}
        >
          {imageContent}
        </Button>
      ) : (
        <span className={shellClassName}>{imageContent}</span>
      )}
      {onRemove ? (
        <IconButton
          type="button"
          variant="secondary"
          size="sm"
          icon={<QoderCloseLine size={14} aria-hidden />}
          aria-label={removeLabel}
          className="absolute -right-1.5 -top-1.5 h-5 w-5 bg-bg-container text-text opacity-0 shadow-sm hover:bg-bg-elevated group-hover/attachment-thumbnail:opacity-100 group-focus-within/attachment-thumbnail:opacity-100 focus-visible:opacity-100"
          onClick={(event) => {
            event.stopPropagation()
            onRemove()
          }}
        />
      ) : null}
    </span>
  )

  return (
    <Tooltip content={tooltipContent ?? name} placement="top">
      {thumbnail}
    </Tooltip>
  )
}

function WebsiteIllustration({ coverSrc, isHovered }: { coverSrc?: string; isHovered: boolean }) {
  const [failed, setFailed] = useState(false)
  const reduceMotion = useReducedMotion()
  const angle = isHovered && !reduceMotion ? -4 : 0
  const transition = { duration: reduceMotion ? 0 : 0.2, ease: [0.2, 0.8, 0.2, 1] as const }
  return (
    <div className="flex h-full w-14 shrink-0 items-center justify-center" aria-hidden>
      <motion.div
        initial={false}
        animate={{ rotate: angle }}
        transition={transition}
        className="relative flex size-10 items-center justify-center overflow-hidden rounded border border-border-tertiary bg-mauve-bg text-text-tertiary"
        style={{
          boxShadow:
            "0 4px 6px var(--color-shadow-xs), 0 2px 4px color-mix(in srgb, var(--color-shadow-xs) 50%, transparent)",
        }}
      >
        {coverSrc && !failed ? (
          <img
            src={coverSrc}
            alt=""
            className="absolute left-1/2 top-1/2 h-auto min-h-full w-20 max-w-none -translate-x-1/2 -translate-y-1/2 object-cover"
            referrerPolicy="no-referrer"
            draggable={false}
            onError={() => setFailed(true)}
          />
        ) : (
          <QoderWindowLine size={20} aria-hidden />
        )}
      </motion.div>
    </div>
  )
}

export function TemplateAttachmentCard({
  title,
  coverSrc,
  subtitle,
  error,
  disabled,
  removeLabel,
  onClick,
  onRemove,
}: {
  readonly title: string
  readonly coverSrc?: string
  readonly subtitle?: string
  readonly error?: string
  readonly disabled?: boolean
  readonly removeLabel: string
  readonly onClick?: () => void
  readonly onRemove?: () => void
}) {
  const [isHovered, setIsHovered] = useState(false)
  return (
    <Tooltip content={error ?? title} placement="top" triggerAs="div">
      <div
        className={cn("group/context-card-shell relative w-[200px] max-w-full shrink-0", disabled && "opacity-60")}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        <div
          role={onClick ? "button" : undefined}
          tabIndex={onClick ? 0 : undefined}
          onClick={onClick}
          onKeyDown={
            onClick
              ? (event) => {
                  if (event.defaultPrevented) return
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault()
                    onClick()
                  }
                }
              : undefined
          }
          className={cn(
            "group/context-card relative flex h-14 w-full items-center overflow-hidden rounded-lg border border-border-tertiary bg-bg-base",
            onClick && "cursor-pointer transition-colors hover:border-border-secondary",
          )}
        >
          <WebsiteIllustration coverSrc={coverSrc} isHovered={isHovered} />
          <div className="flex min-w-0 flex-1 flex-col items-start gap-0.5 py-2 pr-3">
            <span className="w-full truncate text-[13px] leading-5 font-medium text-text">{title}</span>
            {subtitle != null && subtitle !== "" && (
              <span className="w-full truncate text-xs leading-[18px] text-text-tertiary">{subtitle}</span>
            )}
          </div>
        </div>

        {onRemove && (
          <IconButton
            type="button"
            variant="secondary"
            size="sm"
            icon={<QoderCloseLine size={14} aria-hidden />}
            aria-label={removeLabel}
            onClick={(event) => {
              event.stopPropagation()
              onRemove()
            }}
            className="absolute -right-1.5 -top-1.5 z-10 h-5 w-5 bg-bg-container text-text opacity-0 shadow-sm hover:bg-bg-elevated group-hover/context-card-shell:opacity-100 group-focus-within/context-card-shell:opacity-100 focus-visible:opacity-100"
          />
        )}
      </div>
    </Tooltip>
  )
}

interface ThemeViewTransition {
  readonly ready: Promise<void>
  readonly finished: Promise<void>
  readonly updateCallbackDone: Promise<void>
}

type StartThemeViewTransition = (callback: () => void) => ThemeViewTransition

const THEME_TRANSITION_DURATION = 160

export function runThemeTransition(updateTheme: () => void): Promise<void> {
  const startViewTransition = (document as unknown as { startViewTransition?: StartThemeViewTransition })
    .startViewTransition
  const root = document.documentElement
  const shouldReduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
  if (shouldReduceMotion || !startViewTransition) {
    updateTheme()
    return Promise.resolve()
  }

  root.dataset.qoderThemeTransition = "fade"
  root.style.setProperty("--qoder-theme-transition-duration", `${THEME_TRANSITION_DURATION}ms`)

  const transition = startViewTransition.call(document, updateTheme)
  const cleanup = () => {
    delete root.dataset.qoderThemeTransition
    root.style.removeProperty("--qoder-theme-transition-duration")
  }
  void transition.finished.then(cleanup, cleanup)
  return transition.updateCallbackDone
}

export function useThemeTransition(setThemeMode: (mode: ThemeMode) => void) {
  return useCallback(
    (mode: ThemeMode) => {
      void runThemeTransition(() => setThemeMode(mode))
    },
    [setThemeMode],
  )
}
