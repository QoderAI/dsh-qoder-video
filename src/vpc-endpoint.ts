// @ts-nocheck
/**
 * Qoder Video — VPC / custom enterprise endpoint parsing, gateway derivation,
 * fail-closed routing, and collision-free local state slug partitioning.
 *
 * Security invariants:
 * 1. Fail-Closed: When `VPC_ENDPOINT` is active, requests route exclusively to
 *    that VPC's derived gateway (`api.<baseDomain>` / `openapi.<baseDomain>` /
 *    `<baseDomain>`) and never fall back to public `api.qoder.com` / `api.qoder.com.cn`.
 * 2. State Isolation: `*.vpc.qoder.com.cn` and all non-public-SaaS hosts get an
 *    isolated `vpc:<baseDomain>[:port]` profile key stored in `state-vpc-*.json`.
 */

import { createHash } from 'node:crypto'

const AUTH_AND_API_SUBDOMAIN_PREFIXES = ['api.', 'openapi.', 'auth.', 'login.', 'iam.', 'sso.']
const API_SUBDOMAIN_PREFIXES = ['api.', 'openapi.']

export function profileStorageSlug(profileKey = '') {
  const pk = String(profileKey || 'global:prod').trim()
  if (/^(?:global|cn):(?:prod|test)$/u.test(pk)) {
    return pk.replace(':', '-')
  }
  if (pk === 'demo') return 'demo'
  const readable = pk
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

export function isOfficialVpcDomainHost(hostname = '') {
  const h = String(hostname || '').trim().toLowerCase().replace(/\.+$/u, '')
  if (!h) return false
  return (
    h === 'vpc.qoder.com.cn' ||
    h.endsWith('.vpc.qoder.com.cn') ||
    h === 'vpc.qoder.cn' ||
    h.endsWith('.vpc.qoder.cn') ||
    h === 'vpc.qoder.com' ||
    h.endsWith('.vpc.qoder.com')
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

export function extractBaseVpcDomain(hostname = '', { stripAuthPrefixes = false } = {}) {
  const h = String(hostname || '').trim().toLowerCase().replace(/\.+$/u, '')
  if (!h || isIpOrLocalHost(h)) return h
  const prefixes = stripAuthPrefixes ? AUTH_AND_API_SUBDOMAIN_PREFIXES : API_SUBDOMAIN_PREFIXES
  for (const prefix of prefixes) {
    if (h.startsWith(prefix)) {
      const rest = h.slice(prefix.length)
      if (rest.includes('.')) return rest
    }
  }
  return h
}

export function parseVpcEndpoint(raw = '', { source = 'env' } = {}) {
  const parsed = parseEndpointUrl(raw)
  if (!parsed) return null
  if (isPublicSaasHost(parsed.hostname)) return null

  const localOrIp = isIpOrLocalHost(parsed.hostname)
  const baseDomain = extractBaseVpcDomain(parsed.hostname, {
    stripAuthPrefixes: source === 'jwt-iss',
  })
  const domainWithPort = `${baseDomain}${parsed.port}`
  const hasCloudPath = /\/api\/v1\/cloud$/iu.test(parsed.pathname)
  const hasCustomPath = Boolean(parsed.pathname && parsed.pathname !== '/')

  const candidates = []
  const pushCandidate = (u) => {
    if (u && !candidates.includes(u)) candidates.push(u)
  }

  if (hasCloudPath) {
    pushCandidate(`${parsed.protocol}//${parsed.hostname}${parsed.port}${parsed.pathname}`)
  } else if (localOrIp) {
    pushCandidate(`${parsed.protocol}//${parsed.hostname}${parsed.port}${hasCustomPath ? `${parsed.pathname}/api/v1/cloud` : '/api/v1/cloud'}`)
  } else {
    if (hasCustomPath) {
      pushCandidate(`${parsed.protocol}//${parsed.hostname}${parsed.port}${parsed.pathname}/api/v1/cloud`)
    } else if (parsed.hostname.startsWith('api.') || parsed.hostname.startsWith('openapi.')) {
      pushCandidate(`${parsed.protocol}//${parsed.hostname}${parsed.port}/api/v1/cloud`)
    }
    if (!baseDomain.startsWith('api.')) {
      pushCandidate(`${parsed.protocol}//api.${baseDomain}${parsed.port}/api/v1/cloud`)
    }
    if (!baseDomain.startsWith('openapi.')) {
      pushCandidate(`${parsed.protocol}//openapi.${baseDomain}${parsed.port}/api/v1/cloud`)
    }
    pushCandidate(`${parsed.protocol}//${baseDomain}${parsed.port}/api/v1/cloud`)
  }

  let openapiUrl
  if (localOrIp) {
    openapiUrl = `${parsed.protocol}//${parsed.hostname}${parsed.port}`
  } else if (parsed.hostname.startsWith('openapi.')) {
    openapiUrl = `${parsed.protocol}//${parsed.hostname}${parsed.port}`
  } else if (!baseDomain.startsWith('openapi.')) {
    openapiUrl = `${parsed.protocol}//openapi.${baseDomain}${parsed.port}`
  } else {
    openapiUrl = `${parsed.protocol}//${baseDomain}${parsed.port}`
  }

  return {
    source,
    raw: String(raw || '').trim(),
    protocol: parsed.protocol,
    hostname: parsed.hostname,
    baseDomain,
    port: parsed.port,
    domainWithPort,
    profileKey: `vpc:${domainWithPort}`,
    primaryBaseUrl: candidates[0],
    candidates,
    openapiUrl,
  }
}

export class VpcConfigError extends Error {
  constructor(rawVpc, message) {
    super(
      message ||
        `无效的 VPC_ENDPOINT 配置：${rawVpc}（专有版 VPC_ENDPOINT 必须是合法的非公网 HTTP/HTTPS 接入地址，已阻止回退至公网网关）`,
    )
    this.name = 'VpcConfigError'
    this.code = 'video/bad-vpc'
    this.rawVpc = rawVpc
  }
}

export function detectVpcConfig(explicitVpc = '', env = process.env) {
  const rawVpc = String(explicitVpc || env?.VPC_ENDPOINT || '').trim()
  if (!rawVpc) return null
  const parsed = parseVpcEndpoint(rawVpc, { source: 'env' })
  if (!parsed) {
    throw new VpcConfigError(rawVpc)
  }
  return parsed
}

export function vpcMetaFromUrl(rawUrl = '') {
  const parsed = parseEndpointUrl(rawUrl)
  if (!parsed || isPublicSaasHost(parsed.hostname)) return null
  const localOrIp = isIpOrLocalHost(parsed.hostname)
  const baseDomain = extractBaseVpcDomain(parsed.hostname)
  const domainWithPort = `${baseDomain}${parsed.port}`
  let openapiUrl
  if (localOrIp) {
    openapiUrl = `${parsed.protocol}//${parsed.hostname}${parsed.port}`
  } else if (parsed.hostname.startsWith('api.') && !baseDomain.startsWith('openapi.')) {
    openapiUrl = `${parsed.protocol}//openapi.${baseDomain}${parsed.port}`
  } else {
    openapiUrl = `${parsed.protocol}//${parsed.hostname}${parsed.port}`
  }
  return {
    protocol: parsed.protocol,
    hostname: parsed.hostname,
    baseDomain,
    port: parsed.port,
    domainWithPort,
    profileKey: `vpc:${domainWithPort}`,
    openapiUrl,
  }
}
