import {
  createRef,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type PointerEvent,
  type ReactNode,
  type RefObject,
} from "react"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import {
  QoderArrowLeftSLine,
  QoderArrowRightSLine,
  QoderFullscreenExitLine,
  QoderFullscreenLine,
  QoderInformationLine,
  QoderVolumeMuteLine,
  QoderVolumeUpLine,
} from "@ali/qoder-icon"
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  IconButton,
  Scrollbar,
  Tooltip,
} from "@qoder-space/design-system"
import {
  filmClip,
  filmCover,
  films,
  filmShots,
  filmSpecs,
  filmTypes,
  isPortrait,
  sampleCredits,
  sampleMediaAssets,
  type Film,
} from "./fixtures"
import MagneticReel from "./MagneticReel"
import { callTool, isEmbeddedIframe, rpc } from "./mcpBridge"
import { useVideoText } from "./text"
import type { Draft, StagedAsset } from "./types"
import { VideoComposer } from "./VideoComposer"

export type InspirationDraft = Draft & { prompt: string }

function buildInspirationDraft(
  film: Film,
  t: ReturnType<typeof useVideoText>,
  homeDraft: Draft,
  sampleUrlPrefix: string,
): InspirationDraft {
  const prompt = t(`${film}Brief`)
  const settings = { ...filmSpecs(film, t, homeDraft.settings), skills: [...homeDraft.settings.skills] }
  // 先保留首页已上传的本地素材，让详情中的增删和数量限制直接作用于最终提交的素材列表。
  const localAssets = homeDraft.assets.filter((item) => !item.path.startsWith("sample:"))
  const samples = sampleMediaAssets(film, sampleUrlPrefix).filter(
    (item) => !localAssets.some((file) => file.name === item.name),
  )
  const assets = [...localAssets, ...samples.slice(0, Math.max(0, 24 - localAssets.length))]
  return {
    text: prompt,
    prompt,
    settings,
    assets,
    skillsTouched: homeDraft.skillsTouched,
  }
}

const suggestions = [
  "ideaCoding",
  "ideaDebug",
  "ideaWeekly",
  "ideaSpreadsheet",
  "ideaTrending",
  "ideaBeat",
  "ideaAnimation",
  "ideaTravel",
  "ideaProduct",
  "ideaMusic",
] as const

function PreviewPlayback({
  player,
  active,
  children,
}: {
  player: RefObject<HTMLVideoElement | null>
  active: boolean
  children: ReactNode
}) {
  const [{ time, progress }, setPlayback] = useState({ time: 0, progress: 0 })
  useEffect(() => {
    // 移出时停在最后一帧，随控件淡出，避免时间码闪回零。
    if (!active) return
    const video = player.current
    if (!video) return
    const update = (mediaTime: number) => {
      const duration = video.duration
      const ratio = Number.isFinite(duration) && duration > 0 ? Math.min(1, Math.max(0, mediaTime / duration)) : 0
      setPlayback({ time: mediaTime, progress: ratio })
    }
    const sync = () => update(video.currentTime)
    sync()
    const vidWithFrameCb = video as HTMLVideoElement & {
      requestVideoFrameCallback?: (cb: (_: number, info: { mediaTime: number }) => void) => number
      cancelVideoFrameCallback?: (id: number) => void
    }
    if (!vidWithFrameCb.requestVideoFrameCallback || !vidWithFrameCb.cancelVideoFrameCallback) {
      video.addEventListener("timeupdate", sync)
      return () => video.removeEventListener("timeupdate", sync)
    }
    let handle = 0
    const tick = (_: number, frame: { mediaTime: number }) => {
      update(frame.mediaTime)
      handle = vidWithFrameCb.requestVideoFrameCallback!(tick)
    }
    handle = vidWithFrameCb.requestVideoFrameCallback(tick)
    return () => vidWithFrameCb.cancelVideoFrameCallback!(handle)
  }, [player, active])
  const centiseconds = Math.floor(time * 100)
  const seconds = String(Math.floor(centiseconds / 100) % 60).padStart(2, "0")
  const fraction = String(centiseconds % 100).padStart(2, "0")
  return (
    <>
      <div className="vs-poster-sound rounded-xl">
        <time aria-hidden={!active} dateTime={`PT${time}S`}>
          {Math.floor(centiseconds / 6000)}:{seconds}.{fraction}
        </time>
        {children}
      </div>
      <div className="vs-poster-progress" aria-hidden="true">
        <div className="h-full origin-left bg-neutral-200" style={{ transform: `scaleX(${progress})` }} />
      </div>
    </>
  )
}

export function VideoHome({
  composer,
  sampleUrlPrefix,
  errorBanner,
  onStageFilesToAssets,
  choose,
  onFocusComposer,
}: {
  composer: ComponentProps<typeof VideoComposer>
  sampleUrlPrefix: string
  errorBanner?: ReactNode
  onStageFilesToAssets: (
    files: FileList | File[],
    getCurrentAssets: () => StagedAsset[],
    setNextAssets: (updater: (prev: StagedAsset[]) => StagedAsset[]) => void,
    onNotice: (msg: string) => void,
  ) => StagedAsset[]
  choose: (film: Film, sample: InspirationDraft) => void
  onFocusComposer: () => void
}) {
  const t = useVideoText()
  const [preview, setPreview] = useState<Film | null>(null)
  const [detail, setDetail] = useState<{ source: Film; film: Film } | null>(null)
  const [suggestionIndex, setSuggestionIndex] = useState(() => Math.floor(Math.random() * suggestions.length))
  const [suggestionMotion, setSuggestionMotion] =
    useState<ComponentProps<typeof VideoComposer>["suggestionMotion"]>()
  const [drafts, setDrafts] = useState<Partial<Record<Film, InspirationDraft>>>({})
  const [modalNotice, setModalNotice] = useState("")
  const [videoMaximized, setVideoMaximized] = useState(false)
  const [muted, setMuted] = useState(true)
  const reduceMotion = useReducedMotion()
  const players = useMemo(() => new Map(films.map((film) => [film, createRef<HTMLVideoElement>()])), [])
  const player = preview ? players.get(preview) : undefined
  const lastX = useRef(0)
  const pendingSeek = useRef<number | null>(null)
  const scrollArea = useRef<HTMLDivElement>(null)
  const focusAfterClose = useRef(false)
  const draftsRef = useRef(drafts)
  draftsRef.current = drafts

  // A create can finish while an inspiration dialog still holds copies of the submitted attachments.
  const homeAssets = composer.draft.assets
  const previousHomeAssets = useRef(homeAssets)
  useLayoutEffect(() => {
    const removed = new Set(previousHomeAssets.current.map((asset) => asset.id))
    previousHomeAssets.current = homeAssets
    for (const asset of homeAssets) removed.delete(asset.id)
    if (!removed.size || !detail) return
    setDrafts((all) => {
      const next = { ...all }
      for (const film of films) {
        const draft = all[film]
        if (!draft) continue
        const assets = draft.assets.filter((asset) => !removed.has(asset.id))
        if (assets.length !== draft.assets.length) next[film] = { ...draft, assets }
      }
      return next
    })
  }, [homeAssets, detail])

  const rotateSuggestion = useCallback(() => {
    setSuggestionMotion(undefined)
    const step = 1 + Math.floor(Math.random() * (suggestions.length - 1))
    setSuggestionIndex((index) => (index + step) % suggestions.length)
  }, [])

  useEffect(() => {
    // 淡入结束后再计时，让每条提示完整停留 18 秒。
    if (detail || suggestionMotion) return
    const timer = window.setInterval(() => {
      if (document.hidden || composer.draft.text) return
      if (reduceMotion) rotateSuggestion()
      else setSuggestionMotion({ phase: "exit", durationMs: 800 })
    }, 18_000)
    return () => window.clearInterval(timer)
  }, [detail, suggestionMotion, composer.draft.text, rotateSuggestion, reduceMotion])

  useEffect(() => {
    if (!suggestionMotion) return
    if (detail || reduceMotion) {
      setSuggestionMotion(undefined)
      return
    }
    const timer = window.setTimeout(() => {
      if (suggestionMotion.phase === "exit" && !document.hidden && !composer.draft.text) {
        rotateSuggestion()
        setSuggestionMotion({ phase: "enter", durationMs: 1120 })
      } else {
        setSuggestionMotion(undefined)
      }
    }, suggestionMotion.durationMs)
    return () => window.clearTimeout(timer)
  }, [suggestionMotion, detail, reduceMotion, composer.draft.text, rotateSuggestion])

  function selectFilm(film: Film) {
    setPreview(null)
    setModalNotice("")
    const built = drafts[film] ?? buildInspirationDraft(film, t, composer.draft, sampleUrlPrefix)
    if (!drafts[film]) {
      setDrafts((all) => (all[film] ? all : { ...all, [film]: built }))
    }
    const samplePaths = built.assets.map((a) => a.path).filter(Boolean)
    if (samplePaths.length) {
      void callTool("video_preupload_assets", { assets: samplePaths, model: built.settings.director }, 300000).catch(
        () => {},
      )
    }
    setDetail({ source: detail?.source ?? film, film })
  }

  function closeDetail() {
    setDetail(null)
    setVideoMaximized(false)
    setDrafts({})
    setModalNotice("")
  }

  function focusHomeComposer() {
    scrollArea.current?.scrollTo({ top: 0 })
    onFocusComposer()
  }

  function applyFilm(film: Film, sample: InspirationDraft) {
    setPreview(null)
    choose(film, sample)
    if (!detail) {
      focusHomeComposer()
      return
    }
    focusAfterClose.current = true
    closeDetail()
  }

  const current = detail?.film
  const draft = current ? drafts[current] : undefined
  const credits = current ? sampleCredits[current] : undefined

  function updateInspiration(patch: Partial<InspirationDraft>) {
    if (!current) return
    setDrafts((all) => {
      const previous = all[current]
      if (!previous) return all
      const nextPrompt = patch.prompt !== undefined ? patch.prompt : patch.text !== undefined ? patch.text : previous.prompt
      return {
        ...all,
        [current]: {
          ...previous,
          ...patch,
          prompt: nextPrompt,
          text: nextPrompt,
        },
      }
    })
  }

  const nearby = current
    ? [-4, -3, -2, -1, 0, 1, 2, 3, 4].map((offset) => ({
        offset,
        item: films[(films.indexOf(current) + films.length + offset) % films.length],
      }))
    : []

  useLayoutEffect(() => {
    const video = player?.current
    if (!video) return
    void video.play().catch(() => {
      /* keep static poster if autoplay is interrupted */
    })
    return () => video.pause()
  }, [player])

  function applySeek() {
    const video = player?.current
    const ratio = pendingSeek.current
    if (!video || video.paused || ratio === null || video.seeking || !Number.isFinite(video.duration)) return
    pendingSeek.current = null
    video.currentTime = ratio * video.duration
  }

  function scrub(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse" || Math.abs(event.clientX - lastX.current) < 2) return
    lastX.current = event.clientX
    if (event.target instanceof Element && event.target.closest(".vs-quick-start, .vs-poster-sound")) return
    const { left, width } = event.currentTarget.getBoundingClientRect()
    pendingSeek.current = Math.max(0, Math.min(1, (event.clientX - left) / Math.max(1, width)))
    applySeek()
  }

  useEffect(() => {
    const stop = () => setPreview(null)
    document.addEventListener("visibilitychange", stop)
    window.addEventListener("blur", stop)
    return () => {
      document.removeEventListener("visibilitychange", stop)
      window.removeEventListener("blur", stop)
    }
  }, [])

  function begin(film: Film) {
    if (detail || preview === film) return
    pendingSeek.current = null
    setMuted(true)
    setPreview(film)
  }

  function renderCard(film: Film) {
    const active = preview === film
    const poster = filmCover(film, sampleUrlPrefix)
    const clipUrl = filmClip(film, sampleUrlPrefix, false)
    const soundAction = t(active && !muted ? "mute" : "unmute")
    return (
      <Dialog
        key={film}
        open={detail?.source === film}
        onOpenChange={(open) => {
          if (open) {
            selectFilm(film)
            return
          }
          closeDetail()
        }}
      >
        <div
          className="vs-poster group/poster rounded-lg"
          data-active={active}
          data-portrait={isPortrait(film)}
          onPointerEnter={(event) => {
            lastX.current = event.clientX
            begin(film)
          }}
          onPointerMove={active ? scrub : undefined}
          onPointerLeave={() => {
            if (active) setPreview(null)
          }}
          onFocus={(event) => {
            if (event.target.matches(":focus-visible")) begin(film)
          }}
          onBlur={(event) => {
            if (
              active &&
              !event.currentTarget.contains(event.relatedTarget) &&
              !event.currentTarget.matches(":hover")
            ) {
              setPreview(null)
            }
          }}
        >
          <motion.div
            className="vs-poster-media"
            data-film={film}
            initial={false}
            style={film === "forma" && poster ? { backgroundImage: `url("${poster}")` } : undefined}
            animate={{ scale: active && !reduceMotion ? 1.06 : 1 }}
            transition={
              reduceMotion
                ? { duration: 0 }
                : {
                    type: "spring",
                    stiffness: active ? 86 : 142,
                    damping: active ? 19 : 24,
                    restDelta: 0.0002,
                  }
            }
          >
            {film !== "forma" && poster && (
              <img
                src={poster}
                alt=""
                draggable={false}
                fetchPriority={film === films[0] ? "high" : "auto"}
                onError={({ currentTarget }) => {
                  if (!currentTarget.src.endsWith(encodeURIComponent(`${film}-cover.webp`)) && currentTarget.src !== poster) {
                    return
                  }
                  const [first, second] = filmShots(film, sampleUrlPrefix, false)
                  currentTarget.src = first === poster ? second : first
                }}
              />
            )}
            <AnimatePresence>
              {active && player && clipUrl && (
                <motion.video
                  key={film}
                  ref={player}
                  muted={muted}
                  playsInline
                  loop
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0, transition: { duration: reduceMotion ? 0 : 0.24 } }}
                  transition={{ duration: reduceMotion ? 0 : 0.44, ease: [0.28, 0, 0.22, 1] }}
                  onPlaying={applySeek}
                  onSeeked={applySeek}
                  poster={poster || undefined}
                  src={clipUrl}
                  aria-hidden="true"
                />
              )}
            </AnimatePresence>
          </motion.div>

          <span
            aria-hidden
            className="pointer-events-none absolute inset-0 -z-1 bg-gradient-to-b from-bg-mask/40 to-transparent opacity-0 transition-opacity duration-150 group-hover/poster:opacity-100 group-focus-within/poster:opacity-100 motion-reduce:transition-none"
          />
          <span
            aria-hidden
            className="pointer-events-none absolute inset-0 -z-1 bg-gradient-to-b from-transparent via-black/[0.08] to-black/[0.48]"
          />

          <DialogTrigger asChild>
            <Button
              variant="ghost"
              size="custom"
              rounded="none"
              ghostHoverFeedback={false}
              className="vs-open-detail"
              aria-label={`${t("stage")} · ${t(film)}`}
            >
              {null}
            </Button>
          </DialogTrigger>

          <div className="vs-poster-copy">
            <strong className="vs-poster-caption">{t(film)}</strong>
            <span className="vs-poster-type truncate text-xs leading-4">{t(filmTypes[film])}</span>
          </div>

          <div className="vs-quick-start rounded-xl">
            <Button
              variant="outline"
              rounded="none"
              className="rounded-xl"
              aria-label={`${t("quickStart")} · ${t(film)}`}
              onClick={() => applyFilm(film, buildInspirationDraft(film, t, composer.draft, sampleUrlPrefix))}
            >
              {t("quickStart")}
            </Button>
          </div>

          <PreviewPlayback player={players.get(film)!} active={active}>
            <IconButton
              size="custom"
              className="h-6 w-7"
              variant="ghost"
              rounded="none"
              aria-label={`${soundAction} · ${t(film)}`}
              icon={active && !muted ? <QoderVolumeUpLine size={16} /> : <QoderVolumeMuteLine size={16} />}
              onClick={() => {
                setPreview(film)
                setMuted(!muted)
              }}
            />
          </PreviewPlayback>
        </div>

        {detail?.source === film && current && draft && (
          <DialogContent
            {...(videoMaximized
              ? { presentation: "fullscreen" as const, overlayAppearance: "immersive" as const }
              : { size: "xl" as const })}
            padding="none"
            showCloseButton={!videoMaximized}
            closeLabel={t("dismiss")}
            onEscapeKeyDown={(event) => {
              if (!videoMaximized) return
              event.preventDefault()
              setVideoMaximized(false)
            }}
            onCloseAutoFocus={(event) => {
              if (!focusAfterClose.current) return
              event.preventDefault()
              focusAfterClose.current = false
              focusHomeComposer()
            }}
          >
            <div className={videoMaximized ? "flex h-dvh w-screen flex-col bg-black" : "vs-inspiration-layout"}>
              <div className={videoMaximized ? "relative flex min-h-0 min-w-0 flex-1 flex-col" : "flex min-h-0 min-w-0 flex-col gap-3 py-4"}>
                <div className={videoMaximized ? "relative flex min-h-0 min-w-0 flex-1 items-center justify-center p-4" : "group/modal-video relative flex min-h-0 min-w-0 flex-1 items-center justify-center px-4"}>
                  <video
                    key={current}
                    playsInline
                    muted
                    autoPlay
                    loop
                    controls
                    controlsList="nofullscreen"
                    aria-label={t(current)}
                    onDoubleClick={() => {
                      const next = !videoMaximized
                      setVideoMaximized(next)
                      if (next && isEmbeddedIframe()) {
                        void rpc("ui/request-display-mode", { mode: "fullscreen" }, 4000).catch(() => {})
                      }
                    }}
                    className={videoMaximized ? "h-full w-full object-contain" : "max-h-full max-w-full rounded-xl object-contain"}
                    poster={filmCover(current, sampleUrlPrefix) || undefined}
                    src={filmClip(current, sampleUrlPrefix, false) || undefined}
                  />
                  <span
                    className={
                      videoMaximized
                        ? "absolute top-4 right-4 z-10 inline-flex rounded-lg bg-black/60 text-white"
                        : "absolute top-2 right-6 z-10 inline-flex rounded-lg bg-black/60 text-white opacity-0 transition-opacity group-hover/modal-video:opacity-100 focus-within:opacity-100"
                    }
                  >
                    <IconButton
                      size="md"
                      variant="ghost"
                      className="!text-white hover:!bg-white/20"
                      title={videoMaximized ? t("exit") : t("fullscreen")}
                      aria-label={videoMaximized ? t("exit") : t("fullscreen")}
                      icon={videoMaximized ? <QoderFullscreenExitLine /> : <QoderFullscreenLine />}
                      onClick={() => {
                        const next = !videoMaximized
                        setVideoMaximized(next)
                        if (next && isEmbeddedIframe()) {
                          void rpc("ui/request-display-mode", { mode: "fullscreen" }, 4000).catch(() => {})
                        }
                      }}
                    />
                  </span>
                </div>
                <div className={videoMaximized ? "hidden" : "group relative"}>
                  <div className="vs-inspiration-previews scroll-fade-x grid grid-cols-1 justify-items-center overflow-clip">
                    {nearby.map(({ item, offset }) => (
                      <motion.div
                        key={item}
                        className="col-start-1 row-start-1 flex w-1/5 min-w-0"
                        inert={Math.abs(offset) > 2}
                        initial={false}
                        animate={{ x: `${offset * 100}%` }}
                        transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 230, damping: 31 }}
                      >
                        <Button
                          size="custom"
                          rounded="none"
                          className="min-w-0 w-full rounded-xl p-1"
                          variant={item === current ? "tertiary" : "ghost"}
                          aria-pressed={item === current}
                          aria-label={t(item)}
                          title={t(item)}
                          onClick={() => selectFilm(item)}
                        >
                          <img
                            className="aspect-video w-full rounded-xl object-cover"
                            data-film={item}
                            src={filmCover(item, sampleUrlPrefix)}
                            alt=""
                          />
                        </Button>
                      </motion.div>
                    ))}
                  </div>
                  {([-1, 1] as const).map((step) => (
                    <div
                      key={step}
                      className={`pointer-events-none absolute inset-y-0 flex items-center ${
                        step < 0 ? "left-2" : "right-2"
                      }`}
                    >
                      <span className="inline-flex shrink-0 squircle-2xl bg-bg-base opacity-0 group-hover:pointer-events-auto group-hover:opacity-100 has-focus-visible:opacity-100 [@media(hover:none)]:pointer-events-auto [@media(hover:none)]:opacity-100">
                        <IconButton
                          size="md"
                          aria-label={t(step < 0 ? "previousFilm" : "nextFilm")}
                          icon={step < 0 ? <QoderArrowLeftSLine /> : <QoderArrowRightSLine />}
                          onClick={() =>
                            selectFilm(films[(films.indexOf(current) + films.length + step) % films.length])
                          }
                        />
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className={videoMaximized ? "hidden" : "flex min-h-0 min-w-0 flex-col border-l border-border-tertiary"}>
                <div className="px-6 pt-6">
                  <DialogHeader>
                    <DialogTitle className="pr-8">{t(current)}</DialogTitle>
                    {credits === undefined ? (
                      <DialogDescription className="sr-only">{t(filmTypes[current])}</DialogDescription>
                    ) : (
                      <DialogDescription className="flex items-center gap-1 pt-3">
                        {t(current === "cat" ? "originalCost" : "sampleCost")} · {credits} Credits
                        <Tooltip content={t("sampleCostNote")}>
                          <IconButton
                            variant="ghost"
                            size="sm"
                            icon={<QoderInformationLine size={14} />}
                            aria-label={t("credits")}
                          />
                        </Tooltip>
                      </DialogDescription>
                    )}
                  </DialogHeader>
                </div>

                <VideoComposer
                  key={current}
                  {...composer}
                  draft={draft}
                  busy={false}
                  editing={false}
                  notice={modalNotice}
                  inspiration={{
                    intro: t(`${current}Intro`),
                    prompt: draft.prompt,
                    onChange: (prompt) => updateInspiration({ prompt }),
                    onUse: () => applyFilm(current, draft),
                  }}
                  update={updateInspiration}
                  onStageFiles={(fl) =>
                    onStageFilesToAssets(
                      fl,
                      () => draftsRef.current[current]?.assets ?? [],
                      (updater) => {
                        setDrafts((all) => {
                          const prev = all[current]
                          if (!prev) return all
                          return { ...all, [current]: { ...prev, assets: updater(prev.assets) } }
                        })
                      },
                      setModalNotice,
                    )
                  }
                  onRemoveAsset={(id) => {
                    setDrafts((all) => {
                      const prev = all[current]
                      if (!prev) return all
                      return { ...all, [current]: { ...prev, assets: prev.assets.filter((a) => a.id !== id) } }
                    })
                  }}
                />
              </div>
            </div>
          </DialogContent>
        )}
      </Dialog>
    )
  }

  return (
    <Scrollbar ref={scrollArea} fitContainer className="overflow-x-hidden">
      <main className="vs-home">
        <div className="vs-start">
          <MagneticReel className="vs-magnetic-reel text-text" heading={t("question")} loop />
          {errorBanner}
          <VideoComposer
            {...composer}
            suggestion={t(suggestions[suggestionIndex])}
            suggestionMotion={suggestionMotion}
            onSuggestionAccept={rotateSuggestion}
          />
          <h2>{t("examples")}</h2>
          <div className="vs-examples">{films.map(renderCard)}</div>
        </div>
      </main>
    </Scrollbar>
  )
}
