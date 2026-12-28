import { useEffect, useState } from "react"
import { QoderArrowDownSLine, QoderStopCircleLine, QoderStopFill } from "@ali/qoder-icon"
import { SplitButtonTrigger } from "../../SplitButton"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../../DropdownMenu"

interface UserQuestionStopActionProps {
  disabled: boolean
  isStopping: boolean
  moreActionsLabel: string
  stopLabel: string
  onStop: () => void
}

export function UserQuestionStopAction({
  disabled,
  isStopping,
  moreActionsLabel,
  stopLabel,
  onStop,
}: UserQuestionStopActionProps) {
  const [open, setOpen] = useState(false)
  const triggerLabel = isStopping ? stopLabel : moreActionsLabel

  useEffect(() => {
    if (disabled) setOpen(false)
  }, [disabled])

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild disabled={disabled}>
        <SplitButtonTrigger
          aria-label={triggerLabel}
          aria-busy={isStopping || undefined}
          disabled={disabled}
        >
          {isStopping ? (
            <QoderStopFill className="size-4" aria-hidden data-icon="stop" />
          ) : (
            <QoderArrowDownSLine aria-hidden data-icon="dropdown" />
          )}
        </SplitButtonTrigger>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" collisionPadding={12} size="sm">
        <DropdownMenuItem onSelect={onStop}>
          <QoderStopCircleLine className="text-text-secondary" aria-hidden data-icon="stop-circle" />
          {stopLabel}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
