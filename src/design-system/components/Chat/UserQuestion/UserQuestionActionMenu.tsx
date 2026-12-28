import { useEffect, useState, type ReactNode } from 'react'
import { QoderArrowDownSLine } from '@ali/qoder-icon'
import { SplitButtonTrigger } from '../../SplitButton'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../../DropdownMenu'

export interface UserQuestionMenuItem {
  id: string
  label: string
  icon?: ReactNode
  disabled?: boolean
  onSelect: () => void
}

/** 拆分按钮菜单统一处理禁用关闭和窗口避让。 */
export function UserQuestionActionMenu({ label, disabled, icon, items }: {
  label: string
  disabled: boolean
  icon?: ReactNode
  items: readonly UserQuestionMenuItem[]
}) {
  const [open, setOpen] = useState(false)
  useEffect(() => { if (disabled) setOpen(false) }, [disabled])
  return <DropdownMenu open={open} onOpenChange={value => setOpen(!disabled && value)}>
    <DropdownMenuTrigger asChild disabled={disabled}>
      <SplitButtonTrigger aria-label={label} disabled={disabled}>
        {icon ?? <QoderArrowDownSLine aria-hidden data-icon="dropdown" />}
      </SplitButtonTrigger>
    </DropdownMenuTrigger>
    <DropdownMenuContent side="top" align="start" collisionPadding={12} size="sm">
      {items.map(item => <DropdownMenuItem key={item.id} disabled={disabled || item.disabled}
        onSelect={() => { if (!disabled && !item.disabled) item.onSelect() }}>
        {item.icon}{item.label}
      </DropdownMenuItem>)}
    </DropdownMenuContent>
  </DropdownMenu>
}
