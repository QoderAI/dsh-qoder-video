import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'
import { promisify } from 'node:util'

// Run the shipped UI with a local RPC stub. No browser automation package or network needed.
const chrome = [
  process.env.CHROME_BIN, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
].find(path => path && existsSync(path))

test('Studio preserves failed drafts across navigation and same-account sign-in only', {
  skip: chrome ? false : 'Set CHROME_BIN to a local Chromium executable',
}, async t => {
  const temp = mkdtempSync(join(tmpdir(), 'dsh-studio-'))
  t.after(() => rmSync(temp, { recursive: true, force: true }))
  const path = join(temp, 'studio.html')
  const html = readFileSync(new URL('../app.html', import.meta.url), 'utf8')
  const fixture = `<script>
    const job = { session_id: 'test', title: 'Original', status: 'failed', artifacts: [],
      spec: { model: 'ultimate', video_model: 'video_happywan_prime' } }
    const models = [{ id: 'ultimate' }, { id: 'performance' }]
    const sends = []
    let reads = 0
    window.fetch = async (_, options) => {
      const { name, arguments: args } = JSON.parse(options.body)
      if (name === 'video_models') reads++
      if (name === 'video_revise' || name === 'video_workbench_export') {
        sends.push({ name, ...args })
        const error = sends.length === 1
          ? { code: 'video/director-catalog', recovery: 'director', message: 'Offline' }
          : { code: 'video/bad-asset', message: "Field 'model' must reference an available model.mp4" }
        return Response.json({ structuredContent: { ok: false, error } })
      }
      const value = name === 'open_video_studio' ? { jobs: [job], models, auth: {configured:true} }
        : name === 'video_auth' ? { configured:true, same_connection: args.token === 'same' }
        : name === 'video_workbench_load' ? { project: { tracks:[], fps:30, totalFrames:60, width:1280, height:720 } }
        : name === 'video_models' ? { models } : name === 'video_list' ? { jobs:[] } : job
      return Response.json({ structuredContent: { ok:true, value } })
    }
    window.addEventListener('load', async () => {
      const get = selector => document.querySelector(selector)
      const click = selector => get(selector).click()
      const tick = () => new Promise(resolve => setTimeout(resolve, 30))
      const check = (condition, why) => { if (!condition) throw new Error(why) }
      try {
        await tick()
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
})
