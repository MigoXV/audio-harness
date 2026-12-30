"""Qwen ASR 的 AHA Realtime WebSocket 适配器。"""

from __future__ import annotations

import asyncio
import ssl
from collections.abc import AsyncIterator
from contextlib import aclosing, asynccontextmanager

from aha import AsyncAudioHarness, AudioFormat, Limits
from aha.errors import AhaError, HandshakeError, SendTimeout

from audio_harness.configs.engine import EngineEndpoint
from audio_harness.errors import EngineDeadlineError, EngineUnavailableError, InvalidAudioError
from audio_harness.inferencers.asr.base import AsrInferencer

_TRANSCRIPT = "conversation.item.input_audio_transcription."
# Qwen 的手动提交缓冲区限制，独立于每条 WebSocket 消息的上限。
_MANUAL_BYTES = 4 * 1024 * 1024


def _raise_error(error) -> None:
    if error.code == "deadline_exceeded":
        raise EngineDeadlineError(error.message)
    if error.code in {"invalid_request", "invalid_request_error", "model_not_found"}:
        raise InvalidAudioError(error.message)
    raise EngineUnavailableError(f"AHA ASR 请求失败({error.code}): {error.message}")


class AhaRealtimeAsrInferencer(AsrInferencer):
    def __init__(self, endpoint: EngineEndpoint, *, max_message_bytes: int) -> None:
        self._timeout = endpoint.request_timeout_seconds
        self._client = AsyncAudioHarness(
            base_url=endpoint.target,
            ssl_context=ssl.create_default_context() if endpoint.target.lower().startswith("wss://") else None,
            proxy=None,
            limits=Limits(
                connect_timeout=endpoint.connect_timeout_seconds,
                send_timeout=self._timeout or 30,
                max_message_bytes=max_message_bytes,
                chunk_ms=100,
            ),
        )

    @asynccontextmanager
    async def _connect(self, options: AsrInferencer.Options):
        if options.sample_rate not in (16000, 24000):
            raise InvalidAudioError("AHA ASR 仅支持 16 或 24 kHz 单声道 PCM16")
        transcription = {}
        if options.language_code:
            transcription["language"] = options.language_code
        if isinstance(options.soft_prompt, str):
            transcription["soft_prompt"] = options.soft_prompt
        if options.hotwords:
            transcription["prompt"] = " ".join(options.hotwords)
        try:
            # 一个识别调用对应一个独立会话，工作流负责分段，禁用引擎侧 VAD。
            async with self._client.transcriptions.connect(
                model="qwen3-asr",
                audio=AudioFormat.pcm16(options.sample_rate),
                extensions=True,
                session={"audio": {"input": {
                    "turn_detection": None, "transcription": transcription,
                }}},
            ) as session:
                yield session
        except (asyncio.TimeoutError, SendTimeout) as exc:
            raise EngineDeadlineError("AHA ASR 请求超时") from exc
        except HandshakeError as exc:
            if exc.event is not None:
                _raise_error(exc.event.error)
            raise EngineUnavailableError(f"AHA ASR 连接失败: {exc}") from exc
        except AhaError as exc:
            raise EngineUnavailableError(f"AHA ASR 连接异常: {exc}") from exc

    async def ready(self) -> None:
        async with self._connect(self.Options(16000, "")):
            pass

    async def probe(self) -> None:
        await self.ready()

    async def close(self) -> None:
        await self._client.close()

    async def _recognize(self, session, audio: bytes) -> AsyncIterator[tuple[str, bool]]:
        previous = ""
        async with aclosing(session.events()) as events:
            for offset in range(0, len(audio), _MANUAL_BYTES):
                await session.send_audio(audio[offset:offset + _MANUAL_BYTES])
                await session.input_audio_buffer.commit()
                item_id = None
                partial = ""
                async for event in events:
                    if event.type == "error":
                        _raise_error(event.error)
                    if event.type == "input_audio_buffer.committed":
                        item_id = event.item_id
                    if item_id is None or getattr(event, "item_id", None) != item_id:
                        continue
                    if event.type == _TRANSCRIPT + "failed":
                        _raise_error(event.error)
                    if event.type == _TRANSCRIPT + "delta" and event.delta:
                        partial += event.delta
                        yield previous + partial, False
                    if event.type == _TRANSCRIPT + "completed":
                        previous += event.transcript
                        yield previous, offset + _MANUAL_BYTES >= len(audio)
                        break
                else:
                    raise EngineUnavailableError("AHA ASR 在返回终稿前关闭了连接")

    async def transcribe(
        self, audio: bytes, *, start_sample: int, end_sample: int,
        turn_completed: bool, options: AsrInferencer.Options,
    ) -> AsyncIterator[AsrInferencer.Result]:
        if not audio or len(audio) % 2:
            raise InvalidAudioError("AHA ASR 需要非空且完整的 PCM16 采样")
        async with self._connect(options) as session:
            clock = asyncio.get_running_loop().time
            deadline = clock() + self._timeout if self._timeout else None
            async with aclosing(self._recognize(session, audio)) as results:
                while True:
                    remaining = None if deadline is None else deadline - clock()
                    try:
                        text, final = await asyncio.wait_for(anext(results), remaining)
                    except StopAsyncIteration:
                        break
                    yield self.Result(
                        text, final, start_sample, end_sample, options.sample_rate,
                        turn_completed, language_code=options.language_code,
                    )
                    if final:
                        break
