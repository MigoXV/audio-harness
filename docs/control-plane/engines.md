# 推理引擎控制面

Engine Asset 描述一个可连接的推理服务。Workflow/Agent 发布时会记录 Engine Snapshot（`id`、`revision`、目标、协议、超时、凭据引用和 details），保证活动会话不受后续资产编辑影响。

## 类型枚举

| `kind` | `api` | `protocol` | 用途 |
| --- | --- | --- | --- |
| `denoise` | `ux_denoise` | `grpc` | 在线同步降噪 |
| `asr` | `ux_speech` | `grpc` | UxSpeech 语音识别 |
| `asr` | `aha_realtime_asr` | `websocket` | Qwen ASR 的 AHA Realtime WebSocket |
| `vad` | `ux_vad` | `grpc` | 物理或语义 VAD |
| `llm` | `responses` | `https` | OpenAI-compatible Responses |
| `tts` | `qwen_tts_duplex` | `grpc` | 双工 TTS |
| `embedding` | `engine_feature` | `grpc` | 音频向量和说话人聚类 |
| `diarization` | `ux_speaker_diarization` | `grpc` | 说话人分离 |

`kind` 是管理分类，真正决定适配器和工作流能力的是 `api`。创建时应使用匹配组合；发布校验会拒绝能力不匹配的绑定。

## Engine Schema

| 字段 | 约束/语义 |
| --- | --- |
| `slug` | 1..100，唯一，小写 kebab-case |
| `name` | 1..200 |
| `target` | gRPC 为 `host:port`，AHA 为不含凭证的 `ws://` 或 `wss://` 地址，Responses 为 HTTP(S) base URL 或以 `/responses` 结尾的 URL |
| `connect_timeout_seconds` | `> 0`，默认 `10` |
| `request_timeout_seconds` | 可空；设置时必须 `> 0` |
| `credential_env` | 环境变量名；仅 Responses 适配器读取 |
| `api_key` | 可直接保存凭据；优先于 `credential_env`，响应当前也会返回该字段，调用方必须保护结果 |
| `enabled` | 禁用后不能被新发布版本选用 |
| `status` | `unknown/checking/healthy/unhealthy/stale/disabled/observed_running/confirmed_running/unavailable/inactive` |
| `details` | 适配器扩展 JSON，不承诺跨 `api` 通用字段 |
| `revision` | 每次更新递增，发布快照固定该值 |

## 接口

| 方法和路径 | 请求 | 成功响应 | 主要错误 |
| --- | --- | --- | --- |
| `GET /api/v1/engines` | `limit/offset/kind/api/enabled/q` | `200 EngineList` | `422` 参数错误 |
| `POST /api/v1/engines` | `EngineCreate` | `201 EngineRead` | `409` slug 冲突 |
| `GET /api/v1/engines/export` | 可选 `include_api_keys=true` | `200 EngineTransferDocument`，JSON 附件 | `422` 参数错误 |
| `POST /api/v1/engines/import` | `EngineTransferDocument` | `201 EngineImportResult` | `409` Slug 重复；`422` 格式或配置错误 |
| `GET /api/v1/engines/{engine_id}` | 路径 ID | `200 EngineRead` | `404` |
| `PATCH /api/v1/engines/{engine_id}` | `EnginePatch`，只更新出现字段 | `200 EngineRead` | `404/409/422` |
| `DELETE /api/v1/engines/{engine_id}` | 无 | `204` | `404/409` 被引用 |
| `GET /api/v1/engines/{engine_id}/models` | 无 | `200 EngineModelListRead` | `404/409/502/504` |
| `GET /api/v1/engines/{engine_id}/voices` | 无 | `200 EnginePresetVoiceListRead` | `404/409/502/504` |
| `POST /api/v1/engines/{engine_id}/validate` | 无 | `200 EngineValidationRead` | `404`；探测结果也可在 body 中表达失败 |
| `POST /api/v1/engines/validate` | 无 | 所有 enabled Engine 的结果 | 服务级错误 |
| `GET /api/v1/engines/{engine_id}/usage` | 无 | 引用字符串数组 | `404` |

<!-- API: GET /api/v1/engines -->
<!-- API: POST /api/v1/engines -->
<!-- API: GET /api/v1/engines/export -->
<!-- API: POST /api/v1/engines/import -->
<!-- API: GET /api/v1/engines/{engine_id} -->
<!-- API: PATCH /api/v1/engines/{engine_id} -->
<!-- API: DELETE /api/v1/engines/{engine_id} -->
<!-- API: GET /api/v1/engines/{engine_id}/models -->
<!-- API: GET /api/v1/engines/{engine_id}/voices -->
<!-- API: POST /api/v1/engines/{engine_id}/validate -->
<!-- API: POST /api/v1/engines/validate -->
<!-- API: GET /api/v1/engines/{engine_id}/usage -->

## 创建示例

```bash
curl -sS http://localhost:8000/api/v1/engines \
  -H 'Content-Type: application/json' \
  -d '{
    "slug": "meeting-asr",
    "name": "Meeting ASR",
    "kind": "asr",
    "api": "ux_speech",
    "protocol": "grpc",
    "target": "asr.internal:50051",
    "connect_timeout_seconds": 10,
    "request_timeout_seconds": 60,
    "enabled": true
  }'
```

Responses 引擎示例：

```json
{
  "slug": "responses-main",
  "name": "Responses Main",
  "kind": "llm",
  "api": "responses",
  "protocol": "https",
  "target": "https://llm.example.test/v1",
  "credential_env": "RESPONSES_API_KEY",
  "enabled": true
}
```

内置单说话人分离与聚类在[工作流节点](workflows.md#节点和端口)中配置。
列表、导出和批量复检只处理外部服务。导入旧目录时会跳过有效的 `dummy_diarize` 和 `dummy_clustering` 条目，
响应中的 `skipped_builtin` 为跳过的条目数。

### Qwen ASR 的 AHA 接口

```json
{
  "slug": "qwen-asr-aha",
  "name": "Qwen ASR Realtime",
  "kind": "asr",
  "api": "aha_realtime_asr",
  "protocol": "websocket",
  "target": "ws://127.0.0.1:50052"
}
```

注册时使用 Qwen ASR 的 HTTP 服务端口。已有 UxSpeech 引擎继续使用原有 gRPC 端口。变更引擎后重新发布工作流，已有活动版本仍使用保存的引擎快照。

## 探测与模型发现

- gRPC 引擎的基础 `probe` 等待 channel ready；它证明目标可连接，不保证每个业务 RPC 的模型可用。
- Responses 探测调用 `GET /models`；`/models` 超时映射为 `504 engine_model_discovery_timeout`，上游失败映射为 `502`。
- `GET .../models` 只对支持模型发现的能力有意义；能力不支持时返回 `409` 和具体错误码。
- `GET .../voices` 仅支持启用的 `qwen_tts_duplex` 引擎，返回 qwen-tts 的完整预置音色目录和 `serving_mode`。语音智能体只把当前实例可用且支持 Duplex 的音色作为自动候选，但仍允许手工填写。
- `EngineValidationResultRead.outcome`、`message`、`latency_ms` 应用于界面诊断，不应替代 HTTP 层错误判断。

## 导出和导入引擎目录

引擎目录右上方的「更多操作」（⋯）菜单提供「导入 JSON」和「导出 JSON」。导出包含所有引擎及其启用状态、连接配置和 `details` 等高级参数。导入后由目标实例生成引擎 ID，健康状态从未探测或已停用开始。已有工作流和智能体仍使用各自的绑定。

文件使用 `{"format":"audio-harness.engine-catalog","version":1,"engines":[...]}`。默认导出保留 `credential_env`，省略 `api_key`。仅设置了 API Key 的引擎会生成 `AUDIO_HARNESS_ENGINE_<SLUG>_API_KEY`，其中 Slug 转为大写并将连字符换成下划线。部署时在目标服务进程中给对应变量设置实际的 Key。

勾选「包含明文 API Key」或调用 `GET /api/v1/engines/export?include_api_keys=true` 会导出已保存的 `api_key`，请在受控环境中保存和传输文件。实际环境变量值仍由目标服务环境提供。

早期预览库中的停用 Responses 占位项可能保存为 gRPC。导出会将它转换为 HTTPS 配置，为缺少凭据的占位项补充环境变量名，并保留停用状态。转换仅作用于导出文件。

部署脚本可从源实例下载配置并向目标实例导入：

```bash
curl --fail --silent --show-error "$SOURCE_URL/api/v1/engines/export" \
  -o audio-harness-engines.json
curl --fail --silent --show-error "$TARGET_URL/api/v1/engines/import" \
  -H 'Content-Type: application/json' \
  --data-binary @audio-harness-engines.json
```

导入成功返回 `{"imported": 2}`，示例表示新增了两个引擎。文件内有重复 Slug、与目标目录有同 Slug 或任意条目校验失败时，整批导入取消。校验错误通过 `error.details[].loc` 定位字段，其中 `engines` 后的条目索引从 0 开始。

## 更新、引用与删除

在引擎卡片上右键或点击「⋯」，可编辑配置、复检、查看引用、启停或删除。停用前控制台检查引用并要求确认。调用方可在删除前通过 usage 接口查看引用。`references` 可能包含 Workflow/Agent 草稿或活动 revision 引用；存在引用时服务拒绝删除。更新 Engine 只产生新 revision，不会修改已经发布到 Workflow/Agent 中的快照。若要让新配置生效，必须重新校验并发布依赖资源。

## ASR 软提示词

在推理引擎详情的「软提示词」中管理当前实例的已加载权重。AHA Realtime 使用 WebSocket 目标对应的 HTTP(S) 服务。UxSpeech 需在引擎的 `details.soft_prompt_base_url` 指定同一实例的 HTTP(S) 地址，例如 `https://127.0.0.1:50052`。未配置时可继续转写，目录操作返回 `409 management_unconfigured`。

以下路径均相对于 `/api/v1/engines/{engine_id}/soft-prompts`。控制台通过 AHA SDK 调用上游 `/v1/audio/transcriptions/adapters`，本地只保存节点引用的 ID。

| 方法 | 子路径 | 说明 |
| --- | --- | --- |
| GET | 根路径 | 返回已加载的提示词数组，包括 ID、模型、虚拟令牌数、描述和详情 |
| POST | 根路径 | multipart 上传 `id` 和单张量 safetensors 文件 `file`，可附 `description`、`details`，成功返回 201 |
| PUT | `/{prompt_id}` | 同 ID 替换，必须上传 `file`。省略文本字段保留原值，空串清空 |
| GET | `/{prompt_id}/usage` | 返回默认引用列表 `references`，覆盖草稿、活动工作流和已发布智能体固定的工作流版本 |
| DELETE | `/{prompt_id}` | 从上游卸载，成功返回 204。引用不会自动解除 |

卸载会影响同一实例的所有调用方。控制台会列出同一引擎或管理地址的已知引用，二次确认后仍可卸载。客户端动态指定的 ID 和通过其他地址访问的外部调用方无法完整列举。上游未启用写入时仍可读取目录，写入错误按上游状态返回。

<!-- API: GET /api/v1/engines/{engine_id}/soft-prompts -->
<!-- API: POST /api/v1/engines/{engine_id}/soft-prompts -->
<!-- API: PUT /api/v1/engines/{engine_id}/soft-prompts/{prompt_id} -->
<!-- API: DELETE /api/v1/engines/{engine_id}/soft-prompts/{prompt_id} -->
<!-- API: GET /api/v1/engines/{engine_id}/soft-prompts/{prompt_id}/usage -->
