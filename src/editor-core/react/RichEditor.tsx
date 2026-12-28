import {
  Fragment,
  forwardRef,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ClipboardEvent,
  type CompositionEvent,
  type FocusEvent,
  type FormEvent,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from "react"
import { createPortal } from "react-dom"
import type {
  EditorCoreLike,
  EditorDocument,
  EditorInlineControlNode,
  EditorKeyboardEvent,
  EditorSelection,
} from "../editorTypes.js"
import { getEditorDocumentNodeRanges } from "../editorDocument.js"
import { findHttpLinks, type PlainTextLink } from "../plainTextLinks.js"
import { normalizeDomInputSelection, readEditorText } from "./richEditorDomInput.js"
import { measureRichEditorDomOperation } from "./richEditorPerformance.js"
import { RichEditorSelectionController } from "./richEditorSelectionController.js"
import {
  moveSelectionAcrossAdjacentAtomicRange,
  normalizeSelectionAcrossAtomicRanges,
  resolveAdjacentAtomicWordDeletion,
  type EditorAtomicRange,
} from "./richEditorAtomicSelection.js"

export interface RichEditorHandle {
  focus(): void
  getElement(): HTMLDivElement | null
  isComposing(): boolean
}

export interface RichEditorContextMenuRequest {
  readonly sourceDocument: EditorDocument
  readonly clipboardText?: string
  readonly x: number
  readonly y: number
  readonly selection: EditorSelection
}

export interface RichEditorInlineToken {
  readonly id: string
  readonly start: number
  readonly end: number
  readonly label: string
  /** 可见标签与底层文档不同时，提供可恢复的 canonical 文本；省略时沿用 label。 */
  readonly sourceText?: string
  readonly ariaLabel?: string
  readonly title?: string
  readonly className?: string
  /** 需要交互时由 Consumer Shell 提供渲染内容；token 在编辑器中仍保持原子文本区间。 */
  readonly render?: ReactNode
  /** 自定义渲染不包含底层文本时，保留一个不可见文本节点以维持 DOM 与编辑文档的偏移一致。 */
  readonly preserveLabel?: boolean
  /** 由结构化文档节点生成时记录稳定节点身份，IME 提交必须保留其结构。 */
  readonly documentNodeId?: string
  /** 选区包含该原子节点时写入 text/plain 的交换投影；省略时沿用浏览器的可见文本复制。 */
  readonly clipboardText?: string
}

export interface RichEditorInlineControl {
  readonly nodeId: string
  readonly label?: string
  readonly ariaLabel?: string
  readonly title?: string
  readonly className?: string
  readonly render?: ReactNode
  readonly preserveLabel?: boolean
  /** Consumer 自定义的纯文本剪贴板投影；只影响复制，不改变草稿正文或粘贴语义。 */
  readonly clipboardText?: string
}

export interface RichEditorInlineMark {
  readonly id: string
  readonly start: number
  readonly end: number
  readonly className: string
}

export interface RichEditorInlineLink {
  readonly id: string
  readonly start: number
  readonly end: number
  readonly href: string
}

export interface RichEditorLinkFaviconResolver {
  getGoogleFaviconUrl(url: string): Promise<{ readonly iconUrl: string | null }>
  getFaviconUrl(url: string): Promise<{ readonly iconUrl: string | null }>
}

export interface RichEditorProps {
  readonly core: EditorCoreLike
  readonly ariaLabel: string
  readonly placeholder?: string
  readonly previewText?: string
  /** 在 macOS 上将 Ctrl+A 交给宿主的原生文本编辑行为。 */
  readonly nativeMacControlA?: boolean
  readonly disabled?: boolean
  /** 保留选区和复制，暂停正文及编辑器命令写入。 */
  readonly readOnly?: boolean
  readonly className?: string
  readonly linkClassName?: string
  /** 由 Consumer Shell 提供的行内原子 token；底层文档仍保留对应区间的纯文本。 */
  readonly inlineTokens?: readonly RichEditorInlineToken[]
  /** 按节点 ID 提供结构化行内控件的可视投影；节点身份与文本仍由 EditorCore 持有。 */
  readonly inlineControls?: readonly RichEditorInlineControl[]
  readonly inlineMarks?: readonly RichEditorInlineMark[]
  readonly inlineLinks?: readonly RichEditorInlineLink[]
  readonly linkFaviconResolver?: RichEditorLinkFaviconResolver
  readonly linkFaviconFallbackIcon?: ReactNode
  readonly linkFaviconClassName?: string
  readonly linkFaviconImageClassName?: string
  readonly onOpenLink?: (href: string, element?: HTMLAnchorElement) => void | Promise<void>
  readonly onFocus?: (event: FocusEvent<HTMLDivElement>) => void
  readonly onBlur?: (event: FocusEvent<HTMLDivElement>) => void
  readonly onContextMenuRequest?: (request: RichEditorContextMenuRequest) => void
}

const emptyInlineTokens: readonly RichEditorInlineToken[] = []
const emptyInlineControls: readonly RichEditorInlineControl[] = []
const emptyInlineMarks: readonly RichEditorInlineMark[] = []
const emptyInlineLinks: readonly RichEditorInlineLink[] = []

/**
 * 把 EditorCore 的结构化文档投影为可编辑 DOM，并协调原子 Token、选择、输入法与剪贴板边界。
 * Why: 浏览器 DOM 负责 Shift+点击、双击、三击和拖选的原生手感；EditorCore 作为事实源保护结构化节点与 canonical 身份。
 * Side Effects: 订阅 EditorCore、监听 document selectionchange、同步 contenteditable DOM，并按 Consumer 配置处理链接和剪贴板事件。
 * Errors: Consumer 的异步链接打开与粘贴插件沿各自契约处理；渲染同步本身不抛出业务错误。
 */
export const RichEditor = forwardRef<RichEditorHandle, RichEditorProps>(function RichEditor(
  {
    core,
    ariaLabel,
    placeholder,
    previewText,
    nativeMacControlA = false,
    disabled = false,
    readOnly = false,
    className,
    linkClassName,
    inlineTokens = emptyInlineTokens,
    inlineControls = emptyInlineControls,
    inlineMarks = emptyInlineMarks,
    inlineLinks = emptyInlineLinks,
    linkFaviconResolver,
    linkFaviconFallbackIcon,
    linkFaviconClassName,
    linkFaviconImageClassName,
    onOpenLink,
    onFocus,
    onBlur,
    onContextMenuRequest,
  },
  forwardedRef,
) {
  const editorRef = useRef<HTMLDivElement>(null)
  const selectionController = useMemo(() => new RichEditorSelectionController(core), [core])
  const [isComposing, setIsComposing] = useState(false)
  const [domMutationVersion, setDomMutationVersion] = useState(0)
  const beforeInputRef = useRef(core.captureDocument())
  const nativeTextProjectionRef = useRef<{ readonly value: string; readonly renderKey: string } | null>(null)
  const [inlineTokenHosts, setInlineTokenHosts] = useState<ReadonlyMap<string, HTMLElement>>(new Map())
  const [linkFaviconHosts, setLinkFaviconHosts] = useState<ReadonlyMap<string, HTMLElement>>(new Map())
  const snapshot = useSyncExternalStore(
    (listener) => core.subscribe(() => listener()),
    () => core.getSnapshot(),
    () => core.getSnapshot(),
  )
  const linkDetectionEnabled = Boolean(onOpenLink)
  const links = useMemo(
    () => resolveLinks(snapshot.value, linkDetectionEnabled ? findHttpLinks(snapshot.value) : [], inlineLinks),
    [inlineLinks, linkDetectionEnabled, snapshot.value],
  )
  const resolvedInlineTokens = useMemo(
    () => [...createDocumentInlineTokens(snapshot.document, inlineControls), ...inlineTokens],
    [inlineControls, inlineTokens, snapshot.document],
  )
  const normalizedTokens = useMemo(
    () => normalizedInlineTokens(snapshot.value, resolvedInlineTokens),
    [resolvedInlineTokens, snapshot.value],
  )
  const resolvedAtomicRanges = useMemo(() => atomicRanges(normalizedTokens), [normalizedTokens])
  const renderKey = useMemo(
    () =>
      JSON.stringify({
        links: links.map(({ start, end, href }) => [start, end, href]),
        tokens: normalizedTokens.map(
          ({
            id,
            start,
            end,
            label,
            sourceText,
            ariaLabel,
            title,
            className,
            preserveLabel,
            documentNodeId,
            render,
          }) => [
            id,
            start,
            end,
            label,
            sourceText,
            ariaLabel,
            title,
            className,
            preserveLabel,
            documentNodeId,
            render !== undefined,
          ],
        ),
        marks: inlineMarks.map(({ id, start, end, className }) => [id, start, end, className]),
        linkClassName,
        linkFaviconEnabled: Boolean(linkFaviconResolver),
      }),
    [inlineMarks, linkClassName, linkFaviconResolver, links, normalizedTokens],
  )
  const domProjection = useMemo(
    () => ({
      value: snapshot.value,
      renderKey,
      links,
      linkClassName,
      linkFaviconEnabled: Boolean(linkFaviconResolver),
      normalizedTokens,
      inlineMarks,
    }),
    // renderKey 已覆盖所有影响 DOM 的标量字段；相同语义的新数组不能重新触发整棵投影校验。
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [renderKey, snapshot.value],
  )
  const snapshotSelection = useMemo(
    () => ({ anchor: snapshot.selection.anchor, focus: snapshot.selection.focus }),
    [snapshot.selection.anchor, snapshot.selection.focus],
  )

  useImperativeHandle(
    forwardedRef,
    () => ({
      focus: () => {
        selectionController.focusAndSynchronize(core.getSnapshot().selection)
      },
      getElement: () => editorRef.current,
      isComposing: () => selectionController.isComposing,
    }),
    [core, selectionController],
  )

  useLayoutEffect(() => {
    const editor = editorRef.current
    if (!editor) return
    selectionController.connect(editor)
    return () => selectionController.disconnect()
  }, [selectionController])

  useLayoutEffect(() => {
    selectionController.setAtomicRanges(resolvedAtomicRanges)
  }, [resolvedAtomicRanges, selectionController])

  useLayoutEffect(() => {
    const editor = editorRef.current
    if (!editor || selectionController.isComposing) return
    const {
      value,
      renderKey: projectionRenderKey,
      links: projectionLinks,
      linkClassName: projectionLinkClassName,
      linkFaviconEnabled,
      normalizedTokens: projectionTokens,
      inlineMarks: projectionMarks,
    } = domProjection
    const nativeTextProjection = nativeTextProjectionRef.current
    nativeTextProjectionRef.current = null
    if (
      nativeTextProjection?.value === value &&
      nativeTextProjection.renderKey === projectionRenderKey &&
      editor.dataset.editorRenderKey === projectionRenderKey &&
      projectionLinks.length === 0 &&
      projectionTokens.length === 0 &&
      projectionMarks.length === 0
    ) {
      // 普通字符由浏览器直接写入 DOM；既无富文本投影变化也无换行锚点时，避免在布局阶段再次扫描全文。
      selectionController.ensurePositionIndex()
      return
    }
    let projectionRebuilt = false
    measureRichEditorDomOperation(
      "dom-projection",
      () => {
        if (
          readEditorText(editor) !== value ||
          editor.dataset.editorRenderKey !== projectionRenderKey ||
          !hasMatchingLinks(editor, projectionLinks, projectionLinkClassName) ||
          !hasMatchingLinkFaviconHosts(editor, projectionLinks, linkFaviconEnabled) ||
          !hasMatchingLinkStartCarets(editor, projectionLinks, linkFaviconEnabled) ||
          !hasMatchingInlineTokens(editor, projectionTokens) ||
          !hasMatchingEmptyCaret(editor, value) ||
          !hasMatchingBetweenTokenCarets(editor, projectionTokens) ||
          !hasMatchingTrailingTokenCaret(editor, value, projectionTokens) ||
          !hasMatchingTrailingLineBreak(editor, value)
        ) {
          renderEditorText(
            editor,
            value,
            projectionLinks,
            projectionLinkClassName,
            linkFaviconEnabled,
            projectionTokens,
            projectionMarks,
          )
          projectionRebuilt = true
          selectionController.rebuildPositionIndex()
          editor.dataset.editorRenderKey = projectionRenderKey
          const nextHosts = collectInlineTokenHosts(editor)
          setInlineTokenHosts((current) => (areInlineTokenHostsEqual(current, nextHosts) ? current : nextHosts))
          const nextLinkFaviconHosts = collectLinkFaviconHosts(editor)
          setLinkFaviconHosts((current) =>
            areInlineTokenHostsEqual(current, nextLinkFaviconHosts) ? current : nextLinkFaviconHosts,
          )
        }
      },
      () => ({ domNodeCount: editor.querySelectorAll("*").length, projectionRebuilt }),
    )
    selectionController.ensurePositionIndex()
  }, [domMutationVersion, domProjection, isComposing, selectionController])

  useLayoutEffect(() => {
    const editor = editorRef.current
    if (!editor || selectionController.isComposing) return
    if (document.activeElement === editor) {
      selectionController.synchronize(snapshotSelection, "layout-effect")
    }
  }, [core, domProjection, isComposing, selectionController, snapshotSelection])

  const syncSelection = () => {
    selectionController.acceptCurrentBrowserSelection()
  }

  const handleKeyDown = async (event: KeyboardEvent<HTMLDivElement>) => {
    const linkTarget =
      event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[data-editor-link]") : null
    if (linkTarget && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault()
      const href = linkTarget.dataset.editorLinkHref
      if (href) void onOpenLink?.(href, linkTarget)
      return
    }
    const normalized = normalizeKeyboardEvent(event, selectionController.isComposing)
    if (!normalized.isComposing) syncSelection()
    if (!nativeMacControlA && isMoveCaretToDocumentStartShortcut(normalized)) {
      event.preventDefault()
      const selection = { anchor: 0, focus: 0 }
      core.commands.setSelection(selection)
      selectionController.synchronize(selection, "command-document-start")
      return
    }
    if (isSelectAllShortcut(normalized)) {
      event.preventDefault()
      core.commands.selectAll()
      selectionController.synchronize(core.getSnapshot().selection, "command-select-all")
      return
    }
    if (collapseSelectionFromArrow(core, normalized, selectionController)) {
      event.preventDefault()
      return
    }
    if (moveCaretAcrossInlineToken(core, normalized, resolvedInlineTokens, selectionController)) {
      event.preventDefault()
      return
    }
    if (readOnly) {
      if (isCoreKeyboardShortcut(normalized)) event.preventDefault()
      return
    }
    if (deleteFromEditor(core, normalized, resolvedInlineTokens)) {
      event.preventDefault()
      return
    }
    if (isCoreKeyboardShortcut(normalized)) event.preventDefault()
    const handled = await core.dispatch({ type: "keyDown", event: normalized })
    if (handled) event.preventDefault()
  }

  const handlePaste = async (event: ClipboardEvent<HTMLDivElement>) => {
    event.preventDefault()
    if (readOnly) return
    syncSelection()
    await core.dispatch({
      type: "paste",
      payload: {
        text: event.clipboardData.getData("text/plain"),
        html: event.clipboardData.getData("text/html") || undefined,
        files: Array.from(event.clipboardData.files),
      },
    })
  }

  /**
   * 只在选区包含 Consumer 显式声明的剪贴板投影时接管浏览器复制。
   * Why: 结构化能力节点需要复制为可读 URI，而普通正文和既有 Token 必须继续保持原生可见文本语义。
   * Side Effects: 阻止本次原生 copy，并仅写入剪贴板 `text/plain`；不修改 Editor 文档或选择。
   * Errors: 无；无法解析选区或没有自定义投影时退回浏览器默认复制。
   */
  const handleCopy = (event: ClipboardEvent<HTMLDivElement>) => {
    const selection = selectionController.readSelection() ?? core.getSnapshot().selection
    const text = serializeRichEditorSelectionForClipboard(snapshot.value, selection, resolvedInlineTokens)
    if (text === undefined) return
    event.preventDefault()
    event.clipboardData.setData("text/plain", text)
  }

  const menuRequest = useRef({ onContextMenuRequest, resolvedInlineTokens, document: snapshot.document })
  useLayoutEffect(() => {
    menuRequest.current = { onContextMenuRequest, resolvedInlineTokens, document: snapshot.document }
  }, [onContextMenuRequest, resolvedInlineTokens, snapshot.document])
  const contextMenuEnabled = Boolean(onContextMenuRequest)
  useLayoutEffect(() => {
    const editor = editorRef.current
    if (!editor || !contextMenuEnabled) return
    let pointerSelection: { document: EditorDocument; selection: EditorSelection } | undefined
    const clearSelection = () => { pointerSelection = undefined }
    const rememberSelection = (event: PointerEvent) => {
      clearSelection()
      const contextClick = event.button === 2 || (event.button === 0 && event.ctrlKey && /Mac|iPhone|iPad/.test(navigator.platform))
      if (!contextClick) return
      const selected = selectionController.readSelection()
      if (selected && selected.anchor !== selected.focus) {
        pointerSelection = { document: menuRequest.current.document, selection: selected }
        event.preventDefault()
      }
    }
    const showMenu = (event: globalThis.MouseEvent) => {
      event.preventDefault()
      const current = core.getSnapshot()
      const remembered = event.button === 2 || event.ctrlKey ? pointerSelection : undefined
      clearSelection()
      const menu = menuRequest.current
      if (current.document !== menu.document || (remembered && remembered.document !== current.document)) return
      const selection = remembered?.selection ?? selectionController.readSelection() ?? current.selection
      core.commands.setSelection(selection)
      menu.onContextMenuRequest?.({
        x: event.clientX, y: event.clientY, selection, sourceDocument: current.document,
        clipboardText: serializeRichEditorSelectionForClipboard(current.value, selection, menu.resolvedInlineTokens),
      })
    }
    // 标签内容由 React portal 挂载，原生捕获覆盖标签和正文，并在 Chromium 折叠选区前记录位置。
    editor.addEventListener("pointerdown", rememberSelection, true)
    editor.addEventListener("pointercancel", clearSelection, true)
    editor.addEventListener("contextmenu", showMenu, true)
    return () => {
      editor.removeEventListener("pointerdown", rememberSelection, true)
      editor.removeEventListener("pointercancel", clearSelection, true)
      editor.removeEventListener("contextmenu", showMenu, true)
    }
  }, [contextMenuEnabled, core, selectionController])

  const rememberBrowserTextProjection = (enabled: boolean, beforeValue: string, value: string, editor: HTMLElement) => {
    nativeTextProjectionRef.current =
      enabled &&
      value !== beforeValue &&
      beforeValue.length > 0 &&
      !beforeValue.endsWith("\n") &&
      value.length > 0 &&
      !value.endsWith("\n") &&
      links.length === 0 &&
      normalizedTokens.length === 0 &&
      inlineMarks.length === 0 &&
      editor.dataset.editorRenderKey === renderKey
        ? { value, renderKey }
        : null
  }

  return (
    <Fragment>
      <div
        ref={editorRef}
        role="textbox"
        aria-label={ariaLabel}
        aria-multiline="true"
        aria-disabled={disabled}
        aria-readonly={readOnly || undefined}
        contentEditable={!disabled && !readOnly}
        tabIndex={readOnly && !disabled ? 0 : undefined}
        suppressContentEditableWarning
        spellCheck
        data-empty={!snapshot.value && !isComposing}
        data-placeholder={placeholder}
        data-editor-preview={previewText?.trim() ? previewText : undefined}
        className={className}
        onBeforeInput={(event) => {
          if (readOnly) {
            event.preventDefault()
            return
          }
          beforeInputRef.current = core.captureDocument()
          selectionController.beginDomMutation()
        }}
        onInput={(event: FormEvent<HTMLDivElement>) => {
          const editor = editorRef.current
          if (!editor || readOnly || selectionController.isComposing) return
          const beforeValue = core.getSnapshot().value
          const value = readEditorText(editor)
          const selection = selectionController.readSelectionAfterDomMutation() ?? core.getSnapshot().selection
          const inputType = (event.nativeEvent as InputEvent).inputType
          rememberBrowserTextProjection(inputType === "insertText", beforeValue, value, editor)
          core.commands.syncDomValue(
            beforeInputRef.current,
            value,
            normalizeDomInputSelection(beforeInputRef.current, value, selection),
          )
          selectionController.requestCaretReveal()
          // 浏览器可能只重写链接或原子节点结构而不改变纯文本；此时仍需触发一次投影纠偏。
          if (value === beforeValue) setDomMutationVersion((current) => current + 1)
        }}
        onCompositionStart={() => {
          const selection = selectionController.beginComposition()
          setIsComposing(true)
          if (selection) core.commands.setSelection(selection)
          beforeInputRef.current = core.captureDocument()
        }}
        onCompositionEnd={(event: CompositionEvent<HTMLDivElement>) => {
          setIsComposing(false)
          const editor = event.currentTarget
          const before = beforeInputRef.current
          if (hasCanonicalInlineTokens(resolvedInlineTokens)) {
            selectionController.finishComposition(false)
            const start = Math.min(before.selection.anchor, before.selection.focus)
            const end = Math.max(before.selection.anchor, before.selection.focus)
            // macOS IME 可能在提交组合文本时重建 contenteditable 子树，并顺带移除不可编辑 Tag。
            // canonical token 存在时只提交本次组合文本，不能把浏览器重写后的整棵 DOM 当作正文事实。
            if (event.data || start === end) core.commands.replaceRange(start, end, event.data)
            else core.commands.setSelection(before.selection)
            return
          }
          const value = readEditorText(editor)
          const selection = selectionController.finishComposition(true) ?? core.getSnapshot().selection
          rememberBrowserTextProjection(true, before.value, value, editor)
          core.commands.syncDomValue(
            before,
            value,
            normalizeDomInputSelection(beforeInputRef.current, value, selection),
          )
          selectionController.requestCaretReveal()
        }}
        onKeyDown={(event) => void handleKeyDown(event)}
        onCopy={handleCopy}
        onCut={readOnly ? (event) => event.preventDefault() : undefined}
        onPaste={(event) => void handlePaste(event)}
        onClick={(event: MouseEvent<HTMLDivElement>) => {
          const target =
            event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[data-editor-link]") : null
          if (!target) return
          event.preventDefault()
          if (!window.getSelection()?.isCollapsed) return
          const href = target.dataset.editorLinkHref
          if (href) void onOpenLink?.(href, target)
        }}
        onFocus={onFocus}
        onBlur={onBlur}
      />
      {normalizedTokens.map((token) => {
        const host = inlineTokenHosts.get(getInlineTokenKey(token))
        return token.render !== undefined && host ? createPortal(token.render, host, getInlineTokenKey(token)) : null
      })}
      {linkFaviconResolver
        ? links.map((link) => {
            const key = getLinkFaviconKey(link)
            const host = linkFaviconHosts.get(key)
            return host
              ? createPortal(
                  <RichEditorLinkFavicon
                    href={link.href}
                    resolver={linkFaviconResolver}
                    fallbackIcon={linkFaviconFallbackIcon}
                    imageClassName={linkFaviconImageClassName}
                  />,
                  host,
                  key,
                )
              : null
          })
        : null}
    </Fragment>
  )
})

interface FaviconResolution {
  readonly googleIconUrl: string | null
  readonly targetIconUrl: string | null
}

const faviconResolutionCache = new Map<string, FaviconResolution>()
const faviconResolutionInflight = new Map<string, Promise<FaviconResolution>>()
const faviconLoadFailureCache = new Set<string>()

function resolveFaviconOnce(url: string, resolver: RichEditorLinkFaviconResolver): Promise<FaviconResolution> {
  const inflight = faviconResolutionInflight.get(url)
  if (inflight) return inflight

  const pending = (async () => {
    const google = await resolver.getGoogleFaviconUrl(url).catch(() => ({ iconUrl: null }))
    if (google.iconUrl) return { googleIconUrl: google.iconUrl, targetIconUrl: null }
    const target = await resolver.getFaviconUrl(url).catch(() => ({ iconUrl: null }))
    return { googleIconUrl: null, targetIconUrl: target.iconUrl }
  })()
    .then((resolution) => {
      faviconResolutionCache.set(url, resolution)
      return resolution
    })
    .finally(() => {
      faviconResolutionInflight.delete(url)
    })

  faviconResolutionInflight.set(url, pending)
  return pending
}

function RichEditorLinkFavicon({
  href,
  resolver,
  fallbackIcon,
  imageClassName,
}: {
  readonly href: string
  readonly resolver: RichEditorLinkFaviconResolver
  readonly fallbackIcon?: ReactNode
  readonly imageClassName?: string
}) {
  const cached = faviconResolutionCache.get(href)
  const [googleFaviconUrl, setGoogleFaviconUrl] = useState<string | null>(cached?.googleIconUrl ?? null)
  const [targetFaviconUrl, setTargetFaviconUrl] = useState<string | null>(cached?.targetIconUrl ?? null)
  const [googleFaviconFailed, setGoogleFaviconFailed] = useState(false)
  const [targetFaviconFailed, setTargetFaviconFailed] = useState(false)

  useEffect(() => {
    setGoogleFaviconFailed(false)
    setTargetFaviconFailed(false)
    const cachedResolution = faviconResolutionCache.get(href)
    if (cachedResolution) {
      setGoogleFaviconUrl(cachedResolution.googleIconUrl)
      setTargetFaviconUrl(cachedResolution.targetIconUrl)
      return
    }

    let cancelled = false
    setGoogleFaviconUrl(null)
    setTargetFaviconUrl(null)
    void resolveFaviconOnce(href, resolver).then((resolution) => {
      if (cancelled) return
      setGoogleFaviconUrl(resolution.googleIconUrl)
      setTargetFaviconUrl(resolution.targetIconUrl)
    })
    return () => {
      cancelled = true
    }
  }, [href, resolver])

  const usableGoogleFaviconUrl =
    googleFaviconUrl && !googleFaviconFailed && !faviconLoadFailureCache.has(googleFaviconUrl) ? googleFaviconUrl : null
  const usableTargetFaviconUrl =
    targetFaviconUrl && !targetFaviconFailed && !faviconLoadFailureCache.has(targetFaviconUrl) ? targetFaviconUrl : null
  const faviconSrc = usableGoogleFaviconUrl ?? usableTargetFaviconUrl

  return faviconSrc ? (
    <img
      src={faviconSrc}
      alt=""
      referrerPolicy="no-referrer"
      className={imageClassName}
      onError={() => {
        faviconLoadFailureCache.add(faviconSrc)
        if (faviconSrc === googleFaviconUrl) setGoogleFaviconFailed(true)
        else setTargetFaviconFailed(true)
      }}
    />
  ) : (
    <Fragment>{fallbackIcon}</Fragment>
  )
}

function normalizeKeyboardEvent(event: KeyboardEvent<HTMLDivElement>, compositionActive: boolean): EditorKeyboardEvent {
  // Windows IME 在原生组合标记不稳定时仍会用 229 表示候选处理按键。
  const isComposing = compositionActive || event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229
  return {
    key: event.key,
    code: event.code,
    altKey: event.altKey,
    ctrlKey: event.ctrlKey,
    metaKey: event.metaKey,
    shiftKey: event.shiftKey,
    isComposing,
  }
}

function hasCanonicalInlineTokens(tokens: readonly RichEditorInlineToken[]): boolean {
  return tokens.some(
    (token) =>
      token.documentNodeId !== undefined || (token.sourceText !== undefined && token.sourceText !== token.label),
  )
}

function createDocumentInlineTokens(
  document: EditorDocument,
  controls: readonly RichEditorInlineControl[],
): readonly RichEditorInlineToken[] {
  const controlsByNodeId = new Map(controls.map((control) => [control.nodeId, control]))
  return getEditorDocumentNodeRanges(document).flatMap(({ node, start, end }) => {
    if (node.type !== "inlineControl") return []
    return [createDocumentInlineToken(node, start, end, controlsByNodeId.get(node.id))]
  })
}

/**
 * 把宿主中立的 Editor 节点与 Consumer 外观合并为 RichEditor 原子 Token。
 * Why: 节点身份、正文和剪贴板交换值必须继续由结构化文档承载，Consumer 只覆盖可见与可访问投影。
 * Side Effects: 无。
 */
function createDocumentInlineToken(
  node: EditorInlineControlNode,
  start: number,
  end: number,
  control: RichEditorInlineControl | undefined,
): RichEditorInlineToken {
  return {
    id: `document:${node.id}`,
    documentNodeId: node.id,
    start,
    end,
    sourceText: node.text,
    label: control?.label ?? node.text,
    ariaLabel: control?.ariaLabel,
    title: control?.title,
    className: control?.className,
    render: control?.render,
    preserveLabel: control?.preserveLabel,
    clipboardText: control?.clipboardText,
  }
}

/**
 * 将包含自定义原子节点的逻辑选区序列化为 Consumer 指定的纯文本投影。
 * Why: DOM 只持有可见标签，直接使用原生 copy 会丢失能力 URI；同时不能改变没有显式投影的普通复制行为。
 * Side Effects: 无。
 * Errors: 折叠选区、越界选区或未命中自定义投影时返回 undefined，让调用方沿用浏览器默认复制。
 */
function serializeRichEditorSelectionForClipboard(
  value: string,
  selection: EditorSelection,
  inlineTokens: readonly RichEditorInlineToken[],
): string | undefined {
  let start = Math.max(0, Math.min(selection.anchor, selection.focus, value.length))
  let end = Math.max(0, Math.min(Math.max(selection.anchor, selection.focus), value.length))
  if (start === end) return undefined
  const tokens = normalizedInlineTokens(value, inlineTokens)
  const projectedTokens = tokens.filter(
    (token) => token.clipboardText !== undefined && start < token.end && end > token.start,
  )
  if (projectedTokens.length === 0) return undefined
  for (const token of projectedTokens) {
    start = Math.min(start, token.start)
    end = Math.max(end, token.end)
  }
  const parts: string[] = []
  let offset = start
  for (const token of tokens) {
    if (token.end <= start || token.start >= end) continue
    if (offset < token.start) parts.push(value.slice(offset, token.start))
    parts.push(token.clipboardText ?? token.label)
    offset = token.end
  }
  if (offset < end) parts.push(value.slice(offset, end))
  return parts.join("")
}

function isCoreKeyboardShortcut(event: EditorKeyboardEvent): boolean {
  if (event.isComposing) return false
  if (event.key === "Enter") return true
  const key = event.key.toLowerCase()
  return (event.metaKey || event.ctrlKey) && (key === "z" || key === "y")
}

function isSelectAllShortcut(event: EditorKeyboardEvent): boolean {
  return (
    !event.isComposing &&
    !event.altKey &&
    (event.metaKey || (!isMacintoshPlatform() && event.ctrlKey)) &&
    event.key.toLowerCase() === "a"
  )
}

function isMoveCaretToDocumentStartShortcut(event: EditorKeyboardEvent): boolean {
  return (
    isMacintoshPlatform() &&
    !event.isComposing &&
    event.ctrlKey &&
    !event.metaKey &&
    !event.altKey &&
    !event.shiftKey &&
    event.key.toLowerCase() === "a"
  )
}

function isMacintoshPlatform(): boolean {
  return typeof navigator !== "undefined" && /^Mac/u.test(navigator.platform)
}

function collapseSelectionFromArrow(
  core: EditorCoreLike,
  event: EditorKeyboardEvent,
  selectionController: RichEditorSelectionController,
): boolean {
  if (
    event.isComposing ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey ||
    !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)
  ) {
    return false
  }
  const { selection } = core.getSnapshot()
  if (selection.anchor === selection.focus) return false
  const collapseToStart = event.key === "ArrowLeft" || event.key === "ArrowUp"
  const offset = collapseToStart
    ? Math.min(selection.anchor, selection.focus)
    : Math.max(selection.anchor, selection.focus)
  const collapsed = { anchor: offset, focus: offset }
  core.commands.setSelection(collapsed)
  selectionController.synchronize(collapsed, "arrow-collapse")
  return true
}

function moveCaretAcrossInlineToken(
  core: EditorCoreLike,
  event: EditorKeyboardEvent,
  inlineTokens: readonly RichEditorInlineToken[],
  selectionController: RichEditorSelectionController,
): boolean {
  if (event.isComposing || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return false
  const plainMovement = !event.altKey && !event.ctrlKey && !event.metaKey
  const wordMovement = isWordEditingModifier(event)
  if (!plainMovement && !wordMovement) return false
  const snapshot = core.getSnapshot()
  const tokens = normalizedInlineTokens(snapshot.value, inlineTokens)
  const selection = moveSelectionAcrossAdjacentAtomicRange({
    value: snapshot.value,
    selection: snapshot.selection,
    ranges: tokens,
    direction: event.key === "ArrowLeft" ? "backward" : "forward",
    extend: event.shiftKey,
    byWord: wordMovement,
  })
  if (!selection) return false
  core.commands.setSelection(selection)
  selectionController.synchronize(selection, "inline-token-move")
  return true
}

function deleteFromEditor(
  core: EditorCoreLike,
  event: EditorKeyboardEvent,
  inlineTokens: readonly RichEditorInlineToken[],
): boolean {
  if (event.isComposing || (event.key !== "Backspace" && event.key !== "Delete")) return false
  const snapshot = core.getSnapshot()
  const tokens = normalizedInlineTokens(snapshot.value, inlineTokens)
  const normalizedSelection = normalizeSelectionAcrossAtomicRanges(snapshot.selection, tokens)
  let start = Math.min(normalizedSelection.anchor, normalizedSelection.focus)
  let end = Math.max(normalizedSelection.anchor, normalizedSelection.focus)
  if (start !== end) {
    core.commands.replaceRange(start, end, "")
    return true
  }
  if (isWordEditingModifier(event)) {
    const range = resolveAdjacentAtomicWordDeletion({
      value: snapshot.value,
      selection: normalizedSelection,
      ranges: tokens,
      direction: event.key === "Backspace" ? "backward" : "forward",
    })
    if (!range) return false
    core.commands.replaceRange(range.start, range.end, "")
    return true
  }
  if (event.altKey || event.ctrlKey || event.metaKey) return false
  if (event.key === "Backspace") {
    const token = tokens.find((candidate) => start > candidate.start && start <= candidate.end)
    if (token) {
      start = token.start
      end = token.end
    } else {
      start = previousCodePointStart(snapshot.value, start)
    }
  } else {
    const token = tokens.find((candidate) => start >= candidate.start && start < candidate.end)
    if (token) {
      start = token.start
      end = token.end
    } else {
      end = nextCodePointEnd(snapshot.value, end)
    }
  }
  if (start === end) return true
  core.commands.replaceRange(start, end, "")
  return true
}

function isWordEditingModifier(event: EditorKeyboardEvent): boolean {
  if (isMacintoshPlatform()) return event.altKey && !event.ctrlKey && !event.metaKey
  return event.ctrlKey && !event.altKey && !event.metaKey
}

function atomicRanges(tokens: readonly RichEditorInlineToken[]): readonly EditorAtomicRange[] {
  return tokens.map(({ start, end }) => ({ start, end }))
}

function previousCodePointStart(value: string, offset: number): number {
  const end = Math.max(0, Math.min(offset, value.length))
  if (end === 0) return 0
  const trailingCodeUnit = value.charCodeAt(end - 1)
  const hasSurrogatePair =
    trailingCodeUnit >= 0xdc00 &&
    trailingCodeUnit <= 0xdfff &&
    end > 1 &&
    value.charCodeAt(end - 2) >= 0xd800 &&
    value.charCodeAt(end - 2) <= 0xdbff
  return end - (hasSurrogatePair ? 2 : 1)
}

function nextCodePointEnd(value: string, offset: number): number {
  const start = Math.max(0, Math.min(offset, value.length))
  if (start === value.length) return value.length
  const leadingCodeUnit = value.charCodeAt(start)
  const hasSurrogatePair =
    leadingCodeUnit >= 0xd800 &&
    leadingCodeUnit <= 0xdbff &&
    start + 1 < value.length &&
    value.charCodeAt(start + 1) >= 0xdc00 &&
    value.charCodeAt(start + 1) <= 0xdfff
  return start + (hasSurrogatePair ? 2 : 1)
}

function hasMatchingTrailingLineBreak(editor: HTMLElement, value: string): boolean {
  return isTrailingLineBreak(editor.lastChild) === value.endsWith("\n")
}

function hasMatchingEmptyCaret(editor: HTMLElement, value: string): boolean {
  const carets = editor.querySelectorAll<HTMLElement>('[data-editor-empty-caret="true"]')
  if (value.length > 0) return carets.length === 0
  return carets.length === 1 && carets[0]?.textContent === "\u200B"
}

function hasMatchingTrailingTokenCaret(
  editor: HTMLElement,
  value: string,
  inlineTokens: readonly RichEditorInlineToken[],
): boolean {
  const caret = editor.querySelector<HTMLElement>('[data-editor-trailing-token-caret="true"]')
  const needsCaret = inlineTokens.some((token) => token.end === value.length)
  if (!needsCaret) return !caret
  return caret?.dataset.editorTrailingTokenCaretOffset === String(value.length)
}

function hasMatchingBetweenTokenCarets(editor: HTMLElement, inlineTokens: readonly RichEditorInlineToken[]): boolean {
  const offsets = adjacentTokenBoundaryOffsets(inlineTokens)
  const carets = Array.from(editor.querySelectorAll<HTMLElement>('[data-editor-between-token-caret="true"]'))
  return (
    carets.length === offsets.length &&
    carets.every((caret, index) => caret.dataset.editorBetweenTokenCaretOffset === String(offsets[index]))
  )
}

function isTrailingLineBreak(node: Node | null): node is HTMLSpanElement {
  return node instanceof HTMLSpanElement && node.dataset.editorTrailingLineBreak === "true"
}

function hasMatchingLinks(
  editor: HTMLElement,
  links: readonly PlainTextLink[],
  linkClassName: string | undefined,
): boolean {
  const anchors = Array.from(editor.querySelectorAll<HTMLAnchorElement>("a[data-editor-link]"))
  return (
    anchors.length === links.length &&
    anchors.every((anchor, index) => {
      const link = links[index]
      return (
        anchor.textContent === link.text &&
        anchor.dataset.editorLinkHref === link.href &&
        anchor.className === (linkClassName ?? "")
      )
    })
  )
}

function hasMatchingLinkFaviconHosts(editor: HTMLElement, links: readonly PlainTextLink[], enabled: boolean): boolean {
  const hosts = Array.from(editor.querySelectorAll<HTMLElement>("[data-editor-link-favicon-key]"))
  if (!enabled) return hosts.length === 0
  return (
    hosts.length === links.length &&
    hosts.every((host, index) => {
      const link = links[index]
      return host.dataset.editorLinkFaviconKey === (link ? getLinkFaviconKey(link) : undefined)
    })
  )
}

function hasMatchingLinkStartCarets(editor: HTMLElement, links: readonly PlainTextLink[], enabled: boolean): boolean {
  const carets = Array.from(editor.querySelectorAll<HTMLElement>('[data-editor-link-start-caret="true"]'))
  if (!enabled) return carets.length === 0
  return (
    carets.length === links.length &&
    carets.every((caret, index) => caret.dataset.editorLinkStartCaretOffset === String(links[index]?.start))
  )
}

function renderEditorText(
  editor: HTMLElement,
  value: string,
  links: readonly PlainTextLink[],
  linkClassName: string | undefined,
  linkFaviconEnabled: boolean,
  inlineTokens: readonly RichEditorInlineToken[],
  inlineMarks: readonly RichEditorInlineMark[],
): void {
  if (links.length === 0 && inlineTokens.length === 0 && inlineMarks.length === 0) {
    editor.textContent = value
    appendEmptyCaretAnchor(editor, value)
    appendTrailingLineBreak(editor, value)
    return
  }
  const tokens = inlineTokens
  const marks = normalizedInlineMarks(value, inlineMarks)
  const boundaries = new Set([0, value.length])
  for (const range of [...links, ...tokens, ...marks]) {
    boundaries.add(range.start)
    boundaries.add(range.end)
  }
  const offsets = [...boundaries].sort((left, right) => left - right)
  const fragment = document.createDocumentFragment()
  let index = 0
  while (index < offsets.length - 1) {
    const start = offsets[index]!
    const end = offsets[index + 1]!
    const token = tokens.find((candidate) => candidate.start === start)
    if (token) {
      const element = document.createElement("span")
      element.setAttribute("contenteditable", "false")
      element.dataset.editorInlineToken = token.id
      element.dataset.editorInlineTokenStart = String(token.start)
      element.dataset.editorInlineTokenEnd = String(token.end)
      element.dataset.editorInlineTokenSource = token.sourceText ?? token.label
      element.dataset.editorInlineTokenKey = getInlineTokenKey(token)
      if (token.preserveLabel) element.dataset.editorInlineTokenPreserveLabel = "true"
      // React portal 会追加到宿主节点；交互 token 先保持空宿主，避免把纯文本标签重复渲染一遍。
      if (token.render === undefined) {
        element.textContent = token.label
      } else if (token.preserveLabel) {
        const preservedLabel = document.createElement("span")
        preservedLabel.setAttribute("aria-hidden", "true")
        preservedLabel.style.position = "absolute"
        preservedLabel.style.width = "1px"
        preservedLabel.style.height = "1px"
        preservedLabel.style.overflow = "hidden"
        preservedLabel.style.clipPath = "inset(50%)"
        preservedLabel.style.whiteSpace = "nowrap"
        preservedLabel.textContent = token.label
        element.append(preservedLabel)
      }
      if (token.ariaLabel) element.setAttribute("aria-label", token.ariaLabel)
      if (token.title) element.title = token.title
      if (token.className) element.className = token.className
      fragment.append(element)
      while (index < offsets.length - 1 && offsets[index + 1]! <= token.end) index += 1
      continue
    }
    if (tokens.some((candidate) => candidate.start < start && candidate.end >= end)) {
      index += 1
      continue
    }
    let node: Node = document.createTextNode(value.slice(start, end))
    const activeMarks = marks.filter((mark) => mark.start <= start && mark.end >= end)
    if (activeMarks.length > 0) {
      const span = document.createElement("span")
      span.className = activeMarks
        .map((mark) => mark.className)
        .filter(Boolean)
        .join(" ")
      span.append(node)
      node = span
    }
    const link = links.find((candidate) => candidate.start <= start && candidate.end >= end)
    if (link) {
      const anchor = document.createElement("a")
      anchor.href = link.href
      anchor.rel = "noopener noreferrer"
      anchor.tabIndex = 0
      anchor.dataset.editorLink = "true"
      anchor.dataset.editorLinkHref = link.href
      if (linkClassName) anchor.className = linkClassName
      anchor.append(node)
      if (linkFaviconEnabled && start === link.start) {
        const caretAnchor = document.createElement("span")
        caretAnchor.dataset.editorLinkStartCaret = "true"
        caretAnchor.dataset.editorLinkStartCaretOffset = String(link.start)
        caretAnchor.dataset.editorOffsetIgnored = "true"
        caretAnchor.setAttribute("aria-hidden", "true")
        caretAnchor.textContent = "\u200B"
        const iconHost = document.createElement("span")
        iconHost.setAttribute("contenteditable", "false")
        iconHost.setAttribute("aria-hidden", "true")
        iconHost.dataset.editorOffsetIgnored = "true"
        iconHost.dataset.editorLinkFavicon = "true"
        iconHost.dataset.editorLinkFaviconKey = getLinkFaviconKey(link)
        iconHost.className =
          "inline-flex size-3.5 shrink-0 translate-y-0.5 items-center justify-center overflow-hidden rounded bg-fill-tertiary align-baseline"
        fragment.append(caretAnchor)
        fragment.append(iconHost)
      }
      node = anchor
    }
    fragment.append(node)
    index += 1
  }
  editor.replaceChildren(fragment)
  appendEmptyCaretAnchor(editor, value)
  appendBetweenTokenCaretAnchors(editor, tokens)
  appendTrailingTokenCaretAnchor(editor, value, tokens)
  appendTrailingLineBreak(editor, value)
}

function getInlineTokenKey(token: RichEditorInlineToken): string {
  return `${token.id}:${token.start}:${token.end}`
}

function getLinkFaviconKey(link: PlainTextLink): string {
  return `${link.start}:${link.end}:${link.href}`
}

function collectInlineTokenHosts(editor: HTMLElement): ReadonlyMap<string, HTMLElement> {
  const hosts = new Map<string, HTMLElement>()
  for (const element of editor.querySelectorAll<HTMLElement>("[data-editor-inline-token-key]")) {
    const key = element.dataset.editorInlineTokenKey
    if (key) hosts.set(key, element)
  }
  return hosts
}

function collectLinkFaviconHosts(editor: HTMLElement): ReadonlyMap<string, HTMLElement> {
  const hosts = new Map<string, HTMLElement>()
  for (const element of editor.querySelectorAll<HTMLElement>("[data-editor-link-favicon-key]")) {
    const key = element.dataset.editorLinkFaviconKey
    if (key) hosts.set(key, element)
  }
  return hosts
}

function areInlineTokenHostsEqual(
  current: ReadonlyMap<string, HTMLElement>,
  next: ReadonlyMap<string, HTMLElement>,
): boolean {
  if (current.size !== next.size) return false
  for (const [key, element] of next) {
    if (current.get(key) !== element) return false
  }
  return true
}

function normalizedInlineMarks(value: string, marks: readonly RichEditorInlineMark[]): readonly RichEditorInlineMark[] {
  return marks.filter((mark) => mark.start >= 0 && mark.end > mark.start && mark.end <= value.length)
}

function resolveLinks(
  value: string,
  detected: readonly PlainTextLink[],
  explicit: readonly RichEditorInlineLink[],
): readonly PlainTextLink[] {
  const result: PlainTextLink[] = []
  const candidates = [
    ...explicit.map((link) => ({
      start: link.start,
      end: link.end,
      text: value.slice(link.start, link.end),
      href: link.href,
    })),
    ...detected,
  ].sort((left, right) => left.start - right.start || left.end - right.end)
  for (const link of candidates) {
    if (link.start < 0 || link.end <= link.start || link.end > value.length || !isSafeHttpLink(link.href)) continue
    if (result.at(-1)?.end && result.at(-1)!.end > link.start) continue
    result.push(link)
  }
  return result
}

function isSafeHttpLink(value: string): boolean {
  try {
    const protocol = new URL(value).protocol
    return protocol === "http:" || protocol === "https:"
  } catch {
    return false
  }
}

function appendTrailingLineBreak(editor: HTMLElement, value: string): void {
  if (!value.endsWith("\n")) return
  // contenteditable 不会把文本节点末尾的换行显示成空行；可编辑零宽锚点同时稳定行盒和 Windows IME 的组合输入位置。
  const trailingLineBreak = document.createElement("span")
  trailingLineBreak.dataset.editorTrailingLineBreak = "true"
  trailingLineBreak.dataset.editorTrailingLineBreakOffset = String(value.length)
  trailingLineBreak.dataset.editorOffsetIgnored = "true"
  trailingLineBreak.setAttribute("aria-hidden", "true")
  trailingLineBreak.textContent = "\u200B"
  editor.append(trailingLineBreak)
}

function appendEmptyCaretAnchor(editor: HTMLElement, value: string): void {
  if (value.length > 0) return
  // 空的行内 contenteditable 没有原生行盒；零宽锚点提供可绘制光标，但不进入编辑文档。
  const caretAnchor = document.createElement("span")
  caretAnchor.dataset.editorEmptyCaret = "true"
  caretAnchor.dataset.editorOffsetIgnored = "true"
  caretAnchor.setAttribute("aria-hidden", "true")
  caretAnchor.textContent = "\u200B"
  editor.append(caretAnchor)
}

function appendTrailingTokenCaretAnchor(
  editor: HTMLElement,
  value: string,
  tokens: readonly RichEditorInlineToken[],
): void {
  if (!tokens.some((token) => token.end === value.length)) return
  // 段尾原子 token 后补一个不进入文档的零宽落点，让浏览器能够绘制末尾输入光标。
  const caretAnchor = document.createElement("span")
  caretAnchor.dataset.editorTrailingTokenCaret = "true"
  caretAnchor.dataset.editorTrailingTokenCaretOffset = String(value.length)
  caretAnchor.dataset.editorOffsetIgnored = "true"
  caretAnchor.setAttribute("aria-hidden", "true")
  caretAnchor.textContent = "\u200B"
  editor.append(caretAnchor)
}

function appendBetweenTokenCaretAnchors(editor: HTMLElement, tokens: readonly RichEditorInlineToken[]): void {
  const hosts = Array.from(editor.querySelectorAll<HTMLElement>("[data-editor-inline-token]"))
  for (let index = 1; index < tokens.length; index += 1) {
    const previous = tokens[index - 1]
    const current = tokens[index]
    const currentHost = hosts[index]
    if (!previous || !current || !currentHost || previous.end !== current.start) continue
    // 相邻原子节点之间没有浏览器原生文本落点；零宽锚点让鼠标与方向键都能停在真实文档边界。
    const caretAnchor = document.createElement("span")
    caretAnchor.dataset.editorBetweenTokenCaret = "true"
    caretAnchor.dataset.editorBetweenTokenCaretOffset = String(current.start)
    caretAnchor.dataset.editorOffsetIgnored = "true"
    caretAnchor.setAttribute("aria-hidden", "true")
    caretAnchor.style.display = "inline-block"
    caretAnchor.style.width = "4px"
    caretAnchor.style.marginLeft = "-2px"
    caretAnchor.style.marginRight = "-2px"
    caretAnchor.style.position = "relative"
    caretAnchor.style.zIndex = "1"
    caretAnchor.style.cursor = "text"
    caretAnchor.textContent = "\u200B"
    currentHost.before(caretAnchor)
  }
}

function adjacentTokenBoundaryOffsets(tokens: readonly RichEditorInlineToken[]): readonly number[] {
  const offsets: number[] = []
  for (let index = 1; index < tokens.length; index += 1) {
    const previous = tokens[index - 1]
    const current = tokens[index]
    if (previous && current && previous.end === current.start) offsets.push(current.start)
  }
  return offsets
}

function hasMatchingInlineTokens(editor: HTMLElement, tokens: readonly RichEditorInlineToken[]): boolean {
  const elements = Array.from(editor.querySelectorAll<HTMLElement>("[data-editor-inline-token]"))
  return (
    elements.length === tokens.length &&
    elements.every((element, index) => {
      const token = tokens[index]
      return (
        element.dataset.editorInlineToken === token?.id &&
        element.dataset.editorInlineTokenStart === String(token.start) &&
        element.dataset.editorInlineTokenEnd === String(token.end) &&
        element.dataset.editorInlineTokenSource === (token.sourceText ?? token.label) &&
        (token.render !== undefined || element.textContent === token.label) &&
        element.dataset.editorInlineTokenPreserveLabel === (token.preserveLabel ? "true" : undefined) &&
        element.className === (token.className ?? "") &&
        element.title === (token.title ?? "")
      )
    })
  )
}

function normalizedInlineTokens(
  value: string,
  tokens: readonly RichEditorInlineToken[],
): readonly RichEditorInlineToken[] {
  const normalized: RichEditorInlineToken[] = []
  for (const token of [...tokens].sort((left, right) => left.start - right.start || right.end - left.end)) {
    if (token.start < 0 || token.end <= token.start || token.end > value.length) continue
    if (normalized.at(-1)?.end && normalized.at(-1)!.end > token.start) continue
    if (value.slice(token.start, token.end) !== (token.sourceText ?? token.label)) continue
    normalized.push(token)
  }
  return normalized
}
