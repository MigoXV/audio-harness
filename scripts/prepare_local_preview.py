"""将演示草稿和历史导入独立预览库，并准备真实转写草稿。"""

from __future__ import annotations

import argparse
import json
import os
import sqlite3
from contextlib import closing
from dataclasses import asdict
from datetime import datetime
from pathlib import Path
from uuid import uuid4

from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from audio_harness.database.mappers import asset_data
from audio_harness.database.models import (
    AudioWorkflow,
    AudioWorkflowActivation,
    AudioWorkflowRevision,
    EngineAsset,
    VoiceAgentActivation,
    VoiceAgentProfile,
    VoiceAgentRevision,
)
from audio_harness.database.session import upgrade_database
from audio_harness.engines.models import EngineApi, EngineKind, EngineProtocol, EngineStatus
from audio_harness.voice_agents.models import VoiceAgentDefinition
from audio_harness.workflows.compiler import compile_audio_graph, compiled_audio_graph_document
from audio_harness.workflows.models import AudioWorkflowDocument


def archive_snapshot(session: Session, snapshot: dict) -> None:
    engine_models = [
        EngineAsset(
            id=row["id"], slug=row["slug"], name=row["name"],
            kind=EngineKind(row["kind"]), api=EngineApi(row["api"]),
            protocol=EngineProtocol(row["protocol"]), target=row["target"],
            connect_timeout_seconds=row.get("connect_timeout_seconds", 10),
            request_timeout_seconds=row.get("request_timeout_seconds"),
            enabled=row["enabled"], status=EngineStatus(row["status"]),
            details=row.get("details", {}), revision=row["revision"],
        )
        for row in snapshot["engines"]
    ]
    archive_engines = {engine.id: asset_data(engine) for engine in engine_models}
    for engine in engine_models:
        engine.enabled = False
        engine.status = EngineStatus.DISABLED
        session.merge(engine)

    workflow = snapshot["workflow"]
    workflow_id = workflow["id"]
    agent = snapshot["agent"]
    agent_id = agent["id"]
    updated_at = datetime.fromisoformat(workflow["updated_at"].replace("Z", "+00:00"))
    agent_updated_at = datetime.fromisoformat(agent["updated_at"].replace("Z", "+00:00"))
    agent_created_at = datetime.fromisoformat(agent["created_at"].replace("Z", "+00:00"))

    workflow_activation = session.get(AudioWorkflowActivation, workflow_id)
    agent_activation = session.get(VoiceAgentActivation, agent_id)
    if (workflow_activation and workflow_activation.active_revision_id is not None) or (
        agent_activation and agent_activation.active_revision_id is not None
    ):
        raise ValueError("预览库中的导入对象已经发布，不能覆盖它的草稿")

    session.merge(AudioWorkflow(
        id=workflow_id, slug=workflow["slug"], name=workflow["name"],
        description=workflow.get("description"), draft_revision=workflow["revision"],
        draft_document=AudioWorkflowDocument.model_validate(workflow["document"]).model_dump(mode="json"),
        created_at=datetime.fromisoformat(workflow["created_at"].replace("Z", "+00:00")),
        updated_at=updated_at,
    ))
    session.merge(VoiceAgentProfile(
        id=agent_id, slug=agent["slug"], name=agent["name"],
        description=agent.get("description"), draft_revision=agent["revision"],
        draft_definition=VoiceAgentDefinition.model_validate(agent["definition"]).model_dump(mode="json"),
        created_at=agent_created_at, updated_at=agent_updated_at,
    ))
    session.flush()
    # 演示发布保留为可恢复历史，只有通过真实服务发布才生成活动版本。
    if workflow_activation is None:
        session.add(AudioWorkflowActivation(audio_workflow_id=workflow_id, updated_at=updated_at))
    if agent_activation is None:
        session.add(VoiceAgentActivation(voice_agent_id=agent_id, updated_at=agent_updated_at))

    workflow_revision_ids = {
        row.revision: row.id for row in session.scalars(select(AudioWorkflowRevision).where(
            AudioWorkflowRevision.audio_workflow_id == workflow_id,
        ))
    }
    for item in sorted(snapshot["workflowRevisions"], key=lambda row: row["revision"]):
        version = item["revision"]
        if version in workflow_revision_ids:
            continue
        document = AudioWorkflowDocument.model_validate(item["document"])
        plan = compile_audio_graph(document, assets=archive_engines)
        released_at = datetime.fromisoformat(item["activated_at"].replace("Z", "+00:00")) if item.get("activated_at") else updated_at
        row = AudioWorkflowRevision(
            audio_workflow_id=workflow_id, revision=version,
            document=plan.definition.model_dump(mode="json"), compiled_plan=compiled_audio_graph_document(plan),
            created_at=released_at, activated_at=released_at,
        )
        session.add(row)
        session.flush()
        workflow_revision_ids[version] = row.id

    agent_versions = set(session.scalars(select(VoiceAgentRevision.revision).where(
        VoiceAgentRevision.voice_agent_id == agent_id,
    )))
    for item in snapshot.get("agentRevisions", []):
        if item["revision"] in agent_versions:
            continue
        definition = VoiceAgentDefinition.model_validate(item["definition"])
        if definition.audio_workflow_id != workflow_id or definition.agent_backend is not None:
            raise ValueError("此语音智能体历史需要额外的工作流或后端快照")
        linked_revision = workflow_revision_ids[item["audio_workflow_revision"]]
        session.add(VoiceAgentRevision(
            voice_agent_id=agent_id, revision=item["revision"],
            definition=definition.model_dump(mode="json"), audio_workflow_revision_id=linked_revision,
            compiled_profile={
                "schema_version": definition.schema_version,
                "audio_workflow_revision_id": linked_revision,
                "responses_engine": asdict(archive_engines[definition.responses_engine_id].snapshot()),
                "tts_engine": asdict(archive_engines[definition.tts_engine_id].snapshot()),
            },
            created_at=agent_created_at, activated_at=agent_created_at,
        ))


def add_transcription_draft(source: Session, preview: Session) -> None:
    published = source.scalars(
        select(AudioWorkflowRevision)
        .join(AudioWorkflowActivation, AudioWorkflowActivation.active_revision_id == AudioWorkflowRevision.id)
        .join(AudioWorkflow, AudioWorkflow.id == AudioWorkflowRevision.audio_workflow_id)
        .where(AudioWorkflow.slug == "default-audio")
    ).one()
    document = AudioWorkflowDocument.model_validate(published.document)
    engine_ids = {node.engine_id for node in document.nodes if node.engine_id is not None}
    semantic_vad_ids = {node.engine_id for node in document.nodes if node.kind == "semantic_vad"}
    assets = source.scalars(select(EngineAsset).where(
        EngineAsset.id.in_(engine_ids) | EngineAsset.slug.in_(("deepseek-v4-flash", "qwen-tts")),
    )).all()
    assets_by_id = {engine.id: asset_data(engine) for engine in assets}
    compile_audio_graph(document, assets=assets_by_id)
    if not {"deepseek-v4-flash", "qwen-tts"}.issubset({engine.slug for engine in assets if engine.enabled}):
        raise ValueError("真实 Responses 或 TTS 引擎未启用")
    for engine in assets:
        preview_engine = EngineAsset(**{
            column.key: getattr(engine, column.key) for column in EngineAsset.__table__.columns
        })
        # 语义判定超时时由测试工作流现有的 fail-open 策略放行。
        if engine.id in semantic_vad_ids and preview_engine.request_timeout_seconds is None:
            preview_engine.request_timeout_seconds = 4.0
        preview.add(preview_engine)
    workflow_id = str(uuid4())
    preview.add(AudioWorkflow(
        id=workflow_id, slug="audio-main-test", name="语音主链测试",
        description="物理 VAD、语义 VAD 和 ASR 的独立测试工作流。",
        draft_document=document.model_dump(mode="json"),
    ))
    preview.flush()
    preview.add(AudioWorkflowActivation(audio_workflow_id=workflow_id))


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--snapshot", required=True, type=Path)
    parser.add_argument("--database", required=True, type=Path)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--source", type=Path, help="从现有 SQLite 只读复制测试所需引擎和 default-audio")
    mode.add_argument("--refresh-archive", action="store_true", help="切换前同步最新演示草稿和新增历史")
    args = parser.parse_args()
    target = args.database.resolve()
    snapshot = json.loads(args.snapshot.read_text())
    os.umask(0o077)
    if args.source is not None:
        if not args.source.is_file() or target.exists():
            parser.error("源数据库应已存在，预览库应使用新路径")
        upgrade_database(f"sqlite+aiosqlite:///{target}")
    elif not target.is_file():
        parser.error("预览库不存在")

    with closing(sqlite3.connect(f"{target.as_uri()}?mode=rw", uri=True)) as connection:
        connection.execute("PRAGMA foreign_keys=ON")
        preview = create_engine("sqlite://", creator=lambda: connection, hide_parameters=True)
        with Session(preview) as session, session.begin():
            if session.scalar(select(AudioWorkflow.id).where(AudioWorkflow.slug == "audio-main-test")) is None and args.refresh_archive:
                raise ValueError("该库缺少预览测试工作流")
            archive_snapshot(session, snapshot)
            if args.source is not None:
                source_uri = f"{args.source.resolve().as_uri()}?mode=ro"
                source = create_engine("sqlite://", creator=lambda: sqlite3.connect(source_uri, uri=True), hide_parameters=True)
                with Session(source) as source_session:
                    add_transcription_draft(source_session, session)
                source.dispose()
        preview.dispose()
    print(f"预览库已准备。工作流草稿 r{snapshot['workflow']['revision']}，语音智能体草稿 r{snapshot['agent']['revision']}。")


if __name__ == "__main__":
    main()
