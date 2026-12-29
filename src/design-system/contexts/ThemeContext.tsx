import { useCallback, useEffect, useMemo, useState } from "react"
import type { ReactNode } from "react"
import { COLOR_MODE_STORAGE_KEY, THEME_STORAGE_KEY, ThemeContext } from "./theme"
import type { ResolvedThemeMode, ThemeMode, ThemeValue } from "./theme"

const THEME_MODES = new Set<ThemeMode>([
  "light",
  "dark",
  "auto",
  "bee",
  "bee-dark",
  "parchment",
  "parchment-dark",
  "mint",
  "mint-dark",
])
export type ThemeColorScheme = "adaptive" | "light"
type ColorMode = "light" | "dark" | "auto"

function safeGetStorage(key: string): string | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage.getItem(key)
  } catch {
    return null
  }
}

function safeSetStorage(key: string, value: string): void {
  try {
    if (typeof window !== "undefined") window.localStorage.setItem(key, value)
  } catch {
    /* sandboxed MCP iframe may block localStorage */
  }
}

function colorModeOf(mode: ThemeMode): ColorMode {
  return mode === "auto" ? "auto" : mode === "dark" || mode.endsWith("-dark") ? "dark" : "light"
}

function withColorMode(mode: ThemeMode, colorMode: ColorMode): ThemeMode {
  if (colorMode === "auto") return "auto"
  if (mode.startsWith("bee")) return colorMode === "dark" ? "bee-dark" : "bee"
  if (mode.startsWith("mint")) return colorMode === "dark" ? "mint-dark" : "mint"
  if (mode.startsWith("parchment")) return colorMode === "dark" ? "parchment-dark" : "parchment"
  return colorMode
}

function readColorMode(fallback: ThemeMode): ColorMode {
  return colorModeOf(fallback)
}

function getSystemTheme(): ResolvedThemeMode {
  if (typeof window === "undefined") return "forest-light"
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches
    ? "forest-dark"
    : "forest-light"
}

function resolveThemeMode(
  mode: ThemeMode,
  systemTheme: ResolvedThemeMode,
  colorScheme: ThemeColorScheme,
): ResolvedThemeMode {
  if (colorScheme === "light") {
    if (mode === "bee-dark") return "bee-light"
    if (mode === "parchment-dark") return "light-parchment"
    if (mode === "mint-dark") return "mint-light"
    if (mode === "dark" || (mode === "auto" && systemTheme === "forest-dark")) return "forest-light"
  }
  if (mode === "auto") return systemTheme
  if (mode === "bee") return "bee-light"
  if (mode === "bee-dark") return "bee-dark"
  if (mode === "parchment") return "light-parchment"
  if (mode === "parchment-dark") return "parchment-dark"
  if (mode === "mint") return "mint-light"
  if (mode === "mint-dark") return "mint-dark"
  return mode === "dark" ? "forest-dark" : "forest-light"
}

function normalizeThemeMode(value: string | null): ThemeMode {
  if (!THEME_MODES.has(value as ThemeMode)) return "auto"
  return value as ThemeMode
}

function readInitialUrlWindowTheme(): { mode: ThemeMode; preserveColorMode: boolean } | null {
  if (typeof window === "undefined") return null
  try {
    const raw = new URLSearchParams(window.location.search).get("theme")
    if (raw && THEME_MODES.has(raw as ThemeMode)) {
      return { mode: raw as ThemeMode, preserveColorMode: false }
    }
  } catch {
    // ignore URL parse issues
  }
  return null
}

export function ThemeProvider({
  children,
  colorScheme = "adaptive",
}: {
  children: ReactNode
  colorScheme?: ThemeColorScheme
}) {
  const [storedThemeMode, setStoredThemeMode] = useState<ThemeMode>(() => normalizeThemeMode(null))
  const [colorMode, setColorMode] = useState<ColorMode>(() => readColorMode("auto"))
  const [windowTheme, setWindowTheme] = useState<{ mode: ThemeMode; preserveColorMode: boolean } | null>(
    readInitialUrlWindowTheme,
  )
  const [systemTheme, setSystemTheme] = useState(getSystemTheme)
  const themeMode = windowTheme && !windowTheme.preserveColorMode
    ? windowTheme.mode
    : withColorMode(windowTheme?.mode ?? storedThemeMode, colorMode)
  const resolvedTheme = resolveThemeMode(themeMode, systemTheme, colorScheme)

  const setThemeMode = useCallback((mode: ThemeMode) => {
    const nextColorMode = colorModeOf(mode)
    safeSetStorage(COLOR_MODE_STORAGE_KEY, nextColorMode)
    safeSetStorage(THEME_STORAGE_KEY, mode)
    setColorMode(nextColorMode)
    setStoredThemeMode(mode)
    setWindowTheme((current) => current === null ? null : { ...current, mode })
  }, [])

  const setWindowThemeMode = useCallback<ThemeValue["setWindowThemeMode"]>((mode, options) => {
    setWindowTheme({ mode, preserveColorMode: options?.preserveColorMode ?? false })
  }, [])

  useEffect(() => {
    const media = window.matchMedia?.("(prefers-color-scheme: dark)")
    if (!media) return
    const update = () => setSystemTheme(media.matches ? "forest-dark" : "forest-light")
    media.addEventListener("change", update)
    return () => media.removeEventListener("change", update)
  }, [])

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", resolvedTheme)
  }, [resolvedTheme])

  const value = useMemo<ThemeValue>(
    () => ({ themeMode, setThemeMode, setWindowThemeMode, resolvedTheme }),
    [resolvedTheme, setThemeMode, setWindowThemeMode, themeMode],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}
