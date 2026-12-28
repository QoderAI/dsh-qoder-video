# @qoder-ai/dsh-qoder-video

[![npm version](https://img.shields.io/npm/v/@qoder-ai/dsh-qoder-video)](https://www.npmjs.com/package/@qoder-ai/dsh-qoder-video)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

**Qoder Video 动态视频创作工坊**是一个面向 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)（`dsh`）的端云协同多镜头视频创作与精修插件。它将本机零外部依赖的 **React 19 Video Studio 独立工作台**与云端 **Qoder Cloud Agents** 托管的 `qoder-video-hyperframes` 导演沙箱无缝结合，在同一宿主进程中提供四个状态实时互通的创作入口：

- **🎬 独立一级应用 `视频`（`React 19 Video Studio`）**：通过 `client.js` 挂载于左侧主导航栏，提供交互式灵感样片画廊、富文本 `@素材` 引用编辑器、发送前 **`UserQuestion` 多维规格冲突防呆确认**、双栏影院级流媒体放映厅、全量无截断云端工序时间轴以及**四轨帧级时间线精修工作台**。
- **💬 主会话一等工具集（6 个 `video_*` 工具 + 内置 `video` Skill）**：在任意普通编码或文档会话中直接用自然语言调用 `video_create` / `video_status` / `video_revise` / `video_download` / `video_list` / `video_cancel`，自动解析当前会话 `workingDirectory` 下的相对路径素材、自动直传对话粘贴图片附件，并支持 `wait: true` 协同出片后联动 `present` 交付原生视频卡片。
- **⌨️ 斜杠命令 `/qoder-video`**：在 Web、桌面客户端或 CLI 终端快速完成创建、四阶段巡检、运行中插话/打断、断点续跑、模型目录刷新、凭据切换与成片下载。
- **🔒 同源流媒体与大文件高速桥（`/api/qoder-video/*`）**：运行在宿主机 `ctx.connection.fetch` 同源鉴权围栏内，支持单文件 **`500 MiB`** 零 Base64 膨胀流式素材直传、**SHA-256 跨会话秒传缓存**、阿里云 **`oss-accelerate` 全球传输加速**与 **HTTP `206 Partial Content` 边下边播**，浏览器全程不接触原始访问令牌。

![本机零 FFmpeg 轻量交互 × 云端多镜头并行导演沙箱](./docs/images/studio-hero-overview.svg)

| 宿主接入方式 | 本机多媒体依赖 | 云端视频生成模型矩阵 | 对话 / 预设污染度 | 区域与专有云支持 |
| :---: | :---: | :---: | :---: | :---: |
| **纯增量插件**（`cordis.patch.yml`） | **0 本地依赖**（免装 FFmpeg / Chromium / GPU 驱动） | **9 档模型**（`HappyWan-Prime` · `Seedance 2.5 / 2.0` · `Wan 3.0`）+ **4 镜并行滑窗** | **零污染**（不接管 `ctx.llm` 或原生对话预设） | **Global · CN SaaS · CN VPC Fail-Closed 隔离** |

---

## 目录

- [一、适用场景与创作入口选型](#一适用场景与创作入口选型)
- [二、能力全景地图与云端视频模型矩阵](#二能力全景地图与云端视频模型矩阵)
- [三、快速上手（安装、多源凭据、Video Studio 与主会话联动）](#三快速上手安装多源凭据video-studio-与主会话联动)
- [四、系统架构、配额边界与核心协议设计](#四系统架构配额边界与核心协议设计)
- [五、二次开发、质量门禁与发版指南](#五二次开发质量门禁与发版指南)
- [六、常见故障排查速查](#六常见故障排查速查)

---

## 一、适用场景与创作入口选型

### 1. 典型使用场景

- **多镜头叙事短片与广告TVC并发制作**：导演智能体（`Qoder Video Director`）将脚本拆解为 `3–8` 段短镜头，在同一轮内并发提交云端 **4 路 `VideoGen` 滑动窗口**并行渲染，配合 `acrossfade` 音频平滑衔接与 `-movflags +faststart` 流式封装，大幅缩短多镜成片等待时间。
- **前端工程与真实界面产品发布片（`builtin:video-shotcraft`）**：在本地项目会话中直接引用高清界面截图、品牌 SVG 标识与录屏片段，结合内置 Apache-2.0 净室版 `video-shotcraft` 镜头配方与 Remotion / HyperFrames 2.5D 运镜，产出高视口占比（`70%–84%`）的产品演示宣传片。
- **原片「锁拍不锁骨」换主体与配乐无损复用**：上传参考原视频与新角色/商品图进行主体替换时，导演自动锁定原片机位推拉节奏与卡点切镜，同时放开新主体的头身比例与材质结构（拒绝将潮玩/新角色强行塞入原片动物或人物骨骼），并通过 `ffmpeg -map 0:v:0 -map 1:a:0 -c:v copy` 无损保留原片高音质 BGM。
- **固定商品包装零变形运镜**：针对电商商品与带字包装图，内置 Python `PIL` 原图无损首帧合成 + `first_frame_to_video` 稳态推拉规范，杜绝重绘导致的商标与包装小字畸变。
- **渲染途中实时干预与四轨帧级精修**：云端生成期间无需重头再来，支持 **`Steer` 顺带微调**（`busy_mode: "steer"` 零打断排队注入）与 **`⚡ Interrupt` 打断重排**（立即取消耗时废镜并转向新指令）；成片交付后可在右侧 **四轨帧级工作台** 逐帧裁剪镜头、修改字卡文案或调整配乐音量，一键提交云端差量重渲染输出 `-v2.mp4` / `-v3.mp4`。
- **企业专有云（CN VPC）合规视频生产**：支持配置企业专属 `VPC_ENDPOINT` 与 `SA Key`（`sk-...`）服务账号换票，所有控制面请求、文件上传与流媒体代理均严格收敛在企业 VPC 闭环域名内，自动禁用外部公网样片源与公网 OSS 加速改写。

### 2. 四维创作入口对比与插件并存说明

| 入口维度 | 触发位置 | 核心优势 | 最佳适用场景 |
| --- | --- | --- | --- |
| **React 19 Video Studio**<br>（独立一级应用 `视频`） | 左侧主导航栏 `视频` / `Video` 图标 | 灵感样片悬停预览、`@素材` 结构化富文本编辑、后台静默预上传、`UserQuestion` 规格冲突确认、双栏影院放映厅、四轨帧级精修、未读红点提醒 | 沉浸式视觉创作、多版本审片对比、时间线逐帧微调 |
| **主会话 `video_*` 工具集**<br>（含内置 `video` Skill） | 任意普通 DSH 会话自然语言或 `/video` | 自动绑定会话 `workingDirectory` 解析相对路径（如 `./public/logo.svg`）、自动读取会话粘贴图片、`wait: true` 出片后直连 `present` 交付卡片 | 边写前端/文档代码边产出配套功能演示视频 |
| **斜杠命令 `/qoder-video`** | 聊天输入框或 CLI 终端 | 无需离开键盘或无需 LLM 推理即可精确传参创建、查看阶段、恢复中断任务、核验凭据与批量下载 | 命令行快速触发、多任务状态巡检、自动化运维排障 |
| **同源 HTTP 媒体网关**<br>（`/api/qoder-video/*`） | 宿主机 `ctx.connection.fetch` 内部路由 | `500 MiB` 流式二进制上传、HTTP `206` Range 拖动预览、`401/403` 过期签名自动续签、`oss-accelerate` 加速回退 | 为 Studio 与播放器提供零令牌泄漏的高速数据通道 |

> **同 Profile 零冲突并存**：与接管 `ctx.llm` 和 `AgentFactory` 的对话驱动插件不同，`@qoder-ai/dsh-qoder-video` **不注册任何 `ctx.llm` 模型供应商，也不修改 DSH 原有对话预设**。你可以将它与 DeepSeek 原版预设、`@qoder-ai/dsh-agent-qoder-cloud-agents` 或 `@qoder-ai/dsh-qoder-cloud-agents` 安装在**同一个 DSH Profile** 中协同使用。

---

## 二、能力全景地图与云端视频模型矩阵

![能力全景地图：dsh-qoder-video 四维创作入口与 DSH 宿主协同](./docs/images/capability-map.svg)

### 1. 核心能力矩阵

| 能力域 | 具体能力 | 实现机制与技术指标 |
| --- | --- | --- |
| **交互创作与防呆确认** | React 19 工作台 · 乐观秒开 · `UserQuestion` 多维规格冲突确认 | 点击发送前自动检测提示词中的**时长、分辨率、画幅、帧率、模型名**是否与底部工具栏所选规格冲突，弹出交互式确认卡片对齐后再扣费投递；确认后毫秒级乐观切入会话视图 |
| **素材暂存与秒传缓存** | 流式二进制直传 · 后台预上传 · SHA-256 `file_id` 复用 | 选入或粘贴本地素材后立即经 `/api/qoder-video/stage` 流式落盘并触发 `video_preupload_assets` 后台预传；按 `(账号作用域, 文件内容 SHA-256, 字节数)` 持久化缓存云端 `file_id`，跨任务复用零重复上传，远端过期返回 `400/404` 时自动驱逐重传 |
| **多模态并行导演沙箱** | `qoder-video-hyperframes` 环境 + `Qoder Video Director` 智能体 | 云端容器预装 `ffmpeg`、`chromium`、`fonts-noto-cjk`、`python3-pil`、`numpy` 与 `hyperframes`；支持 `4` 镜并发滑动窗口、一镜到底连贯长镜头识别与原片锁拍换主体 |
| **全量工序与实时干预** | 全量无截断工序流 · `Steer` 微调 · `⚡ Interrupt` 打断 · `:50057` 自愈 | 移除早期 120 条事件截断上限，完整保留并自动回补长耗时任务的每一条思考与工具轨迹；后台完成任务侧栏显示未读徽标（查看后 `mark_read` 自动消点）；上游流闪断每轮自动幂等续跑最多 `2` 次 |
| **全球加速流播与落盘** | HTTP `206` Range 即点即播 · `oss-accelerate` · 原子无覆盖下载 | 公网 SaaS 环境自动将阿里云区域 OSS 预签名地址改写至 `<bucket>.oss-accelerate.aliyuncs.com`（未开通桶遇到 `400/403` 自动回退区域域名并写入 `10 分钟` 负缓存）；本地下载支持 `ETag If-Range` 断点续传与 `wx` 独占文件锁防覆盖 |
| **账号并发与草稿隐私** | `AsyncLocalStorage` 凭据快照 · 未发送草稿私有保护 · 幂等重试确认 | 每次工具/RPC 调用在入口绑定独立账号与网关快照，杜绝并发切号跨空间串号；云端拒绝模型或网络超时未收到回执时保留本地私有草稿，通过 `restart_from` / `retry_resume` / `retry_with_changes` 二次确认防止重复计费 |

### 2. 云端 `VideoGen` 视频生成模型矩阵（9 档可选）

| 模型 ID（`video_model`） | 界面名称 | 单镜常规时长 | `reference_to_video` 多模态参考上限 | 适用场景与特点 |
| --- | --- | :---: | --- | --- |
| `video_happywan_prime` | **⚡ HappyWan-Prime**（默认） | `2–45s` | 最多 **70 路**（`50` 图 + `10` 视频 + `10` 音频） | 默认主力全模态高速模型，兼顾多角色参考一致性、双引号原生口型台词同步与出片速度 |
| `video_happywan` | **HappyWan** | `2–45s` | 最多 **70 路**（`50` 图 + `10` 视频 + `10` 音频） | 标准全模态视频模型，适合复杂光影叙事、原片局部续写与音画同步镜头 |
| `video_seedance_25` | **Seedance 2.5** | `2–30s` | 最多 **20 路**（`10` 图 + `5` 视频 + `5` 音频） | 新一代高动态表现力与大幅度肢体运动生成模型，适合舞蹈、运动跟拍与电影感运镜 |
| `video_seedance_25_flash` | **⚡ Seedance 2.5 Flash** | `2–30s` | 最多 **20 路**（`10` 图 + `5` 视频 + `5` 音频） | `Seedance 2.5` 极速推理档位，适合快速分镜打样与高频迭代 |
| `video_seedance_20` | **Seedance 2.0** | `2–30s` | 最多 **20 路**（`10` 图 + `5` 视频 + `5` 音频） | 稳定均衡的动态视频生成模型，适合角色叙事与多镜节奏混剪 |
| `video_seedance_20_fast` | **⚡ Seedance 2.0 Fast** | `2–30s` | 最多 **20 路**（`10` 图 + `5` 视频 + `5` 音频） | `Seedance 2.0` 加速推理版本，缩短单镜排队与采样耗时 |
| `video_seedance_20_mini` | **Seedance 2.0 Mini** | `2–30s` | 最多 **20 路**（`10` 图 + `5` 视频 + `5` 音频） | 轻量高性价比档位，适合草稿预演、空镜填充与大批量测试 |
| `video_wan` | **Wan 3.0** | 按镜头自适应 | 图生 / 首尾帧 / 文生视频 | 经典万相 3.0 电影质感模型，适合写实空镜、氛围光影与稳态镜头 |
| `video_wan_prime` | **⚡ Wan 3.0-Prime** | 按镜头自适应 | 图生 / 首尾帧 / 文生视频 | 万相 3.0 高速通道，兼顾写实画质与更快吞吐 |
| `auto` | **Auto（导演自适应）** | 按剧本自适应 | 随所选底层模型变化 | 交由云端导演根据实拍、UI 动效或混剪题材自动决策生成与合成路径 |

---

## 三、快速上手（安装、多源凭据、Video Studio 与主会话联动）

### 1. 环境前置要求

- **Node.js**：`>=22.0.0`（支持 Node 22 LTS 至 Node 26+）
- **DeepSeek Harness（`dsh`）**：`>=0.2.0-0 <0.4.0`（推荐 `0.3.0-rc.4`，可通过 `dsh --version` 查看）
- **Qoder 访问凭据**（二选一；未配置凭据时可直接在**本地离线演示模式**下体验完整 React 19 工作台与四轨精修时间线）：
  - **个人访问令牌（PAT）**：在 [Qoder 国际版](https://qoder.com) 或 [Qoder 国内版](https://qoder.cn) 的 **Personal Access Tokens** 页面创建，形如 `pt-...`；
  - **服务账号密钥（SA Key）**：企业空间服务密钥，形如 `sk-...`，插件自动完成工作空间令牌置换。

### 2. 安装插件（三种方式任选其一）

#### 方式 A：在 DSH Web / 桌面客户端界面安装（推荐）

1. 打开 DeepSeek Harness Web 页面或 macOS / Windows 桌面客户端；
2. 进入左下角 **「设置」→「插件」→「安装插件」**；
3. 输入 npm 包名 **`@qoder-ai/dsh-qoder-video`**（或填入从 [GitHub Releases](https://github.com/QoderAI/dsh-qoder-video/releases) 下载的 `.tgz` 本机绝对路径）；
4. 重启 `dsh` 服务或客户端后，左侧主导航栏即出现 **「视频」（`Video`）** 入口。

#### 方式 B：通过 `dsh plugin` CLI 安装

```bash
dsh plugin --profile web add @qoder-ai/dsh-qoder-video@latest
```

#### 方式 C：从源码克隆离线打包 `.tgz` 安装（零外部运行时 npm 依赖）

`npm pack` 会自动编译 TypeScript 后端并将 React 19 工作台与 Tailwind CSS 内联打包进单文件 `app.html`，产出的 `.tgz` **不包含任何运行时第三方 `dependencies`**，支持纯内网离线安装：

```bash
git clone https://github.com/QoderAI/dsh-qoder-video.git
cd dsh-qoder-video
npm ci
npm pack

mkdir -p ~/dsh-plugins
cp qoder-ai-dsh-qoder-video-*.tgz ~/dsh-plugins/
dsh plugin --profile web add ~/dsh-plugins/qoder-ai-dsh-qoder-video-0.2.0.tgz
```

### 3. 配置访问凭据（SaaS 国际版 / 国内版 / 企业专有云 CN VPC）

插件按以下优先级解析凭据：`~/.qoder-video/credentials.json`（工作台交互保存） → `~/.dsh/.env` / 进程环境变量 → `dsh-credentials` 凭据存储：

| 环境变量 | 必填 | 默认值 | 说明 |
| --- | :---: | --- | --- |
| `QODER_PAT` / `QODER_PERSONAL_ACCESS_TOKEN` | 二选一 | — | 个人访问令牌（`pt-...`），可与 Qoder 其他 DSH 插件共用同一变量 |
| `QODER_SA_KEY` | 二选一 | — | 企业空间服务账号密钥（`sk-...`），自动置换工作空间访问令牌 |
| `QODER_VIDEO_REGION` | 否 | `auto` | `auto` / `global`（`api.qoder.com`） / `cn`（`api.qoder.com.cn`） |
| `QODER_CLOUD_AGENTS_BASE_URL` | 否 | 按区域自动选择 | 显式覆盖云端控制面地址 |
| `QODERCN_VPC_ENDPOINT` | 专有云必填 | — | 国内专有云租户地址（如 `https://<tenant>.vpc.qoder.com.cn`），自动开启 Fail-Closed 专有云隔离 |
| `QODERCN_VPC_OPENAPI_ENDPOINT` | 专有云选填 | 自动派生 `<tenant>-openapi.*` | 专有云 SA Key 换票网关地址 |
| `QODER_VIDEO_OSS_ACCELERATE` | 否 | `1`（开启） | 设为 `0` 可关闭公网阿里云 `oss-accelerate.aliyuncs.com` 流媒体与下载加速 |

写入 `~/.dsh/.env` 示例：

```bash
mkdir -p ~/.dsh
cat >> ~/.dsh/.env <<'EOF'
QODER_PAT=pt-<your-personal-access-token>
EOF
chmod 600 ~/.dsh/.env
```

> **免重启交互配置**：启动 `dsh` 后，也可直接点击左侧 **「视频」** 工作台左下角的账号连接胶囊（或执行 `/qoder-video auth pt-...`），凭据将以 `0600` 权限持久化至 `~/.qoder-video/credentials.json` 并即时刷新模型目录。

如需在 `~/.dsh/profiles/web/cordis.patch.yml` 中固定默认视频模型、分辨率或下载目录：

```yaml
- id: qoder-video
  name: '@qoder-ai/dsh-qoder-video'
  config:
    region: auto                        # auto | global | cn
    gatewayEnv: prod                    # prod | test
    videoModel: video_happywan_prime    # 见上方 9 档模型 ID（如 video_seedance_25）
    resolution: 720P                    # 720P | 1080P | 480P
    # outputDir: /Users/you/Movies/Qoder Video
```

### 4. 四维入口日常使用指南

#### （1）独立一级应用 `视频`（React 19 Video Studio）

1. **灵感样片预览与一键套用**：首页展示多题材精选样片（支持悬停进度条拖动预览与有声试看）；点击「做同款」自动填入导演级分镜提示词、画幅规格与内置参考素材（`sample:<filename>:<alias>`），同时完整保留你已挂载的本地文件。
2. **挂载素材与 `@素材` 引用**：点击 `+`、拖入文件或直接 `⌘V` 粘贴图片/视频/音频（单次最多 **24 个**，单文件 **≤ 500 MiB**），在输入框输入 `@` 即可精确绑定参考图或原视频角色；素材选入瞬间自动在后台完成预上传与 SHA-256 缓存。
3. **规格冲突交互确认（`UserQuestion`）**：若提示词写明「拍一支 30 秒 1080P 竖屏短片」而工具栏当前停留在 `16:9 · 720P · Auto`，点击发送会先弹出结构化规格确认卡片，确认采用提示词规格或保留当前设置后再正式创建云端任务。
4. **双栏影院放映厅与四轨逐帧精修**：右侧面板支持在 **「导演实况」**（实时追踪每一步工具输入输出）、**「成片预览」**（HTTP 206 Range 秒开拖动、`F` 键全屏、一键保存或打开本地文件夹）与 **「逐帧精修」**（分镜画面轨 / 字卡字幕轨 / 配乐轨 / 音效轨裁剪、分割 `S`、复制 `⌘D`、撤销 `⌘Z` 并差量重渲染）之间无缝切换。
5. **异常恢复与防重复扣费保护**：
   - 导演模型或视频模型在当前账号不可用时，报错横幅提供**原地一键切换可用模型**按钮，自动保留全部未发送草稿与已挂载附件；
   - 若网络闪断导致无法确认首条消息或「继续生成」是否已被云端接收，工作台会阻止盲目重发，并在核实原任务空闲后提供 **「复制到新草稿 / 确认另建会话发送」**（`restart_from`）或 **「确认重试继续生成」**（`retry_resume` / `retry_with_changes`）。

#### （2）普通主会话 `video_*` 工具集与 HappyWan 黄金提示词公式

在任意 `dsh` 主会话中，模型可直接调用以下 6 个类型化工具：

| 工具名 | 核心职责与主会话增强特性 |
| --- | --- |
| `video_create` | 提交剧本、画幅（`16:9` / `9:16` / `1:1`）、分辨率（`720P` / `1080P` / `480P`）、帧率（`24` / `30` / `60`）、`video_model`、素材与 Skills；默认开启 `use_chat_attachments: true` 自动直传会话最新图片/文件附件，自动按当前会话 `workingDirectory` 解析相对路径；设 `wait: true` 时单次等待出片并自动下载返回 `latestVideoPath` |
| `video_status` | 查询四阶段进度（`1/4`–`4/4`）、累计消耗 `creditsUsed`、全量工序摘要与产物列表；支持 `wait_seconds` 协同轮询与 `:50057` 流中断自动续跑 |
| `video_revise` | 运行中默认 `busy_mode: "steer"` 零打断插话微调，设 `interrupt: true` 立即取消当前镜头并重排；设 `resume_only: true` 在原工程空闲时复用已有镜头继续出片；已完成任务增量改片输出 `-v2.mp4` |
| `video_download` | 支持按 `file_id` 单个下载或全量下载成片 MP4、封面 PNG、`*-workbench.json` 帧清单与源码 ZIP 至 `~/Movies/Qoder Video/<session_id>/` 或工作区指定目录（含 `ETag` 断点续传与防覆盖保护） |
| `video_list` | 列出当前账号与区域作用域下的历史视频任务、状态、规格与累计 `Credits` |
| `video_cancel` | 立即终止运行中的云端渲染；设 `archive: true` 时同步归档云端会话并移出本地历史（遇到 `cancel-pending` 自动持续轮询直至安全停机） |

内置 `video` Skill 为 `HappyWan-Prime` / `Seedance 2.5` 提供结构化运镜提示词公式：

```text
[景别与单一清晰运镜轨迹] + [主体不可变材质/服饰特征或 [Image N] 角色锚定] + [核心动作与时间戳节拍] + [空间纵深与物理光影] + [镜头焦段质感] + Sound: [双引号口型台词 "..." + 具体物理环境音效 + 配乐或 no music]
```

#### （3）斜杠命令 `/qoder-video` 速查

| 命令 | 触发动作与行为说明 |
| --- | --- |
| `/qoder-video` | 查看当前连接状态、区域/VPC 网关、默认模型与最近 5 条任务概览 |
| `/qoder-video create [--res 720P\|1080P\|480P] [--ratio 16:9\|9:16\|1:1] [--vmodel <id>] [--model <id>] [--restart-from <id>] [--asset <path>] [--shotcraft] <剧本>` | 直接从输入框或 CLI 发起云端视频创作任务 |
| `/qoder-video status <session_id>` / `/qoder-video list [limit]` | 查询指定任务实时进度与产物，或列出当前空间历史任务 |
| `/qoder-video revise <session_id> [--vmodel <id>] [--model <id>] [--interrupt] <修改指令>` | 对运行中任务实时插话 / 打断重调，或对已交付成片发起增量改片 |
| `/qoder-video resume <session_id> [--vmodel <id>] [--model <id>] [--retry-resume\|--retry-with-changes]` | 恢复中断或失败的原工程，复用 `/data/work` 已生成镜头补齐成片 |
| `/qoder-video download <session_id> [dir] [--file <file_id>] [--retry]` | 断点续传下载全部或指定 `file_id` 产物到本地目录 |
| `/qoder-video cancel <session_id> [--archive]` | 停止运行中任务（加 `--archive` 同步归档云端会话） |
| `/qoder-video models [--refresh]` / `/qoder-video skills` | 查看当前账号可用的 `VideoGen` 模型、导演编排模型与已安装 Skills |
| `/qoder-video auth [verify\|clear\|<token> [baseURL]]` | 查看、在线核验、更新或清除 Qoder 访问凭据 |

---

## 四、系统架构、配额边界与核心协议设计

![系统分层架构：DSH 同源交互层 × VideoCore 状态引擎 × 云端导演沙箱](./docs/images/architecture-overview.svg)

### 1. 三层架构边界

1. **同源前端与多入口接入层（`client.js` + `app.html` + `src/tools.ts` + `src/command.ts`）**
   - `client.js` 仅在 DSH Web / 桌面壳注册 `sidebar.panellist`（`order: 16`）与独立主视图插槽，实时同步宿主机深浅色主题家族与多语种（简中 / 繁中 / 英文 / 韩文），不向普通聊天窗口注入任何多余 DOM。
   - `app.html` 由 React 19、`@qoder-space/design-system`、结构化富文本内核 `EditorCore` 与本地自包含图标集 `src/qoder-icon` 单文件编译而成，通过同源 `/api/qoder-video/rpc` 与后端通信。
2. **本机 `VideoCore` 状态编排与媒体流网关层（`src/video-core.ts` + `src/api-routes.ts` + `src/media-transfer.ts`）**
   - 在 `ctx.connection.fetch` 宿主机鉴权围栏内挂载 5 条同源路由：`/api/qoder-video/studio`（工作台 HTML）、`/api/qoder-video/rpc`（16 个工作台 JSON RPC 动作）、`/api/qoder-video/stage`（流式二进制素材暂存）、`/api/qoder-video/samples`（本地内置 WebP 封面及按需缓存的灵感样片 Range 流）与 `/api/qoder-video/media`（HMAC 签名保护的云端产物 Range 代理）。
   - 使用 `AsyncLocalStorage` 将每一次工具或 RPC 执行严格绑定至发起瞬间的 `(profile_key, base_url, account_scope)` 快照；即使后台下载或慢速上传期间用户在界面切换了新账号或新网关，进行中的操作也绝不会使用新账号凭据越权签名或跨空间挂载。
3. **云端导演控制面与 `qoder-video-hyperframes` 渲染沙箱层**
   - 按账号空间自动创建并复用预装多媒体工具链的 `qoder-video-hyperframes` 容器环境、内置反静态幻灯片审美红线的 `Qoder Video Director` 智能体以及 `builtin:video-shotcraft` Skill。
   - 通过 `DeliverArtifacts` 统一交付主成片 MP4、首帧封面 PNG、`<slug>-workbench.json` 四轨逐帧时间线工程清单及完整源码归档 ZIP。

### 2. 全链路创作、并行渲染与 HTTP 206 流播时序

![视频创作、并行生成与 HTTP 206 流式播放全链路时序](./docs/images/render-stream-lifecycle.svg)

- **后台预上传与 SHA-256 跨会话秒传缓存**：浏览器通过 `POST /api/qoder-video/stage?name=<filename>` 直接传输原始二进制流（避免 Base64 体积膨胀 33% 与 JSON 序列化内存峰值），落盘后立即触发 `video_preupload_assets`。`prepareFiles` 以固定分块异步计算文件 `SHA-256` 并校验读取期间文件未发生变更，命中 `state-*.json` 中当前账号作用域的 `uploaded_files` 缓存时直接复用 `file_id`（`0` 字节重传）；若远端文件过期导致 `POST /sessions` 或 `POST /sessions/{id}/resources` 返回 `400/404`，自动驱逐失效缓存键并透明重传一次。
- **回执核验幂等投递与未发送草稿保护**：创建会话或断点恢复遇到 HTTP `5xx` / 网络超时后，引擎绝不盲目重发 `user.message`（防止云端实际已入队导致双倍扣费），而是先分页核验远端会话事件流与已挂载 `/data/inputs/*` 清单：已入队则直接转入进度跟踪；未入队则将简报保存在仅原账号可见的本地私有草稿中，支持原地切换模型复用该空会话或经 `restart_from` 显式确认另建会话。
- **阿里云 `oss-accelerate` 全球传输加速与 `401/403` 无感续签**：`media-transfer.ts` 在非 VPC 公网模式下自动识别 `*.oss-<region>.aliyuncs.com` 预签名链接（自动跳过内网 `-internal` / `-vpc` 域名及绑定了 `Host` 签名头的 OSS V4 链接），优先走 `<bucket>.oss-accelerate.aliyuncs.com` 传输 Range 字节流；若目标存储桶未开启传输加速返回 `400/403`，立即无缝回退原区域域名并记录 `10 分钟` 桶级负缓存；若预签名 URL 过期返回 `401/403`，`openMedia` 在服务端内部自动重新调用 `video_presign` 换取新签名连接，前端 `<video>` 拖动播放全程无感知。
- **专有云（CN VPC）Fail-Closed 闭环路由**：`src/vpc-endpoint.ts` 在检测到 `QODERCN_VPC_ENDPOINT` 或 `VPC_ENDPOINT` 时强制启用专有云闭环模式：仅允许 HTTPS 协议（本地回环测试除外），优先路由 `<tenant>-api.vpc.qoder.com.cn` 与 `<tenant>-openapi.vpc.qoder.com.cn`，拒绝任何跨租户或指向公网 `api.qoder.com` 的 `base_url` 覆盖（返回 `video/vpc-mismatch`），同时禁用公网灵感样片远程代理与 `oss-accelerate` 域名改写，状态独立落盘至 `state-vpc-<hash>.json`。

### 3. 确切配额与工程限制速查（单条 vs 累计）

| 限制维度 | 确切数值 | 作用域（单条 / 累计） | 超限行为与代码路径依据 |
| --- | :---: | --- | --- |
| **本地挂载素材体积** | **`500 MiB`**（`524,288,000 Bytes`） | **单文件**上限 | `/api/qoder-video/stage` 流式计数超限立即中断写入并返回 HTTP `413`（[`src/video-core.ts`](./src/video-core.ts) `MAX_ASSET_BYTES`） |
| **单次提交挂载素材数** | **`24 个`** | **单次创建 / 改片**累计上限 | Studio 前端与 `video-core` 入口双重拦截（`MAX_ASSETS_PER_JOB = 24`） |
| **自定义 Skill 包体积与数量** | **`50 MiB`** / **`20 个`** | **单 Skill 包** `50 MiB` · **单任务启用**最多 `20 个` | 上传前校验归档字节数与目录总和（`MAX_SKILL_BYTES` / `MAX_SKILLS_PER_JOB`） |
| **用户创意简报 / 修改指令长度** | **`8,000 字符`** | **单次提交**文本上限 | 在分配云端 Environment / Session 之前提前拦截，零无效资源创建 |
| **目标成片时长范围** | **`3s – 180s`**（未指定默认 **`15s`**） | **单支成片**目标总时长 | 原片主体替换场景自动省略 `15s` 默认值以严格对齐原片真实时长 |
| **`VideoGen` 云端并行窗口** | **`4 路`** | **单会话同一时刻**并发渲染窗口 | 超出 `4` 路的镜头由沙箱自动排队接续渲染，阶段文案实时展示「并行 X 镜，排队 Y 镜」 |
| **多模态参考素材上限** | **`70 路`**（HappyWan） / **`20 路`**（Seedance） | **单次 `VideoGen` 调用**累计上限 | HappyWan：`50 图 + 10 视频 + 10 音频`；Seedance 2.5 / 2.0：`10 图 + 5 视频 + 5 音频` |
| **瞬时断流自动续跑次数** | **`2 次`** | **单轮用户提交（每 Turn）**上限 | 仅针对 `:50057` / `stream_interrupted` 等瞬时传输错误自动投递 `[QODER_VIDEO_AUTO_RESUME]` |
| **工序时间轴保留长度** | **无上限（`100%` 全量）** | **单会话全生命周期**累计 | `transcript_full: true` 全量保留；遇到旧版 `>=120` 条截断缓存时自动回源云端补齐 |
| **下载停滞看门狗超时** | **`35 秒`**（可由环境变量覆盖） | **单文件活跃传输期**（不含排队等待） | 超过 `35s` 无新字节到达判定停滞，支持 `ETag If-Range` 断点续传恢复（[`src/media-transfer.ts`](./src/media-transfer.ts)） |

---

## 五、二次开发、质量门禁与发版指南

### 1. 源码目录与模块职责

| 路径 | 核心职责 |
| --- | --- |
| [`cordis.patch.yml`](./cordis.patch.yml) / [`locale/`](./locale) | DSH 插件声明式挂载补丁与插件管理器中英文元数据清单 |
| [`src/index.ts`](./src/index.ts) / [`src/constants.ts`](./src/constants.ts) | Cordis 插件主入口：配置 Schema、多源凭据桥接、5 条同源 HTTP 路由、6 个主会话工具、内置 `video` Skill 与 `/qoder-video` 命令注册 |
| [`src/video-core.ts`](./src/video-core.ts) | 核心状态与云端编排引擎：9 档 `VideoGen` 模型调度、原片锁拍换主体规则、SHA-256 秒传缓存、回执幂等对账、`:50057` 自动续跑、全量工序合成、未读状态机与四轨工作台导出 |
| [`src/media-transfer.ts`](./src/media-transfer.ts) | HTTP `206` Range 流式代理、`401/403` 预签名自动续签、阿里云 `oss-accelerate` 改写与负缓存回退、`ETag If-Range` 断点续传与 `wx` 原子无覆盖落盘 |
| [`src/vpc-endpoint.ts`](./src/vpc-endpoint.ts) | 国内专有云（CN VPC）域名解析、`<tenant>-api` / `<tenant>-openapi` 派生与 Fail-Closed 边界校验 |
| [`src/api-routes.ts`](./src/api-routes.ts) | `/api/qoder-video/{studio,rpc,stage,samples,media}` 宿主机 Web Fetch 路由适配层 |
| [`src/tools.ts`](./src/tools.ts) / [`src/skill.ts`](./src/skill.ts) / [`src/command.ts`](./src/command.ts) | 主会话 6 个类型化工具（含 `workingDirectory` 相对路径与对话附件直通）、内置 `video` 运镜编排 Skill 与 `/qoder-video` 命令处理器 |
| [`src/ui/`](./src/ui) | React 19 Video Studio 工作台源码（`VideoStudio`、`VideoHome`、`VideoComposer`、`VideoConversation`、`VideoCinema`、`VideoOutputs`、`StudioErrorBanner`、`promptSpecConflicts`、`mcpBridge`） |
| [`src/design-system/`](./src/design-system) / [`src/editor-core/`](./src/editor-core) / [`src/qoder-icon/`](./src/qoder-icon) | 自包含开源设计系统组件（含 `UserQuestion` 交互确认卡）、结构化 `@素材` 富文本编辑内核与零内网依赖矢量图标集 |
| [`assets/samples/`](./assets/samples) / [`vendor/video-shotcraft.zip`](./vendor/video-shotcraft.zip) | 47 张内置灵感样片高帧封面图与 Apache-2.0 净室版 `video-shotcraft` 运镜 Skill 归档包 |
| [`scripts/bundle.mts`](./scripts/bundle.mts) | 双阶段构建管线：`esbuild` 打包 Node ESM `lib/index.js`，以及 Tailwind CSS v4 + React 19 单文件内联生成 `app.html` |
| [`tests/`](./tests) | 模拟云端网关（`mock-video-server.ts`）、后端全链路与并发安全测试（`qoder-video.spec.ts`、`submission.spec.ts`）及真实无头 Chrome React UI 交互测试（`studio.spec.ts`），共 **110 项离线确定性用例** |

### 2. 本地开发、构建与必过质量门禁

任何代码、UI 或文档改动在提交前必须通过以下全部检查（全程离线运行，不消耗真实 Qoder Credits）：

```bash
# 1. 安装公网 registry.npmjs.org 严格锁定依赖（零内网私有源依赖）
npm ci

# 2. 后端与 React 19 前端双工程 TypeScript 严格类型检查
npm run typecheck

# 3. 编译产物（生成 lib/index.js 与单文件内联 app.html）
npm run build

# 4. 运行全量 110 项单元、模拟网关与无头 Chrome Studio UI 集成测试（兼容 Node 22+ 与 Node 26+）
npm test

# 5. 校验离线发版包内容（确认零运行时外部 npm 依赖）
npm pack --dry-run
```

本地隔离 `DSH_HOME` 实测验收（不污染个人 `~/.dsh` 日常环境）：

```bash
npm pack
export DSH_HOME="$(mktemp -d /tmp/dsh-video-verify-XXXXXX)"
dsh plugin --profile web add "$PWD/qoder-ai-dsh-qoder-video-0.2.0.tgz"
dsh --profile web --port 3280 --no-open
```

---

## 六、常见故障排查速查

| 现象 / 报错信息 | 根因定位 | 处理方式 |
| --- | --- | --- |
| 工作台左下角显示 `本地演示`（`Demo Mode`） | 尚未配置 `QODER_PAT` / `QODER_SA_KEY`，插件自动处于离线体验模式 | 点击工作台左下角账号连接胶囊直接填入 `pt-...` 保存，或写入 `~/.dsh/.env` 后重启 `dsh` |
| 发送时弹出「确认视频时长 / 确认生成规格」卡片 | 提示词文本中提及的时长、分辨率、画幅、帧率或模型与底部工具栏当前选项不一致 | 在 `UserQuestion` 卡片中点选期望规格并点击「确认并发送」（防止误选规格浪费 Credits） |
| 报错横幅提示导演模型或视频模型在当前账号不可用 | 历史任务记录的模型在当前空间已停用，或所选模型未对当前账号开放 | 直接在报错横幅的下拉选择器中切换可用模型重发；未发送草稿与已挂载素材会自动完整保留 |
| 提示 `请先核对原任务状态，确认需要另建会话后再发送` | 上一次请求遇到网络中断且无法证明网关未入队，防重发保护生效 | 先打开对应历史任务检查是否已在生成；确认未生成后点击横幅按钮另建会话或传 `restart_from` |
| 报 `video/vpc-mismatch` 或专有云下无法加载远程样片视频 | 配置了 `QODERCN_VPC_ENDPOINT` 后尝试连接非当前租户的公网 `base_url` | 专有云遵循 Fail-Closed 安全隔离：请使用同租户 VPC 网关令牌，且专有云默认禁止连接外部公网样片 OSS |
| 修改 `~/.dsh/.env` 或重新安装 `.tgz` 后未生效 | 仅刷新了浏览器标签页，后台 `dsh web` 进程仍加载旧实例 | 重启后台 `dsh web` 进程（桌面客户端完全退出 `⌘Q` 后重开） |

---

## 许可证

[MIT](./LICENSE)
