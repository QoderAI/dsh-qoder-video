const amount = String.raw`(?:\d+(?:\.\d+)?|[零〇一二两兩三四五六七八九十百]+|半)`
const minutes = String.raw`(?:分钟|分鐘|分(?=半|\s*\d|[一二三四五六七八九十])|분|min(?:ute)?s?(?![a-z])|m(?![a-z]))`
const seconds = String.raw`(?:秒钟|秒鐘|秒|초|(?:s|sec(?:ond)?s?)(?![a-z]))`
const time = new RegExp(
  String.raw`(?<![\d.])(${amount})\s*(?:[-‑‐]\s*)?(?:(${minutes})(?:\s*(?:and\s+)?(${amount})\s*${seconds}|(半))?|${seconds})`,
  "gi",
)

function numberValue(raw: string): number {
  if (raw === "半") return .5
  if (/^\d/.test(raw)) return Number(raw)
  const digits = raw.replace(/[两兩]/g, "二").replace(/〇/g, "零")
    .replace(/[零一二三四五六七八九]/g, digit => String("零一二三四五六七八九".indexOf(digit)))
  const [hundreds, rest] = digits.includes("百") ? digits.split("百") : ["0", digits]
  const [tens, ones] = rest.includes("十") ? rest.split("十") : ["0", rest]
  return Number(hundreds || 1) * 100 + Number(tens || 1) * 10 + Number(ones)
}

// Only offer clip lengths. File names, shot timestamps and frame rates aren't output settings.
export function promptDurations(prompt: string): string[] {
  const source = prompt.normalize("NFKC")
    .replace(/(?<![\w.@-])[\w.@-]+\.(?:mp4|mov|webm|mp3|wav|png|webp|jpe?g)\b/gi, " ")
  // A single requested range offers both endpoints. Sequential shot ranges are timecodes.
  const range = /(?<![\d.])(\d+(?:\.\d+)?)\s*(?:秒|s|초)?\s*[-–—~至到]\s*(\d+(?:\.\d+)?)\s*(秒|seconds?|s|초)/gi
  const timeline = Array.from(source.matchAll(range)).length > 1
  const text = source.replace(range, (_, start, end, unit) =>
    timeline || Number(start) === 0 ? " " : `${start}${unit} ${end}${unit}`)
  const lengths = new Set<string>()
  for (const match of text.matchAll(time)) {
    const [full, value, minute, remainder, half] = match
    const before = text.slice(Math.max(0, match.index - 12), match.index)
    const after = text.slice(match.index + full.length)
    if (value === "一" && before.endsWith("下")) continue
    if (/(?:第|每|前|后|後|开头|開頭|片头|片頭|片尾|结尾|結尾|停留|定格|转场|轉場|\bat|\bfirst|\blast)\s*$/i.test(before)) continue
    if (/^\s*(?:钟表|的?时候|的?時候|后|後|处|處|钟后|钟後|之後|之后|前|마다|후|뒤|[帧幀]率)/.test(after)) continue
    const total = minute ? numberValue(value) * 60 + (half ? 30 : remainder ? numberValue(remainder) : 0) : numberValue(value)
    const rounded = Number(total.toFixed(3))
    if (Number.isFinite(rounded) && rounded > 0) lengths.add(`${rounded}s`)
  }
  return [...lengths]
}
