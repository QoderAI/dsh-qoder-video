import { VIDEO_MODEL_LABELS } from "./fixtures"
import { promptDurations } from "./promptDuration"
import type { Settings } from "./types"

export type SpecConflictField = "length" | "quality" | "aspect" | "fps" | "model"

export interface SpecConflict {
  field: SpecConflictField
  current: string
  detected: string[]
}

const FILE_REF_RE = /(?<![\w.@-])[\w.@-]+\.(?:mp4|mov|webm|mkv|mp3|wav|m4a|aac|png|webp|jpe?g|gif|svg|bmp)\b/gi

function stripFileRefs(prompt: string): string {
  return prompt.normalize("NFKC").replace(FILE_REF_RE, " ")
}

export function promptQualities(prompt: string): string[] {
  const text = stripFileRefs(prompt)
  const found: string[] = []
  const add = (val: string) => {
    if (!found.includes(val)) found.push(val)
  }

  const patterns: [RegExp, (m: RegExpExecArray) => string][] = [
    [/(?<![\d.])(480|720|1080)\s*p(?![a-z0-9])/gi, (m) => `${m[1]}P`],
    [/(?<![\d.])(?:1920\s*[×x*]\s*1080|1080\s*[×x*]\s*1920)(?![\d.])/gi, () => "1080P"],
    [/(?<![\d.])(?:1280\s*[×x*]\s*720|720\s*[×x*]\s*1280)(?![\d.])/gi, () => "720P"],
    [/(?<![\d.])(?:854\s*[×x*]\s*480|480\s*[×x*]\s*854|640\s*[×x*]\s*480|480\s*[×x*]\s*640)(?![\d.])/gi, () => "480P"],
    [/(?<![a-z])(?:full\s*hd|fhd)(?![a-z])|全高清/gi, () => "1080P"],
  ]
  for (const [re, map] of patterns) {
    for (const match of text.matchAll(re)) add(map(match))
  }
  return found
}

export function promptAspects(prompt: string): string[] {
  const text = stripFileRefs(prompt)
  const found: string[] = []
  const add = (val: string) => {
    if (!found.includes(val)) found.push(val)
  }

  const patterns: [RegExp, string][] = [
    [/(?<![\d:])16\s*[:：/]\s*9(?![\d:])/g, "16:9"],
    [/(?<![\d:])9\s*[:：/]\s*16(?![\d:])/g, "9:16"],
    [/(?<![\d:])1\s*[:：/]\s*1(?![\d:])/g, "1:1"],
    [/横屏|橫屏|横向视频|橫向影片|가로\s*(?:영상|화면|비율)|(?<![a-z])landscape(?:\s+(?:video|ratio|format|mode|aspect))?(?![a-z])/gi, "16:9"],
    [/竖屏|豎屏|纵向视频|縱向影片|세로\s*(?:영상|화면|비율)|(?<![a-z])vertical(?:\s+(?:video|ratio|format|mode|aspect))?(?![a-z])/gi, "9:16"],
    [/方屏|正方形视频|正方形影片|정사각형\s*(?:영상|화면)/gi, "1:1"],
  ]
  for (const [re, val] of patterns) {
    if (re.test(text)) add(val)
  }
  return found
}

export function promptFpsValues(prompt: string): string[] {
  const text = stripFileRefs(prompt)
  const found: string[] = []
  const add = (val: string) => {
    if (!found.includes(val)) found.push(val)
  }

  const patterns: [RegExp, number][] = [
    [/(?<![\d.])(24|30|60)\s*(?:fps(?![a-z])|帧率|幀率|帧\s*\/\s*秒|幀\s*\/\s*秒|帧每秒|幀每秒)/gi, 1],
    [/(?:帧率|幀率|frame\s*rate|프레임\s*레이트|프레임\s*속도)\s*[:：为為是]?\s*(24|30|60)(?![\d.])/gi, 1],
  ]
  for (const [re, group] of patterns) {
    for (const match of text.matchAll(re)) add(`${match[group]}fps`)
  }
  return found
}

// Match specific variants before base family names so e.g. "Seedance 2.5 Flash" does not also emit "Seedance 2.5".
const MODEL_PATTERNS: readonly [RegExp, string][] = [
  [/\bvideo_seedance_25_flash\b|\bseedance[\s_-]*2\.?5[\s_-]*flash\b/gi, "video_seedance_25_flash"],
  [/\bvideo_seedance_25\b|\bseedance[\s_-]*2\.?5\b/gi, "video_seedance_25"],
  [/\bvideo_seedance_20_fast\b|\bseedance[\s_-]*2\.?0[\s_-]*fast\b/gi, "video_seedance_20_fast"],
  [/\bvideo_seedance_20_mini\b|\bseedance[\s_-]*2\.?0[\s_-]*mini\b/gi, "video_seedance_20_mini"],
  [/\bvideo_seedance_20\b|\bseedance[\s_-]*2\.?0\b/gi, "video_seedance_20"],
  [/\bvideo_happywan_prime\b|\bhappywan[\s_-]*prime\b/gi, "video_happywan_prime"],
  [/\bvideo_happywan\b|\bhappywan\b/gi, "video_happywan"],
  [/\bvideo_wan_prime\b|\bwan\s*3(?:\.0)?[\s_-]*prime\b/gi, "video_wan_prime"],
  [/\bvideo_wan\b|\bwan\s*3(?:\.0)?\b/gi, "video_wan"],
]

export function promptVideoModels(prompt: string): string[] {
  let remaining = stripFileRefs(prompt)
  const found: string[] = []
  for (const [re, id] of MODEL_PATTERNS) {
    if (re.test(remaining)) {
      if (!found.includes(id)) found.push(id)
      remaining = remaining.replace(re, " ")
    }
  }
  return found
}

export function detectSpecConflicts(prompt: string, settings: Settings): SpecConflict[] {
  const conflicts: SpecConflict[] = []

  // Duration preserves v2 behavior: confirm whenever prompt specifies any clip duration.
  const lengths = promptDurations(prompt)
  if (lengths.length > 0) {
    conflicts.push({ field: "length", current: settings.length, detected: lengths })
  }

  const qualities = promptQualities(prompt)
  if (qualities.length > 1 || (qualities.length === 1 && qualities[0].toUpperCase() !== settings.quality.toUpperCase())) {
    conflicts.push({ field: "quality", current: settings.quality, detected: qualities })
  }

  const aspects = promptAspects(prompt)
  if (aspects.length > 1 || (aspects.length === 1 && aspects[0] !== settings.aspect)) {
    conflicts.push({ field: "aspect", current: settings.aspect, detected: aspects })
  }

  const fpsList = promptFpsValues(prompt)
  if (fpsList.length > 1 || (fpsList.length === 1 && fpsList[0].toLowerCase() !== settings.fps.toLowerCase())) {
    conflicts.push({ field: "fps", current: settings.fps, detected: fpsList })
  }

  const models = promptVideoModels(prompt)
  if (models.length > 1 || (models.length === 1 && models[0] !== settings.model)) {
    conflicts.push({ field: "model", current: settings.model, detected: models })
  }

  return conflicts
}

export function formatSpecModelLabel(id: string): string {
  return VIDEO_MODEL_LABELS[id] || id
}
