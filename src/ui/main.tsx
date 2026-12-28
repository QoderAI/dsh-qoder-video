import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { ThemeProvider } from "@qoder-space/design-system"
import { I18nextProvider } from "react-i18next"
import { studioI18n } from "./text"
import VideoStudio from "./VideoStudio"

const container = document.getElementById("root")
if (container) {
  createRoot(container).render(
    <StrictMode>
      <I18nextProvider i18n={studioI18n}>
        <ThemeProvider>
          <VideoStudio />
        </ThemeProvider>
      </I18nextProvider>
    </StrictMode>,
  )
}
