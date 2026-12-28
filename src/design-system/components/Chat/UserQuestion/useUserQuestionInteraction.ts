import { useCallback, useEffect, useRef, useState } from 'react'

/** 同步锁防止连续事件重复提交；异步结果只影响当前挂载和当前交互。 */
export function useUserQuestionInteraction(disabled: boolean) {
  const [pending, setPending] = useState(false)
  const locked = useRef(false)
  const generation = useRef(0)
  const reset = useCallback(() => {
    generation.current += 1
    locked.current = false
    setPending(false)
  }, [])
  useEffect(() => () => { generation.current += 1 }, [])

  const run = useCallback(async (action: () => void | Promise<void>) => {
    if (disabled || locked.current) return
    const current = generation.current
    locked.current = true
    setPending(true)
    try {
      await action()
    } catch (error) {
      if (current === generation.current) reset()
      throw error
    }
    if (current === generation.current) reset()
  }, [disabled, reset])

  return { interactionPending: disabled || pending, run }
}
