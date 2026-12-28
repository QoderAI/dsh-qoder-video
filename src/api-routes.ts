/**
 * Host HTTP API, Studio HTML, Streaming Asset Staging, and HTTP 206 Range Media
 * Proxy routes (`/api/qoder-video/*`) mounted onto `ctx.connection.fetch`.
 *
 * Every route sits inside DeepSeek Harness's cookie-authenticated same-origin
 * connection fence (`ctx.connection.fetch`), so `<video>` / `<img>` Range
 * streaming, large 500 MiB media staging, and Studio JSON-RPC calls require
 * zero external loopback ports, zero CORS headers, and never expose `QODER_PAT`
 * or `QODER_SA_KEY` to the browser.
 *
 * @module dsh-qoder-video/api-routes
 */

import {
  MEDIA_ROUTE_PATH,
  RPC_ROUTE_PATH,
  SAMPLE_ROUTE_PATH,
  STAGE_ROUTE_PATH,
  STUDIO_ROUTE_PATH,
} from './constants.ts'
import { AppError, type VideoCoreInstance } from './video-core.ts'

export interface VideoApiHandlers {
  readonly paths: {
    readonly studio: string
    readonly rpc: string
    readonly media: string
    readonly stage: string
    readonly sample: string
  }
  readonly handleStudio: (req: Request) => Promise<Response>
  readonly handleRpc: (req: Request) => Promise<Response>
  readonly handleMedia: (req: Request) => Promise<Response>
  readonly handleStage: (req: Request) => Promise<Response>
  readonly handleSample: (req: Request) => Promise<Response>
}

function jsonResponse(status: number, data: unknown): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  })
}

function rpcFailurePayload(code: string, message: string) {
  return {
    isError: true,
    content: [{ type: 'text', text: message }],
    structuredContent: {
      ok: false,
      error: { code, message },
    },
  }
}

export function createVideoApiHandlers(core: VideoCoreInstance): VideoApiHandlers {
  const handleStudio = async (_req: Request): Promise<Response> => {
    try {
      const html = core.readStudioHtml()
      return new Response(html, {
        status: 200,
        headers: {
          'content-type': 'text/html; charset=utf-8',
          'cache-control': 'no-store',
        },
      })
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : String(error)
      return new Response(`Failed to load Qoder Video Studio UI: ${msg}`, {
        status: 500,
        headers: { 'content-type': 'text/plain; charset=utf-8' },
      })
    }
  }

  const handleRpc = async (req: Request): Promise<Response> => {
    let body: Record<string, unknown>
    try {
      const parsed = await req.json()
      if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
        return jsonResponse(400, rpcFailurePayload('video/bad-request', 'RPC body must be a JSON object'))
      }
      body = parsed as Record<string, unknown>
    } catch {
      return jsonResponse(400, rpcFailurePayload('video/bad-json', 'Invalid JSON request body'))
    }

    const name = typeof body.name === 'string' ? body.name.trim() : ''
    if (!name) {
      return jsonResponse(400, rpcFailurePayload('video/bad-request', 'Missing tool name'))
    }

    const rawArgs = body.arguments
    if (
      rawArgs !== undefined &&
      (typeof rawArgs !== 'object' || rawArgs === null || Array.isArray(rawArgs))
    ) {
      return jsonResponse(400, rpcFailurePayload('video/bad-request', 'Tool arguments must be a JSON object'))
    }

    try {
      const result = await core.callTool(name, (rawArgs as Record<string, unknown> | undefined) ?? {})
      return jsonResponse(200, result)
    } catch (error: unknown) {
      const code = error instanceof AppError ? error.code : 'video/internal'
      const message = error instanceof Error ? error.message : String(error)
      return jsonResponse(200, rpcFailurePayload(code, message))
    }
  }

  const handleMedia = async (req: Request): Promise<Response> => {
    return core.serveMediaFetch(req)
  }

  const handleStage = async (req: Request): Promise<Response> => {
    return core.serveStageFetch(req)
  }

  const handleSample = async (req: Request): Promise<Response> => {
    return core.serveSampleFetch(req)
  }

  return {
    paths: {
      studio: STUDIO_ROUTE_PATH,
      rpc: RPC_ROUTE_PATH,
      media: MEDIA_ROUTE_PATH,
      stage: STAGE_ROUTE_PATH,
      sample: SAMPLE_ROUTE_PATH,
    },
    handleStudio,
    handleRpc,
    handleMedia,
    handleStage,
    handleSample,
  }
}
