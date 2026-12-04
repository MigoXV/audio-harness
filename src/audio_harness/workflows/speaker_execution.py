from collections.abc import Mapping

from audio_harness.engines.models import EngineApi, EngineAssetData, EngineProtocol, EngineSnapshot
from audio_harness.workflows.models import AudioNode, AudioWorkflowDocument, SpeakerExecutionNode


_LEGACY_DUMMY_APIS = {
    "speaker_diarization": EngineApi.DUMMY_DIARIZE,
    "speaker_clustering": EngineApi.DUMMY_CLUSTERING,
}


def normalize_legacy_speaker_node(
    node: AudioNode,
    engine: EngineAssetData | EngineSnapshot,
) -> AudioNode:
    if (
        isinstance(node, SpeakerExecutionNode)
        and node.engine_id == engine.id
        and engine.protocol is EngineProtocol.DUMMY
        and engine.api is _LEGACY_DUMMY_APIS[node.kind]
    ):
        return node.model_copy(update={"execution": "dummy", "engine_id": None})
    return node


def normalize_legacy_speaker_bindings(
    document: AudioWorkflowDocument,
    assets: Mapping[str, EngineAssetData],
) -> AudioWorkflowDocument:
    nodes = [
        normalize_legacy_speaker_node(node, engine)
        if (engine := assets.get(node.engine_id or "")) is not None and engine.enabled
        else node
        for node in document.nodes
    ]
    if all(new is old for new, old in zip(nodes, document.nodes)):
        return document
    return document.model_copy(update={"nodes": nodes})
