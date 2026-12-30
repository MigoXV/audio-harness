# Realtime 模型、运行设置与健康状态

## 已发布模型

<!-- API: GET /v1/models -->

`GET /v1/models` 返回 OpenAI 兼容的模型列表。每项的 `id` 是已发布语音工作流或语音智能体的 Slug。草稿不会影响当前已发布的版本。使用 `intent=transcription` 时在首个 `session.update` 中指定工作流 Slug，连接语音智能体时在地址中传入 `model`。

```bash
curl -sS http://localhost:8000/v1/models
```

## Workflow 运行设置

| 方法和路径 | 请求/响应 |
| --- | --- |
| `GET /api/v1/settings/workflow` | 当前队列、语言设置和 revision |
| `PUT /api/v1/settings/workflow` | 完整运行配置和 `revision` |

<!-- API: GET /api/v1/settings/workflow -->
<!-- API: PUT /api/v1/settings/workflow -->

运行配置字段：`min_chunk_bytes`（偶数且至少 2，默认 640）、`default_language_code`、`audio_queue_capacity`、`segment_queue_capacity`、`result_queue_capacity`，三个队列容量均必须大于 0。

## 容量设置与计数器

| 方法和路径 | 请求/响应 |
| --- | --- |
| `GET /api/v1/settings/capacity` | 当前容量和 revision |
| `PUT /api/v1/settings/capacity` | 完整 `CapacitySettingsUpdate` |
| `GET /api/v1/runtime/status` | 每个 limiter 的 active/capacity/rejected 和进程 started_at |

<!-- API: GET /api/v1/settings/capacity -->
<!-- API: PUT /api/v1/settings/capacity -->
<!-- API: GET /api/v1/runtime/status -->

会话上限分别为 `realtime.max_sessions`、`webrtc.max_sessions`，默认均为 64。推理上限为 `max_asr_concurrency=8`、`max_embedding_concurrency=8`、`max_qdrant_concurrency=8`、`max_responses_concurrency=8`、`max_tts_concurrency=1`；所有值必须大于 0。

达到会话或即时推理容量时返回 HTTP `429` 或 Realtime `error`。`rejected` 是进程内累计计数，重启后清零。

## 总览和探针

| 方法和路径 | 状态语义 |
| --- | --- |
| `GET /api/v1/runtime/overview` | 始终 `200`；返回 `ready/needs_configuration/unavailable` 和可操作 issues |
| `GET /api/v1/health/live` | 进程存活，`200` |
| `GET /api/v1/health/ready` | 数据库与控制面可用时 `200`，不可用时 `503` |

<!-- API: GET /api/v1/runtime/overview -->
<!-- API: GET /api/v1/health/live -->
<!-- API: GET /api/v1/health/ready -->

根路径 `/health/live` 和 `/health/ready` 也存在，但为了不重复，未放进 OpenAPI。Kubernetes liveness 使用 live；readiness 使用 ready；管理控制台使用 overview 展示尚未发布模型的状态。

`RuntimeIssueRead` 包含稳定 `code`、`severity=warning|error`、`scope=control_plane|realtime`、消息和可选 resource ID。自动化应根据 code/state 决策，不解析中文 message。
