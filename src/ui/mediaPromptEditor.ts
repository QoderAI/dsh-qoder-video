import type { EditorSelection } from "@qoder-space/editor-core"
import type { StagedAsset } from "./types"

export type MediaRange = { start: number; end: number }
export type Query = MediaRange & { term: string }
export type Reference = MediaRange & { asset: StagedAsset }

// 同名文件也要能独立通过 @ 引用，补充要求中的文件和首次上传沿用相同的去重命名规则。
export function uniqueAssetName(existing: readonly StagedAsset[], desiredName: string): string {
  const names = new Set(existing.map((item) => item.name))
  let name = desiredName
  for (let n = 2; names.has(name); n += 1) {
    name = `${desiredName} (${n})`
  }
  return name
}

export function appendAssets(current: StagedAsset[], incoming: StagedAsset[]): StagedAsset[] {
  const names = new Set(current.map((item) => item.name))
  return [
    ...current,
    ...incoming.map((item) => {
      let name = item.name
      for (let n = 2; names.has(name); n += 1) name = `${item.name} (${n})`
      names.add(name)
      return name === item.name ? item : { ...item, name }
    }),
  ]
}

// 沿用草稿、撤销和剪贴板的纯文本表示。只有当前输入区中已存在的素材才投影成原子标签。
export function mediaReferences(text: string, items: readonly StagedAsset[]): Reference[] {
  if (!items.length || !text.includes("@")) return []
  const candidates = [...items].sort((a, b) => b.name.length - a.name.length)
  const refs: Reference[] = []
  for (let start = text.indexOf("@"); start >= 0; start = text.indexOf("@", start + 1)) {
    const asset = candidates.find((item) => text.startsWith(item.name, start + 1))
    if (!asset) continue
    const end = start + 1 + asset.name.length
    refs.push({ asset, start, end })
    start = end - 1
  }
  return refs
}

export function mediaQuery(
  text: string,
  { anchor, focus }: EditorSelection,
  refs: readonly Reference[],
): Query | null {
  if (anchor !== focus) return null
  const prefix = text.slice(Math.max(0, focus - 65), focus)
  const match = /[@＠]([^\s@＠]{0,64})$/u.exec(prefix)
  if (!match) return null
  const start = focus - match[0].length
  if (refs.some((ref) => start >= ref.start && start < ref.end)) return null
  return { start, end: focus, term: match[1] }
}

export function selectionRange({ anchor, focus }: EditorSelection): MediaRange {
  return { start: Math.min(anchor, focus), end: Math.max(anchor, focus) }
}
