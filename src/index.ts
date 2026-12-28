/**
 * `dsh-qoder-video` — Cloud-native Dynamic Video Studio plugin for DeepSeek Harness.
 *
 * Powered by Qoder Cloud Agents (`/api/v1/cloud`):
 *   - Standalone Left-Sidebar `Video` Studio workspace (`sidebar.panellist` +
 *     `main`, zero regular session-list or composer pollution): dual VideoGen &
 *     Director model selectors (`HappyWan-Prime` 45s omni-reference / `Wan 3.0`),
 *     `720P` / `1080P` / `480P` resolution tiers, live 4-stage cloud sandbox
 *     monitor, real-time `Steer` / `⚡ Interrupt`, cinema fullscreen player, and
 *     4-track frame-by-frame Workbench (`caption` / `transition` / `shot` / `audio`)
 *   - Same-origin authenticated DSH `ctx.connection.fetch` routes
 *     (`/api/qoder-video/studio`, `/rpc`, `/media` HTTP 206 Partial Content
 *     Range streaming + background disk caching, `/stage` 500 MiB streaming upload)
 *   - First-party typed DSH tools (`video_create`, `video_status`,
 *     `video_revise`, `video_download`, `video_list`, `video_cancel`)
 *   - Interactive `/qoder-video` slash command (`status`, `create`, `list`,
 *     `revise`, `download`, `cancel`, `models`, `skills`, `auth`)
 *
 * @module dsh-qoder-video
 */

import type { Context, Volatile } from '@deepseek-ai/cordis'
import z from '@deepseek-ai/schemastery'
import { credentialRef } from '@deepseek-ai/dsh-credentials'
import { launchEnvironmentOf } from '@deepseek-ai/dsh-launch-environment'
import type {} from '@deepseek-ai/dsh-commands'
import type {} from '@deepseek-ai/dsh-settings'
import type {} from '@deepseek-ai/dsh-tools'
import { createVideoApiHandlers, type VideoApiHandlers } from './api-routes.ts'
import { qoderVideoCommand, splitCommandArgs } from './command.ts'
import {
   API_BASE_PATH,
  ASPECT_RATIOS,
  BUILTIN_SHOTCRAFT_ID,
  CN_BASE_URL,
  COMMAND_NAME,
  DEFAULT_BASE_URL,
  DEFAULT_DIRECTOR_MODEL,
  DEFAULT_RESOLUTION,
  DEFAULT_VIDEO_GEN_MODEL,
  MEDIA_ROUTE_PATH,
  MOTION_MODES,
  PLUGIN_NAME,
  PLUGIN_PACKAGE,
  PLUGIN_VERSION,
  RESOLUTION_TIERS,
  RPC_ROUTE_PATH,
  SAMPLE_ROUTE_PATH,
  STAGE_ROUTE_PATH,
  STUDIO_ROUTE_PATH,
  VIDEO_GEN_MODEL_IDS,
  type AspectRatio,
  type MotionMode,
  type ResolutionTier,
  type VideoGenModelId,
} from './constants.ts'
import {
  VIDEO_SKILL_CONTENT,
  VIDEO_SKILL_DESCRIPTION,
  VIDEO_SKILL_NAME,
  createQoderVideoSkillRegistration,
} from './skill.ts'
import {
  VIDEO_CANCEL_TOOL,
  VIDEO_CREATE_TOOL,
  VIDEO_DOWNLOAD_TOOL,
  VIDEO_LIST_TOOL,
  VIDEO_REVISE_TOOL,
  VIDEO_STATUS_TOOL,
  createQoderVideoTools,
  type VideoToolsOptions,
} from './tools.ts'
import {
  AppError,
  createVideoCore,
  type HostResolvedAuth,
  type VideoArtifactView,
  type VideoAuthStatus,
  type VideoCoreInstance,
  type VideoCoreOptions,
  type VideoJobView,
  type VideoStageView,
} from './video-core.ts'
import { parseVpcConfig } from './vpc-endpoint.ts'

export {
  API_BASE_PATH,
  ASPECT_RATIOS,
  AppError,
  BUILTIN_SHOTCRAFT_ID,
  CN_BASE_URL,
  COMMAND_NAME,
  DEFAULT_BASE_URL,
  DEFAULT_DIRECTOR_MODEL,
  DEFAULT_RESOLUTION,
  DEFAULT_VIDEO_GEN_MODEL,
  MEDIA_ROUTE_PATH,
  MOTION_MODES,
  PLUGIN_NAME,
  PLUGIN_PACKAGE,
  PLUGIN_VERSION,
  RESOLUTION_TIERS,
  RPC_ROUTE_PATH,
  SAMPLE_ROUTE_PATH,
  STAGE_ROUTE_PATH,
  STUDIO_ROUTE_PATH,
  VIDEO_CANCEL_TOOL,
  VIDEO_CREATE_TOOL,
  VIDEO_DOWNLOAD_TOOL,
  VIDEO_GEN_MODEL_IDS,
  VIDEO_LIST_TOOL,
  VIDEO_REVISE_TOOL,
  VIDEO_SKILL_CONTENT,
  VIDEO_SKILL_DESCRIPTION,
  VIDEO_SKILL_NAME,
  VIDEO_STATUS_TOOL,
  createQoderVideoSkillRegistration,
  createQoderVideoTools,
  createVideoApiHandlers,
  createVideoCore,
  qoderVideoCommand,
  splitCommandArgs,
  type AspectRatio,
  type HostResolvedAuth,
  type MotionMode,
  type ResolutionTier,
  type VideoApiHandlers,
  type VideoArtifactView,
  type VideoAuthStatus,
  type VideoCoreInstance,
  type VideoCoreOptions,
  type VideoGenModelId,
  type VideoJobView,
  type VideoStageView,
  type VideoToolsOptions,
}

export const name = PLUGIN_NAME

export interface Config {
  /** Optional explicit Qoder Cloud Managed API base URL (overrides region auto-routing when set). */
  baseURL?: string
  /** Optional CN VPC / custom enterprise main portal endpoint (e.g. `https://demo.vpc.qoder.com.cn`); also read from `QODERCN_VPC_ENDPOINT` (or legacy `VPC_ENDPOINT`) in `~/.dsh/.env`. */
  vpcEndpoint?: string
  /** Optional explicit CN VPC Cloud Agents API gateway endpoint (e.g. `https://demo-api.vpc.qoder.com.cn`); also read from `QODERCN_VPC_API_ENDPOINT` in `~/.dsh/.env`. */
  vpcApiEndpoint?: string
  /** Optional CN VPC OpenAPI / SA Key token-exchange endpoint (e.g. `https://demo-openapi.vpc.qoder.com.cn`); also read from `QODERCN_VPC_OPENAPI_ENDPOINT` in `~/.dsh/.env`. */
  vpcOpenapiEndpoint?: string
  /** Region routing when `baseURL` is unset: `auto` (default), `global` (`api.qoder.com`), or `cn` (`api.qoder.com.cn`). */
  region?: 'auto' | 'global' | 'cn'
  /** Gateway environment profile tag: `prod` (default) or `test` (for isolated state with a custom test `baseURL`). */
  gatewayEnv?: 'prod' | 'test'
  /** Credential / environment variable holding the Qoder PAT (`pt-…`, default `QODER_PAT`). */
  tokenEnv?: string
  /** Credential / environment variable holding an Enterprise Service Account Key (`sk-…`, default `QODER_SA_KEY`). */
  saKeyEnv?: string
  /** Literal PAT or SA Key; prefer `tokenEnv` / `~/.dsh/.env` so secrets stay out of config files. */
  token?: string
  /** Preferred director ID, used only if the account has enabled it. */
  model?: string
  /** Default `VideoGen` video model (default `video_happywan_prime`). */
  videoModel?: VideoGenModelId
  /** Default output video resolution tier (default `720P`). */
  resolution?: ResolutionTier
  /** Optional pinned Qoder Cloud rendering environment ID (`env_…`); auto-provisioned when unset. */
  environmentId?: Volatile<string | undefined>
  /** Optional pinned Qoder Video Director agent ID (`agent_…`); auto-provisioned when unset. */
  agentId?: Volatile<string | undefined>
  /** Local directory for downloaded MP4 videos & project archives (default `~/Movies/Qoder Video`). */
  outputDir?: string
  /** Local state directory for per-region job history, credentials & frame workbenches (default `~/.qoder-video`). */
  homeDir?: string
  /** Force offline Demo Mode regardless of configured credentials (default `false`). */
  demoMode?: boolean
  /** Optional demo step interval in ms when `demoMode` is active (default `950`). */
  demoStepMs?: number
  /** Poll interval in ms when `video_create` / `video_revise` runs with `wait: true` (default `12000`). */
  waitPollIntervalMs?: number
  /** Optional explicit plugin root path override (used primarily in tests). */
  pluginRoot?: string
}

export const Config: z<Config> = z.object({
  baseURL: z.string().min(1),
  vpcEndpoint: z.string().min(1),
  vpcApiEndpoint: z.string().min(1),
  vpcOpenapiEndpoint: z.string().min(1),
  region: z.union(['auto', 'global', 'cn'] as const).default('auto'),
  gatewayEnv: z.union(['prod', 'test'] as const).default('prod'),
  tokenEnv: z.string().role('credential-ref').default('QODER_PAT'),
  saKeyEnv: z.string().role('credential-ref').default('QODER_SA_KEY'),
  token: z.string().role('secret'),
  model: z.string().default(DEFAULT_DIRECTOR_MODEL),
  videoModel: z.union(VIDEO_GEN_MODEL_IDS).default(DEFAULT_VIDEO_GEN_MODEL),
  resolution: z.union(RESOLUTION_TIERS).default(DEFAULT_RESOLUTION),
  environmentId: z.string().min(1).volatile(),
  agentId: z.string().min(1).volatile(),
  outputDir: z.string().min(1),
  homeDir: z.string().min(1),
  demoMode: z.boolean().default(false),
  demoStepMs: z.number().min(1),
  waitPollIntervalMs: z.number().min(20).default(12_000),
  pluginRoot: z.string().min(1),
}) as z<Config>

type ResolvedConfig = Required<
  Omit<
    Config,
    'baseURL' | 'vpcEndpoint' | 'vpcApiEndpoint' | 'vpcOpenapiEndpoint' | 'token' | 'environmentId' | 'agentId' | 'outputDir' | 'homeDir' | 'demoStepMs' | 'pluginRoot'
  >
> &
  Pick<
    Config,
    'baseURL' | 'vpcEndpoint' | 'vpcApiEndpoint' | 'vpcOpenapiEndpoint' | 'token' | 'environmentId' | 'agentId' | 'outputDir' | 'homeDir' | 'demoStepMs' | 'pluginRoot'
  >

async function resolveSecret(ctx: Context, key: string): Promise<string | undefined> {
  const trimmed = key.trim()
  if (!trimmed) return undefined
  const ref = credentialRef(trimmed)
  const credentials = (ctx as unknown as { get(name: string): { resolve(r: unknown): Promise<{ value?: string } | undefined> } | undefined }).get('credentials')
  if (credentials !== undefined) {
    const hit = (await credentials.resolve(ref))?.value
    if (hit !== undefined && hit.length > 0) return hit
  }
  try {
    const ambient = launchEnvironmentOf(ctx).get(ref)?.value
    if (ambient !== undefined && ambient.length > 0) return ambient
  } catch {
    // Fallback when launchEnvironment service is not mounted in minimal test contexts
  }
  return undefined
}

function live(value: Volatile<string | undefined> | string | undefined): string | undefined {
  if (value === undefined || typeof value === 'string') return value
  return value.get()
}

export function apply(ctx: Context, config: Config): void {
  const resolved = config as ResolvedConfig

  if (resolved.baseURL !== undefined) {
    try {
      new URL(resolved.baseURL)
    } catch {
      throw new Error(`qoder-video: baseURL is not a valid URL: ${resolved.baseURL}`)
    }
  }

  if (
    (resolved.vpcEndpoint !== undefined && resolved.vpcEndpoint.trim().length > 0) ||
    (resolved.vpcApiEndpoint !== undefined && resolved.vpcApiEndpoint.trim().length > 0) ||
    (resolved.vpcOpenapiEndpoint !== undefined && resolved.vpcOpenapiEndpoint.trim().length > 0)
  ) {
    try {
      parseVpcConfig({
        vpcEndpoint: resolved.vpcEndpoint?.trim() ?? '',
        vpcApiEndpoint: resolved.vpcApiEndpoint?.trim() ?? '',
        vpcOpenapiEndpoint: resolved.vpcOpenapiEndpoint?.trim() ?? '',
        source: 'config',
        strict: true,
      })
    } catch {
      const bad = resolved.vpcEndpoint ?? resolved.vpcApiEndpoint ?? resolved.vpcOpenapiEndpoint
      throw new Error(`qoder-video: vpcEndpoint is not a valid non-public HTTP(S) VPC endpoint: ${bad}`)
    }
  }

  const readAmbientEnv = (key: string): string | undefined => {
    try {
      const val = launchEnvironmentOf(ctx).get(credentialRef(key))?.value
      if (val !== undefined && val.trim().length > 0) return val.trim()
    } catch {
      // ignore when launchEnvironment service is unmounted in unit tests
    }
    return undefined
  }

  const resolveAmbientVpcFields = async () => {
    const qodercnMain = resolved.vpcEndpoint?.trim() || (await resolveSecret(ctx, 'QODERCN_VPC_ENDPOINT'))?.trim() || readAmbientEnv('QODERCN_VPC_ENDPOINT')
    const qodercnApi = resolved.vpcApiEndpoint?.trim() || (await resolveSecret(ctx, 'QODERCN_VPC_API_ENDPOINT'))?.trim() || readAmbientEnv('QODERCN_VPC_API_ENDPOINT')
    const qodercnOpenapi = resolved.vpcOpenapiEndpoint?.trim() || (await resolveSecret(ctx, 'QODERCN_VPC_OPENAPI_ENDPOINT'))?.trim() || readAmbientEnv('QODERCN_VPC_OPENAPI_ENDPOINT')
    if (qodercnMain || qodercnApi || qodercnOpenapi) {
      return {
        vpc_endpoint: qodercnMain,
        vpc_api_endpoint: qodercnApi,
        vpc_openapi_endpoint: qodercnOpenapi,
      }
    }
    const legacyVpc = (await resolveSecret(ctx, 'VPC_ENDPOINT'))?.trim() || readAmbientEnv('VPC_ENDPOINT')
    return {
      vpc_endpoint: legacyVpc,
      vpc_api_endpoint: undefined,
      vpc_openapi_endpoint: undefined,
    }
  }

  const resolveHostAuth = async (): Promise<HostResolvedAuth | null> => {
    const vpcFields = await resolveAmbientVpcFields()
    const ambientBase = resolved.baseURL || (await resolveSecret(ctx, 'QCA_BASE_URL'))?.trim() || (await resolveSecret(ctx, 'QODER_API_URL'))?.trim() || readAmbientEnv('QCA_BASE_URL') || readAmbientEnv('QODER_API_URL')
    if (resolved.token && resolved.token.trim().length > 0) {
      const tok = resolved.token.trim()
      return {
        token: tok,
        kind: tok.startsWith('sk-') ? 'sa_key' : 'pat',
        base_url: ambientBase,
        ...vpcFields,
        source: 'dsh-config',
        priority: 'config',
      }
    }
    const saKey = await resolveSecret(ctx, resolved.saKeyEnv)
    if (saKey && saKey.trim().length > 0) {
      return {
        token: saKey.trim(),
        kind: 'sa_key',
        base_url: ambientBase,
        ...vpcFields,
        source: `dsh (${resolved.saKeyEnv})`,
        priority: 'env',
      }
    }
    const pat = await resolveSecret(ctx, resolved.tokenEnv)
    if (pat && pat.trim().length > 0) {
      return {
        token: pat.trim(),
        kind: pat.trim().startsWith('sk-') ? 'sa_key' : 'pat',
        base_url: ambientBase,
        ...vpcFields,
        source: `dsh (${resolved.tokenEnv})`,
        priority: 'env',
      }
    }
    return null
  }

  const core = createVideoCore({
    pluginVersion: PLUGIN_VERSION,
    sourceName: 'dsh-qoder-video',
    pluginRoot: resolved.pluginRoot,
    resolveHostAuth,
    configuredBaseURL: () => resolved.baseURL,
    configuredVpcEndpoint: () => {
      const main = resolved.vpcEndpoint?.trim() || readAmbientEnv('QODERCN_VPC_ENDPOINT')
      if (main) return main
      const hasCnSibling = Boolean(
        resolved.vpcApiEndpoint?.trim() ||
        resolved.vpcOpenapiEndpoint?.trim() ||
        readAmbientEnv('QODERCN_VPC_API_ENDPOINT') ||
        readAmbientEnv('QODERCN_VPC_OPENAPI_ENDPOINT'),
      )
      return hasCnSibling ? undefined : readAmbientEnv('VPC_ENDPOINT')
    },
    configuredVpcApiEndpoint: () => resolved.vpcApiEndpoint?.trim() || readAmbientEnv('QODERCN_VPC_API_ENDPOINT'),
    configuredVpcOpenapiEndpoint: () => resolved.vpcOpenapiEndpoint?.trim() || readAmbientEnv('QODERCN_VPC_OPENAPI_ENDPOINT'),
    configuredRegion: () => resolved.region,
    configuredEnv: () => resolved.gatewayEnv,
    defaultModel: () => resolved.model,
    defaultVideoModel: () => resolved.videoModel,
    defaultResolution: () => resolved.resolution,
    forcedEnvironmentId: () => live(resolved.environmentId),
    forcedAgentId: () => live(resolved.agentId),
    homeDir: resolved.homeDir,
    outputDir: resolved.outputDir,
    demoMode: () => resolved.demoMode,
    demoStepMs: resolved.demoStepMs,
    mediaPath: MEDIA_ROUTE_PATH,
    stagePath: STAGE_ROUTE_PATH,
    samplePath: SAMPLE_ROUTE_PATH,
  })

  const api = createVideoApiHandlers(core)

  // 1. Mount Host HTTP Studio UI, RPC, Streaming Stage, and HTTP 206 Range Media routes
  ctx.inject(['connection'], (scope) => {
    const conn = (scope as unknown as {
      connection: {
        fetch: {
          register(route: {
            path: string
            methods: readonly ('GET' | 'HEAD' | 'POST')[]
            requestBody: 'buffered' | 'streaming'
            fetch: (req: Request) => Promise<Response>
          }): () => Promise<void>
        }
      }
    }).connection

    conn.fetch.register({
      path: api.paths.studio,
      methods: ['GET'],
      requestBody: 'buffered',
      fetch: api.handleStudio,
    })
    conn.fetch.register({
      path: api.paths.rpc,
      methods: ['POST'],
      requestBody: 'buffered',
      fetch: api.handleRpc,
    })
    conn.fetch.register({
      path: api.paths.media,
      methods: ['GET', 'HEAD'],
      requestBody: 'buffered',
      fetch: api.handleMedia,
    })
    conn.fetch.register({
      path: api.paths.stage,
      methods: ['POST'],
      requestBody: 'streaming',
      fetch: api.handleStage,
    })
    conn.fetch.register({
      path: api.paths.sample,
      methods: ['GET', 'HEAD'],
      requestBody: 'buffered',
      fetch: api.handleSample,
    })
  })

  // 2. Register first-party typed DSH video tools (`video_create`, `video_status`, `video_revise`, `video_download`, `video_list`, `video_cancel`)
  ctx.inject(['tools'], (scope) => {
    for (const tool of createQoderVideoTools(core, {
      ctx: scope,
      waitPollIntervalMs: resolved.waitPollIntervalMs,
    })) {
      scope.tools.register(tool)
    }
  })

  // 3. Register bundled `video` Skill onto `ctx.skills` so main conversations can auto-load or trigger `/video`
  ctx.inject(['skills'], (scope) => {
    const skillsSvc = (scope as unknown as {
      skills: { register(def: ReturnType<typeof createQoderVideoSkillRegistration>): () => void }
    }).skills
    scope.effect(() => skillsSvc.register(createQoderVideoSkillRegistration()))
  })

  // 4. Register interactive `/qoder-video` slash command
  ctx.inject(['commands'], (scope) => {
    scope.commands.register(qoderVideoCommand(core))
  })
}
