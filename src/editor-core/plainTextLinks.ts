export interface PlainTextLink {
  readonly start: number
  readonly end: number
  readonly text: string
  readonly href: string
}

const httpLinkPattern = /\b(?:https?:\/\/|www\.)[^\s<>"'`，。！？；：、]+/giu
const trailingPunctuation = new Set([
  ".",
  ",",
  "!",
  "?",
  ";",
  ":",
  "。",
  "，",
  "！",
  "？",
  "；",
  "：",
  "、",
  "…",
  "’",
  "”",
])
const closingPairs = new Map([
  [")", "("],
  ["]", "["],
  ["}", "{"],
  ["）", "（"],
  ["】", "【"],
  ["》", "《"],
  ["」", "「"],
  ["』", "『"],
])

export function findHttpLinks(value: string): readonly PlainTextLink[] {
  const links: PlainTextLink[] = []
  for (const match of value.matchAll(httpLinkPattern)) {
    const start = match.index
    if (start === undefined) continue
    const text = trimLinkSuffix(match[0])
    if (!text) continue
    const href = normalizeHttpLink(text)
    if (!href) continue
    links.push({ start, end: start + text.length, text, href })
  }
  return links
}

function trimLinkSuffix(value: string): string {
  let end = value.length
  while (end > 0) {
    const last = value[end - 1]
    if (trailingPunctuation.has(last)) {
      end -= 1
      continue
    }
    const opening = closingPairs.get(last)
    if (opening && countCharacter(value, last, end) > countCharacter(value, opening, end)) {
      end -= 1
      continue
    }
    break
  }
  return value.slice(0, end)
}

function normalizeHttpLink(value: string): string | undefined {
  try {
    const url = new URL(value.startsWith("www.") ? `https://${value}` : value)
    if ((url.protocol !== "http:" && url.protocol !== "https:") || !url.hostname) return undefined
    return url.href
  } catch {
    return undefined
  }
}

function countCharacter(value: string, character: string, end: number): number {
  let count = 0
  for (let index = 0; index < end; index += 1) {
    if (value[index] === character) count += 1
  }
  return count
}
