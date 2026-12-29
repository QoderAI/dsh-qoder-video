/**
 * Shared constants, API paths, tool names, and slash command names for `dsh-qoder-video`.
 *
 * @module dsh-qoder-video/constants
 */

export const PLUGIN_NAME = 'qoder-video'
export const PLUGIN_PACKAGE = '@qoder-ai/dsh-qoder-video'
export const PLUGIN_VERSION = '0.2.1'
export const DEFAULT_ENTRY_ID = 'qoder-video'

export const API_BASE_PATH = '/api/qoder-video'
export const STUDIO_ROUTE_PATH = `${API_BASE_PATH}/studio`
export const RPC_ROUTE_PATH = `${API_BASE_PATH}/rpc`
export const MEDIA_ROUTE_PATH = `${API_BASE_PATH}/media`
export const STAGE_ROUTE_PATH = `${API_BASE_PATH}/stage`
export const SAMPLE_ROUTE_PATH = `${API_BASE_PATH}/samples`

export const COMMAND_NAME = 'qoder-video'

export const DEFAULT_BASE_URL = 'https://api.qoder.com/api/v1/cloud'
export const CN_BASE_URL = 'https://api.qoder.com.cn/api/v1/cloud'

/** Empty means resolve the account default at submission time. */
export const DEFAULT_DIRECTOR_MODEL = ''
export const DEFAULT_VIDEO_GEN_MODEL = 'video_happywan_prime'
export const DEFAULT_RESOLUTION = '720P'
export const BUILTIN_SHOTCRAFT_ID = 'builtin:video-shotcraft'

export const VIDEO_GEN_MODEL_IDS = [
  'video_happywan_prime',
  'video_happywan',
  'video_wan',
  'video_wan_prime',
  'video_seedance_25',
  'video_seedance_25_flash',
  'video_seedance_20',
  'video_seedance_20_fast',
  'video_seedance_20_mini',
  'auto',
] as const

export type VideoGenModelId = (typeof VIDEO_GEN_MODEL_IDS)[number]

export const RESOLUTION_TIERS = ['1080P', '720P', '480P'] as const
export type ResolutionTier = (typeof RESOLUTION_TIERS)[number]

export const ASPECT_RATIOS = ['16:9', '9:16', '1:1'] as const
export type AspectRatio = (typeof ASPECT_RATIOS)[number]

export const MOTION_MODES = [
  'auto',
  'ai_videogen',
  'clip_edit',
  'frame_sequence',
  'motion_graphics',
] as const
export type MotionMode = (typeof MOTION_MODES)[number]
