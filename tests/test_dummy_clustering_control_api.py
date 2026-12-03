import pytest

from audio_harness.database.models import AudioWorkflow, EngineAsset
from audio_harness.engines.models import EngineApi, EngineKind, EngineProtocol, EngineStatus
from tests.test_diarization import _cluster_workflow
from tests.test_engine_control_api import control_plane, engine_payload, transfer_document, transfer_entry


@pytest.mark.asyncio
async def test_dummy_clustering_is_configured_on_the_node(control_plane) -> None:
    payload = engine_payload("dummy-clustering", kind="embedding", api="dummy_clustering", protocol="dummy")
    payload["target"] = "dummy://clustering"
    response = await control_plane.client.post("/api/v1/engines", json=payload)
    assert response.status_code == 409
    assert "工作流节点" in response.text


@pytest.mark.asyncio
async def test_legacy_dummy_draft_publishes_without_catalog_entries(control_plane) -> None:
    client = control_plane.client
    document = _cluster_workflow().model_dump(mode="json")
    for node in document["nodes"]:
        node.pop("execution", None)
    workflow = await client.post("/api/v1/audio-workflows", json={"name": "会话", "slug": "meeting"})
    path = f"/api/v1/audio-workflows/{workflow.json()['id']}"
    async with control_plane.host.database.session_factory() as session:
        session.add_all([
            EngineAsset(id=engine_id, slug=engine_id, name=engine_id, kind=kind, api=api,
                        protocol=protocol, target=target, status=EngineStatus.HEALTHY)
            for engine_id, kind, api, protocol, target in (
                ("diarization-engine", EngineKind.DIARIZATION, EngineApi.DUMMY_DIARIZE, EngineProtocol.DUMMY, "dummy://diarize"),
                ("clustering-engine", EngineKind.EMBEDDING, EngineApi.DUMMY_CLUSTERING, EngineProtocol.DUMMY, "dummy://clustering"),
                ("asr-engine", EngineKind.ASR, EngineApi.UX_SPEECH, EngineProtocol.GRPC, "test:1"),
                ("vad-engine", EngineKind.VAD, EngineApi.UX_VAD, EngineProtocol.GRPC, "test:2"),
            )
        ])
        stored = await session.get(AudioWorkflow, workflow.json()["id"])
        stored.draft_document = document
        await session.commit()

    engines = (await client.get("/api/v1/engines")).json()
    assert engines["total"] == 2
    assert {item["slug"] for item in engines["items"]} == {"asr-engine", "vad-engine"}
    exported = (await client.get("/api/v1/engines/export")).json()
    assert {item["slug"] for item in exported["engines"]} == {"asr-engine", "vad-engine"}
    assert set(await control_plane.host.catalog.due_asset_ids()) == {"asr-engine", "vad-engine"}
    response = await client.post("/api/v1/engines/clustering-engine/validate")
    assert response.status_code == 409
    imported = await client.post("/api/v1/engines/import", json=transfer_document(
        transfer_entry("legacy", kind="embedding", api="dummy_clustering", protocol="dummy", target="dummy://clustering"),
        transfer_entry("asr-new"),
    ))
    assert imported.status_code == 201
    assert imported.json() == {"imported": 1, "skipped_builtin": 1}

    response = await client.get(f"{path}/draft")
    assert response.status_code == 200, response.text
    draft = response.json()
    assert draft["revision"] == 1
    builtins = [node for node in draft["document"]["nodes"] if node.get("execution") == "dummy"]
    assert {node["id"] for node in builtins} == {"clustering", "diarization"}
    assert all(node["engine_id"] is None for node in builtins)
    assert (await client.post(f"{path}/validate")).json()["valid"]
    saved = await client.put(f"{path}/draft", json={"expected_revision": 1, "document": draft["document"]})
    assert saved.status_code == 200
    published = await client.post(f"{path}/publish", json={"expected_revision": 2})
    assert published.status_code == 200, published.text
    assert set(published.json()["engine_revisions"]) == {"asr", "vad"}
    await control_plane.host.audio_workflows.initialize()
    assert (await client.get(f"{path}/active")).json() == published.json()
    restored = await client.post(f"{path}/revisions/1/restore", json={"expected_revision": 2})
    assert restored.status_code == 200
    assert restored.json()["document"] == published.json()["document"]


@pytest.mark.asyncio
async def test_dummy_node_rejects_an_external_binding(control_plane) -> None:
    document = _cluster_workflow().model_dump(mode="json")
    next(node for node in document["nodes"] if node["id"] == "clustering")["execution"] = "dummy"
    response = await control_plane.client.post("/api/v1/audio-workflows", json={
        "name": "冲突", "slug": "ambiguous", "document": document,
    })
    assert response.status_code == 422


@pytest.mark.asyncio
@pytest.mark.parametrize("changes", [
    {"protocol": "grpc"}, {"target": "dummy://other"},
    {"kind": "diarization"}, {"api_key": "secret"}, {"credential_env": "TOKEN"},
])
async def test_dummy_clustering_rejects_invalid_shape(control_plane, changes: dict) -> None:
    payload = engine_payload("dummy-clustering", kind="embedding", api="dummy_clustering", protocol="dummy")
    payload["target"] = "dummy://clustering"
    payload.update(changes)
    response = await control_plane.client.post("/api/v1/engines", json=payload)
    assert response.status_code == 409
