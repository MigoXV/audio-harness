# Audio Harness

Audio Harness 是一个面向实时语音推理的异步编排服务。它把推理引擎、语音工作流、语音智能体配置和协议接入拆成独立边界，通过 OpenAI Realtime WebSocket、WebRTC 与 aha-grpc 提供数据面。

当前版本采用全新的数据库基线，不兼容旧版 Pipeline、Stage Workflow 或历史业务数据。

Web 控制台使用 `@eacsu/mina-ui`，默认采用白垣浅色主题。点击顶栏主题按钮可切换到苍渊深色主题，右键或按 Shift+F10 可跟随系统。组件、共享变量和原型入口见 [UI 与 Figma 同步说明](docs/ui-figma-sync.md)。

## 核心设计

系统围绕五个明确对象组织：

1. `EngineAsset` 描述一个可连接的推理引擎；发布时会生成不可变 `EngineSnapshot`。
2. `AudioWorkflow` 只描述 PCM、VAD、语音片段和 ASR 转写之间的类型化 DAG。
3. `VoiceAgentProfile` 在已发布的语音工作流之上绑定 Responses、TTS、工具和对话策略。
4. `AgentBackendAsset` 描述一个远端智能体运行服务；首个适配器是 DSH Web v1。
5. `RealtimeModelCatalog` 将已发布的语音工作流和语音智能体直接作为 Realtime model 暴露，名称就是资源 Slug。

```text
HTTP 控制面
    │
    ├── EngineCatalog ───────────────┐
    ├── AudioWorkflowService         │
    ├── VoiceAgentService            ├── InferencerPool
    ├── AgentBackendCatalog          │       │
    └── RealtimeModelCatalog         │       │
                                      │       └── 不可变引擎快照租约
Realtime / WebRTC / aha-grpc 数据面 ───────────┘
```

协议层不读取数据库、不解析业务图，也不负责创建推理客户端。进程组合根在启动时装配服务；会话只持有活动工作流快照、容量租约和有界队列。

## 类型化语音 DAG

内置节点类型包括：

| 节点 | 输入 | 输出 | 引擎 API |
| --- | --- | --- | --- |
| 自动增益控制 | `pcm_chunk` | `pcm_chunk` | 无（本地实时处理） |
| Streaming Denoise | `pcm_chunk` | `vad_audio_chunk`（仅物理 VAD） | `ux_denoise` |
| Physical VAD | `audio: pcm_chunk` 或 `detection_audio: vad_audio_chunk`（互斥） | `audio_segment`、`speech_started`、`speech_stopped` | `ux_vad` |
| Semantic VAD | `audio_segment` | `audio_segment`、`speech_stopped`、`transcription` | `ux_vad` |
| ASR | `audio_segment` | `transcription` | `ux_speech` 或 `aha_realtime_asr` |
| Speaker Diarization | `audio_segment` | `diarization_segment`、`diarization_local_result` | `ux_speaker_diarization` |
| Streaming Speaker Diarization | `pcm_chunk` ＋ `audio_segment`（均必需） | `diarization_segment`、`diarization_local_result`、`diarization_cluster_result` | `ux_speaker_diarization_duplex` |
| Speaker Clustering | `diarization_segment` | `diarization_cluster_result` | `engine_feature` |
| Audio Embedding | `audio_segment` | `embedding` | `engine_feature` |
| Vector Search | `embedding` | `vector_search_result` | 无 |
| Speaker Filter | `audio_segment`、`vector_search_result` | `audio_segment`、`speaker_filter_result`、VAD 事件 | 无 |

节点类型不是动态插件。编译器会统一检查：

- 节点和端口是否存在；
- 源端口与目标端口类型是否一致；
- 单输入端口是否发生隐式 fan-in；
- 是否存在环、不可达节点或断开的输出路径；
- 引擎是否存在、启用且 API 能力匹配；
- `primary_transcript`、`speech_started`、`speech_stopped` 三个稳定出口是否完整且类型正确；
- 可选的 `interim_transcript`、`vector_search` 和 `diarization_local` 是否连接到匹配端口。

在线降噪节点调用 `SynchronizedStreamingDenoise`，服务会逐采样点返回等长的原音和
降噪音频。节点默认把纯降噪音频交给物理 VAD；可选的 `denoised_weight` 使用
`(1-w) × 原音 + w × 降噪音频` 混合，未设置时关闭混合。物理 VAD 只用处理后的音频
判断边界，切片缓存和所有 ASR、分离、向量化下游始终使用原音。降噪专用端口不能
绑定命名出口或连接其他节点；失败策略默认 `fail_open`，从未确认采样点旁路原音。

自动增益控制节点是无前瞻的本地透明 PCM 节点。默认采用固定七段 compand 曲线、
`attack=0`、`decay=2.5` 秒、`soft-knee=6`、初始检测电平 `-12 dBFS` 和末级
`+4.5 dB` 补偿。节点状态跨音频块保存且不改变采样位置；处理后的音频会供 VAD、
ASR、说话人分离等全部下游使用。节点通过 PyAV 在进程内持有连续的 FFmpeg
`libavfilter` filter graph，直接运行 `compand,volume`；不会为每个音频块启动子进程。
`delay=0` 时输入块立即产生等长 PCM，并保持 FFmpeg 的线性振幅包络和软拐点行为。

物理 VAD 显式区分两个互斥输入：`audio` 是全链路主音频，检测、缓存和后续切片均
使用它；`detection_audio` 接收同步双路音频，仅把处理音用于 VAD 检测，后续切片仍
使用其中的主音频。降噪节点应连接 `detection_audio`，AGC 等透明 PCM 节点应连接
`audio`。旧版“降噪输出连接 VAD.audio”的工作流在读取时自动归一化到新端口。

物理 VAD 节点可以按工作流配置 FireRed `firered.stream_vad` v1 后处理参数，
包括概率平滑、判定阈值、起点前补以及语音/静音帧数限制。未启用自定义配置时，
流式首包不会发送 `postprocessing` 字段，继续使用 VAD 服务端默认值；参数修改随
工作流重新发布后生效，不会热更新已经运行的会话。旧 VAD 服务可以忽略新增字段。
主物理 VAD 还可以用 `progress_interval_seconds` 控制 AHA v1 处理进度，默认按墙钟
最多 5 Hz，设为 `0` 时关闭；正常 commit 排空会发送覆盖完整输入（含尾部静音）的
最终进度，并在全部聚类完成后发送最终全量聚类快照。

工作流编辑器另提供“物理双路 VAD + ASR”和“物理双路 + 语义 VAD + ASR”模板。
两者都使用独立的敏感物理 VAD 与 ASR 生成 `interim_transcript` Realtime 预览结果；
后一个模板的正式分支为“物理 VAD → 语义 VAD → ASR”，由语义 VAD 输出正式的
`speech_stopped` 和 `turn_progress`。`primary_transcript` 始终是正式结果，预览分支的
VAD 带有一组偏敏感的初始参数，但所有参数和引擎绑定都可继续编辑；现有默认工作流
和已发布修订不会被自动迁移。

“会议系统”模板提供自动增益、双路物理 VAD、正式与预览转写。说话人分离和全局聚类
默认使用内置单说话人实现，也可在构建页的节点属性中切换为外部引擎。
“会议系统-说话人分离”沿用同一套音频与转写参数，通过双流式分离引擎生成分角色转写
和 `diarization_cluster` 身份快照。每个正式物理语音段提交一次 `primary_transcript`，
预览 ASR 独立运行。两套模板的外部引擎均在构建页手动绑定。

说话人分离节点按有效语音时长聚合 VAD 块，默认累计 60 秒后处理，单次最多 120 秒。
`min_batch_seconds=0` 时每个 VAD 块立即处理；旧缓存加新块超过最大长度时先提交旧缓存，
新块不会丢弃；单个超长块按最大长度硬切。会话结束时不足最小时长的尾块也会提交。
不同 VAD 块之间不补静音，服务返回的相对时间会根据拼接映射还原为会话绝对时间。
节点默认启用 `audio_harness.diarization.vad_coverage` v1 后处理：填充有效语音头尾和
片段间空洞，并在同一语义轮次内跨 VAD 静音块合并相邻同说话人片段。VAD 块边界
本身不会触发提交；首个有效的异说话人片段会使上一片段稳定并立即送入说话人 ASR，
语义轮次边界和 RPC 结束也会刷新待定片段。引擎时间戳允许小范围重叠；不同说话人
重叠时以后一个片段的起点切分。把节点 `postprocessing` 显式设为 `null` 可恢复原始
时间戳增量和 RPC 结束后统一送入 ASR 的兼容行为。

不配置外部说话人分离服务时，可注册 `dummy_diarize` / `dummy` 引擎资产（固定地址
`dummy://diarize`）并绑定到说话人分离节点。它把每个推理批次完整标记为
`speaker=0`，从而继续产生 `x_aha.input_audio_transcription.speaker.completed`，供只消费
分角色转写事件的客户端取得单说话人主转写结果。

说话人聚类节点默认启用
`audio_harness.speaker_clustering.complete_link_merge` v1 后处理，用于减少同一个人被
拆成多个全局 speaker ID。每次上游成功返回全量聚类快照后，节点按原始 speaker ID
汇总并按时间拼接片段，每人最多取前 20 秒 16 kHz 单声道 PCM，重新提取归一化声纹，
并维护会话级余弦相似度矩阵缓存。相似度达到高阈值（默认 `0.70`）时尝试合并，同时
要求合并组内任意两人都不低于低阈值（默认 `0.50`），避免链式相似导致误合并。
后处理只重映射输出快照，不修改流式 HDBSCAN 的内部标签；设为 `null` 可关闭。默认
`fail_open` 下后处理失败会保留当前原始聚类快照，`fail_pipeline` 则沿用节点失败策略。

ASR 引擎可选 UxSpeech gRPC 或 AHA Realtime WebSocket。后者的地址示例为 `ws://127.0.0.1:50052`，端口对应 Qwen ASR 的 HTTP 服务。可在[引擎详情](docs/control-plane/engines.md#asr-软提示词)中上传、替换和卸载软提示词。主转写和说话人转写须绑定同一引擎 ID，可各选一个默认值。在线转写不使用软提示词。测试页启用 AHA 扩展后，可选择跟随节点、指定名称或清除。调用方见[会话软提示词](docs/realtime-api/aha-v1.md#会话软提示词)。

ASR 节点可以独立开启“移除转写标点”，在节点输出进入工作流出口前删除中英文及
其他语言的 Unicode 标点，同时保留原有空白、符号和 emoji。该选项默认关闭；两个
双路模板新建的预览 ASR 默认开启，正式 ASR 默认关闭。

工作流的语义文档与画布 `layout` 分开保存。发布时重新编译草稿、准备全部引擎，然后原子写入不可变 revision；活动会话不会被后续草稿或引擎资产修改热改。

## Sortformer／Nemotron-3 流式说话人分离

在“推理引擎”中注册能力类型为“说话人分离”、实现为“Sortformer 双向流（Nemotron-3）”的引擎，填入服务的 `host:port`。对应资产使用 `kind=diarization`、`api=ux_speaker_diarization_duplex`、`protocol=grpc`。对方服务必须加载 Nemotron-3；普通 Sortformer 模型的旧接口不能用于这个节点。

在工作流编辑器中应用“流式会议”模板，绑定 VAD、ASR 和新分离引擎，然后保存、校验并发布。模板保留主转写、预览、语义轮次和人物搜索分支，以一个 `streaming_speaker_diarization` 节点替代分离＋聚类两个节点。现有工作流不会自动迁移或激活。

新节点必须同时连接：

- `audio`：完整、连续的 16 kHz 单声道 PCM S16LE，包含静音；可来自图输入或 AGC。
- `segments`：优先连接物理 VAD 的 `speech_chunks`，在讲话过程中持续取得有效语音块；也兼容旧的 `segments` 整段入口，但旧入口仍需等待 VAD／语义轮次结束。

输出 `segments` 连接分角色 ASR；`local_results` 绑定 `diarization_local`；`cluster_results` 绑定 `diarization_cluster`。分角色 ASR 的 `speaker_transcripts` 继续绑定 `speaker_transcript`。

```json
{
  "id": "streaming-speaker-diarization",
  "kind": "streaming_speaker_diarization",
  "engine_id": "注册后的引擎ID",
  "config": {
    "input_buffer_latency_ms": 320,
    "min_asr_segment_seconds": 0.5,
    "max_pending_audio_seconds": 120,
    "max_segments": 10000
  }
}
```

模型持续接收完整音频，`process_time` 表示从音频起点算起、包含静音的确定进度。物理 VAD 的传输分包只用于缓存有效语音，不决定 ASR 分段；物理语音段的结束标记是分段硬边界。确认换人前（包括同一说话人的模型片段已经闭合时），节点仅通过 `diarization_local.delta` 更新同一 `batch_id` 和 `segment_id` 的已确定范围；只有确认后续出现不同的说话人，或当前物理 VAD 段结束，并收齐对应有效语音后，才发布 `diarization_local.completed`、提交全局身份分配，并把完整片段一次送入分角色 ASR。不会因 320 ms 或 1 秒传输分块而切碎转写，也不等待整条输入流结束。同一物理 VAD 段内，同一说话人的多个模型片段继续合并；物理 VAD 段之间必须切断，即使身份相同也不能跨过非语音间隙合并。会话结束时排空最后一个轮次。`min_asr_segment_seconds` 继续作用于完整说话人轮次，默认 0.5 秒。

同一持续说话人轮次的 `item_source_id` 保持一致，该分角色 ASR 的 `transcripts` 在该轮次处理完成后返回一次；模板的独立主转写分支仍沿用语义 VAD 轮次。重叠、间隙和无身份音频沿用现有单说话人覆盖语义，不对同一段音频重复转写。旧的整段 `segments` 入口继续使用原先的轮次对齐行为。

物理 VAD 新增 `speech_chunks` 出口，仅可接到流式分离的 `segments` 输入；原有 `segments` 出口继续向语义 VAD、主转写和人物搜索提供完整分段。`speech_chunk_seconds` 默认 **1 秒**，控制增量语音块时长；`speech_chunk_holdback_seconds` 默认 **1 秒**，为延迟到达、可能回溯的 VAD 结束边界保留尾部音频。结束时立即排空尾部，必要时使用不含 PCM 的结束标记关闭轮次。尾部保留应覆盖实际 VAD 服务的结束边界回溯时间；如果结束位置早于已输出音频，工作流会明确报错并提示增大保留时长。仅在引擎保证边界不回溯时，才可将保留设为 `0`。这两个时长之和不能超过音频缓冲时长。

实际首个结果仍取决于 VAD 起点确认、语音块时长、尾部保留、分离模型确定进度及 ASR 耗时，不能把模型的 320 ms 输入缓冲视为端到端延迟保证。新“流式会议”模板已接入 `physical-vad.speech_chunks`；已有工作流需在更新服务后将流式分离的 `segments` 入边从整段出口改接到主物理 VAD 的 `speech_chunks`，再保存、校验和发布。如果物理 VAD 使用 AGC，分离的连续 `audio` 输入也必须使用同一 AGC 音频时间轴。

输入缓冲可选 **320、640、1040 ms**，默认 320；这是模型缓冲档位，不保证响应间隔或端到端延迟。请求超时留空表示客户端不设置整条 RPC 的 deadline；填写时约束整个流的寿命。Realtime 继续使用已有重采样路径，其内部音频为 16 kHz。

对外仍返回现有 `x_aha.diarization.local.*`、分角色转写和 `x_aha.diarization.cluster.*` 事件。增量入口以确认换人或物理 VAD 段结束后完成的说话人轮次形成 batch，预览与完成事件复用身份；旧的整段入口按候选轮次形成 batch，局部 speaker 使用 batch 命名空间；模型 speaker `1..8` 直接映射为该工作流 RPC 内全局 ID `0..7`，每次新增分配发布完整聚类快照。新分离路径不调用声纹特征或聚类服务；人物搜索分支仍独立使用特征服务。

正常结束会 half-close 并排空尾部结果，再发布最终快照；空输入不建立业务 RPC，纯静音最终 assignments 为空。失败保留上一成功快照，并让剩余轮次以未知身份直通 ASR，同一工作流内不自动重连。`max_pending_audio_seconds` 同时限制待处理语音量和时间轴历史保留长度；超出历史范围的迟到轮次、模型累计片段数或输出片段数超过 `max_segments`，都会显式失败开放，不静默丢弃音频。speaker 身份不跨 RPC、commit 后的新工作流或客户端会话复用。

详细线协议见 [gRPC 推理协议](docs/engine-integration/grpc-protocols.md)。

## 目录结构

```text
src/audio_harness/
├── api/                # FastAPI 应用、URL、路由与异常映射
├── errors.py           # 跨能力共享的应用异常
├── schemas/            # 跨协议的请求与响应数据契约
├── configs/            # 按用途拆分的进程配置
├── workflows/          # AudioWorkflow 文档、编译器、运行时、仓储与发布服务
├── voice_agents/       # 语音智能体配置、仓储与发布服务
├── agent_backends/     # 通用智能体后端协议与 DSH Web 适配器
├── engines/            # 引擎资产目录与 InferencerPool
├── inferencers/        # 按能力分组的推理客户端适配器
├── media/              # PCM 等媒体数据类型
├── sessions/           # 协议无关的内部执行会话
│   ├── audio_workflow/ # 工作流会话、容量预留与 Inferencer 租约
│   ├── physical_vad/   # 物理 VAD 流式边界会话
│   ├── semantic_vad/   # 语义 VAD 轮次聚合会话
│   ├── diarization/    # 说话人分离批处理与结果映射会话
│   └── speaker_clustering/ # 跨批次说话人聚类会话
├── serving/            # 进程容量、状态与协议服务
│   ├── realtime/       # 共享 Realtime 核心与 WebSocket 适配器
│   ├── aha_grpc/       # aha-grpc 编解码、TLS 双向流及异步客户端
│   └── webrtc/         # WebRTC 适配器
└── database/           # SQLAlchemy 模型与单一 Alembic 基线

src/web/
├── openapi.json        # 后端导出的接口契约
└── src/
    ├── api/generated.ts # openapi-typescript 生成类型
    ├── components/AudioGraphEditor.tsx
    └── components/DeploymentPanel.tsx # 工作流与语音智能体共用的显式接入面板
```

Python 符号统一从定义模块导入，例如
`from audio_harness.configs.app import AppConfig`，
`from audio_harness.workflows.service import AudioWorkflowService`。
各包的 `__init__.py` 不再重导出类型或服务；共享的 `Inferencer` 联合类型位于
`audio_harness.inferencers.types`。Realtime 协议、二进制契约与 JSON/Base64 编解码
直接使用 `aha.contracts.protocol`、`aha.contracts.binary` 和
`aha.contracts.json_codec`，旧服务端导入路径已移除。

## 数据库策略

数据库只支持 `sqlite+aiosqlite`。当前 Alembic head 为 `0007_remove_realtime_routes`。

启动命令只接受：

- 不存在或空的数据库；
- 已处于迁移链中可升级的 revision 或当前 head 的数据库。

发现旧 revision 时会直接拒绝启动。请先停止服务，人工移走 SQLite 主文件及对应的 `-wal`、`-shm` 文件，再启动服务创建干净数据库。系统不会隐式删除或转换旧业务数据。

## 安装与启动

服务端共享协议来自独立的 `aha-python` SDK（Python 导入名为 `aha`）。
当前尚未纳入本仓库 Poetry 依赖，安装项目依赖后还需从本地构建的 wheel 安装 SDK：

```bash
poetry install
poetry -C /workspace/libs/aha-python build
poetry run python -m pip install /workspace/libs/aha-python/dist/aha_python-0.1.0-py3-none-any.whl
cd src/web
pnpm install
pnpm build
cd ../..
poetry run audio-harness serve
```

`serve` 同时强制启动 aha-grpc TLS，默认监听 `0.0.0.0:50051`，与 HTTP 共用证书和私钥，不提供启停开关。WS 与 gRPC 使用同一套 Realtime 业务逻辑，gRPC 音频为原始 bytes，默认启用 AHA v1。接入说明见 [aha-grpc 协议](docs/realtime-api/aha-grpc.md) 和 [Python 示例](examples/aha_grpc_python_demo/README.md)。

完整启动环境变量模板见 [`.env.example`](.env.example)。`serve` 不会自动读取当前目录的 `.env`，需要由启动环境注入；现有 VS Code 调试配置已通过 `envFile` 加载。使用 Bash 启动时可以：

```bash
if [ ! -e .env ]; then
  cp .env.example .env
fi
# 按部署环境编辑 .env 后，导入其中的变量。
set -a
source .env
set +a
poetry run audio-harness serve
```

显式命令行参数优先于对应环境变量，未设置时使用代码默认值；修改启动变量后需要重启服务。例如 `AHA_GRPC_PORT=50061 poetry run audio-harness serve` 使用 50061，追加 `--grpc-port 50071` 则使用 50071。

服务支持的固定启动环境变量：

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `DATABASE_URL` | `sqlite+aiosqlite:///./data-bin/sqlite/audio-harness.db` | SQLite 数据库 |
| `AHA_GRPC_HOST` / `AHA_GRPC_PORT` | `0.0.0.0` / `50051` | aha-grpc TLS 地址与端口 |
| `HTTP_HOST` / `HTTP_PORT` | `0.0.0.0` / `8000` | HTTP、WSS 与 WebRTC 信令地址 |
| `HTTP_TLS_CERT_FILE` / `HTTP_TLS_KEY_FILE` | `model-bin/realtime-tls/cert.pem` / `model-bin/realtime-tls/key.pem` | HTTP 与 aha-grpc 共用的 TLS 证书和私钥 |
| `MAX_MESSAGE_BYTES` | `4194304` | WebSocket、WebRTC、aha-grpc 与下游 gRPC 单消息字节上限 |
| `WEBRTC_ICE_SERVERS_JSON` | `[]` | STUN/TURN 配置，完整 JSON 数组 |
| `WEBRTC_NEGOTIATION_TIMEOUT_SECONDS` | `10` | SDP/ICE 协商超时，单位为秒 |
| `WEBRTC_DISCONNECTED_GRACE_SECONDS` | `10` | disconnected 状态保留时间，单位为秒 |
| `LOG_LEVEL` | `INFO` | 服务日志级别 |
| `VOICE_STORAGE_DIR` | `./data-bin/voices` | 参考音频目录 |
| `RECEIVED_AUDIO_CACHE_DIR` | `./data-bin/cache` | 接收音频缓存根目录 |
| `QDRANT_GRPC_TARGET` | 未配置 | Qdrant 正式数据面，例如 `192.168.0.222:16334` |
| `QDRANT_HTTP_URL` | 未配置 | Qdrant Dashboard 与健康检查，例如 `http://192.168.0.222:16333` |

Qdrant 两项必须同时设置或同时不设置；模板中的地址是部署示例，不是代码默认值。HTTP 和 aha-grpc 端口设为 `0` 时自动分配空闲端口。

资源凭据另外按配置中的变量名读取：Responses 引擎使用 `credential_env`，DSH 后端及 MCP 服务使用 `headers_env`。模板给出了注释示例，但这些名称只有在对应资源中引用后才生效。`OPENAI_API_KEY` 是可选抓包脚本的配置，不会自动成为服务中的 Responses 引擎配置。工作流参数、运行容量和音频缓存启停由管理 API / 控制台持久化管理，不属于固定启动环境变量。

## DSH Agent Backend

Responses 仍是 Voice Agent 的必选组件，直接处理对话历史、现有工具/MCP 和 TTS；DSH
不会注册成 Responses tool。Voice Agent v2 可以选择一个 DSH Agent Backend，Responses
以严格结构化决策决定直接回复、委派、steer、取消、回答审批或回答结构化问题。DSH
完成后，结果会进入一次独立、禁用工具的 Responses 总结调用，再流式送入 TTS。

本仓库本次不交付 DSH 镜像或 Docker Compose。生产环境应让 DSH 作为独立容器运行，
并通过私有网络或带 TLS、鉴权和访问控制的代理暴露同一个 HTTP/WS endpoint。
Audio Harness 的 `target` 指向该 endpoint；如果代理要求请求头，可用 `headers_env`
把请求头名称映射到 Audio Harness 容器中的环境变量。SQLite 只保存环境变量名，不保存
真实远端凭据。DSH 调用模型所需的 API Key 必须由 DSH 容器自行持有，不能复用或依赖
Audio Harness 数据库中的 Responses 密钥。

开发时可以在同一容器临时启动 DSH，先验证 HTTP JSON-RPC 与两个 WebSocket 事件流，
但这不是生产拓扑。每条 Realtime/WebRTC 连接按需创建并复用一个 DSH session；连接
断开会取消运行任务，但 DSH session 和服务端日志保留。`response.cancel` 只取消当前
Responses/TTS 输出，取消 DSH 必须显式发送 `x_aha.agent_backend.cancel`。

## 音频向量检索

Qdrant 是 Collection、Named Vector、Point 和 payload 的唯一事实来源；Audio Harness
不在 SQLite 中复制向量空间注册表。系统支持通用 Collection、voiceprint 模板、音频
登记、VAD 预处理、按人物分组搜索，以及工作流内的 Embedding → Vector Search 分支。
人物搜索后还可以连接“说话人过滤”节点：它同时接收原始语音片段和检索结果，
只有白名单人物达到门控分数时才将音频送入 ASR；未匹配、低分和检索失败均静默拒绝。
完整字段、curl 示例和 `x_aha.vector.*` 事件分别见[向量检索接口](docs/control-plane/vectors.md)
与 [AHA v1 协议](docs/realtime-api/aha-v1.md)。

推理引擎以卡片展示名称、能力图标、协议、地址、检查状态和探测延迟。卡片按视口可容纳的完整行数分页。点击卡片查看诊断和引用，右键或点击「⋯」可编辑、复检、查看引用、启停或删除。Responses 模型目录、Qwen TTS 音色目录和 ASR 软提示词目录在详情中按需读取。保存与复检分别反馈结果，复检失败会保留已保存的配置。

控制台按语音工作流、语音智能体、Agent Backends、推理引擎和接入运行等任务域组织。首次启动后的推荐顺序：

1. 在“推理引擎”中注册 VAD 与 ASR 引擎，并完成连通性校验。
2. 打开默认语音工作流，在 DAG 画布绑定节点引擎、连线和命名出口。
3. 校验并发布语音工作流，在“接入”页查看 Realtime model 和连接地址。
4. 如需 DSH 委派，先在“Agent Backends”注册远端服务并完成能力探测。
5. 创建语音智能体空白草稿，在固定拓扑画布中配置语音工作流、Responses、TTS 和可选 Agent Backend。该画布用于表达与配置当前运行关系，暂不提供节点增删或连线编排。
6. 发布语音智能体后，进入“测试”页发起连接。

发布会生成不可变活动版本，并自动以资源 Slug 提供 Realtime model，无需额外创建或配置公开路由。接入页展示 model 与 WSS / WebRTC 地址；测试页在发布后直接使用该 Slug，可选择协议并开始麦克风测试。尚未发布时，测试页会引导前往接入页完成发布。

`GET /api/v1/runtime/overview` 始终返回 `200`，用于控制台展示“待配置”和可操作诊断；`/health/ready` 是部署探针，只检查数据库与控制面是否可用。尚无已发布的 Realtime model 不会阻止部署就绪。

## 接口文档

完整对接规范已经拆分到 [`docs/`](docs/README.md)，以避免 README 与接口契约形成两套事实来源：

- [通用 API 约定](docs/api-conventions.md)
- [控制面：引擎、向量、工作流、Agent 与运行设置](docs/README.md#调用-audio-harness)
- [OpenAI Realtime 兼容子集](docs/realtime-api/openai-realtime.md)
- [AHA Realtime 扩展协议 v1](docs/realtime-api/aha-v1.md)
- [WebRTC 接入](docs/realtime-api/webrtc.md)
- [下游推理引擎协议](docs/engine-integration/README.md)
- [机器可读 OpenAPI](docs/reference/openapi.json)

## 接收音频缓存

“接入与运行”的高级设置可以为新建的 Realtime WSS 和 WebRTC 会话开启
接收音频缓存。缓存记录服务端重采样后实际送入工作流的 16 kHz、单声道、
PCM S16LE 音频；默认每 5 秒提交一个后台写入块，每 300 秒发布一个 WAV 文件，
会话关闭时也会发布不足一个完整周期的尾文件。

缓存根目录由 `RECEIVED_AUDIO_CACHE_DIR` 环境变量配置，默认是
`./data-bin/cache`。文件写入该目录下的
`<UTC 日期>/<首段音频接收时间>__<短会话 ID>/`，例如
`2026-08-20/20260820T081308.665Z__sess-a9044150/`。时间表示服务端首次
接收并处理该缓存 PCM 的时刻，而非落盘时刻；目录内的每个 WAV 文件也使用其
首段音频的接收时间和序号命名。`metadata.json` 保存完整会话 ID、缓存开始时间、
音频格式与当时生效的分片设置，以便与日志反查。若同一毫秒的目录名冲突，会追加
`__02`、`__03` 等递增序号。当前文件使用 `.wav.part` 后缀，正常收口后原子改名为
`.wav`；异常退出遗留的临时文件原样保留。缓存队列拥塞或磁盘写入失败只会停用当前
会话的后续缓存，不会中断实时处理。设置更新只影响新会话，已建立的会话继续使用
创建时的配置快照。

主程序不会删除任何历史缓存，也不提供缓存浏览、下载或保留期清理 API。
既有缓存目录不会被迁移或改写。
生产环境应把该目录放在独立缓存卷中，并由具有独立、受限权限的运维设施负责
容量监控和生命周期管理。

## OpenAPI 与前端类型

前端不手写后端 DTO，`docs/reference/openapi.json` 也由同一脚本生成。修改接口后执行：

```bash
poetry run python scripts/export_openapi.py
cd src/web
pnpm generate:api
```

默认导出会同时更新前端与文档契约；`--output <path>` 可只导出单个文件。
`pnpm build` 会自动重新生成 `src/api/generated.ts`，从而在后端字段变化时让 TypeScript 构建直接失败。

## 验证

```bash
poetry run pytest -q tests

cd src/web
pnpm lint
pnpm test
pnpm build
```

Python 测试覆盖编译诊断、typed DAG 流式执行、取消传播、发布快照、乐观锁、语音智能体组合、数据库迁移、下游 gRPC 推理适配器以及 Realtime、WebRTC 协议行为。前端测试覆盖 API 客户端、主要页面和端口型 DAG 编辑器入口。

需要重新校准 OpenAI Realtime 实网行为时，可运行：

```bash
poetry run python scripts/capture_openai_realtime.py --mode all
```

脚本只静态读取进程环境或项目 `.env` 中的 `OPENAI_API_KEY`，不会执行配置文件；
测试音频由 ffmpeg/flite 现场合成。原始 JSONL 仅写入 `/tmp` 或 Git 已忽略目录，
归一化 fixture 会去除标识、文本和音频内容，并用当前 OpenAI SDK 校验每个服务端事件。
