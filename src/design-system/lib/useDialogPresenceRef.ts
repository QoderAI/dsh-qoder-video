import { useLayoutEffect, useState, type Ref } from "react"
import { useComposedRefs } from "motion/react"
import { registerDialogPresence } from "./dialogPresence"

/** 绑定实际呈现节点，沿用 Radix / Motion 的挂载和退出生命周期，不接管开关、焦点或指针。 */
export function useDialogPresenceRef<T extends HTMLElement>(
  ref?: Ref<T>,
  enabled = true,
  hidesWindowControls = false,
  scope: "window" | "bounds" = "window",
): Ref<T> {
  const [node, setNode] = useState<T | null>(null)
  useLayoutEffect(() => {
    if (node && enabled) return registerDialogPresence(node.ownerDocument, false, scope === "bounds" ? node : undefined)
  }, [enabled, node, scope])
  useLayoutEffect(() => {
    if (node && enabled && hidesWindowControls) return registerDialogPresence(node.ownerDocument, true)
  }, [enabled, hidesWindowControls, node])
  return useComposedRefs(setNode, ref)
}
