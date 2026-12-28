import { useId, type HTMLAttributes, type ReactNode } from 'react'
import { clsx } from 'clsx'
import { Checkbox } from '../../Checkbox'
import { Scrollbar } from '../../Scrollbar'
import { SplitButton, SplitButtonAction, SplitButtonSeparator } from '../../SplitButton'
import { Tag } from '../../Tag'
import { Tooltip } from '../../Tooltip'
import { UserQuestionActionMenu } from './UserQuestionActionMenu'
import { UserQuestionOverflowText } from './UserQuestionOverflowText'
import { useUserQuestionInteraction } from './useUserQuestionInteraction'
import './configuration.css'

export interface UserQuestionConfigurationOption<Id extends string = string> {
  id: Id
  label: string
  description?: string
  labelTooltip?: string
  details?: { label: string; content: string }
  status?: string
  warning?: { label: string; description: string }
}

export interface UserQuestionConfigurationAction {
  label: string
  disabled?: boolean
  onSelect: () => void | Promise<void>
}

export interface UserQuestionConfigurationProps<Id extends string = string> extends Omit<HTMLAttributes<HTMLElement>, 'title' | 'children'> {
  title: string
  description?: string
  /** 少量有界选项；使用稳定身份，不以本地化文案保存选择。 */
  options: readonly UserQuestionConfigurationOption<Id>[]
  selectedIds: readonly Id[]
  listMaxHeight?: string
  onOptionChange: (id: Id, selected: boolean) => void
  /** 仅开放行尾配置区；配置控件必须消费 disabled，并提供自己的无障碍名称。 */
  renderOptionControl?: (context: { option: UserQuestionConfigurationOption<Id>; selected: boolean; disabled: boolean }) => ReactNode
  selectAll: {
    label: string
    /** 仅统计当前可见选项；有选择时显示本地化进度文案。 */
    formatSelectedLabel: (selected: number, total: number) => string
    onCheckedChange: (selected: boolean) => void
  }
  /** 宿主决定操作、校验和错误提示；异步回调期间共用提交锁，不合并或清空答案。 */
  primaryAction: UserQuestionConfigurationAction & { kind: 'submit' | 'skip' }
  moreActions?: {
    label: string
    items: readonly (UserQuestionConfigurationAction & { id: string; icon?: ReactNode })[]
  }
  validationMessage?: string
  /** 宿主提交期间锁定全部交互；失败后保留宿主提供的草稿。 */
  disabled?: boolean
}

/** 配置型提问沿用 Playground 的灰底白容器；选中与配置由宿主持有。 */
export function UserQuestionConfiguration<Id extends string = string>({
  title, description, options, selectedIds, onOptionChange, renderOptionControl, selectAll, listMaxHeight,
  primaryAction, moreActions, validationMessage, disabled = false, className, ...props
}: UserQuestionConfigurationProps<Id>) {
  const id = useId()
  const selectedCount = options.filter(option => selectedIds.includes(option.id)).length
  const allSelected = options.length > 0 && selectedCount === options.length
  const selectionState = allSelected ? true : selectedCount > 0 ? "indeterminate" : false
  const { interactionPending, run } = useUserQuestionInteraction(disabled)
  const actionDisabled = interactionPending || primaryAction.disabled
  const submit = () => { if (!primaryAction.disabled) void run(primaryAction.onSelect) }
  return <section {...props} className={clsx('qoder-user-question-form', className)}
    aria-labelledby={`${id}-title`} aria-describedby={description ? `${id}-description` : undefined}>
    <header>
      <h3 id={`${id}-title`}><UserQuestionOverflowText className="min-w-0 w-full max-w-full">{title}</UserQuestionOverflowText></h3>
      {description && <p id={`${id}-description`}>
        <UserQuestionOverflowText className="min-w-0 w-full max-w-full">{description}</UserQuestionOverflowText>
      </p>}
    </header>
    <div className="qoder-user-question-form-body">
      <Scrollbar maxHeight={listMaxHeight}>
        <div className="qoder-user-question-form-list" role="group" aria-labelledby={`${id}-title`}
          aria-describedby={validationMessage ? `${id}-hint` : undefined}>
          {options.map(option => {
            const selected = selectedIds.includes(option.id)
            const checkboxId = `${id}-${option.id}`
            const describedBy = [option.description && `${checkboxId}-description`, option.warning && `${checkboxId}-warning`].filter(Boolean).join(' ')
            return <div key={option.id} className="qoder-user-question-form-row" data-selected={selected}>
              <div className="qoder-user-question-form-row-content">
                <div className="qoder-user-question-form-row-main">
                  <div className="qoder-user-question-form-choice">
                    <label htmlFor={checkboxId}>
                      <Checkbox id={checkboxId} checked={selected} disabled={interactionPending} aria-describedby={describedBy || undefined}
                        onCheckedChange={checked => onOptionChange(option.id, checked === true)} />
                      <UserQuestionOverflowText tooltipDescription={option.labelTooltip}
                        className={clsx("min-w-0", option.labelTooltip && "qoder-link-underline qoder-user-question-form-label-help")}>
                        {option.label}
                      </UserQuestionOverflowText>
                    </label>
                    {option.warning && <Tooltip content={option.warning.description} className={clsx("inline-flex max-w-[55%] min-w-0", option.labelTooltip && "shrink-0")}>
                      <Tag size="sm" color="warning" tabIndex={0} aria-describedby={`${checkboxId}-warning`} className="max-w-full cursor-default">
                        <span className="truncate">{option.warning.label}</span>
                      </Tag>
                    </Tooltip>}
                  </div>
                  {renderOptionControl && <div className="qoder-user-question-form-control">
                    {renderOptionControl({ option, selected, disabled: interactionPending || !selected })}
                  </div>}
                </div>
                {option.description && <div id={`${checkboxId}-description`} className="qoder-user-question-form-description">
                  <UserQuestionOverflowText className="min-w-0 max-w-full">{option.description}</UserQuestionOverflowText>
                </div>}
                {option.warning && <span id={`${checkboxId}-warning`} role="status" className="sr-only">{option.warning.description}</span>}
              </div>
              {option.status && <p className="qoder-user-question-form-status" role="status">{option.status}</p>}
              {option.details && <details className="qoder-user-question-form-details">
                <summary>{option.details.label}</summary>
                <p>{option.details.content}</p>
              </details>}
            </div>
          })}
        </div>
      </Scrollbar>
      {validationMessage && <p id={`${id}-hint`} className="qoder-user-question-form-hint" role="status">{validationMessage}</p>}
      <footer>
        <label className="qoder-user-question-form-select-all" htmlFor={`${id}-select-all`}>
          <Checkbox id={`${id}-select-all`} checked={selectionState} disabled={interactionPending || options.length === 0}
            aria-label={selectAll.label} aria-describedby={selectedCount > 0 ? `${id}-selected-count` : undefined}
            onCheckedChange={checked => selectAll.onCheckedChange(checked === true)} />
          {selectedCount > 0
            ? <span id={`${id}-selected-count`} className="qoder-user-question-form-count">{selectAll.formatSelectedLabel(selectedCount, options.length)}</span>
            : <span>{selectAll.label}</span>}
        </label>
        <SplitButton size="md" variant={primaryAction.kind === 'skip' ? 'tertiary' : 'primary'}
          className="qoder-user-question-form-submit" label={primaryAction.label} disabled={interactionPending}>
          <SplitButtonAction type="button" disabled={actionDisabled}
            aria-describedby={validationMessage ? `${id}-hint` : undefined} onClick={submit}>
            {primaryAction.label}
          </SplitButtonAction>
          {moreActions && moreActions.items.length > 0 && <>
            <SplitButtonSeparator />
            <UserQuestionActionMenu label={moreActions.label} disabled={interactionPending}
              items={moreActions.items.map(action => ({ ...action, onSelect: () => { void run(action.onSelect) } }))} />
          </>}
        </SplitButton>
      </footer>
    </div>
  </section>
}
