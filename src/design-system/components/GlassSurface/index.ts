import type { CSSProperties } from "react"

export const glassSurfaceClassName =
  "shadow-[0_8px_18px_-8px_var(--color-shadow-lg),0_18px_42px_-20px_var(--color-shadow-md),inset_0_1px_0_color-mix(in_srgb,var(--color-bg-base)_72%,transparent)]"

export const glassSurfaceStyle: CSSProperties = {
  background: "var(--loop-glass-surface-bg)",
  backdropFilter: "var(--loop-glass-surface-backdrop-filter)",
  WebkitBackdropFilter: "var(--loop-glass-surface-backdrop-filter)",
}

export const floatingLayerSurfaceStyles = {
  solid: undefined,
  glass: glassSurfaceStyle,
  "glass-subtle": {
    background: "var(--loop-glass-subtle-surface-bg)",
    backdropFilter: "var(--loop-glass-subtle-surface-backdrop-filter)",
    WebkitBackdropFilter: "var(--loop-glass-subtle-surface-backdrop-filter)",
  },
} satisfies Record<string, CSSProperties | undefined>

export type FloatingLayerSurface = keyof typeof floatingLayerSurfaceStyles

export const glassSurfaceBackdropStyle: CSSProperties = {
  backdropFilter: "var(--loop-glass-surface-backdrop-filter)",
  WebkitBackdropFilter: "var(--loop-glass-surface-backdrop-filter)",
}

export const glassControlStyle: CSSProperties = {
  backdropFilter: "var(--loop-glass-control-backdrop-filter)",
  WebkitBackdropFilter: "var(--loop-glass-control-backdrop-filter)",
}
