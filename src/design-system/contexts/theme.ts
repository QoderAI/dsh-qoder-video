import { createContext } from "react"

export type ThemeMode =
  | "light"
  | "dark"
  | "auto"
  | "bee"
  | "bee-dark"
  | "parchment"
  | "parchment-dark"
  | "mint"
  | "mint-dark"
export type ResolvedThemeMode =
  | "forest-light"
  | "forest-dark"
  | "bee-light"
  | "bee-dark"
  | "light-parchment"
  | "parchment-dark"
  | "mint-light"
  | "mint-dark"

export interface ThemeValue {
  themeMode: ThemeMode
  setThemeMode: (mode: ThemeMode) => void
  /** 只覆盖当前窗口；工作模式传入 preserveColorMode 时仅改变家族，保留共享明暗。 */
  setWindowThemeMode: (mode: ThemeMode, options?: { preserveColorMode: boolean }) => void
  resolvedTheme: ResolvedThemeMode
}

export const ThemeContext = createContext<ThemeValue | null>(null)
export const THEME_STORAGE_KEY = "qoder-ui:theme-mode"
export const COLOR_MODE_STORAGE_KEY = "qoder-ui:color-mode"

export function isDarkResolvedTheme(value: string | null | undefined): boolean {
  return value === "dark" || value?.endsWith("-dark") === true
}
