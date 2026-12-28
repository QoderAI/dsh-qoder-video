import type { ChatInputSuggestionMenuItem } from "./index.js"

function estimateTextWidthWeight(text: string): number {
  let weight = 0
  for (let index = 0; index < text.length; index += 1) {
    weight += text.charCodeAt(index) > 0x2e7f ? 1.8 : 1
  }
  return weight
}

/**
 * 在有界样本内选出固有宽度贡献最大的代表项，供虚拟列表用单行零高度占位撑开自适应宽度。
 * Why: 虚拟行采用 position:absolute 脱离文档流，若缺少流内撑杆，候选超过 20 条时面板会骤缩回 560px。
 */
export function selectVirtualWidthSampleItem(
  items: readonly ChatInputSuggestionMenuItem[],
  limit = 200,
): ChatInputSuggestionMenuItem | undefined {
  const bound = Math.min(items.length, limit)
  let best: ChatInputSuggestionMenuItem | undefined
  let bestScore = -1
  for (let index = 0; index < bound; index += 1) {
    const item = items[index]!
    const score =
      estimateTextWidthWeight(item.label) * 7.2 +
      (item.icon ? 22 : 0) +
      (item.tag ? estimateTextWidthWeight(item.tag.label) * 6.5 + 22 : 0) +
      (item.description ? estimateTextWidthWeight(item.description) * 6 + 8 : 0)
    if (score > bestScore) {
      bestScore = score
      best = item
    }
  }
  return best
}
