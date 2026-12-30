from __future__ import annotations

import asyncio
import copy
import logging
from pathlib import Path
from collections import deque
from collections.abc import Awaitable, Callable
from contextlib import suppress
from dataclasses import dataclass
from typing import Any, Literal
from typing import cast
from uuid import uuid4

from aha.contracts.protocol import (
    AhaAgentBackendApprovalResponseEvent,
    AhaAgentBackendCancelEvent,
    AhaAgentBackendQuestionResponseEvent,
    AhaDiarizationClusterCompletedEvent,
    AhaDiarizationClusterFailedEvent,
    AhaDiarizationLocalCompletedEvent,
    AhaDiarizationLocalDeltaEvent,
    AhaDiarizationLocalFailedEvent,
    AhaInputAudioTranscriptionInterimClearedEvent,
    AhaInputAudioTranscriptionInterimEvent,
    AhaRealtimeClientEvent,
    AhaRealtimeTranscriptionSessionCreateRequest,
    AhaSpeakerTranscriptionCompletedEvent,
    AhaSpeakerTranscriptionDeltaEvent,
    AhaSpeakerTranscriptionFailedEvent,
    AhaSpeakerFilterFailedEvent,
    AhaSpeakerFilterMatchedEvent,
    AhaSpeakerFilterRejectedEvent,
    AhaVadPhysicalSpeechStartedEvent,
    AhaVadPhysicalSpeechStoppedEvent,
    AhaVadTurnCompletedEvent,
    AhaVadProgressEvent,
    AhaVectorSearchCompletedEvent,
    AhaVectorSearchFailedEvent,
)
from openai.types.realtime import (
    ConversationItemCreateEvent,
    ConversationItemDeleteEvent,
    ConversationItemRetrieveEvent,
    ConversationItemTruncateEvent,
    ConversationItemInputAudioTranscriptionCompletedEvent,
    ConversationItemInputAudioTranscriptionDeltaEvent,
    ConversationItemInputAudioTranscriptionFailedEvent,
    InputAudioBufferAppendEvent,
    InputAudioBufferClearEvent,
    InputAudioBufferClearedEvent,
    InputAudioBufferCommittedEvent,
    InputAudioBufferCommitEvent,
    InputAudioBufferSpeechStartedEvent,
    InputAudioBufferSpeechStoppedEvent,
    OutputAudioBufferClearEvent,
    RealtimeConversationItemUserMessage,
    RealtimeError,
    RealtimeErrorEvent,
    SessionUpdateEvent,
    ResponseCancelEvent,
    ResponseCreateEvent,
)
from openai.types.realtime.conversation_item_input_audio_transcription_completed_event import (
    UsageTranscriptTextUsageDuration,
)
from openai.types.realtime.conversation_item_input_audio_transcription_failed_event import (
    Error as TranscriptionError,
)

from audio_harness.inferencers.asr.base import AsrInferencer
from audio_harness.engines.soft_prompts import valid_prompt_id
from audio_harness.agent_backends.base import AgentBackendGateway
from audio_harness.inferencers.limits import ResizableConcurrencyLimiter
from audio_harness.engines.pool import InferencerPool
from audio_harness.media.audio_cache import ReceivedAudioCache
from audio_harness.serving.realtime.conversation import (
    ConversationMutationError,
)
from audio_harness.serving.realtime.agent import (
    AudioClearer,
    AudioFinisher,
    AudioSender,
    RealtimeAgentRuntime,
    VoiceResolver,
)
from audio_harness.serving.realtime.tools import ToolRegistry
from audio_harness.sessions.audio_workflow.session import (
    AudioWorkflowSession,
    AudioWorkflowSessionReservation,
    AudioWorkflowSessionService,
)
from audio_harness.serving.model_catalog import RealtimeTarget
from audio_harness.voice_agents.service import ActiveVoiceAgent
from audio_harness.voice_agents.speaker_context import (
    SpeakerContext,
    speaker_context_from_result,
)
from audio_harness.workflows.settings import WorkflowSettingsStore
from audio_harness.workflows.compiler import speech_started_physical_vad
from audio_harness.workflows.service import ActiveAudioWorkflow
from audio_harness.workflows.events import (
    DiarizationClusterResult,
    DiarizationLocalResult,
    SpeakerFilterResult,
    SpeakerTranscriptionResult,
    SpeechStarted,
    SpeechStopped,
    VadProgress,
    VectorSearchResult,
)

logger = logging.getLogger(__name__)

INPUT_SAMPLE_RATE = 24_000
ENGINE_SAMPLE_RATE = 16_000
SUPPORTED_INPUT_SAMPLE_RATES = frozenset({ENGINE_SAMPLE_RATE, INPUT_SAMPLE_RATE})

EventSender = Callable[[Any], Awaitable[None]]
AudioEventHandler = Callable[[InputAudioBufferAppendEvent], Awaitable[None]]
_DEFAULT_TURN_DETECTION = object()


def event_id() -> str:
    return f"event_{uuid4().hex}"


def item_id() -> str:
    return f"item_{uuid4().hex}"


def session_id() -> str:
    return f"sess_{uuid4().hex}"


def default_transcription_session(
    *,
    model: str,
    language: str,
    prefix_padding_ms: int,
    prompt_override: dict[str, str | None] | None = None,
    session_identifier: str | None = None,
    audio_format: dict[str, Any] | None = None,
    turn_detection: dict[str, Any] | None | object = _DEFAULT_TURN_DETECTION,
) -> AhaRealtimeTranscriptionSessionCreateRequest:
    if turn_detection is _DEFAULT_TURN_DETECTION:
        effective_turn_detection: dict[str, Any] | None = {
            "type": "server_vad",
            "prefix_padding_ms": prefix_padding_ms,
            "create_response": False,
        }
    elif turn_detection is None:
        effective_turn_detection = None
    else:
        effective_turn_detection = dict(cast(dict[str, Any], turn_detection))
        if effective_turn_detection.get("type") == "server_vad":
            effective_turn_detection.setdefault(
                "prefix_padding_ms",
                prefix_padding_ms,
            )
            effective_turn_detection["create_response"] = False
    payload = {
        "type": "transcription",
        "id": session_identifier,
        "object": "realtime.transcription_session",
        "audio": {
            "input": {
                "format": audio_format
                or {"type": "audio/pcm", "rate": INPUT_SAMPLE_RATE},
                "transcription": {
                    "model": model,
                    "language": language,
                    **(prompt_override or {}),
                },
                "turn_detection": effective_turn_detection,
            }
        },
    }
    return AhaRealtimeTranscriptionSessionCreateRequest.model_validate(payload)


def session_values(
    session: AhaRealtimeTranscriptionSessionCreateRequest,
    *,
    default_model: str,
    default_language: str,
) -> tuple[str, str]:
    payload = session.model_dump(
        mode="python",
        exclude_none=False,
        exclude_unset=True,
    )
    if payload.get("type") != "transcription":
        raise ValueError("第一版只支持 transcription session")
    audio_input = (payload.get("audio") or {}).get("input") or {}
    _transcription_audio_settings(session)
    transcription = audio_input.get("transcription") or {}
    requested_model = transcription.get("model")
    model = (
        requested_model.strip()
        if isinstance(requested_model, str) and requested_model.strip()
        else default_model
    )
    language = transcription.get("language")
    if not isinstance(language, str) or not language.strip():
        languages = transcription.get("languages")
        language = (
            languages[0]
            if isinstance(languages, list)
            and languages
            and isinstance(languages[0], str)
            else default_language
        )
    return model, language.strip()


class SessionConfigurationError(ValueError):
    def __init__(self, param: str, message: str) -> None:
        super().__init__(f"{param}: {message}")
        self.param = param


def soft_prompt_patch(payload: dict[str, Any], aha_version: str | None) -> dict[str, str | None]:
    audio_input = (payload.get("audio") or {}).get("input") or {}
    transcription = audio_input.get("transcription") or {}
    if "soft_prompt" not in transcription:
        return {}
    path = "session.audio.input.transcription.soft_prompt"
    if aha_version != "v1":
        raise SessionConfigurationError(path, "软提示词需要启用 x_aha=v1")
    value = transcription["soft_prompt"]
    if value is not None and (not isinstance(value, str) or not valid_prompt_id(value)):
        raise SessionConfigurationError(path, "请输入有效的软提示词 ID，或使用 null 清除")
    return {"soft_prompt": value}


def validate_transcription_input(audio_input: dict[str, Any]) -> None:
    prefix = "session.audio.input"
    for key in audio_input:
        if key not in {"format", "transcription", "turn_detection", "noise_reduction"}:
            raise SessionConfigurationError(f"{prefix}.{key}", "未知参数")
    if audio_input.get("noise_reduction") is not None:
        raise SessionConfigurationError(f"{prefix}.noise_reduction", "当前工作流不支持按会话配置降噪，请移除此参数")
    vad = audio_input.get("turn_detection")
    if vad is None:
        return
    path = f"{prefix}.turn_detection"
    if not isinstance(vad, dict) or vad.get("type") not in {"server_vad", "semantic_vad"}:
        raise SessionConfigurationError(path, "只支持 server_vad、semantic_vad 或 null")
    allowed = {"type", "create_response", "interrupt_response"}
    allowed |= ({"threshold", "prefix_padding_ms", "silence_duration_ms", "idle_timeout_ms"}
                if vad["type"] == "server_vad" else {"eagerness"})
    for key, value in vad.items():
        param = f"{path}.{key}"
        if key not in allowed:
            raise SessionConfigurationError(param, "未知参数")
        if key == "threshold" and (type(value) not in {int, float} or not 0 <= value <= 1):
            raise SessionConfigurationError(param, "必须是 0 到 1 的数值")
        if key in {"prefix_padding_ms", "silence_duration_ms"} and (type(value) is not int or value < 0):
            raise SessionConfigurationError(param, "必须是非负整数")
        if key == "idle_timeout_ms":
            raise SessionConfigurationError(param, "当前工作流不支持空闲超时")
        if key in {"create_response", "interrupt_response"} and type(value) is not bool:
            raise SessionConfigurationError(param, "必须是布尔值")
        if key == "eagerness" and value not in {"auto", "low", "medium", "high"}:
            raise SessionConfigurationError(param, "必须是 auto、low、medium 或 high")


def _transcription_audio_settings(
    session: AhaRealtimeTranscriptionSessionCreateRequest,
) -> tuple[dict[str, Any], dict[str, Any] | None]:
    payload = session.model_dump(
        mode="python",
        exclude_none=False,
        exclude_unset=True,
    )
    audio_input = (payload.get("audio") or {}).get("input") or {}
    validate_transcription_input(audio_input)
    audio_format = audio_input.get("format") or {
        "type": "audio/pcm",
        "rate": INPUT_SAMPLE_RATE,
    }
    format_type = audio_format.get("type")
    if format_type == "audio/pcm":
        sample_rate = audio_format.get("rate", INPUT_SAMPLE_RATE)
        if sample_rate not in SUPPORTED_INPUT_SAMPLE_RATES:
            raise ValueError("audio/pcm 输入只支持 16 kHz 或 24 kHz")
        audio_format = {"type": "audio/pcm", "rate": sample_rate}
    else:
        raise ValueError(f"不支持的输入音频格式: {format_type}")
    turn_detection = audio_input.get("turn_detection", {"type": "server_vad"})
    if turn_detection is not None and (
        not isinstance(turn_detection, dict)
        or turn_detection.get("type") not in {"server_vad", "semantic_vad"}
    ):
        raise ValueError("turn_detection 只支持 server_vad、semantic_vad 或 null")
    return audio_format, turn_detection


@dataclass
class _TranscriptItem:
    item_id: str
    start_sample: int
    end_sample: int
    sent_transcript: str = ""


@dataclass
class _PhysicalVadSegmentState:
    physical_segment_id: str
    start_sample: int
    sample_rate: int
    end_sample: int | None = None
    turn_id: str | None = None
    started_emitted: bool = False
    stopped_emitted: bool = False
    resolution: Literal["pending", "continued", "completed", "rejected"] = (
        "pending"
    )


@dataclass
class _VadTurnState:
    vad_turn_id: str
    segments: list[_PhysicalVadSegmentState]
    discarded: bool = False
    pending_completion: SpeechStopped | None = None


def _join_interim_parts(parts: list[str]) -> str:
    result = ""
    for raw in parts:
        part = raw.strip()
        if not part:
            continue
        separator = (
            " "
            if result
            and result[-1].isascii()
            and result[-1].isalnum()
            and part[0].isascii()
            and part[0].isalnum()
            else ""
        )
        result += separator + part
    return result


class RealtimeTranscriptionSession:
    """OpenAI Realtime 转写语义，不感知 WebSocket 或 WebRTC。"""

    def __init__(
        self,
        *,
        send_event: EventSender,
        session_service: AudioWorkflowSessionService,
        workflow_settings: WorkflowSettingsStore,
        model: str,
        target: RealtimeTarget,
        initial_session: Any | None = None,
        reservation: AudioWorkflowSessionReservation | None = None,
        audio_event_handler: AudioEventHandler | None = None,
        diagnostics_enabled: bool = False,
        aha_version: str | None = None,
        inferencer_pool: InferencerPool | None = None,
        responses_limiter: ResizableConcurrencyLimiter | None = None,
        tts_limiter: ResizableConcurrencyLimiter | None = None,
        tool_registry: ToolRegistry | None = None,
        send_audio: AudioSender | None = None,
        clear_audio: AudioClearer | None = None,
        voice_resolver: VoiceResolver | None = None,
        finish_audio: AudioFinisher | None = None,
        session_identifier: str | None = None,
        received_audio_cache_dir: Path = Path("./data-bin/cache"),
        agent_backend_gateway: AgentBackendGateway | None = None,
    ) -> None:
        self._send_event = send_event
        self._session_service = session_service
        self._workflow_config = workflow_settings.current().config
        self._workflow = (
            target.audio_workflow if isinstance(target, ActiveVoiceAgent) else target
        )
        physical_vad = speech_started_physical_vad(self._workflow.plan)
        if physical_vad is None:
            raise RuntimeError("所选工作流缺少物理 VAD 配置")
        _, physical_node = physical_vad
        self._physical_vad_config = physical_node.config
        self._reservation = reservation
        self._audio_event_handler = audio_event_handler
        self._aha_version = aha_version
        initial_payload = initial_session.model_dump(exclude_unset=True) if initial_session is not None else {}
        self._prompt_override = soft_prompt_patch(initial_payload, aha_version)
        self._can_clear_output_audio = clear_audio is not None
        self.session_id = session_identifier or session_id()
        self._received_audio_cache = (
            ReceivedAudioCache(
                self.session_id,
                block_seconds=(
                    self._workflow_config.received_audio_cache_block_seconds
                ),
                file_seconds=(self._workflow_config.received_audio_cache_file_seconds),
                root=received_audio_cache_dir,
            )
            if self._workflow_config.received_audio_cache_enabled
            else None
        )
        self.model = model
        self.language = self._workflow_config.default_language_code
        self._input_audio_format: dict[str, Any] = {
            "type": "audio/pcm",
            "rate": INPUT_SAMPLE_RATE,
        }
        self._commit_count = 0
        self._workflow_received_samples = 0
        self._workflow_committed_samples = 0
        self._turn_detection: dict[str, Any] | None = {"type": "server_vad"}
        if initial_session is not None and isinstance(target, ActiveAudioWorkflow):
            self.model, self.language = session_values(
                initial_session,
                default_model=self.model,
                default_language=self.language,
            )
            (
                self._input_audio_format,
                self._turn_detection,
            ) = _transcription_audio_settings(initial_session)
        self._agent: RealtimeAgentRuntime | None = None
        self._speaker_context_enabled = (
            target.speaker_context_enabled
            if isinstance(target, ActiveVoiceAgent)
            else False
        )
        if isinstance(target, ActiveVoiceAgent):
            if inferencer_pool is None:
                raise RuntimeError("语音智能体会话缺少引擎路由器")
            self._agent = RealtimeAgentRuntime(
                profile=target,
                inferencer_pool=inferencer_pool,
                send_event=self._send_event,
                send_audio=send_audio,
                clear_audio=clear_audio,
                responses_limiter=responses_limiter,
                tts_limiter=tts_limiter,
                tool_registry=tool_registry or ToolRegistry(),
                voice_resolver=voice_resolver,
                finish_audio=finish_audio,
                agent_backend_gateway=agent_backend_gateway,
                backend_extension_events_enabled=aha_version == "v1",
            )
            self.session = self._agent_session(initial_payload, self._prompt_override)
        else:
            self.session = default_transcription_session(
                prompt_override=self._prompt_override,
                model=self.model,
                language=self.language,
                session_identifier=self.session_id,
                prefix_padding_ms=round(
                    self._physical_vad_config.speech_pre_roll_seconds * 1000
                ),
                audio_format=self._input_audio_format,
                turn_detection=self._turn_detection,
            )
        self._transcription: AudioWorkflowSession | None = None
        self._session_context: Any | None = None
        self._workflow_task: asyncio.Task[None] | None = None
        self._active_item_id: str | None = None
        self._deferred_speech_starts: deque[SpeechStarted] = deque()
        self._vad_turn: _VadTurnState | None = None
        self._vad_turns: dict[str, _VadTurnState] = {}
        self._physical_vad_segments: dict[str, _PhysicalVadSegmentState] = {}
        self._pending_physical_vad_starts: deque[str] = deque()
        self._physical_vad_tombstones: set[str] = set()
        self._physical_vad_tombstone_order: deque[str] = deque()
        self._workflow_event_sequence = 0
        self._pending_items: deque[_TranscriptItem] = deque()
        self._deferred_primary_results: deque[AsrInferencer.Result] = deque()
        # 分角色 ASR 可在 primary completed 之后才返回；保留已提交 turn 的
        # 时间范围，才能把迟到的 segment 关联回正确的 Realtime item_id。
        self._speaker_item_history: deque[_TranscriptItem] = deque(maxlen=2_048)
        self._interim_segments: dict[tuple[int, int], str] = {}
        self._interim_item_id: str | None = None
        self._interim_revision = 0
        self._interim_sent_transcript = ""
        self._interim_was_sent = False
        self._interim_suppressed_item_id: str | None = None
        self._previous_item_id: str | None = None
        self._manual_audio_buffer = bytearray()
        self._audio_started = False
        self._closed = False
        self._discard_workflow_outputs = False
        self._workflow_failure: BaseException | None = None
        self._cluster_latest_result: DiarizationClusterResult | None = None
        self._cluster_last_completed: DiarizationClusterResult | None = None
        self._speaker_contexts: dict[tuple[int, int, int], SpeakerContext] = {}
        self._cluster_output_enabled = any(
            output.name == "diarization_cluster"
            for output in self._workflow.plan.definition.outputs
        )

    @property
    def audio_started(self) -> bool:
        return self._audio_started

    @property
    def input_audio_format(self) -> dict[str, Any]:
        if self._agent is not None:
            return copy.deepcopy(self._agent.options.input_audio_format)
        return copy.deepcopy(self._input_audio_format)

    @property
    def _manual_commit_enabled(self) -> bool:
        turn_detection = (
            self._agent.options.turn_detection
            if self._agent is not None
            else self._turn_detection
        )
        return turn_detection is None

    async def start(self) -> None:
        # 和 session.updated 一样保留显式 null，省略未设置的会话字段。
        payload = self.session if self._agent is not None else self.session.model_dump(
            mode="python", exclude_none=False, exclude_unset=True,
        )
        await self._send_event({
            "event_id": event_id(), "session": payload, "type": "session.created",
        })

    async def handle_client_event(self, event: AhaRealtimeClientEvent) -> None:
        if isinstance(
            event,
            (
                AhaAgentBackendApprovalResponseEvent,
                AhaAgentBackendQuestionResponseEvent,
                AhaAgentBackendCancelEvent,
            ),
        ):
            if self._aha_version != "v1":
                await self.send_error(
                    message="Agent Backend 控制事件需要协商 x_aha=v1",
                    code="aha_not_negotiated",
                    client_event_id=event.event_id,
                    param="type",
                )
                return
            if self._agent is None:
                await self.send_error(
                    message="当前会话不是语音智能体",
                    code="unsupported_event",
                    client_event_id=event.event_id,
                    param="type",
                )
                return
            try:
                if isinstance(event, AhaAgentBackendApprovalResponseEvent):
                    await self._agent.submit_backend_approval(
                        event.request_id,
                        event.approval_id,
                        approved=event.approved,
                    )
                elif isinstance(event, AhaAgentBackendQuestionResponseEvent):
                    await self._agent.submit_backend_question(
                        event.request_id,
                        [answer.model_dump(mode="python") for answer in event.answers],
                    )
                else:
                    await self._agent.cancel_backend()
            except ValueError as exc:
                await self.send_error(
                    message=str(exc),
                    code="agent_backend_invalid",
                    client_event_id=event.event_id,
                    param="type",
                )
            return
        if isinstance(event, SessionUpdateEvent):
            await self._handle_session_update(event)
            return
        if isinstance(event, InputAudioBufferAppendEvent):
            if self._audio_event_handler is None:
                await self.send_error(
                    message="WebRTC 音频必须通过 RTP 音轨发送",
                    code="unsupported_audio_event",
                    client_event_id=event.event_id,
                    param="type",
                )
            else:
                await self._audio_event_handler(event)
            return
        if isinstance(event, InputAudioBufferClearEvent):
            await self.reset()
            await self._send_event(
                InputAudioBufferClearedEvent(
                    event_id=event_id(),
                    type="input_audio_buffer.cleared",
                )
            )
            return
        if isinstance(event, ResponseCancelEvent):
            if self._agent is None:
                await self.send_error(
                    message="转写工作流没有可取消的响应",
                    code="unsupported_event",
                    client_event_id=event.event_id,
                )
            else:
                try:
                    await self._agent.interrupt(
                        reason="client_cancelled",
                        response_id=event.response_id,
                    )
                except ValueError as exc:
                    await self.send_error(
                        message=str(exc),
                        code="response_cancel_not_active",
                        client_event_id=event.event_id,
                        param="response_id",
                    )
            return
        if isinstance(event, ResponseCreateEvent):
            if self._agent is None:
                await self.send_error(
                    message="转写工作流不支持 response.create",
                    code="unsupported_event",
                    client_event_id=event.event_id,
                )
            else:
                try:
                    await self._agent.create_response(event.response)
                except ValueError as exc:
                    await self.send_error(
                        message=str(exc),
                        code="invalid_response",
                        client_event_id=event.event_id,
                        param="response",
                    )
            return
        if isinstance(event, ConversationItemCreateEvent):
            if self._agent is None:
                await self.send_error(
                    message="转写工作流不支持 conversation.item.create",
                    code="unsupported_event",
                    client_event_id=event.event_id,
                )
                return
            item = event.item
            try:
                add_to_conversation = True
                if item.type == "function_call_output":
                    add_to_conversation = await self._agent.submit_function_output(
                        item.call_id,
                        item.output,
                    )
                elif item.type == "mcp_approval_response":
                    add_to_conversation = await self._agent.submit_mcp_approval(
                        item.approval_request_id,
                        item.approve,
                    )
                if not add_to_conversation:
                    return
                created, previous = self._agent.create_conversation_item(
                    item,
                    previous_item_id=event.previous_item_id,
                )
                await self._send_event(
                    {
                        "type": "conversation.item.added",
                        "event_id": event_id(),
                        "previous_item_id": previous,
                        "item": created,
                    }
                )
                await self._send_event(
                    {
                        "type": "conversation.item.done",
                        "event_id": event_id(),
                        "previous_item_id": None,
                        "item": created,
                    }
                )
            except (ConversationMutationError, ValueError) as exc:
                await self.send_error(
                    message=str(exc),
                    code=getattr(
                        exc,
                        "code",
                        "invalid_conversation_item",
                    ),
                    client_event_id=event.event_id,
                    param=getattr(exc, "param", "item"),
                )
            return
        if isinstance(event, ConversationItemRetrieveEvent):
            if self._agent is None:
                await self.send_error(
                    message="转写工作流不支持 conversation item 操作",
                    code="unsupported_event",
                    client_event_id=event.event_id,
                )
                return
            try:
                item = self._agent.retrieve_conversation_item(event.item_id)
                await self._send_event(
                    {
                        "type": "conversation.item.retrieved",
                        "event_id": event_id(),
                        "item": item,
                    }
                )
            except ConversationMutationError as exc:
                await self.send_error(
                    message=str(exc),
                    code=exc.code,
                    client_event_id=event.event_id,
                    param=exc.param,
                )
            return
        if isinstance(event, ConversationItemDeleteEvent):
            if self._agent is None:
                await self.send_error(
                    message="转写工作流不支持 conversation item 操作",
                    code="unsupported_event",
                    client_event_id=event.event_id,
                )
                return
            try:
                self._agent.delete_conversation_item(event.item_id)
                await self._send_event(
                    {
                        "type": "conversation.item.deleted",
                        "event_id": event_id(),
                        "item_id": event.item_id,
                    }
                )
            except ConversationMutationError as exc:
                await self.send_error(
                    message=str(exc),
                    code=exc.code,
                    client_event_id=event.event_id,
                    param=exc.param,
                )
            return
        if isinstance(event, ConversationItemTruncateEvent):
            if self._agent is None:
                await self.send_error(
                    message="转写工作流不支持 conversation item 操作",
                    code="unsupported_event",
                    client_event_id=event.event_id,
                )
                return
            try:
                self._agent.truncate_conversation_item(
                    event.item_id,
                    content_index=event.content_index,
                    audio_end_ms=event.audio_end_ms,
                )
                await self._send_event(
                    {
                        "type": "conversation.item.truncated",
                        "event_id": event_id(),
                        "item_id": event.item_id,
                        "content_index": event.content_index,
                        "audio_end_ms": event.audio_end_ms,
                    }
                )
            except ConversationMutationError as exc:
                await self.send_error(
                    message=str(exc),
                    code=exc.code,
                    client_event_id=event.event_id,
                    param=exc.param,
                )
            return
        if isinstance(event, OutputAudioBufferClearEvent):
            if not self._can_clear_output_audio or self._agent is None:
                await self.send_error(
                    message=("output_audio_buffer.clear 仅支持 WebRTC 或 SIP 连接"),
                    code="invalid_value",
                    client_event_id=event.event_id,
                    param="type",
                )
                return
            try:
                response_id = await self._agent.clear_output_audio()
            except ValueError as exc:
                await self.send_error(
                    message=str(exc),
                    code="invalid_value",
                    client_event_id=event.event_id,
                    param="type",
                )
                return
            await self._send_event(
                {
                    "type": "output_audio_buffer.cleared",
                    "event_id": event_id(),
                    "response_id": response_id,
                }
            )
            return
        if isinstance(event, InputAudioBufferCommitEvent):
            if not self._audio_started:
                await self.send_error(
                    message="输入音频缓冲区为空",
                    code="input_audio_buffer_commit_empty",
                    client_event_id=event.event_id,
                    param="type",
                )
                return
            try:
                if self._manual_commit_enabled:
                    await self._commit_manual_audio()
                else:
                    previous_commits = self._commit_count
                    already_committed = (self._workflow_received_samples > 0 and
                                         self._workflow_received_samples <= self._workflow_committed_samples)
                    await self._finish_workflow(send_results=True)
                    if self._commit_count == previous_commits and self._workflow_failure is None:
                        await self.send_error(
                            message="VAD 未产生可提交的语音；音频可能为静音或已自动提交",
                            code=("input_audio_buffer_commit_empty" if already_committed
                                  else "input_audio_buffer_commit_no_speech"),
                            client_event_id=event.event_id,
                            param="type",
                        )
            except Exception as exc:
                await self._fail_pending_transcriptions(exc)
                await self.send_error(
                    message=str(exc) or "工作流收尾超时",
                    code="workflow_failed", client_event_id=event.event_id,
                    param="type",
                )
            finally:
                self._audio_started = False
            return
        await self.send_error(
            message=f"第一版不支持客户端事件: {event.type}",
            code="unsupported_event",
            client_event_id=getattr(event, "event_id", None),
            param="type",
        )

    async def append_engine_audio(self, audio: bytes) -> None:
        if self._closed:
            raise RuntimeError("Realtime 转写会话已经关闭")
        if len(audio) % 2:
            raise ValueError("PCM S16LE 音频字节数必须为偶数")
        if not audio:
            return
        if self._received_audio_cache is not None:
            self._received_audio_cache.append(audio)
        self._audio_started = True
        if self._manual_commit_enabled:
            self._manual_audio_buffer.extend(audio)
            return
        if self._workflow_task is None:
            await self._start_workflow()
        assert self._transcription is not None
        self._workflow_received_samples += len(audio) // 2
        await self._transcription.append(audio)

    async def finish_audio(self) -> None:
        await self._finish_workflow(send_results=True)

    async def finish_input(self) -> None:
        if self._agent is not None:
            await self._agent.finish_input()

    async def send_error(
        self,
        *,
        message: str,
        code: str,
        client_event_id: str | None = None,
        param: str | None = None,
    ) -> None:
        await self._send_event(
            RealtimeErrorEvent(
                error=RealtimeError(
                    message=message,
                    type="invalid_request_error",
                    code=code,
                    event_id=client_event_id,
                    param=param,
                ),
                event_id=event_id(),
                type="error",
            )
        )

    async def reset(self) -> None:
        try:
            await self._finish_workflow(send_results=False)
        finally:
            await self._clear_interim("input_audio_buffer_cleared")
            self._active_item_id = None
            self._deferred_speech_starts.clear()
            self._discard_vad_state()
            self._pending_items.clear()
            self._deferred_primary_results.clear()
            self._speaker_item_history.clear()
            self._manual_audio_buffer.clear()
            self._audio_started = False

    async def close(self) -> None:
        if self._closed:
            return
        self._closed = True
        try:
            if self._agent is not None:
                await self._agent.close()
        finally:
            self._manual_audio_buffer.clear()
            self._deferred_speech_starts.clear()
            self._discard_vad_state()
            try:
                await self._finish_workflow(send_results=False)
            finally:
                if self._received_audio_cache is not None:
                    await self._received_audio_cache.close()

    async def _commit_manual_audio(self) -> None:
        audio = bytes(self._manual_audio_buffer)
        self._manual_audio_buffer.clear()
        committed_item = _TranscriptItem(
            item_id=item_id(),
            start_sample=0,
            end_sample=len(audio) // 2,
        )
        await self._emit_committed_item(committed_item)
        self._manual_speech_detected = False
        await self._start_workflow()
        assert self._transcription is not None
        chunk_bytes = self._workflow_config.min_chunk_bytes
        for offset in range(0, len(audio), chunk_bytes):
            await self._transcription.append(
                audio[offset : offset + chunk_bytes]
            )
        await self._finish_workflow(send_results=True)
        self._active_item_id = None
        self._deferred_speech_starts.clear()

        if (self._workflow_failure is None and self._pending_items
                and self._pending_items[0] is committed_item):
            if self._manual_speech_detected:
                raise RuntimeError("检测到语音但工作流未返回最终转写结果")
            await self._emit_completed_transcription(committed_item, "")
            self._pending_items.popleft()

    def _agent_session(self, payload: dict, override: dict[str, str | None]) -> dict:
        assert self._agent is not None
        audio_input = (payload.get("audio") or {}).get("input") or {}
        # 只消费允许覆盖的字段，其余转写设置继续由智能体的模型锁校验。
        transcription = audio_input.get("transcription")
        if isinstance(transcription, dict) and transcription.keys() <= {"soft_prompt"}:
            del audio_input["transcription"]
        if payload:
            self._agent.update_options(payload)
        document = self._agent.session_document(model=self.model)
        if override:
            document["audio"]["input"]["transcription"] = dict(override)
        return document

    async def _handle_session_update(self, event: SessionUpdateEvent) -> None:
        payload = event.session.model_dump(mode="python", exclude_none=False, exclude_unset=True)
        try:
            override = self._prompt_override | soft_prompt_patch(payload, self._aha_version)
        except SessionConfigurationError as exc:
            await self.send_error(message=str(exc), code="invalid_session",
                                  client_event_id=event.event_id, param=exc.param)
            return
        if self._audio_started and override != self._prompt_override:
            await self.send_error(
                message="修改软提示词前请先清空或提交音频缓冲区",
                code="session_update_after_audio", client_event_id=event.event_id,
                param="session.audio.input.transcription.soft_prompt",
            )
            return
        if self._agent is not None:
            try:
                requested_model = payload.get("model")
                if requested_model is not None and requested_model != self.model:
                    raise ValueError("session model 在建连后不可修改")
                self.session = self._agent_session(payload, override)
                self._prompt_override = override
            except ValueError as exc:
                await self.send_error(
                    message=str(exc),
                    code="invalid_session",
                    client_event_id=event.event_id,
                    param="session",
                )
                return
            await self._send_event(
                {
                    "event_id": event_id(),
                    "session": self.session,
                    "type": "session.updated",
                }
            )
            return
        try:
            patch = payload
            audio_input = (patch.get("audio") or {}).get("input") or {}
            requested_vad = audio_input.get("turn_detection")
            if isinstance(requested_vad, dict):
                # The published graph is immutable. These per-session controls
                # have no runtime binding; reporting them as effective is misleading.
                validate_transcription_input(audio_input)
                for key in ("threshold", "prefix_padding_ms", "silence_duration_ms", "eagerness"):
                    if key in requested_vad:
                        raise SessionConfigurationError(
                            f"session.audio.input.turn_detection.{key}",
                            "当前工作流不支持此按会话覆盖参数，请移除后重试",
                        )
                if requested_vad.get("type") == "semantic_vad":
                    raise SessionConfigurationError(
                        "session.audio.input.turn_detection.type",
                        "当前工作流不支持按会话切换语义 VAD，请在工作流中配置",
                    )
            current_input = {
                "format": self._input_audio_format,
                "transcription": {"model": self.model, "language": self.language},
                "turn_detection": self._turn_detection,
            }
            for key, value in audio_input.items():
                if key == "transcription" and isinstance(value, dict):
                    current_input[key] = {**current_input[key], **value}
                else:
                    current_input[key] = value
            patch["audio"] = {"input": current_input}
            requested = AhaRealtimeTranscriptionSessionCreateRequest.model_validate(patch)
            model, language = session_values(
                requested,
                default_model=self.model,
                default_language=self.language,
            )
            input_audio_format, turn_detection = _transcription_audio_settings(
                requested
            )
        except ValueError as exc:
            await self.send_error(
                message=str(exc),
                code="invalid_session",
                client_event_id=event.event_id,
                param=getattr(exc, "param", "session"),
            )
            return
        if self._audio_started and (
            model != self.model or input_audio_format != self._input_audio_format
            or turn_detection != self._turn_detection
        ):
            await self.send_error(
                message=(
                    "收到音频后必须先清空或显式提交输入缓冲区，"
                    "才能修改音频格式或转写模型"
                ),
                code="session_update_after_audio",
                client_event_id=event.event_id,
                param="session",
            )
            return
        self._prompt_override = override
        self.model = model
        self.language = language
        self._input_audio_format = input_audio_format
        self._turn_detection = turn_detection
        self.session = default_transcription_session(
            prompt_override=self._prompt_override,
            model=self.model,
            language=self.language,
            session_identifier=self.session_id,
            prefix_padding_ms=round(
                self._physical_vad_config.speech_pre_roll_seconds * 1000
            ),
            audio_format=self._input_audio_format,
            turn_detection=self._turn_detection,
        )
        await self._send_event(
            {"event_id": event_id(), "session": self.session.model_dump(
                mode="python", exclude_none=False, exclude_unset=True
            ), "type": "session.updated"}
        )

    async def _start_workflow(self) -> None:
        self._workflow_received_samples = 0
        self._workflow_committed_samples = 0
        self._discard_workflow_outputs = False
        self._workflow_failure = None
        self._cluster_latest_result = None
        self._cluster_last_completed = None
        options = AsrInferencer.Options(
            sample_rate=ENGINE_SAMPLE_RATE,
            language_code=self.language,
            enable_automatic_punctuation=True,
            **self._prompt_override,
        )
        if self._reservation is not None:
            self._transcription = await self._reservation.create(
                options=options,
                include_vad_events=True,
                include_physical_vad_events=self._aha_version == "v1",
                include_vad_progress=self._aha_version == "v1",
                include_interim_transcripts=(
                    self._aha_version == "v1"
                    and not self._manual_commit_enabled
                ),
                include_vector_search=self._aha_version == "v1",
                include_speaker_filter=(
                    self._agent is not None or self._aha_version == "v1"
                ),
                include_diarization=self._aha_version == "v1",
                workflow=self._workflow,
            )
        else:
            self._session_context = self._session_service.open(
                options,
                include_vad_events=True,
                include_physical_vad_events=self._aha_version == "v1",
                include_vad_progress=self._aha_version == "v1",
                include_interim_transcripts=(
                    self._aha_version == "v1"
                    and not self._manual_commit_enabled
                ),
                include_vector_search=self._aha_version == "v1",
                include_speaker_filter=(
                    self._agent is not None or self._aha_version == "v1"
                ),
                include_diarization=self._aha_version == "v1",
                workflow=self._workflow,
            )
            self._transcription = await self._session_context.__aenter__()
        self._workflow_task = asyncio.create_task(
            self._run_workflow(),
            name="audio-harness-realtime-workflow",
        )

    async def _run_workflow(self) -> None:
        try:
            assert self._transcription is not None
            async for output in self._transcription.outputs():
                if self._discard_workflow_outputs:
                    continue
                await self._handle_workflow_event(
                    output.name,
                    output.payload,
                    sequence=output.sequence,
                )
        except asyncio.CancelledError:
            raise
        except Exception as exc:
            self._workflow_failure = exc
            if self._discard_workflow_outputs:
                return
            logger.exception("Realtime 工作流失败")
            await self._fail_pending_transcriptions(exc)
            with suppress(Exception):
                await self.send_error(
                    message=str(exc),
                    code="workflow_failed",
                )

    async def _fail_pending_transcriptions(self, exc: BaseException) -> None:
        while self._pending_items:
            item = self._pending_items.popleft()
            with suppress(Exception):
                await self._send_event(
                    ConversationItemInputAudioTranscriptionFailedEvent(
                        content_index=0,
                        error=TranscriptionError(
                            code="transcription_failed",
                            message=str(exc),
                            param=None,
                            type="server_error",
                        ),
                        event_id=event_id(),
                        item_id=item.item_id,
                        type=(
                            "conversation.item."
                            "input_audio_transcription.failed"
                        ),
                    )
                )

    async def _start_active_item(
        self,
        *,
        start_sample: int,
        sample_rate: int,
    ) -> None:
        if self._active_item_id is not None:
            return
        if self._interim_item_id is not None:
            await self._clear_interim("superseded")
        interrupt_response = (
            self._agent is not None
            and self._agent.active_response_id is not None
            and self._agent.options.turn_detection is not None
            and self._agent.options.turn_detection.get(
                "interrupt_response",
                True,
            )
        )
        self._active_item_id = item_id()
        self._interim_item_id = self._active_item_id
        self._interim_suppressed_item_id = None
        if self._manual_commit_enabled:
            return
        await self._send_event(
            InputAudioBufferSpeechStartedEvent(
                audio_start_ms=round(start_sample * 1000 / sample_rate),
                event_id=event_id(),
                item_id=self._active_item_id,
                type="input_audio_buffer.speech_started",
            )
        )
        if interrupt_response:
            assert self._agent is not None
            await self._agent.interrupt(reason="turn_detected")
        await self._emit_interim_snapshot(sample_rate)

    def _vad_item_id(self) -> str | None:
        return self._active_item_id or self._interim_item_id

    @staticmethod
    def _physical_segment_ids(event: Any) -> tuple[str, ...]:
        values = tuple(getattr(event, "physical_segment_ids", ()) or ())
        if values:
            return tuple(dict.fromkeys(values))
        value = getattr(event, "physical_segment_id", None)
        return (value,) if isinstance(value, str) and value else ()

    def _remember_physical_vad_tombstone(self, segment_id: str) -> None:
        if segment_id in self._physical_vad_tombstones:
            return
        while len(self._physical_vad_tombstone_order) >= 2_048:
            expired = self._physical_vad_tombstone_order.popleft()
            self._physical_vad_tombstones.discard(expired)
        self._physical_vad_tombstone_order.append(segment_id)
        self._physical_vad_tombstones.add(segment_id)

    def _discard_vad_state(self) -> None:
        for segment_id in self._physical_vad_segments:
            self._remember_physical_vad_tombstone(segment_id)
        self._vad_turn = None
        self._vad_turns.clear()
        self._physical_vad_segments.clear()
        self._pending_physical_vad_starts.clear()

    def _new_vad_turn(self) -> _VadTurnState:
        turn = _VadTurnState(
            vad_turn_id=f"vturn_{uuid4().hex}",
            segments=[],
        )
        self._vad_turns[turn.vad_turn_id] = turn
        self._vad_turn = turn
        return turn

    async def _assign_physical_segment(
        self,
        segment: _PhysicalVadSegmentState,
        turn: _VadTurnState,
    ) -> None:
        segment.turn_id = turn.vad_turn_id
        turn.segments.append(segment)
        segment.started_emitted = True
        await self._send_event(
            AhaVadPhysicalSpeechStartedEvent(
                type="x_aha.vad.physical_speech_started",
                event_id=event_id(),
                vad_turn_id=turn.vad_turn_id,
                physical_segment_id=segment.physical_segment_id,
                **({"item_id": item_id} if (item_id := self._vad_item_id()) is not None else {}),
                audio_start_ms=round(
                    segment.start_sample * 1000 / segment.sample_rate
                ),
            )
        )
        if segment.end_sample is not None:
            await self._emit_physical_segment_stopped(segment)

    async def _release_pending_physical_starts(self) -> None:
        while self._pending_physical_vad_starts:
            turn = self._vad_turn
            if turn is not None:
                if not turn.segments:
                    return
                if turn.segments[-1].resolution != "continued":
                    return
            else:
                turn = self._new_vad_turn()
            segment_id = self._pending_physical_vad_starts.popleft()
            segment = self._physical_vad_segments.get(segment_id)
            if segment is None or segment.turn_id is not None:
                continue
            await self._assign_physical_segment(segment, turn)
            if segment.resolution == "continued":
                continue
            await self._try_finalize_vad_turn(turn)
            return

    async def _handle_physical_speech_started(
        self,
        event: SpeechStarted,
    ) -> None:
        if self._aha_version != "v1":
            return
        physical_segment_id = event.physical_segment_id
        if physical_segment_id is None:
            logger.warning(
                "忽略缺少 physical_segment_id 的主物理 VAD started: "
                "sequence=%s start_sample=%s",
                self._workflow_event_sequence,
                event.start_sample,
            )
            return
        if physical_segment_id in self._physical_vad_segments:
            logger.debug("忽略重复物理 VAD started: %s", physical_segment_id)
            return
        if physical_segment_id in self._physical_vad_tombstones:
            logger.debug("忽略已结束物理 VAD started: %s", physical_segment_id)
            return
        segment = _PhysicalVadSegmentState(
            physical_segment_id=physical_segment_id,
            start_sample=event.start_sample,
            sample_rate=event.sample_rate,
        )
        self._physical_vad_segments[physical_segment_id] = segment
        turn = self._vad_turn
        if turn is None:
            await self._assign_physical_segment(segment, self._new_vad_turn())
            return
        if turn.segments and turn.segments[-1].resolution == "continued":
            await self._assign_physical_segment(segment, turn)
            return
        self._pending_physical_vad_starts.append(physical_segment_id)

    async def _emit_physical_segment_stopped(
        self,
        segment: _PhysicalVadSegmentState,
    ) -> None:
        if segment.stopped_emitted or segment.turn_id is None:
            return
        assert segment.end_sample is not None
        segment.stopped_emitted = True
        await self._send_event(
            AhaVadPhysicalSpeechStoppedEvent(
                type="x_aha.vad.physical_speech_stopped",
                event_id=event_id(),
                vad_turn_id=segment.turn_id,
                physical_segment_id=segment.physical_segment_id,
                **({"item_id": item_id} if (item_id := self._vad_item_id()) is not None else {}),
                audio_start_ms=round(
                    segment.start_sample * 1000 / segment.sample_rate
                ),
                audio_end_ms=round(
                    segment.end_sample * 1000 / segment.sample_rate
                ),
            )
        )
        turn = self._vad_turns.get(segment.turn_id)
        if turn is not None:
            await self._try_finalize_vad_turn(turn)

    async def _handle_physical_speech_stopped(
        self,
        event: SpeechStopped,
    ) -> None:
        if self._aha_version != "v1":
            return
        physical_segment_id = event.physical_segment_id
        if physical_segment_id is None:
            logger.warning(
                "忽略缺少 physical_segment_id 的主物理 VAD stopped: "
                "sequence=%s range=%s-%s",
                self._workflow_event_sequence,
                event.start_sample,
                event.end_sample,
            )
            return
        segment = self._physical_vad_segments.get(physical_segment_id)
        if segment is None:
            if physical_segment_id in self._physical_vad_tombstones:
                logger.debug("忽略重复物理 VAD stopped: %s", physical_segment_id)
            else:
                logger.warning(
                    "忽略无法关联的主物理 VAD stopped: "
                    "sequence=%s physical_segment_id=%s range=%s-%s",
                    self._workflow_event_sequence,
                    physical_segment_id,
                    event.start_sample,
                    event.end_sample,
                )
            return
        if segment.end_sample is not None:
            logger.debug("忽略重复物理 VAD stopped: %s", physical_segment_id)
            return
        if (
            segment.start_sample != event.start_sample
            or segment.sample_rate != event.sample_rate
        ):
            logger.warning(
                "主物理 VAD started/stopped 边界不一致，采用 started 时间轴: "
                "sequence=%s physical_segment_id=%s started=%s/%s stopped=%s/%s",
                self._workflow_event_sequence,
                physical_segment_id,
                segment.start_sample,
                segment.sample_rate,
                event.start_sample,
                event.sample_rate,
            )
        segment.end_sample = event.end_sample
        await self._emit_physical_segment_stopped(segment)

    def _turn_for_physical_ids(
        self,
        physical_segment_ids: tuple[str, ...],
    ) -> _VadTurnState | None:
        segments = [
            self._physical_vad_segments.get(physical_segment_id)
            for physical_segment_id in physical_segment_ids
        ]
        if not physical_segment_ids or any(
            segment is None or segment.turn_id is None
            for segment in segments
        ):
            return None
        turn_ids = {segment.turn_id for segment in segments if segment}
        if len(turn_ids) != 1:
            return None
        return self._vad_turns.get(next(iter(turn_ids)))

    def _all_physical_ids_are_tombstones(
        self,
        physical_segment_ids: tuple[str, ...],
    ) -> bool:
        return bool(physical_segment_ids) and all(
            physical_segment_id in self._physical_vad_tombstones
            for physical_segment_id in physical_segment_ids
        )

    async def _emit_vad_turn_completed(
        self,
        turn: _VadTurnState,
        event: SpeechStopped,
        *,
        item_id_value: str,
    ) -> None:
        ordered = sorted(
            turn.segments,
            key=lambda segment: (
                segment.start_sample,
                segment.physical_segment_id,
            ),
        )
        await self._send_event(
            AhaVadTurnCompletedEvent(
                type="x_aha.vad.turn_completed",
                event_id=event_id(),
                vad_turn_id=turn.vad_turn_id,
                item_id=item_id_value,
                audio_start_ms=round(
                    event.start_sample * 1000 / event.sample_rate
                ),
                audio_end_ms=round(
                    event.end_sample * 1000 / event.sample_rate
                ),
                physical_segment_ids=[
                    segment.physical_segment_id for segment in ordered
                ],
            )
        )

    async def _handle_standard_speech_stopped(
        self,
        event: SpeechStopped,
        *,
        turn: _VadTurnState | None,
    ) -> None:
        if event.last_segment_start_sample is not None:
            self._consume_deferred_speech_starts(
                through_start_sample=event.last_segment_start_sample,
                sample_rate=event.sample_rate,
            )
        if self._active_item_id is None and not self._manual_commit_enabled:
            self._consume_deferred_speech_starts(
                through_start_sample=event.start_sample,
                sample_rate=event.sample_rate,
            )
            await self._start_active_item(
                start_sample=event.start_sample,
                sample_rate=event.sample_rate,
            )
        self._workflow_committed_samples = max(
            self._workflow_committed_samples,
            round(event.end_sample * ENGINE_SAMPLE_RATE / event.sample_rate),
        )
        current_item_id = self._active_item_id or item_id()
        self._active_item_id = None
        if self._manual_commit_enabled:
            self._manual_speech_detected = True
            self._deferred_speech_starts.clear()
            self._discard_vad_state()
            return
        item = _TranscriptItem(
            item_id=current_item_id,
            start_sample=event.start_sample,
            end_sample=event.end_sample,
        )
        self._pending_items.append(item)
        if turn is not None:
            await self._emit_vad_turn_completed(
                turn,
                event,
                item_id_value=current_item_id,
            )
        await self._send_event(
            InputAudioBufferSpeechStoppedEvent(
                audio_end_ms=round(
                    event.end_sample * 1000 / event.sample_rate
                ),
                event_id=event_id(),
                item_id=current_item_id,
                type="input_audio_buffer.speech_stopped",
            )
        )
        await self._emit_committed_item(item, append_pending=False)
        await self._promote_deferred_speech_start()

    async def _close_vad_turn(self, turn: _VadTurnState) -> None:
        for segment in turn.segments:
            self._physical_vad_segments.pop(
                segment.physical_segment_id,
                None,
            )
            self._remember_physical_vad_tombstone(
                segment.physical_segment_id
            )
        self._vad_turns.pop(turn.vad_turn_id, None)
        if self._vad_turn is turn:
            self._vad_turn = None
        await self._release_pending_physical_starts()

    async def _try_finalize_vad_turn(self, turn: _VadTurnState) -> None:
        if self._vad_turns.get(turn.vad_turn_id) is not turn:
            return
        if not turn.discarded and turn.pending_completion is None:
            return
        if any(not segment.stopped_emitted for segment in turn.segments):
            return
        if not turn.discarded:
            assert turn.pending_completion is not None
            await self._handle_standard_speech_stopped(
                turn.pending_completion,
                turn=turn,
            )
        await self._close_vad_turn(turn)

    async def _handle_vad_turn_progress(
        self,
        event: AsrInferencer.Result,
    ) -> None:
        physical_segment_ids = self._physical_segment_ids(event)
        if self._all_physical_ids_are_tombstones(physical_segment_ids):
            logger.debug(
                "忽略已关闭物理段的 VAD turn_progress: %s",
                physical_segment_ids,
            )
            return
        turn = self._turn_for_physical_ids(physical_segment_ids)
        if turn is None and self._vad_turn is not None:
            matching = [
                segment
                for segment in self._vad_turn.segments
                if segment.start_sample == event.start_sample
            ]
            turn = self._vad_turn if matching else None
            physical_segment_ids = tuple(
                segment.physical_segment_id for segment in matching
            )
        if turn is None or not physical_segment_ids:
            logger.warning(
                "忽略无法关联物理段的 VAD turn_progress: "
                "sequence=%s physical_segment_ids=%s range=%s-%s",
                self._workflow_event_sequence,
                physical_segment_ids,
                event.start_sample,
                event.end_sample,
            )
            return
        last = self._physical_vad_segments.get(physical_segment_ids[-1])
        if last is None or last.turn_id != turn.vad_turn_id:
            return
        last.resolution = "continued"
        await self._release_pending_physical_starts()

    async def _handle_vad_turn_completed(
        self,
        event: SpeechStopped,
    ) -> None:
        physical_segment_ids = self._physical_segment_ids(event)
        if self._all_physical_ids_are_tombstones(physical_segment_ids):
            logger.debug(
                "忽略已关闭物理段的 VAD speech_stopped: %s",
                physical_segment_ids,
            )
            return
        turn = self._turn_for_physical_ids(physical_segment_ids)
        if turn is None and self._vad_turn is not None:
            matching = [
                segment
                for segment in self._vad_turn.segments
                if (
                    event.last_segment_start_sample is None
                    or segment.start_sample
                    <= event.last_segment_start_sample
                )
            ]
            if matching:
                turn = self._vad_turn
                physical_segment_ids = tuple(
                    segment.physical_segment_id for segment in matching
                )
        if turn is None or not physical_segment_ids:
            logger.warning(
                "VAD speech_stopped 无法关联物理段，继续发送标准事件: "
                "sequence=%s physical_segment_ids=%s range=%s-%s",
                self._workflow_event_sequence,
                physical_segment_ids,
                event.start_sample,
                event.end_sample,
            )
            await self._handle_standard_speech_stopped(event, turn=None)
            return
        last = self._physical_vad_segments.get(physical_segment_ids[-1])
        if last is not None:
            last.resolution = "completed"
        turn.pending_completion = event
        await self._try_finalize_vad_turn(turn)

    def _defer_speech_start(self, event: SpeechStarted) -> None:
        if self._deferred_speech_starts:
            latest = self._deferred_speech_starts[-1]
            if latest == event:
                return
            if latest.sample_rate != event.sample_rate:
                raise ValueError("同一 Realtime 会话的 VAD 采样率必须保持一致")
            if event.start_sample < latest.start_sample:
                raise ValueError("VAD speech_started 时间必须单调非递减")
        self._deferred_speech_starts.append(event)

    def _consume_deferred_speech_starts(
        self,
        *,
        through_start_sample: int,
        sample_rate: int,
    ) -> None:
        while self._deferred_speech_starts:
            event = self._deferred_speech_starts[0]
            if event.sample_rate != sample_rate:
                raise ValueError("同一 Realtime 会话的 VAD 采样率必须保持一致")
            if event.start_sample > through_start_sample:
                return
            self._deferred_speech_starts.popleft()

    async def _promote_deferred_speech_start(self) -> None:
        if self._active_item_id is not None or not self._deferred_speech_starts:
            return
        event = self._deferred_speech_starts.popleft()
        await self._start_active_item(
            start_sample=event.start_sample,
            sample_rate=event.sample_rate,
        )

    async def _handle_workflow_event(
        self,
        output_name: str,
        event: Any,
        *,
        sequence: int | None = None,
    ) -> None:
        if sequence is None:
            self._workflow_event_sequence = (
                getattr(self, "_workflow_event_sequence", 0) + 1
            )
        else:
            self._workflow_event_sequence = sequence
        if output_name == "vad_progress" and isinstance(event, VadProgress):
            if self._aha_version != "v1":
                return
            await self._send_event(
                AhaVadProgressEvent(
                    type="x_aha.vad.progress",
                    event_id=event_id(),
                    processed_audio_ms=round(
                        event.processed_samples * 1000 / event.sample_rate
                    ),
                    **({"final": True} if event.final else {}),
                )
            )
            return
        if output_name == "physical_speech_started" and isinstance(
            event,
            SpeechStarted,
        ):
            await self._handle_physical_speech_started(event)
            return
        if output_name == "physical_speech_stopped" and isinstance(
            event,
            SpeechStopped,
        ):
            await self._handle_physical_speech_stopped(event)
            return
        if output_name == "diarization_local" and isinstance(
            event,
            DiarizationLocalResult,
        ):
            if self._aha_version != "v1":
                return
            common = {
                "event_id": event_id(),
                "batch_id": event.batch_id,
                "batch_audio_start_ms": round(
                    event.batch_start_sample * 1000 / event.sample_rate
                ),
                "batch_audio_end_ms": round(
                    event.batch_end_sample * 1000 / event.sample_rate
                ),
                "speech_duration_ms": round(
                    event.speech_samples * 1000 / event.sample_rate
                ),
                "segments": [
                    {
                        "segment_id": segment.segment_id,
                        "audio_start_ms": round(
                            segment.start_sample * 1000 / event.sample_rate
                        ),
                        "audio_end_ms": round(
                            segment.end_sample * 1000 / event.sample_rate
                        ),
                        "speaker": segment.speaker,
                        "local_speaker_id": segment.local_speaker_id,
                    }
                    for segment in event.segments
                ],
                "latency_ms": round(event.latency_ms, 3),
            }
            if event.sequence is not None:
                common["sequence"] = event.sequence
            event_class = {
                "delta": AhaDiarizationLocalDeltaEvent,
                "completed": AhaDiarizationLocalCompletedEvent,
                "failed": AhaDiarizationLocalFailedEvent,
            }[event.phase]
            if event.phase == "failed":
                common["error"] = {
                    "code": event.error_code or "diarization_failed",
                    "message": event.error_message or "说话人分离失败",
                }
            await self._send_event(
                event_class(
                    type=f"x_aha.diarization.local.{event.phase}",
                    **common,
                )
            )
            return
        if output_name == "speaker_transcript" and isinstance(
            event,
            SpeakerTranscriptionResult,
        ):
            if self._aha_version != "v1":
                return
            matching_items = (
                *self._pending_items,
                *getattr(self, "_speaker_item_history", ()),
            )
            matched_item = next(
                (
                    item
                    for item in matching_items
                    # 一个持续说话人轮次可以横跨多个 VAD item；关联轮次
                    # 起点所在的真实 item，而非误挂到切换后的 active item。
                    if item.start_sample <= event.source_start_sample < item.end_sample
                ),
                None,
            )
            current_item_id = (
                matched_item.item_id
                if matched_item is not None
                else self._active_item_id or self._interim_item_id
            )
            if current_item_id is None:
                # 不伪造 item_id：该字段是 AHA speaker 事件关联 OpenAI turn
                # 的必填主键。丢弃无法关联的可选片段结果，而非中止整个工作流。
                logger.warning(
                    "分角色转写结果缺少关联 Realtime item，已跳过: "
                    "segment_id=%s source=%s",
                    event.segment_id,
                    event.item_source_id,
                )
                return
            common = {
                "event_id": event_id(),
                "item_id": current_item_id,
                "item_source_id": event.item_source_id,
                "segment_id": event.segment_id,
                "batch_id": event.batch_id,
                "local_speaker_id": event.local_speaker_id,
                "speaker": event.speaker,
                "audio_start_ms": round(event.start_sample * 1000 / event.sample_rate),
                "audio_end_ms": round(event.end_sample * 1000 / event.sample_rate),
            }
            if event.language_code is not None:
                common["language"] = event.language_code
            if event.phase == "delta":
                common["delta"] = event.text
                event_class = AhaSpeakerTranscriptionDeltaEvent
            elif event.phase == "completed":
                common["transcript"] = event.text
                event_class = AhaSpeakerTranscriptionCompletedEvent
            else:
                common["error"] = {
                    "code": event.error_code or "speaker_transcription_failed",
                    "message": event.error_message or "说话人片段转写失败",
                }
                event_class = AhaSpeakerTranscriptionFailedEvent
            await self._send_event(
                event_class(
                    type=("x_aha.input_audio_transcription.speaker." f"{event.phase}"),
                    **common,
                )
            )
            return
        if output_name == "diarization_cluster" and isinstance(
            event,
            DiarizationClusterResult,
        ):
            if self._aha_version != "v1":
                return
            latest = getattr(self, "_cluster_latest_result", None)
            if latest is None or event.revision > latest.revision:
                self._cluster_latest_result = event
            if event.phase == "completed":
                completed = getattr(self, "_cluster_last_completed", None)
                if completed is None or event.revision > completed.revision:
                    self._cluster_last_completed = event
            common = {
                "event_id": event_id(),
                "revision": event.revision,
                "replaces_revision": event.replaces_revision,
            }
            if event.phase == "completed":
                common["full_snapshot"] = True
                common["assignments"] = [
                    {
                        "segment_id": assignment.segment_id,
                        "local_speaker_id": assignment.local_speaker_id,
                        "speaker_id": assignment.speaker_id,
                    }
                    for assignment in event.assignments
                ]
                event_class = AhaDiarizationClusterCompletedEvent
            else:
                common["error"] = {
                    "code": event.error_code or "diarization_cluster_failed",
                    "message": event.error_message or "说话人聚类失败",
                }
                event_class = AhaDiarizationClusterFailedEvent
            await self._send_event(
                event_class(
                    type=f"x_aha.diarization.cluster.{event.phase}",
                    **common,
                )
            )
            return
        if output_name == "speaker_filter" and isinstance(
            event,
            SpeakerFilterResult,
        ):
            key = (event.start_sample, event.end_sample, event.sample_rate)
            speaker_context = (
                speaker_context_from_result(event)
                if self._speaker_context_enabled
                else None
            )
            if speaker_context is None:
                self._speaker_contexts.pop(key, None)
            else:
                self._speaker_contexts[key] = speaker_context
            if self._aha_version != "v1":
                return
            common = {
                "event_id": event_id(),
                "audio_start_ms": round(event.start_sample * 1000 / event.sample_rate),
                "audio_end_ms": round(event.end_sample * 1000 / event.sample_rate),
            }
            if event.status == "matched":
                assert event.speaker_id is not None and event.score is not None
                await self._send_event(
                    AhaSpeakerFilterMatchedEvent(
                        type="x_aha.speaker_filter.matched",
                        speaker_id=event.speaker_id,
                        score=event.score,
                        **common,
                    )
                )
            elif event.status == "rejected":
                await self._send_event(
                    AhaSpeakerFilterRejectedEvent(
                        type="x_aha.speaker_filter.rejected",
                        reason=cast(Any, event.reason),
                        **common,
                    )
                )
            else:
                await self._send_event(
                    AhaSpeakerFilterFailedEvent(
                        type="x_aha.speaker_filter.failed",
                        error={
                            "code": event.reason,
                            "message": "说话人过滤失败",
                        },
                        **common,
                    )
                )
            if event.status != "matched":
                physical_segment_ids = self._physical_segment_ids(event)
                if self._all_physical_ids_are_tombstones(physical_segment_ids):
                    logger.debug(
                        "忽略已关闭物理段的说话人过滤结果: %s",
                        physical_segment_ids,
                    )
                    return
                turn = self._turn_for_physical_ids(physical_segment_ids)
                if turn is None and self._vad_turn is not None:
                    matching = [
                        segment
                        for segment in self._vad_turn.segments
                        if segment.start_sample >= event.start_sample
                        and segment.start_sample < event.end_sample
                    ]
                    if matching:
                        turn = self._vad_turn
                        physical_segment_ids = tuple(
                            segment.physical_segment_id for segment in matching
                        )
                if turn is None:
                    logger.warning(
                        "说话人过滤结果无法关联物理段: "
                        "sequence=%s physical_segment_ids=%s range=%s-%s",
                        self._workflow_event_sequence,
                        physical_segment_ids,
                        event.start_sample,
                        event.end_sample,
                    )
                else:
                    turn.discarded = True
                    last = self._physical_vad_segments.get(physical_segment_ids[-1])
                    if last is not None:
                        last.resolution = "rejected"
                    await self._try_finalize_vad_turn(turn)
            return
        if output_name == "vector_search" and isinstance(event, VectorSearchResult):
            if self._aha_version != "v1":
                return
            current_item_id = self._active_item_id or self._interim_item_id
            if current_item_id is None and self._pending_items:
                current_item_id = self._pending_items[0].item_id
            common = {
                "event_id": event_id(),
                "audio_start_ms": round(event.start_sample * 1000 / event.sample_rate),
                "audio_end_ms": round(event.end_sample * 1000 / event.sample_rate),
                "collection_name": event.collection_name,
                "vector_name": event.vector_name,
            }
            if current_item_id is not None:
                common["item_id"] = current_item_id
            if event.error_code is not None:
                await self._send_event(
                    AhaVectorSearchFailedEvent(
                        type="x_aha.vector.search.failed",
                        **common,
                        error={
                            "code": event.error_code,
                            "message": event.error_message or "人物搜索失败",
                        },
                    )
                )
            else:
                await self._send_event(
                    AhaVectorSearchCompletedEvent(
                        type="x_aha.vector.search.completed",
                        **common,
                        groups=list(event.groups),
                        latency_ms=round(event.latency_ms, 3),
                        embedding=(
                            list(event.embedding)
                            if event.embedding is not None
                            else None
                        ),
                    )
                )
            return
        if output_name == "interim_transcript":
            if (
                self._aha_version == "v1"
                and not self._manual_commit_enabled
                and isinstance(event, AsrInferencer.Result)
            ):
                await self._handle_interim_transcript(event)
            return
        if output_name == "turn_progress":
            if (
                self._aha_version == "v1"
                and not self._manual_commit_enabled
                and isinstance(event, AsrInferencer.Result)
                and not event.turn_completed
            ):
                await self._handle_vad_turn_progress(event)
                if self._active_item_id is None:
                    self._consume_deferred_speech_starts(
                        through_start_sample=event.start_sample,
                        sample_rate=event.sample_rate,
                    )
                    await self._start_active_item(
                        start_sample=event.start_sample,
                        sample_rate=event.sample_rate,
                    )
            return
        if isinstance(event, SpeechStarted):
            if self._active_item_id is not None:
                self._defer_speech_start(event)
                return
            if self._deferred_speech_starts:
                self._defer_speech_start(event)
                await self._promote_deferred_speech_start()
                return
            await self._start_active_item(
                start_sample=event.start_sample,
                sample_rate=event.sample_rate,
            )
            return
        if isinstance(event, SpeechStopped):
            if self._aha_version == "v1":
                await self._handle_vad_turn_completed(event)
            else:
                await self._handle_standard_speech_stopped(
                    event,
                    turn=None,
                )
            return
        if not isinstance(event, AsrInferencer.Result):
            return
        if (
            not self._pending_items
            and not self._manual_commit_enabled
            and (self._active_item_id is not None or self._vad_turn is not None)
        ):
            # Independent DAG outlets can deliver ASR before the VAD stop under
            # backpressure. Wait for that item's lifecycle instead of inventing
            # a second item. Bound the deferred branch just like other queues.
            if (
                len(self._deferred_primary_results)
                >= self._workflow_config.result_queue_capacity
            ):
                raise RuntimeError("主转写等待 VAD 边界的结果队列已满")
            self._deferred_primary_results.append(event)
            return
        await self._handle_primary_transcript(event)

    async def _handle_primary_transcript(self, event: AsrInferencer.Result) -> None:
        # 一个 VAD item 可对应多个说话人转写。先按到达顺序处理旧结果，
        # 避免新结果创建的 item 被 _emit_committed_item 内的旧结果消费。
        while self._deferred_primary_results:
            await self._apply_primary_transcript(self._deferred_primary_results.popleft())
        await self._apply_primary_transcript(event)

    async def _apply_primary_transcript(self, event: AsrInferencer.Result) -> None:
        if not self._pending_items:
            await self._emit_committed_item(
                _TranscriptItem(
                    item_id=item_id(),
                    start_sample=event.start_sample,
                    end_sample=event.end_sample,
                ),
                drain_deferred=False,
            )
        item = self._pending_items[0]
        if self._interim_suppressed_item_id != item.item_id:
            await self._clear_interim(
                "primary_transcript_started",
                suppress_item_id=item.item_id,
            )
        delta = (
            event.transcript[len(item.sent_transcript) :]
            if event.transcript.startswith(item.sent_transcript)
            else ""
        )
        if delta:
            item.sent_transcript = event.transcript
            await self._send_event(
                ConversationItemInputAudioTranscriptionDeltaEvent(
                    event_id=event_id(),
                    item_id=item.item_id,
                    type=("conversation.item." "input_audio_transcription.delta"),
                    content_index=0,
                    delta=delta,
                    logprobs=None,
                )
            )
        if event.is_final:
            speaker_context = self._speaker_contexts.pop(
                (event.start_sample, event.end_sample, event.sample_rate),
                None,
            )
            await self._emit_completed_transcription(
                item,
                event.transcript,
                sample_rate=event.sample_rate,
            )
            self._pending_items.popleft()
            if self._agent is not None and event.transcript.strip():
                self._agent.add_transcribed_audio(
                    item.item_id,
                    event.transcript,
                )
                turn_detection = self._agent.options.turn_detection
                if turn_detection is not None and turn_detection.get(
                    "create_response",
                    True,
                ):
                    await self._agent.respond(
                        event.transcript,
                        input_item_id=item.item_id,
                        speaker_context=speaker_context,
                    )

    async def _handle_interim_transcript(
        self,
        event: AsrInferencer.Result,
    ) -> None:
        current_item_id = self._active_item_id or self._interim_item_id
        if current_item_id is None and self._pending_items:
            current_item_id = self._pending_items[0].item_id
        if current_item_id == self._interim_suppressed_item_id:
            return
        key = (event.start_sample, event.end_sample)
        self._interim_segments[key] = event.transcript
        if current_item_id is None:
            return
        self._interim_item_id = current_item_id
        await self._emit_interim_snapshot(event.sample_rate)

    async def _emit_interim_snapshot(self, sample_rate: int) -> None:
        if self._interim_item_id is None or not self._interim_segments:
            return
        ordered = sorted(self._interim_segments.items())
        transcript = _join_interim_parts([text for _, text in ordered])
        if transcript == self._interim_sent_transcript:
            return
        self._interim_revision += 1
        self._interim_sent_transcript = transcript
        self._interim_was_sent = True
        await self._send_event(
            AhaInputAudioTranscriptionInterimEvent(
                type="x_aha.input_audio_transcription.interim",
                event_id=event_id(),
                item_id=self._interim_item_id,
                content_index=0,
                revision=self._interim_revision,
                transcript=transcript,
                audio_start_ms=round(
                    ordered[0][0][0] * 1000 / sample_rate
                ),
                audio_end_ms=round(
                    max(key[1] for key, _ in ordered) * 1000 / sample_rate
                ),
            )
        )

    async def _clear_interim(
        self,
        reason: str,
        *,
        suppress_item_id: str | None = None,
    ) -> None:
        current_item_id = self._interim_item_id
        if self._interim_was_sent and current_item_id is not None:
            await self._send_event(
                AhaInputAudioTranscriptionInterimClearedEvent(
                    type="x_aha.input_audio_transcription.interim_cleared",
                    event_id=event_id(),
                    item_id=current_item_id,
                    reason=cast(
                        Literal["primary_transcript_started", "superseded"],
                        reason,
                    ),
                )
            )
        self._interim_segments.clear()
        self._interim_item_id = None
        self._interim_revision = 0
        self._interim_sent_transcript = ""
        self._interim_was_sent = False
        self._interim_suppressed_item_id = suppress_item_id

    async def _emit_committed_item(
        self,
        item: _TranscriptItem,
        *,
        append_pending: bool = True,
        drain_deferred: bool = True,
    ) -> None:
        self._commit_count += 1
        if append_pending:
            self._pending_items.append(item)
        self._speaker_item_history.append(item)
        previous_item_id = self._previous_item_id
        await self._send_event(
            InputAudioBufferCommittedEvent(
                event_id=event_id(),
                item_id=item.item_id,
                previous_item_id=previous_item_id,
                type="input_audio_buffer.committed",
            )
        )
        realtime_item = RealtimeConversationItemUserMessage(
            content=[{"type": "input_audio"}],
            id=item.item_id,
            object="realtime.item",
            role="user",
            status="completed",
            type="message",
        ).model_dump(mode="python", exclude_none=True)
        await self._send_event(
            {
                "event_id": event_id(),
                "item": realtime_item,
                "previous_item_id": previous_item_id,
                "type": "conversation.item.added",
            }
        )
        await self._send_event(
            {
                "event_id": event_id(),
                "item": realtime_item,
                "previous_item_id": None,
                "type": "conversation.item.done",
            }
        )
        self._previous_item_id = item.item_id

        if drain_deferred:
            # 一个 VAD 段可能已有多条 final；全部排空，即使第一个
            # final 消耗了原生 item，也为后续结果建立各自的生命周期。
            while self._deferred_primary_results:
                await self._apply_primary_transcript(
                    self._deferred_primary_results.popleft()
                )

    async def _emit_completed_transcription(
        self,
        item: _TranscriptItem,
        transcript: str,
        *,
        sample_rate: int = ENGINE_SAMPLE_RATE,
    ) -> None:
        await self._send_event(
            ConversationItemInputAudioTranscriptionCompletedEvent(
                content_index=0,
                event_id=event_id(),
                item_id=item.item_id,
                transcript=transcript,
                type=(
                    "conversation.item.input_audio_transcription.completed"
                ),
                usage=UsageTranscriptTextUsageDuration(
                    seconds=(item.end_sample - item.start_sample) / sample_rate,
                    type="duration",
                ),
                languages=None,
                logprobs=None,
            )
        )

    async def _finish_workflow(self, *, send_results: bool) -> None:
        task = self._workflow_task
        if task is None:
            return
        failure: BaseException | None = None
        transcription = self._transcription
        try:
            if not send_results:
                self._discard_workflow_outputs = True
            async def drain() -> None:
                if self._transcription is not None:
                    await self._transcription.finish()
                await task

            await asyncio.wait_for(
                drain(), timeout=getattr(
                    getattr(self, "_workflow_config", None),
                    "realtime_finish_timeout_seconds", 120.0,
                ),
            )
        except BaseException as exc:
            failure = exc
        if send_results and not isinstance(failure, asyncio.CancelledError):
            if failure is not None:
                self._workflow_failure = failure
            try:
                await self._emit_final_cluster_snapshot(
                    transcription.processed_samples
                    if transcription is not None
                    else 0
                )
            except BaseException as exc:
                if failure is None:
                    failure = exc
                else:
                    logger.error(
                        "Realtime 工作流失败后的最终聚类事件发送也发生异常",
                        exc_info=(type(exc), exc, exc.__traceback__),
                    )
        if not task.done():
            task.cancel()
        await asyncio.gather(task, return_exceptions=True)
        try:
            if self._session_context is not None:
                await self._session_context.__aexit__(None, None, None)
            elif self._reservation is not None:
                await self._reservation.close_session()
        except BaseException as exc:
            if failure is None:
                failure = exc
            else:
                logger.error(
                    "Realtime 工作流失败后的资源释放也发生异常",
                    exc_info=(type(exc), exc, exc.__traceback__),
                )
        finally:
            self._workflow_task = None
            self._session_context = None
            self._transcription = None
        if failure is not None:
            raise failure
        if send_results and self._workflow_failure is not None:
            raise self._workflow_failure
        if send_results and self._pending_items and not self._manual_commit_enabled:
            raise RuntimeError("工作流结束但未返回最终转写结果")

    async def _emit_final_cluster_snapshot(
        self,
        processed_samples: int,
    ) -> None:
        if (
            self._aha_version != "v1"
            or not self._cluster_output_enabled
            or self._discard_workflow_outputs
        ):
            return
        latest = self._cluster_latest_result
        completed = self._cluster_last_completed
        revision = (latest.revision if latest is not None else 0) + 1
        replaces_revision = completed.revision if completed is not None else None
        processed_audio_ms = round(
            processed_samples * 1000 / ENGINE_SAMPLE_RATE
        )
        failed = self._workflow_failure is not None or (
            latest is not None and latest.phase == "failed"
        )
        common = {
            "event_id": event_id(),
            "revision": revision,
            "replaces_revision": replaces_revision,
            "final": True,
            "processed_audio_ms": processed_audio_ms,
        }
        if failed:
            if self._workflow_failure is not None:
                code = "workflow_failed"
                message = str(self._workflow_failure)
            else:
                assert latest is not None
                code = latest.error_code or "diarization_cluster_failed"
                message = latest.error_message or "说话人聚类失败"
            await self._send_event(
                AhaDiarizationClusterFailedEvent(
                    type="x_aha.diarization.cluster.failed",
                    **common,
                    error={"code": code, "message": message},
                )
            )
            return
        assignments = completed.assignments if completed is not None else ()
        await self._send_event(
            AhaDiarizationClusterCompletedEvent(
                type="x_aha.diarization.cluster.completed",
                **common,
                full_snapshot=True,
                assignments=[
                    {
                        "segment_id": assignment.segment_id,
                        "local_speaker_id": assignment.local_speaker_id,
                        "speaker_id": assignment.speaker_id,
                    }
                    for assignment in assignments
                ],
            )
        )
