// 2026 年圣诞花环按北京时间上线，等 UTC−12（Anywhere on Earth）过完圣诞节再下线。
const start = Date.parse("2026-12-25T00:00:00+08:00")
const end = Date.parse("2026-12-26T00:00:00-12:00")

export function isWreathDay(now = Date.now()) {
  return start <= now && now < end
}

export function watchWreathDay(update: (enabled: boolean) => void) {
  let timer: number | undefined
  function sync() {
    window.clearTimeout(timer)
    const now = Date.now()
    update(isWreathDay(now))
    if (now < end) {
      const next = now < start ? start : end
      timer = window.setTimeout(sync, Math.min(next - now, 2_147_483_647))
    }
  }
  sync()
  // 后台标签可能暂停计时，返回页面时再次核对活动时间。
  document.addEventListener("visibilitychange", sync)
  window.addEventListener("pageshow", sync)
  return () => {
    window.clearTimeout(timer)
    document.removeEventListener("visibilitychange", sync)
    window.removeEventListener("pageshow", sync)
  }
}
