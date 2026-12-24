import assert from 'node:assert/strict'
import { AsyncLocalStorage } from 'node:async_hooks'
import { channel } from 'node:diagnostics_channel'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createVideoCore, createQoderVideoTools } from '../src/index.ts'
import { startMockVideoGateway, type MockVideoGateway } from './mock-video-server.ts'

const icon = fileURLToPath(new URL('../icon.svg', import.meta.url))
const draft = { title: 'Public title', prompt: 'Private unsent brief' }
const rejectPatch = (method: string, path: string) =>
  method === 'POST' && /^\/sessions\/[^/]+$/.test(path)
    ? { status: 400, body: { error: { message: 'invalid video model key' } } } : undefined

async function setup(t: TestContext) {
  const homeDir = mkdtempSync(join(tmpdir(), 'dsh-submission-'))
  const gateway = await startMockVideoGateway('pt-primary', ['pt-secondary'])
  t.after(async () => {
    await gateway.close()
    rmSync(homeDir, { recursive: true, force: true })
  })
  const makeCore = (resolveHostAuth = async () => null) =>
    createVideoCore({ homeDir, defaultVideoModel: () => 'video_happywan_prime', stageDir: join(homeDir, 'stage'), resolveHostAuth })
  const core = makeCore()
  const connect = (target: MockVideoGateway, token = target.token) =>
    core.saveCredential({ token, base_url: target.baseURL })
  await connect(gateway)
  const failFirst = async (args: Record<string, unknown> = draft) => {
    gateway.intercept = rejectPatch
    const result = await core.callTool('video_create', args)
    gateway.intercept = undefined
    assert(!result.structuredContent.ok && result.structuredContent.error.partial)
    const [session] = gateway.sessions.values()
    assert(session)
    assert.equal(session.postedBodies.length, 0)
    return session
  }
  return { core, gateway, connect, makeCore, failFirst, homeDir }
}

test('releases the async credential store after both success and failure', async t => {
  const { core, makeCore } = await setup(t)
  const disable = t.mock.method(AsyncLocalStorage.prototype, 'disable')
  await core.invokeTool('video_create', draft)
  const second = makeCore()
  await second.callTool('video_create', { ...draft, model: 'unavailable' })
  assert(new Set(disable.mock.calls.map(call => call.this)).size >= 2)
})

test('binds the DSH submission before reading chat attachments', async t => {
  const { core, gateway, connect } = await setup(t)
  const other = await startMockVideoGateway('pt-other')
  t.after(() => other.close())
  const started = Promise.withResolvers<void>()
  const release = Promise.withResolvers<void>()
  const ctx = { get: (key: string) => key === 'attachments' ? {
    async readImage() {
      started.resolve()
      await release.promise
      return { data: Buffer.from('private'), ref: { mediaType: 'image/png' } }
    },
  } : undefined }
  const agent = { session: { deriveMessages: () => [
    { role: 'user', content: [{ type: 'image', attachment: { name: 'input.png' } }] },
  ] } }
  const tool = createQoderVideoTools(core, { ctx: ctx as any }).find(t => t.name === 'video_create')!
  const pending = tool.execute(draft, { agent, signal: t.signal } as any)
  await started.promise
  try { await connect(other) } finally { release.resolve() }
  await assert.rejects(Promise.resolve(pending), { code: 'video/connection-changed' })
  assert.equal(gateway.sessions.size + other.sessions.size + other.files.size + other.agents.length, 0)
})

test('rejects a shared profile change during the first host credential lookup', async t => {
  const { makeCore, connect } = await setup(t)
  const other = await startMockVideoGateway('pt-other')
  t.after(() => other.close())
  const release = Promise.withResolvers<null>()
  const second = makeCore(() => release.promise)
  const pending = second.callTool('video_create', { ...draft, assets: [icon] })
  await connect(other)
  release.resolve(null)
  const result = (await pending).structuredContent
  assert(!result.ok && result.error.code === 'video/connection-changed')
  assert.equal(other.sessions.size + other.files.size, 0)
})

for (const outcome of ['terminated', 'other message']) {
  test('keeps a local brief private after ' + outcome, async t => {
    const { core, gateway, connect, failFirst } = await setup(t)
    const session = await failFirst()
    if (outcome === 'terminated') session.status = 'terminated'
    else session.events.push({ id: 'other', type: 'user.message', content: [{ type: 'text', text: 'Unrelated' }] })
    await core.invokeTool('video_status', { session_id: session.id })
    assert.equal(session.postedBodies.length, 0)
    assert(!session.title.includes(draft.prompt))
    await connect(gateway, 'pt-secondary')
    for (const tool of ['video_list', 'open_video_studio']) {
      assert(!JSON.stringify((await core.invokeTool(tool)).value.jobs).includes(draft.prompt))
    }
  })
}

test('two plugin instances cannot enqueue the first brief twice', async t => {
  const { core, makeCore, gateway, failFirst } = await setup(t)
  const session = await failFirst()
  const entered = Promise.withResolvers<void>()
  const release = Promise.withResolvers<void>()
  gateway.intercept = async (method, path) => {
    if (method === 'GET' && path.endsWith('/events')) {
      entered.resolve()
      await release.promise
      return { status: 200, body: { data: [], has_more: false } }
    }
  }
  const args = { ...draft, video_model: 'video_wan' }
  const first = core.callTool('video_create', args)
  await entered.promise
  try {
    const other = await makeCore().callTool('video_create', args)
    assert(!other.structuredContent.ok && other.structuredContent.error.code === 'video/not-ready')
  } finally {
    release.resolve()
  }
  assert((await first).structuredContent.ok)
  assert.deepEqual(session.postedBodies.map(body => body.busy_mode), ['reject'])
  assert.equal(gateway.sessions.size, 1)
})

test('an empty first event page cannot prove that a failed POST was not accepted', async t => {
  const { core, gateway } = await setup(t)
  gateway.intercept = (method, path) => {
    if (method === 'POST' && path.endsWith('/events')) {
      const [session] = gateway.sessions.values()
      session!.events.push({ type: 'user.message', id: 'received' })
      return { status: 503, body: {} }
    }
    if (method === 'GET' && path.endsWith('/events')) return { status: 200, body: { data: [] } }
  }
  assert(!(await core.callTool('video_create', draft)).structuredContent.ok)
  const [session] = gateway.sessions.values()
  gateway.intercept = (method, path) => method === 'GET' && path.endsWith('/events')
    ? { status: 200, body: { data: [] } } : undefined
  assert(!(await core.callTool('video_create', draft)).structuredContent.ok)
  assert(!(await core.callTool('video_revise', { session_id: session!.id, resume_only: true })).structuredContent.ok)
  assert.equal(session!.postedBodies.length, 0)
  assert.equal(gateway.sessions.size, 1)
})

test('confirms cancellation on an unsent session and allows a later resume', async t => {
  const { core, failFirst } = await setup(t)
  const session = await failFirst()
  const args = { session_id: session.id }
  await core.invokeTool('video_cancel', args)
  const status = (await core.invokeTool('video_status', args)).value
  assert.equal(status.status, 'cancelled')
  assert.equal(status.cancel_pending, false)
  await core.invokeTool('video_revise', { ...args, resume_only: true, video_model: 'video_wan' })
  assert.equal(session.postedBodies.length, 1)
})

test('only abandons an unverifiable draft on explicit request', async t => {
  const { core, gateway, failFirst } = await setup(t)
  const args = { ...draft, assets: [icon] }
  const session = await failFirst(args)
  gateway.intercept = (method, path) => {
    if (method !== 'GET') return
    if (path === '/sessions/' + session.id) return { status: 200, body: { id: session.id, status: 'running' } }
    if (path.endsWith('/resources')) return { status: 405, body: {} }
  }
  const failed = (await core.callTool('video_create', args)).structuredContent
  assert(!failed.ok && failed.error.recovery === 'restart')
  assert.equal(failed.error.restartFrom, session.id)
  assert.equal(gateway.sessions.size, 1)
  await core.invokeTool('video_create', { ...args, restart_from: failed.error.restartFrom })
  assert.equal(gateway.sessions.size, 2)
  assert.equal(session.postedBodies.length + session.cancelCount, 0)
})

test('preserves a full Unicode brief when resuming a rejected creation from history', async t => {
  const { core, failFirst } = await setup(t)
  const prompt = 'x'.repeat(7996) + '🏁🏁AB'
  const session = await failFirst({ ...draft, prompt })
  await core.invokeTool('video_revise', { session_id: session.id, resume_only: true })
  assert(JSON.stringify(session.postedBodies).includes(prompt))
})

test('reuses the file and exact mount after a lost acknowledgement', async t => {
  const { core, gateway } = await setup(t)
  const { session_id } = (await core.invokeTool('video_create', draft)).value
  const session = gateway.sessions.get(session_id)!
  const args = { session_id, instruction: 'Edit', assets: [icon] }
  gateway.intercept = (method, path) => {
    if (method === 'POST' && path.endsWith('/resources')) {
      const [file] = gateway.files.values()
      session.resources.push({ type: 'file', file_id: file!.id, mount_path: '/data/inputs/icon.svg' })
      return { status: 503, body: {} }
    }
  }
  assert(!(await core.callTool('video_revise', args)).structuredContent.ok)
  gateway.intercept = undefined
  await core.invokeTool('video_revise', args)
  assert.equal(gateway.files.size, 1)
  assert.deepEqual(session.resources.map(m => m.mount_path), ['/data/inputs/icon.svg'])
})

test('a partial second attempt keeps confirmed mounts later in the original order', async t => {
  const { core, gateway, homeDir } = await setup(t)
  const { session_id } = (await core.invokeTool('video_create', draft)).value
  const session = gateway.sessions.get(session_id)!
  const [a, b, c] = ['a.svg', 'b.svg', 'c.svg'].map(name => {
    const path = join(homeDir, name)
    writeFileSync(path, name)
    return path
  })
  const args = { session_id, instruction: 'edit', video_model: 'video_wan' }
  gateway.intercept = rejectPatch
  assert(!(await core.callTool('video_revise', { ...args, assets: [a, b] })).structuredContent.ok)
  gateway.intercept = (method, path) => method === 'POST' && path.endsWith('/resources')
    ? { status: 503, body: {} } : undefined
  const retry = { ...args, assets: [a, c, b] }
  assert(!(await core.callTool('video_revise', retry)).structuredContent.ok)
  gateway.intercept = undefined
  await core.invokeTool('video_revise', retry)
  assert.deepEqual(session.resources.map(m => m.mount_path), [
    '/data/inputs/a.svg', '/data/inputs/b.svg', '/data/inputs/c.svg',
  ])
})

test('finds confirmed mounts beyond the first page of resources', async t => {
  const { core, gateway } = await setup(t)
  const { session_id } = (await core.invokeTool('video_create', draft)).value
  const session = gateway.sessions.get(session_id)!
  const args = { session_id, instruction: 'Edit', assets: [icon], video_model: 'video_wan' }
  gateway.intercept = rejectPatch
  assert(!(await core.callTool('video_revise', args)).structuredContent.ok)
  const cursors: (string | null)[] = []
  gateway.intercept = (method, path, request) => {
    if (method !== 'GET') return
    if (path === '/sessions/' + session_id) return { status: 200, body: { id: session_id, status: 'running' } }
    if (path.endsWith('/resources')) {
      const cursor = request.query.get('after_id')
      cursors.push(cursor)
      return { status: 200, body: cursor === 'previous'
        ? { data: session.resources, has_more: false }
        : { data: [{ id: 'previous' }], has_more: true } }
    }
  }
  await core.invokeTool('video_revise', args)
  assert.deepEqual(cursors, [null, 'previous'])
  assert.equal(gateway.files.size, 1)
  assert.equal(session.resources.length, 1)
})

test('refreshes the displayed director from the live session', async t => {
  const { core, gateway } = await setup(t)
  const { session_id } = (await core.invokeTool('video_create', { ...draft, model: 'performance' })).value
  const session = gateway.sessions.get(session_id)!
  session.agentPatch = { model: { id: 'ultimate' } }
  const poll = await core.invokeTool('video_status', { session_id })
  const sent = await core.invokeTool('video_revise', { session_id, instruction: 'Edit' })
  assert.equal(poll.value.spec.model, 'ultimate')
  assert.equal(sent.value.spec.model, poll.value.spec.model)
})

test('terminal billing overrides an earlier retry and uses the same localized instructions', async t => {
  const { core, gateway } = await setup(t)
  const { session_id } = (await core.invokeTool('video_create', draft)).value
  const session = gateway.sessions.get(session_id)!
  session.status = 'idle'
  session.events.push(
    { type: 'session.error', id: 'temp', error: { type: 'model_request_failed', retry_status: { type: 'retrying' } } },
    { type: 'session.error', id: 'bill', error: { type: 'billing_error', sub_code: 'MODEL_PAID_CONFIRM_REQUIRED',
      message: 'private billing detail', retry_status: { type: 'terminal' } } },
    { type: 'session.status_idle', id: 'stop', stop_reason: { type: 'error' } },
  )
  const { value } = await core.invokeTool('video_status', { session_id, allow_auto_resume: true, locale: 'en' })
  assert.equal(session.postedBodies.length, 1)
  assert.equal(value.status, 'failed')
  assert.match(value.failure_reason, /Confirm.*general Credits/)
  assert.doesNotMatch(JSON.stringify(value), /private billing detail/)
})

test('a concurrent poll cannot overwrite a successful recovery after a passive read', async t => {
  const { core, gateway } = await setup(t)
  const { session_id } = (await core.invokeTool('video_create', draft)).value
  gateway.injectTransientDropForSession = session_id
  assert.equal((await core.invokeTool('video_status', { session_id })).value.status, 'failed')
  const entered = Promise.withResolvers<void>()
  const release = Promise.withResolvers<void>()
  gateway.intercept = async (_, path) => {
    if (path === '/models') {
      entered.resolve()
      await release.promise
    }
    return undefined
  }
  const args = { session_id, allow_auto_resume: true }
  const first = core.invokeTool('video_status', args)
  await entered.promise
  try { await core.invokeTool('video_status', args) } finally { release.resolve() }
  assert.equal((await first).value.status, 'running')
  assert.equal(gateway.sessions.get(session_id)!.postedBodies.length, 2)
})

test('reports catalog outages without emitting gateway details or filtering enabled IDs by display rules', async t => {
  const { core, gateway } = await setup(t)
  const errors: unknown[] = []
  const failures = channel('qoder-video.catalog.failure')
  const record = (e: unknown) => errors.push(e)
  failures.subscribe(record)
  t.after(() => { failures.unsubscribe(record) })
  gateway.intercept = (_, path) => path === '/models' ? { status: 503, body: { message: 'private' } } : undefined
  const listing = await core.invokeTool('video_models', { locale: 'en' })
  assert.match(listing.text, /Could not load/)
  assert.equal(errors.length, 1)
  assert.doesNotMatch(JSON.stringify(errors), /private|pt-primary/)
  assert.equal((await core.invokeTool('open_video_studio')).value.model_source, 'unavailable')
  gateway.intercept = (_, path) => path === '/models'
    ? { status: 200, body: { data: [{ id: 'org@director' }, { id: 'fallback' }] } } : undefined
  const created = await core.invokeTool('video_create', { ...draft, model: 'org@director' })
  assert.equal(created.value.spec.model, 'org@director')
})

test('refuses an oversized brief before provisioning and accepts a configured credential on cold start', async t => {
  const { homeDir, gateway } = await setup(t)
  const other = await startMockVideoGateway('pt-configured')
  t.after(() => other.close())
  const core = createVideoCore({ homeDir, resolveHostAuth: async () => ({
    token: other.token, kind: 'pat', base_url: other.baseURL, priority: 'config',
  }) })
  const result = (await core.callTool('video_create', { prompt: '字'.repeat(8001) })).structuredContent
  assert(!result.ok && result.error.code === 'video/bad-request')
  assert.equal(other.agents.length + gateway.agents.length, 0)
  await core.invokeTool('video_create', draft)
  assert.equal(other.sessions.size, 1)
  assert.equal(gateway.sessions.size, 0)
})

test('uses a fresh key and omits interjection opt-in when a legacy gateway rejects busy_mode', async t => {
  const { gateway, core } = await setup(t)
  const keys: unknown[] = []
  gateway.intercept = (method, path, request) => {
    if (method !== 'POST' || !path.endsWith('/events')) return
    keys.push(request.headers['idempotency-key'])
    if (request.json().busy_mode === 'reject') {
      return { status: 400, body: { message: 'json: unknown field "busy_mode"' } }
    }
    assert.doesNotMatch(String(request.headers['x-qoder-beta']), /interjection/)
  }
  await core.invokeTool('video_create', draft)
  assert.equal(keys.length, 2)
  assert(keys[0] && keys[1] && keys[0] !== keys[1])
  const [session] = gateway.sessions.values()
  assert.equal(session!.postedBodies.length, 1)
  gateway.intercept = (method, path) => method === 'POST' && path.endsWith('/events')
    ? { status: 409, body: { message: 'Idempotency key already used for this path.' } } : undefined
  const revision = await core.callTool('video_revise', { session_id: session!.id, instruction: 'Edit' })
  assert(!revision.structuredContent.ok)
  assert.equal(session!.cancelCount, 0)
})

test('public schemas cover the fields Studio sends and retain optional auth results', async t => {
  const { core, gateway, connect } = await setup(t)
  const status = await connect(gateway)
  assert.equal(status.same_connection, true)
  const definitions = core.tools('en') as Array<{ name: string, inputSchema: { properties: Record<string, unknown> } }>
  const locale = definitions.filter(t => t.inputSchema.properties.locale).map(t => t.name)
  const ui = core.readStudioHtml()
  const list = ui.match(/var localizedTools = new Set\((\[[^\]]+\])\)/)?.[1]
  assert(list)
  assert.deepEqual(JSON.parse(list).sort(), locale.sort())
  assert(definitions.find(t => t.name === 'video_create')!.inputSchema.properties.restart_from)
})

test('a 2xx without a message receipt cannot authorize migration of local text', async t => {
  const { gateway, core, connect } = await setup(t)
  gateway.intercept = (method, path) => method === 'POST' && path.endsWith('/events')
    ? { status: 200, body: { data: [] } } : undefined
  const result = (await core.callTool('video_create', draft)).structuredContent
  assert(!result.ok && result.error.code === 'video/missing-receipt')
  await connect(gateway, 'pt-secondary')
  assert.equal((await core.invokeTool('video_list')).value.jobs.length, 0)
})

test('a lost resume receipt cannot repeat the edit or silently discard new assets', async t => {
  const { gateway, core } = await setup(t)
  const { session_id } = (await core.invokeTool('video_create', draft)).value
  const session = gateway.sessions.get(session_id)!
  session.status = 'idle'
  const prior = session.events.slice()
  const args = { session_id, instruction: 'edit', resume_only: true }
  let posts = 0
  gateway.intercept = (method, path, request) => {
    if (!path.endsWith('/events')) return
    if (method === 'GET') return { status: 200, body: { data: prior } }
    posts++
    session.events.push({ ...request.json().events[0], id: 'accepted' })
    return { status: 503, body: {} }
  }
  assert(!(await core.callTool('video_revise', args)).structuredContent.ok)
  assert(!(await core.callTool('video_revise', args)).structuredContent.ok)
  assert.equal(posts, 1)
  gateway.intercept = undefined
  const result = (await core.callTool('video_revise', { ...args, assets: [icon] })).structuredContent
  assert(!result.ok && result.error.code === 'video/revision-received')
  assert.equal(gateway.files.size, 0)
})
