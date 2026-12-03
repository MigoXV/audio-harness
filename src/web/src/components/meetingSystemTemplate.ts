import type { AudioNode, AudioWorkflowDocument } from "../api/types";

const meetingGraph: AudioWorkflowDocument = {
  schema_version: 1,
  nodes: [
    {
      id: "physical-vad", kind: "physical_vad", engine_id: null,
      config: {
        min_segment_seconds: 0.5, max_segment_seconds: 60, audio_buffer_seconds: 120,
        speech_pre_roll_seconds: 0.3, speech_chunk_seconds: 1,
        speech_chunk_holdback_seconds: 1, progress_interval_seconds: 0.2,
        postprocessing: {
          processor: "firered.stream_vad", version: 1,
          parameters: {
            smooth_window_size: 5, speech_threshold: 0.5, pad_start_frame: 5,
            min_speech_frame: 8, max_speech_frame: 3000, min_silence_frame: 300,
          },
        },
      },
    },
    {
      id: "interim-physical-vad", kind: "physical_vad", engine_id: null,
      config: {
        min_segment_seconds: 0.2, max_segment_seconds: 2, audio_buffer_seconds: 10,
        speech_pre_roll_seconds: 0, speech_chunk_seconds: 1,
        speech_chunk_holdback_seconds: 1, progress_interval_seconds: 0.2,
        postprocessing: {
          processor: "firered.stream_vad", version: 1,
          parameters: {
            smooth_window_size: 3, speech_threshold: 0.35, pad_start_frame: 3,
            min_speech_frame: 5, max_speech_frame: 200, min_silence_frame: 10,
          },
        },
      },
    },
    { id: "interim-asr", kind: "asr", engine_id: null, config: { remove_punctuation: true } },
    {
      id: "speaker-diarization", kind: "speaker_diarization", engine_id: null,
      execution: "dummy",
      config: {
        min_batch_seconds: 0, max_batch_seconds: 120, min_asr_segment_seconds: 0.5,
        postprocessing: { processor: "audio_harness.diarization.vad_coverage", version: 1 },
      },
    },
    { id: "speaker-asr", kind: "asr", engine_id: null, config: { remove_punctuation: false } },
    {
      id: "automatic-gain-control", kind: "automatic_gain_control", engine_id: null,
      config: { attack_seconds: 0, decay_seconds: 2.5, soft_knee_db: 6, initial_level_db: -12, output_gain_db: 4.5 },
    },
    {
      id: "speaker-clustering", kind: "speaker_clustering", engine_id: null,
      execution: "dummy",
      config: {
        embedding_algorithm: "eres2netv2", expected_dimension: 192, normalize: true,
        max_embedding_seconds: 60, clustering_algorithm: "hdbscan",
        parameters: { min_cluster_size: 2, min_samples: 2, cluster_selection_epsilon: 0, allow_single_cluster: false },
        postprocessing: {
          processor: "audio_harness.speaker_clustering.complete_link_merge", version: 1,
          high_similarity_threshold: 0.7, low_similarity_threshold: 0.5,
        },
        max_vectors: 10000,
      },
      failure_policy: "fail_open",
    },
  ],
  edges: [
    { id: "speaker-diarization-to-speaker-asr", source: { kind: "node", node_id: "speaker-diarization", port: "segments" }, target: { node_id: "speaker-asr", port: "segments" } },
    { id: "interim-physical-vad-to-asr", source: { kind: "node", node_id: "interim-physical-vad", port: "segments" }, target: { node_id: "interim-asr", port: "segments" } },
    { id: "gain-to-physical-vad", source: { kind: "node", node_id: "automatic-gain-control", port: "audio" }, target: { node_id: "physical-vad", port: "audio" } },
    { id: "gain-to-interim-vad", source: { kind: "node", node_id: "automatic-gain-control", port: "audio" }, target: { node_id: "interim-physical-vad", port: "audio" } },
    { id: "audio-to-gain", source: { kind: "input", name: "audio" }, target: { node_id: "automatic-gain-control", port: "audio" } },
    { id: "speaker-diarization-to-clustering", source: { kind: "node", node_id: "speaker-diarization", port: "segments" }, target: { node_id: "speaker-clustering", port: "segments" } },
    { id: "physical-vad-to-speaker-diarization", source: { kind: "node", node_id: "physical-vad", port: "segments" }, target: { node_id: "speaker-diarization", port: "segments" } },
  ],
  outputs: [
    { name: "interim_transcript", source: { kind: "node", node_id: "interim-asr", port: "transcripts" } },
    { name: "speech_started", source: { kind: "node", node_id: "physical-vad", port: "speech_started" } },
    { name: "diarization_local", source: { kind: "node", node_id: "speaker-diarization", port: "local_results" } },
    { name: "speaker_transcript", source: { kind: "node", node_id: "speaker-asr", port: "speaker_transcripts" } },
    { name: "diarization_cluster", source: { kind: "node", node_id: "speaker-clustering", port: "results" } },
    { name: "speech_stopped", source: { kind: "node", node_id: "physical-vad", port: "speech_stopped" } },
    { name: "primary_transcript", source: { kind: "node", node_id: "speaker-asr", port: "transcripts" } },
  ],
  layout: {
    "physical-vad": { x: 944, y: 1002 },
    "interim-physical-vad": { x: 944, y: 48 },
    "interim-asr": { x: 1392, y: 131.5 },
    "speaker-diarization": { x: 1840, y: 738 },
    "speaker-asr": { x: 2288, y: 790.5 },
    "automatic-gain-control": { x: 496, y: 949.5 },
    "speaker-clustering": { x: 2165, y: 1055.5 },
  },
};

export function buildMeetingSystem(): AudioWorkflowDocument {
  return structuredClone(meetingGraph);
}

export function buildMeetingSystemDiarization(): AudioWorkflowDocument {
  const graph = structuredClone(meetingGraph);
  const diarization: Extract<AudioNode, { kind: "streaming_speaker_diarization" }> = {
    id: "speaker-diarization", kind: "streaming_speaker_diarization", engine_id: null,
    config: { input_buffer_latency_ms: 320, min_asr_segment_seconds: 0.5, max_pending_audio_seconds: 120, max_segments: 10000 },
  };
  const clusteringId = "speaker-clustering";
  const layout = graph.layout ?? {};
  delete layout[clusteringId];
  return {
    ...graph,
    nodes: graph.nodes.filter((node) => node.id !== clusteringId)
      .map((node) => node.id === diarization.id ? diarization : node),
    edges: [
      ...graph.edges.filter((edge) => edge.target.node_id !== clusteringId && edge.target.node_id !== diarization.id
        && !(edge.source.kind === "node" && edge.source.node_id === clusteringId)),
      { id: "gain-to-streaming-diarization", source: { kind: "node", node_id: "automatic-gain-control", port: "audio" }, target: { node_id: diarization.id, port: "audio" } },
      { id: "speech-chunks-to-streaming-diarization", source: { kind: "node", node_id: "physical-vad", port: "speech_chunks" }, target: { node_id: diarization.id, port: "segments" } },
    ],
    outputs: graph.outputs.map((output) => output.name === "diarization_cluster"
      ? { ...output, source: { kind: "node", node_id: diarization.id, port: "cluster_results" } } : output),
    layout,
  };
}
