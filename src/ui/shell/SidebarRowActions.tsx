import type { HTMLAttributes, ReactNode } from "react"

export const sidebarSessionActionButtonClassName = "peer/session-action pointer-events-none absolute right-0 top-0 size-5 items-center justify-center !bg-transparent p-0 text-text-tertiary opacity-0 hover:!bg-transparent focus-visible:pointer-events-auto focus-visible:!bg-transparent focus-visible:opacity-100 active:!bg-transparent data-[state=open]:pointer-events-auto data-[state=open]:opacity-100 data-[state=open]:!bg-transparent group-hover/work-directory-chat:pointer-events-auto group-hover/work-directory-chat:opacity-100 [&>span]:size-full"

/** 侧栏行的纯展示操作槽；成员权限与点击行为由调用方提供。 */
export function SidebarSessionActionSlot({
  children,
  actionsEnabled = false,
  expanded = false,
}: {
  readonly children: ReactNode
  readonly actionsEnabled?: boolean
  readonly expanded?: boolean
}) {
  return (
    <div
      className={`relative ml-1 grid h-5 ${expanded ? "min-w-10" : "w-5"} shrink-0 place-items-center ${actionsEnabled ? "group-hover/work-directory-chat:[&>:not([data-sidebar-session-action])]:opacity-0" : ""}`}
      data-session-drag-exclude
      data-sidebar-session-actions={actionsEnabled || undefined}
    >
      {children}
    </div>
  )
}

/** 共用未读标记；文案与可见性由各领域提供，不读取会话状态。 */
export function SidebarUnreadIndicator({ label, className = "peer-focus-visible/session-action:opacity-0 peer-data-[state=open]/session-action:opacity-0", ...attributes }: HTMLAttributes<HTMLSpanElement> & { readonly label: string }) {
  return <span
    className={`pointer-events-none grid size-4 place-items-center transition-opacity duration-100 ${className}`}
    role="status" aria-label={label} title={label} {...attributes}
  >
    <span className="size-2 rounded-full bg-info" aria-hidden />
  </span>
}
