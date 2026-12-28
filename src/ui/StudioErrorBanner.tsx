import { useEffect, useState } from "react"
import { QoderCloseLine } from "@ali/qoder-icon"
import { Button, ChatInputSelector, IconButton } from "@qoder-space/design-system"
import { isDshHost, isEmbeddedIframe, rpc } from "./mcpBridge"
import { accountUsageUrl, type StudioError } from "./studioController"
import { useVideoText } from "./text"
import type { AuthStatus, ModelOption, StudioJob, VideoModelOption } from "./types"

const messageKeys = {
  director: "directorUnavailable",
  video: "videoUnavailable",
  credit: "creditUnavailable",
  billing: "billingIssue",
  "confirm-credit": "confirmCreditIssue",
  account: "accountIssue",
} as const

function messageFor(issue: Exclude<StudioError, string> | null, hasDirectors: boolean) {
  if (!issue) return null
  if (issue.recovery === "restart" || issue.recovery === "retry-resume" || issue.recovery === "retry-resume-changed") {
    return null
  }
  if (issue.recovery !== "director") return messageKeys[issue.recovery]
  switch (issue.code) {
    case "video/director-disabled": return "directorDisabled"
    case "video/director-catalog": return hasDirectors ? "directorsRefreshed" : "directorCatalogUnavailable"
    case "video/no-directors": return hasDirectors ? "directorsRefreshed" : "noDirectors"
    default: return issue.label ? messageKeys.director : "chooseDirector"
  }
}

export function StudioErrorBanner({
  error,
  auth,
  activeJob,
  videoModels,
  refreshDirectors,
  onSwitch,
  onAccount,
  onSendSeparateSession,
  onCopyToNewDraft,
  onDismiss,
}: {
  error: StudioError
  auth: AuthStatus | null
  activeJob?: StudioJob | null
  videoModels: VideoModelOption[]
  refreshDirectors: (refresh: boolean) => Promise<ModelOption[] | null>
  onSwitch: (key: "director" | "model", id: string) => void
  onAccount: () => void
  onSendSeparateSession?: (restartFrom: string) => void
  onCopyToNewDraft?: (job: StudioJob, restartFrom: string) => void
  onDismiss: () => void
}) {
  const t = useVideoText()
  const [directors, setDirectors] = useState<ModelOption[] | null>()
  const [refresh, setRefresh] = useState(0)
  const [showUrl, setShowUrl] = useState(false)
  const issue = typeof error === "string" ? null : error
  const recovery = issue?.recovery
  const messageKey = messageFor(issue, Boolean(directors?.length))
  const usageUrl = recovery === "credit" || recovery === "billing" ? accountUsageUrl(auth) : null

  useEffect(() => {
    if (recovery !== "director") return
    let cancelled = false
    setDirectors(undefined)
    if (issue?.code === "video/director-catalog" && refresh === 0) {
      setDirectors(null)
      return
    }
    // Local validation already refreshed the picker. Gateway rejections and manual retries need a new read.
    const hasFreshCatalog = issue?.code === "video/director-disabled" || issue?.code === "video/director-unavailable"
    void refreshDirectors(!hasFreshCatalog || refresh > 0).then((models) => {
      if (!cancelled) setDirectors(models)
    })
    return () => { cancelled = true }
  }, [issue, recovery, refreshDirectors, refresh])

  async function viewBalance(url: string) {
    if (!isEmbeddedIframe() || isDshHost()) {
      window.open(url, "_blank", "noopener,noreferrer")
      return
    }
    try {
      const result = await rpc<{ isError?: boolean }>("ui/open-link", { url }, 5000)
      if (result?.isError) setShowUrl(true)
    } catch {
      setShowUrl(true)
    }
  }

  function modelAction(key: "director" | "model") {
    const models: ModelOption[] | null | undefined = key === "director" ? directors : videoModels
    if (models === undefined) return <span role="status">{t("refreshingModels")}</span>
    const options = models?.filter((m) => m.id !== issue?.modelId)
    if (!options?.length) {
      return (
        <>
          <span>{t(models ? "noOtherModels" : "refreshModelsFailed")}</span>
          {key === "director" && <Button size="sm" onClick={() => setRefresh((n) => n + 1)}>{t("refresh")}</Button>}
        </>
      )
    }
    const label = t(key === "director" ? "switchDirector" : "switchVideo")
    return (
      <ChatInputSelector
        ariaLabel={label}
        fallbackLabel={label}
        options={options.map((m) => ({
          value: m.id,
          label: m.display_name || m.id,
          description: m.description,
          suffix: m.price_label,
        }))}
        onSelect={(id) => onSwitch(key, id)}
      />
    )
  }

  const primaryText = issue
    ? messageKey
      ? t(messageKey).replace("{model}", () => issue.label || "")
      : issue.message || String(error)
    : String(error)

  return (
    <div className="vs-err-banner" role="alert" data-testid="studio-error-banner">
      {issue ? (
        <div className="min-w-0">
          <strong data-testid="studio-error-text">{primaryText}</strong>
          {issue.partial && <div>{t("partialSubmission")}</div>}
          <div className="vs-recovery-actions" data-testid="studio-error-actions">
            {recovery === "director" && modelAction("director")}
            {recovery === "video" && modelAction("model")}
            {(recovery === "retry-resume" || recovery === "retry-resume-changed") && issue.confirmResume && (
              <Button size="sm" onClick={issue.confirmResume}>
                {t(recovery === "retry-resume-changed" ? "resumeWithNewSettings" : "confirmResumeRetry")}
              </Button>
            )}
            {recovery === "restart" && issue.restartFrom && (
              activeJob && onCopyToNewDraft ? (
                <Button size="sm" onClick={() => onCopyToNewDraft(activeJob, issue.restartFrom!)}>
                  {t("copyToNewDraft")}
                </Button>
              ) : onSendSeparateSession ? (
                <Button size="sm" onClick={() => onSendSeparateSession(issue.restartFrom!)}>
                  {t("sendSeparateSession")}
                </Button>
              ) : null
            )}
            {issue.openExistingDraft && (
              <Button size="sm" onClick={issue.openExistingDraft}>
                {t("openExistingDraft")}
              </Button>
            )}
            {usageUrl && <Button size="sm" onClick={() => void viewBalance(usageUrl)}>{t("checkBalance")}</Button>}
            <Button size="sm" variant="ghost" onClick={onAccount}>{t("checkAccount")}</Button>
          </div>
          {showUrl && usageUrl && <div className="select-text">{t("openUsageManually")} {usageUrl}</div>}
        </div>
      ) : (
        <div className="min-w-0">
          <span data-testid="studio-error-text">{String(error)}</span>
        </div>
      )}
      <IconButton size="sm" variant="ghost" aria-label={t("dismiss")} icon={<QoderCloseLine />} onClick={onDismiss} />
    </div>
  )
}
