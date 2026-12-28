import { useContext } from "react"
import { ThemeContext } from "./theme"
import type { ThemeValue } from "./theme"

export function useTheme(): ThemeValue {
  const value = useContext(ThemeContext)
  if (!value) throw new Error("useTheme must be used within ThemeProvider")
  return value
}
