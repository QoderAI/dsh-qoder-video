/**
 * Bundle `lib/types/index.js` into `lib/index.js` (keeping `peerDependencies`
 * and runtime `dependencies` external per DSH plugin loader conventions) AND
 * compile the self-contained React 19 + Design System Qoder Video Studio UI
 * into single-file `app.html`.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build, type BuildOptions } from 'esbuild'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const pkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8')) as {
  version?: string
  peerDependencies?: Record<string, string>
  dependencies?: Record<string, string>
}

// Keep `client.js` PLUGIN_VERSION in lockstep with `package.json` so DSH HMR upgrades
// always refresh the client module hash and reload the Studio `<iframe>` URL (`&v=...`).
if (pkg.version) {
  const clientPath = resolve(root, 'client.js')
  const clientSrc = readFileSync(clientPath, 'utf8')
  const syncedClient = clientSrc.replace(
    /const PLUGIN_VERSION = '[^']*'/,
    `const PLUGIN_VERSION = '${pkg.version}'`,
  )
  if (syncedClient !== clientSrc) {
    writeFileSync(clientPath, syncedClient, 'utf8')
  }
}

const externalPackages = [
  ...Object.keys(pkg.peerDependencies ?? {}),
  ...Object.keys(pkg.dependencies ?? {}),
]
const external = externalPackages.flatMap(name => [name, `${name}/*`])

const nodeOptions: BuildOptions = {
  bundle: true,
  format: 'esm',
  platform: 'node',
  target: 'es2024',
  external,
  logLevel: 'info',
  entryPoints: [resolve(root, 'lib/types/index.js')],
  outfile: resolve(root, 'lib/index.js'),
}

await build(nodeOptions)

// Build self-contained React 19 + Design System single-file app.html
const stageDir = mkdtempSync(join(tmpdir(), 'dsh-qoder-video-ui-'))
try {
  const twOut = join(stageDir, 'tailwind.css')
  const twCli = resolve(root, 'node_modules/@tailwindcss/cli/dist/index.mjs')
  execFileSync(process.execPath, [twCli, '-i', 'src/ui/styles.css', '-o', twOut, '--minify'], {
    cwd: root,
    stdio: 'inherit',
  })

  const uiJsOut = join(stageDir, 'ui.js')
  await build({
    entryPoints: [resolve(root, 'src/ui/main.tsx')],
    outfile: uiJsOut,
    bundle: true,
    platform: 'browser',
    format: 'iife',
    target: 'chrome120',
    jsx: 'automatic',
    charset: 'utf8',
    minify: true,
    sourcemap: false,
    legalComments: 'none',
    logLevel: 'info',
    define: {
      'process.env.NODE_ENV': '"production"',
    },
    alias: {
      '@ali/qoder-icon': resolve(root, 'src/qoder-icon/index.tsx'),
      '@qoder-space/design-system': resolve(root, 'src/design-system/index.ts'),
      '@qoder-space/editor-core/react': resolve(root, 'src/editor-core/react/index.ts'),
      '@qoder-space/editor-core': resolve(root, 'src/editor-core/index.ts'),
    },
    loader: {
      '.webp': 'dataurl',
      '.svg': 'dataurl',
    },
  })

  let fontCss = ''
  const instFonts: readonly [string, string][] = [
    ['400', 'node_modules/@fontsource/instrument-sans/files/instrument-sans-latin-400-normal.woff2'],
    ['500', 'node_modules/@fontsource/instrument-sans/files/instrument-sans-latin-500-normal.woff2'],
  ]
  for (const [weight, relPath] of instFonts) {
    const abs = resolve(root, relPath)
    if (existsSync(abs)) {
      const b64 = readFileSync(abs).toString('base64')
      fontCss += `@font-face{font-family:"Instrument Sans";font-style:normal;font-display:swap;font-weight:${weight};src:url(data:font/woff2;base64,${b64}) format("woff2");}`
    }
  }

  const twCss = readFileSync(twOut, 'utf8')
  const uiCssPath = join(stageDir, 'ui.css')
  const compCss = existsSync(uiCssPath) ? readFileSync(uiCssPath, 'utf8') : ''
  const combinedCss = (fontCss + twCss + '\n' + compCss).replace(/<\/style/giu, '<\\/style').replace(/[ \t]+$/gmu, '')
  const bundledJs = readFileSync(uiJsOut, 'utf8').replace(/<\/script/giu, '<\\/script')

  const favicon =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64' fill='none'%3E%3Crect x='4' y='4' width='56' height='56' rx='15' fill='%23141821'/%3E%3Crect x='13' y='15' width='38' height='34' rx='7.5' stroke='%23fff' stroke-width='3'/%3E%3Cpath d='M14 25.5H50' stroke='%23fff' stroke-width='2.8'/%3E%3Cpath d='M24.5 15.5L20.5 25.2' stroke='%2334d399' stroke-width='3.2' stroke-linecap='round'/%3E%3Cpath d='M36.5 15.5L32.5 25.2' stroke='%23fff' stroke-width='2.8' stroke-linecap='round'/%3E%3Cpath d='M27.2 30.8L39.6 37.6L27.2 44.4V30.8Z' fill='%2310b981'/%3E%3C/svg%3E"

  const html = `<!doctype html>
<html lang="zh-CN" data-theme="forest-light">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Qoder Video Studio</title>
<link rel="icon" type="image/svg+xml" href="${favicon}" />
<style>${combinedCss}</style>
</head>
<body>
<div id="root"></div>
<script>${bundledJs}</script>
</body>
</html>
`

  const cleanHtml = html.replace(/^[ \t]+$/gmu, '')
  writeFileSync(resolve(root, 'app.html'), cleanHtml, 'utf8')
  console.log(`Built app.html (${(Buffer.byteLength(cleanHtml) / 1024).toFixed(1)} KiB)`)
} finally {
  rmSync(stageDir, { recursive: true, force: true })
}
