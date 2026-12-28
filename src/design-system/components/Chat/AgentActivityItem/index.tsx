/**
  * [INPUT]: (AgentActivityItemProps)
  * [OUTPUT]: (JSX.Element)
  * [POS]: components/Chat/AgentActivityItem
 *
 * [PROTOCOL]:
 * 1. 文件逻辑变更时必须同步更新此 Header
 * 2. 更新后必须上浮检查 L2（components/CLAUDE.md）、L1（qoder-design/CLAUDE.md）文档
  * 3. Token 使用检查：所有颜色是否使用 token
 * 4. 类型导出检查：AgentActivityItemProps、AgentActivityItemDetail 是否完整导出
 * 5. 进行态流光仅在元素与文档同时可见时播放，减少动效时保持静态文本
 */
import { useState, useMemo, useCallback, useEffect, useRef, memo } from 'react'
import type { CSSProperties, KeyboardEvent } from 'react'
import { Fragment } from 'react'
import type { ReactNode } from 'react'
import { QoderEyeLine, QoderArrowRightSLine } from '@ali/qoder-icon'
import { clsx } from 'clsx'
import { EllipsisText } from '../../EllipsisText'
import { useAnimationVisibilityRef } from '../../../lib/animationVisibility'

/** 详情项：动作或文件，可嵌套 details 形成三级及以上 */
export type AgentActivityItemDetail =
  | { type: 'action'; action: string; desc?: string; details?: AgentActivityItemDetail[] }
  | {
      type: 'file'
      filename: string
      lines?: string
      path?: string
      fileType?: string
      details?: AgentActivityItemDetail[]
    }

export interface AgentActivityItemProps {
  /** 主文本（支持字符串或自定义组件，如 ThinkingIndicator） */
  text: ReactNode
  /** 根容器 className（用于少量场景下微调间距/布局） */
  className?: string
  /** 描述文本（可选） */
  description?: string
  /** 状态：completed | in-progress（进行态带闪烁动效） */
  status?: 'completed' | 'in-progress'
  /** 自定义图标（覆盖默认 QoderEyeLine） */
  icon?: ReactNode
  /** 是否显示左侧图标 */
  showIcon?: boolean
  /** 展开详情列表（与 children 互斥，优先使用 details） */
  details?: AgentActivityItemDetail[]
  /** 自定义展开内容（当 details 为空时使用，支持任意 ReactNode） */
  children?: ReactNode
  /** 进行态动效周期（秒） */
  duration?: number
  /** 进行态动效 spread（像素） */
  spread?: number
  /** 禁用展开/收起的出现动画（用于历史等静态展示，切换会话时不再播一次） */
  disableExpandAnimation?: boolean
  /** 初始是否展开（与 disableExpandAnimation 一起用时，直接展示全部详情且无动画） */
  defaultExpanded?: boolean
  /** 受控模式：当前是否展开（传入时启用受控模式） */
  expanded?: boolean
  /** 受控模式：展开状态变化回调 */
  onExpandedChange?: (expanded: boolean) => void
}

/** 按文件扩展名返回本项目 token 颜色类名，用于文件类型图标 */
function getFileIconColorClass(fileType?: string, filename?: string): string {
  const ext = (fileType ?? filename?.split('.').pop() ?? '').toLowerCase()
  if (['ts', 'tsx', 'js', 'jsx'].includes(ext)) return 'text-info'
  if (['py'].includes(ext)) return 'text-teal'
  if (['md', 'mdx'].includes(ext)) return 'text-text-secondary'
  return 'text-text-tertiary'
}

/** 文件项占位图标（无 Seti 字体时用简单符号，颜色由调用方 class 控制） */
const FileIconPlaceholder = memo(function FileIconPlaceholder({ className }: { className?: string }) {
  return (
    <span
      className={clsx('inline-flex items-center justify-center size-[14px] text-[10px] font-mono', className)}
      aria-hidden
    >
      ⎔
    </span>
  )
})

/** 渲染行内内容 */
const InlineRow = memo(function InlineRow({
  prefix,
  primary,
  secondary,
}: {
  prefix?: ReactNode
  primary: string
  secondary?: string
}) {
  return (
    <div className="flex flex-row items-center gap-1.5 min-w-0 flex-1">
      {prefix ? <div className="flex items-center justify-center shrink-0">{prefix}</div> : null}
      <div className="flex flex-row items-center gap-1 min-w-0 overflow-hidden flex-1">
        <EllipsisText className="text-[12px] font-normal leading-[18px] text-text-tertiary" placement="top">
          {primary}
        </EllipsisText>
        {secondary ? (
          <EllipsisText className="text-[12px] font-normal leading-[18px] text-text-quaternary" placement="top">
            {secondary}
          </EllipsisText>
        ) : null}
      </div>
    </div>
  )
})

/** DetailRow 组件的 props */
interface DetailRowProps {
  detail: AgentActivityItemDetail
  depth: number
  pathKey: string
  detailIndent: string
  disableExpandAnimation: boolean
  expandedNestedKeys: Set<string>
  onToggleNested: (pathKey: string) => void
}

/** 单行详情 + 递归子项 - 提取到组件外部避免重新创建 */
const DetailRow = memo(function DetailRow({
  detail,
  depth,
  pathKey,
  detailIndent,
  disableExpandAnimation,
  expandedNestedKeys,
  onToggleNested,
}: DetailRowProps) {
  const hasNested = detail.details != null && detail.details.length > 0
  const isExpandedNested = expandedNestedKeys.has(pathKey)
  const showIconOnRow = !hasNested
  const primary = detail.type === 'action' ? detail.action : detail.filename
  const secondary =
    detail.type === 'action' ? detail.desc : [detail.lines, detail.path].filter(Boolean).join(' ')
  const prefix =
    showIconOnRow && detail.type === 'file' ? (
      <FileIconPlaceholder className={getFileIconColorClass(detail.fileType, detail.filename)} />
    ) : undefined

  const handleClick = useCallback(() => {
    if (hasNested) onToggleNested(pathKey)
  }, [hasNested, onToggleNested, pathKey])

  const rowContent = (
    <div
      className={clsx(
        'flex flex-row items-center gap-1.5 self-stretch min-h-5 min-w-0',
        hasNested && 'cursor-pointer'
      )}
      onClick={hasNested ? handleClick : undefined}
    >
      <InlineRow prefix={prefix} primary={primary} secondary={secondary} />
      {hasNested && (
        <div className="size-[14px] flex items-center justify-center shrink-0 text-text-tertiary">
          <QoderArrowRightSLine
            className={clsx(
              'size-[14px] transition-transform duration-200 ease-in-out',
              isExpandedNested ? 'rotate-90' : 'rotate-0'
            )}
          />
        </div>
      )}
    </div>
  )

  const rowWithOptionalLine = (
    <div
      className="flex flex-row items-center gap-0 self-stretch"
      style={{ marginLeft: detailIndent }}
    >
      <div className="shrink-0 w-[14px] h-5 border-l border-border-tertiary" />
      {rowContent}
    </div>
  )

  if (!hasNested) return <Fragment key={pathKey}>{rowWithOptionalLine}</Fragment>

  /* 三级信息（depth=1 时展开出的子块，即最子级详情）统一用 bg-base + 三级边框 + 8px 圆角 */
  const isThirdLevelContainer = depth === 1
  const nestedWrapperClass = isThirdLevelContainer
    ? 'rounded-lg border border-border-tertiary bg-bg-base p-2 flex flex-col gap-0'
    : 'flex flex-col'

  // 使用 CSS grid 过渡实现嵌套展开/收起
  // disableExpandAnimation 时跳过过渡，避免 streaming 期间 ResizeObserver 测量中间态高度
  return (
    <div key={pathKey} className="flex flex-col self-stretch">
      {rowWithOptionalLine}
      <div
        className={clsx(
          'grid',
          !disableExpandAnimation && 'transition-[grid-template-rows,opacity] duration-150 ease-out',
          isExpandedNested ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
        )}
      >
        <div className="overflow-hidden">
          <div className={clsx(nestedWrapperClass)}>
            {detail.details!.map((d, i) => (
              <DetailRow
                key={`${pathKey}-${i}`}
                detail={d}
                depth={depth + 1}
                pathKey={`${pathKey}-${i}`}
                detailIndent={detailIndent}
                disableExpandAnimation={disableExpandAnimation}
                expandedNestedKeys={expandedNestedKeys}
                onToggleNested={onToggleNested}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
})

export function AgentActivityItem({
  text,
  className,
  description,
  status = 'completed',
  icon,
  showIcon = true,
  details,
  children,
  duration = 2,
  spread = 2,
  disableExpandAnimation = false,
  defaultExpanded,
  expanded: expandedProp,
  onExpandedChange,
}: AgentActivityItemProps) {
  const visibilityRef = useAnimationVisibilityRef<HTMLDivElement>()
  const isControlled = expandedProp !== undefined
  const [isExpandedInternal, setIsExpandedInternal] = useState(defaultExpanded ?? false)
  const [isTextOverflowing, setIsTextOverflowing] = useState(false)
  const primaryTextRef = useRef<HTMLSpanElement | null>(null)
  const isExpanded = isControlled ? expandedProp : isExpandedInternal
  const [isHovered, setIsHovered] = useState(false)

  // defaultExpanded 只影响初始值，之后由 isExpanded 状态控制
  // disableExpandAnimation 模式下，使用 defaultExpanded 作为固定值（用于历史消息静态展示）
  const effectiveExpanded = disableExpandAnimation && defaultExpanded !== undefined
    ? defaultExpanded
    : isExpanded
  const isStringText = typeof text === 'string'

  // 当 text 是组件时（如 ThinkingIndicator 自带图标），自动隐藏左侧 icon
  const effectiveShowIcon = showIcon && isStringText

  const detailIndent = effectiveShowIcon ? '6px' : '10px'

  const dynamicSpread = useMemo(() => {
    // 仅当 text 是字符串时计算动态 spread，否则使用默认值
    if (isStringText) {
      return text.length * spread
    }
    return 10 * spread // 默认值
  }, [isStringText, text, spread])

  const getIcon = () => {
    if (icon) return icon
    return <QoderEyeLine className="size-[14px] text-text-tertiary" />
  }

  const renderPrimaryText = () => {
    // 如果 text 不是字符串（如传入 ThinkingIndicator 组件），直接渲染
    if (!isStringText) {
      return text
    }
    if (status === 'in-progress') {
      return (
        <span
          ref={primaryTextRef}
          className={clsx(
            'qoder-text-shimmer relative inline-block min-w-0 bg-clip-text text-[12px] font-normal leading-[18px] text-transparent bg-[length:250%_100%,auto] bg-no-repeat',
            effectiveExpanded ? 'whitespace-pre-wrap break-words' : 'truncate'
          )}
          style={{
            '--qoder-shimmer-duration': `${duration}s`,
            backgroundImage: `linear-gradient(90deg, transparent calc(50% - ${dynamicSpread}px), var(--color-text), transparent calc(50% + ${dynamicSpread}px)), linear-gradient(var(--color-text-tertiary), var(--color-text-tertiary))`,
          } as CSSProperties}
        >
          {text}
        </span>
      )
    }
    return (
      <span
        ref={primaryTextRef}
        className={clsx(
          'min-w-0 text-[12px] font-normal leading-[18px] text-text-tertiary',
          effectiveExpanded ? 'whitespace-pre-wrap break-words' : 'truncate'
        )}
      >
        {text}
      </span>
    )
  }

  const renderDescription = () => {
    if (!description) return null
    return (
      <span className="text-[12px] font-normal leading-[18px] text-text-quaternary truncate">
        {description}
      </span>
    )
  }

  /** 二级及以上展开状态，key 形如 "0" "1" "0-1"；禁用动画时全部视为展开，不播出现动画 */
  const [expandedNestedKeys, setExpandedNestedKeys] = useState<Set<string>>(new Set())
  const toggleNested = useCallback((pathKey: string) => {
    setExpandedNestedKeys((prev) => {
      const next = new Set(prev)
      if (next.has(pathKey)) next.delete(pathKey)
      else next.add(pathKey)
      return next
    })
  }, [])

  const hasDetails = details != null && details.length > 0
  // 支持 children 作为自定义展开内容（当没有 details 时使用）
  const hasExpandableContent = hasDetails || children != null
  const canExpandText = isStringText && isTextOverflowing
  const canToggle = hasExpandableContent || canExpandText

  useEffect(() => {
    if (!isStringText) {
      setIsTextOverflowing(false)
      return
    }

    const element = primaryTextRef.current
    if (!element) return

    const measure = () => {
      if (effectiveExpanded) return
      setIsTextOverflowing(element.scrollWidth > element.clientWidth + 1)
    }

    measure()

    const resizeObserver = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure)
    resizeObserver?.observe(element)
    return () => resizeObserver?.disconnect()
  }, [effectiveExpanded, isStringText, text])

  const handleToggle = () => {
    if (canToggle) {
      if (isControlled) {
        onExpandedChange?.(!expandedProp)
      } else {
        setIsExpandedInternal((e) => !e)
      }
    }
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!canToggle) return
    if (event.key !== 'Enter' && event.key !== ' ') return
    event.preventDefault()
    handleToggle()
  }

  return (
    <div
      ref={visibilityRef}
      data-composer-message
      className={clsx('flex flex-col gap-1 py-0.5', className)}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div
        role={canToggle ? 'button' : undefined}
        tabIndex={canToggle ? 0 : undefined}
        aria-expanded={canToggle ? effectiveExpanded : undefined}
        className={clsx('flex flex-row items-center gap-1.5 outline-none', canToggle && 'cursor-pointer')}
        onClick={canToggle ? handleToggle : undefined}
        onKeyDown={handleKeyDown}
      >
        {effectiveShowIcon && (
          <div className="size-[14px] flex items-center justify-center shrink-0">
            {getIcon()}
          </div>
        )}
        <div className="flex flex-row items-center gap-1 flex-1 min-w-0">
          {renderPrimaryText()}
          {description ? renderDescription() : null}
          {canToggle && (
            <div
              className={clsx(
                'size-[14px] flex items-center justify-center shrink-0 text-text-tertiary transition-opacity duration-200 ease-in-out',
                effectiveExpanded ? 'opacity-100' : isHovered ? 'opacity-100' : 'opacity-0'
              )}
            >
              <QoderArrowRightSLine
                className={clsx(
                  'size-[14px] transition-transform duration-200 ease-in-out',
                  effectiveExpanded ? 'rotate-90' : 'rotate-0'
                )}
              />
            </div>
          )}
        </div>
      </div>

      {/* 使用 CSS grid 过渡实现平滑展开/收起，比 framer-motion 的 height:auto 性能更好 */}
      {/* disableExpandAnimation 时跳过过渡，避免 streaming 期间 ResizeObserver 测量中间态高度导致虚拟列表抖动 */}
      {hasExpandableContent && (
        <div
          className={clsx(
            'grid',
            !disableExpandAnimation && 'transition-[grid-template-rows,opacity] duration-200 ease-out',
            effectiveExpanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
          )}
        >
          <div className="overflow-hidden">
            {/* 优先使用 details，否则使用 children */}
            {hasDetails ? (
              <div className="flex flex-col">
                {details!.map((d, i) => (
                  <DetailRow
                    key={String(i)}
                    detail={d}
                    depth={0}
                    pathKey={String(i)}
                    detailIndent={detailIndent}
                    disableExpandAnimation={disableExpandAnimation}
                    expandedNestedKeys={expandedNestedKeys}
                    onToggleNested={toggleNested}
                  />
                ))}
              </div>
            ) : (
              children
            )}
          </div>
        </div>
      )}
    </div>
  )
}

AgentActivityItem.displayName = 'AgentActivityItem'
