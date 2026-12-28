import type { useVideoText } from "./text"
import type { Draft, Settings, SkillOption, StagedAsset, VideoModelOption } from "./types"

export const films = [
  "cat",
  "daylight",
  "sneeze",
  "jazz",
  "forma",
  "glacier",
  "ice",
  "neptune",
  "cocoa",
  "shoe",
  "roommate",
  "coast",
  "amber",
  "launch",
] as const
export type Film = (typeof films)[number]

export const filmTypes = {
  forma: "motionDesign",
  shoe: "productAd",
  glacier: "glacierType",
  cat: "petShort",
  ice: "holidayAnimation",
  neptune: "productAd",
  cocoa: "foodShort",
  sneeze: "petShort",
  amber: "amberType",
  roommate: "storyShort",
  coast: "coastType",
  jazz: "musicVideo",
  daylight: "storyShort",
  launch: "productDemo",
} as const

const seconds: Record<Film, number> = {
  glacier: 12,
  amber: 12,
  coast: 12,
  forma: 40,
  shoe: 8,
  cat: 13,
  ice: 15,
  neptune: 23,
  cocoa: 8,
  sneeze: 8,
  roommate: 12,
  jazz: 10,
  daylight: 60,
  launch: 40,
}

export const filmSeconds = (film: Film): number => seconds[film]
export function filmClock(film: Film): string {
  const total = filmSeconds(film)
  return [Math.floor(total / 60), total % 60].map((part) => String(part).padStart(2, "0")).join(":")
}
export const isPortrait = (film: Film): boolean =>
  ["cat", "ice", "neptune", "cocoa", "sneeze"].includes(film)

export const filmModes: Record<Film, Settings["mode"]> = {
  forma: "motion_graphics",
  shoe: "ai_videogen",
  glacier: "ai_videogen",
  cat: "ai_videogen",
  ice: "ai_videogen",
  neptune: "motion_graphics",
  cocoa: "ai_videogen",
  sneeze: "ai_videogen",
  amber: "ai_videogen",
  roommate: "ai_videogen",
  coast: "clip_edit",
  jazz: "ai_videogen",
  daylight: "ai_videogen",
  launch: "motion_graphics",
}

// 取自 Qoder Video 对应成片任务的真实 credits_used。
export const sampleCredits: Partial<Record<Film, number>> = {
  cat: 447.37,
  shoe: 180.34,
  sneeze: 116.79,
  jazz: 141.08,
  ice: 650.26,
  cocoa: 106.44,
  roommate: 145.37,
}

export const DEFAULT_SETTINGS: Settings = {
  director: "", // A new draft follows the account default until the user picks a model.
  mode: "auto",
  style: "",
  skills: [],
  aspect: "16:9",
  quality: "720P",
  length: "Auto",
  fps: "30fps",
  model: "video_happywan_prime",
}

export function filmSpecs(
  film: Film,
  t: ReturnType<typeof useVideoText>,
  baseSettings: Settings = DEFAULT_SETTINGS,
): Settings {
  const preferStandardHappyWan = ["shoe", "roommate", "sneeze", "ice"].includes(film)
  return {
    ...baseSettings,
    aspect: isPortrait(film) ? "9:16" : "16:9",
    quality: film === "launch" ? "1080P" : baseSettings.quality || "720P",
    length: `${filmSeconds(film)}s`,
    fps: film === "ice" || film === "launch" ? "30fps" : "24fps",
    mode: filmModes[film],
    style: t(`${film}Style`),
    model: preferStandardHappyWan ? "video_happywan" : baseSettings.model || "video_happywan_prime",
  }
}

export function sampleAssetUrl(filename: string, sampleUrlPrefix = ""): string {
  const trimmed = sampleUrlPrefix.trim()
  if (!trimmed) return ""
  if (trimmed.includes("?")) {
    return `${trimmed}${encodeURIComponent(filename)}`
  }
  const base = trimmed.replace(/\/+$/, "")
  return `${base}/${encodeURIComponent(filename)}`
}

export function filmShots(film: Film, sampleUrlPrefix = "", alternate = false): string[] {
  const order = alternate ? ([3, 1, 2] as const) : ([1, 2, 3] as const)
  return order.map((index) => sampleAssetUrl(`${film}-${index}.webp`, sampleUrlPrefix))
}

export function filmCover(film: Film, sampleUrlPrefix = "", alternate = false): string {
  if (film === "jazz") return sampleAssetUrl("jazz-3.webp", sampleUrlPrefix)
  if (film === "forma" || film === "neptune" || film === "cat" || film === "launch" || film === "daylight") {
    return sampleAssetUrl(`${film}-cover.webp`, sampleUrlPrefix)
  }
  return filmShots(film, sampleUrlPrefix, alternate)[0]
}

export function filmClip(film: Film, sampleUrlPrefix = "", alternate = false): string {
  if (film === "jazz") return sampleAssetUrl("Midnight-Jazz-10s.mp4", sampleUrlPrefix)
  const hasAlt = film === "glacier" || film === "amber" || film === "coast"
  const stem = alternate && hasAlt ? `${film}-alt` : film
  return sampleAssetUrl(`${stem}.mp4`, sampleUrlPrefix)
}

export function sampleMediaAssets(film: Film, sampleUrlPrefix = ""): StagedAsset[] {
  if (film === "cat" || film === "daylight" || film === "launch") {
    const clipUrl = filmClip(film, sampleUrlPrefix, false)
    return [
      {
        id: `sample-${film}-reference`,
        name: `${film}.mp4`,
        path: `sample:${film}.mp4:${film}.mp4`,
        size: 0,
        kind: "video",
        previewUrl: clipUrl,
        ...(film === "cat" || film === "daylight" ? { coverSrc: filmCover(film, sampleUrlPrefix) } : {}),
        mimeType: "video/mp4",
        uploading: false,
      },
    ]
  }
  if (film === "jazz") {
    const url = sampleAssetUrl("jazz-1.webp", sampleUrlPrefix)
    return [
      {
        id: "sample-jazz-opening",
        name: "jazz-alley-first-frame.png",
        path: "sample:jazz-1.webp:jazz-alley-first-frame.png",
        size: 0,
        kind: "image",
        thumbUrl: url,
        previewUrl: url,
        mimeType: "image/webp",
        uploading: false,
      },
    ]
  }
  if (film === "shoe") {
    const refUrl = sampleAssetUrl("shoe-reference.webp", sampleUrlPrefix)
    const orbitUrl = sampleAssetUrl("shoe-orbit.mp4", sampleUrlPrefix)
    return [
      {
        id: "sample-shoe-reference",
        name: "图1",
        path: "sample:shoe-reference.webp:图1",
        size: 0,
        kind: "image",
        thumbUrl: refUrl,
        previewUrl: refUrl,
        mimeType: "image/webp",
        uploading: false,
      },
      {
        id: "sample-shoe-orbit",
        name: "视频1",
        path: "sample:shoe-orbit.mp4:视频1",
        size: 0,
        kind: "video",
        previewUrl: orbitUrl,
        mimeType: "video/mp4",
        uploading: false,
      },
    ]
  }
  return []
}

export function createEmptyDraft(overrides?: Partial<Settings>): Draft {
  return {
    text: "",
    assets: [],
    settings: { ...DEFAULT_SETTINGS, ...overrides, skills: overrides?.skills ? [...overrides.skills] : [] },
    skillsTouched: false,
  }
}

export const FALLBACK_VIDEO_MODELS: VideoModelOption[] = [
  { id: "video_happywan_prime", display_name: "HappyWan-Prime", description: "高速全模态视频生成模型（默认）", is_default: true },
  { id: "video_happywan", display_name: "HappyWan", description: "标准全模态视频生成模型" },
  { id: "video_wan", display_name: "Wan 3.0", description: "通义万相 Wan 3.0 标准视频模型" },
  { id: "video_wan_prime", display_name: "Wan 3.0-Prime", description: "通义万相 Wan 3.0 高速推理通道" },
  { id: "video_seedance_25", display_name: "Seedance 2.5", description: "Seedance 2.5 旗舰视频生成模型" },
  { id: "video_seedance_25_flash", display_name: "Seedance 2.5 Flash", description: "Seedance 2.5 Flash 高速视频生成模型" },
  { id: "video_seedance_20", display_name: "Seedance 2.0", description: "Seedance 2.0 标准视频生成模型" },
  { id: "video_seedance_20_fast", display_name: "Seedance 2.0 Fast", description: "Seedance 2.0 Fast 高速视频生成模型" },
  { id: "video_seedance_20_mini", display_name: "Seedance 2.0 Mini", description: "Seedance 2.0 Mini 轻量视频生成模型" },
  { id: "auto", display_name: "Auto", description: "由服务端自动路由" },
]

export const FALLBACK_SKILLS: SkillOption[] = [
  {
    id: "builtin:video-shotcraft",
    display_title: "video-shotcraft",
    description: "Apache-2.0 净室版：镜头配方卡 + 2.5D 页面运镜曲线 + 多轨逐帧清单",
    source: "builtin",
    builtin: true,
    available: true,
  },
]

export const VIDEO_MODEL_LABELS: Record<string, string> = {
  video_happywan_prime: "HappyWan-Prime",
  video_happywan: "HappyWan",
  video_wan: "Wan 3.0",
  video_wan_prime: "Wan 3.0-Prime",
  video_seedance_25: "Seedance 2.5",
  video_seedance_25_flash: "Seedance 2.5 Flash",
  video_seedance_20: "Seedance 2.0",
  video_seedance_20_fast: "Seedance 2.0 Fast",
  video_seedance_20_mini: "Seedance 2.0 Mini",
  video_standard: "Wan 3.0",
  video_prime: "Wan 3.0-Prime",
  auto: "Auto",
}
