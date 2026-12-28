import type { ArtifactItem, StudioJob, TranscriptItem } from "./types"

export function parseIsoMs(iso?: string | null): number {
  if (!iso) return 0
  const ms = Date.parse(iso)
  return Number.isFinite(ms) && ms > 0 ? ms : 0
}

export function fmtLiveClock(sec: number): string {
  const s = Math.max(0, Math.floor(Number(sec) || 0))
  const m = Math.floor(s / 60)
  const r = s % 60
  const p = (n: number) => (n < 10 ? `0${n}` : String(n))
  return `${p(m)}:${p(r)}`
}

export function fmtStepDuration(sec: number, isLive?: boolean): string {
  const s = Math.max(0, Number(sec) || 0)
  if (isLive || s >= 60) return fmtLiveClock(s)
  return `${s.toFixed(1)}s`
}

export function stepTimingInfo(
  st: TranscriptItem,
  job: StudioJob | null,
  nowMs = Date.now(),
): { sec: number; isLive: boolean; startMs: number } | null {
  const startMs = parseIsoMs(st.started_at)
  const endMs = parseIsoMs(st.ended_at)
  if (st.done) {
    if (typeof st.duration_sec === "number" && st.duration_sec > 0) {
      return { sec: st.duration_sec, isLive: false, startMs }
    }
    if (startMs && endMs && endMs >= startMs) {
      return { sec: (endMs - startMs) / 1000, isLive: false, startMs }
    }
    return null
  }
  if (job && job.status === "running" && startMs) {
    return { sec: Math.max(0, (nowMs - startMs) / 1000), isLive: true, startMs }
  }
  return null
}

export function jobPromptOf(job: StudioJob | null): string {
  if (!job) return ""
  if (job.prompt) return job.prompt
  const users = (job.transcript || []).filter((it) => it.kind === "user" && it.text)
  return users.length ? String(users[0].text || "") : ""
}

export function jobWatchdogState(
  job: StudioJob | null,
  nowMs = Date.now(),
): { tier: 0 | 1 | 2; sec: number; startMs: number } {
  if (!job || job.status !== "running") return { tier: 0, sec: 0, startMs: 0 }
  let latestMs = Math.max(parseIsoMs(job.last_submit_at), parseIsoMs(job.created_at))
  for (const item of job.transcript || []) {
    if (item.kind === "tool") {
      latestMs = Math.max(latestMs, parseIsoMs(item.ended_at), parseIsoMs(item.started_at))
    } else {
      latestMs = Math.max(latestMs, parseIsoMs(item.at))
    }
  }
  if (!latestMs) return { tier: 0, sec: 0, startMs: 0 }
  const sec = Math.max(0, Math.floor((nowMs - latestMs) / 1000))
  const tier: 0 | 1 | 2 = sec >= 600 ? 2 : sec >= 240 ? 1 : 0
  return { tier, sec, startMs: latestMs }
}

export function toolStepsOf(job: StudioJob | null): TranscriptItem[] {
  if (!job || !Array.isArray(job.transcript)) return []
  return job.transcript.filter((it) => it.kind === "tool")
}

export function hasVideoArtifact(job: StudioJob | null): boolean {
  return Boolean(job && (job.artifacts || []).some((a) => a.kind === "video" && a.media_url))
}

export function coverUrlOf(job: StudioJob | null): string {
  if (!job || !job.artifacts) return ""
  const cover =
    job.artifacts.find((a) => a.kind === "image" && /cover/i.test(a.filename) && a.media_url) ||
    job.artifacts.find((a) => a.kind === "image" && a.media_url)
  return cover?.media_url || ""
}

export function latestPreviewImageOf(job: StudioJob | null): ArtifactItem | null {
  if (!job || !job.artifacts) return null
  const imgs = job.artifacts.filter((a) => a.kind === "image" && a.media_url)
  return imgs.length ? imgs[imgs.length - 1] : null
}

export function pickStageMedia(job: StudioJob | null, selectedFileId?: string | null): ArtifactItem | null {
  if (!job || !job.artifacts || !job.artifacts.length) return null
  if (selectedFileId) {
    const exact = job.artifacts.find((a) => a.file_id === selectedFileId)
    if (exact && (exact.kind === "video" || exact.kind === "image")) return exact
  }
  const vids = job.artifacts.filter((a) => a.kind === "video")
  if (vids.length) return vids[vids.length - 1]
  const imgs = job.artifacts.filter((a) => a.kind === "image")
  return imgs[imgs.length - 1] || null
}

export interface ConversationBlock {
  id?: string
  kind: "user" | "thinking" | "agent" | "milestone" | "artifact" | "notice" | "error"
  key: string
  text?: string
  at?: string
  spec?: TranscriptItem["spec"]
  steered?: boolean
  interrupted?: boolean
  interjectionPending?: boolean
  title?: string
  steps?: TranscriptItem[]
  running?: boolean
  hasErr?: boolean
  defaultOpen?: boolean
  file_id?: string
  filename?: string
  size?: number
  _finalReplyAt?: string
}

export function buildBlocks(job: StudioJob | null): ConversationBlock[] {
  const raw = (job && job.transcript) || []
  const blocks: ConversationBlock[] = []
  let curGroup: ConversationBlock | null = null
  let stepCounter = 0
  let thIdx = 0

  raw.forEach((it, idx) => {
    if (it.kind === "tool") {
      const stepWithIdx: TranscriptItem = { ...it, _stepIdx: stepCounter++ }
      const gTitle = it.groupTitle || "云端制作工序"
      if (!curGroup || curGroup.title !== gTitle) {
        curGroup = {
          kind: "milestone",
          key: `ms-${idx}-${gTitle}`,
          title: gTitle,
          steps: [],
          running: false,
          hasErr: false,
          defaultOpen: false,
        }
        blocks.push(curGroup)
      }
      curGroup.steps!.push(stepWithIdx)
      return
    }
    curGroup = null
    if (it.kind === "thinking") {
      blocks.push({
        id: it.id,
        kind: "thinking",
        key: `th-${++thIdx}`,
        text: it.text || "",
        at: it.at,
        defaultOpen: false,
      })
    } else if (
      it.kind === "user" ||
      it.kind === "agent" ||
      it.kind === "artifact" ||
      it.kind === "notice" ||
      it.kind === "error"
    ) {
      blocks.push({
        id: it.id,
        kind: it.kind,
        key: `${it.kind}-${idx}`,
        text: it.text,
        at: it.at,
        spec: it.spec,
        steered: it.steered,
        interrupted: it.interrupted,
        interjectionPending: it.interjectionPending,
        file_id: it.file_id,
        filename: it.filename,
        size: it.size,
      })
    }
  })

  blocks.forEach((b, idx) => {
    if (b.kind === "thinking") {
      const isLastThinking = !blocks
        .slice(idx + 1)
        .some((x) => x.kind === "thinking" || x.kind === "milestone" || x.kind === "artifact")
      b.defaultOpen = Boolean(job && job.status === "running" && isLastThinking)
    } else if (b.kind === "milestone" && b.steps) {
      b.running = b.steps.some((s) => !s.done)
      b.hasErr = b.steps.some((s) => s.error)
      const isLastMilestone = !blocks.slice(idx + 1).some((x) => x.kind === "milestone")
      b.defaultOpen = Boolean(b.running || b.hasErr || (job && job.status === "running" && isLastMilestone))
    }
  })
  return blocks
}

export function annotateTurnFinalTimestamps(blocks: ConversationBlock[], job: StudioJob | null): string {
  if (!Array.isArray(blocks) || !blocks.length) return ""
  const turnStarts: number[] = []
  blocks.forEach((bk, idx) => {
    if (bk.kind === "user" && (idx === 0 || !bk.steered || bk.interrupted)) {
      turnStarts.push(idx)
    }
  })
  if (!turnStarts.length || turnStarts[0] !== 0) turnStarts.unshift(0)

  let lastTurnTerminalAt = ""
  for (let t = 0; t < turnStarts.length; t++) {
    const startIdx = turnStarts[t]
    const endIdx = t + 1 < turnStarts.length ? turnStarts[t + 1] - 1 : blocks.length - 1
    const isLastTurn = t === turnStarts.length - 1
    const isTurnCompleted = !isLastTurn || Boolean(job && job.status && job.status !== "running")
    if (!isTurnCompleted) continue

    let bestMs = 0
    let bestIso = ""
    const considerIso = (cand?: string | null) => {
      if (!cand) return
      const ms = parseIsoMs(cand)
      if (ms > 0 && ms >= bestMs) {
        bestMs = ms
        bestIso = cand
      } else if (!bestIso) {
        bestIso = cand
      }
    }
    let targetIdx = -1
    for (let i = startIdx; i <= endIdx; i++) {
      const bk = blocks[i]
      if (!bk || bk.kind === "user") continue
      if (bk.at) considerIso(bk.at)
      if (bk.kind === "milestone" && Array.isArray(bk.steps)) {
        bk.steps.forEach((st) => considerIso(st.ended_at || st.started_at))
      }
      if (bk.kind === "agent" || bk.kind === "artifact" || bk.kind === "milestone" || bk.kind === "error") {
        targetIdx = i
      }
    }
    if (isLastTurn && !bestIso && job) {
      considerIso(job.updated_at || job.cancel_requested_at || job.last_submit_at || job.created_at)
    }
    if (isLastTurn) {
      lastTurnTerminalAt = bestIso
      if (job && (job.status === "cancelled" || job.status === "failed")) continue
    }
    if (targetIdx >= 0 && bestIso) {
      const targetBk = blocks[targetIdx]
      targetBk._finalReplyAt = targetBk.kind === "agent" && targetBk.at ? targetBk.at : bestIso
    }
  }
  return lastTurnTerminalAt
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  const val = String(text ?? "")
  if (!val) return false
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(val)
      return true
    }
  } catch {
    /* fallback to execCommand in sandboxed iframe */
  }
  try {
    if (typeof document === "undefined") return false
    const ta = document.createElement("textarea")
    ta.value = val
    ta.setAttribute("readonly", "readonly")
    ta.style.position = "fixed"
    ta.style.top = "-9999px"
    ta.style.opacity = "0"
    document.body.appendChild(ta)
    ta.focus()
    ta.select()
    const ok = document.execCommand("copy")
    document.body.removeChild(ta)
    return Boolean(ok)
  } catch {
    return false
  }
}

export function clampContextMenuPosition(
  clientX: number,
  clientY: number,
  menuW = 168,
  menuH = 76,
  viewportW = typeof window !== "undefined" ? window.innerWidth : 1200,
  viewportH = typeof window !== "undefined" ? window.innerHeight : 800,
): { left: number; top: number } {
  const pad = 8
  const left = Math.max(pad, Math.min(Math.round(clientX), Math.max(pad, viewportW - menuW - pad)))
  const top = Math.max(pad, Math.min(Math.round(clientY), Math.max(pad, viewportH - menuH - pad)))
  return { left, top }
}

export interface VideoFallbackDeps {
  callPresign: (sessionId: string, fileId: string) => Promise<{ url?: string } | null | undefined>
  onStreamError?: (source: string) => void
  onStreamClear?: (source: string) => void
  stallTimeoutMs?: number
  presignRetryDelayMs?: number
  maxDirectRetries?: number
}

export type FallbackVideoElement = HTMLVideoElement & {
  _recoverWithNewProxyUrl?: (newProxyUrl: string) => void
}

export function wireVideoDirectFallback(
  vidEl: FallbackVideoElement | null,
  sessionId: string,
  fileId: string,
  deps: VideoFallbackDeps,
): (() => void) | undefined {
  if (!vidEl || !sessionId || !fileId) return undefined
  if (vidEl.dataset.fallbackWired === "1") return undefined
  vidEl.dataset.fallbackWired = "1"
  if (!vidEl.dataset.proxyUrl && (vidEl.dataset.src || vidEl.getAttribute("src"))) {
    vidEl.dataset.proxyUrl = vidEl.dataset.src || vidEl.getAttribute("src") || ""
  }

  const maxDirectRetries = deps.maxDirectRetries ?? 2
  const stallTimeoutMs = deps.stallTimeoutMs ?? 12000
  const presignRetryDelayMs = deps.presignRetryDelayMs ?? 1000
  let inflight = false
  let recovered = false
  let fallbackSeq = 0
  let stallTimer: ReturnType<typeof setTimeout> | null = null
  let retryTimer: ReturnType<typeof setTimeout> | null = null
  let playbackStallTimer: ReturnType<typeof setTimeout> | null = null
  let playbackWaiting = false
  let stallRefTime = 0
  let stallRefBuffered = 0

  function getBufferedEnd(): number {
    try {
      const b = vidEl!.buffered
      if (b && Number(b.length) > 0) return Number(b.end(b.length - 1)) || 0
    } catch {
      /* ignore */
    }
    return 0
  }

  function clearStallTimer() {
    if (stallTimer) {
      clearTimeout(stallTimer)
      stallTimer = null
    }
  }
  function clearRetryTimer() {
    if (retryTimer) {
      clearTimeout(retryTimer)
      retryTimer = null
    }
  }
  function clearPlaybackStallTimer() {
    if (playbackStallTimer) {
      clearTimeout(playbackStallTimer)
      playbackStallTimer = null
    }
  }
  function disarmPlaybackStall() {
    playbackWaiting = false
    clearPlaybackStallTimer()
  }
  function clearAllTimers() {
    clearStallTimer()
    clearRetryTimer()
    disarmPlaybackStall()
  }
  function showStreamFailBanner() {
    vidEl!.dataset.streamFailed = "1"
    if (vidEl!.dataset.fallbackErrShown === "1") return
    vidEl!.dataset.fallbackErrShown = "1"
    deps.onStreamError?.("stream_fallback")
  }
  function clearStreamFailBanner() {
    vidEl!.dataset.streamFailed = "0"
    vidEl!.dataset.fallbackErrShown = "0"
    deps.onStreamClear?.("stream_fallback")
  }
  function onLoadedMetadata() {
    recovered = true
    vidEl!.dataset.streamFailed = "0"
    clearStallTimer()
    clearRetryTimer()
  }
  function onCanPlay() {
    recovered = true
    clearAllTimers()
    clearStreamFailBanner()
  }
  function armStallTimer() {
    clearStallTimer()
    stallTimer = setTimeout(() => {
      stallTimer = null
      if (!vidEl!.isConnected) {
        clearAllTimers()
        return
      }
      if (vidEl!.readyState === 0 && !recovered) {
        vidEl!.dataset.streamFailed = "1"
        triggerFallback("metadata_timeout")
      }
    }, stallTimeoutMs)
  }
  function armPlaybackStallTimer() {
    clearPlaybackStallTimer()
    if (!vidEl!.isConnected || vidEl!.paused || vidEl!.ended || inflight) return
    stallRefTime = Number(vidEl!.currentTime) || 0
    stallRefBuffered = getBufferedEnd()
    playbackStallTimer = setTimeout(() => {
      playbackStallTimer = null
      if (!vidEl!.isConnected || vidEl!.paused || vidEl!.ended) {
        disarmPlaybackStall()
        return
      }
      const curTime = Number(vidEl!.currentTime) || 0
      const curBuf = getBufferedEnd()
      if (curTime > stallRefTime + 0.05 || curBuf > stallRefBuffered + 0.05) {
        if (playbackWaiting || Number(vidEl!.readyState) <= 2) armPlaybackStallTimer()
        else disarmPlaybackStall()
        return
      }
      if (playbackWaiting || Number(vidEl!.readyState) <= 2) {
        vidEl!.dataset.streamFailed = "1"
        triggerFallback("playback_stall")
      }
    }, stallTimeoutMs)
  }
  function onPlaybackWaiting() {
    if (!vidEl!.isConnected || vidEl!.paused || vidEl!.ended) return
    playbackWaiting = true
    if (!playbackStallTimer) armPlaybackStallTimer()
  }
  function onPlaybackProgress() {
    if (playbackWaiting && getBufferedEnd() > stallRefBuffered + 0.05) armPlaybackStallTimer()
  }
  function onTimeUpdate() {
    const curTime = Number(vidEl!.currentTime) || 0
    if (curTime > stallRefTime + 0.05) {
      if (Number(vidEl!.readyState) >= 3) disarmPlaybackStall()
      else if (playbackWaiting) armPlaybackStallTimer()
    }
  }
  function swapSourcePreservingPosition(nextUrl: string) {
    const prevTime = Number(vidEl!.currentTime) || 0
    const wasPaused = Boolean(vidEl!.paused)
    recovered = false
    vidEl!.dataset.src = nextUrl
    vidEl!.src = nextUrl
    if (prevTime > 0) {
      const onMeta = () => {
        vidEl!.removeEventListener("loadedmetadata", onMeta)
        try {
          vidEl!.currentTime = prevTime
        } catch {
          /* ignore */
        }
      }
      vidEl!.addEventListener("loadedmetadata", onMeta)
    }
    armStallTimer()
    vidEl!.load()
    if (!wasPaused) {
      const p = vidEl!.play()
      if (p && typeof p.catch === "function") p.catch(() => {})
    }
  }
  function scheduleNextRetryOrFail(nextTry: number, reason: string) {
    if (!vidEl!.isConnected || recovered) return
    if (nextTry >= maxDirectRetries) {
      showStreamFailBanner()
      return
    }
    clearAllTimers()
    retryTimer = setTimeout(() => {
      retryTimer = null
      if (vidEl!.isConnected && !recovered) triggerFallback(reason)
    }, presignRetryDelayMs)
  }
  function triggerFallback(reason: string) {
    if (!vidEl!.isConnected) {
      clearAllTimers()
      return
    }
    if (reason === "metadata_timeout" && (recovered || Number(vidEl!.readyState) >= 1)) {
      clearStallTimer()
      return
    }
    if (reason === "playback_stall" && (vidEl!.paused || vidEl!.ended)) {
      disarmPlaybackStall()
      return
    }
    recovered = false
    vidEl!.dataset.streamFailed = "1"
    if (inflight) return
    clearAllTimers()
    const tries = Number(vidEl!.dataset.fallbackTries || "0")
    if (tries >= maxDirectRetries) {
      showStreamFailBanner()
      return
    }
    const nextTry = tries + 1
    vidEl!.dataset.fallbackTries = String(nextTry)
    inflight = true
    const seqAtCall = ++fallbackSeq
    deps
      .callPresign(sessionId, fileId)
      .then((res) => {
        if (seqAtCall !== fallbackSeq) return
        inflight = false
        if (!vidEl!.isConnected || recovered) {
          clearAllTimers()
          return
        }
        const nextUrl = res && typeof res.url === "string" ? res.url.trim() : ""
        if (!nextUrl) {
          scheduleNextRetryOrFail(nextTry, "empty_url")
          return
        }
        swapSourcePreservingPosition(nextUrl)
      })
      .catch(() => {
        if (seqAtCall !== fallbackSeq) return
        inflight = false
        if (recovered) {
          clearAllTimers()
          return
        }
        scheduleNextRetryOrFail(nextTry, "presign_error")
      })
  }

  vidEl._recoverWithNewProxyUrl = (newProxyUrl: string) => {
    if (!newProxyUrl || !vidEl.isConnected) return
    fallbackSeq += 1
    inflight = false
    clearAllTimers()
    vidEl.dataset.proxyUrl = newProxyUrl
    vidEl.dataset.fallbackTries = "0"
    vidEl.dataset.streamFailed = "0"
    vidEl.dataset.fallbackErrShown = "0"
    swapSourcePreservingPosition(newProxyUrl)
  }

  const onError = () => {
    vidEl.dataset.streamFailed = "1"
    triggerFallback("media_error")
  }

  vidEl.addEventListener("loadedmetadata", onLoadedMetadata)
  vidEl.addEventListener("canplay", onCanPlay)
  vidEl.addEventListener("canplaythrough", onCanPlay)
  vidEl.addEventListener("playing", onCanPlay)
  vidEl.addEventListener("waiting", onPlaybackWaiting)
  vidEl.addEventListener("stalled", onPlaybackWaiting)
  vidEl.addEventListener("progress", onPlaybackProgress)
  vidEl.addEventListener("timeupdate", onTimeUpdate)
  vidEl.addEventListener("pause", disarmPlaybackStall)
  vidEl.addEventListener("seeking", disarmPlaybackStall)
  vidEl.addEventListener("seeked", disarmPlaybackStall)
  vidEl.addEventListener("ended", disarmPlaybackStall)
  vidEl.addEventListener("emptied", disarmPlaybackStall)
  vidEl.addEventListener("error", onError)
  vidEl.onerror = onError
  armStallTimer()

  return () => {
    clearAllTimers()
    delete vidEl.dataset.fallbackWired
    delete vidEl._recoverWithNewProxyUrl
    vidEl.removeEventListener("loadedmetadata", onLoadedMetadata)
    vidEl.removeEventListener("canplay", onCanPlay)
    vidEl.removeEventListener("canplaythrough", onCanPlay)
    vidEl.removeEventListener("playing", onCanPlay)
    vidEl.removeEventListener("waiting", onPlaybackWaiting)
    vidEl.removeEventListener("stalled", onPlaybackWaiting)
    vidEl.removeEventListener("progress", onPlaybackProgress)
    vidEl.removeEventListener("timeupdate", onTimeUpdate)
    vidEl.removeEventListener("pause", disarmPlaybackStall)
    vidEl.removeEventListener("seeking", disarmPlaybackStall)
    vidEl.removeEventListener("seeked", disarmPlaybackStall)
    vidEl.removeEventListener("ended", disarmPlaybackStall)
    vidEl.removeEventListener("emptied", disarmPlaybackStall)
    vidEl.removeEventListener("error", onError)
    if (vidEl.onerror === onError) vidEl.onerror = null
  }
}

export function syncVideoProxyUrl(vidEl: FallbackVideoElement | null, nextProxyUrl?: string | null): void {
  if (!vidEl || !nextProxyUrl) return
  const prevProxyUrl = vidEl.dataset.proxyUrl || ""
  if (prevProxyUrl === nextProxyUrl) return
  vidEl.dataset.proxyUrl = nextProxyUrl
  const unhealthy =
    Boolean(vidEl.error) ||
    vidEl.dataset.streamFailed === "1" ||
    vidEl.dataset.fallbackErrShown === "1" ||
    Number(vidEl.readyState) === 0
  if (unhealthy && typeof vidEl._recoverWithNewProxyUrl === "function") {
    vidEl._recoverWithNewProxyUrl(nextProxyUrl)
  }
}
