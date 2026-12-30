"""按引擎快照访问 Qwen 的实例级提示词目录。"""
from __future__ import annotations

import ssl
from contextlib import asynccontextmanager
from urllib.parse import urlsplit

import httpx
from aha import AsyncAudioHarness, Limits
from aha.errors import AhaError

from audio_harness.engines.models import EngineApi, EngineAssetData, EngineSnapshot

Engine = EngineAssetData | EngineSnapshot


class SoftPromptError(Exception):
    def __init__(self, status: int, message: str, code: str = "soft_prompt_error"):
        super().__init__(message)
        self.status = status
        self.code = code


def management_url(engine: Engine) -> str | None:
    if engine.api is EngineApi.AHA_REALTIME_ASR:
        return engine.target
    if engine.api is EngineApi.UX_SPEECH:
        return engine.details.get("soft_prompt_base_url")
    return None


def instance_key(engine: Engine):
    """不同传输的登记可能指向同一个上游目录，卸载前一并列出。"""
    base = management_url(engine)
    if not base:
        return None
    url = urlsplit(base)
    secure = url.scheme in {"https", "wss"}
    path = url.path.rstrip("/").removesuffix("/v1/realtime").removesuffix("/v1")
    return secure, url.hostname, url.port or (443 if secure else 80), path


def valid_prompt_id(value: str) -> bool:
    return not (
        not value or value in {".", ".."} or len(value.encode()) > 256
        or any(c in "/\\<>" or c.isspace() or not c.isprintable() for c in value)
    )


def validate_id(value: str) -> None:
    if not valid_prompt_id(value):
        raise SoftPromptError(400, "软提示词 ID 不合法，最多 256 字节，不能包含空白、斜杠或尖括号")


@asynccontextmanager
async def adapters(engine: Engine):
    base = management_url(engine)
    if not base:
        raise SoftPromptError(409, "请先为 ASR 引擎配置软提示词管理地址", "management_unconfigured")
    try:
        async with AsyncAudioHarness(
            base_url=base,
            ssl_context=ssl.create_default_context() if urlsplit(base).scheme in {"https", "wss"} else None,
            proxy=None,
            limits=Limits(connect_timeout=engine.connect_timeout_seconds, send_timeout=engine.request_timeout_seconds or 30),
        ) as client:
            yield client.transcriptions.adapters
    except httpx.HTTPStatusError as exc:
        response = exc.response
        try:
            data = response.json()
        except ValueError:
            data = {}
        error = data.get("error") if isinstance(data, dict) else None
        error = error if isinstance(error, dict) else {}
        status = response.status_code
        fallback = "上游未开启软提示词写入" if status == 405 else f"上游软提示词请求失败（HTTP {status}）"
        raise SoftPromptError(
            status if 400 <= status < 600 else 502,
            error.get("message") or fallback, error.get("code") or "upstream_error",
        ) from exc
    except httpx.TimeoutException as exc:
        raise SoftPromptError(504, "访问软提示词目录超时") from exc
    except (httpx.HTTPError, AhaError, OSError) as exc:
        raise SoftPromptError(502, "无法读取上游软提示词服务，请检查地址、证书与服务状态") from exc


async def list_prompts(engine: Engine):
    async with adapters(engine) as store:
        result = await store.list()
    return [item for item in result.data if item.type == "prompt_tuning"]
