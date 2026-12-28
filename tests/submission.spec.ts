import assert from 'node:assert/strict'
import { AsyncLocalStorage } from 'node:async_hooks'
import { createHash } from 'node:crypto'
import { channel } from 'node:diagnostics_channel'
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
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

for (const retry of [false, true]) {
  for (const slow of ['/agents', '/environments']) {
    test('keeps credentials bound until ' + slow + ' settles' + (retry ? ' on 404 retry' : ''), async t => {
      const { core, gateway, connect, homeDir } = await setup(t)
      const other = await startMockVideoGateway('pt-other')
      t.after(() => other.close())
      const started = Promise.withResolvers<void>()
      const release = Promise.withResolvers<void>()
      const failed = Promise.withResolvers<void>()
      let armed = !retry
      const writes: string[] = []
      other.intercept = (method, path) => {
        if (method === 'GET') return
        writes.push(path)
        return { status: 200, body: { id: 'foreign-resource' } }
      }
      // Release the test after fetchJson has consumed the failed response
      // and its Promise callbacks have run, independent of network timing.
      const fetch = globalThis.fetch
      t.mock.method(globalThis, 'fetch', async (...args: Parameters<typeof fetch>) => {
        const response = await fetch(...args)
        if (response.status === 503) {
          const text = response.text.bind(response)
          response.text = async () => {
            const body = await text()
            setImmediate(() => failed.resolve())
            return body
          }
        }
        return response
      })
      gateway.intercept = async (method, path) => {
        if (!armed && method === 'POST' && path === '/sessions') {
          armed = true
          return { status: 404, body: { error: { type: 'not_found_error' } } }
        }
        if (!armed || method !== 'GET' || !['/agents', '/environments'].includes(path)) return
        if (path === slow) {
          started.resolve()
          await release.promise
          return { status: 200, body: { data: [] } }
        }
        await started.promise
        return { status: 503, body: {} }
      }
      const pending = core.callTool('video_create', draft)
      let returned = false
      try {
        returned = await Promise.race([failed.promise.then(() => false), pending.then(() => true)])
        await connect(other)
      } finally { release.resolve() }
      const result = (await pending).structuredContent
      assert(!result.ok && result.error.code === 'video/http-503')
      assert.equal(returned, false, 'setup returned while a branch could still write')
      assert.deepEqual(writes, [])
      for (const name of readdirSync(homeDir).filter(file => file.startsWith('state-'))) {
        assert.doesNotMatch(readFileSync(join(homeDir, name), 'utf8'), /foreign-resource/)
      }
    })
  }
}

test('another account cannot cancel or archive a private draft even on a 404', async t => {
  const { core, gateway, connect, failFirst } = await setup(t)
  const session = await failFirst()
  await connect(gateway, 'pt-secondary')
  const requests: string[] = []
  gateway.intercept = (method, path) => {
    if (path.startsWith('/sessions/')) {
      requests.push(method + ' ' + path)
      return { status: 404, body: { error: { type: 'not_found_error' } } }
    }
  }
  for (const archive of [true, false]) {
    const result = (await core.callTool('video_cancel', { session_id: session.id, archive })).structuredContent
    assert(!result.ok && result.error.recovery === 'account')
  }
  assert.deepEqual(requests, [])
  gateway.intercept = undefined
  await connect(gateway)
  const retry = await core.invokeTool('video_create', { ...draft, video_model: 'video_wan' })
  assert.equal(retry.value.session_id, session.id)
  assert.equal(gateway.sessions.size, 1)
  assert.equal(session.archived, false)
})

test('a connection change between cancel and archive preserves the original draft', async t => {
  const { core, gateway, connect, failFirst } = await setup(t)
  const session = await failFirst()
  const seen: string[] = []
  gateway.intercept = async (method, path) => {
    if (method !== 'POST' || !path.startsWith('/sessions/')) return
    seen.push(path)
    if (path.endsWith('/cancel')) await connect(gateway, 'pt-secondary')
    return undefined
  }
  const result = (await core.callTool('video_cancel', { session_id: session.id, archive: true })).structuredContent
  assert(!result.ok && result.error.recovery === 'account')
  assert.deepEqual(seen, ['/sessions/' + session.id + '/cancel'])
  assert.equal(session.archived, false)
  gateway.intercept = undefined
  await connect(gateway)
  assert.equal((await core.invokeTool('video_list')).value.jobs[0].prompt, draft.prompt)
})

function loseFirstVideoPatch(gateway: MockVideoGateway) {
  const models: string[] = []
  gateway.intercept = (method, path, req) => {
    if (method !== 'POST' || !/^\/sessions\/[^/]+$/.test(path)) return
    const patch = req.json().agent
    if (!patch.tools) return
    models.push(patch.tools[0].configs?.[0]?.model ?? 'auto')
    if (models.length === 1) {
      const session = gateway.sessions.get(path.split('/')[2]!)!
      session.agentPatch = { ...session.agentPatch, ...patch }
      return { status: 503, body: {} }
    }
  }
  return models
}

for (const history of [false, true]) {
  test('auto clears a video override applied before a 503 via ' + (history ? 'history' : 'create'), async t => {
    const { core, gateway } = await setup(t)
    const models = loseFirstVideoPatch(gateway)
    const failed = await core.callTool('video_create', { ...draft, video_model: 'video_wan' })
    assert(!failed.structuredContent.ok)
    const session = [...gateway.sessions.values()][0]!
    const result = history
      ? await core.invokeTool('video_revise', { session_id: session.id, video_model: 'auto', resume_only: true })
      : await core.invokeTool('video_create', { ...draft, video_model: 'auto' })
    assert.equal(result.value.spec.video_model, 'auto')
    assert.equal(gateway.sessions.size, 1)
    assert.deepEqual(models, ['video_wan', 'auto'])
    assert.doesNotMatch(JSON.stringify(session.agentPatch?.tools), /video_wan/)
    assert.equal(session.postedBodies.length, 1)
  })
}

for (const elapsed of [8000, 8500]) {
  test('archive records the pending stop before waiting for ' + elapsed + ' ms', async t => {
    const { core, gateway, makeCore } = await setup(t)
    const { session_id } = (await core.invokeTool('video_create', draft)).value
    const session = gateway.sessions.get(session_id)!
    let now = Date.now()
    t.mock.method(Date, 'now', () => now)
    let reads = 0
    let pending
    gateway.intercept = async (method, path) => {
      if (method === 'GET' && path === '/sessions/' + session_id && ++reads === 1) {
        pending = (await makeCore().invokeTool('video_list')).value.jobs[0].cancel_pending
        now += elapsed
        return { status: 200, body: { id: session_id, status: 'cancelling' } }
      }
    }
    const result = (await core.callTool('video_cancel', { session_id, archive: true, locale: 'en' })).structuredContent
    assert.equal(pending, true)
    assert.equal(session.cancelCount, 1)
    if (elapsed === 8000) {
      assert(result.ok)
      assert.deepEqual(result.value, { session_id, status: 'archived', archived: true })
      assert.equal(reads, 2)
      assert.equal(session.archived, true)
    } else {
      assert(!result.ok && result.error.code === 'video/cancel-pending')
      assert.match(result.error.message, /archive/i)
      assert.equal(session.archived, false)
      assert.equal((await core.invokeTool('video_list')).value.jobs[0].cancel_pending, true)
      assert.equal((await core.invokeTool('video_status', { session_id })).value.cancel_pending, false)
    }
  })
}

test('cancel and archive report the requested action on gateway errors and timeouts', async t => {
  const { core, gateway, failFirst } = await setup(t)
  const { id: session_id } = await failFirst()
  const fetch = globalThis.fetch
  let timeoutPath = ''
  t.mock.method(globalThis, 'fetch', async (...args: Parameters<typeof fetch>) => {
    if (timeoutPath && String(args[0]).endsWith(timeoutPath)) throw new DOMException('timeout', 'AbortError')
    return fetch(...args)
  })
  for (const archive of [false, true]) {
    const path = archive ? '/archive' : '/cancel'
    const args = { session_id, archive, locale: 'en' }
    for (const status of archive ? [503, 0] : [404, 503, 0]) {
      timeoutPath = status ? '' : path
      gateway.intercept = (_, url) => url.endsWith(path) ? { status, body: { message: 'private details' } } : undefined
      const result = (await core.callTool('video_cancel', args)).structuredContent
      assert(!result.ok)
      assert.equal(result.error.code, status ? 'video/http-' + status : 'video/timeout')
      assert.match(result.error.message, archive ? /archive/i : /stop|cancel/i)
      assert.doesNotMatch(result.error.message, /submit|private details/i)
    }
  }
})

test('archive retains a private draft when a 503 mentions HTTP 404', async t => {
  const { core, gateway, failFirst } = await setup(t)
  const session = await failFirst()
  gateway.intercept = (_, path) => path.endsWith('/archive')
    ? { status: 503, body: { message: 'upstream HTTP 404' } } : undefined
  const result = await core.callTool('video_cancel', { session_id: session.id, archive: true })
  assert(!result.structuredContent.ok)
  assert.equal(session.archived, false)
  const [job] = (await core.invokeTool('video_list')).value.jobs
  assert.equal(job.prompt, draft.prompt)
  assert.equal(job.cancel_pending, false)
  await core.invokeTool('video_create', draft)
  assert.equal(gateway.sessions.size, 1)
})

for (const tool of ['video_revise', 'video_workbench_export']) {
  test(tool + ' clears a lost model update on an existing project', async t => {
    const { core, gateway } = await setup(t)
    const { session_id } = (await core.invokeTool('video_create', { ...draft, video_model: 'auto' })).value
    const session = gateway.sessions.get(session_id)!
    await core.invokeTool('video_cancel', { session_id })
    const models = loseFirstVideoPatch(gateway)
    const params = tool === 'video_revise' ? { session_id, resume_only: true } : { session_id, project: {} }
    assert(!(await core.callTool(tool, { ...params, video_model: 'video_wan' })).structuredContent.ok)
    await core.invokeTool(tool, { ...params, video_model: 'auto' })
    assert.deepEqual(models, ['video_wan', 'auto'])
    assert.equal(session.postedBodies.length, 2)
    assert.doesNotMatch(JSON.stringify(session.agentPatch?.tools), /video_wan/)
  })
}

test('confirmed legacy resume replays only its last wire format, key and existing skill', async t => {
  const { core, gateway } = await setup(t)
  const { session_id } = (await core.invokeTool('video_create', draft)).value
  await core.invokeTool('video_cancel', { session_id })
  const args = { session_id, resume_only: true, skills: ['builtin:video-shotcraft'] }
  const sends: unknown[] = []
  let uploads = 0
  gateway.intercept = (method, path, req) => {
    if (path === '/skills' && method === 'POST') uploads++
    if (path.startsWith('/skills/') && sends.length) return { status: 404, body: {} }
    if (method !== 'POST' || !path.endsWith('/events')) return
    sends.push([req.headers['idempotency-key'], req.json()])
    if (sends.length === 1) return { status: 400, body: { message: 'json: unknown field "busy_mode"' } }
    if (sends.length === 2) return { status: 503, body: {} }
    if (req.json().busy_mode) return { status: 409, body: {} }
  }
  assert(!(await core.callTool('video_revise', args)).structuredContent.ok)
  assert.equal(sends.length, 2)
  await core.invokeTool('video_revise', { ...args, retry_resume: true })
  assert.equal(uploads, 1)
  assert.equal(sends.length, 3)
  assert.deepEqual(sends[1], sends[2])
})

async function unacknowledgedResume(t: TestContext, settings: Record<string, unknown> = {}) {
  const { core, gateway, makeCore, homeDir } = await setup(t)
  const { session_id } = (await core.invokeTool('video_create', { ...draft, model: 'ultimate' })).value
  await core.invokeTool('video_cancel', { session_id })
  const session = gateway.sessions.get(session_id)!
  const args = { session_id, resume_only: true }
  const sends: { key: string, body: Record<string, any> }[] = []
  const patches: Record<string, any>[] = []
  gateway.intercept = (method, path, req) => {
    if (method !== 'POST') return
    if (path === '/sessions/' + session_id) patches.push(req.json().agent)
    if (!path.endsWith('/events')) return
    assert.equal(typeof req.headers['idempotency-key'], 'string')
    sends.push({ key: String(req.headers['idempotency-key']), body: req.json() })
    if (sends.length === 1) return { status: 503, body: {} }
  }
  const lost = await core.callTool('video_revise', { ...args, ...settings })
  assert(!lost.structuredContent.ok && lost.structuredContent.error.code === 'video/http-503')
  return { core, gateway, makeCore, homeDir, session, args, sends, patches }
}

test('resume after a reload restores acknowledged skills without reapplying them', async t => {
  const { makeCore, gateway, args, patches, sends } = await unacknowledgedResume(t, {
    skills: ['builtin:video-shotcraft'], resolution: '480P',
  })
  const reopened = makeCore()
  const job = (await reopened.invokeTool('video_status', args)).value
  assert.deepEqual(job.spec.skill_ids, ['builtin:video-shotcraft'])
  assert.equal(job.spec.resolution, '480P')
  const prompt = await reopened.callTool('video_revise', args)
  assert(!prompt.structuredContent.ok && prompt.structuredContent.error.recovery === 'retry-resume')
  await reopened.invokeTool('video_revise', { ...args, retry_resume: true })
  assert.equal(gateway.skills.length, 1)
  assert.equal(patches.length, 1)
  assert.equal(sends.length, 2)
  assert.match(JSON.stringify(sends[0]!.body), /video-shotcraft/)
  assert.match(JSON.stringify(sends[0]!.body), /480P/)
  assert.deepEqual(sends[1], sends[0])
})

for (const resolution of ['', '480P']) {
  test('an older resume restores skill settings with ' + (resolution || 'default resolution'), async t => {
    const skills = ['builtin:video-shotcraft']
    const { makeCore, homeDir, args, sends } = await unacknowledgedResume(t, { skills, resolution })
    const file = join(homeDir, readdirSync(homeDir).find(name => name.startsWith('state-'))!)
    const state = JSON.parse(readFileSync(file, 'utf8'))
    const pending = state.jobs[0].pending_revision
    delete pending.with_skills
    delete pending.resolution
    delete pending.file_ids
    const previous = ['ultimate', 'video_happywan_prime', resolution, skills]
    pending.settings_hash = createHash('sha256').update(JSON.stringify(previous)).digest('hex')
    writeFileSync(file, JSON.stringify(state))
    const reopened = makeCore()
    if (resolution) assert.equal((await reopened.invokeTool('video_list')).value.jobs[0].spec.resolution, resolution)
    await reopened.invokeTool('video_revise', { ...args, retry_resume: true })
    assert.deepEqual(sends[1], sends[0])
  })
}

for (const change of [{ model: 'performance' }, { video_model: 'video_wan' }, { skills: ['builtin:video-shotcraft'] }]) {
  test('resume with a changed ' + Object.keys(change)[0] + ' waits for confirmation and uses a fresh key', async t => {
    const { core, args, patches, sends, gateway } = await unacknowledgedResume(t)
    if (change.model) {
      const intercept = gateway.intercept!
      gateway.intercept = (method, path, req) => path === '/models'
        ? { status: 200, body: { data: [{ id: 'ultimate', is_enabled: false }, { id: 'performance', is_enabled: true }] } }
        : intercept(method, path, req)
      const inactive = await core.callTool('video_revise', args)
      assert(!inactive.structuredContent.ok && inactive.structuredContent.error.recovery === 'director')
    }
    const requested = { ...args, ...change }
    const prompt = await core.callTool('video_revise', requested)
    assert(!prompt.structuredContent.ok && prompt.structuredContent.error.recovery === 'retry-resume-changed')
    assert(!(await core.callTool('video_revise', { ...requested, retry_resume: true })).structuredContent.ok)
    assert(!(await core.callTool('video_revise', { ...args, retry_resume: true })).structuredContent.ok)
    assert(!(await core.callTool('video_revise', { ...requested, resolution: '480P', retry_with_changes: true })).structuredContent.ok)
    assert.equal(patches.length, 0)
    assert.equal(gateway.skills.length, 0)
    assert.equal(sends.length, 1)
    await core.invokeTool('video_revise', { ...requested, retry_with_changes: true })
    assert.equal(patches.length, 1)
    if (change.model) assert.equal(patches[0]!.model, change.model)
    if (change.video_model) assert.equal(patches[0]!.tools[0].configs[0].model, change.video_model)
    if (change.skills) assert.equal(patches[0]!.skills[0].skill_id, gateway.skills[0]!.id)
    assert.equal(sends.length, 2)
    assert.notEqual(sends[0]!.key, sends[1]!.key)
  })
}

test('independent confirmations of the same settings use the same new key', async t => {
  const { core, args, homeDir, gateway, sends } = await unacknowledgedResume(t)
  const change = { ...args, model: 'performance' }
  await assert.rejects(core.invokeTool('video_revise', change), { recovery: 'retry-resume-changed' })
  // Two clients see the same pending record before either receives a response.
  const peer = mkdtempSync(join(tmpdir(), 'dsh-resume-'))
  t.after(() => rmSync(peer, { recursive: true, force: true }))
  const second = createVideoCore({ homeDir: peer })
  await second.saveCredential({ token: gateway.token, base_url: gateway.baseURL })
  const file = readdirSync(homeDir).find(name => name.startsWith('state-'))!
  writeFileSync(join(peer, file), readFileSync(join(homeDir, file)))
  const original = gateway.intercept!
  gateway.intercept = (method, path, req) => {
    const result = original(method, path, req)
    return method === 'POST' && path.endsWith('/events') ? { status: 503, body: {} } : result
  }
  for (const client of [core, second]) {
    await assert.rejects(client.invokeTool('video_revise', { ...change, retry_with_changes: true }), { code: 'video/http-503' })
  }
  assert.equal(sends.length, 3)
  assert.notEqual(sends[1]!.key, sends[0]!.key)
  assert.deepEqual(sends[2], sends[1])
})

test('a late receipt cancels a changed resume before the new model is applied', async t => {
  const { core, args, session, sends, patches } = await unacknowledgedResume(t)
  const change = { ...args, model: 'performance' }
  const prompt = await core.callTool('video_revise', change)
  assert(!prompt.structuredContent.ok && prompt.structuredContent.error.recovery === 'retry-resume-changed')
  session.events.push({ ...sends[0]!.body.events[0], id: 'late' })
  const retry = await core.callTool('video_revise', { ...change, retry_with_changes: true })
  assert(!retry.structuredContent.ok && retry.structuredContent.error.code === 'video/revision-received')
  assert.equal(sends.length, 1)
  assert.equal(patches.length, 0)
})

test('a receipt arriving while applying a confirmed model change prevents a duplicate POST', async t => {
  const { core, args, gateway, session, sends, patches } = await unacknowledgedResume(t)
  const request = { ...args, model: 'performance' }
  const prompt = await core.callTool('video_revise', request)
  assert(!prompt.structuredContent.ok && prompt.structuredContent.error.recovery === 'retry-resume-changed')
  const intercept = gateway.intercept!
  gateway.intercept = (method, path, req) => {
    if (method === 'POST' && path === '/sessions/' + session.id) {
      session.events.push({ ...sends[0]!.body.events[0], id: 'late' })
    }
    return intercept(method, path, req)
  }
  const retry = await core.callTool('video_revise', { ...request, retry_with_changes: true })
  assert(!retry.structuredContent.ok && retry.structuredContent.error.code === 'video/revision-received')
  assert.equal(sends.length, 1)
  assert.equal(patches.length, 1)
})

test('a delayed initial receipt does not block recovery of a later undelivered resume', async t => {
  const { core, gateway } = await setup(t)
  let attempts = 0
  gateway.intercept = (method, path, req) => {
    if (method !== 'POST' || !path.endsWith('/events')) return
    const session = [...gateway.sessions.values()][0]!
    if (++attempts === 1) session.events.push({ ...req.json().events[0], id: 'first' })
    if (attempts <= 2) return { status: 503, body: {} }
  }
  assert(!(await core.callTool('video_create', draft)).structuredContent.ok)
  const session_id = [...gateway.sessions.keys()][0]!
  await core.invokeTool('video_status', { session_id })
  await core.invokeTool('video_cancel', { session_id })
  const args = { session_id, resume_only: true }
  assert(!(await core.callTool('video_revise', args)).structuredContent.ok)
  const blocked = await core.callTool('video_revise', args)
  assert(!blocked.structuredContent.ok && blocked.structuredContent.error.recovery === 'retry-resume')
  await core.invokeTool('video_revise', { ...args, retry_resume: true })
  assert.equal(attempts, 3)
})

test('a late resume receipt requires delivery on the new turn and prevents another send', async t => {
  const { core, gateway } = await setup(t)
  const { session_id } = (await core.invokeTool('video_create', draft)).value
  const session = gateway.sessions.get(session_id)!
  gateway.completeSessionWithDeliverables(session_id)
  await core.invokeTool('video_status', { session_id })
  await core.invokeTool('video_revise', { session_id, instruction: 'change the ending' })
  await core.invokeTool('video_cancel', { session_id })
  let posts = 0
  gateway.intercept = (method, path, req) => {
    if (method !== 'POST' || !path.endsWith('/events')) return
    posts++
    session.events.push({ ...req.json().events[0], id: 'delayed' },
      { id: 'end', type: 'session.status_idle', stop_reason: { type: 'end_turn' } })
    return { status: 503, body: {} }
  }
  const args = { session_id, resume_only: true }
  assert(!(await core.callTool('video_revise', args)).structuredContent.ok)
  assert.equal((await core.invokeTool('video_status', { session_id })).value.status, 'failed')
  const retry = await core.callTool('video_revise', { ...args, retry_resume: true })
  assert(!retry.structuredContent.ok && retry.structuredContent.error.code === 'video/revision-received')
  assert.equal((await core.invokeTool('video_status', { session_id })).value.status, 'failed')
  assert.equal(posts, 1)
})

test('a change in the live VideoGen configuration survives a text-only revision', async t => {
  const { core, gateway } = await setup(t)
  const { session_id } = (await core.invokeTool('video_create', draft)).value
  const session = gateway.sessions.get(session_id)!
  session.agentPatch = { tools: [{ type: 'agent_toolset_20260401', configs: [{ name: 'VideoGen', model: 'video_wan' }] }] }
  assert.equal((await core.invokeTool('video_status', { session_id })).value.spec.video_model, 'video_wan')
  await core.invokeTool('video_revise', { session_id, instruction: 'revise the ending' })
  assert.match(JSON.stringify(session.agentPatch.tools), /video_wan/)
})

test('a legacy Wan key can be confirmed without reapplying settings or uploading an attachment twice', async t => {
  const { core, gateway } = await setup(t)
  const { session_id } = (await core.invokeTool('video_create', draft)).value
  await core.invokeTool('video_cancel', { session_id })
  const models: string[] = []
  let sends = 0
  gateway.intercept = (method, path, req) => {
    if (method !== 'POST') return
    if (path === '/sessions/' + session_id) {
      const model = req.json().agent.tools[0].configs[0].model
      models.push(model)
      if (model === 'video_wan') return rejectPatch(method, path)
    }
    if (path.endsWith('/events') && ++sends === 1) return { status: 503, body: {} }
  }
  const args = { session_id, resume_only: true, video_model: 'video_wan', assets: [icon] }
  assert(!(await core.callTool('video_revise', args)).structuredContent.ok)
  const confirm = { ...args, retry_resume: true }
  assert(!(await core.callTool('video_revise', { ...confirm, video_model: 'auto' })).structuredContent.ok)
  await core.invokeTool('video_revise', confirm)
  assert.equal(gateway.files.size, 1)
  assert.equal(sends, 2)
  assert.deepEqual(models, ['video_wan', 'video_standard'])
})

test('a cached transcript cannot hide an unsettled stop after a failed archive', async t => {
  const { core, gateway } = await setup(t)
  const { session_id } = (await core.invokeTool('video_create', draft)).value
  await core.invokeTool('video_cancel', { session_id })
  gateway.intercept = (method, path) => method === 'GET' && path === '/sessions/' + session_id
    ? { status: 429, body: {} } : undefined
  await assert.rejects(core.invokeTool('video_cancel', { session_id, archive: true }))
  gateway.intercept = undefined
  assert.equal((await core.invokeTool('video_list')).value.jobs[0].cancel_pending, true)
  const refreshed = (await core.invokeTool('video_status', { session_id, prefer_cache: true })).value
  assert.equal(refreshed.cancel_pending, false)
})

test('archive stops on a rate-limited status read without deleting the draft', async t => {
  const { core, gateway, failFirst } = await setup(t)
  const session = await failFirst()
  let reads = 0
  gateway.intercept = (method, path) => {
    if (method === 'GET' && path === '/sessions/' + session.id) {
      reads++
      return { status: 429, body: {} }
    }
  }
  const response = await core.callTool('video_cancel', { session_id: session.id, archive: true })
  assert(!response.structuredContent.ok && response.structuredContent.error.code === 'video/http-429')
  assert.equal(reads, 1)
  assert.equal(session.archived, false)
  assert.equal((await core.invokeTool('video_list')).value.jobs[0].prompt, draft.prompt)
})

test('an idle, undelivered resume needs confirmation and reuses the original key and payload', async t => {
  const { gateway, core } = await setup(t)
  const { session_id } = (await core.invokeTool('video_create', draft)).value
  const session = gateway.sessions.get(session_id)!
  await core.invokeTool('video_cancel', { session_id })
  const requests: unknown[] = []
  gateway.intercept = (method, path, req) => {
    if (method !== 'POST' || !path.endsWith('/events')) return
    const key = req.headers['idempotency-key']
    assert(key)
    requests.push([key, req.json()])
    if (requests.length === 1) return { status: 503, body: {} }
  }
  const args = { session_id, resume_only: true }
  const confirm = { ...args, retry_resume: true }
  assert(!(await core.callTool('video_revise', args)).structuredContent.ok)
  await core.invokeTool('video_status', { session_id })
  const blocked = (await core.callTool('video_revise', args)).structuredContent
  assert(!blocked.ok && blocked.error.recovery === 'retry-resume')
  session.status = 'running'
  assert(!(await core.callTool('video_revise', confirm)).structuredContent.ok)
  session.status = 'idle'
  assert(!(await core.callTool('video_revise', { ...confirm, instruction: 'different' })).structuredContent.ok)
  assert.equal(requests.length, 1)
  await core.invokeTool('video_revise', confirm)
  assert.equal(requests.length, 2)
  assert.deepEqual(requests[1], requests[0])
  session.status = 'idle'
  assert(!(await core.callTool('video_revise', confirm)).structuredContent.ok)
  assert.equal(requests.length, 2)
})

test('workbench export forwards the selected video model to the same failed session', async t => {
  const { core, gateway, failFirst } = await setup(t)
  const session = await failFirst()
  const models: string[] = []
  gateway.intercept = (method, path, req) => {
    if (method !== 'POST' || path !== '/sessions/' + session.id) return
    const model = req.json().agent.tools[0].configs[0].model
    models.push(model)
    if (model === 'video_happywan_prime') return rejectPatch(method, path)
  }
  const args = { session_id: session.id, project: { tracks: [], totalFrames: 60, fps: 30 } }
  const first = await core.callTool('video_workbench_export', args)
  assert(!first.structuredContent.ok && first.structuredContent.error.recovery === 'video')
  const retry = await core.invokeTool('video_workbench_export', { ...args, video_model: 'video_wan' })
  assert.deepEqual(models, ['video_happywan_prime', 'video_wan'])
  assert.equal(retry.value.job.spec.video_model, 'video_wan')
  assert.equal(gateway.sessions.size, 1)
  assert.equal(session.postedBodies.length, 1)
})

test('video_list cannot rebind a different account’s job between session pages', async t => {
  const { core, gateway, homeDir, connect } = await setup(t)
  await connect(gateway, 'pt-secondary')
  const { session_id } = (await core.invokeTool('video_create', draft)).value
  const file = join(homeDir, readdirSync(homeDir).find(name => name.startsWith('state-'))!)
  const owner = () => JSON.parse(readFileSync(file, 'utf8')).jobs[0].account_scope
  const original = owner()
  await connect(gateway)
  const calls: string[] = []
  gateway.intercept = async (_, path, req) => {
    if (path !== '/sessions') return
    calls.push(req.headers.authorization!)
    if (!req.query.has('after_id')) {
      await connect(gateway, 'pt-secondary')
      return { status: 200, body: { data: [{ id: 'page-one' }], has_more: true } }
    }
    return { status: 200, body: { data: [{ id: session_id }] } }
  }
  await assert.rejects(core.invokeTool('video_list'), { code: 'video/connection-changed' })
  assert.deepEqual(calls, ['Bearer ' + gateway.token])
  assert.equal(owner(), original)
})

test('video_list discards credit hydration completed after a connection change', async t => {
  const { core, gateway, homeDir, connect } = await setup(t)
  const { session_id } = (await core.invokeTool('video_create', draft)).value
  gateway.intercept = async (_, path, req) => {
    if (path !== '/sessions' || req.query.get('limit') !== '60') return
    await connect(gateway, 'pt-secondary')
    return { status: 200, body: { data: [{ id: session_id, total_credits: 987 }] } }
  }
  await assert.rejects(core.invokeTool('video_list'), { code: 'video/connection-changed' })
  const file = join(homeDir, readdirSync(homeDir).find(name => name.startsWith('state-'))!)
  assert.notEqual(JSON.parse(readFileSync(file, 'utf8')).jobs[0].credits_used, 987)
})

for (const change of [true, false]) {
  test('skill version upload after a 409 ' + (change ? 'stops on account change' : 'works for the same account'), async t => {
    const { core, gateway, homeDir, connect } = await setup(t)
    const file = join(homeDir, 'SKILL.md')
    writeFileSync(file, '---\nname: demo-skill\ndescription: Test skill\n---\nTest')
    const calls: string[] = []
    gateway.intercept = async (method, path, req) => {
      if (!path.startsWith('/skills')) return
      calls.push(method + ' ' + path + ' ' + req.headers.authorization)
      if (method === 'POST' && path === '/skills') {
        if (change) await connect(gateway, 'pt-secondary')
        return { status: 409, body: { message: 'already exists' } }
      }
      if (method === 'GET') return { status: 200, body: { data: [{ id: 'same-name', name: 'demo-skill' }] } }
      return { status: 200, body: { version: '2' } }
    }
    const result = (await core.callTool('video_skill_upload', { path: file, locale: 'en' })).structuredContent
    if (change) {
      assert(!result.ok && result.error.code === 'video/connection-changed' && result.error.recovery === 'account')
      assert.match(result.error.message, /account/i)
    } else assert(result.ok)
    const expected = ['POST /skills']
    if (!change) expected.push('GET /skills', 'POST /skills/same-name/versions')
    assert.deepEqual(calls, expected.map(call => call + ' Bearer ' + gateway.token))
  })
}

for (const tool of ['video_workbench_save', 'video_download']) {
  test(tool + ' binds the shared profile before its first lookup', async t => {
    const { makeCore, core, connect, gateway } = await setup(t)
    const { session_id } = (await core.invokeTool('video_create', draft)).value
    const release = Promise.withResolvers<null>()
    const second = makeCore(() => release.promise)
    const pending = second.invokeTool(tool, { session_id, project: {} })
    await connect(gateway, 'pt-secondary')
    release.resolve(null)
    await assert.rejects(pending, { code: 'video/connection-changed' })
  })
}

test('a media range request cannot refresh a signed URL under the next account', async t => {
  const { core, gateway, connect } = await setup(t)
  const { session_id } = (await core.invokeTool('video_create', draft)).value
  gateway.completeSessionWithDeliverables(session_id)
  const { artifacts } = (await core.invokeTool('video_status', { session_id })).value
  gateway.failNextPresigned403 = true
  const calls: string[] = []
  gateway.intercept = async (_, path, req) => {
    if (!path.endsWith('/content')) return
    calls.push(req.headers.authorization!)
    if (calls.length === 1) await connect(gateway, 'pt-secondary')
    return undefined
  }
  const req = new Request('http://localhost' + artifacts[0].media_url, { headers: { Range: 'bytes=0-2' } })
  const response = await core.serveMediaFetch(req)
  assert.equal(response.status, 403)
  assert.deepEqual(calls, ['Bearer ' + gateway.token])
})

test('queued background downloads never sign files using the next account', async t => {
  const { core, gateway, homeDir, connect } = await setup(t)
  const { session_id } = (await core.invokeTool('video_create', draft)).value
  gateway.completeSessionWithDeliverables(session_id)
  const held = Promise.withResolvers<void>()
  const release = Promise.withResolvers<void>()
  const calls: string[] = []
  gateway.intercept = async (_, path, req) => {
    if (!path.endsWith('/content')) return
    calls.push(req.headers.authorization!)
    if (calls.length === 2) held.resolve()
    await release.promise
    return undefined
  }
  const args = { session_id, dir: join(homeDir, 'out') }
  const timeout = AbortSignal.timeout(5000)
  try {
    await core.invokeTool('video_download', { ...args, background: true })
    await Promise.race([held.promise, new Promise((_, reject) => {
      timeout.addEventListener('abort', () => reject(timeout.reason), { once: true })
    })])
    await connect(gateway, 'pt-secondary')
  } finally { release.resolve() }
  // Wait for all three transfers, including the one queued behind both occupied slots.
  const file = join(homeDir, readdirSync(homeDir).find(name => name.startsWith('state-'))!)
  while (JSON.parse(readFileSync(file, 'utf8')).jobs[0].downloads.length < 3) {
    timeout.throwIfAborted()
    await new Promise(resolve => setTimeout(resolve, 10))
  }
  assert.deepEqual(calls, Array(2).fill('Bearer ' + gateway.token))
})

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

for (const video of [false, true]) {
  test('history restarts a lost first message with ' + (video ? 'the same video' : 'the displayed default duration'), async t => {
    const { core, gateway, homeDir } = await setup(t)
    const path = join(homeDir, 'clip.mp4')
    if (video) writeFileSync(path, 'original')
    const args = { ...draft, assets: video ? [path] : [] }
    gateway.intercept = (method, url) => method === 'POST' && url.endsWith('/events') ? { status: 503, body: {} } : undefined
    assert(!(await core.callTool('video_create', args)).structuredContent.ok)
    gateway.intercept = undefined
    const [session] = gateway.sessions.values()
    assert(session)
    const job = (await core.invokeTool('video_status', { session_id: session.id })).value
    const resume = (await core.callTool('video_revise', { session_id: session.id, resume_only: true })).structuredContent
    assert(!resume.ok && resume.error.recovery === 'restart' && resume.error.restartFrom === session.id)
    const copy = { ...args, duration_seconds: job.spec.duration_seconds, restart_from: resume.error.restartFrom }
    assert(!(await core.callTool('video_create', { ...copy, restart_from: 'different-session' })).structuredContent.ok)
    assert.equal(gateway.sessions.size, 1)
    if (video) {
      writeFileSync(path, 'changed')
      assert(!(await core.callTool('video_create', copy)).structuredContent.ok)
      assert.equal(gateway.sessions.size, 1)
      writeFileSync(path, 'original')
    } else assert.equal(copy.duration_seconds, 15)
    await core.invokeTool('video_create', copy)
    assert.equal(gateway.sessions.size, 2)
    assert.equal(session.postedBodies.length + session.cancelCount, 0)
  })
}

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
  const list =
    ui.match(/var localizedTools = new Set\((\[[^\]]+\])\)/)?.[1] ??
    ui.match(/new Set\((\["open_video_studio"[^\]]+\])\)/)?.[1]
  assert(list)
  assert.deepEqual(JSON.parse(list).sort(), locale.sort())
  assert(definitions.find(t => t.name === 'video_create')!.inputSchema.properties.restart_from)
  assert(definitions.find(t => t.name === 'video_revise')!.inputSchema.properties.retry_resume)
  assert(definitions.find(t => t.name === 'video_revise')!.inputSchema.properties.retry_with_changes)
  assert(definitions.find(t => t.name === 'video_workbench_export')!.inputSchema.properties.video_model)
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
