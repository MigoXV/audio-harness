import asyncio
import base64
import json
from contextlib import asynccontextmanager
from urllib.parse import parse_qs, urlsplit

import pytest
from websockets.asyncio.server import serve

from audio_harness.configs.engine import EngineEndpoint
from audio_harness.errors import EngineDeadlineError, EngineUnavailableError, InvalidAudioError
from audio_harness.inferencers.asr.aha import AhaRealtimeAsrInferencer

EVENT = "conversation.item.input_audio_transcription."


@asynccontextmanager
async def qwen(mode="ok"):
    configs = []
    buffers = []

    async def handle(ws):
        async def emit(kind, **data):
            await ws.send(json.dumps(dict(type=kind, event_id="evt", **data)))

        path = urlsplit(ws.request.path)
        assert path.path == "/v1/realtime"
        assert parse_qs(path.query) == {"intent": ["transcription"], "x_aha": ["v1"]}
        session = dict(type="transcription", id="sess", object="realtime.transcription_session",
                       audio={"input": {"format": {"type": "audio/pcm", "rate": 24000},
                                        "transcription": {"model": "qwen3-asr"}}})
        await emit("session.created", session=session)
        update = json.loads(await ws.recv())
        assert update["type"] == "session.update"
        configs.append(update["session"]["audio"]["input"])
        if mode == "invalid":
            await emit("error", error=dict(type="invalid_request_error", code="invalid_request",
                                            message="Unknown soft prompt", param="session.audio.input.transcription.soft_prompt"))
            await ws.wait_closed()
            return
        await emit("session.updated", session={**session, **update["session"]})
        buf = bytearray()
        async for raw in ws:
            msg = json.loads(raw)
            if msg["type"] == "input_audio_buffer.append":
                buf.extend(base64.b64decode(msg["audio"]))
                continue
            assert msg["type"] == "input_audio_buffer.commit"
            buffers.append(bytes(buf))
            buf.clear()
            item = f"item_{len(buffers)}"
            await emit("input_audio_buffer.committed", item_id=item, previous_item_id=None)
            if mode == "timeout":
                await ws.wait_closed()
                break
            if mode == "failed":
                await emit(EVENT + "failed", item_id=item, content_index=0,
                           error=dict(type="server_error", code="transcription_failed", message="bad engine"))
                break
            await emit(EVENT + "delta", item_id="unrelated", content_index=0, delta="错")
            for text in ("你", "好"):
                await emit(EVENT + "delta", item_id=item, content_index=0, delta=text)
            await emit(EVENT + "completed", item_id=item, content_index=0, transcript="你好！",
                       usage=dict(type="duration", seconds=1.0))

    async with serve(handle, "127.0.0.1", 0) as server:
        endpoint = EngineEndpoint(target=f"ws://127.0.0.1:{server.sockets[0].getsockname()[1]}",
                                  request_timeout_seconds=0.2 if mode == "timeout" else 3)
        client = AhaRealtimeAsrInferencer(endpoint, max_message_bytes=1024 * 1024)
        try:
            yield client, configs, buffers
        finally:
            await client.close()


async def recognize(client, **kwargs):
    return [r async for r in client.transcribe(
        b"\x01\x02" * 4800, start_sample=7, end_sample=4807, turn_completed=True,
        options=client.Options(16000, "zh", **kwargs),
    )]


@pytest.mark.asyncio
async def test_aha_manual_commit_and_isolated_sessions():
    async with qwen() as (client, configs, buffers):
        await client.probe()
        results, _ = await asyncio.gather(recognize(client, hotwords=("上海", "杭州")), recognize(client))
        assert len(configs) == 3
        assert all(c["turn_detection"] is None for c in configs)
        assert all(c["format"] == {"type": "audio/pcm", "rate": 16000} for c in configs)
        assert any(c["transcription"].get("prompt") == "上海 杭州" for c in configs)
        assert buffers == [b"\x01\x02" * 4800] * 2
        assert [(r.transcript, r.is_final) for r in results] == [
            ("你", False), ("你好", False), ("你好！", True),
        ]
        assert (results[-1].start_sample, results[-1].end_sample) == (7, 4807)


@pytest.mark.asyncio
@pytest.mark.parametrize("mode, error", [
    ("invalid", InvalidAudioError), ("timeout", EngineDeadlineError), ("failed", EngineUnavailableError),
])
async def test_aha_failures_close_connection(mode, error):
    async with qwen(mode) as (client, _, _):
        with pytest.raises(error):
            await recognize(client)


@pytest.mark.asyncio
async def test_aha_prompt_and_hotwords_are_independent():
    async with qwen() as (client, configs, _):
        await recognize(client, soft_prompt="names", hotwords=("张三", "李四"))
        await recognize(client, soft_prompt=None)
        assert configs[0]["transcription"] == {
            "language": "zh", "model": "qwen3-asr", "soft_prompt": "names", "prompt": "张三 李四",
        }
        assert "soft_prompt" not in configs[1]["transcription"]


@pytest.mark.asyncio
async def test_ux_speech_sends_selector_before_hotwords():
    from audio_harness.inferencers.asr.grpc import UxSpeechAsrInferencer

    configs = []

    class Stub:
        async def StreamingRecognize(self, requests, timeout):
            config = (await anext(requests)).streaming_config.config
            configs.append(config)
            async for request in requests:
                assert request.audio_content
            return
            yield

    client = UxSpeechAsrInferencer(EngineEndpoint(target="localhost:0"), max_message_bytes=4096)
    client.stub = Stub()
    try:
        await recognize(client, soft_prompt="names", hotwords=("张三", "李四"))
        await recognize(client, soft_prompt=None, hotwords=("张三",))
        assert list(configs[0].hotwords) == ["<soft-prompt names>", "张三", "李四"]
        assert list(configs[1].hotwords) == ["张三"]
    finally:
        await client.close()


@pytest.mark.asyncio
async def test_aha_large_manual_commits_emit_only_one_final(monkeypatch):
    monkeypatch.setattr("audio_harness.inferencers.asr.aha._MANUAL_BYTES", 4096)
    async with qwen() as (client, _, buffers):
        results = await recognize(client)
        assert [len(b) for b in buffers] == [4096, 4096, 1408]
        assert [r.transcript for r in results if r.is_final] == ["你好！" * 3]


@pytest.mark.asyncio
async def test_aha_cancellation_releases_session():
    async with qwen("timeout") as (client, _, buffers):
        task = asyncio.create_task(recognize(client))
        for _ in range(50):
            if buffers:
                break
            await asyncio.sleep(0.002)
        assert buffers
        task.cancel()
        with pytest.raises(asyncio.CancelledError):
            await task
