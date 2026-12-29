from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, File, Form, Request, Response, UploadFile
from pydantic import BaseModel

from audio_harness.engines.catalog import EngineCatalog
from audio_harness.engines.models import EngineApi
from audio_harness.engines.soft_prompts import (
    SoftPromptError, adapters, instance_key, list_prompts, validate_id,
)
from audio_harness.voice_agents.service import VoiceAgentService
from audio_harness.workflows.service import AudioWorkflowService


class SoftPromptConfig(BaseModel):
    num_virtual_tokens: int


class SoftPromptRead(BaseModel):
    id: str
    model: str
    type: str
    description: str | None = None
    details: str | None = None
    config: SoftPromptConfig


class SoftPromptUsage(BaseModel):
    references: list[str]


async def _upload(
    request: Request, file: Annotated[UploadFile, File()],
    description: Annotated[str | None, Form()] = None,
    details: Annotated[str | None, Form()] = None,
) -> dict:
    # FastAPI 将空表单值转为 None。替换时须区分保留（省略）与清除（空串）。
    fields = await request.form()
    values = {}
    for key, value, limit in (("description", description, 4096), ("details", details, 32768)):
        if key in fields:
            if len((value or "").encode()) > limit:
                raise SoftPromptError(413, f"{key} 超过 {limit} 字节")
            values[key] = value or ""
    if not file.size:
        raise SoftPromptError(400, "请选择非空的单张量 safetensors 权重文件")
    # 使用临时文件流，SDK 在线程中读取，权重大小和张量形状由上游模型校验。
    return {"file": file.file, **values}


def create_soft_prompt_router(
    catalog: EngineCatalog, workflows: AudioWorkflowService, agents: VoiceAgentService,
) -> APIRouter:
    router = APIRouter(prefix="/api/v1/engines/{engine_id}/soft-prompts", tags=["engines"])

    async def engine(engine_id: str):
        asset = await catalog.get_asset(engine_id)
        if asset.api not in (EngineApi.AHA_REALTIME_ASR, EngineApi.UX_SPEECH):
            raise SoftPromptError(409, "仅语音识别引擎支持软提示词")
        return asset

    @router.get("", response_model=list[SoftPromptRead])
    async def list_soft_prompts(engine_id: str):
        return await list_prompts(await engine(engine_id))

    @router.post("", response_model=SoftPromptRead, status_code=201)
    async def create_soft_prompt(engine_id: str, id: Annotated[str, Form()], upload: Annotated[dict, Depends(_upload)]):
        validate_id(id)
        async with adapters(await engine(engine_id)) as store:
            return await store.create(id, **upload)

    @router.put("/{prompt_id}", response_model=SoftPromptRead)
    async def replace_soft_prompt(engine_id: str, prompt_id: str, upload: Annotated[dict, Depends(_upload)]):
        validate_id(prompt_id)
        async with adapters(await engine(engine_id)) as store:
            return await store.replace(prompt_id, **upload)

    @router.delete("/{prompt_id}", status_code=204)
    async def delete_soft_prompt(engine_id: str, prompt_id: str):
        validate_id(prompt_id)
        async with adapters(await engine(engine_id)) as store:
            await store.delete(prompt_id)
        return Response(status_code=204)

    @router.get("/{prompt_id}/usage", response_model=SoftPromptUsage)
    async def soft_prompt_usage(engine_id: str, prompt_id: str):
        validate_id(prompt_id)
        target = instance_key(await engine(engine_id))
        assets = await workflows.repository.engine_assets()
        references = []

        def uses(document, plan=None):
            formal = document.formal_asr_ids
            for node in document.nodes:
                if node.kind != "asr" or node.id not in formal or node.config.soft_prompt != prompt_id:
                    continue
                asset = plan.nodes[node.id].engine_snapshot if plan else assets.get(node.engine_id)
                if asset and (asset.id == engine_id or (target and instance_key(asset) == target)):
                    return True
            return False

        for workflow in await workflows.list():
            draft = await workflows.get_draft(workflow.id)
            if uses(draft.document):
                references.append(f"工作流「{workflow.name}」草稿")
            active = workflows.current_or_none(workflow.id)
            if active and uses(active.document, active.plan):
                references.append(f"工作流「{workflow.name}」v{active.revision}")
        for agent in await agents.list():
            current = agents.current_or_none(agent.id)
            if current:
                bound = current.audio_workflow
                if uses(bound.document, bound.plan):
                    references.append(f"智能体「{agent.name}」v{current.revision}（工作流 v{bound.revision}）")
        return SoftPromptUsage(references=references)

    return router
