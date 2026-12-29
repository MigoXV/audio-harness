from __future__ import annotations

import asyncio
import base64
import json
from types import SimpleNamespace

from aha.contracts.json_codec import decode_client_event, encode_server_event
import pytest
from openai.types.realtime import RealtimeClientEvent, RealtimeServerEvent
from pydantic import TypeAdapter

from audio_harness.configs.workflow import WorkflowRuntimeConfig
from audio_harness.inferencers.asr.base import AsrInferencer
from audio_harness.serving.realtime.session import RealtimeTranscriptionSession
from audio_harness.serving.realtime.core import RealtimeConnection, RealtimeConnectionMode
from audio_harness.serving.realtime.connection import RealtimeTranscriptionService
from audio_harness.serving.realtime.tools import ToolRegistry
from audio_harness.workflows.events import (
    SpeakerFilterResult,
    SpeechStarted,
    SpeechStopped,
    VectorSearchResult,
)
from tests.test_agent_runtime import (
    BlockingResponses,
    ClientToolThenTextResponses,
    FakePool,
    _profile,
)
from tests.graph_fakes import static_audio_workflow


_CLIENT_EVENTS = SimpleNamespace(validate_python=decode_client_event)
_SERVER_EVENTS = TypeAdapter(RealtimeServerEvent)


class _Settings:
    def __init__(self, config: WorkflowRuntimeConfig | None = None) -> None:
        self.snapshot = SimpleNamespace(
            config=config or WorkflowRuntimeConfig()
        )

    def current(self):
        return self.snapshot


@pytest.mark.asyncio
async def test_realtime_session_uses_received_audio_cache_snapshot(
    monkeypatch: pytest.MonkeyPatch,
    tmp_path,
) -> None:
    calls: list[tuple] = []

    class _Cache:
        def __init__(
            self,
            session_id: str,
            *,
            block_seconds: int,
            file_seconds: int,
            root,
        ) -> None:
            calls.append(
                ("create", session_id, block_seconds, file_seconds, root)
            )

        def append(self, audio: bytes) -> None:
            calls.append(("append", audio))

        async def close(self) -> None:
            calls.append(("close",))

    monkeypatch.setattr(
        "audio_harness.serving.realtime.session.ReceivedAudioCache",
        _Cache,
    )

    async def send_event(_event) -> None:
        return None

    session = RealtimeTranscriptionSession(
        send_event=send_event,
        session_service=object(),  # type: ignore[arg-type]
        workflow_settings=_Settings(
            WorkflowRuntimeConfig(
                received_audio_cache_enabled=True,
                received_audio_cache_block_seconds=7,
                received_audio_cache_file_seconds=21,
            )
        ),  # type: ignore[arg-type]
        model="audio",
        target=_profile().audio_workflow,
        session_identifier="sess_cache",
        received_audio_cache_dir=tmp_path,
    )
    session._turn_detection = None

    await session.append_engine_audio(b"\x00\x00\x01\x00")
    await session.close()

    assert calls == [
        ("create", "sess_cache", 7, 21, tmp_path),
        ("append", b"\x00\x00\x01\x00"),
        ("close",),
    ]


class _AgentRoute:
    def __init__(self, target) -> None:
        self.target = target

    async def resolve(self, model: str):
        if model != "voice-agent":
            raise RuntimeError("not found")
        return self.target


class _DisconnectedWebSocket:
    def __init__(self) -> None:
        self.accepted = False
        self.closed: tuple[int, str] | None = None
        self.events: list[dict] = []

    async def accept(self) -> None:
        self.accepted = True

    async def close(self, code: int = 1000, reason: str = "") -> None:
        self.closed = (code, reason)

    async def send_json(self, payload: dict) -> None:
        self.events.append(payload)

    async def receive(self):
        return {"type": "websocket.disconnect", "code": 1000, "reason": ""}


class _ScriptedWebSocket(_DisconnectedWebSocket):
    def __init__(self, messages: list[dict]) -> None:
        super().__init__()
        self.messages = list(messages)

    async def receive(self):
        if self.messages:
            return {
                "type": "websocket.receive",
                "text": json.dumps(self.messages.pop(0)),
            }
        return await super().receive()


@pytest.mark.asyncio
async def test_voice_agent_wss_handshake_emits_only_official_session_created() -> None:
    websocket = _DisconnectedWebSocket()
    service = RealtimeTranscriptionService(
        session_service=object(),  # type: ignore[arg-type]
        workflow_settings=_Settings(),  # type: ignore[arg-type]
        models=_AgentRoute(_profile()),  # type: ignore[arg-type]
        max_message_bytes=1024,
        inferencer_pool=FakePool(),  # type: ignore[arg-type]
    )

    await service.handle(
        websocket,  # type: ignore[arg-type]
        mode=RealtimeConnectionMode.REALTIME,
        model="voice-agent",
    )

    assert websocket.accepted is True
    assert [event["type"] for event in websocket.events] == ["session.created"]
    assert _SERVER_EVENTS.validate_python(websocket.events[0]).session.type == (
        "realtime"
    )


@pytest.mark.asyncio
async def test_speaker_filter_workflow_session_update_succeeds() -> None:
    _pool, _workflows, workflow = static_audio_workflow(
        asr=object(),
        vad=object(),
        semantic_vad=object(),
        speaker_filter=True,
    )
    websocket = _ScriptedWebSocket(
        [
            {
                "type": "session.update",
                "event_id": "update-filtered",
                "session": {
                    "type": "transcription",
                    "audio": {"input": {"transcription": {"model": "voice-agent"}}},
                },
            }
        ]
    )
    service = RealtimeTranscriptionService(
        session_service=object(),  # type: ignore[arg-type]
        workflow_settings=_Settings(),  # type: ignore[arg-type]
        models=_AgentRoute(workflow),  # type: ignore[arg-type]
        max_message_bytes=1024,
    )

    await service.handle(websocket)  # type: ignore[arg-type]

    assert [event["type"] for event in websocket.events] == [
        "session.created",
        "session.updated",
    ]
    assert all(_SERVER_EVENTS.validate_python(event) for event in websocket.events)


@pytest.mark.asyncio
async def test_dynamic_session_initialization_failure_is_protocol_error(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    def fail_session(*_args, **_kwargs):
        raise RuntimeError("invalid workflow")

    monkeypatch.setattr(
        RealtimeConnection,
        "_new_session",
        fail_session,
    )
    websocket = _ScriptedWebSocket(
        [
            {
                "type": "session.update",
                "event_id": "update-invalid",
                "session": {
                    "type": "transcription",
                    "audio": {"input": {"transcription": {"model": "voice-agent"}}},
                },
            }
        ]
    )
    service = RealtimeTranscriptionService(
        session_service=object(),  # type: ignore[arg-type]
        workflow_settings=_Settings(),  # type: ignore[arg-type]
        models=_AgentRoute(_profile().audio_workflow),  # type: ignore[arg-type]
        max_message_bytes=1024,
    )

    await service.handle(websocket)  # type: ignore[arg-type]

    assert [event["type"] for event in websocket.events] == [
        "session.created",
        "error",
    ]
    error = websocket.events[-1]["error"]
    assert error["code"] == "model_workflow_invalid"
    assert error["event_id"] == "update-invalid"
    assert error["param"] == "session.audio.input.transcription.model"
    assert websocket.closed is None


@pytest.mark.asyncio
async def test_fixed_model_initialization_failure_closes_cleanly(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    def fail_session(*_args, **_kwargs):
        raise RuntimeError("invalid workflow")

    monkeypatch.setattr(
        RealtimeConnection,
        "_new_session",
        fail_session,
    )
    websocket = _DisconnectedWebSocket()
    service = RealtimeTranscriptionService(
        session_service=object(),  # type: ignore[arg-type]
        workflow_settings=_Settings(),  # type: ignore[arg-type]
        models=_AgentRoute(_profile()),  # type: ignore[arg-type]
        max_message_bytes=1024,
    )

    await service.handle(
        websocket,  # type: ignore[arg-type]
        mode=RealtimeConnectionMode.REALTIME,
        model="voice-agent",
    )

    assert [event["type"] for event in websocket.events] == ["error"]
    assert websocket.events[0]["error"]["code"] == "model_workflow_invalid"
    assert websocket.closed == (1011, "Model workflow invalid")


@pytest.mark.asyncio
async def test_realtime_model_rejects_plain_audio_workflow_before_accept() -> None:
    websocket = _DisconnectedWebSocket()
    profile = _profile()
    service = RealtimeTranscriptionService(
        session_service=object(),  # type: ignore[arg-type]
        workflow_settings=_Settings(),  # type: ignore[arg-type]
        models=_AgentRoute(profile.audio_workflow),  # type: ignore[arg-type]
        max_message_bytes=1024,
    )

    await service.handle(
        websocket,  # type: ignore[arg-type]
        mode=RealtimeConnectionMode.REALTIME,
        model="voice-agent",
    )

    assert websocket.accepted is False
    assert websocket.closed == (
        4400,
        "model must resolve to an active voice agent",
    )


@pytest.mark.asyncio
async def test_voice_agent_supports_complete_sdk_client_event_surface() -> None:
    emitted: list[dict] = []
    appended_audio: list[str] = []
    pool = FakePool()
    blocking = BlockingResponses(expected=1)
    pool.responses = blocking

    async def send_event(event) -> None:
        emitted.append(encode_server_event(event))

    async def append_audio(event) -> None:
        appended_audio.append(event.audio)

    session = RealtimeTranscriptionSession(
        send_event=send_event,
        session_service=object(),  # type: ignore[arg-type]
        workflow_settings=_Settings(),  # type: ignore[arg-type]
        model="voice-agent",
        target=_profile(),
        audio_event_handler=append_audio,
        inferencer_pool=pool,  # type: ignore[arg-type]
        tool_registry=ToolRegistry(),
    )

    async def send(payload: dict) -> None:
        await session.handle_client_event(_CLIENT_EVENTS.validate_python(payload))

    await session.start()
    await send(
        {
            "type": "session.update",
            "event_id": "update",
            "session": {
                "type": "realtime",
                "output_modalities": ["text"],
            },
        }
    )
    await send(
        {
            "type": "conversation.item.create",
            "event_id": "create-user",
            "item": {
                "id": "user-1",
                "type": "message",
                "role": "user",
                "content": [{"type": "input_text", "text": "hello"}],
            },
        }
    )
    await send(
        {
            "type": "conversation.item.retrieve",
            "event_id": "retrieve-user",
            "item_id": "user-1",
        }
    )
    await send(
        {
            "type": "conversation.item.create",
            "event_id": "create-assistant",
            "previous_item_id": "user-1",
            "item": {
                "id": "assistant-audio",
                "type": "message",
                "role": "assistant",
                "content": [
                    {
                        "type": "output_audio",
                        "audio": "AA==",
                        "transcript": "heard",
                    }
                ],
            },
        }
    )
    await send(
        {
            "type": "conversation.item.truncate",
            "event_id": "truncate",
            "item_id": "assistant-audio",
            "content_index": 0,
            "audio_end_ms": 0,
        }
    )
    encoded = base64.b64encode(b"\0\0" * 120).decode("ascii")
    await send(
        {
            "type": "input_audio_buffer.append",
            "event_id": "append",
            "audio": encoded,
        }
    )
    await send({"type": "input_audio_buffer.clear", "event_id": "clear"})
    await send({"type": "input_audio_buffer.commit", "event_id": "commit"})
    await send({"type": "output_audio_buffer.clear", "event_id": "output-clear"})
    await send(
        {
            "type": "response.create",
            "event_id": "response-create",
            "response": {
                "conversation": "none",
                "output_modalities": ["text"],
                "input": [
                    {
                        "type": "message",
                        "role": "user",
                        "content": [{"type": "input_text", "text": "oob"}],
                    }
                ],
            },
        }
    )
    await asyncio.wait_for(blocking.started.wait(), timeout=1)
    response_id = next(
        event["response"]["id"]
        for event in reversed(emitted)
        if event["type"] == "response.created"
    )
    await send(
        {
            "type": "response.cancel",
            "event_id": "response-cancel",
            "response_id": response_id,
        }
    )
    await send(
        {
            "type": "conversation.item.delete",
            "event_id": "delete-user",
            "item_id": "user-1",
        }
    )
    await session.close()

    assert appended_audio == [base64.b64decode(encoded)]
    assert {event["type"] for event in emitted} >= {
        "session.created",
        "session.updated",
        "conversation.item.added",
        "conversation.item.done",
        "conversation.item.retrieved",
        "conversation.item.truncated",
        "conversation.item.deleted",
        "input_audio_buffer.cleared",
        "response.created",
        "response.done",
        "error",
    }
    errors = {event["error"]["code"] for event in emitted if event["type"] == "error"}
    assert errors == {"input_audio_buffer_commit_empty", "invalid_value"}
    created_session = next(
        event["session"] for event in emitted if event["type"] == "session.created"
    )
    updated_session = next(
        event["session"] for event in emitted if event["type"] == "session.updated"
    )
    assert updated_session["id"] == created_session["id"]
    assert all(not event["type"].startswith("audio_harness.") for event in emitted)
    assert all(_SERVER_EVENTS.validate_python(event) for event in emitted)


@pytest.mark.asyncio
async def test_speech_started_interrupt_emits_turn_detected_reason() -> None:
    emitted: list[dict] = []
    cleared: list[int] = []
    pool = FakePool()
    blocking = BlockingResponses(expected=1)
    pool.responses = blocking

    async def send_event(event) -> None:
        emitted.append(encode_server_event(event))

    async def clear_audio(epoch: int) -> None:
        cleared.append(epoch)

    session = RealtimeTranscriptionSession(
        send_event=send_event,
        session_service=object(),  # type: ignore[arg-type]
        workflow_settings=_Settings(),  # type: ignore[arg-type]
        model="voice-agent",
        target=_profile(),
        inferencer_pool=pool,  # type: ignore[arg-type]
        clear_audio=clear_audio,
        tool_registry=ToolRegistry(),
    )
    await session.start()
    await session.handle_client_event(
        _CLIENT_EVENTS.validate_python(
            {
                "type": "response.create",
                "event_id": "response-create",
                "response": {
                    "conversation": "auto",
                    "output_modalities": ["audio"],
                },
            }
        )
    )
    await asyncio.wait_for(blocking.started.wait(), timeout=1)

    await session._handle_workflow_event(
        "speech_started",
        SpeechStarted(start_sample=240, sample_rate=24_000),
    )
    await session.close()

    done = next(event for event in emitted if event["type"] == "response.done")
    assert done["response"]["status"] == "cancelled"
    assert done["response"]["status_details"] == {
        "type": "cancelled",
        "reason": "turn_detected",
    }
    assert cleared
    assert emitted[-1]["type"] == "output_audio_buffer.cleared"
    assert all(_SERVER_EVENTS.validate_python(event) for event in emitted)


@pytest.mark.asyncio
async def test_voice_agent_x_aha_emits_immediate_physical_events() -> None:
    emitted: list[dict] = []

    async def send_event(event) -> None:
        emitted.append(encode_server_event(event))

    session = RealtimeTranscriptionSession(
        send_event=send_event,
        session_service=object(),  # type: ignore[arg-type]
        workflow_settings=_Settings(),  # type: ignore[arg-type]
        model="voice-agent",
        target=_profile(),
        inferencer_pool=FakePool(),  # type: ignore[arg-type]
        tool_registry=ToolRegistry(),
        aha_version="v1",
    )
    await session.start()
    started = SpeechStarted(
        start_sample=240,
        sample_rate=24_000,
        physical_segment_id="pseg_1",
    )
    await session._handle_workflow_event(
        "physical_speech_started",
        started,
    )
    await session._handle_workflow_event(
        "speech_started",
        started,
    )
    await session._handle_workflow_event(
        "physical_speech_stopped",
        SpeechStopped(
            start_sample=240,
            end_sample=12_000,
            sample_rate=24_000,
            physical_segment_id="pseg_1",
        ),
    )
    await session._handle_workflow_event(
        "turn_progress",
        AsrInferencer.Result(
            transcript="还没说完",
            is_final=False,
            start_sample=240,
            end_sample=12_000,
            sample_rate=24_000,
            turn_completed=False,
            language_code="zh-CN",
        ),
    )
    await session.close()

    assert [event["type"] for event in emitted] == [
        "session.created",
        "x_aha.vad.physical_speech_started",
        "input_audio_buffer.speech_started",
        "x_aha.vad.physical_speech_stopped",
    ]
    started_extension = emitted[1]
    extension = emitted[-1]
    assert "item_id" not in started_extension
    assert extension["item_id"] == emitted[2]["item_id"]
    assert extension["physical_segment_id"] == "pseg_1"
    assert extension["vad_turn_id"] == started_extension["vad_turn_id"]
    assert all(
        _SERVER_EVENTS.validate_python(event)
        for event in emitted
        if not event["type"].startswith("x_aha.")
    )


@pytest.mark.asyncio
async def test_x_aha_vector_search_events_are_emitted_before_item_exists() -> None:
    emitted: list[dict] = []

    async def send_event(event) -> None:
        emitted.append(encode_server_event(event))

    session = RealtimeTranscriptionSession(
        send_event=send_event,
        session_service=object(),  # type: ignore[arg-type]
        workflow_settings=_Settings(),  # type: ignore[arg-type]
        model="voice-agent",
        target=_profile(),
        inferencer_pool=FakePool(),  # type: ignore[arg-type]
        tool_registry=ToolRegistry(),
        aha_version="v1",
    )
    await session.start()

    await session._handle_workflow_event(
        "vector_search",
        VectorSearchResult(
            start_sample=16_000,
            end_sample=32_000,
            sample_rate=16_000,
            collection_name="voiceprints",
            vector_name="eres2netv2",
            groups=(
                {
                    "speaker_id": "speaker-1",
                    "score": 0.91,
                    "observation": {
                        "point_id": "point-1",
                        "payload": {"speaker_id": "speaker-1"},
                    },
                },
            ),
            latency_ms=12.5,
        ),
    )
    await session._handle_workflow_event(
        "vector_search",
        VectorSearchResult(
            start_sample=32_000,
            end_sample=48_000,
            sample_rate=16_000,
            collection_name="voiceprints",
            vector_name="eres2netv2",
            groups=(),
            latency_ms=4.0,
            error_code="vector_search_failed",
            error_message="人物检索不可用",
        ),
    )
    await session.close()

    assert [event["type"] for event in emitted] == [
        "session.created",
        "x_aha.vector.search.completed",
        "x_aha.vector.search.failed",
    ]
    completed_event, failed_event = emitted[-2:]
    assert "item_id" not in completed_event
    assert completed_event["groups"][0]["speaker_id"] == "speaker-1"
    assert "item_id" not in failed_event
    assert failed_event["error"] == {
        "code": "vector_search_failed",
        "message": "人物检索不可用",
    }


@pytest.mark.asyncio
async def test_x_aha_turn_progress_starts_item_after_semantic_rollover() -> None:
    emitted: list[dict] = []

    async def send_event(event) -> None:
        emitted.append(encode_server_event(event))

    session = RealtimeTranscriptionSession(
        send_event=send_event,
        session_service=object(),  # type: ignore[arg-type]
        workflow_settings=_Settings(),  # type: ignore[arg-type]
        model="voice-agent",
        target=_profile(),
        inferencer_pool=FakePool(),  # type: ignore[arg-type]
        tool_registry=ToolRegistry(),
        aha_version="v1",
    )
    await session.start()
    await session._handle_workflow_event(
        "speech_started",
        SpeechStarted(start_sample=0, sample_rate=24_000),
    )
    first_item_id = emitted[-1]["item_id"]
    await session._handle_workflow_event(
        "speech_stopped",
        SpeechStopped(
            start_sample=0,
            end_sample=24_000,
            sample_rate=24_000,
        ),
    )
    await session._handle_workflow_event(
        "turn_progress",
        AsrInferencer.Result(
            transcript="",
            is_final=True,
            start_sample=24_000,
            end_sample=36_000,
            sample_rate=24_000,
            turn_completed=False,
        ),
    )
    await session.close()

    recovered_started = emitted[-1]
    assert recovered_started["type"] == "input_audio_buffer.speech_started"
    assert recovered_started["audio_start_ms"] == 1_000
    assert recovered_started["item_id"] != first_item_id
    assert all(
        _SERVER_EVENTS.validate_python(event)
        for event in emitted
        if not event["type"].startswith("x_aha.")
    )


@pytest.mark.asyncio
async def test_x_aha_maps_multiple_physical_segments_to_one_vad_turn() -> None:
    emitted: list[dict] = []

    async def send_event(event) -> None:
        emitted.append(encode_server_event(event))

    session = RealtimeTranscriptionSession(
        send_event=send_event,
        session_service=object(),  # type: ignore[arg-type]
        workflow_settings=_Settings(),  # type: ignore[arg-type]
        model="voice-agent",
        target=_profile(),
        inferencer_pool=FakePool(),  # type: ignore[arg-type]
        tool_registry=ToolRegistry(),
        aha_version="v1",
    )
    await session.start()

    async def physical_segment(
        segment_id: str,
        start_sample: int,
        end_sample: int,
    ) -> None:
        started = SpeechStarted(
            start_sample=start_sample,
            sample_rate=1_000,
            physical_segment_id=segment_id,
        )
        await session._handle_workflow_event(
            "physical_speech_started",
            started,
        )
        await session._handle_workflow_event("speech_started", started)
        await session._handle_workflow_event(
            "physical_speech_stopped",
            SpeechStopped(
                start_sample=start_sample,
                end_sample=end_sample,
                sample_rate=1_000,
                physical_segment_id=segment_id,
            ),
        )

    await physical_segment("pseg_a", 1_000, 2_000)
    await session._handle_workflow_event(
        "turn_progress",
        AsrInferencer.Result(
            transcript="",
            is_final=True,
            start_sample=1_000,
            end_sample=2_000,
            sample_rate=1_000,
            turn_completed=False,
        ),
    )
    await physical_segment("pseg_b", 8_000, 9_000)
    await session._handle_workflow_event(
        "speech_stopped",
        SpeechStopped(
            start_sample=1_000,
            end_sample=9_000,
            sample_rate=1_000,
            last_segment_start_sample=8_000,
        ),
    )
    await session.close()

    physical_events = [
        event
        for event in emitted
        if event["type"].startswith("x_aha.vad.physical_speech_")
    ]
    assert [event["type"] for event in physical_events] == [
        "x_aha.vad.physical_speech_started",
        "x_aha.vad.physical_speech_stopped",
        "x_aha.vad.physical_speech_started",
        "x_aha.vad.physical_speech_stopped",
    ]
    assert {event["vad_turn_id"] for event in physical_events} == {
        physical_events[0]["vad_turn_id"]
    }
    completed_index = next(
        index
        for index, event in enumerate(emitted)
        if event["type"] == "x_aha.vad.turn_completed"
    )
    standard_stop_index = next(
        index
        for index, event in enumerate(emitted)
        if event["type"] == "input_audio_buffer.speech_stopped"
    )
    completed = emitted[completed_index]
    assert completed["physical_segment_ids"] == ["pseg_a", "pseg_b"]
    assert completed["audio_start_ms"] == 1_000
    assert completed["audio_end_ms"] == 9_000
    assert completed["item_id"] == emitted[standard_stop_index]["item_id"]
    assert completed_index < standard_stop_index


@pytest.mark.asyncio
async def test_x_aha_buffers_semantic_stop_until_physical_stop() -> None:
    emitted: list[dict] = []

    async def send_event(event) -> None:
        emitted.append(encode_server_event(event))

    session = RealtimeTranscriptionSession(
        send_event=send_event,
        session_service=object(),  # type: ignore[arg-type]
        workflow_settings=_Settings(),  # type: ignore[arg-type]
        model="voice-agent",
        target=_profile(),
        inferencer_pool=FakePool(),  # type: ignore[arg-type]
        tool_registry=ToolRegistry(),
        aha_version="v1",
    )
    await session.start()
    started = SpeechStarted(
        start_sample=1_000,
        sample_rate=1_000,
        physical_segment_id="pseg_race",
    )
    await session._handle_workflow_event("physical_speech_started", started)
    await session._handle_workflow_event("speech_started", started)
    await session._handle_workflow_event(
        "speech_stopped",
        SpeechStopped(
            start_sample=1_000,
            end_sample=2_000,
            sample_rate=1_000,
            last_segment_start_sample=1_000,
            awaiting_physical_stop=True,
        ),
    )
    assert all(
        event["type"]
        not in {
            "x_aha.vad.turn_completed",
            "input_audio_buffer.speech_stopped",
        }
        for event in emitted
    )

    await session._handle_workflow_event(
        "physical_speech_stopped",
        SpeechStopped(
            start_sample=1_000,
            end_sample=2_000,
            sample_rate=1_000,
            physical_segment_id="pseg_race",
        ),
    )
    await session.close()

    ordered_types = [event["type"] for event in emitted]
    physical_stop_index = ordered_types.index("x_aha.vad.physical_speech_stopped")
    assert ordered_types[physical_stop_index : physical_stop_index + 3] == [
        "x_aha.vad.physical_speech_stopped",
        "x_aha.vad.turn_completed",
        "input_audio_buffer.speech_stopped",
    ]


@pytest.mark.asyncio
@pytest.mark.parametrize("stop_b_before_completion", [False, True])
async def test_x_aha_assigns_late_next_segment_after_previous_resolution(
    stop_b_before_completion: bool,
) -> None:
    emitted: list[dict] = []

    async def send_event(event) -> None:
        emitted.append(encode_server_event(event))

    session = RealtimeTranscriptionSession(
        send_event=send_event,
        session_service=object(),  # type: ignore[arg-type]
        workflow_settings=_Settings(),  # type: ignore[arg-type]
        model="voice-agent",
        target=_profile(),
        inferencer_pool=FakePool(),  # type: ignore[arg-type]
        tool_registry=ToolRegistry(),
        aha_version="v1",
    )
    await session.start()
    first = SpeechStarted(
        start_sample=1_000,
        sample_rate=1_000,
        physical_segment_id="pseg_a",
    )
    await session._handle_workflow_event("physical_speech_started", first)
    await session._handle_workflow_event("speech_started", first)
    await session._handle_workflow_event(
        "physical_speech_stopped",
        SpeechStopped(
            start_sample=1_000,
            end_sample=2_000,
            sample_rate=1_000,
            physical_segment_id="pseg_a",
        ),
    )
    second = SpeechStarted(
        start_sample=3_000,
        sample_rate=1_000,
        physical_segment_id="pseg_b",
    )
    await session._handle_workflow_event("physical_speech_started", second)
    await session._handle_workflow_event("speech_started", second)
    if stop_b_before_completion:
        await session._handle_workflow_event(
            "physical_speech_stopped",
            SpeechStopped(
                start_sample=3_000,
                end_sample=4_000,
                sample_rate=1_000,
                physical_segment_id="pseg_b",
            ),
        )

    physical_starts = [
        event
        for event in emitted
        if event["type"] == "x_aha.vad.physical_speech_started"
    ]
    assert [event["physical_segment_id"] for event in physical_starts] == ["pseg_a"]

    await session._handle_workflow_event(
        "speech_stopped",
        SpeechStopped(
            start_sample=1_000,
            end_sample=2_000,
            sample_rate=1_000,
            last_segment_start_sample=1_000,
            physical_segment_ids=("pseg_a",),
        ),
    )
    if not stop_b_before_completion:
        await session._handle_workflow_event(
            "physical_speech_stopped",
            SpeechStopped(
                start_sample=3_000,
                end_sample=4_000,
                sample_rate=1_000,
                physical_segment_id="pseg_b",
            ),
        )
    await session._handle_workflow_event(
        "speech_stopped",
        SpeechStopped(
            start_sample=3_000,
            end_sample=4_000,
            sample_rate=1_000,
            last_segment_start_sample=3_000,
            physical_segment_ids=("pseg_b",),
        ),
    )
    await session.close()

    physical_events = [
        event
        for event in emitted
        if event["type"].startswith("x_aha.vad.physical_speech_")
    ]
    by_segment: dict[str, list[dict]] = {}
    for event in physical_events:
        by_segment.setdefault(event["physical_segment_id"], []).append(event)
    assert [event["type"] for event in by_segment["pseg_a"]] == [
        "x_aha.vad.physical_speech_started",
        "x_aha.vad.physical_speech_stopped",
    ]
    assert [event["type"] for event in by_segment["pseg_b"]] == [
        "x_aha.vad.physical_speech_started",
        "x_aha.vad.physical_speech_stopped",
    ]
    first_turn_id = by_segment["pseg_a"][0]["vad_turn_id"]
    second_turn_id = by_segment["pseg_b"][0]["vad_turn_id"]
    assert first_turn_id != second_turn_id
    assert {
        event["vad_turn_id"]: event["physical_segment_ids"]
        for event in emitted
        if event["type"] == "x_aha.vad.turn_completed"
    } == {
        first_turn_id: ["pseg_a"],
        second_turn_id: ["pseg_b"],
    }


@pytest.mark.asyncio
async def test_x_aha_rejected_turn_still_pairs_late_physical_stop() -> None:
    emitted: list[dict] = []

    async def send_event(event) -> None:
        emitted.append(encode_server_event(event))

    session = RealtimeTranscriptionSession(
        send_event=send_event,
        session_service=object(),  # type: ignore[arg-type]
        workflow_settings=_Settings(),  # type: ignore[arg-type]
        model="voice-agent",
        target=_profile(),
        inferencer_pool=FakePool(),  # type: ignore[arg-type]
        tool_registry=ToolRegistry(),
        aha_version="v1",
    )
    await session.start()
    started = SpeechStarted(
        start_sample=1_000,
        sample_rate=1_000,
        physical_segment_id="pseg_rejected",
    )
    await session._handle_workflow_event("physical_speech_started", started)
    rejected_turn_id = emitted[-1]["vad_turn_id"]
    await session._handle_workflow_event(
        "physical_speech_stopped",
        SpeechStopped(
            start_sample=1_000,
            end_sample=2_000,
            sample_rate=1_000,
            physical_segment_id="pseg_rejected",
        ),
    )
    next_started = SpeechStarted(
        start_sample=3_000,
        sample_rate=1_000,
        physical_segment_id="pseg_next",
    )
    await session._handle_workflow_event(
        "physical_speech_started",
        next_started,
    )
    assert all(event.get("physical_segment_id") != "pseg_next" for event in emitted)
    await session._handle_workflow_event(
        "speaker_filter",
        SpeakerFilterResult(
            start_sample=1_000,
            end_sample=2_000,
            sample_rate=1_000,
            status="rejected",
            reason="no_match",
            physical_segment_ids=("pseg_rejected",),
        ),
    )
    await session.close()

    physical_stopped = next(
        event
        for event in emitted
        if event["type"] == "x_aha.vad.physical_speech_stopped"
    )
    assert physical_stopped["vad_turn_id"] == rejected_turn_id
    assert all(event["type"] != "x_aha.vad.turn_completed" for event in emitted)
    assert emitted[-1]["vad_turn_id"] != rejected_turn_id


@pytest.mark.asyncio
async def test_x_aha_duplicate_and_unknown_physical_stops_are_nonfatal(
    caplog: pytest.LogCaptureFixture,
) -> None:
    emitted: list[dict] = []

    async def send_event(event) -> None:
        emitted.append(encode_server_event(event))

    session = RealtimeTranscriptionSession(
        send_event=send_event,
        session_service=object(),  # type: ignore[arg-type]
        workflow_settings=_Settings(),  # type: ignore[arg-type]
        model="voice-agent",
        target=_profile(),
        inferencer_pool=FakePool(),  # type: ignore[arg-type]
        tool_registry=ToolRegistry(),
        aha_version="v1",
    )
    await session.start()
    started = SpeechStarted(
        start_sample=1_000,
        sample_rate=1_000,
        physical_segment_id="pseg_known",
    )
    stopped = SpeechStopped(
        start_sample=1_000,
        end_sample=2_000,
        sample_rate=1_000,
        physical_segment_id="pseg_known",
    )
    await session._handle_workflow_event("physical_speech_started", started)
    await session._handle_workflow_event("physical_speech_stopped", stopped)
    event_count = len(emitted)
    await session._handle_workflow_event("physical_speech_stopped", stopped)
    assert len(emitted) == event_count
    completed = SpeechStopped(
        start_sample=1_000,
        end_sample=2_000,
        sample_rate=1_000,
        last_segment_start_sample=1_000,
        physical_segment_ids=("pseg_known",),
    )
    await session._handle_workflow_event("speech_stopped", completed)
    event_count = len(emitted)
    await session._handle_workflow_event("physical_speech_stopped", stopped)
    await session._handle_workflow_event("speech_stopped", completed)
    assert len(emitted) == event_count

    with caplog.at_level("WARNING"):
        await session._handle_workflow_event(
            "physical_speech_stopped",
            SpeechStopped(
                start_sample=3_000,
                end_sample=4_000,
                sample_rate=1_000,
                physical_segment_id="pseg_unknown",
            ),
            sequence=77,
        )
    await session.close()

    assert "sequence=77 physical_segment_id=pseg_unknown" in caplog.text
    assert all(event.get("physical_segment_id") != "pseg_unknown" for event in emitted)


@pytest.mark.asyncio
async def test_semantic_vad_promotes_the_unconsumed_physical_start() -> None:
    emitted: list[dict] = []

    async def send_event(event) -> None:
        emitted.append(encode_server_event(event))

    session = RealtimeTranscriptionSession(
        send_event=send_event,
        session_service=object(),  # type: ignore[arg-type]
        workflow_settings=_Settings(),  # type: ignore[arg-type]
        model="voice-agent",
        target=_profile(),
        inferencer_pool=FakePool(),  # type: ignore[arg-type]
        tool_registry=ToolRegistry(),
        aha_version="v1",
    )
    await session.start()

    async def started(start_sample: int) -> None:
        await session._handle_workflow_event(
            "speech_started",
            SpeechStarted(start_sample=start_sample, sample_rate=1_000),
        )

    async def stopped(
        start_sample: int,
        end_sample: int,
        last_segment_start_sample: int,
    ) -> None:
        await session._handle_workflow_event(
            "speech_stopped",
            SpeechStopped(
                start_sample=start_sample,
                end_sample=end_sample,
                sample_rate=1_000,
                last_segment_start_sample=last_segment_start_sample,
            ),
        )

    await started(0)
    await started(19_700)
    await started(39_700)
    await stopped(0, 40_280, 19_700)

    await started(59_700)
    await started(79_700)
    await stopped(39_700, 80_280, 59_700)

    await started(99_700)
    await started(119_760)
    await stopped(79_700, 120_340, 99_700)

    await started(140_100)
    await stopped(119_760, 140_390, 119_760)
    await session.close()

    speech_started = [
        event
        for event in emitted
        if event["type"] == "input_audio_buffer.speech_started"
    ]
    speech_stopped = [
        event
        for event in emitted
        if event["type"] == "input_audio_buffer.speech_stopped"
    ]
    assert [event["audio_start_ms"] for event in speech_started] == [
        0,
        39_700,
        79_700,
        119_760,
        140_100,
    ]
    assert [event["audio_end_ms"] for event in speech_stopped] == [
        40_280,
        80_280,
        120_340,
        140_390,
    ]
    assert [event["item_id"] for event in speech_started[:4]] == [
        event["item_id"] for event in speech_stopped
    ]
    assert all(
        _SERVER_EVENTS.validate_python(event)
        for event in emitted
        if not event["type"].startswith("x_aha.")
    )


@pytest.mark.asyncio
async def test_speech_stopped_starts_item_when_start_event_is_missing() -> None:
    emitted: list[dict] = []

    async def send_event(event) -> None:
        emitted.append(encode_server_event(event))

    session = RealtimeTranscriptionSession(
        send_event=send_event,
        session_service=object(),  # type: ignore[arg-type]
        workflow_settings=_Settings(),  # type: ignore[arg-type]
        model="voice-agent",
        target=_profile(),
        inferencer_pool=FakePool(),  # type: ignore[arg-type]
        tool_registry=ToolRegistry(),
        aha_version="v1",
    )
    await session.start()
    await session._handle_workflow_event(
        "speech_stopped",
        SpeechStopped(
            start_sample=24_000,
            end_sample=48_000,
            sample_rate=24_000,
        ),
    )
    await session.close()

    assert [event["type"] for event in emitted] == [
        "session.created",
        "input_audio_buffer.speech_started",
        "input_audio_buffer.speech_stopped",
        "input_audio_buffer.committed",
        "conversation.item.added",
        "conversation.item.done",
    ]
    item_ids = {event["item_id"] for event in emitted if "item_id" in event}
    assert len(item_ids) == 1
    assert emitted[1]["audio_start_ms"] == 1_000
    assert all(_SERVER_EVENTS.validate_python(event) for event in emitted)


@pytest.mark.asyncio
async def test_x_aha_interim_transcript_is_cumulative_and_cleared_by_primary() -> None:
    emitted: list[dict] = []

    async def send_event(event) -> None:
        emitted.append(encode_server_event(event))

    session = RealtimeTranscriptionSession(
        send_event=send_event,
        session_service=object(),  # type: ignore[arg-type]
        workflow_settings=_Settings(),  # type: ignore[arg-type]
        model="voice-agent",
        target=_profile(),
        inferencer_pool=FakePool(),  # type: ignore[arg-type]
        tool_registry=ToolRegistry(),
        aha_version="v1",
    )
    await session.start()
    await session._handle_workflow_event(
        "speech_started",
        SpeechStarted(start_sample=0, sample_rate=16_000),
    )
    for transcript, start, end, final in (
        ("hello", 0, 8_000, False),
        ("world", 8_000, 16_000, True),
    ):
        await session._handle_workflow_event(
            "interim_transcript",
            AsrInferencer.Result(
                transcript=transcript,
                is_final=final,
                start_sample=start,
                end_sample=end,
                sample_rate=16_000,
                turn_completed=True,
            ),
        )
    await session._handle_workflow_event(
        "speech_stopped",
        SpeechStopped(
            start_sample=0,
            end_sample=16_000,
            sample_rate=16_000,
        ),
    )
    await session._handle_workflow_event(
        "primary_transcript",
        AsrInferencer.Result(
            transcript="hello world",
            is_final=True,
            start_sample=0,
            end_sample=16_000,
            sample_rate=16_000,
            turn_completed=True,
        ),
    )
    await session.close()

    interim = [
        event
        for event in emitted
        if event["type"] == "x_aha.input_audio_transcription.interim"
    ]
    assert [(event["revision"], event["transcript"]) for event in interim] == [
        (1, "hello"),
        (2, "hello world"),
    ]
    cleared_index = next(
        index
        for index, event in enumerate(emitted)
        if event["type"] == "x_aha.input_audio_transcription.interim_cleared"
    )
    delta_index = next(
        index
        for index, event in enumerate(emitted)
        if event["type"] == "conversation.item.input_audio_transcription.delta"
    )
    assert cleared_index < delta_index
    assert emitted[cleared_index]["reason"] == "primary_transcript_started"
    assert len({event["item_id"] for event in emitted if "item_id" in event}) == 1


@pytest.mark.asyncio
async def test_oob_client_tool_output_does_not_enter_default_conversation() -> None:
    emitted: list[dict] = []
    pool = FakePool()
    pool.responses = ClientToolThenTextResponses()

    async def send_event(event) -> None:
        emitted.append(encode_server_event(event))

    session = RealtimeTranscriptionSession(
        send_event=send_event,
        session_service=object(),  # type: ignore[arg-type]
        workflow_settings=_Settings(),  # type: ignore[arg-type]
        model="voice-agent",
        target=_profile(),
        inferencer_pool=pool,  # type: ignore[arg-type]
        tool_registry=ToolRegistry(),
    )
    await session.handle_client_event(
        _CLIENT_EVENTS.validate_python(
            {
                "type": "response.create",
                "response": {
                    "conversation": "none",
                    "input": [],
                    "output_modalities": ["text"],
                    "tools": [
                        {
                            "type": "function",
                            "name": "client_tool",
                            "description": "client tool",
                            "parameters": {"type": "object"},
                        }
                    ],
                },
            }
        )
    )
    assert session._agent is not None

    async def wait_for_pending_tool() -> None:
        while not session._agent._pending_client_tools:
            await asyncio.sleep(0)

    await asyncio.wait_for(wait_for_pending_tool(), timeout=1)
    await session.handle_client_event(
        _CLIENT_EVENTS.validate_python(
            {
                "type": "conversation.item.create",
                "event_id": "oob-tool-result",
                "item": {
                    "id": "item_oob_tool_result",
                    "type": "function_call_output",
                    "call_id": "call_client_tool",
                    "output": "ok",
                },
            }
        )
    )
    task = session._agent._task
    assert task is not None
    await asyncio.wait_for(task, timeout=1)
    await session.close()

    assert session._agent._history == []
    assert all(
        event.get("item", {}).get("id") != "item_oob_tool_result" for event in emitted
    )
    assert all(_SERVER_EVENTS.validate_python(event) for event in emitted)


@pytest.mark.asyncio
async def test_webrtc_output_audio_clear_executes_and_emits_official_event() -> None:
    emitted: list[dict] = []
    cleared: list[int] = []
    pool = FakePool()
    blocking = BlockingResponses(expected=1)
    pool.responses = blocking

    async def send_event(event) -> None:
        emitted.append(encode_server_event(event))

    async def send_audio(_pcm: bytes, _rate: int, _epoch: int) -> None:
        return None

    async def clear_audio(epoch: int) -> None:
        cleared.append(epoch)

    session = RealtimeTranscriptionSession(
        send_event=send_event,
        session_service=object(),  # type: ignore[arg-type]
        workflow_settings=_Settings(),  # type: ignore[arg-type]
        model="voice-agent",
        target=_profile(),
        inferencer_pool=pool,  # type: ignore[arg-type]
        send_audio=send_audio,
        clear_audio=clear_audio,
        tool_registry=ToolRegistry(),
    )
    await session.handle_client_event(
        _CLIENT_EVENTS.validate_python(
            {
                "type": "response.create",
                "response": {
                    "conversation": "none",
                    "output_modalities": ["audio"],
                    "input": [
                        {
                            "type": "message",
                            "role": "user",
                            "content": [{"type": "input_text", "text": "hello"}],
                        }
                    ],
                },
            }
        )
    )
    await asyncio.wait_for(blocking.started.wait(), timeout=1)
    response_id = next(
        event["response"]["id"]
        for event in emitted
        if event["type"] == "response.created"
    )

    await session.handle_client_event(
        _CLIENT_EVENTS.validate_python(
            {
                "type": "response.cancel",
                "event_id": "cancel",
                "response_id": response_id,
            }
        )
    )
    await session.handle_client_event(
        _CLIENT_EVENTS.validate_python(
            {"type": "output_audio_buffer.clear", "event_id": "clear-output"}
        )
    )
    await session.close()

    assert cleared
    cleared_event = next(
        event for event in emitted if event["type"] == "output_audio_buffer.cleared"
    )
    assert cleared_event["response_id"] == response_id
    assert _SERVER_EVENTS.validate_python(cleared_event)


@pytest.mark.asyncio
async def test_workflow_cleanup_gracefully_finishes_when_results_are_discarded() -> None:
    finish_requested = asyncio.Event()
    task_cancelled = False

    async def run_workflow() -> None:
        nonlocal task_cancelled
        try:
            await finish_requested.wait()
        except asyncio.CancelledError:
            task_cancelled = True
            raise

    class GracefulTranscription:
        async def finish(self) -> None:
            finish_requested.set()

    class SessionContext:
        def __init__(self) -> None:
            self.exited = False

        async def __aexit__(self, *_args) -> None:
            self.exited = True

    context = SessionContext()
    session = object.__new__(RealtimeTranscriptionSession)
    session._workflow_task = asyncio.create_task(run_workflow())
    session._transcription = GracefulTranscription()
    session._session_context = context
    session._reservation = None
    session._discard_workflow_outputs = False

    await session._finish_workflow(send_results=False)

    assert finish_requested.is_set()
    assert task_cancelled is False
    assert context.exited is True
    assert session._workflow_task is None
    assert session._transcription is None
    assert session._session_context is None


@pytest.mark.asyncio
async def test_workflow_cleanup_survives_transcription_finish_failure() -> None:
    task_cancelled = asyncio.Event()

    async def run_workflow() -> None:
        try:
            await asyncio.Event().wait()
        finally:
            task_cancelled.set()

    class FailingTranscription:
        async def finish(self) -> None:
            raise RuntimeError("finish failed")

    class SessionContext:
        def __init__(self) -> None:
            self.exited = False

        async def __aexit__(self, *_args) -> None:
            self.exited = True

    context = SessionContext()
    session = object.__new__(RealtimeTranscriptionSession)
    session._workflow_task = asyncio.create_task(run_workflow())
    session._transcription = FailingTranscription()
    session._session_context = context
    session._reservation = None
    await asyncio.sleep(0)

    with pytest.raises(RuntimeError, match="finish failed"):
        await session._finish_workflow(send_results=False)

    assert task_cancelled.is_set()
    assert context.exited is True
    assert session._workflow_task is None
    assert session._transcription is None
    assert session._session_context is None


@pytest.mark.asyncio
async def test_speaker_run_across_vad_items_associates_with_start_item():
    from audio_harness.workflows.events import SpeakerTranscriptionResult

    sent = []

    async def send_event(event):
        sent.append(event)

    session = RealtimeTranscriptionSession(
        send_event=send_event,
        session_service=object(),
        workflow_settings=_Settings(),
        model='audio', target=_profile().audio_workflow,
        session_identifier='sess_speaker_run', aha_version='v1',
    )
    session._pending_items.clear()
    session._speaker_item_history = [
        SimpleNamespace(item_id='first-item', start_sample=0, end_sample=16000),
        SimpleNamespace(item_id='second-item', start_sample=24000, end_sample=40000),
    ]
    session._active_item_id = 'next-speaker-item'
    await session._handle_workflow_event('speaker_transcript', SpeakerTranscriptionResult(
        phase='completed', item_source_id='speaker-run', segment_id='segment',
        batch_id='batch', local_speaker_id='batch:1', speaker=1,
        source_start_sample=0, source_end_sample=40000,
        start_sample=0, end_sample=40000, sample_rate=16000, text='完整的一段',
    ))
    assert len(sent) == 1
    assert sent[0].item_id == 'first-item'


@pytest.mark.asyncio
@pytest.mark.parametrize('include_deltas', [False, True])
async def test_multiple_primary_segments_before_vad_stop_preserve_order(include_deltas):
    emitted = []

    async def send_event(event):
        emitted.append(encode_server_event(event))

    session = RealtimeTranscriptionSession(
        send_event=send_event, session_service=object(),
        workflow_settings=_Settings(), model='audio',
        target=_profile().audio_workflow, aha_version='v1',
    )
    await session._handle_workflow_event('speech_started', SpeechStarted(0, 16000))

    def result(text, start, final=True):
        return AsrInferencer.Result(
            transcript=text, is_final=final, start_sample=start,
            end_sample=start + 8000, sample_rate=16000, turn_completed=True,
        )

    for text, start in [('第一位', 0), ('第二位', 8000)]:
        if include_deltas:
            await session._handle_workflow_event('primary_transcript', result(text[:1], start, False))
        await session._handle_workflow_event('primary_transcript', result(text, start))
    await session._handle_workflow_event('speech_stopped', SpeechStopped(0, 24000, 16000))
    # 没有后续结果或 EOF 也应排空所有已到达的转写。
    assert not session._deferred_primary_results
    assert not session._pending_items
    await session._handle_workflow_event('primary_transcript', result('第三位', 16000))

    completed = [e for e in emitted if e['type'] == 'conversation.item.input_audio_transcription.completed']
    assert [e['transcript'] for e in completed] == ['第一位', '第二位', '第三位']
    assert len({e['item_id'] for e in completed}) == 3
    committed = [e for e in emitted if e['type'] == 'input_audio_buffer.committed']
    assert [e['item_id'] for e in committed] == [e['item_id'] for e in completed]
    assert not session._pending_items
    assert not session._deferred_primary_results


@pytest.mark.asyncio
@pytest.mark.parametrize("failure", ["timeout", "asr", "missing_final"])
async def test_unfinished_items_fail_once_and_commit_remains_correlated(failure):
    from audio_harness.serving.realtime.session import _TranscriptItem
    emitted = []

    async def send_event(event):
        emitted.append(encode_server_event(event))

    session = RealtimeTranscriptionSession(
        send_event=send_event, session_service=object(),
        workflow_settings=_Settings(WorkflowRuntimeConfig(realtime_finish_timeout_seconds=.02)),
        model="audio", target=_profile().audio_workflow,
    )

    class Transcription:
        processed_samples = 16000

        async def finish(self):
            pass

        async def outputs(self):
            if failure == "asr":
                raise RuntimeError("ASR test failure")
            if failure == "timeout":
                await asyncio.Event().wait()
            return
            yield

    session._transcription = Transcription()
    session._audio_started = True
    for identifier in ("first", "second"):
        await session._emit_committed_item(_TranscriptItem(identifier, 0, 16000))
    session._workflow_task = asyncio.create_task(session._run_workflow())
    await session.handle_client_event(_CLIENT_EVENTS.validate_python({
        "type": "input_audio_buffer.commit", "event_id": "finish-failure",
    }))
    failed = [e for e in emitted if e["type"] == "conversation.item.input_audio_transcription.failed"]
    assert [e["item_id"] for e in failed] == ["first", "second"]
    assert not session._pending_items
    assert not session._workflow_task
    assert not any(e["type"] == "conversation.item.input_audio_transcription.completed" for e in emitted)
    if failure == "timeout":
        assert any(e["type"] == "error" and e["error"].get("event_id") == "finish-failure" for e in emitted)
    await session.close()


@pytest.mark.asyncio
@pytest.mark.parametrize("agent", [False, True])
async def test_soft_prompt_patch_is_atomic_and_does_not_unlock_agent_model(agent):
    emitted = []

    async def send_event(event):
        emitted.append(encode_server_event(event))

    profile = _profile()
    session = RealtimeTranscriptionSession(
        send_event=send_event, session_service=object(), workflow_settings=_Settings(),
        model="voice-agent", target=profile if agent else profile.audio_workflow,
        inferencer_pool=FakePool(), aha_version="v1",
    )

    async def update(*, send_empty=False, **transcription):
        payload = {"type": "realtime" if agent else "transcription"}
        if transcription or send_empty:
            payload["audio"] = {"input": {"transcription": transcription}}
        await session.handle_client_event(decode_client_event({"type": "session.update", "session": payload}))
        return emitted[-1]

    try:
        await session.start()
        assert "soft_prompt" not in (emitted[0]["session"]["audio"]["input"].get("transcription") or {})
        for change in ({"soft_prompt": "names"}, {}, {"send_empty": True}):
            event = await update(**change)
            assert event["type"] == "session.updated", event
            assert event["session"]["audio"]["input"]["transcription"]["soft_prompt"] == "names"
        for value in ("", "bad name", "<names>", 123):
            event = await update(soft_prompt=value)
            assert event["type"] == "error"
            assert event["error"]["param"] == "session.audio.input.transcription.soft_prompt"
        if agent:
            assert (await update(model="other", soft_prompt="changed"))["type"] == "error"
        assert (await update())["session"]["audio"]["input"]["transcription"]["soft_prompt"] == "names"
        session._audio_started = True
        assert (await update(soft_prompt=None))["error"]["code"] == "session_update_after_audio"
        session._audio_started = False
        for change in ({"soft_prompt": None}, {}, {"send_empty": True}):
            event = await update(**change)
            assert event["session"]["audio"]["input"]["transcription"]["soft_prompt"] is None
    finally:
        await session.close()


@pytest.mark.asyncio
@pytest.mark.parametrize("agent", [False, True])
@pytest.mark.parametrize("value", ["names", None])
async def test_webrtc_initial_soft_prompt_applied_before_audio(agent, value):
    from aha.contracts.protocol import AHA_REALTIME_SESSION_ADAPTER

    profile = _profile()
    initial = AHA_REALTIME_SESSION_ADAPTER.validate_python({
        "type": "realtime" if agent else "transcription",
        "audio": {"input": {"transcription": {"soft_prompt": value}}},
    })
    events = []

    async def send_event(event):
        events.append(encode_server_event(event))

    kwargs = dict(
        send_event=send_event, session_service=object(), workflow_settings=_Settings(),
        model="voice-agent", target=profile if agent else profile.audio_workflow,
        inferencer_pool=FakePool(), initial_session=initial,
    )
    with pytest.raises(ValueError, match="x_aha=v1"):
        RealtimeTranscriptionSession(**kwargs)
    session = RealtimeTranscriptionSession(**kwargs, aha_version="v1")
    try:
        await session.start()
        assert events[0]["session"]["audio"]["input"]["transcription"]["soft_prompt"] == value
    finally:
        await session.close()
