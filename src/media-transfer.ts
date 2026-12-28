// @ts-nocheck
/**
 * Qoder Video — Range streaming proxy helpers, presigned URL auto-refresh on
 * 401/403 expiry, queue-wait-excluded stall detection, ETag `If-Range` resumable
 * downloads, and atomic non-clobbering file commits.
 */

import {
  accessSync,
  chmodSync,
  constants as fsConstants,
  copyFileSync,
  createReadStream,
  createWriteStream,
  existsSync,
  linkSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { randomBytes, randomUUID } from 'node:crypto'
import { basename, dirname, extname, join } from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { setTimeout as delay } from 'node:timers/promises'

export function loadOrCreateMediaSecret(secretFilePath) {
  if (secretFilePath) {
    try {
      if (existsSync(secretFilePath)) {
        const raw = readFileSync(secretFilePath, 'utf8').trim()
        if (/^[a-f0-9]{32,64}$/iu.test(raw)) return raw.toLowerCase()
      }
      const next = randomBytes(16).toString('hex')
      mkdirSync(dirname(secretFilePath), { recursive: true })
      const tmp = `${secretFilePath}.tmp.${process.pid}.${Date.now()}`
      writeFileSync(tmp, `${next}\n`, { mode: 0o600 })
      try { chmodSync(tmp, 0o600) } catch { /* windows */ }
      renameSync(tmp, secretFilePath)
      return next
    } catch {
      // Fall back to process-scoped secret on read-only filesystems.
    }
  }
  return randomBytes(16).toString('hex')
}

export function isIgnorableStreamAbortError(err) {
  if (!err) return false
  const code = String(err.code || err.cause?.code || '')
  const name = String(err.name || '')
  if (name === 'AbortError') return true
  return [
    'ABORT_ERR',
    'ERR_STREAM_PREMATURE_CLOSE',
    'ERR_STREAM_DESTROYED',
    'ERR_STREAM_WRITE_AFTER_END',
    'ECONNRESET',
    'EPIPE',
    'UND_ERR_ABRT',
    'UND_ERR_SOCKET',
  ].includes(code)
}

export function probeLocalFile(filePath, expectedBytes) {
  if (!filePath) return { status: 'missing', size: 0, error: null }
  try {
    const stat = statSync(filePath, { throwIfNoEntry: false })
    if (!stat) return { status: 'missing', size: 0, error: null }
    if (!stat.isFile()) return { status: 'not_file', size: 0, error: 'EISDIR' }
    accessSync(filePath, fsConstants.R_OK)
    const expected = Number(expectedBytes) || 0
    if (stat.size > 0 && (!expected || stat.size === expected)) {
      return { status: 'complete', size: stat.size, error: null }
    }
    return { status: 'mismatch', size: stat.size, error: null }
  } catch (err) {
    return {
      status: 'inaccessible',
      size: 0,
      error: String(err?.code || err?.message || 'EACCES'),
    }
  }
}

export function isCompleteFile(filePath, expectedBytes) {
  return probeLocalFile(filePath, expectedBytes).status === 'complete'
}

export function isStalledDownload(
  entry,
  now = Date.now(),
  staleMs = Number(process.env.QODER_VIDEO_DOWNLOAD_STALL_MS) || 35_000,
) {
  if (!entry || entry.status !== 'downloading') return false
  const lastAt = Number(entry.last_progress_at || entry.started_at || 0)
  return lastAt > 0 && now - lastAt > staleMs
}

const UNSUPPORTED_ACCELERATE_BUCKETS = new Map()
const ACCELERATE_NEGATIVE_TTL_MS = 10 * 60_000

export function clearOssAccelerateCache() {
  UNSUPPORTED_ACCELERATE_BUCKETS.clear()
}

export function isOssAccelerateEnabled() {
  const raw = String(process.env.QODER_VIDEO_OSS_ACCELERATE ?? '1').trim().toLowerCase()
  return raw !== '0' && raw !== 'false' && raw !== 'off' && raw !== 'no'
}

function isBucketAccelerateUnsupported(bucket) {
  const key = String(bucket || '').toLowerCase()
  const exp = UNSUPPORTED_ACCELERATE_BUCKETS.get(key)
  if (!exp) return false
  if (exp <= Date.now()) {
    UNSUPPORTED_ACCELERATE_BUCKETS.delete(key)
    return false
  }
  return true
}

export function markOssAccelerateUnsupported(bucket, ttlMs = ACCELERATE_NEGATIVE_TTL_MS) {
  const key = String(bucket || '').toLowerCase()
  if (!key) return
  UNSUPPORTED_ACCELERATE_BUCKETS.set(key, Date.now() + Math.max(1000, ttlMs))
}

export function resolveOssAccelerateCandidate(
  rawUrl,
  {
    isVpc = false,
    enabled = isOssAccelerateEnabled(),
    accelerateDomain = String(process.env.QODER_VIDEO_OSS_ACCELERATE_DOMAIN || 'oss-accelerate.aliyuncs.com').trim(),
  } = {},
) {
  const original = String(rawUrl || '')
  if (!original || !enabled || isVpc || !accelerateDomain) {
    return { primaryUrl: original, fallbackUrl: '', bucket: '' }
  }
  let parsed
  try {
    parsed = new URL(original)
  } catch {
    return { primaryUrl: original, fallbackUrl: '', bucket: '' }
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { primaryUrl: original, fallbackUrl: '', bucket: '' }
  }
  const hostMatch = /^([a-z0-9][a-z0-9-]{1,61}[a-z0-9])\.oss-([a-z0-9-]+)\.aliyuncs\.com$/iu.exec(parsed.hostname)
  if (!hostMatch) {
    return { primaryUrl: original, fallbackUrl: '', bucket: '' }
  }
  const [, bucket, region] = hostMatch
  if (
    /^accelerate(?:-overseas)?$/iu.test(region) ||
    /(?:^|-)internal$/iu.test(region) ||
    /(?:^|-)vpc(?:-|$)/iu.test(region)
  ) {
    return { primaryUrl: original, fallbackUrl: '', bucket: '' }
  }
  // Skip rewriting if OSS V4 signature explicitly binds the Host header.
  for (const [k, v] of parsed.searchParams.entries()) {
    const lk = k.toLowerCase()
    if (
      (lk === 'x-oss-additional-headers' || lk === 'x-oss-signedheaders') &&
      /(?:^|[;,])\s*host\s*(?:$|[;,])/iu.test(String(v))
    ) {
      return { primaryUrl: original, fallbackUrl: '', bucket: '' }
    }
  }
  if (isBucketAccelerateUnsupported(bucket)) {
    return { primaryUrl: original, fallbackUrl: '', bucket }
  }
  const next = new URL(parsed.toString())
  next.hostname = `${bucket}.${accelerateDomain}`
  const rewritten = next.toString()
  if (rewritten === original) {
    return { primaryUrl: original, fallbackUrl: '', bucket: '' }
  }
  return { primaryUrl: rewritten, fallbackUrl: original, bucket }
}

export function toAcceleratedOssUrl(rawUrl, options = {}) {
  return resolveOssAccelerateCandidate(rawUrl, options).primaryUrl
}

export async function fetchWithOssAccelerate(rawUrl, init = {}, accelOptions = {}) {
  const fetchImpl = accelOptions.fetchImpl || fetch
  const { primaryUrl, fallbackUrl, bucket } = resolveOssAccelerateCandidate(rawUrl, accelOptions)
  if (!fallbackUrl) {
    return fetchImpl(primaryUrl, init)
  }
  let primaryRes
  let primaryErr
  try {
    primaryRes = await fetchImpl(primaryUrl, init)
  } catch (err) {
    if (init?.signal?.aborted) throw err
    primaryErr = err
  }
  if (primaryRes && ![400, 403].includes(primaryRes.status)) {
    return primaryRes
  }
  if (primaryRes) {
    await primaryRes.body?.cancel().catch(() => {})
  }
  const fallbackRes = await fetchImpl(fallbackUrl, init)
  if (fallbackRes.ok || fallbackRes.status === 206 || primaryErr || primaryRes?.status === 400) {
    markOssAccelerateUnsupported(bucket)
  }
  return fallbackRes
}

// Signed URLs stay inside the host process; automatically refresh once on 401/403 expiry.
export async function openMedia(getUrl, options, controller, timeoutMs = 15_000, accelOptions = {}) {
  for (let attempt = 0; ; attempt += 1) {
    const timer = setTimeout(() => controller.abort(new Error('Upstream response header timed out')), timeoutMs)
    timer.unref?.()
    try {
      const url = await getUrl(attempt > 0, controller.signal)
      const res = await fetchWithOssAccelerate(url, { ...options, signal: controller.signal }, accelOptions)
      if (attempt || ![401, 403].includes(res.status)) return res
      await res.body?.cancel().catch(() => {})
    } finally {
      clearTimeout(timer)
    }
  }
}

/**
 * Web Fetch API adapter for DSH `ctx.connection.fetch`: streams Range responses
 * from Qoder Cloud storage with automatic 401/403 presigned-URL refresh and
 * `Accept-Encoding: identity` so byte ranges stay exact.
 */
export async function proxyMediaFetch(req, getUrl, mime, accelOptions = {}) {
  const controller = new AbortController()
  const onReqAbort = () => controller.abort()
  if (req.signal) {
    if (req.signal.aborted) controller.abort()
    else req.signal.addEventListener('abort', onReqAbort, { once: true })
  }
  const method = req.method === 'HEAD' ? 'HEAD' : 'GET'
  const headers = { 'Accept-Encoding': 'identity' }
  const rangeHeader = req.headers.get('range')
  if (rangeHeader) headers.Range = rangeHeader

  try {
    const upstream = await openMedia(getUrl, { method, headers }, controller, 15_000, accelOptions)
    const out = {
      'Content-Type': mime,
      'Accept-Ranges': upstream.headers.get('accept-ranges') || 'bytes',
    }
    const cr = upstream.headers.get('content-range')
    const cl = upstream.headers.get('content-length')
    if (cr) out['Content-Range'] = cr
    if (cl) out['Content-Length'] = cl

    if (!upstream.ok && upstream.status !== 206) {
      await upstream.body?.cancel().catch(() => {})
      delete out['Content-Length']
      return new Response(`Upstream HTTP ${upstream.status}`, {
        status: upstream.status || 502,
        headers: { ...out, 'Content-Type': 'text/plain; charset=utf-8' },
      })
    }

    if (method === 'HEAD' || !upstream.body) {
      if (req.signal) req.signal.removeEventListener('abort', onReqAbort)
      return new Response(null, { status: upstream.status, headers: out })
    }

    // Keep controller alive while the Web ReadableStream is consumed; detach listener on stream end.
    const reader = upstream.body.getReader()
    const stream = new ReadableStream({
      async pull(streamCtrl) {
        try {
          const { done, value } = await reader.read()
          if (done) {
            if (req.signal) req.signal.removeEventListener('abort', onReqAbort)
            streamCtrl.close()
            return
          }
          streamCtrl.enqueue(value)
        } catch (err) {
          if (req.signal) req.signal.removeEventListener('abort', onReqAbort)
          if (req.signal?.aborted) {
            try { streamCtrl.close() } catch { /* ignore */ }
            return
          }
          streamCtrl.error(err)
        }
      },
      cancel() {
        if (req.signal) req.signal.removeEventListener('abort', onReqAbort)
        controller.abort()
        reader.cancel().catch(() => {})
      },
    })
    return new Response(stream, { status: upstream.status, headers: out })
  } catch (err) {
    if (req.signal) req.signal.removeEventListener('abort', onReqAbort)
    controller.abort()
    if (req.signal?.aborted || isIgnorableStreamAbortError(err)) {
      return new Response(null, { status: 499 })
    }
    throw err
  }
}

export function buildLocalRangeResponse(req, filePath, mime) {
  const stat = statSync(filePath)
  const total = stat.size
  const range = req.headers.get('range')

  if (range) {
    const m = /^bytes=(\d*)-(\d*)$/u.exec(String(range).trim())
    if (!m) {
      return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${total}` } })
    }
    let start = m[1] ? Number(m[1]) : 0
    let end = m[2] ? Number(m[2]) : total - 1
    if (!m[1] && m[2]) {
      start = Math.max(0, total - Number(m[2]))
      end = total - 1
    }
    if (start >= total || start > end) {
      return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${total}` } })
    }
    end = Math.min(end, total - 1)
    const headers = {
      'Content-Type': mime,
      'Accept-Ranges': 'bytes',
      'Content-Range': `bytes ${start}-${end}/${total}`,
      'Content-Length': String(end - start + 1),
      'Cache-Control': 'private, max-age=3600',
    }
    if (req.method === 'HEAD') return new Response(null, { status: 206, headers })
    const stream = createReadStream(filePath, { start, end })
    req.signal?.addEventListener?.('abort', () => stream.destroy(), { once: true })
    return new Response(Readable.toWeb(stream), { status: 206, headers })
  }

  const headers = {
    'Content-Type': mime,
    'Accept-Ranges': 'bytes',
    'Content-Length': String(total),
    'Cache-Control': 'private, max-age=3600',
  }
  if (req.method === 'HEAD') return new Response(null, { status: 200, headers })
  const stream = createReadStream(filePath)
  req.signal?.addEventListener?.('abort', () => stream.destroy(), { once: true })
  return new Response(Readable.toWeb(stream), { status: 200, headers })
}

export function createDownloadQueue(maxConcurrency = 2) {
  const queue = []
  let active = 0
  return async function queueDownload(work) {
    if (active >= maxConcurrency) await new Promise((resolvePromise) => queue.push(resolvePromise))
    else active += 1
    try {
      return await work()
    } finally {
      if (queue.length) queue.shift()()
      else active -= 1
    }
  }
}

export function buildNonCollidingPath(preferredPath, conflictTag = '', index = 1) {
  const dir = dirname(preferredPath)
  const ext = extname(preferredPath)
  const stem = basename(preferredPath, ext) || 'artifact'
  const cleanTag = String(conflictTag || '')
    .replace(/[^a-zA-Z0-9_-]/gu, '')
    .slice(-10)
  const suffix = cleanTag
    ? (index <= 1 ? `-${cleanTag}` : `-${cleanTag}-${index}`)
    : `-${index + 1}`
  return join(dir, `${stem}${suffix}${ext}`)
}

function commitDownloadedTempFile(tmpPath, preferredPath, { allowOverwrite = false, conflictTag = '' } = {}) {
  if (allowOverwrite) {
    const existing = lstatSync(preferredPath, { throwIfNoEntry: false })
    if (existing && existing.isDirectory()) {
      const dirErr = new Error(`Target is a directory: ${preferredPath}`)
      dirErr.code = 'EISDIR'
      throw dirErr
    }
    renameSync(tmpPath, preferredPath)
    return preferredPath
  }
  for (let idx = 0; idx < 64; idx += 1) {
    const candidate = idx === 0 ? preferredPath : buildNonCollidingPath(preferredPath, conflictTag, idx)
    const existing = lstatSync(candidate, { throwIfNoEntry: false })
    if (existing) continue
    try {
      linkSync(tmpPath, candidate)
      rmSync(tmpPath, { force: true })
      return candidate
    } catch (err) {
      if (err?.code === 'EEXIST') continue
      if (err?.code === 'EXDEV' || err?.code === 'ENOTSUP' || err?.code === 'EPERM') {
        try {
          copyFileSync(tmpPath, candidate, fsConstants.COPYFILE_EXCL)
          rmSync(tmpPath, { force: true })
          return candidate
        } catch (copyErr) {
          if (copyErr?.code === 'EEXIST') continue
          throw copyErr
        }
      }
      throw err
    }
  }
  throw new Error('Unable to allocate non-colliding save path')
}

export async function saveMedia(
  entry,
  getUrl,
  {
    backoff = [1000, 3000, 8000],
    headerMs = 15_000,
    idleMs = 25_000,
    signal,
    allowOverwrite = false,
    conflictTag = '',
    isVpc = false,
    fetchImpl,
  } = {},
) {
  const tmp = `${entry.path}.part.${randomUUID()}`
  const expected = Number(entry.total_bytes) || 0
  let etag = null
  const touch = () => {
    const now = Date.now()
    entry.last_progress_at = now
    if (!entry.started_at) entry.started_at = now
  }
  touch()

  try {
    for (let attempt = 0; ; attempt += 1) {
      if (signal?.aborted) throw new Error('Download cancelled')
      if (attempt) await delay(backoff[attempt - 1], undefined, signal ? { signal } : undefined)
      const controller = new AbortController()
      const onExternalAbort = () => controller.abort()
      if (signal) {
        if (signal.aborted) throw new Error('Download cancelled')
        signal.addEventListener('abort', onExternalAbort, { once: true })
      }
      let timer
      try {
        touch()
        const offset = etag && existsSync(tmp) ? statSync(tmp).size : 0
        const headers = { 'Accept-Encoding': 'identity' }
        if (offset) Object.assign(headers, { Range: `bytes=${offset}-`, 'If-Range': etag })
        const res = await openMedia(getUrl, { headers }, controller, headerMs, { isVpc, fetchImpl })
        if (![200, 206].includes(res.status) || !res.body) {
          await res.body?.cancel().catch(() => {})
          if (res.status === 416) etag = null
          const err = new Error(`HTTP ${res.status}`)
          err.permanent = res.status < 500 && ![408, 416, 429].includes(res.status)
          throw err
        }
        const append = res.status === 206
        const validator = res.headers.get('etag')
        let total = Number(res.headers.get('content-length')) || 0
        if (append) {
          const range = /^bytes (\d+)-(\d+)\/(\d+)$/iu.exec(res.headers.get('content-range') || '')
          if (
            !offset ||
            !range ||
            Number(range[1]) !== offset ||
            Number(range[2]) !== Number(range[3]) - 1 ||
            Number(range[3]) <= offset ||
            validator !== etag ||
            (total && total !== Number(range[3]) - offset) ||
            (entry.total_bytes && Number(entry.total_bytes) !== Number(range[3]))
          ) {
            await res.body?.cancel().catch(() => {})
            etag = null
            throw new Error('Invalid Content-Range')
          }
          total = Number(range[3])
        } else {
          etag = null
          rmSync(tmp, { force: true })
        }
        if (expected && total && expected !== total) {
          await res.body?.cancel().catch(() => {})
          const mismatchErr = new Error('File size mismatch')
          mismatchErr.permanent = true
          throw mismatchErr
        }
        etag = validator?.startsWith('"') ? validator : null
        entry.total_bytes = expected || total
        entry.downloaded_bytes = append ? offset : 0
        const src = Readable.fromWeb(res.body)
        timer = setTimeout(() => controller.abort(), idleMs)
        timer.unref?.()
        src.on('data', (chunk) => {
          timer.refresh()
          entry.downloaded_bytes += chunk.length
          touch()
        })
        await pipeline(src, createWriteStream(tmp, { flags: append ? 'a' : 'wx' }), { signal: controller.signal })
        const size = statSync(tmp).size
        if (!size || (entry.total_bytes && Number(entry.total_bytes) !== size)) {
          throw new Error('Incomplete download')
        }
        entry.path = commitDownloadedTempFile(tmp, entry.path, {
          allowOverwrite,
          conflictTag: conflictTag || entry.file_id || '',
        })
        touch()
        return size
      } catch (err) {
        if (signal?.aborted) throw new Error('Download cancelled')
        if (
          err?.permanent ||
          attempt >= backoff.length ||
          ['EACCES', 'EPERM', 'ENOSPC', 'EROFS', 'EISDIR', 'ENOTDIR'].includes(err?.code)
        ) {
          if (controller.signal.aborted) throw new Error('Download timed out')
          throw err
        }
      } finally {
        clearTimeout(timer)
        if (signal) signal.removeEventListener('abort', onExternalAbort)
        controller.abort()
      }
    }
  } finally {
    rmSync(tmp, { force: true })
  }
}

export function downloadStatus(tasks) {
  if (tasks.some((t) => t.status === 'downloading')) return 'downloading'
  const errors = tasks.filter((t) => t.status === 'error').length
  return errors === tasks.length ? 'error' : errors ? 'partial' : 'done'
}
