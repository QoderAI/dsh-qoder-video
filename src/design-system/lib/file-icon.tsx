import { QoderFileTextLine } from "@ali/qoder-icon"
import type { ReactNode } from "react"

export function getFileIconByFilename(_filename: string, className = "size-3"): ReactNode {
  return <QoderFileTextLine className={className} aria-hidden />
}
