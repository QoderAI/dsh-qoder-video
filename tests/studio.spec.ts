import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { pathToFileURL } from 'node:url'
import { promisify } from 'node:util'

// Run the shipped React 19 Video Studio UI (`app.html`) with a local RPC stub.
// No browser automation package or external network needed.
const chrome = [
  process.env.CHROME_BIN,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].find(path => path && existsSync(path))

const options = { skip: chrome ? false : 'Set CHROME_BIN to a local Chromium executable' }

async function runStudio(t: TestContext, actions: string) {
  const temp = mkdtempSync(join(tmpdir(), 'dsh-studio-'))
  t.after(() => rmSync(temp, { recursive: true, force: true }))
  const path = join(temp, 'studio.html')
  const html = readFileSync(new URL('../app.html', import.meta.url), 'utf8')
  const fixture = `<script>
    const origMatchMedia = window.matchMedia?.bind(window)
    window.matchMedia = query => {
      if (String(query).includes('prefers-reduced-motion')) {
        return {
          matches: true,
          media: query,
          onchange: null,
          addListener() {},
          removeListener() {},
          addEventListener() {},
          removeEventListener() {},
          dispatchEvent() { return false },
        }
      }
      return origMatchMedia ? origMatchMedia(query) : {
        matches: false,
        media: query,
        onchange: null,
        addListener() {},
        removeListener() {},
        addEventListener() {},
        removeEventListener() {},
        dispatchEvent() { return false },
      }
    }
    const origRaf = window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame = cb => document.documentElement?.dataset?.check ? 0 : origRaf(cb)
    if (window.IntersectionObserver) {
      const OrigIO = window.IntersectionObserver
      window.IntersectionObserver = class extends OrigIO {
        observe(el) { if (el?.tagName !== 'CANVAS') super.observe(el) }
      }
    }
    const job = {
      session_id: 'test',
      title: 'Original',
      prompt: 'Original brief',
      status: 'failed',
      artifacts: [],
      spec: { model: 'ultimate', video_model: 'video_happywan_prime' },
    }
    const other = { ...job, session_id: 'other', title: 'Another job' }
    const models = [{ id: 'ultimate', display_name: 'Ultimate' }, { id: 'performance', display_name: 'Performance' }]
    const sends = []
    let reads = 0, failure
    window.fetch = async (url, options = {}) => {
      if (String(url).includes('/api/qoder-video/stage')) {
        return Response.json({ ok: true, staged_path: '/local/staged-skill.zip', filename: 'skill.zip', size: 4 })
      }
      const { name, arguments: args = {} } = JSON.parse(options.body || '{}')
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
      const value = name === 'open_video_studio'
        ? {
            jobs: [job, other],
            models,
            auth: { configured: true },
            stage_url_prefix: '/api/qoder-video/stage?name=',
            sample_url_prefix: '',
          }
        : name === 'video_auth' ? { configured: true, same_connection: args.token === 'same' }
        : name === 'video_workbench_load'
          ? {
              project: {
                tracks: [
                  {
                    id: 'shot',
                    kind: 'shot',
                    clips: [{ id: 'c1', label: 'Opening shot', from: 0, duration: 60 }],
                  },
                ],
                fps: 30,
                totalFrames: 60,
                width: 1280,
                height: 720,
              },
            }
        : name === 'video_models' ? { models, source: 'cloud', default_model: 'ultimate' }
        : name === 'video_list' ? { jobs: [] }
        : name === 'video_preupload_assets' ? { preuploaded: (args.assets || []).length, cached: 0 }
        : args.session_id === other.session_id ? other : job
      return Response.json({ structuredContent: { ok: true, value } })
    }
    window.addEventListener('load', async () => {
      const get = selector => document.querySelector(selector)
      const getAll = selector => Array.from(document.querySelectorAll(selector))
      const tick = (ms = 45) => new Promise(resolve => setTimeout(resolve, ms))
      const check = (condition, why) => { if (!condition) throw new Error(why) }
      const fireClick = el => {
        if (!el) throw new Error('Missing element for click')
        el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0 }))
        el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 }))
        el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, button: 0 }))
        el.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, button: 0 }))
        el.click()
      }
      const click = selector => {
        const el = typeof selector === 'string' ? get(selector) : selector
        if (!el) throw new Error('Selector not found: ' + selector)
        fireClick(el)
      }
      const setInputValue = (selector, val) => {
        const el = typeof selector === 'string' ? get(selector) : selector
        if (!el) throw new Error('Input not found: ' + selector)
        const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
        const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set
        setter.call(el, val)
        el.dispatchEvent(new Event('input', { bubbles: true }))
        el.dispatchEvent(new Event('change', { bubbles: true }))
      }
      const setEditorText = (val) => {
        const ed = get('[contenteditable="true"][role="textbox"]')
        if (!ed) throw new Error('RichEditor textbox not found')
        ed.focus()
        const cur = getEditorText()
        if (cur === val) return
        const sel = window.getSelection()
        const range = document.createRange()
        range.selectNodeContents(ed)
        sel.removeAllRanges()
        sel.addRange(range)
        if (val) {
          document.execCommand('insertText', false, val)
        } else if (cur) {
          document.execCommand('delete', false)
        }
      }
      const getEditorText = () => {
        const ed = get('[contenteditable="true"][role="textbox"]')
        return ed ? ed.textContent.replace(/\\u200B/g, '') : ''
      }
      const ensurePopoverOpen = async (btnSelector, checkInsideSelector) => {
        if (!get(checkInsideSelector)) {
          click(btnSelector)
          await tick(35)
        }
        check(!!get(checkInsideSelector), 'Popover did not open for ' + btnSelector)
      }
      const closePopovers = async () => {
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
        await tick(25)
      }
      const pickVideoModel = async (vmodelId) => {
        click('#videoModelPill')
        await tick(35)
        click('[data-option-value="' + vmodelId + '"]')
        await tick(35)
      }
      const pickDirector = async (modelId) => {
        await ensurePopoverOpen('#optionsBtn', '#styleField')
        click('[data-pick-model="' + modelId + '"]')
        await tick(25)
        await closePopovers()
      }
      const setStyle = async (val) => {
        await ensurePopoverOpen('#optionsBtn', '#styleField')
        setInputValue('#styleField', val)
        await tick(20)
        await closePopovers()
      }
      const getStyle = async () => {
        await ensurePopoverOpen('#optionsBtn', '#styleField')
        const val = get('#styleField').value
        await closePopovers()
        return val
      }
      const addAssetPath = async (p) => {
        await ensurePopoverOpen('#optionsBtn', '#assetInput')
        setInputValue('#assetInput', p)
        await tick(20)
        click('#assetConfirm')
        await tick(25)
        await closePopovers()
      }
      const toggleSkill = async (skillId) => {
        await ensurePopoverOpen('#optionsBtn', '[data-toggle-skill]')
        click('[data-toggle-skill="' + skillId + '"]')
        await tick(25)
        await closePopovers()
      }
      const pickDuration = async (durLabel) => {
        await ensurePopoverOpen('#specPill', '[data-spec-key="length"]')
        click('[data-spec-key="length"][data-spec-val="' + durLabel + '"]')
        await tick(25)
        await closePopovers()
      }
      const saveAuthToken = async (tok) => {
        await ensurePopoverOpen('#accountBtn', '#patField')
        setInputValue('#patField', tok)
        await tick(20)
        click('#authSave')
        await tick(45)
      }
      const openWorkbenchTab = async () => {
        if (!get('[data-cinema-tab="refine"]')) {
          click('#expandCinemaBtn')
          await tick(35)
        }
        click('[data-cinema-tab="refine"]')
        await tick(45)
      }
      try {
        await tick(90)
        ${actions}
        document.documentElement.dataset.check = 'passed'
      } catch (e) {
        document.documentElement.dataset.check = (e && e.message) || String(e)
      }
    })
  </script>`
  writeFileSync(path, html.replace('</head>', fixture + '</head>'))
  const { stdout, stderr } = await promisify(execFile)(
    chrome!,
    [
      '--headless',
      '--disable-gpu',
      '--force-prefers-reduced-motion',
      ...(process.platform === 'linux'
        ? ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage']
        : []),
      '--window-size=1440,900',
      '--disable-background-networking',
      '--no-first-run',
      '--disable-extensions',
      '--user-data-dir=' + join(temp, 'profile'),
      '--virtual-time-budget=2400',
      '--dump-dom',
      pathToFileURL(path).href + '?host=dsh&lang=en',
    ],
    { timeout: 30_000, maxBuffer: 4_000_000 },
  )
  const checkAttr = stdout.match(/data-check="([^"]*)"/)?.[1]
  assert.equal(checkAttr, 'passed', `Studio check=${String(checkAttr)} stderr=${stderr.slice(0, 300)}`)
}

test('Studio preserves failed drafts across navigation and same-account sign-in only', options, t =>
  runStudio(
    t,
    `
      await pickVideoModel('video_wan')
      click('#resumeBtn')
      await tick()
      click('#newBtn')
      await tick()
      click('[data-open-job="test"]')
      await tick()
      click('#resumeBtn')
      await tick()
      check(sends.length === 2 && sends.every(s => s.video_model === 'video_wan' && !s.model),
        'lost video selection on an empty resume draft')
      sends.length = 0
      await pickDirector('performance')
      await setStyle('Private style')
      setEditorText('Keep this text')
      await addAssetPath('/local/icon.svg')
      await tick(25)
      click('#sendBtn')
      await tick(45)
      check(reads === 0 && !!get('[data-testid="studio-error-actions"] button'), 'unexpected automatic retry')
      click('#newBtn')
      await tick()
      click('[data-open-job="test"]')
      await tick()
      await saveAuthToken('same')
      click('#sendBtn')
      await tick(45)
      check((await getStyle()) === 'Private style', 'lost style on same account')
      check(sends.length === 2 && sends[0].instruction === 'Keep this text', 'missing edit')
      check(JSON.stringify(sends[0]) === JSON.stringify(sends[1]), 'draft changed')
      check(sends[1].assets[0] === '/local/icon.svg' && sends[1].model === 'performance'
        && sends[1].video_model === 'video_wan', 'lost attachment or model')
      check(get('[data-testid="studio-error-text"]').textContent.endsWith('.mp4') && reads === 1, 'reclassified attachment error')
      await openWorkbenchTab()
      click('#wbExportBtn')
      await tick(45)
      check(sends[2].name === 'video_workbench_export' && sends[2].model === 'performance', 'export override')
      check(getEditorText() === 'Keep this text', 'failed export cleared draft')
      await saveAuthToken('other')
      check(!getEditorText() && !get('#mountedStrip'), 'shared draft')
    `,
  ))

for (const content of ['text', 'attachments', 'both']) {
  test('copy to a new draft preserves ' + content + ' without overwriting another draft', options, t =>
    runStudio(
      t,
      `
      failure = { code: 'video/not-ready', message: 'Check the previous session', recovery: 'restart', restartFrom: job.session_id }
      const edit = '${content}' === 'attachments' ? '' : 'Pending edit'
      const attach = '${content}' !== 'text'
      const attached = () => !!get('#mountedStrip [data-rm-asset]')
      setEditorText(edit)
      if (attach) await addAssetPath('/local/icon.svg')
      await tick(25)
      click('#sendBtn')
      await tick(45)
      click('[data-testid="studio-error-actions"] button')
      await tick(45)
      check(getEditorText() === [job.prompt, edit].filter(Boolean).join('\\n\\n'), 'did not copy the original and pending text')
      check(sends.length === 1, 'copy sent without confirmation')
      click('#sendBtn')
      await tick(45)
      check(sends[1].name === 'video_create' && sends[1].prompt === getEditorText(), 'wrong creation payload')
      check(!sends[1].restart_from, 'an edited brief would abandon the original draft')
      if (attach) {
        check(sends[1].assets[0] === '/local/icon.svg', 'missing copied attachment')
        click('#mountedStrip [data-rm-asset]')
        await tick(20)
      }
      setEditorText('Separate draft')
      await tick(20)
      click('[data-open-job="test"]')
      await tick(35)
      check(getEditorText() === edit && attached() === attach, 'original draft was changed')
      click('#sendBtn')
      await tick(45)
      click('[data-testid="studio-error-actions"] button')
      await tick(45)
      check(getEditorText() === edit && attached() === attach, 'overwrote the source during a conflict')
      click('[data-testid="studio-error-actions"] button')
      await tick(35)
      check(getEditorText() === 'Separate draft' && !get('#mountedStrip [data-rm-asset]'), 'could not open the independent draft')
    `,
    ))
}

for (const scenario of ['duration', 'video', 'changed duration', 'changed video']) {
  test('copy from history binds restart confirmation to the original draft (' + scenario + ')', options, t =>
    runStudio(
      t,
      `
      const video = ${scenario.endsWith('video')}
      const changed = ${scenario.startsWith('changed')}
      Object.assign(job.spec, video ? { mounted_names: ['clip.mp4'] } : { duration_seconds: 30 })
      Object.assign(job.spec, { language: 'en', max_credit_cost: '2' })
      click('[data-open-job="test"]')
      await tick(35)
      failure = { code: 'video/not-ready', recovery: 'restart', restartFrom: job.session_id }
      click('#resumeBtn')
      await tick(45)
      click('[data-testid="studio-error-actions"] button')
      await tick(45)
      check(sends.length === 1 && getEditorText() === job.prompt, 'copy must wait for Send')
      if (video) {
        await addAssetPath(changed ? '/local/other.mp4' : '/local/clip.mp4')
      } else if (changed) {
        await pickDuration('10s')
      }
      click('[data-open-job="other"]')
      await tick(35)
      click('#newBtn')
      await tick(35)
      failure = { code: 'video/network', message: 'Offline' }
      click('#sendBtn')
      await tick(45)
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
      await tick(45)
      check(sends.length === 3 && !sends.at(-1).restart_from, 'reused a consumed restart confirmation')
    `,
    ))
}

test('revisions and resumes follow live video settings until explicitly overridden', options, t =>
  runStudio(
    t,
    `
    click('#resumeBtn')
    await tick(45)
    check(sends[0].resume_only && !('video_model' in sends[0]), 'implicit quick resume model')
    job.status = 'done'
    job.spec = { ...job.spec, video_model: 'video_wan' }
    click('[data-open-job="other"]')
    await tick(30)
    click('[data-open-job="test"]')
    await tick(35)
    check(get('#videoModelPill').textContent.includes('Wan 3.0'), 'ignored a live change')
    setEditorText('An edit')
    await tick(20)
    click('#sendBtn')
    await tick(45)
    check(sends[1].name === 'video_revise' && !sends[1].resume_only && !('video_model' in sends[1]), 'implicit edit model')
    await pickVideoModel('auto')
    click('[data-open-job="other"]')
    await tick(30)
    click('[data-open-job="test"]')
    await tick(35)
    check(get('#videoModelPill').textContent.includes('Auto'), 'refresh overwrote explicit auto')
    failure = null
    click('#sendBtn')
    await tick(45)
    check(sends[2].video_model === 'auto', 'lost explicit auto')
    setEditorText('Next edit')
    await tick(20)
    click('#sendBtn')
    await tick(45)
    check(!('video_model' in sends[3]), 'repeated a consumed edit override')
  `,
  ))

test('Studio keeps a pending archive in history and refreshes until the stop settles', options, t =>
  runStudio(
    t,
    `
    const origFetch = window.fetch
    let polls = 0, archives = 0
    window.fetch = async (url, options) => {
      const { name, arguments: args = {} } = JSON.parse(options?.body || '{}')
      if (name === 'video_cancel' && args.archive) {
        archives++
        return Response.json({ structuredContent: { ok: false, error: { code: 'video/cancel-pending', message: 'Pending archive' } } })
      }
      if (name === 'video_status') {
        check(!args.prefer_cache && !args.allow_auto_resume, 'unsafe cancel poll')
        return Response.json({ structuredContent: { ok: true, value: { ...job, cancel_pending: ++polls === 1 } } })
      }
      return origFetch(url, options)
    }
    const later = window.setTimeout
    window.setTimeout = (fn, ms, ...args) => later(fn, ms === 1400 || ms === 3000 ? 80 : ms, ...args)
    const stopping = () => get('[data-open-job="test"]').textContent.includes('Stopping')
    click('[data-job-menu="test"]')
    await tick(35)
    click('[data-delete-cloud="test"]')
    await tick(45)
    check(stopping() && get('[data-testid="studio-error-text"]').textContent.includes('Pending archive'), 'lost pending archive')
    await new Promise(resolve => later(resolve, 260))
    check(polls >= 2 && archives === 1 && !stopping(), 'did not confirm stop or retried archive automatically')
  `,
  ))

test('workbench sends only the explicitly selected video model for its session', options, t =>
  runStudio(
    t,
    `
    failure = { code: 'video/http-400', message: 'Rejected', recovery: 'video' }
    async function render() {
      await openWorkbenchTab()
      click('#wbExportBtn')
      await tick(45)
      return sends.at(-1)
    }
    check(!('video_model' in await render()), 'sent an implicit override')
    await pickVideoModel('video_wan')
    check((await render()).video_model === 'video_wan', 'did not export with Wan 3.0')
    await pickVideoModel('auto')
    click('[data-open-job="other"]')
    await tick(35)
    const unrelated = await render()
    check(unrelated.session_id === 'other' && !('video_model' in unrelated), 'video model leaked across sessions')
    click('[data-open-job="test"]')
    await tick(35)
    failure = null
    check((await render()).video_model === 'auto', 'lost the explicit auto selection')
    check(!('video_model' in await render()), 'repeated a consumed model override')
  `,
  ))

test('Studio asks before sending a new resume with changed settings and supports Seedance models', options, t =>
  runStudio(
    t,
    `
    failure = { code: 'video/not-ready', message: 'Check the previous request', recovery: 'retry-resume-changed' }
    await pickVideoModel('video_seedance_25')
    click('#resumeBtn')
    await tick(45)
    const confirm = get('[data-testid="studio-error-actions"] button')
    check(sends.length === 1 && !sends[0].retry_with_changes && /new settings/i.test(confirm.textContent), 'missing confirmation')
    failure = null
    fireClick(confirm)
    await tick(45)
    check(sends.length === 2 && sends[1].retry_with_changes && !sends[1].retry_resume &&
      sends[1].resume_only && sends[1].video_model === 'video_seedance_25', 'not a new request with Seedance 2.5')
  `,
  ))

test('Studio triggers interactive UserQuestion review when prompt conflicts with selected specs', options, t =>
  runStudio(
    t,
    `
    click('#newBtn')
    await tick(35)
    failure = null
    setEditorText('Make a 30s product teaser')
    await tick(25)
    click('#sendBtn')
    await tick(60)
    check(sends.length === 0, 'submitted before user confirmed spec conflict review')
    const option30s = getAll('[data-slot="user-question-option-label"]').find(el => (el.textContent || '').trim() === '30s')
    check(!!option30s, 'missing 30s spec option in UserQuestion')
    const confirmSend = get('[data-slot="user-question-footer-action"] button')
    check(!!confirmSend, 'missing UserQuestion confirm action')
    fireClick(confirmSend)
    await tick(50)
    check(sends.length === 1 && sends[0].name === 'video_create' && sends[0].duration_seconds === 30, 'did not apply confirmed 30s spec')
  `,
  ))

test('a sign-in while staging a skill prevents its upload to the next account', options, t =>
  runStudio(
    t,
    `
    const origFetch = window.fetch
    let release, uploads = 0
    window.fetch = async (url, opts) => {
      if (String(url).includes('/api/qoder-video/stage')) {
        await new Promise(resolve => { release = resolve })
        return Response.json({ ok: true, staged_path: '/local/skill.zip' })
      }
      const { name } = JSON.parse(opts?.body || '{}')
      if (name === 'video_skill_upload') uploads++
      return origFetch(url, opts)
    }
    const picker = get('#skillZipPicker')
    Object.defineProperty(picker, 'files', { value: [new File(['data'], 'skill.zip')] })
    picker.dispatchEvent(new Event('change', { bubbles: true }))
    await tick(35)
    check(!!release, 'expected a staged upload')
    await saveAuthToken('other')
    release()
    await tick(45)
    check(uploads === 0, 'uploaded the previous account’s skill')
  `,
  ))

test('resume confirmation resends only the unchanged request after a user click', options, t =>
  runStudio(
    t,
    `
    failure = { code: 'video/not-ready', message: 'Check receipt before retrying', recovery: 'retry-resume' }
    setEditorText('Unsent text')
    await tick(20)
    click('#resumeBtn')
    await tick(45)
    check(sends.length === 1 && !sends[0].retry_resume, 'retried automatically')
    click('[data-testid="studio-error-actions"] button')
    await tick(45)
    check(sends.length === 2 && sends[1].retry_resume && sends[1].resume_only &&
      sends[1].instruction === sends[0].instruction && getEditorText() === 'Unsent text', 'quick resume retry changed payload')
    click('#sendBtn')
    await tick(45)
    const confirm = get('[data-testid="studio-error-actions"] button')
    setEditorText('Changed text')
    await tick(20)
    fireClick(confirm)
    await tick(45)
    check(sends.length === 3 && getEditorText() === 'Changed text', 'sent a changed draft')
    click('#sendBtn')
    await tick(45)
    click('[data-testid="studio-error-actions"] button')
    await tick(45)
    check(sends.length === 5 && sends[4].retry_resume && sends[4].instruction === 'Changed text', 'lost manual edit')
    const stale = get('[data-testid="studio-error-actions"] button')
    click('[data-open-job="other"]')
    await tick(35)
    fireClick(stale)
    await tick(35)
    check(sends.length === 5, 'confirmed another session')
  `,
  ))
