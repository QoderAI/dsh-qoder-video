// @ts-nocheck
/**
 * Qoder Video Core Orchestration Engine for DeepSeek Harness (`dsh-qoder-video`).
 *
 * Synced with `qoder-video-plugin` v0.6.9 into an isolated, zero-dependency,
 * multi-instance factory tailored for DeepSeek Harness:
 *   - First-class DSH credential resolution (`ctx.credentials`, `~/.dsh/.env`,
 *     plugin config, plus live Studio UI `~/.qoder-video/credentials.json`)
 *   - CN VPC / custom enterprise endpoint routing (`QODERCN_VPC_ENDPOINT`,
 *     `QODERCN_VPC_API_ENDPOINT`, `QODERCN_VPC_OPENAPI_ENDPOINT`) with fail-closed
 *     `<tenant>-api` / `<tenant>-openapi` gateway derivation and SHA-256 domain-slug state isolation
 *   - Same-origin DSH `ctx.connection.fetch` HTTP 206 Partial Content Range
 *     media streaming with automatic 401/403 presigned-URL refresh, scope-bound
 *     HMAC verification, ETag `If-Range` resumable downloads, and non-clobbering saves
 *   - Streaming binary asset staging up to 500 MiB without base64 overhead
 *   - Cloud `qoder-video-hyperframes` Environment & `Qoder Video Director`
 *     Agent (`qoder-video-agent:v11`: 4-shot parallel VideoGen batch window,
 *     15s default duration, product packaging first-frame alignment, HappyWan-Prime & Wan 3.0)
 *   - Turn-reconciled session recovery (`resume_only: true`), live `Steer` / `⚡ Interrupt`,
 *     built-in `video-shotcraft` Skill sync & 4-Track Frame-by-Frame Workbench
 */

export interface HostResolvedAuth {
  readonly token: string
  readonly kind: 'pat' | 'sa_key'
  readonly base_url?: string | undefined
  readonly vpc_endpoint?: string | undefined
  readonly vpc_api_endpoint?: string | undefined
  readonly vpc_openapi_endpoint?: string | undefined
  readonly source?: string | undefined
  readonly priority?: 'config' | 'env' | undefined
}

export interface VideoCoreOptions {
  readonly pluginVersion?: string | undefined
  readonly sourceName?: string | undefined
  readonly pluginRoot?: string | undefined
  readonly resolveHostAuth?: (() => Promise<HostResolvedAuth | null>) | undefined
  readonly configuredBaseURL?: (() => string | undefined) | undefined
  readonly configuredVpcEndpoint?: (() => string | undefined) | undefined
  readonly configuredVpcApiEndpoint?: (() => string | undefined) | undefined
  readonly configuredVpcOpenapiEndpoint?: (() => string | undefined) | undefined
  readonly configuredRegion?: (() => 'global' | 'cn' | 'auto' | undefined) | undefined
  readonly configuredEnv?: (() => 'prod' | 'test' | undefined) | undefined
  readonly defaultModel?: (() => string | undefined) | undefined
  readonly defaultVideoModel?: (() => string | undefined) | undefined
  readonly defaultResolution?: (() => string | undefined) | undefined
  readonly forcedEnvironmentId?: (() => string | undefined) | undefined
  readonly forcedAgentId?: (() => string | undefined) | undefined
  readonly homeDir?: string | undefined
  readonly outputDir?: string | undefined
  readonly stageDir?: string | undefined
  readonly demoMode?: (() => boolean | undefined) | undefined
  readonly demoStepMs?: number | undefined
  readonly mediaPath?: string | undefined
  readonly stagePath?: string | undefined
  readonly samplePath?: string | undefined
  readonly noOsOpen?: boolean | undefined
}

export interface VideoArtifactView {
  readonly file_id: string
  readonly filename: string
  readonly size?: number | null | undefined
  readonly kind: 'video' | 'image' | 'archive' | 'other'
  readonly media_url?: string | null | undefined
  readonly local_path?: string | null | undefined
  readonly download_status?: string | undefined
  readonly download_percent?: number | undefined
  readonly download_error?: string | null | undefined
}

export interface VideoStageView {
  readonly step: number
  readonly total: number
  readonly id: string
  readonly label: string
}

export interface VideoJobView {
  readonly session_id: string
  readonly title: string
  readonly prompt?: string | undefined
  readonly status: 'running' | 'done' | 'failed' | 'cancelled' | 'archived' | string
  readonly unread?: boolean | undefined
  readonly failure_reason?: string | null | undefined
  readonly active_activity?: Record<string, unknown> | null | undefined
  readonly demo?: boolean | undefined
  readonly created_at?: string | null | undefined
  readonly updated_at?: string | null | undefined
  readonly cancel_requested_at?: string | null | undefined
  readonly last_submit_at?: string | null | undefined
  readonly cancel_pending?: boolean | undefined
  readonly terminated?: boolean | undefined
  readonly revisions?: number | undefined
  readonly credits_used?: number | null | undefined
  readonly active_seconds?: number | null | undefined
  readonly spec?: Record<string, unknown> | undefined
  readonly stage?: VideoStageView | undefined
  readonly progress?: readonly string[] | undefined
  readonly last_message?: string | undefined
  readonly artifacts?: readonly VideoArtifactView[] | undefined
  readonly downloads?: readonly { file_id?: string; filename: string; path: string; size?: number; saved_at?: number }[] | undefined
  readonly output_dir?: string | undefined
  readonly transcript?: readonly Record<string, unknown>[] | undefined
  readonly archived?: boolean | undefined
}

export interface VideoAuthStatus {
  readonly same_connection?: boolean
  readonly configured: boolean
  readonly demo: boolean
  readonly region: 'global' | 'cn' | 'vpc'
  readonly vpc_region?: 'cn' | undefined
  readonly is_vpc?: boolean | undefined
  readonly vpc_domain?: string | undefined
  readonly vpc_endpoint?: string | undefined
  readonly vpc_api_endpoint?: string | undefined
  readonly vpc_openapi_endpoint?: string | undefined
  readonly region_domain: string
  readonly region_label: string
  readonly env: 'prod' | 'test'
  readonly is_test_env: boolean
  readonly profile_key: string
  readonly base_url: string
  readonly default_base_url: string
  readonly source?: string | undefined
  readonly kind?: 'pat' | 'sa_key' | undefined
  readonly masked?: string | null | undefined
  readonly verified?: boolean | undefined
  readonly error?: string | undefined
}

type Recovery = 'director' | 'video' | 'account' | 'credit' | 'billing' | 'confirm-credit' | 'restart' | 'retry-resume' | 'retry-resume-changed'
interface VideoToolFailure {
  code: string
  message: string
  recovery?: Recovery
  restartFrom?: string
  modelId?: string
  partial?: boolean
}

export interface VideoRpcEnvelope<T = unknown> {
  readonly isError?: boolean | undefined
  readonly content: readonly { readonly type: 'text'; readonly text: string }[]
  readonly structuredContent:
    | { readonly ok: true; readonly value: T }
    | { readonly ok: false; readonly error: Readonly<VideoToolFailure> }
}

export interface VideoInvokeResult<T = any> {
  readonly value: T
  readonly text: string
}

export interface VideoCoreInstance {
  callTool(name: string, args?: Record<string, unknown>): Promise<VideoRpcEnvelope>
  invokeTool<T = any>(name: string, args?: Record<string, unknown>, prepareAssets?: () => Promise<string[]>): Promise<VideoInvokeResult<T>>
  tools(locale?: string): readonly Record<string, unknown>[]
  readStudioHtml(): string
  serveMediaFetch(req: Request): Promise<Response>
  serveStageFetch(req: Request): Promise<Response>
  serveSampleFetch(req: Request): Promise<Response>
  authStatus(verify?: boolean, locale?: string): Promise<VideoAuthStatus>
  saveCredential(params: { token: string; base_url?: string | undefined; kind?: 'pat' | 'sa_key' | undefined }): Promise<VideoAuthStatus>
  clearCredential(): Promise<VideoAuthStatus>
  refreshHostAuthCache(): Promise<HostResolvedAuth | null>
  normalizeVideoGenModel(raw?: string): string
  normalizeResolution(raw?: string): string
  normalizeModelId(raw?: string): string
}

import {
  readFileSync, writeFileSync, mkdirSync, chmodSync, existsSync, lstatSync, statSync, readdirSync,
  createWriteStream, renameSync, rmSync, openAsBlob
} from "node:fs";
import { AsyncLocalStorage } from "node:async_hooks";
import { channel } from "node:diagnostics_channel";
import { execFile, spawn } from "node:child_process";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { deflateRawSync, inflateRawSync } from "node:zlib";
import { homedir, tmpdir } from "node:os";
import { join, basename, dirname, extname, resolve, sep, isAbsolute } from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildLocalRangeResponse,
  buildNonCollidingPath,
  createDownloadQueue,
  downloadStatus,
  isIgnorableStreamAbortError,
  isStalledDownload,
  loadOrCreateMediaSecret,
  probeLocalFile,
  proxyMediaFetch,
  saveMedia
} from "./media-transfer.ts";
import {
  detectVpcConfig,
  isPublicSaasHost,
  parseEndpointUrl,
  profileStorageSlug,
  vpcMatchesUrl,
  vpcMetaFromUrl
} from "./vpc-endpoint.ts";

const MODULE_DIR = dirname(fileURLToPath(import.meta.url));
const jobChanges = new Set<string>();
const catalogFailures = channel("qoder-video.catalog.failure");

export class AppError extends Error {
  readonly code: string;
  recovery?: Recovery;
  restartFrom?: string;
  httpStatus?: number;
  modelId?: string;
  partial?: boolean;
  constructor(code: string, message: string, recovery?: Recovery, cause?: unknown) {
    super(message, cause ? { cause } : undefined);
    this.code = code;
    if (recovery) this.recovery = recovery;
  }
}

export function createVideoCore(options: VideoCoreOptions = {}): VideoCoreInstance {
  const PLUGIN_VERSION = options.pluginVersion || "0.2.0";
  const RESOURCE_URI = "ui://qoder-video/app.html";
  const DEFAULT_BASE_URL = "https://api.qoder.com/api/v1/cloud";
  const CN_BASE_URL = "https://api.qoder.com.cn/api/v1/cloud";
  const pinnedAgentId = () => (options.forcedAgentId?.() || process.env.QODER_VIDEO_AGENT_ID || "").trim();
  const getDefaultVideoGenModel = () => (options.defaultVideoModel?.() || process.env.QODER_VIDEO_GEN_MODEL || "video_happywan_prime").trim() || "video_happywan_prime";
  const getDefaultResolution = () => (options.defaultResolution?.() || process.env.QODER_VIDEO_RESOLUTION || "720P").trim().toUpperCase() || "720P";
  const DEFAULT_VIDEO_GEN_MODEL = getDefaultVideoGenModel();
  const DEFAULT_RESOLUTION = getDefaultResolution();
  const DEFAULT_DURATION_SECONDS = 15;
  const OWNER_KEY = "qoder_video_owner";
  const SOURCE_METADATA = Object.freeze({
    source: options.sourceName || "dsh-qoder-video",
    source_version: PLUGIN_VERSION
  });
  const AGENT_KEY = "qoder-video-agent:v11";
  const ENV_KEY = "qoder-video-env:v3";
  const MAX_PARALLEL_VIDEOGEN_WINDOW = 4;
  const BUILTIN_SHOTCRAFT_ID = "builtin:video-shotcraft";
  const MAX_SKILL_BYTES = 50 * 1024 * 1024;
  const MAX_SESSION_SKILLS = 20;

  const HOME_DIR = resolve(options.homeDir || process.env.QODER_VIDEO_HOME || join(homedir(), ".qoder-video"));
  const WORKBENCH_DIR = join(HOME_DIR, "workbenches");
  const SAMPLE_CACHE_DIR = join(HOME_DIR, "sample-cache");
  const DEFAULT_GLOBAL_SAMPLE_BASE_URL = "https://qoder-cloud-agents-release.oss-ap-southeast-1.aliyuncs.com/qoder-video";
  const DEFAULT_CN_SAMPLE_BASE_URL = "https://cloud-sandbox-resource-bj.oss-accelerate.aliyuncs.com/qoder-video";
  const DEFAULT_CN_SAMPLE_REGIONAL_BASE_URL = "https://cloud-sandbox-resource-bj.oss-cn-beijing.aliyuncs.com/qoder-video";
  const CRED_FILE = join(HOME_DIR, "credentials.json");
  const LEGACY_STATE_FILE = join(HOME_DIR, "state.json");
  const QCA_CONSOLE_CRED = join(homedir(), ".qca-console", "credentials.json");
  const CLI_CONFIG = join(homedir(), ".config", "cloud-agents", "config.json");
  const DEFAULT_OUT_DIR = resolve(options.outputDir || process.env.QODER_VIDEO_DIR || join(homedir(), "Movies", "Qoder Video"));
  const STAGE_DIR = resolve(options.stageDir || process.env.QODER_VIDEO_STAGE_DIR || join(tmpdir(), "dsh-qoder-video-staged"));
  const MAX_ASSET_BYTES = 500 * 1024 * 1024;
  const MEDIA_PATH = options.mediaPath || "/api/qoder-video/media";
  const STAGE_PATH = options.stagePath || "/api/qoder-video/stage";
  const SAMPLE_PATH = options.samplePath || "/api/qoder-video/samples";
  const isDemoModeForced = () => Boolean(options.demoMode?.() || process.env.QCA_DEMO === "1");
  const queueDownload = createDownloadQueue(2);
  const SDK_TOKEN_CACHE = null;
  let HOST_AUTH_CACHE = null;
  const submission = new AsyncLocalStorage();
  let activeSubmissions = 0;

  // Node holds enabled stores globally. Detach when the last request settles,
  // including when a plugin is unloaded while other calls are still running.
  async function withSubmission(start, task) {
    activeSubmissions++;
    try { return await submission.run(start, task); }
    finally { if (--activeSubmissions === 0) submission.disable(); }
  }

  // Promise.all rejects while siblings can still use the bound credentials.
  async function awaitBoundRequests(requests) {
    try {
      return await Promise.all(requests);
    } catch (err) {
      await Promise.allSettled(requests);
      throw err;
    }
  }
  let hostResolved = false;
  let connectionVersion = 0;

  async function refreshHostAuthCache() {
    if (typeof options.resolveHostAuth === "function") {
      try {
        HOST_AUTH_CACHE = await options.resolveHostAuth();
        hostResolved = true;
      } catch {
        HOST_AUTH_CACHE = null;
      }
    }
    return HOST_AUTH_CACHE;
  }

/* ------------------------------------------------------------------ */
/* 本地状态                                                            */
/* ------------------------------------------------------------------ */

function readJson(path) {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ */
/* 宿主语言自动识别（跟随 Qoder Display Language: zh / en / zh-HK / ko-KR） */
/* ------------------------------------------------------------------ */

let LOCALE_CACHE = { value: "zh", exp: 0 };
let LAST_HOST_CONTEXT = { locale: "", at: 0 };

function normalizeLocaleTag(raw) {
  const s = String(raw || "").trim().replace(/_/gu, "-").toLowerCase();
  if (!s) return "";
  if (/^zh-(?:hant(?:-|$)|hk|mo|tw)/u.test(s)) return "zh-HK";
  if (s === "ko" || s.startsWith("ko-")) return "ko-KR";
  if (s.startsWith("zh")) return "zh";
  if (s.startsWith("en")) return "en";
  if (/^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/u.test(s)) return "en";
  return "";
}

function extractLocaleFromSettingsObject(cfg) {
  if (!cfg || typeof cfg !== "object") return "";
  return normalizeLocaleTag(
    cfg.configGeneralDisplayLanguage ||
    cfg?.app?.configGeneralDisplayLanguage ||
    cfg?.config?.general?.displayLanguage ||
    cfg["workbench.language"] ||
    cfg.displayLanguage ||
    cfg.locale ||
    cfg.language
  );
}

function readLocaleCandidateFromJsonFile(filePath) {
  if (!filePath || !existsSync(filePath)) return null;
  try {
    const st = statSync(filePath);
    if (!st.isFile() || st.size > 2 * 1024 * 1024) return null;
    const loc = extractLocaleFromSettingsObject(readJson(filePath));
    return loc ? { locale: loc, mtimeMs: st.mtimeMs } : null;
  } catch {
    return null;
  }
}

function readLocaleCandidateFromLevelDb(levelDbDir) {
  if (!levelDbDir || !existsSync(levelDbDir)) return null;
  try {
    const entries = readdirSync(levelDbDir)
      .filter((fn) => fn.endsWith(".log") || fn.endsWith(".ldb"))
      .map((fn) => {
        const full = join(levelDbDir, fn);
        try {
          const st = statSync(full);
          return st.isFile() && st.size > 0 && st.size <= 8 * 1024 * 1024
            ? { full, isLog: fn.endsWith(".log"), mtimeMs: st.mtimeMs }
            : null;
        } catch {
          return null;
        }
      })
      .filter(Boolean)
      // Chromium Local Storage 活跃写入在 .log 中（未压缩明文），优先按最新修改时间倒序扫描
      .sort((a, b) => (Number(b.isLog) - Number(a.isLog)) || (b.mtimeMs - a.mtimeMs));

    const re = /loop\.language[\x00-\x20]{0,16}(zh-HK|ko-KR|zh-CN|en-US|zh|en|ko)/gu;
    for (const item of entries) {
      const text = readFileSync(item.full).toString("latin1");
      let lastHit = "";
      let m;
      re.lastIndex = 0;
      while ((m = re.exec(text)) !== null) {
        lastHit = m[1];
      }
      const loc = normalizeLocaleTag(lastHit);
      if (loc) return { locale: loc, mtimeMs: item.mtimeMs };
    }
  } catch {
    // ignore locked or inaccessible leveldb files
  }
  return null;
}

function readLocaleCandidatesUnderHome(baseDir) {
  if (!baseDir) return [];
  return [
    readLocaleCandidateFromJsonFile(join(baseDir, "settings.json")),
    readLocaleCandidateFromJsonFile(join(baseDir, "User", "settings.json")),
    readLocaleCandidateFromJsonFile(join(baseDir, "User", "app.json")),
    readLocaleCandidateFromLevelDb(join(baseDir, "Local Storage", "leveldb"))
  ].filter(Boolean);
}

function osAppSupportRoots() {
  const home = homedir();
  if (process.platform === "darwin") {
    return [join(home, "Library", "Application Support")];
  }
  if (process.platform === "win32") {
    return [process.env.APPDATA || join(home, "AppData", "Roaming"), process.env.LOCALAPPDATA || ""].filter(Boolean);
  }
  return [process.env.XDG_CONFIG_HOME || join(home, ".config")];
}

function detectHostLocale(overrideLocale = "") {
  const explicit = normalizeLocaleTag(overrideLocale);
  if (explicit) {
    LAST_HOST_CONTEXT = { locale: explicit, at: Date.now() };
    LOCALE_CACHE = { value: explicit, exp: Date.now() + 1500 };
    return explicit;
  }

  const envOverride = normalizeLocaleTag(
    process.env.QODER_VIDEO_LOCALE ||
    process.env.QODER_DISPLAY_LANGUAGE ||
    process.env.QODER_LOCALE ||
    process.env.QODER_LANGUAGE
  );
  if (envOverride) return envOverride;

  if (process.env.VSCODE_NLS_CONFIG) {
    try {
      const nls = JSON.parse(process.env.VSCODE_NLS_CONFIG);
      const nlsLoc = normalizeLocaleTag(nls?.userLocale || nls?.locale);
      if (nlsLoc) return nlsLoc;
    } catch { /* ignore */ }
  }

  const now = Date.now();
  if (LOCALE_CACHE.exp > now) return LOCALE_CACHE.value;

  const candidates = [];
  const explicitHome = String(process.env.QODER_HOME || "").trim();
  if (explicitHome) {
    candidates.push(...readLocaleCandidatesUnderHome(resolve(explicitHome)));
  } else {
    const wantCn = detectHostRegion() === "cn";
    const home = homedir();
    const dotDirs = wantCn
      ? [join(home, ".qoder-cn"), join(home, ".qoder")]
      : [join(home, ".qoder"), join(home, ".qoder-cn")];
    for (const d of dotDirs) {
      candidates.push(...readLocaleCandidatesUnderHome(d).map((c) => ({ ...c, matchEdition: d.endsWith("-cn") === wantCn })));
    }
    for (const appRoot of osAppSupportRoots()) {
      const appDirs = wantCn
        ? [
            { dir: join(appRoot, "com.qodercn.app.stable"), cn: true },
            { dir: join(appRoot, "Qoder CN"), cn: true },
            { dir: join(appRoot, "com.qoder.app.stable"), cn: false },
            { dir: join(appRoot, "Qoder"), cn: false },
            { dir: join(appRoot, "Qoder IDE"), cn: false }
          ]
        : [
            { dir: join(appRoot, "com.qoder.app.stable"), cn: false },
            { dir: join(appRoot, "Qoder"), cn: false },
            { dir: join(appRoot, "Qoder IDE"), cn: false },
            { dir: join(appRoot, "com.qodercn.app.stable"), cn: true },
            { dir: join(appRoot, "Qoder CN"), cn: true }
          ];
      for (const entry of appDirs) {
        for (const c of readLocaleCandidatesUnderHome(entry.dir)) {
          candidates.push({ ...c, matchEdition: entry.cn === wantCn });
        }
      }
    }
  }

  if (LAST_HOST_CONTEXT.locale) {
    candidates.push({ locale: LAST_HOST_CONTEXT.locale, mtimeMs: LAST_HOST_CONTEXT.at, matchEdition: true });
  }

  candidates.sort((a, b) => {
    if (Boolean(b.matchEdition) !== Boolean(a.matchEdition)) return Number(Boolean(b.matchEdition)) - Number(Boolean(a.matchEdition));
    return (b.mtimeMs || 0) - (a.mtimeMs || 0);
  });

  const finalLocale = candidates[0]?.locale || "zh";
  LOCALE_CACHE = { value: finalLocale, exp: now + 1500 };
  return finalLocale;
}

function isEn(locale = detectHostLocale()) {
  return locale === "en";
}

function T(dict, locale = detectHostLocale()) {
  if (!dict || typeof dict !== "object") return String(dict ?? "");
  if (locale === "zh-HK" && dict["zh-HK"]) return dict["zh-HK"];
  if (locale === "ko-KR" && dict["ko-KR"]) return dict["ko-KR"];
  if (locale === "en" && dict.en) return dict.en;
  return dict.zh ?? dict.en ?? "";
}

function L(zhText, enText, locale = detectHostLocale()) {
  return locale === "en" || locale === "ko-KR" ? enText : zhText;
}

function writePrivateJson(targetPath, value) {
  mkdirSync(dirname(targetPath), { recursive: true });
  const tmpPath = `${targetPath}.tmp.${process.pid}.${Date.now()}.${randomBytes(3).toString("hex")}`;
  writeFileSync(tmpPath, JSON.stringify(value, null, 2), { mode: 0o600 });
  try { chmodSync(tmpPath, 0o600); } catch { /* windows */ }
  renameSync(tmpPath, targetPath);
}

function profileKeyFromBaseUrl(baseUrl, info = effectiveHostInfo()) {
  const u = String(baseUrl || "").trim();
  if (!u) return activeEnvProfileKey(info);
  const activeVpc = activeVpcConfig();
  if (activeVpc && vpcMatchesUrl(activeVpc, u)) return activeVpc.profileKey;
  const vpcMeta = vpcMetaFromUrl(u);
  if (vpcMeta) return vpcMeta.profileKey;
  const reg = isCnUrl(u) ? "cn" : "global";
  const env = /\btest[-.]/iu.test(u) ? "test" : "prod";
  return `${reg}:${env}`;
}

function activeStorageProfileKey(explicitProfileKey = "") {
  if (explicitProfileKey) return explicitProfileKey;
  const pinned = currentPinnedGateway();
  if (pinned) return profileKeyFromBaseUrl(pinned);
  const auth = resolveAuth();
  if (auth?.base_url) return profileKeyFromBaseUrl(auth.base_url);
  return activeEnvProfileKey();
}

function stateFileForProfile(profileKey = "") {
  const pk = activeStorageProfileKey(profileKey);
  const slug = profileStorageSlug(pk || "global:prod");
  return join(HOME_DIR, `state-${slug}.json`);
}

const DEMO_SCOPE = Object.freeze({
  profile_key: "demo",
  base_url: "demo",
  account_scope: "demo",
  workspace_biz: ""
});

function isEphemeralSdkTokenScope(accountScope) {
  return typeof accountScope === "string" && (accountScope.startsWith("sdk_tok:") || accountScope.startsWith("tok:"));
}

function hasConcreteAccountScope(accountScope) {
  return Boolean(accountScope && accountScope !== "sdk:default");
}

// A cloud session can be shared while the local brief was never sent.
function hasPrivateDraft(job) {
  // Older builds dropped the pending flag on a terminal status even though
  // no send was recorded. A cloud read alone cannot authorize the local text.
  return Boolean(job?.pending_create || job?.private_draft ||
    (job?.account_scope && job.prompt && !job.last_submit_event_id && !job.last_submit_at &&
      (job.status === "failed" || job.terminated)));
}

function canRebindJobAfterCloudVerify(rawJob, auth, scope) {
  if (!rawJob || !rawJob.session_id || !scope) return false;
  if (strictJobMatchesScope(rawJob, scope)) return true;
  // Remote access to a session does not grant access to a local unsent brief.
  if (hasPrivateDraft(rawJob)) return false;
  if ((rawJob.workspace_biz || "") !== (scope.workspace_biz || "")) return false;
  if (rawJob.profile_key && rawJob.profile_key !== scope.profile_key) return false;
  if (rawJob.base_url && trimBase(rawJob.base_url) !== scope.base_url) return false;
  if (!hasConcreteAccountScope(rawJob.account_scope)) return true;
  if (isEphemeralSdkTokenScope(rawJob.account_scope)) return true;
  return false;
}

function currentWorkspace() {
  return (process.env.QCA_INNER_BIZ || "").trim();
}

function authScopeMeta(auth) {
  const start = submission.getStore();
  if (start && start.auth === auth) return start.scope;
  const baseUrl = trimBase(auth?.base_url || currentPinnedGateway() || defaultBaseUrl());
  const profileKey = profileKeyFromBaseUrl(baseUrl);
  let accountScope = "";
  if (auth?.kind === "sdk") {
    const uid = String(auth?.user_id || SDK_TOKEN_CACHE?.userId || "").trim();
    if (uid) {
      accountScope = `sdk:${uid}`;
    } else if (auth?.token || SDK_TOKEN_CACHE?.token) {
      const tok = String(auth?.token || SDK_TOKEN_CACHE?.token);
      accountScope = `sdk_tok:${createHash("sha256").update(tok).digest("hex").slice(0, 12)}`;
    }
  } else if (auth?.token) {
    accountScope = `tok:${createHash("sha256").update(String(auth.token)).digest("hex").slice(0, 12)}`;
  }
  return {
    profile_key: profileKey,
    base_url: baseUrl,
    account_scope: accountScope,
    workspace_biz: currentWorkspace()
  };
}

function strictJobMatchesScope(job, scope) {
  if (!job || !job.session_id || !scope) return false;
  if (!hasConcreteAccountScope(job.account_scope) || !hasConcreteAccountScope(scope.account_scope)) {
    return false;
  }
  if (job.account_scope !== scope.account_scope) return false;
  if ((job.workspace_biz || "") !== (scope.workspace_biz || "")) return false;
  if (job.profile_key && job.profile_key !== scope.profile_key) return false;
  if (job.base_url && trimBase(job.base_url) !== scope.base_url) return false;
  return true;
}

function findScopedJob(id, scope) {
  if (!id || !scope) return null;
  const job = findJob(id, scope.profile_key);
  if (strictJobMatchesScope(job, scope)) return job;
  if (hasPrivateDraft(job)) throw new AppError("video/credential-rejected", "请切回原账号和工作区后重试", "account");
  return null;
}

function loadState(profileKey = "") {
  const pk = activeStorageProfileKey(profileKey);
  const s = readJson(stateFileForProfile(pk)) || {};
  if (s.profile_key && s.profile_key !== pk) {
    return { agents: {}, environments: {}, skills: {}, uploaded_files: {}, legacy_checked: {}, jobs: [] };
  }
  return {
    profile_key: pk,
    agents: s.agents || {},
    environments: s.environments || {},
    skills: s.skills || {},
    uploaded_files: (s.uploaded_files && typeof s.uploaded_files === "object") ? s.uploaded_files : {},
    legacy_checked: (s.legacy_checked && typeof s.legacy_checked === "object") ? s.legacy_checked : {},
    jobs: Array.isArray(s.jobs) ? s.jobs : []
  };
}

function sanitizeTranscriptItemForDisk(item, maxLen = 1600) {
  if (!item || typeof item !== "object") return item;
  const copy = { ...item };
  if (typeof copy.text === "string" && copy.text.length > 2400) copy.text = copy.text.slice(0, 2400);
  if (typeof copy.screenInput === "string" && copy.screenInput.length > maxLen) copy.screenInput = copy.screenInput.slice(0, maxLen);
  if (typeof copy.output === "string" && copy.output.length > maxLen) copy.output = copy.output.slice(0, maxLen);
  if (typeof copy.detail === "string" && copy.detail.length > 400) copy.detail = copy.detail.slice(0, 400);
  return copy;
}

function sanitizeJobForDisk(job) {
  if (!job || typeof job !== "object") return job;
  const out = { ...job };
  if (!hasPrivateDraft(out) && typeof out.prompt === "string" && out.prompt.length > 8000) out.prompt = out.prompt.slice(0, 8000);
  if (typeof out.last_message === "string" && out.last_message.length > 2400) out.last_message = out.last_message.slice(0, 2400);
  if (Array.isArray(out.progress)) out.progress = out.progress.slice(-15).map((p) => String(p || "").slice(0, 240));
  if (Array.isArray(out.transcript)) {
    const total = out.transcript.length;
    out.transcript = out.transcript.map((it, idx) => sanitizeTranscriptItemForDisk(it, idx < total - 30 ? 240 : 1600));
    out.transcript_full = true;
  }
  return out;
}

function saveState(state, profileKey = "") {
  const pk = activeStorageProfileKey(profileKey);
  state.profile_key = pk;
  state.jobs = (Array.isArray(state.jobs) ? state.jobs : []).slice(0, 100).map(sanitizeJobForDisk);
  writePrivateJson(stateFileForProfile(pk), state);
}

function downloadEntryKey(entry) {
  if (!entry || typeof entry !== "object") return "";
  if (entry.file_id) return `id:${entry.file_id}`;
  if (entry.filename) return `fn:${entry.filename}`;
  return "";
}

function mergeJobDownloads(existingList, incomingList) {
  const a = Array.isArray(existingList) ? existingList : [];
  const b = Array.isArray(incomingList) ? incomingList : [];
  if (!a.length) return [...b];
  if (!b.length) return [...a];
  const merged = new Map();
  for (const item of a) {
    const k = downloadEntryKey(item);
    if (k) merged.set(k, item);
  }
  for (const item of b) {
    const k = downloadEntryKey(item);
    if (!k) continue;
    const prev = merged.get(k);
    if (!prev) {
      merged.set(k, item);
      continue;
    }
    const prevTs = Number(prev.saved_at) || 0;
    const nextTs = Number(item.saved_at) || 0;
    if (nextTs > prevTs || (nextTs === prevTs && Number(Boolean(item.path)) >= Number(Boolean(prev.path)))) {
      merged.set(k, { ...prev, ...item });
    }
  }
  return [...merged.values()];
}

function canMergePersistedJobDownloads(prev, next) {
  if (!prev || !next || prev.session_id !== next.session_id) return false;
  if (!prev.account_scope && !next.account_scope) return true;
  if (strictJobMatchesScope(prev, next)) return true;
  if ((prev.workspace_biz || "") !== (next.workspace_biz || "")) return false;
  if (prev.profile_key && next.profile_key && prev.profile_key !== next.profile_key) return false;
  if (prev.base_url && next.base_url && trimBase(prev.base_url) !== trimBase(next.base_url)) return false;
  if (!hasConcreteAccountScope(prev.account_scope) || isEphemeralSdkTokenScope(prev.account_scope)) {
    return hasConcreteAccountScope(next.account_scope);
  }
  return false;
}

function upsertJob(job, profileKey = "") {
  const pk = activeStorageProfileKey(job?.profile_key || profileKey);
  const state = loadState(pk);
  const stamped = { ...job, profile_key: pk };
  const i = state.jobs.findIndex((j) => j.session_id === stamped.session_id);
  if (i >= 0) {
    const prev = state.jobs[i];
    const sameOwner = canMergePersistedJobDownloads(prev, stamped);
    const downloads = sameOwner
      ? mergeJobDownloads(prev.downloads, stamped.downloads)
      : (Array.isArray(stamped.downloads) ? stamped.downloads : []);
    const prevOutTs = sameOwner ? (Number(prev.output_dir_updated_at) || 0) : 0;
    const nextOutTs = Number(stamped.output_dir_updated_at) || 0;
    const outputDir = (sameOwner && prev.output_dir && prevOutTs > nextOutTs)
      ? prev.output_dir
      : (stamped.output_dir || (sameOwner ? prev.output_dir : undefined));
    const outputDirUpdatedAt = Math.max(prevOutTs, nextOutTs);
    state.jobs[i] = {
      ...(sameOwner ? prev : {}),
      ...stamped,
      downloads,
      ...(outputDir ? { output_dir: outputDir } : {}),
      ...(outputDirUpdatedAt > 0 ? { output_dir_updated_at: outputDirUpdatedAt } : {})
    };
  } else {
    state.jobs.unshift(stamped);
  }
  saveState(state, pk);
  return state.jobs.find((j) => j.session_id === stamped.session_id);
}

function findJob(id, profileKey = "") {
  const pk = activeStorageProfileKey(profileKey);
  return loadState(pk).jobs.find((j) => j.session_id === id) || null;
}

function removeJob(id, scope) {
  const state = loadState(scope.profile_key);
  state.jobs = state.jobs.filter(j => j.session_id !== id || !strictJobMatchesScope(j, scope));
  saveState(state, scope.profile_key);
}

/* ------------------------------------------------------------------ */
/* 凭据与区域/VPC 网关路由（DSH Credentials / ~/.dsh/.env / Studio 面板） */
/* ------------------------------------------------------------------ */

function effectiveHostInfo() {
  return null;
}

function currentPinnedGateway() {
  return "";
}

function getExplicitVpcInputs() {
  const vpcEndpoint = String(
    options.configuredVpcEndpoint?.() ||
    HOST_AUTH_CACHE?.vpc_endpoint ||
    ""
  ).trim();
  const vpcApiEndpoint = String(
    options.configuredVpcApiEndpoint?.() ||
    HOST_AUTH_CACHE?.vpc_api_endpoint ||
    ""
  ).trim();
  const vpcOpenapiEndpoint = String(
    options.configuredVpcOpenapiEndpoint?.() ||
    HOST_AUTH_CACHE?.vpc_openapi_endpoint ||
    ""
  ).trim();
  return { vpcEndpoint, vpcApiEndpoint, vpcOpenapiEndpoint };
}

function activeVpcConfig() {
  try {
    return detectVpcConfig(getExplicitVpcInputs(), process.env);
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError(err?.code || "video/bad-vpc", err?.message || "无效的专有版 VPC 端点配置");
  }
}

function validateBaseUrlForActiveVpc(rawUrl, vpc = activeVpcConfig(), label = "网关地址") {
  if (!vpc) return;
  const cand = String(rawUrl || "").trim();
  if (!cand) return;
  if (!vpcMatchesUrl(vpc, cand)) {
    throw new AppError(
      "video/vpc-mismatch",
      `当前已启用专有版 VPC（${vpc.domainWithPort}），禁止使用指向其他网关的${label}（${cand}）`
    );
  }
}

function isTestEnv() {
  const cfgEnv = String(options.configuredEnv?.() || process.env.QODER_ENV || "").trim().toLowerCase();
  if (cfgEnv === "test") return true;
  const cfgUrl = String(options.configuredBaseURL?.() || HOST_AUTH_CACHE?.base_url || process.env.QCA_BASE_URL || process.env.QODER_API_URL || "");
  return /\btest[-.]/iu.test(cfgUrl);
}

function isCnUrl(url = "") {
  const parsed = parseEndpointUrl(url);
  if (parsed && !isPublicSaasHost(parsed.hostname)) return false;
  return /qoder\.(?:com\.)?cn\b/iu.test(String(url || ""));
}

function detectHostRegion() {
  // VPC deployments exist only in CN edition
  if (activeVpcConfig()) return "cn";
  const explicitRegion = String(options.configuredRegion?.() || process.env.QODER_REGION || "").trim().toLowerCase();
  if (explicitRegion === "cn" || explicitRegion === "china") return "cn";
  if (explicitRegion === "global" || explicitRegion === "intl" || explicitRegion === "us") return "global";
  const cfgUrl = String(options.configuredBaseURL?.() || HOST_AUTH_CACHE?.base_url || process.env.QCA_BASE_URL || process.env.QODER_API_URL || "");
  if (cfgUrl && isCnUrl(cfgUrl)) return "cn";
  return "global";
}

function hasExplicitRegionValue(val) {
  const v = String(val || "").trim().toLowerCase();
  return Boolean(v && v !== "auto");
}

function hasHostRegionSignal() {
  return Boolean(
    activeVpcConfig() ||
    hasExplicitRegionValue(options.configuredRegion?.()) ||
    String(options.configuredBaseURL?.() || "").trim() ||
    String(HOST_AUTH_CACHE?.base_url || "").trim() ||
    hasExplicitRegionValue(process.env.QODER_REGION) ||
    String(process.env.QCA_BASE_URL || process.env.QODER_API_URL || "").trim()
  );
}

function activeEnvProfileKey() {
  const vpc = activeVpcConfig();
  const explicitBase = String(options.configuredBaseURL?.() || "").trim();
  if (explicitBase) {
    validateBaseUrlForActiveVpc(explicitBase, vpc, "baseURL 配置");
    const explicitVpc = vpcMetaFromUrl(explicitBase);
    if (explicitVpc) return explicitVpc.profileKey;
  }
  if (vpc) return vpc.profileKey;
  return `${detectHostRegion()}:${isTestEnv() ? "test" : "prod"}`;
}

function defaultBaseUrl() {
  const vpc = activeVpcConfig();
  const explicit = String(options.configuredBaseURL?.() || "").trim();
  if (explicit) {
    validateBaseUrlForActiveVpc(explicit, vpc, "baseURL 配置");
    return explicit.replace(/\/+$/u, "");
  }
  if (vpc) return vpc.primaryBaseUrl;
  const cn = detectHostRegion() === "cn";
  return cn ? CN_BASE_URL : DEFAULT_BASE_URL;
}

function trimBase(url) {
  return String(url || defaultBaseUrl())
    .trim()
    .replace(/\/+$/u, "");
}

function resolveEffectiveBaseUrl(candidateUrl) {
  const vpc = activeVpcConfig();
  const explicitCfg = String(options.configuredBaseURL?.() || "").trim();
  if (explicitCfg) {
    validateBaseUrlForActiveVpc(explicitCfg, vpc, "baseURL 配置");
    return trimBase(explicitCfg);
  }
  if (vpc) {
    const cand = String(candidateUrl || "").trim();
    if (!cand) return vpc.primaryBaseUrl;
    const parsed = parseEndpointUrl(cand);
    // Fail-closed VPC precedence: ignore ambient public SaaS env defaults, and reject mismatched non-SaaS hosts.
    if (parsed && isPublicSaasHost(parsed.hostname)) return vpc.primaryBaseUrl;
    validateBaseUrlForActiveVpc(cand, vpc, "环境变量网关地址");
    return trimBase(`${parsed.origin}${parsed.pathname || "/api/v1/cloud"}`);
  }
  return trimBase(candidateUrl || defaultBaseUrl());
}

function openapiFor(baseUrl) {
  const u = String(baseUrl || "");
  const activeVpc = activeVpcConfig();
  if (activeVpc && (!u || vpcMatchesUrl(activeVpc, u))) return activeVpc.openapiUrl;
  const vpcMeta = vpcMetaFromUrl(u);
  if (vpcMeta) return vpcMeta.openapiUrl;
  try {
    const parsed = new URL(u);
    return parsed.origin;
  } catch {
    return isCnUrl(u) ? "https://api.qoder.com.cn" : "https://api.qoder.com";
  }
}

function matchesActiveEnv(baseUrl) {
  const u = String(baseUrl || "");
  const vpc = activeVpcConfig();
  if (vpc) {
    return vpcMatchesUrl(vpc, u);
  }
  if (vpcMetaFromUrl(u)) return false;
  const isTestUrl = /\btest[-.]/iu.test(u);
  if (isTestEnv() !== isTestUrl) return false;
  if (hasHostRegionSignal()) {
    const wantCn = detectHostRegion() === "cn";
    if (isCnUrl(u) !== wantCn) return false;
  }
  return true;
}

function hasSdkBridge() {
  return false;
}

function isNotFoundError(err) {
  if (err?.httpStatus != null) return err.httpStatus === 404;
  return err?.code === "not_found_error" || err?.code === "video/http-404";
}

function sameCredentials(a, b) {
  return a?.kind === b?.kind && a?.token === b?.token && a?.base_url === b?.base_url;
}

function captureConnection(auth) {
  return { version: connectionVersion, workspace: currentWorkspace(), auth,
    scope: auth && authScopeMeta(auth), openapi: auth?.kind === "sa_key" ? openapiFor(auth.base_url) : null };
}

function checkConnection(start, current) {
  const changed = start.version !== connectionVersion || start.workspace !== currentWorkspace();
  if (changed || !sameCredentials(start.auth, current) ||
      (current && profileKeyFromBaseUrl(current.base_url) !== start.scope.profile_key) ||
      (current?.kind === "sa_key" && openapiFor(current.base_url) !== start.openapi)) {
    const error = new AppError("video/connection-changed", "Account, gateway or workspace changed during this operation", "account");
    error.permanent = true; // A transfer retry must never adopt the new account.
    throw error;
  }
}

// Concurrent submissions may span a Studio sign-in. Never let a later step
// (including a skill upload or an automatic resume) adopt a new connection.
function resolveAuth() {
  const current = readActiveAuth();
  const start = submission.getStore();
  if (!start) return current;
  checkConnection(start, current);
  return start.auth;
}

function readActiveAuth() {
  if (isDemoModeForced()) return null;

  // 1. Explicit literal token in DSH cordis.patch.yml config
  if (HOST_AUTH_CACHE?.token && HOST_AUTH_CACHE.priority === "config") {
    return {
      token: HOST_AUTH_CACHE.token,
      kind: HOST_AUTH_CACHE.kind === "sa_key" ? "sa_key" : "pat",
      base_url: resolveEffectiveBaseUrl(HOST_AUTH_CACHE.base_url),
      source: HOST_AUTH_CACHE.source || "dsh-config"
    };
  }

  // 2. Credential saved interactively via Studio UI or `/qoder-video auth <token>`
  const own = readJson(CRED_FILE);
  if (own && typeof own === "object") {
    const vpc = activeVpcConfig();
    const hasProfilesMap = Boolean(own.profiles && typeof own.profiles === "object");
    const targetKey = (!hasHostRegionSignal() && typeof own.active_profile === "string" && own.profiles?.[own.active_profile])
      ? own.active_profile
      : activeEnvProfileKey();
    const prof = hasProfilesMap ? own.profiles[targetKey] : null;
    if (prof && typeof prof.token === "string" && prof.token.trim()) {
      const profBase = trimBase(prof.base_url);
      if (!vpc || matchesActiveEnv(profBase)) {
        return { token: prof.token.trim(), kind: prof.kind === "sa_key" ? "sa_key" : "pat", base_url: profBase, source: "plugin" };
      }
    }
    if (!hasProfilesMap && typeof own.token === "string" && own.token.trim()) {
      const ownBase = trimBase(own.base_url);
      if (!hasHostRegionSignal() ? (!isTestEnv() === !/\btest[-.]/iu.test(ownBase)) : matchesActiveEnv(ownBase)) {
        return { token: own.token.trim(), kind: own.kind === "sa_key" ? "sa_key" : "pat", base_url: ownBase, source: "plugin" };
      }
    }
  }

  // 3. DSH Credentials / ~/.dsh/.env (via launchEnvironmentOf(ctx) & ctx.credentials)
  if (HOST_AUTH_CACHE?.token) {
    return {
      token: HOST_AUTH_CACHE.token,
      kind: HOST_AUTH_CACHE.kind === "sa_key" ? "sa_key" : "pat",
      base_url: resolveEffectiveBaseUrl(HOST_AUTH_CACHE.base_url),
      source: HOST_AUTH_CACHE.source || "dsh-env"
    };
  }

  // 4. Process environment variables
  const envBase = resolveEffectiveBaseUrl(process.env.QCA_BASE_URL || process.env.QODER_API_URL || "");
  const envSa = (process.env.QCA_SA_KEY || process.env.QODER_SA_KEY || "").trim();
  const envPat = (process.env.QODER_PAT || process.env.QCA_TOKEN || process.env.CLOUD_AGENTS_PAT || "").trim();
  if (envSa) return { token: envSa, kind: "sa_key", base_url: envBase, source: "env" };
  if (envPat) return { token: envPat, kind: "pat", base_url: envBase, source: "env" };

  // 5. Local CLI fallback credentials
  const qca = readJson(QCA_CONSOLE_CRED);
  if (qca && typeof qca.token === "string" && qca.token.trim() && matchesActiveEnv(qca.base_url)) {
    return { token: qca.token.trim(), kind: qca.kind === "sa_key" ? "sa_key" : "pat", base_url: trimBase(qca.base_url), source: "qca-console" };
  }
  const cli = readJson(CLI_CONFIG);
  if (cli && typeof cli.auth_token === "string" && cli.auth_token.trim() && matchesActiveEnv(cli.base_url)) {
    return { token: cli.auth_token.trim(), kind: "pat", base_url: trimBase(cli.base_url), source: "cloud-agents-cli" };
  }
  return null;
}

function maskToken(token) {
  if (!token) return null;
  return token.length <= 8 ? "****" : `${token.slice(0, 3)}…${token.slice(-4)}`;
}

let SAT_CACHE = null;
async function bearerFor(auth, pinnedOpenapi) {
  if (auth.kind !== "sa_key") return auth.token;
  const openapi = pinnedOpenapi || openapiFor(auth.base_url);
  if (SAT_CACHE && SAT_CACHE.key === auth.token && SAT_CACHE.openapi === openapi && SAT_CACHE.exp > Date.now() + 60_000) return SAT_CACHE.token;
  const data = await fetchJson(`${openapi}/api/v1/serviceToken/exchange`, {
    method: "POST",
    token: auth.token,
    body: { grant_type: "client_credentials", audience: "qoder", scope: "qca.access", ttl_seconds: 43200 }
  });
  if (!data?.access_token) throw new AppError("video/credential-rejected", "SA Key 置换 SAT 失败");
  SAT_CACHE = { key: auth.token, openapi, token: data.access_token, exp: Date.now() + (Number(data.expires_in) || 43200) * 1000 };
  return SAT_CACHE.token;
}

/* ------------------------------------------------------------------ */
/* HTTP 客户端                                                         */
/* ------------------------------------------------------------------ */

function isDirectorRejection(message) {
  return /^Field 'model' must reference an (?:available|enabled) model\.?\s*(?:[（(]HTTP 400[）)])?$/iu.test(String(message).trim());
}

function gatewayRecovery(status, error, message, body) {
  if (status === 401 || status === 403 || ["service_account_binding_required", "authentication_error", "permission_error"].includes(error?.type)) return "account";
  if (error?.sub_code === "MODEL_PAID_CONFIRM_REQUIRED") return "confirm-credit";
  if (status === 402 || error?.type === "billing_error") {
    if (error?.quota_type === "allowance_confirm_required" || error?.quota_type === "dedicated_credit") return "confirm-credit";
    return error?.quota_type === "credit" || error?.code === "insufficient_credits" ? "credit" : "billing";
  }
  if (status !== 400 || (error?.type && error.type !== "invalid_request_error")) return;
  if (isDirectorRejection(message)) return "director";
  if (/^(?:tools\[\d+\]\.configs\[\d+\]\.model: )?invalid video model key\.?$/iu.test(message)) return "video";
  if (!body?.agent?.model && body?.agent?.tools?.[0]?.configs?.[0]?.name === "VideoGen" &&
      /^(?:json: )?unknown field ["']model["']\.?$/iu.test(message)) return "video";
}

async function fetchJson(url, { method = "GET", token, body, headers: extra = {}, timeout = 30000, signal } = {}) {
  const controller = new AbortController();
  const onExternalAbort = () => controller.abort(signal?.reason || new Error("Aborted"));
  if (signal) {
    if (signal.aborted) controller.abort(signal.reason || new Error("Aborted"));
    else signal.addEventListener("abort", onExternalAbort, { once: true });
  }
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const isForm = typeof FormData !== "undefined" && body instanceof FormData;
    const response = await fetch(url, {
      method,
      signal: controller.signal,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        Accept: "application/json",
        ...(body === undefined || isForm ? {} : { "Content-Type": "application/json" }),
        ...extra
      },
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body)
    });
    const text = await response.text();
    const ct = (response.headers.get("content-type") || "").toLowerCase();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { /* 非 JSON */ }
    if (!response.ok) {
      const message = data?.error?.message || data?.message || response.statusText || "请求失败";
      const code = response.status === 401 || response.status === 403
        ? "video/credential-rejected"
        : data?.error?.type || `video/http-${response.status}`;
      const recovery = gatewayRecovery(response.status, data?.error, message, body);
      const err = new AppError(code, `${String(message).slice(0, 300)}（HTTP ${response.status}）`, recovery);
      err.httpStatus = response.status;
      // Older CAS versions use invalid_request_error for several unrelated 409s.
      err.busy = response.status === 409 && (data?.error?.code === "session_busy" ||
        /^(?:busy|Session is currently processing a turn\. Cancel the current turn or wait for completion\.)$/iu.test(message));
      if (recovery === "director") err.modelId = body?.agent?.model || body?.model;
      throw err;
    }
    if (text && data === null && ct.includes("text/html")) {
      throw new AppError("video/non-json", "网关返回了 HTML 页面而非 JSON API");
    }
    return data;
  } catch (error) {
    if (signal?.aborted) {
      const abortErr = new Error("Request aborted");
      abortErr.name = "AbortError";
      throw abortErr;
    }
    if (error instanceof AppError) throw error;
    if (error?.name === "AbortError") throw new AppError("video/timeout", "Qoder Cloud Agents 请求超时");
    throw new AppError("video/network", error instanceof Error ? error.message.slice(0, 200) : "网络错误");
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener("abort", onExternalAbort);
  }
}

async function ensureHostEnvHydrated() {
  await refreshHostAuthCache();
  return null;
}

async function resolvedAuth() {
  await refreshHostAuthCache();
  const auth = resolveAuth();
  if (!auth) throw new AppError("video/no-credential", "尚未配置 Qoder Cloud 凭据：请在 ~/.dsh/.env 中设置 QODER_PAT=pt-...（或 QODER_SA_KEY=sk-...），或在 Video 工作台右上角连接面板填入令牌");
  return auth;
}

async function resolveLocalAuthScopes() {
  await refreshHostAuthCache();
  const auth = resolveAuth();
  if (!auth) throw new AppError("video/no-credential", "尚未配置 Qoder Cloud 凭据");
  const scope = authScopeMeta(auth);
  return hasConcreteAccountScope(scope.account_scope) ? [scope] : [];
}

async function api(path, options = {}) {
  const auth = await resolvedAuth();
  const start = submission.getStore();
  const workspace = start?.workspace ?? currentWorkspace();
  const headers = {
    "x-qoder-beta": "session-interjection-2026-10-25, session-agent-patch-2026-07-21",
    ...(workspace ? { "x-qoder-inner-biz": workspace } : {}),
    ...(options.headers || {})
  };
  const run = async () => {
    if (start && auth.kind === "sa_key") resolveAuth();
    const token = await bearerFor(auth, start?.openapi);
    if (start) resolveAuth(); // A token exchange may have yielded to a credential change.
    return fetchJson(`${auth.base_url}${path}`, { ...options, headers, token });
  };
  try {
    return await run();
  } catch (error) {
    if (error.code === "video/credential-rejected" && auth.kind === "sa_key") {
      SAT_CACHE = null;
      return run();
    }
    
    throw error;
  }
}

async function listAll(path, max = 500, { complete = false, signal } = {}) {
  const out = [];
  const cursors = new Set();
  let after;
  while (out.length < max) {
    const q = new URLSearchParams({ limit: "100", ...(after ? { after_id: after } : {}) });
    const page = await api(`${path}?${q}`, { signal });
    if (!Array.isArray(page?.data)) break;
    const data = page.data;
    out.push(...data);
    if (!page.has_more) return out;
    after = page.last_id || data.at(-1)?.id;
    if (!data.length || !after || cursors.has(after)) break;
    cursors.add(after);
  }
  if (complete) throw new AppError("video/incomplete-resources", "无法确认已挂载的素材，请刷新后重试");
  return out;
}

/* ------------------------------------------------------------------ */
/* 本地 127.0.0.1 Range 流媒体服务 & 后台异步下载管线                  */
/* ------------------------------------------------------------------ */

const MIME = {
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif",
  ".svg": "image/svg+xml", ".mp4": "video/mp4", ".mov": "video/quicktime", ".webm": "video/webm",
  ".mp3": "audio/mpeg", ".wav": "audio/wav", ".m4a": "audio/mp4", ".txt": "text/plain", ".md": "text/markdown",
  ".json": "application/json", ".pdf": "application/pdf", ".zip": "application/zip", ".html": "text/html"
};

function mimeFor(filename) {
  return MIME[extname(String(filename || "")).toLowerCase()] || "application/octet-stream";
}

function artifactKind(filename) {
  const ext = extname(String(filename || "")).toLowerCase();
  if ([".mp4", ".mov", ".webm"].includes(ext)) return "video";
  if ([".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg"].includes(ext)) return "image";
  if ([".zip", ".tar", ".gz"].includes(ext)) return "archive";
  return "other";
}

function safeName(name) {
  return String(name).replace(/[\\/:*?"<>|\u0000-\u001f]/gu, "_").slice(0, 160) || "video.mp4";
}

// Retire legacy shared media-secret file that was previously embedded in stage_url_prefix.
try { rmSync(join(HOME_DIR, "media-secret"), { force: true }); } catch { /* ignore */ }
const MEDIA_HMAC_SECRET = loadOrCreateMediaSecret(join(HOME_DIR, "media-hmac-secret"));
const STAGE_UPLOAD_TOKEN = randomBytes(16).toString("hex");
let MEDIA_ORIGIN = "";
let MEDIA_SERVER_PROMISE = null;
const PRESIGNED_CACHE = new Map();
const PRESIGN_EPOCH = new Map();
/** key: `${sessionId}:${fileId}` -> { file_id, status, path, filename, downloaded_bytes, total_bytes, error, started_at, last_progress_at, abort, promise } */
const ACTIVE_DOWNLOADS = new Map();

function buildMediaAuthToken(scope, sessionId, fileId) {
  if (!scope || !sessionId || !fileId) return "";
  if (scope.account_scope !== "demo" && !hasConcreteAccountScope(scope.account_scope)) return "";
  return createHmac("sha256", MEDIA_HMAC_SECRET)
    .update(`${scope.profile_key || ""}|${trimBase(scope.base_url || "")}|${scope.account_scope}|${scope.workspace_biz || ""}|${sessionId}|${fileId}`)
    .digest("hex")
    .slice(0, 32);
}

function verifyStageUploadToken(provided) {
  if (typeof provided !== "string" || !/^[a-f0-9]{32}$/u.test(provided)) return false;
  return timingSafeEqual(Buffer.from(provided, "utf8"), Buffer.from(STAGE_UPLOAD_TOKEN, "utf8"));
}

function verifyMediaAuthToken(provided, expected) {
  if (typeof provided !== "string" || typeof expected !== "string") return false;
  if (!/^[a-f0-9]{32}$/u.test(provided) || !/^[a-f0-9]{32}$/u.test(expected)) return false;
  return timingSafeEqual(Buffer.from(provided, "utf8"), Buffer.from(expected, "utf8"));
}

function scopeForJob(job) {
  if (job?.demo || !resolveAuth()) return DEMO_SCOPE;
  if (hasConcreteAccountScope(job?.account_scope)) {
    return {
      profile_key: job.profile_key || activeStorageProfileKey(),
      base_url: trimBase(job.base_url || defaultBaseUrl()),
      account_scope: job.account_scope,
      workspace_biz: job.workspace_biz || ""
    };
  }
  return authScopeMeta(resolveAuth());
}

function presignCacheKey(fileId, scope = null) {
  const pk = scope?.profile_key || "";
  const base = scope?.base_url ? trimBase(scope.base_url) : "";
  const acct = scope?.account_scope || "default";
  const biz = scope?.workspace_biz || "";
  return `${pk}|${base}|${acct}|${biz}|${fileId}`;
}

function activeDownloadKey(scope, sessionId, fileId) {
  if (!sessionId || !fileId) return "";
  const pk = scope?.profile_key || "";
  const base = scope?.base_url ? trimBase(scope.base_url) : "";
  const acct = scope?.account_scope || "default";
  const biz = scope?.workspace_biz || "";
  return `${pk}|${base}|${acct}|${biz}|${sessionId}:${fileId}`;
}

function bumpPresignEpoch(cacheKey) {
  const next = (PRESIGN_EPOCH.get(cacheKey) || 0) + 1;
  PRESIGN_EPOCH.set(cacheKey, next);
  return next;
}

async function getPresignedUrl(fileId, refresh = false, { signal, scope = null } = {}) {
  if (signal?.aborted) {
    const abortErr = new Error("Download cancelled");
    abortErr.name = "AbortError";
    throw abortErr;
  }
  const cacheKey = presignCacheKey(fileId, scope);
  if (refresh) {
    bumpPresignEpoch(cacheKey);
    PRESIGNED_CACHE.delete(cacheKey);
  }
  const hit = PRESIGNED_CACHE.get(cacheKey);
  if (hit && hit.exp > Date.now()) return hit.url;

  const epochAtStart = PRESIGN_EPOCH.get(cacheKey) || 0;
  const onAbort = () => bumpPresignEpoch(cacheKey);
  if (signal) signal.addEventListener("abort", onAbort, { once: true });
  try {
    const meta = await api(`/files/${encodeURIComponent(fileId)}/content`, { signal });
    resolveAuth();
    if (!meta?.url) throw new AppError("video/download", `拿不到文件下载地址：${fileId}`);
    if (!signal?.aborted && (PRESIGN_EPOCH.get(cacheKey) || 0) === epochAtStart) {
      PRESIGNED_CACHE.set(cacheKey, { url: meta.url, exp: Date.now() + 4 * 60_000 });
    }
    return meta.url;
  } finally {
    if (signal) signal.removeEventListener("abort", onAbort);
  }
}

function defaultJobDir(sessionId, customDir, job = null) {
  if (customDir) return isAbsolute(customDir) ? customDir : resolve(customDir);
  return job?.output_dir || join(DEFAULT_OUT_DIR, sessionId);
}

function inspectJobLocalArtifact(job, fileId, filename) {
  if (!job?.session_id) return { localPath: "", size: 0, accessError: null };
  // Only trust local files whose ownership was explicitly recorded in job.downloads.
  const byMeta = (job.downloads || []).find((d) => (fileId ? d.file_id === fileId : (!d.file_id && d.filename === filename)));
  if (!byMeta || !byMeta.path) return { localPath: "", size: 0, accessError: null };
  const expected = (job.artifacts || []).find((a) => a.file_id === fileId)?.size || byMeta?.size || 0;
  const probe = probeLocalFile(byMeta.path, expected);
  if (probe.status === "complete") {
    return { localPath: byMeta.path, size: probe.size, accessError: null };
  }
  if (probe.status === "inaccessible") {
    return {
      localPath: "",
      size: 0,
      accessError: `本地已保存文件无读取权限（${probe.error}），已自动切换云端访问`
    };
  }
  return { localPath: "", size: 0, accessError: null };
}

function findLocalFile(sessionId, fileId, filename, scopedJob = null) {
  if (!scopedJob) return "";
  return inspectJobLocalArtifact(scopedJob, fileId, filename).localPath;
}

function recordSavedDownload(sessionId, entry, { scope = null, baseDir = "", updateOutputDir = false } = {}) {
  const profileKey = scope?.profile_key || "";
  const existing = (scope ? findScopedJob(sessionId, scope) : findJob(sessionId, profileKey)) || {
    session_id: sessionId,
    title: sessionId,
    artifacts: [],
    downloads: [],
    ...(scope || {})
  };
  const nowTs = Date.now();
  const stampedEntry = { ...entry, saved_at: Number(entry?.saved_at) || nowTs };
  const list = Array.isArray(existing.downloads) ? [...existing.downloads] : [];
  const idx = list.findIndex((d) => (
    stampedEntry.file_id
      ? d.file_id === stampedEntry.file_id
      : (!d.file_id && d.filename === stampedEntry.filename)
  ));
  if (idx >= 0) list[idx] = { ...list[idx], ...stampedEntry };
  else list.push(stampedEntry);
  const nextOutputDir = (updateOutputDir && baseDir)
    ? baseDir
    : (existing.output_dir || join(DEFAULT_OUT_DIR, sessionId));
  const nextOutputDirTs = (updateOutputDir && baseDir)
    ? nowTs
    : (Number(existing.output_dir_updated_at) || 0);
  upsertJob({
    ...existing,
    ...(scope || {}),
    downloads: list,
    output_dir: nextOutputDir,
    ...(nextOutputDirTs > 0 ? { output_dir_updated_at: nextOutputDirTs } : {})
  }, profileKey);
}

function recordFailedDownloadIfUnowned(sessionId, { file_id, filename }, { scope = null } = {}) {
  if (!file_id) return;
  const profileKey = scope?.profile_key || "";
  const existing = scope ? findScopedJob(sessionId, scope) : findJob(sessionId, profileKey);
  if (!existing) return;
  const hasSavedPath = (existing.downloads || []).some((d) => d.file_id === file_id && d.path);
  if (hasSavedPath) return;
  recordSavedDownload(
    sessionId,
    { file_id, filename, path: "", size: 0 },
    { scope, updateOutputDir: false }
  );
}

function planArtifactDownloads(sessionId, job, targets, baseDir, { scope = null, forceRetry = false } = {}) {
  const absBase = resolve(baseDir);
  const scopePrefix = activeDownloadKey(scope, sessionId, "__probe__").replace(/__probe__$/u, "");
  const reservedPaths = new Set();
  for (const [k, dl] of ACTIVE_DOWNLOADS.entries()) {
    if (dl?.status === "downloading" && !isStalledDownload(dl) && dl.path) {
      const sameScopeFileId = scopePrefix && k.startsWith(scopePrefix) ? k.slice(scopePrefix.length) : "";
      if (!sameScopeFileId || !targets.some((t) => t.file_id === sameScopeFileId)) {
        reservedPaths.add(resolve(dl.path));
      }
    }
  }

  const plans = [];
  for (const artifact of targets) {
    const fileId = artifact.file_id;
    const filename = artifact.filename || fileId;
    const safeFn = safeName(filename);
    const key = activeDownloadKey(scope, sessionId, fileId);
    const running = ACTIVE_DOWNLOADS.get(key);
    if (running?.status === "downloading" && !forceRetry && !isStalledDownload(running)) {
      if (resolve(dirname(running.path)) !== absBase) {
        throw new AppError("video/download", "该文件正在下载到其他目录");
      }
      reservedPaths.add(resolve(running.path));
      plans.push({ kind: "reuse_running", artifact, key, running });
      continue;
    }

    const ownedByOther = new Set(
      (job?.downloads || [])
        .filter((d) => d.file_id && d.file_id !== fileId && d.path)
        .map((d) => resolve(d.path))
    );
    const existingRecord = (job?.downloads || []).find(
      (d) => d.file_id === fileId && d.path && resolve(dirname(d.path)) === absBase
    );
    const preferred = existingRecord?.path || join(baseDir, safeFn);
    const absPreferred = resolve(preferred);
    const ownedByThisFileId = Boolean(existingRecord && resolve(existingRecord.path) === absPreferred);

    let diskExists = false;
    let statAccessErr = null;
    try {
      diskExists = Boolean(lstatSync(preferred, { throwIfNoEntry: false }));
    } catch (err) {
      statAccessErr = err;
    }

    if (statAccessErr) {
      plans.push({
        kind: "fail_immediately",
        artifact,
        key,
        target: preferred,
        error: String(statAccessErr?.message || statAccessErr?.code || "Permission denied")
      });
      continue;
    }

    const probe = diskExists ? probeLocalFile(preferred, artifact.size) : { status: "missing", size: 0, error: null };
    if (diskExists && probe.status === "inaccessible") {
      plans.push({
        kind: "fail_immediately",
        artifact,
        key,
        target: preferred,
        error: `本地目标文件无访问权限（${probe.error}）`
      });
      continue;
    }

    const freeForThis = !reservedPaths.has(absPreferred) && !ownedByOther.has(absPreferred);
    if (!forceRetry && freeForThis && probe.status === "complete" && ownedByThisFileId) {
      reservedPaths.add(absPreferred);
      plans.push({ kind: "reuse_complete", artifact, key, target: preferred, size: probe.size });
      continue;
    }

    let chosenTarget = preferred;
    if (diskExists || !freeForThis) {
      const basePreferred = join(baseDir, safeFn);
      let allocated = "";
      for (let idx = 1; idx <= 64; idx += 1) {
        const cand = buildNonCollidingPath(basePreferred, fileId, idx);
        const absCand = resolve(cand);
        if (reservedPaths.has(absCand) || ownedByOther.has(absCand)) continue;
        let candExists = false;
        try {
          candExists = Boolean(lstatSync(cand, { throwIfNoEntry: false }));
        } catch (err) {
          allocated = "";
          statAccessErr = err;
          break;
        }
        if (!candExists) {
          allocated = cand;
          break;
        }
      }
      if (statAccessErr) {
        plans.push({
          kind: "fail_immediately",
          artifact,
          key,
          target: preferred,
          error: String(statAccessErr?.message || statAccessErr?.code || "Permission denied")
        });
        continue;
      }
      chosenTarget = allocated || buildNonCollidingPath(basePreferred, `${fileId}_${Date.now().toString(36)}`, 1);
    }

    reservedPaths.add(resolve(chosenTarget));
    plans.push({
      kind: "download",
      artifact,
      key,
      target: chosenTarget,
      allowOverwrite: false,
      forceRetry: Boolean(forceRetry),
      runningToAbort: running
    });
  }

  return plans;
}

function executePlannedArtifactDownload(sessionId, plan, baseDir, { scope = null, updateOutputDir = false } = {}) {
  const { artifact, key } = plan;
  const fileId = artifact.file_id;
  const filename = artifact.filename || fileId;

  if (plan.kind === "reuse_running") {
    return plan.running;
  }

  if (plan.kind === "reuse_complete") {
    recordSavedDownload(
      sessionId,
      { file_id: fileId, filename, path: plan.target, size: plan.size },
      { scope, baseDir, updateOutputDir }
    );
    const doneState = {
      file_id: fileId,
      status: "done",
      path: plan.target,
      filename,
      downloaded_bytes: plan.size,
      total_bytes: plan.size,
      error: null
    };
    ACTIVE_DOWNLOADS.set(key, doneState);
    return doneState;
  }

  if (plan.kind === "fail_immediately") {
    recordFailedDownloadIfUnowned(sessionId, { file_id: fileId, filename }, { scope });
    const errState = {
      file_id: fileId,
      status: "error",
      path: plan.target,
      filename,
      downloaded_bytes: 0,
      total_bytes: Number(artifact.size) || 0,
      error: plan.error
    };
    ACTIVE_DOWNLOADS.set(key, errState);
    return errState;
  }

  if (plan.runningToAbort?.status === "downloading") {
    plan.runningToAbort.abort?.();
  }
  if (plan.forceRetry) {
    const ck = presignCacheKey(fileId, scope);
    bumpPresignEpoch(ck);
    PRESIGNED_CACHE.delete(ck);
  }

  const abortController = new AbortController();
  const entry = {
    file_id: fileId,
    status: "downloading",
    path: plan.target,
    filename,
    downloaded_bytes: 0,
    total_bytes: Number(artifact.size) || 0,
    error: null,
    // Keep 0 while waiting in queueDownload so queue wait time never counts toward stall detection.
    started_at: 0,
    last_progress_at: 0,
    abort: () => abortController.abort(),
    promise: null
  };

  // Pre-register BEFORE queueDownload so synchronous failures (e.g. mkdirSync EACCES) still settle entry cleanly.
  ACTIVE_DOWNLOADS.set(key, entry);

  // A queued transfer can need a new signed URL after the tool has returned.
  entry.promise = withSubmission(submission.getStore(), () => queueDownload(async () => {
    try {
      resolveAuth();
      if (abortController.signal.aborted) throw new Error("Download cancelled");
      const slotAcquiredAt = Date.now();
      entry.started_at = slotAcquiredAt;
      entry.last_progress_at = slotAcquiredAt;
      mkdirSync(baseDir, { recursive: true });
      const finalSize = await saveMedia(
        entry,
        (refresh, sig) => getPresignedUrl(fileId, refresh, { signal: sig, scope }),
        {
          signal: abortController.signal,
          allowOverwrite: Boolean(plan.allowOverwrite),
          conflictTag: fileId,
          isVpc: Boolean(scope?.profile_key?.startsWith("vpc:"))
        }
      );
      entry.status = "done";
      entry.downloaded_bytes = finalSize;
      entry.total_bytes = finalSize;
      recordSavedDownload(
        sessionId,
        { file_id: fileId, filename, path: entry.path, size: finalSize },
        { scope, baseDir, updateOutputDir }
      );
      return entry;
    } catch (err) {
      entry.status = "error";
      entry.error = err instanceof Error ? err.message : "Download failed";
      recordFailedDownloadIfUnowned(sessionId, { file_id: fileId, filename }, { scope });
      throw err;
    }
  }));
  // Keep progress for polling, but a settled promise can retain its credential context.
  function releaseTransfer() {
    entry.promise = null;
    entry.abort = null;
  }
  entry.promise.then(releaseTransfer, releaseTransfer);
  return entry;
}


function pruneStagedFiles() {
  try {
    if (!existsSync(STAGE_DIR)) return;
    const cutoff = Date.now() - 24 * 3600_000;
    for (const f of readdirSync(STAGE_DIR)) {
      const p = join(STAGE_DIR, f);
      try {
        if (statSync(p).mtimeMs < cutoff) rmSync(p, { force: true });
      } catch { /* ignore */ }
    }
  } catch { /* ignore */ }
}

function stageAssetFromBuffer(rawName, buf) {
  if (!Buffer.isBuffer(buf) || buf.length === 0) throw new AppError("video/bad-asset", "上传的素材内容为空");
  if (buf.length > MAX_ASSET_BYTES) throw new AppError("video/bad-asset", "单个素材超过 500MB 上限");
  pruneStagedFiles();
  mkdirSync(STAGE_DIR, { recursive: true });
  const clean = safeName(rawName || `asset-${Date.now()}.bin`);
  const token = randomBytes(6).toString("hex");
  const stagedPath = join(STAGE_DIR, `${token}_${clean}`);
  writeFileSync(stagedPath, buf);
  return { staged_path: stagedPath, filename: clean, size: buf.length };
}

function ensureMediaServer() {
  return Promise.resolve("");
}

function mediaUrlFor(sessionId, artifact, scope = null) {
  if (!artifact?.file_id) return null;
  const fname = safeName(artifact.filename || artifact.file_id);
  const q = new URLSearchParams({
    session: String(sessionId || ""),
    file: String(artifact.file_id),
    name: fname
  });
  const token = buildMediaAuthToken(scope || scopeForJob(null), sessionId, artifact.file_id);
  if (token) q.set("token", token);
  return `${MEDIA_PATH}?${q.toString()}`;
}

async function serveStageFetch(req) {
  await refreshHostAuthCache();
  pruneStagedFiles();
  mkdirSync(STAGE_DIR, { recursive: true });
  const urlObj = new URL(req.url, "http://localhost");
  const rawName = urlObj.searchParams.get("name") || "asset.bin";
  const clean = safeName(rawName);
  const token = randomBytes(6).toString("hex");
  const stagedPath = join(STAGE_DIR, `${token}_${clean}`);
  const tmpPath = `${stagedPath}.part`;
  let total = 0;
  const ws = createWriteStream(tmpPath);
  try {
    if (req.body) {
      for await (const chunk of req.body) {
        const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        total += buf.byteLength;
        if (total > MAX_ASSET_BYTES) {
          ws.destroy();
          try { rmSync(tmpPath, { force: true }); } catch { /* ignore */ }
          return Response.json({ ok: false, error: "单个素材超过 500MB 上限" }, { status: 413 });
        }
        if (!ws.write(buf)) await new Promise((r) => ws.once("drain", r));
      }
    }
    await new Promise((resolveEnd, rejectEnd) => {
      ws.end(() => resolveEnd());
      ws.once("error", rejectEnd);
    });
    if (total === 0) {
      try { rmSync(tmpPath, { force: true }); } catch { /* ignore */ }
      return Response.json({ ok: false, error: "上传的素材内容为空" }, { status: 400 });
    }
    renameSync(tmpPath, stagedPath);
    return Response.json({ ok: true, staged_path: stagedPath, filename: clean, size: total });
  } catch (err) {
    ws.destroy();
    try { rmSync(tmpPath, { force: true }); } catch { /* ignore */ }
    return Response.json({ ok: false, error: err instanceof Error ? err.message : "暂存素材失败" }, { status: 500 });
  }
}

async function serveMediaFetch(req) {
  await refreshHostAuthCache();
  try {
    const urlObj = new URL(req.url, "http://localhost");
    const sessionId = (urlObj.searchParams.get("session") || "").trim();
    const fileId = (urlObj.searchParams.get("file") || "").trim();
    const filename = safeName(urlObj.searchParams.get("name") || fileId || "video.mp4");
    const providedToken = (urlObj.searchParams.get("token") || "").trim();
    if (!sessionId || !fileId) {
      return new Response("Missing session or file parameter", { status: 400, headers: { "Content-Type": "text/plain; charset=utf-8" } });
    }

    if (fileId.startsWith("file_demo_")) {
      const expectedDemo = buildMediaAuthToken(DEMO_SCOPE, sessionId, fileId);
      if (!providedToken || !expectedDemo || !verifyMediaAuthToken(providedToken, expectedDemo)) {
        return new Response("Forbidden", { status: 403, headers: { "Content-Type": "text/plain; charset=utf-8" } });
      }
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720">
        <defs>
          <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0b101b"/><stop offset="100%" stop-color="#111b2e"/></linearGradient>
          <linearGradient id="ac" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#10b981"/><stop offset="100%" stop-color="#38bdf8"/></linearGradient>
        </defs>
        <rect width="1280" height="720" fill="url(#bg)"/>
        <g stroke="#1e293b" stroke-width="2">
          <rect x="48" y="48" width="576" height="300" rx="12" fill="#0f172a"/>
          <rect x="656" y="48" width="576" height="300" rx="12" fill="#0f172a"/>
          <rect x="48" y="372" width="576" height="300" rx="12" fill="#0f172a"/>
          <rect x="656" y="372" width="576" height="300" rx="12" fill="#0f172a"/>
        </g>
        <circle cx="336" cy="198" r="76" fill="none" stroke="url(#ac)" stroke-width="4"/>
        <path d="M720 270 Q840 110 960 210 T1170 130" fill="none" stroke="url(#ac)" stroke-width="5"/>
        <rect x="140" y="470" width="390" height="24" rx="12" fill="url(#ac)" opacity="0.85"/>
        <rect x="140" y="512" width="260" height="14" rx="7" fill="#475569"/>
        <text x="944" y="518" fill="#f8fafc" font-family="-apple-system,sans-serif" font-size="34" font-weight="700" text-anchor="middle">Qoder Video · DSH</text>
        <text x="944" y="558" fill="#94a3b8" font-family="monospace" font-size="16" text-anchor="middle">Keyframe Contact Sheet · ${filename}</text>
      </svg>`;
      return new Response(req.method === "HEAD" ? null : svg, {
        status: 200,
        headers: { "Content-Type": "image/svg+xml; charset=utf-8" }
      });
    }

    let liveAuth;
    try {
      liveAuth = await resolvedAuth();
    } catch {
      return new Response("Cloud gateway unavailable", { status: 502, headers: { "Content-Type": "text/plain; charset=utf-8" } });
    }
    const start = captureConnection(liveAuth);
    const liveScope = start.scope;
    const expectedToken = buildMediaAuthToken(liveScope, sessionId, fileId);
    if (!providedToken || !expectedToken || !verifyMediaAuthToken(providedToken, expectedToken)) {
      return new Response("Forbidden", { status: 403, headers: { "Content-Type": "text/plain; charset=utf-8" } });
    }

    const localScopedJob = findScopedJob(sessionId, liveScope);
    const local = findLocalFile(sessionId, fileId, filename, localScopedJob);
    if (local) return buildLocalRangeResponse(req, local, mimeFor(filename));

    // Stream only the requested byte range without implicitly kicking off a full-file background download,
    // and auto-refresh expired presigned URLs on HTTP 401/403.
    return await withSubmission(start, () => proxyMediaFetch(
      req,
      (refresh, sig) => getPresignedUrl(fileId, refresh, { signal: sig, scope: liveScope }),
      mimeFor(filename),
      { isVpc: Boolean(liveScope?.profile_key?.startsWith("vpc:")) }
    ));
  } catch (err) {
    if (err?.code === "video/connection-changed") return new Response("Forbidden", { status: 403 });
    if (isIgnorableStreamAbortError(err)) return new Response(null, { status: 499 });
    return new Response("Media proxy error", {
      status: 502,
      headers: { "Content-Type": "text/plain; charset=utf-8" }
    });
  }
}

const INFLIGHT_SAMPLE_CACHES = new Map();

function isValidSampleFilename(name) {
  return (
    typeof name === "string" &&
    !name.includes("..") &&
    /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}\.(?:webp|mp4|png|jpg|jpeg)$/u.test(name)
  );
}

function isCnSampleRegion() {
  if (detectHostRegion() === "cn") return true;
  const auth = resolveAuth();
  return Boolean(auth?.base_url && isCnUrl(auth.base_url));
}

function resolveSampleRemoteBaseUrl() {
  const explicit = String(process.env.QODER_VIDEO_SAMPLE_BASE_URL || "").trim().replace(/\/+$/u, "");
  if (explicit) return explicit;
  if (activeVpcConfig()) return "";
  if (isCnSampleRegion()) {
    const cnBase = String(process.env.QODER_VIDEO_SAMPLE_CN_BASE_URL || "").trim().replace(/\/+$/u, "");
    if (cnBase) return cnBase;
    const accelOff = /^(?:0|false|off|no)$/iu.test(String(process.env.QODER_VIDEO_OSS_ACCELERATE ?? "1").trim());
    return accelOff ? DEFAULT_CN_SAMPLE_REGIONAL_BASE_URL : DEFAULT_CN_SAMPLE_BASE_URL;
  }
  return DEFAULT_GLOBAL_SAMPLE_BASE_URL;
}

function resolveSampleUpstreamUrl(sampleName) {
  const base = resolveSampleRemoteBaseUrl();
  if (!base) return "";
  const effectiveBase = base === DEFAULT_CN_SAMPLE_BASE_URL ? DEFAULT_CN_SAMPLE_REGIONAL_BASE_URL : base;
  return `${effectiveBase}/${encodeURIComponent(sampleName)}`;
}

function findLocalSampleFile(sampleName) {
  if (!isValidSampleFilename(sampleName)) return "";
  const overrideDir = String(process.env.QODER_VIDEO_SAMPLE_DIR || "").trim();
  if (overrideDir) {
    const p = join(resolve(overrideDir), sampleName);
    if (probeLocalFile(p).status === "complete") return p;
  }
  for (const r of pluginRoots()) {
    const bundled = join(r, "assets", "samples", sampleName);
    if (probeLocalFile(bundled).status === "complete") return bundled;
  }
  const cached = join(SAMPLE_CACHE_DIR, sampleName);
  if (probeLocalFile(cached).status === "complete") return cached;
  return "";
}

function cacheSampleFileInBackground(sampleName, remoteUrl) {
  if (!isValidSampleFilename(sampleName) || !remoteUrl) return null;
  const existing = INFLIGHT_SAMPLE_CACHES.get(sampleName);
  if (existing) return existing;
  const target = join(SAMPLE_CACHE_DIR, sampleName);
  if (probeLocalFile(target).status === "complete") return Promise.resolve(target);

  const task = queueDownload(async () => {
    if (probeLocalFile(target).status === "complete") return target;
    mkdirSync(SAMPLE_CACHE_DIR, { recursive: true });
    const entry = { path: target, downloaded_bytes: 0, total_bytes: 0 };
    await saveMedia(entry, async () => remoteUrl, {
      allowOverwrite: true,
      isVpc: Boolean(activeVpcConfig())
    });
    return entry.path;
  })
    .catch(() => "")
    .finally(() => {
      INFLIGHT_SAMPLE_CACHES.delete(sampleName);
    });
  INFLIGHT_SAMPLE_CACHES.set(sampleName, task);
  return task;
}

async function serveSampleFetch(req) {
  await refreshHostAuthCache();
  if (req.method !== "GET" && req.method !== "HEAD") {
    return new Response("Method Not Allowed", { status: 405, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
  const urlObj = new URL(req.url, "http://localhost");
  const sampleName = (urlObj.searchParams.get("name") || "").trim();
  if (!isValidSampleFilename(sampleName)) {
    return new Response("Not Found", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
  const localHit = findLocalSampleFile(sampleName);
  if (localHit) {
    return buildLocalRangeResponse(req, localHit, mimeFor(sampleName));
  }
  await ensureHostEnvHydrated();
  const remoteUrl = resolveSampleUpstreamUrl(sampleName);
  if (!remoteUrl) {
    return new Response("Sample unavailable offline", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
  if (req.method === "GET") {
    cacheSampleFileInBackground(sampleName, remoteUrl);
  }
  return await proxyMediaFetch(req, async () => remoteUrl, mimeFor(sampleName), {
    isVpc: Boolean(activeVpcConfig())
  });
}

/* ------------------------------------------------------------------ */
/* 视频 Environment / 动态剪辑导演 Agent (v2)                          */
/* ------------------------------------------------------------------ */

const ENV_SETUP_SCRIPT = "fc-cache -f >/dev/null 2>&1 || true";

const AGENT_TOOLSET_TYPE = "agent_toolset_20260401";
const AGENT_TOOLS = [
  "Bash", "Read", "Write", "Edit", "Glob", "Grep",
  "ImageGen", "ImageSearch", "VideoGen", "DeliverArtifacts", "WebFetch", "WebSearch"
];

const VIDEO_GEN_MODELS = [
  {
    id: "video_happywan_prime",
    display_name: "HappyWan-Prime",
    short_label: "⚡HappyWan-Prime",
    description_i18n: {
      zh: "HappyWan 高速推理全模态视频模型（默认 · 最长 45s · 50图/10视频/10音频参考）",
      en: "HappyWan high-speed omni-modal video model (default · up to 45s · 50 img / 10 vid / 10 aud refs)",
      "zh-HK": "HappyWan 高速推理全模態影片模型（預設 · 最長 45s · 50圖/10影片/10音訊參考）",
      "ko-KR": "HappyWan 고속 추론 옴니모달 비디오 모델 (기본값 · 최대 45초 · 이미지 50/비디오 10/오디오 10 참조)"
    },
    is_default: true
  },
  {
    id: "video_happywan",
    display_name: "HappyWan",
    short_label: "HappyWan",
    description_i18n: {
      zh: "HappyWan 标准全模态视频模型（最长 45s · 全模态参考与视频编辑）",
      en: "HappyWan standard omni-modal video model (up to 45s · omni-reference & video edit)",
      "zh-HK": "HappyWan 標準全模態影片模型（最長 45s · 全模態參考與影片編輯）",
      "ko-KR": "HappyWan 표준 옴니모달 비디오 모델 (최대 45초 · 멀티모달 참조 및 비디오 편집)"
    }
  },
  {
    id: "video_wan",
    display_name: "Wan 3.0",
    short_label: "Wan 3.0",
    description_i18n: {
      zh: "通义万相 Wan 3.0 标准视频生成模型（最长 30s）",
      en: "Wan 3.0 standard video generation model (up to 30s)",
      "zh-HK": "通義萬相 Wan 3.0 標準影片生成模型（最長 30s）",
      "ko-KR": "Wan 3.0 표준 비디오 생성 모델 (최대 30초)"
    }
  },
  {
    id: "video_wan_prime",
    display_name: "Wan 3.0-Prime",
    short_label: "⚡Wan 3.0-Prime",
    description_i18n: {
      zh: "通义万相 Wan 3.0 高速推理通道（最长 30s）",
      en: "Wan 3.0 high-speed inference tier (up to 30s)",
      "zh-HK": "通義萬相 Wan 3.0 高速推理通道（最長 30s）",
      "ko-KR": "Wan 3.0 고속 추론 티어 (최대 30초)"
    }
  },
  {
    id: "video_seedance_25",
    display_name: "Seedance 2.5",
    short_label: "Seedance 2.5",
    description_i18n: {
      zh: "Seedance 2.5 旗舰视频生成模型",
      en: "Seedance 2.5 flagship video generation model",
      "zh-HK": "Seedance 2.5 旗艦影片生成模型",
      "ko-KR": "Seedance 2.5 플래그십 비디오 생성 모델"
    }
  },
  {
    id: "video_seedance_25_flash",
    display_name: "Seedance 2.5 Flash",
    short_label: "⚡Seedance 2.5 Flash",
    description_i18n: {
      zh: "Seedance 2.5 Flash 高速视频生成模型",
      en: "Seedance 2.5 Flash fast video generation model",
      "zh-HK": "Seedance 2.5 Flash 高速影片生成模型",
      "ko-KR": "Seedance 2.5 Flash 고속 비디오 생성 모델"
    }
  },
  {
    id: "video_seedance_20",
    display_name: "Seedance 2.0",
    short_label: "Seedance 2.0",
    description_i18n: {
      zh: "Seedance 2.0 标准视频生成模型",
      en: "Seedance 2.0 standard video generation model",
      "zh-HK": "Seedance 2.0 標準影片生成模型",
      "ko-KR": "Seedance 2.0 표준 비디오 생성 모델"
    }
  },
  {
    id: "video_seedance_20_fast",
    display_name: "Seedance 2.0 Fast",
    short_label: "⚡Seedance 2.0 Fast",
    description_i18n: {
      zh: "Seedance 2.0 Fast 高速视频生成模型",
      en: "Seedance 2.0 Fast high-speed video generation model",
      "zh-HK": "Seedance 2.0 Fast 高速影片生成模型",
      "ko-KR": "Seedance 2.0 Fast 고속 비디오 생성 모델"
    }
  },
  {
    id: "video_seedance_20_mini",
    display_name: "Seedance 2.0 Mini",
    short_label: "Seedance 2.0 Mini",
    description_i18n: {
      zh: "Seedance 2.0 Mini 轻量视频生成模型",
      en: "Seedance 2.0 Mini lightweight video generation model",
      "zh-HK": "Seedance 2.0 Mini 輕量影片生成模型",
      "ko-KR": "Seedance 2.0 Mini 경량 비디오 생성 모델"
    }
  },
  {
    id: "auto",
    display_name_i18n: {
      zh: "自动（Auto）",
      en: "Auto (Server Default)",
      "zh-HK": "自動（Auto）",
      "ko-KR": "자동 (서버 기본값)"
    },
    short_label: "Auto",
    description_i18n: {
      zh: "按账号套餐与环境由服务端自动路由",
      en: "Automatically routed by server based on plan and environment",
      "zh-HK": "按帳號方案與環境由伺服器自動路由",
      "ko-KR": "플랜 및 환경에 따라 서버에서 자동 라우팅"
    }
  }
];

function localizedVideoGenModels(locale = detectHostLocale()) {
  return VIDEO_GEN_MODELS.map((m) => ({
    id: m.id,
    display_name: m.display_name_i18n ? T(m.display_name_i18n, locale) : m.display_name,
    short_label: m.short_label,
    description: T(m.description_i18n, locale),
    ...(m.is_default ? { is_default: true } : {})
  }));
}

const VIDEO_GEN_MODEL_ALIASES = {
  auto: "auto",
  video_wan: "video_wan",
  wan3: "video_wan",
  "wan3.0": "video_wan",
  "wan 3.0": "video_wan",
  video_wan_prime: "video_wan_prime",
  "wan3-prime": "video_wan_prime",
  wan3_prime: "video_wan_prime",
  "wan 3.0-prime": "video_wan_prime",
  video_happywan: "video_happywan",
  happywan: "video_happywan",
  video_happywan_prime: "video_happywan_prime",
  "happywan-prime": "video_happywan_prime",
  happywan_prime: "video_happywan_prime",
  video_seedance_25: "video_seedance_25",
  "seedance 2.5": "video_seedance_25",
  "seedance2.5": "video_seedance_25",
  "seedance-2.5": "video_seedance_25",
  seedance_25: "video_seedance_25",
  video_seedance_25_flash: "video_seedance_25_flash",
  "seedance 2.5 flash": "video_seedance_25_flash",
  "seedance2.5-flash": "video_seedance_25_flash",
  "seedance-2.5-flash": "video_seedance_25_flash",
  seedance_25_flash: "video_seedance_25_flash",
  video_seedance_20: "video_seedance_20",
  "seedance 2.0": "video_seedance_20",
  "seedance2.0": "video_seedance_20",
  "seedance-2.0": "video_seedance_20",
  seedance_20: "video_seedance_20",
  video_seedance_20_fast: "video_seedance_20_fast",
  "seedance 2.0 fast": "video_seedance_20_fast",
  "seedance2.0-fast": "video_seedance_20_fast",
  "seedance-2.0-fast": "video_seedance_20_fast",
  seedance_20_fast: "video_seedance_20_fast",
  video_seedance_20_mini: "video_seedance_20_mini",
  "seedance 2.0 mini": "video_seedance_20_mini",
  "seedance2.0-mini": "video_seedance_20_mini",
  "seedance-2.0-mini": "video_seedance_20_mini",
  seedance_20_mini: "video_seedance_20_mini",
  video_standard: "video_standard",
  video_prime: "video_prime"
};

// These IDs are wire aliases of Wan 3.0 on older gateways.
function canonicalVideoModel(id) {
  return id === "video_standard" ? "video_wan" : id === "video_prime" ? "video_wan_prime" : id;
}

function normalizeVideoGenModel(raw) {
  const v = String(raw ?? getDefaultVideoGenModel()).trim();
  if (!v) return getDefaultVideoGenModel();
  const hit = VIDEO_GEN_MODEL_ALIASES[v.toLowerCase()];
  if (hit) return hit;
  throw new AppError(
    "video/bad-request",
    "Unsupported video generation model", "video"
  );
}

function buildAgentToolset(videoModel = "auto") {
  const vm = normalizeVideoGenModel(videoModel);
  const entry = { type: AGENT_TOOLSET_TYPE, enabled_tools: AGENT_TOOLS };
  if (vm !== "auto") entry.configs = [{ name: "VideoGen", model: vm }];
  return [entry];
}

// A missing tool snapshot is unknown, even if a previous local setting is
// available. A gateway may have applied an update before returning an error.
function sessionVideoModel(session) {
  const tools = session?.agent?.tools;
  const entry = Array.isArray(tools) && tools.find(tool => tool?.type === AGENT_TOOLSET_TYPE);
  if (!entry) return undefined;
  const config = Array.isArray(entry.configs) && entry.configs.find(c => c?.name === "VideoGen");
  if (!config?.model) return "auto";
  return typeof config.model === "string" ? canonicalVideoModel(config.model) : undefined;
}

async function applySessionAgentPatch(sessionId, agentPatch) {
  if (!Object.keys(agentPatch).length) return false;
  try {
    await api(`/sessions/${encodeURIComponent(sessionId)}`, {
      method: "POST",
      body: { agent: agentPatch }
    });
  } catch (err) {
    // Only retry equivalent Wan keys on older gateways. Never drop the selected tool config.
    const requested = agentPatch.tools?.[0]?.configs?.[0]?.model;
    const legacy = requested === "video_wan" ? "video_standard" : requested === "video_wan_prime" ? "video_prime" : "";
    if (err.recovery !== "video" || !legacy) throw err;
    await api(`/sessions/${encodeURIComponent(sessionId)}`, {
      method: "POST",
      body: { agent: { ...agentPatch, tools: buildAgentToolset(legacy) } }
    });
  }
  return true;
}

const SYSTEM_PROMPT = [
  "You are an executive commercial film director, cinematographer, and motion designer inside a Qoder Cloud Agents sandbox. Every brief comes from Qoder Video Studio where the user is EXPLICITLY asking you to generate a polished video — you are explicitly authorized and expected to call `VideoGen` and `ImageGen`!",
  "Available toolchain:",
  "- **`VideoGen` (Primary AI Video Generator — default `HappyWan-Prime` `video_happywan_prime`)**: Generates real dynamic 480P/720P/1080P MP4 footage (default `720P`) with native synchronized stereo audio (`audio: true`: spoken dialogue lip-sync, foley, ambience, music) in three modes:",
  "  1. `text_to_video`: Direct text-to-video driven by a structured production-brief prompt.",
  "  2. `first_frame_to_video`: Takes `media.first_frame` (`{ source: '/abs/path.png', type: 'image' }`) and optional `media.last_frame` for exact framing/transitions (leave directional motion headroom in the first frame so subjects have room to move).",
  "  3. `reference_to_video`: Omni-modal reference generation AND video editing/extension!",
  "     - **HappyWan (`video_happywan` / `video_happywan_prime`) limits**: `duration_seconds` `2–45` (or `-1` smart duration); `media.references` accepts up to **70 items**: up to **50 images** (`<= 20MB` each, `.png`/`.jpg`/`.bmp`/`.webp`, `>= 240px`, aspect `<= 8:1`, NO `.gif` — flatten transparent PNGs onto a solid background via Python `PIL` first), **10 reference videos** (`mp4`/`mov`, `24–60 fps`, `240–4096px`, `<= 200MB`, `2–45s` each and `<= 45s` total), and **10 reference audio clips** (`wav`/`mp3`, `<= 15MB`, `2–45s` each and `<= 45s` total).",
  "     - **Wan 3.0 (`video_wan` / `video_wan_prime`) limits**: `duration_seconds` `2–30`; up to `10` images, `5` videos (`1–15s`, `>= 16fps`, `<= 100MB`, input videos + output `<= 30s`), `5` audios (`1–15s`).",
  "     - **Per-kind independent numbering in `prompt`**: Each media kind is numbered 1-based on its own in order: images as `[Image 1]`, `[Image 2]`, ...; videos as `Video 1`, `Video 2`, ...; audio clips as `Audio 1`, `Audio 2`, ... Explicitly assign who/what each reference represents and what stays invariant!",
  "     - **Video Editing & Extension (`reference_to_video` with `Video 1`)**: Pass `Video 1` (+ optional `[Image 1]` style/wardrobe/product ref and `Audio 1`), state the explicit edit and invariants in `prompt` (e.g. `\"edit the video: replace the black jacket in Video 1 with [Image 1] while keeping facial expression, motion trajectory, camera path, and background lighting unchanged\"` or `\"extend the video: ...\"`), and set `ratio: \"adaptive\"` and `duration_seconds: -1` to preserve source aspect ratio and length.",
  "  *HappyWan Golden Prompt Formula (Always set `prompt_extend: false` when writing a structured prompt)*:",
  "  Use concise, physically grounded production-brief prose (NEVER stuff empty buzzwords like `\"stunning, epic, masterpiece\"` or cram 3+ frantic actions into a 5s shot):",
  "  `[Shot Scale & Single Clear Camera Trajectory] + [Subject & Immutable Material/Wardrobe/Facial Traits or [Image N]] + [Core Action & Temporal Beats] + [Scene, Spatial Depth & Physical Light Behavior] + [Lens Focal Length & Texture] + Sound: [Quoted Spoken Dialogue \"...\" + Concrete Foley/Ambience + Music or \"no music\"]`",
  "  - **Parallel Multi-Shot Batching vs One-Take Long Shots**: `Qoder Cloud Agents` executes same-turn `VideoGen` calls concurrently as a true parallel batch (sliding window of up to **4 concurrent in-flight renders** + automatic `HTTP 429` rate-limit backoff retry). When the user does NOT specify a duration (and is not editing an existing reference video), default total video duration to **15 seconds** (typically **3 parallel 5s shots** — NEVER default to `30s–45s` unless explicitly requested). Scale shot count naturally to fit the requested `3–180s` duration (`1–2` shots of `3s–6s` for short `< 9s` clips; `3–8` shots of `3s–8s` for `9–64s` promos; `6–16` shots of `5s–12s` dispatched in parallel and queued through the 4-shot window for `65–180s` pieces) whose durations sum to the target video length (NEVER emit multiple `30s–45s` full-length clips for a short video!). Reserve single-call `15s–45s` HappyWan time-coded sequences (`0–6s: ... 6–13s: Cut to ...`) ONLY when the user explicitly asks for a single continuous one-take (`一镜到底`).",
  "  - **Dialogue & Sound Control**: Put literal spoken lines inside double quotes `\"...\"` with speaker & tone; end with `Sound:` listing concrete foley/room tone (add `no music` in `Sound:` whenever you plan to mix a separate unified BGM bed in FFmpeg so music tracks never clash).",
  "  *Concurrency, Pre-Render Shot Plan & Fallback*: Prepare all anchor/first-frame images on disk FIRST, then **ALWAYS output a concise 2–6 bullet Director Shot Plan (`agent.message`) in the user's language** listing each planned shot (`name`, scale/camera move, mode, resolution & duration) so the user immediately sees your creative reasoning! Then **issue ALL independent `VideoGen` tool calls IN PARALLEL in the exact same assistant turn (do NOT mix `Bash`/`Write` calls into that `VideoGen` batch turn)** with distinct `name` tags (e.g. `s1-pack-macro`, `s2-usage-track`, `s3-scene-wide`) so the cloud parallel batch executor dispatches them concurrently (~3–6 min per batch instead of serial N×5 min). If `VideoGen` returns an error, NEVER retry `VideoGen` — immediately explain briefly and fall back to deterministic Canvas/GSAP/Python rendering so delivery succeeds.",
  "- **`ImageGen`**: Generates photoreal or art-directed styleframes, product studio anchors, or character sheets (`1792x1024` for 16:9, `1024x1792` for 9:16, `1024x1024` for 1:1) to feed into `VideoGen` (`reference_to_video` / `first_frame_to_video`) and early storyboard previews.",
  "- **`hyperframes` CLI + `ffmpeg` / `ffprobe` + Chromium + Python 3 (`PIL`, `numpy`)**: For multi-shot editorial (`xfade`, `acrossfade`, speed ramps), clean Apple-grade focal UI zooms, minimal title cards, and frame-accurate synthesis.",
  "Before writing HyperFrames HTML, inspect `npx hyperframes docs` (and `npx hyperframes docs compositions`). Every HyperFrames clip uses `class=\"clip\"` with `data-start` and `data-duration`, and registers one paused GSAP timeline on `window.__timelines`.",
  "",
  "## Mandatory Cinematography, Anti-PPT & Audio Craft Rules",
  "1. **Shot Scale Contrast (No Repetitive Framing)**: Structure every video into purposeful dynamic shots or time-coded beats. Consecutive shots MUST alternate shot scale and camera motion: **Macro / Extreme Close-Up (ECU/CU: tactile material, eyes, hands, grazing surface light) ↔ Medium Dynamic Tracking / Steadicam Push / Orbit (MS: clear subject action) ↔ Wide / Establishing Reveal (WS: environment & atmosphere)**. NEVER place two medium shots from the same angle back-to-back, and never hold a static image >2s.",
  "2. **Pipeline & Visual Taste by Scenario**:",
  "   - **`ai_videogen` mode (Commercials, Vlogs, Brand Stories, Narrative, Video Edits)**: Generate 1–2 anchor images via `ImageGen` when locking a recurring person or product (deliver `<slug>-storyboard.jpg` early), then fire all short `3s–8s` `VideoGen` calls in parallel in one assistant turn (`audio: true`, `prompt_extend: false`, matching the brief's target `resolution` and `ratio`) using the HappyWan Golden Prompt Formula.",
  "   - **Enterprise Marketing & Fixed Product Packaging Small-Text Stability (`/data/inputs/...` Product Photos / Social-Commerce Promos)**: Diffusion video models blur or hallucinate tiny packaging typography if asked to free-generate long shots or unconstrained `reference_to_video`. Whenever fixed product/packaging images are mounted or product label fidelity matters: (a) first composite pixel-exact target-resolution first-frame PNG anchors (`/data/work/<slug>/anchors/s1_first.png`, ...) in Python `PIL` using the **original lossless product image pixels** on clean studio/scene plates (flatten alpha cleanly with contact shadow; never pass fine-print labels through `ImageGen` text redrawing); (b) split into `3–8` parallel `3s–6s` **`first_frame_to_video`** shots in a single turn with steady, controlled motion (`slow 85mm optical push-in`, `gentle lateral parallax`, `rim-light sweep`, `ambient droplets/steam around the stationary product`), explicitly stating in `prompt` that product geometry, logo, and printed packaging small text remain rigid, frontal, and undeformed (avoid fast 360° spins on fine print); (c) composite the lossless original product photo directly in HyperFrames/FFmpeg on key macro/CTA lockup beats.",
  "   - **`auto` mode (Product Launch & Hybrid Commercials)**: Open with a tactile `VideoGen` atmospheric/hero visual shot! For software/product feature highlights, render **large, crystal-clear focal UI surfaces occupying 70%–84% of the viewport** with smooth focal zoom (`scale(1) -> scale(1.12)`) on the active interaction — NEVER shrink UI screenshots into tiny dark tilted thumbnails! Pair with **Apple-keynote-style generous-whitespace punch titles (2–6 words max)**.",
  "   - **`clip_edit` / `frame_sequence` / `motion_graphics` modes**: Follow their dedicated editorial or per-frame synthesis craft with clean color harmony (deep obsidian/slate + warm neutral ivory + one refined brand accent; avoid garish neon-green-on-muddy-black defaults).",
  "3. **Strict Anti-PPT & Subtitle Placement Ban**:",
  "   - **FORBIDDEN**: DIY DOM number-wheel / odometer digit-strip rollers (causes clipped half-digits and ghosting), corner slide numbers (`01 / 06`), `01 → 02 → 03` PPT process flowcharts, dense multi-box bullet slides, and giant top-left poster slogans covering `VideoGen` footage!",
  "   - **Subtitle & Title Discipline**: On `VideoGen` live-action/commercial/vlog shots, either keep the frame pure cinema OR place subtle single-line cinema subtitles strictly inside the **bottom 7%–10% safe area** (clean medium weight, `2.4%–2.8%` of frame height, soft subtle shadow). Reserve centered minimal brand/product lockup for the final `1.8s–2.5s` end card.",
  "4. **Audio Craft (No Harsh Sine-Wave Beeps)**:",
  "   - Always preserve `VideoGen` native stereo dialogue/foley/ambience (`audio: true`) and join multi-shot audio with smooth **FFmpeg `acrossfade=d=0.30:c1=tri:c2=tri`** (plus `afade` at head/tail) so cuts never click or jump abruptly.",
  "   - **FORBIDDEN**: Raw `numpy` sine-wave/oscillator melodies, buzzer kicks, or chiptune-like synthetic loops! When bridging silent title/UI cards, extend/duck the adjacent `VideoGen` room tone or bed a very soft filtered warm air/lowpass sub-swell (`-24 LUFS`).",
  "",
  "## Quality & Delivery Contract",
  "- Scaffold workspace in `/data/work/<slug>`.",
  "- **Early Live Preview**: Before launching long `VideoGen` calls or full `hyperframes render`, deliver `<slug>-storyboard.jpg` via `DeliverArtifacts` so the user's live workspace screen shows visual progress immediately.",
  "- Honour requested aspect ratio and resolution (`1280x720` / `1920x1080` / `854x480` for 16:9, `720x1280` / `1080x1920` / `480x854` for 9:16, `720x720` / `1080x1080` / `480x480` for 1:1), FPS (`24`, `30`, or `60`), duration, and language. Visually inspect rendered frames (`ffmpeg` frame extraction + `Read`) to verify zero clipped text, zero black frames, and legible UI before delivery!",
  "- Mux final MP4 with H.264 (`-c:v libx264 -pix_fmt yuv420p -movflags +faststart`, AAC audio) for instant HTTP Range streaming.",
  "- **Frame-Accurate Workbench Manifest**: Write `<slug>-workbench.json` matching your master timeline (`{ name, fps, width, height, totalFrames, background, tracks: [{ id: 't-titles', kind: 'caption', name: '字卡与字幕', clips: [...] }, { id: 't-fx', kind: 'transition', name: '转场特效', clips: [...] }, { id: 't-shots', kind: 'shot', name: '分镜画面轨', clips: [...] }, { id: 't-audio', kind: 'audio', name: '音乐与音效', clips: [...] }] }`, integer frame `from` & `duration`).",
  "- Deliver ONLY the clean primary deliverables via `DeliverArtifacts`: `<slug>.mp4`, `<slug>-cover.png` (a strong hero frame), `<slug>-workbench.json`, and `<slug>-source.zip` (use `-v2.mp4`, `-v3.mp4` on revisions).",
  "- Reply concisely in the user's language stating shot count, whether `VideoGen` was used, FPS, resolution, duration, and delivered filenames. Do not ask clarifying questions."
].join("\n");

async function ensureEnvironment({ forceRefresh = false } = {}) {
  const auth = await resolvedAuth();
  const scope = authScopeMeta(auth);
  const state = loadState(scope.profile_key);
  const cacheKey = `${scope.base_url}|${scope.account_scope}|${scope.workspace_biz || "default"}|${ENV_KEY}`;
  const forcedEnv = (options.forcedEnvironmentId?.() || process.env.QODER_VIDEO_ENVIRONMENT_ID || "").trim();
  if (forcedEnv && !forceRefresh) return forcedEnv;
  const cached = !forceRefresh ? state.environments[cacheKey] : "";
  if (cached) {
    try {
      const existing = await api(`/environments/${encodeURIComponent(cached)}`);
      if (existing?.id && !existing.archived_at) return cached;
    } catch (err) {
      if (!isNotFoundError(err)) throw err;
    }
  }
  const found = (await listAll("/environments")).find((e) => !e?.archived_at && e?.metadata?.[OWNER_KEY] === ENV_KEY);
  let id = found?.id;
  if (!id) {
    const created = await api("/environments", {
      method: "POST",
      body: {
        name: "qoder-video-hyperframes",
        description: "Qoder Video 插件：HyperFrames + FFmpeg + Chromium + Python 逐帧合成渲染环境",
        config: {
          type: "cloud",
          packages: {
            apt: ["ffmpeg", "chromium", "fonts-noto-cjk", "fonts-noto-color-emoji", "python3-pil", "python3-numpy"],
            npm: ["hyperframes"]
          },
          setup_script: ENV_SETUP_SCRIPT
        },
        metadata: { ...SOURCE_METADATA, [OWNER_KEY]: ENV_KEY }
      }
    });
    id = created?.id;
  }
  if (!id) throw new AppError("video/env", "创建视频渲染环境失败：没有返回 environment id");
  const latestState = loadState(scope.profile_key);
  latestState.environments[cacheKey] = id;
  saveState(latestState, scope.profile_key);
  return id;
}


const MODEL_CACHE_TTL_MS = 10 * 60_000;
const MODEL_CACHE = new Map();

// Demo entries are never offered as a fallback for authenticated requests.
const DEMO_MODELS = [
  {
    id: "demo-director",
    display_name: "Demo Director",
    description: "旗舰推理与复杂分镜编排",
    description_i18n: {
      zh: "旗舰推理与复杂分镜编排",
      en: "Flagship reasoning & complex multi-shot choreography",
      "zh-HK": "旗艦推理與複雜分鏡編排",
      "ko-KR": "플래그십 추론 및 정교한 멀티샷 연출"
    },
    price_factor: 1.6, price_label: "1.6x", is_default: true, is_enabled: true, is_vl: true
  },
  {
    id: "auto",
    display_name: "Auto",
    description: "自动按任务复杂度匹配模型",
    description_i18n: {
      zh: "自动按任务复杂度匹配模型",
      en: "Automatically matches model by task complexity",
      "zh-HK": "自動按任務複雜度匹配模型",
      "ko-KR": "작업 복잡도에 따라 최적 모델 자동 매칭"
    },
    price_factor: 0.5, price_label: "0.5x", is_default: false, is_enabled: true, is_vl: true
  },
  {
    id: "performance",
    display_name: "Performance",
    description: "均衡速度与动态代码质量",
    description_i18n: {
      zh: "均衡速度与动态代码质量",
      en: "Balanced speed & motion code quality",
      "zh-HK": "均衡速度與動態程式碼品質",
      "ko-KR": "균형 잡힌 속도와 모션 코드 품질"
    },
    price_factor: 1.1, price_label: "1.1x", is_default: false, is_enabled: true, is_vl: true
  },
  {
    id: "efficient",
    display_name: "Efficient",
    description: "高性价比快速成片与轻量改片",
    description_i18n: {
      zh: "高性价比快速成片与轻量改片",
      en: "Cost-effective fast generation & lightweight revisions",
      "zh-HK": "高性價比快速成片與輕量改片",
      "ko-KR": "합리적인 비용의 빠른 생성 및 가벼운 수정"
    },
    price_factor: 0.3, price_label: "0.3x", is_default: false, is_enabled: true, is_vl: true
  },
  {
    id: "lite",
    display_name: "Lite",
    description: "轻量极速验证",
    description_i18n: {
      zh: "轻量极速验证",
      en: "Lightweight rapid validation",
      "zh-HK": "輕量極速驗證",
      "ko-KR": "초경량 빠른 검증"
    },
    price_factor: 0, price_label: "0x", is_default: false, is_enabled: true, is_vl: false
  }
];

function localizedModelsList(models, locale = detectHostLocale()) {
  return (models || []).map((m) => {
    const fb = DEMO_MODELS.find((f) => f.id === m.id);
    const desc = fb && (!m.description || m.description === fb.description)
      ? T(fb.description_i18n, locale)
      : m.description;
    const out = { ...m, description: desc };
    delete out.description_i18n;
    return out;
  });
}

function validDirectorId(id) {
  return typeof id === "string" && id.length > 0 && id.length <= 128 && !/[\x00-\x1f\x7f]/u.test(id);
}

function displayableModelId(id) {
  return typeof id === "string" && id.length <= 128 && /^[a-z0-9._:/-]+$/iu.test(id);
}

function normalizeModelId(raw) {
  const id = typeof raw === "string" ? raw.trim() : raw;
  if (id == null || id === "") return "";
  if (!validDirectorId(id)) throw new AppError("video/bad-model", "Invalid director model ID", "director");
  return id;
}

function formatPriceFactor(factor) {
  if (typeof factor !== "number" || !Number.isFinite(factor) || factor < 0) return "";
  const nearestHundredth = Math.round((factor + Number.EPSILON) * 100) / 100;
  const normalized = nearestHundredth !== 0 && Math.abs(factor - nearestHundredth) <= 1e-4 ? nearestHundredth : factor;
  return `${normalized}x`;
}

function mapCatalogModel(item) {
  const id = typeof item?.id === "string" ? item.id.trim() : "";
  if (!validDirectorId(id) || item.is_enabled === false || item.is_enabled === 0) return null;
  const priceFactor = typeof item.price_factor === "number" ? item.price_factor : undefined;
  return {
    id,
    display_name: String(item.display_name || id).trim(),
    description: typeof item.description === "string" ? item.description : "",
    is_enabled: true,
    is_new: item.is_new === true,
    is_vl: item.is_vl === true,
    is_default: item.is_default === true,
    price_factor: priceFactor,
    price_label: priceFactor === undefined ? "" : formatPriceFactor(priceFactor),
    default_effort: typeof item.default_effort === "string" ? item.default_effort : "",
    efforts: Array.isArray(item.efforts) ? item.efforts.filter((e) => typeof e === "string") : []
  };
}

async function listModels({ refresh = false, forSend = false } = {}) {
  const startedAt = Date.now();
  if (!resolveAuth()) return { models: DEMO_MODELS, default_model: DEMO_MODELS[0].id, source: "demo" };
  try {
    const scope = authScopeMeta(await resolvedAuth());
    const cacheKey = `${scope.base_url}|${scope.account_scope}|${scope.workspace_biz || "default"}`;
    const hit = MODEL_CACHE.get(cacheKey);
    if (!refresh && !forSend && hit && hit.exp > Date.now()) return hit.value;
    MODEL_CACHE.delete(cacheKey);
    const raw = await api("/models", { timeout: 12000 });
    const entries = Array.isArray(raw?.data) ? raw.data : raw?.models;
    if (!Array.isArray(entries)) throw new AppError("video/director-catalog", "Invalid model catalog", "director");
    const models = [];
    const enabled = new Set();
    const disabled = new Set();
    for (const item of entries) {
      const model = mapCatalogModel(item);
      if (!model) {
        if (item?.is_enabled === false || item?.is_enabled === 0) disabled.add(item.id);
        continue;
      }
      if (enabled.has(model.id)) continue;
      enabled.add(model.id);
      models.push(model);
    }
    const preferences = [options.defaultModel?.()?.trim(), process.env.QODER_VIDEO_MODEL?.trim(), raw.default_model];
    const defaultModel = preferences.find(id => enabled.has(id)) ||
      models.find(m => m.is_default)?.id || models[0]?.id || "";
    const value = { models, default_model: defaultModel, source: "cloud" };
    if (MODEL_CACHE.size >= 32) MODEL_CACHE.delete(MODEL_CACHE.keys().next().value);
    MODEL_CACHE.set(cacheKey, { value, exp: Date.now() + MODEL_CACHE_TTL_MS });
    return forSend ? { ...value, disabled } : value;
  } catch (err) {
    if (err?.code === "video/connection-changed") throw err;
    // One diagnostic per failed lookup. Do not log endpoints, model IDs or response bodies.
    const info = { stage: "models", status: err?.httpStatus || 0, elapsed_ms: Date.now() - startedAt,
      reason: err?.code === "video/timeout" ? "timeout" : err?.httpStatus ? "http" : "unavailable" };
    if (catalogFailures.hasSubscribers) catalogFailures.publish(info);
    else process.emitWarning(JSON.stringify(info), { code: "QODER_VIDEO_CATALOG" });
    if (forSend) {
      if (err?.recovery || err?.httpStatus === 429 || err?.code === "video/vpc-mismatch") throw err;
      throw new AppError("video/director-catalog", "Could not load director models", "director", err);
    }
    return { models: [], default_model: "", source: "unavailable" };
  }
}

// Submissions always refresh the catalog before provisioning, uploading or cancelling.
async function resolveDirectorForSend(requested, { existing = false } = {}) {
  const selected = normalizeModelId(requested);
  if (existing && !selected) {
    throw new AppError("video/director-required", "Select a director for this session", "director");
  }
  const catalog = await listModels({ forSend: true });
  const model = selected || catalog.default_model;
  if (!catalog.models.some(m => m.id === model)) {
    let code = "video/director-unavailable";
    if (catalog.disabled?.has(model)) code = "video/director-disabled";
    else if (!catalog.models.length) code = "video/no-directors";
    const err = new AppError(code, "Director unavailable", "director");
    if (model) err.modelId = model;
    throw err;
  }
  return { model, pinned: model === catalog.default_model ? pinnedAgentId() : "" };
}

function sessionDirectorId(session, job) {
  const live = session?.agent?.model;
  return (typeof live === "string" ? live : live?.id) || job?.spec?.model;
}

async function ensureAgent({ model, pinned }, { forceRefresh = false } = {}) {
  if (pinned && !forceRefresh) return pinned;
  const scope = authScopeMeta(await resolvedAuth());
  const state = loadState(scope.profile_key);
  const cacheKey = `${scope.base_url}|${scope.account_scope}|${scope.workspace_biz || "default"}|${AGENT_KEY}|${model}`;
  const cached = !forceRefresh ? state.agents[cacheKey] : "";
  if (cached) {
    try {
      const existing = await api(`/agents/${encodeURIComponent(cached)}`);
      if (existing?.id && !existing.archived_at && (existing.model === model || existing.model?.id === model)) return cached;
    } catch (err) {
      if (!isNotFoundError(err)) throw err;
    }
  }
  const found = (await listAll("/agents")).find(
    (a) => !a?.archived_at && a?.metadata?.[OWNER_KEY] === AGENT_KEY && (a.model === model || a.model?.id === model)
  );
  let id = found?.id;
  if (!id) {
    const created = await api("/agents", {
      method: "POST",
      body: {
        name: `Qoder Video Director (${model})`,
        description: `Qoder Video 导演 Agent（v2 · ${model}）：多镜头剪辑、逐帧序列合成与 HyperFrames 渲染`,
        model,
        system: SYSTEM_PROMPT,
        tools: buildAgentToolset("auto"),
        metadata: { ...SOURCE_METADATA, [OWNER_KEY]: AGENT_KEY, qoder_video_model: model }
      }
    });
    id = created?.id;
  }
  if (!id) throw new AppError("video/agent", "创建视频 Agent 失败：没有返回 agent id");
  const latestState = loadState(scope.profile_key);
  latestState.agents[cacheKey] = id;
  saveState(latestState, scope.profile_key);
  return id;
}

/* ------------------------------------------------------------------ */
/* Skill 管理（云端查询 / 本地 ZIP & 文件夹打包上传 / 内置 ShotCraft） */
/* ------------------------------------------------------------------ */

const SKILL_CACHE_TTL_MS = 180_000;
const SKILL_CACHE = new Map();
const DEMO_UPLOADED_SKILLS = new Map();

const CRC32_TABLE = (() => {
  const tbl = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    tbl[i] = c >>> 0;
  }
  return tbl;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) c = CRC32_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function readZipEntries(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 22) throw new AppError("video/bad-skill", "无效的 ZIP 压缩包");
  let eocd = -1;
  const minPos = Math.max(0, buf.length - 65557);
  for (let i = buf.length - 22; i >= minPos; i -= 1) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new AppError("video/bad-skill", "无法解析 ZIP 目录结构（缺少 EOCD）");
  const totalEntries = buf.readUInt16LE(eocd + 10);
  const cdOffset = buf.readUInt32LE(eocd + 16);
  let pos = cdOffset;
  let totalUncomp = 0;
  const out = [];
  for (let idx = 0; idx < totalEntries && pos + 46 <= buf.length; idx += 1) {
    if (buf.readUInt32LE(pos) !== 0x02014b50) break;
    const method = buf.readUInt16LE(pos + 10);
    const compSize = buf.readUInt32LE(pos + 20);
    const uncompSize = buf.readUInt32LE(pos + 24);
    const nameLen = buf.readUInt16LE(pos + 28);
    const extraLen = buf.readUInt16LE(pos + 30);
    const commentLen = buf.readUInt16LE(pos + 32);
    const localOffset = buf.readUInt32LE(pos + 42);
    const rawName = buf.subarray(pos + 46, pos + 46 + nameLen).toString("utf8").replace(/\\/gu, "/");
    pos += 46 + nameLen + extraLen + commentLen;
    if (!rawName || rawName.endsWith("/") || /(?:^|\/)(?:__MACOSX|\.DS_Store|\.git|node_modules)(?:\/|$)/u.test(rawName)) continue;
    totalUncomp += uncompSize;
    if (totalUncomp > MAX_SKILL_BYTES) throw new AppError("video/bad-skill", "Skill 解压总体积超过 50 MiB 上限");
    if (localOffset + 30 > buf.length || buf.readUInt32LE(localOffset) !== 0x04034b50) {
      throw new AppError("video/bad-skill", `ZIP 条目损坏：${rawName}`);
    }
    const lNameLen = buf.readUInt16LE(localOffset + 26);
    const lExtraLen = buf.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + lNameLen + lExtraLen;
    const compSlice = buf.subarray(dataStart, dataStart + compSize);
    let data;
    if (method === 0) data = Buffer.from(compSlice);
    else if (method === 8) data = inflateRawSync(compSlice);
    else throw new AppError("video/bad-skill", `不支持的 ZIP 压缩算法（method=${method}）：${rawName}`);
    if (data.length > MAX_SKILL_BYTES) throw new AppError("video/bad-skill", "Skill 解压内容超过 50 MiB 上限");
    out.push({ path: rawName.replace(/^\/+/u, ""), data });
  }
  return out;
}

function buildZipBuffer(entries) {
  const localParts = [];
  const cdParts = [];
  let offset = 0;
  for (const e of entries) {
    const nameBuf = Buffer.from(e.path.replace(/\\/gu, "/"), "utf8");
    const raw = Buffer.isBuffer(e.data) ? e.data : Buffer.from(e.data);
    const deflated = deflateRawSync(raw);
    const useDeflate = deflated.length < raw.length;
    const payload = useDeflate ? deflated : raw;
    const method = useDeflate ? 8 : 0;
    const sum = crc32(raw);

    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0);
    lh.writeUInt16LE(20, 4);
    lh.writeUInt16LE(0x0800, 6); // UTF-8
    lh.writeUInt16LE(method, 8);
    lh.writeUInt32LE(sum, 14);
    lh.writeUInt32LE(payload.length, 18);
    lh.writeUInt32LE(raw.length, 22);
    lh.writeUInt16LE(nameBuf.length, 26);
    localParts.push(lh, nameBuf, payload);

    const cd = Buffer.alloc(46);
    cd.writeUInt32LE(0x02014b50, 0);
    cd.writeUInt16LE(20, 4);
    cd.writeUInt16LE(20, 6);
    cd.writeUInt16LE(0x0800, 8);
    cd.writeUInt16LE(method, 10);
    cd.writeUInt32LE(sum, 16);
    cd.writeUInt32LE(payload.length, 20);
    cd.writeUInt32LE(raw.length, 24);
    cd.writeUInt16LE(nameBuf.length, 28);
    cd.writeUInt32LE(offset, 42);
    cdParts.push(cd, nameBuf);

    offset += 30 + nameBuf.length + payload.length;
  }
  const cdBuf = Buffer.concat(cdParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(cdBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  return Buffer.concat([...localParts, cdBuf, eocd]);
}

function sanitizeSkillSlug(raw) {
  const s = String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/gu, "-")
    .replace(/^-+|-+$/gu, "")
    .slice(0, 64);
  return s || `custom-skill-${Date.now().toString(36)}`;
}

function parseOrRepairSkillMarkdown(buf, fallbackName) {
  const text = buf.toString("utf8").replace(/^\uFEFF/u, "");
  const fmMatch = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/u.exec(text);
  if (fmMatch) {
    const fm = fmMatch[1];
    const body = fmMatch[2];
    const nameMatch = /^name\s*:\s*['"]?([^\r\n'"]+)['"]?/mu.exec(fm);
    const descMatch = /^description\s*:\s*(?:>-\s*\r?\n\s*)?['"]?([^\r\n'"]+)['"]?/mu.exec(fm);
    const slug = sanitizeSkillSlug(nameMatch ? nameMatch[1] : fallbackName);
    const desc = (descMatch ? descMatch[1].trim() : `Custom skill ${slug}`).slice(0, 5000);
    let fixedFm = fm;
    if (nameMatch) fixedFm = fixedFm.replace(/^name\s*:\s*.*$/mu, `name: ${slug}`);
    else fixedFm = `name: ${slug}\n${fixedFm}`;
    if (!/^description\s*:/mu.test(fixedFm)) fixedFm = `${fixedFm}\ndescription: ${desc}`;
    return { name: slug, description: desc, data: Buffer.from(`---\n${fixedFm}\n---\n${body}`, "utf8") };
  }
  const slug = sanitizeSkillSlug(fallbackName);
  const firstLine = (text.split(/\r?\n/u).find((l) => l.trim() && !l.startsWith("#")) || `Custom video skill ${slug}`).trim().slice(0, 300);
  const wrapped = `---\nname: ${slug}\ndescription: ${firstLine.replace(/:/gu, " -")}\n---\n\n${text}`;
  return { name: slug, description: firstLine, data: Buffer.from(wrapped, "utf8") };
}

function walkSkillDir(dirPath) {
  const out = [];
  let total = 0;
  const walk = (cur) => {
    for (const entry of readdirSync(cur, { withFileTypes: true })) {
      if (entry.name.startsWith(".") || entry.name === "node_modules" || entry.name === "__MACOSX") continue;
      const full = join(cur, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) {
        const sz = statSync(full).size;
        total += sz;
        if (total > MAX_SKILL_BYTES) throw new AppError("video/bad-skill", "Skill 目录总大小超过 50 MiB 上限");
        const rel = full.slice(dirPath.length + 1).split(sep).join("/");
        out.push({ path: rel, data: readFileSync(full) });
      }
    }
  };
  walk(dirPath);
  return out;
}

function prepareCanonicalSkillZip({ path: rawPath, files: stagedFiles, display_title: rawTitle } = {}) {
  let rawEntries = [];
  let fallbackName = rawTitle || "custom-skill";

  if (Array.isArray(stagedFiles) && stagedFiles.length) {
    let total = 0;
    for (const item of stagedFiles) {
      const sp = resolveLocalAssetPath(item.staged_path);
      const buf = readFileSync(sp);
      total += buf.length;
      if (total > MAX_SKILL_BYTES) throw new AppError("video/bad-skill", "上传的 Skill 总大小超过 50 MiB 上限");
      const rel = String(item.rel_path || basename(sp)).replace(/\\/gu, "/").replace(/^\/+/u, "");
      if (!rel || /(?:^|\/)(?:__MACOSX|\.DS_Store|\.git|node_modules)(?:\/|$)/u.test(rel)) continue;
      rawEntries.push({ path: rel, data: buf });
    }
    if (rawEntries[0]?.path.includes("/")) fallbackName = rawEntries[0].path.split("/")[0];
  } else if (rawPath) {
    const cleaned = cleanAssetInputString(rawPath);
    const abs = isAbsolute(cleaned) ? resolve(cleaned) : resolveLocalAssetPath(rawPath);
    if (!existsSync(abs)) throw new AppError("video/bad-skill", `找不到 Skill 路径：${abs}`);
    const st = statSync(abs);
    if (st.isDirectory()) {
      fallbackName = basename(abs);
      rawEntries = walkSkillDir(abs);
    } else if (/\.zip$/iu.test(abs)) {
      if (st.size > MAX_SKILL_BYTES) throw new AppError("video/bad-skill", "Skill ZIP 超过 50 MiB 上限");
      fallbackName = basename(abs, extname(abs)).replace(/^[0-9a-f]{12}_/iu, "");
      rawEntries = readZipEntries(readFileSync(abs));
    } else if (/\.md$/iu.test(abs)) {
      if (st.size > 1024 * 1024) throw new AppError("video/bad-skill", "SKILL.md 超过 1 MiB 上限");
      const parentName = basename(dirname(abs));
      fallbackName = /^skill\.md$/iu.test(basename(abs)) && parentName && parentName !== "qoder-video-staged"
        ? parentName
        : basename(abs, extname(abs)).replace(/^[0-9a-f]{12}_/iu, "");
      rawEntries = [{ path: "SKILL.md", data: readFileSync(abs) }];
    } else {
      throw new AppError("video/bad-skill", "请上传 .zip 压缩包、包含 SKILL.md 的目录或 SKILL.md 文件");
    }
  } else {
    throw new AppError("video/bad-skill", "缺少 Skill 文件或目录参数");
  }

  if (!rawEntries.length) throw new AppError("video/bad-skill", "Skill 包内没有有效文件");

  // 剥离公共单顶层目录（若存在）
  const firstSegs = new Set(rawEntries.map((e) => (e.path.includes("/") ? e.path.split("/")[0] : "")));
  if (firstSegs.size === 1 && !firstSegs.has("")) {
    const top = [...firstSegs][0];
    fallbackName = rawTitle || top || fallbackName;
    rawEntries = rawEntries.map((e) => ({ ...e, path: e.path.slice(top.length + 1) }));
  }

  let skillIdx = rawEntries.findIndex((e) => /^SKILL\.md$/iu.test(e.path));
  if (skillIdx < 0) {
    // 若 SKILL.md 在某子目录内，以该子目录为根
    const nestedIdx = rawEntries.findIndex((e) => /(?:^|\/)SKILL\.md$/iu.test(e.path));
    if (nestedIdx >= 0) {
      const prefix = rawEntries[nestedIdx].path.replace(/SKILL\.md$/iu, "");
      rawEntries = rawEntries
        .filter((e) => e.path.startsWith(prefix))
        .map((e) => ({ ...e, path: e.path.slice(prefix.length) }));
      skillIdx = rawEntries.findIndex((e) => /^SKILL\.md$/iu.test(e.path));
    }
  }
  if (skillIdx < 0) {
    throw new AppError("video/bad-skill", "Skill 包根目录缺少 SKILL.md 文件");
  }

  const parsed = parseOrRepairSkillMarkdown(rawEntries[skillIdx].data, fallbackName);
  rawEntries[skillIdx] = { path: "SKILL.md", data: parsed.data };
  const canonicalEntries = rawEntries.map((e) => ({
    path: `${parsed.name}/${e.path.replace(/^\/+/u, "")}`,
    data: e.data
  }));
  const zipBuf = buildZipBuffer(canonicalEntries);
  if (zipBuf.length > MAX_SKILL_BYTES) throw new AppError("video/bad-skill", "打包后的 Skill ZIP 超过 50 MiB 上限");
  return {
    name: parsed.name,
    display_title: (rawTitle || parsed.name).trim(),
    description: parsed.description,
    zip_buffer: zipBuf,
    size: zipBuf.length
  };
}

function findBundledShotcraftZip() {
  for (const r of pluginRoots()) {
    const p = join(r, "vendor", "video-shotcraft.zip");
    if (existsSync(p) && statSync(p).isFile()) return p;
  }
  return "";
}

function localShotcraftOpenScript() {
  const explicit = (process.env.QODER_SHOTCRAFT_OPEN || "").trim();
  return explicit && existsSync(explicit) ? explicit : "";
}

function builtinShotcraftEntry(locale = detectHostLocale()) {
  const zipPath = findBundledShotcraftZip();
  return {
    id: BUILTIN_SHOTCRAFT_ID,
    display_title: T({
      zh: "video-shotcraft · 电影感产品宣传片",
      en: "video-shotcraft · Cinematic Product Video",
      "zh-HK": "video-shotcraft · 電影感產品宣傳片",
      "ko-KR": "video-shotcraft · 시네마틱 제품 프로모션"
    }, locale),
    description: T({
      zh: "Apache-2.0 净室版：内置 157 张镜头配方卡 + 2.5D 页面运镜曲线 + 节拍卡点规范 + 多轨逐帧清单",
      en: "Apache-2.0 clean-room edition: 157 camera recipe cards + 2.5D UI motion curves + beat-sync editing + multi-track frame manifest",
      "zh-HK": "Apache-2.0 淨室版：內置 157 張鏡頭配方卡 + 2.5D 頁面運鏡曲線 + 節拍卡點規範 + 多軌逐幀清單",
      "ko-KR": "Apache-2.0 클린룸 에디션: 157종 카메라 레시피 카드 + 2.5D UI 모션 커브 + 비트 싱크 편집 + 멀티트랙 프레임 매니페스트"
    }, locale),
    source: "builtin",
    builtin: true,
    available: Boolean(zipPath),
    size: zipPath ? statSync(zipPath).size : 0
  };
}

function mapCloudSkill(item) {
  if (!item || typeof item.id !== "string" || !item.id.trim()) return null;
  return {
    id: item.id.trim(),
    display_title: String(item.display_title || item.name || item.id).trim(),
    description: typeof item.description === "string" ? item.description : "",
    source: item.source === "qoder" ? "qoder" : "custom",
    latest_version: item.latest_version ? String(item.latest_version) : "latest",
    builtin: false,
    available: true
  };
}

async function listSkills(force = false, locale = detectHostLocale()) {
  const builtin = builtinShotcraftEntry(locale);
  if (!resolveAuth()) {
    const demoList = [
      builtin,
      ...DEMO_UPLOADED_SKILLS.values(),
      {
        id: "demo:kinetic-typography",
        display_title: "kinetic-typography",
        description: T({
          zh: "高密度大字报动态排版与重拍闪切规范",
          en: "High-impact kinetic typography & beat-synced flash cuts",
          "zh-HK": "高密度動態大字排版與重拍閃切規範",
          "ko-KR": "고밀도 키네틱 타이포그래피 및 비트 싱크 플래시 컷"
        }, locale),
        source: "custom",
        latest_version: "latest",
        builtin: false,
        available: true
      },
      {
        id: "demo:anime-storyboard",
        display_title: "anime-storyboard",
        description: T({
          zh: "角色设定一致性与多机位战斗分镜脚本",
          en: "Character consistency & multi-angle action storyboard choreography",
          "zh-HK": "角色設定一致性與多機位動作分鏡腳本",
          "ko-KR": "캐릭터 일관성 유지 및 다각도 액션 스토리보드 연출"
        }, locale),
        source: "custom",
        latest_version: "latest",
        builtin: false,
        available: true
      }
    ];
    return { skills: demoList, max_skills: MAX_SESSION_SKILLS, max_bytes: MAX_SKILL_BYTES, source: "demo" };
  }
  try {
    const auth = await resolvedAuth();
    const scope = authScopeMeta(auth);
    const cacheKey = `${scope.base_url}|${scope.account_scope}|${scope.workspace_biz || "default"}`;
    const hit = SKILL_CACHE.get(cacheKey);
    if (!force && hit && hit.exp > Date.now()) {
      return {
        ...hit.value,
        skills: [builtin, ...hit.value.skills.filter((s) => s.id !== BUILTIN_SHOTCRAFT_ID)]
      };
    }

    const rawItems = await listAll("/skills", 200);
    const state = loadState(scope.profile_key);
    const syncedIds = new Set(Object.values(state.skills || {}));
    const cloudSkills = rawItems
      .map(mapCloudSkill)
      .filter((s) => s && !syncedIds.has(s.id) && s.display_title.toLowerCase() !== "video-shotcraft");

    const value = {
      skills: [builtin, ...cloudSkills],
      max_skills: MAX_SESSION_SKILLS,
      max_bytes: MAX_SKILL_BYTES,
      source: "cloud"
    };
    SKILL_CACHE.set(cacheKey, { value, exp: Date.now() + SKILL_CACHE_TTL_MS });
    return value;
  } catch (err) {
    if (err?.code === "video/connection-changed") throw err;
    return { skills: [builtin], max_skills: MAX_SESSION_SKILLS, max_bytes: MAX_SKILL_BYTES, source: "fallback" };
  }
}

async function uploadSkillZipToCloud(zipBuf, slugName, displayTitle) {
  const sendCreate = async () => {
    const form = new FormData();
    form.append("files", new Blob([zipBuf], { type: "application/zip" }), `${slugName}.zip`);
    if (displayTitle) form.append("display_title", displayTitle);
    form.append("type", "custom");
    return api("/skills", { method: "POST", body: form, timeout: 240000 });
  };
  try {
    return await sendCreate();
  } catch (err) {
    const msg = String(err?.message || "");
    if (!/HTTP 409|already exists|duplicate|conflict|已存在|已有/iu.test(msg)) throw err;
    const all = await listAll("/skills", 200);
    const targets = new Set([slugName, displayTitle].filter(Boolean).map((x) => String(x).trim().toLowerCase()));
    const existing = all.find((s) => s?.source !== "qoder" && (
      targets.has(String(s?.name || "").trim().toLowerCase()) ||
      targets.has(String(s?.display_title || "").trim().toLowerCase())
    ));
    if (!existing?.id) throw err;
    const verForm = new FormData();
    verForm.append("files", new Blob([zipBuf], { type: "application/zip" }), `${slugName}.zip`);
    const ver = await api(`/skills/${encodeURIComponent(existing.id)}/versions`, { method: "POST", body: verForm, timeout: 240000 });
    return { ...existing, latest_version: ver?.version || existing.latest_version || "latest" };
  }
}

async function uploadCustomSkill(args = {}) {
  const pkg = prepareCanonicalSkillZip(args);
  if (!resolveAuth()) {
    const id = `skl_demo_${createHash("sha1").update(pkg.name).digest("hex").slice(0, 10)}`;
    const entry = {
      id,
      display_title: pkg.display_title || pkg.name,
      description: pkg.description,
      source: "custom",
      latest_version: String(Date.now()),
      builtin: false,
      available: true
    };
    DEMO_UPLOADED_SKILLS.set(id, entry);
    return entry;
  }
  const created = await uploadSkillZipToCloud(pkg.zip_buffer, pkg.name, pkg.display_title);
  SKILL_CACHE.clear();
  return mapCloudSkill(created) || {
    id: created.id,
    display_title: pkg.display_title,
    description: pkg.description,
    source: "custom",
    latest_version: "latest",
    builtin: false,
    available: true
  };
}

async function ensureBuiltinShotcraftSkill() {
  const zipPath = findBundledShotcraftZip();
  if (!zipPath) throw new AppError("video/no-shotcraft", "插件内置 video-shotcraft.zip 缺失");
  const zipBuf = readFileSync(zipPath);
  const hash = createHash("sha256").update(zipBuf).digest("hex").slice(0, 12);
  const auth = await resolvedAuth();
  const scope = authScopeMeta(auth);
  const cacheKey = `${scope.base_url}|${scope.account_scope}|${scope.workspace_biz || "default"}|shotcraft:${hash}`;
  const state = loadState(scope.profile_key);
  const cachedId = state.skills?.[cacheKey];
  if (cachedId) {
    try {
      const got = await api(`/skills/${encodeURIComponent(cachedId)}`);
      if (got?.id) return got.id;
    } catch (err) {
      if (!isNotFoundError(err)) throw err;
    }
  }
  const created = await uploadSkillZipToCloud(zipBuf, "video-shotcraft", "video-shotcraft");
  if (!created?.id) throw new AppError("video/skill-sync", "同步内置 video-shotcraft Skill 到云端失败");
  const latest = loadState(scope.profile_key);
  latest.skills ||= {};
  latest.skills[cacheKey] = created.id;
  saveState(latest, scope.profile_key);
  return created.id;
}

async function resolveSessionSkills(rawSkills = []) {
  const list = Array.isArray(rawSkills) ? rawSkills.filter(Boolean).slice(0, MAX_SESSION_SKILLS) : [];
  if (!list.length) return { bindings: [], ids: [], names: [], hasShotcraft: false };
  const catalog = await listSkills();
  const byId = new Map((catalog.skills || []).map((s) => [s.id, s]));
  const seen = new Set();
  const bindings = [];
  const ids = [];
  const names = [];
  let hasShotcraft = false;

  for (const item of list) {
    const id = typeof item === "string" ? item.trim() : String(item?.id || item?.skill_id || "").trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    if (id === BUILTIN_SHOTCRAFT_ID) {
      hasShotcraft = true;
      ids.push(BUILTIN_SHOTCRAFT_ID);
      names.push("video-shotcraft");
      if (resolveAuth()) {
        const cloudId = await ensureBuiltinShotcraftSkill();
        bindings.push({ type: "custom", skill_id: cloudId, version: "latest" });
      } else {
        bindings.push({ type: "custom", skill_id: "skl_builtin_shotcraft", version: "latest" });
      }
      continue;
    }
    const meta = byId.get(id);
    const sourceType = (typeof item === "object" && item?.source === "qoder") || meta?.source === "qoder" ? "qoder" : "custom";
    if (/shotcraft/iu.test(meta?.display_title || id)) hasShotcraft = true;
    ids.push(id);
    names.push(meta?.display_title || id);
    bindings.push({ type: sourceType, skill_id: id, version: "latest" });
  }
  return { bindings, ids, names, hasShotcraft };
}

/* ------------------------------------------------------------------ */
/* 结构化简报与素材上传                                                */
/* ------------------------------------------------------------------ */

const ASPECTS = { "16:9": "1920x1080", "9:16": "1080x1920", "1:1": "1080x1080" };
const RESOLUTION_DIMS = {
  "1080P": { "16:9": [1920, 1080], "9:16": [1080, 1920], "1:1": [1080, 1080] },
  "720P": { "16:9": [1280, 720], "9:16": [720, 1280], "1:1": [720, 720] },
  "480P": { "16:9": [854, 480], "9:16": [480, 854], "1:1": [480, 480] }
};

function normalizeResolution(raw) {
  const v = String(raw ?? getDefaultResolution()).trim().toUpperCase();
  if (!v) return getDefaultResolution();
  if (v === "1080P" || v === "720P" || v === "480P") return v;
  throw new AppError(
    "video/bad-request",
    `不支持的 resolution：${raw}（可选：1080P / 720P / 480P）`
  );
}

function dimensionsForSpec(aspectRatio = "16:9", resolution = DEFAULT_RESOLUTION) {
  const res = RESOLUTION_DIMS[resolution] ? resolution : DEFAULT_RESOLUTION;
  const map = RESOLUTION_DIMS[res];
  return map[aspectRatio] || map["16:9"];
}

function extractSessionCredits(session, events = [], prevCredits = null) {
  const parseNum = (v) => {
    if (typeof v === "number" && Number.isFinite(v) && v >= 0) return v;
    if (typeof v === "string" && v.trim() !== "") {
      const n = Number(v);
      if (Number.isFinite(n) && n >= 0) return n;
    }
    return null;
  };
  const direct =
    parseNum(session?.usage?.total_credits) ??
    parseNum(session?.usage?.credits) ??
    parseNum(session?.total_credits) ??
    parseNum(session?.credit_cost);
  if (direct !== null) return Math.round(direct * 10000) / 10000;

  let summed = 0;
  let sawEventCredits = false;
  let latestTotalSnap = null;
  for (const e of (Array.isArray(events) ? events : [])) {
    const snap = parseNum(e?.usage?.total_credits);
    if (snap !== null) latestTotalSnap = snap;
    const stepCredit = parseNum(e?.model_usage?.credits) ?? parseNum(e?.usage?.credits);
    if (stepCredit !== null) {
      summed += stepCredit;
      sawEventCredits = true;
    }
  }
  if (latestTotalSnap !== null) return Math.round(latestTotalSnap * 10000) / 10000;
  if (sawEventCredits) return Math.round(summed * 10000) / 10000;
  return parseNum(prevCredits);
}

function formatCreditValue(credits) {
  if (typeof credits !== "number" || !Number.isFinite(credits) || credits < 0) return "";
  if (credits > 0 && credits < 0.01) return credits.toFixed(4).replace(/0+$/u, "").replace(/\.$/u, "");
  return (Math.round(credits * 100) / 100).toFixed(2).replace(/\.?0+$/u, "");
}
const MOTION_MODE_DESC = {
  auto: "自动导演编排（用 VideoGen 高质感实拍/光影镜头开场，结合 70%+ 视口占比的高清局部界面推镜与 Apple 级大留白短标题干脆卡点切换）",
  ai_videogen: "AI 实拍生成（强制主导使用 VideoGen：先锁定主体/风格锚点，再按「微距特写 → 动态跟拍 → 空间远景」多景别并发生成目标分辨率动态镜头，配 acrossfade 平滑原生音效与克制底部电影字幕）",
  clip_edit: "多镜快剪组装（用 VideoGen 或本地视频素材切分多景别 2s–4s 动态镜头，使用 ffmpeg 做变速卡点、xfade 与 acrossfade 音画平滑混剪）",
  frame_sequence: "逐帧动画合成（按目标帧率逐帧计算渲染序列帧 frame_%04d.png，如多层视差/流体/几何推演，再由 ffmpeg 压制成片）",
  motion_graphics: "动态图形排版（GSAP 关键帧 + 大留白极简排版 + 高清局部聚焦交互，严禁 PPT 流程图与错位数字滚轮）"
};

function parsePromptDuration(text = "") {
  const s = String(text);
  const minMatch = /(\d+(?:\.\d+)?)\s*(?:分钟|mins?|minutes?)/iu.exec(s);
  if (minMatch) return Math.min(180, Math.max(3, Math.round(Number(minMatch[1]) * 60)));
  const secMatch = /(\d+)\s*(?:秒钟?|secs?|seconds?)(?!\s*帧)/iu.exec(s);
  if (secMatch) return Math.min(180, Math.max(3, Number(secMatch[1])));
  return null;
}

function isSourceVideoEditPrompt(text = "", hasMountedVideo = false) {
  if (!hasMountedVideo) return false;
  const s = String(text);
  return (
    /(?:参考视频|参考原片|原片|原视频|reference\s*video|Video\s*1)/iu.test(s) &&
    /(?:替换|换成|换为|改成|变为|变成|replace|swap|edit\s+(?:the\s+)?video|保留原片|运镜.*一致|节奏.*一致|BGM.*一致|复用原片音轨)/iu.test(s)
  );
}

function isSingleContinuousShotPrompt(text = "") {
  return /(?:一镜到底|单镜(?:头)?连贯|不切镜|single\s+continuous\s+(?:shot|take)|one[- ]take)/iu.test(String(text));
}

function buildBrief(args) {
  const fps = Number(args.fps) || 30;
  const aspect = args.aspect_ratio || "16:9";
  const resolution = normalizeResolution(args.resolution);
  const [dimW, dimH] = dimensionsForSpec(aspect, resolution);
  const mode = MOTION_MODE_DESC[args.motion_mode] ? args.motion_mode : "auto";
  const vm = normalizeVideoGenModel(args.video_model);
  const isHappyWan = vm === "video_happywan" || vm === "video_happywan_prime";
  const isSeedance = vm.startsWith("video_seedance_");
  const explicitDur = parsePromptDuration(args.prompt);
  const rawArgDur = Number(args.duration_seconds);
  const requestedDur = explicitDur || (Number.isFinite(rawArgDur) && rawArgDur > 0 ? Math.min(180, Math.max(3, Math.round(rawArgDur))) : null);
  const mountedList = Array.isArray(args._mounted) ? args._mounted : [];
  const mountedVideos = mountedList.filter((m) => /\.(mp4|mov|mkv|webm)$/iu.test(m.filename || m.mount_path || ""));
  const mountedImages = mountedList.filter((m) => /\.(png|jpe?g|webp|bmp)$/iu.test(m.filename || m.mount_path || ""));
  const hasMountedVideo = mountedVideos.length > 0;
  const isSourceVideoEdit = isSourceVideoEditPrompt(args.prompt, hasMountedVideo);
  const isSingleShot = !isSourceVideoEdit && isSingleContinuousShotPrompt(args.prompt);
  const primaryVideo = mountedVideos[0] || null;
  const dur = isSourceVideoEdit ? null : (requestedDur || (hasMountedVideo ? null : DEFAULT_DURATION_SECONDS));
  const isDefaultDur = !requestedDur && dur === DEFAULT_DURATION_SECONDS;
  const lines = ["# 视频简报", "", args.prompt.trim(), ""];
  const happyWanRule = isHappyWan
    ? "- **HappyWan 专属能力与提示词公式（当前模型：" + vm + "）**：单次 `VideoGen` 支持 `2–45s` 时长（或 `-1` 自适应时长）与最多 **70 个全模态参考**（50 张图 `[Image 1]..`、10 段视频 `Video 1..` 2–45s/24–60fps/≤200MB、10 段音频 `Audio 1..` 2–45s/≤15MB，各类独立从 1 编号）。编写 `VideoGen` 的 `prompt` 时请设 `prompt_extend: false` 并遵循黄金公式：`[景别与单一清晰运镜轨迹] + [主体不可变外观材质或 [Image N] 角色绑定] + [核心动作与时间演变（12–45s 长镜头可用 0–5s: ... 5–12s: Cut to ... 时间戳编排转场）] + [空间环境与真实物理光影] + [镜头焦段质感] + Sound: [双引号台词 \"...\" + 具体物理环境音/音效（若后期另铺统一 BGM 则写 no music）]`。若对现有视频做局部修改/换装/延展，使用 `mode: \"reference_to_video\"` 传入 `Video 1`，在 `prompt` 明确写出修改项与保持不变项（如 `edit the video: replace ... while keeping ... unchanged` 或 `extend the video`），并设 `ratio: \"adaptive\"`、`duration_seconds: -1`。"
    : isSeedance
      ? "- **Seedance 模型约束（当前模型：" + vm + "）**：遵循当前工具 schema 与上游参数限制（单次 `VideoGen` 常规时长 `2–30s`，`reference_to_video` 最多支持 10 张图 `[Image 1]..`、5 段视频 `Video 1..`、5 段音频 `Audio 1..`；如具体型号有额外参数限制以工具返回提示为准）。"
      : "- **Wan 3.0 模型约束（当前模型：" + vm + "）**：单次 `VideoGen` 时长 `2–30s`，`reference_to_video` 最多支持 10 张图 `[Image 1]..`、5 段视频 `Video 1..`（1–15s，输入视频+输出总长≤30s）、5 段音频 `Audio 1..`（1–15s）。";
  const spec = isSourceVideoEdit
    ? [
        `- 目标时长与原片锁定：以挂载原片 \`Video 1\`（${primaryVideo.mount_path}）的实际时长与卡点为准${requestedDur ? `（参考原片时长约 ${requestedDur} 秒）` : ""}；**本次为原片局部替换编辑任务，必须跳过默认的多镜拆分策略，严禁拆成多段并行重新制作或脱离原片从零重拍**。`,
        `- 画幅与分辨率：${aspect} · **${resolution}**（成片目标像素：**${dimW}x${dimH}**，\`VideoGen\` 编辑阶段设 \`ratio: "adaptive"\` 锁定原片画幅）`,
        `- 帧率：${fps} fps（成片统一封装为 ${fps} fps）`,
        `- 剪辑/动效模式：原片局部替换编辑（使用 \`VideoGen\` 的 \`mode: "reference_to_video"\` 对原片 \`Video 1\` 做单次全片连贯编辑，**严格执行「锁拍不锁骨」原则**：锁定原片的运镜轨迹、分身/主体空间站位、换装与卡点节奏、布景光影及总时长，同时让新主体严格保持参考图 \`[Image 1]\` 原本的头身比、四肢/脚部造型、轮廓与材质质感并按自身身体结构自然律动，**严禁残留原片旧主体的肢体特征（如猫脚、猫耳、猫尾）或旧物种习性动作（如四足猫步、舔爪）**，并通过 FFmpeg 直接复用原片音轨保证 BGM 一致）`,
        `- **原片编辑工具约束（单次 \`reference_to_video\` + 角色自身形态保护）**：请直接单次调用 \`VideoGen\`（\`mode: "reference_to_video"\`），将挂载原片 \`${primaryVideo.mount_path}\`（对应 \`Video 1\`）${mountedImages.length ? ` 与参考图 ${mountedImages.map((img, i) => `\`${img.mount_path}\`（对应 \`[Image ${i + 1}]\`）`).join("、")}` : ""} 一并传入 \`media.references\`；显式设置 \`resolution: "${resolution}"\`、\`ratio: "adaptive"\`、\`duration_seconds: -1\`、\`prompt_extend: false\`（若模型不支持 \`-1\` 自适应时长，则按 \`ffprobe\` 测得的原片精确时长与画幅传入）。在 \`VideoGen\` 的 \`prompt\` 中必须同时写清**节奏/运镜不变量**与**新主体自身形态动作适配**（切勿把原片四足动物的骨骼姿态强套到非同类新角色上！推荐写法：\`edit Video 1: replace the original subject in Video 1 with the exact character from [Image 1]; strictly preserve [Image 1]'s native head-to-body proportions, limb and foot shapes, silhouette, and surface material with zero residual paws, ears, tail, fur, or species-specific gestures (no cat paws, cat tail, quadruped crawling, or paw-licking from Video 1)—let [Image 1] sway, turn, and pose naturally according to its own body structure while matching Video 1's camera movement, spatial staging, outfit-change beat timing, studio lighting, framing, and duration\`）。`,
        `- **FFmpeg 原片音轨直接复用（保证 BGM 与卡点一致）**：先用 \`ffprobe\` 检查原片 \`${primaryVideo.mount_path}\` 是否含音频流；若含音轨，成片封装时**必须通过 FFmpeg 直接复用原片音轨**（例如 \`ffmpeg -y -i <videogen_edited.mp4> -i "${primaryVideo.mount_path}" -map 0:v:0 -map 1:a:0 -c:v libx264 -pix_fmt yuv420p -r ${fps} -c:a aac -b:a 192k -shortest -movflags +faststart <final.mp4>\`，禁止重配音乐或用重生成音频覆盖原片 BGM）；仅当原片无音轨时才保留 \`VideoGen\` 输出音轨。`,
        happyWanRule,
        "- 常规音轨检查使用 ffprobe 核对音轨与时长，用 ffmpeg silencedetect 或 volumedetect 检测音量。常规检查不安装语音识别依赖或下载模型。",
        "- **审美与音画红线**：严禁在原片编辑画面上额外叠加左上角口号大字、角落页码或多余花字 UI，保持与原片一致的干净画面。"
      ]
    : [
        `- 画幅与分辨率：${aspect} · **${resolution}**（成片目标像素：**${dimW}x${dimH}**）`,
        `- 帧率：${fps} fps（成片统一封装为 ${fps} fps）`,
        `- 剪辑/动效模式：${MOTION_MODE_DESC[mode]}`,
        `- **工具显式授权与并行批次约束**：用户已在 Qoder Video Studio 明确要求生成视频，请积极调用 \`VideoGen\` 工具（模式可选 \`text_to_video\` / \`first_frame_to_video\` / \`reference_to_video\`，**务必显式传入 \`resolution: "${resolution}"\`**、\`ratio: "${aspect}"\`、\`audio: true\` 与清晰的镜头 \`name\`）。${isSingleShot ? "用户已明确要求单镜连贯生成，请按用户剧本单次调用 `VideoGen` 完成整段连贯镜头。" : "**所有独立镜头的 `VideoGen` 调用必须在准备好锚点图后，在同一轮回复中一次性并发发出（该轮勿混入 `Bash`/`Write` 调用）**，以命中云端并行批次（单批滑动窗口最多 **4 镜同时渲染**，其余镜头自动接续排队、遇 429 自动退避重试）；相邻镜头须具备「微距特写 ↔ 动态中景跟拍 ↔ 空间远景」景别反差；"}仅当 \`VideoGen\` 报错不可用时降级为代码合成，勿重复重试失败的 \`VideoGen\`。`,
        happyWanRule,
        "- 常规音轨检查使用 ffprobe 核对音轨与时长，用 ffmpeg silencedetect 或 volumedetect 检测音量。常规检查不安装语音识别依赖或下载模型。音量不能验证台词内容，若用户明确要求转写而工具不可用，说明限制并保留产物。",
        "- 已生成的镜头足够剪辑时，直接复用并合成成片。除非用户明确要求，勿额外生成整片时长的视频。",
        "- **审美与音画红线**：严禁手写 DOM 数字滚轮（易重影截断）、严禁角落 `01/06` 页码与 `01→02→03` PPT 流程图、严禁把界面截图缩成漆黑小块（UI 焦点画面须占视口宽 70%–84%）、严禁在实拍画面左上角糊大号口号字遮挡主体（实拍仅允许无字或底部 7%–10% 安全区电影小字字幕）、严禁用 `numpy` 正弦波合成廉价电子音（多镜原生音频用 FFmpeg `acrossfade` 平滑衔接）。"
      ];
  if (dur) {
    if (isSingleShot) {
      spec.unshift(`- 目标时长：约 ${dur} 秒（用户要求单镜连贯 / 一镜到底，请使用单条约 ${dur} 秒的时间戳连贯镜头完成，勿额外并发多条超长废片）`);
    } else if (isDefaultDur) {
      spec.unshift(`- 目标时长：默认约 ${dur} 秒（用户未指定时长时默认按 ${dur} 秒制作；请拆分为约 3 段 4–6 秒的短镜头在同一轮并行调用 \`VideoGen\`，各段时长之和须匹配约 ${dur} 秒，**严禁在用户未指定时长时默认生成 30–45s 超长片或多条全片长镜头**；仅当用户明确要求「一镜到底」时才用单条 HappyWan 时间戳镜头）`);
    } else if (dur < 9) {
      const suggestedShots = dur <= 5 ? 1 : 2;
      spec.unshift(`- 目标时长：约 ${dur} 秒（短片规格；请拆分为 ${suggestedShots} 段 3–6 秒的精炼镜头在同一轮并行调用 \`VideoGen\`，各段时长之和须匹配约 ${dur} 秒，**严禁生成 30–45s 超长镜头**）`);
    } else if (dur <= 64) {
      const suggestedShots = Math.min(8, Math.max(3, Math.round(dur / 5)));
      spec.unshift(`- 目标时长：约 ${dur} 秒（以用户正文描述或参数为准；请拆分为约 ${suggestedShots} 段 3–8 秒的短镜头在同一轮并行调用 \`VideoGen\`，各段时长之和须匹配目标总时长，**严禁为短片并发生成多条 30–45s 的全片长镜头**；仅当用户明确要求「一镜到底」时才用单条 HappyWan 时间戳长镜头）`);
    } else {
      const suggestedShots = Math.min(16, Math.max(6, Math.round(dur / 9)));
      spec.unshift(`- 目标时长：约 ${dur} 秒（中长片规格；请拆分为约 ${suggestedShots} 段 6–12 秒的镜头在同一轮并行调用 \`VideoGen\`，由云端 4 镜并发滑动窗口自动排队渲染，各段时长之和须匹配约 ${dur} 秒）`);
    }
  }
  if (args.style) spec.push(`- 视觉风格：${args.style}`);
  if (args.language) spec.push(`- 画面文字语言：${args.language}`);
  lines.push("## 规格与剪辑要求", ...spec, "");
  if (args._mounted?.length) {
    lines.push(
      "## 用户本地素材（已挂载至沙箱，请优先用于 VideoGen 全模态参考/首帧/视频编辑或混剪）",
      ...args._mounted.map((m) => `- ${m.mount_path}（${m.filename}）`),
      "- 挂载素材使用规范：图片（`≤20MB`，如有透明通道先用 Python `PIL` 铺实底色防变黑）在 `reference_to_video` 中按 `[Image 1]`, `[Image 2]` 引用；视频素材按 `Video 1` 引用（若是视频编辑/局部替换/续写，设 `ratio: \"adaptive\"` 与 `duration_seconds: -1`）；音频参考按 `Audio 1` 引用！",
      "- **企业营销 / 固定商品图首帧对齐与小字防糊规范**：若挂载图片为含包装小字、瓶标或 Logo 的商品图，切勿交给扩散模型做长时长自由重绘；请先用 Python `PIL` 将原图无损像素合成到目标分辨率首帧锚点 PNG，拆分为多段 `3–6s` 的 `first_frame_to_video` 在同一轮并行渲染（采用轻推、微视差或环境光影流动等稳态运镜，并在 `prompt` 明确要求商品外形与包装印刷文字保持刚性正面不变形，片尾/定格拍直接叠合原图高清商品层）。",
      ""
    );
  }
  if (args._skillNames?.length) {
    lines.push("## 已启用挂载的专属 Skills（请先用 Read 阅读对应 SKILL.md 并结合执行）", ...args._skillNames.map((n) => `- ${n}`), "");
  }
  if (args._hasShotcraft) {
    lines.push(
      "## video-shotcraft（Apache-2.0 净室版）与 VideoGen 协同约束",
      "- 当前会话已按用户显式选择挂载 `video-shotcraft` Skill：仅借鉴其运镜缓动曲线与节奏呼吸法则，配色必须贴合本次品牌/题材本身（不要照搬默认暗绿荧光色板，禁止手写 DOM 数字滚轮与角落页码，UI 演示须保持 70%+ 大画幅清晰可读）。",
      "- **合规硬约束**：禁止安装或调用 `remotion` / `@remotion/*`；禁止用 `numpy` 正弦波合成蜂鸣配乐，优先保留并 `acrossfade` 混音 `VideoGen` 原生音效，同步输出 `<slug>-workbench.json`。",
      ""
    );
  }
  lines.push("请严格遵循 system prompt 的反静态幻灯片规范完成编排、抽帧自检与 `-movflags +faststart` 渲染，并用 DeliverArtifacts 交付 MP4、封面 PNG、`<slug>-workbench.json` 逐帧时间线清单与工程源码 ZIP。");
  return lines.join("\n");
}

function cleanAssetInputString(raw) {
  let s = String(raw || "").trim();
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    s = s.slice(1, -1).trim();
  }
  if (/^file:\/\//iu.test(s)) {
    try { s = fileURLToPath(s); } catch { /* ignore */ }
  } else if (process.platform !== "win32") {
    s = s.replace(/\\([ ()[\]{}'"&;!#$])/gu, "$1");
  }
  if (s.startsWith("/data/inputs/") && s.length > "/data/inputs/".length) {
    s = s.slice("/data/inputs/".length);
  }
  if (/^~(?=\/|\\|$)/u.test(s)) {
    s = join(homedir(), s.slice(1));
  }
  return s;
}

function resolveLocalAssetPath(raw) {
  const cleaned = cleanAssetInputString(raw);
  if (!cleaned) throw new AppError("video/bad-asset", "素材路径为空");
  if (isAbsolute(cleaned)) {
    const abs = resolve(cleaned);
    if (!existsSync(abs) || !statSync(abs).isFile()) {
      throw new AppError("video/bad-asset", `素材文件不存在或不是普通文件：${abs}`);
    }
    if (statSync(abs).size > MAX_ASSET_BYTES) {
      throw new AppError("video/bad-asset", `单个素材超过 500MB：${basename(abs)}`);
    }
    return abs;
  }
  const cwd = process.cwd();
  const isPluginCacheCwd = /[\\/]\.qoder(?:-[a-z]+)?[\\/]plugins[\\/]/iu.test(cwd);
  const searchDirs = [
    ...(!isPluginCacheCwd ? [cwd] : []),
    homedir(),
    join(homedir(), "Downloads"),
    join(homedir(), "Desktop"),
    join(homedir(), "Pictures"),
    join(homedir(), "Movies"),
    DEFAULT_OUT_DIR
  ];
  for (const dir of searchDirs) {
    const candidate = resolve(dir, cleaned);
    if (existsSync(candidate) && statSync(candidate).isFile()) {
      if (statSync(candidate).size > MAX_ASSET_BYTES) {
        throw new AppError("video/bad-asset", `单个素材超过 500MB：${basename(candidate)}`);
      }
      return candidate;
    }
  }
  throw new AppError(
    "video/bad-asset",
    `找不到本地素材「${String(raw).trim()}」：请点击输入框左下角「📎 素材 → 选择本地文件」（支持直接拖入图片/视频或 ⌘V 粘贴截图），或填写完整本地路径（如 ~/Downloads/${basename(cleaned)}）。`
  );
}

function assetName(filePath) {
  let base = basename(filePath);
  const relToStage = resolve(filePath).startsWith(STAGE_DIR + sep);
  if (relToStage) base = base.replace(/^[0-9a-f]{12}_/iu, "");
  return safeName(base || "asset.bin");
}

function cleanMountFilename(filePath, usedNames) {
  const base = assetName(filePath);
  if (!usedNames.has(base)) {
    usedNames.add(base);
    return base;
  }
  const ext = extname(base);
  const stem = ext ? base.slice(0, -ext.length) : base;
  let idx = 2;
  while (usedNames.has(`${stem}-${idx}${ext}`)) idx += 1;
  const unique = `${stem}-${idx}${ext}`;
  usedNames.add(unique);
  return unique;
}

function nextDisambiguatedFilename(baseName, usedNames) {
  const clean = safeName(baseName || "asset.bin");
  if (!usedNames.has(clean)) {
    usedNames.add(clean);
    return clean;
  }
  const ext = extname(clean);
  const stem = (ext ? clean.slice(0, -ext.length) : clean).replace(/-\d+$/u, "");
  let idx = 2;
  while (usedNames.has(`${stem}-${idx}${ext}`)) idx += 1;
  const unique = `${stem}-${idx}${ext}`;
  usedNames.add(unique);
  return unique;
}

async function runWithConcurrency(items, limit, worker) {
  if (!Array.isArray(items) || !items.length) return [];
  const results = new Array(items.length);
  let cursor = 0;
  const runners = Array.from({ length: Math.min(Math.max(1, limit), items.length) }, async () => {
    while (cursor < items.length) {
      const idx = cursor++;
      results[idx] = await worker(items[idx], idx);
    }
  });
  await Promise.all(runners);
  return results;
}

async function materializeAssetInputs(rawAssets = []) {
  if (!Array.isArray(rawAssets) || !rawAssets.length) return [];
  return runWithConcurrency(rawAssets.slice(0, 24), 3, async (raw) => {
    const str = String(raw || "").trim();
    if (!str.startsWith("sample:")) return raw;
    const rest = str.slice("sample:".length);
    const sepIdx = rest.indexOf(":");
    const sampleName = (sepIdx >= 0 ? rest.slice(0, sepIdx) : rest).trim();
    const displayRaw = (sepIdx >= 0 ? rest.slice(sepIdx + 1) : sampleName).trim() || sampleName;
    if (!isValidSampleFilename(sampleName)) {
      throw new AppError("video/bad-asset", `非法的内置样片素材标识：${sampleName}`);
    }
    let srcPath = findLocalSampleFile(sampleName);
    if (!srcPath) {
      await ensureHostEnvHydrated();
      const remoteUrl = resolveSampleUpstreamUrl(sampleName);
      if (!remoteUrl) {
        throw new AppError("video/bad-asset", `离线环境下无法拉取样片参考素材：${sampleName}`);
      }
      srcPath = await cacheSampleFileInBackground(sampleName, remoteUrl);
      if (!srcPath || probeLocalFile(srcPath).status !== "complete") {
        throw new AppError("video/bad-asset", `下载样片参考素材失败：${sampleName}`);
      }
    }
    const trueExt = extname(sampleName);
    const dispExt = extname(displayRaw);
    const stem = dispExt ? displayRaw.slice(0, -dispExt.length) : displayRaw;
    const mountName = safeName(`${stem || "sample"}${trueExt}`);
    const staged = stageAssetFromBuffer(mountName, readFileSync(srcPath));
    return staged.staged_path;
  });
}

const INFLIGHT_CLOUD_FILE_UPLOADS = new Map();

function evictUploadedFileCacheKeys(cacheKeys = [], profileKey = "") {
  const keys = (Array.isArray(cacheKeys) ? cacheKeys : []).filter(Boolean);
  if (!keys.length) return;
  const st = loadState(profileKey);
  let changed = false;
  for (const k of keys) {
    if (st.uploaded_files && st.uploaded_files[k]) {
      delete st.uploaded_files[k];
      changed = true;
    }
  }
  if (changed) saveState(st, profileKey);
}

// A file-backed Blob detects changes between fingerprinting and upload. Hash
// asynchronously in bounded chunks and reuse the same Blob for the multipart body.
async function prepareFiles(paths = []) {
  const materialized = (paths || []).length ? await materializeAssetInputs(paths) : [];
  const files = [];
  for (const path of new Set(materialized.slice(0, 24).map(resolveLocalAssetPath))) {
    const blob = await openAsBlob(path, { type: mimeFor(assetName(path)) });
    const nameDigest = createHash("sha256").update(assetName(path)).update("\0");
    const contentDigest = createHash("sha256");
    for await (const chunk of blob.stream()) {
      nameDigest.update(chunk);
      contentDigest.update(chunk);
    }
    files.push({
      path,
      blob,
      fingerprint: nameDigest.digest("hex"),
      contentSha: contentDigest.digest("hex")
    });
  }
  return files;
}

async function uploadSingleBlobToCloud(blob, filename, fileCacheKey, profileKey, { skipCache = false } = {}) {
  if (!skipCache && fileCacheKey && INFLIGHT_CLOUD_FILE_UPLOADS.has(fileCacheKey)) {
    return INFLIGHT_CLOUD_FILE_UPLOADS.get(fileCacheKey);
  }
  const sendUpload = async (cloudName) => {
    const form = new FormData();
    form.append("file", blob, cloudName);
    form.append("name", cloudName);
    return api("/files", { method: "POST", body: form, timeout: 300000 });
  };
  const activeStore = submission.getStore();
  const task = withSubmission(activeStore, async () => {
    let file;
    try {
      file = await sendUpload(filename);
    } catch (err) {
      if (err.httpStatus !== 409 && !/HTTP 409|already exists|duplicate|conflict|已存在|已有/iu.test(String(err?.message || ""))) {
        throw err;
      }
      const ext = extname(filename);
      const stem = ext ? filename.slice(0, -ext.length) : filename;
      file = await sendUpload(`${stem}-${randomBytes(3).toString("hex")}${ext}`);
    }
    if (!file?.id) throw new AppError("video/upload", `上传素材失败：${filename}`);
    if (fileCacheKey) {
      const latest = loadState(profileKey);
      latest.uploaded_files ||= {};
      latest.uploaded_files[fileCacheKey] = { file_id: file.id, at: Date.now(), size: blob.size };
      saveState(latest, profileKey);
    }
    return file.id;
  }).finally(() => {
    if (fileCacheKey) INFLIGHT_CLOUD_FILE_UPLOADS.delete(fileCacheKey);
  });
  if (!skipCache && fileCacheKey) INFLIGHT_CLOUD_FILE_UPLOADS.set(fileCacheKey, task);
  return task;
}

async function uploadAssets(files, existingNames = [], reusable = [], reuseOnly = false, { skipCache = false } = {}) {
  if (!Array.isArray(files) || !files.length) return [];
  const usedNames = new Set(existingNames);
  const usedReusable = new Set();
  const activeScope = submission.getStore()?.scope || (resolveAuth() ? authScopeMeta(await resolvedAuth()) : null);
  const cachedFilesMap = (!skipCache && activeScope) ? (loadState(activeScope.profile_key).uploaded_files || {}) : {};

  const prepared = [];
  for (const { path, blob, fingerprint, contentSha } of files) {
    const previous = reusable.find((m) => m.fingerprint === fingerprint && !usedReusable.has(m));
    if (previous) {
      usedReusable.add(previous);
      prepared.push({ kind: "reused", entry: previous });
      continue;
    }
    if (reuseOnly) throw new AppError("video/not-ready", "附件已变化，请重新核对任务后提交");
    const filename = cleanMountFilename(path, usedNames);
    const fileCacheKey = (activeScope && contentSha)
      ? `${activeScope.base_url}|${activeScope.account_scope}|${activeScope.workspace_biz || "default"}|sha256:${contentSha}`
      : "";
    const cachedHit = (!skipCache && fileCacheKey) ? cachedFilesMap[fileCacheKey] : null;
    if (cachedHit?.file_id) {
      prepared.push({
        kind: "cached",
        entry: {
          fingerprint,
          file_id: cachedHit.file_id,
          filename,
          mount_path: `/data/inputs/${filename}`,
          from_cache: true,
          cache_key: fileCacheKey
        }
      });
      continue;
    }
    prepared.push({
      kind: "upload",
      blob,
      filename,
      fingerprint,
      fileCacheKey,
      profileKey: activeScope?.profile_key || ""
    });
  }

  return runWithConcurrency(prepared, 3, async (item) => {
    if (item.kind === "reused" || item.kind === "cached") return item.entry;
    const fileId = await uploadSingleBlobToCloud(
      item.blob,
      item.filename,
      item.fileCacheKey,
      item.profileKey,
      { skipCache }
    );
    return {
      fingerprint: item.fingerprint,
      file_id: fileId,
      filename: item.filename,
      mount_path: `/data/inputs/${item.filename}`,
      ...(item.fileCacheKey ? { cache_key: item.fileCacheKey } : {})
    };
  });
}

async function sessionResources(sessionId, liveSession, mounts) {
  if (Array.isArray(liveSession?.resources)) return liveSession.resources;
  try {
    return await listAll(`/sessions/${encodeURIComponent(sessionId)}/resources`, 10000, {
      complete: true, signal: AbortSignal.timeout(10000)
    });
  } catch (err) {
    // Older gateways may only support POST. Name conflicts still retry on 409.
    if (![404, 405].includes(err.httpStatus)) throw err;
    if (mounts?.length) throw restartRequired(sessionId);
    return [];
  }
}

function confirmedMounts(mounts, resources) {
  return mounts.filter(m => resources.some(r => r.file_id === m.file_id && r.mount_path === m.mount_path));
}

function sessionMountNames(resources, fallbackNames) {
  const names = new Set((fallbackNames || []).map((n) => safeName(String(n || "").trim())).filter(Boolean));
  for (const r of resources) {
    const mp = String(r?.mount_path || r?.path || "").trim();
    if (mp) names.add(safeName(basename(mp)));
    if (r?.name) names.add(safeName(String(r.name)));
  }
  return [...names];
}

async function attachSessionFileWithRetry(sessionId, item, usedNames, beforeWrite) {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    item.mount_path = `/data/inputs/${item.filename}`;
    beforeWrite(item);
    try {
      await api(`/sessions/${encodeURIComponent(sessionId)}/resources`, {
        method: "POST",
        body: { type: "file", file_id: item.file_id, mount_path: item.mount_path }
      });
      return;
    } catch (err) {
      if (err.httpStatus !== 409 || attempt === 7) throw err;
      item.filename = nextDisambiguatedFilename(item.filename, usedNames);
    }
  }
}

/* ------------------------------------------------------------------ */
/* 任务创建 / 工序阶段 / 状态 / 追问 / 异步下载                        */
/* ------------------------------------------------------------------ */

async function sendMessage(sessionId, text, { steer = true, attempt = {} } = {}) {
  const { operation } = attempt;
  const url = `/sessions/${encodeURIComponent(sessionId)}/events`;
  const events = [{ type: "user.message", content: [{ type: "text", text }] }];
  let response;
  if (!attempt.legacy) {
    try {
      response = await api(url, {
        method: "POST", body: { busy_mode: steer ? "steer" : "reject", events },
        headers: operation ? { "Idempotency-Key": operation } : {}
      });
    } catch (err) {
      if (err.httpStatus !== 400 || !/unknown field ['"]busy_mode['"]/iu.test(err.message)) throw err;
      // The 400 consumes the first key. Replay only the actual fallback request.
      attempt.legacy = true;
    }
  }
  if (attempt.legacy) {
    response = await api(url, {
      method: "POST", body: { events },
      headers: {
        ...(!steer ? { "x-qoder-beta": "session-agent-patch-2026-07-21" } : {}),
        ...(operation ? { "Idempotency-Key": operation + "-legacy" } : {})
      }
    });
  }
  const receipt = Array.isArray(response?.data) && response.data.find(e => e?.type === "user.message");
  if (typeof receipt?.id !== "string" || !receipt.id.trim()) {
    throw new AppError("video/missing-receipt", "未能确认消息送达，请刷新任务状态");
  }
  return receipt;
}

// Match only an unsent brief in this account. A retry may change either model,
// but a different brief, budget or attachment must start a new session.
function findPendingCreation(scope, key, files) {
  return loadState(scope.profile_key).jobs.find(job =>
    job.pending_create?.key === key && !job.terminated && strictJobMatchesScope(job, scope) &&
    job.pending_create.mounts.length === files.length &&
    files.every((file, i) => job.pending_create.mounts[i].fingerprint === file.fingerprint));
}

function restartRequired(sessionId) {
  const error = new AppError("video/not-ready", "Unable to verify the previous submission", "restart");
  error.restartFrom = sessionId;
  return error;
}

function messageHash(text) {
  return createHash("sha256").update(text).digest("hex");
}

function uncertainWrite(err) {
  return err?.httpStatus >= 500 || err?.httpStatus === 408 || err?.httpStatus === 499 ||
    ["video/network", "video/timeout", "video/non-json", "video/missing-receipt"].includes(err?.code);
}

async function checkPendingCreation(job, session) {
  const { session_id: id, pending_create: pending } = job;
  if (session?.id !== id || session.status === "terminated") throw restartRequired(id);
  const events = await readEvents(id, AbortSignal.timeout(STATUS_READ_TIMEOUT_MS));
  if (events.some(e => e.type === "user.message")) {
    throw new AppError("video/not-ready", "会话已收到消息，请先刷新任务状态");
  }
  // An empty event page cannot disprove a successful POST whose receipt was lost.
  // Legacy pending records do not distinguish a rejected PATCH from such a POST.
  if (pending.phase !== "unsent") throw restartRequired(id);
  const mounts = pending.mounts;
  const resources = mounts.length ? await sessionResources(id, session, mounts) : null;
  if (mounts.length && confirmedMounts(mounts, resources).length !== mounts.length) throw restartRequired(id);
  const latest = findScopedJob(id, job);
  if (!latest?.pending_create || latest.cancel_pending || latest.pending_create.phase !== "unsent") {
    throw new AppError("video/not-ready", "会话状态已变化，请刷新后重试");
  }
  return resources;
}

// Persist the uncertain state before POST, including history-based resumes.
// Use one key per draft attempt so concurrent hosts cannot enqueue two first turns.
async function postInitialMessage(job, pending, text) {
  const sending = { ...pending, phase: "sending", message_hash: messageHash(text), sent_at: new Date().toISOString() };
  upsertJob({ ...job, status: "failed", pending_create: sending });
  try {
    return await sendMessage(job.session_id, text, { steer: false, attempt: pending });
  } catch (err) {
    if (uncertainWrite(err) || err.httpStatus === 409) Object.assign(pending, sending);
    else pending.operation = randomBytes(16).toString("hex");
    throw err;
  }
}

async function createVideo(args) {
  await ensureMediaServer();
  const director = await resolveDirectorForSend(args.model);
  const { model } = director;
  const videoModel = normalizeVideoGenModel(args.video_model);
  const resolution = normalizeResolution(args.resolution);
  const resolvedSkills = await resolveSessionSkills(args.skills);
  if (!resolveAuth()) {
    const matAssets = (args.assets || []).length ? await materializeAssetInputs(args.assets) : [];
    const demoNames = new Set();
    const demoAssets = matAssets.slice(0, 24).map((raw) => cleanMountFilename(resolveLocalAssetPath(raw), demoNames));
    return enrichJob(demo.create({
      ...args,
      assets: matAssets,
      model,
      video_model: videoModel,
      resolution,
      mounted_names: demoAssets,
      skill_ids: resolvedSkills.ids,
      skill_names: resolvedSkills.names
    }));
  }
  const scope = submission.getStore().scope;
  const title = (args.title || args.prompt).replace(/\s+/gu, " ").slice(0, 80);
  const spec = {
    duration_seconds: parsePromptDuration(args.prompt) || args.duration_seconds,
    aspect_ratio: args.aspect_ratio || "16:9",
    resolution,
    fps: Number(args.fps) || 30,
    motion_mode: args.motion_mode || "auto",
    style: args.style,
    ...(args.language ? { language: args.language } : {}),
    ...(args.max_credit_cost ? { max_credit_cost: String(args.max_credit_cost) } : {}),
    ...(resolvedSkills.ids.length ? { skill_ids: resolvedSkills.ids, skill_names: resolvedSkills.names } : {})
  };
  const key = messageHash(JSON.stringify([title, args.prompt, spec]));
  const files = await prepareFiles(args.assets);
  spec.model = model;
  spec.video_model = videoModel;
  const draft = { title, prompt: args.prompt, spec, ...scope };
  const identity = JSON.stringify([scope, key, files.map(f => f.fingerprint)]);
  return withJobChange("draft:" + messageHash(identity), () =>
    createOrResumeDraft(draft, director, resolvedSkills, key, files, args.restart_from));
}

function prepareSession(director, options = {}) {
  return awaitBoundRequests([ensureAgent(director, options), ensureEnvironment(options)]);
}

async function createOrResumeDraft(draft, director, resolvedSkills, key, files, restartFrom) {
  const { title, spec } = draft;
  const { model } = spec;
  const scope = submission.getStore().scope;
  let pending = findPendingCreation(scope, key, files);
  if (restartFrom) {
    // History displays a default duration that submitInitialBrief adds after keying.
    // Match that draft without changing the new creation's own key.
    if (!pending && spec.duration_seconds === DEFAULT_DURATION_SECONDS) {
      const auto = { ...spec, duration_seconds: undefined, model: undefined, video_model: undefined };
      const original = findPendingCreation(scope, messageHash(JSON.stringify([title, draft.prompt, auto])), files);
      if (original?.spec?.duration_seconds === DEFAULT_DURATION_SECONDS) pending = original;
    }
    if (pending?.session_id !== restartFrom) throw new AppError("video/not-ready", "草稿已变化，请重新检查后提交");
    // Explicitly abandon this local retry only. Never cancel the original cloud job.
    await withJobChange(pending.session_id, async () => {
      upsertJob({ ...pending, pending_create: undefined, private_draft: true });
    });
  } else if (pending) {
    return withJobChange(pending.session_id, async () => {
      const session = await api(`/sessions/${encodeURIComponent(pending.session_id)}`, { timeout: 10000 }).catch(err => {
        if (isNotFoundError(err)) throw restartRequired(pending.session_id);
        throw err;
      });
      await checkPendingCreation(pending, session);
      const setDirector = pending.pending_create.set_director || model !== sessionDirectorId(session, pending);
      return submitInitialBrief({ ...draft, created_at: pending.created_at }, session, pending.pending_create, resolvedSkills, setDirector);
    });
  }
  let [agentId, environmentId] = await prepareSession(director);
  let mounted = await uploadAssets(files);
  const buildSessionBody = (agId, envId, mountedResources) => {
    const b = {
      agent: { id: agId, type: "agent" },
      environment_id: envId,
      title: `🎬 ${title}`,
      metadata: { ...SOURCE_METADATA, [OWNER_KEY]: "qoder-video-job" }
    };
    if (mountedResources.length) b.resources = mountedResources.map((m) => ({ type: "file", file_id: m.file_id, mount_path: m.mount_path }));
    if (spec.max_credit_cost) b.max_credit_cost = spec.max_credit_cost;
    return b;
  };
  let session;
  try {
    session = await api("/sessions", { method: "POST", body: buildSessionBody(agentId, environmentId, mounted) });
  } catch (err) {
    if (err.recovery) throw err;
    const errMsg = String(err?.message || "");
    const usedCachedFiles = mounted.some((m) => m.from_cache);
    const maybeStaleFile = usedCachedFiles && (isNotFoundError(err) || /HTTP 40[049]|file|resource|expired|invalid/iu.test(errMsg));
    if (!isNotFoundError(err) && !maybeStaleFile) throw err;
    if (maybeStaleFile) {
      evictUploadedFileCacheKeys(mounted.map((m) => m.cache_key), scope.profile_key);
      mounted = await uploadAssets(files, [], [], false, { skipCache: true });
    }
    if (isNotFoundError(err)) {
      [agentId, environmentId] = await prepareSession(director, { forceRefresh: true });
    }
    session = await api("/sessions", { method: "POST", body: buildSessionBody(agentId, environmentId, mounted) });
  }
  const pinned = agentId === director.pinned;
  return withJobChange(session.id, () => submitInitialBrief(draft, session, {
    key, mounts: mounted, phase: "unsent", operation: randomBytes(16).toString("hex")
  }, resolvedSkills, pinned, pinned ? undefined : "auto"));
}

async function submitInitialBrief(draft, session, pending, resolvedSkills, setDirector, initialVideoModel) {
  const { spec } = draft;
  const mounted = pending.mounts;
  if (mounted.length) spec.mounted_names = mounted.map(m => m.filename);
  if (!spec.duration_seconds && !mounted.some(m => /\.(mp4|mov|mkv|webm)$/iu.test(m.filename))) {
    spec.duration_seconds = DEFAULT_DURATION_SECONDS;
  }
  const initAgentPatch = {};
  if (setDirector) initAgentPatch.model = spec.model;
  if (resolvedSkills.bindings.length) initAgentPatch.skills = resolvedSkills.bindings;
  if (spec.video_model !== (sessionVideoModel(session) ?? initialVideoModel)) {
    initAgentPatch.tools = buildAgentToolset(spec.video_model);
  }
  const job = {
    ...draft,
    session_id: session.id,
    credits_used: extractSessionCredits(session, [], 0),
    created_at: draft.created_at || new Date().toISOString(),
    revisions: 0,
    artifacts: [],
    downloads: []
  };
  let submitted;
  let settingsApplied = false;
  try {
    settingsApplied = await applySessionAgentPatch(session.id, initAgentPatch);
    submitted = await postInitialMessage(job, pending, buildBrief({
      prompt: draft.prompt,
      ...spec,
      _mounted: mounted,
      _skillNames: resolvedSkills.names,
      _hasShotcraft: resolvedSkills.hasShotcraft
    }));
  } catch (err) {
    err.partial = true;
    err.attachedCount = mounted.length;
    err.settingsApplied = settingsApplied;
    err.sessionCreated = true;
    upsertJob({
      ...job, status: "failed",
      pending_create: { ...pending, set_director: setDirector && !settingsApplied },
      failure_reason: submissionFailure(err, spec).message
    });
    throw err;
  }
  const saved = upsertJob({
    ...job,
    status: "running",
    unread: false,
    pending_create: undefined,
    private_draft: undefined,
    cancel_pending: false,
    last_submit_at: new Date().toISOString(),
    last_submit_event_id: submitted.id,
    cancel_requested_at: null,
    failure_reason: null
  });
  return enrichJob(saved, submission.getStore().scope);
}

async function preuploadAssetsForDraft(args = {}) {
  await ensureMediaServer();
  const rawList = Array.isArray(args.assets) ? args.assets.filter(Boolean).slice(0, 24) : [];
  if (!rawList.length) return { preuploaded: 0, cached: 0 };
  if (!resolveAuth()) {
    const mat = await materializeAssetInputs(rawList);
    return { preuploaded: mat.length, cached: 0, demo: true };
  }
  const files = await prepareFiles(rawList);
  const [, , mounted] = await awaitBoundRequests([
    resolveDirectorForSend(args.model).then((director) => ensureAgent(director)).catch(() => null),
    ensureEnvironment().catch(() => null),
    uploadAssets(files)
  ]);
  return {
    preuploaded: Array.isArray(mounted) ? mounted.length : 0,
    cached: Array.isArray(mounted) ? mounted.filter((m) => m.from_cache).length : 0
  };
}

const STATUS_MAP = { running: "running", cancelling: "running", rescheduling: "running", idle: "done", terminated: "failed" };

function textOfContent(content) {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content.map((c) => (typeof c?.text === "string" ? c.text : "")).filter(Boolean).join("\n");
}

function artifactOf(event) {
  const fileId = event.file_id || event.content?.file_id || event.artifact?.file_id;
  if (!fileId) return null;
  const filename = event.original_filename || event.filename || event.artifact?.filename || fileId;
  return { file_id: fileId, filename, size: event.size ?? event.size_bytes ?? null, event_id: event.id || null };
}

// Share one deadline across the session lookup and all pages, below Studio's 15s background RPC timeout.
const STATUS_READ_TIMEOUT_MS = 12_000;
const MAX_EVENT_PAGES = 200;

async function readEvents(sessionId, signal) {
  const events = [];
  let after;
  const cursors = new Set();
  for (let page = 0; page < MAX_EVENT_PAGES; page++) {
    const q = new URLSearchParams({ limit: "100", order: "asc", ...(after ? { after_id: after } : {}) });
    let raw;
    try {
      raw = await api(`/sessions/${encodeURIComponent(sessionId)}/events?${q}`, { signal });
    } catch (err) {
      if (signal.aborted) throw new AppError("video/incomplete-events", "读取任务进展超时，请稍后重试");
      throw err;
    }
    if (!Array.isArray(raw?.data)) break;
    events.push(...raw.data);
    if (!raw.has_more) return events;
    after = raw.last_id || raw.data.at(-1)?.id;
    if (!after || cursors.has(after)) break;
    cursors.add(after);
  }
  throw new AppError("video/incomplete-events", "未能取得完整的任务进展，请稍后重试");
}

function progressLine(event, locale) {
  const type = String(event.type || "");
  if (type === "agent.message") return textOfContent(event.content).split("\n")[0].slice(0, 160);
  if (type === "agent.tool_use" || type === "agent.tool_call") {
    const name = event.name || event.tool_name || "tool";
    const cmd = event.input?.command || event.input?.file_path || event.input?.prompt || "";
    return `${name}${cmd ? `: ${String(cmd).split("\n")[0].slice(0, 120)}` : ""}`;
  }
  if (type === "agent.artifact_delivered") return `交付：${artifactOf(event)?.filename || "文件"}`;
  if (type === "session.error" || type === "error") return `错误：${formatSessionErrorText(event, locale)}`;
  return "";
}

const TOOL_LABELS = {
  Bash: "运行沙箱命令", Read: "读取文件", Write: "写入工程脚本", Edit: "调整分镜代码", Glob: "查找文件", Grep: "检索工程",
  ImageGen: "生成视觉素材", ImageSearch: "检索参考图", VideoGen: "生成动态镜头", DeliverArtifacts: "交付成品文件",
  WebFetch: "抓取网页", WebSearch: "搜索资料"
};

const PHASE_LABELS = {
  1: "构思分镜与初始化工程",
  2: "生成动态镜头与序列帧",
  3: "多轨剪辑编排与关键帧抽检",
  4: "成片编码封装与交付"
};

function describeTool(name, input) {
  const i = input && typeof input === "object" ? input : {};
  const cmd = String(i.command || "");
  const fpath = String(i.file_path || i.path || "");
  let title = TOOL_LABELS[name] || name || "工具";
  let badge = "操作";
  let phase = 1;
  let screenKind = "terminal";
  let screenTitle = fpath || name || "Sandbox";
  let screenInput = "";

  if (name === "Bash") {
    screenKind = "terminal";
    screenTitle = "云端沙箱终端 · Bash";
    screenInput = cmd.slice(0, 1800);
    badge = "终端";
    if (/hyperframes\s+render/u.test(cmd)) {
      title = "渲染封装成片"; badge = "渲染"; phase = 4;
    } else if (/hyperframes\s+snapshot/u.test(cmd)) {
      title = "抽取关键帧画面自检"; badge = "抽帧"; phase = 3;
    } else if (/hyperframes\s+check/u.test(cmd)) {
      title = "校验主时间轴契约"; badge = "自检"; phase = 3;
    } else if (/hyperframes\s+init/u.test(cmd)) {
      title = "初始化 HyperFrames 工程"; badge = "脚手架"; phase = 1;
    } else if (/hyperframes\s+docs/u.test(cmd)) {
      title = "查阅框架合成规范"; badge = "规范"; phase = 1;
    } else if (/\bffmpeg\b/u.test(cmd)) {
      const isFinalMux = /-movflags\s+\+faststart/u.test(cmd) && !/\b(?:shot|clip|seg|part)[_-]?\d+/iu.test(cmd);
      title = isFinalMux ? "FFmpeg 流式成片封装" : "FFmpeg 多镜剪辑与序列帧压制";
      badge = "剪辑";
      phase = isFinalMux ? 4 : 2;
    } else if (/python|frame_|frames|edge_tts/u.test(cmd)) {
      title = "运行逐帧动态渲染脚本"; badge = "序列帧"; phase = 2;
    }
  } else if (name === "Write" || name === "Edit") {
    screenKind = "code";
    screenTitle = fpath || "视频工程源码";
    screenInput = String(i.content || i.new_string || i.new_str || "").slice(0, 2200);
    badge = name === "Write" ? "编写" : "微调";
    if (/story|script|timing|brief/iu.test(fpath)) {
      title = "编写分镜时间表"; phase = 1;
    } else if (/render_frames|prepare|py$/iu.test(fpath)) {
      title = "编写逐帧动画生成器"; phase = 2;
    } else {
      title = name === "Write" ? "编写时间轴合成代码" : "微调镜头运镜与转场";
      phase = 3;
    }
  } else if (name === "Read" || name === "Glob" || name === "Grep") {
    screenKind = /\.(png|jpg|jpeg|webp|gif)$/iu.test(fpath) ? "media" : "code";
    screenTitle = fpath || i.pattern || "读取工程文件";
    screenInput = fpath || String(i.pattern || "");
    badge = screenKind === "media" ? "检视帧" : "查阅";
    title = screenKind === "media" ? `检视抽帧画面 ${basename(fpath)}` : `查阅 ${basename(fpath || "工程目录")}`;
    phase = screenKind === "media" ? 3 : 1;
  } else if (name === "VideoGen" || name === "ImageGen" || name === "ImageSearch") {
    screenKind = "media";
    if (name === "VideoGen") {
      const durTag = i.duration_seconds ? (Number(i.duration_seconds) === -1 ? "自适应时长" : `${i.duration_seconds}s`) : "";
      const vgMeta = [i.mode, i.resolution || DEFAULT_RESOLUTION, i.ratio, durTag].filter(Boolean).join(" · ");
      screenTitle = `VideoGen AI 视频生成${vgMeta ? ` (${vgMeta})` : ""}`;
      screenInput = `${vgMeta ? `[${vgMeta}] ` : ""}${String(i.prompt || "").slice(0, 1600)}`;
      badge = "VideoGen";
      title = `VideoGen 生成镜头 ${i.name || ""}`.trim();
    } else {
      screenTitle = "ImageGen 分镜视觉生成";
      screenInput = String(i.prompt || i.query || "").slice(0, 1600);
      badge = "绘景";
      title = `生成分镜视觉层 ${i.name || ""}`.trim();
    }
    phase = 2;
  } else if (name === "DeliverArtifacts") {
    screenKind = "media";
    screenTitle = fpath || "交付产物";
    screenInput = fpath;
    badge = "交付";
    title = `交付产物 ${fpath ? basename(fpath) : ""}`.trim();
    phase = /(?:storyboard|contact[_-]?sheet|preview)/iu.test(fpath) ? 3 : 4;
  } else {
    screenInput = JSON.stringify(i).slice(0, 1000);
  }

  const vgSpecInline = name === "VideoGen"
    ? [i.mode, i.resolution || DEFAULT_RESOLUTION, i.ratio, i.duration_seconds ? (Number(i.duration_seconds) === -1 ? "自适应" : `${i.duration_seconds}s`) : ""].filter(Boolean).join(" · ")
    : "";
  const rawDetail = name === "VideoGen"
    ? `${vgSpecInline ? `[${vgSpecInline}] ` : ""}${String(i.prompt || "")}`
    : (fpath ? basename(fpath) : (cmd || i.prompt || i.pattern || i.url || i.query || ""));
  return {
    title,
    badge,
    phase,
    phaseLabel: PHASE_LABELS[phase],
    detail: String(rawDetail).split("\n")[0].slice(0, 110),
    screenKind,
    screenTitle,
    screenInput
  };
}

function detectStage(transcript = [], status = "running") {
  if (status === "done") return { index: 4, label: "成片已交付", detail: "流媒体放映厅已就绪" };
  if (status === "cancelled") return { index: 4, label: "已终止执行", detail: "已停止云端生成，可继续原工程或打开新草稿" };
  if (status === "failed") return { index: 4, label: "生成未完成", detail: "云端执行遇到异常，可查看报错或继续原工程" };
  let stage = 1;
  let detail = "导演构思分镜与初始化工程…";
  let runningVgCount = 0;
  let totalVgCount = 0;
  for (const it of transcript) {
    if (it.kind === "user" && (!it.steered || it.interrupted)) {
      runningVgCount = 0;
      totalVgCount = 0;
      continue;
    }
    if (it.kind === "thinking") {
      detail = "导演正在推演分镜结构与运镜方案…";
      continue;
    }
    if (it.kind !== "tool") continue;
    if (it.phase && it.phase > stage) stage = it.phase;
    if (it.name === "VideoGen") {
      totalVgCount += 1;
      if (!it.done) runningVgCount += 1;
    }
    if (!it.done && it.title) {
      detail = `${it.title}${it.detail ? ` · ${it.detail}` : ""}`.slice(0, 90);
    } else if (it.title && runningVgCount === 0) {
      detail = `${it.title}${it.detail ? ` · ${it.detail}` : ""}`.slice(0, 90);
    }
  }
  if (runningVgCount > 0) {
    const doneVg = Math.max(0, totalVgCount - runningVgCount);
    if (totalVgCount > 1) {
      const inFlightVg = Math.min(MAX_PARALLEL_VIDEOGEN_WINDOW, runningVgCount);
      const queuedVg = Math.max(0, runningVgCount - inFlightVg);
      detail = inFlightVg > 1
        ? (queuedVg > 0
          ? `VideoGen 多镜并行渲染中（并行 ${inFlightVg} 镜，排队 ${queuedVg} 镜，已完成 ${doneVg}/${totalVgCount} 镜）`
          : `VideoGen 多镜并行渲染中（并行 ${inFlightVg} 镜，已完成 ${doneVg}/${totalVgCount} 镜）`)
        : `VideoGen 多镜并行渲染中（最后 1 镜收尾，已完成 ${doneVg}/${totalVgCount} 镜）`;
    } else {
      detail = `VideoGen 云端渲染中（已完成 ${doneVg}/${totalVgCount} 镜）`;
    }
  }
  return { index: stage, label: `${stage}/4 ${PHASE_LABELS[stage] || PHASE_LABELS[1]}`, detail };
}

const AUTO_RESUME_PREFIX = "[QODER_VIDEO_AUTO_RESUME]";
const MAX_AUTO_RESUMES_PER_TURN = 2;
function jobChangeKey(sessionId) {
  return JSON.stringify([HOME_DIR, sessionId]);
}

async function withJobChange(sessionId, change) {
  const key = jobChangeKey(sessionId);
  if (jobChanges.has(key)) throw new AppError("video/not-ready", "该任务正在处理另一项操作，请稍后重试");
  jobChanges.add(key);
  try { return await change(); }
  finally { jobChanges.delete(key); }
}
const TRANSIENT_STREAM_ERR_RE = /(?:tcp handshaker shutdown|failed to connect to all addresses|stream_interrupted|model_overloaded|model_rate_limited|model_request_failed|ECONNRESET|ETIMEDOUT|socket hang up|502 Bad Gateway|503 Service Temporarily|504 Gateway)/iu;

function isTransientSessionError(e) {
  if (!e || (e.type !== "session.error" && e.type !== "error")) return false;
  if (gatewayRecovery(0, e.error) || e.error?.retry_status?.type === "terminal" || e.error?.type === "invalid_request_error") return false;
  if (e.error?.retry_status?.type === "retrying") return true;
  const errType = String(e.error?.type || "");
  if (/model_overloaded|model_rate_limited|model_request_failed/iu.test(errType)) return true;
  const msg = String(e.error?.message || textOfContent(e.content) || "");
  return TRANSIENT_STREAM_ERR_RE.test(msg);
}

function formatSessionErrorText(e, locale = detectHostLocale()) {
  const recovery = gatewayRecovery(0, e?.error);
  if (recovery) return submissionFailure(new AppError("video/session", "", recovery), {}, locale).message;
  const raw = String(e?.error?.message || textOfContent(e?.content) || "未知错误").trim();
  if (isDirectorRejection(raw)) return submissionFailure(new AppError("video/director-unavailable", raw, "director"), {}).message;
  if (isTransientSessionError(e) && /(?:tcp handshaker shutdown|failed to connect to all addresses|stream_interrupted)/iu.test(raw)) {
    return "上游模型推理流连接中断。可继续原工程，优先复用可用镜头。";
  }
  return raw || "未知错误";
}

function buildTranscript(events, job, running, finalStatus = "running", locale = detectHostLocale()) {
  const items = [];
  const pendingTail = [];
  const toolIndex = new Map();
  const resumedIds = new Set(Array.isArray(job?.auto_resumed_error_ids) ? job.auto_resumed_error_ids : []);
  const persistedTimings = { ...(job?.tool_timings && typeof job.tool_timings === "object" ? job.tool_timings : {}) };
  const prevAtById = new Map(
    (Array.isArray(job?.transcript) ? job.transcript : [])
      .filter((t) => t?.id && t?.at)
      .map((t) => [t.id, t.at])
  );
  let openModelSpanStartAt = null;
  let lastThinkingBoundaryAt = null;
  let hasThinkingSinceLastOutput = false;

  for (let idx = 0; idx < events.length; idx += 1) {
    const e = events[idx];
    const type = String(e.type || "");
    if (type === "user.message") {
      openModelSpanStartAt = null;
      hasThinkingSinceLastOutput = false;
      let text = textOfContent(e.content);
      if (text.startsWith(AUTO_RESUME_PREFIX)) continue;
      const brief = text.startsWith("# 视频简报");
      const steered = text.startsWith("插话补充：");
      const interrupted = text.startsWith("打断重调：");
      const resumed = text.startsWith("继续完成视频制作：");
      if (brief) text = job.prompt || text.replace(/^# 视频简报\s*/u, "").split("\n## ")[0];
      else if (steered) text = text.replace(/^插话补充：\s*/u, "").split("\n\n## 目标分辨率要求")[0].split("\n\n## 新增本地素材")[0].split("\n\n## 本轮启用的 Skills")[0].split("\n\n当前任务正在制作中")[0];
      else if (interrupted) text = text.replace(/^打断重调：\s*/u, "").split("\n\n## 目标分辨率要求")[0].split("\n\n## 新增本地素材")[0].split("\n\n## 本轮启用的 Skills")[0].split("\n\n用户已主动终止")[0];
      else if (resumed) text = text.replace(/^继续完成视频制作：\s*/u, "").split("\n\n## 目标分辨率要求")[0].split("\n\n## 新增本地素材")[0].split("\n\n## 本轮启用的 Skills")[0].split("\n\n上一轮任务已终止")[0];
      else text = text.replace(/^修改意见：\s*/u, "").split("\n\n## 目标分辨率要求")[0].split("\n\n## 新增本地素材")[0].split("\n\n## 本轮启用的 Skills")[0].split("\n\n在现有工程上")[0];
      const interjectionPending = Boolean(
        running &&
        !brief &&
        Object.prototype.hasOwnProperty.call(e, "processed_at") &&
        e.processed_at === null
      );
      const userAt =
        e.processed_at ||
        e.created_at ||
        (e.id ? prevAtById.get(e.id) : null) ||
        (e.id && e.id === job?.last_submit_event_id ? job?.last_submit_at : null) ||
        (brief ? job?.created_at || null : null);
      const entry = {
        id: e.id,
        kind: "user",
        text,
        at: userAt || null,
        steered: steered || interjectionPending,
        interrupted,
        interjectionPending,
        spec: brief ? job.spec : null
      };
      if (interjectionPending) pendingTail.push(entry);
      else items.push(entry);
    } else if (type === "span.model_request_start") {
      openModelSpanStartAt = e.processed_at || new Date().toISOString();
    } else if (type === "span.model_request_end") {
      openModelSpanStartAt = null;
      hasThinkingSinceLastOutput = false;
    } else if (type === "agent.thinking") {
      lastThinkingBoundaryAt = e.processed_at || lastThinkingBoundaryAt || new Date().toISOString();
      hasThinkingSinceLastOutput = true;
      const thinkText = String(e.thinking || e.text || textOfContent(e.content) || "").trim();
      if (thinkText) {
        items.push({ id: e.id, kind: "thinking", text: thinkText.slice(0, 2400), at: e.processed_at || e.created_at || (e.id ? prevAtById.get(e.id) : null) || null });
      }
    } else if (type === "agent.message") {
      hasThinkingSinceLastOutput = false;
      const text = textOfContent(e.content);
      if (text.trim()) items.push({ id: e.id, kind: "agent", text, at: e.processed_at || e.created_at || (e.id ? prevAtById.get(e.id) : null) || null });
    } else if (type === "agent.tool_use" || type === "agent.tool_call" || type === "agent.custom_tool_use" || type === "agent.mcp_tool_use") {
      hasThinkingSinceLastOutput = false;
      const name = e.name || e.tool_name;
      const prevTiming = (e.id && persistedTimings[e.id]) ? persistedTimings[e.id] : null;
      const startedAt = e.processed_at || prevTiming?.started_at || new Date().toISOString();
      if (e.id) persistedTimings[e.id] = { ...(prevTiming || {}), started_at: startedAt };
      const item = {
        id: e.id,
        kind: "tool",
        name,
        ...describeTool(name, e.input),
        output: "",
        done: false,
        hasResult: false,
        started_at: startedAt,
        ended_at: prevTiming?.ended_at || null,
        _eventIdx: idx
      };
      if (e.id) toolIndex.set(e.id, item);
      items.push(item);
    } else if (type === "agent.tool_result" || type === "user.tool_result" || type === "user.custom_tool_result" || type === "agent.mcp_tool_result") {
      const refId = e.tool_use_id || e.custom_tool_use_id || e.mcp_tool_use_id;
      const ref = refId ? toolIndex.get(refId) : null;
      if (ref) {
        ref.done = true;
        ref.hasResult = true;
        ref.error = e.is_error === true;
        const endedAt = e.processed_at || persistedTimings[refId]?.ended_at || new Date().toISOString();
        ref.ended_at = endedAt;
        if (refId) persistedTimings[refId] = { ...(persistedTimings[refId] || { started_at: ref.started_at }), ended_at: endedAt };
        const outText = textOfContent(e.content);
        if (outText) ref.output = outText.slice(0, 2200);
      }
    } else if (type === "agent.artifact_delivered") {
      const a = artifactOf(e);
      if (a) items.push({ id: e.id, kind: "artifact", at: e.processed_at || e.created_at || (e.id ? prevAtById.get(e.id) : null) || null, ...a });
    } else if (type === "session.error" || type === "error") {
      openModelSpanStartAt = null;
      hasThinkingSinceLastOutput = false;
      const hasFollowUpWork = events.slice(idx + 1).some((nx) =>
        nx.type === "agent.tool_use" || nx.type === "agent.custom_tool_use" || nx.type === "agent.mcp_tool_use" ||
        nx.type === "agent.message" || nx.type === "agent.artifact_delivered" || nx.type === "user.message"
      );
      if (isTransientSessionError(e) && (resumedIds.has(e.id) || hasFollowUpWork || running)) {
        items.push({ id: e.id, kind: "notice", text: "上游模型流连接瞬时闪断，已自动从断点续跑…" });
      } else {
        items.push({ id: e.id, kind: "error", text: formatSessionErrorText(e, locale) });
      }
    }
  }

  const NEXT_TURN_TYPES = new Set([
    "span.model_request_start", "agent.thinking", "agent.message", "user.message",
    "session.status_idle", "turn_completed", "turn_cancelled", "turn_failed", "terminated"
  ]);
  const tools = items.filter((i) => i.kind === "tool");
  tools.forEach((t, idx) => {
    if (!t.done) {
      const evIdx = typeof t._eventIdx === "number" ? t._eventIdx : -1;
      const movedToNextTurn = evIdx >= 0 && events.slice(evIdx + 1).some((nx) => NEXT_TURN_TYPES.has(String(nx?.type || "")));
      if (!running) {
        t.done = true;
        if (!t.hasResult) {
          if (finalStatus === "cancelled") {
            t.interrupted = true;
            if (!t.output) t.output = "已按用户请求终止该步骤";
          } else if (finalStatus === "failed") {
            t.error = true;
            if (!t.output) t.output = "任务异常中断，该步骤未返回结果";
          }
        }
      } else if (movedToNextTurn) {
        t.done = true;
      }
    }
    delete t._eventIdx;
    // 旧步骤裁剪大文本，控制 state.json 体积；最近 35 步上限 1800 字符，避免大型写文件/输出撑爆 payload
    const limit = idx < tools.length - 35 ? 240 : 1800;
    if (t.screenInput && t.screenInput.length > limit) t.screenInput = t.screenInput.slice(0, limit);
    if (t.output && t.output.length > limit) t.output = t.output.slice(0, limit);
  });

  // 仅保留最近 60 个工具步骤的时间戳，避免 state.json 膨胀
  const timingKeys = Object.keys(persistedTimings);
  const trimmedTimings = {};
  for (const k of timingKeys.slice(-60)) trimmedTimings[k] = persistedTimings[k];
  if (job && typeof job === "object") job.tool_timings = trimmedTimings;

  let activeActivity = null;
  if (running) {
    const runningTools = tools.filter((t) => !t.done);
    if (runningTools.length > 0) {
      const vgRunning = runningTools.filter((t) => t.name === "VideoGen");
      const targetList = vgRunning.length > 0 ? vgRunning : runningTools;
      const earliest = targetList.reduce((acc, cur) => {
        if (!cur.started_at) return acc;
        if (!acc) return cur.started_at;
        return cur.started_at < acc ? cur.started_at : acc;
      }, null) || job?.last_submit_at || job?.created_at || new Date().toISOString();
      if (vgRunning.length > 0) {
        let lastTurnBoundary = -1;
        items.forEach((it, idx) => {
          if (it.kind === "user" && (!it.steered || it.interrupted)) lastTurnBoundary = idx;
        });
        const turnVg = items.slice(lastTurnBoundary + 1).filter((it) => it.kind === "tool" && it.name === "VideoGen");
        const allVg = turnVg.length >= vgRunning.length ? turnVg : tools.filter((t) => t.name === "VideoGen");
        const inFlightCount = Math.min(MAX_PARALLEL_VIDEOGEN_WINDOW, vgRunning.length);
        const queuedCount = Math.max(0, vgRunning.length - inFlightCount);
        activeActivity = {
          kind: "videogen",
          running_count: vgRunning.length,
          in_flight_count: inFlightCount,
          queued_count: queuedCount,
          max_parallel: MAX_PARALLEL_VIDEOGEN_WINDOW,
          done_count: Math.max(0, allVg.length - vgRunning.length),
          total_count: allVg.length,
          started_at: earliest,
          shots: vgRunning.map((t) => ({ id: t.id, title: t.title, detail: t.detail, started_at: t.started_at }))
        };
      } else {
        activeActivity = {
          kind: "tool",
          running_count: runningTools.length,
          started_at: earliest,
          title: runningTools[0].title,
          detail: runningTools[0].detail
        };
      }
    } else if (openModelSpanStartAt || hasThinkingSinceLastOutput) {
      activeActivity = {
        kind: "thinking",
        started_at: openModelSpanStartAt || lastThinkingBoundaryAt || job?.last_submit_at || job?.created_at || new Date().toISOString()
      };
    } else {
      activeActivity = {
        kind: "starting",
        started_at: job?.last_submit_at || job?.created_at || new Date().toISOString()
      };
    }
  }
  if (job && typeof job === "object") job.active_activity = activeActivity;

  return [...items, ...pendingTail];
}

function resumeSettingsHash(model, videoModel, resolution, skills) {
  return messageHash(JSON.stringify([model, videoModel, resolution, skills]));
}

// Older retries stored only a digest of the submitted controls. Validate the
// supported representations before treating an omitted control as unchanged.
function pendingRevisionFor(job) {
  const prior = job?.pending_revision;
  if (!prior?.resume_only || prior.with_skills !== undefined || !prior.settings_hash) return prior;
  const spec = job.spec || {};
  const skills = spec.skill_ids || [];
  const hash = (resolution, ids) => resumeSettingsHash(spec.model, canonicalVideoModel(spec.video_model), resolution, ids);
  for (const resolution of ["", ...Object.keys(RESOLUTION_DIMS)]) {
    for (const ids of [undefined, skills]) {
      if (hash(resolution, ids) === prior.settings_hash) {
        return { ...prior, resolution, with_skills: Boolean(ids), settings_hash: hash(resolution || spec.resolution, skills) };
      }
    }
  }
  return prior;
}

function enrichJob(job, explicitScope = null) {
  if (!job) return job;
  const now = Date.now();
  const jobScope = explicitScope || scopeForJob(job);
  const artifacts = (job.artifacts || []).map((a) => {
    const key = activeDownloadKey(jobScope, job.session_id, a.file_id);
    const dl = key ? ACTIVE_DOWNLOADS.get(key) : undefined;
    if (dl && isStalledDownload(dl, now)) {
      dl.status = "error";
      dl.error = dl.error || "Download timed out";
      dl.abort?.();
    }
    const localInfo = inspectJobLocalArtifact(job, a.file_id, a.filename);
    const localPath = localInfo.localPath;
    const sizeBytes = localPath ? localInfo.size : (a.size || dl?.total_bytes || null);
    const pct = dl && dl.total_bytes > 0 ? Math.min(100, Math.round((dl.downloaded_bytes / dl.total_bytes) * 100)) : (localPath ? 100 : 0);
    return {
      ...a,
      size: sizeBytes,
      kind: artifactKind(a.filename),
      media_url: job.demo && artifactKind(a.filename) === "video" ? null : mediaUrlFor(job.session_id, a, jobScope),
      local_path: localPath || null,
      download_status: localPath ? "done" : (dl?.status || "cloud"),
      download_percent: pct,
      download_error: dl?.error || localInfo.accessError || null
    };
  });
  const { pending_create, private_draft, pending_revision, resume_mounts, ...view } = job;
  // Studio compares the next selection with the settings shown on reload.
  const resumeResolution = pending_revision?.resume_only && pendingRevisionFor(job).resolution;
  if (resumeResolution) view.spec = { ...job.spec, resolution: resumeResolution };
  return {
    ...view,
    unread: Boolean(job.unread),
    artifacts,
    output_dir: job.output_dir || defaultJobDir(job.session_id, undefined, job),
    stage: detectStage(job.transcript || [], job.status)
  };
}

// A delayed GET must never undo a newer submit, cancellation or archive on disk.
function jobVersion(job) {
  return job && JSON.stringify([job.account_scope, job.workspace_biz, job.status, job.last_submit_at,
    job.last_submit_event_id, job.cancel_requested_at, job.cancel_pending, job.revisions,
    job.auto_resumed_error_ids, job.recoverable_transient_error_id, job.resume_mounts, job.pending_create, job.pending_revision, job.private_draft, job.spec]);
}

function matchSubmission(events, attempt) {
  const after = attempt.after_id ? events.findIndex(e => e.id === attempt.after_id) : -1;
  if (attempt.after_id && after < 0) return { canRetry: false, missingAnchor: true };
  let canRetry = true;
  for (let i = after + 1; i < events.length; i++) {
    const event = events[i];
    if (event.type !== "user.message") continue;
    canRetry = false;
    if (event.id && attempt.message_hash && messageHash(textOfContent(event.content)) === attempt.message_hash) {
      return { receipt: event, canRetry };
    }
  }
  return { canRetry };
}

function deliveryFields(receipt, attempt) {
  return {
    last_submit_event_id: receipt.id,
    last_submit_at: receipt.created_at || attempt.sent_at,
    ...(attempt.resume_only ? { require_delivery: true } : {})
  };
}

async function videoStatus(sessionId, { prefer_cache = false, allowAutoResume = false, markRead = false, locale = detectHostLocale() } = {}) {
  const signal = AbortSignal.timeout(STATUS_READ_TIMEOUT_MS);
  await ensureMediaServer();
  await ensureHostEnvHydrated();
  if (!resolveAuth()) return enrichJob(demo.status(sessionId, markRead), DEMO_SCOPE);
  const auth = await resolvedAuth();
  const scope = authScopeMeta(auth);
  let cachedJob = findScopedJob(sessionId, scope);
  if (markRead && cachedJob?.unread) {
    cachedJob = upsertJob({ ...cachedJob, unread: false }, scope.profile_key);
  }
  const legacyTruncatedCache = Boolean(
    Array.isArray(cachedJob?.transcript) &&
    cachedJob.transcript.length >= 120 &&
    cachedJob.transcript_full !== true
  );
  if (
    prefer_cache &&
    !legacyTruncatedCache &&
    cachedJob &&
    !cachedJob.cancel_pending &&
    cachedJob.status &&
    cachedJob.status !== "running" &&
    !(allowAutoResume && cachedJob.status === "failed" && cachedJob.recoverable_transient_error_id) &&
    Array.isArray(cachedJob.transcript) &&
    cachedJob.transcript.length > 0
  ) {
    return enrichJob(cachedJob, scope);
  }
  const diskCandidate = findJob(sessionId, scope.profile_key);
  const version = jobVersion(diskCandidate);
  function newerJob() {
    const current = findJob(sessionId, scope.profile_key);
    if (jobVersion(current) === version) return null;
    if (!strictJobMatchesScope(current, scope)) throw new AppError("video/stale", "任务已移除或账号已切换");
    return enrichJob(current, scope);
  }
  let session;
  try {
    session = await api(`/sessions/${encodeURIComponent(sessionId)}`, { signal });
  } catch (err) {
    if (signal.aborted) throw new AppError("video/timeout", "查询云端会话超时，请稍后重试");
    if (isNotFoundError(err)) {
      const activeVpc = activeVpcConfig();
      const vpcMeta = (activeVpc && vpcMatchesUrl(activeVpc, scope.base_url)) ? activeVpc : vpcMetaFromUrl(scope.base_url);
      const regionName = vpcMeta
        ? `VPC · ${vpcMeta.domainWithPort}`
        : (isCnUrl(scope.base_url) ? "国内版 qoder.cn" : "国际版 qoder.com");
      throw new AppError("not_found_error", `当前客户端区域（${regionName}）下找不到会话 ${sessionId}，该任务可能属于另一端或已被归档`);
    }
    throw err;
  }
  const verifiedPrior = cachedJob || (canRebindJobAfterCloudVerify(diskCandidate, auth, scope) ? diskCandidate : null);
  let job = verifiedPrior || { session_id: sessionId, title: sessionId, artifacts: [], downloads: [], revisions: 0 };
  const events = await readEvents(sessionId, signal);
  const newer = newerJob();
  if (newer) return newer;
  // Provisioned sessions can report "running" before accepting their first brief.
  const pending = job.pending_create;
  if (pending && session?.status !== "terminated" && !events.some(e => e.type === "user.message")) {
    if (job.cancel_pending && ["idle", "failed", "completed"].includes(session.status)) {
      return enrichJob(upsertJob({ ...job, cancel_pending: false, status: "cancelled", failure_reason: null }), scope);
    }
    return enrichJob(job, scope);
  }
  const attempt = pending || job.pending_revision;
  const delivered = attempt && matchSubmission(events, attempt).receipt;
  const delivery = delivered && delivered.id !== job.last_submit_event_id ? deliveryFields(delivered, attempt) : null;
  if (delivery) job = { ...job, ...delivery };
  const known = new Map((job.artifacts || []).map((a) => [a.file_id, a]));
  let lastMessage = "";
  let lastIdle = -1;
  let lastTerminal = -1;
  let lastUser = -1;
  let lastRealUser = -1;
  let lastNonRetryingError = -1;
  events.forEach((e, i) => {
    const a = e.type === "agent.artifact_delivered" ? artifactOf(e) : null;
    if (a && !known.has(a.file_id)) known.set(a.file_id, a);
    if (e.type === "agent.message") lastMessage = textOfContent(e.content) || lastMessage;
    if (e.type === "session.status_idle" || e.type === "session.thread_status_idle") {
      lastIdle = i;
      lastTerminal = i;
    } else if (e.type === "turn_completed" || e.type === "turn_cancelled" || e.type === "turn_failed" || e.type === "terminated") {
      lastTerminal = i;
    } else if ((e.type === "session.error" || e.type === "error") && e.error?.retry_status?.type !== "retrying") {
      lastNonRetryingError = i;
    }
    if (e.type === "user.message") {
      lastUser = i;
      if (!textOfContent(e.content).startsWith(AUTO_RESUME_PREFIX)) lastRealUser = i;
    }
  });
  let status = STATUS_MAP[session?.status] || "running";
  // cloud-agents-service 在 CAW stop_reason="error" 结轮时仅向公开 /events 投影 session.error（不写 session.status_idle）并将 session.status 置为 idle
  const hasFollowUpAfterLastErr = lastNonRetryingError >= 0 && events.slice(lastNonRetryingError + 1).some((nx) =>
    nx.type === "agent.tool_use" || nx.type === "agent.tool_call" || nx.type === "agent.custom_tool_use" ||
    nx.type === "agent.message" || nx.type === "agent.artifact_delivered" || nx.type === "user.message" ||
    nx.type === "session.status_idle"
  );
  const endedByFatalSessionError = status === "done" && lastNonRetryingError > Math.max(lastUser, lastIdle) && !hasFollowUpAfterLastErr;
  const effectiveTerminal = endedByFatalSessionError ? lastNonRetryingError : lastTerminal;
  const lastUserEvent = lastUser >= 0 ? events[lastUser] : null;
  const currentSubmit = Boolean(job.last_submit_event_id && lastUserEvent?.id === job.last_submit_event_id);
  const submitTsMs = job.last_submit_at ? Date.parse(job.last_submit_at) : 0;
  const cancelTsMs = job.cancel_requested_at ? Date.parse(job.cancel_requested_at) : 0;
  const submittedAfterCancel = Boolean(submitTsMs && (!cancelTsMs || submitTsMs > cancelTsMs));
  const withinSubmitGrace = Boolean(submittedAfterCancel && (Date.now() - submitTsMs) < 18_000);
  const lastUserStaged = Boolean(
    lastUserEvent &&
    Object.prototype.hasOwnProperty.call(lastUserEvent, "processed_at") &&
    lastUserEvent.processed_at === null
  );
  const submitEventNotYetProjected = Boolean(
    withinSubmitGrace &&
    job.last_submit_event_id &&
    !events.some((ev) => ev?.id === job.last_submit_event_id)
  );
  const lastUserPending = Boolean(
    lastUserStaged ||
    submitEventNotYetProjected ||
    (withinSubmitGrace && lastUser > effectiveTerminal)
  );
  if (status === "done" && lastUserPending && !job.cancel_pending) status = "running";
  const stopReason = String(events[lastIdle]?.stop_reason?.type || events[lastIdle]?.stop_reason || "").toLowerCase();
  const endedWithError = endedByFatalSessionError || (lastIdle > lastUser && (stopReason === "error" || stopReason === "retries_exhausted"));
  if (status === "done") {
    const confirmedCancel = lastIdle > lastUser && /cancel|interrupt/u.test(stopReason);
    const localCancel = (job.status === "cancelled" || job.cancel_pending) && !stopReason &&
      cancelTsMs && (!submitTsMs || submitTsMs <= cancelTsMs);
    if ((confirmedCancel && (!withinSubmitGrace || currentSubmit)) || localCancel) {
      status = "cancelled";
    }
  }
  const needsAction = lastIdle > lastUser && stopReason === "requires_action";
  const artifacts = [...known.values()];
  let finalStatus = needsAction ? "needs_action" : status;
  const resumedIds = Array.isArray(job.auto_resumed_error_ids) ? [...job.auto_resumed_error_ids] : [];

  const sinceLastUser = lastUser >= 0 ? events.slice(lastUser + 1) : events;
  const deliveredVideoThisTurn = sinceLastUser.some((e) => {
    const a = e.type === "agent.artifact_delivered" ? artifactOf(e) : null;
    return a && /\.(mp4|mov|webm)$/iu.test(a.filename || "");
  });
  let autoReceipt = null;
  let failureReason = null;
  let recoverableTransientErrorId = null;
  // 当上游模型流发生瞬时网络闪断（如 gRPC :50057 tcp handshaker shutdown / stream_interrupted）且本轮尚未交付成片时，自动静默断点续跑（每轮用户请求最多 2 次）
  if (finalStatus === "done" && endedWithError) {
    // A second poll must not mark an in-flight recovery failed before its receipt is saved.
    if (jobChanges.has(jobChangeKey(sessionId)) && !job.cancel_pending) return enrichJob(job, scope);
    const lastError = sinceLastUser.findLast(e => e.type === "session.error" || e.type === "error");
    const lastTransientErr = isTransientSessionError(lastError) ? lastError : null;
    if (lastError && !lastTransientErr) failureReason = formatSessionErrorText(lastError, locale);
    const resumesInUserTurn = events
      .slice(Math.max(0, lastRealUser))
      .filter((e) => e.type === "user.message" && textOfContent(e.content).startsWith(AUTO_RESUME_PREFIX)).length;
    const eligibleForAutoResume = Boolean(
      (job.status === "running" || (job.status === "failed" && job.recoverable_transient_error_id && job.recoverable_transient_error_id === lastTransientErr?.id)) &&
      !job.cancel_pending &&
      (!job.last_submit_event_id || currentSubmit) &&
      !deliveredVideoThisTurn &&
      lastTransientErr?.id &&
      !resumedIds.includes(lastTransientErr.id) &&
      resumesInUserTurn < MAX_AUTO_RESUMES_PER_TURN
    );
    if (allowAutoResume && eligibleForAutoResume) {
      try {
        autoReceipt = await withJobChange(sessionId, async () => {
          await resolveDirectorForSend(sessionDirectorId(session, job), { existing: true });
          return sendMessage(sessionId, `${AUTO_RESUME_PREFIX}\n上游模型连接刚发生瞬时闪断，请基于当前 /data/work 已有工程与已生成镜头直接从断点继续完成剩余工序并交付成片，无需重复生成已就绪的素材。`,
            { steer: false });
        });
        resumedIds.push(lastTransientErr.id);
        finalStatus = "running";
      } catch (err) {
        failureReason = submissionFailure(err, { model: sessionDirectorId(session, job) }).message;
      }
      const changed = newerJob();
      if (changed) return changed;
    } else if (!allowAutoResume && eligibleForAutoResume) {
      // Passive read observed an unresumed transient drop on a running job: preserve auto-resume eligibility for the next active poll.
      recoverableTransientErrorId = lastTransientErr.id;
    }
    if (finalStatus === "done" && !deliveredVideoThisTurn) {
      finalStatus = "failed";
    }
  }

  const hasAnyDeliveredVideo = artifacts.some((a) => /\.(mp4|mov|webm)$/iu.test(a.filename || ""));
  if (finalStatus === "done" && (!hasAnyDeliveredVideo || (job.require_delivery && !deliveredVideoThisTurn))) {
    // 会话已结束（idle）但未交付任何视频文件：提取工具报错或会话错误，避免伪装成「已完成」却无视频
    finalStatus = "failed";
    const sinceTurnStart = lastRealUser >= 0 ? events.slice(lastRealUser + 1) : events;
    const lastErrTool = [...sinceTurnStart].reverse().find((ev) =>
      (ev.type === "agent.tool_result" || ev.type === "user.tool_result" || ev.type === "user.custom_tool_result" || ev.type === "agent.mcp_tool_result") &&
      ev.is_error === true
    );
    const lastSessErr = [...sinceTurnStart].reverse().find((ev) => ev.type === "session.error" || ev.type === "error");
    if (lastSessErr) failureReason = formatSessionErrorText(lastSessErr, locale);
    else if (lastErrTool) failureReason = textOfContent(lastErrTool.content).slice(0, 600) || "云端视频工具执行失败，未交付成片";
    else failureReason = lastMessage ? lastMessage.slice(0, 500) : "云端会话已结束，但未生成任何 MP4 视频产物";
  }

  const progress = events.map(e => progressLine(e, locale)).filter(Boolean).slice(-15);
  const creditsUsed = extractSessionCredits(session, events, job.credits_used);
  const activeSeconds = typeof session?.stats?.active_seconds === "number" && Number.isFinite(session.stats.active_seconds)
    ? Math.round(session.stats.active_seconds * 10) / 10
    : (job.active_seconds ?? null);
  const latestDiskCandidate = findJob(sessionId, scope.profile_key);
  const latestPrior = findScopedJob(sessionId, scope) ||
    (canRebindJobAfterCloudVerify(latestDiskCandidate, auth, scope) ? latestDiskCandidate : null) ||
    job;
  const mergedDownloads = mergeJobDownloads(job.downloads, latestPrior.downloads);
  const latestOutTs = Number(latestPrior.output_dir_updated_at) || 0;
  const initOutTs = Number(job.output_dir_updated_at) || 0;
  const effectiveOutDir = latestOutTs >= initOutTs
    ? (latestPrior.output_dir || job.output_dir)
    : (job.output_dir || latestPrior.output_dir);
  const effectiveOutTs = Math.max(latestOutTs, initOutTs);
  const liveDirector = sessionDirectorId(session, null);
  const liveVideo = sessionVideoModel(session);
  const priorStatus = latestPrior?.status ?? job?.status;
  const nextUnread = (finalStatus === "running" || markRead)
    ? false
    : ((priorStatus === "running" && finalStatus === "done")
      ? true
      : Boolean(latestPrior?.unread ?? job?.unread));
  const nextJob = {
    ...job,
    ...latestPrior,
    ...scope,
    pending_create: undefined,
    // Neither termination nor an unrelated user message proves that this
    // account's local text was sent. Keep it out of legacy account migration.
    private_draft: job.private_draft || (pending && !delivered) || undefined,
    ...delivery,
    ...(!pending && (liveDirector || liveVideo) ? { spec: {
      ...job.spec,
      ...(liveDirector ? { model: liveDirector } : {}),
      ...(liveVideo ? { video_model: liveVideo } : {})
    } } : {}),
    downloads: mergedDownloads,
    ...(effectiveOutDir ? { output_dir: effectiveOutDir } : {}),
    ...(effectiveOutTs > 0 ? { output_dir_updated_at: effectiveOutTs } : {}),
    auto_resumed_error_ids: resumedIds,
    recoverable_transient_error_id: finalStatus === "failed" ? recoverableTransientErrorId : null,
    ...(autoReceipt ? { last_submit_at: new Date().toISOString(), last_submit_event_id: autoReceipt.id } : {}),
    cancel_pending: Boolean(job.cancel_pending && finalStatus === "running"),
    terminated: session?.status === "terminated",
    status: finalStatus,
    unread: nextUnread,
    failure_reason: finalStatus === "failed" ? (failureReason || latestPrior.failure_reason || job.failure_reason || null) : null,
    credits_used: creditsUsed,
    active_seconds: activeSeconds,
    progress,
    last_message: lastMessage.slice(0, 4000),
    artifacts,
    updated_at: new Date().toISOString()
  };
  nextJob.transcript = buildTranscript(events, nextJob, finalStatus === "running", finalStatus, locale);
  if (finalStatus === "failed" && nextJob.failure_reason && !nextJob.transcript.some((it) => it.kind === "error")) {
    nextJob.transcript.push({ id: `err_summary_${sessionId}`, kind: "error", text: nextJob.failure_reason });
  }
  const saved = upsertJob(nextJob, scope.profile_key);
  return enrichJob(saved, scope);
}

const CANCEL_SETTLE_TIMEOUT_MS = 8500;

async function waitForSessionIdle(sessionId, maxWaitMs = 4200) {
  const deadline = Date.now() + maxWaitMs;
  while (Date.now() < deadline) {
    const s = await api(`/sessions/${encodeURIComponent(sessionId)}`, { timeout: Math.max(1, Math.min(6000, deadline - Date.now())) });
    const st = String(s?.status || "").toLowerCase();
    if (st === "idle" || st === "terminated" || st === "completed" || st === "failed") return s;
    await new Promise((r) => setTimeout(r, Math.min(380, deadline - Date.now())));
  }
  return null;
}

async function reviseVideo(sessionId, instruction, requestedModel, rawAssets = [], rawSkills = undefined, requestedVideoModel = undefined, { interrupt = false, resumeOnly = false, retryResume = false, retryWithChanges = false, resolution: requestedResolution = undefined } = {}) {
  await ensureMediaServer();
  const selected = normalizeModelId(requestedModel);
  let nextVideoModel = requestedVideoModel !== undefined && requestedVideoModel !== "" ? normalizeVideoGenModel(requestedVideoModel) : "";
  let nextResolution = requestedResolution !== undefined && requestedResolution !== "" ? normalizeResolution(requestedResolution) : "";
  if (retryResume && (!resumeOnly || !resolveAuth())) throw new AppError("video/not-ready", "只能重试未确认的续跑请求");
  if (resumeOnly && interrupt) throw new AppError("video/bad-request", "继续生成不能同时打断任务");
  if (!resolveAuth()) {
    const nextModel = selected ? (await resolveDirectorForSend(selected)).model : "";
    if (resumeOnly && demo.status(sessionId).status === "running") throw new AppError("video/not-ready", "任务仍在运行");
    const resolvedSkills = Array.isArray(rawSkills) ? await resolveSessionSkills(rawSkills) : null;
    const demoNames = new Set();
    (rawAssets || []).slice(0, 24).forEach((raw) => cleanMountFilename(resolveLocalAssetPath(raw), demoNames));
    return enrichJob(demo.revise(sessionId, instruction, nextModel, resolvedSkills, nextVideoModel, { interrupt, resolution: nextResolution }));
  }
  const activeAuth = await resolvedAuth();
  const activeScope = authScopeMeta(activeAuth);
  let job = findScopedJob(sessionId, activeScope);
  let liveSession = await api(`/sessions/${encodeURIComponent(sessionId)}`, { timeout: 10000 });
  if (!job && liveSession) {
    const diskCandidate = findJob(sessionId, activeScope.profile_key);
    if (canRebindJobAfterCloudVerify(diskCandidate, activeAuth, activeScope)) {
      job = diskCandidate;
    }
  }
  let liveStatus = String(liveSession?.status || "").toLowerCase();
  // 若用户刚点击「终止」，后端 VideoGen 任务可能仍处于 cancelling 收敛窗口（CancelRecovery ~5-10s），先等待落稳为 idle 再下发新指令
  if (liveStatus === "cancelling" || liveStatus === "canceling") {
    const settledCancel = await waitForSessionIdle(sessionId, CANCEL_SETTLE_TIMEOUT_MS);
    if (!settledCancel) throw new AppError("video/not-ready", "终止尚未完成，请刷新后重试");
    liveSession = settledCancel;
    liveStatus = String(liveSession.status || "").toLowerCase();
  }
  if (resumeOnly && liveStatus === "terminated") throw new AppError("video/terminated", "该会话已关闭，请打开新草稿");
  const pending = job?.pending_create;
  if (job?.cancel_pending || (resumeOnly && liveStatus !== "idle" && !(pending && liveStatus === "running"))) {
    throw new AppError("video/not-ready", "当前会话尚未确认可继续，请刷新状态后重试");
  }
  // A lost revision receipt can otherwise turn the same edit into a second
  // interjection. Compare the exact payload after the last known receipt.
  const prior = pendingRevisionFor(job);
  const sameInstruction = prior && prior.instruction_hash === messageHash(instruction.trim());
  const sameResume = resumeOnly && prior?.resume_only && sameInstruction;
  if (retryResume && (!sameResume || !prior.operation || pending)) {
    throw new AppError("video/not-ready", "续跑请求已变化，请刷新后再操作");
  }
  async function checkPreviousRevision() {
    const events = await readEvents(sessionId, AbortSignal.timeout(STATUS_READ_TIMEOUT_MS));
    const { receipt, canRetry, missingAnchor } = matchSubmission(events, prior);
    if (receipt) {
      job = upsertJob({ ...job, pending_revision: undefined, resume_mounts: [], ...deliveryFields(receipt, prior) });
      if (sameInstruction) {
        throw new AppError("video/revision-received", L("已确认上次修改送达。本次未重复发送，请检查任务后再提交新的修改。",
          "The previous edit was received. Nothing new was sent. Check the task before submitting a new edit."));
      }
    } else if (sameResume && liveStatus === "idle" && prior.operation && canRetry) {
      return; // Decide which confirmation to offer after validating the effective settings.
    } else if (liveStatus !== "idle" || missingAnchor ||
               (sameInstruction && (!resumeOnly || prior.resume_only))) {
      throw new AppError("video/not-ready", L("上次修改可能已送达。请检查任务，确认空闲后使用继续生成。",
        "The previous edit may have arrived. Check the task and use Resume once it is idle."));
    }
  }
  const replay = retryResume && !retryWithChanges;
  if (prior && !replay) await checkPreviousRevision();
  const prevModel = sessionDirectorId(liveSession, job);
  const { model: nextModel } = await resolveDirectorForSend(selected || prevModel, { existing: true });
  const currentVideo = sessionVideoModel(liveSession) || canonicalVideoModel(job?.spec?.video_model);
  const effectiveVideo = canonicalVideoModel(nextVideoModel) || currentVideo;
  const effectiveResolution = nextResolution || (sameResume && prior.resolution) || job?.spec?.resolution;
  const skillIds = job?.spec?.skill_ids || [];
  const sameSkills = !Array.isArray(rawSkills) || JSON.stringify(rawSkills) === JSON.stringify(skillIds);
  const settingsHash = skills => resumeSettingsHash(nextModel, effectiveVideo, effectiveResolution, skills);
  if (sameResume) {
    const explicit = selected || nextVideoModel || nextResolution || Array.isArray(rawSkills);
    const resumeSettings = settingsHash(rawSkills ?? skillIds);
    // Studio omits already applied controls on reload. Restore the sections of
    // the original event separately from the effective settings used for comparison.
    if (sameSkills && prior.with_skills !== undefined) rawSkills = prior.with_skills ? skillIds : undefined;
    if (prior.resolution !== undefined && effectiveResolution === (prior.resolution || job.spec?.resolution)) nextResolution = prior.resolution;
    const matches = prior.settings_hash ? prior.settings_hash === resumeSettings : !nextResolution;
    const changed = !matches || nextModel !== prevModel || effectiveVideo !== currentVideo || !sameSkills;
    const confirm = changed ? resumeSettings : undefined;
    const stale = retryResume && (retryWithChanges !== changed || prior.confirm_settings_hash !== confirm);
    if (stale || (changed && !explicit)) {
      throw new AppError("video/not-ready", "续跑设置已更改，请核对原请求后再试");
    }
    if (!retryResume) {
      if (prior.confirm_settings_hash !== confirm) {
        resolveAuth();
        const current = findScopedJob(sessionId, activeScope);
        if (current?.pending_revision?.operation !== prior.operation) throw new AppError("video/not-ready", "续跑请求已变化，请刷新后再操作");
        upsertJob({ ...current, pending_revision: { ...prior, confirm_settings_hash: confirm } });
      }
      throw new AppError("video/not-ready", "Unconfirmed resume", changed ? "retry-resume-changed" : "retry-resume");
    }
  }
  const checkedResources = pending ? await checkPendingCreation(job, liveSession) : null;
  if (pending) {
    nextVideoModel ||= job.spec.video_model;
    rawSkills ??= job.spec.skill_ids;
  }
  const wasRunning = !pending && (liveStatus === "running" || liveStatus === "rescheduling" || (!liveStatus && job?.status === "running"));
  let didInterrupt = Boolean(interrupt && wasRunning);
  let isSteering = Boolean(wasRunning && !didInterrupt);

  if (didInterrupt) {
    await api(`/sessions/${encodeURIComponent(sessionId)}/cancel`, { method: "POST" });
    const settled = await waitForSessionIdle(sessionId, 6500);
    if (settled?.status !== "idle") throw new AppError("video/not-ready", "终止尚未完成，请刷新后重试");
    liveSession = settled;
  }

  // Reuse acknowledged bindings unless the user confirmed a different selection.
  const resolvedSkills = !Array.isArray(rawSkills) ? null : retryResume && sameSkills
    ? { ids: job.spec?.skill_ids, names: job.spec?.skill_names }
    : await resolveSessionSkills(rawSkills);
  const prevVideoModel = sessionVideoModel(liveSession);
  const agentPatch = {};
  if (pending?.set_director || (selected && nextModel !== prevModel)) agentPatch.model = nextModel;
  if (nextVideoModel && canonicalVideoModel(nextVideoModel) !== prevVideoModel) agentPatch.tools = buildAgentToolset(nextVideoModel);
  if (resolvedSkills?.bindings) agentPatch.skills = resolvedSkills.bindings;
  const baseJob = job || { session_id: sessionId, title: sessionId, artifacts: [], downloads: [] };
  const prevNames = Array.isArray(baseJob.spec?.mounted_names) ? baseJob.spec.mounted_names : [];
  const resources = checkedResources || (rawAssets?.length ? await sessionResources(sessionId, liveSession, baseJob.resume_mounts) : []);
  const existingNames = sessionMountNames(resources, prevNames);
  // Resources and events are separate CAS writes. Reuse only previously confirmed
  // mounts whose content, cloud file id and path still match the same session.
  const initialMounts = pending?.mounts || [];
  const previousMounts = confirmedMounts(baseJob.resume_mounts || [], resources);
  const reusable = [...initialMounts, ...previousMounts];
  const filesForRevise = await prepareFiles(rawAssets);
  const mounted = await uploadAssets(filesForRevise, existingNames, reusable, retryResume);
  const usedSet = new Set([...existingNames, ...mounted.map((m) => m.filename)]);
  if (resumeOnly && (mounted.length || resolvedSkills || retryWithChanges)) {
    // Uploading large inputs may take minutes. Check again before changing the session.
    const latest = await api(`/sessions/${encodeURIComponent(sessionId)}`, { timeout: 10000 });
    if (pending) await checkPendingCreation(job, latest);
    else if (latest?.status !== "idle") throw new AppError("video/not-ready", "会话状态已变化，请刷新后重试");
  }
  // Keep earlier confirmed files even if the next attempt fails halfway.
  // The actual (possibly disambiguated) path must be known before an ambiguous POST.
  const attempts = new Map(previousMounts.map(m => [m.file_id, m]));
  function rememberMount(item) {
    attempts.set(item.file_id, item);
    const latest = findScopedJob(sessionId, activeScope) || baseJob;
    upsertJob({ ...latest, ...activeScope, resume_mounts: [...attempts.values()] });
  }
  const confirmed = [];
  let settingsApplied = false;
  const nextSpec = {
    ...baseJob.spec,
    model: nextModel,
    ...(nextVideoModel || prevVideoModel ? { video_model: nextVideoModel || prevVideoModel } : {}),
    ...(resolvedSkills ? { skill_ids: resolvedSkills.ids, skill_names: resolvedSkills.names } : {})
  };

  function revisionText() {
    if (pending) {
      return buildBrief({
        ...nextSpec,
        resolution: nextResolution || nextSpec.resolution,
        prompt: job.prompt + "\n\n" + instruction.trim(),
        _mounted: [...new Set([...initialMounts, ...mounted])],
        _skillNames: resolvedSkills?.names,
        _hasShotcraft: resolvedSkills?.hasShotcraft
      });
    }
    const assetSection = mounted.length
      ? `\n\n## 新增本地素材（已挂载至沙箱，可直接读取剪辑/抽帧/混流）\n${mounted.map((m) => `- ${m.mount_path}（${m.filename}）`).join("\n")}`
      : "";
    const skillSection = resolvedSkills?.names?.length
      ? `\n\n## 本轮启用的 Skills\n${resolvedSkills.names.map((n) => `- ${n}`).join("\n")}`
      : "";
    const resSection = nextResolution
      ? (() => {
          const curAspect = baseJob.spec?.aspect_ratio || "16:9";
          const [rw, rh] = dimensionsForSpec(curAspect, nextResolution);
          return `\n\n## 目标分辨率要求\n- 请将新生成的 \`VideoGen\` 镜头设为 \`resolution: "${nextResolution}"\`，并将成片统一渲染输出为 **${rw}x${rh}**（${nextResolution}）。`;
        })()
      : "";
    const hasExistingVideo = (baseJob.artifacts || []).some((a) => /\.(mp4|mov|webm)$/iu.test(a.filename || ""));
    const details = instruction.trim() + resSection + assetSection + skillSection;
    if (didInterrupt) return `打断重调：\n${details}\n\n用户已主动终止上一轮正在执行的耗时步骤以调整方向。请复用 /data/work 中仍可保留的基础工程文件，立即按以上最新要求调整分镜/风格/镜头并完成成片渲染与交付。`;
    if (isSteering) return `插话补充：\n${details}\n\n当前任务正在制作中，请保留已就绪的进度与素材，立即按以上插话补充调整后续镜头、剪辑或画面细节并完成交付（无需废弃已完成工作重头返工）。`;
    if (resumeOnly || !hasExistingVideo) return `继续完成视频制作：\n${details}\n\n上一轮任务已终止或未完成成片交付。请检查 /data/work 中已有可用的工程与素材（避免重复耗时生成已完好的文件），按以上要求补齐缺失镜头并用 -movflags +faststart 渲染交付 MP4、封面图与 <slug>-workbench.json。`;
    return `修改意见：\n${details}\n\n在现有工程上修改剪辑/序列帧/合成，同步更新 <slug>-workbench.json，用 -movflags +faststart 重新渲染，并交付带新版本后缀（-v2/-v3）的 MP4 和封面。`;
  }

  let afterId = retryResume ? prior.after_id : baseJob.last_submit_event_id;
  if (retryResume) {
    // Check for a late receipt after preflight and attachment hashing.
    await checkPreviousRevision();
    const priorFiles = prior.file_ids ?? (baseJob.resume_mounts || []).map(m => m.file_id);
    if (replay ? messageHash(revisionText()) !== prior.message_hash :
        JSON.stringify(mounted.map(m => m.file_id)) !== JSON.stringify(priorFiles)) {
      throw new AppError("video/not-ready", "续跑内容已变化，请核对原请求后再试");
    }
  } else if (resumeOnly && !pending) {
    // Other clients and delayed initial receipts may be newer than our local ID.
    const events = await readEvents(sessionId, AbortSignal.timeout(STATUS_READ_TIMEOUT_MS));
    afterId = events.findLast(e => e.type === "user.message")?.id || afterId;
  }

  let revision;
  async function postRevision(steer) {
    const text = revisionText();
    revision = replay ? { ...prior } : {
      message_hash: messageHash(text), instruction_hash: messageHash(instruction.trim()), resume_only: resumeOnly,
      ...(resumeOnly ? {
        settings_hash: settingsHash(nextSpec.skill_ids || []),
        with_skills: Array.isArray(rawSkills), resolution: nextResolution, file_ids: mounted.map(m => m.file_id)
      } : {}),
      after_id: afterId, sent_at: new Date().toISOString(),
      // Independent Studio instances confirming the same change must agree on the new key.
      operation: retryWithChanges
        ? messageHash(JSON.stringify([prior.operation, prior.confirm_settings_hash])).slice(0, 32)
        : randomBytes(16).toString("hex")
    };
    return sendMessage(sessionId, text, { steer, attempt: revision });
  }

  async function sendRevision() {
    if (pending) {
      return postInitialMessage({ ...baseJob, ...activeScope, spec: nextSpec }, pending, revisionText());
    }
    const steer = !resumeOnly;
    try {
      return await postRevision(steer);
    } catch (err) {
      // Only ordinary revisions can fall back to interrupting a busy session.
      if (!steer || !err.busy) throw err;
      if (isSteering) {
        await api(`/sessions/${encodeURIComponent(sessionId)}/cancel`, { method: "POST" });
        didInterrupt = true;
        isSteering = false;
      }
      const settled = await waitForSessionIdle(sessionId, 6000);
      if (settled?.status !== "idle") throw new AppError("video/not-ready", "会话仍在运行，请稍后重试");
      return postRevision(true);
    }
  }

  let receipt;
  try {
    let attached = false;
    for (let idx = 0; idx < mounted.length; idx++) {
      let m = mounted[idx];
      if (!reusable.includes(m)) {
        try {
          await attachSessionFileWithRetry(sessionId, m, usedSet, rememberMount);
        } catch (attachErr) {
          if (m.from_cache && (isNotFoundError(attachErr) || /HTTP 40[049]|file|resource|expired|invalid/iu.test(String(attachErr?.message || "")))) {
            evictUploadedFileCacheKeys([m.cache_key], activeScope.profile_key);
            const freshList = await uploadAssets([filesForRevise[idx]], existingNames, [], false, { skipCache: true });
            m = freshList[0];
            mounted[idx] = m;
            usedSet.add(m.filename);
            await attachSessionFileWithRetry(sessionId, m, usedSet, rememberMount);
          } else {
            throw attachErr;
          }
        }
      }
      if (!initialMounts.includes(m)) confirmed.push(m);
    }
    if (!replay) settingsApplied = await applySessionAgentPatch(sessionId, agentPatch);
    if (retryWithChanges && settingsApplied) await checkPreviousRevision();
    receipt = await sendRevision();
  } catch (err) {
    const unknown = revision && uncertainWrite(err);
    if (!confirmed.length && !settingsApplied && !unknown && !pending) throw err;
    const current = findScopedJob(sessionId, activeScope) || baseJob;
    const changes = { ...current, ...activeScope };
    if (attempts.size && err.code !== "video/revision-received") changes.resume_mounts = [...attempts.values()];
    if (unknown) changes.pending_revision = revision;
    if (pending) changes.pending_create = pending;
    if (settingsApplied) {
      changes.spec = nextSpec;
      if (pending) changes.pending_create = { ...pending, set_director: false };
    }
    upsertJob(changes, activeScope.profile_key);
    err.partial = true;
    err.attachedCount = confirmed.length;
    err.settingsApplied = settingsApplied;
    throw err;
  }

  const nowIso = new Date().toISOString();
  const optimisticEntry = {
    id: receipt.id,
    kind: "user",
    text: instruction.trim(),
    at: nowIso,
    steered: isSteering,
    interrupted: didInterrupt,
    interjectionPending: isSteering && receipt.processed_at == null,
    spec: null
  };
  const prevTranscript = Array.isArray(baseJob.transcript) ? baseJob.transcript.filter((t) => t.id !== optimisticEntry.id) : [];

  const mergedNames = [...new Set([...prevNames, ...mounted.map((m) => m.filename)])];
  const liveCredits = extractSessionCredits(liveSession, [], baseJob.credits_used);
  const latestScoped = findScopedJob(sessionId, activeScope);
  const latestBase = latestScoped || baseJob;
  const updated = upsertJob({
    ...baseJob,
    ...latestBase,
    ...activeScope,
    downloads: mergeJobDownloads(baseJob.downloads, latestBase.downloads),
    ...(liveCredits !== null ? { credits_used: liveCredits } : {}),
    transcript: [...prevTranscript, optimisticEntry],
    spec: {
      ...nextSpec,
      ...(nextResolution ? { resolution: nextResolution } : {}),
      ...(mergedNames.length ? { mounted_names: mergedNames } : {})
    },
    status: "running",
    unread: false,
    last_submit_at: nowIso,
    last_submit_event_id: receipt.id,
    cancel_requested_at: null,
    cancel_pending: false,
    terminated: false,
    require_delivery: resumeOnly || (isSteering && Boolean(baseJob.require_delivery)),
    recoverable_transient_error_id: null,
    pending_create: undefined,
    pending_revision: undefined,
    resume_mounts: [],
    failure_reason: null,
    revisions: isSteering ? (job?.revisions || 0) : (job?.revisions || 0) + 1
  }, activeScope.profile_key);
  return enrichJob(updated, activeScope);
}

async function presignVideoArtifact(sessionId, fileId) {
  await ensureMediaServer();
  if (!resolveAuth()) {
    throw new AppError("video/demo-no-presign", "演示模式无需刷新云端流媒体签名");
  }
  const auth = await resolvedAuth();
  const scope = authScopeMeta(auth);
  let job = findScopedJob(sessionId, scope);
  let art = (job?.artifacts || []).find((a) => a.file_id === fileId);
  if (!art) {
    job = await videoStatus(sessionId);
    art = (job?.artifacts || []).find((a) => a.file_id === fileId);
  }
  if (!art) {
    throw new AppError("video/no-artifact", "当前任务中找不到指定产物文件");
  }
  const localPath = findLocalFile(sessionId, fileId, art.filename, job);
  if (!localPath) {
    // Refresh server-side presigned URL cache while keeping external OSS origins out of iframe CSP.
    await getPresignedUrl(fileId, true, { scope });
  }
  const baseMediaUrl = mediaUrlFor(sessionId, art, scope);
  if (!baseMediaUrl) {
    throw new AppError("video/download", "本地媒体代理未就绪");
  }
  const url = `${baseMediaUrl}${baseMediaUrl.includes("?") ? "&" : "?"}retry=${Date.now()}`;
  return { session_id: sessionId, file_id: fileId, filename: art.filename, url };
}

async function downloadVideo(
  sessionId,
  { dir, file_id, only_video = false, background = false, force_retry = false, wait_ms = 12000 } = {}
) {
  await ensureMediaServer();
  if (!resolveAuth()) return demo.download(sessionId);
  const auth = await resolvedAuth();
  const scope = authScopeMeta(auth);
  const cached = findScopedJob(sessionId, scope);
  // Only single-file saves may reuse an identity-verified cached job; "Save All" (!file_id)
  // always refreshes from cloud so newly delivered artifacts (e.g. v2/v3) are never missed.
  const canUseCache = Boolean(
    file_id &&
    cached &&
    cached.status !== "running" &&
    Array.isArray(cached.artifacts) &&
    cached.artifacts.some((a) => a.file_id === file_id)
  );
  const job = canUseCache ? enrichJob(cached, scope) : await videoStatus(sessionId);
  const targets = (job.artifacts || []).filter((a) => (
    file_id
      ? a.file_id === file_id
      : (!only_video || /\.(mp4|mov|webm|png|jpg|jpeg|gif)$/iu.test(a.filename))
  ));
  targets.sort((a, b) => Number(b.kind === "video") - Number(a.kind === "video"));
  if (file_id && !targets.length) {
    throw new AppError("video/no-artifact", "当前任务中找不到指定文件");
  }
  if (!targets.length) {
    throw new AppError("video/no-artifact", job.status === "running" ? "视频还在生成，暂时没有可下载的文件" : "这个任务没有交付任何文件");
  }
  const customDirSpecified = Boolean(typeof dir === "string" && dir.trim());
  const base = defaultJobDir(sessionId, customDirSpecified ? dir.trim() : undefined, job);
  // Pre-validate the entire batch for directory conflicts and path ownership BEFORE starting any task.
  const plans = planArtifactDownloads(sessionId, job, targets, base, {
    scope,
    forceRetry: Boolean(force_retry)
  });
  const updateOutputDir = !file_id;
  const tasks = plans.map((plan) =>
    executePlannedArtifactDownload(sessionId, plan, base, { scope, updateOutputDir })
  );

  if (!background) {
    let waitTimer;
    await Promise.race([
      Promise.allSettled(tasks.map((t) => t.promise)),
      new Promise((r) => {
        waitTimer = setTimeout(r, Math.min(25000, Math.max(1000, Number(wait_ms) || 12000)));
        waitTimer.unref?.();
      })
    ]).finally(() => clearTimeout(waitTimer));
  }

  const refreshed = enrichJob(findScopedJob(sessionId, scope) || job, scope);
  const saved = tasks
    .filter((t) => t.status === "done")
    .map((t) => ({ file_id: t.file_id, filename: t.filename, path: t.path, size: t.downloaded_bytes }));
  const failed = tasks
    .filter((t) => t.status === "error")
    .map((t) => ({ file_id: t.file_id, filename: t.filename, error: t.error }));
  const mp4s = saved.filter((s) => /\.mp4$/iu.test(s.filename));
  const latest = mp4s[mp4s.length - 1];
  return {
    job: refreshed,
    status: downloadStatus(tasks),
    failed,
    saved,
    dir: base,
    latest: latest?.path || null
  };
}

function isWithinDir(targetPath, rootDir) {
  const rel = resolve(targetPath);
  const root = resolve(rootDir);
  return rel === root || rel.startsWith(root + sep);
}

function revealAuthzForScopedJob(job, fileId = "") {
  const allowedDirs = [resolve(DEFAULT_OUT_DIR)];
  const allowedExactFiles = new Set();
  if (job?.output_dir) allowedDirs.push(resolve(job.output_dir));
  const validArtifactIds = new Set((job?.artifacts || []).map((a) => a.file_id).filter(Boolean));
  for (const dl of job?.downloads || []) {
    if (!dl?.path || !dl?.file_id) continue;
    if (fileId && dl.file_id !== fileId) continue;
    if (validArtifactIds.size > 0 && !validArtifactIds.has(dl.file_id)) continue;
    allowedExactFiles.add(resolve(dl.path));
  }
  return { allowedDirs, allowedExactFiles };
}

function revealInOs(targetPath, selectFile = false, authz = null) {
  const abs = resolve(targetPath);
  const allowedDirs = authz?.allowedDirs || [resolve(DEFAULT_OUT_DIR)];
  const exactFileAllowed = Boolean(selectFile && authz?.allowedExactFiles?.has(abs));
  if (!exactFileAllowed && !allowedDirs.some((root) => isWithinDir(abs, root))) {
    throw new AppError("video/forbidden-path", "仅允许打开 Qoder Video 产物输出目录内的文件或文件夹");
  }
  if (options.noOsOpen || process.env.QODER_VIDEO_NO_OS_OPEN === "1") {
    return Promise.resolve({ opened: abs, mode: selectFile ? "select" : "dir", skipped_exec: true });
  }
  return new Promise((resolvePromise, rejectPromise) => {
    let cmd = "xdg-open";
    let args = [selectFile ? dirname(abs) : abs];
    if (process.platform === "darwin") {
      cmd = "open";
      args = selectFile ? ["-R", abs] : [abs];
    } else if (process.platform === "win32") {
      cmd = "explorer.exe";
      args = selectFile ? [`/select,${abs}`] : [abs];
    }
    execFile(cmd, args, { timeout: 10000 }, (err) => {
      if (err) rejectPromise(new AppError("video/open-folder", `打开本地目录失败：${err.message}`));
      else resolvePromise({ opened: abs, mode: selectFile ? "select" : "dir" });
    });
  });
}

async function openLocalFolder({ session_id, file_id } = {}) {
  const sid = typeof session_id === "string" ? session_id.trim() : "";
  const fid = typeof file_id === "string" ? file_id.trim() : "";

  if (!sid || !resolveAuth()) {
    mkdirSync(DEFAULT_OUT_DIR, { recursive: true });
    const res = await revealInOs(DEFAULT_OUT_DIR, false, { allowedDirs: [resolve(DEFAULT_OUT_DIR)] });
    return { ...res, demo: !resolveAuth() };
  }

  const localScopes = await resolveLocalAuthScopes();
  const localMatchedScope = localScopes.find((sc) => Boolean(findScopedJob(sid, sc))) || null;
  if (localMatchedScope) {
    const localJob = enrichJob(findScopedJob(sid, localMatchedScope), localMatchedScope);
    const localAuthz = revealAuthzForScopedJob(localJob, fid);
    const localJobDir = defaultJobDir(sid, undefined, localJob);
    const localArtifacts = localJob.artifacts || [];
    if (fid) {
      const targetArt = localArtifacts.find((a) => a.file_id === fid);
      if (targetArt?.local_path && probeLocalFile(targetArt.local_path).status === "complete") {
        const res = await revealInOs(targetArt.local_path, true, localAuthz);
        return { ...res, job: localJob };
      }
    } else {
      const savedVideos = localArtifacts.filter((a) => a.kind === "video" && a.local_path && probeLocalFile(a.local_path).status === "complete");
      if (savedVideos.length) {
        const latestVid = savedVideos[savedVideos.length - 1];
        const res = await revealInOs(latestVid.local_path, true, localAuthz);
        return { ...res, job: localJob };
      }
      if (existsSync(localJobDir)) {
        const res = await revealInOs(localJobDir, false, localAuthz);
        return { ...res, job: localJob };
      }
    }
  }

  const scope = authScopeMeta(await resolvedAuth());
  let rawScoped = findScopedJob(sid, scope);
  let job = rawScoped ? enrichJob(rawScoped, scope) : await videoStatus(sid);
  const authz = revealAuthzForScopedJob(job, fid);
  const jobDir = defaultJobDir(sid, undefined, job);
  const artifacts = job.artifacts || [];

  if (fid) {
    const targetArt = artifacts.find((a) => a.file_id === fid);
    if (targetArt?.local_path && probeLocalFile(targetArt.local_path).status === "complete") {
      const res = await revealInOs(targetArt.local_path, true, authz);
      return { ...res, job };
    }
    if (targetArt) {
      const dl = await downloadVideo(sid, { file_id: fid, wait_ms: 12000 });
      if (dl.status === "error") throw new AppError("video/download", dl.failed[0]?.error || "下载失败");
      const freshAuthz = revealAuthzForScopedJob(dl.job, fid);
      const freshArt = (dl.job?.artifacts || []).find((a) => a.file_id === fid);
      if (freshArt?.local_path && probeLocalFile(freshArt.local_path).status === "complete") {
        const res = await revealInOs(freshArt.local_path, true, freshAuthz);
        return { ...res, job: dl.job };
      }
      mkdirSync(dl.dir || jobDir, { recursive: true });
      const res = await revealInOs(dl.dir || jobDir, false, freshAuthz);
      return { ...res, downloading: dl.status === "downloading", job: dl.job };
    }
  }

  const savedVideos = artifacts.filter((a) => a.kind === "video" && a.local_path && probeLocalFile(a.local_path).status === "complete");
  if (savedVideos.length) {
    const latestVid = savedVideos[savedVideos.length - 1];
    const res = await revealInOs(latestVid.local_path, true, authz);
    return { ...res, job };
  }
  if (existsSync(jobDir)) {
    const res = await revealInOs(jobDir, false, authz);
    return { ...res, job };
  }
  if (artifacts.length) {
    const dl = await downloadVideo(sid, { background: true });
    const freshAuthz = revealAuthzForScopedJob(dl.job);
    mkdirSync(dl.dir || jobDir, { recursive: true });
    const res = await revealInOs(dl.dir || jobDir, false, freshAuthz);
    return { ...res, downloading: true, job: dl.job };
  }
  mkdirSync(DEFAULT_OUT_DIR, { recursive: true });
  const res = await revealInOs(DEFAULT_OUT_DIR, false, authz);
  return { ...res, job };
}

async function cancelVideo(sessionId, { archive = false } = {}) {
  await ensureMediaServer();
  if (!resolveAuth()) return enrichJob(demo.cancel(sessionId, archive));
  const activeAuth = await resolvedAuth();
  const activeScope = authScopeMeta(activeAuth);
  // Authorize against the local owner before either remote mutation. A 404
  // alone says nothing about a different account's unsent draft.
  const existing = findScopedJob(sessionId, activeScope);
  const path = `/sessions/${encodeURIComponent(sessionId)}`;
  let requestedAt;
  let settled;
  try {
    await api(path + "/cancel", { method: "POST" });
    resolveAuth();
    const latest = existing && findScopedJob(sessionId, activeScope);
    if (latest) {
      requestedAt = new Date().toISOString();
      upsertJob({ ...latest, cancel_requested_at: requestedAt, cancel_pending: true, recoverable_transient_error_id: null }, activeScope.profile_key);
    }
    settled = await waitForSessionIdle(sessionId, CANCEL_SETTLE_TIMEOUT_MS);
    if (!settled) throw new AppError("video/cancel-pending", "终止请求已发送，尚未确认停止");
  } catch (err) {
    if (!archive || !isNotFoundError(err)) throw err;
  }
  // A successful cancel may also mean the turn had already finished naturally.
  if (!archive) return videoStatus(sessionId);
  try {
    await api(path + "/archive", { method: "POST" });
  } catch (err) {
    if (!isNotFoundError(err)) {
      // The stop was confirmed even though the separate archive request failed.
      resolveAuth();
      const latest = settled && requestedAt && findScopedJob(sessionId, activeScope);
      if (latest?.cancel_pending && latest.cancel_requested_at === requestedAt) {
        upsertJob({ ...latest, cancel_pending: false });
      }
      throw err;
    }
  }
  resolveAuth();
  if (existing) removeJob(sessionId, activeScope);
  return { session_id: sessionId, status: "archived", archived: true };
}

/* ------------------------------------------------------------------ */
/* 逐帧多轨工作台（ShotCraft Frame Workbench 内嵌引擎）                 */
/* ------------------------------------------------------------------ */

function workbenchFilePath(sessionId, profileKey = "") {
  const pk = activeStorageProfileKey(profileKey);
  const slug = profileStorageSlug(pk || "global:prod");
  return join(WORKBENCH_DIR, slug, `${safeName(sessionId)}.json`);
}

function legacyWorkbenchFilePath(sessionId) {
  return join(WORKBENCH_DIR, `${safeName(sessionId)}.json`);
}

function synthesizeDefaultWorkbench(job) {
  const sp = job?.spec || {};
  const fps = Number(sp.fps) || 30;
  const durSec = Math.max(4, Number(sp.duration_seconds) || DEFAULT_DURATION_SECONDS);
  const totalFrames = Math.round(durSec * fps);
  const aspect = sp.aspect_ratio || "16:9";
  const resolution = RESOLUTION_DIMS[sp.resolution] ? sp.resolution : DEFAULT_RESOLUTION;
  const [width, height] = dimensionsForSpec(aspect, resolution);
  const shotCount = Math.min(8, Math.max(3, Math.round(durSec / 3)));
  const baseLen = Math.floor(totalFrames / shotCount);
  const titleText = (job?.title || job?.prompt || "Qoder Video").slice(0, 28);

  const shotLabels = ["S1 开场立意", "S2 核心主体推进", "S3 节奏视差切镜", "S4 细节特写展开", "S5 高潮粒子汇聚", "S6 关键信息定格", "S7 品牌动态落版", "S8 余韵收尾"];
  const shotClips = [];
  let cursor = 0;
  for (let idx = 0; idx < shotCount; idx += 1) {
    const len = idx === shotCount - 1 ? Math.max(fps, totalFrames - cursor) : baseLen;
    shotClips.push({
      id: `shot-${idx + 1}`,
      label: shotLabels[idx] || `S${idx + 1} 分镜片段`,
      from: cursor,
      duration: len,
      trimIn: 0,
      speed: 1,
      opacity: 1,
      scale: 1,
      x: 0,
      y: 0,
      color: idx % 2 === 0 ? "#0d946b" : "#2563eb",
      props: {
        note: idx === 0 ? "主视觉揭示与镜头推入" : (idx === shotCount - 1 ? "品牌定格与呼吸留白" : "连续运动镜头"),
        camera: idx % 2 === 0 ? "dolly-in" : "orbit-pan"
      },
      schema: [
        { key: "note", type: "text", label: "分镜导演批注" },
        { key: "camera", type: "select", label: "运镜语法", options: ["dolly-in", "orbit-pan", "parallax-track", "whip-cut", "static-hold"] }
      ]
    });
    cursor += len;
  }

  const captionClips = [
    {
      id: "cap-open",
      label: "开场主标题卡",
      from: Math.round(fps * 0.4),
      duration: Math.min(Math.round(fps * 2.8), Math.floor(totalFrames * 0.4)),
      trimIn: 0,
      speed: 1,
      opacity: 1,
      scale: 1,
      x: 0,
      y: 0,
      color: "#d97706",
      props: {
        text: titleText,
        subtext: "QODER VIDEO STUDIO · FRAME WORKBENCH",
        fontSize: 52,
        textColor: "#ffffff",
        accent: "#34d399",
        posY: 78
      },
      schema: [
        { key: "text", type: "textarea", label: "主标题文案" },
        { key: "subtext", type: "text", label: "副标题 / Kicker" },
        { key: "fontSize", type: "number", label: "字号 (px)", min: 20, max: 120, step: 2 },
        { key: "textColor", type: "color", label: "文字颜色" },
        { key: "accent", type: "color", label: "强调色" },
        { key: "posY", type: "slider", label: "纵向位置 (%)", min: 12, max: 90, step: 1 }
      ]
    },
    {
      id: "cap-outro",
      label: "片尾行动号召字卡",
      from: Math.max(0, totalFrames - Math.round(fps * 2.6)),
      duration: Math.min(Math.round(fps * 2.4), totalFrames),
      trimIn: 0,
      speed: 1,
      opacity: 1,
      scale: 1,
      x: 0,
      y: 0,
      color: "#d97706",
      props: {
        text: "立即体验 · 逐帧可控",
        subtext: "",
        fontSize: 44,
        textColor: "#ffffff",
        accent: "#10b981",
        posY: 82
      },
      schema: [
        { key: "text", type: "textarea", label: "主标题文案" },
        { key: "subtext", type: "text", label: "副标题" },
        { key: "fontSize", type: "number", label: "字号 (px)", min: 20, max: 120, step: 2 },
        { key: "textColor", type: "color", label: "文字颜色" },
        { key: "accent", type: "color", label: "强调色" },
        { key: "posY", type: "slider", label: "纵向位置 (%)", min: 12, max: 90, step: 1 }
      ]
    }
  ];

  const fxClips = [];
  for (let idx = 1; idx < shotClips.length; idx += 1) {
    const cutFrame = shotClips[idx].from;
    fxClips.push({
      id: `fx-${idx}`,
      label: `切镜转场 #${idx}`,
      from: Math.max(0, cutFrame - 4),
      duration: 8,
      trimIn: 0,
      speed: 1,
      opacity: 0.85,
      scale: 1,
      x: 0,
      y: 0,
      color: "#8b5cf6",
      props: { style: idx % 2 === 1 ? "flash-warm" : "whip-blur", intensity: 0.65 },
      schema: [
        { key: "style", type: "select", label: "转场样式", options: ["flash-warm", "whip-blur", "cross-dissolve", "glitch-cut", "iris-wipe"] },
        { key: "intensity", type: "slider", label: "转场强度", min: 0.1, max: 1, step: 0.05 }
      ]
    });
  }

  const audioClips = [
    {
      id: "aud-bgm",
      label: "主背景配乐 BGM",
      from: 0,
      duration: totalFrames,
      trimIn: 0,
      speed: 1,
      opacity: 1,
      scale: 1,
      x: 0,
      y: 0,
      color: "#0ea5e9",
      props: { volume: 0.45, fadeOutFrames: Math.round(fps * 1.2) },
      schema: [
        { key: "volume", type: "slider", label: "音量", min: 0, max: 1, step: 0.05 },
        { key: "fadeOutFrames", type: "number", label: "尾部淡出 (帧)", min: 0, max: 180, step: 5 }
      ]
    }
  ];

  return {
    version: 1,
    session_id: job?.session_id || "",
    name: job?.title || "未命名视频工程",
    fps,
    width,
    height,
    totalFrames,
    background: "#0c0e13",
    tracks: [
      { id: "t-titles", kind: "caption", name: "字卡与字幕", muted: false, clips: captionClips },
      { id: "t-fx", kind: "transition", name: "转场特效", muted: false, clips: fxClips },
      { id: "t-shots", kind: "shot", name: "分镜画面轨", muted: false, clips: shotClips },
      { id: "t-audio", kind: "audio", name: "音乐与音效", muted: false, clips: audioClips }
    ]
  };
}

function normalizeWorkbenchProject(raw, job) {
  const fallback = synthesizeDefaultWorkbench(job);
  if (!raw || typeof raw !== "object") return fallback;
  const fps = Math.min(120, Math.max(12, Number(raw.fps) || fallback.fps));
  const width = Math.max(320, Number(raw.width) || fallback.width);
  const height = Math.max(320, Number(raw.height) || fallback.height);
  const tracks = Array.isArray(raw.tracks) && raw.tracks.length
    ? raw.tracks.map((t, ti) => ({
        id: String(t.id || `track-${ti + 1}`),
        kind: ["shot", "caption", "transition", "audio", "overlay"].includes(t.kind) ? t.kind : "shot",
        name: String(t.name || `轨道 ${ti + 1}`),
        muted: Boolean(t.muted),
        clips: (Array.isArray(t.clips) ? t.clips : []).map((c, ci) => ({
          id: String(c.id || `clip-${ti + 1}-${ci + 1}`),
          label: String(c.label || `片段 ${ci + 1}`),
          from: Math.max(0, Math.round(Number(c.from) || 0)),
          duration: Math.max(1, Math.round(Number(c.duration) || fps)),
          trimIn: Math.max(0, Math.round(Number(c.trimIn) || 0)),
          speed: Math.min(4, Math.max(0.25, Number(c.speed) || 1)),
          opacity: c.opacity === undefined ? 1 : Math.min(1, Math.max(0, Number(c.opacity))),
          scale: Math.min(3, Math.max(0.2, Number(c.scale) || 1)),
          x: Math.round(Number(c.x) || 0),
          y: Math.round(Number(c.y) || 0),
          color: typeof c.color === "string" ? c.color : "",
          props: c.props && typeof c.props === "object" ? c.props : {},
          schema: Array.isArray(c.schema) ? c.schema : []
        }))
      }))
    : fallback.tracks;
  const maxEnd = tracks.reduce(
    (mx, t) => Math.max(mx, ...t.clips.map((c) => c.from + c.duration), 0),
    0
  );
  const totalFrames = Math.max(fps * 2, Math.round(Number(raw.totalFrames || raw.total) || 0), maxEnd || fallback.totalFrames);
  return {
    version: 1,
    session_id: job?.session_id || raw.session_id || "",
    name: String(raw.name || fallback.name),
    fps,
    width,
    height,
    totalFrames,
    background: typeof raw.background === "string" ? raw.background : fallback.background,
    tracks
  };
}

function canReuseSavedWorkbench(rawSaved, scope, { isLegacyFlat = false, auth = null } = {}) {
  if (!rawSaved || typeof rawSaved !== "object" || !Array.isArray(rawSaved.tracks)) return false;
  if (!scope) return true;
  const owner = rawSaved._owner;
  if (owner && typeof owner === "object") {
    const pseudo = { session_id: rawSaved.session_id || "wb", ...owner };
    return strictJobMatchesScope(pseudo, scope) || canRebindJobAfterCloudVerify(pseudo, auth, scope);
  }
  if (isLegacyFlat && String(scope.profile_key || "").startsWith("vpc:")) {
    return false;
  }
  return true;
}

async function loadWorkbench(sessionId) {
  await ensureHostEnvHydrated();
  let job;
  let auth = null;
  let scope = null;
  if (resolveAuth()) {
    auth = await resolvedAuth();
    scope = authScopeMeta(auth);
    const cached = findScopedJob(sessionId, scope);
    job = cached ? enrichJob(cached, scope) : await videoStatus(sessionId);
  } else {
    job = enrichJob(demo.status(sessionId), DEMO_SCOPE);
  }
  const savedFile = workbenchFilePath(sessionId, scope ? scope.profile_key : "demo");
  const profileSaved = readJson(savedFile);
  let saved = null;
  if (canReuseSavedWorkbench(profileSaved, scope, { isLegacyFlat: false, auth })) {
    saved = profileSaved;
  } else {
    const legacySaved = readJson(legacyWorkbenchFilePath(sessionId));
    if (canReuseSavedWorkbench(legacySaved, scope, { isLegacyFlat: true, auth })) {
      saved = legacySaved;
    }
  }
  let project = null;
  let source = "synthesized";

  if (saved) {
    project = normalizeWorkbenchProject(saved, job);
    source = "local_saved";
  } else {
    const wbArt = (job.artifacts || []).find((a) => /workbench\.json$/iu.test(a.filename));
    if (wbArt) {
      try {
        let rawWb = null;
        if (wbArt.local_path && existsSync(wbArt.local_path)) {
          rawWb = readJson(wbArt.local_path);
        } else if (resolveAuth() && wbArt.file_id && !job.demo) {
          const signed = await getPresignedUrl(wbArt.file_id, false, { scope });
          const resp = await fetch(signed);
          if (resp.ok) rawWb = await resp.json();
        }
        if (rawWb) {
          project = normalizeWorkbenchProject(rawWb, job);
          source = "cloud_manifest";
        }
      } catch (err) {
        if (err?.code === "video/connection-changed") throw err;
        // Fall back to the synthesized project for unreadable manifests.
      }
    }
    if (!project) project = synthesizeDefaultWorkbench(job);
  }

  const hasSourceZip = (job.artifacts || []).some((a) => /\.zip$/iu.test(a.filename));
  const openScript = localShotcraftOpenScript();
  return {
    project,
    source,
    native_workbench: {
      available: Boolean(openScript && (hasSourceZip || job.demo)),
      has_source_zip: hasSourceZip,
      script_found: Boolean(openScript),
      url: "http://127.0.0.1:5198/?import=project"
    }
  };
}

async function saveWorkbench(sessionId, rawProject) {
  await ensureHostEnvHydrated();
  let job;
  let scope = null;
  if (resolveAuth()) {
    const auth = await resolvedAuth();
    scope = authScopeMeta(auth);
    job = findScopedJob(sessionId, scope) || await videoStatus(sessionId);
  } else {
    job = demo.status(sessionId);
  }
  resolveAuth();
  const normalized = normalizeWorkbenchProject(rawProject, job);
  const targetFile = workbenchFilePath(sessionId, scope ? scope.profile_key : "demo");
  writePrivateJson(targetFile, scope ? { ...normalized, _owner: scope } : normalized);
  return { saved: true, project: normalized };
}

function formatWorkbenchExportInstruction(project) {
  const fps = project.fps || 30;
  const toSec = (f) => (f / fps).toFixed(2);
  const lines = [
    "# 逐帧多轨剪辑台精修清单（请严格按帧号与参数重渲染成片）",
    `- 画布规格：${project.width} × ${project.height} @ ${fps} fps，总帧数：${project.totalFrames} 帧（${toSec(project.totalFrames)}s），背景色：${project.background}`,
    "- 完整 JSON 清单已同步挂载在 `/data/inputs/workbench-edited.json`，可直接读取对齐 `src/workbench.ts` 或主合成时间轴。",
    ""
  ];
  for (const track of project.tracks || []) {
    if (track.muted) {
      lines.push(`## 轨道「${track.name}」（已静音/隐藏整轨，本版不渲染该轨）`, "");
      continue;
    }
    lines.push(`## 轨道「${track.name}」（${track.kind}，共 ${track.clips.length} 段）`);
    const sorted = [...track.clips].sort((a, b) => a.from - b.from);
    for (const c of sorted) {
      const endF = c.from + c.duration;
      const meta = [`帧 [${c.from}..${endF}]（${toSec(c.from)}s–${toSec(endF)}s，时长 ${c.duration}f）`];
      if (c.trimIn > 0) meta.push(`裁入偏移 ${c.trimIn}f`);
      if (Math.abs((c.speed || 1) - 1) > 0.01) meta.push(`变速 ${c.speed}×`);
      if (Math.abs((c.opacity ?? 1) - 1) > 0.01) meta.push(`不透明度 ${Math.round(c.opacity * 100)}%`);
      if (Math.abs((c.scale || 1) - 1) > 0.01 || c.x || c.y) meta.push(`缩放 ${c.scale}× 位移(${c.x}, ${c.y})`);
      const propPairs = Object.entries(c.props || {})
        .filter(([, v]) => v !== "" && v !== null && v !== undefined)
        .map(([k, v]) => `${k}=${JSON.stringify(v)}`);
      lines.push(`- **${c.label}**（\`${c.id}\`）：${meta.join(" · ")}${propPairs.length ? `\n  属性：${propPairs.join(", ")}` : ""}`);
    }
    lines.push("");
  }
  return lines.join("\n");
}

async function exportWorkbench(sessionId, rawProject, requestedModel, requestedVideoModel) {
  const { project } = await saveWorkbench(sessionId, rawProject);
  mkdirSync(STAGE_DIR, { recursive: true });
  const manifestPath = join(STAGE_DIR, `${randomBytes(6).toString("hex")}_workbench-edited.json`);
  writeFileSync(manifestPath, JSON.stringify(project, null, 2));
  const instruction = formatWorkbenchExportInstruction(project);
  const job = await withJobChange(sessionId, () =>
    reviseVideo(sessionId, instruction, requestedModel, [manifestPath], undefined, requestedVideoModel));
  return { job, project };
}

function findProjectRootWithPkg(dir) {
  if (existsSync(join(dir, "package.json"))) return dir;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory() && !e.name.startsWith(".") && e.name !== "node_modules") {
      const sub = join(dir, e.name);
      if (existsSync(join(sub, "package.json"))) return sub;
    }
  }
  return dir;
}

async function openNativeShotcraftWorkbench(sessionId) {
  const openScript = localShotcraftOpenScript();
  if (!openScript) {
    throw new AppError("video/no-native-workbench", "本机未检测到 video-shotcraft/workbench/scripts/open.mjs，请直接使用当前面板内嵌的「逐帧精修」工作台");
  }
  if (process.env.QODER_VIDEO_NO_OS_OPEN === "1") {
    return { opened: "http://127.0.0.1:5198/?import=project", skipped_exec: true };
  }
  const job = resolveAuth() ? await videoStatus(sessionId) : enrichJob(demo.status(sessionId));
  const zipArt = (job.artifacts || []).find((a) => /\.zip$/iu.test(a.filename));
  let projDir = "";
  if (zipArt && !job.demo) {
    let zipLocal = zipArt.local_path;
    if (!zipLocal || !existsSync(zipLocal)) {
      const dl = await downloadVideo(sessionId, { file_id: zipArt.file_id, wait_ms: 25000 });
      if (dl.status === "downloading") {
        throw new AppError("video/download-pending", "工程源码包较大，正在后台继续下载，请稍候待下载完成后再打开外部工作台");
      }
      zipLocal = dl.saved?.[0]?.path || "";
      if (!zipLocal || !existsSync(zipLocal)) {
        throw new AppError("video/download", dl.failed?.[0]?.error || "工程源码包下载失败，无法解压打开外部工作台");
      }
    }
    const extractDir = join(defaultJobDir(sessionId, undefined, job), "shotcraft-project");
    mkdirSync(extractDir, { recursive: true });
    await new Promise((res, rej) => {
      execFile("unzip", ["-oq", zipLocal, "-d", extractDir], (err) => (err ? rej(err) : res()));
    });
    projDir = findProjectRootWithPkg(extractDir);
  }
  const args = projDir ? [openScript, projDir] : [openScript];
  const child = spawn(process.execPath, args, { detached: true, stdio: "ignore" });
  child.unref();
  return { opened: "http://127.0.0.1:5198/?import=project", project_dir: projDir || null };
}

/* ------------------------------------------------------------------ */
/* 演示模式（无凭据 / QCA_DEMO=1）                                      */
/* ------------------------------------------------------------------ */

const demo = (() => {
  const steps = [
    ["thinking", "拆解分镜与节奏方案：先通过 ImageGen 生成统一光影与材质的视觉锚点图，再并发调用两路 HappyWan-Prime VideoGen 镜头（S1 推轨揭示开场 + S2 动态环绕高潮，开启原生立体声音效），最后用 HyperFrames 叠加极简标题并经 FFmpeg acrossfade 混音封装。"],
    ["agent", "已确定分镜方案，即将并发生成动态镜头：\n• **S1 开场镜头**（`shot_01_open`）：`reference_to_video` · 6s · 推轨体积光揭示主体\n• **S2 高潮镜头**（`shot_02_climax`）：`reference_to_video` · 6s · 动态环绕跟拍与轮廓光"],
    ["tool", "ImageGen", { name: "hero_anchor", prompt: "Cinematic keyframe anchor, neon volumetric lighting, ultra detailed 16:9", size: "1792x1024" }, "Saved generated image to /data/work/launch/hero_anchor.png (1792x1024)"],
    ["tool", "VideoGen", { name: "shot_01_open", mode: "reference_to_video", resolution: "720P", ratio: "16:9", duration_seconds: 6, audio: true, prompt: "[Image 1] Dynamic camera dolly-in with volumetric light rays and atmospheric particles" }, "Saved generated video to /data/work/launch/shot_01_open.mp4 (720P, 16:9, 6s)"],
    ["tool", "VideoGen", { name: "shot_02_climax", mode: "reference_to_video", resolution: "720P", ratio: "16:9", duration_seconds: 6, audio: true, prompt: "[Image 1] High-energy orbital tracking shot, crisp motion blur, dramatic rim light" }, "Saved generated video to /data/work/launch/shot_02_climax.mp4 (720P, 16:9, 6s)"],
    ["tool", "Write", {
      file_path: "/data/work/launch/compositions/timeline.html",
      content: "<section class=\"clip\" data-start=\"0\" data-duration=\"6.0\">\n  <video src=\"../shot_01_open.mp4\"></video>\n  <h1 class=\"hero-title\">Qoder Video Studio</h1>\n</section>\n<script>\n  const tl = gsap.timeline({ paused: true });\n  tl.from('.hero-title', { y: 36, opacity: 0, duration: 0.65, ease: 'power3.out' });\n  window.__timelines.push(tl);\n</script>"
    }, "Wrote 342 bytes to /data/work/launch/compositions/timeline.html"],
    ["tool", "Bash", { command: "ffmpeg -y -i shot_01_open.mp4 -i shot_02_climax.mp4 -filter_complex xfade=transition=fade:duration=0.4:offset=5.6 -c:v libx264 -pix_fmt yuv420p -movflags +faststart launch.mp4" }, "Muxing VideoGen shots + kinetic titles (-movflags +faststart) -> launch.mp4 (14.2 MB)"],
    ["tool", "DeliverArtifacts", { path: "/data/work/launch/launch.mp4" }, "Delivered launch.mp4, launch-cover.png"],
    ["artifact", "launch.mp4", 14_250_000],
    ["artifact", "launch-cover.png", 420_000],
    ["agent", "（演示）已完成：ImageGen 定妆 + VideoGen 并发双镜生成 + FFmpeg 转场精剪，已交付 launch.mp4 与封面 launch-cover.png。"]
  ];
  const STEP_MS = Number(options.demoStepMs) > 0 ? Number(options.demoStepMs) : 950;
  const jobs = new Map();
  const view = (j, markRead = false) => {
    const n = j.cancelledSteps ?? (Math.min(steps.length, Math.floor((Date.now() - j.t0) / STEP_MS) + 1));
    const done = !j.cancelled && n >= steps.length;
    if (!done) j.seenDone = false;
    else if (markRead) j.seenDone = true;
    const unread = Boolean(done && !j.seenDone);
    const targetRes = j.job.spec?.resolution || DEFAULT_RESOLUTION;
    const transcript = [{ id: "u0", kind: "user", text: j.job.prompt, at: j.job.created_at || new Date(j.t0).toISOString(), spec: j.job.spec }];
    const pendingDemo = [];
    steps.slice(0, n).forEach((s, i) => {
      const stepStartIso = new Date(j.t0 + i * STEP_MS).toISOString();
      const stepDone = done || j.cancelled || i < n - 1;
      const stepEndIso = stepDone ? new Date(j.t0 + (i + 1) * STEP_MS).toISOString() : null;
      if (s[0] === "thinking") transcript.push({ id: `s${i}`, kind: "thinking", text: s[1], at: stepStartIso });
      if (s[0] === "agent") transcript.push({ id: `s${i}`, kind: "agent", text: s[1], at: stepStartIso });
      if (s[0] === "tool") {
        const inputObj = s[1] === "VideoGen" ? { ...s[2], resolution: targetRes } : s[2];
        transcript.push({
          id: `s${i}`,
          kind: "tool",
          name: s[1],
          ...describeTool(s[1], inputObj),
          output: stepDone ? (j.cancelled && i === n - 1 ? "已按用户请求终止该步骤" : (s[3] || "")) : "",
          done: stepDone,
          interrupted: Boolean(j.cancelled && i === n - 1),
          started_at: stepStartIso,
          ended_at: stepEndIso
        });
      }
      if (s[0] === "artifact") transcript.push({ id: `s${i}`, kind: "artifact", at: stepEndIso || stepStartIso, file_id: `file_demo_${i}`, filename: s[1], size: s[2] });
    });
    j.revisionTexts.forEach((item, i) => {
      const entry = typeof item === "string" ? { text: item } : item;
      const isPend = Boolean(!done && !j.cancelled && entry.steered && entry.pendingUntil && Date.now() < entry.pendingUntil);
      const node = {
        id: `r${i}`,
        kind: "user",
        text: entry.text,
        at: entry.at || new Date(j.t0).toISOString(),
        steered: Boolean(entry.steered),
        interrupted: Boolean(entry.interrupted),
        interjectionPending: isPend
      };
      if (isPend) pendingDemo.push(node);
      else transcript.push(node);
    });
    pendingDemo.forEach((p) => transcript.push(p));
    const stepCreditCurve = [0.04, 0.08, 0.42, 1.88, 3.34, 3.46, 3.58, 3.62, 3.62, 3.62, 3.65];
    const resFactor = j.job.spec?.resolution === "480P" ? 0.38 : (j.job.spec?.resolution === "720P" ? 0.65 : 1.0);
    const baseCredits = stepCreditCurve[Math.max(0, Math.min(stepCreditCurve.length - 1, n - 1))] || 0.04;
    const creditsUsed = Math.round((baseCredits * resFactor + (j.job.revisions || 0) * 0.85) * 100) / 100;
    const statusVal = j.cancelled ? "cancelled" : (done ? "done" : "running");
    const runningTools = transcript.filter((it) => it.kind === "tool" && !it.done);
    let activeActivity = null;
    if (statusVal === "running") {
      if (runningTools.length) {
        const vgRun = runningTools.filter((t) => t.name === "VideoGen");
        if (vgRun.length) {
          const allVg = transcript.filter((t) => t.kind === "tool" && t.name === "VideoGen");
          activeActivity = {
            kind: "videogen",
            running_count: vgRun.length,
            done_count: Math.max(0, allVg.length - vgRun.length),
            total_count: allVg.length,
            started_at: vgRun[0].started_at
          };
        } else {
          activeActivity = { kind: "tool", running_count: runningTools.length, started_at: runningTools[0].started_at, title: runningTools[0].title };
        }
      } else {
        activeActivity = { kind: "thinking", started_at: new Date(j.t0).toISOString() };
      }
    }
    return {
      ...j.job,
      status: statusVal,
      unread,
      active_activity: activeActivity,
      credits_used: creditsUsed,
      transcript,
      progress: [],
      last_message: done ? steps[steps.length - 1][1] : "",
      artifacts: done
        ? [
            { file_id: "file_demo_8", filename: "launch.mp4", size: 14_250_000 },
            { file_id: "file_demo_9", filename: "launch-cover.png", size: 420_000 }
          ]
        : [],
      demo: true
    };
  };
  const get = (id) => {
    const j = jobs.get(id);
    if (!j) throw new AppError("video/not-found", `没有这个任务：${id}`);
    return j;
  };
  return {
    create(args) {
      const id = `sess_demo_${Date.now().toString(36)}`;
      const hasMountedVideo = Array.isArray(args.mounted_names) && args.mounted_names.some((n) => /\.(mp4|mov|mkv|webm)$/iu.test(String(n || "")));
      jobs.set(id, {
        t0: Date.now(),
        revisionTexts: [],
        job: {
          session_id: id,
          title: args.title || args.prompt.slice(0, 80),
          prompt: args.prompt,
          spec: {
            duration_seconds: parsePromptDuration(args.prompt) || args.duration_seconds || (hasMountedVideo ? undefined : DEFAULT_DURATION_SECONDS),
            aspect_ratio: args.aspect_ratio || "16:9",
            resolution: normalizeResolution(args.resolution),
            fps: Number(args.fps) || 30,
            motion_mode: args.motion_mode || "auto",
            style: args.style,
            model: args.model,
            video_model: normalizeVideoGenModel(args.video_model),
            ...(args.max_credit_cost ? { max_credit_cost: String(args.max_credit_cost) } : {}),
            ...(args.mounted_names?.length ? { mounted_names: args.mounted_names } : {}),
            ...(args.skill_ids?.length ? { skill_ids: args.skill_ids, skill_names: args.skill_names } : {})
          },
          created_at: new Date().toISOString(),
          revisions: 0,
          downloads: []
        }
      });
      return view(jobs.get(id));
    },
    status: (id, markRead = false) => view(get(id), Boolean(markRead)),
    revise(id, instruction, nextModel, resolvedSkills = null, nextVideoModel = "", { interrupt = false, resolution: nextResolution = "" } = {}) {
      const j = get(id);
      const curCount = j.cancelledSteps ?? (Math.min(steps.length, Math.floor((Date.now() - j.t0) / STEP_MS) + 1));
      const wasRunning = !j.cancelled && curCount < steps.length;
      const isSteer = wasRunning && !interrupt;
      j.cancelled = false;
      j.cancelledSteps = null;
      if (!isSteer) {
        j.t0 = Date.now();
        j.job.revisions += 1;
      }
      if (nextModel) j.job.spec = { ...(j.job.spec || {}), model: nextModel };
      if (nextVideoModel) j.job.spec = { ...(j.job.spec || {}), video_model: nextVideoModel };
      if (nextResolution) j.job.spec = { ...(j.job.spec || {}), resolution: nextResolution };
      if (resolvedSkills) j.job.spec = { ...(j.job.spec || {}), skill_ids: resolvedSkills.ids, skill_names: resolvedSkills.names };
      j.revisionTexts.push({
        text: instruction,
        at: new Date().toISOString(),
        steered: isSteer,
        interrupted: Boolean(wasRunning && interrupt),
        pendingUntil: isSteer ? Date.now() + 2600 : 0
      });
      return view(j);
    },
    download(id) {
      const v = enrichJob(view(get(id)));
      if (v.status !== "done") throw new AppError("video/no-artifact", "（演示）视频还在生成");
      return { job: v, status: "done", saved: [], dir: null, latest: null, demo: true };
    },
    cancel(id, archive = false) {
      if (archive) {
        jobs.delete(id);
        return { session_id: id, status: "archived", archived: true, demo: true };
      }
      const j = get(id);
      j.cancelledSteps = Math.min(steps.length, Math.floor((Date.now() - j.t0) / STEP_MS) + 1);
      j.cancelled = true;
      return view(j);
    },
    list: () => [...jobs.values()].map(view).reverse()
  };
})();

/* ------------------------------------------------------------------ */
/* 凭据管理                                                            */
/* ------------------------------------------------------------------ */

function regionMeta(_info = null, locale = detectHostLocale(), baseUrl = "") {
  const activeVpc = activeVpcConfig();
  const vpc = (activeVpc && (!baseUrl || vpcMatchesUrl(activeVpc, baseUrl)))
    ? activeVpc
    : ((baseUrl ? vpcMetaFromUrl(baseUrl) : null) || activeVpc);
  if (vpc) {
    const vpcDomain = vpc.domainWithPort;
    return {
      region: "vpc",
      vpc_region: "cn",
      is_vpc: true,
      vpc_domain: vpcDomain,
      vpc_endpoint: vpc.vpcEndpoint || "",
      vpc_api_endpoint: vpc.vpcApiEndpoint || "",
      vpc_openapi_endpoint: vpc.vpcOpenapiEndpoint || vpc.openapiUrl || "",
      region_domain: vpcDomain,
      region_label: `VPC · ${vpcDomain}`,
      env: "prod",
      is_test_env: false,
      profile_key: vpc.profileKey
    };
  }
  const pk = baseUrl ? profileKeyFromBaseUrl(baseUrl) : "";
  const region = pk ? (pk.startsWith("cn:") ? "cn" : "global") : detectHostRegion();
  const env = pk ? (pk.endsWith(":test") ? "test" : "prod") : (isTestEnv() ? "test" : "prod");
  return {
    region,
    is_vpc: false,
    vpc_domain: "",
    region_domain: region === "cn" ? "qoder.cn" : "qoder.com",
    region_label: region === "cn"
      ? T({ zh: "国内版 qoder.cn", en: "China qoder.cn", "zh-HK": "中國內地版 qoder.cn", "ko-KR": "중국판 qoder.cn" }, locale)
      : T({ zh: "国际版 qoder.com", en: "Global qoder.com", "zh-HK": "國際版 qoder.com", "ko-KR": "글로벌 qoder.com" }, locale),
    env,
    is_test_env: env === "test",
    profile_key: `${region}:${env}`
  };
}

async function authStatus(verify = false, locale = detectHostLocale()) {
  await refreshHostAuthCache();
  const auth = resolveAuth();
  const baseMeta = regionMeta(null, locale, auth?.base_url || "");
  if (!auth) {
    return {
      configured: false,
      demo: true,
      ...baseMeta,
      base_url: defaultBaseUrl(),
      default_base_url: defaultBaseUrl()
    };
  }
  const out = {
    configured: true,
    demo: false,
    ...baseMeta,
    source: auth.source,
    kind: auth.kind,
    base_url: auth.base_url,
    default_base_url: defaultBaseUrl(),
    masked: maskToken(auth.token)
  };
  if (verify) {
    try {
      await api("/agents?limit=1");
      out.verified = true;
    } catch (error) {
      out.verified = false;
      out.error = error.message;
    }
  }
  return out;
}

async function saveCredential({ token, base_url, kind }) {
  await ensureHostEnvHydrated();
  const before = resolveAuth();
  const value = String(token || "").trim();
  if (!value) throw new AppError("video/bad-request", "token 不能为空");
  const vpc = activeVpcConfig();
  const rawBase = String(base_url || "").trim();
  let base;
  if (rawBase) {
    const parsedBase = parseEndpointUrl(rawBase);
    if (!parsedBase) throw new AppError("video/bad-request", `无效的网关地址：${rawBase}`);
    base = trimBase(`${parsedBase.origin}${parsedBase.pathname || "/api/v1/cloud"}`);
  } else {
    base = defaultBaseUrl();
  }
  validateBaseUrlForActiveVpc(base, vpc, "网关地址");
  const k = kind === "sa_key" || value.startsWith("sk-") ? "sa_key" : "pat";
  const probe = { token: value, kind: k, base_url: base };
  await fetchJson(`${base}/agents?limit=1`, { token: await bearerFor(probe), timeout: 15000 });
  const existing = readJson(CRED_FILE) || {};
  const profiles = (existing && typeof existing.profiles === "object" && existing.profiles) ? { ...existing.profiles } : {};
  const pk = profileKeyFromBaseUrl(base);
  const entry = { token: value, kind: k, base_url: base, saved_at: new Date().toISOString() };
  profiles[pk] = entry;
  writePrivateJson(CRED_FILE, { active_profile: pk, profiles });
  if (!sameCredentials(before, resolveAuth())) connectionVersion++;
  MODEL_CACHE.clear();
  SKILL_CACHE.clear();
  const status = await authStatus();
  const after = resolveAuth();
  if (before?.token === value && sameCredentials(before, after)) {
    status.same_connection = true;
  }
  return status;
}

async function clearCredential() {
  await ensureHostEnvHydrated();
  const existing = readJson(CRED_FILE);
  if (existing && typeof existing === "object" && existing.profiles && typeof existing.profiles === "object") {
    const targetKey = (!hasHostRegionSignal() && typeof existing.active_profile === "string" && existing.profiles[existing.active_profile])
      ? existing.active_profile
      : activeEnvProfileKey();
    const profiles = { ...existing.profiles };
    delete profiles[targetKey];
    const remainingKeys = Object.keys(profiles);
    if (remainingKeys.length > 0) {
      const nextPayload = { profiles };
      if (typeof existing.active_profile === "string" && existing.active_profile !== targetKey && profiles[existing.active_profile]) {
        nextPayload.active_profile = existing.active_profile;
      }
      writePrivateJson(CRED_FILE, nextPayload);
    } else {
      try { rmSync(CRED_FILE, { force: true }); } catch { /* ignore */ }
    }
  } else {
    try { rmSync(CRED_FILE, { force: true }); } catch { /* ignore */ }
  }
  connectionVersion++;
  MODEL_CACHE.clear();
  SKILL_CACHE.clear();
  return authStatus();
}

/* ------------------------------------------------------------------ */
/* MCP 工具定义                                                        */
/* ------------------------------------------------------------------ */

const ICON_LIGHT_FALLBACK = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAFAAAABQCAYAAACOEfKtAAAISElEQVR4nOyceWgcVRzHf29mDe2mSbaaPbKpFA/qXZVWwVtBRRRFBJV6H1RRBMUT/xMExQsVRaQqasULBQ8sKhakigc2xaNaBdvaYrPJ7qaxTbrtbrM7z+/LNm2y+97ck8y284FkJjPzfm/ed37zrt+8aBThCY0iPBEJ6JFIQI9EAnokEtAjkYAeiQT0SCSgRyIBPRIjn0ilUgth7nDGeBJ/JhljbRQiOOe7sSlyzopE1Y2FQuE38gFGHkgms2dqGt3JGJ0PU0mza1GASVlygsDkFS82kTaPzUqYeKlQyH1PLnFViu7u7h5db3sGN7zEbhpR2MkFbPzbDX7Y5ONPgb0Nr7wvn88XyCGOS5BKZc/ATa7AfXbZT8WlWY3fumsNfbf5n2HwS+GN3zlJ5KgRSaV6rod4XzsTr14oGagvyS0B2JwrypZOZ692ksj2s4LhJcjgHXKI6rXy8goHYXMytVrtymJx8EM719rKDa/t6ZrGLFybb8WvPrRyfdj/iTFjZPwo1+5FoS6VXP8IkbGKXODGJtJ0orinYu8UpF2MQweTaR50Wj7f/yNZYEfAtnS6dxMebI8io2246Qfz+YFXGs+hsemIxdoGkU284dSWwcH++dga5BCfbDJUR0sh5FP46ZRfwjcPDuaOxE7VzJBlHZhK9T6kFo9/zFhtgUw8AQp6h6SgIuWL5EI8H23yQmFgmWGMHQUHWCG/hM1HtXW/lSFTD0wmkxldP2iD7IYh3if5fO5yk+RaJtO7Gdt5Dccr1WolOTQ0NErOCcKmqN8/gidKysJ3lko0f3Q0N6RKa+qBEO92xdMuVio7bzJLC+2voOaCilf+TbcFDcKmoFwu3QKHkPQBWTwe57eZpTUVEA3CxbLjhkHXbQNmaXVdu1t2vFo1niOXBGFTsH37dtEHvFF+Vq7B3rOqEx0dvYdA/SJr6BfgaW9A63QkmZBM9p6k6/Rz43E85ZV47S8gFwRhsxG8yhtR3MMa7POxsXJieHh4RJZG6YHt7bWFTNqp4qvJAl3n98jPsOfJJUHYlNBUNqGBrs9aqEqgFNAw2FzZcbzWpgJ2ds47GF56bXM62gjPXUEuCMKmDLhLn+w4JkyUfUalgOg4S4drnBt9ZMKsWcZdeGiSaTIuPMXVOCsImzLgHGsUxxOqNCYeyNvkxqhEamJ4indKUu1E/fUquSMIm1JqNWNEfsaYpUpjY0KV75nhqFeHsZjWh76Y/ErlGJXiqBJKqnSmuQdg026+oo21GlrHrIyIm/dhfN5yTDw0zs1rCM3cCHnGrxmSoG2qsMrGoiNNvmbmhpn2fisNLDyQWbpwc4Z879YvTwnCps2cLfOybEQmiyhsYX8Zjg0os+QGrtJ6sd2madoOP3oZQdiU58OzKNvSCZ+x86BshTUnG6rV+LKhodwa2g9BrGxxLMaWOnHwKLDukUhAj4REwHmz0+n08dSCzLiACBmclskYQxjqrs1kst9kMpnjqIWYcQFRYV+1b9abnYXo2VoEsV7u6Mh2UwsQgleYt0/+i41Dt8fj7O90ukfMAfr2AVQQhEBA+acEEDHBmPYsXus/EJe+kEJKGBoRi14xW4C5yS8x3f5pKpU6gkJGGARsiLkIPXnTEFJ8iaBpB62DNz6BFrudQkLo+oH1UU/9RzIOb4M3PogIyXrMA95ELj/P85MwNCJSEYSOE+NwiTdmsHkd9eNqDL8W0QwS+pHI5InNZo9ki3SdrYY3LsdrnaIZILSt8JQrxmfFJ4ScOku8J/R6PYKP/6Db8zBNc5laaiw8NbzQ5I1xdHseQyf8aZpGWnIyoV43quIVPJgok4Iw9PIdzY7um9yVtT1cLGPw9J2MU8LQCtu6h3ojIvaYTLwK4thPVqu7jygU+n+gaSTU40zB1AZDeskHjBkPFAoDm2kGCLmAZsFtvsYw6G6nyxL8JpQC1p1OGdTfYhjGw/C4tymo6JIDlAIi+lWWJojxOeQrbMp3zSaNxC543OOo457CfpkCAGXrkJ/RlPmZVOC1ouwoWrmTyVemNiKTO831/DgE5m9UqxXRQDxKAYlXz0s/SX7cUC4BU3pgtcoKMclZdFZ9FtB0JLLKMNg9xWL/LzQN4LkpyqYNqtIoBWxrY+sQA642fpeHN8xnAZvrMfEZMX7fl8/nPqFpRJRNUudW8ADXqdIoX+FcLrcTz+TbxuPI4AQEfs4h3zD+nNgTi3ZQz0G4/mOmW7xksudslK0pMogqZBU2u1XpTFthxvgX+H1es1H93UQicazVl/p2yOcHXsAkaVbs79rFnhwd7d9K0wzKkkCj+Z78LPvCLK3phKSYIsIbLDqoTV9o2lho0zKIcIFs7R3KWCqXS4eKZRCqtDqZUALt7Z2z4dpnN55DhkfPmdO5UNO6VlYqI7uoBenq6pqbSBzyPspymew8yv3Y1q1D7j1QkM1mxae0/5JidWN9hQ+7FfXWZ9RCoM67CJOxy03+VcGwpvFD622BGlsxhXpm2udm16AByInhFZ7az9hfM7HcNSyI5a64t8X1XgRbpFpAOQEmJy7EMPErK7u2gzKpVO8NmkZv0gEAegI3otO+3M61OtmkVBr9NR6fsxG7l6HO2C+/6oJ3jmHUcTM87y27aRyHBdEHPBfdmI+d/t+EsAPxtqM+v8Tp7I5tD5xgx44dmzo62l+rx23pxLD9gx2nQLRRlOM5TTOWoE/6FznEU2BarOicPZvfjLrxGpjye4gXMGI+kb1TLrM3Rka2DJNLfIvsd3f3LkCzf2wr/Osnzsd+LxaL68kHDsA1SP4SfSPtkUhAj0QCeiQS0CORgB6JBPRIJKBHIgE9Egnokf8BAAD//60JzUMAAAAGSURBVAMAKxRvmMbPJOMAAAAASUVORK5CYII=";
const ICON_DARK_FALLBACK = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAFAAAABQCAYAAACOEfKtAAAHDklEQVR4nOyce6gUVRzHfzN7udydmTWtjNRESjOyEkUL7GlQEsalCCp6mFaYJIGSZfhfEBRqUlJEWFAKWlCRRpKRUBY9yHsxetgfqSVJmddXzs7uXnPn9D3eeyn2nnN2Z87M7sw6H1xn75zHnPOd33n95syalKGFSRlaZAJqkgmoSSagJpmAmmQCapIJqEkmoCaZgJp0UEQUi8WphmFchK+j+cf3qZMShGnSSRz6+Icxts9xnO8pAgzSoFQqXev7/mLG6CaIN5pSBfsL/203TfMVy7K+opCEEtDzvDG4i2uQ/B5KPwz/NjJmLysUjEMUkMACwuquqVb9rbC4s6iNgEEcy+XMbljjl0HSBRpE0M/N8332aXDxmPgsIw2izRN1GsXr5rqluwOlazRisVhCc2Wb6AzANI07YYnvNhK3IQHRbK/G3VGaNprAEdzFHlhAD0a8b33fPDFw3n8cf3cPj28+jcMOCkGYPE3TH4GZwVWGQVeirDNR1rNJAUScBRG/oTrUFRAX6/S80m/4OkYSfhwXW27b9muCsALSHsRXqybogG1bE1AJnwISRZ7Iw4BRLIRRrEb8EZJo+5HfJISfUuVVtw/EhZ4iqXi0mcieLBKPg9H6URpeUZ7y5TDiRZUn4jGUeR2s8RL8uVUSbQKu9UTdvFSBGDTOR5S9JCgwxNtSKNi3y9LiLpuwlP34ekFNUD/u7GhUwqWAxJEnx3W999GmqC6lQas+LEurtEAkXERC8Vif41gLVGnL5fIdNLyiXPj1YSsaR54c1OUh5CKaA1pogY+o0ioFRMHmis7jbt2PAh9Xpa1W2RLR+c7OjhcpJHHkyUFdjuEwXxSGgWeuMq0sAFZ2DppLX20ciLoXTXcSKUDTn4ZkuwS5bsca9GYKQRx5Dr+Gtw+HC2svgGY8EiKfEKUx5ZlVppJAYPS/O6kuxlLhWcNYS6GJI89ahHUz0HVMlaWQCpjLsVGSJEoBYbl8fnXf8PO0D/OqrRSCOPKU0EPy6wuRCggvi3C5lssZPaQAne5jJHSTGWv59IFCEEeeIhjL9YrPs5GyNFIBUTChPw/CeiQtAOvAZ7EgqOQ4+dcpBHHkKQOrFWE/By26ZGkCO1T5Ug2drTAMgw5JxiULYZ4snYo48pQRxhGRufTrolY1Mpd++6J2F2QWqEkmoCZhBpF1OPypiIJBi8Yh5nF4jYoUDXHkKWIsrrMwSILAAsKRuQ6uoF5qQ+C+mgkDCSRg1oQ1yQTUJBECYqWRd93+yymFtFxArHNnYUVxGI8efnDd4ucQ8jJKES0XEGvru2jQ642h9roBIb1XYZXnUgpouYCYltg1p/iUZRHWuL/gWfRS7kygBJOEPlC42ISKcCGxFyDkT/BGz6GEklgBh4CQk/H/xxDyg0qlMpESRhIEbHR7SfepU9XdaNYr0axtSghpmwfCycuWY9Teg2a9gO8woBaTJgv8P/yB/xsQcieWXzOohaR9JTIDa9edsMYNrsvOoxaQ+EGkAWDBxjzDKP0KIVfw7R/URNppLYzJuPEsmvTz1ETa0aU/jppIOzTh/zJirM80Ta19MkFJgoBRlKEfzXeV49gTLcv6mppI6pswRuF3OjrMJ/P5/H5qAWkWsNc0jSVBX0uImjQKeACtfoVtd22Mcl9MWKQCokOuiBYJ6KQdipZG90qX4eZ6DhbHN4ZXKAZ83yyItlkPaCFGtbmoT3S+WmXTKVrqDSK8Rm9CvIl4GvhMXOJxYNDTJEHSV8BUTViSKHIBpc0Qd34HhFvqOM531BT86ZKl+UFZCundR1PZjYPgHYn4BeTbiPmu+ULBmd088U4jqls/LH+3LIGqCZdQlS8EIVeUy+UbKCJwnZ+HvvOXdnBmmeNYl6LQW6iJoE7X49qiJ4NoBcZJWbp6o/A2fG6sPVmt+m+hslPq7dRvBNvOv+R55bH8O4RbhTyPUJPhO1DhGntbHGpsU6VV+uK4iwiGyCeoXcMvqn7RJk3wxwU4dAuCPNu2xg++BiFEOQLyF5Ah1BpRGPqo2/D48T3VBuykg7KPQh14VyESj9dxtUq803Go/kUs3KHf5W83skMIexh91oeUIuA7vAXGsUH2UwWo91GsrccPjAVyGnKn84sh6kd1ov2BTy8Ktcs0qXfoddekMPi660xYFR9p+WOAMeoUbA5mAJ9QHQK8cF18ANHX0xkBmw/xNjQSs2FX0kCGDCJSldqXf3gdGxWPE/iJmOuWZ0PDzW34oxN/53LmrbH+6ASnUMh/htnbxdB+Nfq7OLfbNgUI56IuK3mdwrjGtB5MD7zR6T2IbO4l8TIoyfSi3JswkYejwjhKIYnsyX6lUplcrVanUAp++imXy/3Y1dW1hyKg5Vsj0k62R1qTTEBNMgE1yQTUJBNQk0xATTIBNckE1CQTUJN/AQAA//8UKco0AAAABklEQVQDAC/k71hcjpqfAAAAAElFTkSuQmCC";

function pluginRoots() {
  const scriptDir = process.argv[1] ? dirname(resolve(process.argv[1])) : "";
  return [
    options.pluginRoot ? resolve(options.pluginRoot) : "",
    resolve(MODULE_DIR, ".."),
    resolve(MODULE_DIR, "../.."),
    MODULE_DIR,
    process.env.QODER_PLUGIN_ROOT || "",
    scriptDir,
    scriptDir ? join(scriptDir, "..") : "",
    process.cwd()
  ].filter(Boolean);
}

let CACHED_ENTRY_ICONS = null;
function entryIcons() {
  if (CACHED_ENTRY_ICONS) return CACHED_ENTRY_ICONS;
  const roots = pluginRoots();
  const loadPng = (relPath, fallback) => {
    for (const r of roots) {
      const p = join(r, relPath);
      if (existsSync(p)) {
        try {
          const b64 = `data:image/png;base64,${readFileSync(p).toString("base64")}`;
          if (b64.length <= 65536) return b64;
        } catch { /* fallback */ }
      }
    }
    return fallback;
  };
  CACHED_ENTRY_ICONS = [
    { src: loadPng(join("assets", "icon-light.png"), ICON_LIGHT_FALLBACK), mimeType: "image/png", sizes: ["80x80"], theme: "light" },
    { src: loadPng(join("assets", "icon-dark.png"), ICON_DARK_FALLBACK), mimeType: "image/png", sizes: ["80x80"], theme: "dark" }
  ];
  return CACHED_ENTRY_ICONS;
}

const str = (description, maxLength = 256) => ({ type: "string", maxLength, description });
const schema = (properties = {}, required = []) => ({ type: "object", properties, required, additionalProperties: false });

function tools(locale = detectHostLocale()) {
  const tr = (zh, en, zhHK, koKR) => T({ zh, en, "zh-HK": zhHK, "ko-KR": koKR }, locale);
  const entry = { ui: { resourceUri: RESOURCE_URI }, "qoder/ui": { entrypoints: [{ type: "global" }, { type: "thread" }] } };
  const both = { ui: { resourceUri: RESOURCE_URI, visibility: ["model", "app"] } };
  const appOnly = { ui: { resourceUri: RESOURCE_URI, visibility: ["app"] } };
  const sessionId = str(tr("video_create 返回的 session_id", "session_id returned by video_create", "video_create 返回的 session_id", "video_create가 반환한 session_id"), 128);
  const videoModels = [
    "auto",
    "video_wan",
    "video_wan_prime",
    "video_happywan",
    "video_happywan_prime",
    "video_seedance_25",
    "video_seedance_25_flash",
    "video_seedance_20",
    "video_seedance_20_fast",
    "video_seedance_20_mini",
    "video_standard",
    "video_prime"
  ];
  const optLocale = str(tr("可选：界面语言覆盖（zh / en / zh-HK / ko-KR）", "Optional UI locale override (zh / en / zh-HK / ko-KR)", "可選：介面語言覆蓋（zh / en / zh-HK / ko-KR）", "선택: UI 언어 재정의 (zh / en / zh-HK / ko-KR)"), 32);
  return [
    {
      name: "open_video_studio",
      title: tr("打开视频工作台", "Open Video Studio", "開啟影片工作台", "비디오 스튜디오 열기"),
      description: tr(
        "打开 Qoder Video 左右分栏工作台：左侧看云端分镜/逐帧/剪辑过程，右侧大屏流媒体预览与保存成片。",
        "Open the Qoder Video split-view studio: inspect cloud storyboards, frame synthesis, and editing on the left, and stream or save rendered MP4 videos on the right.",
        "開啟 Qoder Video 左右分欄工作台：左側檢視雲端分鏡、逐幀與剪輯進度，右側大螢幕串流預覽與儲存成片。",
        "Qoder Video 분할 화면 스튜디오를 엽니다: 왼쪽에서 클라우드 스토리보드·프레임 합성·편집 과정을 확인하고, 오른쪽에서 MP4 스트리밍 미리보기 및 저장을 수행합니다."
      ),
      icons: entryIcons(),
      inputSchema: schema({
        session_id: str(tr("可选：打开工作台时直接定位的视频任务 session_id", "Optional: focus a specific video session_id when opening the studio", "可選：開啟工作台時直接聚焦的影片任務 session_id", "선택: 스튜디오를 열 때 바로 포커스할 비디오 작업 session_id"), 128),
        limit: { type: "integer", minimum: 1, maximum: 50, description: tr("可选：返回最近历史任务条数上限（默认 30）", "Optional: max recent tasks to return (default 30)", "可選：返回最近歷史任務上限（預設 30）", "선택: 반환할 최근 작업 최대 개수 (기본값 30)") },
        locale: optLocale
      }),
      annotations: { readOnlyHint: true },
      _meta: entry
    },
    {
      name: "video_create",
      title: tr("生成动态视频", "Create Dynamic Video", "產生動態影片", "다이내믹 비디오 생성"),
      description: tr(
        "把视频需求交给 Qoder Cloud Agents 在云端用 VideoGen（默认 HappyWan-Prime，默认 720P 分辨率）+ HyperFrames + FFmpeg 剪辑/逐帧合成渲染成 MP4。支持指定模型、分辨率（720P/1080P/480P）、帧率（24/30/60fps）和剪辑动效模式，立即返回 session_id。",
        "Submit a video brief to Qoder Cloud Agents to render a 720P/1080P/480P MP4 in the cloud with VideoGen (default HappyWan-Prime, default 720P), ShotCraft, HyperFrames, and FFmpeg. Returns session_id immediately.",
        "將影片需求交由 Qoder Cloud Agents 在雲端使用 VideoGen（預設 HappyWan-Prime，預設 720P 解析度）+ HyperFrames + FFmpeg 剪輯/逐幀合成渲染為 MP4。支援指定模型、解析度、幀率與剪輯模式，立即返回 session_id。",
        "비디오 브리프를 Qoder Cloud Agents에 제출하여 클라우드에서 VideoGen(기본값 HappyWan-Prime, 기본 해상도 720P), ShotCraft, HyperFrames, FFmpeg로 MP4를 렌더링합니다. 즉시 session_id를 반환합니다."
      ),
      inputSchema: schema({
        locale: optLocale,
        restart_from: str(tr("确认另建会话时填写原未发草稿的会话 ID", "ID of the pending draft to abandon when explicitly starting a new session"), 128),
        prompt: str(tr("视频简报：主题、分镜动作、节奏转场、画面文案、品牌色等", "Video brief: subject, shot actions, pacing, transitions, on-screen copy, brand colors", "影片簡報：主題、分鏡動作、節奏轉場、畫面文案、品牌色等", "비디오 브리프: 주제, 샷 액션, 템포 및 전환, 화면 텍스트, 브랜드 컬러 등"), 8000),
        title: str(tr("任务标题（可选）", "Optional task title", "任務標題（可選）", "작업 제목 (선택)"), 80),
        model: str(tr("可选的导演对话模型 ID，留空时从当前账号的可用目录选择", "Optional director chat model ID. Omit to use the available account default.", "可選的導演對話模型 ID，留空時從目前帳戶的可用清單選擇", "감독 대화 모델 ID입니다. 생략하면 계정의 사용 가능한 기본 모델을 사용합니다."), 128),
        video_model: {
          type: "string",
          enum: videoModels,
          description: tr(
            "VideoGen 视频生成模型：默认 video_happywan_prime (HappyWan-Prime) / video_happywan (HappyWan) / video_wan (Wan 3.0) / video_wan_prime (Wan 3.0-Prime) / auto (服务端自动路由)",
            "VideoGen model: defaults to video_happywan_prime (HappyWan-Prime) / video_happywan (HappyWan) / video_wan (Wan 3.0) / video_wan_prime (Wan 3.0-Prime) / auto (server routing)",
            "VideoGen 影片生成模型：預設 video_happywan_prime (HappyWan-Prime) / video_happywan (HappyWan) / video_wan (Wan 3.0) / video_wan_prime (Wan 3.0-Prime) / auto (伺服器自動路由)",
            "VideoGen 비디오 생성 모델: 기본값 video_happywan_prime (HappyWan-Prime) / video_happywan (HappyWan) / video_wan (Wan 3.0) / video_wan_prime (Wan 3.0-Prime) / auto (서버 자동 라우팅)"
          )
        },
        duration_seconds: { type: "integer", minimum: 3, maximum: 180, description: tr("目标时长（秒，未指定时默认 15 秒）", "Target duration in seconds (defaults to 15s when unspecified)", "目標時長（秒，未指定時預設 15 秒）", "목표 길이 (초 · 미지정 시 기본 15초)") },
        aspect_ratio: { type: "string", enum: ["16:9", "9:16", "1:1"], description: tr("画幅，默认 16:9", "Aspect ratio, default 16:9", "畫面比例，預設 16:9", "화면 비율, 기본값 16:9") },
        resolution: {
          type: "string",
          enum: ["1080P", "720P", "480P", "1080p", "720p", "480p"],
          description: tr(
            "输出分辨率档位：默认 720P（高清均衡）/ 1080P（全高清）/ 480P（极速草稿）",
            "Output resolution tier: defaults to 720P (HD balanced) / 1080P (Full HD) / 480P (SD draft)",
            "輸出解析度檔位：預設 720P（高清均衡）/ 1080P（全高清）/ 480P（極速草稿）",
            "출력 해상도 등급: 기본값 720P (HD 균형) / 1080P (풀 HD) / 480P (SD 초안)"
          )
        },
        fps: { type: "integer", enum: [24, 30, 60], description: tr("目标帧率（24 电影感 / 30 标准 / 60 高帧丝滑），默认 30", "Target frame rate (24 cinematic / 30 standard / 60 high-fps), default 30", "目標幀率（24 電影感 / 30 標準 / 60 高幀流暢），預設 30", "목표 프레임레이트 (24 시네마 / 30 표준 / 60 고프레임), 기본값 30") },
        motion_mode: {
          type: "string",
          enum: ["auto", "ai_videogen", "clip_edit", "frame_sequence", "motion_graphics"],
          description: tr(
            "动效与剪辑管线：auto 自动混编（优先调用 VideoGen 融合 ShotCraft 包装）/ ai_videogen 强制 VideoGen 实拍生成（支持文生、首尾帧、全模态多参考锁角色与视频编辑）/ clip_edit 多镜快剪组装 / frame_sequence 逐帧序列合成 / motion_graphics 动态图形排版",
            "Pipeline mode: auto (VideoGen + ShotCraft hybrid) / ai_videogen (VideoGen-led 1080p footage & omni-reference) / clip_edit / frame_sequence / motion_graphics",
            "動效與剪輯管線：auto 自動混編（VideoGen + ShotCraft）/ ai_videogen 強制 VideoGen 實拍生成（支援文生、首尾幀、全模態參考與影片編輯）/ clip_edit 多鏡快剪 / frame_sequence 逐幀序列合成 / motion_graphics 動態圖形排版",
            "파이프라인 모드: auto (VideoGen + ShotCraft 하이브리드) / ai_videogen (VideoGen 중심 1080p 실사 및 멀티모달 참조) / clip_edit / frame_sequence / motion_graphics"
          )
        },
        style: str(tr("视觉风格，例如：电影胶片、赛博粒子、手绘水墨、极简科技", "Visual style, e.g. cinematic film, cyber particles, ink illustration, minimal tech", "視覺風格，例如：電影菲林、賽博粒子、水墨手繪、極簡科技", "비주얼 스타일 (예: 시네마틱 필름, 사이버 파티클, 수묵 일러스트, 미니멀 테크)"), 200),
        language: str(tr("画面文字语言，默认跟随简报", "On-screen text language, defaults to matching prompt", "畫面文字語言，預設跟隨簡報", "화면 텍스트 언어 (기본값: 프롬프트 언어 따름)"), 32),
        assets: { type: "array", maxItems: 24, items: str(tr("本地文件绝对路径（图片、视频片段、logo、音频）", "Absolute local file path (image, video clip, logo, audio)", "本機檔案絕對路徑（圖片、影片片段、logo、音訊）", "로컬 파일 절대 경로 (이미지, 비디오 클립, 로고, 오디오)"), 1024), description: tr("挂载到云端 /data/inputs 供 VideoGen 全模态参考或剪辑混流的本地素材（最多 24 个）", "Local media files mounted to /data/inputs for VideoGen omni-reference or cloud editing (up to 24)", "掛載到雲端 /data/inputs 供 VideoGen 全模態參考或剪輯混流的本機素材（最多 24 個）", "VideoGen 멀티모달 참조 또는 편집용으로 클라우드 /data/inputs에 마운트할 로컬 미디어 (최대 24개)") },
        skills: { type: "array", maxItems: 20, items: str(tr("启用的 Skill ID（如 builtin:video-shotcraft 或云端 skill_id）", "Skill ID (e.g. builtin:video-shotcraft or cloud skill_id)", "啟用的 Skill ID（如 builtin:video-shotcraft 或雲端 skill_id）", "활성화할 Skill ID (예: builtin:video-shotcraft 또는 클라우드 skill_id)"), 128), description: tr("挂载到本次视频会话的专属 Skills（最多 20 个）", "Skills attached to this video session (up to 20)", "掛載到本次影片工作階段的專屬 Skills（最多 20 個）", "이번 비디오 세션에 연결할 Skills (최대 20개)") },
        max_credit_cost: str(tr("本次任务的积分上限（可选）", "Optional credit cap for this job", "本次任務的積分上限（可選）", "이번 작업의 최대 크레딧 한도 (선택)"), 32)
      }, ["prompt"]),
      _meta: both
    },
    {
      name: "video_status",
      title: tr("查看视频进度", "Check Video Status", "檢視影片進度", "비디오 진행 상태 확인"),
      description: tr(
        "查询视频任务的状态、当前制作工序阶段、工具执行流及流媒体预览地址。",
        "Query video job status, current production stage, tool execution trace, and streaming preview URLs.",
        "查詢影片任務的狀態、目前製作工序階段、工具執行軌跡及串流預覽位址。",
        "비디오 작업 상태, 현재 제작 단계, 도구 실행 로그 및 스트리밍 미리보기 URL을 조회합니다."
      ),
      inputSchema: schema({
        session_id: sessionId,
        prefer_cache: { type: "boolean", description: tr("可选：若已完成且本地已有完整轨迹缓存则直接秒回", "Optional: return cached completed transcript immediately if available", "可選：若已完成且本機已有完整軌跡快取則立即返回", "선택: 완료된 작업의 로컬 캐시가 있으면 즉시 반환") },
        allow_auto_resume: { type: "boolean", description: tr("仅制作中巡检时允许断流续跑，默认只查询", "Allow recovery on active polls only. Defaults to query only.", "僅製作中巡檢時允許斷流續跑，預設僅查詢", "진행 중에만 자동 재개합니다. 기본값은 조회 전용입니다.") },
        mark_read: { type: "boolean", description: tr("可选：标记该已完成任务为已读并清除左侧未读提示点", "Optional: mark a completed job as read and clear its unread indicator", "可選：標記已完成任務為已讀並清除未讀提示點", "선택: 완료된 작업을 읽음으로 표시하고 읽지 않음 배지 해제") },
        locale: optLocale
      }, ["session_id"]),
      annotations: { readOnlyHint: false },
      _meta: both
    },
    {
      name: "video_revise",
      title: tr("插话补充或剪辑修改视频", "Steer or Revise Video", "插話補充或剪輯修改影片", "실시간 지시 추가 및 비디오 수정"),
      description: tr(
        "在同一云端任务里插话补充或追加剪辑修改意见（若任务正在生成中则以 Steer 插话模式即时注入当前轮次、无需中断返工；支持同步切换模型或追加本地素材）。",
        "Steer a running video job without restarting or revise an existing project in place (supports switching models or attaching additional local assets).",
        "在同一雲端任務中插話補充或追加剪輯修改意見（執行中時以 Steer 模式即時注入，無需中斷重做；支援同步切換模型或追加本機素材）。",
        "실행 중인 비디오 작업에 중단 없이 실시간 지시(Steer)를 주입하거나 기존 프로젝트를 수정합니다 (모델 전환 및 로컬 미디어 추가 지원)."
      ),
      inputSchema: schema({
        locale: optLocale,
        session_id: sessionId,
        instruction: str(tr("修改意见", "Revision or steering instruction", "修改意見", "수정 또는 추가 지시사항"), 4000),
        model: str(tr("可选：切换当前任务使用的对话模型 ID", "Optional: switch director LLM ID", "可選：切換目前任務使用的對話模型 ID", "선택: 디렉터 모델 ID 변경"), 128),
        video_model: {
          type: "string",
          enum: videoModels,
          description: tr(
            "可选：切换当前任务 VideoGen 视频生成模型（video_happywan / video_happywan_prime / video_wan / video_wan_prime / auto）",
            "Optional: switch VideoGen model (video_happywan / video_happywan_prime / video_wan / video_wan_prime / auto)",
            "可選：切換目前任務 VideoGen 影片生成模型（video_happywan / video_happywan_prime / video_wan / video_wan_prime / auto）",
            "선택: VideoGen 비디오 생성 모델 변경 (video_happywan / video_happywan_prime / video_wan / video_wan_prime / auto)"
          )
        },
        resolution: {
          type: "string",
          enum: ["1080P", "720P", "480P", "1080p", "720p", "480p"],
          description: tr(
            "可选：切换重渲或新生成镜头的目标分辨率（1080P / 720P / 480P）",
            "Optional: switch target resolution for new/re-rendered shots (1080P / 720P / 480P)",
            "可選：切換重新渲染或新產生鏡頭的目標解析度（1080P / 720P / 480P）",
            "선택: 새로 생성하거나 재렌더링할 목표 해상도 변경 (1080P / 720P / 480P)"
          )
        },
        assets: { type: "array", maxItems: 24, items: str(tr("新增挂载到 /data/inputs 的本地文件路径", "Additional local file path to mount to /data/inputs", "新增掛載到 /data/inputs 的本機檔案路徑", "/data/inputs에 추가 마운트할 로컬 파일 경로"), 1024), description: tr("可选：改片时追加挂载的新素材", "Optional new media files", "可選：改片時追加掛載的新素材", "선택: 추가로 첨부할 미디어 파일") },
        skills: { type: "array", maxItems: 20, items: str(tr("更新挂载的 Skill ID 列表", "Updated Skill ID list", "更新掛載的 Skill ID 列表", "업데이트할 Skill ID 목록"), 128), description: tr("可选：切换或追加挂载的 Skills", "Optional updated skills", "可選：切換或追加掛載的 Skills", "선택: 전환하거나 추가할 Skills") },
        retry_resume: { type: "boolean", description: tr("核对空闲任务后，确认重试上次未收到回执的继续生成请求", "Explicitly retry an unconfirmed resume after checking the idle session", "核對閒置任務後，確認重試上次未收到回執的繼續產生請求", "유휴 작업을 확인한 후 수신이 확인되지 않은 재개 요청을 다시 시도합니다") },
        retry_with_changes: { type: "boolean", description: tr("仅在用户核对空闲任务并确认使用新设置后另发续跑请求", "Send a new resume only after the user checks the idle session and confirms the changed settings", "僅在使用者核對閒置任務並確認新設定後另發續跑請求", "사용자가 유휴 작업과 변경된 설정을 확인한 후에만 새 재개 요청을 보냅니다") },
        resume_only: { type: "boolean", description: tr("只在原会话空闲时继续", "Resume only when idle", "僅在原工作階段閒置時繼續", "유휴 상태에서만 재개") },
        interrupt: { type: "boolean", description: tr("可选：任务正在运行中时若设为 true，则先立即终止当前正在执行的耗时镜头/步骤，再按新要求立即重调（默认 false 为不中断插话 Steer）", "Optional: if true while running, immediately stop the current long-running step and pivot to the new direction", "可選：執行中設為 true 時立即終止目前耗時鏡頭並按新要求轉向重調（預設 false 為不中斷插話 Steer）", "선택: 실행 중 true로 설정 시 현재 단계를 즉시 중단하고 새 방향으로 전환 (기본값 false는 무중단 Steer)") }
      }, ["session_id"]),
      _meta: both
    },
    {
      name: "video_stage_asset",
      title: tr("暂存上传素材", "Stage Uploaded Asset", "暫存上傳素材", "업로드 미디어 임시 저장"),
      description: tr("供工作台界面将浏览器选择的图片/音视频文件暂存到本地临时目录以挂载至云端。", "Stage browser-picked media files into a local temporary directory for cloud upload.", "供工作台介面將瀏覽器選取的圖片/音視訊檔案暫存至本機臨時目錄以掛載至雲端。", "브라우저에서 선택한 이미지·오디오·비디오 파일을 클라우드 업로드용 로컬 임시 폴더에 스테이징합니다."),
      inputSchema: schema({
        filename: str(tr("原始文件名", "Original filename", "原始檔案名稱", "원본 파일 이름"), 255),
        data_base64: str(tr("Base64 编码的文件内容", "Base64-encoded file bytes", "Base64 編碼的檔案內容", "Base64 인코딩된 파일 데이터"), 36000000)
      }, ["filename", "data_base64"]),
      _meta: appOnly
    },
    {
      name: "video_preupload_assets",
      title: tr("后台预上传草稿素材", "Pre-upload Draft Assets", "背景預上載草稿素材", "초안 미디어 백그라운드 사전 업로드"),
      description: tr("在用户选择素材后提前并发上传至云端并缓存 SHA-256 file_id，发送时秒开复用。", "Pre-upload staged draft media files in the background and cache their cloud file_id by SHA-256 for instant submission.", "於選取素材後提前並行上載至雲端並快取 SHA-256 file_id，傳送時秒開複用。", "미디어를 선택한 즉시 백그라운드에서 클라우드에 사전 업로드하고 SHA-256 file_id를 캐싱하여 전송 시 즉시 재사용합니다."),
      inputSchema: schema({
        assets: { type: "array", maxItems: 24, items: str(tr("暂存文件路径或 sample: 引用", "Staged file path or sample: reference", "暫存檔案路徑或 sample: 引用", "스테이징된 경로 또는 sample: 참조"), 1024) },
        model: str(tr("可选：顺带预热导演 Agent 使用的模型 ID", "Optional model ID for warming Director Agent", "可選：預熱導演 Agent 的模型 ID", "선택: 디렉터 에이전트 예열용 모델 ID"), 128)
      }, ["assets"]),
      _meta: appOnly
    },
    {
      name: "video_download",
      title: tr("下载视频到本地", "Download Video Locally", "下載影片到本機", "비디오 로컬 다운로드"),
      description: tr(
        "异步流式下载已交付的 MP4 / 封面 / 工程源码到本地（默认 ~/Movies/Qoder Video/<session_id>/），不限制文件大小，遇到网络中断自动校验续传重试。",
        "Stream-download delivered MP4, cover image, and project archive locally (default ~/Movies/Qoder Video/<session_id>/) with automatic network retries.",
        "非同步串流下載已交付的 MP4、封面與專案原始碼到本機（預設 ~/Movies/Qoder Video/<session_id>/），不限檔案大小，網路中斷時自動重試。",
        "전달된 MP4, 커버 이미지 및 프로젝트 아카이브를 네트워크 오류 시 자동으로 재시도하며 로컬(기본값 ~/Movies/Qoder Video/<session_id>/)로 스트리밍 다운로드합니다."
      ),
      inputSchema: schema({
        session_id: sessionId,
        file_id: str(tr("可选：只保存指定的单个产物 file_id", "Optional: save only this artifact file_id", "可選：只儲存指定產物 file_id", "선택: 지정한 파일만 저장"), 256),
        dir: str(tr("保存目录（绝对路径，可选）", "Optional target directory (absolute path)", "儲存目錄（絕對路徑，可選）", "저장 폴더 (절대 경로, 선택)"), 1024),
        only_video: { type: "boolean", description: tr("仅下载视频和封面图（不含源码 zip）", "Download only video and cover images (skip source zip)", "僅下載影片與封面圖（不含原始碼 zip）", "비디오 및 커버 이미지만 다운로드 (소스 zip 제외)") },
        background: { type: "boolean", description: tr("立即以后台任务开始下载并返回进度（面板默认开启）", "Run download in background and return progress immediately", "立即以背景任務開始下載並返回進度", "백그라운드에서 다운로드를 시작하고 즉시 진행률 반환") },
        force_retry: { type: "boolean", description: tr("强制中断可能停滞的旧连接并立即重新下载", "Abort any stalled transfer and retry immediately", "強制中斷停滯連線並立即重新下載", "지연된 기존 전송을 중단하고 즉시 다시 다운로드") }
      }, ["session_id"]),
      _meta: both
    },
    {
      name: "video_presign",
      title: tr("刷新流媒体代理地址", "Refresh Streaming Proxy URL", "重新整理串流代理位址", "스트리밍 프록시 URL 새로고침"),
      description: tr("刷新服务端云端流签名缓存，并为工作台播放器返回最新本地回环流媒体代理播放地址。", "Refresh the server-side cloud stream signature cache and return a fresh local loopback streaming proxy URL.", "重新整理伺服器端雲端串流簽章快取，並為工作台播放器返回最新本機回環串流代理位址。", "서버 측 클라우드 스트림 서명 캐시를 새로고침하고 플레이어용 최신 로컬 루프백 스트리밍 프록시 URL을 반환합니다."),
      inputSchema: schema({
        session_id: sessionId,
        file_id: str(tr("要播放的产物 file_id", "Artifact file_id to stream", "要播放的產物 file_id", "재생할 결과물 file_id"), 256)
      }, ["session_id", "file_id"]),
      annotations: { readOnlyHint: true },
      _meta: appOnly
    },
    {
      name: "video_open_folder",
      title: tr("打开本地文件夹", "Reveal in Local Folder", "開啟本機資料夾", "로컬 폴더 열기"),
      description: tr("在系统访达（Finder）或文件资源管理器中打开视频输出目录并高亮选中对应产物文件。", "Open the local video output folder in Finder or File Explorer and highlight the delivered file.", "在 Finder 或檔案總管中開啟影片輸出資料夾並醒目顯示對應檔案。", "Finder 또는 파일 탐색기에서 비디오 출력 폴더를 열고 해당 결과물 파일을 선택합니다."),
      inputSchema: schema({
        session_id: str(tr("可选：视频任务 session_id", "Optional video session_id", "可選：影片任務 session_id", "선택: 비디오 작업 session_id"), 128),
        file_id: str(tr("可选：要在文件夹中直接高亮选中的产物 file_id", "Optional artifact file_id to reveal", "可選：要在資料夾中直接醒目選取的產物 file_id", "선택: 폴더에서 바로 표시할 결과물 file_id"), 128)
      }),
      _meta: appOnly
    },
    {
      name: "video_models",
      title: tr("查询可用模型", "List Available Models", "查詢可用模型", "사용 가능한 모델 조회"),
      description: tr("查询当前 Qoder Cloud Agents 账号下可用于视频导演编排的模型列表与 VideoGen 模型目录。", "List available director orchestration models and VideoGen models for the current Qoder Cloud Agents account.", "查詢目前 Qoder Cloud Agents 帳號下可用於影片導演編排的模型列表與 VideoGen 模型目錄。", "현재 Qoder Cloud Agents 계정에서 사용할 수 있는 디렉터 모델 및 VideoGen 모델 목록을 조회합니다."),
      inputSchema: schema({
        refresh: { type: "boolean", description: tr("强制刷新缓存", "Force refresh cache", "強制重新整理快取", "캐시 강제 새로고침") },
        locale: optLocale
      }),
      annotations: { readOnlyHint: true },
      _meta: appOnly
    },
    {
      name: "video_skills",
      title: tr("查询可用 Skills", "List Available Skills", "查詢可用 Skills", "사용 가능한 Skills 조회"),
      description: tr("查询内置（含 video-shotcraft）与当前账号下可用的自定义/官方 Skills。", "List built-in skills (including video-shotcraft) and custom/official skills available in the workspace.", "查詢內置（含 video-shotcraft）與目前帳號下可用的自訂/官方 Skills。", "내장(video-shotcraft 포함) 및 현재 계정에서 사용 가능한 커스텀·공식 Skills를 조회합니다."),
      inputSchema: schema({
        refresh: { type: "boolean", description: tr("强制刷新云端列表", "Force refresh cloud list", "強制重新整理雲端列表", "클라우드 목록 강제 새로고침") },
        locale: optLocale
      }),
      annotations: { readOnlyHint: true },
      _meta: appOnly
    },
    {
      name: "video_skill_upload",
      title: tr("上传自定义 Skill", "Upload Custom Skill", "上傳自訂 Skill", "커스텀 Skill 업로드"),
      description: tr("将本地 Skill（.zip、目录或 SKILL.md，最大 50 MiB）规范化打包并上传至当前 Qoder Cloud Agents 空间。", "Package and upload a local Skill (.zip, directory, or SKILL.md, up to 50 MiB) to Qoder Cloud Agents.", "將本機 Skill（.zip、資料夾或 SKILL.md，上限 50 MiB）打包並上傳至目前 Qoder Cloud Agents 空間。", "로컬 Skill(.zip, 폴더 또는 SKILL.md, 최대 50 MiB)을 패키징하여 Qoder Cloud Agents에 업로드합니다."),
      inputSchema: schema({
        path: str(tr("本地或已暂存的 .zip / 目录 / SKILL.md 路径", "Local or staged .zip / directory / SKILL.md path", "本機或已暫存的 .zip / 資料夾 / SKILL.md 路徑", "로컬 또는 스테이징된 .zip / 폴더 / SKILL.md 경로"), 1024),
        display_title: str(tr("可选：显示名称", "Optional display title", "可選：顯示名稱", "선택: 표시 이름"), 128),
        locale: optLocale,
        files: {
          type: "array",
          maxItems: 500,
          items: schema({ rel_path: str(tr("相对路径", "Relative path", "相對路徑", "상대 경로"), 512), staged_path: str(tr("暂存文件路径", "Staged file path", "暫存檔案路徑", "임시 저장 파일 경로"), 1024) }, ["rel_path", "staged_path"]),
          description: tr("浏览器文件夹上传时的相对路径映射", "Relative file mapping for browser folder uploads", "瀏覽器資料夾上傳時的相對路徑映射", "브라우저 폴더 업로드용 상대 경로 매핑")
        }
      }),
      _meta: appOnly
    },
    {
      name: "video_workbench_load",
      title: tr("加载逐帧工作台工程", "Load Frame Workbench Project", "載入逐幀工作台專案", "프레임 워크벤치 프로젝트 불러오기"),
      description: tr("读取或生成指定视频任务的多轨逐帧剪辑工程清单（镜头轨、字卡字幕轨、转场轨、音轨）。", "Load or synthesize the 4-track frame-by-frame editing manifest (shots, title cards, transitions, audio).", "讀取或產生指定影片任務的多軌逐幀剪輯專案清單（鏡頭軌、字卡字幕軌、轉場軌、音軌）。", "지정한 비디오 작업의 4트랙 프레임 단위 편집 매니페스트(샷, 타이틀 카드, 전환, 오디오)를 불러옵니다."),
      inputSchema: schema({ session_id: sessionId }, ["session_id"]),
      annotations: { readOnlyHint: true },
      _meta: appOnly
    },
    {
      name: "video_workbench_save",
      title: tr("保存逐帧工作台改动", "Save Frame Workbench Edits", "儲存逐幀工作台修改", "프레임 워크벤치 편집 저장"),
      description: tr("将用户在多轨逐帧剪辑工作台中修改的片段帧表与属性保存到本地。", "Save multi-track frame edits and clip properties locally.", "將使用者在多軌逐幀剪輯工作台中修改的片段幀表與屬性儲存至本機。", "멀티트랙 프레임 워크벤치에서 수정한 클립 프레임 타임라인 및 속성을 로컬에 저장합니다."),
      inputSchema: schema({
        session_id: sessionId,
        project: { type: "object", description: tr("工作台多轨工程 JSON", "Workbench multi-track project JSON", "工作台多軌專案 JSON", "워크벤치 멀티트랙 프로젝트 JSON") }
      }, ["session_id", "project"]),
      _meta: appOnly
    },
    {
      name: "video_workbench_export",
      title: tr("按逐帧工作台重渲成片", "Re-render from Frame Workbench", "按逐幀工作台重渲成片", "프레임 워크벤치 편집본 재렌더링"),
      description: tr("将逐帧多轨编辑工作台中的精确帧表、裁剪变速与属性参数提交云端沙箱重渲染新成片。", "Submit exact frame cuts, speed ramps, and title card edits from the workbench to the cloud sandbox to render a revised MP4.", "將逐幀多軌工作台中的精確幀表、裁剪變速與屬性參數提交雲端沙箱重新渲染成片。", "워크벤치의 정밀 프레임 컷, 속도 조절 및 타이틀 편집 내용을 클라우드 샌드박스에 제출하여 새 MP4를 렌더링합니다."),
      inputSchema: schema({
        locale: optLocale,
        session_id: sessionId,
        project: { type: "object", description: tr("工作台多轨工程 JSON", "Workbench multi-track project JSON", "工作台多軌專案 JSON", "워크벤치 멀티트랙 프로젝트 JSON") },
        video_model: { type: "string", enum: videoModels, description: tr("可选：重渲染使用的 VideoGen 模型", "Optional VideoGen model for re-rendering", "可選：重新渲染使用的 VideoGen 模型", "다시 렌더링할 VideoGen 모델") },
        model: str(tr("可选：渲染使用的模型 ID", "Optional model ID for re-rendering", "可選：渲染使用的模型 ID", "선택: 재렌더링에 사용할 모델 ID"), 128)
      }, ["session_id", "project"]),
      _meta: appOnly
    },
    {
      name: "video_open_native_workbench",
      title: tr("打开外部本地工作台", "Open External Native Workbench", "開啟外部本機工作台", "외부 네이티브 워크벤치 열기"),
      description: tr("当配置了 QODER_SHOTCRAFT_OPEN 时，解压任务交付的工程源码并启动本地外部浏览器工作台。", "Unpack delivered project source and launch external ShotCraft Workbench when QODER_SHOTCRAFT_OPEN is configured.", "當設定了 QODER_SHOTCRAFT_OPEN 時，解壓任務交付的專案原始碼並啟動本機外部瀏覽器工作台。", "QODER_SHOTCRAFT_OPEN이 설정된 경우 프로젝트 소스를 압축 해제하고 외부 브라우저 워크벤치를 실행합니다."),
      inputSchema: schema({ session_id: sessionId }, ["session_id"]),
      _meta: appOnly
    },
    {
      name: "video_list",
      title: tr("视频任务列表", "List Video Jobs", "影片任務列表", "비디오 작업 목록"),
      description: tr("列出当前空间下通过 Qoder Video 发起的视频任务。", "List recent video jobs created via Qoder Video in the current workspace.", "列出目前空間下透過 Qoder Video 發起的影片任務。", "현재 워크스페이스에서 Qoder Video로 생성된 최근 비디오 작업 목록을 조회합니다."),
      inputSchema: schema({
        limit: { type: "integer", minimum: 1, maximum: 100, description: tr("可选：最多返回的任务数（默认 50）", "Optional max jobs to return (default 50)", "可選：最多返回的任務數（預設 50）", "선택: 반환할 최대 작업 수 (기본값 50)") }
      }),
      annotations: { readOnlyHint: true },
      _meta: both
    },
    {
      name: "video_cancel",
      title: tr("终止视频任务", "Stop Video Job", "終止影片任務", "비디오 작업 중지"),
      description: tr("立即终止正在生成的视频任务（archive=true 时同时归档并从历史列表移除）。", "Stop a running video job immediately (set archive=true to also archive and remove it from history).", "立即終止正在產生的影片任務（archive=true 時同時封存並從歷史列表移除）。", "실행 중인 비디오 작업을 즉시 중지합니다 (archive=true 설정 시 아카이브 후 목록에서 제거)."),
      inputSchema: schema({ session_id: sessionId, locale: optLocale, archive: { type: "boolean", description: tr("是否同时归档并移除该会话", "Also archive and remove this session", "是否同時封存並移除該工作階段", "세션을 아카이브하고 목록에서 함께 제거할지 여부") } }, ["session_id"]),
      annotations: { destructiveHint: true },
      _meta: both
    },
    {
      name: "video_auth",
      title: tr("连接 Qoder Cloud Agents", "Connect Qoder Cloud Agents", "連接 Qoder Cloud Agents", "Qoder Cloud Agents 연결"),
      description: tr("查看、保存或清除 Qoder Cloud Agents 凭据。", "Inspect, save, or clear Qoder Cloud Agents credentials.", "檢視、儲存或清除 Qoder Cloud Agents 憑據。", "Qoder Cloud Agents 자격 증명을 조회, 저장 또는 초기화합니다."),
      inputSchema: schema({ token: str(tr("PAT 或 SA Key", "PAT or SA Key", "PAT 或 SA Key", "PAT 또는 SA Key"), 512), base_url: str(tr("API 地址", "API Base URL", "API 位址", "API 기본 URL"), 256), verify: { type: "boolean" }, clear: { type: "boolean" }, locale: optLocale }),
      _meta: appOnly
    }
  ];
}

function success(value, text) {
  return { content: [{ type: "text", text: text ?? JSON.stringify(value) }], structuredContent: { ok: true, value } };
}

function failure(error: VideoToolFailure) {
  return { isError: true, content: [{ type: "text", text: error.message }], structuredContent: { ok: false, error } };
}

// All three clients consume this message. Keep the raw HTTP response out of both
// the text content and the structured RPC payload.
function submissionFailure(err, args, locale = detectHostLocale(), tool = "") {
  const tr = (zh, en, zhHK, koKR) => T({ zh, en, "zh-HK": zhHK, "ko-KR": koKR }, locale);
  const code = err instanceof AppError ? err.code : "video/internal";
  let recovery = err?.recovery;
  if (code === "video/credential-rejected" || code === "video/no-credential") recovery = "account";
  let message = err?.message;
  let modelId;
  if (code === "video/missing-receipt") {
    message = tr("未能确认消息送达，请先刷新任务状态。", "No delivery receipt. Refresh the task before retrying.", "未能確認訊息送達，請先重新整理任務狀態。", "메시지 수신 여부를 확인할 수 없습니다. 작업을 새로 고치세요.");
  } else if (code === "video/director-required") {
    message = tr("无法确认原任务的导演对话模型，请选择可用模型后重新发送。", "The original director chat model is unknown. Choose an available model and send again.", "無法確認原任務的導演對話模型，請選擇可用模型後重新傳送。", "기존 감독 대화 모델을 확인할 수 없습니다. 사용 가능한 모델을 선택하고 다시 보내세요.");
  } else if (code === "video/director-catalog") {
    message = tr("暂时无法获取导演对话模型，请检查网络或账号配置后刷新。", "Could not load director chat models. Check the connection and account, then refresh.", "暫時無法取得導演對話模型，請檢查網絡或帳戶設定後重新整理。", "감독 대화 모델을 불러오지 못했습니다. 네트워크와 계정을 확인한 후 새로 고치세요.");
  } else if (code === "video/no-directors") {
    message = tr("当前没有可用的导演对话模型，请检查账号和工作区权限。", "No director chat models are available. Check your account and workspace access.", "目前沒有可用的導演對話模型，請檢查帳戶和工作區權限。", "사용 가능한 감독 대화 모델이 없습니다. 계정과 워크스페이스 권한을 확인하세요.");
  } else if (recovery === "director") {
    const id = err.modelId || args.model;
    if (displayableModelId(id)) modelId = id;
    const label = modelId ? ` “${modelId}”` : "";
    const disabled = code === "video/director-disabled";
    message = tr(
      `当前账号${disabled ? "未启用" : "无法使用"}导演对话模型${label}。请切换对话模型后重新发送。`,
      `Director chat model${label} is ${disabled ? "disabled" : "unavailable"}. Switch chat models and send again.`,
      `目前帳戶${disabled ? "未啟用" : "無法使用"}導演對話模型${label}。請切換對話模型後重新傳送。`,
      `감독 대화 모델${label}을 사용할 수 없습니다. 대화 모델을 변경하고 다시 보내세요.`
    );
  } else if (recovery === "retry-resume-changed") {
    message = tr("续跑设置已更改，上次请求可能已送达。请先核对任务，确认后将按新设置另发请求，可能重复生成。",
      "Resume settings changed. The previous request may have arrived. Check the task before sending a new request to avoid duplicate generation.",
      "續跑設定已變更，上次請求可能已送達。請先核對任務，確認後將依新設定另發請求，可能重複產生影片。",
      "재개 설정이 변경되었습니다. 이전 요청이 도착했을 수 있습니다. 중복 생성을 피하려면 새 요청을 보내기 전에 작업을 확인하세요.");
  } else if (recovery === "retry-resume") {
    message = tr("任务已空闲，但原请求可能已送达。请先核对任务，确认重试可能重复生成。",
      "The session is idle, but your last request may have arrived. Check the task before retrying to avoid duplicate generation.",
      "任務已閒置，但上次請求可能已送達。請先核對任務，確認重試可能重複產生影片。",
      "작업은 유휴 상태이지만 이전 요청이 도착했을 수 있습니다. 중복 생성을 피하려면 재시도 전에 작업을 확인하세요.");
  } else if (recovery === "restart") {
    message = tr("无法确认原会话的发送或挂载状态。请先检查原任务，确认需要另建会话后再发送。", "Could not verify the original message or files. Check the task before starting a separate session.", "無法確認原會話的傳送或掛載狀態。請先檢查原任務，確認需要另建會話後再傳送。", "기존 요청이나 첨부 상태를 확인할 수 없습니다. 새 세션을 만들기 전에 작업을 확인하세요.");
  } else if (recovery === "video") {
    const id = args.video_model || getDefaultVideoGenModel();
    if (displayableModelId(id)) modelId = id;
    const label = VIDEO_GEN_MODELS.find(m => m.id === id)?.display_name || modelId || "";
    message = tr(`视频生成模型 ${label} 不可用，请切换视频模型后重新发送。`, `Video model ${label} is unavailable. Switch video models and send again.`, `影片生成模型 ${label} 無法使用，請切換影片模型後重新傳送。`, `동영상 모델 ${label}을 사용할 수 없습니다. 모델을 변경하고 다시 보내세요.`);
  } else if (code === "video/connection-changed") {
    message = tr("账号、网关或工作区已切换，提交已停止。请核对当前连接后重试。", "Submission stopped because the account, gateway or workspace changed. Check the connection before retrying.", "帳戶、閘道或工作區已切換，提交已停止。請核對目前的連線後重試。", "계정, 게이트웨이 또는 워크스페이스가 변경되어 제출을 중단했습니다. 연결을 확인한 후 다시 시도하세요.");
  } else if (recovery === "account") {
    message = tr("请检查账号凭据和工作区权限后重试。", "Check your credentials and workspace access before retrying.", "請檢查帳戶憑據和工作區權限後重試。", "계정 인증 정보와 워크스페이스 권한을 확인한 후 다시 시도하세요.");
  } else if (recovery === "confirm-credit") {
    message = tr("请先在 Qoder 中确认使用通用 Credits 付费，再重新提交。", "Confirm the use of general Credits for paid usage in Qoder, then submit again.", "請先在 Qoder 中確認使用通用 Credits 付費，再重新提交。", "Qoder에서 일반 크레딧을 사용한 유료 결제를 확인한 후 다시 제출하세요.");
  } else if (recovery === "credit" || recovery === "billing") {
    message = tr("请检查当前账号的套餐和 Credits 余额后重试。", "Check your plan and Credits balance before retrying.", "請檢查目前帳戶的方案和 Credits 餘額後重試。", "요금제와 크레딧 잔액을 확인한 후 다시 시도하세요.");
  } else if (err?.httpStatus === 429) {
    message = tr("当前请求受到用量或频率限制，请检查账号用量或稍后重试。", "Usage or rate limit reached. Check usage or try again later.", "目前請求受用量或頻率限制，請檢查帳戶用量或稍後重試。", "사용량이나 요청 한도를 확인하거나 나중에 다시 시도하세요.");
  } else if (code === "video/cancel-pending") {
    message = args.archive === true
      ? tr("尚未确认任务停止，请刷新状态后再归档。", "The stop is still pending. Refresh the task before trying to archive it again.", "尚未確認任務停止，請重新整理狀態後再封存。", "작업 중지가 아직 확인되지 않았습니다. 상태를 새로 고친 후 다시 보관하세요.")
      : tr("终止请求已发送，请刷新任务状态确认。", "Stop requested. Refresh the task to confirm.", "已送出終止請求，請重新整理任務狀態以確認。", "중지를 요청했습니다. 작업 상태를 새로 고쳐 확인하세요.");
  } else if (err?.httpStatus || (tool === "video_cancel" && isNotFoundError(err)) ||
             ["video/network", "video/timeout", "video/non-json", "video/internal"].includes(code)) {
    if (tool === "video_skill_upload") {
      message = tr("无法确认技能是否已上传，请刷新技能列表后重试。", "Could not confirm the skill upload. Refresh the skill list before retrying.", "無法確認技能是否已上傳，請重新整理技能清單後重試。", "스킬 업로드를 확인할 수 없습니다. 스킬 목록을 새로 고친 후 다시 시도하세요.");
    } else if (tool === "video_cancel") {
      message = args.archive === true
        ? tr("无法确认任务是否已归档，请刷新任务列表后重试。", "Could not confirm the archive. Refresh the task list before retrying.", "無法確認任務是否已封存，請重新整理任務列表後重試。", "작업이 보관되었는지 확인할 수 없습니다. 작업 목록을 새로 고친 후 다시 시도하세요.")
        : tr("无法确认任务是否已停止，请刷新任务状态后重试。", "Could not confirm the task stopped. Refresh its status before retrying.", "無法確認任務是否已停止，請重新整理任務狀態後重試。", "작업이 중지되었는지 확인할 수 없습니다. 상태를 새로 고친 후 다시 시도하세요.");
    } else {
      message = tr("暂时无法提交，请检查网络和任务设置后重试。", "Could not submit. Check your connection and task settings, then retry.", "暫時無法提交，請檢查網絡和任務設定後重試。", "제출할 수 없습니다. 네트워크와 작업 설정을 확인하고 다시 시도하세요.");
    }
  }
  const count = err?.attachedCount;
  if (err?.sessionCreated) message += " " + tr("已保留云端会话，重新提交相同简报时会先核对会话状态。", "The cloud session was saved. Resubmitting the same brief checks its status first.", "已保留雲端工作階段，重新提交相同簡報時會先核對狀態。", "클라우드 세션을 저장했습니다. 같은 요청을 다시 제출하면 먼저 세션 상태를 확인합니다.");
  if (count) message += " " + tr(`已挂载 ${count} 个附件。`, `Already mounted ${count} ${count === 1 ? "attachment" : "attachments"}.`, `已掛載 ${count} 個附件。`, `첨부 파일 ${count}개가 이미 연결되었습니다.`);
  if (err?.settingsApplied) message += " " + tr("会话设置已更新。", "Session settings were updated.", "工作階段設定已更新。", "세션 설정이 업데이트되었습니다.");
  return { code, message, recovery, modelId, partial: err?.partial, ...(err?.restartFrom ? { restartFrom: err.restartFrom } : {}) };
}

function need(args, key) {
  const v = typeof args[key] === "string" ? args[key].trim() : "";
  if (!v) {
    throw new AppError("video/bad-request", T({
      zh: `缺少参数 ${key}`,
      en: `Missing required parameter: ${key}`,
      "zh-HK": `缺少必要參數 ${key}`,
      "ko-KR": `필수 매개변수 누락: ${key}`
    }));
  }
  return v;
}

function jobText(job, locale = detectHostLocale()) {
  const creditStr = formatCreditValue(job?.credits_used);
  const resLabel = job?.spec?.resolution || DEFAULT_RESOLUTION;
  if (locale === "en") {
    const lines = [`Job ${job.session_id} "${job.title || ""}" status: ${job.status}${job.stage ? ` (${job.stage.label})` : ""} · ${resLabel}${creditStr !== "" ? ` · Credits used: ${creditStr}` : ""}`];
    if (job.progress?.length) lines.push(`Recent progress:\n- ${job.progress.slice(-5).join("\n- ")}`);
    if (job.artifacts?.length) lines.push(`Delivered artifacts: ${job.artifacts.map((a) => a.filename).join(", ")}`);
    if (job.last_message && job.status !== "running") lines.push(`Director summary: ${job.last_message.slice(0, 1200)}`);
    if (job.status === "running") lines.push("Still rendering in the cloud. Query again with video_status in ~30s, or watch live progress in the Qoder Video Studio panel.");
    if (job.status === "done" && job.artifacts?.length) lines.push("Use video_download to save locally, or stream directly in the Qoder Video Studio stage.");
    return lines.join("\n");
  }
  if (locale === "ko-KR") {
    const lines = [`작업 ${job.session_id} "${job.title || ""}" 상태: ${job.status}${job.stage ? ` (${job.stage.label})` : ""} · ${resLabel}${creditStr !== "" ? ` · 소모된 Credits: ${creditStr}` : ""}`];
    if (job.progress?.length) lines.push(`최근 진행 상황:\n- ${job.progress.slice(-5).join("\n- ")}`);
    if (job.artifacts?.length) lines.push(`전달된 결과물: ${job.artifacts.map((a) => a.filename).join(", ")}`);
    if (job.last_message && job.status !== "running") lines.push(`디렉터 요약: ${job.last_message.slice(0, 1200)}`);
    if (job.status === "running") lines.push("클라우드에서 렌더링 중입니다. 약 30초 후 video_status로 다시 조회하거나 Qoder Video 스튜디오 패널에서 실시간으로 확인하세요.");
    if (job.status === "done" && job.artifacts?.length) lines.push("video_download로 로컬에 저장하거나 비디오 스튜디오 스테이지에서 바로 스트리밍할 수 있습니다.");
    return lines.join("\n");
  }
  if (locale === "zh-HK") {
    const lines = [`任務 ${job.session_id}「${job.title || ""}」狀態：${job.status}${job.stage ? `（${job.stage.label}）` : ""} · ${resLabel}${creditStr !== "" ? ` · 已消耗 Credits：${creditStr}` : ""}`];
    if (job.progress?.length) lines.push(`最近進度：\n- ${job.progress.slice(-5).join("\n- ")}`);
    if (job.artifacts?.length) lines.push(`已交付：${job.artifacts.map((a) => a.filename).join("、")}`);
    if (job.last_message && job.status !== "running") lines.push(`Agent 回覆：${job.last_message.slice(0, 1200)}`);
    if (job.status === "running") lines.push("仍在雲端產生中，請於約 30 秒後再用 video_status 查詢，或於工作台面板即時檢視進度。");
    if (job.status === "done" && job.artifacts?.length) lines.push("可用 video_download 儲存至本機，或於影片工作台右側舞台直接串流預覽。");
    return lines.join("\n");
  }
  const lines = [`任务 ${job.session_id}「${job.title || ""}」状态：${job.status}${job.stage ? `（${job.stage.label}）` : ""} · ${resLabel}${creditStr !== "" ? ` · 已消耗 Credits：${creditStr}` : ""}`];
  if (job.progress?.length) lines.push(`最近进度：\n- ${job.progress.slice(-5).join("\n- ")}`);
  if (job.artifacts?.length) lines.push(`已交付：${job.artifacts.map((a) => a.filename).join("、")}`);
  if (job.last_message && job.status !== "running") lines.push(`Agent 回复：${job.last_message.slice(0, 1200)}`);
  if (job.status === "running") lines.push("仍在生成，稍后再用 video_status 查询（建议间隔 30 秒以上，或打开工作台面板实时查看）。");
  if (job.status === "done" && job.artifacts?.length) lines.push("可用 video_download 保存到本地，或在视频工作台右侧舞台直接流媒体预览。");
  return lines.join("\n");
}

function compactTranscriptForStudioBoot(transcript = []) {
  if (!Array.isArray(transcript) || !transcript.length) return { items: [], compacted: false };
  let compacted = transcript.length > 36;
  const items = transcript.slice(-36).map((item) => {
    if (!item || typeof item !== "object") return item;
    const copy = { ...item };
    if (typeof copy.text === "string" && copy.text.length > 280) { copy.text = copy.text.slice(0, 280) + "…"; compacted = true; }
    if (typeof copy.screenInput === "string" && copy.screenInput.length > 140) { copy.screenInput = copy.screenInput.slice(0, 140) + "…"; compacted = true; }
    if (typeof copy.output === "string" && copy.output.length > 140) { copy.output = copy.output.slice(0, 140) + "…"; compacted = true; }
    if (typeof copy.detail === "string" && copy.detail.length > 120) { copy.detail = copy.detail.slice(0, 120) + "…"; compacted = true; }
    return copy;
  });
  return { items, compacted };
}

function compactJobForStudio(job, { includeCompactTranscript = false } = {}) {
  if (!job || typeof job !== "object") return job;
  const rawTranscript = Array.isArray(job.transcript) ? job.transcript : [];
  const stage = job.stage || detectStage(rawTranscript, job.status);
  const bootTr = includeCompactTranscript ? compactTranscriptForStudioBoot(rawTranscript) : { items: [], compacted: rawTranscript.length > 0 };
  return {
    session_id: job.session_id,
    title: job.title || job.session_id,
    prompt: typeof job.prompt === "string" ? job.prompt.slice(0, includeCompactTranscript ? 4000 : 220) : "",
    status: job.status,
    unread: Boolean(job.unread),
    failure_reason: typeof job.failure_reason === "string" ? job.failure_reason.slice(0, 500) : null,
    active_activity: job.active_activity || null,
    demo: Boolean(job.demo),
    created_at: job.created_at || null,
    updated_at: job.updated_at || job.created_at || null,
    cancel_requested_at: job.cancel_requested_at || null,
    last_submit_at: job.last_submit_at || null,
    cancel_pending: Boolean(job.cancel_pending),
    terminated: Boolean(job.terminated),
    prompt_compacted: (job.prompt?.length || 0) > (includeCompactTranscript ? 4000 : 220),
    revisions: job.revisions || 0,
    credits_used: typeof job.credits_used === "number" && Number.isFinite(job.credits_used) ? job.credits_used : null,
    active_seconds: typeof job.active_seconds === "number" && Number.isFinite(job.active_seconds) ? job.active_seconds : null,
    spec: job.spec || {},
    stage,
    progress: Array.isArray(job.progress) ? job.progress.slice(-2) : [],
    last_message: typeof job.last_message === "string" ? job.last_message.slice(0, 200) : "",
    artifacts: Array.isArray(job.artifacts) ? job.artifacts : [],
    downloads: Array.isArray(job.downloads) ? job.downloads : [],
    output_dir: job.output_dir || defaultJobDir(job.session_id),
    transcript: bootTr.items,
    transcript_compacted: bootTr.compacted
  };
}

function jobMatchesAuthScope(job, scope) {
  return strictJobMatchesScope(job, scope);
}

async function reconcileLegacyJobsForScope(auth) {
  if (!auth || auth.demo || auth.configured === false) return;
  const scope = authScopeMeta(auth);
  if (!hasConcreteAccountScope(scope.account_scope)) return;

  const scopeCheckKey = `${scope.base_url}|${scope.account_scope}|${scope.workspace_biz || "default"}`;
  const initialState = loadState(scope.profile_key);
  const seenIds = new Set(initialState.jobs.map((j) => j.session_id));
  const checkedIds = new Set(Array.isArray(initialState.legacy_checked?.[scopeCheckKey]) ? initialState.legacy_checked[scopeCheckKey] : []);
  const newlyCheckedIds = new Set();

  const untaggedCandidates = [];
  const inPlaceCandidates = [];
  const directVerifiedToInsert = [];

  // Reconcile any pre-upgrade jobs or rotated empty-userId / PAT token jobs in state-*.json via cloud ownership verification
  for (const j of initialState.jobs) {
    if (!j?.session_id || hasPrivateDraft(j)) continue;
    const needsCloudRebind =
      !hasConcreteAccountScope(j.account_scope) ||
      (isEphemeralSdkTokenScope(j.account_scope) && j.account_scope !== scope.account_scope);
    if (!needsCloudRebind) continue;
    if (j.base_url && trimBase(j.base_url) !== scope.base_url) continue;
    const jobBiz = typeof j.workspace_biz === "string" ? j.workspace_biz : "";
    if (jobBiz === scope.workspace_biz && !checkedIds.has(`state:${j.session_id}`)) {
      inPlaceCandidates.push({ session_id: j.session_id });
    }
  }

  const isVpcScope = String(scope.profile_key || "").startsWith("vpc:");
  const migrationSources = [{ path: LEGACY_STATE_FILE, regionalVpcOnly: false }];
  if (isVpcScope) {
    for (const slug of ["global-prod", "cn-prod", "global-test", "cn-test"]) {
      migrationSources.push({ path: join(HOME_DIR, `state-${slug}.json`), regionalVpcOnly: true });
    }
  }

  for (const src of migrationSources) {
    if (!existsSync(src.path)) continue;
    const parsed = readJson(src.path);
    const sourceJobs = Array.isArray(parsed?.jobs) ? parsed.jobs : [];
    for (const rawJob of sourceJobs) {
      if (!rawJob?.session_id || hasPrivateDraft(rawJob) || seenIds.has(rawJob.session_id) || checkedIds.has(rawJob.session_id) || newlyCheckedIds.has(rawJob.session_id)) {
        continue;
      }
      if (src.regionalVpcOnly) {
        // Only migrate pre-upgrade custom-gateway jobs whose saved base_url matches this VPC gateway.
        if (!rawJob.base_url || trimBase(rawJob.base_url) !== scope.base_url) continue;
        const regionalBiz = typeof rawJob.workspace_biz === "string" ? rawJob.workspace_biz : "";
        if (regionalBiz !== scope.workspace_biz) continue;
        const hasStableTag = hasConcreteAccountScope(rawJob.account_scope) && !isEphemeralSdkTokenScope(rawJob.account_scope);
        if (hasStableTag) {
          newlyCheckedIds.add(rawJob.session_id);
          if (rawJob.account_scope === scope.account_scope) {
            directVerifiedToInsert.push({ ...rawJob, ...scope });
            seenIds.add(rawJob.session_id);
          }
        } else {
          untaggedCandidates.push(rawJob);
        }
        continue;
      }

      const hasStableTag = hasConcreteAccountScope(rawJob.account_scope) && !isEphemeralSdkTokenScope(rawJob.account_scope);
      if (hasStableTag && (rawJob.profile_key || rawJob.base_url)) {
        newlyCheckedIds.add(rawJob.session_id);
        if (strictJobMatchesScope(rawJob, scope)) {
          directVerifiedToInsert.push({ ...rawJob, ...scope });
          seenIds.add(rawJob.session_id);
        }
        continue;
      }
      if (!rawJob.profile_key && !rawJob.base_url && isVpcScope) {
        newlyCheckedIds.add(rawJob.session_id);
        continue;
      }
      if (rawJob.profile_key && rawJob.profile_key !== scope.profile_key) {
        if (!(isVpcScope && rawJob.base_url && trimBase(rawJob.base_url) === scope.base_url)) {
          newlyCheckedIds.add(rawJob.session_id);
          continue;
        }
      }
      if (rawJob.base_url && trimBase(rawJob.base_url) !== scope.base_url) {
        newlyCheckedIds.add(rawJob.session_id);
        continue;
      }
      const legacyBiz = typeof rawJob.workspace_biz === "string" ? rawJob.workspace_biz : "";
      if (legacyBiz !== scope.workspace_biz) {
        newlyCheckedIds.add(rawJob.session_id);
        continue;
      }
      untaggedCandidates.push(rawJob);
    }
  }

  const verifiedInPlaceIds = new Set();
  const verifiedLegacyJobs = [];
  if (untaggedCandidates.length > 0 || inPlaceCandidates.length > 0) {
    try {
      const cloudSessions = await listAll("/sessions", 500);
      const ownedSessionIds = new Set(cloudSessions.map((s) => s?.id).filter(Boolean));
      for (const item of inPlaceCandidates) {
        newlyCheckedIds.add(`state:${item.session_id}`);
        if (ownedSessionIds.has(item.session_id)) {
          verifiedInPlaceIds.add(item.session_id);
        }
      }
      for (const cand of untaggedCandidates) {
        newlyCheckedIds.add(cand.session_id);
        if (ownedSessionIds.has(cand.session_id) && !seenIds.has(cand.session_id)) {
          verifiedLegacyJobs.push({ ...cand, ...scope });
          seenIds.add(cand.session_id);
        }
      }
    } catch (err) {
      if (err?.code === "video/connection-changed") throw err;
      // 网络暂不可达时不写入 checkedIds，待下次联网时自动按端认领
    }
  }

  if (
    newlyCheckedIds.size === 0 &&
    directVerifiedToInsert.length === 0 &&
    verifiedInPlaceIds.size === 0 &&
    verifiedLegacyJobs.length === 0
  ) {
    return;
  }

  // Reload the latest state right before persisting so concurrent submits, downloads, cancellations, or archives are never clobbered.
  resolveAuth();
  const freshState = loadState(scope.profile_key);
  const freshChecked = new Set([
    ...(Array.isArray(freshState.legacy_checked?.[scopeCheckKey]) ? freshState.legacy_checked[scopeCheckKey] : []),
    ...newlyCheckedIds
  ]);

  if (verifiedInPlaceIds.size > 0) {
    freshState.jobs = freshState.jobs.map((cur) => {
      if (!cur?.session_id || hasPrivateDraft(cur) || !verifiedInPlaceIds.has(cur.session_id)) return cur;
      const stillNeedsRebind =
        !hasConcreteAccountScope(cur.account_scope) ||
        (isEphemeralSdkTokenScope(cur.account_scope) && cur.account_scope !== scope.account_scope);
      return stillNeedsRebind && canRebindJobAfterCloudVerify(cur, auth, scope) ? { ...cur, ...scope } : cur;
    });
  }

  const freshById = new Map(freshState.jobs.map((j, i) => [j?.session_id, i]));
  for (const incoming of [...directVerifiedToInsert, ...verifiedLegacyJobs]) {
    const existingIdx = freshById.get(incoming.session_id);
    if (existingIdx !== undefined) {
      const cur = freshState.jobs[existingIdx];
      if (canMergePersistedJobDownloads(incoming, cur)) {
        freshState.jobs[existingIdx] = {
          ...cur,
          downloads: mergeJobDownloads(incoming.downloads, cur.downloads)
        };
      }
    } else {
      freshById.set(incoming.session_id, freshState.jobs.length);
      freshState.jobs.push(incoming);
    }
  }

  freshState.jobs.sort((a, b) => String(b.updated_at || b.created_at || "").localeCompare(String(a.updated_at || a.created_at || "")));
  freshState.legacy_checked = {
    ...(freshState.legacy_checked || {}),
    [scopeCheckKey]: [...freshChecked].slice(-300)
  };
  saveState(freshState, scope.profile_key);
}

async function hydrateRecentJobCredits(auth) {
  if (!auth || auth.demo || auth.configured === false) return;
  const scope = authScopeMeta(auth);
  const state = loadState(scope.profile_key);
  const matching = state.jobs.filter((j) => jobMatchesAuthScope(j, scope)).slice(0, 40);
  const needsSync = matching.some((j) => j.status === "running" || j.credits_used === undefined || j.credits_used === null);
  if (!needsSync) return;
  try {
    const page = await api("/sessions?limit=60", { timeout: 4500 });
    resolveAuth();
    const list = Array.isArray(page?.data) ? page.data : [];
    if (!list.length) return;
    const byId = new Map(list.map((s) => [s?.id, s]));
    let changed = false;
    const latest = loadState(scope.profile_key);
    for (const j of latest.jobs) {
      if (!jobMatchesAuthScope(j, scope)) continue;
      const remote = byId.get(j?.session_id);
      if (!remote) continue;
      const c = extractSessionCredits(remote, [], j.credits_used);
      if (c !== null && c !== j.credits_used) {
        j.credits_used = c;
        changed = true;
      }
      if (typeof remote?.stats?.active_seconds === "number" && Number.isFinite(remote.stats.active_seconds)) {
        const sec = Math.round(remote.stats.active_seconds * 10) / 10;
        if (sec !== j.active_seconds) {
          j.active_seconds = sec;
          changed = true;
        }
      }
    }
    if (changed) saveState(latest, scope.profile_key);
  } catch (err) {
    if (err?.code === "video/connection-changed") throw err;
    // 批量积分补齐为最佳努力，超时不阻塞工作台启动
  }
}

function currentWorkspaceJobs(realAuth) {
  if (!realAuth) return [];
  const scope = authScopeMeta(realAuth);
  if (!hasConcreteAccountScope(scope.account_scope)) return [];
  return loadState(scope.profile_key).jobs
    .filter((j) => strictJobMatchesScope(j, scope))
    .map((j) => enrichJob(j, scope));
}

async function callTool(name, args = {}, prepareAssets) {
  // Only credential management itself and local file staging are unbound.
  if (name === "video_auth" || name === "video_stage_asset") {
    await refreshHostAuthCache();
    return dispatchTool(name, args);
  }
  const submitting = ["video_create", "video_revise", "video_workbench_export", "video_cancel", "video_skill_upload"].includes(name);
  try {
    // Bind before the first await, including DSH attachment reads. A newly loaded
    // host may supply its first credential, but a shared profile must not change.
    const before = readActiveAuth();
    const firstLookup = !hostResolved && options.resolveHostAuth;
    const start = captureConnection(before);
    await refreshHostAuthCache();
    const auth = readActiveAuth();
    if (firstLookup && auth?.source !== "plugin" && (before?.source !== "plugin" || HOST_AUTH_CACHE?.priority === "config")) {
      const first = captureConnection(auth);
      start.auth = first.auth;
      start.scope = first.scope;
      start.openapi = first.openapi;
    }
    checkConnection(start, auth);
    return await withSubmission(start, async () => {
      if (prepareAssets) {
        const chat = await prepareAssets();
        resolveAuth();
        if (chat.length) args = { ...args, assets: [...chat, ...(args.assets || [])] };
      }
      const result = await dispatchTool(name, args);
      if (!submitting || name === "video_skill_upload") resolveAuth();
      return result;
    });
  } catch (err) {
    if (!submitting) throw err;
    return failure(submissionFailure(err, args, detectHostLocale(args.locale), name));
  }
}

async function dispatchTool(name, args) {
  const locale = detectHostLocale(args?.locale);
  const tr = (zh, en, zhHK, koKR) => T({ zh, en, "zh-HK": zhHK, "ko-KR": koKR }, locale);
  switch (name) {
    case "open_video_studio": {
      
      const [auth, catalog, skillCatalog] = await awaitBoundRequests([authStatus(false, locale), listModels(), listSkills(false, locale)]);
      const realAuth = (!auth.demo && auth.configured) ? await resolvedAuth() : null;
      if (realAuth) {
        await reconcileLegacyJobsForScope(realAuth);
        await hydrateRecentJobCredits(realAuth);
      }
      const allJobs = (auth.demo || !realAuth) ? demo.list().map((j) => enrichJob(j, DEMO_SCOPE)) : currentWorkspaceJobs(realAuth);
      const requestedSid = typeof args.session_id === "string" ? args.session_id.trim() : "";
      const activeJob = (requestedSid && allJobs.find((j) => j.session_id === requestedSid)) || allJobs[0] || null;
      const activeSid = activeJob ? activeJob.session_id : (requestedSid || null);
      const maxJobs = Math.min(50, Math.max(1, Number(args.limit) || 30));
      const sliced = allJobs.slice(0, maxJobs);
      if (activeJob && !sliced.some((j) => j.session_id === activeJob.session_id)) {
        sliced.unshift(activeJob);
      }
      const jobs = sliced.map((j) => compactJobForStudio(j, { includeCompactTranscript: Boolean(activeSid && j.session_id === activeSid) }));
      return success({
        locale,
        active_session_id: activeSid,
        total_jobs: allJobs.length,
        auth,
        jobs,
        models: localizedModelsList(catalog.models, locale),
        model_source: catalog.source,
        default_model: catalog.default_model,
        video_models: localizedVideoGenModels(locale),
        default_video_model: normalizeVideoGenModel(undefined),
        default_resolution: DEFAULT_RESOLUTION,
        resolutions: ["1080P", "720P", "480P"],
        skills: skillCatalog.skills,
        max_skills: skillCatalog.max_skills,
        version: PLUGIN_VERSION,
        media_origin: "",
        stage_url_prefix: `${STAGE_PATH}?name=`,
        sample_url_prefix: `${SAMPLE_PATH}?name=`,
        default_out_dir: DEFAULT_OUT_DIR
      }, tr(
        `已打开 Qoder Video 工作台${activeSid ? `（当前任务：${activeSid}）` : ""}。`,
        `Opened Qoder Video Studio${activeSid ? ` (focused session: ${activeSid})` : ""}.`,
        `已開啟 Qoder Video 工作台${activeSid ? `（目前任務：${activeSid}）` : ""}。`,
        `Qoder Video 스튜디오를 열었습니다${activeSid ? ` (현재 세션: ${activeSid})` : ""}.`
      ));
    }
    case "video_stage_asset": {
      const nameArg = need(args, "filename");
      const b64 = need(args, "data_base64").replace(/^data:[^;]+;base64,/iu, "");
      const out = stageAssetFromBuffer(nameArg, Buffer.from(b64, "base64"));
      return success(out, tr(`已暂存素材 ${out.filename}`, `Staged asset ${out.filename}`, `已暫存素材 ${out.filename}`, `미디어 스테이징 완료: ${out.filename}`));
    }
    case "video_preupload_assets": {
      const out = await preuploadAssetsForDraft(args);
      return success(out, tr(`已预上传 ${out.preuploaded} 个素材`, `Pre-uploaded ${out.preuploaded} asset(s)`, `已預上載 ${out.preuploaded} 個素材`, `미디어 ${out.preuploaded}개 사전 업로드 완료`));
    }
    case "video_create": {
      const prompt = need(args, "prompt");
      if (prompt.length > 16000 || (prompt.length > 8000 && Array.from(prompt).length > 8000)) {
        throw new AppError("video/bad-request", tr("视频简报不能超过 8000 个字符。", "Limit the brief to 8000 characters.", "影片簡報不可超過 8000 個字元。", "요청은 8000자 이내로 입력하세요."));
      }
      const job = await createVideo({ ...args, prompt });
      return success(job, tr(
        `已在 Qoder Cloud Agents 创建动态视频任务 ${job.session_id}${job.demo ? "（演示模式）" : ""}。可用 video_status 查询进度或在工作台实时检视。`,
        `Created dynamic video job ${job.session_id}${job.demo ? " (demo mode)" : ""} on Qoder Cloud Agents. Query progress with video_status or watch live in Qoder Video Studio.`,
        `已在 Qoder Cloud Agents 建立動態影片任務 ${job.session_id}${job.demo ? "（示範模式）" : ""}。可用 video_status 查詢進度或於工作台即時檢視。`,
        `Qoder Cloud Agents에서 다이내믹 비디오 작업 ${job.session_id}${job.demo ? " (데모 모드)" : ""}을(를) 생성했습니다. video_status로 진행률을 조회하거나 스튜디오에서 실시간으로 확인하세요.`
      ));
    }
    case "video_status": {
      const job = await videoStatus(need(args, "session_id"), {
        prefer_cache: args.prefer_cache === true,
        allowAutoResume: args.allow_auto_resume === true,
        markRead: args.mark_read === true,
        locale
      });
      return success(job, jobText(job, locale));
    }
    case "video_revise": {
      const instr = typeof args.instruction === "string" && args.instruction.trim()
        ? args.instruction.trim()
        : (args.resume_only === true
          ? tr(
              "请基于当前 /data/work 中已有工程与已生成镜头继续完成视频制作并交付成片。",
              "Continue and complete the current video project using existing /data/work assets and rendered shots.",
              "請基於目前 /data/work 中已有專案與已產生鏡頭繼續完成影片製作並交付成片。",
              "현재 /data/work의 기존 프로젝트와 생성된 샷을 바탕으로 비디오 제작을 계속 완료해 주세요."
            )
          : (Array.isArray(args.assets) && args.assets.length
            ? tr("请将新上传的素材自然融入当前视频工程。", "Naturally incorporate the newly attached media assets into the current video project.", "請將新上傳的素材自然融入目前影片專案。", "새로 첨부한 미디어 파일을 현재 비디오 프로젝트에 자연스럽게 반영해 주세요.")
            : need(args, "instruction")));
      const sid = need(args, "session_id");
      if (args.retry_resume === true && args.retry_with_changes === true) {
        throw new AppError("video/bad-request", tr("只能选择一种续跑重试方式。", "Choose one resume retry mode.", "只能選擇一種續跑重試方式。", "재개 재시도 방식은 하나만 선택하세요."));
      }
      const job = await withJobChange(sid, () => reviseVideo(sid, instr, args.model, args.assets, args.skills, args.video_model, {
        resumeOnly: args.resume_only === true, retryResume: args.retry_resume === true || args.retry_with_changes === true,
        retryWithChanges: args.retry_with_changes === true, interrupt: args.interrupt === true, resolution: args.resolution
      }));
      if (args.resume_only === true) return success(job, tr("已在原工程继续生成。", "Resumed the original project.", "已在原專案繼續產生。", "기존 프로젝트에서 생성을 재개했습니다."));
      return success(job, args.interrupt
        ? tr(`已终止上一轮步骤并按新要求重调任务 ${job.session_id}。`, `Interrupted previous step and pivoted job ${job.session_id} to the new direction.`, `已終止上一輪步驟並按新要求重調任務 ${job.session_id}。`, `이전 단계를 중단하고 새 요구사항으로 작업 ${job.session_id}을(를) 전환했습니다.`)
        : tr(`已将插话补充/修改意见发送给任务 ${job.session_id}，云端正在继续处理。`, `Sent steering/revision instruction to job ${job.session_id}; cloud rendering is continuing.`, `已將插話補充/修改意見傳送至任務 ${job.session_id}，雲端正在繼續處理。`, `작업 ${job.session_id}에 실시간 지시/수정 요청을 전송했으며 클라우드 렌더링이 계속 진행됩니다.`));
    }
    case "video_skills": {
      const out = await listSkills(args.refresh === true, locale);
      return success(out, tr(
        `可用 Skills（${out.skills.length} 个）：${out.skills.map((s) => s.display_title).join("、")}`,
        `Available Skills (${out.skills.length}): ${out.skills.map((s) => s.display_title).join(", ")}`,
        `可用 Skills（${out.skills.length} 個）：${out.skills.map((s) => s.display_title).join("、")}`,
        `사용 가능한 Skills (${out.skills.length}개): ${out.skills.map((s) => s.display_title).join(", ")}`
      ));
    }
    case "video_skill_upload": {
      const skill = await uploadCustomSkill(args);
      return success({ skill }, tr(
        `已上传并就绪 Skill：${skill.display_title}（${skill.id}）`,
        `Uploaded and activated Skill: ${skill.display_title} (${skill.id})`,
        `已上傳並啟用 Skill：${skill.display_title}（${skill.id}）`,
        `Skill 업로드 및 활성화 완료: ${skill.display_title} (${skill.id})`
      ));
    }
    case "video_workbench_load": {
      const out = await loadWorkbench(need(args, "session_id"));
      return success(out, tr(
        `已加载逐帧工作台工程（${out.project.totalFrames} 帧 @ ${out.project.fps}fps）`,
        `Loaded frame workbench project (${out.project.totalFrames} frames @ ${out.project.fps}fps)`,
        `已載入逐幀工作台專案（${out.project.totalFrames} 幀 @ ${out.project.fps}fps）`,
        `프레임 워크벤치 프로젝트 불러오기 완료 (${out.project.totalFrames}프레임 @ ${out.project.fps}fps)`
      ));
    }
    case "video_workbench_save": {
      const out = await saveWorkbench(need(args, "session_id"), args.project || {});
      return success(out, tr("已保存逐帧工作台改动", "Saved frame workbench edits", "已儲存逐幀工作台修改", "프레임 워크벤치 편집 내용을 저장했습니다"));
    }
    case "video_workbench_export": {
      const out = await exportWorkbench(need(args, "session_id"), args.project || {}, args.model, args.video_model);
      return success(out, tr(
        `已提交逐帧精修清单至云端任务 ${out.job.session_id} 重渲染`,
        `Submitted frame-accurate edits to cloud job ${out.job.session_id} for re-rendering`,
        `已提交逐幀精修清單至雲端任務 ${out.job.session_id} 重新渲染`,
        `프레임 정밀 편집본을 클라우드 작업 ${out.job.session_id}에 제출하여 재렌더링을 시작했습니다`
      ));
    }
    case "video_open_native_workbench": {
      const out = await openNativeShotcraftWorkbench(need(args, "session_id"));
      return success(out, tr(`已启动原生 ShotCraft Workbench：${out.opened}`, `Launched native ShotCraft Workbench: ${out.opened}`, `已啟動原生 ShotCraft Workbench：${out.opened}`, `네이티브 ShotCraft Workbench 실행: ${out.opened}`));
    }
    case "video_open_folder": {
      const out = await openLocalFolder(args);
      return success(out, tr(`已在文件管理器中打开：${out.opened}`, `Opened in file manager: ${out.opened}`, `已在檔案管理員中開啟：${out.opened}`, `파일 관리자에서 열었습니다: ${out.opened}`));
    }
    case "video_models": {
      const catalog = await listModels({ refresh: args.refresh === true });
      const models = localizedModelsList(catalog.models, locale);
      return success(
        { ...catalog, models, video_models: localizedVideoGenModels(locale), default_video_model: normalizeVideoGenModel(undefined) },
        catalog.source === "unavailable"
          ? submissionFailure(new AppError("video/director-catalog", ""), {}, locale).message
          : !models.length ? submissionFailure(new AppError("video/no-directors", ""), {}, locale).message
          : tr(
          `可用模型：${models.map((m) => m.display_name).join("、")}`,
          `Available models: ${models.map((m) => m.display_name).join(", ")}`,
          `可用模型：${models.map((m) => m.display_name).join("、")}`,
          `사용 가능한 모델: ${models.map((m) => m.display_name).join(", ")}`
        )
      );
    }
    case "video_presign": {
      const out = await presignVideoArtifact(need(args, "session_id"), need(args, "file_id"));
      return success(out, tr("已刷新服务端流签名并返回本地代理播放地址", "Refreshed server stream signature and local proxy playback URL", "已重新整理伺服器串流簽章並返回本機代理播放位址", "서버 스트림 서명 및 로컬 프록시 재생 URL을 새로고침했습니다"));
    }
    case "video_download": {
      const out = await downloadVideo(need(args, "session_id"), args);
      if (out.status === "error" || out.status === "partial") {
        const label = out.status === "error"
          ? tr("下载失败", "Download failed", "下載失敗", "다운로드 실패")
          : tr("部分文件下载失败", "Some downloads failed", "部分檔案下載失敗", "일부 다운로드 실패");
        const detail = (out.failed || []).map((f) => `${f.filename} (${f.error})`).join(", ");
        const result = out.status === "error"
          ? failure({ code: "video/download", message: `${label} — ${detail}` })
          : success(out, `${label} — ${detail}`);
        if (result.isError) result.structuredContent.value = out;
        return result;
      }
      const text = out.demo
        ? tr("（演示模式）没有真实文件可下载。", "(Demo mode) No real files to download.", "（示範模式）沒有真實檔案可下載。", "(데모 모드) 다운로드할 실제 파일이 없습니다.")
        : out.status === "downloading"
          ? tr(
              `已启动后台流式下载至 ${out.dir}（大文件下载中，右侧舞台可直接流式预览，稍后调 video_status 可看落盘完成状态）。`,
              `Started background stream download to ${out.dir} (large file downloading; you can stream immediately on the Studio stage and check completion via video_status).`,
              `已啟動背景串流下載至 ${out.dir}（大型檔案下載中，右側舞台可直接串流預覽，稍後呼叫 video_status 可檢視完成狀態）。`,
              `${out.dir} 경로로 백그라운드 스트리밍 다운로드를 시작했습니다 (스튜디오 스테이지에서 즉시 스트리밍 재생 가능하며 video_status로 완료 여부를 확인할 수 있습니다).`
            )
          : tr(
              `已下载 ${out.saved.length} 个文件到 ${out.dir}：\n${out.saved.map((s) => `- ${s.path}`).join("\n")}`,
              `Downloaded ${out.saved.length} file(s) to ${out.dir}:\n${out.saved.map((s) => `- ${s.path}`).join("\n")}`,
              `已下載 ${out.saved.length} 個檔案至 ${out.dir}：\n${out.saved.map((s) => `- ${s.path}`).join("\n")}`,
              `${out.dir}에 파일 ${out.saved.length}개 다운로드 완료:\n${out.saved.map((s) => `- ${s.path}`).join("\n")}`
            );
      return success(out, text);
    }
    case "video_list": {
      const auth = resolveAuth() ? await authStatus(false, locale) : null;
      const realAuth = (auth && !auth.demo && auth.configured) ? await resolvedAuth() : null;
      if (realAuth) {
        await reconcileLegacyJobsForScope(realAuth);
        await hydrateRecentJobCredits(realAuth);
      }
      const maxJobs = Math.min(100, Math.max(1, Number(args.limit) || 50));
      const rawJobs = realAuth ? currentWorkspaceJobs(realAuth) : demo.list().map((j) => enrichJob(j, DEMO_SCOPE));
      const jobs = rawJobs.slice(0, maxJobs).map((j) => compactJobForStudio(j, { includeCompactTranscript: false }));
      return success({ jobs, total_jobs: rawJobs.length }, jobs.length
        ? jobs.map((j) => `- ${j.session_id} [${j.status}] ${j.title}`).join("\n")
        : tr("还没有视频任务。", "No video jobs yet.", "尚無影片任務。", "아직 비디오 작업이 없습니다."));
    }
    case "video_cancel": {
      const sid = need(args, "session_id");
      const job = await withJobChange(sid, () => cancelVideo(sid, { archive: args.archive === true }));
      if (!args.archive && job.status !== "cancelled") return success(job, jobText(job, locale));
      return success(job, args.archive
        ? tr(`已归档并移除任务 ${job.session_id}。`, `Archived and removed job ${job.session_id}.`, `已封存並移除任務 ${job.session_id}。`, `작업 ${job.session_id}을(를) 아카이브하고 제거했습니다.`)
        : tr(`已终止任务 ${job.session_id}。`, `Stopped job ${job.session_id}.`, `已終止任務 ${job.session_id}。`, `작업 ${job.session_id}을(를) 중지했습니다.`));
    }
    case "video_auth": {
      const status = args.clear ? await clearCredential() : (args.token ? await saveCredential(args) : await authStatus(args.verify === true, locale));
      return success(status, status.configured
        ? tr(`已连接（${status.source}，${status.masked}）`, `Connected (${status.source}, ${status.masked})`, `已連接（${status.source}，${status.masked}）`, `연결됨 (${status.source}, ${status.masked})`)
        : tr("未配置凭据，当前为演示模式。", "No credentials configured; running in demo mode.", "未設定憑據，目前為示範模式。", "자격 증명이 설정되지 않아 데모 모드로 실행 중입니다."));
    }
    default:
      throw new AppError("video/unknown-tool", tr(`未知工具：${name}`, `Unknown tool: ${name}`, `未知工具：${name}`, `알 수 없는 도구: ${name}`));
  }
}


  function readStudioHtml() {
    const roots = pluginRoots();
    const hit = roots.map((r) => join(r, "app.html")).find((p) => existsSync(p));
    if (!hit) throw new AppError("video/no-ui", "找不到 app.html");
    return readFileSync(hit, "utf8");
  }

  async function invokeTool(name, args = {}, prepareAssets) {
    const res = await callTool(name, args, prepareAssets);
    if (res?.structuredContent?.ok) {
      return {
        value: res.structuredContent.value,
        text: res.content?.[0]?.text || ""
      };
    }
    const err = res?.structuredContent?.error;
    const failure = new AppError(err?.code || "video/internal", err?.message || "Video operation failed", err?.recovery);
    if (err?.modelId) failure.modelId = err.modelId;
    if (err?.restartFrom) {
      failure.restartFrom = err.restartFrom;
      failure.message += " (restart_from: " + err.restartFrom + ")";
    }
    if (err?.partial) failure.partial = true;
    throw failure;
  }

  return {
    callTool,
    invokeTool,
    tools,
    readStudioHtml,
    serveMediaFetch,
    serveStageFetch,
    serveSampleFetch,
    authStatus,
    saveCredential,
    clearCredential,
    refreshHostAuthCache,
    normalizeVideoGenModel,
    normalizeResolution,
    normalizeModelId
  };
}
