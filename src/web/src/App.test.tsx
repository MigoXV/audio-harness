import { choose, openChoices } from "./test/select";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";

import { App } from "./App";
import { ApiError } from "./api/client";
import { THEME_STORAGE_KEY } from "./styles/themePreference";
import type { AudioHarnessApi, AudioWorkflowDocument, VoiceAgentDefinition } from "./api/types";

vi.mock("./features/engines/console.css", () => ({}));
vi.mock("./components/workflowWorkspace.css", () => ({}));
vi.mock("./components/realtimeTestLayout.css", () => ({}));
// Chromium covers the viewport layout and animation. jsdom cannot resolve dvh math.
vi.mock("./pages/homePage.css", () => ({}));

const document: AudioWorkflowDocument = {
  schema_version: 1,
  nodes: [
    { id: "physical-vad", kind: "physical_vad", engine_id: "vad-1", config: { min_segment_seconds: .5, max_segment_seconds: 60, audio_buffer_seconds: 120, speech_pre_roll_seconds: .3, speech_chunk_seconds: 1, speech_chunk_holdback_seconds: 1, progress_interval_seconds: .2 } },
    { id: "asr", kind: "asr", engine_id: "asr-1", config: { remove_punctuation: false } },
  ],
  edges: [
    { id: "audio-vad", source: { kind: "input", name: "audio" }, target: { node_id: "physical-vad", port: "audio" } },
    { id: "vad-asr", source: { kind: "node", node_id: "physical-vad", port: "segments" }, target: { node_id: "asr", port: "segments" } },
  ],
  outputs: [
    { name: "primary_transcript", source: { kind: "node", node_id: "asr", port: "transcripts" } },
    { name: "speech_started", source: { kind: "node", node_id: "physical-vad", port: "speech_started" } },
    { name: "speech_stopped", source: { kind: "node", node_id: "physical-vad", port: "speech_stopped" } },
  ],
  layout: { "physical-vad": { x: 240, y: 120 }, asr: { x: 520, y: 120 } },
};
const workflowDraft = {
  id: "wf-1", slug: "audio-main", name: "主语音图", description: null, document, revision: 2, active_revision: 1, updated_at: "2026-08-09T00:00:00Z",
};

function fakeApi() {
  const agentDefinition: VoiceAgentDefinition = {
    schema_version: 1,
    audio_workflow_id: "wf-1",
    responses_engine_id: "llm-1",
    responses: { model: "deepseek-chat", thinking_enabled: false, instructions: "简洁回答", max_output_tokens: 1024, max_tool_rounds: 8, max_parallel_tools: 4, tool_timeout_seconds: 30, service_tools: [], mcp_servers: [], history_max_items: 128 },
    tts_engine_id: "tts-1",
    tts: { default_voice: "Cherry", allowed_voices: ["Cherry"], language: "Auto", decoder_chunk_size: 0 },
  };
  const agent = { id: "agent-1", slug: "voice-helper", name: "语音助手", description: null, draft_revision: 3, active_revision: 1, created_at: "2026-08-09T00:00:00Z", updated_at: "2026-08-09T00:00:00Z" };
  const createAudioWorkflow = vi.fn().mockResolvedValue({ id: "wf-new", slug: "new-audio", name: "New", description: null, draft_revision: 1, active_revision: null, created_at: "2026-08-09T00:00:00Z", updated_at: "2026-08-09T00:00:00Z" });
  const saveAudioWorkflowDraft = vi.fn().mockImplementation(async (_id, next, revision) => ({ id: "wf-1", slug: "audio-main", name: "主语音图", description: null, document: next, revision: revision + 1, active_revision: 1, updated_at: "2026-08-09T00:00:00Z" }));
  const saveVoiceAgentDraft = vi.fn().mockImplementation(async (_id, next, revision) => ({ ...agent, definition: next, revision: revision + 1 }));
  const createVoiceAgent = vi.fn().mockResolvedValue(agent);
  const engine = (id: string, kind: "denoise" | "vad" | "asr" | "llm" | "tts" | "embedding", api: "ux_denoise" | "ux_vad" | "ux_speech" | "responses" | "qwen_tts_duplex" | "engine_feature") => ({
    id, slug: id, name: id.toUpperCase(), kind, api, protocol: "grpc", target: "test:1", connect_timeout_seconds: 1,
    request_timeout_seconds: null, credential_env: null, api_key: null, enabled: true, status: "healthy", image: null,
    description: null, status_basis: "人工连通性校验通过", status_observed_at: "2026-08-09T00:00:00Z", last_success_at: null,
    probe_latency_ms: 2, consecutive_failures: 0, next_probe_at: null, source: null, details: kind === "asr" ? { soft_prompt_base_url: "https://test" } : {}, revision: 1,
    created_at: "2026-08-09T00:00:00Z", updated_at: "2026-08-09T00:00:00Z",
  });
  const engineItems = [engine("vad-1", "vad", "ux_vad"), engine("asr-1", "asr", "ux_speech"), engine("llm-1", "llm", "responses"), engine("tts-1", "tts", "qwen_tts_duplex"), engine("embedding-1", "embedding", "engine_feature"), engine("denoise-1", "denoise", "ux_denoise")];
  const api = {
    getEngine: vi.fn().mockImplementation(async (id: string) => engineItems.find((item) => item.id === id)),
    getRuntimeOverview: vi.fn().mockResolvedValue({
      status: "ready", control_plane: "ready", issues: [],
      realtime: { state: "ready", public_routes: 1, internal_routes: 0 },
    }),
    listAudioWorkflows: vi.fn().mockResolvedValue([{ id: "wf-1", slug: "audio-main", name: "主语音图", description: null, draft_revision: 2, active_revision: 1, created_at: "2026-08-09T00:00:00Z", updated_at: "2026-08-09T00:00:00Z" }]),
    createAudioWorkflow,
    getAudioWorkflowDraft: vi.fn().mockResolvedValue(workflowDraft),
    getActiveAudioWorkflow: vi.fn().mockResolvedValue({
      workflow_id: "wf-1",
      revision: 1,
      document: { ...document, outputs: [...document.outputs, { name: "speaker_filter", source: { kind: "node", node_id: "physical-vad", port: "speech_started" } }] },
      engine_revisions: { "vad-1": 1, "asr-1": 1 },
      activated_at: "2026-08-09T00:00:00Z",
    }),
    saveAudioWorkflowDraft,
    publishAudioWorkflow: vi.fn().mockResolvedValue({ workflow_id: "wf-1", revision: 2, document, engine_revisions: {}, activated_at: "2026-08-09T00:00:00Z" }),
    validateAudioWorkflow: vi.fn().mockResolvedValue({ valid: true, diagnostics: [], topological_order: ["physical-vad", "asr"] }),
    listAudioNodeTypes: vi.fn().mockResolvedValue([
      {
        kind: "automatic_gain_control", display_name: "自动增益控制", required_api: null,
        inputs: [{ name: "audio", kind: "pcm_chunk" }], outputs: [{ name: "audio", kind: "pcm_chunk" }],
        config_schema: { type: "object", properties: { output_gain_db: { type: "number", minimum: -24, maximum: 24 } } },
      },
      { kind: "streaming_denoise", display_name: "在线降噪", required_api: "ux_denoise", inputs: [{ name: "audio", kind: "pcm_chunk" }], outputs: [{ name: "audio", kind: "vad_audio_chunk" }], config_schema: {} },
      { kind: "physical_vad", display_name: "物理 VAD", required_api: "ux_vad", inputs: [{ name: "audio", kind: "pcm_chunk" }, { name: "detection_audio", kind: "vad_audio_chunk" }], outputs: [{ name: "segments", kind: "audio_segment" }, { name: "speech_chunks", kind: "speech_audio_chunk" }, { name: "speech_started", kind: "speech_started" }, { name: "speech_stopped", kind: "speech_stopped" }], input_groups: [{ name: "audio_source", ports: ["audio", "detection_audio"], minimum: 1, maximum: 1 }], config_schema: {} },
      { kind: "semantic_vad", display_name: "语义 VAD", required_api: "ux_vad", inputs: [{ name: "segments", kind: "audio_segment" }], outputs: [{ name: "segments", kind: "audio_segment" }, { name: "speech_stopped", kind: "speech_stopped" }, { name: "turn_progress", kind: "transcription" }], config_schema: {} },
      { kind: "asr", display_name: "语音识别", required_api: "ux_speech", inputs: [{ name: "segments", kind: "audio_segment" }], outputs: [{ name: "transcripts", kind: "transcription" }, { name: "speaker_transcripts", kind: "speaker_transcription" }], config_schema: {} },
      { kind: "audio_embedding", display_name: "语音特征向量提取", required_api: "engine_feature", inputs: [{ name: "segments", kind: "audio_segment" }], outputs: [{ name: "embeddings", kind: "embedding" }], config_schema: {} },
      { kind: "vector_search", display_name: "人物搜索", required_api: null, inputs: [{ name: "embeddings", kind: "embedding" }], outputs: [{ name: "results", kind: "vector_search_result" }], config_schema: {} },
      { kind: "speaker_filter", display_name: "说话人过滤", required_api: null, inputs: [{ name: "segments", kind: "audio_segment" }, { name: "results", kind: "vector_search_result" }], outputs: [{ name: "segments", kind: "audio_segment" }, { name: "speech_started", kind: "speech_started" }, { name: "speech_stopped", kind: "speech_stopped" }, { name: "decisions", kind: "speaker_filter_result" }], config_schema: {} },
      { kind: "speaker_diarization", display_name: "说话人分离", required_api: "ux_speaker_diarization", inputs: [{ name: "segments", kind: "audio_segment" }], outputs: [{ name: "segments", kind: "diarization_segment" }, { name: "local_results", kind: "diarization_local_result" }], config_schema: {} },
      { kind: "streaming_speaker_diarization", display_name: "流式说话人分离", required_api: "ux_speaker_diarization_duplex", inputs: [{ name: "audio", kind: "pcm_chunk" }, { name: "segments", kind: "audio_segment", accepted_kinds: ["speech_audio_chunk"] }], outputs: [{ name: "segments", kind: "diarization_segment" }, { name: "local_results", kind: "diarization_local_result" }, { name: "cluster_results", kind: "diarization_cluster_result" }], config_schema: {} },
      { kind: "speaker_clustering", display_name: "说话人聚类", required_api: "engine_feature", inputs: [{ name: "segments", kind: "diarization_segment" }], outputs: [{ name: "results", kind: "diarization_cluster_result" }], config_schema: {} },
    ]),
    listAudioWorkflowRevisions: vi.fn().mockResolvedValue([]),
    listEngines: vi.fn().mockResolvedValue({ items: engineItems, total: 6, limit: 200, offset: 0 }),
    listSoftPrompts: vi.fn().mockResolvedValue([{ id: "names", description: "人名", config: { num_virtual_tokens: 64 } }]),
    listEngineModels: vi.fn().mockResolvedValue({ engine_id: "llm-1", engine_revision: 1, items: ["deepseek-chat", "deepseek-reasoner"] }),
    getRuntimeStatus: vi.fn().mockResolvedValue({ realtime: { active: 2, capacity: 64, rejected: 1 }, webrtc: { active: 1, capacity: 64, rejected: 0 }, asr: { active: 2, capacity: 8, rejected: 0 }, responses: { active: 1, capacity: 8, rejected: 0 }, tts: { active: 1, capacity: 1, rejected: 2 }, started_at: "2026-08-09T00:00:00Z" }),
    getCapacitySettings: vi.fn().mockResolvedValue({ realtime: { max_sessions: 64 }, webrtc: { max_sessions: 64 }, max_asr_concurrency: 8, max_responses_concurrency: 8, max_tts_concurrency: 1, revision: 1, updated_at: "2026-08-09T00:00:00Z" }),
    getWorkflowSettings: vi.fn().mockResolvedValue({ min_chunk_bytes: 640, default_language_code: "zh-CN", audio_queue_capacity: 32, segment_queue_capacity: 8, result_queue_capacity: 32, received_audio_cache_enabled: false, received_audio_cache_block_seconds: 5, received_audio_cache_file_seconds: 300, revision: 1, updated_at: "2026-08-09T00:00:00Z" }),
    listVoiceAgents: vi.fn().mockResolvedValue([agent]),
    deleteVoiceAgent: vi.fn(),
    deleteAudioWorkflow: vi.fn(),
    getVoiceAgentDraft: vi.fn().mockResolvedValue({ ...agent, definition: agentDefinition, revision: 3 }),
    saveVoiceAgentDraft,
    validateVoiceAgent: vi.fn().mockResolvedValue({ valid: true, diagnostics: [] }),
    publishVoiceAgent: vi.fn().mockResolvedValue({ ...agent, definition: agentDefinition, revision: 2, audio_workflow_revision: 1, engine_revisions: {} }),
    listVoiceAgentRevisions: vi.fn().mockResolvedValue([]),
    restoreVoiceAgentRevision: vi.fn(),
    createVoiceAgent,
    getVectorInfrastructure: vi.fn().mockResolvedValue({ configured: true, ready: true, grpc_target: "qdrant:6334", http_url: "http://qdrant:6333" }),
    listVectorSpaces: vi.fn().mockResolvedValue([{ collection_name: "voiceprints", vectors: [{ name: "eres2netv2", size: 192, distance: "cosine" }], template: "voiceprint" }]),
    createVectorSpace: vi.fn().mockResolvedValue({ collection_name: "voiceprints", vectors: [{ name: "eres2netv2", size: 192, distance: "cosine" }], template: "voiceprint" }),
    updateCapacitySettings: vi.fn(), updateWorkflowSettings: vi.fn(), createEngine: vi.fn(), updateEngine: vi.fn(), deleteEngine: vi.fn(), getEngineUsage: vi.fn().mockResolvedValue({ engine_id: "vad-1", references: [] }), probeEngine: vi.fn(),
  } as unknown as AudioHarnessApi;
  return { api, createAudioWorkflow, createVoiceAgent, saveAudioWorkflowDraft, saveVoiceAgentDraft };
}

async function openTemplates() {
  fireEvent.click(await screen.findByRole("button", { name: "快速模板" }));
}

function openAdvancedSettings() {
  fireEvent.keyDown(screen.getByRole("tab", { name: "高级设置" }), { key: "Enter" });
}

function renderApp(api: AudioHarnessApi, path = "/") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter([{ path: "*", element: <App api={api} /> }], { initialEntries: [path] });
  return render(<QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>);
}

function addTestFavicon() {
  const favicon = window.document.createElement("link");
  favicon.id = "app-favicon";
  favicon.rel = "icon";
  favicon.setAttribute("href", "/audio-harness-leap.svg");
  window.document.head.append(favicon);
  return favicon;
}

describe("typed audio workflow control plane", () => {
  it("preserves the ASR default prompt when toggling punctuation", async () => {
    const { api, saveAudioWorkflowDraft } = fakeApi();
    renderApp(api, "/audio-workflows/wf-1?tab=build");
    fireEvent.click(await screen.findByLabelText("节点 asr", {}, { timeout: 10000 }));
    openAdvancedSettings();
    const prompt = screen.getByRole("combobox", { name: "默认软提示词" });
    await waitFor(() => expect(prompt).toBeEnabled());
    choose(prompt, /names/);
    expect(screen.getByText("人名")).toBeVisible();
    fireEvent.click(screen.getByRole("checkbox", { name: "移除转写标点" }));
    fireEvent.click(screen.getByRole("button", { name: "保存草稿" }));
    await waitFor(() => expect(saveAudioWorkflowDraft).toHaveBeenCalledWith("wf-1", expect.objectContaining({
      nodes: expect.arrayContaining([expect.objectContaining({ id: "asr", config: { remove_punctuation: true, soft_prompt: "names" } })]),
    }), 2));
  }, 15000);

  it.each(["unconfigured", "unavailable", "pending"])("allows editing and saving with %s vector storage", async (state) => {
    const { api, saveAudioWorkflowDraft } = fakeApi();
    if (state === "unconfigured") {
      vi.mocked(api.getVectorInfrastructure).mockResolvedValue({ configured: false, ready: false, grpc_target: null, http_url: null });
    } else if (state === "unavailable") {
      vi.mocked(api.listVectorSpaces).mockRejectedValue(new ApiError(503, "qdrant_unavailable", "Qdrant 不可用"));
    } else {
      vi.mocked(api.listVectorSpaces).mockReturnValue(new Promise(() => {}));
    }
    renderApp(api, "/audio-workflows/wf-1?tab=build");
    expect(await screen.findByRole("region", { name: "语音工作流画布" }, { timeout: 10_000 })).toBeVisible();
    expect(screen.queryByText(/尚未配置向量存储|向量空间读取失败/)).not.toBeInTheDocument();
    expect(api.getVectorInfrastructure).not.toHaveBeenCalled();
    expect(api.listVectorSpaces).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByLabelText("节点 asr"));
    openAdvancedSettings();
    fireEvent.click(screen.getByRole("checkbox", { name: "移除转写标点" }));
    fireEvent.click(screen.getByRole("button", { name: "保存草稿" }));
    await waitFor(() => expect(saveAudioWorkflowDraft).toHaveBeenCalledWith("wf-1", expect.objectContaining({
      nodes: expect.arrayContaining([expect.objectContaining({ id: "asr", config: { remove_punctuation: true } })]),
    }), 2));
    expect(await screen.findByTitle("草稿 r3")).toBeVisible();
  }, 15_000);

  it.each(["workflow", "agent"])("guards the %s draft when following the engine detail link", async (kind) => {
    const { api, saveAudioWorkflowDraft, saveVoiceAgentDraft } = fakeApi();
    const workflow = kind === "workflow";
    const engineId = workflow ? "asr-1" : "llm-1";
    renderApp(api, workflow ? "/audio-workflows/wf-1?tab=build" : "/voice-agents/agent-1/build");
    fireEvent.click(await screen.findByLabelText(workflow ? "节点 asr" : "节点 Responses"));
    if (workflow) { openAdvancedSettings(); fireEvent.click(screen.getByRole("checkbox", { name: "移除转写标点" })); }
    else fireEvent.change(screen.getByLabelText("系统提示词"), { target: { value: "保留草稿" } });
    const link = screen.getByRole("link", { name: "查看引擎" });
    expect(link).toHaveAttribute("href", `/engines/${engineId}`);
    fireEvent.click(link);
    let guard = await screen.findByRole("dialog", { name: "还有未保存的修改" });
    fireEvent.click(within(guard).getByRole("button", { name: "继续编辑" }));
    if (workflow) expect(screen.getByRole("checkbox", { name: "移除转写标点" })).toBeChecked();
    else expect(screen.getByLabelText("系统提示词")).toHaveValue("保留草稿");
    expect(api.getEngine).not.toHaveBeenCalled();

    fireEvent.click(link);
    guard = await screen.findByRole("dialog", { name: "还有未保存的修改" });
    fireEvent.click(within(guard).getByRole("button", { name: "放弃并离开" }));
    expect(await screen.findByRole("region", { name: "引擎详情" })).toBeVisible();
    await waitFor(() => expect(api.getEngine).toHaveBeenCalledWith(engineId, expect.any(AbortSignal)));
    expect(screen.queryByRole("dialog", { name: "引擎详情" })).not.toBeInTheDocument();
    expect(saveAudioWorkflowDraft).not.toHaveBeenCalled();
    expect(saveVoiceAgentDraft).not.toHaveBeenCalled();
  });

  it("keeps agent edits when inspecting fixed topology connections and boundary ports", async () => {
    const { api } = fakeApi(); renderApp(api, "/voice-agents/agent-1/build");
    fireEvent.click(await screen.findByLabelText("节点 Responses"));
    fireEvent.change(screen.getByLabelText("系统提示词"), { target: { value: "端口审阅保留内容" } });
    fireEvent.keyDown(screen.getByRole("tab", { name: "输入与输出" }), { key: "Enter" });
    const inspector = screen.getByLabelText("智能体节点配置面板");
    expect(within(inspector).getByText("转写")).toBeVisible();
    expect(within(inspector).getByText("语音工作流")).toBeVisible();
    fireEvent.keyDown(screen.getByRole("tab", { name: "基础配置" }), { key: "Enter" });
    expect(screen.getByLabelText("系统提示词")).toHaveValue("端口审阅保留内容");
    fireEvent.click(screen.getByRole("button", { name: "会话输入" }));
    fireEvent.keyDown(screen.getByRole("tab", { name: "输入与输出" }), { key: "Enter" });
    expect(within(inspector).getByText("PCM")).toBeVisible();
    expect(within(inspector).getByText("语音工作流")).toBeVisible();
  });

  it("persists the theme and updates the favicon", () => {
    window.localStorage.removeItem(THEME_STORAGE_KEY);
    const favicon = addTestFavicon();
    try {
      const { api } = fakeApi();
      const view = renderApp(api, "/audio-workflows");
      expect(favicon).toHaveAttribute("href", "/audio-harness-leap.svg");
      fireEvent.click(screen.getByRole("button", { name: /切换到深色/ }));
      expect(window.document.documentElement.dataset.theme).toBe("abyssus");
      expect(favicon).toHaveAttribute("href", "/audio-harness-leap-light.svg");
      expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("abyssus");

      view.unmount();
      favicon.setAttribute("href", "/audio-harness-leap.svg");
      renderApp(api, "/audio-workflows");
      expect(favicon).toHaveAttribute("href", "/audio-harness-leap-light.svg");
      fireEvent.click(screen.getByRole("button", { name: /切换到浅色/ }));
      expect(favicon).toHaveAttribute("href", "/audio-harness-leap.svg");
    } finally {
      favicon.remove();
      window.localStorage.removeItem(THEME_STORAGE_KEY);
    }
  });

  it("keeps the selected node and dirty prompt while switching themes", async () => {
    window.localStorage.removeItem(THEME_STORAGE_KEY);
    const { api } = fakeApi(); renderApp(api, "/voice-agents/agent-1/build");
    fireEvent.click(await screen.findByLabelText("节点 Responses"));
    fireEvent.change(screen.getByLabelText("系统提示词"), { target: { value: "保留未保存的提示词" } });
    fireEvent.click(screen.getByRole("button", { name: /切换到深色/ }));
    expect(screen.getByLabelText("系统提示词")).toHaveValue("保留未保存的提示词");
    expect(screen.getByLabelText("智能体节点配置面板")).toBeVisible();
    expect(screen.getByText("有未保存修改")).toBeVisible();
    window.localStorage.removeItem(THEME_STORAGE_KEY);
  });

  it("allows theme changes when browser storage is unavailable", async () => {
    const favicon = addTestFavicon();
    const read = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("storage unavailable"); });
    const write = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("storage unavailable"); });
    try {
      const { api } = fakeApi(); renderApp(api, "/audio-workflows");
      fireEvent.click(screen.getByRole("button", { name: /切换到深色/ }));
      expect(window.document.documentElement.dataset.theme).toBe("abyssus");
      expect(favicon).toHaveAttribute("href", "/audio-harness-leap-light.svg");
      expect(await screen.findByText("主语音图")).toBeVisible();
    } finally {
      read.mockRestore();
      write.mockRestore();
      favicon.remove();
    }
  });

  it("opens the cover at the product home and links to workflows", async () => {
    const { api } = fakeApi(); renderApp(api);
    const home = screen.getByRole("link", { name: "Audio Harness 首页" });
    expect(home).toHaveAttribute("href", "/");
    expect(screen.getByRole("heading", { name: "Audio Harness" })).toBeInTheDocument();
    expect(screen.getByText("语音能力编排")).toBeVisible();
    expect(api.listAudioWorkflows).not.toHaveBeenCalled();
    const navigation = screen.getByRole("navigation", { name: "主导航" });
    expect(navigation.querySelector("[aria-current]")).toBeNull();
    fireEvent.click(within(navigation).getByRole("link", { name: "语音工作流" }));
    expect(await screen.findByRole("heading", { name: "语音推理工作流" })).toBeVisible();
    expect(await screen.findByText("主语音图")).toBeVisible();
    fireEvent.click(home);
    expect(screen.getByRole("heading", { name: "Audio Harness" })).toBeInTheDocument();
  });

  it("opens the workflow overview from the list and previews the activity snapshot", async () => {
    const { api, saveAudioWorkflowDraft } = fakeApi();
    vi.mocked(api.getAudioWorkflowDraft).mockResolvedValue({
      ...workflowDraft,
      document: { ...document, nodes: [...document.nodes, { ...document.nodes[1], id: "draft-only" }] },
    });
    renderApp(api, "/audio-workflows");
    const row = await screen.findByRole("link", { name: /主语音图/ });
    expect(row).toHaveAttribute("href", "/audio-workflows/wf-1");
    fireEvent.click(row);
    const preview = await screen.findByRole("region", { name: "只读流程预览" }, { timeout: 5000 });
    expect(screen.getByText("活动版本 v1")).toBeVisible();
    expect(within(preview).getByLabelText("节点 asr")).toBeVisible();
    expect(within(preview).queryByLabelText("节点 draft-only")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "概览" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "编辑工作流" })).toHaveAttribute("href", "/audio-workflows/wf-1?tab=build");
    expect(api.validateAudioWorkflow).not.toHaveBeenCalled();
    expect(saveAudioWorkflowDraft).not.toHaveBeenCalled();
  });

  it.each([
    ["/audio-workflows", "listAudioWorkflows", "主语音图"],
    ["/voice-agents", "listVoiceAgents", "语音助手"],
  ] as const)("offers a retry after the list fails to load at %s", async (path, method, name) => {
    const { api } = fakeApi();
    vi.mocked(api[method]).mockRejectedValueOnce(new Error("列表暂时不可用"));
    renderApp(api, path);

    const failure = await screen.findByRole("alert");
    expect(failure).toHaveTextContent("列表暂时不可用");
    fireEvent.click(within(failure).getByRole("button", { name: "重试" }));

    expect(await screen.findByRole("link", { name: new RegExp(name) })).toBeVisible();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "刷新" })).not.toBeInTheDocument();
  });

  it.each([
    ["/audio-workflows", "主语音图", "wf-1", "deleteAudioWorkflow"],
    ["/voice-agents", "语音助手", "agent-1", "deleteVoiceAgent"],
  ] as const)("deletes a record from the %s card menu without confirmation", async (path, name, id, method) => {
    const { api } = fakeApi();
    const remove = vi.mocked(api[method]).mockRejectedValueOnce(new ApiError(409, "conflict", "存在引用"));
    renderApp(api, path);
    const trigger = await screen.findByRole("button", { name: `${name}的更多操作` });
    fireEvent.keyDown(trigger, { key: "Enter" });
    expect(remove).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole("menuitem", { name: "删除" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("存在引用");
    expect(remove).toHaveBeenNthCalledWith(1, id);
    expect(screen.getByRole("link", { name: new RegExp(name) })).toBeVisible();
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();

    fireEvent.keyDown(trigger, { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "删除" }));
    expect(await screen.findByText(`已删除「${name}」。`)).toBeVisible();
    expect(remove).toHaveBeenNthCalledWith(2, id);
    expect(screen.queryByRole("link", { name: new RegExp(name) })).not.toBeInTheDocument();
  });

  it("shows compact workflow cards, searches locally and orders by name or time", async () => {
    const { api } = fakeApi();
    const [workflow] = await api.listAudioWorkflows();
    vi.mocked(api.listAudioWorkflows).mockClear().mockResolvedValue([
      { ...workflow, name: "A", description: "会议记录", summary: { nodes: [], edges: [] }, active_revision: null },
      { ...workflow, id: "wf-2", name: "B", slug: "B", updated_at: "2026-10-01T12:34:56Z",
        summary: {
          nodes: [{ id: "n", kind: "asr" }],
          edges: [{ source: "$input", target: "n" }, { source: "n", target: "$output" }],
        },
      },
    ]);
    renderApp(api, "/audio-workflows");
    const gallery = within(await screen.findByRole("region", { name: "语音工作流列表" }));
    expect(gallery.getByRole("link", { name: "B" })).toHaveAccessibleDescription("已发布");
    expect(gallery.getByRole("link", { name: "A" })).toHaveAccessibleDescription("未发布");
    expect(gallery.getAllByRole("link").map(item => item.getAttribute("aria-label"))).toEqual(["B", "A"]);
    expect(gallery.getByText("会议记录")).toBeVisible();
    expect(gallery.getAllByText(/更新$/, { selector: "time" })).toHaveLength(2);
    expect(gallery.queryByText(/活动版本|草稿|audio-main|暂无处理节点/)).not.toBeInTheDocument();
    expect(gallery.queryByRole("img", { name: /语音识别/ })).not.toBeInTheDocument();
    choose(gallery.getByRole("combobox", { name: "排序" }), "名称升序");
    expect(gallery.getAllByRole("link")[0]).toHaveAttribute("href", "/audio-workflows/wf-1");
    const search = gallery.getByRole("searchbox");
    for (const value of ["会议", " AUDIO-MAIN "]) {
      fireEvent.change(search, { target: { value } });
      expect(gallery.getAllByRole("link")).toHaveLength(1);
      expect(gallery.getByRole("link", { name: "A" })).toBeVisible();
    }
    fireEvent.change(search, { target: { value: "missing" } });
    fireEvent.click(gallery.getByRole("button", { name: "清空搜索" }));
    expect(gallery.getAllByRole("link")).toHaveLength(2);
    expect(api.listAudioWorkflows).toHaveBeenCalledExactlyOnceWith();
    expect(api.getAudioWorkflowDraft).not.toHaveBeenCalled();
  });

  it("omits technical details from agent cards, and opens the card context menu", async () => {
    const { api } = fakeApi();
    const [agent] = await api.listVoiceAgents();
    vi.mocked(api.listVoiceAgents).mockClear().mockResolvedValue([{
      ...agent, summary: { workflow_name: "双声道转写", responses_model: "demo-model", tts_engine_name: null },
    }]);
    renderApp(api, "/voice-agents");
    const card = await screen.findByRole("group", { name: agent.name });
    expect(within(card).getByRole("link")).toHaveAttribute("href", "/voice-agents/agent-1/build");
    expect(within(card).getByText("已发布")).toBeVisible();
    expect(within(card).getByText(/更新$/)).toBeVisible();
    expect(within(card).queryByText(/草稿绑定|demo-model|双声道转写|未配置/)).not.toBeInTheDocument();
    expect(api.listVoiceAgents).toHaveBeenCalledExactlyOnceWith();
    expect(api.getVoiceAgentDraft).not.toHaveBeenCalled();
    expect(api.listAudioWorkflows).not.toHaveBeenCalled();
    expect(api.listEngines).not.toHaveBeenCalled();

    const search = screen.getByRole("searchbox", { name: "搜索语音智能体" });
    fireEvent.change(search, { target: { value: "missing" } });
    expect(screen.getByText("未找到匹配的语音智能体")).toBeVisible();
    expect(screen.queryByText("创建第一个语音智能体")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "清空搜索" }));
    fireEvent.contextMenu(screen.getByRole("group", { name: agent.name }), { clientX: 100, clientY: 120 });
    fireEvent.click(await screen.findByRole("menuitem", { name: "删除" }));
    expect(await screen.findByText("创建第一个语音智能体")).toBeVisible();
    expect(api.deleteVoiceAgent).toHaveBeenCalledExactlyOnceWith(agent.id);
    expect(api.listEngines).toHaveBeenCalledTimes(1);
  });

  it("opens the same context menu from the workflow card and its trailing actions", async () => {
    const { api } = fakeApi();
    const [first] = await api.listAudioWorkflows();
    vi.mocked(api.listAudioWorkflows).mockResolvedValue([
      first,
      { ...first, id: "wf-2", slug: "meeting", name: "会议转写" },
    ]);
    const remove = vi.mocked(api.deleteAudioWorkflow).mockResolvedValue(undefined);
    renderApp(api, "/audio-workflows");

    const row = await screen.findByRole("link", { name: /会议转写/ });
    const group = screen.getByRole("group", { name: "会议转写" });
    row.focus();
    fireEvent.contextMenu(row, { clientX: 200, clientY: 150 });
    let menu = await screen.findByRole("menu", { name: "会议转写的操作" });
    expect(remove).not.toHaveBeenCalled();
    fireEvent.keyDown(menu, { key: "Escape" });
    await waitFor(() => {
      expect(menu).not.toBeInTheDocument();
      expect(group).toHaveFocus();
    });

    fireEvent.contextMenu(within(group).getByRole("button", { name: "会议转写的更多操作" }), {
      clientX: 400, clientY: 150,
    });
    menu = await screen.findByRole("menu", { name: "会议转写的操作" });
    fireEvent.click(within(menu).getByRole("menuitem", { name: "删除" }));

    expect(await screen.findByText("已删除「会议转写」。")).toBeVisible();
    expect(remove).toHaveBeenCalledExactlyOnceWith("wf-2");
    expect(row).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /主语音图/ })).toBeVisible();
  });

  it("keeps the row locked during refresh and ignores a stale list response after deletion", async () => {
    const { api } = fakeApi();
    const original = await api.listAudioWorkflows();
    let finishDelete!: () => void;
    const deletion = vi.mocked(api.deleteAudioWorkflow).mockReturnValue(new Promise(resolve => { finishDelete = resolve; }));
    renderApp(api, "/audio-workflows");
    const trigger = await screen.findByRole("button", { name: "主语音图的更多操作" });
    let finishRefresh!: (items: typeof original) => void;
    vi.mocked(api.listAudioWorkflows).mockReturnValueOnce(new Promise(resolve => { finishRefresh = resolve; }));
    fireEvent.keyDown(trigger, { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "删除" }));
    fireEvent.click(screen.getByRole("button", { name: /打开导航/ }));
    const navigation = await screen.findByRole("dialog", { name: "工作空间导航" });
    fireEvent.click(within(navigation).getByRole("button", { name: "刷新" }));
    fireEvent.click(within(navigation).getByRole("button", { name: "关闭导航" }));
    await waitFor(() => expect(api.listAudioWorkflows).toHaveBeenCalledTimes(3));
    expect(trigger).toBeVisible();
    expect(trigger).toHaveAttribute("aria-busy", "true");
    fireEvent.keyDown(trigger, { key: "Enter" });
    expect(screen.queryByRole("menuitem", { name: "删除" })).not.toBeInTheDocument();
    fireEvent.contextMenu(screen.getByRole("link", { name: /主语音图/ }), { clientX: 200, clientY: 150 });
    const contextDelete = await screen.findByRole("menuitem", { name: "删除" });
    expect(contextDelete).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(contextDelete);
    expect(deletion).toHaveBeenCalledTimes(1);

    await act(async () => { finishDelete(); });
    await act(async () => { finishRefresh(original); });
    expect(screen.queryByRole("link", { name: /主语音图/ })).not.toBeInTheDocument();
  });

  it("opens the overview at the workflow base route and shows the draft when unpublished", async () => {
    const { api } = fakeApi();
    vi.mocked(api.getAudioWorkflowDraft).mockResolvedValue({ ...workflowDraft, active_revision: null });
    renderApp(api, "/audio-workflows/wf-1");
    expect(await screen.findByRole("region", { name: "只读流程预览" })).toBeVisible();
    expect(screen.getByText("草稿 r2")).toBeVisible();
    expect(screen.getByText("未发布")).toBeVisible();
    expect(api.getActiveAudioWorkflow).not.toHaveBeenCalled();
  });

  it("keeps the workflow header and reuses the loaded draft across query tabs", async () => {
    const { api } = fakeApi();
    renderApp(api, "/audio-workflows/wf-1");
    const title = await screen.findByRole("heading", { name: "主语音图", level: 1 });
    const navigation = await screen.findByRole("navigation", { name: "工作流页面" });
    expect(api.validateAudioWorkflow).not.toHaveBeenCalled();
    const switches = [
      ["接入", "access", "发布当前草稿"],
      ["测试", "test", "实时转写测试"],
      ["历史", "history", "发布历史"],
      ["概览", "", "流程预览"],
    ];
    for (const [label, tab, heading] of switches) {
      const link = within(navigation).getByRole("link", { name: label });
      expect(link).toHaveAttribute("href", `/audio-workflows/wf-1${tab ? `?tab=${tab}` : ""}`);
      fireEvent.click(link);
      expect(await screen.findByRole("heading", { name: heading })).toBeVisible();
      expect(screen.getByRole("heading", { name: "主语音图", level: 1 })).toBe(title);
      expect(screen.getByRole("navigation", { name: "工作流页面" })).toBe(navigation);
      expect(link).toHaveAttribute("aria-current", "page");
    }
    expect(api.getAudioWorkflowDraft).toHaveBeenCalledTimes(1);
    expect(api.validateAudioWorkflow).toHaveBeenCalledTimes(1);
    expect(api.publishAudioWorkflow).not.toHaveBeenCalled();
  });

  it("keeps the metadata visible and retries a failed active workflow preview", async () => {
    const { api } = fakeApi();
    vi.mocked(api.getActiveAudioWorkflow).mockRejectedValueOnce(new ApiError(503, "unavailable", "活动版本暂不可用"));
    renderApp(api, "/audio-workflows/wf-1");
    expect(await screen.findByRole("alert")).toHaveTextContent("活动版本暂不可用");
    expect(screen.getByRole("heading", { name: "主语音图" })).toBeVisible();
    expect(screen.queryByRole("region", { name: "只读流程预览" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "重试" }));
    expect(await screen.findByRole("region", { name: "只读流程预览" })).toBeVisible();
    expect(api.getActiveAudioWorkflow).toHaveBeenCalledTimes(2);
  });

  it("creates a standalone audio workflow", async () => {
    const { api, createAudioWorkflow } = fakeApi(); renderApp(api, "/audio-workflows");
    fireEvent.click(await screen.findByRole("button", { name: "新建语音工作流" }));
    fireEvent.change(screen.getByLabelText("名称"), { target: { value: "New Audio" } });
    expect(screen.getByDisplayValue("new-audio")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "创建并编辑" }));
    expect(createAudioWorkflow).toHaveBeenCalledWith({ name: "New Audio", slug: "new-audio", description: null, document: null });
    await waitFor(() => expect(api.getAudioWorkflowDraft).toHaveBeenCalledWith("wf-new", expect.any(AbortSignal)), { timeout: 5000 });
    expect(screen.queryByRole("dialog", { name: "新建工作流" })).not.toBeInTheDocument();
  });

  it("creates the initial workflow draft from the chosen preset", async () => {
    const { api, createAudioWorkflow } = fakeApi();
    renderApp(api, "/audio-workflows");
    fireEvent.click(await screen.findByRole("button", { name: "新建语音工作流" }, { timeout: 5000 }));
    const templates = screen.getByRole("combobox", { name: "模板" });
    expect(templates).toHaveTextContent("物理 VAD + ASR（默认）");
    const options = openChoices(templates).getAllByRole("option");
    expect(options).toHaveLength(8);
    fireEvent.keyDown(options[0], { key: "Escape" });
    expect(templates).toBeInTheDocument();
    choose(templates, "流式会议");
    expect(screen.getByText("持续识别说话人，保留语义轮次与分角色转写")).toBeVisible();
    fireEvent.change(screen.getByLabelText("名称"), { target: { value: "New Meeting" } });
    fireEvent.click(screen.getByRole("button", { name: "创建并编辑" }));
    expect(createAudioWorkflow).toHaveBeenCalledWith({
      name: "New Meeting", slug: "new-meeting", description: null,
      document: expect.objectContaining({
        nodes: expect.arrayContaining([expect.objectContaining({ kind: "streaming_speaker_diarization", engine_id: null })]),
        edges: expect.arrayContaining([expect.objectContaining({ id: "streaming-diarization-to-asr" })]),
        outputs: expect.arrayContaining([expect.objectContaining({ name: "primary_transcript" })]),
      }),
    });
    await waitFor(() => expect(api.getAudioWorkflowDraft).toHaveBeenCalledWith("wf-new", expect.any(AbortSignal)), { timeout: 5000 });
  });

  it("creates a meeting workflow with dummy defaults and no execution controls in the form", async () => {
    const { api, createAudioWorkflow } = fakeApi();
    renderApp(api, "/audio-workflows");
    fireEvent.click(await screen.findByRole("button", { name: "新建语音工作流" }, { timeout: 5000 }));
    const form = within(screen.getByRole("dialog", { name: "新建工作流" }));
    choose(form.getByRole("combobox", { name: "模板" }), "会议系统");
    expect(form.queryByRole("group", { name: "执行方式" })).not.toBeInTheDocument();
    fireEvent.change(form.getByLabelText("名称"), { target: { value: "New Meeting" } });
    fireEvent.click(form.getByRole("button", { name: "创建并编辑" }));
    const request = createAudioWorkflow.mock.calls[0]?.[0];
    expect(request?.slug).toBe("ai-meeting");
    const created = request?.document as AudioWorkflowDocument;
    expect(created.nodes.filter((node) => "execution" in node && node.execution === "dummy").map((node) => node.kind))
      .toEqual(["speaker_diarization", "speaker_clustering"]);
    expect(created.nodes.every((node) => node.engine_id === null)).toBe(true);
    await waitFor(() => expect(api.getAudioWorkflowDraft).toHaveBeenCalledWith("wf-new", expect.any(AbortSignal)), { timeout: 5000 });
  });

  it("creates a meeting workflow with duplex speaker diarization", async () => {
    const { api, createAudioWorkflow } = fakeApi();
    renderApp(api, "/audio-workflows");
    fireEvent.click(await screen.findByRole("button", { name: "新建语音工作流" }));
    const form = within(screen.getByRole("dialog", { name: "新建工作流" }));
    choose(form.getByRole("combobox", { name: "模板" }), "会议系统-说话人分离");
    expect(form.queryByRole("combobox", { name: "全局聚类" })).not.toBeInTheDocument();
    fireEvent.change(form.getByLabelText("名称"), { target: { value: "Duplex Meeting" } });
    fireEvent.click(form.getByRole("button", { name: "创建并编辑" }));
    const request = createAudioWorkflow.mock.calls[0]?.[0];
    expect(request?.slug).toBe("ai-meeting-diarize");
    const document = request?.document as AudioWorkflowDocument;
    expect(document.nodes.map((node) => node.kind)).toContain("streaming_speaker_diarization");
    expect(document.nodes.map((node) => node.kind)).not.toContain("speaker_clustering");
    await waitFor(() => expect(api.getAudioWorkflowDraft).toHaveBeenCalledWith("wf-new", expect.any(AbortSignal)));
  });

  it("keeps the workflow list behind the dialog and restores focus on dismissal", async () => {
    const { api, createAudioWorkflow } = fakeApi(); renderApp(api, "/audio-workflows");
    const row = await screen.findByText("主语音图");
    const trigger = screen.getByRole("button", { name: "新建语音工作流" });
    fireEvent.click(trigger);
    const dialog = screen.getByRole("dialog", { name: "新建工作流" });
    expect(row).toBeVisible();
    expect(within(dialog).getByLabelText("名称")).toHaveFocus();
    fireEvent.change(screen.getByLabelText("名称"), { target: { value: "Discard me" } });
    fireEvent.keyDown(screen.getByLabelText("名称"), { key: "Escape" });
    expect(dialog).not.toBeInTheDocument();
    await waitFor(() => expect(trigger).toHaveFocus());
    fireEvent.click(trigger);
    expect(screen.getByLabelText("名称")).toHaveValue("");
    fireEvent.click(screen.getByRole("button", { name: "取消" }));
    await waitFor(() => expect(trigger).toHaveFocus());
    expect(screen.queryByRole("dialog", { name: "新建工作流" })).not.toBeInTheDocument();
    expect(createAudioWorkflow).not.toHaveBeenCalled();
  });

  it("validates the slug and keeps inputs available after a creation error", async () => {
    const { api, createAudioWorkflow } = fakeApi(); renderApp(api, "/audio-workflows");
    createAudioWorkflow.mockRejectedValueOnce(new ApiError(400, "invalid_request", "Realtime model slug 已被其他资源使用: ai-meeting"));
    fireEvent.click(await screen.findByRole("button", { name: "新建语音工作流" }));
    const name = screen.getByLabelText("名称");
    const slug = screen.getByLabelText("Slug");
    const template = screen.getByRole("combobox", { name: "模板" });
    const submit = screen.getByRole("button", { name: "创建并编辑" });
    fireEvent.change(name, { target: { value: "中文名称" } });
    expect(submit).toBeDisabled();
    expect(screen.getByText("名称无法生成英文 Slug，请手动填写")).toBeVisible();
    choose(template, "会议系统");
    expect(slug).toHaveValue("ai-meeting");
    fireEvent.click(submit);
    expect(submit).toBeDisabled();
    expect(await screen.findByRole("alert")).toHaveTextContent("Realtime model slug 已被其他资源使用: ai-meeting");
    expect(createAudioWorkflow).toHaveBeenNthCalledWith(1, expect.objectContaining({ slug: "ai-meeting" }));
    expect(name).toHaveValue("中文名称");
    expect(slug).toHaveValue("ai-meeting");
    fireEvent.change(slug, { target: { value: "New Slug" } });
    fireEvent.click(submit);
    await waitFor(() => expect(api.getAudioWorkflowDraft).toHaveBeenCalledWith("wf-new", expect.any(AbortSignal)), { timeout: 5000 });
    expect(createAudioWorkflow).toHaveBeenNthCalledWith(2, expect.objectContaining({ slug: "new-slug" }));
  });

  it("uses each template's slug default until the workflow slug is manually edited", async () => {
    const { api } = fakeApi(); renderApp(api, "/audio-workflows");
    fireEvent.click(await screen.findByRole("button", { name: "新建语音工作流" }));
    const name = screen.getByLabelText("名称");
    const slug = screen.getByLabelText("Slug");
    const template = screen.getByRole("combobox", { name: "模板" });
    fireEvent.change(name, { target: { value: "First Name" } });
    expect(slug).toHaveValue("first-name");
    choose(template, "会议系统");
    expect(slug).toHaveValue("ai-meeting");
    choose(template, "会议系统-说话人分离");
    expect(slug).toHaveValue("ai-meeting-diarize");
    choose(template, "物理 VAD + ASR（默认）");
    expect(slug).toHaveValue("first-name");
    fireEvent.change(slug, { target: { value: "custom-id" } });
    fireEvent.change(name, { target: { value: "Second Name" } });
    choose(template, "会议系统");
    expect(slug).toHaveValue("custom-id");
    fireEvent.change(slug, { target: { value: "" } });
    choose(template, "会议系统-说话人分离");
    expect(slug).toHaveValue("");
    expect(screen.getByRole("button", { name: "创建并编辑" })).toBeDisabled();
  });

  it("creates a collection from the voice feature extraction template", async () => {
    const { api } = fakeApi(); renderApp(api, "/vectors");
    expect(await screen.findByRole("heading", { name: "向量检索" })).toBeVisible();
    expect(await screen.findByRole("table", { name: "本次登记的向量与推理配置" })).toBeVisible();
    expect(screen.queryByText(["声", "纹"].join(""))).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "创建 Collection" }));
    expect(screen.getAllByText("语音特征向量提取").length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: "创建" }));

    await waitFor(() => expect(api.createVectorSpace).toHaveBeenCalledWith({
      collection_name: "voiceprints",
      vectors: [{ name: "eres2netv2", size: 192, distance: "cosine" }],
      template: "voiceprint",
    }));
  });

  it("renders a real port-based DAG editor", async () => {
    const { api } = fakeApi(); renderApp(api, "/audio-workflows/wf-1?tab=build");
    expect(await screen.findByRole("heading", { name: "节点库" })).toBeVisible();
    expect(screen.getByLabelText("搜索节点")).toBeVisible();
    expect(screen.queryByRole("dialog", { name: "快速模板" })).not.toBeInTheDocument();
    expect(screen.getByRole("region", { name: "语音工作流画布" })).toBeVisible();
    expect(screen.getByRole("navigation", { name: "工作流页面" })).toBeVisible();
    expect(screen.getByRole("button", { name: /^语义 VAD/ })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "快速模板" }));
    expect(screen.getByRole("dialog", { name: "快速模板" })).toBeVisible();
    expect(screen.getByRole("button", { name: /^双路物理 \+ 语义 VAD \+ ASR/ })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "关闭快速模板" }));

    const inputNode = screen.getByLabelText("节点 PCM 输入");
    const processorNode = screen.getByLabelText("节点 physical-vad");
    const outputNode = screen.getByLabelText("节点 命名出口");
    expect(inputNode).toHaveAttribute("data-node-role", "input");
    expect(processorNode).toHaveAttribute("data-node-role", "processor");
    expect(processorNode).toHaveAttribute("data-node-state", "configured");
    expect(outputNode).toHaveAttribute("data-node-role", "output");

    fireEvent.click(screen.getByRole("button", { name: "收起工作流侧栏" }));
    expect(screen.getByRole("button", { name: "展开工作流侧栏" })).toBeVisible();
    expect(screen.getByRole("navigation", { name: "工作流页面" })).toBeVisible();

    fireEvent.click(processorNode);
    expect(await screen.findByLabelText("节点配置面板")).toBeVisible();
    openAdvancedSettings();
    expect(screen.getByDisplayValue("physical-vad")).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "关闭节点配置" }));
    expect(screen.queryByLabelText("节点配置面板")).not.toBeInTheDocument();
  });

  it("searches the node library and validates only the saved draft", async () => {
    const { api } = fakeApi();
    renderApp(api, "/audio-workflows/wf-1?tab=build");
    const search = await screen.findByLabelText("搜索节点", {}, { timeout: 10_000 });
    fireEvent.change(search, { target: { value: "asr" } });
    expect(screen.getByRole("button", { name: "语音识别" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "物理 VAD" })).not.toBeInTheDocument();
    fireEvent.change(search, { target: { value: "不存在的节点" } });
    expect(screen.getByText("没有匹配的节点")).toBeVisible();
    fireEvent.change(search, { target: { value: "" } });
    const validate = screen.getByRole("button", { name: "校验" });
    fireEvent.click(validate);
    expect(await screen.findByText("已保存的草稿 r2 校验通过")).toBeVisible();
    fireEvent.click(screen.getByLabelText("节点 asr"));
    openAdvancedSettings();
    fireEvent.click(screen.getByRole("checkbox", { name: "移除转写标点" }));
    expect(validate).toBeDisabled();
    expect(validate).toHaveAttribute("title", "请先保存当前草稿，再校验已保存的版本");
    expect(screen.queryByText("已保存的草稿 r2 校验通过")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /测试控制台/ })).not.toBeInTheDocument();
  });

  it("dismisses the validation banner while keeping the workflow diagnostic", async () => {
    const { api } = fakeApi();
    vi.mocked(api.validateAudioWorkflow).mockResolvedValue({
      valid: false, topological_order: [], diagnostics: [{ code: "engine_unbound", message: "语音识别尚未绑定引擎", node_id: "asr" }],
    });
    renderApp(api, "/audio-workflows/wf-1?tab=build");
    const validate = await screen.findByRole("button", { name: "校验" }, { timeout: 5000 });
    fireEvent.click(validate);
    const notice = "校验未通过：语音识别尚未绑定引擎";
    expect(await screen.findByText(notice)).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "关闭校验提示" }));
    expect(screen.queryByText(notice)).not.toBeInTheDocument();
    expect(validate).toHaveFocus();
    expect(screen.getByLabelText("节点 asr")).toHaveAttribute("data-node-state", "invalid");
    fireEvent.click(validate);
    expect(await screen.findByText(notice)).toBeVisible();
  });

  it("opens desktop presets directly from the canvas toolbar", async () => {
    vi.stubGlobal("matchMedia", (media: string) => ({
      media, matches: media === "(min-width: 1101px)", addEventListener: vi.fn(), removeEventListener: vi.fn(),
    }));
    try {
      const { api, saveAudioWorkflowDraft } = fakeApi();
      renderApp(api, "/audio-workflows/wf-1?tab=build");
      const trigger = await screen.findByRole("button", { name: "快速模板" }, { timeout: 5000 });
      expect(trigger).toBeVisible();
      expect(screen.queryByRole("dialog", { name: "添加节点" })).not.toBeInTheDocument();
      fireEvent.click(trigger);
      const templates = screen.getByRole("dialog", { name: "快速模板" });
      fireEvent.click(within(templates).getByRole("button", { name: "会议系统" }));
      const confirmation = screen.getByRole("alertdialog", { name: "应用快速模板？" });
      expect(within(confirmation).queryByRole("group", { name: "执行方式" })).not.toBeInTheDocument();
      fireEvent.click(within(confirmation).getByRole("button", { name: "取消" }));
      await waitFor(() => expect(trigger).toHaveFocus());
      expect(templates).not.toBeInTheDocument();
      expect(saveAudioWorkflowDraft).not.toHaveBeenCalled();
      expect(screen.queryByLabelText("节点 audio-embedding")).not.toBeInTheDocument();
      fireEvent.click(trigger);
      fireEvent.click(within(screen.getByRole("dialog", { name: "快速模板" })).getByRole("button", { name: "会议系统" }));
      expect(screen.getByRole("alertdialog", { name: "应用快速模板？" })).toBeVisible();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("shows actual port connections and keeps edits while switching inspector tabs", async () => {
    const { api, saveAudioWorkflowDraft } = fakeApi();
    renderApp(api, "/audio-workflows/wf-1?tab=build");
    fireEvent.click(await screen.findByLabelText("节点 asr"));
    expect(screen.getByRole("tab", { name: "基础配置" })).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(screen.getByRole("tab", { name: "输入与输出" }), { key: "Enter" });
    expect(within(screen.getByRole("region", { name: "节点输入" })).getByText("来自 物理 VAD · physical-vad")).toBeVisible();
    expect(within(screen.getByRole("region", { name: "节点输出" })).getByText("连接至 命名出口")).toBeVisible();
    expect(screen.queryByRole("button", { name: "保存草稿" })).not.toBeInTheDocument();
    openAdvancedSettings();
    fireEvent.click(screen.getByRole("checkbox", { name: "移除转写标点" }));
    fireEvent.keyDown(screen.getByRole("tab", { name: "基础配置" }), { key: "Enter" });
    expect(screen.getByRole("combobox", { name: /^执行引擎/ })).toHaveTextContent("ASR-1 · healthy");
    openAdvancedSettings();
    expect(screen.getByRole("checkbox", { name: "移除转写标点" })).toBeChecked();
    fireEvent.click(screen.getByLabelText("节点 命名出口"));
    expect(screen.getByRole("tab", { name: "输入与输出" })).toHaveAttribute("aria-selected", "true");
    expect(screen.queryByRole("tab", { name: "高级设置" })).not.toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "节点输入" })).getByText("来自 语音识别 · asr")).toBeVisible();
    expect(saveAudioWorkflowDraft).not.toHaveBeenCalled();
  });

  it("adds a named output only from a port with a compatible concrete type", async () => {
    const { api, saveAudioWorkflowDraft } = fakeApi();
    renderApp(api, "/audio-workflows/wf-1?tab=build");
    fireEvent.click(await screen.findByLabelText("节点 命名出口"));
    fireEvent.click(screen.getByRole("button", { name: "添加出口" }));
    fireEvent.click(within(screen.getByRole("dialog", { name: "添加命名出口" })).getByRole("button", { name: "取消" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "添加出口" })).toHaveFocus());
    expect(screen.queryByRole("button", { name: "保存草稿" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "添加出口" }));
    const dialog = screen.getByRole("dialog", { name: "添加命名出口" });
    choose(within(dialog).getByRole("combobox", { name: "命名出口" }), /interim_transcript/);
    const sources = within(dialog).getByRole("combobox", { name: "来源端口" });
    const options = openChoices(sources).getAllByRole("option");
    expect(options).toHaveLength(1);
    expect(options[0]).toHaveTextContent("asr / transcripts");
    fireEvent.keyDown(options[0], { key: "Enter" });
    fireEvent.click(within(dialog).getByRole("button", { name: "连接出口" }));
    expect(screen.queryByRole("dialog", { name: "添加命名出口" })).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: "添加出口" })).toHaveFocus());
    fireEvent.click(screen.getByRole("button", { name: "保存草稿" }));
    await waitFor(() => expect(saveAudioWorkflowDraft).toHaveBeenCalledWith("wf-1", expect.objectContaining({ outputs: expect.arrayContaining([
      ...document.outputs,
      { name: "interim_transcript", source: { kind: "node", node_id: "asr", port: "transcripts" } },
    ]) }), 2));
  });

  it("updates engine configuration colors before the draft is saved", async () => {
    const { api, saveAudioWorkflowDraft } = fakeApi();
    const unconfiguredDocument: AudioWorkflowDocument = {
      ...structuredClone(document),
      nodes: document.nodes.map((node) => ({ ...node, engine_id: null })),
    };
    api.getAudioWorkflowDraft = vi.fn().mockResolvedValue({
      id: "wf-1",
      slug: "audio-main",
      name: "主语音图",
      description: null,
      document: unconfiguredDocument,
      revision: 2,
      active_revision: null,
      updated_at: "2026-08-09T00:00:00Z",
    });
    api.validateAudioWorkflow = vi.fn().mockResolvedValue({
      valid: false,
      diagnostics: [
        { code: "missing_engine", message: "物理 VAD尚未绑定引擎", node_id: "physical-vad" },
        { code: "missing_engine", message: "语音识别尚未绑定引擎", node_id: "asr" },
      ],
      topological_order: ["physical-vad", "asr"],
    });
    renderApp(api, "/audio-workflows/wf-1?tab=build");

    const physicalNode = await screen.findByLabelText("节点 physical-vad");
    const asrNode = screen.getByLabelText("节点 asr");
    expect(physicalNode).toHaveAttribute("data-node-state", "unconfigured");
    expect(asrNode).toHaveAttribute("data-node-state", "unconfigured");

    fireEvent.click(physicalNode);
    choose(screen.getByRole("combobox", { name: /^执行引擎/ }), "VAD-1 · healthy");
    await waitFor(() => expect(physicalNode).toHaveAttribute("data-node-state", "configured"));

    fireEvent.click(screen.getByRole("button", { name: "关闭节点配置" }));
    fireEvent.click(asrNode);
    const engineSelect = screen.getByRole("combobox", { name: /^执行引擎/ });
    choose(engineSelect, "ASR-1 · healthy");
    await waitFor(() => expect(asrNode).toHaveAttribute("data-node-state", "configured"));

    choose(engineSelect, "未绑定");
    await waitFor(() => expect(asrNode).toHaveAttribute("data-node-state", "unconfigured"));
    expect(saveAudioWorkflowDraft).not.toHaveBeenCalled();
    expect(api.validateAudioWorkflow).toHaveBeenCalledTimes(1);
  });

  it("applies the voice agent template with every connection visible", async () => {
    const { api } = fakeApi();
    const { container } = renderApp(api, "/audio-workflows/wf-1?tab=build");
    await openTemplates();
    fireEvent.click(await screen.findByRole("button", { name: /^语音智能体/ }));
    expect(screen.queryByRole("button", { name: /^向量解锁/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "确认应用" }));

    for (const nodeId of ["physical-vad", "semantic-vad", "audio-embedding", "vector-search", "speaker-filter", "asr"]) {
      expect(await screen.findByLabelText(`节点 ${nodeId}`)).toBeVisible();
    }

    const expectedEdgeIds = [
      "edge:audio-to-physical-vad",
      "edge:physical-vad-to-semantic-vad",
      "edge:semantic-vad-to-audio-embedding",
      "edge:audio-embedding-to-vector-search",
      "edge:semantic-vad-to-speaker-filter",
      "edge:vector-search-to-speaker-filter",
      "edge:speaker-filter-to-asr",
      "output:primary_transcript",
      "output:speech_started",
      "output:speech_stopped",
      "output:turn_progress",
      "output:vector_search",
      "output:speaker_filter",
    ];
    await waitFor(() => {
      for (const edgeId of expectedEdgeIds) {
        const edge = container.querySelector(`[data-testid="rf__edge-${edgeId}"]`);
        expect(edge, edgeId).not.toBeNull();
        const paths = edge!.querySelectorAll("path.react-flow__edge-path");
        expect(paths.length, edgeId).toBeGreaterThan(0);
        for (const path of paths) expect(path.getAttribute("d"), edgeId).toMatch(/^M /);
      }
    }, { timeout: 3_000 });
  });

  it("configures FireRed postprocessing on physical VAD nodes", async () => {
    const { api, saveAudioWorkflowDraft } = fakeApi();
    renderApp(api, "/audio-workflows/wf-1?tab=build");
    fireEvent.click(await screen.findByLabelText("节点 physical-vad"));

    openAdvancedSettings();
    const toggle = screen.getByRole("checkbox", { name: "自定义 FireRed 后处理" });
    expect(toggle).not.toBeChecked();
    fireEvent.click(toggle);

    expect(screen.getByText("协议版本 v1 · 1 帧 = 10 ms")).toBeVisible();
    expect(screen.getByLabelText(/概率平滑窗口/)).toHaveValue(5);
    expect(screen.getByLabelText(/语音判定阈值/)).toHaveValue(0.5);
    expect(screen.getByLabelText(/语音起点前补/)).toHaveValue(5);
    expect(screen.getByLabelText(/最短连续语音/)).toHaveValue(8);
    expect(screen.getByLabelText(/单段最长语音/)).toHaveValue(2000);
    expect(screen.getByLabelText(/结束所需静音/)).toHaveValue(20);

    expect(saveAudioWorkflowDraft).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "保存草稿" }));
    await waitFor(() => expect(saveAudioWorkflowDraft).toHaveBeenCalled());
    const saved = saveAudioWorkflowDraft.mock.calls.at(-1)?.[1] as AudioWorkflowDocument;
    const physical = saved.nodes.find((node) => node.kind === "physical_vad");
    expect(physical?.config?.postprocessing).toEqual({
      processor: "firered.stream_vad",
      version: 1,
      parameters: {
        smooth_window_size: 5,
        speech_threshold: 0.5,
        pad_start_frame: 5,
        min_speech_frame: 8,
        max_speech_frame: 2000,
        min_silence_frame: 20,
      },
    });
  });

  it("configures denoise before adding it to the draft", async () => {
    const { api, saveAudioWorkflowDraft } = fakeApi();
    renderApp(api, "/audio-workflows/wf-1?tab=build");
    fireEvent.click(await screen.findByRole("button", { name: /^在线降噪/ }, { timeout: 8_000 }));
    const setup = within(await screen.findByRole("dialog", { name: "配置在线降噪" }));
    const add = setup.getByRole("button", { name: "添加到画布" });
    fireEvent.click(add);
    expect(setup.getByRole("alert")).toHaveTextContent("请选择可用且兼容的执行引擎");
    expect(screen.queryByLabelText(/^节点 streaming-denoise-/)).not.toBeInTheDocument();
    expect(screen.queryByText("有未保存修改")).not.toBeInTheDocument();

    choose(setup.getByRole("combobox", { name: /执行引擎/ }), "DENOISE-1 · healthy");
    const toggle = setup.getByRole("checkbox", { name: /混合原音与降噪音频/ });
    expect(toggle).not.toBeChecked();
    expect(setup.getByRole("combobox", { name: "失败策略" })).toHaveTextContent("fail_open");

    fireEvent.click(toggle);
    expect(setup.getByLabelText(/降噪音频权重/)).toHaveValue(0.5);
    fireEvent.change(setup.getByLabelText(/降噪音频权重/), { target: { value: "0.7" } });
    fireEvent.click(add);
    expect(await screen.findByLabelText("节点配置面板")).toBeVisible();
    expect(saveAudioWorkflowDraft).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "保存草稿" }));
    await waitFor(() => expect(saveAudioWorkflowDraft).toHaveBeenCalled());
    const saved = saveAudioWorkflowDraft.mock.calls.at(-1)?.[1] as AudioWorkflowDocument;
    const denoise = saved.nodes.find((node) => node.kind === "streaming_denoise");
    expect(denoise).toMatchObject({
      engine_id: "denoise-1",
      config: { denoised_weight: 0.7 },
      failure_policy: "fail_open",
    });
    expect(saved.layout?.[denoise!.id]).toBeDefined();
  }, 12_000);

  it("configures a transparent automatic gain control node", async () => {
    const { api, saveAudioWorkflowDraft } = fakeApi();
    renderApp(api, "/audio-workflows/wf-1?tab=build");
    fireEvent.click(await screen.findByRole("button", { name: /^自动增益控制/ }, { timeout: 8_000 }));

    const setup = within(await screen.findByRole("dialog", { name: "配置自动增益控制" }));
    const add = setup.getByRole("button", { name: "添加到画布" });
    expect(setup.getByText("处理后的 PCM 供全部下游使用")).toBeVisible();
    expect(setup.getByLabelText(/压制响应/)).toHaveValue(0);
    expect(setup.getByLabelText(/增益恢复/)).toHaveValue(2.5);
    expect(setup.getByLabelText(/软拐点宽度/)).toHaveValue(6);
    expect(setup.getByLabelText(/初始检测电平/)).toHaveValue(-12);
    const outputGain = setup.getByLabelText(/末级补偿/);
    fireEvent.change(outputGain, { target: { value: "" } });
    fireEvent.click(add);
    expect(setup.getByRole("alert")).toHaveTextContent("输入有效数字");
    fireEvent.change(outputGain, { target: { value: "25" } });
    fireEvent.click(add);
    expect(setup.getByRole("alert")).toHaveTextContent("取值范围");
    fireEvent.change(outputGain, { target: { value: "6" } });
    fireEvent.click(add);

    fireEvent.click(screen.getByRole("button", { name: "保存草稿" }));
    await waitFor(() => expect(saveAudioWorkflowDraft).toHaveBeenCalled());
    const saved = saveAudioWorkflowDraft.mock.calls.at(-1)?.[1] as AudioWorkflowDocument;
    expect(saved.nodes.find((node) => node.kind === "automatic_gain_control")).toMatchObject({
      engine_id: null,
      config: {
        attack_seconds: 0,
        decay_seconds: 2.5,
        soft_knee_db: 6,
        initial_level_db: -12,
        output_gain_db: 6,
      },
    });
  }, 12_000);

  it.each([["说话人分离", "speaker_diarization"], ["全局聚类", "speaker_clustering"]])(
    "adds %s with built-in single-speaker execution", async (label, kind) => {
      const { api, saveAudioWorkflowDraft } = fakeApi();
      renderApp(api, "/audio-workflows/wf-1?tab=build");
      fireEvent.click(await screen.findByRole("button", { name: label }, { timeout: 8_000 }));
      const setup = within(await screen.findByRole("dialog", { name: `配置${label}` }));
      const execution = setup.getByRole("combobox", { name: "执行方式" });
      expect(execution).toHaveTextContent("外部推理引擎");
      choose(execution, "内置单说话人（Dummy）");
      expect(setup.getByText("将所有片段归为同一位说话人（ID 0）。")).toBeVisible();
      expect(setup.queryByRole("combobox", { name: /^执行引擎/ })).not.toBeInTheDocument();
      fireEvent.click(setup.getByRole("button", { name: "添加到画布" }));
      const inspector = within(await screen.findByLabelText("节点配置面板"));
      const selectedExecution = inspector.getByRole("combobox", { name: "执行方式" });
      expect(selectedExecution).toHaveTextContent("内置单说话人（Dummy）");
      choose(selectedExecution, "外部推理引擎");
      expect(inspector.getByRole("combobox", { name: /^执行引擎/ })).toHaveTextContent("未绑定");
      choose(selectedExecution, "内置单说话人（Dummy）");
      fireEvent.click(screen.getByRole("button", { name: "保存草稿" }));
      await waitFor(() => {
        const saved = saveAudioWorkflowDraft.mock.calls.at(-1)?.[1] as AudioWorkflowDocument;
        expect(saved.nodes.find((node) => node.kind === kind)).toMatchObject({ execution: "dummy", engine_id: null });
      });
    }, 12_000,
  );

  it("restores the node search on return and discards setup edits on Escape", async () => {
    const { api, saveAudioWorkflowDraft } = fakeApi();
    renderApp(api, "/audio-workflows/wf-1?tab=build");
    const search = await screen.findByRole("searchbox", { name: "搜索节点" }, { timeout: 8_000 });
    fireEvent.change(search, { target: { value: "asr" } });
    const choice = await screen.findByRole("button", { name: "语音识别" });
    fireEvent.click(choice);
    const setup = within(await screen.findByRole("dialog", { name: "配置语音识别" }));
    fireEvent.click(setup.getByRole("checkbox", { name: "移除转写标点" }));
    fireEvent.click(setup.getByRole("button", { name: "返回节点库" }));
    await waitFor(() => expect(choice).toHaveFocus());
    expect(search).toHaveValue("asr");

    fireEvent.click(choice);
    const dialog = await screen.findByRole("dialog", { name: "配置语音识别" });
    expect(within(dialog).getByRole("checkbox", { name: "移除转写标点" })).not.toBeChecked();
    fireEvent.keyDown(dialog, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "配置语音识别" })).not.toBeInTheDocument());
    expect(screen.queryByText("有未保存修改")).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/^节点 asr-/)).not.toBeInTheDocument();
    expect(saveAudioWorkflowDraft).not.toHaveBeenCalled();
  }, 12_000);

  it.each(["Backspace", "Delete", "检查器按钮"])("removes a node and all of its references with %s", async (method) => {
    const { api, saveAudioWorkflowDraft } = fakeApi();
    renderApp(api, "/audio-workflows/wf-1?tab=build");
    const node = await screen.findByLabelText("节点 physical-vad", {}, { timeout: 8_000 });
    fireEvent.click(node);
    if (method === "检查器按钮") {
      openAdvancedSettings();
      fireEvent.click(screen.getByRole("button", { name: "删除节点" }));
    } else {
      fireEvent.keyDown(screen.getByRole("button", { name: "关闭节点配置" }), { key: method });
    }
    await waitFor(() => expect(node).not.toBeInTheDocument());
    expect(screen.queryByLabelText("节点配置面板")).not.toBeInTheDocument();
    expect(screen.getByLabelText("节点 PCM 输入")).toBeVisible();
    expect(screen.getByLabelText("节点 命名出口")).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: "保存草稿" }));
    await waitFor(() => expect(saveAudioWorkflowDraft).toHaveBeenCalledWith("wf-1", {
      ...document,
      nodes: [document.nodes[1]],
      edges: [],
      outputs: [document.outputs[0]],
      layout: { asr: document.layout?.asr },
    }, 2));
  }, 12_000);

  it("removes only a selected named output connection", async () => {
    const { api, saveAudioWorkflowDraft } = fakeApi();
    renderApp(api, "/audio-workflows/wf-1?tab=build");
    const edgeId = "rf__edge-output:primary_transcript";
    fireEvent.click(await screen.findByTestId(edgeId, {}, { timeout: 8_000 }));
    await waitFor(() => expect(screen.getByTestId(edgeId)).toHaveClass("edge-focused"));
    fireEvent.keyDown(window.document.body, { key: "Delete" });
    await waitFor(() => expect(screen.queryByTestId(edgeId)).not.toBeInTheDocument());

    fireEvent.click(screen.getByRole("button", { name: "保存草稿" }));
    await waitFor(() => expect(saveAudioWorkflowDraft).toHaveBeenCalledWith("wf-1", {
      ...document,
      outputs: document.outputs.filter((output) => output.name !== "primary_transcript"),
    }, 2));
  }, 12_000);

  it("saves streaming meeting inputs and latency configuration", async () => {
    const { api, saveAudioWorkflowDraft } = fakeApi();
    renderApp(api, "/audio-workflows/wf-1?tab=build");
    await openTemplates();
    fireEvent.click(await screen.findByRole("button", { name: /^流式会议/ }));
    fireEvent.click(screen.getByRole("button", { name: "确认应用" }));
    fireEvent.click(await screen.findByLabelText("节点 physical-vad"));
    openAdvancedSettings();
    expect(screen.getByLabelText(/流式语音块时长/)).toHaveValue(1);
    expect(screen.getByLabelText(/语音尾部保留/)).toHaveValue(1);
    fireEvent.change(screen.getByLabelText(/流式语音块时长/), { target: { value: "0.8" } });
    fireEvent.change(screen.getByLabelText(/语音尾部保留/), { target: { value: "0.6" } });
    fireEvent.click(await screen.findByLabelText("节点 streaming-speaker-diarization"));
    openAdvancedSettings();
    choose(screen.getByLabelText("输入缓冲（毫秒）"), "640");
    fireEvent.click(screen.getByRole("button", { name: "保存草稿" }));
    await waitFor(() => {
      const saved = saveAudioWorkflowDraft.mock.calls.at(-1)?.[1] as AudioWorkflowDocument;
      expect(saved.nodes.find((node) => node.kind === "streaming_speaker_diarization")?.config?.input_buffer_latency_ms).toBe(640);
      expect(saved.edges.filter((edge) => edge.target.node_id === "streaming-speaker-diarization").map((edge) => edge.target.port).sort()).toEqual(["audio", "segments"]);
      expect(saved.edges.find((edge) => edge.target.node_id === "streaming-speaker-diarization" && edge.target.port === "segments")?.source).toEqual({ kind: "node", node_id: "physical-vad", port: "speech_chunks" });
      expect(saved.nodes.find((node) => node.kind === "physical_vad")?.config).toMatchObject({ speech_chunk_seconds: 0.8, speech_chunk_holdback_seconds: 0.6 });
    });
  });

  it("configures VAD coverage postprocessing on diarization nodes", async () => {
    const { api, saveAudioWorkflowDraft } = fakeApi();
    renderApp(api, "/audio-workflows/wf-1?tab=build");
    await openTemplates();
    fireEvent.click(await screen.findByRole("button", { name: "会议系统" }));
    fireEvent.click(screen.getByRole("button", { name: "确认应用" }));
    fireEvent.click(await screen.findByLabelText("节点 speaker-diarization"));

    openAdvancedSettings();
    const toggle = screen.getByRole("checkbox", { name: /^启用 VAD 覆盖后处理/ });
    expect(toggle).toBeChecked();
    expect(screen.getByText("协议版本 v1 · 稳定片段流式提交")).toBeVisible();

    fireEvent.click(toggle);
    fireEvent.click(screen.getByRole("button", { name: "保存草稿" }));
    await waitFor(() => {
      const saved = saveAudioWorkflowDraft.mock.calls.at(-1)?.[1] as AudioWorkflowDocument;
      expect(saved.nodes.find((node) => node.kind === "speaker_diarization")?.config?.postprocessing).toBeNull();
    });

    fireEvent.click(toggle);
    fireEvent.click(screen.getByRole("button", { name: "保存草稿" }));
    await waitFor(() => {
      const saved = saveAudioWorkflowDraft.mock.calls.at(-1)?.[1] as AudioWorkflowDocument;
      expect(saved.nodes.find((node) => node.kind === "speaker_diarization")?.config?.postprocessing).toEqual({
        processor: "audio_harness.diarization.vad_coverage",
        version: 1,
      });
    });
  });

  it("configures punctuation removal on ASR nodes", async () => {
    const { api, saveAudioWorkflowDraft } = fakeApi();
    renderApp(api, "/audio-workflows/wf-1?tab=build");
    fireEvent.click(await screen.findByLabelText("节点 asr"));

    openAdvancedSettings();
    const toggle = screen.getByRole("checkbox", { name: "移除转写标点" });
    expect(toggle).not.toBeChecked();
    fireEvent.click(toggle);

    expect(saveAudioWorkflowDraft).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "保存草稿" }));
    await waitFor(() => expect(saveAudioWorkflowDraft).toHaveBeenCalled());
    const saved = saveAudioWorkflowDraft.mock.calls.at(-1)?.[1] as AudioWorkflowDocument;
    const asr = saved.nodes.find((node) => node.kind === "asr");
    expect(asr?.config?.remove_punctuation).toBe(true);
  });

  it("configures HDBSCAN speaker clustering with a fixed parameter template", async () => {
    const { api, saveAudioWorkflowDraft } = fakeApi();
    renderApp(api, "/audio-workflows/wf-1?tab=build");
    await openTemplates();
    fireEvent.click(await screen.findByRole("button", { name: "会议系统" }));
    fireEvent.click(screen.getByRole("button", { name: "确认应用" }));
    fireEvent.click(await screen.findByLabelText("节点 speaker-clustering"));
    choose(screen.getByRole("combobox", { name: "执行方式" }), "外部推理引擎");

    openAdvancedSettings();
    const algorithm = screen.getByRole("combobox", { name: "聚类算法" });
    expect(algorithm).toHaveTextContent("HDBSCAN");
    expect(openChoices(algorithm).getAllByRole("option")).toHaveLength(1);
    fireEvent.keyDown(screen.getByRole("listbox"), { key: "Escape" });
    expect(screen.getByText("HDBSCAN 参数模板")).toBeVisible();
    expect(screen.getByLabelText(/最小簇大小/)).toHaveValue(2);
    expect(screen.getByLabelText(/最小样本数/)).toHaveValue(2);
    expect(screen.getByLabelText(/簇选择距离容差/)).toHaveValue(0);
    openAdvancedSettings();
    const singleCluster = screen.getByRole("checkbox", { name: /允许所有向量形成单一簇/ });
    expect(singleCluster).not.toBeChecked();
    const postprocessing = screen.getByRole("checkbox", { name: /启用声纹合并后处理/ });
    expect(postprocessing).toBeChecked();
    expect(screen.getByLabelText(/触发合并高阈值/)).toHaveValue(0.7);
    expect(screen.getByLabelText(/组内约束低阈值/)).toHaveValue(0.5);

    fireEvent.change(screen.getByLabelText(/最小簇大小/), { target: { value: "3" } });
    fireEvent.change(screen.getByLabelText(/簇选择距离容差/), { target: { value: "0.2" } });
    fireEvent.change(screen.getByLabelText(/触发合并高阈值/), { target: { value: "0.75" } });
    fireEvent.change(screen.getByLabelText(/组内约束低阈值/), { target: { value: "0.55" } });
    fireEvent.click(singleCluster);

    fireEvent.click(screen.getByRole("button", { name: "保存草稿" }));
    await waitFor(() => {
      const saved = saveAudioWorkflowDraft.mock.calls.at(-1)?.[1] as AudioWorkflowDocument;
      expect(saved.nodes.find((node) => node.kind === "speaker_clustering")?.config?.parameters).toEqual({
        min_cluster_size: 3,
        min_samples: 2,
        cluster_selection_epsilon: 0.2,
        allow_single_cluster: true,
      });
      expect(saved.nodes.find((node) => node.kind === "speaker_clustering")?.config?.postprocessing).toEqual({
        processor: "audio_harness.speaker_clustering.complete_link_merge",
        version: 1,
        high_similarity_threshold: 0.75,
        low_similarity_threshold: 0.55,
      });
    });

    fireEvent.click(postprocessing);
    fireEvent.click(screen.getByRole("button", { name: "保存草稿" }));
    await waitFor(() => {
      const saved = saveAudioWorkflowDraft.mock.calls.at(-1)?.[1] as AudioWorkflowDocument;
      expect(saved.nodes.find((node) => node.kind === "speaker_clustering")?.config?.postprocessing).toBeNull();
    });
  });

  it("keeps one left sidebar across workflow pages", async () => {
    const { api } = fakeApi(); renderApp(api, "/audio-workflows/wf-1?tab=build");
    expect(await screen.findByLabelText("工作流侧栏")).toBeVisible();
    expect(screen.getByRole("navigation", { name: "工作流页面" })).toBeVisible();

    expect(screen.getByRole("link", { name: "概览" })).toHaveAttribute("href", "/audio-workflows/wf-1");
    expect(screen.queryByRole("link", { name: "发布" })).not.toBeInTheDocument();
    fireEvent.click(within(screen.getByRole("navigation", { name: "工作流页面" })).getByRole("link", { name: /接入/ }));
    expect(await screen.findByRole("heading", { name: "发布当前草稿" })).toBeVisible();
    expect(screen.getByRole("button", { name: "编译并发布" })).toBeVisible();
    expect(screen.getByLabelText("工作流侧栏")).toBeVisible();
    expect(screen.getByRole("navigation", { name: "工作流页面" })).toBeVisible();

    fireEvent.click(screen.getByRole("link", { name: /测试/ }));
    expect(await screen.findByRole("heading", { name: "实时转写测试" })).toBeVisible();
    expect(screen.getByRole("button", { name: "开始麦克风测试" })).toBeEnabled();
    expect(screen.queryByRole("button", { name: "编译并发布" })).not.toBeInTheDocument();
  });

  it.each(["vallum", "abyssus"])("routes desktop workflow header actions in %s", async (theme) => {
    vi.stubGlobal("matchMedia", (media: string) => ({
      media, matches: media === "(min-width: 1101px)", addEventListener: vi.fn(), removeEventListener: vi.fn(),
    }));
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    try {
      const { api } = fakeApi();
      renderApp(api, "/audio-workflows/wf-1?tab=build");

      const publish = await screen.findByRole("link", { name: "发布" }, { timeout: 10_000 });
      expect(await screen.findByRole("button", { name: "校验" })).toBeEnabled();
      expect(publish).toHaveAttribute("href", "/audio-workflows/wf-1?tab=access#publish-draft");
      expect(publish).toHaveClass("mi-primary");
      expect(screen.getByRole("link", { name: "主语音图" })).toHaveAttribute("href", "/audio-workflows/wf-1");
      expect(screen.getByRole("link", { name: /工作流详情/ })).toHaveAttribute("href", "/audio-workflows/wf-1");
      expect(screen.queryByRole("link", { name: /测试控制台/ })).not.toBeInTheDocument();
      expect(screen.queryByRole("navigation", { name: "工作流页面" })).not.toBeInTheDocument();
      expect(screen.queryByRole("link", { name: "测试" })).not.toBeInTheDocument();
      expect(screen.getByText("草稿已保存")).toBeVisible();

      fireEvent.click(publish);
      const heading = await screen.findByRole("heading", { name: "发布当前草稿" });
      expect(heading).toHaveAttribute("id", "publish-draft");
      expect(heading).toHaveFocus();
      expect(api.publishAudioWorkflow).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole("button", { name: "编译并发布" }));
      await waitFor(() => expect(api.publishAudioWorkflow).toHaveBeenCalledWith("wf-1", 2));
    } finally {
      window.localStorage.removeItem(THEME_STORAGE_KEY);
      vi.unstubAllGlobals();
    }
  });

  it.each(["vallum", "abyssus"])("keeps workflow phase controls available in %s", async (theme) => {
    vi.stubGlobal("matchMedia", (media: string) => ({
      media, matches: media === "(min-width: 1101px)", addEventListener: vi.fn(), removeEventListener: vi.fn(),
    }));
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    try {
      const { api } = fakeApi();
      renderApp(api, "/audio-workflows/wf-1?tab=test");

      const title = await screen.findByRole("heading", { name: "主语音图", level: 1 });
      expect(title.closest("header")).toHaveClass("build-object-header");
      const phases = within(screen.getByRole("navigation", { name: "工作流页面" }));
      expect(phases.getByRole("link", { name: "测试" })).toHaveAttribute("aria-current", "page");
      const protocols = within(await screen.findByRole("group", { name: "连接协议" }));
      const wss = protocols.getByRole("button", { name: "WSS" });
      const webRtc = protocols.getByRole("button", { name: "WebRTC" });
      expect(wss).toHaveAttribute("aria-pressed", "true");
      fireEvent.click(webRtc);
      expect(webRtc).toHaveAttribute("aria-pressed", "true");
      expect(wss).toHaveAttribute("aria-pressed", "false");
      expect(screen.getByRole("button", { name: "开始麦克风测试" })).toBeEnabled();

      fireEvent.click(phases.getByRole("link", { name: "接入" }));
      expect(await screen.findByRole("heading", { name: "已公开接入" })).toBeVisible();
      expect(screen.getByRole("link", { name: "接入" })).toHaveAttribute("aria-current", "page");
      expect(screen.getByRole("button", { name: "保存草稿" })).toBeDisabled();
      expect(screen.getByRole("button", { name: "编译并发布" })).toBeEnabled();
      expect(api.publishAudioWorkflow).not.toHaveBeenCalled();
    } finally {
      window.localStorage.removeItem(THEME_STORAGE_KEY);
      vi.unstubAllGlobals();
    }
  });

  it.each([
    "/audio-workflows/wf-1?tab=test",
    "/voice-agents/agent-1/test",
  ])("requires publication before testing %s", async (path) => {
    const { api } = fakeApi();
    vi.mocked(api.getAudioWorkflowDraft).mockResolvedValue({ ...workflowDraft, active_revision: null });
    const agents = await api.listVoiceAgents();
    vi.mocked(api.listVoiceAgents).mockResolvedValue(agents.map((item) => ({ ...item, active_revision: null })));
    renderApp(api, path);
    expect(await screen.findByRole("heading", { name: "发布后开始测试" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "开始麦克风测试" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "前往接入配置" }));
    expect(await screen.findByText("尚不能接入")).toBeVisible();
    expect(screen.queryByRole("heading", { name: "已公开接入" })).not.toBeInTheDocument();
  });

  it("redirects the legacy workflow publish route to access and preserves its anchor", async () => {
    const { api } = fakeApi(); renderApp(api, "/audio-workflows/wf-1/publish#publish-draft");
    const heading = await screen.findByRole("heading", { name: "发布当前草稿" });
    expect(heading).toBeVisible();
    expect(heading).toHaveFocus();
    expect(within(screen.getByRole("navigation", { name: "工作流页面" })).getByRole("link", { name: /接入/ })).toHaveAttribute("aria-current", "page");
  });

  it("uses the shared workbench for voice intelligence pages", async () => {
    const { api, saveVoiceAgentDraft } = fakeApi(); renderApp(api, "/voice-agents/agent-1/configure");
    expect(await screen.findByLabelText("语音智能体侧栏")).toBeVisible();
    expect(screen.getByRole("navigation", { name: "语音智能体页面" })).toBeVisible();
    expect(screen.getByRole("region", { name: "语音智能体构建画布" })).toBeVisible();
    expect(await screen.findByLabelText("节点 语音工作流")).toBeVisible();
    for (const label of ["Realtime 输入", "语音工作流", "Responses", "Agent Backend", "TTS", "Realtime 输出"]) {
      expect(screen.getByLabelText(`节点 ${label}`)).toBeVisible();
    }
    expect(screen.getByText("主语音图 · v1")).toBeVisible();
    expect(screen.queryByLabelText("节点 physical-vad")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("节点 asr")).not.toBeInTheDocument();
    expect(api.getActiveAudioWorkflow).toHaveBeenCalledWith("wf-1", expect.any(AbortSignal));
    expect(screen.getByTestId("rf__edge-input-workflow")).toBeInTheDocument();
    expect(screen.getByTestId("rf__edge-workflow-responses")).toBeInTheDocument();
    expect(screen.queryByTestId("rf__edge-workflow-voiceprint")).not.toBeInTheDocument();
    expect(screen.queryByTestId("rf__edge-voiceprint-responses")).not.toBeInTheDocument();
    expect(within(screen.getByRole("navigation", { name: "语音智能体页面" })).getByRole("link", { name: /构建/ })).toHaveAttribute("aria-current", "page");
    expect(screen.queryByRole("link", { name: "概览" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "发布" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "保存草稿" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "自动排列" }));
    await waitFor(() => expect(screen.queryByRole("button", { name: "保存草稿" })).not.toBeInTheDocument());

    fireEvent.click(screen.getByLabelText("节点 语音工作流"));
    expect(screen.getByRole("link", { name: "打开语音工作流" })).toHaveAttribute("href", "/audio-workflows/wf-1?tab=build");

    fireEvent.click(screen.getByLabelText("节点 Responses"));
    expect(screen.getByLabelText("智能体节点配置面板")).toBeVisible();
    fireEvent.change(screen.getByLabelText("模型"), { target: { value: "new-model" } });
    const saveButton = screen.getByRole("button", { name: "保存草稿" });
    expect(saveButton).toBeEnabled();
    fireEvent.click(saveButton);
    await waitFor(() => expect(saveVoiceAgentDraft).toHaveBeenCalled());
    await waitFor(() => expect(screen.queryByRole("button", { name: "保存草稿" })).not.toBeInTheDocument());

    fireEvent.click(within(screen.getByRole("navigation", { name: "语音智能体页面" })).getByRole("link", { name: /接入/ }));
    expect(await screen.findByRole("heading", { name: "发布当前草稿" })).toBeVisible();
    expect(screen.getByRole("button", { name: "编译并发布" })).toBeVisible();
    expect(screen.getByLabelText("语音智能体侧栏")).toBeVisible();
    expect(screen.getByText("/v1/realtime?model=voice-helper")).toBeVisible();
    expect(screen.getByText("/v1/realtime/calls?model=voice-helper")).toBeVisible();

    fireEvent.click(screen.getByRole("link", { name: /测试/ }));
    await waitFor(() => expect(screen.queryByRole("button", { name: "编译并发布" })).not.toBeInTheDocument());
    expect(screen.queryByLabelText("测试 model")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "WSS" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "WSS" })).toBeEnabled();
    expect(screen.getByRole("checkbox", { name: "启用 AHA 扩展协议" })).not.toBeChecked();
  });

  it("redirects the legacy voice agent publish route to access", async () => {
    const { api } = fakeApi(); renderApp(api, "/voice-agents/agent-1/publish");
    expect(await screen.findByRole("heading", { name: "发布当前草稿" })).toBeVisible();
    expect(within(screen.getByRole("navigation", { name: "语音智能体页面" })).getByRole("link", { name: /接入/ })).toHaveAttribute("aria-current", "page");
  });

  it("loads Responses model choices from the selected engine", async () => {
    const { api } = fakeApi(); renderApp(api, "/voice-agents/agent-1/build");
    fireEvent.click(await screen.findByLabelText("节点 Responses"));
    expect(await screen.findByText("已从 LLM-1 获取 2 个模型。")).toBeVisible();
    expect(api.listEngineModels).toHaveBeenCalledWith("llm-1", expect.any(AbortSignal));
    const modelInput = screen.getByRole("combobox", { name: "模型" });
    fireEvent.click(modelInput);
    expect(screen.getByRole("listbox", { name: "可用 Responses 模型" })).toBeVisible();
    expect(screen.getByRole("option", { name: "deepseek-reasoner" })).toBeVisible();
  });

  it("creates an incomplete voice agent draft in one step", async () => {
    const { api, createVoiceAgent } = fakeApi(); renderApp(api, "/voice-agents/new");
    expect(await screen.findByRole("heading", { name: "新建语音智能体" })).toBeVisible();
    expect(screen.queryByRole("list", { name: "创建步骤" })).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("名称"), { target: { value: "Support Agent" } });
    expect(screen.getByDisplayValue("support-agent")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "创建并进入构建" }));
    await waitFor(() => expect(createVoiceAgent).toHaveBeenCalledWith(expect.objectContaining({
      name: "Support Agent",
      slug: "support-agent",
      definition: expect.objectContaining({ audio_workflow_id: "", responses_engine_id: null, tts_engine_id: null }),
    })));
  });

  it("keeps an automatic graph layout local until it is saved", async () => {
    const { api, saveAudioWorkflowDraft } = fakeApi(); renderApp(api, "/audio-workflows/wf-1?tab=build");
    fireEvent.click(await screen.findByRole("button", { name: "自动排列" }));

    await waitFor(() => expect(screen.getByRole("button", { name: "保存草稿" })).toBeEnabled());
    expect(saveAudioWorkflowDraft).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "保存草稿" }));
    await waitFor(() => expect(saveAudioWorkflowDraft).toHaveBeenCalled(), { timeout: 2_000 });
    const savedDocument = saveAudioWorkflowDraft.mock.calls.at(-1)?.[1] as AudioWorkflowDocument;
    const physicalVadPosition = savedDocument.layout?.["physical-vad"];
    const asrPosition = savedDocument.layout?.asr;
    expect(physicalVadPosition).toBeDefined();
    expect(asrPosition).toBeDefined();
    expect(physicalVadPosition!.x).toBeLessThan(asrPosition!.x);
  });

  it("allows an audio workflow draft to be saved manually", async () => {
    const { api, saveAudioWorkflowDraft } = fakeApi(); renderApp(api, "/audio-workflows/wf-1?tab=build");
    await screen.findByText("已保存");
    expect(screen.queryByRole("button", { name: "保存草稿" })).not.toBeInTheDocument();
    await openTemplates();
    fireEvent.click(screen.getByRole("button", { name: /^物理 \+ 语义 VAD \+ ASR/ }));
    fireEvent.click(screen.getByRole("button", { name: "确认应用" }));
    const saveButton = screen.getByRole("button", { name: "保存草稿" });
    expect(saveButton).toBeEnabled();
    await new Promise((resolve) => window.setTimeout(resolve, 800));
    expect(saveAudioWorkflowDraft).not.toHaveBeenCalled();
    fireEvent.click(saveButton);

    await waitFor(() => expect(saveAudioWorkflowDraft).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.queryByRole("button", { name: "保存草稿" })).not.toBeInTheDocument());
  });

  it("cancels workflow discard and restores the latest successfully saved draft in place", async () => {
    const { api, saveAudioWorkflowDraft } = fakeApi();
    let finishSave!: () => void;
    saveAudioWorkflowDraft.mockImplementationOnce(async (_id, next) => {
      await new Promise<void>(resolve => { finishSave = resolve; });
      return { ...workflowDraft, document: next, revision: 3 };
    });
    renderApp(api, "/audio-workflows/wf-1?tab=build");
    fireEvent.click(await screen.findByLabelText("节点 asr"));
    openAdvancedSettings();
    const punctuation = screen.getByRole("checkbox", { name: "移除转写标点" });
    expect(screen.queryByRole("button", { name: "放弃更改" })).not.toBeInTheDocument();
    fireEvent.click(punctuation);
    const discard = screen.getByRole("button", { name: "放弃更改" });
    fireEvent.click(discard);
    let dialog = screen.getByRole("alertdialog", { name: "放弃未保存的更改？" });
    expect(within(dialog).getByRole("button", { name: "继续编辑" })).toHaveFocus();
    fireEvent.keyDown(dialog, { key: "Escape" });
    await waitFor(() => expect(discard).toHaveFocus());
    expect(punctuation).toBeChecked();
    expect(saveAudioWorkflowDraft).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "保存草稿" }));
    expect(discard).toBeDisabled();
    await waitFor(() => expect(finishSave).toBeDefined());
    finishSave();
    await waitFor(() => expect(discard).not.toBeInTheDocument());
    fireEvent.click(punctuation);
    expect(punctuation).not.toBeChecked();
    fireEvent.click(screen.getByRole("button", { name: "放弃更改" }));
    dialog = screen.getByRole("alertdialog", { name: "放弃未保存的更改？" });
    fireEvent.click(within(dialog).getByRole("button", { name: "确认放弃" }));
    await waitFor(() => expect(punctuation).toBeChecked());
    expect(screen.getByRole("region", { name: "语音工作流画布" })).toBeVisible();
    expect(saveAudioWorkflowDraft).toHaveBeenCalledTimes(1);
    expect(api.getAudioWorkflowDraft).toHaveBeenCalledTimes(1);
  });

  it("keeps conflicting workflow edits on read failure and recovers the latest revision on retry", async () => {
    const { api, saveAudioWorkflowDraft } = fakeApi();
    saveAudioWorkflowDraft.mockRejectedValueOnce(new ApiError(409, "revision_conflict", "草稿版本已更新"));
    renderApp(api, "/audio-workflows/wf-1?tab=build");
    fireEvent.click(await screen.findByLabelText("节点 asr"));
    openAdvancedSettings();
    const punctuation = screen.getByRole("checkbox", { name: "移除转写标点" });
    fireEvent.click(punctuation);
    fireEvent.click(screen.getByRole("button", { name: "保存草稿" }));
    await screen.findByText("版本冲突");
    vi.mocked(api.getAudioWorkflowDraft).mockRejectedValueOnce(new Error("读取草稿失败"))
      .mockResolvedValueOnce({ ...workflowDraft, revision: 8 });
    fireEvent.click(screen.getByRole("button", { name: "放弃更改" }));
    const dialog = screen.getByRole("alertdialog", { name: "放弃未保存的更改？" });
    fireEvent.click(within(dialog).getByRole("button", { name: "确认放弃" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("读取草稿失败");
    expect(punctuation).toBeChecked();
    fireEvent.click(within(dialog).getByRole("button", { name: "确认放弃" }));
    await waitFor(() => expect(screen.getByTitle("草稿 r8")).toBeVisible());
    expect(punctuation).not.toBeChecked();
    expect(saveAudioWorkflowDraft).toHaveBeenCalledTimes(1);
  });

  it("offers in-place voice agent discard in the collapsed workbench toolbar", async () => {
    vi.stubGlobal("matchMedia", (media: string) => ({
      media, matches: media === "(max-width: 1100px)", addEventListener: vi.fn(), removeEventListener: vi.fn(),
    }));
    try {
      const { api, saveVoiceAgentDraft } = fakeApi();
      renderApp(api, "/voice-agents/agent-1/build");
      fireEvent.click(await screen.findByLabelText("节点 Responses"));
      const model = screen.getByRole("combobox", { name: "模型" });
      fireEvent.change(model, { target: { value: "unsaved-model" } });
      fireEvent.click(screen.getByRole("button", { name: "关闭节点配置" }));
      const discard = screen.getByRole("button", { name: "放弃更改" });
      expect(discard.closest(".build-draft-toolbar-status")).not.toBeNull();
      fireEvent.click(discard);
      fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "确认放弃" }));
      await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
      fireEvent.click(screen.getByLabelText("节点 Responses"));
      expect(screen.getByRole("combobox", { name: "模型" })).toHaveValue("deepseek-chat");
      expect(saveVoiceAgentDraft).not.toHaveBeenCalled();
      expect(screen.getByRole("region", { name: "语音智能体构建画布" })).toBeVisible();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("loads the current server draft when discarding conflicting voice agent edits", async () => {
    const { api, saveVoiceAgentDraft } = fakeApi();
    const readDraft = vi.mocked(api.getVoiceAgentDraft);
    saveVoiceAgentDraft.mockRejectedValueOnce(new ApiError(409, "revision_conflict", "草稿版本已更新"));
    renderApp(api, "/voice-agents/agent-1/build");
    fireEvent.click(await screen.findByLabelText("节点 Responses"));
    const initial = await readDraft.mock.results[0].value;
    const model = screen.getByRole("combobox", { name: "模型" });
    fireEvent.change(model, { target: { value: "unsaved-model" } });
    fireEvent.click(screen.getByRole("button", { name: "保存草稿" }));
    await screen.findByText("版本冲突");
    readDraft.mockResolvedValueOnce({ ...initial, revision: 4, definition: { ...initial.definition, responses: { ...initial.definition.responses, model: "server-model" } } });
    fireEvent.click(screen.getByRole("button", { name: "放弃更改" }));
    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "确认放弃" }));
    await waitFor(() => expect(model).toHaveValue("server-model"));
    expect(readDraft).toHaveBeenCalledTimes(2);
    expect(saveVoiceAgentDraft).toHaveBeenCalledTimes(1);
  });

  it("guards navigation while a workflow has unsaved changes", async () => {
    const { api, saveAudioWorkflowDraft } = fakeApi(); renderApp(api, "/audio-workflows/wf-1?tab=build");
    await openTemplates();
    fireEvent.click(await screen.findByRole("button", { name: /^物理 \+ 语义 VAD \+ ASR/ }));
    fireEvent.click(screen.getByRole("button", { name: "确认应用" }));

    fireEvent.click(screen.getByRole("link", { name: "概览" }));
    expect(await screen.findByRole("dialog", { name: "还有未保存的修改" })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "继续编辑" }));

    const access = within(screen.getByRole("navigation", { name: "工作流页面" })).getByRole("link", { name: /接入/ });
    fireEvent.click(access);
    expect(await screen.findByRole("dialog", { name: "还有未保存的修改" })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "继续编辑" }));
    expect(screen.getByRole("region", { name: "语音工作流画布" })).toBeVisible();

    fireEvent.click(access);
    fireEvent.click(await screen.findByRole("button", { name: "保存并离开" }));
    await waitFor(() => expect(saveAudioWorkflowDraft).toHaveBeenCalledTimes(1));
    expect(await screen.findByRole("heading", { name: "发布当前草稿" })).toBeVisible();
  });

  it("carries a white desktop workflow draft into testing and saves it there", async () => {
    vi.stubGlobal("matchMedia", (media: string) => ({
      media, matches: media === "(min-width: 1101px)", addEventListener: vi.fn(), removeEventListener: vi.fn(),
    }));
    try {
      const { api, saveAudioWorkflowDraft } = fakeApi();
      renderApp(api, "/audio-workflows/wf-1?tab=build");
      fireEvent.click(await screen.findByLabelText("节点 asr", {}, { timeout: 10_000 }));
      openAdvancedSettings();
      fireEvent.click(screen.getByRole("checkbox", { name: "移除转写标点" }));

      fireEvent.click(screen.getByRole("link", { name: "发布" }));
      await screen.findByRole("heading", { name: "发布当前草稿" });
      fireEvent.click(within(screen.getByRole("navigation", { name: "工作流页面" })).getByRole("link", { name: /测试/ }));
      expect(await screen.findByRole("heading", { name: "实时转写测试" })).toBeVisible();
      expect(screen.getByText("验证 VAD 切段与 ASR 转写 · 2 个节点")).toBeVisible();
      expect(screen.queryByLabelText("工作流侧栏", { exact: true })).not.toBeInTheDocument();
      expect(saveAudioWorkflowDraft).not.toHaveBeenCalled();

      fireEvent.click(screen.getByRole("link", { name: /工作流列表/ }));
      expect(await screen.findByRole("dialog", { name: "还有未保存的修改" })).toBeVisible();
      fireEvent.click(screen.getByRole("button", { name: "继续编辑" }));
      const save = screen.getByRole("button", { name: "保存草稿" });
      expect(save).toBeEnabled();
      fireEvent.click(save);
      await waitFor(() => expect(save).toBeDisabled());
      expect(saveAudioWorkflowDraft).toHaveBeenCalledWith("wf-1", expect.objectContaining({
        nodes: expect.arrayContaining([expect.objectContaining({ id: "asr", config: { remove_punctuation: true } })]),
      }), 2);
      expect(await screen.findByText(/活动版本 v1 · 草稿修订 r3 · 草稿已同步/)).toBeVisible();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("applies a complete semantic VAD template and preserves engine choices", async () => {
    const { api, saveAudioWorkflowDraft } = fakeApi(); renderApp(api, "/audio-workflows/wf-1?tab=build");
    await openTemplates();
    fireEvent.click(await screen.findByRole("button", { name: /^物理 \+ 语义 VAD \+ ASR/ }));
    expect(screen.getByRole("alertdialog", { name: "应用快速模板？" })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "确认应用" }));

    expect(saveAudioWorkflowDraft).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "保存草稿" }));
    await waitFor(() => expect(saveAudioWorkflowDraft).toHaveBeenCalled(), { timeout: 2_000 });
    const savedDocument = saveAudioWorkflowDraft.mock.calls.at(-1)?.[1] as AudioWorkflowDocument;
    expect(savedDocument.nodes.map((node) => node.kind)).toEqual(["physical_vad", "semantic_vad", "asr"]);
    expect(savedDocument.nodes.find((node) => node.kind === "physical_vad")?.engine_id).toBe("vad-1");
    expect(savedDocument.nodes.find((node) => node.kind === "asr")?.engine_id).toBe("asr-1");
    expect(savedDocument.outputs.map((output) => output.name)).toContain("turn_progress");
  });

  it("applies the reference meeting workflow with its default parameters", async () => {
    const { api, saveAudioWorkflowDraft } = fakeApi(); renderApp(api, "/audio-workflows/wf-1?tab=build");
    await openTemplates();
    fireEvent.click(await screen.findByRole("button", { name: "会议系统" }));
    fireEvent.click(screen.getByRole("button", { name: "确认应用" }));

    expect(saveAudioWorkflowDraft).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "保存草稿" }));
    await waitFor(() => expect(saveAudioWorkflowDraft).toHaveBeenCalled(), { timeout: 2_000 });
    const saved = saveAudioWorkflowDraft.mock.calls.at(-1)?.[1] as AudioWorkflowDocument;
    expect(saved.nodes.map((node) => node.kind)).toEqual([
      "physical_vad", "physical_vad", "asr", "speaker_diarization", "asr", "automatic_gain_control", "speaker_clustering",
    ]);
    expect(saved.nodes.find((node) => node.kind === "speaker_diarization")).toMatchObject({ execution: "dummy", engine_id: null });
    expect(saved.nodes.find((node) => node.kind === "speaker_clustering")).toMatchObject({ execution: "dummy", engine_id: null });
    expect(saved.outputs.find((output) => output.name === "primary_transcript")?.source.node_id).toBe("speaker-asr");
    expect(saved.layout?.["interim-physical-vad"]).toEqual({ x: 944, y: 48 });
  });

  it("edits meeting execution modes in the node inspector after applying the template", async () => {
    const { api, saveAudioWorkflowDraft } = fakeApi(); renderApp(api, "/audio-workflows/wf-1?tab=build");
    await openTemplates();
    fireEvent.click(screen.getByRole("button", { name: "会议系统" }));
    fireEvent.click(screen.getByRole("button", { name: "确认应用" }));
    for (const id of ["speaker-diarization", "speaker-clustering"]) {
      fireEvent.click(await screen.findByLabelText(`节点 ${id}`));
      const execution = screen.getByRole("combobox", { name: "执行方式" });
      expect(execution).toHaveTextContent("内置单说话人（Dummy）");
      choose(execution, "外部推理引擎");
    }
    expect(saveAudioWorkflowDraft).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "保存草稿" }));
    await waitFor(() => expect(saveAudioWorkflowDraft).toHaveBeenCalled(), { timeout: 2_000 });
    const saved = saveAudioWorkflowDraft.mock.calls.at(-1)?.[1] as AudioWorkflowDocument;
    expect(saved.nodes.find((node) => node.kind === "speaker_diarization")).toMatchObject({ execution: "engine", engine_id: null });
    expect(saved.nodes.find((node) => node.kind === "speaker_clustering")).toMatchObject({ execution: "engine", engine_id: null });
  });

  it("saves the meeting duplex template selected from the canvas", async () => {
    const { api, saveAudioWorkflowDraft } = fakeApi();
    renderApp(api, "/audio-workflows/wf-1?tab=build");
    await openTemplates();
    fireEvent.click(screen.getByRole("button", { name: "会议系统-说话人分离" }));
    fireEvent.click(screen.getByRole("button", { name: "确认应用" }));
    fireEvent.click(screen.getByRole("button", { name: "保存草稿" }));
    await waitFor(() => expect(saveAudioWorkflowDraft).toHaveBeenCalledTimes(1));
    const saved = saveAudioWorkflowDraft.mock.calls[0]?.[1] as AudioWorkflowDocument;
    expect(saved.nodes).toContainEqual(expect.objectContaining({ kind: "streaming_speaker_diarization", engine_id: null }));
    expect(saved.outputs).toContainEqual({ name: "diarization_cluster", source: { kind: "node", node_id: "speaker-diarization", port: "cluster_results" } });
  });

  it("shows live runtime capacity", async () => {
    const { api } = fakeApi(); renderApp(api, "/runtime");
    expect(await screen.findByRole("heading", { name: "接入与运行" })).toBeVisible();
    expect(screen.getByText(/累计拒绝 2/)).toBeVisible();
  });

  it("uses the generated engine contract", async () => {
    const { api } = fakeApi(); renderApp(api, "/engines");
    expect(await screen.findByRole("heading", { name: "推理引擎" })).toBeVisible();
    expect(screen.queryByText("人工连通性校验通过")).not.toBeInTheDocument();
    fireEvent.click(await screen.findByRole("link", { name: "VAD-1" }));
    expect(await screen.findByText("人工连通性校验通过")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "‹ 推理引擎" }));
    fireEvent.click(screen.getByRole("link", { name: "ASR-1" }));
    expect(await screen.findByText("人工连通性校验通过")).toBeVisible();
  });

  it("offers AHA WebSocket alongside UxSpeech when registering ASR", async () => {
    const { api } = fakeApi();
    renderApp(api, "/engines");
    await screen.findByRole("link", { name: "VAD-1" });
    fireEvent.click(screen.getByRole("button", { name: "注册引擎" }));
    choose(screen.getByRole("combobox", { name: "处理能力" }), "语音识别");
    choose(screen.getByRole("combobox", { name: "接入接口" }), "AHA Realtime · WebSocket");
    expect(screen.getByPlaceholderText("ws://127.0.0.1:50052")).toBeVisible();
    choose(screen.getByRole("combobox", { name: "接入接口" }), "UxSpeech · gRPC");
    expect(screen.getByPlaceholderText("127.0.0.1:50051")).toBeVisible();
  });

  it("fills a new engine slug from its name and preserves a manual override", async () => {
    const { api } = fakeApi(); renderApp(api, "/engines");
    await screen.findByRole("link", { name: "VAD-1" });
    fireEvent.click(screen.getByRole("button", { name: "注册引擎" }));
    fireEvent.change(screen.getByLabelText("显示名称"), { target: { value: "Primary ASR" } });
    expect(screen.getByDisplayValue("primary-asr")).toBeVisible();
    fireEvent.change(screen.getByDisplayValue("primary-asr"), { target: { value: "custom-asr" } });
    fireEvent.change(screen.getByLabelText("显示名称"), { target: { value: "Renamed ASR" } });
    expect(screen.getByDisplayValue("custom-asr")).toBeVisible();
  });

  it("provides safe engine lifecycle actions", async () => {
    const { api } = fakeApi(); renderApp(api, "/engines");
    await screen.findByRole("heading", { name: "推理引擎" });
    fireEvent.click(await screen.findByRole("link", { name: "VAD-1" }));
    const detail = await screen.findByRole("region", { name: "引擎详情" });
    await waitFor(() => expect(within(detail).getByRole("button", { name: "停用" })).toBeEnabled());
    fireEvent.click(within(detail).getByRole("button", { name: "停用" }));
    expect(await screen.findByRole("dialog", { name: "停用引擎？" })).toBeVisible();
    await waitFor(() => expect(screen.getByRole("button", { name: "确认停用" })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: "确认停用" }));
    await waitFor(() => expect(api.updateEngine).toHaveBeenCalledWith("vad-1", { enabled: false }));
  });

  it("re-enables a disabled engine from its details", async () => {
    const { api } = fakeApi();
    const response = await api.listEngines();
    const disabled = { ...response.items[0], enabled: false, status: "disabled" as const };
    api.listEngines = vi.fn().mockResolvedValue({ ...response, items: [disabled, ...response.items.slice(1)] });
    api.getEngine = vi.fn().mockResolvedValue(disabled);
    renderApp(api, "/engines");
    fireEvent.click(await screen.findByRole("link", { name: "VAD-1" }));
    const detail = await screen.findByRole("region", { name: "引擎详情" });
    await waitFor(() => expect(within(detail).getByRole("button", { name: "启用" })).toBeEnabled());
    fireEvent.click(within(detail).getByRole("button", { name: "启用" }));
    await waitFor(() => expect(api.updateEngine).toHaveBeenCalledWith("vad-1", { enabled: true }));
  });

  it("explains references that block engine disable", async () => {
    const { api } = fakeApi();
    api.getEngineUsage = vi.fn().mockResolvedValue({ engine_id: "vad-1", references: ["主语音图 草稿"] });
    renderApp(api, "/engines");
    await screen.findByRole("heading", { name: "推理引擎" });
    fireEvent.click(await screen.findByRole("link", { name: "VAD-1" }));
    const detail = await screen.findByRole("region", { name: "引擎详情" });
    await waitFor(() => expect(within(detail).getByRole("button", { name: "停用" })).toBeEnabled());
    fireEvent.click(within(detail).getByRole("button", { name: "停用" }));
    expect(await screen.findByRole("dialog", { name: "当前不能停用引擎" })).toBeVisible();
    expect(within(screen.getByRole("dialog", { name: "当前不能停用引擎" })).getByText("主语音图 草稿")).toBeVisible();
    expect(screen.queryByRole("button", { name: "确认停用" })).not.toBeInTheDocument();
  });

  it("distinguishes the initial engine load from an empty catalog", async () => {
    const { api } = fakeApi();
    let resolveEngines!: (value: Awaited<ReturnType<AudioHarnessApi["listEngines"]>>) => void;
    api.listEngines = vi.fn().mockReturnValue(new Promise((resolve) => { resolveEngines = resolve; }));
    renderApp(api, "/engines");

    expect(await screen.findByRole("status")).toHaveTextContent("正在加载引擎");
    expect(screen.queryByText("没有符合条件的引擎")).not.toBeInTheDocument();

    resolveEngines({ items: [], total: 0, limit: 200, offset: 0 });
    expect(await screen.findByText("尚未注册引擎")).toBeVisible();
  });
});
