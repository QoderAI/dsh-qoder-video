export { Button } from "./components/Button"
export type { ButtonProps } from "./components/Button"
export { Checkbox, CheckboxCheckIndicator } from "./components/Checkbox"
export type { CheckboxProps } from "./components/Checkbox"
export {
  SplitButton,
  SplitButtonAction,
  SplitButtonSeparator,
  SplitButtonTrigger,
} from "./components/SplitButton"
export type {
  SplitButtonActionProps,
  SplitButtonProps,
  SplitButtonSeparatorProps,
  SplitButtonTriggerProps,
} from "./components/SplitButton"
export { ChatStepCard } from "./components/Chat/ChatStepCard"
export type { ChatStepCardPaginationProps, ChatStepCardProps } from "./components/Chat/ChatStepCard"
export { measureUserQuestionDraft, UserQuestion } from "./components/Chat/UserQuestion"
export type {
  UserQuestionDraft,
  UserQuestionDraftStorage,
  UserQuestionHandle,
  UserQuestionItem,
  UserQuestionLabels,
  UserQuestionOption,
  UserQuestionProps,
  UserQuestionRecommendedAnswers,
  UserQuestionSelectedAnswers,
} from "./components/Chat/UserQuestion"
export { IconButton } from "./components/IconButton"
export type { IconButtonProps } from "./components/IconButton"
export { Input } from "./components/Input"
export type { InputProps } from "./components/Input"
export { Textarea } from "./components/Textarea"
export type { TextareaProps } from "./components/Textarea"
export { PanelToggleIcon } from "./components/PanelToggleIcon"
export type { PanelToggleIconPosition, PanelToggleIconProps } from "./components/PanelToggleIcon"
export { PanelTab } from "./components/PanelTab"
export type { PanelTabProps, PanelTabTrailingTransition, PanelTabWidth } from "./components/PanelTab"
export { Popover, PopoverAnchor, PopoverClose, PopoverContent, PopoverTrigger } from "./components/Popover"
export type { PopoverContentProps } from "./components/Popover"
export {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuPortal,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "./components/DropdownMenu"
export type { DropdownMenuSeparatorProps } from "./components/DropdownMenu"
export { Scrollbar } from "./components/Scrollbar"
export type { ScrollbarProps } from "./components/Scrollbar"
export { Tag } from "./components/Tag"
export { tagVariants } from "./components/Tag/variants"
export type { TagProps } from "./components/Tag"
export { Progress } from "./components/Progress"
export type { ProgressProps } from "./components/Progress"
export { Slider } from "./components/Slider"
export type { SliderProps } from "./components/Slider"
export { Tooltip } from "./components/Tooltip"
export type { TooltipProps } from "./components/Tooltip"
export { ColorPicker, isHexColor } from "./components/ColorPicker"
export type { ColorPickerLabels, ColorPickerProps } from "./components/ColorPicker"
export { LoadingIcon, LoadingIconEntranceGate } from "./components/LoadingIcon"
export type { LoadingIconEntranceGateProps, LoadingIconProps } from "./components/LoadingIcon"
export { AgentActivityItem } from "./components/Chat/AgentActivityItem"
export type { AgentActivityItemDetail, AgentActivityItemProps } from "./components/Chat/AgentActivityItem"
export { ChatContextTag } from "./components/Chat/ChatContextTag"
export type { ChatContextTagProps } from "./components/Chat/ChatContextTag"
export { ChatInputSuggestionMenu, ChatInputSuggestionMenuSurface } from "./components/Chat/ChatInputSuggestionMenu"
export type {
  ChatInputSuggestionMenuItem,
  ChatInputSuggestionMenuLabels,
  ChatInputSuggestionMenuProps,
  ChatInputSuggestionMenuSurfaceProps,
} from "./components/Chat/ChatInputSuggestionMenu"
export { SendButton } from "./components/Chat/SendButton"
export type { SendButtonProps } from "./components/Chat/SendButton"
export { ChatInputSelector } from "./components/Chat/ChatInputSelector"
export type { ChatInputSelectorOption, ChatInputSelectorProps } from "./components/Chat/ChatInputSelector"
export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
} from "./components/Dialog"
export type { DialogContentProps, DialogOverlayProps } from "./components/Dialog"
export {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSeparator,
  FieldSet,
  FieldTitle,
} from "./components/Field"
export type {
  FieldContentProps,
  FieldDescriptionProps,
  FieldErrorProps,
  FieldGroupProps,
  FieldLabelProps,
  FieldLegendProps,
  FieldProps,
  FieldSeparatorProps,
  FieldSetProps,
  FieldTitleProps,
} from "./components/Field"
export {
  HoverCard,
  HoverCardContent,
  HoverCardList,
  HoverCardListContent,
  HoverCardListItem,
  HoverCardTrigger,
} from "./components/HoverCard"
export type {
  HoverCardContentProps,
  HoverCardListContentProps,
  HoverCardListItemProps,
  HoverCardListItemType,
  HoverCardListProps,
} from "./components/HoverCard"
export { Label } from "./components/Label"
export type { LabelProps } from "./components/Label"
export { Kbd, KbdGroup, KBD_FONT_FAMILY } from "./components/Kbd"
export type { KbdGroupProps, KbdProps } from "./components/Kbd"
export { Separator } from "./components/Separator"
export type { SeparatorProps } from "./components/Separator"
export { ThemeProvider } from "./contexts/ThemeContext"
export { useTheme } from "./contexts/useTheme"
export type { ResolvedThemeMode, ThemeMode, ThemeValue } from "./contexts/theme"
export { cn } from "./lib/cn"

export const DEFAULT_WORKBENCH_SECONDARY_MOTION = {
  durationMs: 320,
  easing: [0.25, 0.1, 0.25, 1] as const,
}
