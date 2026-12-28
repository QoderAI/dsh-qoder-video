import { useEffect, useState, type ReactNode } from "react"
import { QoderCheckLine, QoderPlayFill, QoderPlayReverseFill } from "@ali/qoder-icon"
import { Button, IconButton, Slider } from "@qoder-space/design-system"
import { phases } from "./VideoOutputs"
import { fmtStepDuration, latestPreviewImageOf, stepTimingInfo, toolStepsOf } from "./runtimeHelpers"
import { trText, useVideoText } from "./text"
import type { StudioJob, StudioLocale } from "./types"

export function Live({
  job,
  locale,
  selectedStepIdx,
  liveFollow,
  onSelectStep,
  onToggleFollow,
  versionControl,
  folder,
}: {
  job: StudioJob
  locale: StudioLocale
  selectedStepIdx: number
  liveFollow: boolean
  onSelectStep: (idx: number, follow: boolean) => void
  onToggleFollow: () => void
  versionControl: ReactNode
  folder: ReactNode
}) {
  const t = useVideoText()
  const [nowMs, setNowMs] = useState(Date.now)
  const steps = toolStepsOf(job)

  useEffect(() => {
    if (job.status !== "running") return
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [job.status])

  const latest = Math.max(0, steps.length - 1)
  const shown = liveFollow ? latest : Math.max(0, Math.min(selectedStepIdx, latest))
  const step = steps[shown]
  const previewImg = latestPreviewImageOf(job)

  const select = (n: number) => {
    const clamped = Math.max(0, Math.min(n, latest))
    onSelectStep(clamped, clamped >= latest)
  }

  if (!step) {
    const stateKey =
      job.status === "done"
        ? "completed"
        : job.status === "failed"
          ? "exception"
          : job.status === "cancelled"
            ? "halted"
            : "waitingForStep"
    return (
      <>
        <div className="vs-actions vs-media">
          {versionControl}
          <span className="vs-step-title">sandbox:/data/work</span>
          <span className="vs-step-state" role="status">
            {stateKey === "completed" && <QoderCheckLine />}
            {t(stateKey)}
          </span>
          {folder}
        </div>
        <div className="vs-live">
          <div className="vs-live-body">
            <div className="vs-live-input" data-state={stateKey}>
              {job.failure_reason || job.last_message || t("waitingForStep")}
            </div>
          </div>
          <div className="vs-phases">
            {phases.map((label, i) => {
              const curPhase = Math.max(0, (job.stage?.index ?? 1) - 1)
              return (
                <Button key={label} size="custom" aria-pressed={curPhase === i} disabled>
                  <span>STAGE 0{i + 1}</span>
                  {t(label)}
                </Button>
              )
            })}
          </div>
        </div>
      </>
    )
  }

  const stateKey = step.done
    ? step.interrupted
      ? "halted"
      : step.error
        ? "exception"
        : "completed"
    : "executing"

  const timing = stepTimingInfo(step, job, nowMs)
  const badge = trText(step.badge || "步骤", locale)
  const screenTitle = trText(step.screenTitle || step.title || "", locale)
  const title = `[${badge}] ${screenTitle}`
  const stepPhase = Math.max(0, Math.min(3, (step.phase ?? job.stage?.index ?? 1) - 1))
  const maxReachedPhase =
    job.status === "done"
      ? 3
      : Math.max(
          stepPhase,
          ...steps.map((s) => Math.max(0, Math.min(3, (s.phase ?? 1) - 1))),
        )

  return (
    <>
      <div className="vs-actions vs-media">
        {versionControl}
        <span className="vs-step-title" title={title}>
          {title}
        </span>
        {timing && timing.sec > 0 && (
          <time className="vs-step-time">{fmtStepDuration(timing.sec, timing.isLive)}</time>
        )}
        <span className="vs-step-state" role="status">
          {stateKey === "completed" && <QoderCheckLine />}
          {t(stateKey)}
        </span>
        {folder}
      </div>

      <div className="vs-live">
        <div className="vs-live-body" key={shown}>
          <div className="vs-live-input" data-state={stateKey}>
            {step.screenKind === "terminal"
              ? `$ ${step.screenInput || step.detail || ""}`
              : [trText(step.title, locale), step.detail].filter(Boolean).join(" · ")}
          </div>

          {step.error && step.output ? (
            <pre style={{ color: "var(--color-error)" }} role="alert">
              {step.output}
            </pre>
          ) : step.screenKind === "code" ? (
            <>
              <pre>{step.screenInput || step.detail || ""}</pre>
              {step.output ? <pre style={{ color: "var(--color-text-secondary)" }}>{step.output}</pre> : null}
            </>
          ) : step.screenKind === "media" ? (
            <>
              {step.screenInput ? <pre style={{ color: "var(--color-text-secondary)" }}>{step.screenInput}</pre> : null}
              {previewImg?.media_url ? (
                <div className="vs-live-image">
                  <img src={previewImg.media_url} alt={step.title || ""} />
                </div>
              ) : step.output ? (
                <pre>{step.output}</pre>
              ) : null}
            </>
          ) : (
            <pre>{step.output || (step.done ? "✓" : t("executing"))}</pre>
          )}
        </div>

        <div className="vs-phases">
          {phases.map((label, i) => (
            <Button
              key={label}
              size="custom"
              aria-pressed={stepPhase === i}
              disabled={i > maxReachedPhase}
              onClick={() => {
                const target = steps.findLastIndex((it) => Math.max(0, Math.min(3, (it.phase ?? 1) - 1)) === i)
                if (target >= 0) select(target)
              }}
            >
              <span>STAGE 0{i + 1}</span>
              {t(label)}
            </Button>
          ))}
        </div>

        <div className="vs-scrub">
          <IconButton
            size="sm"
            variant="ghost"
            aria-label={t("prevStep")}
            title={t("prevStep")}
            icon={<QoderPlayReverseFill />}
            disabled={!shown}
            onClick={() => select(shown - 1)}
          />
          <IconButton
            size="sm"
            variant="ghost"
            aria-label={t("nextStep")}
            title={t("nextStep")}
            icon={<QoderPlayFill />}
            disabled={shown >= latest}
            onClick={() => select(shown + 1)}
          />
          <div>
            <Slider
              aria-label={t("live")}
              size="sm"
              min={0}
              max={Math.max(1, latest)}
              step={1}
              value={[shown]}
              disabled={!latest}
              onValueChange={([n]) => select(n)}
            />
          </div>
          <time>
            {shown + 1} / {steps.length}
          </time>
          {steps.length > 1 && (
            <Button size="sm" variant={liveFollow ? "tertiary" : "ghost"} onClick={onToggleFollow}>
              {liveFollow ? t("liveFollow") : t("backToLive")}
            </Button>
          )}
        </div>
      </div>
    </>
  )
}
