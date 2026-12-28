import * as React from "react"

/** 从末尾的文本节点向前找，只读取最后一个视觉行的原文。 */
function readLastLine(source: HTMLElement, lineHeight: number): string {
  const bounds = source.getBoundingClientRect()
  const lastLineTop = bounds.bottom - lineHeight * bounds.height / source.offsetHeight
  const walker = source.ownerDocument.createTreeWalker(source, NodeFilter.SHOW_TEXT)
  const range = source.ownerDocument.createRange()
  for (let node = walker.lastChild(); node && node !== source; ) {
    const text = node as Text
    let start = 0
    let end = text.length
    while (start < end) {
      const middle = Math.floor((start + end) / 2)
      range.setStart(text, middle)
      range.setEnd(text, middle + 1)
      const glyph = range.getBoundingClientRect()
      if (glyph.top + glyph.height / 2 < lastLineTop) start = middle + 1
      else end = middle
    }
    const previous = walker.previousNode()
    if (start > 0 || !previous || previous === source) {
      range.selectNodeContents(source)
      range.setStart(text, start)
      return range.toString().replace(/[\r\n]+$/u, "")
    }
    node = previous
  }
  return ""
}

export function TextPreviewLabel({ children }: { readonly children: React.ReactNode }) {
  const sourceRef = React.useRef<HTMLDivElement>(null)
  const [lastLine, setLastLine] = React.useState<string | null>(null)

  React.useLayoutEffect(() => {
    const source = sourceRef.current
    if (!source) return

    const measure = () => {
      const lineHeight = Number.parseFloat(getComputedStyle(source).lineHeight)
      setLastLine(source.offsetHeight > 4 * lineHeight ? readLastLine(source, lineHeight) : null)
    }
    measure()
    if (typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver(measure)
    observer.observe(source)
    return () => observer.disconnect()
  }, [children])

  return (
    <div data-hover-card-list-label="" className="w-full text-[13px] leading-5 text-text">
      <div className={lastLine === null ? "max-h-[4lh] overflow-hidden" : "max-h-[3lh] overflow-hidden"}>
        <div ref={sourceRef} className="whitespace-pre-wrap [overflow-wrap:anywhere]">{children}</div>
      </div>
      {lastLine !== null && (
        <div aria-hidden="true" dir="rtl" className="overflow-hidden text-ellipsis whitespace-pre text-left">
          <bdi dir="auto">{`…${lastLine}`}</bdi>
        </div>
      )}
    </div>
  )
}
