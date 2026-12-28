import { useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import {
  QoderArrowDownSLine,
  QoderDownloadLine,
  QoderExpandDiagonalLine,
  QoderFilmLine,
  QoderFlashlightLine,
  QoderFolderLine,
  QoderFullscreenExitLine,
  QoderFullscreenLine,
  QoderPauseFill,
  QoderPlayFill,
  QoderPlayLine,
  QoderTerminalBoxLine,
} from "@ali/qoder-icon"
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  IconButton,
  PanelTab,
  PanelToggleIcon,
  Slider,
} from "@qoder-space/design-system"
import {
  createFallbackEdit,
  editToWorkbench,
  FrameEditor,
  workbenchToEdit,
} from "./FrameEditor"
import { Live } from "./VideoLive"
import { Folder, jobOutputs, Library, saveDemoBundleOutput, type OutputFile } from "./VideoOutputs"
import { callTool, isEmbeddedIframe, rpc, type ToolError } from "./mcpBridge"
import { coverUrlOf, syncVideoProxyUrl, wireVideoDirectFallback, type FallbackVideoElement } from "./runtimeHelpers"
import { useVideoText } from "./text"
import type { Edit, Panel, StudioJob, StudioLocale, WorkbenchProjectRaw } from "./types"

const panels = {
  stage: QoderPlayLine,
  refine: QoderFilmLine,
  live: QoderTerminalBoxLine,
  assets: QoderFolderLine,
} as const

function fmtTransportClock(sec: number): string {
  const s = Math.max(0, Math.floor(Number.isFinite(sec) ? sec : 0))
  const mm = String(Math.floor(s / 60)).padStart(2, "0")
  const ss = String(s % 60).padStart(2, "0")
  return `${mm}:${ss}`
}

export function VideoCinema({
  job,
  locale,
  defaultOutDir,
  selectedFileId,
  onSelectFile,
  selectedStepIdx,
  liveFollow,
  onSelectStep,
  onToggleFollow,
  expanded,
  expand,
  close,
  panel,
  change,
  errorBanner,
  directorModel,
  videoModel,
  onSaveArtifact,
  onOpenLocalFolder,
  onJobUpdated,
  onError,
}: {
  job: StudioJob
  locale: StudioLocale
  defaultOutDir: string
  selectedFileId: string | null
  onSelectFile: (fileId: string | null) => void
  selectedStepIdx: number
  liveFollow: boolean
  onSelectStep: (idx: number, follow: boolean) => void
  onToggleFollow: () => void
  expanded: boolean
  expand: () => void
  close: () => void
  panel: Panel
  change: (panel: Panel) => void
  errorBanner: ReactNode
  directorModel: string
  videoModel?: string
  onSaveArtifact: (fileId?: string, forceRetry?: boolean) => Promise<void>
  onOpenLocalFolder: (fileId?: string) => void
  onJobUpdated: (job: StudioJob, switchToLive?: boolean) => void
  onError: (error: string | ToolError) => void
}) {
  const t = useVideoText()
  const videoRef = useRef<FallbackVideoElement>(null)
  const playerRef = useRef<HTMLDivElement>(null)
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(15)
  const [playing, setPlaying] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)
  const [theaterFullscreen, setTheaterFullscreen] = useState(false)
  const [loop, setLoop] = useState(false)
  const [rate, setRate] = useState(1)
  const [failed, setFailed] = useState(false)
  const [versionIndex, setVersionIndex] = useState(0)

  const [wbEdit, setWbEdit] = useState<Edit | null>(null)
  const [wbSessionId, setWbSessionId] = useState("")
  const [wbLoading, setWbLoading] = useState(false)
  const [wbExporting, setWbExporting] = useState(false)
  const [wbSaveHint, setWbSaveHint] = useState("")
  const [nativeWorkbenchOk, setNativeWorkbenchOk] = useState(false)

  const files = useMemo(() => jobOutputs(job), [job])
  const versions = useMemo(() => {
    const set = new Set<number>([0])
    files.forEach((f) => set.add(f.version))
    return Array.from(set).sort((a, b) => a - b)
  }, [files])

  useEffect(() => {
    if (versions.length) setVersionIndex(versions[versions.length - 1])
  }, [job.session_id, versions.length])

  const activeVersion = versions.includes(versionIndex) ? versionIndex : versions[versions.length - 1] ?? 0
  const versionFiles = files.filter((f) => f.version === activeVersion)
  const videoOutputs = files.filter((f) => f.kind === "video" && f.url)
  const imageOutputs = files.filter((f) => f.kind === "image" && f.url)
  const versionImages = versionFiles.filter((f) => f.kind === "image" && f.url)
  const displayImages = versionImages.length ? versionImages : imageOutputs

  const editing = panel === "refine"
  const portrait = !editing && job.spec?.aspect_ratio === "9:16"
  const activeMedia: OutputFile | undefined = useMemo(() => {
    if (!editing && selectedFileId) {
      const exact = files.find((f) => f.fileId === selectedFileId && (f.kind === "video" || f.kind === "image") && f.url)
      if (exact) return exact
    }
    const verVid = versionFiles.filter((f) => f.kind === "video" && f.url).at(-1)
    if (verVid) return verVid
    if (videoOutputs.length) return videoOutputs[videoOutputs.length - 1]
    if (!editing && displayImages.length) return displayImages[0]
    return undefined
  }, [editing, selectedFileId, files, versionFiles, videoOutputs, displayImages])

  const viewingStillImage = !editing && activeMedia?.kind === "image"
  const videoMedia = activeMedia?.kind === "video" ? activeMedia : videoOutputs.at(-1)
  const posterUrl = coverUrlOf(job) || displayImages[0]?.url || ""

  // Load multi-track workbench project from server when entering refine tab
  useEffect(() => {
    if (!editing) return
    if (wbSessionId === job.session_id && (wbEdit || wbLoading)) return
    let cancelled = false
    setWbSessionId(job.session_id)
    setWbLoading(true)
    setWbSaveHint("")
    callTool<{
      project?: WorkbenchProjectRaw
      native_workbench?: { available?: boolean }
    }>("video_workbench_load", { session_id: job.session_id })
      .then((res) => {
        if (cancelled) return
        setWbEdit(workbenchToEdit(res?.project, job.title || job.session_id))
        setNativeWorkbenchOk(Boolean(res?.native_workbench?.available))
      })
      .catch(() => {
        if (cancelled) return
        const fpsNum = Number(job.spec?.fps) || 24
        const durNum = Number(job.spec?.duration_seconds) || 12
        setWbEdit(createFallbackEdit(job.title || job.session_id, fpsNum, durNum, Math.max(3, displayImages.length)))
      })
      .finally(() => {
        if (!cancelled) setWbLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [editing, job.session_id])

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
    }
  }, [])

  const edit = useMemo(
    () =>
      wbEdit ??
      createFallbackEdit(
        job.title || job.session_id,
        Number(job.spec?.fps) || 24,
        Number(job.spec?.duration_seconds) || 12,
      ),
    [wbEdit, job.title, job.session_id, job.spec?.fps, job.spec?.duration_seconds],
  )

  const fps = edit.fps || 24
  const totalFrames = Math.max(1, edit.totalFrames || Math.round(duration * fps))
  const frame = Math.min(totalFrames - 1, Math.max(0, Math.round(time * fps)))
  const activeClips = edit.clips.filter(
    (c) => !edit.muted.includes(c.kind) && c.from <= frame && frame < c.from + c.duration,
  )
  const activeShot = activeClips.find((c) => c.kind === "shot")

  // Wire video direct fallback (auto presign on stream timeout / stall / error)
  useEffect(() => {
    const el = videoRef.current
    if (!el || !videoMedia?.fileId || job.demo) return
    return wireVideoDirectFallback(el, job.session_id, videoMedia.fileId, {
      callPresign: (sid, fid) => callTool<{ url?: string }>("video_presign", { session_id: sid, file_id: fid }, 15000),
      onStreamError: () => setFailed(true),
      onStreamClear: () => setFailed(false),
    })
  }, [job.session_id, job.demo, videoMedia?.fileId, panel])

  useEffect(() => {
    if (videoRef.current && videoMedia?.url) {
      syncVideoProxyUrl(videoRef.current, videoMedia.url)
    }
  }, [videoMedia?.url])

  const togglePlay = () => {
    const el = videoRef.current
    if (!el) return
    if (!el.paused) el.pause()
    else {
      void el.play().catch((err: Error) => {
        if (err.name !== "AbortError") setFailed(true)
      })
    }
  }

  const seekSeconds = (pos: number) => {
    const maxDur = Number.isFinite(duration) && duration > 0 ? duration : totalFrames / fps
    const clamped = Math.max(0, Math.min(maxDur, pos))
    if (videoRef.current) {
      try {
        videoRef.current.currentTime = clamped
      } catch {
        /* ignore */
      }
    }
    setTime(clamped)
  }

  const gotoFrame = (n: number) => {
    videoRef.current?.pause()
    seekSeconds(Math.max(0, Math.min(n, totalFrames - 1)) / fps)
  }

  const isFull = fullscreen || theaterFullscreen

  const toggleFullscreen = () => {
    if (isFull) {
      setTheaterFullscreen(false)
      if (typeof document !== "undefined" && document.fullscreenElement) {
        void document.exitFullscreen().catch(() => {})
      }
      return
    }
    setTheaterFullscreen(true)
    if (isEmbeddedIframe()) {
      void rpc("ui/request-display-mode", { mode: "fullscreen" }, 4000).catch(() => {})
      return
    }
    if (typeof document !== "undefined" && document.fullscreenEnabled && playerRef.current?.requestFullscreen) {
      void playerRef.current.requestFullscreen().catch(() => {
        /* keep CSS theaterFullscreen fallback */
      })
    }
  }

  useEffect(() => {
    const sync = () => {
      const activeNative = typeof document !== "undefined" && document.fullscreenElement === playerRef.current
      setFullscreen(activeNative)
      if (!activeNative && typeof document !== "undefined" && !isEmbeddedIframe() && document.fullscreenEnabled) {
        // When user exits native OS fullscreen via Esc in standalone browser, also clear CSS fallback
        setTheaterFullscreen(false)
      }
    }
    document.addEventListener("fullscreenchange", sync)
    return () => document.removeEventListener("fullscreenchange", sync)
  }, [])

  useEffect(() => {
    const handle = (e: KeyboardEvent) => {
      if (e.key === "Escape" && theaterFullscreen) {
        e.preventDefault()
        e.stopPropagation()
        setTheaterFullscreen(false)
        if (typeof document !== "undefined" && document.fullscreenElement) {
          void document.exitFullscreen().catch(() => {})
        }
        return
      }
      if (
        e.defaultPrevented ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        document.fullscreenElement ||
        (e.target instanceof HTMLElement &&
          e.target.closest("input, textarea, [contenteditable=true], [role=dialog], [role=menu]"))
      ) {
        return
      }
      if (editing && !(e.target instanceof HTMLElement && e.target.closest("[role=slider],[role=tab]"))) {
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
          e.preventDefault()
          gotoFrame(frame + (e.key === "ArrowRight" ? 1 : -1) * (e.shiftKey ? 10 : 1))
        } else if (e.key === " " && !(e.target instanceof HTMLElement && e.target.closest("button"))) {
          e.preventDefault()
          togglePlay()
        }
      }
      if (e.key.toLowerCase() === "f") {
        e.preventDefault()
        toggleFullscreen()
      } else if (expanded && e.key === "Escape") {
        e.preventDefault()
        expand()
      }
    }
    window.addEventListener("keydown", handle, true)
    return () => window.removeEventListener("keydown", handle, true)
  }, [expanded, expand, editing, frame, totalFrames, fps, theaterFullscreen, isFull])

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = rate * (editing ? activeShot?.speed ?? 1 : 1)
    }
  }, [rate, editing, activeShot?.speed, videoMedia?.url, panel])

  useEffect(() => {
    const el = videoRef.current as (HTMLVideoElement & {
      requestVideoFrameCallback?: (cb: (_: number, info: { mediaTime: number }) => void) => number
      cancelVideoFrameCallback?: (id: number) => void
    }) | null
    if (!el || !playing || !editing || !el.requestVideoFrameCallback || !el.cancelVideoFrameCallback) return
    let id = el.requestVideoFrameCallback(sync)
    function sync(_: number, info: { mediaTime: number }) {
      setTime(info.mediaTime)
      id = el!.requestVideoFrameCallback!(sync)
    }
    return () => el.cancelVideoFrameCallback!(id)
  }, [playing, editing])

  function switchPanel(next: Panel) {
    if (panel === next) return
    videoRef.current?.pause()
    setPlaying(false)
    if (next === "refine") onSelectFile(null)
    change(next)
  }

  function handleUpdateEdit(nextEdit: Edit) {
    setWbEdit(nextEdit)
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
    const sid = job.session_id
    const payload = editToWorkbench(nextEdit, sid, (k) => t(k))
    saveTimerRef.current = setTimeout(() => {
      callTool("video_workbench_save", { session_id: sid, project: payload })
        .then(() => setWbSaveHint("✓"))
        .catch(() => {})
    }, 450)
  }

  async function handleExportEdit() {
    if (wbExporting) return
    videoRef.current?.pause()
    setWbExporting(true)
    try {
      const payload = editToWorkbench(edit, job.session_id, (k) => t(k))
      const out = await callTool<{ job?: StudioJob }>(
        "video_workbench_export",
        {
          session_id: job.session_id,
          project: payload,
          locale,
          ...(directorModel ? { model: directorModel } : {}),
          ...(videoModel ? { video_model: videoModel } : {}),
        },
        120000,
      )
      if (out?.job) {
        onJobUpdated(out.job, true)
      }
    } catch (err) {
      onError(err as ToolError)
    } finally {
      setWbExporting(false)
    }
  }

  async function handleSaveFile(file: OutputFile, forceRetry = false) {
    try {
      if (file.demoParts || job.demo) {
        await saveDemoBundleOutput(file)
      } else {
        await onSaveArtifact(file.fileId, forceRetry)
      }
    } catch (err) {
      onError((err as Error).message || t("downloadError"))
    }
  }

  const maxSeek = Math.max(1, Number.isFinite(duration) && duration > 0 ? duration : totalFrames / fps)

  const viewer = (
    <div className="vs-player" ref={playerRef} data-theater-fullscreen={theaterFullscreen || undefined}>
      <div
        className="vs-theater"
        style={portrait ? { height: "min(177.7778cqw, calc(100cqh - 40px))" } : undefined}
      >
        {failed ? (
          <div role="alert" style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span>{t("mediaError")}</span>
            <Button
              size="sm"
              onClick={() => {
                setFailed(false)
                videoRef.current?.load()
              }}
            >
              {t("again")}
            </Button>
          </div>
        ) : (
          <Button
            size="custom"
            rounded="none"
            className="vs-film"
            aria-label={playing ? t("pause") : t("play")}
            onClick={togglePlay}
            onDoubleClick={toggleFullscreen}
            style={portrait ? { width: "min(100cqw, 56.25cqh)", aspectRatio: "9/16" } : undefined}
          >
            <video
              ref={videoRef}
              playsInline
              loop={loop}
              preload="metadata"
              src={videoMedia?.url}
              poster={posterUrl || undefined}
              data-file-id={videoMedia?.fileId}
              data-proxy-url={videoMedia?.url}
              data-src={videoMedia?.url}
              style={
                editing
                  ? {
                      opacity: activeShot?.opacity ?? 1,
                      transform: `translate(${(activeShot?.x ?? 0) / 12.8}%, ${(activeShot?.y ?? 0) / 7.2}%) scale(${activeShot?.scale ?? 1})`,
                    }
                  : portrait
                    ? { aspectRatio: "9/16" }
                    : undefined
              }
              onLoadedMetadata={(e) => {
                const dur = e.currentTarget.duration
                if (Number.isFinite(dur) && dur > 0) setDuration(dur)
                e.currentTarget.playbackRate = rate * (editing ? activeShot?.speed ?? 1 : 1)
              }}
              onEnded={() => setPlaying(false)}
              onError={() => {
                if (job.demo) setFailed(true)
              }}
              onPlaying={() => {
                setPlaying(true)
                setFailed(false)
              }}
              onPause={() => setPlaying(false)}
              onTimeUpdate={(event) => setTime(event.currentTarget.currentTime)}
            />
            {editing &&
              activeClips
                .filter((c) => c.kind === "caption")
                .map((c) => (
                  <span
                    key={c.id}
                    style={{
                      left: `${c.x}%`,
                      top: `${c.y}%`,
                      fontSize: `${c.font / 7.2}cqh`,
                      color: c.color,
                      opacity: c.opacity,
                    }}
                  >
                    {c.label}
                  </span>
                ))}
          </Button>
        )}
      </div>

      {(!editing || isFull) && (
        <div className="vs-transport">
          <IconButton
            variant="ghost"
            aria-label={playing ? t("pause") : t("play")}
            disabled={failed}
            icon={playing ? <QoderPauseFill /> : <QoderPlayFill />}
            onClick={togglePlay}
          />
          <time>{fmtTransportClock(time)}</time>
          <Slider
            size="sm"
            min={0}
            max={maxSeek}
            step={1 / fps}
            value={[Math.min(maxSeek, time)]}
            disabled={failed}
            aria-label={t("seek")}
            onValueChange={([position]) => seekSeconds(position)}
          />
          <time>{fmtTransportClock(maxSeek)}</time>
          <IconButton
            variant="ghost"
            title={isFull ? t("exit") : t("fullscreen")}
            aria-label={isFull ? t("exit") : t("fullscreen")}
            icon={isFull ? <QoderFullscreenExitLine /> : <QoderFullscreenLine />}
            onClick={toggleFullscreen}
          />
        </div>
      )}
    </div>
  )

  const versionControl = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button suffixIcon={<QoderArrowDownSLine />} aria-label={t("version")}>
          {t("version")} {activeVersion + 1}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" collisionPadding={12}>
        {versions.map((v) => (
          <DropdownMenuItem
            key={v}
            selected={v === activeVersion}
            onSelect={() => {
              videoRef.current?.pause()
              setVersionIndex(v)
              onSelectFile(null)
              setTime(0)
              setPlaying(false)
              setFailed(false)
            }}
          >
            {t("version")} {v + 1}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )

  const folderNode = (
    <Folder job={job} defaultOutDir={defaultOutDir} files={files} onOpenLocalFolder={onOpenLocalFolder} />
  )
  const demoBundle = files.find((f) => Boolean(f.demoParts))

  return (
    <section className="vs-cinema" aria-label={t("cinema")}>
      <header className="vs-bar">
        <div
          className="vs-tabs"
          role="tablist"
          aria-label={t("cinema")}
          onKeyDown={(event) => {
            const tabs = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]'))
            const current = tabs.findIndex((tab) => tab === event.target)
            if (current < 0) return
            const target =
              event.key === "Home"
                ? 0
                : event.key === "End"
                  ? tabs.length - 1
                  : event.key === "ArrowLeft"
                    ? (current + tabs.length - 1) % tabs.length
                    : event.key === "ArrowRight"
                      ? (current + 1) % tabs.length
                      : -1
            if (target < 0) return
            event.preventDefault()
            tabs[target].focus()
            tabs[target].click()
          }}
        >
          {(Object.entries(panels) as [Panel, typeof QoderPlayLine][]).map(([id, Icon]) => (
            <PanelTab
              key={id}
              active={id === panel}
              width="sm"
              icon={<Icon size={14} />}
              label={t(id)}
              title={t(id)}
              trailing={id === "assets" ? <span className="text-text-tertiary">{files.length}</span> : null}
              tabProps={{ tabIndex: id === panel ? 0 : -1, "data-cinema-tab": id }}
              onSelect={() => switchPanel(id)}
            />
          ))}
        </div>
        <div className="vs-space" />
        <span className="vs-expand">
          <IconButton
            variant="ghost"
            icon={expanded ? <QoderFullscreenExitLine /> : <QoderExpandDiagonalLine />}
            aria-label={expanded ? t("exit") : t("focus")}
            title={expanded ? t("exit") : t("focus")}
            onClick={expand}
          />
        </span>
        <IconButton
          variant="ghost"
          aria-pressed
          icon={<PanelToggleIcon position="right" active />}
          title={t("collapsePanel")}
          aria-label={t("collapsePanel")}
          onClick={close}
        />
      </header>

      {errorBanner}
      {panel === "live" ? (
        <Live
          job={job}
          locale={locale}
          selectedStepIdx={selectedStepIdx}
          liveFollow={liveFollow}
          onSelectStep={onSelectStep}
          onToggleFollow={onToggleFollow}
          versionControl={versionControl}
          folder={folderNode}
        />
      ) : (
        <>
          <div className="vs-actions vs-media">
            {versionControl}
            {panel === "stage" && (Boolean(videoMedia) || displayImages.length > 0) && (
              <>
                {videoMedia && (
                  <Button
                    variant={!viewingStillImage ? "tertiary" : "ghost"}
                    onClick={() => onSelectFile(videoMedia.fileId)}
                  >
                    {t("stage")}
                  </Button>
                )}
                {displayImages.slice(0, 6).map((img) => (
                  <Button
                    key={img.fileId}
                    size="custom"
                    title={img.name}
                    aria-label={img.name}
                    aria-pressed={activeMedia?.fileId === img.fileId}
                    onClick={() => {
                      videoRef.current?.pause()
                      onSelectFile(img.fileId)
                    }}
                  >
                    <img src={img.url} alt="" />
                  </Button>
                ))}
              </>
            )}
            {editing && (
              <small className="vs-format">
                {edit.width} × {edit.height} · {fps} fps · {totalFrames} f
              </small>
            )}
            <div className="vs-space" />
            {editing && nativeWorkbenchOk && (
              <Button
                variant="ghost"
                prefixIcon={<QoderFlashlightLine />}
                onClick={() => {
                  void callTool("video_open_native_workbench", { session_id: job.session_id }, 90000).catch((err: Error) =>
                    onError(err.message),
                  )
                }}
              >
                {t("nativeWorkbench")}
              </Button>
            )}
            {folderNode}
            {panel === "assets" && files.length > 0 && (
              <Button
                variant="secondary"
                prefixIcon={<QoderDownloadLine />}
                onClick={() => {
                  if (job.demo && demoBundle) void handleSaveFile(demoBundle)
                  else void onSaveArtifact("", false)
                }}
              >
                {t("all")}
              </Button>
            )}
            {editing && (
              <Button
                id="wbExportBtn"
                variant="primary"
                title={t("editNote")}
                disabled={job.status === "running" || wbExporting || !edit.clips.length}
                onClick={() => void handleExportEdit()}
              >
                {wbExporting ? t("exportingEdit") : t("exportEdit")}
              </Button>
            )}
            {activeMedia && panel === "stage" && (
              <Button
                variant="secondary"
                prefixIcon={<QoderDownloadLine />}
                disabled={Boolean(activeMedia.localPath && !job.demo)}
                onClick={() =>
                  void handleSaveFile(
                    activeMedia,
                    activeMedia.downloadStatus === "downloading" || activeMedia.downloadStatus === "error",
                  )
                }
              >
                {activeMedia.localPath
                  ? t("saved")
                  : activeMedia.downloadStatus === "downloading"
                    ? `${activeMedia.downloadPercent ?? 0}%`
                    : activeMedia.kind === "video"
                      ? t("save")
                      : t("download")}
              </Button>
            )}
          </div>

          {panel === "assets" ? (
            <Library
              job={job}
              index={activeVersion}
              files={files}
              onSaveFile={(f, retry) => void handleSaveFile(f, retry)}
              onRevealFile={(fid) => onOpenLocalFolder(fid)}
              preview={(file) => {
                onSelectFile(file.fileId)
                setVersionIndex(file.version)
                change("stage")
              }}
            />
          ) : panel === "stage" && viewingStillImage && activeMedia ? (
            <div className="vs-panel">
              <img src={activeMedia.url} alt={activeMedia.name} />
              <span>{activeMedia.name}</span>
            </div>
          ) : !videoMedia && !editing ? (
            <div className="vs-panel">
              <p style={{ margin: 0 }}>{t("waiting")}</p>
              <div>
                <Button onClick={() => change("live")}>
                  {t("live")}
                </Button>
              </div>
            </div>
          ) : editing ? (
            <FrameEditor
              key={job.session_id}
              frame={frame}
              seek={gotoFrame}
              edit={edit}
              update={handleUpdateEdit}
              images={displayImages.map((img) => img.url)}
              playing={playing}
              toggle={togglePlay}
              loop={loop}
              setLoop={setLoop}
              rate={rate}
              setRate={setRate}
              saveHint={wbSaveHint}
              fullscreen={toggleFullscreen}
            >
              {viewer}
            </FrameEditor>
          ) : (
            <div className="vs-stage">{viewer}</div>
          )}
        </>
      )}
    </section>
  )
}
