/**
 * Bundled `video` Skill registered into DeepSeek Harness's global `ctx.skills`
 * registry so any `dsh` main conversation can either auto-load it when the user
 * asks to create/edit a video or invoke it explicitly via `/video`.
 *
 * @module dsh-qoder-video/skill
 */

export const VIDEO_SKILL_NAME = 'video'

export const VIDEO_SKILL_DESCRIPTION =
  'Generate and edit dynamic 720P/1080P MP4 videos with Qoder Cloud Agents (VideoGen HappyWan-Prime 45s omni-modal / Wan 3.0 / Seedance 2.5 & 2.0 + built-in video-shotcraft camera recipes + HyperFrames/FFmpeg editorial). Use when the user asks to create a video, promo, product demo, character story, vertical vlog, motion graphics, or edit/extend clips (e.g. "生成视频", "剪个视频", "做个宣传片", "出个 MP4", "make a video", "create a promo video").'

export const VIDEO_SKILL_CONTENT = `# Generate & Edit Dynamic Videos in DeepSeek Harness (\`dsh-qoder-video\`)

You have direct access to Qoder Cloud Agents' dynamic video studio right inside this DeepSeek Harness conversation via \`video_create\`, \`video_status\`, \`video_revise\`, \`video_download\`, \`video_list\`, and \`video_cancel\`.

The cloud director agent (\`qoder-video-agent:v11\`) runs in a dedicated cloud sandbox with **\`VideoGen\` (default \`HappyWan-Prime\` \`video_happywan_prime\`, default resolution \`720P\`, default duration \`15s\`, 4-shot concurrent parallel batch window with auto-\`429\` backoff, supporting \`2–45s\` single-call duration, native stereo lip-sync dialogue/foley/music, \`text_to_video\`, \`first_frame_to_video\` lossless product small-text alignment, \`reference_to_video\` omni-reference with up to 50 images, 10 videos, and 10 audio clips plus source-video subject editing/extension, and optional \`Seedance 2.5\` / \`Seedance 2.0\` / \`Wan 3.0\` models)**, \`ImageGen\`, built-in **\`builtin:video-shotcraft\`**, and **HyperFrames + GSAP + FFmpeg**.

## Main-Session Workflow

1. **Draft a Concrete Dynamic Storyboard Brief** (use sensible creative defaults instead of asking clarifying questions):
   - **Default 15s & Duration-Scaled Parallel Shots**: When the user does NOT specify a duration (and is not editing an existing video), default total video duration to **15 seconds** (typically **3 parallel 5s shots**). Scale shot count naturally across the \`3–180s\` API range (\`1–2\` shots of \`3s–6s\` for short \`< 9s\` clips; \`3–8\` shots of \`3s–8s\` for \`9–64s\` promos; \`6–16\` shots of \`5s–12s\` queued through the cloud 4-shot concurrent batch window for \`65–180s\` pieces) with clear shot-scale contrast (**Macro Close-Up ↔ Medium Steadicam Tracking ↔ Wide Reveal**); reserve single-call \`12–45s\` time-coded beats only for explicit uncut one-take narratives (\`一镜到底\`).
   - **Fixed Product Packaging Small-Text Stability**: When product photos with small label typography are attached, instruct the brief to preserve original lossless product pixels via \`first_frame_to_video\` across parallel \`3s–6s\` segments with steady camera motion (gentle push-in / subtle parallax / light sweep, avoiding 360° deformation).
   - Follow the **HappyWan Golden Prompt Formula** (concise physical production-brief prose; avoid empty buzzwords like \`"epic, stunning, masterpiece"\`):
     > \`[Shot Scale & Single Clear Camera Trajectory] + [Subject & Immutable Material/Wardrobe/Facial Traits or [Image N]] + [Core Action & Time-Coded Beats] + [Scene & Physical Lighting Behavior] + [Lens Focal Length & Texture] + Sound: [Quoted Spoken Dialogue "..." + Concrete Foley/Ambience + Music or "no music"]\`
   - Wrap spoken dialogue in literal double quotes \`"..."\` and end with \`Sound:\` (append \`no music\` when mixing a separate unified BGM track).

2. **Pass Local Workspace Files & Chat Attachments Seamlessly**:
   - **Images/files pasted or attached by the user in chat**: \`video_create\` and \`video_revise\` automatically forward images and files attached in the user's latest chat message (\`use_chat_attachments: true\` by default) into \`/data/inputs\`! Reference attached images in \`prompt\` as \`[Image 1]\`, \`[Image 2]\`, videos as \`Video 1\`, and audio as \`Audio 1\`.
   - **Workspace files**: Pass relative paths (e.g. \`["./public/logo.png", "./demo.mp4"]\`) or absolute paths in \`assets\`; relative paths automatically resolve against the current session's working directory.
   - **Cinematic product/UI promos**: Include \`skills: ["builtin:video-shotcraft"]\` when camera easing curves or UI focal zooms are helpful.

3. **Choose Wait vs. Background Mode**:
   - **Default in Main Chat (\`wait: true\`)**: Unless the user explicitly asks to run in the background without waiting, pass \`wait: true\` to \`video_create\` (or \`video_revise\`). It cooperatively waits for cloud rendering inside a single tool call (avoiding repeated \`video_status\` polling loops), automatically downloads the delivered MP4 & cover PNG locally, and returns \`latestVideoPath\`.
   - **Background Mode (\`wait: false\`)**: If the user wants non-blocking submission, omit \`wait\` (or set \`wait: false\`) to get \`sessionId\` immediately; check later via \`video_status\` (optionally with \`wait_seconds: 30\`).

   - **Recovering Failed or Cancelled Sessions**: To continue an interrupted, failed, or cancelled job on the same cloud project without starting over, call \`video_revise({ session_id, resume_only: true, wait: true })\` (omit \`interrupt\`).

4. **Present the Final MP4 Card in Main Chat**:
   - Whenever \`latestVideoPath\` is returned (from \`video_create({ wait: true })\`, \`video_revise({ wait: true })\`, or \`video_download\`), call \`present\` (when available in the current preset) with \`files: [{ path: latestVideoPath, description: "Rendered MP4 video" }]\` so the user gets a 1-click native Deliverable Card right under your reply, and mention that the project is also available in the left-sidebar **「视频」 (\`Video\`)** Studio for HTTP 206 streaming & 4-track frame-by-frame editing.
`

export function createQoderVideoSkillRegistration() {
  return {
    name: VIDEO_SKILL_NAME,
    description: VIDEO_SKILL_DESCRIPTION,
    whenToUse: 'When the user wants to generate, animate, cut, subtitle, or revise an MP4 video or product promo.',
    source: 'bundled' as const,
    content: VIDEO_SKILL_CONTENT,
  }
}
