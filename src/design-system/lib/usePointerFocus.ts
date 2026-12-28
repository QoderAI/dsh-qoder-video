import { useEffect, useState } from "react"

/** 为浮层触发器记录输入方式，只抑制指针操作后的可见焦点，不干预 Radix 的真实焦点返回。 */
export function usePointerFocus(enabled: boolean) {
  const [pointerFocus, setPointerFocus] = useState(false)

  useEffect(() => {
    if (!enabled) return

    const handlePointerDown = () => setPointerFocus(true)
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey || ["Shift", "Control", "Alt", "Meta"].includes(event.key)) return
      setPointerFocus(false)
    }

    // 浮层通过 Portal 渲染；在文档捕获阶段记录输入方式，覆盖面板内切换鼠标与键盘的情况。
    document.addEventListener("pointerdown", handlePointerDown, true)
    document.addEventListener("keydown", handleKeyDown, true)
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown, true)
      document.removeEventListener("keydown", handleKeyDown, true)
    }
  }, [enabled])

  return enabled && pointerFocus
}
