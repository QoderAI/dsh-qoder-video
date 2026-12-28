import { useEffect, useId, useRef, useState } from "react"
import { HexColorPicker } from "react-colorful"
import { Input } from "../Input"
import { FieldError } from "../Field"
import { colorPickerPresets } from "./presets"
import "./styles.css"

export interface ColorPickerLabels {
  readonly color: string
  readonly hue: string
  readonly saturation: string
  readonly brightness: string
  readonly hex: string
  readonly invalid: string
}

export interface ColorPickerProps {
  readonly value: string
  /** 输入中的不完整色值也会回传，消费方应在提交前校验。 */
  readonly onValueChange: (value: string) => void
  readonly labels: ColorPickerLabels
  readonly disabled?: boolean
  readonly id?: string
}

export function isHexColor(value: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(value)
}

export function ColorPicker({ value, onValueChange, labels, disabled = false, id }: ColorPickerProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const generatedId = useId()
  const inputId = id ?? generatedId
  const errorId = `${inputId}-error`
  const valid = isHexColor(value)
  const [lastValidColor, setLastValidColor] = useState(valid ? value : colorPickerPresets.forest)
  const [blurred, setBlurred] = useState(false)
  const previewColor = valid ? value : lastValidColor

  useEffect(() => {
    if (valid) setLastValidColor(value)
  }, [valid, value])

  useEffect(() => {
    // react-colorful 未开放内部滑块文案属性，由设计系统适配本地化，不让业务操作内部 DOM。
    const saturation = rootRef.current?.querySelector<HTMLElement>(".react-colorful__saturation [role=slider]")
    const hue = rootRef.current?.querySelector<HTMLElement>(".react-colorful__hue [role=slider]")
    if (!saturation || !hue) return
    saturation.setAttribute("aria-label", labels.color)
    hue.setAttribute("aria-label", labels.hue)
    const localizeValue = () => {
      const text = saturation.getAttribute("aria-valuetext") ?? ""
      const percentages = text.match(/\d+(?:\.\d+)?%/g)
      if (percentages?.length !== 2) return
      const localized = `${labels.saturation} ${percentages[0]}, ${labels.brightness} ${percentages[1]}`
      if (text !== localized) saturation.setAttribute("aria-valuetext", localized)
    }
    localizeValue()
    const observer = new MutationObserver(localizeValue)
    observer.observe(saturation, { attributes: true, attributeFilter: ["aria-valuetext"] })
    return () => observer.disconnect()
  }, [labels.color, labels.hue, labels.saturation, labels.brightness])

  const showError = blurred && !valid
  return (
    <div ref={rootRef} className="colorPicker flex min-w-0 flex-col gap-3" role="group" aria-label={labels.color} aria-disabled={disabled || undefined}>
      <div inert={disabled} className={disabled ? "pointer-events-none opacity-50" : undefined}>
        <HexColorPicker color={previewColor} onChange={(color) => !disabled && onValueChange(color.toUpperCase())} />
      </div>
      <div className="flex min-w-0 items-center gap-2">
        <span aria-hidden className="size-7 shrink-0 rounded-lg border border-border-tertiary" style={{ backgroundColor: previewColor }} />
        <Input
          id={inputId}
          aria-label={labels.hex}
          aria-describedby={showError ? errorId : undefined}
          value={value}
          onChange={(event) => onValueChange(event.target.value.toUpperCase())}
          onBlur={() => setBlurred(true)}
          disabled={disabled}
          error={showError}
          spellCheck={false}
          autoComplete="off"
          className="min-w-0 flex-1 font-mono"
        />
      </div>
      {showError ? <FieldError id={errorId}>{labels.invalid}</FieldError> : null}
    </div>
  )
}
