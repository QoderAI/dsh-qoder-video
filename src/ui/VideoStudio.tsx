import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentProps } from "react"
import {
  QoderAddMediumLine,
  QoderExpandDiagonalLine,
  QoderFileCopyLine,
  QoderFilter3Line,
  QoderFullscreenExitLine,
  QoderMoreLine,
  QoderMovieLine,
  QoderSidebarFoldLine,
  QoderSidebarUnfoldLine,
} from "@ali/qoder-icon"
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  IconButton,
  Input,
  PanelToggleIcon,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Scrollbar,
  Tag,
  useTheme,
  type ThemeMode,
} from "@qoder-space/design-system"
import {
  SidebarNavMotionSurface,
  SidebarSessionActionSlot,
  SidebarUnreadIndicator,
  sidebarSessionActionButtonClassName,
  useThemeTransition,
} from "./shell"
import {
  createEmptyDraft,
  DEFAULT_SETTINGS,
  FALLBACK_SKILLS,
  FALLBACK_VIDEO_MODELS,
  type Film,
} from "./fixtures"
import videoLogoLight from "./media/QoderVideoLogo.svg"
import videoLogoDark from "./media/QoderVideoLogoDark.svg"
import { uniqueAssetName } from "./mediaPromptEditor"
import { detectSpecConflicts, type SpecConflict } from "./promptSpecConflicts"
import { VideoCinema } from "./VideoCinema"
import { StudioErrorBanner } from "./StudioErrorBanner"
import { VideoComposer } from "./VideoComposer"
import { VideoConversation } from "./VideoConversation"
import { VideoHome, type InspirationDraft } from "./VideoHome"
import {
  callTool,
  initializeMcpUi,
  isEmbeddedIframe,
  postToHost,
  rpc,
  subscribeBridge,
  type HostContextPayload,
  type ToolError,
} from "./mcpBridge"
import {
  clampContextMenuPosition,
  copyTextToClipboard,
  coverUrlOf,
  hasVideoArtifact,
  jobPromptOf,
  toolStepsOf,
} from "./runtimeHelpers"
import {
  buildReusableHomeDraft,
  draftAfterSubmission,
  hasPendingDraftContent,
  HOME_ID,
  isDownloadingJob,
  QUICK_RESUME_INSTRUCTION,
  revokeRemovedDraftPreviews,
  submissionError,
  type StudioError,
} from "./studioController"
import { fmtCredits, fmtLocalTime, normLang, normRes, studioI18n, trText, useVideoText } from "./text"
import type {
  AuthStatus,
  Draft,
  ModelOption,
  OpenStudioPayload,
  Panel,
  Settings,
  SkillOption,
  StagedAsset,
  StudioJob,
  StudioLocale,
  VideoModelOption,
} from "./types"

const MAX_ASSET_BYTES = 500 * 1024 * 1024
const MAX_SKILL_BYTES = 50 * 1024 * 1024
let assetSeq = 0

const VALID_THEME_MODES = new Set<ThemeMode>([
  "light",
  "dark",
  "auto",
  "bee",
  "bee-dark",
  "parchment",
  "parchment-dark",
  "mint",
  "mint-dark",
])

function applyColorModeToFamily(family: ThemeMode, colorMode: "light" | "dark"): ThemeMode {
  if (family.startsWith("bee")) return colorMode === "dark" ? "bee-dark" : "bee"
  if (family.startsWith("mint")) return colorMode === "dark" ? "mint-dark" : "mint"
  if (family.startsWith("parchment")) return colorMode === "dark" ? "parchment-dark" : "parchment"
  return colorMode
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const res = String(reader.result || "")
      const comma = res.indexOf(",")
      resolve(comma >= 0 ? res.slice(comma + 1) : res)
    }
    reader.onerror = () => reject(new Error("Failed to read local file"))
    reader.readAsDataURL(file)
  })
}

function VideoProjectRow({
  item,
  selected,
  contextMenuOpen,
  archivedLocal,
  locale,
  hostTimeZone,
  stopping,
  onOpen,
  onReuse,
  onCopyId,
  onStop,
  onToggleArchive,
  onDeleteCloud,
  onContextMenu,
}: {
  item: StudioJob
  selected: boolean
  contextMenuOpen: boolean
  archivedLocal: boolean
  locale: StudioLocale
  hostTimeZone?: string
  stopping: boolean
  onOpen: () => void
  onReuse: () => void
  onCopyId: () => void
  onStop: () => void
  onToggleArchive: () => void
  onDeleteCloud: () => void
  onContextMenu: (e: React.MouseEvent) => void
}) {
  const t = useVideoText()
  const [menuOpen, setMenuOpen] = useState(false)
  const isPendingCreate = item.session_id.startsWith("pending_")
  const done = item.status === "done"
  const isRun = item.status === "running"
  const cover = coverUrlOf(item)
  const credits = fmtCredits(item.credits_used)
  const timeStr = fmtLocalTime(item.updated_at || item.created_at, hostTimeZone)

  const subText =
    stopping || item.cancel_pending
      ? t("stopping")
      : isRun
        ? [item.stage?.label ? trText(item.stage.label, locale) : t("rendering"), credits ? `⚡ ${credits}` : ""]
            .filter(Boolean)
            .join(" · ")
        : [
            done ? t("completed") : item.status === "failed" ? t("error") : t("stopped"),
            credits ? `${credits} Cr` : "",
            timeStr,
          ]
            .filter(Boolean)
            .join(" · ")

  return (
    <SidebarNavMotionSurface
      active={selected || menuOpen || contextMenuOpen}
      data-job-row={item.session_id}
      className="vs-entry group/work-directory-chat"
      onContextMenu={onContextMenu}
    >
      <Button
        size="custom"
        className="vs-project"
        ghostHoverFeedback={false}
        aria-current={selected}
        data-open-job={item.session_id}
        onClick={onOpen}
      >
        {cover ? (
          <img src={cover} alt="" />
        ) : (
          <span className="vs-project-thumb" data-status={item.status}>
            <QoderMovieLine size={15} />
          </span>
        )}
        <span>
          {item.title || item.session_id}
          <small>{subText}</small>
        </span>
      </Button>
      {!isPendingCreate && (
        <SidebarSessionActionSlot actionsEnabled>
          <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
            <DropdownMenuTrigger asChild>
              <IconButton
                icon={<QoderMoreLine />}
                size="custom"
                variant="ghost"
                data-job-menu={item.session_id}
                aria-label={`${t("more")} · ${item.title || item.session_id}`}
                className={sidebarSessionActionButtonClassName}
                data-sidebar-session-action
              />
            </DropdownMenuTrigger>
            <DropdownMenuContent size="sm" align="end">
              <DropdownMenuItem onSelect={onReuse}>{t("reuse")}</DropdownMenuItem>
              <DropdownMenuItem onSelect={onCopyId}>{t("copyTaskId")}</DropdownMenuItem>
              {isRun ? (
                <DropdownMenuItem onSelect={onStop}>{t("stop")}</DropdownMenuItem>
              ) : (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={onToggleArchive}>
                    {t(archivedLocal ? "restore" : "archive")}
                  </DropdownMenuItem>
                  <DropdownMenuItem data-delete-cloud={item.session_id} onSelect={onDeleteCloud}>{t("deleteCloud")}</DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
          {done && Boolean(item.unread) && !selected && <SidebarUnreadIndicator label={t("completed")} />}
        </SidebarSessionActionSlot>
      )}
    </SidebarNavMotionSurface>
  )
}

export default function VideoStudio() {
  const t = useVideoText()
  const { resolvedTheme, setWindowThemeMode } = useTheme()
  const setThemeModeWithTransition = useThemeTransition(setWindowThemeMode)
  const dark = resolvedTheme.endsWith("-dark")

  const studioRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const root = studioRef.current
    if (!root) return
    // 主题生效的首帧让侧栏控件同步换色，下一帧恢复正常的悬停与聚焦过渡。
    root.dataset.switchingTheme = ""
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        delete root.dataset.switchingTheme
      })
    })
    return () => {
      cancelAnimationFrame(frame)
      delete root.dataset.switchingTheme
    }
  }, [resolvedTheme])
  const composerFocusRef = useRef<(() => void) | null>(null)
  const pollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const bgPollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const jobOpSeqRef = useRef(0)
  const workspaceSeqRef = useRef(0)
  const selectedRef = useRef<string>(HOME_ID)
  const jobsRef = useRef<StudioJob[]>([])
  const draftsRef = useRef<Record<string, Draft>>({})
  const opBusyRef = useRef(false)
  const bootedRef = useRef(false)
  const hostThemeFamilyRef = useRef<ThemeMode>("light")
  const hostColorModeRef = useRef<"light" | "dark" | null>(null)
  const lastServerThemeRef = useRef<string>("")

  const [locale, setLocale] = useState<StudioLocale>("zh")
  const [hostTimeZone, setHostTimeZone] = useState<string>("")
  const [hostDisplayMode, setHostDisplayMode] = useState<string>("")
  const [hostAvailableModes, setHostAvailableModes] = useState<string[]>([])

  const [auth, setAuth] = useState<AuthStatus | null>(null)
  const [authTokenInput, setAuthTokenInput] = useState("")
  const [authBaseUrlInput, setAuthBaseUrlInput] = useState("")
  const [authSaving, setAuthSaving] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)

  const [jobs, setJobs] = useState<StudioJob[]>([])
  const [selected, setSelected] = useState<string>(HOME_ID)
  const [drafts, setDrafts] = useState<Record<string, Draft>>(() => ({ [HOME_ID]: createEmptyDraft() }))
  const [archivedIds, setArchivedIds] = useState<Set<string>>(() => new Set())
  const [showArchived, setShowArchived] = useState(false)
  const [query, setQuery] = useState("")

  const [directorModels, setDirectorModels] = useState<ModelOption[]>([])
  const [videoModels, setVideoModels] = useState<VideoModelOption[]>(FALLBACK_VIDEO_MODELS)
  const [skillsCatalog, setSkillsCatalog] = useState<SkillOption[]>(FALLBACK_SKILLS)
  const [maxSkills, setMaxSkills] = useState(20)
  const [defaultDefaults, setDefaultDefaults] = useState({
    director: DEFAULT_SETTINGS.director,
    videoModel: "video_happywan_prime",
    resolution: "720P",
  })
  const [stageUrlPrefix, setStageUrlPrefix] = useState("")
  const [sampleUrlPrefix, setSampleUrlPrefix] = useState("")
  const [defaultOutDir, setDefaultOutDir] = useState("~/Movies/Qoder Video")

  const [sidebar, setSidebar] = useState(() => (typeof window !== "undefined" ? window.innerWidth > 960 : true))
  const [compact, setCompact] = useState(() => (typeof window !== "undefined" ? window.innerWidth <= 920 : false))
  const [panel, setPanel] = useState<Panel>("stage")
  const [cinemaOpen, setCinemaOpen] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [selectedFileId, setSelectedFileId] = useState<string | null>(null)
  const [selectedStepIdx, setSelectedStepIdx] = useState(0)
  const [liveFollow, setLiveFollow] = useState(true)

  const [sending, setSending] = useState(false)
  const [retrying, setRetrying] = useState(false)
  const [stoppingId, setStoppingId] = useState<string | null>(null)
  const [uploadingSkill, setUploadingSkill] = useState(false)
  const [pollFailures, setPollFailures] = useState(0)
  const [errorMsg, setErrorMsg] = useState<StudioError>("")
  const [review, setReview] = useState<{
    scopeKey: string
    brief: string
    rawBrief: string
    interrupt: boolean
    conflicts: SpecConflict[]
  } | null>(null)
  const [toastMsg, setToastMsg] = useState<{ text: string; isError?: boolean } | null>(null)
  const [ctxMenu, setCtxMenu] = useState<{ sessionId: string; left: number; top: number } | null>(null)

  selectedRef.current = selected
  jobsRef.current = jobs
  useLayoutEffect(() => {
    // Only release previews after React commits the new set of drafts.
    revokeRemovedDraftPreviews(draftsRef.current, drafts)
    draftsRef.current = drafts
  }, [drafts])

  const showToast = useCallback((text: string, isError = false) => {
    setToastMsg({ text, isError })
    window.setTimeout(() => {
      setToastMsg((cur) => (cur?.text === text ? null : cur))
    }, 2200)
  }, [])

  const applyLocale = useCallback((next: StudioLocale) => {
    setLocale(next)
    void studioI18n.changeLanguage(next)
    if (typeof document !== "undefined") {
      document.documentElement.lang = next === "en" ? "en" : next === "ko-KR" ? "ko" : "zh-CN"
    }
  }, [])

  const stopPoll = useCallback(() => {
    if (pollTimerRef.current) {
      clearTimeout(pollTimerRef.current)
      pollTimerRef.current = null
    }
  }, [])

  const upsertJob = useCallback((incoming: StudioJob) => {
    const isViewing = selectedRef.current === incoming.session_id
    const normalized = isViewing && incoming.unread ? { ...incoming, unread: false } : incoming
    if (isViewing && incoming.unread) {
      void callTool("video_status", {
        session_id: incoming.session_id,
        prefer_cache: true,
        mark_read: true,
      }).catch(() => {})
    }
    setJobs((prev) => {
      const idx = prev.findIndex((j) => j.session_id === normalized.session_id)
      const next = idx < 0 ? [normalized, ...prev] : prev.map((j, i) => (i === idx ? normalized : j))
      jobsRef.current = next
      return next
    })
    if (normalized.spec?.video_model) {
      setDrafts((cur) => {
        const d = cur[normalized.session_id]
        if (!d || d.videoModelTouched || d.settings.model === normalized.spec!.video_model) return cur
        return {
          ...cur,
          [normalized.session_id]: {
            ...d,
            settings: { ...d.settings, model: normalized.spec!.video_model! },
          },
        }
      })
    }
  }, [])

  const pollJob = useCallback(
    async (sessionId: string, preferCache = false, allowAutoResume = false) => {
      const opAtStart = jobOpSeqRef.current
      try {
        const prevJob = jobsRef.current.find((j) => j.session_id === sessionId)
        const prevHadVideo = hasVideoArtifact(prevJob ?? null)
        const updated = await callTool<StudioJob>("video_status", {
          session_id: sessionId,
          locale: studioI18n.language,
          prefer_cache: preferCache,
          allow_auto_resume: allowAutoResume,
          mark_read: selectedRef.current === sessionId,
        })
        if (jobOpSeqRef.current !== opAtStart) return
        setPollFailures(0)
        upsertJob(updated)
        if (selectedRef.current !== sessionId) return
        const nowHasVideo = hasVideoArtifact(updated)
        if (!prevHadVideo && nowHasVideo) {
          setSelectedFileId(null)
          setPanel("stage")
          setCinemaOpen(true)
        }
        if (updated.status === "running" || updated.cancel_pending) {
          stopPoll()
          pollTimerRef.current = setTimeout(() => {
            void pollJob(sessionId, false, !updated.cancel_pending)
          }, 3000)
        } else if (isDownloadingJob(updated)) {
          stopPoll()
          pollTimerRef.current = setTimeout(() => {
            void pollJob(sessionId, true, false)
          }, 1400)
        }
      } catch (err) {
        if (jobOpSeqRef.current !== opAtStart) return
        setPollFailures((n) => {
          const next = n + 1
          if (next >= 2) setErrorMsg((err as Error).message)
          const active = jobsRef.current.find((j) => j.session_id === sessionId)
          if (
            selectedRef.current === sessionId &&
            active &&
            (active.status === "running" || active.cancel_pending || isDownloadingJob(active))
          ) {
            stopPoll()
            pollTimerRef.current = setTimeout(
              () => void pollJob(sessionId, active.status !== "running" && !active.cancel_pending, allowAutoResume),
              Math.min(12000, 3000 * next),
            )
          }
          return next
        })
      }
    },
    [stopPoll, upsertJob],
  )

  const schedulePoll = useCallback(
    (sessionId: string, ms = 2500, preferCache = false, allowAutoResume = false) => {
      if (selectedRef.current !== sessionId) return
      stopPoll()
      pollTimerRef.current = setTimeout(() => {
        void pollJob(sessionId, preferCache, allowAutoResume)
      }, ms)
    },
    [pollJob, stopPoll],
  )

  // Background polling for non-selected running jobs
  useEffect(() => {
    const bgRunning = jobs.filter(
      (j) => j.session_id !== selected && j.status === "running" && !j.session_id.startsWith("pending_"),
    )
    if (!bgRunning.length) return
    bgPollTimerRef.current = setTimeout(async () => {
      for (const target of bgRunning.slice(0, 3)) {
        try {
          const updated = await callTool<StudioJob>(
            "video_status",
            { session_id: target.session_id, locale: studioI18n.language, allow_auto_resume: !target.cancel_pending },
            15000,
          )
          if (selectedRef.current !== target.session_id) upsertJob(updated)
        } catch {
          /* keep last known state */
        }
      }
    }, 9000)
    return () => {
      if (bgPollTimerRef.current) {
        clearTimeout(bgPollTimerRef.current)
        bgPollTimerRef.current = null
      }
    }
  }, [jobs, selected, upsertJob])

  const selectSession = useCallback(
    (id: string, requestedPanel?: Panel | null) => {
      jobOpSeqRef.current += 1
      stopPoll()
      setReview(null)
      setErrorMsg("")
      setPollFailures(0)
      setSelected(id)
      selectedRef.current = id
      setSelectedFileId(null)
      setExpanded(false)
      setLiveFollow(true)

      if (id === HOME_ID) {
        setCinemaOpen(false)
        setDrafts((cur) =>
          cur[HOME_ID]
            ? cur
            : {
                ...cur,
                [HOME_ID]: createEmptyDraft({
                  model: defaultDefaults.videoModel,
                  quality: defaultDefaults.resolution,
                }),
              },
        )
        return
      }

      const target = jobsRef.current.find((j) => j.session_id === id)
      if (target) {
        if (target.unread) {
          setJobs((prev) =>
            prev.map((j) => (j.session_id === id && j.unread ? { ...j, unread: false } : j)),
          )
        }
        const hasVid = hasVideoArtifact(target)
        const hasSteps = toolStepsOf(target).length > 0
        const nextPanel: Panel =
          requestedPanel ?? (hasVid ? "stage" : target.status === "running" && hasSteps ? "live" : "stage")
        setPanel(nextPanel)
        setCinemaOpen(Boolean(requestedPanel || hasVid))
        if ((studioRef.current?.clientWidth ?? 1200) <= 920) setSidebar(false)

        setDrafts((cur) => {
          if (cur[id]) {
            const d = cur[id]
            const liveVideo = target.spec?.video_model
            if (!d.videoModelTouched && liveVideo && d.settings.model !== liveVideo) {
              return { ...cur, [id]: { ...d, settings: { ...d.settings, model: liveVideo } } }
            }
            return cur
          }
          const sp = target.spec || {}
          return {
            ...cur,
            [id]: createEmptyDraft({
              director: "",
              model: sp.video_model || defaultDefaults.videoModel,
              quality: normRes(sp.resolution, defaultDefaults.resolution),
              aspect: sp.aspect_ratio || "16:9",
              fps: sp.fps ? `${sp.fps}fps` : "30fps",
              length: sp.duration_seconds ? `${sp.duration_seconds}s` : "Auto",
              mode: (sp.motion_mode as Settings["mode"]) || "auto",
              style: sp.style || "",
              skills: Array.isArray(sp.skill_ids) ? [...sp.skill_ids] : [],
            }),
          }
        })

        if (!id.startsWith("pending_")) {
          void pollJob(
            id,
            Boolean(target.status !== "running" && !target.cancel_pending && target.credits_used != null && hasVid),
            Boolean(target.status === "running" && !target.cancel_pending),
          )
        }
      }
    },
    [defaultDefaults, pollJob, stopPoll],
  )

  const applyServerThemeMode = useCallback(
    (rawMode?: string | null, animate = false) => {
      if (!rawMode || !VALID_THEME_MODES.has(rawMode as ThemeMode)) return
      const mode = rawMode as ThemeMode
      const serverChanged = lastServerThemeRef.current !== "" && lastServerThemeRef.current !== mode
      lastServerThemeRef.current = mode
      hostThemeFamilyRef.current = mode
      if (serverChanged && mode !== "auto") {
        hostColorModeRef.current = mode === "dark" || mode.endsWith("-dark") ? "dark" : "light"
      }
      const nextMode = hostColorModeRef.current ? applyColorModeToFamily(mode, hostColorModeRef.current) : mode
      if (animate) setThemeModeWithTransition(nextMode)
      else setWindowThemeMode(nextMode)
    },
    [setThemeModeWithTransition, setWindowThemeMode],
  )

  const applyHostContext = useCallback(
    (ctx: HostContextPayload | null) => {
      if (!ctx || typeof ctx !== "object") return
      if (ctx.theme === "light" || ctx.theme === "dark") {
        const changed = hostColorModeRef.current !== null && hostColorModeRef.current !== ctx.theme
        hostColorModeRef.current = ctx.theme
        const nextMode = applyColorModeToFamily(hostThemeFamilyRef.current, ctx.theme)
        if (changed && bootedRef.current) setThemeModeWithTransition(nextMode)
        else setWindowThemeMode(nextMode)
      }
      const hostLoc = normLang(ctx.locale || ctx.language || ctx.displayLanguage || ctx.i18n?.locale)
      if (hostLoc) {
        applyLocale(hostLoc)
      }
      if ((hostLoc || ctx.theme === "light" || ctx.theme === "dark") && bootedRef.current) {
        void callTool<OpenStudioPayload>("open_video_studio", {
          ...(hostLoc ? { locale: hostLoc } : {}),
          session_id: selectedRef.current !== HOME_ID ? selectedRef.current : undefined,
          limit: 30,
        })
          .then((st) => {
            if (!st) return
            if (st.theme_mode) applyServerThemeMode(st.theme_mode)
            if (st.auth) setAuth(st.auth)
            if (Array.isArray(st.models)) {
              setDirectorModels(st.models)
              setDefaultDefaults((prev) => ({ ...prev, director: st.default_model || "" }))
            }
            if (Array.isArray(st.video_models) && st.video_models.length) setVideoModels(st.video_models)
            if (Array.isArray(st.skills) && st.skills.length) setSkillsCatalog(st.skills)
          })
          .catch(() => {})
      }
      if (typeof ctx.displayMode === "string") {
        setHostDisplayMode(ctx.displayMode)
        if (ctx.displayMode === "inline") {
          postToHost({ method: "ui/notifications/size-changed", params: { height: 560 } })
        }
      }
      if (Array.isArray(ctx.availableDisplayModes)) setHostAvailableModes(ctx.availableDisplayModes)
      if (typeof ctx.timeZone === "string" && ctx.timeZone.trim()) setHostTimeZone(ctx.timeZone.trim())
    },
    [applyLocale, applyServerThemeMode, setThemeModeWithTransition, setWindowThemeMode],
  )

  // Initial boot + host bridge subscription
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const urlTheme = params.get("theme")
    if (urlTheme && VALID_THEME_MODES.has(urlTheme as ThemeMode)) {
      hostThemeFamilyRef.current = urlTheme as ThemeMode
      if (urlTheme === "light" || urlTheme === "dark") hostColorModeRef.current = urlTheme
      setWindowThemeMode(urlTheme as ThemeMode)
    }
    const urlLang = normLang(params.get("lang") || params.get("locale"))
    const navLang = typeof navigator !== "undefined" ? normLang(navigator.language) : ""
    if (urlLang) applyLocale(urlLang)
    else if (navLang) applyLocale(navLang)

    let pinnedSid = params.get("session_id") || ""

    const unsub = subscribeBridge({
      onHostContext: applyHostContext,
      onToolInput: (inArgs) => {
        if (typeof inArgs.session_id === "string" && inArgs.session_id.trim()) {
          pinnedSid = inArgs.session_id.trim()
          if (jobsRef.current.some((j) => j.session_id === pinnedSid) && selectedRef.current !== pinnedSid) {
            selectSession(pinnedSid)
          }
        }
      },
      onToolResult: (sc) => {
        const sid = String(sc.session_id || sc.active_session_id || "")
        if (sc.session_id && sc.status) upsertJob(sc as unknown as StudioJob)
        if (sid && selectedRef.current !== sid) selectSession(sid)
      },
    })

    let lastThemeProbeAt = 0
    const syncDesktopTheme = () => {
      if (urlTheme || !bootedRef.current) return
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return
      const now = Date.now()
      if (now - lastThemeProbeAt < 1500) return
      lastThemeProbeAt = now
      void callTool<AuthStatus>("video_auth", {})
        .then((st) => {
          if (st?.theme_mode && st.theme_mode !== lastServerThemeRef.current) {
            applyServerThemeMode(st.theme_mode, true)
          }
        })
        .catch(() => {})
    }
    const media = !urlTheme ? window.matchMedia?.("(prefers-color-scheme: dark)") : null
    const onSystemColorChange = (e: MediaQueryListEvent) => {
      if (!bootedRef.current) return
      const nextColor: "light" | "dark" = e.matches ? "dark" : "light"
      hostColorModeRef.current = nextColor
      setThemeModeWithTransition(applyColorModeToFamily(hostThemeFamilyRef.current, nextColor))
      syncDesktopTheme()
    }
    media?.addEventListener("change", onSystemColorChange)
    window.addEventListener("focus", syncDesktopTheme)
    document.addEventListener("visibilitychange", syncDesktopTheme)

    ;(async () => {
      const hostCtx = await initializeMcpUi()
      if (hostCtx) applyHostContext(hostCtx)
      try {
        const openArgs: Record<string, unknown> = {}
        if (pinnedSid) openArgs.session_id = pinnedSid
        const reqLoc = urlLang || normLang(hostCtx?.locale || hostCtx?.language || hostCtx?.displayLanguage)
        if (reqLoc) openArgs.locale = reqLoc
        const st = await callTool<OpenStudioPayload>("open_video_studio", openArgs)
        const serverLoc = normLang(st.locale)
        if (serverLoc && !urlLang && !hostCtx?.locale) applyLocale(serverLoc)
        if (st.theme_mode && !urlTheme) applyServerThemeMode(st.theme_mode)

        setAuth(st.auth)
        setAuthBaseUrlInput(
          (st.auth?.source === "plugin" ? st.auth.base_url : st.auth?.default_base_url || st.auth?.base_url) || "",
        )
        const loadedJobs = st.jobs || []
        setJobs(loadedJobs)
        jobsRef.current = loadedJobs

        if (Array.isArray(st.models)) setDirectorModels(st.models)
        if (Array.isArray(st.video_models) && st.video_models.length) setVideoModels(st.video_models)
        if (Array.isArray(st.skills) && st.skills.length) setSkillsCatalog(st.skills)
        if (st.max_skills) setMaxSkills(st.max_skills)
        if (st.stage_url_prefix) setStageUrlPrefix(st.stage_url_prefix)
        if (st.sample_url_prefix) setSampleUrlPrefix(st.sample_url_prefix)
        if (st.default_out_dir) setDefaultOutDir(st.default_out_dir)

        const defDir = st.default_model || ""
        const defVid = st.default_video_model || "video_happywan_prime"
        const defRes = normRes(st.default_resolution, "720P")
        setDefaultDefaults({ director: defDir, videoModel: defVid, resolution: defRes })
        // The composer is editable while the host loads the account's model catalog.
        setDrafts((cur) => {
          const draft = cur[HOME_ID]
          const settings = { ...draft.settings }
          if (settings.model === DEFAULT_SETTINGS.model) settings.model = defVid
          if (settings.quality === DEFAULT_SETTINGS.quality) settings.quality = defRes
          return { ...cur, [HOME_ID]: { ...draft, settings } }
        })

        bootedRef.current = true
        if (loadedJobs.length && params.get("empty") !== "1" && !hasPendingDraftContent(draftsRef.current, HOME_ID)) {
          const targetId = pinnedSid || st.active_session_id || loadedJobs[0].session_id
          const target = loadedJobs.find((x) => x.session_id === targetId) || loadedJobs[0]
          selectSession(target.session_id)
        }
      } catch (err) {
        bootedRef.current = true
        setErrorMsg((err as Error).message)
      }
    })()

    return () => {
      unsub()
      media?.removeEventListener("change", onSystemColorChange)
      window.removeEventListener("focus", syncDesktopTheme)
      document.removeEventListener("visibilitychange", syncDesktopTheme)
      stopPoll()
    }
  }, [])

  // Resize observer & global keyboard shortcuts (⌘B, Escape)
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const narrow = entry.contentRect.width <= 920
      setCompact(narrow)
      if (narrow) setSidebar(false)
    })
    if (studioRef.current) observer.observe(studioRef.current)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "b") {
        e.preventDefault()
        setSidebar((s) => !s)
      } else if (e.key === "Escape" && ctxMenu) {
        setCtxMenu(null)
      }
    }
    const closeCtx = () => setCtxMenu(null)
    window.addEventListener("keydown", onKeyDown)
    window.addEventListener("click", closeCtx)
    window.addEventListener("blur", closeCtx)
    return () => {
      window.removeEventListener("keydown", onKeyDown)
      window.removeEventListener("click", closeCtx)
      window.removeEventListener("blur", closeCtx)
    }
  }, [ctxMenu])

  const activeJob = useMemo(() => jobs.find((j) => j.session_id === selected) ?? null, [jobs, selected])
  const activeDraft = drafts[selected] ?? createEmptyDraft()

  const updateDraftFor = useCallback((scopeKey: string, patch: Partial<Draft>) => {
    setDrafts((cur) => {
      const base = cur[scopeKey] ?? createEmptyDraft()
      return { ...cur, [scopeKey]: { ...base, ...patch } }
    })
  }, [])

  const visibleJobs = useMemo(() => {
    const q = query.trim().toLowerCase()
    return jobs.filter((item) => {
      const isArch = archivedIds.has(item.session_id)
      if (isArch !== showArchived) return false
      if (!q) return true
      const hay = `${item.title || ""} ${item.prompt || ""} ${item.session_id}`.toLowerCase()
      return hay.includes(q)
    })
  }, [jobs, archivedIds, showArchived, query])

  const preuploadAssetPaths = useCallback(
    (paths: readonly string[]) => {
      const clean = paths.map((p) => p.trim()).filter(Boolean)
      if (!clean.length) return
      const model = draftsRef.current[selectedRef.current]?.settings.director
      void callTool("video_preupload_assets", { assets: clean, ...(model ? { model } : {}) }, 300000).catch(() => {})
    },
    [],
  )

  // Stage local browser files into any target asset list (home/chat draft or inspiration dialog draft)
  const stageFilesIntoList = useCallback(
    (
      fileList: FileList | File[],
      getCurrentAssets: () => StagedAsset[],
      setNextAssets: (updater: (prev: StagedAsset[]) => StagedAsset[]) => void,
      onNotice: (msg: string) => void,
    ): StagedAsset[] => {
      const incoming = Array.from(fileList)
      if (!incoming.length) return []
      const unsupported = incoming.some(
        (f) =>
          f.type
            ? !/^(?:image|audio|video)\//i.test(f.type)
            : !/\.(?:png|jpe?g|webp|gif|svg|bmp|mp4|mov|mkv|webm|mp3|wav|m4a|aac)$/i.test(f.name || ""),
      )
      if (unsupported) {
        onNotice(t("unsupportedMedia"))
        return []
      }
      const existing = getCurrentAssets()
      if (existing.length + incoming.length > 24 || incoming.some((f) => f.size > MAX_ASSET_BYTES)) {
        onNotice(t("limit"))
        return []
      }
      onNotice("")

      const createdItems: { item: StagedAsset; file: File; rawName: string }[] = []
      const snapshotList = [...existing]
      for (const file of incoming) {
        let rawName = file.name || ""
        if (
          !rawName ||
          /^(?:image|img|paste|clipboard|screenshot|粘贴的图片|图片|截屏)(?:[\s_-]*\d+|\s*\(\d+\))?\.[a-z0-9]+$/iu.test(
            rawName,
          )
        ) {
          const ext = file.type?.split("/")[1]?.replace(/[^a-z0-9]/gi, "") || "png"
          rawName = `paste-${String(Date.now()).slice(-6)}-${assetSeq + 1}.${ext}`
        }
        const displayName = uniqueAssetName(snapshotList, rawName)
        const isImg = file.type?.startsWith("image/") || /\.(?:png|jpe?g|webp|gif|svg|bmp)$/i.test(rawName)
        const isVid = file.type?.startsWith("video/") || /\.(?:mp4|mov|mkv|webm)$/i.test(rawName)
        const isAud = file.type?.startsWith("audio/") || /\.(?:mp3|wav|m4a|aac)$/i.test(rawName)
        const objectUrl = typeof URL !== "undefined" && URL.createObjectURL ? URL.createObjectURL(file) : ""
        const item: StagedAsset = {
          id: `ast-${++assetSeq}`,
          name: displayName,
          path: "",
          size: file.size || 0,
          kind: isVid ? "video" : isAud ? "audio" : "image",
          thumbUrl: isImg ? objectUrl : undefined,
          previewUrl: objectUrl || undefined,
          mimeType: file.type || undefined,
          uploading: true,
        }
        snapshotList.push(item)
        createdItems.push({ item, file, rawName })
      }

      setNextAssets((prev) => [...prev, ...createdItems.map((c) => c.item)])

      void (async () => {
        const preuploadBatch: string[] = []
        for (const { item, file, rawName } of createdItems) {
          try {
            let staged: { staged_path: string; filename?: string; size?: number } | null = null
            if (stageUrlPrefix) {
              try {
                const stageUrl = stageUrlPrefix.includes("?")
                  ? `${stageUrlPrefix}${encodeURIComponent(rawName)}`
                  : `${stageUrlPrefix.replace(/\/+$/, "")}/${encodeURIComponent(rawName)}`
                const resp = await fetch(stageUrl, {
                  method: "POST",
                  headers: { "Content-Type": file.type || "application/octet-stream" },
                  body: file,
                })
                const data = (await resp.json()) as {
                  ok?: boolean
                  staged_path: string
                  filename?: string
                  size?: number
                  error?: string
                }
                if (!resp.ok || !data?.ok) throw new Error(data?.error || `HTTP ${resp.status}`)
                staged = data
              } catch (httpErr) {
                if (file.size > 25 * 1024 * 1024) throw httpErr
              }
            }
            if (!staged) {
              const b64 = await fileToBase64(file)
              staged = await callTool<{ staged_path: string; filename?: string; size?: number }>(
                "video_stage_asset",
                { filename: rawName, data_base64: b64 },
                120000,
              )
            }
            preuploadBatch.push(staged.staged_path)
            setNextAssets((prev) =>
              prev.map((a) =>
                a.id === item.id
                  ? {
                      ...a,
                      path: staged!.staged_path,
                      size: staged!.size || a.size,
                      uploading: false,
                    }
                  : a,
              ),
            )
          } catch (err) {
            const urlToRevoke = item.previewUrl || item.thumbUrl
            if (urlToRevoke && urlToRevoke.startsWith("blob:")) URL.revokeObjectURL(urlToRevoke)
            setNextAssets((prev) => prev.filter((a) => a.id !== item.id))
            onNotice((err as Error).message)
          }
        }
        if (preuploadBatch.length) preuploadAssetPaths(preuploadBatch)
      })()

      return createdItems.map((c) => c.item)
    },
    [preuploadAssetPaths, stageUrlPrefix, t],
  )

  const handleStageFiles = useCallback(
    (fileList: FileList | File[]): StagedAsset[] => {
      const scopeKey = selectedRef.current
      const added = stageFilesIntoList(
        fileList,
        () => (draftsRef.current[scopeKey] ?? createEmptyDraft()).assets,
        (updater) => {
          setDrafts((cur) => {
            const d = cur[scopeKey] ?? createEmptyDraft()
            return { ...cur, [scopeKey]: { ...d, assets: updater(d.assets) } }
          })
        },
        setErrorMsg,
      )
      composerFocusRef.current?.()
      return added
    },
    [stageFilesIntoList],
  )

  const handleAddManualAssetPath = useCallback(
    (rawPath: string) => {
      const p = rawPath.trim()
      if (!p) return
      const scopeKey = selectedRef.current
      const curAssets = (draftsRef.current[scopeKey] ?? createEmptyDraft()).assets
      if (curAssets.some((a) => a.path === p)) return
      if (curAssets.length >= 24) {
        setErrorMsg(t("limit"))
        return
      }
      const cleanDisp = p.replace(/^['"]|['"]$/g, "").split(/[\\/]/).pop() || p
      const item: StagedAsset = {
        id: `ast-${++assetSeq}`,
        name: cleanDisp,
        path: p,
        size: 0,
        kind: /\.(mp4|mov|webm|mkv)$/i.test(cleanDisp)
          ? "video"
          : /\.(mp3|wav|m4a|aac)$/i.test(cleanDisp)
            ? "audio"
            : "file",
        uploading: false,
      }
      updateDraftFor(scopeKey, { assets: [...curAssets, item] })
      preuploadAssetPaths([p])
    },
    [preuploadAssetPaths, t, updateDraftFor],
  )

  const handleRemoveAsset = useCallback((id: string) => {
    const scopeKey = selectedRef.current
    setDrafts((cur) => {
      const d = cur[scopeKey] ?? createEmptyDraft()
      return { ...cur, [scopeKey]: { ...d, assets: d.assets.filter((a) => a.id !== id) } }
    })
  }, [])

  const applyUploadedSkill = useCallback(
    (sk: SkillOption) => {
      if (!sk?.id) return
      setSkillsCatalog((prev) => {
        const idx = prev.findIndex((x) => x.id === sk.id)
        if (idx >= 0) {
          const next = prev.slice()
          next[idx] = sk
          return next
        }
        return [prev[0], sk, ...prev.slice(1)].filter(Boolean)
      })
      const scopeKey = selectedRef.current
      setDrafts((cur) => {
        const d = cur[scopeKey] ?? createEmptyDraft()
        const curSkills = d.settings.skills
        if (curSkills.includes(sk.id) || curSkills.length >= maxSkills) return cur
        return {
          ...cur,
          [scopeKey]: {
            ...d,
            skillsTouched: true,
            settings: { ...d.settings, skills: [...curSkills, sk.id] },
          },
        }
      })
    },
    [maxSkills],
  )

  const stageRawFileToPath = useCallback(
    async (file: File): Promise<string> => {
      const rawName = file.name || "skill-file"
      if (stageUrlPrefix) {
        try {
          const stageUrl = stageUrlPrefix.includes("?")
            ? `${stageUrlPrefix}${encodeURIComponent(rawName)}`
            : `${stageUrlPrefix.replace(/\/+$/, "")}/${encodeURIComponent(rawName)}`
          const resp = await fetch(stageUrl, {
            method: "POST",
            headers: { "Content-Type": file.type || "application/octet-stream" },
            body: file,
          })
          const data = (await resp.json()) as { ok?: boolean; staged_path?: string }
          if (resp.ok && data?.ok && data.staged_path) return data.staged_path
        } catch (err) {
          if (file.size > 25 * 1024 * 1024) throw err
        }
      }
      const b64 = await fileToBase64(file)
      const staged = await callTool<{ staged_path: string }>(
        "video_stage_asset",
        { filename: rawName, data_base64: b64 },
        120000,
      )
      return staged.staged_path
    },
    [stageUrlPrefix],
  )

  const handleUploadSkillFiles = useCallback(
    async (fileList: FileList | File[], isFolder: boolean) => {
      const files = Array.from(fileList)
      if (!files.length || uploadingSkill) return
      const wsAtStart = workspaceSeqRef.current
      setUploadingSkill(true)
      try {
        if (!isFolder && files.length === 1) {
          if (files[0].size > MAX_SKILL_BYTES) throw new Error(t("skillLimit"))
          const sp = await stageRawFileToPath(files[0])
          if (wsAtStart !== workspaceSeqRef.current) return
          const res = await callTool<{ skill?: SkillOption }>("video_skill_upload", { path: sp }, 240000)
          if (wsAtStart !== workspaceSeqRef.current) return
          if (res?.skill) applyUploadedSkill(res.skill)
        } else {
          const entries: { rel_path: string; staged_path: string }[] = []
          let totalSz = 0
          for (const f of files) {
            const rel = (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name
            if (/(?:^|\/)(?:\.git|node_modules|__MACOSX|\.DS_Store)(?:\/|$)/.test(rel)) continue
            totalSz += f.size || 0
            if (totalSz > MAX_SKILL_BYTES) throw new Error(t("skillLimit"))
            const pth = await stageRawFileToPath(f)
            if (wsAtStart !== workspaceSeqRef.current) return
            entries.push({ rel_path: rel, staged_path: pth })
          }
          if (wsAtStart !== workspaceSeqRef.current) return
          const res = await callTool<{ skill?: SkillOption }>("video_skill_upload", { files: entries }, 240000)
          if (wsAtStart !== workspaceSeqRef.current) return
          if (res?.skill) applyUploadedSkill(res.skill)
        }
      } catch (err) {
        if (wsAtStart === workspaceSeqRef.current) setErrorMsg((err as Error).message)
      } finally {
        setUploadingSkill(false)
      }
    },
    [applyUploadedSkill, stageRawFileToPath, t, uploadingSkill],
  )

  const handleUploadSkillPath = useCallback(
    async (rawPath: string) => {
      const p = rawPath.trim()
      if (!p || uploadingSkill) return
      setUploadingSkill(true)
      try {
        const res = await callTool<{ skill?: SkillOption }>("video_skill_upload", { path: p }, 240000)
        if (res?.skill) applyUploadedSkill(res.skill)
      } catch (err) {
        setErrorMsg((err as Error).message)
      } finally {
        setUploadingSkill(false)
      }
    },
    [applyUploadedSkill, uploadingSkill],
  )

  const buildCreationArgs = useCallback(
    (text: string, settings: Settings) => {
      const durMatch = /^(\d+(?:\.\d+)?)s$/i.exec(settings.length)
      const fpsMatch = /^(\d+)/.exec(settings.fps)
      const parsedFps = fpsMatch ? Number(fpsMatch[1]) : 30
      const parsedDur = durMatch ? Math.min(180, Math.max(3, Math.round(Number(durMatch[1])))) : undefined
      const resolvedQuality = normRes(settings.quality)
      const createArgs: Record<string, unknown> = {
        locale,
        prompt: text,
        ...(settings.director ? { model: settings.director } : {}),
        video_model: settings.model,
        aspect_ratio: settings.aspect,
        resolution: resolvedQuality,
        fps: parsedFps,
        motion_mode: settings.mode,
        skills: settings.skills.slice(),
      }
      if (parsedDur) createArgs.duration_seconds = parsedDur
      if (settings.style.trim()) createArgs.style = settings.style.trim()
      return { createArgs, parsedFps, parsedDur, resolvedQuality }
    },
    [locale],
  )

  // Submit create / steer / interrupt / resume
  const handleSubmit = useCallback(
    async (
      briefText: string,
      interruptMode = false,
      quickResumeJob?: StudioJob,
      settingsOverride?: Partial<Settings>,
      restartFrom?: string,
      retryRequest?: { request: string; changed: boolean },
    ) => {
      const scopeKey = quickResumeJob ? quickResumeJob.session_id : selectedRef.current
      const isHome = scopeKey === HOME_ID
      const curJob = isHome ? null : jobsRef.current.find((j) => j.session_id === scopeKey) ?? null
      const hasDeliveredVideo = Boolean(
        curJob &&
          Array.isArray(curJob.artifacts) &&
          curJob.artifacts.some((a) => a && (a.kind === "video" || /\.(mp4|mov|webm)$/i.test(a.filename || ""))),
      )
      const canQuickResume = Boolean(curJob && (curJob.status === "failed" || curJob.status === "cancelled"))
      const recovering = Boolean(
        quickResumeJob
          ? canQuickResume
          : curJob && (curJob.status === "failed" || (curJob.status === "cancelled" && !hasDeliveredVideo)),
      )

      if (opBusyRef.current || sending || retrying || stoppingId || curJob?.terminated || curJob?.cancel_pending) return
      if (quickResumeJob && (!canQuickResume || quickResumeJob.session_id !== selectedRef.current)) return

      const scopeDraft = draftsRef.current[scopeKey] ?? createEmptyDraft()
      const settings = settingsOverride ? { ...scopeDraft.settings, ...settingsOverride } : scopeDraft.settings
      const snapshotAssets = scopeDraft.assets.slice()
      const readyPaths = snapshotAssets.map((a) => a.path).filter(Boolean)

      let text = quickResumeJob ? QUICK_RESUME_INSTRUCTION : briefText.trim()
      if (!text && !isHome && readyPaths.length) {
        text = "请结合新挂载的素材继续制作与混剪"
      }
      if (!text || uploadingSkill || snapshotAssets.some((a) => a.uploading)) return

      const wsAtCall = workspaceSeqRef.current
      let attemptSeq = jobOpSeqRef.current
      if (selectedRef.current === scopeKey) {
        jobOpSeqRef.current += 1
        attemptSeq = jobOpSeqRef.current
        stopPoll()
      }
      opBusyRef.current = true
      setSending(true)
      setRetrying(Boolean(quickResumeJob))
      setErrorMsg("")

      let tempSessionId = ""
      let resumeRequest: string | false = false

      try {
        let updated: StudioJob
        if (!isHome && curJob) {
          const prevRes = normRes(curJob.spec?.resolution, defaultDefaults.resolution)
          const revArgs: Record<string, unknown> = {
            locale,
            session_id: curJob.session_id,
            instruction: text,
            ...(settings.director ? { model: settings.director } : {}),
            ...(scopeDraft.videoModelTouched ? { video_model: settings.model } : {}),
          }
          if (normRes(settings.quality) !== prevRes) revArgs.resolution = normRes(settings.quality)
          if (recovering) revArgs.resume_only = true
          else if (interruptMode) revArgs.interrupt = true
          if (!quickResumeJob && readyPaths.length) revArgs.assets = readyPaths
          if (scopeDraft.skillsTouched) revArgs.skills = settings.skills.slice()

          resumeRequest = Boolean(revArgs.resume_only) && JSON.stringify(revArgs)
          if (retryRequest) {
            if (resumeRequest !== retryRequest.request) {
              throw new Error(t("requestChangedBeforeRetry"))
            }
            if (retryRequest.changed) revArgs.retry_with_changes = true
            else revArgs.retry_resume = true
          }

          updated = await callTool<StudioJob>("video_revise", revArgs, 180000)
        } else {
          const { createArgs, parsedFps, parsedDur, resolvedQuality } = buildCreationArgs(text, settings)
          const copy = scopeDraft.copiedRestart
          if (copy) {
            updateDraftFor(HOME_ID, { copiedRestart: undefined })
          }
          let effectiveRestart = restartFrom
          if (
            !effectiveRestart &&
            copy &&
            copy.request === JSON.stringify(createArgs) &&
            copy.names.length === snapshotAssets.length &&
            snapshotAssets.every((a, i) => a.name === copy.names[i])
          ) {
            effectiveRestart = copy.sessionId
            if (copy.title) createArgs.title = copy.title
            if (copy.language) createArgs.language = copy.language
            if (copy.maxCreditCost) createArgs.max_credit_cost = copy.maxCreditCost
          }
          if (readyPaths.length) createArgs.assets = readyPaths
          if (effectiveRestart) createArgs.restart_from = effectiveRestart

          // 乐观秒开：点击发送立即切入新会话视图并展示素材上传/沙箱初始化进度，告别首页等待卡顿
          tempSessionId = `pending_${Date.now()}`
          const nowIso = new Date().toISOString()
          const hasVideoAsset = snapshotAssets.some((a) => a.kind === "video")
          const creatingStageLabel = snapshotAssets.length
            ? t(hasVideoAsset ? "uploadingVideoStage" : "uploadingAssetStage")
            : t("allocatingSandboxStage")
          const optimisticSpec = {
            model: settings.director,
            video_model: settings.model,
            aspect_ratio: settings.aspect,
            resolution: resolvedQuality,
            fps: parsedFps,
            ...(parsedDur ? { duration_seconds: parsedDur } : {}),
            motion_mode: settings.mode,
            ...(settings.style.trim() ? { style: settings.style.trim() } : {}),
            ...(snapshotAssets.length ? { mounted_names: snapshotAssets.map((a) => a.name) } : {}),
            ...(settings.skills.length ? { skill_ids: settings.skills.slice() } : {}),
          }
          const optimisticJob: StudioJob = {
            session_id: tempSessionId,
            title: text.replace(/\s+/gu, " ").slice(0, 80),
            prompt: text,
            status: "running",
            unread: false,
            created_at: nowIso,
            updated_at: nowIso,
            last_submit_at: nowIso,
            stage: { index: 1, total: 4, percent: 6, label: creatingStageLabel },
            spec: optimisticSpec,
            artifacts: [],
            transcript: [
              {
                id: `${tempSessionId}_u0`,
                kind: "user",
                text,
                at: nowIso,
                spec: optimisticSpec,
              },
            ],
          }
          jobsRef.current = [optimisticJob, ...jobsRef.current]
          setJobs(jobsRef.current)
          // Keep the original draft intact until the gateway accepts the submission.
          setDrafts((cur) => ({
            ...cur,
            [tempSessionId]: createEmptyDraft(settings),
          }))
          setShowArchived(false)
          setQuery("")
          setSelected(tempSessionId)
          selectedRef.current = tempSessionId
          setSelectedFileId(null)
          setExpanded(false)
          setLiveFollow(true)
          setCinemaOpen(false)
          if ((studioRef.current?.clientWidth ?? 1200) <= 920) setSidebar(false)

          updated = await callTool<StudioJob>("video_create", createArgs, 240000)
        }

        if (wsAtCall !== workspaceSeqRef.current) return

        if (isHome && tempSessionId) {
          const viewingOptimistic = selectedRef.current === tempSessionId
          const normalizedUpdated = viewingOptimistic && updated.unread ? { ...updated, unread: false } : updated
          setJobs((prev) => {
            const rest = prev.filter(
              (j) => j.session_id !== tempSessionId && j.session_id !== normalizedUpdated.session_id,
            )
            return [normalizedUpdated, ...rest]
          })
          jobsRef.current = [
            normalizedUpdated,
            ...jobsRef.current.filter(
              (j) => j.session_id !== tempSessionId && j.session_id !== normalizedUpdated.session_id,
            ),
          ]
          setDrafts((cur) => {
            const next = { ...cur }
            const pendingDraft = next[tempSessionId]
            delete next[tempSessionId]
            next[HOME_ID] = draftAfterSubmission(cur[HOME_ID], scopeDraft, briefText)
            const draft = pendingDraft ?? createEmptyDraft(settings)
            next[normalizedUpdated.session_id] = {
              ...draft,
              videoModelTouched: false,
              settings: { ...draft.settings, director: "" },
            }
            return next
          })
          if (viewingOptimistic) {
            setSelected(normalizedUpdated.session_id)
            selectedRef.current = normalizedUpdated.session_id
            if (normalizedUpdated.status === "running") {
              schedulePoll(normalizedUpdated.session_id, 1400, false, true)
            }
          }
        } else {
          upsertJob(updated)
          jobsRef.current = [updated, ...jobsRef.current.filter((j) => j.session_id !== updated.session_id)]

          setDrafts((cur) => ({
            ...cur,
            [scopeKey]: draftAfterSubmission(cur[scopeKey] ?? scopeDraft, scopeDraft, quickResumeJob ? undefined : briefText),
          }))

          if (selectedRef.current === scopeKey) {
            schedulePoll(updated.session_id, 1400, false, true)
          }
        }
      } catch (err) {
        if (wsAtCall !== workspaceSeqRef.current) return
        if (isHome && tempSessionId) {
          const viewingOptimistic = selectedRef.current === tempSessionId
          jobsRef.current = jobsRef.current.filter((j) => j.session_id !== tempSessionId)
          setJobs((prev) => prev.filter((j) => j.session_id !== tempSessionId))
          setDrafts((cur) => {
            const next = { ...cur }
            delete next[tempSessionId]
            return next
          })
          if (viewingOptimistic) {
            setSelected(HOME_ID)
            selectedRef.current = HOME_ID
            setCinemaOpen(false)
          }
        }
        if (selectedRef.current === scopeKey) {
          const toolErr = err as ToolError
          const confirmResume = resumeRequest
            ? () => {
                if (
                  wsAtCall !== workspaceSeqRef.current ||
                  selectedRef.current !== scopeKey ||
                  attemptSeq !== jobOpSeqRef.current
                ) {
                  return
                }
                const liveDraftText = (draftsRef.current[scopeKey] ?? createEmptyDraft()).text
                void handleSubmit(
                  quickResumeJob ? "" : liveDraftText,
                  false,
                  quickResumeJob,
                  settingsOverride,
                  undefined,
                  { request: resumeRequest as string, changed: toolErr.recovery === "retry-resume-changed" },
                )
              }
            : undefined
          setErrorMsg(submissionError(toolErr, settings, directorModels, confirmResume ? { confirmResume } : undefined))
          if (!isHome) schedulePoll(scopeKey, 1400)
        }
      } finally {
        opBusyRef.current = false
        setSending(false)
        setRetrying(false)
      }
    },
    [buildCreationArgs, defaultDefaults.resolution, directorModels, locale, retrying, schedulePoll, sending, stopPoll, stoppingId, t, updateDraftFor, uploadingSkill, upsertJob],
  )

  const handleComposerSubmit = useCallback(
    (briefText: string, interruptMode = false): boolean => {
      if (review) return false
      const scopeKey = selectedRef.current
      const isHome = scopeKey === HOME_ID
      const curJob = isHome ? null : jobsRef.current.find((j) => j.session_id === scopeKey) ?? null
      if (opBusyRef.current || sending || retrying || stoppingId || curJob?.terminated || curJob?.cancel_pending) {
        return false
      }
      const scopeDraft = draftsRef.current[scopeKey] ?? createEmptyDraft()
      const snapshotAssets = scopeDraft.assets
      if (uploadingSkill || snapshotAssets.some((a) => a.uploading)) return false

      const trimmed = briefText.trim()
      if (trimmed) {
        const conflicts = detectSpecConflicts(trimmed, scopeDraft.settings)
        if (conflicts.length) {
          // 正式接入：提示词与当前规格（时长/分辨率/画幅/帧率/模型）需要确认或存在冲突时，先由用户确认后再发起真实生成请求，避免提前提交或重复扣费。
          setErrorMsg("")
          setReview({ scopeKey, brief: trimmed, rawBrief: briefText, interrupt: interruptMode, conflicts })
          return false
        }
      }
      void handleSubmit(briefText, interruptMode)
      return true
    },
    [handleSubmit, retrying, review, sending, stoppingId, uploadingSkill],
  )

  const finishReview = useCallback(
    (confirmed?: Partial<Settings>) => {
      if (!review) return
      const pending = review
      setReview(null)
      if (!confirmed || !Object.keys(confirmed).length) return
      updateDraftFor(pending.scopeKey, {
        settings: { ...(draftsRef.current[pending.scopeKey] ?? createEmptyDraft()).settings, ...confirmed },
      })
      void handleSubmit(pending.rawBrief, pending.interrupt, undefined, confirmed)
    },
    [handleSubmit, review, updateDraftFor],
  )

  // Terminate or delete/archive cloud job
  const handleTerminate = useCallback(
    async (sessionId: string, archiveFromCloud: boolean) => {
      const targetJob = jobsRef.current.find((j) => j.session_id === sessionId)
      if (
        !sessionId ||
        opBusyRef.current ||
        stoppingId ||
        sending ||
        (!archiveFromCloud && targetJob?.cancel_pending)
      ) {
        return
      }
      const wsAtCall = workspaceSeqRef.current
      if (selectedRef.current === sessionId) {
        jobOpSeqRef.current += 1
        stopPoll()
      }
      opBusyRef.current = true
      setStoppingId(sessionId)
      try {
        const res = await callTool<StudioJob>("video_cancel", {
          session_id: sessionId,
          archive: archiveFromCloud,
        })
        if (wsAtCall !== workspaceSeqRef.current) return
        if (archiveFromCloud) {
          setJobs((prev) => prev.filter((j) => j.session_id !== sessionId))
          setDrafts((cur) => {
            const next = { ...cur }
            delete next[sessionId]
            return next
          })
          if (selectedRef.current === sessionId) selectSession(HOME_ID)
        } else {
          upsertJob(res)
          if (selectedRef.current === sessionId && res.status === "running") {
            schedulePoll(sessionId, 1400)
          }
        }
      } catch (err) {
        const toolErr = err as ToolError
        if (toolErr.code === "video/cancel-pending") {
          const target = jobsRef.current.find((j) => j.session_id === sessionId)
          if (target) upsertJob({ ...target, cancel_pending: true })
          if (archiveFromCloud) setErrorMsg(toolErr.message)
        } else {
          setErrorMsg(toolErr.message)
        }
        if (selectedRef.current === sessionId) schedulePoll(sessionId, 1400)
      } finally {
        opBusyRef.current = false
        setStoppingId(null)
      }
    },
    [schedulePoll, selectSession, sending, stopPoll, stoppingId, upsertJob],
  )

  const hasNonDefaultHomeDraft = useCallback(
    (home?: Draft) => {
      if (!home) return false
      if (home.text.trim().length > 0 || home.assets.length > 0 || home.skillsTouched || home.videoModelTouched) {
        return true
      }
      const hs = home.settings
      if (hs.director || hs.style.trim() || hs.skills.length) return true
      return (
        hs.model !== defaultDefaults.videoModel ||
        normRes(hs.quality, defaultDefaults.resolution) !== normRes(defaultDefaults.resolution) ||
        hs.aspect !== DEFAULT_SETTINGS.aspect ||
        hs.fps !== DEFAULT_SETTINGS.fps ||
        hs.length !== DEFAULT_SETTINGS.length ||
        hs.mode !== DEFAULT_SETTINGS.mode
      )
    },
    [defaultDefaults],
  )

  const handleCopyJobToNewDraft = useCallback(
    async (job: StudioJob, restartFrom?: string) => {
      if (!job || selectedRef.current !== job.session_id || sending || stoppingId) return
      let hydrated = job
      if (job.prompt_compacted) {
        const opSeq = jobOpSeqRef.current
        try {
          hydrated = await callTool<StudioJob>("video_status", { session_id: job.session_id, prefer_cache: true })
        } catch (err) {
          if (opSeq === jobOpSeqRef.current) setErrorMsg((err as Error).message)
          return
        }
        if (opSeq !== jobOpSeqRef.current) return
        if (hydrated.status === "running") {
          upsertJob(hydrated)
          schedulePoll(hydrated.session_id, 1400)
          return
        }
      }
      if (hasNonDefaultHomeDraft(draftsRef.current[HOME_ID])) {
        setErrorMsg({
          recovery: "restart",
          message: t("anotherDraftExists"),
          openExistingDraft: () => selectSession(HOME_ID),
        })
        return
      }
      const curDraft = draftsRef.current[job.session_id] ?? createEmptyDraft()
      if (curDraft.assets.some((a) => a.uploading)) {
        setErrorMsg(t("waitUploadsBeforeCopy"))
        return
      }
      const edit = curDraft.text.trim()
      const copiedAssets = curDraft.assets.map((a) => ({ ...a, thumbUrl: undefined, previewUrl: undefined }))
      const baseReusable = buildReusableHomeDraft(hydrated, defaultDefaults)
      const promptText = jobPromptOf(hydrated)
      const combinedText = [promptText, edit].filter(Boolean).join("\n\n")
      const keepDirector = curDraft.settings.director
      const pickedVideo = Boolean(curDraft.videoModelTouched)
      const keepSkills = curDraft.skillsTouched ? curDraft.settings.skills.slice() : baseReusable.settings.skills
      const keepRes = normRes(curDraft.settings.quality, baseReusable.settings.quality)
      const nextSettings: Settings = {
        ...baseReusable.settings,
        director: keepDirector || "",
        model: pickedVideo ? curDraft.settings.model : baseReusable.settings.model,
        quality: keepRes,
        skills: keepSkills,
      }
      const specRes = normRes(hydrated.spec?.resolution, defaultDefaults.resolution)
      let copiedRestart: Draft["copiedRestart"]
      if (
        restartFrom === hydrated.session_id &&
        !edit &&
        !keepDirector &&
        !pickedVideo &&
        !curDraft.skillsTouched &&
        keepRes === specRes
      ) {
        const { createArgs } = buildCreationArgs(promptText, nextSettings)
        copiedRestart = {
          sessionId: restartFrom,
          title: hydrated.title,
          request: JSON.stringify(createArgs),
          language: hydrated.spec?.language,
          maxCreditCost: hydrated.spec?.max_credit_cost,
          names: Array.isArray(hydrated.spec?.mounted_names) ? hydrated.spec!.mounted_names.slice() : [],
        }
      }
      setDrafts((cur) => ({
        ...cur,
        [HOME_ID]: {
          text: combinedText,
          assets: copiedAssets,
          settings: nextSettings,
          skillsTouched: Boolean(curDraft.skillsTouched || baseReusable.skillsTouched),
          videoModelTouched: pickedVideo,
          copiedRestart,
        },
      }))
      selectSession(HOME_ID)
      if (hydrated.spec?.mounted_names?.length) {
        setErrorMsg(t("reattachOriginalMedia"))
      }
      window.setTimeout(() => composerFocusRef.current?.(), 0)
    },
    [buildCreationArgs, defaultDefaults, hasNonDefaultHomeDraft, schedulePoll, selectSession, sending, stoppingId, t, upsertJob],
  )

  const handleReuseJob = useCallback(
    async (job: StudioJob) => {
      if (hasPendingDraftContent(draftsRef.current, selectedRef.current)) {
        setErrorMsg(t("pendingDraftGuard"))
        return
      }
      let hydrated = job
      if (job.prompt_compacted) {
        try {
          hydrated = await callTool<StudioJob>("video_status", { session_id: job.session_id, prefer_cache: true })
          upsertJob(hydrated)
        } catch {
          /* fallback to existing prompt */
        }
      }
      setDrafts((cur) => ({
        ...cur,
        [HOME_ID]: buildReusableHomeDraft(hydrated, defaultDefaults),
      }))
      selectSession(HOME_ID)
      window.setTimeout(() => composerFocusRef.current?.(), 0)
    },
    [defaultDefaults, selectSession, t, upsertJob],
  )

  const handleChooseInspiration = useCallback(
    (_film: Film, sample: InspirationDraft) => {
      updateDraftFor(HOME_ID, {
        text: sample.prompt,
        assets: sample.assets,
        settings: sample.settings,
        skillsTouched: Boolean(sample.settings.skills?.length),
      })
      const samplePaths = sample.assets.map((a) => a.path).filter(Boolean)
      if (samplePaths.length) preuploadAssetPaths(samplePaths)
    },
    [preuploadAssetPaths, updateDraftFor],
  )

  const handleSaveArtifact = useCallback(
    async (fileId?: string, forceRetry = false) => {
      if (!activeJob) return
      const args: Record<string, unknown> = { session_id: activeJob.session_id, background: true }
      if (fileId) args.file_id = fileId
      if (forceRetry) args.force_retry = true
      const out = await callTool<{ job?: StudioJob }>("video_download", args)
      if (out?.job) {
        upsertJob(out.job)
        if (isDownloadingJob(out.job)) schedulePoll(activeJob.session_id, 1400, true)
      }
    },
    [activeJob, schedulePoll, upsertJob],
  )

  const handleOpenLocalFolder = useCallback(
    (fileId?: string) => {
      if (!activeJob) return
      void callTool<{ job?: StudioJob; downloading?: boolean }>("video_open_folder", {
        session_id: activeJob.session_id,
        file_id: fileId || "",
      })
        .then((out) => {
          if (out?.job) upsertJob(out.job)
          if (out?.downloading) schedulePoll(activeJob.session_id, 1400, true)
        })
        .catch((err: Error) => setErrorMsg(err.message))
    },
    [activeJob, schedulePoll, upsertJob],
  )

  const reloadWorkspaceForAuthChange = useCallback(
    async (preserveDrafts = false) => {
      workspaceSeqRef.current += 1
      jobOpSeqRef.current += 1
      stopPoll()
      setReview(null)
      setErrorMsg("")
      try {
        const [listRes, catRes, skRes] = await Promise.all([
          callTool<{ jobs?: StudioJob[] }>("video_list", {}).catch(() => ({ jobs: [] })),
          callTool<{ models?: ModelOption[]; default_model?: string }>("video_models", { refresh: true }).catch(
            () => null,
          ),
          callTool<{ skills?: SkillOption[] }>("video_skills", { refresh: true }).catch(() => null),
        ])
        const nextJobs = listRes?.jobs || []
        const defDir = catRes?.default_model || ""
        setJobs(nextJobs)
        jobsRef.current = nextJobs
        setDirectorModels(catRes?.models || [])
        setDefaultDefaults((prev) => ({ ...prev, director: defDir }))
        if (!preserveDrafts) {
          setDrafts({
            [HOME_ID]: createEmptyDraft({
              model: defaultDefaults.videoModel,
              quality: defaultDefaults.resolution,
            }),
          })
        }
        if (skRes?.skills?.length) setSkillsCatalog(skRes.skills)
        const current = selectedRef.current
        if (preserveDrafts && (current === HOME_ID || nextJobs.some((j) => j.session_id === current))) {
          selectSession(current)
        } else {
          selectSession(nextJobs[0]?.session_id || HOME_ID)
        }
        setAccountOpen(false)
      } catch {
        /* ignore */
      }
    },
    [defaultDefaults.resolution, defaultDefaults.videoModel, selectSession, stopPoll],
  )

  const handleSaveAuth = async () => {
    if (!authTokenInput.trim() || authSaving) return
    setAuthSaving(true)
    try {
      const args: Record<string, unknown> = { token: authTokenInput.trim() }
      if (authBaseUrlInput.trim()) args.base_url = authBaseUrlInput.trim()
      const nextAuth = await callTool<AuthStatus>("video_auth", args)
      setAuth(nextAuth)
      setAuthTokenInput("")
      setAccountOpen(false)
      if (nextAuth?.same_connection) {
        await refreshDirectors(true)
      } else {
        await reloadWorkspaceForAuthChange()
      }
    } catch (err) {
      setErrorMsg((err as Error).message)
    } finally {
      setAuthSaving(false)
    }
  }

  const handleClearAuth = async () => {
    if (authSaving) return
    setAuthSaving(true)
    try {
      const nextAuth = await callTool<AuthStatus>("video_auth", { clear: true })
      setAuth(nextAuth)
      setAuthBaseUrlInput(nextAuth.default_base_url || nextAuth.base_url || "")
      await reloadWorkspaceForAuthChange()
    } catch (err) {
      setErrorMsg((err as Error).message)
    } finally {
      setAuthSaving(false)
    }
  }

  const isVpc = Boolean(auth?.is_vpc || auth?.region === "vpc")
  const regionTagText = isVpc
    ? t("vpc")
    : `${auth?.region === "cn" ? t("cn") : t("global")}${auth?.env === "test" ? "·Test" : ""}`
  const connText = auth?.configured
    ? auth.kind === "sdk"
      ? t("qoderLogin")
      : auth.masked || t("connected")
    : t("demoMode")

  const totalCredits = useMemo(() => {
    const sum = jobs.reduce((acc, j) => acc + (Number(j.credits_used) || 0), 0)
    return fmtCredits(sum)
  }, [jobs])

  const canToggleDisplayMode =
    isEmbeddedIframe() &&
    hostAvailableModes.includes("inline") &&
    hostAvailableModes.includes("fullscreen")

  const showCinema = Boolean(activeJob && cinemaOpen)

  const refreshDirectors = useCallback(async (refresh = true) => {
    const workspace = workspaceSeqRef.current
    const cat = await callTool<{ models: ModelOption[]; source: string; default_model: string }>(
      "video_models", { refresh, locale },
    ).catch(() => null)
    if (workspace !== workspaceSeqRef.current) return null
    if (cat?.source !== "cloud" && cat?.source !== "demo") {
      setDirectorModels([])
      setDefaultDefaults((prev) => ({ ...prev, director: "" }))
      return null
    }
    setDirectorModels(cat.models)
    setDefaultDefaults((prev) => ({ ...prev, director: cat.default_model }))
    return cat.models
  }, [locale])

  const errorBanner = errorMsg ? (
    <StudioErrorBanner
      error={errorMsg}
      auth={auth}
      activeJob={activeJob}
      videoModels={videoModels}
      refreshDirectors={refreshDirectors}
      onSwitch={(key, id) => {
        updateDraftFor(selected, {
          ...(key === "model" ? { videoModelTouched: true } : {}),
          settings: { ...activeDraft.settings, [key]: id },
        })
        setErrorMsg("")
        requestAnimationFrame(() => composerFocusRef.current?.())
      }}
      onSendSeparateSession={(restartFrom) => {
        void handleSubmit(activeDraft.text, false, undefined, undefined, restartFrom)
      }}
      onCopyToNewDraft={(job, restartFrom) => {
        void handleCopyJobToNewDraft(job, restartFrom)
      }}
      onAccount={() => {
        setExpanded(false)
        setSidebar(true)
        setAccountOpen(true)
      }}
      onDismiss={() => setErrorMsg("")}
    />
  ) : null

  const composerProps: ComponentProps<typeof VideoComposer> = {
    draft: activeDraft,
    update: (patch) => {
      if (patch.settings && typeof errorMsg !== "string" && (errorMsg.recovery === "director" || errorMsg.recovery === "video")) {
        const key = errorMsg.recovery === "director" ? "director" : "model"
        if (patch.settings[key] !== activeDraft.settings[key]) setErrorMsg("")
      }
      const nextPatch: Partial<Draft> =
        patch.settings && patch.settings.model !== activeDraft.settings.model
          ? { ...patch, videoModelTouched: true }
          : patch
      updateDraftFor(selected, nextPatch)
    },
    submit: handleComposerSubmit,
    stop: activeJob ? () => void handleTerminate(activeJob.session_id, false) : undefined,
    editing: Boolean(activeJob),
    busy: activeJob?.status === "running",
    stopping: Boolean(activeJob && (stoppingId === activeJob.session_id || activeJob.cancel_pending)),
    sending: sending || !bootedRef.current,
    terminated: activeJob?.terminated,
    focusRef: composerFocusRef,
    directorModels,
    defaultDirector: defaultDefaults.director,
    videoModels,
    skillsCatalog,
    maxSkills,
    uploadingSkill,
    onStageFiles: handleStageFiles,
    onAddManualAssetPath: handleAddManualAssetPath,
    onRemoveAsset: handleRemoveAsset,
    onUploadSkillFiles: (fl, folder) => void handleUploadSkillFiles(fl, folder),
    onUploadSkillPath: (p) => void handleUploadSkillPath(p),
    onRefreshModels: async () => {
      if (!(await refreshDirectors()) && !auth?.demo) showToast(t("refreshModelsFailed"), true)
    },
    onRefreshSkills: async () => {
      const out = await callTool<{ skills?: SkillOption[]; max_skills?: number }>("video_skills", { refresh: true })
      if (out?.skills?.length) setSkillsCatalog(out.skills)
      if (out?.max_skills) setMaxSkills(out.max_skills)
    },
  }

  const toggleButton = (
    <IconButton
      variant="ghost"
      title={t("toggle")}
      aria-label={t("toggle")}
      aria-expanded={sidebar}
      icon={sidebar ? <QoderSidebarFoldLine /> : <QoderSidebarUnfoldLine />}
      onClick={() => setSidebar(!sidebar)}
    />
  )

  return (
    <div
      ref={studioRef}
      data-video-studio=""
      className="vs-studio"
      onPlayCapture={(event) => {
        studioRef.current?.querySelectorAll("video").forEach((video) => {
          if (video !== event.target) video.pause()
        })
      }}
    >
      {sidebar && !expanded && (
        <>
          <Button
            size="custom"
            rounded="none"
            className="vs-shade"
            tabIndex={-1}
            aria-hidden="true"
            onClick={() => setSidebar(false)}
          >
            {null}
          </Button>
          <aside className="vs-library">
            <div className="vs-bar">
              <img
                src={dark ? videoLogoDark : videoLogoLight}
                alt="Qoder Video"
                draggable={false}
                className="block h-5 w-28 shrink-0 object-contain"
              />
              <div className="vs-space" />
              {toggleButton}
            </div>

            <div className="vs-tools">
              <Button id="newBtn" variant="raised" prefixIcon={<QoderAddMediumLine />} onClick={() => selectSession(HOME_ID)}>
                {t("new")}
              </Button>
              <Input
                variant="filled"
                className="vs-search"
                aria-label={t("search")}
                placeholder={t("search")}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>

            <div className="vs-actions vs-list-title">
              <h3>{showArchived ? t("archived") : t("recent")}</h3>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <IconButton
                    variant="ghost"
                    size="sm"
                    aria-label={t("filter")}
                    title={t("filter")}
                    aria-pressed={showArchived}
                    className={showArchived ? "text-primary bg-fill-secondary" : "text-text-tertiary"}
                    icon={<QoderFilter3Line size={14} />}
                  />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" size="sm">
                  <DropdownMenuRadioGroup
                    value={showArchived ? "archived" : "all"}
                    onValueChange={(value) => setShowArchived(value === "archived")}
                  >
                    <DropdownMenuRadioItem value="all">{t("allTasks")}</DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="archived">{t("archived")}</DropdownMenuRadioItem>
                  </DropdownMenuRadioGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            <Scrollbar fitContainer overlay className="overflow-x-hidden">
              {!visibleJobs.length && <p className="vs-empty">{t("empty")}</p>}
              {visibleJobs.map((item) => (
                <VideoProjectRow
                  key={item.session_id}
                  item={item}
                  selected={item.session_id === selected}
                  contextMenuOpen={ctxMenu?.sessionId === item.session_id}
                  archivedLocal={archivedIds.has(item.session_id)}
                  locale={locale}
                  hostTimeZone={hostTimeZone}
                  stopping={stoppingId === item.session_id}
                  onOpen={() => selectSession(item.session_id)}
                  onReuse={() => void handleReuseJob(item)}
                  onCopyId={() => {
                    void copyTextToClipboard(item.session_id).then((ok) =>
                      showToast(ok ? t("copyTaskIdOk") : t("copyTaskIdErr"), !ok),
                    )
                  }}
                  onStop={() => void handleTerminate(item.session_id, false)}
                  onToggleArchive={() => {
                    setArchivedIds((prev) => {
                      const next = new Set(prev)
                      if (next.has(item.session_id)) next.delete(item.session_id)
                      else next.add(item.session_id)
                      return next
                    })
                    if (selected === item.session_id) selectSession(HOME_ID)
                  }}
                  onDeleteCloud={() => void handleTerminate(item.session_id, true)}
                  onContextMenu={(e) => {
                    if (item.session_id.startsWith("pending_")) return
                    e.preventDefault()
                    e.stopPropagation()
                    const pos = clampContextMenuPosition(e.clientX, e.clientY)
                    setCtxMenu({ sessionId: item.session_id, ...pos })
                  }}
                />
              ))}
            </Scrollbar>

            <Popover open={accountOpen} onOpenChange={setAccountOpen}>
              <PopoverTrigger asChild>
                <Button id="accountBtn" className="vs-account" variant="ghost">
                  <span className="vs-account-label">
                    <span className="vs-conn-dot" data-ok={Boolean(auth?.configured)} />
                    <span>{connText}</span>
                  </span>
                  <Tag size="sm" color="slate">
                    {regionTagText}
                  </Tag>
                </Button>
              </PopoverTrigger>
              <PopoverContent surface="solid" side="top" align="start" collisionPadding={12}>
                <div className="vs-folder">
                  <strong>
                    Qoder Video · {isVpc ? auth?.vpc_domain || "VPC" : auth?.region === "cn" ? "qoder.cn" : "qoder.com"}
                  </strong>
                  <span>
                    {auth?.configured
                      ? `${auth.source || "sdk"} · ${auth.base_url || ""}`
                      : auth?.error || t("offline")}
                  </span>
                  {totalCredits && (
                    <span>
                      {t("credits")} · {totalCredits} Credits
                    </span>
                  )}
                  <div className="vs-auth-form">
                    <Input
                      id="gatewayField"
                      variant="filled"
                      placeholder={t("gatewayPlaceholder")}
                      value={authBaseUrlInput}
                      onChange={(e) => setAuthBaseUrlInput(e.target.value)}
                    />
                    <Input
                      id="patField"
                      variant="filled"
                      type="password"
                      placeholder={t("patPlaceholder")}
                      value={authTokenInput}
                      onChange={(e) => setAuthTokenInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && authTokenInput.trim()) {
                          e.preventDefault()
                          void handleSaveAuth()
                        }
                      }}
                    />
                    <div className="vs-actions" style={{ justifyContent: "flex-end" }}>
                      {auth?.source === "plugin" && (
                        <Button id="authClear" size="sm" variant="ghost" disabled={authSaving} onClick={() => void handleClearAuth()}>
                          {t("clearAuth")}
                        </Button>
                      )}
                      <Button
                        id="authSave"
                        size="sm"
                        variant="primary"
                        disabled={!authTokenInput.trim() || authSaving}
                        onClick={() => void handleSaveAuth()}
                      >
                        {t("saveAuth")}
                      </Button>
                    </div>
                  </div>
                </div>
              </PopoverContent>
            </Popover>
          </aside>
        </>
      )}

      <div className="vs-work" inert={compact && sidebar} data-cinema={showCinema} data-expanded={expanded}>
        <div className="vs-primary">
          <header className="vs-bar">
            {!sidebar && (
              <>
                {toggleButton}
                <IconButton
                  variant="ghost"
                  title={t("new")}
                  aria-label={t("new")}
                  icon={<QoderAddMediumLine />}
                  onClick={() => selectSession(HOME_ID)}
                />
              </>
            )}
            {(activeJob || review) && (
              <strong>{activeJob?.title || activeJob?.session_id || review?.brief.slice(0, 32)}</strong>
            )}
            <div className="vs-space" />
            {activeJob && fmtCredits(activeJob.credits_used) && (
              <Tag size="sm" color="slate">
                ⚡ {fmtCredits(activeJob.credits_used)} Credits
              </Tag>
            )}
            {canToggleDisplayMode && (
              <IconButton
                variant="ghost"
                title={hostDisplayMode === "inline" ? t("displayFullscreen") : t("displayInline")}
                aria-label={hostDisplayMode === "inline" ? t("displayFullscreen") : t("displayInline")}
                icon={hostDisplayMode === "inline" ? <QoderExpandDiagonalLine /> : <QoderFullscreenExitLine />}
                onClick={async () => {
                  const target = hostDisplayMode === "inline" ? "fullscreen" : "inline"
                  try {
                    const res = await rpc<{ mode?: string }>("ui/request-display-mode", { mode: target }, 4000)
                    setHostDisplayMode(res?.mode || target)
                  } catch (err) {
                    setErrorMsg((err as Error).message)
                  }
                }}
              />
            )}
            {activeJob && !showCinema && (
              <IconButton
                id="expandCinemaBtn"
                variant="ghost"
                aria-pressed={false}
                aria-label={t("expandPanel")}
                title={t("expandPanel")}
                icon={<PanelToggleIcon position="right" active={false} />}
                onClick={() => {
                  setCinemaOpen(true)
                  if ((studioRef.current?.clientWidth ?? 1200) <= 920) setSidebar(false)
                }}
              />
            )}
          </header>

          {!activeJob && !review ? (
            <VideoHome
              composer={composerProps}
              sampleUrlPrefix={sampleUrlPrefix}
              errorBanner={errorBanner}
              onStageFilesToAssets={stageFilesIntoList}
              choose={handleChooseInspiration}
              onFocusComposer={() => composerFocusRef.current?.()}
            />
          ) : (
            <>
              <VideoConversation
                key={activeJob?.session_id ?? selected}
                job={activeJob}
                review={
                  review
                    ? {
                        brief: review.brief,
                        settings: activeDraft.settings,
                        assets: activeDraft.assets,
                        conflicts: review.conflicts,
                        finish: finishReview,
                      }
                    : null
                }
                locale={locale}
                hostTimeZone={hostTimeZone}
                cinemaOpen={showCinema && !expanded}
                stopping={Boolean(activeJob && stoppingId === activeJob.session_id)}
                retrying={retrying}
                pollFailures={pollFailures}
                onOpenPanel={(nextPanel, fileId) => {
                  if (fileId) setSelectedFileId(fileId)
                  setPanel(nextPanel)
                  setCinemaOpen(true)
                  setExpanded(false)
                  if ((studioRef.current?.clientWidth ?? 1200) <= 920) setSidebar(false)
                }}
                onJumpToStep={(stepIdx) => {
                  if (!activeJob) return
                  const total = toolStepsOf(activeJob).length
                  setSelectedStepIdx(stepIdx)
                  setLiveFollow(stepIdx >= total - 1)
                  setPanel("live")
                  setCinemaOpen(true)
                  setExpanded(false)
                }}
                onStop={() => {
                  if (activeJob) void handleTerminate(activeJob.session_id, false)
                }}
                onResume={() => {
                  if (activeJob) void handleSubmit("", false, activeJob)
                }}
                onFocusComposer={() => composerFocusRef.current?.()}
                onRetryNewDraft={() => {
                  if (activeJob) void handleReuseJob(activeJob)
                }}
                onSaveArtifact={handleSaveArtifact}
                onOpenLocalFolder={handleOpenLocalFolder}
              />
              {!showCinema && errorBanner}
              <div className="vs-bottom" inert={Boolean(review)}>
                {review ? (
                  <VideoComposer
                    key="review"
                    {...composerProps}
                    draft={createEmptyDraft(activeDraft.settings)}
                    editing
                    busy={false}
                  />
                ) : (
                  <VideoComposer key={selected} {...composerProps} />
                )}
              </div>
            </>
          )}
        </div>

        {activeJob && showCinema && (
          <VideoCinema
            key={activeJob.session_id}
            job={activeJob}
            locale={locale}
            defaultOutDir={defaultOutDir}
            selectedFileId={selectedFileId}
            onSelectFile={setSelectedFileId}
            selectedStepIdx={selectedStepIdx}
            liveFollow={liveFollow}
            onSelectStep={(idx, follow) => {
              setSelectedStepIdx(idx)
              setLiveFollow(follow)
            }}
            onToggleFollow={() => setLiveFollow((f) => !f)}
            expanded={expanded}
            expand={() => setExpanded((e) => !e)}
            close={() => {
              setExpanded(false)
              setCinemaOpen(false)
            }}
            panel={panel}
            change={setPanel}
            errorBanner={errorBanner}
            directorModel={activeDraft.settings.director}
            videoModel={activeDraft.videoModelTouched ? activeDraft.settings.model : undefined}
            onSaveArtifact={handleSaveArtifact}
            onOpenLocalFolder={handleOpenLocalFolder}
            onJobUpdated={(updated, switchToLive) => {
              upsertJob(updated)
              setDrafts((cur) => {
                const d = cur[updated.session_id]
                if (!d || !d.videoModelTouched) return cur
                return { ...cur, [updated.session_id]: { ...d, videoModelTouched: false } }
              })
              if (switchToLive && selectedRef.current === updated.session_id) {
                setErrorMsg("")
                setLiveFollow(true)
                setPanel("live")
                schedulePoll(updated.session_id, 1800, false, true)
              }
            }}
            onError={(err) => {
              if (selectedRef.current !== activeJob.session_id) return
              setErrorMsg(typeof err === "string" ? err : submissionError(err, activeDraft.settings, directorModels))
            }}
          />
        )}
      </div>

      {ctxMenu && (
        <div
          className="vs-ctx-menu"
          role="menu"
          style={{ left: ctxMenu.left, top: ctxMenu.top }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            className="vs-ctx-item"
            role="menuitem"
            onClick={() => {
              const sid = ctxMenu.sessionId
              setCtxMenu(null)
              void copyTextToClipboard(sid).then((ok) =>
                showToast(ok ? t("copyTaskIdOk") : t("copyTaskIdErr"), !ok),
              )
            }}
          >
            <QoderFileCopyLine size={14} />
            <span>{t("copyTaskId")}</span>
          </button>
        </div>
      )}

      {toastMsg && (
        <div className="vs-toast" role="status" aria-live="polite" data-error={Boolean(toastMsg.isError)}>
          <span>{toastMsg.text}</span>
        </div>
      )}
    </div>
  )
}
