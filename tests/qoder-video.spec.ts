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
import {
  clearOssAccelerateCache,
  fetchWithOssAccelerate,
  resolveOssAccelerateCandidate,
} from '../src/media-transfer.ts'
import {
  deriveCnVpcApiHost,
  deriveCnVpcOpenapiHost,
  detectVpcConfig,
  isOfficialVpcDomainHost,
  isPublicSaasHost,
  parseEndpointUrl,
  parseVpcConfig,
  parseVpcEndpoint,
  vpcMatchesUrl,
  vpcMetaFromUrl,
} from '../src/vpc-endpoint.ts'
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

  it('respects DSH data-ds-theme-source / data-ds-dark-theme over OS prefers-color-scheme: dark, ignores rgba(0,0,0,0), and appends version query &v=', () => {
    const code = readFileSync(join(REPO_ROOT, 'client.js'), 'utf8')

    function renderStudioIframeSrc(opts: {
      dsThemeSource?: string | null
      dsDarkAttr?: boolean
      colorScheme?: string
      bodyBg?: string
      osDark?: boolean
      origin?: string
    }) {
      let loadedModule: any = null
      const registeredSlots: any[] = []
      const posted: any[] = []
      let mutationCb: (() => void) | null = null
      let effectFn: (() => void) | null = null
      let darkOnBody = Boolean(opts.dsDarkAttr)

      class FakeMutationObserver {
        observed: { target: unknown; options: any }[] = []
        constructor(cb: () => void) {
          mutationCb = cb
        }
        observe(target: unknown, options: any) {
          this.observed.push({ target, options })
        }
        disconnect() {}
      }

      const rootEl = {
        lang: 'zh-CN',
        style: { colorScheme: opts.colorScheme ?? '' },
        hasAttribute: (k: string) => k === 'data-ds-theme-source' && Boolean(opts.dsThemeSource),
        getAttribute: (k: string) => (k === 'data-ds-theme-source' ? (opts.dsThemeSource ?? null) : null),
        classList: { contains: () => false },
      }
      const bodyEl = {
        hasAttribute: (k: string) => k === 'data-ds-dark-theme' && darkOnBody,
        getAttribute: () => null,
        classList: { contains: () => false },
      }

      const sandbox = {
        MutationObserver: FakeMutationObserver,
        window: {
          location: { origin: opts.origin ?? 'dsh-app://app' },
          __ModuleLoader__: {
            load(entry: any) {
              loadedModule = entry
            },
          },
          addEventListener() {},
          removeEventListener() {},
          getComputedStyle: (el: unknown) => ({
            colorScheme: '',
            backgroundColor: el === bodyEl ? (opts.bodyBg ?? 'rgba(0, 0, 0, 0)') : 'rgba(0, 0, 0, 0)',
            getPropertyValue: () => '',
          }),
          matchMedia: () => ({
            matches: Boolean(opts.osDark),
            addEventListener() {},
            removeEventListener() {},
          }),
        },
        document: {
          documentElement: rootEl,
          body: bodyEl,
        },
        navigator: { language: 'zh-CN' },
      }
      vm.runInNewContext(code, sandbox)

      const fakeIframeWindow = {
        postMessage: (msg: unknown, targetOrigin: string) => {
          posted.push({ msg, targetOrigin })
        },
      }
      let iframeRefObj: any = null
      const fakeReact = {
        createElement: (tag: unknown, props: any, ...children: unknown[]) => ({ tag, props, children }),
        useRef: (v: unknown) => {
          const r = { current: v }
          if (v === null && !iframeRefObj) {
            iframeRefObj = r
          }
          return r
        },
        useCallback: (fn: unknown) => fn,
        useEffect: (fn: () => void) => {
          effectFn = fn
        },
      }
      const clientPlugin = loadedModule.factory((mod: string) => {
        if (mod === 'react') return fakeReact
        throw new Error(`Unexpected client require: ${mod}`)
      })
      clientPlugin.apply({
        effect: (fn: () => void) => fn(),
        locale: { register() {}, bind: () => (k: string) => k },
        slots: {
          inject: (_n: string, cb: () => void) => cb(),
          register: (spec: unknown, component: unknown) => registeredSlots.push({ spec, component }),
        },
      })
      const mainComp = registeredSlots.find(s => s.spec.name === 'main')!.component
      const tree = mainComp()
      const iframeNode = tree.children[0]
      iframeRefObj.current = { contentWindow: fakeIframeWindow }
      if (effectFn) (effectFn as () => void)()

      return {
        src: String(iframeNode.props.src),
        posted,
        toggleDark(next: boolean) {
          darkOnBody = next
          mutationCb?.()
        },
      }
    }

    // Case 1: DSH set to Light (`data-ds-theme-source="light"`, no `data-ds-dark-theme`),
    // even while macOS is in Dark Mode (`osDark: true`) and `body` background is transparent `rgba(0, 0, 0, 0)`!
    const lightInDarkOs = renderStudioIframeSrc({
      dsThemeSource: 'light',
      dsDarkAttr: false,
      bodyBg: 'rgba(0, 0, 0, 0)',
      osDark: true,
    })
    assert.match(lightInDarkOs.src, /[?&]theme=light(&|$)/)
    assert.match(lightInDarkOs.src, new RegExp(`[?&]v=${plugin.PLUGIN_VERSION.replace(/\./g, '\\.')}(&|$)`))

    // Live toggle in DSH Settings -> Dark (`body[data-ds-dark-theme]`) -> Light
    lightInDarkOs.toggleDark(true)
    assert.equal(lightInDarkOs.posted.at(-1)?.msg?.params?.theme, 'dark')
    lightInDarkOs.toggleDark(false)
    assert.equal(lightInDarkOs.posted.at(-1)?.msg?.params?.theme, 'light')

    // Case 2: DSH set to System/Dark (`body[data-ds-dark-theme=""]`), even if OS media query says false
    const darkInDsh = renderStudioIframeSrc({
      dsThemeSource: 'system',
      dsDarkAttr: true,
      osDark: false,
    })
    assert.match(darkInDsh.src, /[?&]theme=dark(&|$)/)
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
    for (let i = 0; i < 40 && latest.status === 'running'; i++) {
      await new Promise(r => setTimeout(r, 5))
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

describe('Director selection across Studio RPC, DSH tools and slash commands', () => {
  async function setup(t: import('node:test').TestContext, options: { model?: string; interactive?: boolean } = {}) {
    const { model, interactive } = options
    const homeDir = mkdtempSync(join(tmpdir(), 'dsh-director-'))
    const gateway = await startMockVideoGateway()
    const harness = await bootHarness({
      homeDir, pluginRoot: REPO_ROOT, ...(interactive ? {} : { baseURL: gateway.baseURL }), ...(model ? { model } : {}),
    }, interactive ? {} : { QODER_PAT: gateway.token })
    t.after(async () => {
      await harness.stop()
      await gateway.close()
      rmSync(homeDir, { recursive: true, force: true })
    })
    const route = harness.connection.routes.get('/api/qoder-video/rpc')!
    const rpc = async (name: string, args: Record<string, unknown> = {}) => {
      const response = await route.fetch(new Request('http://localhost/api/qoder-video/rpc', {
        method: 'POST', body: JSON.stringify({ name, arguments: { locale: 'en', ...args } }),
      }))
      return await response.json() as any
    }
    const command = (rawInput: string) => harness.commands.registered.get('qoder-video')!
      .handler({ rawInput, signal: AbortSignal.timeout(15_000) } as any) as any
    if (interactive) await rpc('video_auth', { token: gateway.token, base_url: gateway.baseURL })
    return { gateway, rpc, command, exec: harness.execTool }
  }

  it('resolves an omitted model at send time and checks old sessions before cancellation', async t => {
    const { gateway, rpc, exec, command } = await setup(t, { model: 'stale-config' })
    const writes: string[] = []
    let catalog: unknown = { data: [{ id: 'initial' }] }
    gateway.intercept = (method, path) => {
      if (method !== 'GET') writes.push(path)
      if (path === '/models') return { status: 200, body: catalog }
    }
    assert.equal((await rpc('open_video_studio')).structuredContent.value.default_model, 'initial')
    catalog = { models: [{ id: 'disabled', is_enabled: false }, { id: 'other' }, { id: 'current' }], default_model: 'current' }
    const job = await exec('video_create', { prompt: 'hi' })
    assert.equal(gateway.agents[0]?.model, 'current')
    writes.length = 0
    catalog = { data: [{ id: 'other' }] }
    await assert.rejects(exec('video_revise', { session_id: job.sessionId, instruction: 'hi', interrupt: true }), /current/)
    assert.deepEqual(writes, [])
    const retry = await command(`revise ${job.sessionId} --model other hi`)
    assert.equal(retry.kind, 'success')
    assert.equal(gateway.sessions.get(job.sessionId)?.agentPatch?.model, 'other')
  })

  it('supports confirmed resume retries in both slash commands and DSH tools', async t => {
    const { gateway, exec, command } = await setup(t)
    for (const mode of ['command', 'tool']) {
      const { sessionId } = await exec('video_create', { prompt: mode })
      await exec('video_cancel', { session_id: sessionId })
      let posts = 0
      gateway.intercept = (method, path) => {
        if (method === 'POST' && path.endsWith('/events') && ++posts === 1) return { status: 503, body: {} }
      }
      if (mode === 'command') {
        const input = 'resume ' + sessionId
        assert.equal((await command(input)).kind, 'error')
        assert.equal((await command(input)).kind, 'error')
        assert.equal((await command(input + ' --retry-resume')).kind, 'success')
      } else {
        const args = { session_id: sessionId, resume_only: true }
        await assert.rejects(exec('video_revise', args))
        await assert.rejects(exec('video_revise', args))
        await exec('video_revise', { ...args, retry_resume: true })
      }
      assert.equal(posts, 2)
      gateway.intercept = undefined
    }
  })

  it('confirms a new resume with a different director via the command and DSH tool', async t => {
    const { gateway, exec, command } = await setup(t, { model: 'ultimate' })
    for (const mode of ['command', 'tool']) {
      const { sessionId } = await exec('video_create', { prompt: mode })
      await exec('video_cancel', { session_id: sessionId })
      const keys: unknown[] = []
      const requests: unknown[] = []
      gateway.intercept = (method, path, req) => {
        if (method === 'POST' && path.endsWith('/events')) {
          requests.push(req.json())
          keys.push(req.headers['idempotency-key'])
          if (keys.length === 1) return { status: 503, body: {} }
        }
      }
      if (mode === 'command') {
        const input = 'resume ' + sessionId
        assert.equal((await command(input)).kind, 'error')
        assert.equal((await command(input + ' --model performance')).kind, 'error')
        assert.equal((await command(input + ' --model performance --retry-with-changes')).kind, 'success')
      } else {
        const args = { session_id: sessionId, resume_only: true }
        await assert.rejects(exec('video_revise', args))
        const changed = { ...args, model: 'performance' }
        await assert.rejects(exec('video_revise', changed))
        await exec('video_revise', { ...changed, retry_with_changes: true })
      }
      assert.equal(keys.length, 2)
      assert(keys[0] && keys[1] && keys[0] !== keys[1])
      assert.deepEqual(requests[1], requests[0])
      gateway.intercept = undefined
    }
  })

  it('requires a choice for an older session with no known director before interrupting it', async t => {
    const { gateway, rpc } = await setup(t)
    const writes: string[] = []
    gateway.intercept = (method, path) => {
      if (method !== 'GET') writes.push(path)
      if (path === '/sessions/legacy') return { status: 200, body: { id: 'legacy', status: writes.length ? 'idle' : 'running' } }
    }
    const response = await rpc('video_revise', { session_id: 'legacy', instruction: 'hi', interrupt: true })
    assert.deepEqual(writes, [])
    assert.equal(response.structuredContent.error.code, 'video/director-required')
  })

  it('only keeps drafts when saving credentials for the same connection', async t => {
    const { gateway, rpc } = await setup(t)
    const other = await startMockVideoGateway('pt-another-test-account')
    t.after(() => other.close())
    const save = async (target: typeof gateway) =>
      (await rpc('video_auth', { token: target.token, base_url: target.baseURL })).structuredContent.value
    assert.equal((await save(gateway)).same_connection, true)
    assert.ok(!(await save(other)).same_connection)
  })

  it('stops before provisioning when credentials change during director preflight', async t => {
    const { gateway, rpc } = await setup(t, { interactive: true })
    const other = await startMockVideoGateway('pt-other-account')
    t.after(() => other.close())
    const started = Promise.withResolvers<void>()
    const release = Promise.withResolvers<void>()
    const writes: string[] = []
    other.intercept = (method, path) => {
      if (method !== 'GET') writes.push(path)
    }
    gateway.intercept = async (_, path) => {
      if (path === '/models') {
        started.resolve()
        await release.promise
      }
    }
    const pending = rpc('video_create', { prompt: 'Private brief', assets: [join(REPO_ROOT, 'icon.svg')] })
    await started.promise
    try {
      const switched = await rpc('video_auth', { token: other.token, base_url: other.baseURL })
      assert.equal(switched.structuredContent.value.base_url, other.baseURL)
    } finally {
      release.resolve()
    }
    const response = await pending
    assert.deepEqual(writes, [])
    assert.equal(gateway.sessions.size + gateway.files.size, 0)
    assert.equal(response.structuredContent.error.recovery, 'account')
    assert.equal((await rpc('video_create', { prompt: 'New account' })).structuredContent.ok, true)
    assert.equal(other.sessions.size, 1)
  })

  it('keeps an unsent local brief private when another token can see the same cloud session', async t => {
    const homeDir = mkdtempSync(join(tmpdir(), 'dsh-unsent-'))
    const gateway = await startMockVideoGateway('pt-original', ['pt-other'])
    t.after(async () => {
      await gateway.close()
      rmSync(homeDir, { recursive: true, force: true })
    })
    const core = plugin.createVideoCore({ homeDir })
    const connect = (token: string) => core.saveCredential({ token, base_url: gateway.baseURL })
    await connect(gateway.token)
    gateway.intercept = (method, path) => method === 'POST' && /^\/sessions\/[^/]+$/.test(path)
      ? { status: 400, body: { error: { message: 'invalid video model key' } } } : undefined
    await core.callTool('video_create', { prompt: 'Private brief' })
    gateway.intercept = undefined
    const [session] = gateway.sessions.values()
    session!.status = 'idle'
    await connect('pt-other')
    assert.equal((await core.invokeTool('video_list')).value.jobs.length, 0)
    const retry = await core.callTool('video_revise', { session_id: session!.id, resume_only: true, video_model: 'video_wan' })
    assert.equal(retry.structuredContent.ok, false)
    assert.doesNotMatch(JSON.stringify(retry), /Private brief/)
    assert.equal(session!.postedBodies.length, 0)
    await connect(gateway.token)
    assert.equal((await core.invokeTool('video_list')).value.jobs[0].prompt, 'Private brief')
  })

  it('detects sign-in during the first asynchronous host credential read', async t => {
    const homeDir = mkdtempSync(join(tmpdir(), 'dsh-auth-change-'))
    const gateway = await startMockVideoGateway()
    const other = await startMockVideoGateway('pt-other-account')
    t.after(async () => {
      await Promise.all([gateway.close(), other.close()])
      rmSync(homeDir, { recursive: true, force: true })
    })
    const release = Promise.withResolvers<void>()
    let delay = false
    const core = plugin.createVideoCore({
      homeDir,
      async resolveHostAuth() {
        if (delay) await release.promise
        return null
      },
    })
    await core.saveCredential({ token: gateway.token, base_url: gateway.baseURL })
    delay = true
    const pending = core.callTool('video_create', { prompt: 'Private brief' })
    delay = false
    await core.saveCredential({ token: other.token, base_url: other.baseURL })
    release.resolve()
    const result = await pending
    assert.equal(other.sessions.size + other.environments.length + other.agents.length, 0)
    assert.equal(result.structuredContent.ok, false)
  })

  it('does not exchange the original service key at a different endpoint on a 401 retry', async t => {
    const homeDir = mkdtempSync(join(tmpdir(), 'dsh-exchange-'))
    t.after(() => rmSync(homeDir, { recursive: true, force: true }))
    let openapi = 'https://first.corp.example'
    const core = plugin.createVideoCore({
      homeDir,
      configuredVpcEndpoint: () => 'https://tenant.corp.example',
      configuredVpcApiEndpoint: () => 'https://api.tenant.corp.example',
      configuredVpcOpenapiEndpoint: () => openapi,
      resolveHostAuth: async () => ({ token: 'sk-test', kind: 'sa_key', priority: 'config' }),
    })
    const exchanges: string[] = []
    t.mock.method(globalThis, 'fetch', async (url: string) => {
      if (url.endsWith('/exchange')) {
        exchanges.push(new URL(url).origin)
        return Response.json({ access_token: 'test-bearer' })
      }
      openapi = 'https://other.corp.example'
      return Response.json({}, { status: 401 })
    })
    const result = await core.callTool('video_create', { prompt: 'Original' })
    assert.deepEqual(exchanges, ['https://first.corp.example'])
    assert.equal(result.structuredContent.ok, false)
    if (!result.structuredContent.ok) assert.equal(result.structuredContent.error.code, 'video/connection-changed')
  })

  it('stops a revision when the workspace changes between a file upload and its mount', async t => {
    const { gateway, rpc } = await setup(t)
    const id = (await rpc('video_create', { prompt: 'Original' })).structuredContent.value.session_id
    const previous = process.env.QCA_INNER_BIZ
    t.after(() => {
      if (previous === undefined) delete process.env.QCA_INNER_BIZ
      else process.env.QCA_INNER_BIZ = previous
    })
    gateway.intercept = (_, path) => {
      if (path === '/files') process.env.QCA_INNER_BIZ = 'other-workspace'
    }
    const result = await rpc('video_revise', { session_id: id, instruction: 'Edit', assets: [join(REPO_ROOT, 'icon.svg')] })
    assert.equal(gateway.sessions.get(id)?.resources.length, 0)
    assert.equal(gateway.sessions.get(id)?.postedBodies.length, 1)
    assert.equal(result.structuredContent.error.recovery, 'account')
  })

  it('reuses confirmed mounts after a rejected director change for steering, revision and resume', async t => {
    const { gateway, rpc } = await setup(t, { model: 'ultimate' })
    for (const mode of ['steer', 'revise', 'resume']) {
      const id = (await rpc('video_create', { prompt: mode })).structuredContent.value.session_id
      const session = gateway.sessions.get(id)!
      if (mode !== 'steer') session.status = 'idle'
      const draft = { session_id: id, instruction: 'Edit', assets: [join(REPO_ROOT, 'icon.svg')], resume_only: mode === 'resume' }
      const files = gateway.files.size
      let mounts = 0
      gateway.intercept = (method, path) => {
        if (method === 'POST' && path.endsWith('/resources')) mounts++
        if (method === 'POST' && path === '/sessions/' + id) {
          return { status: 400, body: { error: { message: "Field 'model' must reference an available model." } } }
        }
      }
      const rejected = await rpc('video_revise', { ...draft, model: 'performance' })
      assert.equal(rejected.structuredContent.error.recovery, 'director')
      assert.equal(session.postedBodies.length, 1)
      const retry = await rpc('video_revise', { ...draft, model: 'ultimate' })
      assert.equal(retry.structuredContent.ok, true)
      assert.equal(gateway.files.size - files, mode === 'steer' ? 1 : 0)
      assert.equal(gateway.files.size, 1)
      assert.equal(mounts, 1)
      assert.equal(session.resources.length, 1)
      assert.match(JSON.stringify(session.postedBodies[1]), /\/data\/inputs\/icon\.svg/)
      assert.equal(rejected.structuredContent.error.partial, true)
      assert.match(rejected.structuredContent.error.message, /attached|mounted/i)
      gateway.intercept = undefined
    }
  })

  it('retains a rejected creation and reuses its session and files only for the unsent draft', async t => {
    const { gateway, rpc } = await setup(t, { model: 'ultimate' })
    const draft = { prompt: 'First brief', assets: [join(REPO_ROOT, 'icon.svg')] }
    gateway.intercept = (method, path) => method === 'POST' && /^\/sessions\/[^/]+$/.test(path)
      ? { status: 400, body: { error: { message: 'invalid video model key' } } } : undefined
    const rejection = await rpc('video_create', { ...draft, video_model: 'video_happywan_prime' })
    assert.equal(rejection.structuredContent.error.recovery, 'video')
    const [session] = gateway.sessions.values()
    assert.equal(session!.postedBodies.length, 0)
    const history = (await rpc('video_list')).structuredContent.value.jobs
    gateway.intercept = undefined
    const retry = await rpc('video_create', { ...draft, video_model: 'video_wan', model: 'performance' })
    assert.equal(retry.structuredContent.ok, true)
    assert.equal(gateway.sessions.size, 1)
    assert.equal(gateway.files.size, 1)
    assert.equal(history[0].session_id, session!.id)
    assert.equal(history[0].status, 'failed')
    assert.equal(session!.resources.length, 1)
    assert.equal(session!.agentPatch?.model, 'performance')
    assert.match(JSON.stringify(session!.agentPatch?.tools), /video_wan/)
    assert.equal(session!.postedBodies.length, 1)
    assert.match(JSON.stringify(session!.postedBodies[0]), /First brief/)
    await rpc('video_create', draft)
    assert.equal(gateway.sessions.size, 2, 'a successful draft must not be reused')
  })

  it('never resends a first message that was accepted despite a failed response', async t => {
    const { gateway, rpc } = await setup(t)
    gateway.intercept = (method, path) => {
      if (method === 'POST' && path.endsWith('/events')) {
        const [session] = gateway.sessions.values()
        session!.events.push({ type: 'user.message', id: 'accepted' })
        return { status: 503, body: { message: 'private details' } }
      }
    }
    const draft = { prompt: 'Uncertain send' }
    const failed = await rpc('video_create', draft)
    assert.equal(failed.structuredContent.error.partial, true)
    gateway.intercept = undefined
    const retry = await rpc('video_create', draft)
    assert.equal(retry.structuredContent.error.code, 'video/not-ready')
    assert.equal(gateway.sessions.size, 1)
    const [session] = gateway.sessions.values()
    assert.equal(session!.postedBodies.length, 0)
    assert.equal((await rpc('video_status', { session_id: session!.id })).structuredContent.value.status, 'running')
  })

  it('can attach a first file on gateways without GET resources', async t => {
    const { gateway, rpc } = await setup(t)
    const { session_id } = (await rpc('video_create', { prompt: 'Original' })).structuredContent.value
    gateway.intercept = (method, path) => {
      if (method !== 'GET') return
      if (path === '/sessions/' + session_id) return { status: 200, body: { id: session_id, status: 'running' } }
      if (path.endsWith('/resources')) return { status: 405, body: {} }
    }
    const result = await rpc('video_revise', { session_id, assets: [join(REPO_ROOT, 'icon.svg')] })
    assert.equal(result.structuredContent.ok, true)
    assert.equal(gateway.sessions.get(session_id)?.resources.length, 1)
  })

  it('keeps an unsent session failed on refresh and submits the original brief from history', async t => {
    const { gateway, rpc } = await setup(t)
    gateway.intercept = (method, path) => method === 'POST' && /^\/sessions\/[^/]+$/.test(path)
      ? { status: 400, body: { error: { message: 'invalid video model key' } } } : undefined
    await rpc('video_create', { prompt: 'Unsent original brief', assets: [join(REPO_ROOT, 'icon.svg')] })
    const [session] = gateway.sessions.values()
    const session_id = session!.id
    gateway.intercept = undefined
    const refreshed = (await rpc('video_status', { session_id })).structuredContent.value
    assert.equal(refreshed.status, 'failed')
    assert.equal(refreshed.pending_create, undefined)
    const retry = await rpc('video_revise', {
      session_id, resume_only: true, video_model: 'video_wan', assets: [join(REPO_ROOT, 'icon.svg')],
    })
    assert.equal(retry.structuredContent.ok, true)
    assert.equal(session!.postedBodies.length, 1)
    assert.match(JSON.stringify(session!.postedBodies[0]), /Unsent original brief/)
    assert.match(JSON.stringify(session!.postedBodies[0]), /\/data\/inputs\/icon\.svg/)
    assert.equal(gateway.files.size, 1)
    assert.equal(session!.cancelCount, 0)
    assert.equal(session!.resources.length, 1)
    assert.equal(JSON.stringify(session!.postedBodies[0]).split('/data/inputs/icon.svg').length, 2)
  })

  it('preserves an applied director when posting the revision fails and no new director is selected', async t => {
    const { gateway, rpc } = await setup(t, { model: 'ultimate' })
    const { session_id } = (await rpc('video_create', { prompt: 'Original' })).structuredContent.value
    const session = gateway.sessions.get(session_id)!
    const draft = { session_id, instruction: 'Edit', assets: [join(REPO_ROOT, 'icon.svg')] }
    let patches = 0
    let rejectEvents = true
    gateway.intercept = (method, path) => {
      if (method !== 'POST') return
      if (path === '/sessions/' + session_id) patches++
      if (rejectEvents && path.endsWith('/events')) return { status: 503, body: { message: 'private details' } }
    }
    const rejected = await rpc('video_revise', { ...draft, model: 'performance' })
    assert.equal(rejected.structuredContent.error.partial, true)
    assert.match(rejected.structuredContent.error.message, /settings were updated/i)
    assert.equal((await rpc('video_list')).structuredContent.value.jobs[0].spec.model, 'performance')
    rejectEvents = false
    session.status = 'idle'
    const retry = await rpc('video_revise', { ...draft, resume_only: true })
    assert.equal(retry.structuredContent.value.spec.model, 'performance')
    assert.equal(patches, 1)
    assert.equal(session.resources.length, 1)
    assert.equal(gateway.files.size, 1)
    // A later edit from another client can make the saved director stale.
    session.agentPatch = { model: 'ultimate' }
    const next = await rpc('video_revise', { session_id, instruction: 'Another edit' })
    assert.equal(next.structuredContent.value.spec.model, 'ultimate')
    assert.equal(patches, 1)
  })

  it('preserves lookup errors instead of asking for an unrelated director change', async t => {
    const { gateway, rpc } = await setup(t)
    for (const status of [403, 404, 503]) {
      gateway.intercept = (_, path) => path === '/sessions/unavailable'
        ? { status, body: { message: 'private details' } } : undefined
      const res = await rpc('video_revise', { session_id: 'unavailable', instruction: 'hi' })
      const error = res.structuredContent.error
      assert.equal(error.code, status === 403 ? 'video/credential-rejected' : 'video/http-' + status)
      assert.equal(error.recovery, status === 403 ? 'account' : undefined)
      assert.doesNotMatch(error.message, /private details|director/i)
    }
  })

  it('checks the environment preference if the configured director is unavailable', async t => {
    const { gateway, rpc } = await setup(t, { model: 'removed' })
    const previous = process.env.QODER_VIDEO_MODEL
    t.after(() => {
      if (previous === undefined) delete process.env.QODER_VIDEO_MODEL
      else process.env.QODER_VIDEO_MODEL = previous
    })
    process.env.QODER_VIDEO_MODEL = 'performance'
    assert.equal((await rpc('video_models')).structuredContent.value.default_model, 'performance')
    await rpc('video_create', { prompt: 'hi' })
    assert.equal(gateway.agents[0]?.model, 'performance')
  })

  it('returns rate limits without requesting director recovery or retrying the catalog', async t => {
    const { gateway, rpc } = await setup(t)
    let calls = 0
    gateway.intercept = (_, path) => {
      if (path === '/models') {
        calls++
        return { status: 429, body: { error: { type: 'rate_limit_error', message: 'private details' } } }
      }
    }
    const error = (await rpc('video_create', { prompt: 'hi' })).structuredContent.error
    assert.equal(error.code, 'rate_limit_error')
    assert.equal(error.recovery, undefined)
    assert.match(error.message, /rate limit/i)
    assert.equal(calls, 1)
    assert.equal(gateway.sessions.size, 0)
  })

  it('asks for confirmation of general credits in each locale only when required', async t => {
    const { gateway, rpc } = await setup(t)
    for (const quota_type of ['allowance_confirm_required', 'dedicated_credit']) {
      gateway.intercept = (_, path) => path === '/models'
        ? { status: 402, body: { error: { type: 'billing_error', quota_type } } } : undefined
      for (const [locale, pattern] of [['en', /confirm.*general credits/i], ['zh', /确认.*通用/], ['zh-HK', /確認.*通用/], ['ko-KR', /일반.*확인/]] as const) {
        const error = (await rpc('video_create', { prompt: 'hi', locale })).structuredContent.error
        assert.match(error.message, pattern)
        assert.doesNotMatch(error.message, /balance|余额|餘額|잔액/)
      }
    }
  })

  it('blocks stale directors, empty catalogs and outages before provisioning', async t => {
    const { gateway, rpc, command } = await setup(t)
    let status = 200
    let data = [{ id: 'old', is_enabled: false }, { id: 'available', is_enabled: true }]
    gateway.intercept = (_, path) => path === '/models' ? { status, body: { data, message: 'private diagnostic' } } : undefined
    const send = (model?: string) => rpc('video_create', { prompt: 'hi', model })
    assert.equal((await send('old')).structuredContent.error.code, 'video/director-disabled')
    const result = await command('create --model missing hi')
    assert.equal(result.kind, 'error')
    assert.match(result.text, /missing/)
    data = []
    assert.equal((await send()).structuredContent.error.code, 'video/no-directors')
    status = 503
    const failure = await send()
    assert.equal(failure.structuredContent.error.code, 'video/director-catalog')
    assert.doesNotMatch(JSON.stringify(failure), /private diagnostic|HTTP 503/)
    assert.equal(gateway.agents.length + gateway.environments.length + gateway.sessions.size, 0)
  })

  it('handles a rejection after preflight and retries once with the same brief and video model', async t => {
    const { gateway, rpc } = await setup(t, { model: 'chosen' })
    const draft = { prompt: 'hi', video_model: 'video_happywan_prime' }
    const message = "Field 'model' must reference an available model."
    gateway.intercept = (method, path) => {
      if (path === '/models') return { status: 200, body: { data: [{ id: 'next' }, { id: 'chosen' }] } }
      if (path === '/agents' && method === 'POST') return { status: 400, body: { error: { type: 'invalid_request_error', message } } }
    }
    const rejected = await rpc('video_create', draft)
    assert.equal(rejected.structuredContent.error.recovery, 'director')
    assert.equal(rejected.structuredContent.error.modelId, 'chosen')
    assert.doesNotMatch(JSON.stringify(rejected), /must reference|HTTP|Credits|HappyWan/)
    assert.equal(gateway.sessions.size, 0)
    gateway.intercept = (_, path) => path === '/models' ? { status: 200, body: { data: [{ id: 'next' }] } } : undefined
    const job = (await rpc('video_create', { ...draft, model: 'next' })).structuredContent.value
    assert.equal(job.spec.model, 'next')
    assert.equal(job.spec.video_model, draft.video_model)
    assert.equal(job.prompt, 'hi')
    assert.equal(gateway.sessions.get(job.session_id)?.postedBodies.length, 1)
  })

  it('keeps video, account, billing and unrelated gateway errors distinct and private', async t => {
    const { gateway, rpc } = await setup(t)
    for (const [status, error, recovery] of [
      [400, { type: 'invalid_request_error', message: 'invalid video model key' }, 'video'],
      [402, { type: 'billing_error', quota_type: 'credit', message: 'Insufficient credit' }, 'credit'],
      [403, { type: 'permission_error', message: 'Access denied' }, 'account'],
      [429, { type: 'rate_limit_error', message: 'Rate limited' }, undefined],
      [400, { type: 'invalid_request_error', message: "Field 'model.speed' is invalid" }, undefined],
    ] as const) {
      gateway.intercept = (method, path) => method === 'POST' && /^\/sessions\/[^/]+$/.test(path)
        ? { status, body: { error } } : undefined
      const result = await rpc('video_create', { prompt: 'hi', video_model: 'video_happywan_prime' })
      assert.equal(result.structuredContent.error.recovery, recovery)
      assert.ok(!JSON.stringify(result).includes(error.message))
      if (recovery === 'video') assert.match(result.structuredContent.error.message, /HappyWan-Prime/)
    }
    assert.ok([...gateway.sessions.values()].every(session => !session.postedBodies.length))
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
    //    - Read-only passive `video_status` (`allow_auto_resume` omitted) must NOT mutate cloud session yet,
    //      AND must preserve auto-resume eligibility for the subsequent active poll!
    //    - Subsequent active polling (`allow_auto_resume: true`) dispatches `[QODER_VIDEO_AUTO_RESUME]` and returns `running`!
    gateway.injectTransientDropForSession = created.sessionId
    const passiveDropStatus = await harness.execTool('video_status', {
      session_id: created.sessionId,
    })
    assert.equal(passiveDropStatus.status, 'failed', 'Passive read-only status check must not send auto-resume message')
    assert.equal(
      mockSess.postedBodies.some(b => JSON.stringify(b).includes('[QODER_VIDEO_AUTO_RESUME]')),
      false,
      'Passive video_status must not mutate cloud session',
    )

    const healingStatus = await harness.execTool('video_status', {
      session_id: created.sessionId,
      allow_auto_resume: true,
    })
    assert.equal(healingStatus.status, 'running', 'Active poll after passive check must still auto-resume transient drop')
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

    // 7. Test HTTP 206 Partial Content Range streaming + automatic 403 presigned-URL expiry refresh + mandatory scope HMAC token on `/api/qoder-video/media`
    const rpcRoute = harness.connection.routes.get('/api/qoder-video/rpc')!
    const statusRpcRes = await rpcRoute.fetch(new Request('http://localhost/api/qoder-video/rpc', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'video_status', arguments: { session_id: created.sessionId } }),
    }))
    const statusRpcJob = ((await statusRpcRes.json()) as any).structuredContent.value
    const mp4Art = statusRpcJob.artifacts.find((a: any) => a.file_id === mp4FileId)
    assert.ok(mp4Art?.media_url?.includes('token='), 'Issued artifact.media_url must carry a scope-bound HMAC token')

    const mediaRoute = harness.connection.routes.get('/api/qoder-video/media')!
    // Tokenless request on `/api/qoder-video/media` must be rejected with 403
    const tokenlessRes = await mediaRoute.fetch(new Request(
      `http://localhost/api/qoder-video/media?session=${encodeURIComponent(created.sessionId)}&file=${encodeURIComponent(mp4FileId)}&name=launch-promo.mp4`,
      { method: 'GET', headers: { Range: 'bytes=0-7' } },
    ))
    assert.equal(tokenlessRes.status, 403, 'Missing media HMAC token must be rejected with 403')

    gateway.failNextPresigned403 = true
    const presignBefore = gateway.presignRequestCount
    const rangeRes = await mediaRoute.fetch(new Request(
      `http://localhost${mp4Art.media_url}`,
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
    const presignRpcRes = await rpcRoute.fetch(new Request('http://localhost/api/qoder-video/rpc', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'video_presign', arguments: { session_id: created.sessionId, file_id: mp4FileId } }),
    }))
    const presignBody = await presignRpcRes.json() as any
    assert.equal(presignBody.structuredContent.ok, true)
    assert.match(presignBody.structuredContent.value.url, /^\/api\/qoder-video\/media\?.*token=[0-9a-f]{32}.*&retry=\d+$/u)

    // 8. Download deliverables locally via `video_download` tool and verify local file Range 206 serving too
    const downloaded = await harness.execTool('video_download', { session_id: created.sessionId })
    assert.equal(downloaded.status, 'done')
    assert.ok(downloaded.latestVideoPath && existsSync(downloaded.latestVideoPath))
    assert.deepEqual(readFileSync(downloaded.latestVideoPath), mp4Payload)

    const localRangeRes = await mediaRoute.fetch(new Request(
      `http://localhost${mp4Art.media_url}`,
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

    // Schedule cloud completion only AFTER the initial user brief (`POST /sessions/{id}/events`,
    // `rec.postedBodies.length > 0`) has landed, avoiding a CI race between `POST /sessions` and `POST /sessions/{id}/events`.
    const beforeIds = new Set(gateway.sessions.keys())
    const completer = setInterval(() => {
      for (const sid of gateway.sessions.keys()) {
        const rec = gateway.sessions.get(sid)
        if (!beforeIds.has(sid) && rec?.status === 'running' && rec.postedBodies.length > 0) {
          clearInterval(completer)
          gateway.completeSessionWithDeliverables(sid)
        }
      }
    }, 20)

    let waitedResult: any
    try {
      waitedResult = await harness.execTool(
        'video_create',
        {
          prompt: '0-6s: Focal zoom on [Image 1] UI screenshot followed by [Image 2] brand lockup.',
          assets: ['./brand/logo.png'],
          wait: true,
          output_dir: './exports',
        },
        fakeCallerAgent,
      )
    } finally {
      clearInterval(completer)
    }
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
        QODERCN_VPC_ENDPOINT: 'https://demo.vpc.qoder.com.cn',
        QODERCN_VPC_OPENAPI_ENDPOINT: 'https://demo-openapi.vpc.qoder.com.cn',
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
      assert.equal(authVal.vpc_region, 'cn')
      assert.equal(authVal.is_vpc, true)
      assert.equal(authVal.profile_key, 'vpc:demo.vpc.qoder.com.cn')
      assert.equal(authVal.vpc_endpoint, 'https://demo.vpc.qoder.com.cn')
      assert.equal(authVal.vpc_api_endpoint, 'https://demo-api.vpc.qoder.com.cn')
      assert.equal(authVal.vpc_openapi_endpoint, 'https://demo-openapi.vpc.qoder.com.cn')
      assert.equal(
        authVal.base_url,
        'https://demo-api.vpc.qoder.com.cn/api/v1/cloud',
        'QODERCN_VPC_ENDPOINT + QODERCN_VPC_OPENAPI_ENDPOINT must derive <tenant>-api.<suffix>/api/v1/cloud and ignore conflicting public SaaS env URLs',
      )
    } finally {
      await vpcHarness.stop()
    }
  })

  it('enforces VPC fail-closed overrides, scheme validation, explicit openapi.* candidate priority, unowned default-dir protection, core RPC resume_only without instruction, 404 archive cleanup, and interactive custom-gateway auth persistence', async () => {
    // 1. URI scheme validation & explicit `openapi.*` / `api.*` host priority in `vpc-endpoint.ts`
    assert.equal(parseEndpointUrl('ftp://corp.internal/api'), null)
    assert.equal(parseEndpointUrl('ws://127.0.0.1:8080'), null)
    assert.equal(parseEndpointUrl('file:///etc/passwd'), null)
    assert.equal(parseEndpointUrl('mailto:ops@corp.internal'), null)
    assert.equal(parseEndpointUrl('localhost:8080')?.origin, 'http://localhost:8080')
    assert.equal(parseEndpointUrl('corp.internal:8443/v1')?.origin, 'https://corp.internal:8443')

    const explicitOpenapi = parseVpcEndpoint('https://openapi.tenant.example')!
    assert.ok(explicitOpenapi)
    assert.equal(explicitOpenapi.primaryBaseUrl, 'https://openapi.tenant.example/api/v1/cloud')
    assert.equal(explicitOpenapi.profileKey, 'vpc:tenant.example')

    // v0.6.9 CN-only official VPC domain suffixes & hyphenated `-api` / `-openapi` sibling derivation
    assert.equal(isOfficialVpcDomainHost('demo.vpc.qoder.com.cn'), true)
    assert.equal(isOfficialVpcDomainHost('demo-openapi.vpc.qoder.com.cn'), true)
    assert.equal(isOfficialVpcDomainHost('demo.vpc.qoder.cn'), true)
    assert.equal(isOfficialVpcDomainHost('demo.vpc.qoder.com'), false)
    assert.equal(isPublicSaasHost('demo.vpc.qoder.com'), true)
    assert.equal(parseVpcEndpoint('https://demo.vpc.qoder.com'), null)
    assert.equal(deriveCnVpcApiHost('demo.vpc.qoder.com.cn'), 'demo-api.vpc.qoder.com.cn')
    assert.equal(deriveCnVpcOpenapiHost('demo.vpc.qoder.com.cn'), 'demo-openapi.vpc.qoder.com.cn')

    const dualCnVpc = parseVpcConfig({
      vpcEndpoint: 'https://demo.vpc.qoder.com.cn',
      vpcOpenapiEndpoint: 'https://demo-openapi.vpc.qoder.com.cn',
      source: 'env',
    })!
    assert.ok(dualCnVpc)
    assert.equal(dualCnVpc.region, 'cn')
    assert.equal(dualCnVpc.profileKey, 'vpc:demo.vpc.qoder.com.cn')
    assert.equal(dualCnVpc.primaryBaseUrl, 'https://demo-api.vpc.qoder.com.cn/api/v1/cloud')
    assert.equal(dualCnVpc.openapiUrl, 'https://demo-openapi.vpc.qoder.com.cn')
    assert.equal(vpcMatchesUrl(dualCnVpc, 'https://demo-api.vpc.qoder.com.cn/api/v1/cloud'), true)
    assert.equal(vpcMatchesUrl(dualCnVpc, 'https://demo-openapi.vpc.qoder.com.cn/api/v1/cloud'), true)
    assert.equal(vpcMatchesUrl(dualCnVpc, 'https://demo.vpc.qoder.com.cn/api/v1/cloud'), true)
    assert.equal(vpcMatchesUrl(dualCnVpc, 'https://api.qoder.com.cn/api/v1/cloud'), false)
    assert.equal(vpcMetaFromUrl('https://demo-api.vpc.qoder.com.cn/api/v1/cloud')?.profileKey, 'vpc:demo.vpc.qoder.com.cn')
    assert.equal(vpcMetaFromUrl('https://demo-api.vpc.qoder.com.cn/api/v1/cloud')?.openapiUrl, 'https://demo-openapi.vpc.qoder.com.cn')

    // Explicit `QODERCN_VPC_API_ENDPOINT` overrides derived `<tenant>-api` while keeping `openapiUrl` on `-openapi`
    const explicitCnApi = parseVpcConfig({
      vpcEndpoint: 'https://demo.vpc.qoder.com.cn',
      vpcApiEndpoint: 'https://custom-gw.demo.vpc.qoder.com.cn',
      vpcOpenapiEndpoint: 'https://demo-openapi.vpc.qoder.com.cn',
      source: 'env',
    })!
    assert.equal(explicitCnApi.primaryBaseUrl, 'https://custom-gw.demo.vpc.qoder.com.cn/api/v1/cloud')
    assert.equal(explicitCnApi.openapiUrl, 'https://demo-openapi.vpc.qoder.com.cn')

    // Non-empty invalid VPC endpoints (including non-CN `*.vpc.qoder.com`, public SaaS URL, or non-HTTP scheme) must fail closed
    assert.throws(() => detectVpcConfig('https://api.qoder.com', {}), /QODERCN_VPC_ENDPOINT/u)
    assert.throws(() => detectVpcConfig('https://demo.vpc.qoder.com', {}), /QODERCN_VPC_ENDPOINT/u)
    assert.throws(() => detectVpcConfig('ftp://tenant.vpc.qoder.com.cn', {}), /QODERCN_VPC_ENDPOINT/u)
    assert.throws(
      () =>
        detectVpcConfig('', {
          QODERCN_VPC_ENDPOINT: 'https://demo.vpc.qoder.com.cn',
          QODERCN_VPC_OPENAPI_ENDPOINT: 'https://api.qoder.com.cn',
        }),
      /QODERCN_VPC_OPENAPI_ENDPOINT/u,
    )
    await assert.rejects(
      () => bootHarness({ vpcEndpoint: 'https://api.qoder.com', homeDir: join(tmpRoot, 'bad-vpc-cfg'), pluginRoot: REPO_ROOT }),
      /vpcEndpoint is not a valid non-public HTTP\(S\) VPC endpoint/u,
    )

    // 2. Active `VPC_ENDPOINT` must reject mismatched explicit `baseURL`, mismatched non-SaaS `QCA_BASE_URL`, and mismatched `video_auth` `base_url`
    const strictVpcHarness = await bootHarness(
      {
        tokenEnv: 'QODER_PAT',
        homeDir: join(tmpRoot, 'strict-vpc-home'),
        outputDir: join(tmpRoot, 'strict-vpc-out'),
        pluginRoot: REPO_ROOT,
      },
      {
        QODER_PAT: 'pt-strict-vpc-token',
        VPC_ENDPOINT: 'https://acme-corp.vpc.qoder.com.cn',
      },
    )
    try {
      const strictRpc = strictVpcHarness.connection.routes.get('/api/qoder-video/rpc')!
      const mismatchSaveRes = await strictRpc.fetch(new Request('http://localhost/api/qoder-video/rpc', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name: 'video_auth',
          arguments: { token: gateway.token, base_url: gateway.baseURL },
        }),
      }))
      const mismatchSaveJson = await mismatchSaveRes.json() as any
      assert.equal(mismatchSaveJson.structuredContent.ok, false)
      assert.equal(mismatchSaveJson.structuredContent.error.code, 'video/vpc-mismatch')
    } finally {
      await strictVpcHarness.stop()
    }

    const mismatchedBaseHarness = await bootHarness(
      {
        baseURL: 'https://api.qoder.com/api/v1/cloud',
        tokenEnv: 'QODER_PAT',
        homeDir: join(tmpRoot, 'mismatch-base-home'),
        pluginRoot: REPO_ROOT,
      },
      {
        QODER_PAT: 'pt-strict-vpc-token',
        VPC_ENDPOINT: 'https://acme-corp.vpc.qoder.com.cn',
      },
    )
    try {
      const mismatchRpc = mismatchedBaseHarness.connection.routes.get('/api/qoder-video/rpc')!
      const res = await mismatchRpc.fetch(new Request('http://localhost/api/qoder-video/rpc', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name: 'video_auth', arguments: {} }),
      }))
      const body = await res.json() as any
      assert.equal(body.structuredContent.ok, false)
      assert.equal(body.structuredContent.error.code, 'video/vpc-mismatch')
    } finally {
      await mismatchedBaseHarness.stop()
    }

    // 3. Unowned file in dedicated default session directory (`<outputDir>/<session_id>/launch-promo.mp4`) must NOT be treated as owned or overwritten
    const unownedJob = await harness.execTool('video_create', {
      prompt: 'Short 5s macro product reveal.',
      duration_seconds: 5,
    })
    const unownedSess = gateway.sessions.get(unownedJob.sessionId)!
    const shortBrief = String((unownedSess.postedBodies[0]?.events as any)?.[0]?.content?.[0]?.text ?? '')
    assert.ok(shortBrief.includes('1 段'), '5s target duration should request 1 short shot instead of impossible 3-8 shots')

    // Test core RPC `video_revise({ session_id, resume_only: true })` WITHOUT `instruction`
    await harness.execTool('video_cancel', { session_id: unownedJob.sessionId })
    const rpcRoute = harness.connection.routes.get('/api/qoder-video/rpc')!
    const coreResumeRes = await rpcRoute.fetch(new Request('http://localhost/api/qoder-video/rpc', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: 'video_revise',
        arguments: { session_id: unownedJob.sessionId, resume_only: true },
      }),
    }))
    const coreResumeBody = await coreResumeRes.json() as any
    assert.equal(coreResumeBody.structuredContent.ok, true, 'Core RPC video_revise should accept resume_only:true without instruction')
    assert.equal(coreResumeBody.structuredContent.value.status, 'running')

    // Test `video_status({ wait_seconds: 1, allow_auto_resume: false })` respects opt-out across polls
    gateway.injectTransientDropForSession = unownedJob.sessionId
    const optOutStatus = await harness.execTool('video_status', {
      session_id: unownedJob.sessionId,
      wait_seconds: 1,
      allow_auto_resume: false,
    })
    assert.equal(optOutStatus.status, 'failed', 'allow_auto_resume:false must prevent auto-resume even when wait_seconds > 0')
    // Active poll afterwards still recovers
    const recoveredAfterOptOut = await harness.execTool('video_status', {
      session_id: unownedJob.sessionId,
      allow_auto_resume: true,
    })
    assert.equal(recoveredAfterOptOut.status, 'running')

    const authenticCloudBytes = Buffer.from('00000018667479706d703432_AUTHENTIC_CLOUD_DELIVERABLE_BYTES', 'utf8')
    const unownedDecoyBytes = Buffer.alloc(authenticCloudBytes.byteLength, 0x58) // exact same byte size!
    const dedicatedSessionDir = join(tmpRoot, 'movies', unownedJob.sessionId)
    mkdirSync(dedicatedSessionDir, { recursive: true })
    const unownedInDefaultDir = join(dedicatedSessionDir, 'launch-promo.mp4')
    writeFileSync(unownedInDefaultDir, unownedDecoyBytes)

    gateway.completeSessionWithDeliverables(unownedJob.sessionId, authenticCloudBytes)

    const statusBeforeDlRes = await rpcRoute.fetch(new Request('http://localhost/api/qoder-video/rpc', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'video_status', arguments: { session_id: unownedJob.sessionId } }),
    }))
    const statusBeforeDl = ((await statusBeforeDlRes.json()) as any).structuredContent.value
    const mp4BeforeDl = statusBeforeDl.artifacts.find((a: any) => a.filename === 'launch-promo.mp4')
    assert.equal(mp4BeforeDl.local_path, null, 'Unowned file in default session dir must not be reported as local_path before download')

    const dlDefaultDir = await harness.execTool('video_download', { session_id: unownedJob.sessionId })
    assert.equal(dlDefaultDir.status, 'done')
    assert.notEqual(dlDefaultDir.latestVideoPath, unownedInDefaultDir, 'Must not reuse or clobber unowned file in default session dir')
    assert.deepEqual(readFileSync(unownedInDefaultDir), unownedDecoyBytes)
    assert.deepEqual(readFileSync(dlDefaultDir.latestVideoPath!), authenticCloudBytes)

    // 4. `/qoder-video download` `--file` flag validation
    const cmd = harness.commands.registered.get('qoder-video')!
    const badFileFlag1 = await cmd.handler({ rawInput: `download ${unownedJob.sessionId} --file`, signal: AbortSignal.timeout(5_000) } as any) as any
    assert.equal(badFileFlag1.kind, 'error')
    assert.match(badFileFlag1.text, /Missing <file_id> after --file/u)
    const badFileFlag2 = await cmd.handler({ rawInput: `download ${unownedJob.sessionId} --file --retry`, signal: AbortSignal.timeout(5_000) } as any) as any
    assert.equal(badFileFlag2.kind, 'error')
    assert.match(badFileFlag2.text, /Missing <file_id> after --file/u)

    // 5. HTTP 404 on `/sessions/{id}/archive` should treat already-deleted remote session as archived and clean up local state
    gateway.sessions.delete(unownedJob.sessionId)
    const archived404 = await harness.execTool('video_cancel', {
      session_id: unownedJob.sessionId,
      archive: true,
    })
    assert.equal(archived404.status, 'archived')

    // 6. Interactive custom-gateway `video_auth` persistence (`active_profile`) + regional `state-global-prod.json` -> `state-vpc-*.json` migration
    const interactiveHome = join(tmpRoot, 'interactive-custom-home')
    mkdirSync(interactiveHome, { recursive: true })
    const migratedSess = await harness.execTool('video_create', { prompt: 'Legacy custom gateway migration test' })
    writeFileSync(
      join(interactiveHome, 'state-global-prod.json'),
      JSON.stringify({
        profile_key: 'global:prod',
        jobs: [
          {
            session_id: migratedSess.sessionId,
            title: 'Migrated Custom Gateway Job',
            status: 'running',
            profile_key: 'global:prod',
            base_url: gateway.baseURL,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          },
        ],
      }),
    )

    const interactiveHarness = await bootHarness({
      homeDir: interactiveHome,
      outputDir: join(tmpRoot, 'interactive-custom-out'),
      pluginRoot: REPO_ROOT,
    })
    try {
      const iRpc = interactiveHarness.connection.routes.get('/api/qoder-video/rpc')!
      const saveCustomRes = await iRpc.fetch(new Request('http://localhost/api/qoder-video/rpc', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name: 'video_auth',
          arguments: { token: gateway.token, base_url: gateway.baseURL },
        }),
      }))
      const saveCustomVal = ((await saveCustomRes.json()) as any).structuredContent.value
      assert.equal(saveCustomVal.configured, true)
      assert.equal(saveCustomVal.is_vpc, true)
      assert.equal(saveCustomVal.base_url, gateway.baseURL)

      const migratedList = await interactiveHarness.execTool('video_list', { limit: 10 })
      assert.ok(
        migratedList.jobs.some((j: any) => j.sessionId === migratedSess.sessionId),
        'Pre-upgrade custom-baseURL job in state-global-prod.json should migrate into state-vpc-*.json',
      )

      const clearCustomRes = await iRpc.fetch(new Request('http://localhost/api/qoder-video/rpc', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name: 'video_auth', arguments: { clear: true } }),
      }))
      const clearCustomVal = ((await clearCustomRes.json()) as any).structuredContent.value
      assert.equal(clearCustomVal.configured, false)
    } finally {
      await interactiveHarness.stop()
    }
  })

  it('supports v0.7.7 capabilities: Seedance models, source-video subject edits, sample streaming, OSS accelerate, SHA-256 preupload cache, uncapped transcripts, and unread state', async () => {
    // 1. Seedance 2.5 / 2.0 schema validation + agent toolset + brief
    const createDef = harness.tools.registered.get('video_create')!
    for (const modelId of [
      'video_seedance_25',
      'video_seedance_25_flash',
      'video_seedance_20',
      'video_seedance_20_fast',
      'video_seedance_20_mini',
    ]) {
      validateJsonSchemaValue(createDef.parameters, { prompt: 'Test Seedance', video_model: modelId })
    }

    const seedanceJob = await harness.execTool('video_create', {
      prompt: '一镜到底跟拍机甲滑板少年穿过霓虹雨夜街巷',
      video_model: 'video_seedance_25',
    })
    const seedanceSess = gateway.sessions.get(seedanceJob.sessionId)!
    assert.match(JSON.stringify(seedanceSess.agentPatch?.tools), /video_seedance_25/)
    const continuousBrief = String((seedanceSess.postedBodies[0]?.events as any)?.[0]?.content?.[0]?.text ?? '')
    assert.match(continuousBrief, /单镜连贯 \/ 一镜到底/u)
    assert.match(continuousBrief, /Seedance 模型约束（当前模型：video_seedance_25）/u)
    assert.doesNotMatch(continuousBrief, /分镜并行生成/u)

    // 2. Source-video subject edit prompt ("锁拍不锁骨" + original audio reuse + omit 15s default duration)
    // and sample asset materialization (`sample:<file>:<mountName>`)
    const sampleMp4 = join(tmpRoot, 'source-cat.mp4')
    writeFileSync(sampleMp4, Buffer.from('00000018667479706d703432_SOURCE_CAT', 'utf8'))
    const sourceEditJob = await harness.execTool('video_create', {
      prompt: '把原视频里的猫咪替换成图1中的潮玩角色，保留原片影棚布光、推拉俯拍运镜与配乐卡点',
      assets: [sampleMp4, 'sample:shoe-reference.webp:图1'],
      video_model: 'video_happywan_prime',
    })
    const sourceEditSess = gateway.sessions.get(sourceEditJob.sessionId)!
    const sourceEditBrief = String((sourceEditSess.postedBodies[0]?.events as any)?.[0]?.content?.[0]?.text ?? '')
    assert.match(sourceEditBrief, /锁拍不锁骨/u)
    assert.match(sourceEditBrief, /-map 0:v:0 -map 1:a:0/u)
    assert.doesNotMatch(sourceEditBrief, /目标成片总时长：约 15 秒/u)
    assert.ok(
      sourceEditSess.resources.some((r: any) => String(r.mount_path || '').endsWith('/图1.webp')),
      'Bundled sample asset should materialize and mount under custom alias 图1.webp',
    )

    // 3. `/api/qoder-video/samples` HTTP 206 Range streaming + traversal block + VPC fail-closed block
    const sampleRoute = harness.connection.routes.get('/api/qoder-video/samples')!
    assert.ok(sampleRoute, '/api/qoder-video/samples route must be registered')
    const rangeSampleRes = await sampleRoute.fetch(
      new Request('http://localhost/api/qoder-video/samples?name=cat-cover.webp', {
        method: 'GET',
        headers: { Range: 'bytes=0-11' },
      }),
    )
    assert.equal(rangeSampleRes.status, 206)
    assert.equal(rangeSampleRes.headers.get('content-type'), 'image/webp')
    const rangeBytes = new Uint8Array(await rangeSampleRes.arrayBuffer())
    assert.equal(rangeBytes.byteLength, 12)
    assert.equal(Buffer.from(rangeBytes.slice(0, 4)).toString('ascii'), 'RIFF')

    const traversalSampleRes = await sampleRoute.fetch(
      new Request('http://localhost/api/qoder-video/samples?name=../package.json', { method: 'GET' }),
    )
    assert.equal(traversalSampleRes.status, 404)

    const vpcSampleHarness = await bootHarness(
      {
        homeDir: join(tmpRoot, 'vpc-sample-home'),
        pluginRoot: REPO_ROOT,
      },
      {
        QODER_PAT: 'pt-strict-vpc-token',
        VPC_ENDPOINT: 'https://acme-corp.vpc.qoder.com.cn',
      },
    )
    try {
      const vpcSampleRoute = vpcSampleHarness.connection.routes.get('/api/qoder-video/samples')!
      const vpcSampleRes = await vpcSampleRoute.fetch(
        new Request('http://localhost/api/qoder-video/samples?name=cat.mp4', { method: 'GET' }),
      )
      assert.equal(vpcSampleRes.status, 404, 'VPC environments must disable remote public OSS sample proxy fail-closed')
    } finally {
      await vpcSampleHarness.stop()
    }

    // 4. Alibaba Cloud OSS Global Accelerate rewriting & negative-cache fallback
    clearOssAccelerateCache()
    const regionalUrl = 'https://qoder-video-prod.oss-cn-beijing.aliyuncs.com/out/clip.mp4?Expires=1999999999&Signature=abc'
    const cand = resolveOssAccelerateCandidate(regionalUrl, { isVpc: false, enabled: true })
    assert.equal(cand.bucket, 'qoder-video-prod')
    assert.match(cand.primaryUrl, /^https:\/\/qoder-video-prod\.oss-accelerate\.aliyuncs\.com\/out\/clip\.mp4\?/)
    assert.equal(cand.fallbackUrl, regionalUrl)

    assert.equal(
      resolveOssAccelerateCandidate(regionalUrl, { isVpc: true, enabled: true }).fallbackUrl,
      '',
      'VPC mode must never rewrite OSS URLs to public oss-accelerate',
    )
    const v4HostSigned =
      'https://qoder-video-prod.oss-cn-beijing.aliyuncs.com/out/clip.mp4?x-oss-additional-headers=host&x-oss-signature=xyz'
    assert.equal(
      resolveOssAccelerateCandidate(v4HostSigned, { isVpc: false, enabled: true }).fallbackUrl,
      '',
      'OSS V4 Host-signed URLs must not rewrite hostname',
    )

    const attemptedHosts: string[] = []
    const fallbackRes = await fetchWithOssAccelerate(
      regionalUrl,
      {},
      {
        isVpc: false,
        enabled: true,
        fetchImpl: async (u: string) => {
          const host = new URL(u).hostname
          attemptedHosts.push(host)
          if (host.includes('oss-accelerate')) return new Response('AccelerateNotEnabled', { status: 400 })
          return new Response('OK_REGIONAL', { status: 200 })
        },
      },
    )
    assert.equal(fallbackRes.status, 200)
    assert.deepEqual(attemptedHosts, [
      'qoder-video-prod.oss-accelerate.aliyuncs.com',
      'qoder-video-prod.oss-cn-beijing.aliyuncs.com',
    ])
    assert.equal(
      resolveOssAccelerateCandidate(regionalUrl, { isVpc: false, enabled: true }).fallbackUrl,
      '',
      '400 failure should negative-cache unsupported accelerate bucket',
    )
    clearOssAccelerateCache()

    // 5. `video_preupload_assets` SHA-256 `file_id` cache reuse + stale `file_id` eviction recovery
    const preuploadAssetPath = join(tmpRoot, 'cached-hero.png')
    writeFileSync(preuploadAssetPath, Buffer.from('89504e470d0a1a0a_UNIQUE_PREUPLOAD_PNG_PAYLOAD', 'utf8'))
    const filesBeforePreupload = gateway.files.size
    const rpcRoute = harness.connection.routes.get('/api/qoder-video/rpc')!
    const preRes = await rpcRoute.fetch(
      new Request('http://localhost/api/qoder-video/rpc', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name: 'video_preupload_assets',
          arguments: { assets: [preuploadAssetPath] },
        }),
      }),
    )
    const preVal = ((await preRes.json()) as any).structuredContent.value
    assert.equal(preVal.preuploaded, 1)
    assert.equal(gateway.files.size, filesBeforePreupload + 1)

    // Subsequent `video_create` with the same file bytes reuses cached `file_id` with 0 new `/files` uploads
    const cachedCreate = await harness.execTool('video_create', {
      prompt: 'Use preuploaded PNG without re-uploading bytes',
      assets: [preuploadAssetPath],
    })
    assert.equal(gateway.files.size, filesBeforePreupload + 1, 'SHA-256 cache must skip duplicate /files upload')
    assert.equal(gateway.sessions.get(cachedCreate.sessionId)!.resources.length, 1)

    // If the cached `file_id` expires on the gateway, `createOrResumeDraft` evicts it and re-uploads cleanly
    let rejectedStaleOnce = false
    gateway.intercept = (method, path) => {
      if (!rejectedStaleOnce && method === 'POST' && path.endsWith('/sessions')) {
        rejectedStaleOnce = true
        return { status: 400, body: { error: { message: 'file_id not found or expired' } } }
      }
    }
    try {
      const recoveredStale = await harness.execTool('video_create', {
        prompt: 'Recover automatically when cached file_id expires remotely',
        assets: [preuploadAssetPath],
      })
      assert.equal(rejectedStaleOnce, true)
      assert.equal(gateway.files.size, filesBeforePreupload + 2, 'Expired file_id must be evicted and re-uploaded once')
      assert.equal(gateway.sessions.get(recoveredStale.sessionId)!.resources.length, 1)
    } finally {
      gateway.intercept = undefined
    }

    // 6. Uncapped transcript (> 140 events preserved without 120-item truncation) + `unread` / `mark_read` lifecycle
    const longSessId = cachedCreate.sessionId
    const longSess = gateway.sessions.get(longSessId)!
    for (let i = 0; i < 135; i += 1) {
      const tid = `tu_bulk_${i}`
      longSess.events.push(
        {
          id: `ev_tu_${i}`,
          type: 'agent.tool_use',
          tool_use_id: tid,
          name: 'Bash',
          input: { command: `echo shot_${i}` },
          processed_at: new Date(Date.now() + i * 10).toISOString(),
        },
        {
          id: `ev_tr_${i}`,
          type: 'agent.tool_result',
          tool_use_id: tid,
          is_error: false,
          content: [{ type: 'text', text: `ok_${i}` }],
          processed_at: new Date(Date.now() + i * 10 + 5).toISOString(),
        },
      )
    }
    gateway.completeSessionWithDeliverables(longSessId)

    // Background poll (`mark_read: false`) transitions `running -> done` and sets `unread: true`
    const bgStatusRes = await rpcRoute.fetch(
      new Request('http://localhost/api/qoder-video/rpc', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name: 'video_status',
          arguments: { session_id: longSessId, mark_read: false },
        }),
      }),
    )
    const bgJob = ((await bgStatusRes.json()) as any).structuredContent.value
    assert.equal(bgJob.status, 'done')
    assert.equal(bgJob.unread, true, 'Background completion must mark job unread')
    assert.ok(!bgJob.transcript_compacted)
    assert.ok(bgJob.transcript.length >= 130, `Transcript must not truncate at 120 items (got ${bgJob.transcript.length})`)

    // Foreground poll (`mark_read: true`, `prefer_cache: true`) clears `unread` and preserves full transcript
    const fgStatusRes = await rpcRoute.fetch(
      new Request('http://localhost/api/qoder-video/rpc', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name: 'video_status',
          arguments: { session_id: longSessId, prefer_cache: true, mark_read: true },
        }),
      }),
    )
    const fgJob = ((await fgStatusRes.json()) as any).structuredContent.value
    assert.equal(fgJob.unread, false, 'mark_read:true must clear unread state')
    assert.equal(fgJob.transcript.length, bgJob.transcript.length)
  })
})
