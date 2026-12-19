// @ts-nocheck
/**
 * Qoder Video — CN VPC / custom enterprise endpoint parsing, gateway derivation,
 * fail-closed routing, and collision-free local state slug partitioning.
 *
 * Qoder CN VPC deployments expose:
 *   - `QODERCN_VPC_ENDPOINT`         (e.g. `https://demo.vpc.qoder.com.cn`)
 *   - `QODERCN_VPC_API_ENDPOINT`     (optional explicit API gateway, e.g. `https://demo-api.vpc.qoder.com.cn`)
 *   - `QODERCN_VPC_OPENAPI_ENDPOINT` (OpenAPI / SA Key exchange gateway, e.g. `https://demo-openapi.vpc.qoder.com.cn`)
 *
 * Security & regional invariants:
 * 1. CN-Only Official VPC Suffixes: Official Qoder VPC suffixes are strictly CN
 *    (`*.vpc.qoder.com.cn` / `*.vpc.qoder.cn`, never `*.vpc.qoder.com`), and active
 *    VPC mode always resolves `region: "cn"`.
 * 2. Fail-Closed: When any VPC endpoint config/env is non-empty, invalid or public-SaaS
 *    values throw `VpcConfigError` (`video/bad-vpc`) rather than falling back to public
 *    `api.qoder.com` / `api.qoder.com.cn`; active VPC mode routes exclusively to that
 *    VPC's derived `<tenant>-api.<suffix>/api/v1/cloud` / `<tenant>-openapi.<suffix>`.
 * 3. State Isolation: Main, `-api`, and `-openapi` sibling hosts normalize to the same
 *    `vpc:<baseDomain>[:port]` profile key stored in `state-vpc-*.json`.
 */

import { createHash } from 'node:crypto'

const AUTH_AND_API_SUBDOMAIN_PREFIXES = ['api.', 'openapi.', 'auth.', 'login.', 'iam.', 'sso.']
const API_SUBDOMAIN_PREFIXES = ['api.', 'openapi.']
const CN_VPC_SIBLING_RE = /^([a-z0-9](?:[a-z0-9-]*[a-z0-9])?)-(?:openapi|api)\.(vpc\.qoder(?:\.com)?\.cn)$/iu
const CN_VPC_TENANT_RE = /^([a-z0-9](?:[a-z0-9-]*[a-z0-9])?)\.(vpc\.qoder(?:\.com)?\.cn)$/iu
const GENERIC_HYPHEN_OPENAPI_RE = /^([a-z0-9](?:[a-z0-9-]*[a-z0-9])?)-openapi\.([a-z0-9.-]+\.[a-z]{2,})$/iu

export class VpcConfigError extends Error {
  constructor(rawVpc, message) {
    super(
      message ||
        `无效的专有版 VPC 端点配置：${rawVpc}（必须是合法的非公网 HTTP/HTTPS 接入地址，已阻止回退至公网网关）`,
    )
    this.name = 'VpcConfigError'
    this.code = 'video/bad-vpc'
    this.rawVpc = rawVpc
  }
}

export function profileStorageSlug(profileKey = '') {
  const pk = String(profileKey || 'global:prod').trim()
  if (/^(?:global|cn):(?:prod|test)$/u.test(pk)) {
    return pk.replace(':', '-')
  }
  if (pk === 'demo') return 'demo'
  const readable =
    pk
      .toLowerCase()
      .replace(/[^a-z0-9_-]/gu, '-')
      .replace(/-+/gu, '-')
      .replace(/^-|-$/gu, '')
      .slice(0, 64) || 'profile'
  const digest = createHash('sha256').update(pk).digest('hex').slice(0, 12)
  return `${readable}--${digest}`
}

export function isIpOrLocalHost(hostname = '') {
  const h = String(hostname || '').trim().toLowerCase().replace(/^\[|\]$/gu, '')
  if (!h) return false
  if (h === 'localhost' || h.endsWith('.localhost')) return true
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/u.test(h)) return true
  if (h.includes(':')) return true
  return false
}

/**
 * Official Qoder VPC deployments exist only in CN (`*.vpc.qoder.com.cn` / `*.vpc.qoder.cn`),
 * never `*.vpc.qoder.com`.
 */
export function isOfficialVpcDomainHost(hostname = '') {
  const h = String(hostname || '').trim().toLowerCase().replace(/\.+$/u, '')
  if (!h) return false
  return (
    h === 'vpc.qoder.com.cn' ||
    h.endsWith('.vpc.qoder.com.cn') ||
    h === 'vpc.qoder.cn' ||
    h.endsWith('.vpc.qoder.cn')
  )
}

export function isPublicSaasHost(hostname = '') {
  const h = String(hostname || '').trim().toLowerCase().replace(/\.+$/u, '')
  if (!h) return false
  if (isOfficialVpcDomainHost(h)) return false
  return (
    h === 'qoder.com' ||
    h.endsWith('.qoder.com') ||
    h === 'qoder.com.cn' ||
    h.endsWith('.qoder.com.cn') ||
    h === 'qoder.cn' ||
    h.endsWith('.qoder.cn') ||
    h === 'qoder.ai' ||
    h.endsWith('.qoder.ai')
  )
}

export function parseEndpointUrl(raw = '') {
  const trimmed = String(raw || '').trim()
  if (!trimmed || /[\s\x00-\x1f@#?]/u.test(trimmed)) return null
  // Reject explicit non-HTTP(S) URI schemes (e.g. ftp://, ws://, file:, mailto:) while allowing host:port inputs.
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:(?!\d+(?:\/|$))/u.test(trimmed) && !/^https?:\/\//iu.test(trimmed)) {
    return null
  }
  let candidate = trimmed
  if (!/^https?:\/\//iu.test(candidate)) {
    const hostPart = candidate.split('/')[0].replace(/:\d+$/u, '')
    const defaultScheme = isIpOrLocalHost(hostPart) ? 'http://' : 'https://'
    candidate = `${defaultScheme}${candidate}`
  }
  let url
  try {
    url = new URL(candidate)
  } catch {
    return null
  }
  if ((url.protocol !== 'https:' && url.protocol !== 'http:') || !url.hostname || url.username || url.password) {
    return null
  }
  const hostname = url.hostname.toLowerCase().replace(/\.+$/u, '')
  const port = url.port ? `:${url.port}` : ''
  const pathname = url.pathname.replace(/\/+$/u, '')
  return {
    url,
    protocol: url.protocol,
    hostname,
    port,
    origin: `${url.protocol}//${hostname}${port}`,
    pathname,
  }
}

/**
 * Normalize VPC portal, `-api`, `-openapi`, `api.`, or `openapi.` hostnames to the tenant base domain:
 *   - `demo-openapi.vpc.qoder.com.cn` -> `demo.vpc.qoder.com.cn`
 *   - `demo-api.vpc.qoder.com.cn`     -> `demo.vpc.qoder.com.cn`
 *   - `api.acme.vpc.qoder.com.cn`     -> `acme.vpc.qoder.com.cn`
 *   - `openapi.acme.vpc.qoder.com.cn` -> `acme.vpc.qoder.com.cn`
 */
export function extractBaseVpcDomain(hostname = '', { stripAuthPrefixes = false } = {}) {
  let h = String(hostname || '').trim().toLowerCase().replace(/\.+$/u, '')
  if (!h || isIpOrLocalHost(h)) return h
  const prefixes = stripAuthPrefixes ? AUTH_AND_API_SUBDOMAIN_PREFIXES : API_SUBDOMAIN_PREFIXES
  for (const prefix of prefixes) {
    if (h.startsWith(prefix)) {
      const rest = h.slice(prefix.length)
      if (rest.includes('.')) {
        h = rest
        break
      }
    }
  }
  const sibling = CN_VPC_SIBLING_RE.exec(h)
  if (sibling) {
    return `${sibling[1]}.${sibling[2]}`
  }
  return h
}

export function deriveCnVpcApiHost(baseDomain = '') {
  const h = String(baseDomain || '').trim().toLowerCase().replace(/\.+$/u, '')
  const m = CN_VPC_TENANT_RE.exec(h)
  if (!m) return ''
  if (m[1].endsWith('-api')) return h
  return `${m[1]}-api.${m[2]}`
}

export function deriveCnVpcOpenapiHost(baseDomain = '') {
  const h = String(baseDomain || '').trim().toLowerCase().replace(/\.+$/u, '')
  const m = CN_VPC_TENANT_RE.exec(h)
  if (!m) return ''
  if (m[1].endsWith('-openapi')) return h
  return `${m[1]}-openapi.${m[2]}`
}

function toCloudApiBaseUrl(parsed) {
  if (!parsed) return ''
  if (/\/api\/v1\/cloud$/iu.test(parsed.pathname)) {
    return `${parsed.origin}${parsed.pathname}`
  }
  if (parsed.pathname && parsed.pathname !== '/') {
    return `${parsed.origin}${parsed.pathname}/api/v1/cloud`
  }
  return `${parsed.origin}/api/v1/cloud`
}

function parseNonPublicEndpoint(raw = '') {
  const parsed = parseEndpointUrl(raw)
  if (!parsed || isPublicSaasHost(parsed.hostname)) return null
  return parsed
}

function validateOptionalVpcField(raw, fieldName, strict) {
  const trimmed = String(raw || '').trim()
  if (!trimmed) return { present: false, parsed: null }
  const parsed = parseNonPublicEndpoint(trimmed)
  if (!parsed && strict) {
    throw new VpcConfigError(
      trimmed,
      `无效的 ${fieldName} 配置：${trimmed}（专有版 VPC 端点必须是合法的非公网 HTTP/HTTPS 接入地址，已阻止回退至公网网关）`,
    )
  }
  return { present: true, parsed }
}

export function parseVpcConfig({
  vpcEndpoint = '',
  vpcApiEndpoint = '',
  vpcOpenapiEndpoint = '',
  source = 'env',
  strict = false,
} = {}) {
  const mainCheck = validateOptionalVpcField(vpcEndpoint, 'QODERCN_VPC_ENDPOINT', strict)
  const apiCheck = validateOptionalVpcField(vpcApiEndpoint, 'QODERCN_VPC_API_ENDPOINT', strict)
  const openapiCheck = validateOptionalVpcField(vpcOpenapiEndpoint, 'QODERCN_VPC_OPENAPI_ENDPOINT', strict)

  if ((mainCheck.present && !mainCheck.parsed) || (apiCheck.present && !apiCheck.parsed) || (openapiCheck.present && !openapiCheck.parsed)) {
    return null
  }

  const mainParsed = mainCheck.parsed
  const apiParsed = apiCheck.parsed
  const openapiParsed = openapiCheck.parsed
  const anchor = mainParsed || apiParsed || openapiParsed
  if (!anchor) return null

  const stripAuth = source === 'jwt-iss'
  const localOrIp = isIpOrLocalHost(anchor.hostname)
  const baseDomain = extractBaseVpcDomain(anchor.hostname, { stripAuthPrefixes: stripAuth })
  const domainWithPort = `${baseDomain}${anchor.port}`
  const derivedApiHostFromBase = !localOrIp ? deriveCnVpcApiHost(baseDomain) : ''
  const derivedApiHostFromOpenapi =
    !localOrIp && !derivedApiHostFromBase && openapiParsed
      ? (() => {
          const m = GENERIC_HYPHEN_OPENAPI_RE.exec(openapiParsed.hostname)
          return m ? `${m[1]}-api.${m[2]}` : ''
        })()
      : ''
  const derivedApiHost = derivedApiHostFromBase || derivedApiHostFromOpenapi
  const derivedOpenapiHost = !localOrIp ? deriveCnVpcOpenapiHost(baseDomain) : ''

  const candidates = []
  const pushCandidate = (u) => {
    if (u && !candidates.includes(u)) candidates.push(u)
  }

  if (apiParsed) {
    // Explicit QODERCN_VPC_API_ENDPOINT takes highest priority
    pushCandidate(toCloudApiBaseUrl(apiParsed))
  }
  if (openapiParsed) {
    if (derivedApiHost) {
      pushCandidate(`${openapiParsed.protocol}//${derivedApiHost}${openapiParsed.port}/api/v1/cloud`)
    }
    pushCandidate(toCloudApiBaseUrl(openapiParsed))
    if (mainParsed) {
      pushCandidate(toCloudApiBaseUrl(mainParsed))
    } else if (!localOrIp && baseDomain && baseDomain !== openapiParsed.hostname) {
      pushCandidate(`${openapiParsed.protocol}//${baseDomain}${openapiParsed.port}/api/v1/cloud`)
    }
  } else if (apiParsed) {
    if (derivedApiHost) {
      pushCandidate(`${apiParsed.protocol}//${derivedApiHost}${apiParsed.port}/api/v1/cloud`)
    }
    if (derivedOpenapiHost) {
      pushCandidate(`${apiParsed.protocol}//${derivedOpenapiHost}${apiParsed.port}/api/v1/cloud`)
    }
    if (mainParsed) {
      pushCandidate(toCloudApiBaseUrl(mainParsed))
    } else if (!localOrIp && baseDomain && baseDomain !== apiParsed.hostname) {
      pushCandidate(`${apiParsed.protocol}//${baseDomain}${apiParsed.port}/api/v1/cloud`)
    }
  } else {
    const hasCloudPath = /\/api\/v1\/cloud$/iu.test(anchor.pathname)
    const hasCustomPath = Boolean(anchor.pathname && anchor.pathname !== '/')
    if (hasCloudPath || localOrIp) {
      pushCandidate(toCloudApiBaseUrl(anchor))
    } else {
      if (hasCustomPath) {
        pushCandidate(toCloudApiBaseUrl(anchor))
      } else if (!derivedApiHost && (anchor.hostname.startsWith('api.') || anchor.hostname.startsWith('openapi.'))) {
        pushCandidate(toCloudApiBaseUrl(anchor))
      }
      if (derivedApiHost) {
        pushCandidate(`${anchor.protocol}//${derivedApiHost}${anchor.port}/api/v1/cloud`)
      }
      if (derivedOpenapiHost) {
        pushCandidate(`${anchor.protocol}//${derivedOpenapiHost}${anchor.port}/api/v1/cloud`)
      }
      if (!baseDomain.startsWith('api.')) {
        pushCandidate(`${anchor.protocol}//api.${baseDomain}${anchor.port}/api/v1/cloud`)
      }
      if (!baseDomain.startsWith('openapi.')) {
        pushCandidate(`${anchor.protocol}//openapi.${baseDomain}${anchor.port}/api/v1/cloud`)
      }
      pushCandidate(`${anchor.protocol}//${baseDomain}${anchor.port}/api/v1/cloud`)
    }
  }

  let openapiUrl
  if (openapiParsed) {
    openapiUrl = openapiParsed.origin
  } else if (localOrIp) {
    openapiUrl = anchor.origin
  } else if (derivedOpenapiHost) {
    openapiUrl = `${anchor.protocol}//${derivedOpenapiHost}${anchor.port}`
  } else if (anchor.hostname.startsWith('openapi.')) {
    openapiUrl = anchor.origin
  } else if (!baseDomain.startsWith('openapi.')) {
    openapiUrl = `${anchor.protocol}//openapi.${baseDomain}${anchor.port}`
  } else {
    openapiUrl = `${anchor.protocol}//${baseDomain}${anchor.port}`
  }

  const vpcOrigins = []
  const pushOrigin = (o) => {
    if (o && !vpcOrigins.includes(o)) vpcOrigins.push(o)
  }
  if (apiParsed) pushOrigin(apiParsed.origin)
  if (derivedApiHost) {
    const proto = (apiParsed || openapiParsed || anchor).protocol
    const port = (apiParsed || openapiParsed || anchor).port
    pushOrigin(`${proto}//${derivedApiHost}${port}`)
  }
  if (openapiParsed) pushOrigin(openapiParsed.origin)
  if (mainParsed) pushOrigin(mainParsed.origin)
  if (derivedOpenapiHost) pushOrigin(`${anchor.protocol}//${derivedOpenapiHost}${anchor.port}`)

  const cspDomains = []
  const pushCsp = (d) => {
    if (d && !cspDomains.includes(d)) cspDomains.push(d)
  }
  for (const o of vpcOrigins) pushCsp(o)
  if (!localOrIp) {
    pushCsp(`${anchor.protocol}//${baseDomain}${anchor.port}`)
    pushCsp(`${anchor.protocol}//*.${baseDomain}${anchor.port}`)
  }

  return {
    source,
    region: 'cn',
    raw: String(vpcEndpoint || vpcApiEndpoint || vpcOpenapiEndpoint || '').trim(),
    vpcEndpoint: mainParsed ? mainParsed.origin : '',
    vpcApiEndpoint: apiParsed
      ? apiParsed.origin
      : derivedApiHost
        ? `${(openapiParsed || anchor).protocol}//${derivedApiHost}${(openapiParsed || anchor).port}`
        : '',
    vpcOpenapiEndpoint: openapiParsed ? openapiParsed.origin : '',
    protocol: (apiParsed || openapiParsed || anchor).protocol,
    hostname: anchor.hostname,
    apiHostname: apiParsed
      ? apiParsed.hostname
      : derivedApiHost || (openapiParsed ? openapiParsed.hostname : anchor.hostname),
    openapiHostname: openapiParsed ? openapiParsed.hostname : derivedOpenapiHost || anchor.hostname,
    baseDomain,
    port: anchor.port,
    domainWithPort,
    profileKey: `vpc:${domainWithPort}`,
    primaryBaseUrl: candidates[0],
    candidates,
    openapiUrl,
    vpcOrigins,
    cspDomains,
  }
}

export function parseVpcEndpoint(raw = '', { source = 'env', vpcApiEndpoint = '', vpcOpenapiEndpoint = '' } = {}) {
  return parseVpcConfig({ vpcEndpoint: raw, vpcApiEndpoint, vpcOpenapiEndpoint, source, strict: false })
}

export function detectVpcConfig(explicitInput = '', env = process.env) {
  const explicitObj =
    explicitInput && typeof explicitInput === 'object'
      ? explicitInput
      : { vpcEndpoint: String(explicitInput || '').trim() }

  const cfgMain = String(explicitObj.vpcEndpoint || '').trim()
  const cfgApi = String(explicitObj.vpcApiEndpoint || '').trim()
  const cfgOpenapi = String(explicitObj.vpcOpenapiEndpoint || '').trim()
  if (cfgMain || cfgApi || cfgOpenapi) {
    return parseVpcConfig({
      vpcEndpoint: cfgMain,
      vpcApiEndpoint: cfgApi,
      vpcOpenapiEndpoint: cfgOpenapi,
      source: 'config',
      strict: true,
    })
  }

  const envVpc = String(env?.QODERCN_VPC_ENDPOINT || '').trim()
  const envApi = String(env?.QODERCN_VPC_API_ENDPOINT || '').trim()
  const envOpenapi = String(env?.QODERCN_VPC_OPENAPI_ENDPOINT || '').trim()
  if (envVpc || envApi || envOpenapi) {
    return parseVpcConfig({
      vpcEndpoint: envVpc,
      vpcApiEndpoint: envApi,
      vpcOpenapiEndpoint: envOpenapi,
      source: 'env',
      strict: true,
    })
  }

  // Backward-compatible fallback for single `VPC_ENDPOINT` when `QODERCN_VPC_*` are unset
  const legacyVpc = String(env?.VPC_ENDPOINT || '').trim()
  if (legacyVpc) {
    return parseVpcConfig({
      vpcEndpoint: legacyVpc,
      source: 'env',
      strict: true,
    })
  }

  return null
}

export function vpcMetaFromUrl(rawUrl = '') {
  const parsed = parseEndpointUrl(rawUrl)
  if (!parsed || isPublicSaasHost(parsed.hostname)) return null
  const localOrIp = isIpOrLocalHost(parsed.hostname)
  const baseDomain = extractBaseVpcDomain(parsed.hostname)
  const domainWithPort = `${baseDomain}${parsed.port}`
  const derivedOpenapiHost = !localOrIp ? deriveCnVpcOpenapiHost(baseDomain) : ''
  let openapiUrl
  if (localOrIp) {
    openapiUrl = parsed.origin
  } else if (CN_VPC_SIBLING_RE.test(parsed.hostname) && parsed.hostname.includes('-openapi.')) {
    openapiUrl = parsed.origin
  } else if (derivedOpenapiHost) {
    openapiUrl = `${parsed.protocol}//${derivedOpenapiHost}${parsed.port}`
  } else if (parsed.hostname.startsWith('api.') && !baseDomain.startsWith('openapi.')) {
    openapiUrl = `${parsed.protocol}//openapi.${baseDomain}${parsed.port}`
  } else {
    openapiUrl = parsed.origin
  }
  return {
    region: 'cn',
    protocol: parsed.protocol,
    hostname: parsed.hostname,
    baseDomain,
    port: parsed.port,
    domainWithPort,
    profileKey: `vpc:${domainWithPort}`,
    openapiUrl,
  }
}

export function vpcMatchesUrl(vpcConfig, rawUrl = '') {
  if (!vpcConfig || !rawUrl) return false
  const parsed = parseEndpointUrl(rawUrl)
  if (!parsed || isPublicSaasHost(parsed.hostname)) return false
  if (Array.isArray(vpcConfig.vpcOrigins) && vpcConfig.vpcOrigins.includes(parsed.origin)) {
    return true
  }
  const meta = vpcMetaFromUrl(rawUrl)
  return Boolean(meta && meta.profileKey === vpcConfig.profileKey)
}
