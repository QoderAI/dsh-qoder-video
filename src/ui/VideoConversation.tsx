import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import {
  QoderArrowDownSLine,
  QoderArrowRightSLine,
  QoderCheckLine,
  QoderDownloadLine,
  QoderExpandDiagonalLine,
  QoderFolderLine,
  QoderFolderOpenLine,
  QoderFullscreenExitLine,
  QoderFullscreenLine,
  QoderPlayFill,
  QoderRefreshLine,
  QoderSparklingLine,
} from "@ali/qoder-icon"
import {
  AgentActivityItem,
  Button,
  IconButton,
  Progress,
  Scrollbar,
  UserQuestion,
  type UserQuestionDraft,
  type UserQuestionDraftStorage,
} from "@qoder-space/design-system"
import { VIDEO_MODEL_LABELS } from "./fixtures"
import { formatSpecModelLabel, type SpecConflict, type SpecConflictField } from "./promptSpecConflicts"
import { createUserQuestionLabels } from "./userQuestionLabels"
import { jobOutputs, saveDemoBundleOutput, type OutputFile } from "./VideoOutputs"
import { callTool, isEmbeddedIframe, rpc } from "./mcpBridge"
import {
  annotateTurnFinalTimestamps,
  buildBlocks,
  coverUrlOf,
  fmtLiveClock,
  fmtStepDuration,
  jobWatchdogState,
  parseIsoMs,
  stepTimingInfo,
  syncVideoProxyUrl,
  toolStepsOf,
  wireVideoDirectFallback,
  type ConversationBlock,
  type FallbackVideoElement,
} from "./runtimeHelpers"
import { fmtCredits, fmtMessageTime, L4, normRes, trText, useVideoText } from "./text"
import type { Panel, Settings, StagedAsset, StudioJob, StudioLocale, TranscriptItem } from "./types"

export interface SpecReview {
  brief: string
  settings: Settings
  assets: StagedAsset[]
  conflicts: SpecConflict[]
  finish: (confirmed?: Partial<Settings>) => void
}

function formatSpecOptionValue(
  field: SpecConflictField,
  value: string,
  t: ReturnType<typeof useVideoText>,
): string {
  if (field === "length") {
    return value === "Auto" ? t("autoLength") : t("seconds", { value: value.slice(0, -1) })
  }
  if (field === "model") return formatSpecModelLabel(value)
  return value
}

function conflictPromptText(
  conflict: SpecConflict,
  t: ReturnType<typeof useVideoText>,
): { text: string; matches: boolean } {
  const { field, current, detected } = conflict
  const matches = detected.length === 1 && detected[0].toLowerCase() === current.toLowerCase()
  const multiple = detected.length > 1
  if (field === "length") {
    if (matches) return { text: t("sameLength", { value: formatSpecOptionValue(field, current, t) }), matches }
    return { text: t(multiple ? "multipleLengths" : "differentLength"), matches: false }
  }
  if (field === "quality") return { text: t(multiple ? "multipleQualities" : "differentQuality"), matches: false }
  if (field === "aspect") return { text: t(multiple ? "multipleAspects" : "differentAspect"), matches: false }
  if (field === "fps") return { text: t(multiple ? "multipleFps" : "differentFps"), matches: false }
  return { text: t(multiple ? "multipleModels" : "differentModel"), matches: false }
}

function SpecReviewCard({
  conflicts,
  locale,
  finish,
}: {
  conflicts: SpecConflict[]
  locale: StudioLocale
  finish: (confirmed?: Partial<Settings>) => void
}) {
  const t = useVideoText()
  const items = useMemo(
    () =>
      conflicts.map((conflict) => {
        const { text, matches } = conflictPromptText(conflict, t)
        const values = [...new Set([...conflict.detected, conflict.current])]
        const options = values.map((value) => ({
          value,
          label: formatSpecOptionValue(conflict.field, value, t),
          description: matches
            ? undefined
            : t(value.toLowerCase() === conflict.current.toLowerCase() ? "currentLength" : "prompt"),
        }))
        const initialValue = conflict.detected.length === 1 ? conflict.detected[0] : conflict.current
        const initialLabel = formatSpecOptionValue(conflict.field, initialValue, t)
        const header = conflict.field === "length" ? t("confirmLength") : t(conflict.field)
        return { conflict, header, question: text, options, initialValue, initialLabel }
      }),
    [conflicts, t],
  )

  const reviewKey = useMemo(
    () =>
      `${locale}|` +
      items
        .map((item) => `${item.conflict.field}:${item.conflict.current}:${item.conflict.detected.join(",")}:${item.question}`)
        .join("|"),
    [items, locale],
  )

  // Keep the default answer local to this confirmation, never in the prompt draft.
  const draftStorage = useMemo<UserQuestionDraftStorage>(() => {
    let draft: UserQuestionDraft = {
      questionIndex: 0,
      answerState: {
        answers: Object.fromEntries(items.map((item) => [item.question, [item.initialLabel]])),
        customInputs: {},
      },
    }
    return {
      read: () => draft,
      write: (next) => {
        draft = next
      },
    }
  }, [items])

  const questions = useMemo(
    () =>
      items.map((item) => ({
        header: item.header,
        question: item.question,
        options: item.options.map(({ label, description }) => ({ label, description })),
        allowCustomInput: false,
      })),
    [items],
  )

  useEffect(() => {
    function cancel(event: KeyboardEvent) {
      if (event.key === "Escape" && !event.isComposing && !event.defaultPrevented) {
        event.preventDefault()
        finish()
      }
    }
    window.addEventListener("keydown", cancel)
    return () => window.removeEventListener("keydown", cancel)
  }, [finish])

  return (
    <div>
      <UserQuestion
        questions={questions}
        resetKey={reviewKey}
        draftStorage={draftStorage}
        labels={{
          ...createUserQuestionLabels(locale, questions.length),
          submit: t("confirmSend"),
          skipAll: t("cancel"),
        }}
        headerHint={t("cancel")}
        onHeaderHintClick={() => finish()}
        onAnswer={(answers) => {
          const confirmed: Partial<Settings> = {}
          for (const item of items) {
            const chosenLabel = answers[item.question]
            const match = item.options.find((opt) => opt.label === chosenLabel)
            confirmed[item.conflict.field] = match ? match.value : item.initialValue
          }
          finish(confirmed)
        }}
      />
    </div>
  )
}

interface TurnView {
  index: number
  userBlock?: ConversationBlock
  steeredUsers: ConversationBlock[]
  thinkings: ConversationBlock[]
  agents: ConversationBlock[]
  steps: TranscriptItem[]
  errors: ConversationBlock[]
  notices: ConversationBlock[]
  videoOutput?: OutputFile
  relatedOutputs: OutputFile[]
  finalReplyAt?: string
}

function groupIntoTurns(job: StudioJob): { turns: TurnView[]; lastTurnTerminalAt: string } {
  const blocks = buildBlocks(job)
  const lastTurnTerminalAt = annotateTurnFinalTimestamps(blocks, job)
  const outputs = jobOutputs(job)
  const videos = outputs.filter((f) => f.kind === "video" && f.url)

  const turnStarts: number[] = []
  blocks.forEach((b, i) => {
    if (b.kind === "user" && (i === 0 || !b.steered || b.interrupted)) {
      turnStarts.push(i)
    }
  })

  if (!turnStarts.length) {
    const firstUser: ConversationBlock | undefined = job.prompt
      ? { kind: "user", key: "prompt-0", text: job.prompt, at: job.created_at, spec: job.spec }
      : undefined
    return {
      lastTurnTerminalAt,
      turns: [
        {
          index: 0,
          userBlock: firstUser,
          steeredUsers: [],
          thinkings: blocks.filter((b) => b.kind === "thinking"),
          agents: blocks.filter((b) => b.kind === "agent"),
          steps: blocks.filter((b) => b.kind === "milestone").flatMap((b) => b.steps || []),
          errors: blocks.filter((b) => b.kind === "error"),
          notices: blocks.filter((b) => b.kind === "notice"),
          videoOutput: videos.at(-1),
          relatedOutputs: outputs.filter((f) => f.fileId !== videos.at(-1)?.fileId),
          finalReplyAt: blocks.findLast((b) => Boolean(b._finalReplyAt))?._finalReplyAt,
        },
      ],
    }
  }

  const turns: TurnView[] = turnStarts.map((startIdx, turnIdx) => {
    const endIdx = turnIdx + 1 < turnStarts.length ? turnStarts[turnIdx + 1] - 1 : blocks.length - 1
    const slice = blocks.slice(startIdx, endIdx + 1)
    const userBlock = slice.find((b) => b.kind === "user")
    const steeredUsers = slice.filter((b) => b.kind === "user" && b !== userBlock)
    const artifactIds = new Set(slice.filter((b) => b.kind === "artifact" && b.file_id).map((b) => b.file_id!))
    const matchedOutputs = outputs.filter((o) => artifactIds.has(o.fileId) || o.version === turnIdx)
    const turnPool = matchedOutputs.length ? matchedOutputs : turnIdx === turnStarts.length - 1 ? outputs : []
    const videoOutput = turnPool.filter((o) => o.kind === "video" && o.url).at(-1)
    const relatedOutputs = turnPool.filter((o) => o.fileId !== videoOutput?.fileId)

    return {
      index: turnIdx,
      userBlock,
      steeredUsers,
      thinkings: slice.filter((b) => b.kind === "thinking"),
      agents: slice.filter((b) => b.kind === "agent"),
      steps: slice.filter((b) => b.kind === "milestone").flatMap((b) => b.steps || []),
      errors: slice.filter((b) => b.kind === "error"),
      notices: slice.filter((b) => b.kind === "notice"),
      videoOutput,
      relatedOutputs,
      finalReplyAt: slice.findLast((b) => Boolean(b._finalReplyAt))?._finalReplyAt,
    }
  })

  return { turns, lastTurnTerminalAt }
}

function DeliveryCard({
  job,
  turnIndex,
  videoFile,
  relatedFiles,
  onOpenPanel,
  onSaveArtifact,
  onOpenLocalFolder,
}: {
  job: StudioJob
  turnIndex: number
  videoFile: OutputFile
  relatedFiles: OutputFile[]
  onOpenPanel: (panel: Panel, fileId?: string) => void
  onSaveArtifact: (fileId?: string, forceRetry?: boolean) => Promise<void>
  onOpenLocalFolder: (fileId?: string) => void
}) {
  const t = useVideoText()
  const playerRef = useRef<FallbackVideoElement>(null)
  const attachmentsRef = useRef<HTMLDivElement>(null)
  const [playing, setPlaying] = useState(false)
  const [cardFullscreen, setCardFullscreen] = useState(false)
  const [error, setError] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [downloadError, setDownloadError] = useState(false)
  const [durationSec, setDurationSec] = useState<number>(() => Number(job.spec?.duration_seconds) || 12)

  const poster = coverUrlOf(job) || relatedFiles.find((f) => f.kind === "image" && f.url)?.url || ""

  useLayoutEffect(() => {
    if (expanded) attachmentsRef.current?.scrollIntoView({ block: "nearest" })
  }, [expanded])

  useEffect(() => {
    const el = playerRef.current
    if (!el || !videoFile.fileId || job.demo) return
    return wireVideoDirectFallback(el, job.session_id, videoFile.fileId, {
      callPresign: (sid, fid) => callTool<{ url?: string }>("video_presign", { session_id: sid, file_id: fid }, 15000),
      onStreamError: () => setError(true),
      onStreamClear: () => setError(false),
    })
  }, [job.session_id, job.demo, videoFile.fileId])

  useEffect(() => {
    if (playerRef.current && videoFile.url) {
      syncVideoProxyUrl(playerRef.current, videoFile.url)
    }
  }, [videoFile.url])

  async function download(file: OutputFile) {
    setDownloadError(false)
    try {
      if (file.demoParts || job.demo) await saveDemoBundleOutput(file)
      else await onSaveArtifact(file.fileId, file.downloadStatus === "error" || file.downloadStatus === "downloading")
    } catch {
      setDownloadError(true)
    }
  }

  const mm = String(Math.floor(durationSec / 60)).padStart(2, "0")
  const ss = String(Math.round(durationSec % 60)).padStart(2, "0")
  const resText = normRes(job.spec?.resolution, "720P")
  const fpsText = job.spec?.fps ? `${job.spec.fps} fps` : "30 fps"

  useEffect(() => {
    if (!cardFullscreen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault()
        e.stopPropagation()
        setCardFullscreen(false)
      }
    }
    window.addEventListener("keydown", onKey, true)
    return () => window.removeEventListener("keydown", onKey, true)
  }, [cardFullscreen])

  function toggleCardFullscreen() {
    setCardFullscreen((prev) => {
      const next = !prev
      if (next && isEmbeddedIframe()) {
        void rpc("ui/request-display-mode", { mode: "fullscreen" }, 4000).catch(() => {})
      }
      return next
    })
  }

  return (
    <section className="vs-delivery" aria-label={`${t("ready")} V${turnIndex + 1}`}>
      <div className="vs-preview" data-theater-fullscreen={cardFullscreen || undefined}>
        <video
          ref={playerRef}
          poster={poster || undefined}
          playsInline
          controls={playing}
          controlsList="nofullscreen"
          preload="metadata"
          src={videoFile.url}
          data-file-id={videoFile.fileId}
          data-proxy-url={videoFile.url}
          data-src={videoFile.url}
          aria-label={job.title || job.session_id}
          onDoubleClick={toggleCardFullscreen}
          onLoadedMetadata={(e) => {
            if (Number.isFinite(e.currentTarget.duration) && e.currentTarget.duration > 0) {
              setDurationSec(e.currentTarget.duration)
            }
          }}
          onEnded={() => setPlaying(false)}
          onError={() => {
            if (job.demo) setError(true)
          }}
        />
        {!playing && !error && (
          <Button
            size="custom"
            rounded="none"
            className="vs-watch"
            aria-label={`${t("play")} V${turnIndex + 1}`}
            onClick={() => {
              setPlaying(true)
              void playerRef.current?.play().catch(() => setPlaying(false))
            }}
          >
            <span>
              <QoderPlayFill size={20} />
            </span>
            <time>
              {mm}:{ss}
            </time>
          </Button>
        )}
        {!error && (
          <span className="vs-preview-max">
            <IconButton
              size="sm"
              variant="ghost"
              title={cardFullscreen ? t("exit") : t("fullscreen")}
              aria-label={cardFullscreen ? t("exit") : t("fullscreen")}
              icon={cardFullscreen ? <QoderFullscreenExitLine /> : <QoderFullscreenLine />}
              onClick={toggleCardFullscreen}
            />
          </span>
        )}
        {error && (
          <Button
            size="sm"
            className="vs-reload"
            onClick={() => {
              setError(false)
              setPlaying(false)
              playerRef.current?.load()
            }}
          >
            {t("again")}
          </Button>
        )}
      </div>

      <div className="vs-delivery-meta">
        <strong>
          {job.title || job.session_id} · V{turnIndex + 1}
        </strong>
        <Button
          size="sm"
          prefixIcon={<QoderExpandDiagonalLine />}
          onClick={() => {
            playerRef.current?.pause()
            onOpenPanel("stage", videoFile.fileId)
          }}
        >
          {t("open")}
        </Button>
        <IconButton
          size="sm"
          variant="ghost"
          aria-label={t("save")}
          title={t("save")}
          icon={videoFile.localPath ? <QoderCheckLine /> : <QoderDownloadLine />}
          onClick={() => void download(videoFile)}
        />
      </div>

      <div className="vs-related">
        <Button
          size="sm"
          variant="ghost"
          prefixIcon={<QoderFolderLine />}
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
          suffixIcon={expanded ? <QoderArrowDownSLine /> : <QoderArrowRightSLine />}
        >
          {t("related")}
          {relatedFiles.length > 0 ? ` · ${relatedFiles.length}` : ""}
        </Button>
        <small>
          {resText} · {fpsText}
        </small>
      </div>

      {expanded && (
        <div className="vs-file-list" ref={attachmentsRef}>
          {relatedFiles.slice(0, 6).map((file) => (
            <Button
              key={file.fileId}
              size="sm"
              variant="ghost"
              title={file.name}
              onClick={() => void download(file)}
              suffixIcon={file.localPath ? <QoderCheckLine /> : <QoderDownloadLine />}
            >
              {file.kind === "archive"
                ? `${t("projectFile")} · ZIP`
                : file.name.endsWith("-workbench.json")
                  ? `${t("sequenceFile")} · JSON`
                  : file.kind === "image"
                    ? `${t("cover")} · ${file.name.slice(0, 18)}`
                    : file.name.slice(0, 22)}
            </Button>
          ))}
          <Button size="sm" variant="ghost" onClick={() => onOpenPanel("assets")} prefixIcon={<QoderFolderLine />}>
            {t("assets")}
          </Button>
          {!job.demo && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => onOpenLocalFolder(videoFile.fileId)}
              prefixIcon={<QoderFolderOpenLine />}
            >
              {t("folder")}
            </Button>
          )}
        </div>
      )}

      {downloadError && (
        <small role="alert" style={{ color: "var(--color-error)", paddingInline: 8 }}>
          {t("downloadError")}
        </small>
      )}
    </section>
  )
}

function TurnItem({
  job,
  turn,
  isLastTurn,
  locale,
  hostTimeZone,
  nowMs,
  stopping,
  retrying,
  pollFailures,
  lastTurnTerminalAt,
  onOpenPanel,
  onJumpToStep,
  onStop,
  onResume,
  onFocusComposer,
  onRetryNewDraft,
  onSaveArtifact,
  onOpenLocalFolder,
}: {
  job: StudioJob
  turn: TurnView
  isLastTurn: boolean
  locale: StudioLocale
  hostTimeZone?: string
  nowMs: number
  stopping: boolean
  retrying: boolean
  pollFailures: number
  lastTurnTerminalAt: string
  onOpenPanel: (panel: Panel, fileId?: string) => void
  onJumpToStep: (stepIdx: number) => void
  onStop: () => void
  onResume: () => void
  onFocusComposer: () => void
  onRetryNewDraft: () => void
  onSaveArtifact: (fileId?: string, forceRetry?: boolean) => Promise<void>
  onOpenLocalFolder: (fileId?: string) => void
}) {
  const t = useVideoText()
  const [expandedOld, setExpandedOld] = useState(false)
  const [showDetails, setShowDetails] = useState(false)
  const [showThinking, setShowThinking] = useState(false)

  const state = !isLastTurn ? "done" : job.status
  const compact = !isLastTurn && !expandedOld
  const credits = fmtCredits(job.credits_used)
  const sp = turn.userBlock?.spec || job.spec || {}
  const userTime = fmtMessageTime(
    turn.userBlock?.at || (turn.index === 0 ? job.created_at : job.last_submit_at || job.updated_at),
    hostTimeZone,
  )
  const specSummary = [
    sp.video_model ? VIDEO_MODEL_LABELS[sp.video_model] || sp.video_model : "",
    sp.aspect_ratio,
    sp.resolution ? normRes(sp.resolution) : "",
    sp.duration_seconds ? `${sp.duration_seconds}s` : "",
    sp.fps ? `${sp.fps}fps` : "",
  ]
    .filter(Boolean)
    .join(" · ")

  const poster =
    coverUrlOf(job) ||
    turn.relatedOutputs.find((f) => f.kind === "image" && f.url)?.url ||
    ""
  const frameImages = turn.relatedOutputs.filter((f) => f.kind === "image" && f.url).slice(0, 3)

  const progress = useMemo(() => {
    if (!isLastTurn || job.status === "done") return 100
    if (typeof job.stage?.percent === "number") return Math.max(4, Math.min(99, job.stage.percent))
    if (job.stage?.index && job.stage?.total) {
      return Math.min(95, Math.round((job.stage.index / Math.max(1, job.stage.total)) * 100))
    }
    if (turn.steps.length) {
      const doneCount = turn.steps.filter((s) => s.done).length
      return Math.min(95, Math.max(8, Math.round((doneCount / turn.steps.length) * 100)))
    }
    return 8
  }, [isLastTurn, job.status, job.stage, turn.steps])

  const runningText = useMemo(() => {
    if (stopping || job.cancel_pending) return t("stopping")
    const act = job.active_activity
    if (act?.kind === "videogen") {
      const vgDone = Number(act.done_count) || 0
      const vgTotal = Number(act.total_count) || 1
      const vgRunning = Number(act.running_count) || Math.max(1, vgTotal - vgDone)
      const vgMaxPar = Number(act.max_parallel) || 4
      const vgInFlight = Number(act.in_flight_count) || Math.min(vgMaxPar, vgRunning)
      const vgQueued = act.queued_count != null ? Number(act.queued_count) : Math.max(0, vgRunning - vgInFlight)
      if (vgTotal > 1) {
        if (vgInFlight > 1 && vgQueued > 0) {
          return L4(
            locale,
            `VideoGen 多镜并行渲染中（并行 ${vgInFlight} 镜 · 排队 ${vgQueued} 镜 · 已完成 ${vgDone}/${vgTotal} 镜）`,
            `VideoGen parallel rendering (${vgInFlight} active · ${vgQueued} queued · ${vgDone}/${vgTotal} done)`,
            `VideoGen 多鏡並行渲染中（並行 ${vgInFlight} 鏡 · 排隊 ${vgQueued} 鏡 · 已完成 ${vgDone}/${vgTotal} 鏡）`,
            `VideoGen 멀티샷 병렬 렌더링 중 (병렬 ${vgInFlight}샷 · 대기 ${vgQueued}샷 · ${vgDone}/${vgTotal} 완료)`,
          )
        }
        if (vgInFlight > 1) {
          return L4(
            locale,
            `VideoGen 多镜并行渲染中（并行 ${vgInFlight} 镜 · 已完成 ${vgDone}/${vgTotal} 镜）`,
            `VideoGen parallel rendering (${vgInFlight} active · ${vgDone}/${vgTotal} shots done)`,
            `VideoGen 多鏡並行渲染中（並行 ${vgInFlight} 鏡 · 已完成 ${vgDone}/${vgTotal} 鏡）`,
            `VideoGen 멀티샷 병렬 렌더링 중 (병렬 ${vgInFlight}샷 · ${vgDone}/${vgTotal} 샷 완료)`,
          )
        }
        return L4(
          locale,
          `VideoGen 多镜并行渲染中（最后 1 镜收尾 · 已完成 ${vgDone}/${vgTotal} 镜）`,
          `VideoGen parallel rendering (final shot active · ${vgDone}/${vgTotal} shots done)`,
          `VideoGen 多鏡並行渲染中（最後 1 鏡收尾 · 已完成 ${vgDone}/${vgTotal} 鏡）`,
          `VideoGen 멀티샷 병렬 렌더링 중 (마지막 1샷 진행 · ${vgDone}/${vgTotal} 샷 완료)`,
        )
      }
      return L4(
        locale,
        `VideoGen 云端队列渲染中（已完成 ${vgDone}/${vgTotal} 镜）`,
        `VideoGen cloud rendering (${vgDone}/${vgTotal} shots done)`,
        `VideoGen 雲端佇列渲染中（已完成 ${vgDone}/${vgTotal} 鏡）`,
        `VideoGen 클라우드 렌더링 중 (${vgDone}/${vgTotal} 샷 완료)`,
      )
    }
    if (job.stage?.label) return trText(job.stage.label, locale)
    return t("running")
  }, [stopping, job.cancel_pending, job.active_activity, job.stage?.label, locale, t])

  const actStartMs =
    parseIsoMs(job.active_activity?.started_at) || parseIsoMs(job.last_submit_at) || parseIsoMs(job.created_at) || nowMs
  const actElapsed = Math.max(0, Math.floor((nowMs - actStartMs) / 1000))
  const wd = isLastTurn ? jobWatchdogState(job, nowMs) : { tier: 0 as const, sec: 0, startMs: 0 }
  const replyTime = fmtMessageTime(turn.finalReplyAt, hostTimeZone)

  return (
    <article className="vs-turn">
      {turn.userBlock?.text && (
        <div className="vs-turn-user">
          <div className="vs-brief">
            {turn.userBlock.text}
            {(sp.style || sp.skill_names?.length) && (
              <small>{[sp.style, ...(sp.skill_names || [])].filter(Boolean).join(" · ")}</small>
            )}
            {sp.mounted_names && sp.mounted_names.length > 0 && <small>{sp.mounted_names.join(" · ")}</small>}
          </div>
          <div className="vs-user-meta">
            {userTime && <span data-user-message-time>{userTime}</span>}
            {turn.userBlock.interrupted && <span>{t("interruptedPivot")}</span>}
            {specSummary && <span>{specSummary}</span>}
            {isLastTurn && credits && <span>⚡ {credits} Credits</span>}
          </div>
        </div>
      )}

      {turn.steeredUsers.map((su) => (
        <div className="vs-turn-user" key={su.key}>
          <div className="vs-brief">
            {t("added")} · {su.text}
          </div>
          <div className="vs-user-meta">
            <span>
              {su.interjectionPending
                ? t("queuedSteer")
                : su.interrupted
                  ? t("interruptedPivot")
                  : t("appliedSteer")}
            </span>
          </div>
        </div>
      ))}

      <div className="vs-response">
        {!isLastTurn && (
          <Button
            size="custom"
            className="vs-old"
            aria-expanded={expandedOld}
            onClick={() => setExpandedOld(!expandedOld)}
          >
            {poster ? <img src={poster} alt="" /> : null}
            <strong>
              {job.title || job.session_id} · V{turn.index + 1}
            </strong>
            <small>{t("completed")}</small>
            {expandedOld ? <QoderArrowDownSLine /> : <QoderArrowRightSLine />}
          </Button>
        )}

        {!compact && (
          <>
            {turn.thinkings.length > 0 && (
              <div className="vs-process">
                <Button
                  size="sm"
                  variant="ghost"
                  aria-expanded={showThinking}
                  prefixIcon={<QoderSparklingLine />}
                  suffixIcon={showThinking ? <QoderArrowDownSLine /> : <QoderArrowRightSLine />}
                  onClick={() => setShowThinking(!showThinking)}
                >
                  {t("directorReasoning")}
                </Button>
              </div>
            )}
            {showThinking &&
              turn.thinkings.map((th) => (
                <div className="vs-thinking-box" key={th.key}>
                  {th.text}
                </div>
              ))}

            {turn.agents.map((ag) => (
              <div className="vs-agent-msg" key={ag.key}>
                {ag.text}
              </div>
            ))}

            {turn.notices.map((nt) => (
              <small key={nt.key} style={{ display: "block" }}>
                ↻ {nt.text}
              </small>
            ))}

            {turn.errors.map((er) => (
              <div key={er.key} className="vs-watchdog" data-tone="failed" role="alert">
                {er.text}
              </div>
            ))}

            {isLastTurn && state === "running" && (
              <>
                <div className="vs-actions flex-nowrap" role="status">
                  <AgentActivityItem
                    className="min-w-0 flex-1"
                    text={runningText}
                    status="in-progress"
                    description={`${progress}% · ${fmtLiveClock(actElapsed)}`}
                  />
                  <Button
                    size="sm"
                    className="shrink-0"
                    disabled={stopping || Boolean(job.cancel_pending)}
                    onClick={onStop}
                  >
                    {stopping || job.cancel_pending ? t("stopping") : t("stop")}
                  </Button>
                </div>
                <Progress value={progress} aria-label={t("running")} />
                {pollFailures >= 1 && <small>{t("pollHiccup")}</small>}
                {wd.tier > 0 && !pollFailures && !stopping && !job.cancel_pending && (
                  <div className="vs-watchdog" role="status">
                    <div className="vs-watchdog-head">
                      <span>{t("sinceProgress")}</span>
                      <time style={{ fontFamily: "ui-monospace, monospace" }}>{fmtLiveClock(wd.sec)}</time>
                    </div>
                    <span>{wd.tier === 2 ? t("watchdogTier2") : t("watchdogTier1")}</span>
                  </div>
                )}
              </>
            )}

            {(turn.steps.length > 0 || frameImages.length > 0) && (
              <>
                <div className="vs-process">
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-expanded={showDetails}
                    onClick={() => setShowDetails(!showDetails)}
                    prefixIcon={state === "done" ? <QoderCheckLine /> : undefined}
                    suffixIcon={showDetails ? <QoderArrowDownSLine /> : <QoderArrowRightSLine />}
                  >
                    {t("process")} · {turn.steps.length}
                  </Button>
                  {isLastTurn && credits && (
                    <small>
                      {t("credits")} · {credits} Credits
                    </small>
                  )}
                </div>

                {showDetails && (
                  <div className="vs-process-body">
                    {frameImages.length > 0 && (
                      <div className="vs-frames" data-single={frameImages.length === 1}>
                        {frameImages.map((img) => (
                          <figure key={img.fileId}>
                            <button
                              type="button"
                              className="vs-frames-btn"
                              title={img.name}
                              onClick={() => onOpenPanel("stage", img.fileId)}
                            >
                              <img src={img.url} alt={img.name} />
                            </button>
                            <figcaption title={img.name}>
                              <strong>{img.name}</strong>
                            </figcaption>
                          </figure>
                        ))}
                      </div>
                    )}
                    {turn.steps.map((st, idx) => {
                      const timing = stepTimingInfo(st, job, nowMs)
                      const stepIdx = typeof st._stepIdx === "number" ? st._stepIdx : idx
                      return (
                        <button
                          type="button"
                          key={`${stepIdx}-${st.title}`}
                          className="vs-step"
                          data-error={Boolean(st.error)}
                          onClick={() => onJumpToStep(stepIdx)}
                        >
                          <span className="vs-step-main">
                            [{trText(st.badge || "步骤", locale)}] {trText(st.title || "", locale)}
                            {st.detail ? ` · ${st.detail}` : ""}
                          </span>
                          <small>
                            {timing && timing.sec > 0 ? `${fmtStepDuration(timing.sec, timing.isLive)} · ` : ""}
                            {st.done
                              ? st.interrupted
                                ? t("halted")
                                : st.error
                                  ? t("exception")
                                  : t("completed")
                              : t("executing")}
                          </small>
                        </button>
                      )
                    })}
                    {specSummary && <small>{specSummary}</small>}
                    <div className="vs-actions">
                      <Button size="sm" onClick={() => onOpenPanel("live")}>
                        {t("live")}
                      </Button>
                      {credits && (
                        <small>
                          {t("credits")} · {credits} Credits
                        </small>
                      )}
                    </div>
                  </div>
                )}
              </>
            )}

            {turn.videoOutput && (
              <DeliveryCard
                job={job}
                turnIndex={turn.index}
                videoFile={turn.videoOutput}
                relatedFiles={turn.relatedOutputs}
                onOpenPanel={onOpenPanel}
                onSaveArtifact={onSaveArtifact}
                onOpenLocalFolder={onOpenLocalFolder}
              />
            )}

            {isLastTurn && (state === "failed" || state === "cancelled") && (
              <div className="vs-watchdog" data-tone={state === "failed" ? "failed" : undefined} role="alert">
                <div className="vs-watchdog-head">
                  <span>{state === "failed" ? t("failed") : t("stopped")}</span>
                  {fmtMessageTime(
                    lastTurnTerminalAt || job.cancel_requested_at || job.updated_at || job.created_at,
                    hostTimeZone,
                  ) && (
                    <small data-final-reply-time>
                      {fmtMessageTime(
                        lastTurnTerminalAt || job.cancel_requested_at || job.updated_at || job.created_at,
                        hostTimeZone,
                      )}
                    </small>
                  )}
                </div>
                {state === "failed" &&
                  job.failure_reason &&
                  !turn.errors.some((e) => e.text === job.failure_reason) && <div>{job.failure_reason}</div>}
                <div>{job.terminated ? t("sessionClosedHint") : t("recoveryHint")}</div>
                <div className="vs-actions">
                  {!job.terminated && (
                    <>
                      <Button
                        id="resumeBtn"
                        data-resume-job=""
                        size="sm"
                        variant="primary"
                        prefixIcon={<QoderRefreshLine />}
                        disabled={retrying || stopping}
                        onClick={onResume}
                      >
                        {retrying ? t("resuming") : t("retry")}
                      </Button>
                      <Button size="sm" variant="tertiary" disabled={retrying || stopping} onClick={onFocusComposer}>
                        {t("editRetry")}
                      </Button>
                    </>
                  )}
                  <Button size="sm" variant="ghost" disabled={retrying || stopping} onClick={onRetryNewDraft}>
                    {t("startOverNew")}
                  </Button>
                </div>
              </div>
            )}

            {replyTime && state === "done" && (
              <small data-final-reply-time style={{ display: "block" }}>
                {replyTime}
              </small>
            )}
          </>
        )}
      </div>
    </article>
  )
}

export function VideoConversation({
  job,
  review,
  locale,
  hostTimeZone,
  cinemaOpen,
  stopping,
  retrying,
  pollFailures,
  onOpenPanel,
  onJumpToStep,
  onStop,
  onResume,
  onFocusComposer,
  onRetryNewDraft,
  onSaveArtifact,
  onOpenLocalFolder,
}: {
  job?: StudioJob | null
  review?: SpecReview | null
  locale: StudioLocale
  hostTimeZone?: string
  cinemaOpen: boolean
  stopping: boolean
  retrying: boolean
  pollFailures: number
  onOpenPanel: (panel: Panel, fileId?: string) => void
  onJumpToStep: (stepIdx: number) => void
  onStop: () => void
  onResume: () => void
  onFocusComposer: () => void
  onRetryNewDraft: () => void
  onSaveArtifact: (fileId?: string, forceRetry?: boolean) => Promise<void>
  onOpenLocalFolder: (fileId?: string) => void
}) {
  const feedRef = useRef<HTMLDivElement>(null)
  const followingRef = useRef(true)
  const [nowMs, setNowMs] = useState(Date.now)

  useEffect(() => {
    if (job?.status !== "running") return
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [job?.status])

  const { turns, lastTurnTerminalAt } = useMemo(
    () => (job ? groupIntoTurns(job) : { turns: [] as TurnView[], lastTurnTerminalAt: "" }),
    [job],
  )
  const stepsCount = job ? toolStepsOf(job).length : 0

  useLayoutEffect(() => {
    const area = feedRef.current
    if (!area) return
    const track = () => {
      followingRef.current = area.scrollHeight - area.scrollTop - area.clientHeight < 48
    }
    area.addEventListener("scroll", track, { passive: true })
    return () => area.removeEventListener("scroll", track)
  }, [])

  useLayoutEffect(() => {
    followingRef.current = true
  }, [review?.brief, job?.session_id, turns.length])

  useLayoutEffect(() => {
    const area = feedRef.current
    if (area && followingRef.current) area.scrollTop = area.scrollHeight
  }, [review?.brief, job?.session_id, turns.length, stepsCount, job?.status, cinemaOpen])

  return (
    <Scrollbar ref={feedRef} fitContainer className="overflow-x-hidden">
      <div className="vs-feed">
        {job &&
          turns.map((turn, idx) => (
            <TurnItem
              key={`${job.session_id}-turn-${idx}`}
              job={job}
              turn={turn}
              isLastTurn={idx === turns.length - 1}
              locale={locale}
              hostTimeZone={hostTimeZone}
              nowMs={nowMs}
              stopping={stopping}
              retrying={retrying}
              pollFailures={pollFailures}
              lastTurnTerminalAt={lastTurnTerminalAt}
              onOpenPanel={onOpenPanel}
              onJumpToStep={onJumpToStep}
              onStop={onStop}
              onResume={onResume}
              onFocusComposer={onFocusComposer}
              onRetryNewDraft={onRetryNewDraft}
              onSaveArtifact={onSaveArtifact}
              onOpenLocalFolder={onOpenLocalFolder}
            />
          ))}
        {review && (
          <article className="vs-turn">
            <div className="vs-turn-user">
              <div className="vs-brief">
                {review.brief}
                {(review.settings.style || review.settings.skills?.length) && (
                  <small>{[review.settings.style, ...(review.settings.skills || [])].filter(Boolean).join(" · ")}</small>
                )}
                {review.assets.length > 0 && <small>{review.assets.map((a) => a.name).join(" · ")}</small>}
              </div>
            </div>
            <SpecReviewCard conflicts={review.conflicts} locale={locale} finish={review.finish} />
          </article>
        )}
      </div>
    </Scrollbar>
  )
}
