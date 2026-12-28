import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { createKeyboardPlugin, createPastePlugin, type EditorCore } from "@qoder-space/editor-core"
import { RichEditor, type RichEditorHandle, type RichEditorInlineToken } from "@qoder-space/editor-core/react"
import { QoderAddLargeLine, QoderCloseLine, QoderFileTextLine, QoderMusicLine, QoderPlayFill } from "@ali/qoder-icon"
import {
  Button,
  ChatContextTag,
  ChatInputSuggestionMenu,
  Field,
  FieldError,
  FieldTitle,
  IconButton,
  Popover,
  PopoverAnchor,
  PopoverContent,
  Separator,
} from "@qoder-space/design-system"
import {
  mediaQuery,
  mediaReferences,
  selectionRange,
  type MediaRange,
  type Query,
} from "./mediaPromptEditor"
import { composerInlineTagPresentation } from "./shell"
import { useVideoText } from "./text"
import type { StagedAsset } from "./types"

type Menu =
  | { kind: "choose"; query: Query }
  | { kind: "preview"; asset: StagedAsset; anchor: HTMLElement; range?: MediaRange }

export function AssetThumbnail({ asset, playSize = 14 }: { asset: StagedAsset; playSize?: number }) {
  const src = asset.previewUrl || asset.thumbUrl || ""
  if (asset.kind === "audio") return <QoderMusicLine size={20} />
  if (asset.kind === "image" && src) return <img className="size-full object-cover" src={src} alt="" />
  if (asset.kind === "video" && (src || asset.coverSrc)) {
    return (
      <>
        {src ? (
          <video
            className="size-full object-cover"
            preload="metadata"
            muted
            playsInline
            poster={asset.coverSrc}
            src={`${src}#t=0.01`}
          />
        ) : (
          <img className="size-full object-cover" src={asset.coverSrc} alt="" />
        )}
        <span className="absolute inset-0 flex items-center justify-center bg-black/20 text-white">
          <QoderPlayFill size={playSize} />
        </span>
      </>
    )
  }
  if (asset.kind === "video") return <QoderPlayFill size={playSize} />
  return <QoderFileTextLine size={15} />
}

function AssetPreview({ asset }: { asset: StagedAsset }) {
  const t = useVideoText()
  const [failed, setFailed] = useState(false)
  const src = asset.previewUrl || asset.thumbUrl || ""
  if ((!src || failed) && asset.coverSrc) {
    return <img src={asset.coverSrc} alt={asset.name} className="w-full max-h-48 rounded-lg object-contain" />
  }
  if (!src || failed) return <FieldError>{t("referenceError")}</FieldError>
  const props = {
    src,
    onError: () => setFailed(true),
    className: "w-full max-h-48 rounded-lg object-contain",
  }
  if (asset.kind === "image") return <img {...props} alt={asset.name} />
  if (asset.kind === "video") {
    return <video {...props} poster={asset.coverSrc} playsInline controls controlsList="nofullscreen" />
  }
  return <audio {...props} controls />
}

export function useMediaReferences({
  core,
  assets,
  pick,
  getInput,
}: {
  core: EditorCore | null
  assets: StagedAsset[]
  pick: (onPicked?: (id: string) => void) => void
  getInput: () => HTMLElement | null
}) {
  const t = useVideoText()
  const editor = useRef<RichEditorHandle>(null)
  const pending = useRef<{ id: string; range: MediaRange } | null>(null)
  const [menu, setMenu] = useState<Menu | null>(null)
  const [index, setIndex] = useState(0)
  const [text, setText] = useState(() => core?.getSnapshot().value ?? "")

  function focus() {
    if (editor.current) editor.current.focus()
    else getInput()?.focus()
  }

  const refs = useMemo(() => mediaReferences(text, assets), [text, assets])
  const query = menu?.kind === "choose" ? menu.query : undefined
  const matches = query ? assets.filter((item) => item.name.toLowerCase().includes(query.term.toLowerCase())) : []

  function replace(range: MediaRange, ...names: string[]) {
    if (!core) return
    core.commands.replaceRange(range.start, range.end, names.map((name) => `@${name}`).join(" "))
    setMenu(null)
    focus()
  }

  function insertImages(items: readonly StagedAsset[]) {
    const names = items.filter((item) => item.kind === "image").map((item) => item.name)
    if (!core || !names.length) return
    const { selection } = core.getSnapshot()
    replace(query ?? selectionRange(selection), ...names)
  }

  function choose(item?: StagedAsset) {
    if (!query || !core) return
    if (item) {
      replace(query, item.name)
      return
    }
    setMenu(null)
    const before = core.getSnapshot().value
    pick((id) => {
      if (before === core.getSnapshot().value) pending.current = { id, range: query }
    })
  }

  function keyDown(event: KeyboardEvent): boolean {
    if (
      !query ||
      event.isComposing ||
      event.keyCode === 229 ||
      event.metaKey ||
      event.ctrlKey ||
      event.altKey ||
      event.shiftKey
    ) {
      return false
    }
    if (event.key === "Escape") {
      setMenu(null)
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      const count = matches.length + 1
      setIndex((index + (event.key === "ArrowDown" ? 1 : -1) + count) % count)
    } else if (event.key === "Enter" || event.key === "Tab") {
      if (query.term && !matches.length) {
        setMenu(null)
        return false
      }
      choose(matches[index])
    } else {
      return false
    }
    return true
  }

  useLayoutEffect(() => {
    const next = pending.current
    if (!next) return
    const hit = assets.find((a) => a.id === next.id)
    if (!hit) return
    pending.current = null
    replace(next.range, hit.name)
  }, [assets])

  useLayoutEffect(() => {
    if (!core) return
    let previous = core.getSnapshot()
    setText(previous.value)
    let ranges = mediaReferences(previous.value, assets)
    return core.subscribe((snapshot) => {
      const changed = previous.value !== snapshot.value
      if (
        !changed &&
        previous.selection.anchor === snapshot.selection.anchor &&
        previous.selection.focus === snapshot.selection.focus
      ) {
        return
      }
      previous = snapshot
      if (changed) {
        setText(snapshot.value)
        ranges = mediaReferences(snapshot.value, assets)
      }
      const next = mediaQuery(snapshot.value, snapshot.selection, ranges)
      setIndex(0)
      setMenu(next && getInput() === document.activeElement ? { kind: "choose", query: next } : null)
    })
  }, [core, assets])

  function preview(asset: StagedAsset, anchor: HTMLElement, range?: MediaRange) {
    setMenu({ kind: "preview", asset, anchor, range })
  }

  const tokens = useMemo<RichEditorInlineToken[]>(
    () =>
      refs.map(({ asset, start, end }) => ({
        id: `${asset.id}:${start}`,
        start,
        end,
        label: asset.name,
        sourceText: `@${asset.name}`,
        clipboardText: `@${asset.name}`,
        ...composerInlineTagPresentation(
          <ChatContextTag
            label={asset.name}
            title={asset.name}
            icon={
              <span className="relative flex size-full">
                <AssetThumbnail asset={asset} playSize={12} />
              </span>
            }
          />,
          {
            "aria-label": `@${asset.name}`,
            onMouseDown: (event) => event.preventDefault(),
            onClick: (event) => preview(asset, event.currentTarget, { start, end }),
            onKeyDown: (event) => {
              if (event.key === "Enter" || event.key === " ") event.stopPropagation()
            },
          },
        ),
      })),
    [refs],
  )

  function openPicker(range: MediaRange) {
    focus()
    setIndex(0)
    setMenu({ kind: "choose", query: { ...range, term: "" } })
  }

  function remove(id: string) {
    setMenu(null)
    if (!core) return
    const targets = refs.filter((ref) => ref.asset.id === id)
    if (!targets.length) return
    let value = core.getSnapshot().value
    for (const { start, end } of [...targets].reverse()) {
      value = value.slice(0, start) + value.slice(end)
    }
    core.commands.setValue(value)
  }

  function menus(anchor?: ReactNode) {
    return (
      <>
        <ChatInputSuggestionMenu
          open={Boolean(query)}
          anchor={anchor}
          getInputElement={getInput}
          labels={{
            ariaLabel: t("references"),
            loading: t("references"),
            empty: t("noMediaMatch"),
            hint: query?.term && !matches.length ? t("noMediaMatch") : t("mediaKinds"),
          }}
          items={[
            ...matches.map((item) => ({
              id: item.id,
              label: item.name,
              icon: (
                <span className="relative flex size-full items-center justify-center">
                  <AssetThumbnail asset={item} />
                </span>
              ),
              renderDetail:
                item.previewUrl || item.thumbUrl || item.coverSrc ? () => <AssetPreview asset={item} /> : undefined,
            })),
            { id: "add", label: t("add"), icon: <QoderAddLargeLine /> },
          ]}
          activeIndex={index}
          onActiveIndexChange={setIndex}
          onSelect={(_, i) => choose(matches[i])}
          onOpenChange={(open) => {
            if (!open) setMenu(null)
          }}
        />
        {menu?.kind === "preview" && (
          <Popover
            open
            onOpenChange={(open) => {
              if (!open) setMenu(null)
            }}
          >
            <PopoverAnchor virtualRef={{ current: menu.anchor }} />
            <PopoverContent
              align="start"
              surface="solid"
              forceDark={false}
              collisionPadding={12}
              onCloseAutoFocus={(event) => event.preventDefault()}
              onEscapeKeyDown={(event) => {
                event.preventDefault()
                setMenu(null)
                focus()
              }}
            >
              <div className="flex w-72 max-w-[80vw] flex-col gap-2 p-2">
                <AssetPreview key={menu.asset.id} asset={menu.asset} />
                <div className="truncate text-xs text-text-secondary" title={menu.asset.name}>
                  {menu.asset.name}
                </div>
                <div className="flex justify-end gap-1">
                  {menu.range ? (
                    <>
                      <Button variant="ghost" onClick={() => menu.range && replace(menu.range)}>
                        {t("deleteMedia")}
                      </Button>
                      <Button onClick={() => menu.range && openPicker(menu.range)}>{t("replaceMedia")}</Button>
                    </>
                  ) : (
                    <Button
                      onClick={() => {
                        if (core) replace(selectionRange(core.getSnapshot().selection), menu.asset.name)
                      }}
                    >
                      {t("insertMedia")}
                    </Button>
                  )}
                </div>
              </div>
            </PopoverContent>
          </Popover>
        )}
      </>
    )
  }

  return { editor, items: assets, menus, preview, keyDown, tokens, remove, text, pick, focus, insertImages }
}

export function MediaPrompt({
  core,
  references,
  notice,
  onChange,
  onRemove,
}: {
  core: EditorCore
  references: ReturnType<typeof useMediaReferences>
  notice: string
  onChange: (text: string) => void
  onRemove: (id: string) => void
}) {
  const t = useVideoText()
  const { items, preview, tokens, text, pick } = references
  const current = useRef(onChange)
  useLayoutEffect(() => {
    current.current = onChange
  })
  useLayoutEffect(() => {
    current.current(text)
  }, [text])
  useLayoutEffect(() => {
    const keyboard = core.registerPlugin(
      createKeyboardPlugin({ onSubmit: () => core.commands.insertText("\n") }),
    )
    const paste = core.registerPlugin(createPastePlugin({}))
    return () => {
      keyboard()
      paste()
    }
  }, [core])

  return (
    <>
      <Field>
        <FieldTitle>{t("references")}</FieldTitle>
        <div className="flex flex-wrap items-center gap-2">
          {items.map((item) => (
            <div key={item.id} className="relative flex">
              <Button
                size="custom"
                variant="tertiary"
                className="relative size-14 justify-center overflow-hidden"
                title={item.name}
                aria-label={item.name}
                onClick={(event) => preview(item, event.currentTarget)}
              >
                <AssetThumbnail asset={item} />
              </Button>
              <div className="absolute -right-1 -top-1">
                <IconButton
                  size="custom"
                  className="size-5"
                  icon={<QoderCloseLine size={12} />}
                  aria-label={`${t("remove")} ${item.name}`}
                  onClick={() => onRemove(item.id)}
                />
              </div>
            </div>
          ))}
          <IconButton
            variant="secondary"
            size="custom"
            className="size-14"
            icon={<QoderAddLargeLine size={18} />}
            aria-label={t("add")}
            title={t("add")}
            onClick={() => pick()}
          />
        </div>
        {notice && <FieldError>{notice}</FieldError>}
      </Field>
      <Separator />
      <Field className="flex-1 grid-rows-[auto_1fr]">
        <FieldTitle>{t("prompt")}</FieldTitle>
        {references.menus(
          <div className="min-w-0 text-sm text-text">
            <RichEditor
              ref={references.editor}
              core={core}
              ariaLabel={t("prompt")}
              placeholder={t("idea")}
              inlineTokens={tokens}
              className="loop-rich-editor vs-prompt"
            />
          </div>,
        )}
      </Field>
    </>
  )
}
