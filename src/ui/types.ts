export type StudioLocale = "zh" | "en" | "zh-HK" | "ko-KR"

export type Panel = "stage" | "refine" | "live" | "assets"

export type Track = "caption" | "transition" | "shot" | "audio"

export interface Segment {
  source?: number
  id: string
  kind: Track
  label: string
  from: number
  duration: number
  trim: number
  speed: number
  opacity: number
  scale: number
  x: number
  y: number
  font: number
  color: string
  volume: number
  fade: number
  subtext?: string
  accent?: string
  style?: string
  intensity?: number
  camera?: string
  extraProps?: Record<string, unknown>
}

export interface Edit {
  fps: number
  totalFrames: number
  width: number
  height: number
  name?: string
  background?: string
  clips: Segment[]
  muted: Track[]
}

export interface WorkbenchClipRaw {
  id: string
  label?: string
  from: number
  duration: number
  trimIn?: number
  speed?: number
  opacity?: number
  scale?: number
  x?: number
  y?: number
  source?: number
  props?: Record<string, unknown>
  schema?: unknown[]
}

export interface WorkbenchTrackRaw {
  id: string
  kind: Track
  name: string
  muted?: boolean
  clips: WorkbenchClipRaw[]
}

export interface WorkbenchProjectRaw {
  version?: number
  session_id?: string
  name?: string
  fps: number
  width: number
  height: number
  totalFrames: number
  background?: string
  tracks: WorkbenchTrackRaw[]
}

export interface Settings {
  director: string
  mode: "auto" | "ai_videogen" | "clip_edit" | "frame_sequence" | "motion_graphics"
  style: string
  skills: string[]
  aspect: string
  quality: string
  length: string
  fps: string
  model: string
}

export interface StagedAsset {
  id: string
  name: string
  path: string
  size: number
  kind: "image" | "video" | "audio" | "file"
  thumbUrl?: string
  previewUrl?: string
  coverSrc?: string
  mimeType?: string
  uploading?: boolean
}

export interface CopiedRestart {
  sessionId: string
  title?: string
  request: string
  language?: string
  maxCreditCost?: string
  names: string[]
}

export interface Draft {
  text: string
  assets: StagedAsset[]
  settings: Settings
  skillsTouched?: boolean
  videoModelTouched?: boolean
  copiedRestart?: CopiedRestart
}

export interface AuthStatus {
  same_connection?: boolean
  configured: boolean
  demo?: boolean
  kind?: string
  source?: string
  masked?: string
  region?: string
  env?: string
  is_vpc?: boolean
  vpc_domain?: string
  region_domain?: string
  base_url?: string
  default_base_url?: string
  profile_key?: string
  theme_mode?: string
  error?: string
}

export interface ModelOption {
  id: string
  display_name: string
  description?: string
  price_label?: string
  is_default?: boolean
  is_vl?: boolean
}

export interface VideoModelOption {
  id: string
  display_name: string
  description?: string
  is_default?: boolean
}

export interface SkillOption {
  id: string
  display_title: string
  description?: string
  source?: string
  builtin?: boolean
  available?: boolean
}

export interface ArtifactItem {
  file_id: string
  filename: string
  kind: "video" | "image" | "archive" | "file" | string
  size?: number
  media_url?: string
  local_path?: string
  download_status?: "downloading" | "done" | "error" | ""
  download_percent?: number
  download_error?: string
}

export interface TranscriptSpec {
  model?: string
  video_model?: string
  aspect_ratio?: string
  resolution?: string
  fps?: number | string
  duration_seconds?: number | string
  motion_mode?: string
  style?: string
  language?: string
  max_credit_cost?: string
  mounted_names?: string[]
  skill_names?: string[]
  skill_ids?: string[]
}

export interface TranscriptItem {
  id?: string
  kind: "user" | "thinking" | "agent" | "tool" | "artifact" | "notice" | "error" | string
  text?: string
  at?: string
  spec?: TranscriptSpec
  steered?: boolean
  interrupted?: boolean
  interjectionPending?: boolean
  // Tool step fields
  phase?: number
  groupTitle?: string
  badge?: string
  title?: string
  detail?: string
  screenTitle?: string
  screenKind?: "code" | "terminal" | "media" | string
  screenInput?: string
  output?: string
  done?: boolean
  error?: boolean
  started_at?: string
  ended_at?: string | null
  duration_sec?: number
  // Artifact fields
  file_id?: string
  filename?: string
  size?: number
  _stepIdx?: number
}

export interface ActiveActivity {
  kind: "thinking" | "videogen" | "tool" | string
  started_at?: string
  done_count?: number
  total_count?: number
  running_count?: number
  max_parallel?: number
  in_flight_count?: number
  queued_count?: number
}

export interface StudioJob {
  session_id: string
  title?: string
  prompt?: string
  prompt_compacted?: boolean
  transcript_compacted?: boolean
  status: "running" | "done" | "failed" | "cancelled" | "needs_action" | string
  unread?: boolean
  demo?: boolean
  terminated?: boolean
  cancel_pending?: boolean
  cancel_requested_at?: string
  failure_reason?: string
  last_message?: string
  credits_used?: number | string | null
  created_at?: string
  updated_at?: string
  last_submit_at?: string
  output_dir?: string
  stage?: { index?: number; total?: number; percent?: number; label?: string }
  active_activity?: ActiveActivity | null
  spec?: TranscriptSpec
  artifacts?: ArtifactItem[]
  transcript?: TranscriptItem[]
}

export interface OpenStudioPayload {
  locale?: string
  theme_mode?: string
  active_session_id?: string | null
  total_jobs?: number
  auth: AuthStatus
  jobs: StudioJob[]
  models: ModelOption[]
  default_model?: string
  video_models?: VideoModelOption[]
  default_video_model?: string
  default_resolution?: string
  resolutions?: string[]
  skills?: SkillOption[]
  max_skills?: number
  version?: string
  media_origin?: string
  stage_url_prefix?: string
  sample_url_prefix?: string
  default_out_dir?: string
}
