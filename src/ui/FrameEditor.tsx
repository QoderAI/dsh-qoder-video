import { useEffect, useRef, useState, type ReactNode } from "react"
import {
  Button,
  ColorPicker,
  IconButton,
  Input,
  isHexColor,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Slider,
  Tooltip,
} from "@qoder-space/design-system"
import {
  QoderAddLargeLine,
  QoderArrowDownSLine,
  QoderArrowGoBackLine,
  QoderArrowGoForwardLine,
  QoderCloseLine,
  QoderDeleteBinLine,
  QoderEyeLine,
  QoderEyeOffLine,
  QoderFileCopyLine,
  QoderFullscreenLine,
  QoderPauseFill,
  QoderPlayFill,
  QoderScissorsLine,
  QoderSidebarUnfoldLine,
  QoderSubtractLine,
} from "@ali/qoder-icon"
import { useVideoText } from "./text"
import type { Edit, Segment, Track, WorkbenchProjectRaw } from "./types"

export const tracks: readonly Track[] = ["caption", "transition", "shot", "audio"]
const trackIds: Record<Track, string> = {
  caption: "t-titles",
  transition: "t-fx",
  shot: "t-shots",
  audio: "t-audio",
}
const trackNames = {
  caption: "trackCaption",
  transition: "trackTransition",
  shot: "trackShot",
  audio: "trackAudio",
} as const

export function createSegment(kind: Track, label: string, from: number, duration: number): Segment {
  return {
    id: `${kind}-${from}-${Math.random().toString(36).slice(2, 7)}`,
    kind,
    label,
    from,
    duration,
    trim: 0,
    speed: 1,
    opacity: 1,
    scale: 1,
    // 字卡文字颜色写入视频工程，不能随工作台明暗主题切换。
    x: kind === "caption" ? 50 : 0,
    y: kind === "caption" ? 78 : 0,
    font: 36,
    color: "#ffffff",
    volume: 0.45,
    fade: 24,
  }
}

export function createFallbackEdit(title: string, fps = 24, durationSec = 12, shotCount = 3): Edit {
  const totalFrames = Math.max(fps * 2, Math.round(durationSec * fps))
  const shotFrames = Math.max(fps, Math.floor(totalFrames / Math.max(1, shotCount)))
  const clips: Segment[] = [
    createSegment("caption", title || "Qoder Video", 0, Math.min(totalFrames, Math.round(fps * 2.5))),
    ...Array.from({ length: Math.max(0, shotCount - 1) }, (_, i) =>
      createSegment("transition", "Crossfade", Math.max(0, (i + 1) * shotFrames - 6), 12),
    ),
    ...Array.from({ length: shotCount }, (_, i) => ({
      ...createSegment(
        "shot",
        `Shot 0${i + 1}`,
        i * shotFrames,
        i === shotCount - 1 ? Math.max(1, totalFrames - i * shotFrames) : shotFrames,
      ),
      source: i,
    })),
    createSegment("audio", "BGM", 0, totalFrames),
  ]
  return { fps, totalFrames, width: 1280, height: 720, name: title, clips, muted: [] }
}

export function workbenchToEdit(raw: WorkbenchProjectRaw | null | undefined, fallbackTitle: string): Edit {
  if (!raw || !Array.isArray(raw.tracks)) return createFallbackEdit(fallbackTitle)
  const fps = Math.max(1, Number(raw.fps) || 24)
  let totalFrames = Math.max(fps, Number(raw.totalFrames) || fps * 12)
  const muted: Track[] = []
  const clips: Segment[] = []
  let shotIndex = 0

  for (const tr of raw.tracks) {
    const kind: Track = tracks.includes(tr.kind) ? tr.kind : "shot"
    if (tr.muted && !muted.includes(kind)) muted.push(kind)
    for (const c of tr.clips || []) {
      const pr = (c.props || {}) as Record<string, unknown>
      const from = Math.max(0, Math.round(Number(c.from) || 0))
      const duration = Math.max(1, Math.round(Number(c.duration) || fps))
      if (from + duration > totalFrames) totalFrames = from + duration
      const isCaption = kind === "caption"
      const posX = isCaption
        ? Number(pr.posX ?? (c.x !== undefined && c.x >= 0 && c.x <= 100 ? c.x : 50))
        : Number(c.x ?? 0)
      const posY = isCaption
        ? Number(pr.posY ?? (c.y !== undefined && c.y >= 0 && c.y <= 100 ? c.y : 78))
        : Number(c.y ?? 0)
      clips.push({
        id: c.id || `${kind}-${from}-${clips.length}`,
        kind,
        label: String((isCaption && pr.text) || c.label || kind),
        from,
        duration,
        trim: Math.max(0, Math.round(Number(c.trimIn) || 0)),
        speed: Math.min(4, Math.max(0.25, Number(c.speed) || 1)),
        opacity: c.opacity === undefined ? 1 : Math.min(1, Math.max(0, Number(c.opacity))),
        scale: Math.min(4, Math.max(0.2, Number(c.scale) || 1)),
        x: Number.isFinite(posX) ? posX : isCaption ? 50 : 0,
        y: Number.isFinite(posY) ? posY : isCaption ? 78 : 0,
        font: Math.max(8, Math.round(Number(pr.fontSize) || 36)),
        color: typeof pr.textColor === "string" && isHexColor(pr.textColor) ? pr.textColor : "#ffffff",
        volume: pr.volume === undefined ? 0.45 : Math.min(1, Math.max(0, Number(pr.volume))),
        fade: Math.max(0, Math.round(Number(pr.fadeOutFrames) || 24)),
        source: c.source !== undefined ? Number(c.source) : kind === "shot" ? shotIndex++ : undefined,
        subtext: typeof pr.subtext === "string" ? pr.subtext : undefined,
        accent: typeof pr.accent === "string" ? pr.accent : undefined,
        style: typeof pr.style === "string" ? pr.style : undefined,
        intensity: typeof pr.intensity === "number" ? pr.intensity : undefined,
        camera: typeof pr.camera === "string" ? pr.camera : undefined,
        extraProps: pr,
      })
    }
  }

  return {
    fps,
    totalFrames,
    width: Number(raw.width) || 1280,
    height: Number(raw.height) || 720,
    name: raw.name || fallbackTitle,
    background: raw.background,
    clips,
    muted,
  }
}

export function editToWorkbench(
  edit: Edit,
  sessionId: string,
  trackLabel: (kind: Track) => string,
): WorkbenchProjectRaw {
  const maxClipEnd = edit.clips.reduce((m, c) => Math.max(m, c.from + c.duration), edit.totalFrames)
  return {
    version: 1,
    session_id: sessionId,
    name: edit.name || sessionId,
    fps: edit.fps,
    width: edit.width,
    height: edit.height,
    totalFrames: Math.max(edit.totalFrames, maxClipEnd),
    ...(edit.background ? { background: edit.background } : {}),
    tracks: tracks.map((kind) => ({
      id: trackIds[kind],
      kind,
      name: trackLabel(kind),
      muted: edit.muted.includes(kind),
      clips: edit.clips
        .filter((c) => c.kind === kind)
        .map((c) => ({
          id: c.id,
          label: c.label,
          from: c.from,
          duration: c.duration,
          trimIn: c.trim,
          speed: c.speed,
          opacity: c.opacity,
          scale: c.scale,
          x: kind === "caption" ? 0 : c.x,
          y: kind === "caption" ? 0 : c.y,
          ...(c.source !== undefined ? { source: c.source } : {}),
          props: {
            ...(c.extraProps || {}),
            ...(kind === "caption"
              ? {
                  text: c.label,
                  fontSize: c.font,
                  textColor: c.color,
                  posX: c.x,
                  posY: c.y,
                }
              : {}),
            ...(kind === "audio"
              ? {
                  volume: c.volume,
                  fadeOutFrames: c.fade,
                }
              : {}),
          },
        })),
    })),
  }
}

function clock(frameValue: number, fps: number): string {
  const totalSec = Math.max(0, Math.floor(frameValue / Math.max(1, fps)))
  const mm = String(Math.floor(totalSec / 60)).padStart(2, "0")
  const ss = String(totalSec % 60).padStart(2, "0")
  return `${mm}:${ss}`
}

function CaptionColorPicker({
  value,
  onChange,
}: {
  value: string
  onChange: (color: string, first: boolean) => void
}) {
  const t = useVideoText()
  const [draft, setDraft] = useState(value.toUpperCase())
  const changed = useRef(false)
  return (
    <ColorPicker
      value={draft}
      labels={{
        color: t("color"),
        hue: t("hue"),
        saturation: t("saturation"),
        brightness: t("brightness"),
        hex: t("hex"),
        invalid: t("invalidColor"),
      }}
      onValueChange={(color) => {
        setDraft(color)
        if (!isHexColor(color) || color.toUpperCase() === value.toUpperCase()) return
        onChange(color, !changed.current)
        changed.current = true
      }}
    />
  )
}

export function FrameEditor({
  edit,
  update,
  frame,
  seek,
  children,
  images,
  playing,
  toggle,
  loop,
  setLoop,
  rate,
  setRate,
  fullscreen,
  saveHint,
}: {
  children: ReactNode
  images: string[]
  playing: boolean
  toggle: () => void
  fullscreen?: () => void
  loop: boolean
  setLoop: (value: boolean) => void
  rate: number
  setRate: (value: number) => void
  edit: Edit
  update: (edit: Edit) => void
  frame: number
  seek: (frame: number) => void
  saveHint?: string
}) {
  const t = useVideoText()
  const [inspecting, setInspecting] = useState(true)
  const scroll = useRef<HTMLDivElement>(null)
  const rail = useRef<HTMLDivElement>(null)
  const dragging = useRef<{ clip: Segment; origin: number; edge?: string; next?: Segment } | null>(null)
  const [draft, setDraft] = useState<Segment>()
  const [zoom, setZoom] = useState(1)
  const [past, setPast] = useState<Edit[]>([])
  const [future, setFuture] = useState<Edit[]>([])
  const [selected, select] = useState<string | undefined>(
    () => edit.clips.find((c) => c.kind === "shot")?.id ?? edit.clips[0]?.id,
  )

  const { clips, muted, fps, totalFrames } = edit
  const frames = Math.max(1, totalFrames)
  const percent = (value: number) => `${(value / frames) * 100}%`
  const active = draft ?? clips.find((c) => c.id === selected) ?? clips[0]
  const end = active ? active.from + active.duration : 0
  const canSplit = Boolean(active && frame > active.from && frame < end)

  function commit(nextClips: Segment[], silence = muted) {
    setPast((prev) => [...prev.slice(-49), edit])
    setFuture([])
    const nextTotal = Math.max(
      frames,
      nextClips.reduce((m, c) => Math.max(m, c.from + c.duration), frames),
    )
    update({ ...edit, totalFrames: nextTotal, clips: nextClips, muted: silence })
  }

  function patch(p: Partial<Segment>) {
    if (!active) return
    const next = { ...active, ...p }
    next.from = Math.max(0, Math.round(next.from))
    next.duration = Math.max(1, Math.round(next.duration))
    commit(clips.map((c) => (c.id === active.id ? next : c)))
  }

  function insert(c: Segment, rest = clips) {
    const next = { ...c, id: `${c.kind}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}` }
    commit([...rest, next])
    setInspecting(true)
    select(next.id)
    seek(next.from)
  }

  const actions = [
    [
      t("split"),
      QoderScissorsLine,
      !canSplit,
      () => {
        if (!active) return
        insert(
          { ...active, from: frame, duration: end - frame, trim: active.trim + frame - active.from },
          clips.map((c) => (c.id === active.id ? { ...c, duration: frame - c.from } : c)),
        )
      },
    ],
    [
      t("addCaption"),
      QoderAddLargeLine,
      false,
      () => insert(createSegment("caption", t("caption"), frame, Math.max(12, Math.min(fps * 2, frames - frame)))),
    ],
    [
      t("duplicate"),
      QoderFileCopyLine,
      !active,
      () => {
        if (!active) return
        insert({ ...active, from: Math.min(end, Math.max(0, frames - active.duration)) })
      },
    ],
    [
      t("erase"),
      QoderDeleteBinLine,
      !active,
      () => {
        if (!active) return
        commit(clips.filter((c) => c.id !== active.id))
      },
    ],
    [
      t("undo"),
      QoderArrowGoBackLine,
      !past.length,
      () => {
        const prev = past[past.length - 1]
        if (!prev) return
        update(prev)
        setPast(past.slice(0, -1))
        setFuture([...future, edit])
      },
    ],
    [
      t("redo"),
      QoderArrowGoForwardLine,
      !future.length,
      () => {
        const nxt = future[future.length - 1]
        if (!nxt) return
        update(nxt)
        setFuture(future.slice(0, -1))
        setPast([...past, edit])
      },
    ],
  ] as const

  useEffect(() => {
    function keyboard(event: KeyboardEvent) {
      if (
        event.defaultPrevented ||
        event.altKey ||
        (event.target instanceof HTMLElement &&
          event.target.closest("input,textarea,[contenteditable=true],[role=dialog],[role=menu],[role=slider]"))
      ) {
        return
      }
      const key = event.key.toLowerCase()
      const i =
        event.metaKey || event.ctrlKey
          ? key === "d"
            ? 2
            : key === "z"
              ? event.shiftKey
                ? 5
                : 4
              : -1
          : key === "s"
            ? 0
            : key === "delete" || key === "backspace"
              ? 3
              : -1
      if (i < 0) return
      const command = actions.at(i)
      if (!command) return
      event.preventDefault()
      if (!command[2]) command[3]()
    }
    window.addEventListener("keydown", keyboard)
    return () => window.removeEventListener("keydown", keyboard)
  })

  type NumericFieldKey = "from" | "duration" | "trim" | "speed" | "opacity" | "scale" | "x" | "y" | "font" | "volume" | "fade"

  function field(key: NumericFieldKey, min: number, max: number, step = 1) {
    if (!active) return null
    const labelText =
      key === "x" || key === "y"
        ? active.kind === "shot"
          ? `${t("position")} ${key.toUpperCase()}`
          : key.toUpperCase()
        : t(key)
    return (
      <label>
        {labelText}
        <Input
          key={`${active.id}-${key}-${active[key]}`}
          variant="filled"
          type="number"
          min={min}
          max={max}
          step={step}
          defaultValue={active[key]}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur()
          }}
          onBlur={(e) => {
            const value = e.target.valueAsNumber
            if (!e.target.validity.valid || !Number.isFinite(value)) {
              e.target.value = String(active[key])
            } else if (active[key] !== value) {
              patch({ [key]: value })
            }
          }}
        />
      </label>
    )
  }

  const totalSec = Math.max(2, frames / fps)
  const baseStep = totalSec > 24 ? 4 : 2
  const rulerStepSec = zoom < 1.75 ? baseStep : zoom < 3.5 ? baseStep / 2 : baseStep / 4
  const rulerTicks = Math.max(2, Math.min(48, Math.ceil(totalSec / rulerStepSec)))

  useEffect(() => {
    const area = scroll.current
    const line = rail.current
    if (!area || !line) return
    const x = (line.clientWidth * frame) / frames
    if (x < area.scrollLeft || x > area.scrollLeft + area.clientWidth - 4) {
      area.scrollLeft = Math.max(0, x - area.clientWidth / 3)
    }
  }, [zoom, frame, frames])

  function frameAt(clientX: number) {
    const rect = rail.current!.getBoundingClientRect()
    return Math.max(0, Math.min(frames - 1, Math.floor(((clientX - rect.left) * frames) / Math.max(1, rect.width))))
  }

  function moveClip(e: React.PointerEvent<HTMLButtonElement>) {
    const drag = dragging.current
    if (!drag || !e.currentTarget.hasPointerCapture(e.pointerId)) return
    const { clip, edge } = drag
    const delta = frameAt(e.clientX) - drag.origin
    if (!delta && !drag.next) return
    const next = { ...clip }
    if (edge === "left") {
      const shift = Math.min(clip.duration - 1, Math.max(-clip.from, delta))
      next.from += shift
      next.duration -= shift
      next.trim = Math.max(0, clip.trim + shift)
    } else if (edge === "right") {
      next.duration = Math.min(frames - clip.from, Math.max(1, clip.duration + delta))
    } else {
      next.from = Math.max(0, Math.min(frames - clip.duration, clip.from + delta))
    }
    drag.next = next
    setDraft(next)
    seek(edge === "right" ? next.from + next.duration - 1 : next.from)
  }

  function scrub(e: React.PointerEvent<HTMLDivElement>) {
    if (e.button !== 0 || (e.target instanceof Element && e.target.closest("button"))) return
    e.currentTarget.setPointerCapture(e.pointerId)
    seek(frameAt(e.clientX))
  }

  function action(i: number) {
    const [label, Icon, disabled, run] = actions[i]
    return (
      <Tooltip key={label} content={label}>
        <IconButton variant="ghost" disabled={disabled} aria-label={label} icon={<Icon />} onClick={run} />
      </Tooltip>
    )
  }

  return (
    <div className="vs-edit">
      <div className="vs-canvas" data-open={inspecting}>
        {inspecting && (
          <aside className="vs-inspect" aria-label={t("properties")}>
            <div className="vs-property-heading">
              <strong>{active ? t(trackNames[active.kind]) : t("properties")}</strong>
              <IconButton
                variant="ghost"
                size="sm"
                aria-label={t("properties")}
                aria-expanded
                title={t("properties")}
                icon={<QoderCloseLine />}
                onClick={() => setInspecting(false)}
              />
            </div>
            {active ? (
              <div className="vs-fields">
                <label className="vs-full">
                  {active.kind === "caption" ? t("label") : t("name")}
                  <Input variant="filled" value={active.label} onChange={(e) => patch({ label: e.target.value })} />
                </label>
                {field("from", 0, frames - 1)}
                {field("duration", 1, Math.max(1, frames * 2 - active.from))}
                {active.kind === "audio" ? (
                  <>
                    {field("volume", 0, 1, 0.05)}
                    {field("fade", 0, frames)}
                  </>
                ) : (
                  <>
                    {active.kind === "shot" && field("speed", 0.25, 4, 0.05)}
                    {field("opacity", 0, 1, 0.05)}
                    {active.kind === "caption" && (
                      <>
                        {field("font", 8, 96)}
                        {field("x", 0, 100)}
                        {field("y", 0, 100)}
                        <div className="vs-full vs-color-field">
                          {t("color")}
                          <Popover key={active.id}>
                            <PopoverTrigger asChild>
                              <Button size="custom" className="vs-color-trigger" aria-label={`${t("color")} ${active.color}`}>
                                <span aria-hidden style={{ backgroundColor: active.color }} />
                                {active.color.toUpperCase()}
                                <QoderArrowDownSLine size={14} />
                              </Button>
                            </PopoverTrigger>
                            <PopoverContent
                              side="top"
                              align="start"
                              sideOffset={8}
                              surface="solid"
                              forceDark={false}
                              padding="none"
                              className="w-56 p-3"
                            >
                              <CaptionColorPicker
                                value={active.color}
                                onChange={(color, first) => {
                                  if (first) patch({ color })
                                  else update({ ...edit, clips: clips.map((c) => (c.id === active.id ? { ...c, color } : c)) })
                                }}
                              />
                            </PopoverContent>
                          </Popover>
                        </div>
                      </>
                    )}
                    {active.kind === "shot" && (
                      <>
                        {field("scale", 0.2, 4, 0.05)}
                        {field("trim", 0, frames - 1)}
                        {field("x", -1920, 1920)}
                        {field("y", -1920, 1920)}
                      </>
                    )}
                  </>
                )}
              </div>
            ) : (
              <small>{t("emptyTrack")}</small>
            )}
          </aside>
        )}

        <div className="vs-screen">
          {!inspecting && (
            <div className="vs-reopen">
              <IconButton
                variant="ghost"
                aria-label={t("properties")}
                aria-expanded={false}
                title={t("properties")}
                icon={<QoderSidebarUnfoldLine />}
                onClick={() => setInspecting(true)}
              />
            </div>
          )}
          {children}
          <div className="vs-playbar">
            <Button size="sm" aria-label={t("backTen")} onClick={() => seek(frame - 10)}>
              −10f
            </Button>
            <Button size="sm" aria-label={t("prev")} onClick={() => seek(frame - 1)}>
              −1f
            </Button>
            <Button
              variant="secondary"
              rounded="square"
              size="custom"
              className="size-7 justify-center"
              aria-label={playing ? t("pause") : t("play")}
              onClick={toggle}
            >
              {playing ? <QoderPauseFill size={16} /> : <QoderPlayFill size={16} />}
            </Button>
            <Button size="sm" aria-label={t("next")} onClick={() => seek(frame + 1)}>
              +1f
            </Button>
            <Button size="sm" aria-label={t("forwardTen")} onClick={() => seek(frame + 10)}>
              +10f
            </Button>
          </div>
        </div>
      </div>

      <div className="vs-edit-tools">
        <div>
          {action(4)}
          {action(5)}
          <i />
          {action(0)}
          {action(1)}
          {action(2)}
          {action(3)}
        </div>
        <time>
          {clock(frame, fps)}:{String(frame % fps).padStart(2, "0")} <span>/ {clock(frames, fps)}</span>
        </time>
        <div>
          <Button size="sm" aria-pressed={loop} variant={loop ? "tertiary" : "ghost"} onClick={() => setLoop(!loop)}>
            {t("loop")}
          </Button>
          <Button size="sm" aria-label={t("speed")} onClick={() => setRate(rate >= 2 ? 0.5 : rate + 0.5)}>
            {rate.toFixed(1)}×
          </Button>
          <i />
          <IconButton
            size="sm"
            variant="ghost"
            aria-label={t("fewer")}
            icon={<QoderSubtractLine />}
            disabled={zoom <= 1}
            onClick={() => setZoom(Math.max(1, zoom - 0.5))}
          />
          <div className="vs-zoom">
            <Slider
              size="sm"
              aria-label={t("zoomTime")}
              min={1}
              max={6}
              step={0.25}
              value={[zoom]}
              onValueChange={([value]) => setZoom(value)}
            />
          </div>
          <IconButton
            size="sm"
            variant="ghost"
            aria-label={t("moreTime")}
            icon={<QoderAddLargeLine />}
            disabled={zoom >= 6}
            onClick={() => setZoom(Math.min(6, zoom + 0.5))}
          />
          {fullscreen && (
            <IconButton
              variant="ghost"
              size="sm"
              aria-label={t("fullscreen")}
              title={t("fullscreen")}
              icon={<QoderFullscreenLine />}
              onClick={fullscreen}
            />
          )}
        </div>
      </div>

      <div className="vs-sequence">
        <div className="vs-track-list">
          <time>
            {frame} / {frames} f
          </time>
          {tracks.map((kind) => (
            <div key={kind} data-kind={kind}>
              <Button
                size="custom"
                aria-pressed={!muted.includes(kind)}
                onClick={() => commit(clips, muted.includes(kind) ? muted.filter((k) => k !== kind) : [...muted, kind])}
              >
                {t(trackNames[kind])}
                {muted.includes(kind) ? <QoderEyeOffLine /> : <QoderEyeLine />}
              </Button>
            </div>
          ))}
        </div>
        <div className="vs-rails" ref={scroll}>
          <div
            ref={rail}
            className="vs-rail"
            style={{ width: `${zoom * 100}%` }}
            onPointerDown={scrub}
            onPointerMove={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) seek(frameAt(e.clientX))
            }}
          >
            <div className="vs-ruler" role="group" aria-label={t("ruler")}>
              {Array.from({ length: rulerTicks }, (_, i) => {
                const tickSec = i * rulerStepSec
                const sub = tickSec % 1 !== 0 ? `.${Math.round((tickSec % 1) * 10)}` : ""
                return (
                  <span key={i}>
                    {clock(Math.floor(tickSec) * fps, fps)}
                    {sub}
                  </span>
                )
              })}
            </div>
            {tracks.map((kind) => (
              <div className="vs-track" data-kind={kind} key={kind} data-muted={muted.includes(kind)}>
                {clips
                  .filter((c) => c.kind === kind)
                  .map((original) => {
                    const c = draft?.id === original.id ? draft : original
                    const stripImg = c.source !== undefined && images.length ? images[c.source % images.length] : ""
                    return (
                      <Button
                        size="custom"
                        key={c.id}
                        title={c.label}
                        aria-label={c.label || t(kind)}
                        aria-pressed={active?.id === c.id}
                        style={{ left: percent(c.from), width: percent(c.duration) }}
                        onPointerDown={(e) => {
                          if (e.button !== 0) return
                          e.currentTarget.setPointerCapture(e.pointerId)
                          const edge = e.target instanceof HTMLElement ? e.target.dataset.trim : undefined
                          dragging.current = { clip: original, origin: frameAt(e.clientX), edge }
                          select(c.id)
                        }}
                        onPointerMove={moveClip}
                        onLostPointerCapture={() => {
                          dragging.current = null
                          setDraft(undefined)
                        }}
                        onPointerUp={(e) => {
                          const drag = dragging.current
                          if (!drag) return
                          const next = drag.next
                          if (next) commit(clips.map((item) => (item.id === next.id ? next : item)))
                          else seek(Math.max(c.from, Math.min(c.from + c.duration - 1, frameAt(e.clientX))))
                          dragging.current = null
                          setDraft(undefined)
                          setInspecting(true)
                        }}
                        onClick={(e) => {
                          if (e.detail) return
                          select(c.id)
                          setInspecting(true)
                          seek(c.from)
                        }}
                      >
                        {stripImg ? <span className="vs-strip" style={{ backgroundImage: `url("${stripImg}")` }} /> : null}
                        {kind === "transition" ? (
                          <span className="vs-cross" />
                        ) : (
                          <span className="vs-clip-label">{c.label}</span>
                        )}
                        <span data-trim="left" />
                        <span data-trim="right" />
                      </Button>
                    )
                  })}
              </div>
            ))}
            <i className="vs-playhead" style={{ left: percent(frame) }} />
          </div>
        </div>
      </div>

      <small className="vs-edit-note">
        <span>{t("editNote")}</span>
        {saveHint ? <span>{saveHint}</span> : null}
      </small>
    </div>
  )
}
