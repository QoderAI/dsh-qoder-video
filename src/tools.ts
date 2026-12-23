/**
 * First-party typed DeepSeek Harness tools (`video_create`, `video_status`,
 * `video_revise`, `video_download`, `video_list`, `video_cancel`) registered
 * onto `ctx.tools` so DeepSeek can create, monitor, live-steer, revise, and
 * download Qoder Cloud dynamic videos directly from any main DSH conversation.
 *
 * Main-Session Native Enhancements:
 *   - Resolves relative `assets` and `dir` / `output_dir` paths against the
 *     calling DSH session's `workingDirectory` (`ctx.workingDirectory`).
 *   - Automatically forwards images & files pasted/attached in the latest user
 *     chat message (`use_chat_attachments: true` by default) via `ctx.attachments`.
 *   - Supports cooperative single-call waiting (`wait: true` on `video_create` /
 *     `video_revise`, and `wait_seconds` on `video_status`) obeying `exec.signal`,
 *     auto-downloading the delivered MP4 & cover PNG so the main-session model
 *     can immediately call `present` to display a native Deliverable Card.
 *
 * @module dsh-qoder-video/tools
 */

import { existsSync } from 'node:fs'
import { isAbsolute, resolve } from 'node:path'
import type { Context } from '@deepseek-ai/cordis'
import { defineTool, type ToolDefinition } from '@deepseek-ai/dsh-tools'
import type { VideoCoreInstance, VideoJobView } from './video-core.ts'

export const VIDEO_CREATE_TOOL = 'video_create'
export const VIDEO_STATUS_TOOL = 'video_status'
export const VIDEO_REVISE_TOOL = 'video_revise'
export const VIDEO_DOWNLOAD_TOOL = 'video_download'
export const VIDEO_LIST_TOOL = 'video_list'
export const VIDEO_CANCEL_TOOL = 'video_cancel'

export interface VideoToolsOptions {
  readonly ctx?: Context | undefined
  /** Poll interval in milliseconds when `wait: true` is used (default `12000`). */
  readonly waitPollIntervalMs?: number | undefined
}

const VIDEO_MODEL_ENUM = [
  'video_happywan_prime',
  'video_happywan',
  'video_wan',
  'video_wan_prime',
  'auto',
] as const

const RESOLUTION_ENUM = ['1080P', '720P', '480P'] as const
const ASPECT_ENUM = ['16:9', '9:16', '1:1'] as const
const FPS_ENUM = [24, 30, 60] as const
const MOTION_MODE_ENUM = [
  'auto',
  'ai_videogen',
  'clip_edit',
  'frame_sequence',
  'motion_graphics',
] as const

function sessionCwdOf(ctx: Context | undefined, callerAgent: unknown): string | undefined {
  const session = (callerAgent as { session?: unknown } | undefined)?.session
  if (session !== undefined && ctx !== undefined) {
    const wd = (ctx as unknown as { get(name: string): { get?(s: unknown): unknown } | undefined }).get('workingDirectory')
    const fromService = wd?.get?.(session)
    if (typeof fromService === 'string' && fromService.trim().length > 0) return fromService
  }
  const headerCwd = (session as { header?: { cwd?: unknown } } | undefined)?.header?.cwd
  if (typeof headerCwd === 'string' && headerCwd.trim().length > 0) return headerCwd
  return undefined
}

function resolveSessionRelativePath(rawPath: string, sessionCwd: string | undefined): string {
  const trimmed = rawPath.trim()
  if (!trimmed || !sessionCwd) return rawPath
  if (
    isAbsolute(trimmed) ||
    trimmed.startsWith('~') ||
    trimmed.startsWith('/data/inputs/') ||
    /^file:\/\//iu.test(trimmed)
  ) {
    return rawPath
  }
  const candidate = resolve(sessionCwd, trimmed)
  return existsSync(candidate) ? candidate : rawPath
}

function resolveSessionTargetDir(rawDir: string | undefined, sessionCwd: string | undefined): string | undefined {
  if (!rawDir || !rawDir.trim()) return undefined
  const trimmed = rawDir.trim()
  if (isAbsolute(trimmed)) return trimmed
  if (sessionCwd) return resolve(sessionCwd, trimmed)
  return resolve(trimmed)
}

async function readAllBytes(chunks: AsyncIterable<Uint8Array>): Promise<Buffer> {
  const parts: Buffer[] = []
  for await (const chunk of chunks) {
    parts.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
  }
  return Buffer.concat(parts)
}

/**
 * Extract durable image & file attachments from the latest `user` message of
 * the calling DSH main session and stage them into `STAGE_DIR` for cloud mount.
 */
async function stageChatAttachmentsFromSession(
  ctx: Context | undefined,
  callerAgent: unknown,
  core: VideoCoreInstance,
  signal: AbortSignal,
): Promise<string[]> {
  if (!ctx || !callerAgent) return []
  const session = (callerAgent as {
    session?: { deriveMessages?(): readonly { role?: string; content?: unknown }[] }
  }).session
  if (typeof session?.deriveMessages !== 'function') return []

  const attachments = (ctx as unknown as {
    get(name: string): {
      readImage?(ref: any, sig?: AbortSignal): Promise<{ data: Uint8Array; ref: { mediaType?: string; name?: string } }>
      readFileStream?(ref: any, sig?: AbortSignal): AsyncIterable<Uint8Array>
    } | undefined
  }).get('attachments')
  if (!attachments) return []

  let messages: readonly { role?: string; content?: unknown }[] = []
  try {
    messages = session.deriveMessages()
  } catch {
    return []
  }

  let latestUserBlocks: readonly Record<string, any>[] | undefined
  for (let i = messages.length - 1; i >= 0; i--) {
    const msg = messages[i]
    if (msg?.role === 'user' && Array.isArray(msg.content)) {
      latestUserBlocks = msg.content as readonly Record<string, any>[]
      break
    }
  }
  if (!latestUserBlocks || latestUserBlocks.length === 0) return []

  const stagedPaths: string[] = []
  let imgIdx = 0
  let fileIdx = 0

  for (const block of latestUserBlocks) {
    signal.throwIfAborted()
    if (block?.type === 'image' && block.offloaded !== true && block.attachment && typeof attachments.readImage === 'function') {
      try {
        const stored = await attachments.readImage(block.attachment, signal)
        imgIdx += 1
        const ext = String(stored.ref?.mediaType ?? 'image/png').split('/')[1]?.replace(/[^a-z0-9]/giu, '') || 'png'
        const filename = String(block.attachment.name || stored.ref?.name || `chat-image-${imgIdx}.${ext}`)
        const b64 = Buffer.from(stored.data).toString('base64')
        const { value } = await core.invokeTool<{ staged_path: string }>('video_stage_asset', {
          filename,
          data_base64: b64,
        })
        if (value?.staged_path) stagedPaths.push(value.staged_path)
      } catch {
        if (signal.aborted) throw signal.reason ?? new Error('Aborted')
      }
    } else if (block?.type === 'file' && block.attachment && typeof attachments.readFileStream === 'function') {
      try {
        const buf = await readAllBytes(attachments.readFileStream(block.attachment, signal))
        if (buf.byteLength === 0) continue
        fileIdx += 1
        const filename = String(block.attachment.name || `chat-file-${fileIdx}.bin`)
        const { value } = await core.invokeTool<{ staged_path: string }>('video_stage_asset', {
          filename,
          data_base64: buf.toString('base64'),
        })
        if (value?.staged_path) stagedPaths.push(value.staged_path)
      } catch {
        if (signal.aborted) throw signal.reason ?? new Error('Aborted')
      }
    }
  }

  return stagedPaths
}

function abortableSleep(ms: number, signal: AbortSignal): Promise<void> {
  if (signal.aborted) return Promise.reject(signal.reason ?? new Error('Aborted'))
  return new Promise<void>((resolveSleep, rejectSleep) => {
    const onAbort = () => {
      clearTimeout(timer)
      rejectSleep(signal.reason ?? new Error('Aborted'))
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort)
      resolveSleep()
    }, ms)
    timer.unref?.()
    signal.addEventListener('abort', onAbort, { once: true })
  })
}

interface DownloadedInfo {
  readonly latestVideoPath: string | null
  readonly coverImagePath: string | null
  readonly savedFiles: readonly string[]
  readonly downloadSummary?: string | undefined
}

function summarizeJobResult(job: VideoJobView, summaryText: string, dl?: DownloadedInfo) {
  const fullSummary = dl?.downloadSummary
    ? `${summaryText}\n${dl.downloadSummary}`
    : summaryText
  return {
    sessionId: String(job.session_id ?? ''),
    status: String(job.status ?? 'unknown'),
    title: String(job.title ?? ''),
    stageLabel: job.stage?.label ? String(job.stage.label) : '',
    creditsUsed: typeof job.credits_used === 'number' && Number.isFinite(job.credits_used)
      ? job.credits_used
      : null,
    artifactNames: Array.isArray(job.artifacts)
      ? job.artifacts.map(a => String(a.filename ?? ''))
      : [],
    latestVideoPath: dl?.latestVideoPath ?? null,
    coverImagePath: dl?.coverImagePath ?? null,
    savedFiles: dl ? [...dl.savedFiles] : [],
    demo: Boolean(job.demo),
    summary: fullSummary,
  }
}

const JOB_SUMMARY_OUTPUT_SCHEMA = {
  type: 'object' as const,
  additionalProperties: false,
  properties: {
    sessionId: { type: 'string' as const, required: true as const },
    status: { type: 'string' as const, required: true as const },
    title: { type: 'string' as const, required: true as const },
    stageLabel: { type: 'string' as const, required: true as const },
    creditsUsed: {
      oneOf: [{ type: 'number' as const }, { type: 'null' as const }] as const,
      required: true as const,
    },
    artifactNames: {
      type: 'array' as const,
      items: { type: 'string' as const },
      required: true as const,
    },
    latestVideoPath: {
      oneOf: [{ type: 'string' as const }, { type: 'null' as const }] as const,
      required: true as const,
    },
    coverImagePath: {
      oneOf: [{ type: 'string' as const }, { type: 'null' as const }] as const,
      required: true as const,
    },
    savedFiles: {
      type: 'array' as const,
      items: { type: 'string' as const },
      required: true as const,
    },
    demo: { type: 'boolean' as const, required: true as const },
    summary: { type: 'string' as const, required: true as const },
  },
}

async function waitForCompletionAndDownload(
  core: VideoCoreInstance,
  initialJob: VideoJobView,
  initialText: string,
  opts: {
    readonly pollIntervalMs: number
    readonly maxWaitMs: number
    readonly outputDir?: string | undefined
    readonly autoDownload: boolean
    readonly allowAutoResume: boolean
    readonly signal: AbortSignal
  },
) {
  let job = initialJob
  let text = initialText
  const deadline = Date.now() + opts.maxWaitMs

  while (job.status === 'running' && Date.now() < deadline) {
    const remaining = deadline - Date.now()
    if (remaining <= 0) break
    await abortableSleep(Math.min(opts.pollIntervalMs, remaining), opts.signal)
    const polled = await core.invokeTool<VideoJobView>('video_status', {
      session_id: job.session_id,
      allow_auto_resume: opts.allowAutoResume,
    })
    job = polled.value
    text = polled.text
  }

  let dlInfo: DownloadedInfo | undefined
  if (opts.autoDownload && job.status === 'done' && !job.demo && (job.artifacts?.length ?? 0) > 0) {
    try {
      let dlRes = await core.invokeTool<{
        status?: string
        dir?: string
        latest?: string | null
        saved?: readonly { filename: string; path: string }[]
      }>('video_download', {
        session_id: job.session_id,
        ...(opts.outputDir ? { dir: opts.outputDir } : {}),
      })
      while (dlRes.value.status === 'downloading' && Date.now() < deadline) {
        await abortableSleep(Math.min(4_000, Math.max(500, deadline - Date.now())), opts.signal)
        dlRes = await core.invokeTool('video_download', {
          session_id: job.session_id,
          ...(opts.outputDir ? { dir: opts.outputDir } : {}),
        })
      }
      const saved = Array.isArray(dlRes.value.saved) ? dlRes.value.saved : []
      const coverHit = saved.find(s => /cover.*\.(png|jpe?g|webp)$/iu.test(s.filename))
        ?? saved.find(s => /\.(png|jpe?g|webp)$/iu.test(s.filename))
      dlInfo = {
        latestVideoPath: dlRes.value.latest ? String(dlRes.value.latest) : null,
        coverImagePath: coverHit?.path ? String(coverHit.path) : null,
        savedFiles: saved.map(s => String(s.path)),
        downloadSummary: dlRes.text,
      }
    } catch {
      // Non-fatal: caller can still call video_download explicitly
    }
  }

  return summarizeJobResult(job, text, dlInfo)
}

export function createQoderVideoTools(
  core: VideoCoreInstance,
  options: VideoToolsOptions = {},
): ToolDefinition[] {
  const defaultPollMs = Math.max(20, options.waitPollIntervalMs ?? 12_000)

  const videoCreate = defineTool({
    name: VIDEO_CREATE_TOOL,
    description: [
      'Create a dynamic MP4 video in the cloud via Qoder Cloud Agents (`VideoGen` default `HappyWan-Prime` `video_happywan_prime` + `ImageGen` + `video-shotcraft` + `HyperFrames` + `FFmpeg`).',
      'In a main DSH conversation, set `wait: true` (recommended unless the user wants non-blocking background execution) to cooperatively wait for cloud rendering in a single call and auto-download `latestVideoPath` locally (which you can then pass to `present` to display a clickable Deliverable Card in chat!).',
      'Images/files attached by the user in the latest chat message are automatically forwarded (`use_chat_attachments: true` by default), and relative paths in `assets` resolve against the session working directory.',
      'HappyWan Golden Prompt Formula: `[Shot Scale & Single Clear Camera Trajectory] + [Subject & Immutable Material/Wardrobe/Traits or [Image N]] + [Core Action & Time-Coded Beats] + [Scene & Physical Lighting] + [Lens Focal Length] + Sound: [Quoted Spoken Dialogue "..." + Concrete Foley/Ambience + Music or "no music"]`.',
    ].join(' '),
    parameters: {
      prompt: {
        type: 'string',
        required: true,
        description: 'Structured video storyboard brief: core subject, shot-by-shot or time-coded camera moves, action beats, dialogue/sound cues, on-screen copy, and visual tone.',
      },
      title: {
        type: 'string',
        description: 'Optional concise video project title (up to 80 chars).',
      },
      video_model: {
        type: 'string',
        enum: VIDEO_MODEL_ENUM,
        description: 'VideoGen model: `video_happywan_prime` (default, high-speed 45s omni-reference), `video_happywan`, `video_wan` (Wan 3.0), `video_wan_prime`, or `auto`.',
      },
      model: {
        type: 'string',
        description: 'Optional director chat model ID. Omit to use the current account\'s available default. See /qoder-video models --refresh.',
      },
      resolution: {
        type: 'string',
        enum: RESOLUTION_ENUM,
        description: 'Output resolution tier: `720P` (default HD balanced), `1080P` (Full HD), or `480P` (fast draft).',
      },
      aspect_ratio: {
        type: 'string',
        enum: ASPECT_ENUM,
        description: 'Aspect ratio: `16:9` (default landscape), `9:16` (vertical Vlog/Shorts), or `1:1` (square).',
      },
      fps: {
        type: 'integer',
        enum: FPS_ENUM,
        description: 'Target frame rate: `24` (cinema), `30` (default), or `60` (high-fps UI motion).',
      },
      duration_seconds: {
        type: 'integer',
        description: 'Target video duration in seconds (3 to 180; defaults to 15 seconds when unspecified).',
      },
      motion_mode: {
        type: 'string',
        enum: MOTION_MODE_ENUM,
        description: 'Pipeline mode: `auto` (VideoGen + ShotCraft hybrid), `ai_videogen` (VideoGen-led footage & omni-reference), `clip_edit`, `frame_sequence`, or `motion_graphics`.',
      },
      style: {
        type: 'string',
        description: 'Optional visual style note (e.g. cinematic film, Apple minimal keynote, tactile product macro).',
      },
      language: {
        type: 'string',
        description: 'Optional on-screen subtitle/copy language (defaults to matching prompt language).',
      },
      assets: {
        type: 'array',
        items: { type: 'string' },
        description: 'Optional local file paths (relative to session working directory or absolute; up to 24 images, reference videos, logos, or audio clips) mounted to `/data/inputs` in the cloud sandbox.',
      },
      use_chat_attachments: {
        type: 'boolean',
        description: 'Automatically stage and mount images/files attached by the user in the latest main-chat message (default `true`).',
      },
      skills: {
        type: 'array',
        items: { type: 'string' },
        description: 'Optional skill IDs to attach (e.g. `["builtin:video-shotcraft"]` for cinematic camera recipes & UI motion curves).',
      },
      wait: {
        type: 'boolean',
        description: 'When true, cooperatively wait for cloud rendering to finish (~2–8 min, honoring Stop/cancellation) and auto-download the MP4 to `latestVideoPath`. Set false for instant background submission.',
      },
      output_dir: {
        type: 'string',
        description: 'Optional local directory (relative to session working directory or absolute) where deliverables are saved when `wait: true` (defaults to `~/Movies/Qoder Video/<session_id>/`).',
      },
      max_credit_cost: {
        type: 'string',
        description: 'Optional credit cap for this cloud video session.',
      },
    },
    output: {
      schema: JOB_SUMMARY_OUTPUT_SCHEMA,
      render(_args, value) {
        const v = value as ReturnType<typeof summarizeJobResult>
        return [{ type: 'text', text: v.summary }]
      },
    },
    isConcurrencySafe() {
      return true
    },
    async execute(args, exec) {
      const typed = args as Record<string, any>
      const cwd = sessionCwdOf(options.ctx, exec?.agent)
      const explicitAssets = Array.isArray(typed.assets)
        ? typed.assets.map((p: unknown) => resolveSessionRelativePath(String(p ?? ''), cwd))
        : []
      const chatAssets = typed.use_chat_attachments !== false && exec?.signal
        ? await stageChatAttachmentsFromSession(options.ctx, exec?.agent, core, exec.signal)
        : []
      const mergedAssets = [...chatAssets, ...explicitAssets]

      const forwardArgs: Record<string, unknown> = { ...typed }
      delete forwardArgs.wait
      delete forwardArgs.output_dir
      delete forwardArgs.use_chat_attachments
      if (mergedAssets.length > 0) forwardArgs.assets = mergedAssets
      if (
        forwardArgs.resume_only === true &&
        (typeof forwardArgs.instruction !== 'string' || !forwardArgs.instruction.trim())
      ) {
        forwardArgs.instruction = '请基于当前 /data/work 中已有工程与已生成镜头继续完成视频制作并交付成片。'
      }

      const { value, text } = await core.invokeTool<VideoJobView>('video_create', forwardArgs)
      if (typed.wait === true && exec?.signal) {
        return waitForCompletionAndDownload(core, value, text, {
          pollIntervalMs: defaultPollMs,
          maxWaitMs: 20 * 60_000,
          outputDir: resolveSessionTargetDir(typed.output_dir as string | undefined, cwd),
          autoDownload: true,
          allowAutoResume: true,
          signal: exec.signal,
        })
      }
      return summarizeJobResult(value, text)
    },
  })

  const videoStatus = defineTool({
    name: VIDEO_STATUS_TOOL,
    description: 'Check live cloud rendering status, 1/4–4/4 production stage, cumulative Credits consumed, per-shot tool progress, and delivered MP4 artifacts for a `video_create` session_id. Pass `wait_seconds` (e.g. 30–180) to wait cooperatively before returning instead of tight-loop polling.',
    parameters: {
      session_id: {
        type: 'string',
        required: true,
        description: 'The `sessionId` (`sess_...`) returned by `video_create`.',
      },
      wait_seconds: {
        type: 'integer',
        description: 'Optional cooperative wait budget in seconds (1 to 600). Polls internally until done or `wait_seconds` elapses so you do not need repeated polling calls.',
      },
      prefer_cache: {
        type: 'boolean',
        description: 'If true and the job is already completed in local cache, return immediately without re-fetching events.',
      },
      allow_auto_resume: {
        type: 'boolean',
        description: 'Allow automatic transient-stream-drop recovery on active polls (default false = read-only query; automatically enabled during cooperative `wait_seconds` / `wait: true` polls).',
      },
    },
    output: {
      schema: JOB_SUMMARY_OUTPUT_SCHEMA,
      render(_args, value) {
        const v = value as ReturnType<typeof summarizeJobResult>
        return [{ type: 'text', text: v.summary }]
      },
    },
    isConcurrencySafe() {
      return true
    },
    async execute(args, exec) {
      const typed = args as { session_id: string; wait_seconds?: number; prefer_cache?: boolean; allow_auto_resume?: boolean }
      const waitSec = typeof typed.wait_seconds === 'number' && Number.isFinite(typed.wait_seconds)
        ? Math.min(600, Math.max(0, Math.floor(typed.wait_seconds)))
        : 0
      const effectiveAutoResume = typed.allow_auto_resume !== undefined
        ? typed.allow_auto_resume
        : waitSec > 0
      const { value, text } = await core.invokeTool<VideoJobView>('video_status', {
        session_id: typed.session_id,
        ...(typed.prefer_cache !== undefined ? { prefer_cache: typed.prefer_cache } : {}),
        ...(typed.allow_auto_resume !== undefined || waitSec > 0
          ? { allow_auto_resume: effectiveAutoResume }
          : {}),
      })
      if (waitSec > 0 && value.status === 'running' && exec?.signal) {
        return waitForCompletionAndDownload(core, value, text, {
          pollIntervalMs: Math.min(defaultPollMs, Math.max(1_000, waitSec * 1_000)),
          maxWaitMs: waitSec * 1_000,
          autoDownload: false,
          allowAutoResume: effectiveAutoResume,
          signal: exec.signal,
        })
      }
      return summarizeJobResult(value, text)
    },
  })

  const videoRevise = defineTool({
    name: VIDEO_REVISE_TOOL,
    description: 'Steer a running cloud video job live (`busy_mode: "steer"`, zero restart), set `interrupt: true` to stop the active step and pivot immediately, set `resume_only: true` to continue a failed or cancelled session in place reusing existing `/data/work` shots, or revise a completed MP4 producing `-v2.mp4` / `-v3.mp4`. Set `wait: true` to wait for completion and auto-download.',
    parameters: {
      session_id: {
        type: 'string',
        required: true,
        description: 'Target video job `session_id`.',
      },
      instruction: {
        type: 'string',
        description: 'Steering note or editorial revision instruction (optional when `resume_only: true` or when attaching `assets`).',
      },
      resume_only: {
        type: 'boolean',
        description: 'When true, resume a failed or cancelled session in place only if it is idle, reusing completed shots in `/data/work` (do not combine with `interrupt: true`).',
      },
      interrupt: {
        type: 'boolean',
        description: 'When true on a running job, immediately cancel the current long-running shot/step and pivot to the new direction (default false = non-disruptive live steer).',
      },
      video_model: {
        type: 'string',
        enum: VIDEO_MODEL_ENUM,
        description: 'Optional new VideoGen model for subsequent shots.',
      },
      model: {
        type: 'string',
        description: 'Optional new director LLM model ID.',
      },
      resolution: {
        type: 'string',
        enum: RESOLUTION_ENUM,
        description: 'Optional updated resolution tier (`1080P` / `720P` / `480P`).',
      },
      assets: {
        type: 'array',
        items: { type: 'string' },
        description: 'Optional additional local media files (relative to session working directory or absolute) to mount into `/data/inputs`.',
      },
      use_chat_attachments: {
        type: 'boolean',
        description: 'When true, also mount images/files attached by the user in the latest main-chat message (default `false` on revise unless set true).',
      },
      skills: {
        type: 'array',
        items: { type: 'string' },
        description: 'Optional updated skill IDs.',
      },
      wait: {
        type: 'boolean',
        description: 'When true, cooperatively wait until the revised MP4 finishes rendering and auto-download `latestVideoPath`.',
      },
      output_dir: {
        type: 'string',
        description: 'Optional local target directory when `wait: true`.',
      },
    },
    output: {
      schema: JOB_SUMMARY_OUTPUT_SCHEMA,
      render(_args, value) {
        const v = value as ReturnType<typeof summarizeJobResult>
        return [{ type: 'text', text: v.summary }]
      },
    },
    isConcurrencySafe() {
      return false
    },
    async execute(args, exec) {
      const typed = args as Record<string, any>
      const cwd = sessionCwdOf(options.ctx, exec?.agent)
      const explicitAssets = Array.isArray(typed.assets)
        ? typed.assets.map((p: unknown) => resolveSessionRelativePath(String(p ?? ''), cwd))
        : []
      const chatAssets = typed.use_chat_attachments === true && exec?.signal
        ? await stageChatAttachmentsFromSession(options.ctx, exec?.agent, core, exec.signal)
        : []
      const mergedAssets = [...chatAssets, ...explicitAssets]

      const forwardArgs: Record<string, unknown> = { ...typed }
      delete forwardArgs.wait
      delete forwardArgs.output_dir
      delete forwardArgs.use_chat_attachments
      if (mergedAssets.length > 0) forwardArgs.assets = mergedAssets
      if (
        forwardArgs.resume_only === true &&
        (typeof forwardArgs.instruction !== 'string' || !forwardArgs.instruction.trim())
      ) {
        forwardArgs.instruction = '请基于当前 /data/work 中已有工程与已生成镜头继续完成视频制作并交付成片。'
      }

      const { value, text } = await core.invokeTool<VideoJobView>('video_revise', forwardArgs)
      if (typed.wait === true && exec?.signal) {
        return waitForCompletionAndDownload(core, value, text, {
          pollIntervalMs: defaultPollMs,
          maxWaitMs: 20 * 60_000,
          outputDir: resolveSessionTargetDir(typed.output_dir as string | undefined, cwd),
          autoDownload: true,
          allowAutoResume: true,
          signal: exec.signal,
        })
      }
      return summarizeJobResult(value, text)
    },
  })

  const videoDownload = defineTool({
    name: VIDEO_DOWNLOAD_TOOL,
    description: 'Stream-download delivered MP4 video, cover PNG, frame workbench manifest, and project source ZIP to local disk (default `~/Movies/Qoder Video/<session_id>/`, or relative/absolute `dir`).',
    parameters: {
      session_id: {
        type: 'string',
        required: true,
        description: 'Completed video job `session_id`.',
      },
      file_id: {
        type: 'string',
        description: 'Optional single artifact `file_id` to save individually instead of downloading all deliverables.',
      },
      dir: {
        type: 'string',
        description: 'Optional custom local target directory (relative to session working directory or absolute path).',
      },
      only_video: {
        type: 'boolean',
        description: 'When true, download only video and cover image files (skip project source ZIP).',
      },
      background: {
        type: 'boolean',
        description: 'When true, start background download immediately and return progress.',
      },
      force_retry: {
        type: 'boolean',
        description: 'When true, abort any stalled transfer for the target file(s), refresh presigned URLs, and retry immediately.',
      },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          status: { type: 'string', required: true },
          dir: { type: 'string', required: true },
          latestVideoPath: {
            oneOf: [{ type: 'string' }, { type: 'null' }],
            required: true,
          },
          savedFiles: {
            type: 'array',
            items: { type: 'string' },
            required: true,
          },
          summary: { type: 'string', required: true },
        },
      },
      render(_args, value) {
        return [{ type: 'text', text: (value as { summary: string }).summary }]
      },
    },
    isConcurrencySafe() {
      return true
    },
    async execute(args, exec) {
      const typed = args as { session_id: string; dir?: string; only_video?: boolean; background?: boolean }
      const cwd = sessionCwdOf(options.ctx, exec?.agent)
      const resolvedDir = resolveSessionTargetDir(typed.dir, cwd)
      const { value, text } = await core.invokeTool<{
        status?: string
        dir?: string
        latest?: string | null
        saved?: readonly { path: string }[]
      }>('video_download', {
        ...typed,
        ...(resolvedDir ? { dir: resolvedDir } : {}),
      })
      return {
        status: String(value.status ?? 'done'),
        dir: String(value.dir ?? ''),
        latestVideoPath: value.latest ? String(value.latest) : null,
        savedFiles: Array.isArray(value.saved) ? value.saved.map(s => String(s.path)) : [],
        summary: text,
      }
    },
  })

  const videoList = defineTool({
    name: VIDEO_LIST_TOOL,
    description: 'List recent video creation jobs in the current Qoder Cloud workspace/region along with their status, resolution, and Credits consumed.',
    parameters: {
      limit: {
        type: 'integer',
        description: 'Maximum number of recent jobs to return (1 to 100, default 30).',
      },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          totalJobs: { type: 'integer', required: true },
          jobs: {
            type: 'array',
            required: true,
            items: {
              type: 'object',
              additionalProperties: false,
              properties: {
                sessionId: { type: 'string', required: true },
                title: { type: 'string', required: true },
                status: { type: 'string', required: true },
                resolution: { type: 'string', required: true },
              },
            },
          },
          summary: { type: 'string', required: true },
        },
      },
      render(_args, value) {
        return [{ type: 'text', text: (value as { summary: string }).summary }]
      },
    },
    isConcurrencySafe() {
      return true
    },
    async execute(args) {
      const { value, text } = await core.invokeTool<{
        total_jobs: number
        jobs: readonly VideoJobView[]
      }>('video_list', args as Record<string, unknown>)
      return {
        totalJobs: Number(value.total_jobs ?? 0),
        jobs: (value.jobs ?? []).map(j => ({
          sessionId: String(j.session_id),
          title: String(j.title ?? j.session_id),
          status: String(j.status ?? 'unknown'),
          resolution: String((j.spec as { resolution?: string } | undefined)?.resolution ?? '720P'),
        })),
        summary: text,
      }
    },
  })

  const videoCancel = defineTool({
    name: VIDEO_CANCEL_TOOL,
    description: 'Stop a running cloud video job immediately. Set `archive: true` to also archive the remote cloud session and remove it from local job history.',
    parameters: {
      session_id: {
        type: 'string',
        required: true,
        description: 'Target video job `session_id` to stop or archive.',
      },
      archive: {
        type: 'boolean',
        description: 'If true, also archive the Qoder Cloud session and delete it from the local job list.',
      },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          sessionId: { type: 'string', required: true },
          status: { type: 'string', required: true },
          archived: { type: 'boolean', required: true },
          summary: { type: 'string', required: true },
        },
      },
      render(_args, value) {
        return [{ type: 'text', text: (value as { summary: string }).summary }]
      },
    },
    isConcurrencySafe() {
      return false
    },
    async execute(args) {
      const { value, text } = await core.invokeTool<VideoJobView>('video_cancel', args as Record<string, unknown>)
      return {
        sessionId: String(value.session_id),
        status: String(value.status ?? 'cancelled'),
        archived: Boolean(value.archived),
        summary: text,
      }
    },
  })

  return [
    videoCreate,
    videoStatus,
    videoRevise,
    videoDownload,
    videoList,
    videoCancel,
  ]
}
