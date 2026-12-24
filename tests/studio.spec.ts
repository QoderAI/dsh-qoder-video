import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { pathToFileURL } from 'node:url'
import { promisify } from 'node:util'

// Run the shipped UI with a local RPC stub. No browser automation package or network needed.
const chrome = [
  process.env.CHROME_BIN, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
].find(path => path && existsSync(path))

const options = { skip: chrome ? false : 'Set CHROME_BIN to a local Chromium executable' }

async function runStudio(t: TestContext, actions: string) {
  const temp = mkdtempSync(join(tmpdir(), 'dsh-studio-'))
  t.after(() => rmSync(temp, { recursive: true, force: true }))
  const path = join(temp, 'studio.html')
  const html = readFileSync(new URL('../app.html', import.meta.url), 'utf8')
  const fixture = `<script>
    const job = { session_id: 'test', title: 'Original', prompt: 'Original brief', status: 'failed', artifacts: [],
      spec: { model: 'ultimate', video_model: 'video_happywan_prime' } }
    const other = { ...job, session_id: 'other', title: 'Another job' }
    const models = [{ id: 'ultimate' }, { id: 'performance' }]
    const sends = []
    let reads = 0, failure
    window.fetch = async (_, options) => {
      const { name, arguments: args } = JSON.parse(options.body)
      if (name === 'video_models') reads++
      if (name === 'video_create' || name === 'video_revise' || name === 'video_workbench_export') {
        sends.push({ name, ...args })
        if (failure === null) {
          const target = args.session_id === other.session_id ? other : job
          if (args.video_model) target.spec = { ...target.spec, video_model: args.video_model }
          const value = name === 'video_workbench_export' ? { job: target } : target
          return Response.json({ structuredContent: { ok: true, value } })
        }
        const error = failure || (sends.length === 1
          ? { code: 'video/director-catalog', recovery: 'director', message: 'Offline' }
          : { code: 'video/bad-asset', message: "Field 'model' must reference an available model.mp4" })
        return Response.json({ structuredContent: { ok: false, error } })
      }
      const value = name === 'open_video_studio' ? { jobs: [job, other], models, auth: {configured:true} }
        : name === 'video_auth' ? { configured:true, same_connection: args.token === 'same' }
        : name === 'video_workbench_load' ? { project: { tracks:[], fps:30, totalFrames:60, width:1280, height:720 } }
        : name === 'video_models' ? { models } : name === 'video_list' ? { jobs:[] }
        : args.session_id === other.session_id ? other : job
      return Response.json({ structuredContent: { ok:true, value } })
    }
    window.addEventListener('load', async () => {
      const get = selector => document.querySelector(selector)
      const click = selector => get(selector).click()
      const tick = () => new Promise(resolve => setTimeout(resolve, 30))
      const check = (condition, why) => { if (!condition) throw new Error(why) }
      try {
        await tick()
        ${actions}
        document.documentElement.dataset.check = 'passed'
      } catch (e) {
        document.documentElement.dataset.check = e.message
      }
    })
  </script>`
  writeFileSync(path, html.replace('</head>', fixture + '</head>'))
  const { stdout } = await promisify(execFile)(chrome!, [
    '--headless', '--disable-background-networking', '--no-first-run', '--disable-extensions',
    '--user-data-dir=' + join(temp, 'profile'), '--virtual-time-budget=1800', '--dump-dom',
    pathToFileURL(path).href + '?host=dsh&lang=en',
  ], { timeout: 20_000, maxBuffer: 2_000_000 })
  assert.equal(stdout.match(/data-check="([^"]+)"/)?.[1], 'passed')
}

test('Studio preserves failed drafts across navigation and same-account sign-in only', options, t => runStudio(t, `
        click('#videoModelPill')
        click('[data-vmodel="video_wan"]')
        click('[data-resume-job], #stageResumeBtn')
        await tick()
        click('#newBtn')
        click('[data-open-job="test"]')
        click('[data-resume-job], #stageResumeBtn')
        await tick()
        check(sends.length === 2 && sends.every(s => s.video_model === 'video_wan' && !s.model),
          'lost video selection on an empty resume draft')
        sends.length = 0
        click('#modelPill')
        click('[data-pick-model="performance"]')
        get('#styleField').value = 'Private style'
        get('#draft').value = 'Keep this text'
        get('#assetInput').value = '/local/icon.svg'
        click('#assetConfirm')
        get('#draft').dispatchEvent(new Event('input'))
        click('#sendBtn')
        await tick()
        check(reads === 0 && get('#errActions button'), 'unexpected automatic retry')
        click('#newBtn')
        click('[data-open-job="test"]')
        get('#patField').value = 'same'
        click('#authSave')
        await tick()
        click('#sendBtn')
        await tick()
        check(get('#styleField').value === 'Private style', 'lost style on same account')
        check(sends.length === 2 && sends[0].instruction === 'Keep this text', 'missing edit')
        check(JSON.stringify(sends[0]) === JSON.stringify(sends[1]), 'draft changed')
        check(sends[1].assets[0] === '/local/icon.svg' && sends[1].model === 'performance'
          && sends[1].video_model === 'video_wan', 'lost attachment or model')
        check(get('#errText').textContent.endsWith('.mp4') && reads === 1, 'reclassified attachment error')
        click('#tabWorkbench')
        await tick()
        click('#wbExportBtn')
        await tick()
        check(sends[2].name === 'video_workbench_export' && sends[2].model === 'performance', 'export override')
        check(get('#draft').value === 'Keep this text', 'failed export cleared draft')
        get('#patField').value = 'other'
        click('#authSave')
        await tick()
        check(!get('#styleField').value && !get('#draft').value && !get('#mountedStrip').textContent.includes('icon.svg'), 'shared draft')
`))

for (const content of ['text', 'attachments', 'both']) {
  test('copy to a new draft preserves ' + content + ' without overwriting another draft', options, t => runStudio(t, `
    failure = { code: 'video/not-ready', message: 'Check the previous session', recovery: 'restart', restartFrom: job.session_id }
    const edit = '${content}' === 'attachments' ? '' : 'Pending edit'
    const attach = '${content}' !== 'text'
    const attached = () => !!get('#mountedStrip [data-rm]')
    const input = get('#draft')
    input.value = edit
    input.dispatchEvent(new Event('input'))
    if (attach) {
      get('#assetInput').value = '/local/icon.svg'
      click('#assetConfirm')
    }
    click('#sendBtn')
    await tick()
    click('#errActions button')
    await tick()
    check(input.value === [job.prompt, edit].filter(Boolean).join('\\n\\n'), 'did not copy the original and pending text')
    check(sends.length === 1, 'copy sent without confirmation')
    click('#sendBtn')
    await tick()
    check(sends[1].name === 'video_create' && sends[1].prompt === input.value, 'wrong creation payload')
    check(!sends[1].restart_from, 'an edited brief would abandon the original draft')
    if (attach) {
      check(sends[1].assets[0] === '/local/icon.svg', 'missing copied attachment')
      click('#mountedStrip [data-rm]')
    }
    input.value = 'Separate draft'
    click('[data-open-job="test"]')
    await tick()
    check(input.value === edit && attached() === attach, 'original draft was changed')
    click('#sendBtn')
    await tick()
    click('#errActions button')
    await tick()
    check(input.value === edit && attached() === attach, 'overwrote the source during a conflict')
    click('#errActions button')
    await tick()
    check(input.value === 'Separate draft' && !get('#mountedStrip [data-rm]'), 'could not open the independent draft')
  `))
}

for (const scenario of ['duration', 'video', 'changed duration', 'changed video']) {
  test('copy from history binds restart confirmation to the original draft (' + scenario + ')', options, t => runStudio(t, `
    const video = ${scenario.endsWith('video')}
    const changed = ${scenario.startsWith('changed')}
    Object.assign(job.spec, video ? { mounted_names: ['clip.mp4'] } : { duration_seconds: 30 })
    Object.assign(job.spec, { language: 'en', max_credit_cost: '2' })
    click('[data-open-job="test"]')
    await tick()
    failure = { code: 'video/not-ready', recovery: 'restart', restartFrom: job.session_id }
    click('[data-resume-job], #stageResumeBtn')
    await tick()
    click('#errActions button')
    await tick()
    check(sends.length === 1 && get('#draft').value === job.prompt, 'copy must wait for Send')
    if (video) {
      get('#assetInput').value = changed ? '/local/other.mp4' : '/local/clip.mp4'
      click('#assetConfirm')
    } else if (changed) click('[data-dur="10"]')
    click('[data-open-job="other"]')
    await tick()
    click('#newBtn')
    failure = { code: 'video/network', message: 'Offline' }
    click('#sendBtn')
    await tick()
    const copy = sends.at(-1)
    check(copy.name === 'video_create' && sends.length === 2, 'copy did not create exactly once')
    if (changed) {
      check(!copy.restart_from, 'changed copy still referenced the old session')
    } else {
      check(copy.restart_from === job.session_id && copy.title === job.title, 'copy requested a second restart confirmation')
      check(copy.language === 'en' && copy.max_credit_cost === '2', 'lost the original language or budget')
      check(video ? copy.assets[0] === '/local/clip.mp4' : copy.duration_seconds === 30, 'changed the recovered creation')
    }
    click('#sendBtn')
    await tick()
    check(sends.length === 3 && !sends.at(-1).restart_from, 'reused a consumed restart confirmation')
  `))
}

for (const choice of ['video', 'director', 'skill', 'inherited']) {
  test('copy handles a choice-only draft (' + choice + ')', options, t => runStudio(t, `
    failure = { code: 'video/not-ready', recovery: 'restart', restartFrom: job.session_id }
    const choice = '${choice}'
    function chooseDirector() {
      click('#modelPill')
      click('[data-pick-model="performance"]')
    }
    if (choice === 'inherited') chooseDirector()
    click('#newBtn')
    if (choice === 'video') {
      click('#videoModelPill')
      click('[data-vmodel="auto"]')
    } else if (choice === 'director') chooseDirector()
    else if (choice === 'skill') {
      click('#skillPill')
      click('[data-toggle-skill="builtin:video-shotcraft"]')
    } else check(get('#modelPillText').textContent === 'performance', 'missing inherited director')
    click('[data-open-job="test"]')
    await tick()
    const input = get('#draft')
    input.value = 'An edit'
    input.dispatchEvent(new Event('input'))
    click('#sendBtn')
    await tick()
    click('#errActions button')
    await tick()
    if (choice === 'inherited') {
      check(input.value === job.prompt + '\\n\\nAn edit', 'inherited director blocked copy')
    } else {
      check(input.value === 'An edit', 'overwrote a selection-only draft')
      click('#errActions button')
      await tick()
      check(!input.value, 'did not open the existing draft')
      input.value = 'Another brief'
      input.dispatchEvent(new Event('input'))
      click('#sendBtn')
      await tick()
      const created = sends[1]
      check(created.name === 'video_create' && created.prompt === input.value, 'wrong draft')
      if (choice === 'video') check(created.video_model === 'auto', 'lost video selection')
      if (choice === 'director') check(created.model === 'performance', 'lost director')
      if (choice === 'skill') check(created.skills[0] === 'builtin:video-shotcraft', 'lost skill')
    }
  `))
}

test('revisions and resumes follow live video settings until explicitly overridden', options, t => runStudio(t, `
  click('[data-resume-job], #stageResumeBtn')
  await tick()
  check(sends[0].resume_only && !('video_model' in sends[0]), 'implicit quick resume model')
  job.status = 'done'
  job.spec = { ...job.spec, video_model: 'video_wan' }
  click('[data-open-job="test"]')
  await tick()
  check(get('#videoModelPillText').textContent === 'Wan 3.0', 'ignored a live change')
  const input = get('#draft')
  input.value = 'An edit'
  input.dispatchEvent(new Event('input'))
  click('#sendBtn')
  await tick()
  check(sends[1].name === 'video_revise' && !sends[1].resume_only && !('video_model' in sends[1]), 'implicit edit model')
  click('#videoModelPill')
  click('[data-vmodel="auto"]')
  click('[data-open-job="other"]')
  await tick()
  click('[data-open-job="test"]')
  await tick()
  check(get('#videoModelPillText').textContent === 'Auto', 'refresh overwrote explicit auto')
  failure = null
  click('#sendBtn')
  await tick()
  check(sends[2].video_model === 'auto', 'lost explicit auto')
  input.value = 'Next edit'
  input.dispatchEvent(new Event('input'))
  click('#sendBtn')
  await tick()
  check(!('video_model' in sends[3]), 'repeated a consumed edit override')
`))

test('Studio keeps a pending archive in history and refreshes until the stop settles', options, t => runStudio(t, `
  const fetch = window.fetch
  let polls = 0, archives = 0
  window.fetch = async (url, options) => {
    const { name, arguments: args } = JSON.parse(options.body)
    if (name === 'video_cancel' && args.archive) {
      archives++
      return Response.json({ structuredContent: { ok: false, error: { code: 'video/cancel-pending', message: 'Pending archive' } } })
    }
    if (name === 'video_status') {
      check(!args.prefer_cache && !args.allow_auto_resume, 'unsafe cancel poll')
      return Response.json({ structuredContent: { ok: true, value: { ...job, cancel_pending: ++polls === 1 } } })
    }
    return fetch(url, options)
  }
  const later = window.setTimeout
  window.setTimeout = (fn, ms, ...args) => later(fn, ms === 1400 || ms === 3000 ? 100 : ms, ...args)
  const stopping = () => get('[data-open-job="test"]').textContent.includes('Stopping')
  click('[data-archive-job="test"]')
  await tick()
  check(stopping() && get('#errText').textContent.includes('Pending archive'), 'lost pending archive')
  await new Promise(resolve => later(resolve, 250))
  check(polls === 2 && archives === 1 && !stopping(), 'did not confirm stop or retried archive automatically')
`))

test('workbench sends only the explicitly selected video model for its session', options, t => runStudio(t, `
  failure = { code: 'video/http-400', message: 'Rejected', recovery: 'video' }
  async function render() {
    click('#tabWorkbench')
    await tick()
    click('#wbExportBtn')
    await tick()
    return sends.at(-1)
  }
  check(!('video_model' in await render()), 'sent an implicit override')
  click('#errActions button')
  click('[data-vmodel="video_wan"]')
  check((await render()).video_model === 'video_wan', 'did not export with Wan 3.0')
  click('#errActions button')
  click('[data-vmodel="auto"]')
  click('[data-open-job="other"]')
  await tick()
  const unrelated = await render()
  check(unrelated.session_id === 'other' && !('video_model' in unrelated), 'video model leaked across sessions')
  click('[data-open-job="test"]')
  await tick()
  failure = null
  check((await render()).video_model === 'auto', 'lost the explicit auto selection')
  check(!('video_model' in await render()), 'repeated a consumed model override')
  click('#videoModelPill')
  click('[data-vmodel="video_wan"]')
  click('#tabWorkbench')
  await tick()
  click('#wbExportBtn')
  click('[data-open-job="other"]')
  await tick()
  check(sends.at(-1).video_model === 'video_wan', 'export was not submitted')
  click('[data-open-job="test"]')
  await tick()
  check(!('video_model' in await render()), 'navigation retained an applied export override')
`))

test('Studio asks before sending a new resume with changed settings', options, t => runStudio(t, `
  failure = { code: 'video/not-ready', message: 'Check the previous request', recovery: 'retry-resume-changed' }
  click('#videoModelPill')
  click('[data-vmodel="video_wan"]')
  click('[data-resume-job], #stageResumeBtn')
  await tick()
  const confirm = get('#errActions button')
  check(sends.length === 1 && !sends[0].retry_with_changes && /new settings/i.test(confirm.textContent), 'missing confirmation')
  failure = null
  confirm.click()
  await tick()
  check(sends.length === 2 && sends[1].retry_with_changes && !sends[1].retry_resume &&
    sends[1].resume_only && sends[1].video_model === 'video_wan', 'not a new request with the chosen settings')
`))

test('a sign-in while staging a skill prevents its upload to the next account', options, t => runStudio(t, `
  const rpc = window.fetch
  let release, uploads = 0
  window.FileReader = class {
    readAsDataURL() { this.result = 'data:application/zip;base64,ZGF0YQ=='; this.onload() }
  }
  window.fetch = async (url, opts) => {
    const { name } = JSON.parse(opts.body)
    if (name === 'video_stage_asset') {
      await new Promise(resolve => { release = resolve })
      return Response.json({ structuredContent: { ok: true, value: { staged_path: '/local/skill.zip' } } })
    }
    if (name === 'video_skill_upload') uploads++
    return rpc(url, opts)
  }
  const picker = get('#skillZipPicker')
  Object.defineProperty(picker, 'files', { value: [new File(['data'], 'skill.zip')] })
  picker.onchange()
  await tick()
  check(!!release, 'expected a staged upload')
  get('#patField').value = 'other'
  click('#authSave')
  await tick()
  release()
  await tick()
  check(uploads === 0, 'uploaded the previous account’s skill')
`))

test('resume confirmation resends only the unchanged request after a user click', options, t => runStudio(t, `
  failure = { code: 'video/not-ready', message: 'Check receipt before retrying', recovery: 'retry-resume' }
  const input = get('#draft')
  input.value = 'Unsent text'
  input.dispatchEvent(new Event('input'))
  click('[data-resume-job], #stageResumeBtn')
  await tick()
  check(sends.length === 1 && !sends[0].retry_resume, 'retried automatically')
  click('#errActions button')
  await tick()
  check(sends.length === 2 && sends[1].retry_resume && sends[1].resume_only &&
    sends[1].instruction === sends[0].instruction && input.value === 'Unsent text', 'quick resume retry changed payload')
  click('#sendBtn')
  await tick()
  const confirm = get('#errActions button')
  input.value = 'Changed text'
  confirm.click()
  await tick()
  check(sends.length === 3 && input.value === 'Changed text', 'sent a changed draft')
  click('#sendBtn')
  await tick()
  click('#errActions button')
  await tick()
  check(sends.length === 5 && sends[4].retry_resume && sends[4].instruction === 'Changed text', 'lost manual edit')
  const stale = get('#errActions button')
  click('[data-open-job="other"]')
  stale.click()
  await tick()
  check(sends.length === 5, 'confirmed another session')
`))
