/**
 * [INPUT]: (Field 系列 Props) - 表单字段布局属性
 * [OUTPUT]: (JSX.Element) - 渲染可响应子控件校验状态并支持标签中性色例外的表单字段布局组件
 * [POS]: components/Field/index.tsx - 表单字段布局组件（参考 shadcn field.tsx 适配）
 *
 * [PROTOCOL]:
 * 1. 文件逻辑变更时必须同步更新此 Header
 * 2. 更新后必须上浮检查 L2（components/CLAUDE.md）、L1（qoder-design/CLAUDE.md）文档
 * 3. Token 使用检查：所有颜色是否使用 token
 * 4. 导出检查：是否正确导出所有 Field 子组件
 */
import * as React from "react"
import { clsx } from "clsx"
import { cva, type VariantProps } from "class-variance-authority"
import { Label } from "../Label"
import { Separator } from "../Separator"

/* -------------------------------------------------------------------------- */
/*  Field - 主容器                                                             */
/* -------------------------------------------------------------------------- */

const fieldVariants = cva(
  "group/field grid gap-2 has-aria-invalid:[&>[data-slot=label]]:text-error",
  {
    variants: {
      orientation: {
        vertical: "grid-cols-1",
        horizontal:
          "grid-cols-[auto_1fr] items-center [&>[data-slot=label]]:text-end",
        responsive:
          "@container (min-width: 400px):grid-cols-[auto_1fr] @container (min-width: 400px):items-center @container (min-width: 400px):[&>[data-slot=label]]:text-end",
      },
    },
    defaultVariants: {
      orientation: "vertical",
    },
  }
)

export interface FieldProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof fieldVariants> {}

function Field({ className, orientation, ...props }: FieldProps) {
  return (
    <div
      data-slot="field"
      className={clsx(fieldVariants({ orientation }), className)}
      {...props}
    />
  )
}
Field.displayName = "Field"

/* -------------------------------------------------------------------------- */
/*  FieldSet - fieldset 容器                                                   */
/* -------------------------------------------------------------------------- */

export type FieldSetProps =
  React.FieldsetHTMLAttributes<HTMLFieldSetElement>

function FieldSet({ className, ...props }: FieldSetProps) {
  return (
    <fieldset
      data-slot="fieldset"
      className={clsx(
        "group grid gap-6 squircle-2xl border border-border-tertiary p-4 [&:disabled]:opacity-50",
        className
      )}
      {...props}
    />
  )
}
FieldSet.displayName = "FieldSet"

/* -------------------------------------------------------------------------- */
/*  FieldLegend - legend 标题                                                  */
/* -------------------------------------------------------------------------- */

const fieldLegendVariants = cva("", {
  variants: {
    variant: {
      legend: "px-1 text-sm font-medium text-text",
      label: "text-sm font-medium text-text",
    },
  },
  defaultVariants: {
    variant: "legend",
  },
})

export interface FieldLegendProps
  extends React.HTMLAttributes<HTMLLegendElement>,
    VariantProps<typeof fieldLegendVariants> {}

function FieldLegend({ className, variant, ...props }: FieldLegendProps) {
  return (
    <legend
      data-slot="field-legend"
      className={clsx(fieldLegendVariants({ variant }), className)}
      {...props}
    />
  )
}
FieldLegend.displayName = "FieldLegend"

/* -------------------------------------------------------------------------- */
/*  FieldGroup - 字段组                                                        */
/* -------------------------------------------------------------------------- */

export type FieldGroupProps = React.HTMLAttributes<HTMLDivElement>

function FieldGroup({ className, ...props }: FieldGroupProps) {
  return (
    <div
      data-slot="field-group"
      className={clsx(
        "@container grid gap-6",
        className
      )}
      {...props}
    />
  )
}
FieldGroup.displayName = "FieldGroup"

/* -------------------------------------------------------------------------- */
/*  FieldContent - 内容区                                                      */
/* -------------------------------------------------------------------------- */

export type FieldContentProps =
  React.HTMLAttributes<HTMLDivElement>

function FieldContent({ className, ...props }: FieldContentProps) {
  return (
    <div
      data-slot="field-content"
      className={clsx("grid gap-2", className)}
      {...props}
    />
  )
}
FieldContent.displayName = "FieldContent"

/* -------------------------------------------------------------------------- */
/*  FieldLabel - 标签                                                          */
/* -------------------------------------------------------------------------- */

export interface FieldLabelProps
  extends React.ComponentPropsWithoutRef<typeof Label> {
  /** 标签错误色控制；未指定时跟随字段内控件，设为 false 时保持中性色。 */
  invalid?: boolean
}

function FieldLabel({ className, invalid, ...props }: FieldLabelProps) {
  return (
    <Label
      data-slot="label"
      data-invalid={invalid}
      className={clsx(
        "data-[invalid=true]:text-error data-[invalid=false]:!text-text",
        className
      )}
      {...props}
    />
  )
}
FieldLabel.displayName = "FieldLabel"

/* -------------------------------------------------------------------------- */
/*  FieldTitle - 纯展示标题                                                    */
/* -------------------------------------------------------------------------- */

export type FieldTitleProps = React.HTMLAttributes<HTMLDivElement>

function FieldTitle({ className, ...props }: FieldTitleProps) {
  return (
    <div
      data-slot="field-title"
      className={clsx("text-xs font-medium leading-[18px] text-text", className)}
      {...props}
    />
  )
}
FieldTitle.displayName = "FieldTitle"

/* -------------------------------------------------------------------------- */
/*  FieldDescription - 描述文本                                                */
/* -------------------------------------------------------------------------- */

export type FieldDescriptionProps =
  React.HTMLAttributes<HTMLParagraphElement>

function FieldDescription({ className, ...props }: FieldDescriptionProps) {
  return (
    <p
      data-slot="field-description"
      className={clsx("text-xs text-text-tertiary", className)}
      {...props}
    />
  )
}
FieldDescription.displayName = "FieldDescription"

/* -------------------------------------------------------------------------- */
/*  FieldSeparator - 带可选文本的分隔符                                         */
/* -------------------------------------------------------------------------- */

export type FieldSeparatorProps =
  React.HTMLAttributes<HTMLDivElement>

function FieldSeparator({ className, children, ...props }: FieldSeparatorProps) {
  if (!children) {
    return <Separator className={className} />
  }

  return (
    <div
      data-slot="field-separator"
      className={clsx(
        "flex items-center gap-3 text-xs text-text-quaternary",
        className
      )}
      {...props}
    >
      <Separator className="flex-1" />
      {children}
      <Separator className="flex-1" />
    </div>
  )
}
FieldSeparator.displayName = "FieldSeparator"

/* -------------------------------------------------------------------------- */
/*  FieldError - 错误提示                                                      */
/* -------------------------------------------------------------------------- */

export interface FieldErrorProps extends React.HTMLAttributes<HTMLDivElement> {
  /**
   * 错误信息列表（自动去重展示）
   */
  errors?: (string | undefined)[]
}

function FieldError({
  className,
  children,
  errors,
  ...props
}: FieldErrorProps) {
  // 过滤有效错误并去重
  const uniqueErrors = errors
    ? [...new Set(errors.filter((e): e is string => typeof e === "string" && e.length > 0))]
    : []

  if (!children && uniqueErrors.length === 0) {
    return null
  }

  return (
    <div
      data-slot="field-error"
      role="alert"
      className={clsx("text-xs text-error", className)}
      {...props}
    >
      {children}
      {uniqueErrors.map((error) => (
        <p key={error}>{error}</p>
      ))}
    </div>
  )
}
FieldError.displayName = "FieldError"

/* -------------------------------------------------------------------------- */
/*  导出                                                                       */
/* -------------------------------------------------------------------------- */

export {
  Field,
  FieldSet,
  FieldLegend,
  FieldGroup,
  FieldContent,
  FieldLabel,
  FieldTitle,
  FieldDescription,
  FieldSeparator,
  FieldError,
}
