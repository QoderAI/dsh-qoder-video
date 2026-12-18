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
 * Light/Dark theme, display language, and macOS window-drag clearance in real time.
 */
window.__ModuleLoader__.load({
  id: '@qoder-ai/dsh-qoder-video',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const NS = 'qoderVideo'
    const PANEL_ID = 'qoder-video-studio'
    const STUDIO_PATH = '/api/qoder-video/studio'

    const zh = { navLabel: '视频' }
    const en = { navLabel: 'Video' }

    function detectHostTheme() {
      if (typeof document !== 'undefined' && document.documentElement) {
        const root = document.documentElement
        const attr = String(
          root.getAttribute('data-theme') ||
          root.getAttribute('data-color-mode') ||
          (document.body && document.body.getAttribute('data-theme')) ||
          '',
        ).toLowerCase()
        if (attr.indexOf('dark') >= 0) return 'dark'
        if (attr.indexOf('light') >= 0) return 'light'
        if (root.classList.contains('dark') || (document.body && document.body.classList.contains('dark'))) {
          return 'dark'
        }
        if (root.classList.contains('light') || (document.body && document.body.classList.contains('light'))) {
          return 'light'
        }
        try {
          const bg = window.getComputedStyle(document.body || root).backgroundColor || ''
          const m = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/)
          if (m) {
            const lum = (0.299 * Number(m[1]) + 0.587 * Number(m[2]) + 0.114 * Number(m[3])) / 255
            if (lum < 0.45) return 'dark'
            if (lum > 0.55) return 'light'
          }
        } catch (_err) {
          // ignore style probe errors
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
        }, window.location.origin)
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
            attributeFilter: ['class', 'data-theme', 'data-color-mode', 'lang', 'style'],
          })
          if (document.body) {
            observer.observe(document.body, {
              attributes: true,
              attributeFilter: ['class', 'data-theme', 'style'],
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
        '?host=dsh&embedded=1&theme=' + encodeURIComponent(initialThemeRef.current) +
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
