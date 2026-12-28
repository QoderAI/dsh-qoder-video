import { useEffect, useLayoutEffect, useRef, useState, type ComponentProps } from "react"
import {
  QoderAddLargeLine,
  QoderArrowDownSLine,
  QoderAspectRatioLine,
  QoderCloseLine,
  QoderMovieLine,
  QoderRefreshLine,
  QoderSettings3Line,
  QoderTimeLine,
} from "@ali/qoder-icon"
import {
  Button,
  ChatContextTag,
  ChatInputSelector,
  IconButton,
  Input,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Scrollbar,
  SendButton,
} from "@qoder-space/design-system"
import { createKeyboardPlugin, createPastePlugin, EditorCore } from "@qoder-space/editor-core"
import { RichEditor } from "@qoder-space/editor-core/react"
import { FALLBACK_VIDEO_MODELS, VIDEO_MODEL_LABELS } from "./fixtures"
import { MediaPrompt, useMediaReferences } from "./MediaPrompt"
import {
  ChatImageAttachmentThumbnail,
  ComposerPlaceholder,
  TemplateAttachmentCard,
  type SuggestionMotion,
} from "./shell"
import { fmtBytes, useVideoText } from "./text"
import type { Draft, ModelOption, Settings, SkillOption, StagedAsset, VideoModelOption } from "./types"

const choices = {
  aspect: ["16:9", "9:16", "1:1"],
  quality: ["480P", "720P", "1080P"],
  length: ["Auto", "10s", "12s", "15s", "30s", "45s", "60s"],
  fps: ["24fps", "30fps", "60fps"],
} as const

const MODES: readonly Settings["mode"][] = [
  "auto",
  "ai_videogen",
  "clip_edit",
  "frame_sequence",
  "motion_graphics",
]

// 本地视频没有模板封面，取一帧供 Site 附件卡使用。解码失败时保留卡片和文件信息。
function VideoAttachment({ src, ...props }: ComponentProps<typeof TemplateAttachmentCard> & { src?: string }) {
  const [poster, setPoster] = useState<string>()
  useEffect(() => {
    if (props.coverSrc || !src?.startsWith("blob:")) return
    const video = document.createElement("video")
    function dispose() {
      video.onloadeddata = video.onerror = null
      video.removeAttribute("src")
      video.load()
    }
    video.muted = true
    video.playsInline = true
    video.onloadeddata = () => {
      const { videoWidth: width, videoHeight: height } = video
      if (width && height) {
        const size = Math.min(width, height)
        const canvas = document.createElement("canvas")
        canvas.width = canvas.height = 128
        const context = canvas.getContext("2d")
        if (context) {
          context.drawImage(video, (width - size) / 2, (height - size) / 2, size, size, 0, 0, 128, 128)
          setPoster(canvas.toDataURL("image/jpeg"))
        }
      }
      dispose()
    }
    video.onerror = dispose
    video.src = `${src}#t=0.01`
    return dispose
  }, [src, props.coverSrc])
  return <TemplateAttachmentCard {...props} coverSrc={props.coverSrc ?? poster} />
}

export interface InspirationModeProps {
  intro: string
  prompt: string
  onChange: (prompt: string) => void
  onUse: () => void
}

export function VideoComposer({
  draft,
  update,
  submit,
  stop,
  editing,
  busy,
  stopping,
  sending,
  terminated,
  focusRef,
  suggestion,
  suggestionMotion,
  onSuggestionAccept,
  inspiration,
  notice = "",
  directorModels,
  defaultDirector,
  videoModels,
  skillsCatalog,
  maxSkills,
  uploadingSkill,
  onStageFiles,
  onAddManualAssetPath,
  onRemoveAsset,
  onUploadSkillFiles,
  onUploadSkillPath,
  onRefreshModels,
  onRefreshSkills,
}: {
  draft: Draft
  update: (patch: Partial<Draft>) => void
  submit?: (brief: string, interrupt?: boolean) => boolean | void
  stop?: () => void
  editing: boolean
  busy: boolean
  stopping?: boolean
  sending?: boolean
  terminated?: boolean
  focusRef?: React.MutableRefObject<(() => void) | null>
  suggestion?: string
  suggestionMotion?: Exclude<SuggestionMotion, "idle">
  onSuggestionAccept?: () => void
  inspiration?: InspirationModeProps
  notice?: string
  directorModels: ModelOption[]
  defaultDirector?: string
  videoModels: VideoModelOption[]
  skillsCatalog: SkillOption[]
  maxSkills: number
  uploadingSkill?: boolean
  onStageFiles: (files: FileList | File[]) => StagedAsset[]
  onAddManualAssetPath: (rawPath: string) => void
  onRemoveAsset: (id: string) => void
  onUploadSkillFiles: (files: FileList | File[], isFolder: boolean) => void
  onUploadSkillPath: (rawPath: string) => void
  onRefreshModels: () => void | Promise<void>
  onRefreshSkills: () => void | Promise<void>
}) {
  const t = useVideoText()
  const rootRef = useRef<HTMLDivElement>(null)
  const picker = useRef<HTMLInputElement>(null)
  const skillPicker = useRef<HTMLInputElement>(null)
  const skillFolderPicker = useRef<HTMLInputElement>(null)
  const onPicked = useRef<((id: string) => void) | undefined>(undefined)
  const referenceAnchors = useRef(new Map<string, HTMLDivElement>())

  const [dragging, setDragging] = useState(false)
  const [interrupt, setInterrupt] = useState(false)
  const [localPath, setLocalPath] = useState("")
  const [refreshingModels, setRefreshingModels] = useState(false)
  const [refreshingSkills, setRefreshingSkills] = useState(false)
  const [composing, setComposing] = useState(false)

  const initialValue = inspiration ? inspiration.prompt : draft.text
  const [core] = useState(() => new EditorCore(initialValue))
  const [hasContent, setHasContent] = useState(() => core.getSnapshot().hasContent)

  const { settings, assets, text } = draft
  const skills = settings.skills ?? []
  const hasUploading = Boolean(uploadingSkill || assets.some((a) => a.uploading))

  const getInput = () =>
    rootRef.current?.querySelector<HTMLElement>('[contenteditable="true"][role="textbox"]') ?? null

  const references = useMediaReferences({
    core,
    assets,
    getInput,
    pick: (callback) => {
      onPicked.current = callback
      picker.current?.click()
    },
  })

  // Expose imperative focus handle to VideoStudio / VideoHome
  useLayoutEffect(() => {
    if (!focusRef || inspiration) return
    focusRef.current = () => references.focus()
    return () => {
      if (focusRef.current) focusRef.current = null
    }
  }, [focusRef, inspiration, references])

  // Keep EditorCore synchronized when draft.text changes externally (e.g. sample applied or cleared on submit)
  useLayoutEffect(() => {
    const externalText = inspiration ? inspiration.prompt : draft.text
    if (core.getSnapshot().value !== externalText) {
      core.commands.setValue(externalText)
    }
    setHasContent(core.getSnapshot().hasContent)
  }, [core, draft.text, inspiration?.prompt])

  const latestSubmitRef = useRef<() => void>(() => {})
  const latestUpdateRef = useRef(update)
  useLayoutEffect(() => {
    latestUpdateRef.current = update
  })

  // Subscribe normal composer EditorCore changes back into draft.text
  useLayoutEffect(() => {
    if (inspiration) return
    let prev = core.getSnapshot().value
    let prevHasContent = core.getSnapshot().hasContent
    return core.subscribe((snap) => {
      if (snap.hasContent !== prevHasContent) {
        prevHasContent = snap.hasContent
        setHasContent(snap.hasContent)
      }
      if (snap.value === prev) return
      prev = snap.value
      latestUpdateRef.current({ text: snap.value })
    })
  }, [core, inspiration])

  // Register keyboard Enter-to-submit & paste plugin for normal composer
  useLayoutEffect(() => {
    if (inspiration) return
    const unregisterKeyboard = core.registerPlugin(
      createKeyboardPlugin({
        onSubmit: () => {
          latestSubmitRef.current()
        },
      }),
    )
    const unregisterPaste = core.registerPlugin(createPastePlugin({}))
    return () => {
      unregisterKeyboard()
      unregisterPaste()
    }
  }, [core, inspiration])

  useEffect(() => {
    if (!busy) setInterrupt(false)
  }, [busy])

  const placeholder = terminated
    ? t("sessionClosedHint")
    : busy
      ? t("steer")
      : editing
        ? t("edit")
        : t("idea")

  const setSetting = <K extends keyof Settings>(key: K, value: Settings[K], touchSkills = false) => {
    update({
      settings: { ...settings, [key]: value },
      ...(touchSkills ? { skillsTouched: true } : {}),
    })
  }

  const currentEditorText = inspiration ? inspiration.prompt : text
  const canSend =
    !terminated &&
    !sending &&
    !stopping &&
    !hasUploading &&
    (currentEditorText.trim().length > 0 || (editing && assets.some((a) => Boolean(a.path))))

  const handleSubmit = () => {
    if (!canSend || !submit) return
    const accepted = submit(core.getSnapshot().value, busy && interrupt)
    if (accepted !== false) setInterrupt(false)
  }
  latestSubmitRef.current = handleSubmit

  function handleRemoveFile(id: string) {
    references.remove(id)
    onRemoveAsset(id)
  }

  const vModelOptions = (videoModels.length ? videoModels : FALLBACK_VIDEO_MODELS).map((m) => ({
    value: m.id,
    label: VIDEO_MODEL_LABELS[m.id] || m.display_name || m.id,
    description: m.description,
    icon: <QoderMovieLine className="size-3.5" />,
  }))

  const resolveSkillTitle = (skillId: string) => {
    const hit = skillsCatalog.find((s) => s.id === skillId)
    if (!hit) return skillId.replace(/^builtin:/, "")
    return hit.display_title.split("·")[0].trim() || hit.id
  }

  const controls = (
    <>
      <Popover>
        <PopoverTrigger asChild>
          <Button
            id="specPill"
            variant={inspiration ? "secondary" : "ghost"}
            className="vs-spec"
            aria-label={t("spec")}
            size={inspiration ? "sm" : "md"}
            prefixIcon={<QoderAspectRatioLine />}
            suffixIcon={inspiration ? undefined : <QoderArrowDownSLine />}
          >
            {settings.aspect}
            {inspiration ? (
              <>
                <QoderTimeLine className="ml-2 size-3.5" />
                {settings.length}
              </>
            ) : (
              <span className="vs-spec-extra whitespace-nowrap">
                <span className="vs-spec-quality"> · {settings.quality}</span> · {settings.length}
              </span>
            )}
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" side="top" collisionPadding={12} surface="solid">
          <div className="vs-options">
            {(Object.keys(choices) as (keyof typeof choices)[]).map((key) => (
              <div key={key}>
                <span>{t(key)}</span>
                {[...new Set([...choices[key], settings[key]])].map((option) => (
                  <Button
                    key={option}
                    data-spec-key={key}
                    data-spec-val={option}
                    aria-pressed={settings[key] === option}
                    variant={settings[key] === option ? "tertiary" : "ghost"}
                    onClick={() => setSetting(key, option)}
                  >
                    {option}
                  </Button>
                ))}
              </div>
            ))}
          </div>
        </PopoverContent>
      </Popover>

      <Popover>
        <PopoverTrigger asChild>
          <IconButton
            id="optionsBtn"
            variant="ghost"
            icon={<QoderSettings3Line />}
            aria-label={t("options")}
            title={t("options")}
          />
        </PopoverTrigger>
        <PopoverContent align="start" side="top" collisionPadding={12} surface="solid">
          <div className="vs-config">
            <div>
              <div className="vs-config-head">
                <strong>{t("director")}</strong>
                <IconButton
                  size="sm"
                  variant="ghost"
                  aria-label={t("refresh")}
                  title={t("refresh")}
                  disabled={refreshingModels}
                  icon={<QoderRefreshLine />}
                  onClick={async () => {
                    setRefreshingModels(true)
                    try {
                      await onRefreshModels()
                    } finally {
                      setRefreshingModels(false)
                    }
                  }}
                />
              </div>
              {!directorModels.length && (
                <span role="status">{t(refreshingModels ? "refreshingModels" : "noDirectorsHint")}</span>
              )}
              {directorModels.map((m) => (
                <Button
                  key={m.id}
                  data-pick-model={m.id}
                  size="sm"
                  title={m.description}
                  variant={(settings.director || defaultDirector) === m.id ? "tertiary" : "ghost"}
                  aria-pressed={(settings.director || defaultDirector) === m.id}
                  onClick={() => setSetting("director", m.id)}
                >
                  {m.display_name || m.id}
                  {m.price_label ? <small style={{ marginLeft: 4, opacity: 0.7 }}>{m.price_label}</small> : null}
                </Button>
              ))}
            </div>

            <div>
              <div className="vs-config-head">
                <strong>{t("mode")}</strong>
              </div>
              {MODES.map((mode) => (
                <Button
                  key={mode}
                  size="sm"
                  variant={settings.mode === mode ? "tertiary" : "ghost"}
                  aria-pressed={settings.mode === mode}
                  onClick={() => setSetting("mode", mode)}
                >
                  {t(mode)}
                </Button>
              ))}
              <Input
                id="styleField"
                className="w-full"
                variant="filled"
                aria-label={t("style")}
                placeholder={t("style")}
                value={settings.style}
                onChange={(e) => setSetting("style", e.target.value)}
              />
            </div>

            <div>
              <div className="vs-config-head">
                <strong>Skills</strong>
                <IconButton
                  size="sm"
                  variant="ghost"
                  aria-label={t("refresh")}
                  title={t("refresh")}
                  disabled={refreshingSkills}
                  icon={<QoderRefreshLine />}
                  onClick={async () => {
                    setRefreshingSkills(true)
                    try {
                      await onRefreshSkills()
                    } finally {
                      setRefreshingSkills(false)
                    }
                  }}
                />
              </div>
              {skillsCatalog.map((sk) => {
                const active = skills.includes(sk.id)
                const label = sk.display_title.split("·")[0].trim() || sk.id
                return (
                  <Button
                    key={sk.id}
                    data-toggle-skill={sk.id}
                    size="sm"
                    title={sk.description}
                    variant={active ? "tertiary" : "ghost"}
                    aria-pressed={active}
                    disabled={skills.length >= maxSkills && !active}
                    onClick={() =>
                      setSetting(
                        "skills",
                        active ? skills.filter((s) => s !== sk.id) : [...skills, sk.id],
                        true,
                      )
                    }
                  >
                    {label}
                  </Button>
                )
              })}
              <Button size="sm" disabled={Boolean(uploadingSkill)} onClick={() => skillPicker.current?.click()}>
                {t("importSkill")}
              </Button>
              <Button size="sm" disabled={Boolean(uploadingSkill)} onClick={() => skillFolderPicker.current?.click()}>
                {t("importSkillFolder")}
              </Button>
            </div>

            {!inspiration && (
              <div style={{ width: "100%" }}>
                <div style={{ display: "flex", width: "100%", gap: 6 }}>
                  <Input
                    id="assetInput"
                    className="flex-1"
                    variant="filled"
                    placeholder={t("addLocalPath")}
                    value={localPath}
                    onChange={(e) => setLocalPath(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && localPath.trim()) {
                        e.preventDefault()
                        const p = localPath.trim()
                        setLocalPath("")
                        if (/\.(zip|md)$/i.test(p)) onUploadSkillPath(p)
                        else onAddManualAssetPath(p)
                      }
                    }}
                  />
                  <Button
                    id="assetConfirm"
                    size="sm"
                    disabled={!localPath.trim()}
                    onClick={() => {
                      const p = localPath.trim()
                      if (!p) return
                      setLocalPath("")
                      if (/\.(zip|md)$/i.test(p)) onUploadSkillPath(p)
                      else onAddManualAssetPath(p)
                    }}
                  >
                    {t("attachPath")}
                  </Button>
                </div>
              </div>
            )}
          </div>
        </PopoverContent>
      </Popover>
    </>
  )

  const activeSuggestion =
    !inspiration && !terminated && !currentEditorText && !hasContent && !composing && suggestion ? suggestion : ""
  const showPlaceholder = !inspiration && !currentEditorText && !hasContent && !composing

  return (
    <div
      ref={rootRef}
      className={inspiration ? "flex min-h-0 flex-1 flex-col" : "vs-composer-shell"}
      data-drag={!inspiration ? dragging : undefined}
      onKeyDownCapture={(event) => {
        if (event.target !== getInput()) return
        if (references.keyDown(event.nativeEvent)) {
          event.preventDefault()
          event.stopPropagation()
          return
        }
        if (
          !inspiration &&
          !composing &&
          event.key === "Enter" &&
          !event.shiftKey &&
          !event.altKey &&
          !event.nativeEvent.isComposing &&
          event.nativeEvent.keyCode !== 229
        ) {
          event.preventDefault()
          event.stopPropagation()
          handleSubmit()
          return
        }
        if (
          activeSuggestion &&
          event.key === "Tab" &&
          !event.shiftKey &&
          !event.metaKey &&
          !event.ctrlKey &&
          !event.altKey &&
          !event.nativeEvent.isComposing
        ) {
          event.preventDefault()
          event.stopPropagation()
          core.commands.setValue(activeSuggestion)
          onSuggestionAccept?.()
        }
      }}
      onDragOver={(e) => {
        if (Array.from(e.dataTransfer.types || []).includes("Files")) {
          e.preventDefault()
          if (!inspiration) setDragging(true)
        }
      }}
      onDragLeave={(e) => {
        if (!inspiration && !e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false)
      }}
      onDropCapture={(event) => {
        setDragging(false)
        if (!event.dataTransfer.files.length) return
        event.preventDefault()
        event.stopPropagation()
        onStageFiles(event.dataTransfer.files)
      }}
      onPasteCapture={(event) => {
        if (event.target !== getInput()) return
        const files: File[] = Array.from(event.clipboardData?.files ?? [])
        if (!files.length) {
          for (const item of Array.from(event.clipboardData?.items ?? [])) {
            if (item.kind === "file") {
              const f = item.getAsFile()
              if (f) files.push(f)
            }
          }
        }
        if (!files.length) return
        event.preventDefault()
        event.stopPropagation()
        const added = onStageFiles(files)
        // 剪贴板截图常常同名，引用要使用附件去重后的实际名称。
        if (added.length) references.insertImages(added)
      }}
    >
      <input
        id="skillZipPicker"
        type="file"
        ref={skillPicker}
        hidden
        accept=".zip,.md,text/markdown,application/zip"
        onChange={(e) => {
          if (e.target.files?.length) onUploadSkillFiles(e.target.files, false)
          e.target.value = ""
        }}
      />
      <input
        type="file"
        ref={skillFolderPicker}
        hidden
        multiple
        {...({ webkitdirectory: "", directory: "" } as Record<string, string>)}
        onChange={(e) => {
          if (e.target.files?.length) onUploadSkillFiles(e.target.files, true)
          e.target.value = ""
        }}
      />
      <input
        type="file"
        hidden
        multiple
        accept="image/*,video/*,audio/*,.gif,.webp,.svg,.mp4,.mov,.mkv,.webm,.mp3,.wav,.m4a"
        ref={picker}
        aria-label={t("add")}
        onChange={(event) => {
          if (event.target.files?.length) {
            const added = onStageFiles(event.target.files)
            if (added[0]) onPicked.current?.(added[0].id)
          }
          onPicked.current = undefined
          event.target.value = ""
        }}
      />

      {inspiration ? (
        <>
          <Scrollbar fitContainer overlay>
            <div className="flex min-h-full flex-col gap-5 px-6 pb-1">
              <p className="text-sm leading-5 text-text">{inspiration.intro}</p>
              <MediaPrompt
                core={core}
                references={references}
                notice={notice}
                onChange={inspiration.onChange}
                onRemove={handleRemoveFile}
              />
            </div>
          </Scrollbar>
          <div className="flex shrink-0 flex-col gap-4 px-6 pb-6 pt-4">
            <div className="flex min-w-0 items-center gap-1">
              {controls}
              <div className="ml-auto min-w-0">
                <ChatInputSelector
                  ariaLabel={t("model")}
                  value={settings.model}
                  fallbackLabel={VIDEO_MODEL_LABELS[settings.model] || "HappyWan-Prime"}
                  icon={<QoderMovieLine className="size-3.5" />}
                  options={vModelOptions}
                  align="end"
                  onSelect={(val) => setSetting("model", val)}
                />
              </div>
            </div>
            <Button
              variant="secondary"
              size="lg"
              className="w-full"
              disabled={!inspiration.prompt.trim() || hasUploading}
              onClick={inspiration.onUse}
            >
              {t("quickStart")}
            </Button>
          </div>
        </>
      ) : (
        <>
          {(assets.length > 0 || skills.length > 0 || Boolean(notice)) && (
            <div id="mountedStrip" className="flex shrink-0 flex-wrap items-center gap-2 px-3 pt-3">
              {notice && <small role="alert">{notice}</small>}
              {skills.map((skillId) => (
                <Button
                  key={skillId}
                  variant="tertiary"
                  suffixIcon={<QoderCloseLine />}
                  onClick={() => setSetting("skills", skills.filter((v) => v !== skillId), true)}
                >
                  {resolveSkillTitle(skillId)}
                </Button>
              ))}
              {assets.map((asset) => {
                const isImage = asset.kind === "image"
                const isVideo = asset.kind === "video"
                const onRemove = () => handleRemoveFile(asset.id)
                if (!isImage && !isVideo && !asset.coverSrc) {
                  return (
                    <Button
                      key={asset.id}
                      data-rm-asset={asset.id}
                      variant="tertiary"
                      title={asset.path || asset.name}
                      aria-label={`${t("remove")} ${asset.name}`}
                      suffixIcon={<QoderCloseLine />}
                      onClick={onRemove}
                    >
                      <span className="vs-filename">{asset.name}</span>
                      {asset.uploading ? (
                        <small>…</small>
                      ) : asset.size ? (
                        <small>{fmtBytes(asset.size)}</small>
                      ) : null}
                    </Button>
                  )
                }
                const open = () => {
                  const anchor = referenceAnchors.current.get(asset.id)
                  if (anchor) references.preview(asset, anchor)
                }
                return (
                  <div
                    key={asset.id}
                    className="max-w-full shrink-0"
                    ref={(node) => {
                      if (node) referenceAnchors.current.set(asset.id, node)
                      else referenceAnchors.current.delete(asset.id)
                    }}
                  >
                    {isImage ? (
                      <ChatImageAttachmentThumbnail
                        name={asset.name}
                        src={asset.previewUrl || asset.thumbUrl}
                        tooltipContent={asset.path && !asset.path.startsWith("sample:") ? asset.path : asset.name}
                        uploading={asset.uploading}
                        removeLabel={`${t("remove")} ${asset.name}`}
                        previewLabel={asset.name}
                        onOpen={open}
                        onRemove={onRemove}
                      />
                    ) : (
                      <VideoAttachment
                        title={asset.name}
                        coverSrc={asset.coverSrc}
                        src={asset.previewUrl || asset.thumbUrl}
                        subtitle={
                          asset.mimeType?.split("/")[1]?.toUpperCase() ||
                          asset.name.split(".").pop()?.toUpperCase() ||
                          "MP4"
                        }
                        disabled={asset.uploading}
                        removeLabel={`${t("remove")} ${asset.name}`}
                        onClick={open}
                        onRemove={onRemove}
                      />
                    )}
                  </div>
                )
              })}
            </div>
          )}

          {references.menus(
            <div
              className="vs-rich-input-wrap"
              onCompositionStart={() => setComposing(true)}
              onCompositionEnd={() => setComposing(false)}
              onClick={(e) => {
                if (e.target === e.currentTarget) references.focus()
              }}
            >
              <RichEditor
                ref={references.editor}
                core={core}
                ariaLabel={placeholder}
                disabled={Boolean(terminated)}
                inlineTokens={references.tokens}
                className="loop-rich-editor vs-composer-rich px-3 py-3 text-[13px] leading-5"
              />
              {showPlaceholder && (
                <ComposerPlaceholder
                  suggestion={activeSuggestion || undefined}
                  suggestionMotion={activeSuggestion ? suggestionMotion ?? "idle" : undefined}
                  className="px-3 py-3 text-[13px] leading-5"
                >
                  {placeholder}
                </ComposerPlaceholder>
              )}
            </div>,
          )}

          <div className={busy ? "vs-composer-toolbar vs-render-toolbar" : "vs-composer-toolbar"}>
            <div className="vs-composer-left">
              <IconButton
                variant="ghost"
                aria-label={t("add")}
                title={t("add")}
                icon={<QoderAddLargeLine />}
                disabled={Boolean(terminated)}
                onClick={() => references.pick()}
              />
              {controls}
              {Boolean(suggestion) && Boolean(settings.style) && (
                <ChatContextTag
                  label={
                    <>
                      <span className="vs-style-prefix">{t("referenceStyle")} · </span>
                      {settings.style}
                    </>
                  }
                  title={`${t("referenceStyle")} · ${settings.style}`}
                  removeLabel={t("removeStyle")}
                  onRemove={() => setSetting("style", "")}
                />
              )}
            </div>

            <div className="vs-composer-right">
              <ChatInputSelector
                id="videoModelPill"
                ariaLabel={t("model")}
                value={settings.model}
                fallbackLabel={VIDEO_MODEL_LABELS[settings.model] || "HappyWan-Prime"}
                icon={<QoderMovieLine className="size-3.5" />}
                options={vModelOptions}
                align="end"
                onSelect={(val) => setSetting("model", val)}
                onRestoreFocus={() => references.focus()}
              />

              {busy && (
                <Button
                  variant={interrupt ? "tertiary" : "ghost"}
                  aria-pressed={interrupt}
                  disabled={Boolean(stopping)}
                  className="vs-interrupt shrink-0 whitespace-nowrap"
                  aria-label={t("interrupt")}
                  title={t("interrupt")}
                  onClick={() => setInterrupt(!interrupt)}
                >
                  <span className="vs-interrupt-label">{t("interrupt")}</span>
                  <span className="vs-interrupt-icon" aria-hidden>
                    <QoderRefreshLine size={16} />
                  </span>
                </Button>
              )}

              {busy && !canSend && stop ? (
                <SendButton
                  status={stopping ? "loading" : "generating"}
                  aria-label={stopping ? t("stopping") : t("stop")}
                  title={stopping ? t("stopping") : t("stop")}
                  disabled={Boolean(stopping)}
                  className="size-7 p-1.5"
                  onClick={stop}
                />
              ) : (
              <SendButton
                id="sendBtn"
                status={sending ? "loading" : "normal"}
                aria-label={busy ? t("steer") : t("generate")}
                disabled={!canSend}
                className="size-7 p-1.5"
                onClick={handleSubmit}
              />
              )}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
