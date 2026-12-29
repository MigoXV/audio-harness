# 下游推理引擎接入

本目录面向实现或部署 Audio Harness 下游引擎的同事。Engine Asset 通过 `protocol + api` 选择适配器，`kind` 主要用于管理和筛选。下游推理服务与对外的 AHA 会话入口分别配置。

## 支持矩阵

| `api` | `protocol` | 实现契约 | 主要调用方 |
| --- | --- | --- | --- |
| `ux_denoise` | `grpc` | `ux_denoise_proto.UxDenoise` | Streaming Denoise 节点 |
| `ux_speech` | `grpc` | `ux_speech.UxSpeech` | ASR 节点 |
| `aha_realtime_asr` | `websocket` | Qwen ASR 的 `/v1/realtime?intent=transcription&x_aha=v1` | ASR 节点 |
| `ux_vad` | `grpc` | `ux_vad.UxVoiceActivityDetector` | Physical/Semantic VAD |
| `engine_feature` | `grpc` | `pb.Engine` 的 Feature/StreamingClustering | Embedding/Clustering 节点 |
| `ux_speaker_diarization` | `grpc` | `ux_sd.UxSpeakerDiarization` | Diarization 节点 |
| `ux_speaker_diarization_duplex` | `grpc` | `ux_sd.UxSpeakerDiarization/DuplexStreamingDetect`，Nemotron-3、16 kHz | 流式分离合并节点 |
| `qwen_tts_duplex` | `grpc` | `qwen_tts.service.v1.TtsService` | Voice Agent TTS |
| `responses` | `https` | OpenAI-compatible Models + Responses | Voice Agent LLM |

其他组合在 inferencer factory 阶段返回“不支持的引擎协议/API”。

## Qwen ASR 与软提示词

两种接口均使用 Qwen ASR 当前实例上的提示词 ID。可通过启动参数 `--soft-prompt-file` 预加载，也可在[引擎详情](../control-plane/engines.md#asr-软提示词)上传单张量 safetensors 文件。动态变更的持久化由上游 `--soft-prompt-state-file` 控制。UxSpeech 的管理地址要指向同一实例的 HTTP(S) 服务，AHA 从 WebSocket 目标推导。HTTPS 和 WSS 需在 Audio Harness 主机上信任服务证书。

主转写和说话人转写必须绑定同一个引擎 ID，即使两个登记项指向同一进程，也不能混用。在线转写单独绑定，不发送软提示词。运行时只发送名称，卸载后仍引用该名称会导致识别失败。

- UxSpeech 将 `<soft-prompt names>` 放在 `RecognitionConfig.hotwords` 首项，后续项保留普通文本热词。
- AHA WebSocket 使用 `qwen3-asr` 和独立的 `audio.input.transcription.soft_prompt` 字段。文本热词通过 `prompt` 传递。每次识别独立建连，探测时只执行会话握手。
- 工作流发送单声道 16 kHz PCM16LE，设置 `turn_detection: null`，等待 `session.updated` 后分块发送并手动提交。超过 4 MiB 的片段分次提交，按 `item_id` 归并增量，使用 `completed.transcript` 作为终稿。超时或取消时关闭连接。

## 地址、连接与超时

- gRPC `target` 使用 `host:port`，当前创建 insecure channel，并设置 send/receive `max_message_bytes`。
- `connect_timeout_seconds` 只约束 channel ready/模型列表连接，必须大于 0。
- `request_timeout_seconds` 可空；ASR/VAD/Diarization/Embedding 使用它作为 RPC deadline。Duplex TTS 整轮不设置普通 request deadline，取消由上层 response 生命周期传播。
- Responses target 使用 HTTP(S) base URL；详见 [Responses](responses.md)。
- gRPC 错误 `DEADLINE_EXCEEDED` 映射为 Engine deadline，其他 AioRpcError 映射为 unavailable。

单说话人占位处理通过工作流节点的 `execution: "dummy"` 启用，在 Audio Harness 进程内执行。

## 探测

gRPC 引擎 `validate` 当前等待 channel ready，不主动发送业务 RPC。实现方应提供可建立 HTTP/2 的 endpoint，但不能把探测成功理解为模型加载完成。Responses 探测调用 `/models`。

## 凭据

gRPC 适配器当前不注入 metadata 凭据，应由 mTLS sidecar/网络层保护。Responses API Key 解析优先级：Engine `api_key` → `credential_env` 指定的进程环境变量；都缺失时配置无效。

## 实现检查清单

1. 使用仓库中的原始 Proto 生成服务端 stub，不依据本文手写 message。
2. 严格实现首包/后续包顺序、PCM 格式、采样率、byte order 和 response sequence。
3. 流取消后立即停止计算并释放模型资源。
4. 对非法输入返回合适的 gRPC Status，不要以成功空响应吞错。
5. 先通过 Engine validate，再用对应 Workflow 节点完成真实 RPC 联调。

详细线协议见 [gRPC 推理协议](grpc-protocols.md)。
