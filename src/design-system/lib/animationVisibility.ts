import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import './animationVisibility.css'

const reducedMotionQuery = '(prefers-reduced-motion: reduce)'
const readReducedMotion = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia(reducedMotionQuery).matches
const readServerReducedMotion = () => false

function subscribeReducedMotion(onChange: () => void) {
  if (typeof window.matchMedia !== 'function') return () => {}
  const media = window.matchMedia(reducedMotionQuery)
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}

/** 挂载期间也响应系统设置切换，避免只在重新进入页面后才停止绘制。 */
export function usePrefersReducedMotion() {
  return useSyncExternalStore(subscribeReducedMotion, readReducedMotion, readServerReducedMotion)
}

const documentListeners = new WeakMap<Document, Set<() => void>>()

/** 同一文档共享可见性监听；最后一个展示消费者卸载时释放，不影响业务生命周期。 */
function subscribeDocumentActivity(document: Document, onChange: () => void): () => void {
  let listeners = documentListeners.get(document)
  if (!listeners) {
    listeners = new Set()
    documentListeners.set(document, listeners)
  }
  const notify = () => {
    for (const listener of documentListeners.get(document) ?? []) listener()
  }
  // 清理函数由首个消费者保存，避免后续实例卸载时移除错误的回调。
  if (listeners.size === 0) {
    document.addEventListener('visibilitychange', notify)
    documentActivityCleanup.set(document, () => {
      document.removeEventListener('visibilitychange', notify)
    })
  }
  listeners.add(onChange)
  return () => {
    listeners.delete(onChange)
    if (listeners.size > 0) return
    documentActivityCleanup.get(document)?.()
    documentActivityCleanup.delete(document)
    documentListeners.delete(document)
  }
}

const documentActivityCleanup = new WeakMap<Document, () => void>()

/** 仅观察文档与元素可见性，失焦不暂停展示；恢复时继续原有相位，不改变业务状态。 */
export function observeAnimationVisibility(element: Element, onChange: (visible: boolean) => void): () => void {
  const document = element.ownerDocument
  const Observer = document.defaultView?.IntersectionObserver
  let intersecting = !Observer
  let disposed = false
  let previous: boolean | undefined
  const publish = () => {
    if (disposed) return
    const visible = intersecting && document.visibilityState !== 'hidden'
    if (visible === previous) return
    previous = visible
    onChange(visible)
  }
  const observer = Observer ? new Observer(([entry]) => {
    intersecting = entry?.isIntersecting ?? false
    publish()
  }) : undefined
  const unsubscribe = subscribeDocumentActivity(document, publish)
  observer?.observe(element)
  publish()
  return () => {
    if (disposed) return
    disposed = true
    observer?.disconnect()
    unsubscribe()
  }
}

/** CSS 动画通过暂停属性保留进度，不为每一帧触发 React 更新。 */
export function useAnimationVisibilityRef<T extends Element>() {
  const ref = useRef<T>(null)
  useEffect(() => {
    const element = ref.current
    if (!element) return
    return observeAnimationVisibility(element, (visible) => {
      element.toggleAttribute('data-animation-paused', !visible)
    })
  }, [])
  return ref
}

/** JS 动画消费可见状态，根节点同时暂停作用域内的 CSS 动画。 */
export function useAnimationVisibility<T extends Element>() {
  const ref = useRef<T>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const element = ref.current
    if (!element) return
    return observeAnimationVisibility(element, (nextVisible) => {
      element.toggleAttribute('data-animation-paused', !nextVisible)
      setVisible(nextVisible)
    })
  }, [])

  return { ref, visible } as const
}
