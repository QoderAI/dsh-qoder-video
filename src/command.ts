/**
 * `/qoder-video` — full-featured CLI & Chat slash command hub for Qoder Video Studio:
 *
 *   /qoder-video                                       show auth status, defaults & recent jobs
 *   /qoder-video status <session_id>                   inspect one video job's live stage & artifacts
 *   /qoder-video create [flags] <brief>                submit a new cloud video job
 *   /qoder-video list [limit]                          list recent video jobs
 *   /qoder-video revise <session_id> [--interrupt] <instruction>
 *   /qoder-video download <session_id> [dir]           save delivered MP4 & artifacts locally
 *   /qoder-video cancel <session_id> [--archive]       stop or archive a cloud video job
 *   /qoder-video models                                list VideoGen & director orchestration models
 *   /qoder-video skills                                list built-in (video-shotcraft) & cloud skills
 *   /qoder-video auth [verify|clear|<token> [baseURL]] inspect, verify, save, or clear credentials
 *
 * @module dsh-qoder-video/command
 */

import type { CommandDefinition } from '@deepseek-ai/dsh-commands'
import { BUILTIN_SHOTCRAFT_ID, COMMAND_NAME } from './constants.ts'
import type { VideoCoreInstance, VideoJobView } from './video-core.ts'

type CommandResult = Awaited<ReturnType<CommandDefinition['handler']>>

const USAGE = [
  'Usage:',
  '  /qoder-video                                                 show connection status, defaults & recent jobs',
  '  /qoder-video status <session_id>                             query live 1/4–4/4 stage, Credits & artifacts',
  '  /qoder-video create [--res 720P|1080P|480P] [--ratio 16:9|9:16|1:1] [--vmodel <id>] [--model <id>] [--fps 24|30|60] [--asset <path>] [--shotcraft] <brief>',
  '  /qoder-video list [limit]                                    list recent video jobs in current workspace',
  '  /qoder-video revise <session_id> [--model <id>] [--interrupt|--resume] [instruction] live-steer, interrupt, resume, or revise a video job',
  '  /qoder-video download <session_id> [dir] [--file <id>] [--retry] download MP4, cover & source archive locally',
  '  /qoder-video cancel <session_id> [--archive]                 stop a running job (or archive & remove)',
  '  /qoder-video models                                          list available VideoGen & director models',
  '  /qoder-video skills                                          list built-in video-shotcraft & workspace skills',
  '  /qoder-video auth [verify|clear|<token> [baseURL]]           check, verify, save, or clear Qoder Cloud credentials',
].join('\n')

/** Tokenize shell-style single/double-quoted arguments while keeping unquoted words intact. */
export function splitCommandArgs(raw: string): string[] {
  const args: string[] = []
  let current = ''
  let quote: '"' | '\'' | undefined
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i]!
    if (quote !== undefined) {
      if (ch === quote) {
        quote = undefined
      } else if (ch === '\\' && i + 1 < raw.length && raw[i + 1] === quote) {
        current += raw[++i]!
      } else {
        current += ch
      }
      continue
    }
    if (ch === '"' || ch === '\'') {
      quote = ch
      continue
    }
    if (/\s/.test(ch)) {
      if (current.length > 0) {
        args.push(current)
        current = ''
      }
      continue
    }
    current += ch
  }
  if (current.length > 0) args.push(current)
  return args
}

function parseCreateTokens(tokens: readonly string[]): Record<string, unknown> {
  const assets: string[] = []
  const skills: string[] = []
  const promptWords: string[] = []
  const params: Record<string, unknown> = {}

  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i]!
    if ((t === '--res' || t === '--resolution') && tokens[i + 1]) {
      params.resolution = tokens[++i]
    } else if ((t === '--ratio' || t === '--aspect') && tokens[i + 1]) {
      params.aspect_ratio = tokens[++i]
    } else if ((t === '--vmodel' || t === '--video-model') && tokens[i + 1]) {
      params.video_model = tokens[++i]
    } else if (t === '--model' && tokens[i + 1]) {
      params.model = tokens[++i]
    } else if (t === '--fps' && tokens[i + 1]) {
      const n = Number(tokens[++i])
      if (Number.isFinite(n)) params.fps = n
    } else if ((t === '--dur' || t === '--duration') && tokens[i + 1]) {
      const n = Number(tokens[++i])
      if (Number.isFinite(n)) params.duration_seconds = n
    } else if (t === '--mode' && tokens[i + 1]) {
      params.motion_mode = tokens[++i]
    } else if (t === '--title' && tokens[i + 1]) {
      params.title = tokens[++i]
    } else if (t === '--asset' && tokens[i + 1]) {
      assets.push(tokens[++i]!)
    } else if (t === '--skill' && tokens[i + 1]) {
      skills.push(tokens[++i]!)
    } else if (t === '--shotcraft') {
      skills.push(BUILTIN_SHOTCRAFT_ID)
    } else {
      promptWords.push(t)
    }
  }

  params.prompt = promptWords.join(' ').trim()
  if (assets.length > 0) params.assets = assets
  if (skills.length > 0) params.skills = skills
  return params
}

export function qoderVideoCommand(core: VideoCoreInstance): CommandDefinition {
  return {
    name: COMMAND_NAME,
    description: 'Create, monitor, steer, revise, and download Qoder Cloud dynamic videos (HappyWan-Prime / Wan 3.0 + ShotCraft + HyperFrames)',
    input: { hint: '[status|create|list|revise|download|cancel|models|skills|auth|help]' },
    handler: async ({ rawInput }): Promise<CommandResult> => {
      const tokens = splitCommandArgs(rawInput.trim())
      const sub = tokens[0] ?? 'overview'
      const rest = tokens.slice(1)

      try {
        switch (sub) {
          case 'overview': {
            const { value } = await core.invokeTool<{
              auth: {
                configured: boolean
                demo: boolean
                source?: string
                masked?: string | null
                region_label: string
                base_url: string
              }
              default_video_model: string
              default_model: string
              default_resolution: string
              default_out_dir: string
              total_jobs: number
              jobs: readonly VideoJobView[]
            }>('open_video_studio', { limit: 5 })

            const connLine = value.auth.configured
              ? `Connected (${value.auth.source ?? 'auth'}: ${value.auth.masked ?? '***'}) · ${value.auth.region_label} · ${value.auth.base_url}`
              : `Demo Mode (unconfigured — set QODER_PAT in ~/.dsh/.env or run \`/qoder-video auth <pt-...>\`) · default gateway ${value.auth.base_url}`
            const jobLines = value.jobs.length > 0
              ? value.jobs.map(j => {
                  const res = (j.spec as { resolution?: string } | undefined)?.resolution ?? '720P'
                  const stage = j.stage?.label ? ` (${j.stage.label})` : ''
                  const credits = typeof j.credits_used === 'number' ? ` · ${j.credits_used} Credits` : ''
                  return `  - ${j.session_id} [${j.status}${stage}] ${res}${credits} — ${j.title}`
                })
              : ['  (no video jobs yet)']

            return {
              kind: 'success',
              text: [
                'Qoder Video Studio (DeepSeek Harness)',
                `Connection: ${connLine}`,
                `Defaults: VideoGen=${value.default_video_model} · Director=${value.default_model || 'unavailable'} · Resolution=${value.default_resolution}`,
                `Output Dir: ${value.default_out_dir}`,
                `Recent Jobs (${value.jobs.length} / ${value.total_jobs}):`,
                ...jobLines,
                '',
                USAGE,
              ].join('\n'),
            }
          }

          case 'status': {
            const sessionId = rest[0]?.trim()
            if (!sessionId) {
              return { kind: 'error', text: `Missing <session_id>.\n${USAGE}` }
            }
            const { text } = await core.invokeTool('video_status', { session_id: sessionId })
            return { kind: 'success', text }
          }

          case 'create': {
            const createArgs = parseCreateTokens(rest)
            if (!createArgs.prompt) {
              return { kind: 'error', text: `Missing video brief.\n${USAGE}` }
            }
            const { text } = await core.invokeTool('video_create', createArgs)
            return { kind: 'success', text }
          }

          case 'list': {
            const limit = rest[0] ? Number(rest[0]) : 20
            const { text } = await core.invokeTool('video_list', {
              limit: Number.isFinite(limit) ? limit : 20,
            })
            return { kind: 'success', text }
          }

          case 'revise':
          case 'steer':
          case 'resume': {
            const sessionId = rest[0]?.trim()
            if (!sessionId) {
              return { kind: 'error', text: `Missing <session_id>.\n${USAGE}` }
            }
            let interrupt = false
            let resumeOnly = sub === 'resume'
            let model: string | undefined
            const instrTokens: string[] = []
            for (let i = 1; i < rest.length; i++) {
              const tok = rest[i]!
              if (tok === '--interrupt' || tok === '-i') interrupt = true
              else if (tok === '--resume' || tok === '-r') resumeOnly = true
              else if (tok === '--model') {
                model = rest[++i]
                if (!model || model.startsWith('--')) return { kind: 'error', text: 'Expected a director ID after --model.' }
              }
              else instrTokens.push(tok)
            }
            const instruction = instrTokens.join(' ').trim() ||
              (resumeOnly ? '请基于当前 /data/work 已有工程与可用素材继续完成视频制作并交付成片。' : '')
            if (!instruction) {
              return { kind: 'error', text: `Missing revision/steering instruction.\n${USAGE}` }
            }
            const { text } = await core.invokeTool('video_revise', {
              session_id: sessionId,
              instruction,
              interrupt,
              ...(model ? { model } : {}),
              ...(resumeOnly ? { resume_only: true } : {}),
            })
            return { kind: 'success', text }
          }

          case 'download': {
            const sessionId = rest[0]?.trim()
            if (!sessionId || sessionId.startsWith('-')) {
              return { kind: 'error', text: `Missing <session_id>.\n${USAGE}` }
            }
            let dir: string | undefined
            let fileId: string | undefined
            let forceRetry = false
            const tail = rest.slice(1)
            for (let i = 0; i < tail.length; i++) {
              const tok = tail[i]!
              if (tok === '--retry' || tok === '--force') {
                forceRetry = true
              } else if (tok === '--file') {
                const next = tail[i + 1]?.trim()
                if (!next || next.startsWith('-')) {
                  return { kind: 'error', text: `Missing <file_id> after --file.\n${USAGE}` }
                }
                fileId = next
                i += 1
              } else if (tok.startsWith('-')) {
                return { kind: 'error', text: `Unknown option: ${tok}\n${USAGE}` }
              } else if (!dir) {
                dir = tok.trim()
              }
            }
            const { text } = await core.invokeTool('video_download', {
              session_id: sessionId,
              ...(dir ? { dir } : {}),
              ...(fileId ? { file_id: fileId } : {}),
              ...(forceRetry ? { force_retry: true } : {}),
            })
            return { kind: 'success', text }
          }

          case 'cancel':
          case 'stop': {
            const sessionId = rest[0]?.trim()
            if (!sessionId) {
              return { kind: 'error', text: `Missing <session_id>.\n${USAGE}` }
            }
            const archive = rest.includes('--archive')
            const { text } = await core.invokeTool('video_cancel', {
              session_id: sessionId,
              archive,
            })
            return { kind: 'success', text }
          }

          case 'models': {
            const { value } = await core.invokeTool<{
              source: string
              default_model: string
              default_video_model: string
              models: readonly { id: string; display_name: string; description?: string; price_label?: string }[]
              video_models: readonly { id: string; display_name: string; description?: string; is_default?: boolean }[]
            }>('video_models', { refresh: rest.includes('--refresh') })
            const vLines = value.video_models.map(
              m => `  ${m.id === value.default_video_model ? '*' : ' '} ${m.id.padEnd(22)} ${m.display_name} — ${m.description ?? ''}`,
            )
            const dLines = value.models.map(
              m => `  ${m.id === value.default_model ? '*' : ' '} ${m.id.padEnd(22)} ${m.display_name}${m.price_label ? ` (${m.price_label})` : ''} — ${m.description ?? ''}`,
            )
            return {
              kind: 'success',
              text: [
                'VideoGen Models (* = default):',
                ...vLines,
                '',
                'Director Orchestration Models (* = default):',
                ...(dLines.length ? dLines : [value.source === 'unavailable'
                  ? 'Could not load director models. Check your connection and run /qoder-video models --refresh.'
                  : 'No enabled director models. Check account and workspace access.']),
              ].join('\n'),
            }
          }

          case 'skills': {
            const { value } = await core.invokeTool<{
              skills: readonly { id: string; display_title: string; source: string; description?: string }[]
            }>('video_skills', { refresh: rest.includes('--refresh') })
            const lines = value.skills.map(
              s => `  - ${s.id} [${s.source}] ${s.display_title}${s.description ? ` — ${s.description}` : ''}`,
            )
            return {
              kind: 'success',
              text: [`Available Video Skills (${value.skills.length}):`, ...lines].join('\n'),
            }
          }

          case 'auth': {
            const arg0 = rest[0]?.trim()
            if (!arg0 || arg0 === 'verify' || arg0 === 'status') {
              const st = await core.authStatus(arg0 === 'verify')
              if (!st.configured) {
                return {
                  kind: 'success',
                  text: `Unconfigured (Demo Mode) · ${st.region_label} · default gateway ${st.default_base_url}\nSet QODER_PAT in ~/.dsh/.env or run: /qoder-video auth <pt-...> [baseURL]`,
                }
              }
              const verNote = st.verified === true
                ? ' [verified OK]'
                : st.verified === false
                  ? ` [verification failed: ${st.error ?? 'unknown'}]`
                  : ''
              return {
                kind: 'success',
                text: `Connected via ${st.source} (${st.kind}: ${st.masked})${verNote}\nRegion: ${st.region_label} (${st.profile_key})\nGateway: ${st.base_url}`,
              }
            }
            if (arg0 === 'clear') {
              const st = await core.clearCredential()
              return {
                kind: 'success',
                text: st.configured
                  ? `Cleared saved UI credential; active fallback: ${st.source} (${st.masked}) · ${st.base_url}`
                  : 'Cleared saved UI credential; now in Demo Mode.',
              }
            }
            const baseUrl = rest[1]?.trim()
            const st = await core.saveCredential({
              token: arg0,
              ...(baseUrl ? { base_url: baseUrl } : {}),
            })
            return {
              kind: 'success',
              text: `Verified and saved Qoder Cloud credential (${st.masked}) for ${st.profile_key} (${st.base_url}).`,
            }
          }

          case 'help':
            return { kind: 'success', text: USAGE }

          default:
            return { kind: 'error', text: `Unknown subcommand "${sub}".\n${USAGE}` }
        }
      } catch (error: unknown) {
        return { kind: 'error', text: error instanceof Error ? error.message : String(error) }
      }
    },
  }
}
