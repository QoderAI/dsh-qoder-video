import { createEmptyDraft, DEFAULT_SETTINGS, VIDEO_MODEL_LABELS } from "./fixtures"
import type { Recovery, ToolError } from "./mcpBridge"
import { hasVideoArtifact, jobPromptOf } from "./runtimeHelpers"
import { normRes } from "./text"
import type { AuthStatus, Draft, ModelOption, Settings, StudioJob } from "./types"

export const HOME_ID = "home"

export const QUICK_RESUME_INSTRUCTION =
  "继续原工程，复用可用镜头，仅补齐缺失或失败的部分并交付成片。"

export type StudioError =
  | string
  | {
      recovery: Recovery
      code?: string
      modelId?: string
      label?: string
      partial?: boolean
      message?: string
      restartFrom?: string
      confirmResume?: () => void
      openExistingDraft?: () => void
    }

export function submissionError(
  err: ToolError,
  settings: Settings,
  directors: ModelOption[],
  extras?: { confirmResume?: () => void; openExistingDraft?: () => void },
): StudioError {
  // Older bridges may forward only the gateway text. Never render that text as a model hint.
  const recovery = err.recovery || (/Field 'model' must reference an (available|enabled) model(?:$|[^.\w])/i.test(err.message) ? "director" : undefined)
  switch (recovery) {
    case "director": {
      const modelId = err.modelId || settings.director
      const label = directors.find((m) => m.id === modelId)?.display_name || modelId
      return { recovery, code: err.code, modelId, label, partial: err.partial, message: err.message }
    }
    case "video":
      return { recovery, modelId: settings.model, label: VIDEO_MODEL_LABELS[settings.model] || settings.model, partial: err.partial, message: err.message }
    case "credit":
    case "billing":
    case "confirm-credit":
    case "account":
      return { recovery, partial: err.partial, message: err.message }
    case "restart":
      return { recovery, partial: err.partial, message: err.message, restartFrom: err.restartFrom, ...extras }
    case "retry-resume":
    case "retry-resume-changed":
      return { recovery, partial: err.partial, message: err.message, ...extras }
    default:
      return err.message
  }
}

export function accountUsageUrl(auth: AuthStatus | null): string | null {
  // The personal usage page cannot show private deployment or service-account quotas.
  if (!auth || auth.is_vpc || auth.env === "test" || auth.kind === "sa_key") return null
  if (auth.region === "cn") return "https://qoder.com.cn/account/usage"
  if (auth.region === "global") return "https://qoder.com/account/usage"
  return null
}

export function isDownloadingJob(job: StudioJob | null | undefined): boolean {
  return Boolean(job && (job.artifacts || []).some((a) => a.download_status === "downloading"))
}

export function hasPendingDraftContent(
  drafts: Record<string, Draft | undefined>,
  activeScopeKey: string,
): boolean {
  const check = (d?: Draft) => Boolean(d && (d.text.trim().length > 0 || d.assets.length > 0))
  return check(drafts[activeScopeKey]) || (activeScopeKey !== HOME_ID && check(drafts[HOME_ID]))
}

export function draftAfterSubmission(current: Draft, submitted: Draft, briefText?: string): Draft {
  const skills = current.settings.skills
  const submittedSkills = submitted.settings.skills
  const skillsChanged = skills.length !== submittedSkills.length || skills.some((id, i) => id !== submittedSkills[i])
  const videoChanged = current.settings.model !== submitted.settings.model
  const next = {
    ...current,
    skillsTouched: Boolean(current.skillsTouched && skillsChanged),
    videoModelTouched: Boolean(current.videoModelTouched && videoChanged),
    copiedRestart: undefined,
  }
  // Quick resume sends settings only, leaving the whole composer intact.
  if (briefText === undefined) return next
  const sent = new Set(submitted.assets.map((a) => a.id))
  return {
    ...next,
    text: current.text === briefText ? "" : current.text,
    assets: current.assets.filter((a) => !sent.has(a.id)),
  }
}

export function revokeRemovedDraftPreviews(previous: Record<string, Draft>, current: Record<string, Draft>) {
  const removed = new Set<string>()
  for (const [id, draft] of Object.entries(previous)) {
    if (draft.assets === current[id]?.assets) continue
    for (const asset of draft.assets) {
      if (asset.previewUrl?.startsWith("blob:")) removed.add(asset.previewUrl)
      if (asset.thumbUrl?.startsWith("blob:")) removed.add(asset.thumbUrl)
    }
  }
  if (!removed.size) return
  for (const draft of Object.values(current)) {
    for (const asset of draft.assets) {
      if (asset.previewUrl) removed.delete(asset.previewUrl)
      if (asset.thumbUrl) removed.delete(asset.thumbUrl)
    }
  }
  for (const url of removed) URL.revokeObjectURL(url)
}

export function artifactStatusSignature(job: StudioJob | null | undefined): string {
  if (!job || !Array.isArray(job.artifacts)) return ""
  return job.artifacts
    .map((a) => `${a.file_id}:${a.kind}:${a.media_url || ""}:${a.local_path || ""}`)
    .join("|")
}

export function buildReusableHomeDraft(
  hydrated: StudioJob,
  defaults: { director: string; videoModel: string; resolution: string },
): Draft {
  const sp = hydrated.spec || {}
  return {
    text: jobPromptOf(hydrated),
    assets: [],
    skillsTouched: Boolean(sp.skill_ids?.length),
    settings: {
      director: sp.model || DEFAULT_SETTINGS.director,
      model: sp.video_model && sp.video_model !== "auto" ? sp.video_model : defaults.videoModel,
      quality: normRes(sp.resolution, defaults.resolution),
      aspect: sp.aspect_ratio || DEFAULT_SETTINGS.aspect,
      fps: sp.fps ? `${sp.fps}fps` : DEFAULT_SETTINGS.fps,
      length: sp.duration_seconds ? `${sp.duration_seconds}s` : DEFAULT_SETTINGS.length,
      mode: (sp.motion_mode as Settings["mode"]) || "auto",
      style: sp.style || "",
      skills: Array.isArray(sp.skill_ids) ? [...sp.skill_ids] : [],
    },
  }
}

export interface StudioControllerDeps {
  callTool: <T = unknown>(name: string, args?: Record<string, unknown>, timeoutMs?: number) => Promise<T>
  defaultDefaults?: { director: string; videoModel: string; resolution: string }
  initialJobs?: StudioJob[]
  initialSelected?: string
  onError?: (message: string) => void
  onSchedulePoll?: (sessionId: string, ms: number, preferCache?: boolean, allowAutoResume?: boolean) => void
  onStopPoll?: () => void
  onJobPolled?: (job: StudioJob, updateKind: "full" | "download_progress") => void
  pendingDraftMessage?: () => string
  stopPendingLabel?: () => string
  stopIdleLabel?: () => string
}

export function createStudioSessionController(deps: StudioControllerDeps) {
  const defaults = deps.defaultDefaults ?? {
    director: DEFAULT_SETTINGS.director,
    videoModel: "video_happywan_prime",
    resolution: "720P",
  }

  let jobs: StudioJob[] = (deps.initialJobs ?? []).slice()
  let selected: string = deps.initialSelected ?? (jobs[0]?.session_id || HOME_ID)
  const drafts: Record<string, Draft> = {
    [HOME_ID]: createEmptyDraft({
      model: defaults.videoModel,
      quality: defaults.resolution,
    }),
  }
  for (const j of jobs) {
    const sp = j.spec || {}
    drafts[j.session_id] = createEmptyDraft({
      director: sp.model || DEFAULT_SETTINGS.director,
      model: sp.video_model && sp.video_model !== "auto" ? sp.video_model : defaults.videoModel,
      quality: normRes(sp.resolution, defaults.resolution),
      aspect: sp.aspect_ratio || "16:9",
      fps: sp.fps ? `${sp.fps}fps` : "30fps",
      length: sp.duration_seconds ? `${sp.duration_seconds}s` : "Auto",
      mode: (sp.motion_mode as Settings["mode"]) || "auto",
      style: sp.style || "",
      skills: Array.isArray(sp.skill_ids) ? [...sp.skill_ids] : [],
    })
  }

  let sending = false
  let retrying = false
  let stoppingId: string | null = null
  let jobOpSeq = 0
  let workspaceSeq = 0
  let pollFailures = 0

  function currentJob(): StudioJob | null {
    if (selected === HOME_ID) return null
    return jobs.find((j) => j.session_id === selected) ?? null
  }

  function getDraft(scopeKey = selected): Draft {
    if (!drafts[scopeKey]) {
      drafts[scopeKey] = createEmptyDraft({
        model: defaults.videoModel,
        quality: defaults.resolution,
      })
    }
    return drafts[scopeKey]
  }

  function updateDraft(scopeKey: string, patch: Partial<Draft>): Draft {
    const prev = getDraft(scopeKey)
    const next: Draft = {
      ...prev,
      ...patch,
      settings: patch.settings ? { ...prev.settings, ...patch.settings } : prev.settings,
    }
    drafts[scopeKey] = next
    return next
  }

  function upsertJob(incoming: StudioJob): void {
    const idx = jobs.findIndex((j) => j.session_id === incoming.session_id)
    if (idx < 0) jobs = [incoming, ...jobs]
    else {
      const next = jobs.slice()
      next[idx] = incoming
      jobs = next
    }
  }

  function isStopping(job = currentJob()): boolean {
    return Boolean(job && (stoppingId === job.session_id || job.cancel_pending))
  }

  function stopLabel(job = currentJob()): string {
    return isStopping(job) ? (deps.stopPendingLabel?.() ?? "终止中…") : (deps.stopIdleLabel?.() ?? "停止生成")
  }

  function switchSession(nextId: string): void {
    jobOpSeq += 1
    deps.onStopPoll?.()
    pollFailures = 0
    selected = nextId || HOME_ID
    getDraft(selected)
  }

  async function pollJob(
    sessionId: string,
    preferCache = false,
    allowAutoResume = false,
  ): Promise<StudioJob | null> {
    const opAtStart = jobOpSeq
    const prevJob = jobs.find((j) => j.session_id === sessionId) ?? null
    try {
      const updated = await deps.callTool<StudioJob>("video_status", {
        session_id: sessionId,
        prefer_cache: preferCache,
        allow_auto_resume: allowAutoResume,
      })
      if (jobOpSeq !== opAtStart) return null
      pollFailures = 0

      const prevTranscriptLen = prevJob?.transcript?.length ?? 0
      const nextTranscriptLen = updated.transcript?.length ?? 0
      const hydratedCompacted = Boolean(prevJob?.transcript_compacted && !updated.transcript_compacted)
      const isTerminalProgressOnly =
        Boolean(prevJob) &&
        !hydratedCompacted &&
        prevJob!.status !== "running" &&
        updated.status === prevJob!.status &&
        prevTranscriptLen === nextTranscriptLen &&
        artifactStatusSignature(prevJob) === artifactStatusSignature(updated)

      upsertJob(updated)
      if (selected !== sessionId) return updated

      deps.onJobPolled?.(updated, isTerminalProgressOnly ? "download_progress" : "full")

      if (updated.status === "running") {
        deps.onSchedulePoll?.(sessionId, 3000, false, !updated.cancel_pending)
      } else if (isDownloadingJob(updated)) {
        deps.onSchedulePoll?.(sessionId, 1400, true, false)
      }
      return updated
    } catch (err) {
      if (jobOpSeq !== opAtStart) return null
      pollFailures += 1
      if (pollFailures >= 2) deps.onError?.((err as Error).message)
      const active = jobs.find((j) => j.session_id === sessionId)
      if (selected === sessionId && active && (active.status === "running" || isDownloadingJob(active))) {
        deps.onSchedulePoll?.(
          sessionId,
          Math.min(12000, 3000 * pollFailures),
          active.status !== "running",
          allowAutoResume,
        )
      }
      return null
    }
  }

  async function submitInternal(
    briefText?: string,
    interruptMode = false,
    quickResumeTarget?: StudioJob | null,
  ): Promise<StudioJob | null> {
    const scopeKey = quickResumeTarget ? quickResumeTarget.session_id : selected
    const isHome = scopeKey === HOME_ID
    const curJob = isHome ? null : jobs.find((j) => j.session_id === scopeKey) ?? null
    const recovering = Boolean(curJob && (curJob.status === "failed" || curJob.status === "cancelled"))

    if (sending || retrying || stoppingId || curJob?.terminated || curJob?.cancel_pending) return null
    if (quickResumeTarget && !recovering) return null

    const scopeDraft = getDraft(scopeKey)
    const settings = scopeDraft.settings
    const snapshotAssets = scopeDraft.assets.slice()
    const readyPaths = snapshotAssets.map((a) => a.path).filter(Boolean)

    const rawInput = briefText !== undefined ? briefText : scopeDraft.text
    let text = quickResumeTarget ? QUICK_RESUME_INSTRUCTION : rawInput.trim()
    if (!text && !isHome && readyPaths.length) {
      text = "请结合新挂载的素材继续制作与混剪"
    }
    if (!text || snapshotAssets.some((a) => a.uploading)) return null

    const wsAtCall = workspaceSeq
    if (selected === scopeKey) {
      jobOpSeq += 1
      deps.onStopPoll?.()
    }
    sending = true
    retrying = Boolean(quickResumeTarget)

    try {
      let updated: StudioJob
      if (!isHome && curJob) {
        const prevRes = normRes(curJob.spec?.resolution, defaults.resolution)
        const revArgs: Record<string, unknown> = {
          session_id: curJob.session_id,
          instruction: text,
          ...(settings.director ? { model: settings.director } : {}),
          video_model: settings.model,
        }
        if (normRes(settings.quality) !== prevRes) revArgs.resolution = normRes(settings.quality)
        if (recovering) revArgs.resume_only = true
        else if (interruptMode) revArgs.interrupt = true
        if (!quickResumeTarget && readyPaths.length) revArgs.assets = readyPaths
        if (scopeDraft.skillsTouched) revArgs.skills = settings.skills.slice()
        updated = await deps.callTool<StudioJob>("video_revise", revArgs, 180000)
      } else {
        const durMatch = /^(\d+)s$/i.exec(settings.length)
        const fpsMatch = /^(\d+)/.exec(settings.fps)
        const createArgs: Record<string, unknown> = {
          prompt: text,
          ...(settings.director ? { model: settings.director } : {}),
          video_model: settings.model,
          aspect_ratio: settings.aspect,
          resolution: normRes(settings.quality),
          fps: fpsMatch ? Number(fpsMatch[1]) : 30,
          motion_mode: settings.mode,
          skills: settings.skills.slice(),
        }
        if (durMatch) createArgs.duration_seconds = Number(durMatch[1])
        if (settings.style.trim()) createArgs.style = settings.style.trim()
        if (readyPaths.length) createArgs.assets = readyPaths
        updated = await deps.callTool<StudioJob>("video_create", createArgs, 240000)
      }

      if (wsAtCall !== workspaceSeq) return null
      upsertJob(updated)

      drafts[scopeKey] = draftAfterSubmission(getDraft(scopeKey), scopeDraft, quickResumeTarget ? undefined : rawInput)

      if (selected === scopeKey) {
        if (isHome) {
          switchSession(updated.session_id)
          if (updated.status === "running" || !hasVideoArtifact(updated)) {
            deps.onSchedulePoll?.(updated.session_id, 1400, false, true)
          }
        } else {
          deps.onSchedulePoll?.(updated.session_id, 1400, false, true)
        }
      }
      return updated
    } catch (err) {
      if (wsAtCall !== workspaceSeq) return null
      if (selected === scopeKey) deps.onError?.((err as Error).message)
      if (!isHome && selected === scopeKey) deps.onSchedulePoll?.(scopeKey, 1400)
      return null
    } finally {
      sending = false
      retrying = false
    }
  }

  async function terminateJob(sessionId: string, archiveFromCloud = false): Promise<StudioJob | null> {
    const target = jobs.find((j) => j.session_id === sessionId) ?? null
    if (!sessionId || stoppingId || sending || retrying || (!archiveFromCloud && target?.cancel_pending)) {
      return null
    }
    const wsAtCall = workspaceSeq
    if (selected === sessionId) {
      jobOpSeq += 1
      deps.onStopPoll?.()
    }
    stoppingId = sessionId
    try {
      const res = await deps.callTool<StudioJob>("video_cancel", {
        session_id: sessionId,
        archive: archiveFromCloud,
      })
      if (wsAtCall !== workspaceSeq) return null
      if (archiveFromCloud) {
        jobs = jobs.filter((j) => j.session_id !== sessionId)
        delete drafts[sessionId]
        if (selected === sessionId) switchSession(HOME_ID)
      } else {
        upsertJob(res)
        if (selected === sessionId && res.status === "running") {
          deps.onSchedulePoll?.(sessionId, 1400)
        }
      }
      return res
    } catch (err) {
      const toolErr = err as ToolError
      if (!archiveFromCloud && toolErr.code === "video/cancel-pending") {
        const cur = jobs.find((j) => j.session_id === sessionId)
        if (cur && cur.status === "running") upsertJob({ ...cur, cancel_pending: true })
      } else {
        deps.onError?.(toolErr.message)
      }
      if (selected === sessionId) deps.onSchedulePoll?.(sessionId, 1400)
      return null
    } finally {
      stoppingId = null
    }
  }

  async function prefillDraftFromJob(job: StudioJob): Promise<boolean> {
    if (hasPendingDraftContent(drafts, selected)) {
      deps.onError?.(deps.pendingDraftMessage?.() ?? "请先处理未发送的草稿和附件。")
      return false
    }
    let hydrated = job
    if (job.prompt_compacted) {
      try {
        hydrated = await deps.callTool<StudioJob>("video_status", {
          session_id: job.session_id,
          prefer_cache: true,
        })
        upsertJob(hydrated)
      } catch {
        /* fallback to existing prompt */
      }
    }
    drafts[HOME_ID] = buildReusableHomeDraft(hydrated, defaults)
    switchSession(HOME_ID)
    return true
  }

  return {
    get jobs() {
      return jobs
    },
    get selected() {
      return selected
    },
    get drafts() {
      return drafts
    },
    get sending() {
      return sending
    },
    get retrying() {
      return retrying
    },
    get stoppingId() {
      return stoppingId
    },
    currentJob,
    getDraft,
    updateDraft,
    upsertJob,
    isStopping,
    stopLabel,
    switchSession,
    pollJob,
    submit: (briefText?: string, interruptMode = false) => submitInternal(briefText, interruptMode, null),
    resumeJob: (job = currentJob()) => (job ? submitInternal("", false, job) : Promise.resolve(null)),
    terminateJob,
    prefillDraftFromJob,
  }
}
