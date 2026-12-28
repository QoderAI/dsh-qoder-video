import { useState } from "react"
import {
  QoderCheckLine,
  QoderDownloadLine,
  QoderEyeLine,
  QoderFileImageLine,
  QoderFileZipLine,
  QoderFolderOpenLine,
  QoderMovieLine,
  QoderPlayLine,
  QoderRefreshLine,
  QoderTerminalBoxLine,
} from "@ali/qoder-icon"
import { Button, IconButton, Popover, PopoverContent, PopoverTrigger, Scrollbar, Tooltip } from "@qoder-space/design-system"
import { fmtBytes, useVideoText } from "./text"
import type { ArtifactItem, StudioJob } from "./types"

export const phases = ["phase1", "phase2", "phase3", "phase4"] as const

export interface OutputFile {
  fileId: string
  name: string
  url: string
  version: number
  kind: "video" | "image" | "archive" | "file"
  size?: number
  localPath?: string
  downloadStatus?: "downloading" | "done" | "error" | ""
  downloadPercent?: number
  downloadError?: string
  demoParts?: OutputFile[]
}

export function inferArtifactVersion(filename: string, fallbackIndex = 0): number {
  const m = /-v(\d+)(?:\.[^.]+|-)/i.exec(filename)
  if (m) return Math.max(0, Number(m[1]) - 1)
  return fallbackIndex
}

export function jobOutputs(job: StudioJob | null): OutputFile[] {
  if (!job || !Array.isArray(job.artifacts) || !job.artifacts.length) return []
  const items: OutputFile[] = job.artifacts.map((a: ArtifactItem) => {
    const kind: OutputFile["kind"] =
      a.kind === "video" || /\.(mp4|mov|webm)$/i.test(a.filename)
        ? "video"
        : a.kind === "image" || /\.(webp|png|jpe?g|gif|svg)$/i.test(a.filename)
          ? "image"
          : a.kind === "archive" || /\.(zip|tar|gz)$/i.test(a.filename)
            ? "archive"
            : "file"
    return {
      fileId: a.file_id,
      name: a.filename,
      url: a.media_url || "",
      version: inferArtifactVersion(a.filename, 0),
      kind,
      size: a.size,
      localPath: a.local_path,
      downloadStatus: a.download_status,
      downloadPercent: a.download_percent,
      downloadError: a.download_error,
    }
  })

  if (job.demo && items.length > 0 && !items.some((x) => x.kind === "archive") && items.every((x) => Boolean(x.url))) {
    const prefix = (job.title || job.session_id).slice(0, 24)
    items.push({
      fileId: `${job.session_id}-bundle`,
      name: `${prefix}-source.zip`,
      url: "",
      version: 0,
      kind: "archive",
      demoParts: items.filter((x) => Boolean(x.url)),
    })
  }

  return items
}

export async function saveDemoBundleOutput(file: OutputFile): Promise<void> {
  let url = file.url
  if (file.demoParts?.length) {
    const { zipSync } = await import("fflate")
    const entries: Record<string, Uint8Array> = {}
    await Promise.all(
      file.demoParts.map(async (part) => {
        const response = await fetch(part.url)
        if (!response.ok) throw new Error(part.name)
        entries[part.name.replace(/[/\\:]/g, "_")] = new Uint8Array(await response.arrayBuffer())
      }),
    )
    const archive = zipSync(entries, { level: 0 })
    url = URL.createObjectURL(new Blob([new Uint8Array(archive)], { type: "application/zip" }))
    window.setTimeout(() => URL.revokeObjectURL(url), 30000)
  }
  if (!url) throw new Error(file.name)
  const anchor = document.createElement("a")
  anchor.href = url
  anchor.download = file.name
  anchor.click()
}

export function Folder({
  job,
  defaultOutDir,
  files,
  onOpenLocalFolder,
}: {
  job: StudioJob
  defaultOutDir: string
  files: OutputFile[]
  onOpenLocalFolder: (fileId?: string) => void
}) {
  const t = useVideoText()
  const dirPath = job.output_dir || `${defaultOutDir}/${job.session_id}/`
  return (
    <Popover>
      <PopoverTrigger asChild>
        <IconButton aria-label={t("folder")} title={t("folder")} variant="ghost" icon={<QoderFolderOpenLine />} />
      </PopoverTrigger>
      <PopoverContent side="bottom" align="end" surface="solid" collisionPadding={12}>
        <div className="vs-folder">
          <strong>{dirPath}</strong>
          <small>{t("folderNote")}</small>
          {!job.demo && (
            <Button size="sm" variant="secondary" prefixIcon={<QoderFolderOpenLine />} onClick={() => onOpenLocalFolder("")}>
              {t("folder")}
            </Button>
          )}
          {files.slice(0, 12).map((file) => (
            <span key={file.fileId} style={{ color: "var(--color-text-secondary)" }}>
              {file.name}
            </span>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  )
}

function OutputCover({ file }: { file: OutputFile }) {
  const [broken, setBroken] = useState(false)
  const Icon =
    file.kind === "archive"
      ? QoderFileZipLine
      : file.kind === "file"
        ? QoderTerminalBoxLine
        : file.kind === "video"
          ? QoderMovieLine
          : QoderFileImageLine
  return (
    <div className="vs-output-cover">
      {file.kind === "image" && file.url && !broken ? (
        <img src={file.url} alt="" onError={() => setBroken(true)} />
      ) : (
        <Icon size={16} aria-hidden />
      )}
    </div>
  )
}

export function Library({
  job,
  files,
  index,
  preview,
  onSaveFile,
  onRevealFile,
}: {
  job: StudioJob
  index: number
  files: OutputFile[]
  preview: (file: OutputFile) => void
  onSaveFile: (file: OutputFile, forceRetry?: boolean) => void
  onRevealFile: (fileId: string) => void
}) {
  const t = useVideoText()
  const versions = Array.from(new Set(files.map((f) => f.version))).sort((a, b) => b - a)
  const ordered = versions.includes(index) ? [index, ...versions.filter((v) => v !== index)] : versions

  return (
    <Scrollbar fitContainer className="overflow-x-hidden">
      <div className="vs-panel">
        {!files.length && <p style={{ margin: 0, color: "var(--color-text-tertiary)" }}>{t("waiting")}</p>}
        {ordered.map((v) => (
          <div className="vs-group" key={v}>
            <strong>
              {t("version")} {v + 1}
            </strong>
            {files
              .filter((f) => f.version === v)
              .map((file) => {
                const isVideo = file.kind === "video"
                const canPreview = (file.kind === "video" || file.kind === "image") && Boolean(file.url)
                const viewLabel = isVideo ? t("stage") : t("viewPicture")
                const isSaved = Boolean(file.localPath)
                const isDownloading = file.downloadStatus === "downloading"
                const isErr = file.downloadStatus === "error"
                const subParts = [
                  file.size ? fmtBytes(file.size) : "",
                  isSaved
                    ? t("saved")
                    : isDownloading
                      ? `${t("downloadingBg")} ${file.downloadPercent ?? 0}%`
                      : isErr
                        ? file.downloadError || t("downloadError")
                        : "",
                ].filter(Boolean)

                return (
                  <div className="vs-output" key={file.fileId}>
                    <OutputCover file={file} />
                    <div className="vs-output-info">
                      <span className="vs-output-name" title={file.name}>
                        {file.name}
                      </span>
                      {subParts.length > 0 && (
                        <small style={isErr ? { color: "var(--color-error)" } : undefined}>{subParts.join(" · ")}</small>
                      )}
                    </div>
                    <div className="vs-output-actions">
                      {canPreview && (
                        <Tooltip content={viewLabel}>
                          <IconButton
                            variant="ghost"
                            aria-label={`${viewLabel} · ${file.name}`}
                            onClick={() => preview(file)}
                            icon={isVideo ? <QoderPlayLine /> : <QoderEyeLine />}
                          />
                        </Tooltip>
                      )}
                      {isSaved && !job.demo ? (
                        <Tooltip content={t("revealFile")}>
                          <IconButton
                            variant="ghost"
                            aria-label={`${t("revealFile")} · ${file.name}`}
                            onClick={() => onRevealFile(file.fileId)}
                            icon={<QoderFolderOpenLine />}
                          />
                        </Tooltip>
                      ) : (
                        <Tooltip
                          content={
                            isDownloading
                              ? `${t("downloadingBg")} ${file.downloadPercent ?? 0}%`
                              : isErr
                                ? t("again")
                                : t("download")
                          }
                        >
                          <IconButton
                            variant="ghost"
                            aria-label={`${t("download")} · ${file.name}`}
                            onClick={() => onSaveFile(file, isDownloading || isErr)}
                            icon={
                              isSaved ? <QoderCheckLine /> : isErr ? <QoderRefreshLine /> : <QoderDownloadLine />
                            }
                          />
                        </Tooltip>
                      )}
                    </div>
                  </div>
                )
              })}
          </div>
        ))}
      </div>
    </Scrollbar>
  )
}
