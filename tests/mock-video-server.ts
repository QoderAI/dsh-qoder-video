/**
 * Local offline mock Qoder Cloud Agents gateway (`/api/v1/cloud`) for testing
 * `dsh-qoder-video` end-to-end without external network calls.
 */

import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'

export interface MockSessionRecord {
  id: string
  title: string
  status: 'running' | 'idle' | 'terminated'
  agent_id: string
  environment_id: string
  metadata: Record<string, unknown>
  agentPatch?: Record<string, unknown>
  resources: { type: string; file_id: string; mount_path: string }[]
  postedBodies: Record<string, unknown>[]
  events: Record<string, unknown>[]
  usage: { total_credits: number }
  cancelCount: number
  archived: boolean
}

type MockReply = { status: number; body: unknown } | undefined

export interface MockVideoGateway {
  intercept?: ((method: string, path: string, request: {
    query: URLSearchParams
    headers: IncomingMessage['headers']
    json: () => Record<string, any>
  }) => MockReply | Promise<MockReply>) | undefined
  readonly baseURL: string
  readonly origin: string
  readonly token: string
  readonly environments: Record<string, unknown>[]
  readonly agents: Record<string, unknown>[]
  readonly skills: Record<string, unknown>[]
  readonly files: Map<string, { id: string; filename: string; bytes: Buffer }>
  readonly sessions: Map<string, MockSessionRecord>
  forceNextResource409: boolean
  failNextPresigned403: boolean
  presignRequestCount: number
  injectTransientDropForSession: string | null
  completeSessionWithDeliverables(sessionId: string, mp4Bytes?: Buffer): { mp4FileId: string; coverFileId: string; wbFileId: string }
  close(): Promise<void>
}

async function readRawBody(req: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = []
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
  }
  return Buffer.concat(chunks)
}

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(payload))
}

export async function startMockVideoGateway(expectedToken = 'pt-test-dsh-video-token', otherTokens: string[] = []): Promise<MockVideoGateway> {
  let seq = 0
  const nextId = (prefix: string) => `${prefix}_${String(++seq).padStart(4, '0')}`

  const environments: Record<string, unknown>[] = []
  const agents: Record<string, unknown>[] = []
  const skills: Record<string, unknown>[] = []
  const files = new Map<string, { id: string; filename: string; bytes: Buffer }>()
  const sessions = new Map<string, MockSessionRecord>()

  let origin = ''

  const state = {
    forceNextResource409: false,
    failNextPresigned403: false,
    presignRequestCount: 0,
    injectTransientDropForSession: null as string | null,
  }

  const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1')
    const pathname = url.pathname

    // Unauthenticated presigned file download endpoint supporting HTTP 200 & 206 Range!
    if (pathname.startsWith('/presigned/')) {
      if (state.failNextPresigned403) {
        state.failNextPresigned403 = false
        res.writeHead(403, { 'content-type': 'text/plain; charset=utf-8' })
        res.end('Presigned URL expired')
        return
      }
      const fid = decodeURIComponent(pathname.slice('/presigned/'.length))
      const entry = files.get(fid)
      if (!entry) {
        res.writeHead(404)
        res.end('Not found')
        return
      }
      const total = entry.bytes.byteLength
      const range = req.headers.range
      if (range) {
        const m = /^bytes=(\d+)-(\d*)$/u.exec(range)
        const start = m ? Number(m[1]) : 0
        const end = m && m[2] ? Math.min(total - 1, Number(m[2])) : total - 1
        const slice = entry.bytes.subarray(start, end + 1)
        res.writeHead(206, {
          'content-type': entry.filename.endsWith('.mp4') ? 'video/mp4' : 'application/octet-stream',
          'accept-ranges': 'bytes',
          'content-range': `bytes ${start}-${end}/${total}`,
          'content-length': String(slice.byteLength),
        })
        res.end(req.method === 'HEAD' ? undefined : slice)
        return
      }
      res.writeHead(200, {
        'content-type': entry.filename.endsWith('.mp4') ? 'video/mp4' : 'application/octet-stream',
        'accept-ranges': 'bytes',
        'content-length': String(total),
      })
      res.end(req.method === 'HEAD' ? undefined : entry.bytes)
      return
    }

    // Authenticated `/api/v1/cloud/*` routes
    const auth = req.headers.authorization
    if (auth !== `Bearer ${expectedToken}` && !otherTokens.some(token => auth === `Bearer ${token}`)) {
      sendJson(res, 401, { error: { type: 'authentication_error', message: 'Invalid bearer token' } })
      return
    }

    const rawBody = req.method === 'POST' ? await readRawBody(req) : Buffer.alloc(0)
    const parseJson = () => (rawBody.length > 0 ? (JSON.parse(rawBody.toString('utf8')) as Record<string, any>) : {})

    const cloudPrefix = '/api/v1/cloud'
    if (!pathname.startsWith(cloudPrefix)) {
      sendJson(res, 404, { message: 'Unknown route' })
      return
    }
    const sub = pathname.slice(cloudPrefix.length)
    const reply = await gateway.intercept?.(req.method ?? '', sub, { query: url.searchParams, headers: req.headers, json: parseJson })
    if (reply) return sendJson(res, reply.status, reply.body)

    if (req.method === 'GET' && sub === '/models') {
      sendJson(res, 200, {
        data: [
          { id: 'ultimate', display_name: 'Ultimate', description: 'Flagship director model', is_default: true, is_enabled: true, is_vl: true, price_factor: 1.6 },
          { id: 'performance', display_name: 'Performance', description: 'Balanced speed', is_default: false, is_enabled: true, is_vl: true, price_factor: 1.1 },
        ],
      })
      return
    }

    if (req.method === 'GET' && sub === '/environments') {
      sendJson(res, 200, { data: environments, has_more: false })
      return
    }
    if (req.method === 'POST' && sub === '/environments') {
      const body = parseJson()
      const env = { id: nextId('env'), archived_at: null, ...body }
      environments.push(env)
      sendJson(res, 200, env)
      return
    }
    if (req.method === 'GET' && sub.startsWith('/environments/')) {
      const id = decodeURIComponent(sub.slice('/environments/'.length))
      const hit = environments.find(e => e.id === id)
      if (!hit) return sendJson(res, 404, { error: { type: 'not_found_error', message: 'env not found' } })
      return sendJson(res, 200, hit)
    }

    if (req.method === 'GET' && sub === '/agents') {
      sendJson(res, 200, { data: agents, has_more: false })
      return
    }
    if (req.method === 'POST' && sub === '/agents') {
      const body = parseJson()
      const ag = { id: nextId('agent'), archived_at: null, ...body }
      agents.push(ag)
      sendJson(res, 200, ag)
      return
    }
    if (req.method === 'GET' && sub.startsWith('/agents/')) {
      const id = decodeURIComponent(sub.slice('/agents/'.length))
      const hit = agents.find(a => a.id === id)
      if (!hit) return sendJson(res, 404, { error: { type: 'not_found_error', message: 'agent not found' } })
      return sendJson(res, 200, hit)
    }

    if (req.method === 'GET' && sub === '/skills') {
      sendJson(res, 200, { data: skills, has_more: false })
      return
    }
    if (req.method === 'POST' && sub === '/skills') {
      const id = nextId('skl')
      const textSample = rawBody.subarray(0, Math.min(rawBody.length, 2048)).toString('latin1')
      const nameMatch = /filename="([^"]+)\.zip"/u.exec(textSample)
      const slug = nameMatch?.[1] || 'custom-skill'
      const sk = {
        id,
        name: slug,
        display_title: slug,
        description: 'Uploaded custom video skill',
        source: 'custom',
        latest_version: 'v1',
      }
      skills.push(sk)
      sendJson(res, 200, sk)
      return
    }
    if (req.method === 'GET' && sub.startsWith('/skills/')) {
      const id = decodeURIComponent(sub.slice('/skills/'.length))
      const hit = skills.find(s => s.id === id)
      if (!hit) return sendJson(res, 404, { error: { type: 'not_found_error', message: 'skill not found' } })
      return sendJson(res, 200, hit)
    }

    if (req.method === 'POST' && sub === '/files') {
      const id = nextId('file')
      const headSample = rawBody.subarray(0, Math.min(rawBody.length, 1024)).toString('utf8')
      const m = /filename="([^"]+)"/u.exec(headSample)
      const filename = m?.[1] || `${id}.bin`
      files.set(id, { id, filename, bytes: rawBody })
      sendJson(res, 200, { id, filename, size_bytes: rawBody.byteLength })
      return
    }

    const fileContentMatch = /^\/files\/([^/]+)\/content$/u.exec(sub)
    if (req.method === 'GET' && fileContentMatch) {
      const fid = decodeURIComponent(fileContentMatch[1]!)
      if (!files.has(fid)) return sendJson(res, 404, { error: { type: 'not_found_error', message: 'file not found' } })
      state.presignRequestCount += 1
      return sendJson(res, 200, { url: `${origin}/presigned/${encodeURIComponent(fid)}?sig=${state.presignRequestCount}` })
    }

    if (req.method === 'GET' && sub === '/sessions') {
      sendJson(res, 200, {
        data: [...sessions.values()].filter(s => !s.archived).map(s => ({
          id: s.id,
          title: s.title,
          status: s.status,
          usage: s.usage,
          stats: { active_seconds: 42.5 },
        })),
        has_more: false,
      })
      return
    }

    if (req.method === 'POST' && sub === '/sessions') {
      const body = parseJson()
      const id = nextId('sess')
      const rec: MockSessionRecord = {
        id,
        title: String(body.title ?? id),
        status: 'running',
        agent_id: String(body.agent?.id ?? ''),
        environment_id: String(body.environment_id ?? ''),
        metadata: (body.metadata as Record<string, unknown> | undefined) ?? {},
        resources: Array.isArray(body.resources) ? [...body.resources] : [],
        postedBodies: [],
        events: [],
        usage: { total_credits: 1.25 },
        cancelCount: 0,
        archived: false,
      }
      sessions.set(id, rec)
      sendJson(res, 200, {
        id,
        title: rec.title,
        status: rec.status,
        resources: rec.resources,
        usage: rec.usage,
      })
      return
    }

    const sessMatch = /^\/sessions\/([^/]+)(?:\/([^/]+))?$/u.exec(sub)
    if (sessMatch) {
      const sid = decodeURIComponent(sessMatch[1]!)
      const action = sessMatch[2]
      const rec = sessions.get(sid)
      if (!rec) return sendJson(res, 404, { error: { type: 'not_found_error', message: 'session not found' } })

      if (!action && req.method === 'GET') {
        if (state.injectTransientDropForSession === sid) {
          return sendJson(res, 200, {
            id: rec.id,
            title: rec.title,
            status: 'idle',
            resources: rec.resources,
            usage: rec.usage,
          })
        }
        return sendJson(res, 200, {
          id: rec.id,
          title: rec.title,
          status: rec.status,
          agent: rec.agentPatch,
          resources: rec.resources,
          usage: rec.usage,
        })
      }

      if (!action && req.method === 'POST') {
        const body = parseJson()
        rec.agentPatch = { ...(rec.agentPatch ?? {}), ...(body.agent ?? {}) }
        return sendJson(res, 200, { id: rec.id, status: rec.status, agent: rec.agentPatch })
      }

      if (action === 'resources' && req.method === 'GET') {
        return sendJson(res, 200, { data: rec.resources })
      }

      if (action === 'resources' && req.method === 'POST') {
        const body = parseJson()
        if (state.forceNextResource409) {
          state.forceNextResource409 = false
          return sendJson(res, 409, { message: 'Path is already attached' })
        }
        if (rec.resources.some(r => r.mount_path === body.mount_path)) {
          return sendJson(res, 409, { message: 'Path is already attached' })
        }
        const entry = {
          type: String(body.type ?? 'file'),
          file_id: String(body.file_id ?? ''),
          mount_path: String(body.mount_path ?? ''),
        }
        rec.resources.push(entry)
        return sendJson(res, 200, entry)
      }

      if (action === 'events' && req.method === 'POST') {
        const body = parseJson()
        rec.postedBodies.push(body)
        rec.status = 'running'
        const incoming = Array.isArray(body.events) ? body.events : []
        const postedReceipts: Record<string, unknown>[] = []
        for (const ev of incoming) {
          const evId = nextId('ev')
          const savedEv = {
            id: evId,
            created_at: new Date().toISOString(),
            ...ev,
          }
          rec.events.push(savedEv)
          postedReceipts.push(savedEv)
          const txt = String(ev?.content?.[0]?.text ?? '')
          if (txt.includes('[QODER_VIDEO_AUTO_RESUME]')) {
            state.injectTransientDropForSession = null
          }
        }
        // Append realistic director thinking & VideoGen progress when starting a turn
        if (rec.events.filter(e => e.type === 'agent.tool_use').length === 0) {
          const tuId = nextId('tu')
          rec.events.push(
            {
              id: nextId('ev'),
              type: 'agent.thinking',
              created_at: new Date().toISOString(),
              content: [{ type: 'text', text: 'Planning 2-shot HappyWan-Prime sequence with shot-scale contrast.' }],
            },
            {
              id: nextId('ev'),
              type: 'agent.message',
              created_at: new Date().toISOString(),
              content: [{ type: 'text', text: 'Director Shot Plan:\n- S1 Macro Close-Up (4s, 720P)\n- S2 Wide Reveal (6s, 720P)' }],
            },
            {
              id: nextId('ev'),
              type: 'agent.tool_use',
              tool_use_id: tuId,
              name: 'VideoGen',
              created_at: new Date().toISOString(),
              input: {
                mode: 'reference_to_video',
                resolution: '720P',
                ratio: '16:9',
                duration_seconds: 6,
                audio: true,
                prompt: 'Macro tracking shot of [Image 1] under warm rim light. Sound: soft mechanical click, no music',
              },
            },
          )
        }
        return sendJson(res, 200, { data: postedReceipts })
      }

      if (action === 'events' && req.method === 'GET') {
        const outEvents = [...rec.events]
        if (state.injectTransientDropForSession === sid) {
          outEvents.push({
            id: 'ev_transient_50057',
            type: 'session.error',
            created_at: new Date().toISOString(),
            error: { message: '127.0.0.1:50057: tcp handshaker shutdown' },
          })
        }
        return sendJson(res, 200, { data: outEvents, has_more: false })
      }

      if (action === 'cancel' && req.method === 'POST') {
        rec.cancelCount += 1
        rec.status = 'idle'
        rec.events.push({
          id: nextId('ev'),
          type: 'session.status_idle',
          stop_reason: { type: 'cancelled' },
          created_at: new Date().toISOString(),
        })
        return sendJson(res, 200, { id: rec.id, status: 'idle' })
      }

      if (action === 'archive' && req.method === 'POST') {
        rec.archived = true
        rec.status = 'idle'
        return sendJson(res, 200, { id: rec.id, archived: true })
      }
    }

    sendJson(res, 404, { message: `Unhandled mock route: ${req.method} ${pathname}` })
  })

  await new Promise<void>((resolveListen) => {
    server.listen(0, '127.0.0.1', () => {
      server.unref()
      resolveListen()
    })
  })
  const addr = server.address()
  if (!addr || typeof addr !== 'object') throw new Error('Failed to bind mock video gateway')
  origin = `http://127.0.0.1:${addr.port}`

  const gateway: MockVideoGateway = {
    origin,
    baseURL: `${origin}/api/v1/cloud`,
    token: expectedToken,
    environments,
    agents,
    skills,
    files,
    sessions,
    get forceNextResource409() {
      return state.forceNextResource409
    },
    set forceNextResource409(v: boolean) {
      state.forceNextResource409 = v
    },
    get failNextPresigned403() {
      return state.failNextPresigned403
    },
    set failNextPresigned403(v: boolean) {
      state.failNextPresigned403 = v
    },
    get presignRequestCount() {
      return state.presignRequestCount
    },
    set presignRequestCount(v: number) {
      state.presignRequestCount = v
    },
    get injectTransientDropForSession() {
      return state.injectTransientDropForSession
    },
    set injectTransientDropForSession(v: string | null) {
      state.injectTransientDropForSession = v
    },
    completeSessionWithDeliverables(sessionId: string, mp4Bytes?: Buffer) {
      const rec = sessions.get(sessionId)
      if (!rec) throw new Error(`Unknown session ${sessionId}`)
      const videoBuf = mp4Bytes ?? Buffer.from('00000018667479706d703432000000006d70343269736f6dMOCK_MP4_STREAM_PAYLOAD_1234567890', 'utf8')
      const coverBuf = Buffer.from('\x89PNG\r\n\x1a\nMOCK_COVER_IMAGE', 'binary')
      const wbJson = Buffer.from(JSON.stringify({
        name: 'launch-promo',
        fps: 30,
        width: 1280,
        height: 720,
        totalFrames: 300,
        tracks: [
          { id: 't-titles', kind: 'caption', name: '字卡与字幕', clips: [{ id: 'c1', label: 'Qoder Video', from: 0, duration: 90 }] },
          { id: 't-fx', kind: 'transition', name: '转场特效', clips: [] },
          { id: 't-shots', kind: 'shot', name: '分镜画面轨', clips: [{ id: 's1', label: 'S1 Hero', from: 0, duration: 300 }] },
          { id: 't-audio', kind: 'audio', name: '音乐与音效', clips: [] },
        ],
      }), 'utf8')

      const mp4FileId = nextId('file')
      const coverFileId = nextId('file')
      const wbFileId = nextId('file')
      files.set(mp4FileId, { id: mp4FileId, filename: 'launch-promo.mp4', bytes: videoBuf })
      files.set(coverFileId, { id: coverFileId, filename: 'launch-promo-cover.png', bytes: coverBuf })
      files.set(wbFileId, { id: wbFileId, filename: 'launch-promo-workbench.json', bytes: wbJson })

      // Mark open VideoGen tool calls finished and emit DeliverArtifacts + final message
      for (const ev of rec.events) {
        if (ev.type === 'agent.tool_use') {
          rec.events.push({
            id: nextId('ev'),
            type: 'agent.tool_result',
            tool_use_id: ev.tool_use_id,
            created_at: new Date().toISOString(),
            content: [{ type: 'text', text: 'Rendered /data/work/launch-promo/shot_01.mp4 (720P, 6.0s)' }],
          })
        }
      }

      const deliverTuId = nextId('tu')
      rec.events.push(
        {
          id: deliverTuId,
          type: 'agent.tool_use',
          name: 'DeliverArtifacts',
          created_at: new Date().toISOString(),
          input: { files: ['/data/work/launch-promo/launch-promo.mp4', '/data/work/launch-promo/launch-promo-cover.png', '/data/work/launch-promo/launch-promo-workbench.json'] },
        },
        {
          id: nextId('ev'),
          type: 'agent.tool_result',
          tool_use_id: deliverTuId,
          created_at: new Date().toISOString(),
          content: [{ type: 'text', text: 'Delivered 3 artifacts.' }],
        },
        {
          id: nextId('ev'),
          type: 'agent.artifact_delivered',
          file_id: mp4FileId,
          filename: 'launch-promo.mp4',
          size_bytes: videoBuf.byteLength,
          created_at: new Date().toISOString(),
        },
        {
          id: nextId('ev'),
          type: 'agent.artifact_delivered',
          file_id: coverFileId,
          filename: 'launch-promo-cover.png',
          size_bytes: coverBuf.byteLength,
          created_at: new Date().toISOString(),
        },
        {
          id: nextId('ev'),
          type: 'agent.artifact_delivered',
          file_id: wbFileId,
          filename: 'launch-promo-workbench.json',
          size_bytes: wbJson.byteLength,
          created_at: new Date().toISOString(),
        },
        {
          id: nextId('ev'),
          type: 'agent.message',
          created_at: new Date().toISOString(),
          content: [{ type: 'text', text: '已完成 2 镜头 HappyWan-Prime 720P 30fps 成片渲染并交付 launch-promo.mp4。' }],
        },
        {
          id: nextId('ev'),
          type: 'session.status_idle',
          stop_reason: { type: 'end_turn' },
          created_at: new Date().toISOString(),
        },
      )
      rec.usage.total_credits = 4.85
      rec.status = 'idle'
      return { mp4FileId, coverFileId, wbFileId }
    },
    close: () => new Promise<void>((resolveClose) => {
      server.close(() => resolveClose())
    }),
  }
  return gateway
}
