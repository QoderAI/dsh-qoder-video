/**
 * Web / Desktop client for `dsh-qoder-video` — Standalone Cloud Dynamic Video Studio
 *
 * Pure Standalone Architecture (Zero Workspace Session-List or Chat-Box Pollution):
 *   - Registers ONLY `sidebar.panellist` (`视频` / `Video`, order 16) + `main` (`'qoder-video-studio'`).
 *   - NEVER creates items in the regular `工作区` / `默认工作区` session list.
 *   - NEVER injects a toggle switch into the regular `新会话` composer (`conversation.hero.options`).
 *   - NEVER mounts a tab onto regular workspace conversations (`sidebarRightTabs`).
 *
 * Embeds the full Qoder Video Studio (`/api/qoder-video/studio?host=dsh`) inside
 * DeepSeek Harness's authenticated same-origin connection fence, syncing DSH
 * Light/Dark theme (`body[data-ds-dark-theme]` + `html[data-ds-theme-source]`),
 * display language, and macOS window-drag clearance in real time.
 */
window.__ModuleLoader__.load({
  id: '@qoder-ai/dsh-qoder-video',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const NS = 'qoderVideo'
    const PANEL_ID = 'qoder-video-studio'
    const STUDIO_PATH = '/api/qoder-video/studio'
    const PLUGIN_VERSION = '0.2.1'

    const zh = { navLabel: '视频' }
    const en = { navLabel: 'Video' }

    function parseOpaqueRgbLuminance(bg) {
      if (!bg || bg === 'transparent') return null
      const m = String(bg).match(/rgba?\(\s*(\d+(?:\.\d+)?)\s*[,\s]\s*(\d+(?:\.\d+)?)\s*[,\s]\s*(\d+(?:\.\d+)?)(?:\s*[,/]\s*(\d*(?:\.\d+)?%?))?\s*\)/i)
      if (!m) return null
      if (m[4] !== undefined && m[4] !== '') {
        const rawA = String(m[4])
        const alpha = rawA.endsWith('%') ? parseFloat(rawA) / 100 : parseFloat(rawA)
        if (Number.isFinite(alpha) && alpha <= 0.05) return null
      }
      return (0.299 * Number(m[1]) + 0.587 * Number(m[2]) + 0.114 * Number(m[3])) / 255
    }

    function detectHostTheme() {
      if (typeof document !== 'undefined' && document.documentElement) {
        const root = document.documentElement
        const body = document.body || null

        // 1. Official DeepSeek Harness ThemePresenter DOM contract:
        //    - `body[data-ds-dark-theme]` is toggled ON iff the active DSH palette is dark
        //    - `html[data-ds-theme-source]` is published ('light' | 'dark' | 'system') whenever DSH theme is active
        //    - `html { color-scheme: light | dark }` mirrors the active resolved scheme
        if (body && typeof body.hasAttribute === 'function' && body.hasAttribute('data-ds-dark-theme')) {
          return 'dark'
        }
        const dsSource = String((typeof root.getAttribute === 'function' && root.getAttribute('data-ds-theme-source')) || '').toLowerCase()
        if (dsSource) {
          if (body && typeof body.hasAttribute === 'function') {
            return 'light'
          }
          if (dsSource === 'dark') return 'dark'
          if (dsSource === 'light') return 'light'
        }
        const inlineScheme = String((root.style && root.style.colorScheme) || '').toLowerCase()
        if (inlineScheme === 'dark') return 'dark'
        if (inlineScheme === 'light') return 'light'

        // 2. Generic `data-theme` / `data-color-mode` attributes & `.dark` / `.light` classes
        const attr = String(
          (typeof root.getAttribute === 'function' && (root.getAttribute('data-theme') || root.getAttribute('data-color-mode'))) ||
          (body && typeof body.getAttribute === 'function' && body.getAttribute('data-theme')) ||
          '',
        ).toLowerCase()
        if (attr.indexOf('dark') >= 0) return 'dark'
        if (attr.indexOf('light') >= 0) return 'light'
        if ((root.classList && root.classList.contains('dark')) || (body && body.classList && body.classList.contains('dark'))) {
          return 'dark'
        }
        if ((root.classList && root.classList.contains('light')) || (body && body.classList && body.classList.contains('light'))) {
          return 'light'
        }

        // 3. Computed `color-scheme` and non-transparent background luminance fallback
        if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
          try {
            const rootStyle = window.getComputedStyle(root)
            const computedScheme = String((rootStyle && rootStyle.colorScheme) || '').toLowerCase()
            if (computedScheme === 'dark') return 'dark'
            if (computedScheme === 'light') return 'light'

            const candidates = body ? [body, root] : [root]
            for (let i = 0; i < candidates.length; i++) {
              const lum = parseOpaqueRgbLuminance(window.getComputedStyle(candidates[i]).backgroundColor || '')
              if (lum !== null) {
                if (lum < 0.45) return 'dark'
                if (lum > 0.55) return 'light'
              }
            }
          } catch (_err) {
            // ignore style probe errors
          }
        }
      }
      if (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
        return 'dark'
      }
      return 'light'
    }

    function detectHostLang() {
      if (typeof document !== 'undefined' && document.documentElement && document.documentElement.lang) {
        return document.documentElement.lang
      }
      if (typeof navigator !== 'undefined' && navigator.language) {
        return navigator.language
      }
      return 'zh-CN'
    }

    function readLeadingClearancePx() {
      if (typeof document === 'undefined' || !document.documentElement || typeof window === 'undefined') return 0
      try {
        const raw = window.getComputedStyle(document.documentElement).getPropertyValue('--dsh-frame-leading-clearance') || ''
        const n = parseFloat(raw)
        return Number.isFinite(n) && n > 0 ? Math.min(40, Math.round(n)) : 0
      } catch (_err) {
        return 0
      }
    }

    function VideoNavIcon(props) {
      const size = (props && props.size) || 18
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.8,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': 'true',
      },
      h('rect', { x: 3, y: 4.5, width: 18, height: 15, rx: 3.2 }),
      h('path', { d: 'M3.5 9.5h17' }),
      h('path', { d: 'M8.5 4.5l-2 5' }),
      h('path', { d: 'M14.5 4.5l-2 5' }),
      h('path', {
        d: 'M10.4 12.2l5 2.7-5 2.7v-5.4z',
        fill: 'currentColor',
        stroke: 'none',
      }))
    }

    function VideoStudioApp() {
      const iframeRef = React.useRef(null)
      const initialThemeRef = React.useRef(detectHostTheme())
      const initialLangRef = React.useRef(detectHostLang())

      const pushHostContext = React.useCallback(() => {
        const frame = iframeRef.current
        if (!frame || !frame.contentWindow) return
        const topInset = readLeadingClearancePx()
        const origin =
          typeof window !== 'undefined' &&
          window.location &&
          window.location.origin &&
          window.location.origin !== 'null'
            ? window.location.origin
            : '*'
        frame.contentWindow.postMessage({
          jsonrpc: '2.0',
          method: 'ui/notifications/host-context-changed',
          params: {
            theme: detectHostTheme(),
            locale: detectHostLang(),
            displayMode: 'fullscreen',
            availableDisplayModes: ['fullscreen'],
            safeAreaInsets: { top: topInset, left: 0, bottom: 0, right: 0 },
          },
        }, origin)
      }, [])

      React.useEffect(() => {
        const onMessage = (ev) => {
          const frame = iframeRef.current
          if (!frame || ev.source !== frame.contentWindow) return
          const msg = ev.data
          if (!msg || msg.jsonrpc !== '2.0') return
          if (msg.method === 'ui/initialize') {
            pushHostContext()
          }
        }
        window.addEventListener('message', onMessage)

        let observer = null
        if (typeof MutationObserver !== 'undefined' && document.documentElement) {
          observer = new MutationObserver(() => pushHostContext())
          observer.observe(document.documentElement, {
            attributes: true,
            attributeFilter: ['class', 'data-theme', 'data-color-mode', 'data-ds-theme-source', 'lang', 'style'],
          })
          if (document.body) {
            observer.observe(document.body, {
              attributes: true,
              attributeFilter: ['class', 'data-theme', 'data-ds-dark-theme', 'style'],
            })
          }
        }

        let mq = null
        const onMq = () => pushHostContext()
        if (window.matchMedia) {
          mq = window.matchMedia('(prefers-color-scheme: dark)')
          if (typeof mq.addEventListener === 'function') mq.addEventListener('change', onMq)
        }

        return () => {
          window.removeEventListener('message', onMessage)
          if (observer) observer.disconnect()
          if (mq && typeof mq.removeEventListener === 'function') mq.removeEventListener('change', onMq)
        }
      }, [pushHostContext])

      const src = STUDIO_PATH +
        '?host=dsh&embedded=1&v=' + encodeURIComponent(PLUGIN_VERSION) +
        '&theme=' + encodeURIComponent(initialThemeRef.current) +
        '&lang=' + encodeURIComponent(initialLangRef.current)

      return h('div', {
        'data-testid': 'qoder-video-studio-page',
        'data-window-drag-exclude': '',
        style: {
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          background: 'var(--dsw-alias-bg-base, #fdfdfd)',
          boxSizing: 'border-box',
          WebkitAppRegion: 'no-drag',
        },
      },
      h('iframe', {
        ref: iframeRef,
        'data-testid': 'qoder-video-studio-iframe',
        title: 'Qoder Video Studio',
        src,
        allow: 'fullscreen; clipboard-read; clipboard-write; autoplay',
        onLoad: pushHostContext,
        style: {
          width: '100%',
          height: '100%',
          border: 'none',
          display: 'block',
          flex: '1 1 auto',
          background: 'transparent',
        },
      }))
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { en, zh }))
        const tBound = ctx.locale.bind(NS)

        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: PANEL_ID,
          locale: NS,
        }, VideoStudioApp))

        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: PANEL_ID,
          order: 16,
          locale: NS,
          label: () => tBound('navLabel'),
        }, VideoNavIcon))
      },
    }
  },
})
