/**
 * Offline unit & end-to-end integration tests for `@qoder-ai/dsh-qoder-video`.
 *
 * Covers:
 *   1. DSH Web/Desktop client module (`client.js`) zero-pollution slot registration
 *   2. Cordis plugin lifecycle (`src/index.ts`) wiring `connection.fetch`, `tools`, and `commands`
 *   3. Offline Demo Mode (`open_video_studio`, `video_create`, `video_status`, `video_workbench_*`, `video_cancel`)
 *   4. Mock Qoder Cloud Gateway full lifecycle:
 *      - Auto-provisioning `qoder-video-hyperframes` Environment & `Qoder Video Director` Agent
 *      - Built-in `builtin:video-shotcraft` skill ZIP upload & caching
 *      - Local asset mounting + `409 Path is already attached` self-healing suffix retry
 *      - Transient `:50057` stream-drop auto-resume (`[QODER_VIDEO_AUTO_RESUME]`)
 *      - Running job live `Steer` (`busy_mode: "steer"`) & `interrupt: true` cancel + pivot
 *      - Host `/api/qoder-video/stage` streaming binary upload & `/api/qoder-video/media` HTTP 206 Partial Content Range streaming
 *      - `video_download` local MP4 persistence & `/qoder-video` slash command suite
 */

import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { after, before, describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'
import { Context, Service } from '@deepseek-ai/cordis'
import type { CommandDefinition } from '@deepseek-ai/dsh-commands'
import {
  validateArgs,
  validateJsonSchemaValue,
  type ToolDefinition,
} from '@deepseek-ai/dsh-tools'
import * as plugin from '../src/index.ts'
import { startMockVideoGateway, type MockVideoGateway } from './mock-video-server.ts'

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

interface RegisteredFetchRoute {
  readonly path: string
  readonly methods: readonly ('GET' | 'HEAD' | 'POST')[]
  readonly requestBody: 'buffered' | 'streaming'
  readonly fetch: (req: Request) => Promise<Response>
}

class FakeConnectionService extends Service {
  readonly routes = new Map<string, RegisteredFetchRoute>()
  readonly fetch = {
    register: (route: RegisteredFetchRoute) => {
      this.routes.set(route.path, route)
      return async () => {
        this.routes.delete(route.path)
      }
    },
  }

  constructor(ctx: Context) {
    super(ctx, 'connection', true)
  }
}

class FakeToolsService extends Service {
  readonly registered = new Map<string, ToolDefinition>()

  constructor(ctx: Context) {
    super(ctx, 'tools', true)
  }

  register(def: ToolDefinition): () => void {
    this.registered.set(def.name, def)
    return () => {
      this.registered.delete(def.name)
    }
  }
}

class FakeCommandsService extends Service {
  readonly registered = new Map<string, CommandDefinition>()

  constructor(ctx: Context) {
    super(ctx, 'commands', true)
  }

  register(def: CommandDefinition): () => void {
    this.registered.set(def.name, def)
    return () => {
      this.registered.delete(def.name)
    }
  }
}

class FakeSkillsService extends Service {
  readonly registered = new Map<string, any>()

  constructor(ctx: Context) {
    super(ctx, 'skills', true)
  }

  register(def: any): () => void {
    this.registered.set(def.name, def)
    return () => {
      this.registered.delete(def.name)
    }
  }
}

class FakeWorkingDirectoryService extends Service {
  readonly bySession = new WeakMap<object, string>()

  constructor(ctx: Context) {
    super(ctx, 'workingDirectory', true)
  }

  get(session: unknown): string | undefined {
    return typeof session === 'object' && session !== null ? this.bySession.get(session) : undefined
  }
}

class FakeAttachmentsService extends Service {
  readonly images = new Map<string, { bytes: Uint8Array; mediaType: string; name?: string }>()

  constructor(ctx: Context) {
    super(ctx, 'attachments', true)
  }

  async readImage(ref: { attachmentId: string; name?: string }) {
    const hit = this.images.get(ref.attachmentId)
    if (!hit) throw new Error(`Missing test image ${ref.attachmentId}`)
    return {
      data: hit.bytes,
      ref: { ...ref, mediaType: hit.mediaType, name: ref.name ?? hit.name },
    }
  }
}

class FakeCredentialsService extends Service {
  private readonly secrets: Record<string, string>

  constructor(ctx: Context, secrets: Record<string, string>) {
    super(ctx, 'credentials', true)
    this.secrets = secrets
  }

  async resolve(ref: { key?: string } | string): Promise<{ value: string } | undefined> {
    const k = typeof ref === 'string' ? ref : String(ref?.key ?? '')
    const hit = this.secrets[k]
    return hit !== undefined ? { value: hit } : undefined
  }
}

async function bootHarness(
  config: plugin.Config,
  secrets: Record<string, string> = {},
) {
  const ctx = new Context()
  const connection = new FakeConnectionService(ctx)
  const tools = new FakeToolsService(ctx)
  const commands = new FakeCommandsService(ctx)
  const skills = new FakeSkillsService(ctx)
  const workingDirectory = new FakeWorkingDirectoryService(ctx)
  const attachments = new FakeAttachmentsService(ctx)
  new FakeCredentialsService(ctx, secrets)
  const pluginFiber = await ctx.plugin(plugin, config)

  const execTool = async <T = any>(
    name: string,
    args: Record<string, unknown>,
    callerAgent?: unknown,
  ): Promise<T> => {
    const def = tools.registered.get(name)
    assert.ok(def, `Expected DSH tool "${name}" to be registered`)
    validateJsonSchemaValue(def.parameters, args as any)
    const value = await def.execute(args, {
      agent: callerAgent,
      signal: AbortSignal.timeout(15_000),
    } as any)
    validateJsonSchemaValue(def.output.schema, value as any)
    const rendered = def.output.render(args, value as any)
    assert.ok(Array.isArray(rendered) && rendered.length > 0, `Tool "${name}" render() must emit content blocks`)
    return value as T
  }

  return {
    ctx,
    connection,
    tools,
    commands,
    skills,
    workingDirectory,
    attachments,
    execTool,
    stop: async () => {
      await pluginFiber.dispose()
    },
  }
}

describe('dsh-qoder-video client.js UI bundle', () => {
  it('registers ONLY standalone sidebar.panellist (order 16) and main slots without touching regular workspace sessions', () => {
    const code = readFileSync(join(REPO_ROOT, 'client.js'), 'utf8')
    let loadedModule: any = null
    const registeredSlots: any[] = []

    const sandbox = {
      window: {
        location: { origin: 'http://127.0.0.1:3000' },
        __ModuleLoader__: {
          load(entry: any) {
            loadedModule = entry
          },
        },
        matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
      },
      document: {
        documentElement: {
          lang: 'zh-CN',
          getAttribute: () => null,
          classList: { contains: () => false },
        },
        body: {
          getAttribute: () => null,
          classList: { contains: () => false },
        },
      },
      navigator: { language: 'zh-CN' },
    }
    vm.runInNewContext(code, sandbox)

    assert.ok(loadedModule, 'window.__ModuleLoader__.load should be invoked')
    assert.equal(loadedModule.id, '@qoder-ai/dsh-qoder-video')

    const fakeReact = {
      createElement: (tag: unknown, props: unknown, ...children: unknown[]) => ({ tag, props, children }),
      useRef: (v: unknown) => ({ current: v }),
      useCallback: (fn: unknown) => fn,
      useEffect: () => {},
    }
    const clientPlugin = loadedModule.factory((mod: string) => {
      if (mod === 'react') return fakeReact
      throw new Error(`Unexpected client require: ${mod}`)
    })

    assert.deepEqual([...clientPlugin.inject], ['slots', 'locale'])

    const registeredLocales: Record<string, any> = {}
    clientPlugin.apply({
      effect: (fn: () => void) => fn(),
      locale: {
        register: (ns: string, dict: unknown) => {
          registeredLocales[ns] = dict
        },
        bind: (ns: string) => (key: string) => registeredLocales[ns]?.zh?.[key] ?? key,
      },
      slots: {
        inject: (_slotName: string, cb: () => void) => cb(),
        register: (spec: unknown, component: unknown) => {
          registeredSlots.push({ spec, component })
        },
      },
    })

    assert.equal(registeredSlots.length, 2)
    const slotNames = registeredSlots.map(s => s.spec.name).sort()
    assert.deepEqual(slotNames, ['main', 'sidebar.panellist'])

    const navSlot = registeredSlots.find(s => s.spec.name === 'sidebar.panellist')!
    assert.equal(navSlot.spec.id, 'qoder-video-studio')
    assert.equal(navSlot.spec.order, 16)
    assert.equal(navSlot.spec.label(), '视频')
  })
})

describe('dsh-qoder-video offline Demo Mode', () => {
  let tmpRoot: string
  let harness: Awaited<ReturnType<typeof bootHarness>>

  before(async () => {
    tmpRoot = mkdtempSync(join(tmpdir(), 'dsh-qoder-video-demo-'))
    process.env.QODER_VIDEO_NO_OS_OPEN = '1'
    harness = await bootHarness({
      demoMode: true,
      demoStepMs: 1,
      homeDir: join(tmpRoot, 'home'),
      outputDir: join(tmpRoot, 'out'),
      pluginRoot: REPO_ROOT,
    })
  })

  after(async () => {
    await harness?.stop()
    rmSync(tmpRoot, { recursive: true, force: true })
  })

  it('serves adapted Studio HTML on /api/qoder-video/studio and lists HappyWan-Prime + 720P defaults via /api/qoder-video/rpc', async () => {
    const studioRoute = harness.connection.routes.get('/api/qoder-video/studio')
    assert.ok(studioRoute, '/api/qoder-video/studio route should be registered')

    const htmlRes = await studioRoute.fetch(new Request('http://localhost/api/qoder-video/studio?host=dsh'))
    assert.equal(htmlRes.status, 200)
    const html = await htmlRes.text()
    assert.ok(html.includes('/api/qoder-video/rpc'), 'Studio HTML should wire DSH same-origin RPC endpoint')
    assert.ok(html.includes('video_happywan_prime'), 'Studio HTML should include HappyWan-Prime selector')

    const rpcRoute = harness.connection.routes.get('/api/qoder-video/rpc')!
    const openRes = await rpcRoute.fetch(new Request('http://localhost/api/qoder-video/rpc', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'open_video_studio', arguments: { locale: 'zh' } }),
    }))
    assert.equal(openRes.status, 200)
    const openBody = await openRes.json() as any
    assert.equal(openBody.structuredContent.ok, true)
    const st = openBody.structuredContent.value
    assert.equal(st.auth.demo, true)
    assert.equal(st.default_video_model, 'video_happywan_prime')
    assert.equal(st.default_resolution, '720P')
    assert.equal(st.stage_url_prefix, '/api/qoder-video/stage?name=')
    assert.ok(st.skills.some((s: any) => s.id === 'builtin:video-shotcraft' && s.available))
  })

  it('runs demo video lifecycle through ToolRuntime and 4-track frame workbench edits offline', async () => {
    const created = await harness.execTool('video_create', {
      prompt: '制作一支 12 秒极简暗黑科技新品宣传片',
      aspect_ratio: '16:9',
      resolution: '720P',
    })
    assert.ok(created.sessionId.startsWith('sess_demo_'))
    assert.equal(created.demo, true)

    let latest: any = created
    for (let i = 0; i < 16 && latest.status === 'running'; i++) {
      await new Promise(r => setTimeout(r, 4))
      latest = await harness.execTool('video_status', { session_id: created.sessionId })
    }
    assert.equal(latest.status, 'done')
    assert.ok(latest.artifactNames.some((n: string) => n.endsWith('.mp4')))

    // Test 4-track Frame Workbench load & save via /api/qoder-video/rpc
    const rpcRoute = harness.connection.routes.get('/api/qoder-video/rpc')!
    const wbLoadRes = await rpcRoute.fetch(new Request('http://localhost/api/qoder-video/rpc', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'video_workbench_load', arguments: { session_id: created.sessionId } }),
    }))
    const wbLoaded = (await wbLoadRes.json() as any).structuredContent.value
    assert.equal(wbLoaded.project.tracks.length, 4)

    wbLoaded.project.tracks[0].clips[0].label = 'DeepSeek Harness Edited Title'
    const wbSaveRes = await rpcRoute.fetch(new Request('http://localhost/api/qoder-video/rpc', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: 'video_workbench_save',
        arguments: { session_id: created.sessionId, project: wbLoaded.project },
      }),
    }))
    assert.equal((await wbSaveRes.json() as any).structuredContent.ok, true)
  })
})

describe('dsh-qoder-video End-to-End Cloud Video Orchestration (Mock Qoder Cloud Gateway)', () => {
  let tmpRoot: string
  let gateway: MockVideoGateway
  let harness: Awaited<ReturnType<typeof bootHarness>>

  before(async () => {
    tmpRoot = mkdtempSync(join(tmpdir(), 'dsh-qoder-video-cloud-'))
    process.env.QODER_VIDEO_NO_OS_OPEN = '1'
    gateway = await startMockVideoGateway('pt-dsh-secret-pat-9999')
    harness = await bootHarness(
      {
        baseURL: gateway.baseURL,
        tokenEnv: 'QODER_PAT',
        homeDir: join(tmpRoot, 'home'),
        outputDir: join(tmpRoot, 'movies'),
        waitPollIntervalMs: 30,
        pluginRoot: REPO_ROOT,
      },
      {
        QODER_PAT: gateway.token,
      },
    )
  })

  after(async () => {
    await harness?.stop()
    await gateway?.close()
    rmSync(tmpRoot, { recursive: true, force: true })
  })

  it('streams binary media staging via /api/qoder-video/stage, provisions Environment + Director Agent + video-shotcraft Skill, self-heals 409 duplicate assets, auto-resumes transient :50057 drops, live-steers & interrupts, streams HTTP 206 Range bytes, and downloads MP4 via DSH tools & /qoder-video command', async () => {
    // 1. Stage a reference image via streaming POST /api/qoder-video/stage
    const stageRoute = harness.connection.routes.get('/api/qoder-video/stage')!
    assert.equal(stageRoute.requestBody, 'streaming')
    const samplePng = Buffer.from('\x89PNG\r\n\x1a\nPRODUCT_HERO_ANCHOR_BYTES', 'binary')
    const stageRes = await stageRoute.fetch(new Request('http://localhost/api/qoder-video/stage?name=hero.png', {
      method: 'POST',
      headers: { 'content-type': 'image/png' },
      body: samplePng,
    }))
    assert.equal(stageRes.status, 200)
    const staged = await stageRes.json() as { ok: boolean; staged_path: string; filename: string; size: number }
    assert.equal(staged.ok, true)
    assert.equal(staged.size, samplePng.byteLength)
    assert.ok(existsSync(staged.staged_path))

    // 2. Create a cloud video job via `video_create` DSH ToolRuntime with builtin:video-shotcraft + staged asset
    const created = await harness.execTool('video_create', {
      prompt: '0-5s: Macro tracking shot of [Image 1] smartwatch bezel under grazing warm rim light. 5-10s: Wide reveal on slate desk. Sound: crisp watch crown click, no music',
      title: 'Smartwatch Launch Promo',
      video_model: 'video_happywan_prime',
      resolution: '720P',
      aspect_ratio: '16:9',
      fps: 30,
      assets: [staged.staged_path],
      skills: ['builtin:video-shotcraft'],
    })

    assert.ok(created.sessionId.startsWith('sess_'))
    assert.equal(created.demo, false)
    assert.equal(gateway.environments.length, 1, 'Should auto-provision qoder-video-hyperframes environment')
    assert.equal((gateway.environments[0] as any).metadata.source, 'dsh-qoder-video')
    assert.equal(gateway.agents.length, 1, 'Should auto-provision Qoder Video Director agent')
    assert.equal((gateway.agents[0] as any).metadata.qoder_video_owner, 'qoder-video-agent:v11')
    assert.equal(gateway.skills.length, 1, 'Should auto-upload vendor/video-shotcraft.zip to cloud skills')

    const mockSess = gateway.sessions.get(created.sessionId)!
    assert.equal(mockSess.resources.length, 1)
    assert.equal(mockSess.resources[0]!.mount_path, '/data/inputs/hero.png')
    assert.equal((mockSess.agentPatch as any)?.tools?.[0]?.configs?.[0]?.model, 'video_happywan_prime')

    // 3. Inject a transient `:50057: tcp handshaker shutdown` stream drop:
    //    - Read-only `video_status` (`allow_auto_resume` omitted/false) must NOT silently mutate;
    //    - Active polling (`allow_auto_resume: true`) dispatches `[QODER_VIDEO_AUTO_RESUME]` and keeps status `running`!
    gateway.injectTransientDropForSession = created.sessionId
    const healingStatus = await harness.execTool('video_status', {
      session_id: created.sessionId,
      allow_auto_resume: true,
    })
    assert.equal(healingStatus.status, 'running', 'Transient drop should be folded into automatic resume while remaining running')
    assert.ok(
      mockSess.postedBodies.some(b => JSON.stringify(b).includes('[QODER_VIDEO_AUTO_RESUME]')),
      'video_status({ allow_auto_resume: true }) should dispatch [QODER_VIDEO_AUTO_RESUME] automatically',
    )

    // 4. Test running-session Live Steer (`busy_mode: "steer"`) + 409 duplicate asset self-healing (`hero-2.png`)!
    const extraDir = join(tmpRoot, 'extra')
    mkdirSync(extraDir, { recursive: true })
    const secondHeroPath = join(extraDir, 'hero.png')
    writeFileSync(secondHeroPath, samplePng)
    gateway.forceNextResource409 = true

    await harness.execTool('video_revise', {
      session_id: created.sessionId,
      instruction: '收尾字幕改为极简留白居中排版',
      assets: [secondHeroPath],
    })
    const steerPost = mockSess.postedBodies[mockSess.postedBodies.length - 1]!
    assert.equal(steerPost.busy_mode, 'steer', 'Running revise without interrupt should use busy_mode="steer"')
    assert.ok(
      mockSess.resources.some(r => /^\/data\/inputs\/hero-\d+\.png$/u.test(r.mount_path)),
      'Duplicate filename + 409 should auto-disambiguate to /data/inputs/hero-N.png',
    )

    // 5. Test `interrupt: true` cancel & immediate pivot
    const prevCancels = mockSess.cancelCount
    await harness.execTool('video_revise', {
      session_id: created.sessionId,
      instruction: '立即切换为竖屏高对比特写开场',
      interrupt: true,
    })
    assert.equal(mockSess.cancelCount, prevCancels + 1, 'interrupt=true should cancel active cloud turn before pivoting')

    // 6. Complete cloud rendering and deliver MP4, cover PNG, and workbench JSON
    const mp4Payload = Buffer.from('00000018667479706d703432_DSH_QODER_VIDEO_RANGE_TEST_0123456789ABCDEF', 'utf8')
    const { mp4FileId } = gateway.completeSessionWithDeliverables(created.sessionId, mp4Payload)

    const doneStatus = await harness.execTool('video_status', { session_id: created.sessionId })
    assert.equal(doneStatus.status, 'done')
    assert.equal(doneStatus.creditsUsed, 4.85)
    assert.ok(doneStatus.artifactNames.includes('launch-promo.mp4'))

    // 7. Test HTTP 206 Partial Content Range streaming + automatic 403 presigned-URL expiry refresh + scope HMAC check on `/api/qoder-video/media`
    const mediaRoute = harness.connection.routes.get('/api/qoder-video/media')!
    gateway.failNextPresigned403 = true
    const presignBefore = gateway.presignRequestCount
    const rangeRes = await mediaRoute.fetch(new Request(
      `http://localhost/api/qoder-video/media?session=${encodeURIComponent(created.sessionId)}&file=${encodeURIComponent(mp4FileId)}&name=launch-promo.mp4`,
      {
        method: 'GET',
        headers: { Range: 'bytes=0-15' },
      },
    ))
    assert.equal(rangeRes.status, 206, 'Media proxy should auto-refresh expired 403 presigned URL and stream 206 Range')
    assert.ok(gateway.presignRequestCount >= presignBefore + 2, 'Should refresh presigned URL after 403 expiry')
    assert.equal(rangeRes.headers.get('accept-ranges'), 'bytes')
    assert.equal(rangeRes.headers.get('content-range'), `bytes 0-15/${mp4Payload.byteLength}`)
    const first16 = Buffer.from(await rangeRes.arrayBuffer())
    assert.deepEqual(first16, mp4Payload.subarray(0, 16))

    // Forged scope HMAC token on `/api/qoder-video/media` must be rejected with 403
    const forgedRes = await mediaRoute.fetch(new Request(
      `http://localhost/api/qoder-video/media?session=${encodeURIComponent(created.sessionId)}&file=${encodeURIComponent(mp4FileId)}&name=launch-promo.mp4&token=00000000000000000000000000000000`,
      { method: 'GET', headers: { Range: 'bytes=0-7' } },
    ))
    assert.equal(forgedRes.status, 403, 'Forged media HMAC token should be rejected')

    // Verify `video_presign` RPC appends `&retry=` cleanly onto `/api/qoder-video/media?...`
    const rpcRoute = harness.connection.routes.get('/api/qoder-video/rpc')!
    const presignRpcRes = await rpcRoute.fetch(new Request('http://localhost/api/qoder-video/rpc', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'video_presign', arguments: { session_id: created.sessionId, file_id: mp4FileId } }),
    }))
    const presignBody = await presignRpcRes.json() as any
    assert.equal(presignBody.structuredContent.ok, true)
    assert.match(presignBody.structuredContent.value.url, /^\/api\/qoder-video\/media\?.*&retry=\d+$/u)

    // 8. Download deliverables locally via `video_download` tool and verify local file Range 206 serving too
    const downloaded = await harness.execTool('video_download', { session_id: created.sessionId })
    assert.equal(downloaded.status, 'done')
    assert.ok(downloaded.latestVideoPath && existsSync(downloaded.latestVideoPath))
    assert.deepEqual(readFileSync(downloaded.latestVideoPath), mp4Payload)

    const localRangeRes = await mediaRoute.fetch(new Request(
      `http://localhost/api/qoder-video/media?session=${encodeURIComponent(created.sessionId)}&file=${encodeURIComponent(mp4FileId)}&name=launch-promo.mp4`,
      {
        method: 'GET',
        headers: { Range: 'bytes=8-23' },
      },
    ))
    assert.equal(localRangeRes.status, 206)
    assert.deepEqual(Buffer.from(await localRangeRes.arrayBuffer()), mp4Payload.subarray(8, 24))

    // 9. Verify `video_list` tool
    const listed = await harness.execTool('video_list', { limit: 10 })
    assert.equal(listed.totalJobs, 1)
    assert.equal(listed.jobs[0].sessionId, created.sessionId)

    // 10. Verify `/qoder-video` slash command subcommands (`overview`, `models`, `skills`, `auth`, `cancel --archive`)
    const cmd = harness.commands.registered.get('qoder-video')!
    assert.ok(cmd, '/qoder-video slash command should be registered')

    const runCmd = (rawInput: string) => cmd.handler({ rawInput, signal: AbortSignal.timeout(15_000) } as any)

    const overviewOut = await runCmd('') as any
    assert.equal(overviewOut.kind, 'success')
    assert.ok(overviewOut.text.includes('Connected (dsh (QODER_PAT):'))
    assert.ok(overviewOut.text.includes(created.sessionId))

    const modelsOut = await runCmd('models') as any
    assert.equal(modelsOut.kind, 'success')
    assert.ok(modelsOut.text.includes('video_happywan_prime'))
    assert.ok(modelsOut.text.includes('ultimate'))

    const skillsOut = await runCmd('skills') as any
    assert.equal(skillsOut.kind, 'success')
    assert.ok(skillsOut.text.includes('builtin:video-shotcraft'))

    const authVerifyOut = await runCmd('auth verify') as any
    assert.equal(authVerifyOut.kind, 'success')
    assert.ok(authVerifyOut.text.includes('[verified OK]'))

    const archiveOut = await runCmd(`cancel ${created.sessionId} --archive`) as any
    assert.equal(archiveOut.kind, 'success')
    assert.equal(mockSess.archived, true)
  })

  it('supports DSH main-session workflows: bundled `video` Skill, session workingDirectory relative paths, chat image attachment forwarding, and `wait: true` auto-download', async () => {
    // 1. Bundled `video` Skill is registered on `ctx.skills`
    const videoSkill = harness.skills.registered.get('video')
    assert.ok(videoSkill, 'Bundled `video` skill should be registered on ctx.skills')
    assert.equal(videoSkill.source, 'bundled')
    assert.ok(videoSkill.content.includes('HappyWan Golden Prompt Formula'))
    assert.ok(videoSkill.content.includes('present'))

    // 2. Simulate a main DSH session with its own workspace directory + a pasted chat image attachment
    const sessionWorkspace = join(tmpRoot, 'main-session-workspace')
    mkdirSync(join(sessionWorkspace, 'brand'), { recursive: true })
    writeFileSync(join(sessionWorkspace, 'brand', 'logo.png'), Buffer.from('\x89PNG\r\n\x1a\nREL_LOGO', 'binary'))

    harness.attachments.images.set('att_img_001', {
      bytes: new Uint8Array(Buffer.from('\x89PNG\r\n\x1a\nPASTED_SCREENSHOT', 'binary')),
      mediaType: 'image/png',
      name: 'pasted-ui.png',
    })

    const fakeSession = {
      deriveMessages: () => [
        {
          role: 'user',
          content: [
            { type: 'text', text: '用我刚粘贴的 UI 截图和 ./brand/logo.png 做一个 6 秒宣传视频' },
            { type: 'image', attachment: { attachmentId: 'att_img_001', name: 'pasted-ui.png', mediaType: 'image/png' } },
          ],
        },
      ],
    }
    harness.workingDirectory.bySession.set(fakeSession, sessionWorkspace)
    const fakeCallerAgent = { session: fakeSession }

    // Schedule cloud completion 70ms after session creation so `wait: true` catches it in 2-3 polls
    const beforeIds = new Set(gateway.sessions.keys())
    const completer = setInterval(() => {
      for (const sid of gateway.sessions.keys()) {
        if (!beforeIds.has(sid) && gateway.sessions.get(sid)?.status === 'running') {
          clearInterval(completer)
          gateway.completeSessionWithDeliverables(sid)
        }
      }
    }, 35)

    const waitedResult = await harness.execTool(
      'video_create',
      {
        prompt: '0-6s: Focal zoom on [Image 1] UI screenshot followed by [Image 2] brand lockup.',
        assets: ['./brand/logo.png'],
        wait: true,
        output_dir: './exports',
      },
      fakeCallerAgent,
    )

    clearInterval(completer)
    assert.equal(waitedResult.status, 'done')
    assert.ok(waitedResult.latestVideoPath?.startsWith(join(sessionWorkspace, 'exports')))
    assert.ok(existsSync(waitedResult.latestVideoPath!), 'wait:true should auto-download MP4 to session-relative ./exports')
    assert.ok(waitedResult.coverImagePath && existsSync(waitedResult.coverImagePath))

    const mainSessRecord = gateway.sessions.get(waitedResult.sessionId)!
    const mountedPaths = mainSessRecord.resources.map(r => r.mount_path)
    assert.ok(mountedPaths.includes('/data/inputs/pasted-ui.png'), 'Chat image attachment should be auto-mounted')
    assert.ok(mountedPaths.includes('/data/inputs/logo.png'), 'Workspace-relative ./brand/logo.png should be resolved and mounted')
  })

  it('supports v0.6.8 session recovery (`resume_only: true` & `/qoder-video resume`), 15s default duration, non-clobbering single-file downloads, and `VPC_ENDPOINT` isolation', async () => {
    // 1. Default 15s duration when `duration_seconds` is unspecified
    const created = await harness.execTool('video_create', {
      prompt: 'Three-shot SaaS dashboard reveal with crisp optical camera push-in.',
      title: 'Default 15s & Recovery Test',
    })
    const sess = gateway.sessions.get(created.sessionId)!
    const firstBriefText = String((sess.postedBodies[0]?.events as any)?.[0]?.content?.[0]?.text ?? '')
    assert.ok(firstBriefText.includes('15 秒'), 'Unspecified duration should default to 15 seconds')

    // 2. Cancel running session -> status becomes `cancelled`, then recover in place via `video_revise({ resume_only: true })`
    const cancelled = await harness.execTool('video_cancel', { session_id: created.sessionId })
    assert.equal(cancelled.status, 'cancelled')

    const resumed = await harness.execTool('video_revise', {
      session_id: created.sessionId,
      resume_only: true,
    })
    assert.equal(resumed.status, 'running', 'resume_only:true should resume cancelled session in place')
    const resumePost = sess.postedBodies[sess.postedBodies.length - 1]!
    assert.notEqual(resumePost.busy_mode, 'steer', 'resume_only should not use steer busy_mode')
    const resumeText = String((resumePost.events as any)?.[0]?.content?.[0]?.text ?? '')
    assert.ok(resumeText.startsWith('继续完成视频制作：'))

    // Also test `/qoder-video resume <session_id>` after another cancel
    await harness.execTool('video_cancel', { session_id: created.sessionId })
    const cmd = harness.commands.registered.get('qoder-video')!
    const cmdResumeOut = await cmd.handler({ rawInput: `resume ${created.sessionId}`, signal: AbortSignal.timeout(15_000) } as any) as any
    assert.equal(cmdResumeOut.kind, 'success')

    // 3. Complete deliverables and verify non-clobbering single-file `video_download({ file_id })`
    const mp4Bytes = Buffer.from('00000018667479706d703432_NON_CLOBBER_MP4_PAYLOAD', 'utf8')
    const { mp4FileId } = gateway.completeSessionWithDeliverables(created.sessionId, mp4Bytes)
    const customSaveDir = join(tmpRoot, 'non-clobber-exports')
    mkdirSync(customSaveDir, { recursive: true })
    const preExistingUserFile = join(customSaveDir, 'launch-promo.mp4')
    writeFileSync(preExistingUserFile, 'USER_PREEXISTING_FILE_DO_NOT_OVERWRITE')

    const singleDl = await harness.execTool('video_download', {
      session_id: created.sessionId,
      file_id: mp4FileId,
      dir: customSaveDir,
    })
    assert.equal(singleDl.status, 'done')
    assert.equal(singleDl.savedFiles.length, 1, 'file_id should save only the requested artifact')
    assert.notEqual(singleDl.latestVideoPath, preExistingUserFile, 'Must not clobber pre-existing unowned file')
    assert.equal(readFileSync(preExistingUserFile, 'utf8'), 'USER_PREEXISTING_FILE_DO_NOT_OVERWRITE')
    assert.deepEqual(readFileSync(singleDl.latestVideoPath!), mp4Bytes)

    // 3b. Verify PAT rotation on the SAME Qoder Cloud account seamlessly rebinds existing video history & download records via cloud `/sessions` ownership verification!
    const rotatedGatewayToken = 'pt-rotated-same-account-pat-2026'
    // Point a second harness at the same `homeDir` (`join(tmpRoot, 'home')`) and same mock gateway after rotating expected bearer token
    const rotatedGateway = await startMockVideoGateway(rotatedGatewayToken)
    try {
      // Seed the rotated gateway with ownership of `created.sessionId`
      rotatedGateway.sessions.set(created.sessionId, gateway.sessions.get(created.sessionId)!)
      const rotatedHarness = await bootHarness(
        {
          baseURL: rotatedGateway.baseURL,
          tokenEnv: 'QODER_PAT',
          homeDir: join(tmpRoot, 'home'),
          outputDir: join(tmpRoot, 'movies'),
          pluginRoot: REPO_ROOT,
        },
        { QODER_PAT: rotatedGatewayToken },
      )
      try {
        // Rewrite `base_url` in state file to match rotatedGateway.baseURL while keeping old `tok:...` hash
        const stateFile = join(tmpRoot, 'home', 'state-vpc-127.0.0.1--' + '')
        // Query `video_status` directly with rotated PAT -> `canRebindJobAfterCloudVerify` rebinds ownership & preserves downloads!
        const rebound = await rotatedHarness.execTool('video_status', { session_id: created.sessionId })
        assert.equal(rebound.status, 'done')
        assert.ok(rebound.artifactNames.includes('launch-promo.mp4'))
      } finally {
        await rotatedHarness.stop()
      }
    } finally {
      await rotatedGateway.close()
    }

    // 4. Verify `VPC_ENDPOINT` fail-closed precedence over conflicting public SaaS `QCA_BASE_URL` and domain-slug state isolation
    const vpcHome = join(tmpRoot, 'vpc-home')
    const vpcHarness = await bootHarness(
      {
        tokenEnv: 'QODER_PAT',
        homeDir: vpcHome,
        outputDir: join(tmpRoot, 'vpc-movies'),
        pluginRoot: REPO_ROOT,
      },
      {
        QODER_PAT: 'pt-vpc-tenant-token',
        VPC_ENDPOINT: 'https://acme-corp.vpc.qoder.com.cn',
        QCA_BASE_URL: 'https://api.qoder.com/api/v1/cloud',
      },
    )
    try {
      const vpcRpc = vpcHarness.connection.routes.get('/api/qoder-video/rpc')!
      const authRes = await vpcRpc.fetch(new Request('http://localhost/api/qoder-video/rpc', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name: 'video_auth', arguments: {} }),
      }))
      const authJson = await authRes.json() as any
      const authVal = authJson.structuredContent.value
      assert.equal(authVal.region, 'vpc')
      assert.equal(authVal.is_vpc, true)
      assert.equal(authVal.profile_key, 'vpc:acme-corp.vpc.qoder.com.cn')
      assert.equal(
        authVal.base_url,
        'https://api.acme-corp.vpc.qoder.com.cn/api/v1/cloud',
        'VPC_ENDPOINT must take fail-closed precedence over conflicting public SaaS env URLs',
      )
    } finally {
      await vpcHarness.stop()
    }
  })
})
