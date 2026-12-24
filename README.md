# dsh-qoder-video

`dsh-qoder-video`（包名 `@qoder-ai/dsh-qoder-video`）是面向 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)（`dsh`）的**端云协同动态视频创作工坊插件**。插件参考 `qoder-video-plugin` 的云端多镜头编排与四轨逐帧合成引擎，基于 **Qoder Cloud Agents** 在云端沙箱完成分镜预览、**`VideoGen` 多镜头并发渲染（默认 `HappyWan-Prime` `video_happywan_prime`、默认 `720P` 分辨率，支持 `HappyWan-Prime` / `HappyWan` / `Wan 3.0` / `Wan 3.0-Prime` 与 `720P` / `1080P` / `480P`）**、内置 **`video-shotcraft` 电影运镜与缓动曲线**、**HyperFrames + FFmpeg** 多轨音画合成与抽帧自检，并通过 `dsh` 同源鉴权路由 `/api/qoder-video/media` 提供 **HTTP 206 Range 流媒体即点即播**与自动后台落盘，**本机无需安装 FFmpeg 或 Chromium**。

它提供四个协同入口，且**不污染普通工作区会话列表、不在常规聊天输入框注入额外开关**：

| 入口 | 用法 | 适合 |
|---|---|---|
| 独立一级应用 `视频` (`Video`) | 左侧主导航栏点击 `视频` / `Video` 图标 | 进入全屏左右分栏 Video Studio 工作台：选择经典场景模板、独立切换 `VideoGen` 模型 / 导演模型 / 分辨率、拖拽或 `⌘V` 粘贴素材、查看云端四阶段实时工序与 `Credits` 消耗、运行中 `插话 ↑` / `⚡ 打断重调`、影院全屏即点即播及四轨逐帧精修重渲 |
| 普通主会话工具集 `video_*` + 内置 `video` Skill | 在任意 `dsh` 主会话直接自然语言描述，或输入 `/video` | 自动加载内置 `video` 编排 Skill、自动转发主对话粘贴/上传的图片与文件附件（`use_chat_attachments: true`）、自动按当前会话工作目录解析相对路径（如 `./public/logo.png`），支持 `wait: true` 单次协同等待出片并联动 `present` 在对话底部直接渲染原生 MP4 交付卡片 |
| 斜杠命令 `/qoder-video` | 在主对话框或 CLI 输入 | 快速发起视频生成、查询四阶段进度、实时插话或打断重调、下载 MP4、切换网关凭据或查看模型/Skills 目录 |
| 同源流媒体与大文件暂存桥 | `/api/qoder-video/{studio,rpc,media,stage}` | 挂载在 `dsh` `ctx.connection.fetch` 鉴权围栏内：支持单文件最高 **500 MiB** 流式素材上传（零 Base64 膨胀）与不限体积的 **HTTP 206 Partial Content** 视频拖动预览，浏览器端全程不暴露 `QODER_PAT` |

---

## 核心能力

- **多模态并行导演编排与商品首帧对齐（`qoder-video-agent:v11` + `qoder-video-env:v3`）**：
  - 自动在当前账号空间下托管并复用预装 `ffmpeg`、`chromium`、`fonts-noto-cjk`、`fonts-noto-color-emoji`、`python3-pil`、`python3-numpy` 与 `hyperframes` 的云端渲染环境 `qoder-video-hyperframes`，以及内置反静态 PPT 红线与分镜先行契约的导演智能体 `Qoder Video Director`。
  - 默认选用 **`HappyWan-Prime`（`video_happywan_prime`）**、默认时长 **15 秒**：多镜成片自动拆分为 `3–8` 段 `3s–8s` 短镜头并在同一轮并行下发（命中云端 **4 并发滑动窗口批次渲染**，其余镜头自动接续排队、遇 `429` 自动退避重试）；针对固定商品图场景，内置 Python `PIL` 原图无损首帧合成 + `first_frame_to_video` 稳态运镜规范，保障包装小字清晰稳定；单镜同时支持 **`2–45s`** 时长、双引号原生口型对白同步、`reference_to_video` 全模态参考（最多 **50 图 / 10 视频 / 10 音频**）与已有视频局部编辑续写，可选切换 `HappyWan`、`Wan 3.0`（`video_wan`）、`Wan 3.0-Prime`（`video_wan_prime`）与 `Auto`。
- **运行中双模式实时插话（`Steer` / `⚡ 打断重调`）与原工程断点继续（`resume_only`）**：
  - 云端渲染期间支持 **`插话 ↑`**（底层通过 `POST /sessions/{id}/events` `busy_mode: "steer"` 零打断排队注入）与 **`⚡ 打断重调`**（`interrupt: true` 立即 `POST /sessions/{id}/cancel` 终止当前耗时镜头并转向新简报）。
  - 任务终止或异常中断后，支持点击工作台 **「继续生成」**（或调用 `video_revise({ resume_only: true })` / `/qoder-video resume <session_id>`）在原会话空闲时复用 `/data/work` 已生成镜头继续出片；制作中巡检遇到瞬时网络闪断（`:50057` / `stream_interrupted`）时自动幂等续跑（每轮上限 **2 次**）。
- **双端网关、国内专有版 CN VPC 与账号作用域全隔离**：
  - 支持国际版（`https://api.qoder.com/api/v1/cloud`）、国内版（`https://api.qoder.com.cn/api/v1/cloud`）以及国内专有版 CN VPC（`QODERCN_VPC_ENDPOINT` / `QODERCN_VPC_API_ENDPOINT` / `QODERCN_VPC_OPENAPI_ENDPOINT`，自动优先派生 `https://<tenant>-api.vpc.qoder.com.cn/api/v1/cloud` 并通过 `<tenant>-openapi.vpc.qoder.com.cn` 完成 SA Key 换票，遵循 Fail-Closed 闭环路由，本地状态按 `state-vpc-*.json` 与账号作用域严格隔离）；无凭据时自动平滑降级为离线演示模式。
- **影院级流媒体放映厅与四轨逐帧精修工作台**：
  - 成片交付后即可在舞台通过 HTTP 206 Range 流式秒开播放（`F` 全屏放映，仅按需透传字节流、不抢占带宽，预签名过期 `401/403` 自动刷新重试），支持单个或全部产物断点续传（ETag `If-Range`）与防覆盖落盘至 `~/Movies/Qoder Video/<session_id>/`。
  - 内嵌四轨逐帧时间线工作台（**字卡与字幕轨 / 转场特效轨 / 分镜画面轨 / 音乐与音效轨**），支持逐帧裁剪、分割（`S`）、复制（`⌘D`）、撤销重做（`⌘Z`）并一键提交云端重渲染输出 `-v2.mp4` / `-v3.mp4`。

---

## 前置条件

- **Node.js 22** 或更高版本，以及 `npm`。
- **DeepSeek Harness `0.2.x` 或 `0.3.x`**（可通过 `dsh --version` 查看），或内置对应版本的 macOS / Windows 客户端。
- **Qoder 访问凭据**（二选一；未配置时可先在本地演示模式下体验完整工作台 UI）：
  - **个人访问令牌（PAT）**：登录 [qoder.com](https://qoder.com)（国际版）或 [qoder.cn](https://qoder.cn)（国内版），在 `Settings → Personal Access Tokens` 创建，形如 `pt-…`。
  - **企业空间服务账号密钥（SA Key）**：形如 `sk-…`，自动置换 SAT 并直通绑定的企业工作空间。

---

## 安装与配置

1. **克隆仓库并打包插件 `.tgz`**（`npm pack` 会自动执行 TypeScript 编译与 `esbuild` 打包）：

   ```bash
   git clone https://github.com/QoderAI/dsh-qoder-video.git
   cd dsh-qoder-video
   npm ci
   npm pack
   ```

   生成 `qoder-ai-dsh-qoder-video-0.1.2.tgz`（零外部运行时 npm 依赖，离线或内网环境均可直接安装）。建议将其放到固定目录（如 `~/dsh-plugins/`）：

   ```bash
   mkdir -p ~/dsh-plugins
   cp qoder-ai-dsh-qoder-video-0.1.2.tgz ~/dsh-plugins/
   ```

2. **安装到 `dsh` 的 `web` profile**（路径需为绝对路径，若已发版至 npm 也可直接 `dsh plugin --profile web add @qoder-ai/dsh-qoder-video`）：

   ```bash
   dsh plugin --profile web add ~/dsh-plugins/qoder-ai-dsh-qoder-video-0.1.2.tgz
   ```

   macOS / Windows 客户端用户也可在侧边栏「插件」→「安装插件」中填入该 `.tgz` 的绝对路径。

3. **配置 Qoder 凭据**（推荐写入 `~/.dsh/.env`，与 `dsh-qoder-cloud-agents` 共享同一 `QODER_PAT`）：

   ```bash
   echo 'QODER_PAT=pt-<your-qoder-pat>' >> ~/.dsh/.env
   # 若需直连企业空间，可改配：echo 'QODER_SA_KEY=sk-<your-sa-key>' >> ~/.dsh/.env
   # 若使用国内专有版（CN VPC），同时配置专有接入域名与 OpenAPI 换票网关：
   # echo 'QODERCN_VPC_ENDPOINT=https://<tenant>.vpc.qoder.com.cn' >> ~/.dsh/.env
   # echo 'QODERCN_VPC_OPENAPI_ENDPOINT=https://<tenant>-openapi.vpc.qoder.com.cn' >> ~/.dsh/.env
   chmod 600 ~/.dsh/.env
   ```

   > **免重启交互配置**：也可以不写 `~/.dsh/.env`，启动后直接点击左侧 `视频` 工作台右上角的连接状态胶囊（或执行 `/qoder-video auth pt-...`），按区域保存在 `~/.qoder-video/credentials.json`（权限 `0600`），立即生效。

4. **可选高级配置**：编辑 `~/.dsh/profiles/web/cordis.patch.yml`，按需覆盖区域网关、默认模型、分辨率或下载目录：

   ```yaml
   - id: qoder-video
     name: '@qoder-ai/dsh-qoder-video'
     config:
       region: auto                        # auto | global (qoder.com) | cn (qoder.cn)
       gatewayEnv: prod                    # prod | test
       # baseURL: https://api.qoder.com/api/v1/cloud
       # vpcEndpoint: https://<tenant>.vpc.qoder.com.cn
       # vpcOpenapiEndpoint: https://<tenant>-openapi.vpc.qoder.com.cn
       videoModel: video_happywan_prime    # video_happywan_prime | video_happywan | video_wan | video_wan_prime | auto
       # model: <director-id>              # 可选，仅在当前账号启用该模型时优先使用
       resolution: 720P                    # 720P | 1080P | 480P
       # outputDir: /Users/you/Movies/Qoder Video
   ```

   完整配置项定义见 [src/index.ts](src/index.ts) 中的 `Config`。

5. **重启 `dsh`**：在运行 `dsh web` 的终端按 `Ctrl+C` 后重新执行 `dsh web`（桌面客户端完全退出 `⌘Q` 后重开）。

---

## 使用指南

### 1. 独立一级应用 `视频`（Video Studio 工作台）

1. 打开 `dsh web` 或桌面客户端，点击左侧主导航栏的 **「视频」**（英文界面为 **`Video`**）进入独立工作台。
2. 在底部输入栏前置选择器中按需选择 **`VideoGen` 模型**（默认 `⚡HappyWan-Prime`）、**导演模型**（默认跟随当前账号的可用目录）、**分辨率**（`720P` / `1080P` / `480P`）、**画幅与帧率**（`16:9` / `9:16` / `1:1` · `24` / `30` / `60fps`）及 **Skills**（可勾选内置 `video-shotcraft` 或上传本地 `.zip` / `SKILL.md`）。
3. 点击 `📎 素材`、拖拽文件或直接 `⌘V` 粘贴截图/参考视频/音频（单次最多挂载 **24 个本地文件**、单文件最大 **500 MiB**），输入创意简报并发送。
4. 右侧检视屏可随时在 **「导演实况」**、**「成片预览」**（HTTP 206 流媒体即点即播，`F` 键全屏）与 **「逐帧精修」**（四轨时间线编辑并重渲染）之间切换。

发送前会重新查询当前账号可用的导演对话模型。新建任务未指定模型时，依次检查插件配置、`QODER_VIDEO_MODEL`、云端默认项和可用列表首项。修改、继续生成或重渲染时，除非手动切换导演，否则优先沿用云端会话的模型。

模型停用或下架时，工作台会保留草稿和附件。切换导演对话模型不会改变视频生成模型。如果云端已创建会话但拒绝了模型配置，可在原账号和工作区切换模型后重新发送相同简报和附件。工作台会核对首条消息和已挂载的文件，复用未发送的会话。提交期间切换账号、网关或工作区会中止后续请求。

如果发送结果或附件状态无法确认，请先查看原任务，避免重复生成。确认需要另建会话时，可在工作台选择「确认另建会话并发送」，或在原创建命令加上 `--restart-from <session_id>`，DSH 工具对应参数为 `restart_from`。原云端会话不会被取消。

如果「继续生成」未收到回执，请先核对原任务是否已经生成，避免重复执行。任务空闲且查不到原消息时，再次点击「继续生成」会提供确认选项。

- 设置未变时，确认后重试原请求。命令行可用 `/qoder-video resume <session_id> --retry-resume`，DSH 工具使用 `resume_only: true` 和 `retry_resume: true`。
- 若需切换导演、视频模型或技能，先选好新设置，再点击「继续生成」。出现提示后，选择「确认按新设置继续生成」会发送新请求。命令行先运行 `/qoder-video resume <session_id> --model <id>`，核对提示后再加 `--retry-with-changes`。DSH 工具在收到 `retry-resume-changed` 后，保留原指令、附件和刚选定的设置，使用 `resume_only: true` 和 `retry_with_changes: true`。

模型列表为空或加载失败时，可刷新或检查账号配置。遇到限流请稍后重试。若提示需要确认使用通用 Credits，请先在 Qoder 中确认付费，再重新提交。

### 2. 普通会话工具集与 HappyWan 黄金提示词公式

在普通 `dsh` 会话中，可直接让 DeepSeek 调用以下工具编排视频：

| 工具名 | 作用 |
|---|---|
| `video_create` | 提交分镜简报、画幅、分辨率、帧率、`VideoGen` 模型、工作区相对/绝对素材路径与 Skills；默认自动挂载主对话最新上传/粘贴的图片与文件（`use_chat_attachments: true`）；设 `wait: true` 时单次协同等待渲染完成并自动下载返回 `latestVideoPath`（可直接交给 `present` 展示交付卡片） |
| `video_status` | 查询实时阶段（`1/4`–`4/4`）、累计消耗 `creditsUsed`、镜头工序进度与已交付产物（支持 `wait_seconds` 单次等待，含流闪断自动续跑） |
| `video_revise` | 运行中默认以 `busy_mode: "steer"` 无损插话，传 `interrupt: true` 立即打断重调；传 `resume_only: true` 在原工程空闲时继续生成；已完成任务增量改片输出 `-v2.mp4`（支持 `wait: true`） |
| `video_download` | 流式断点续传下载单个（`file_id`）或全部成片 MP4、封面 PNG、逐帧清单与工程源码 ZIP 至 `~/Movies/Qoder Video/<session_id>/` 或会话工作区相对目录（支持 `force_retry: true`） |
| `video_list` | 列出当前空间最近创建的视频任务、状态、分辨率与消耗 Credits |
| `video_cancel` | 立即终止运行中的云端视频任务；传 `archive: true` 时同步归档云端会话并移出本地列表 |

使用 `HappyWan-Prime` / `HappyWan` 时，`video_create` 内置引导遵循 **HappyWan 黄金提示词公式**：

```text
[景别与单一清晰运镜轨迹] + [主体不可变材质/服饰特征或 [Image N] 角色绑定] + [核心动作与时间戳节拍] + [空间纵深与物理光影] + [镜头焦段质感] + Sound: [双引号口型台词 "..." + 具体物理环境音效 + 配乐或 no music]
```

对话示例：

```text
用 video_create 挂载当前目录下的 ./docs/hero.png 并启用 builtin:video-shotcraft，制作一支 12 秒 720P 16:9 产品发布短片，生成完成后下载到本地。
```

### 3. 斜杠命令 `/qoder-video`

| 命令 | 作用 |
|---|---|
| `/qoder-video` | 查看当前连接状态、区域网关、默认模型/分辨率与最近 5 条视频任务 |
| `/qoder-video create [--res 720P\|1080P\|480P] [--ratio 16:9\|9:16\|1:1] [--vmodel <id>] [--model <id>] [--restart-from <session_id>] [--asset <path>] [--shotcraft] <简报>` | 直接从命令行或输入框发起云端视频生成任务 |
| `/qoder-video status <session_id>` | 查看指定任务的四阶段进度、Credits 消耗与已交付文件 |
| `/qoder-video list [limit]` | 列出当前区域空间下的历史视频任务 |
| `/qoder-video revise <session_id> [--model <id>] [--interrupt\|--resume] [修改意见]` | 对运行中任务实时插话（加 `--interrupt` 立即打断转向），或对已完成成片发起增量改片 |
| `/qoder-video download <session_id> [dir]` | 下载成片 MP4、封面图与源码归档到本地 |
| `/qoder-video cancel <session_id> [--archive]` | 终止运行中的任务（加 `--archive` 同步归档移除） |
| `/qoder-video models [--refresh]` / `/qoder-video skills` | 列出当前可用的 `VideoGen` 模型、导演编排模型与 Skills（含 `builtin:video-shotcraft`） |
| `/qoder-video auth [verify\|clear\|<token> [baseURL]]` | 查看、在线校验、保存或清除 Qoder Cloud 凭据 |

---

## 本地开发与验证

单元测试与全链路集成测试**完全离线运行**（不访问外部公网、不消耗真实 Qoder Credits）：在本机启动模拟 Qoder Cloud 网关，完整覆盖 `client.js` 独立插槽零污染校验、离线演示模式与四轨工作台读写、云端 `Environment` + `Director Agent` + `video-shotcraft.zip` 自动托管、流式大文件暂存（`/api/qoder-video/stage`）、同名素材 `409` 自动递增后缀自愈、`:50057` 流闪断自动续跑（`[QODER_VIDEO_AUTO_RESUME]`）、运行中 `Steer` 与 `interrupt` 打断重调、HTTP `206 Partial Content` Range 流媒体传输、`video_download` 落盘及 `/qoder-video` 斜杠命令。

```bash
npm ci
npm run typecheck   # TypeScript 严格类型检查
npm test            # node --test 离线全链路单元测试与模拟网关集成测试
npm run build       # 编译 TypeScript 类型并打包 lib/index.js
npm pack            # 生成可由 dsh plugin add 直接安装的 .tgz 包
```

代码结构：

| 路径 | 职责 |
|---|---|
| `src/index.ts` | Cordis 插件入口：`Config` schema、DSH 凭据解析、HTTP 路由 / 工具集 / 斜杠命令挂载 |
| `src/video-core.ts` | 核心端云视频编排引擎（多实例隔离、双端与 CN VPC 网关路由、`qoder-video-agent:v11`、四阶段状态机、断流自愈、四轨工作台与 HTTP 206 流媒体实现） |
| `src/api-routes.ts` | `/api/qoder-video/{studio,rpc,media,stage}` 宿主同源鉴权路由桥 |
| `src/tools.ts` | 注册到 `ctx.tools` 的 6 个一等类型化视频工具（`video_create` / `status` / `revise` / `download` / `list` / `cancel`） |
| `src/command.ts` | `/qoder-video` 斜杠命令解析与交互 |
| `client.js` | `dsh` Web / 客户端左侧主导航 `视频` (`Video`) 入口与主题/语言实时同步容器 |
| `app.html` | 零外部依赖的 Qoder Video Studio 可视化工作台（四语种支持、流媒体放映厅、四轨逐帧编辑器） |
| `vendor/video-shotcraft.zip` | 内置 Apache-2.0 净室版 `video-shotcraft` 电影运镜与节奏缓动曲线 Skill |
| `cordis.patch.yml` | 插件安装时自动写入 `dsh` profile 的 bundle 配置 |
| `tests/` | 本地模拟云端网关（`mock-video-server.ts`）与离线全链路测试套件（`qoder-video.spec.ts`） |

---

## 成本、安全与清理

- **额度消耗**：每次云端视频生成、改片与四轨工作台重渲染都会调用 Qoder Cloud Agents 沙箱及 `VideoGen` / `ImageGen`，按实际消耗计扣 Qoder Credits（默认 `720P` 兼顾画质与生成成本；工作台顶栏与 `video_status` 均实时展示 `Credits` 用量）。
- **凭据安全**：推荐仅将 `QODER_PAT` 或 `QODER_SA_KEY` 保存在 `~/.dsh/.env`（`chmod 600`）或通过工作台保存至 `0600` 权限的 `~/.qoder-video/credentials.json`，切勿提交至代码仓库。所有流媒体播放与素材暂存均通过 `dsh` 本机鉴权路由 `/api/qoder-video/*` 代理，浏览器前端不接触原始令牌。
- **卸载与清理**：
  - 卸载插件：`dsh plugin --profile web remove @qoder-ai/dsh-qoder-video` 并重启 `dsh`。
  - 清理本地缓存与成片：按需删除 `~/.qoder-video/`（状态与工作台草稿）及 `~/Movies/Qoder Video/`（已下载的 MP4 与工程包）。

## 许可证

[MIT](LICENSE)
