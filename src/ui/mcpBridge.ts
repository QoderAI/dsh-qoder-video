export const MCP_UI_PROTOCOL = "2026-01-26"
export const PLUGIN_APP_INFO = { name: "dsh-qoder-video", version: "0.2.1" }

export interface HostContextPayload {
  theme?: string
  locale?: string
  language?: string
  displayLanguage?: string
  i18n?: { locale?: string }
  displayMode?: string
  availableDisplayModes?: string[]
  timeZone?: string
  safeAreaInsets?: { left?: number; top?: number; right?: number; bottom?: number }
}

export interface BridgeHandlers {
  onHostContext?: (ctx: HostContextPayload) => void
  onToolInput?: (args: Record<string, unknown>) => void
  onToolResult?: (value: Record<string, unknown>) => void
}

let seq = 0
const pending = new Map<string, { resolve: (v: unknown) => void; reject: (e: Error) => void }>()
let listenersBound = false
const subscribers = new Set<BridgeHandlers>()

export function isEmbeddedIframe(): boolean {
  if (typeof window === "undefined") return false
  const params = new URLSearchParams(window.location.search)
  return window.parent !== window || params.get("embedded") === "1"
}

export function postToHost(message: Record<string, unknown>): void {
  if (typeof window === "undefined" || window.parent === window) return
  window.parent.postMessage({ jsonrpc: "2.0", ...message }, "*")
}

function ensureMessageListener(): void {
  if (listenersBound || typeof window === "undefined") return
  listenersBound = true
  window.addEventListener("message", (e: MessageEvent) => {
    if (e.source !== window.parent) return
    const m = e.data
    if (!m || m.jsonrpc !== "2.0") return
    if (m.method === undefined) {
      const p = pending.get(String(m.id))
      if (!p) return
      pending.delete(String(m.id))
      if (m.error) p.reject(new Error(m.error.message || "RPC error"))
      else p.resolve(m.result)
      return
    }
    if (m.method === "ui/notifications/host-context-changed" && m.params) {
      subscribers.forEach((h) => h.onHostContext?.(m.params))
    } else if (m.method === "ui/notifications/tool-input" && m.params) {
      const inArgs = (m.params.arguments || m.params) as Record<string, unknown>
      if (inArgs && typeof inArgs === "object") {
        subscribers.forEach((h) => h.onToolInput?.(inArgs))
      }
    } else if (m.method === "ui/notifications/tool-result" && m.params) {
      const sc = m.params.structuredContent?.value
      if (sc && typeof sc === "object") {
        subscribers.forEach((h) => h.onToolResult?.(sc as Record<string, unknown>))
      }
    }
    if (m.id !== undefined) postToHost({ id: m.id, result: {} })
  })
}

export function subscribeBridge(handlers: BridgeHandlers): () => void {
  ensureMessageListener()
  subscribers.add(handlers)
  return () => {
    subscribers.delete(handlers)
  }
}

export function isDshHost(): boolean {
  if (typeof window === "undefined") return false
  const params = new URLSearchParams(window.location.search)
  return params.get("host") === "dsh" || window.location.pathname.startsWith("/api/qoder-video/")
}

export async function rpc<T = unknown>(
  method: string,
  params: Record<string, unknown> = {},
  timeoutMs = 45000,
): Promise<T> {
  ensureMessageListener()
  const dshHost = isDshHost()
  if (typeof window === "undefined" || window.parent === window || dshHost) {
    if (dshHost && typeof window !== "undefined" && window.parent !== window && method === "ui/initialize") {
      postToHost({ id: "dsh-init", method, params })
    }
    if (method !== "tools/call") return {} as T
    const endpoint = dshHost ? "/api/qoder-video/rpc" : "/rpc"
    const resp = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params),
    })
    return (await resp.json()) as T
  }
  return new Promise<T>((resolve, reject) => {
    const id = `qv-${++seq}`
    const timer = setTimeout(() => {
      pending.delete(id)
      reject(new Error("Request timed out, please retry"))
    }, timeoutMs)
    pending.set(id, {
      resolve: (v) => {
        clearTimeout(timer)
        resolve(v as T)
      },
      reject: (e) => {
        clearTimeout(timer)
        reject(e)
      },
    })
    postToHost({ id, method, params })
  })
}

export type Recovery =
  | "director"
  | "video"
  | "credit"
  | "billing"
  | "confirm-credit"
  | "account"
  | "restart"
  | "retry-resume"
  | "retry-resume-changed"
export type ToolError = Error & {
  code?: string
  recovery?: Recovery
  modelId?: string
  partial?: boolean
  restartFrom?: string
}

export const LOCALIZED_TOOLS = new Set([
  "open_video_studio",
  "video_create",
  "video_status",
  "video_revise",
  "video_models",
  "video_skills",
  "video_skill_upload",
  "video_workbench_export",
  "video_cancel",
  "video_auth",
])

export async function callTool<T = unknown>(
  name: string,
  args: Record<string, unknown> = {},
  timeoutMs = 45000,
): Promise<T> {
  const activeLang = typeof document !== "undefined" ? document.documentElement?.lang : ""
  const resolvedLocale =
    activeLang === "en" ? "en" : activeLang === "ko" ? "ko-KR" : activeLang === "zh-HK" ? "zh-HK" : "zh"
  const input =
    LOCALIZED_TOOLS.has(name) && args.locale === undefined && activeLang
      ? { ...args, locale: resolvedLocale }
      : args
  const r = await rpc<{
    structuredContent?: { ok?: boolean; value?: T; error?: Partial<ToolError> }
  }>("tools/call", { name, arguments: input }, timeoutMs)
  if (r?.structuredContent?.ok) return r.structuredContent.value as T
  const failure = r?.structuredContent?.error
  const err = new Error(failure?.message || "Operation failed") as ToolError
  if (failure?.code) err.code = failure.code
  if (failure?.recovery) err.recovery = failure.recovery
  if (failure?.modelId) err.modelId = failure.modelId
  if (failure?.partial) err.partial = true
  if (failure?.restartFrom) err.restartFrom = failure.restartFrom
  throw err
}

export async function initializeMcpUi(): Promise<HostContextPayload | null> {
  ensureMessageListener()
  if (typeof window === "undefined" || window.parent === window) return null
  if (isDshHost()) {
    postToHost({
      id: "dsh-init",
      method: "ui/initialize",
      params: {
        protocolVersion: MCP_UI_PROTOCOL,
        appInfo: PLUGIN_APP_INFO,
        appCapabilities: { availableDisplayModes: ["fullscreen"] },
      },
    })
    return null
  }
  try {
    const init = await rpc<{ hostContext?: HostContextPayload }>(
      "ui/initialize",
      {
        protocolVersion: MCP_UI_PROTOCOL,
        appInfo: PLUGIN_APP_INFO,
        appCapabilities: { availableDisplayModes: ["inline", "fullscreen"] },
      },
      10000,
    )
    postToHost({ method: "ui/notifications/initialized", params: {} })
    return init?.hostContext ?? null
  } catch {
    return null
  }
}
