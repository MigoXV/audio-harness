import type { components } from "./generated";

type Schemas = components["schemas"];

export type EngineKind = Schemas["EngineKind"];
export type EngineApi = Schemas["EngineApi"];
export type EngineProtocol = Schemas["EngineProtocol"];
export type EngineStatus = Schemas["EngineStatus"];
export type SoftPrompt = Schemas["SoftPromptRead"];
export type EngineAsset = Schemas["EngineRead"];
export type EngineListResponse = Schemas["EngineList"];
export type EngineValidation = Schemas["EngineValidationRead"];
export type EngineValidationResult = Schemas["EngineValidationResultRead"];
export type EngineModelList = Schemas["EngineModelListRead"];
export type EnginePresetVoiceList = Schemas["EnginePresetVoiceListRead"];
export type EngineWritePayload = Schemas["EngineCreate"];
export type EngineTransferDocument = Schemas["EngineTransferDocument"];
export type EngineFilters = {
  limit?: number;
  offset?: number;
  kind?: EngineKind;
  api?: EngineApi;
  enabled?: boolean;
  q?: string;
};

export type FailurePolicy = Schemas["FailurePolicy"];
export type AudioWorkflowDocument = Schemas["AudioWorkflowDocument"];
export type AudioNode = AudioWorkflowDocument["nodes"][number];
export type AudioEdge = Schemas["AudioEdge"];
export type NamedOutputBinding = Schemas["NamedOutputBinding"];
export type NodePosition = Schemas["NodePosition"];
export type AudioNodeType = Schemas["AudioNodeTypeRead"];
export type AudioWorkflowListItem = Schemas["AudioWorkflowListItemRead"];
export type AudioWorkflow = Schemas["AudioWorkflowRead"];
export type AudioWorkflowDraft = Schemas["AudioWorkflowDraftRead"];
export type AudioWorkflowRevision = Schemas["AudioWorkflowRevisionRead"];
export type AudioWorkflowValidation = Schemas["AudioWorkflowValidationRead"];
export type GraphDiagnostic = Schemas["GraphDiagnosticRead"];
export type AudioWorkflowCreate = Schemas["AudioWorkflowCreate"];

export type VoiceAgentListItem = Schemas["VoiceAgentListItemRead"];
export type VoiceAgent = Schemas["VoiceAgentRead"];
export type VoiceAgentDraft = Schemas["VoiceAgentDraftRead"];
export type VoiceAgentDefinition = Schemas["VoiceAgentDefinition"];
export type VoiceAgentRevision = Schemas["VoiceAgentRevisionRead"];
export type VoiceAgentValidation = Schemas["VoiceAgentValidationRead"];
export type RealtimeSessionKind = "transcription" | "voice_agent";

export type AgentBackend = Schemas["AgentBackendRead"];
export type AgentBackendCreate = Schemas["AgentBackendCreate"];
export type AgentBackendPatch = Schemas["AgentBackendPatch"];
export type AgentBackendCapabilities = Schemas["AgentBackendCapabilitiesRead"];
export type AgentBackendValidation = Schemas["AgentBackendValidationRead"];
export type AgentBackendUsage = Schemas["AgentBackendUsageRead"];

type GeneratedWorkflowSettings = Schemas["WorkflowSettingsRead"];
export type WorkflowSettings = GeneratedWorkflowSettings;
export type WorkflowSettingsUpdate = Schemas["WorkflowSettingsUpdate"];

type GeneratedCapacitySettings = Schemas["CapacitySettingsRead"];
export type CapacitySettings = Omit<
  GeneratedCapacitySettings,
  "realtime" | "webrtc"
> & {
  realtime: Schemas["ProtocolCapacityConfig"];
  webrtc: Schemas["ProtocolCapacityConfig"];
};
export type CapacitySettingsUpdate = Omit<
  Schemas["CapacitySettingsUpdate"],
  "max_embedding_concurrency" | "max_qdrant_concurrency" | "max_responses_concurrency" | "max_tts_concurrency"
> & {
  max_embedding_concurrency?: number;
  max_qdrant_concurrency?: number;
  max_responses_concurrency?: number;
  max_tts_concurrency?: number;
};
export type RuntimeStatus = Schemas["RuntimeStatusRead"];
export type RuntimeOverview = Schemas["RuntimeOverviewRead"];

export interface NamedVector { name: string; size: number; distance: "cosine" | "euclid" | "dot" | "manhattan"; }
export interface VectorSpace { collection_name: string; vectors: NamedVector[]; template: "voiceprint" | null; }
export interface VectorInfrastructure { configured: boolean; ready: boolean; grpc_target: string | null; http_url: string | null; }
export interface VectorPoint { point_id: string; payload: Record<string, unknown>; }
export type VectorSpeakerMatch = Schemas["SpeakerMatchRead"];
export type VadAudioPreview = Schemas["VadAudioPreviewRead"];

export interface AudioHarnessApi {
  listEngines(filters?: EngineFilters, signal?: AbortSignal): Promise<EngineListResponse>;
  getEngine(engineId: string, signal?: AbortSignal): Promise<EngineAsset>;
  createEngine(payload: EngineWritePayload): Promise<EngineAsset>;
  updateEngine(engineId: string, payload: Partial<EngineWritePayload>): Promise<EngineAsset>;
  deleteEngine(engineId: string): Promise<void>;
  exportEngineCatalog(includeApiKeys: boolean): Promise<Blob>;
  importEngineCatalog(json: string): Promise<Schemas["EngineImportResult"]>;
  validateEngines(): Promise<EngineValidation>;
  probeEngine(engineId: string): Promise<EngineValidationResult>;
  getEngineUsage(engineId: string, signal?: AbortSignal): Promise<Schemas["EngineUsageRead"]>;
  listSoftPrompts(engineId: string, signal?: AbortSignal): Promise<SoftPrompt[]>;
  getSoftPromptUsage(engineId: string, id: string, signal?: AbortSignal): Promise<Schemas["SoftPromptUsage"]>;
  uploadSoftPrompt(engineId: string, data: FormData, replaceId?: string): Promise<SoftPrompt>;
  deleteSoftPrompt(engineId: string, id: string): Promise<void>;
  listEngineModels(engineId: string, signal?: AbortSignal): Promise<EngineModelList>;
  listEnginePresetVoices(engineId: string, signal?: AbortSignal): Promise<EnginePresetVoiceList>;

  listAudioNodeTypes(signal?: AbortSignal): Promise<AudioNodeType[]>;
  listAudioWorkflows(signal?: AbortSignal, options?: { includeSummary?: boolean }): Promise<AudioWorkflowListItem[]>;
  createAudioWorkflow(payload: AudioWorkflowCreate): Promise<AudioWorkflow>;
  patchAudioWorkflow(workflowId: string, payload: Schemas["AudioWorkflowPatch"]): Promise<AudioWorkflow>;
  deleteAudioWorkflow(workflowId: string): Promise<void>;
  getAudioWorkflowDraft(workflowId: string, signal?: AbortSignal): Promise<AudioWorkflowDraft>;
  saveAudioWorkflowDraft(workflowId: string, document: AudioWorkflowDocument, expectedRevision: number): Promise<AudioWorkflowDraft>;
  validateAudioWorkflow(workflowId: string): Promise<AudioWorkflowValidation>;
  publishAudioWorkflow(workflowId: string, expectedRevision: number): Promise<AudioWorkflowRevision>;
  getActiveAudioWorkflow(workflowId: string, signal?: AbortSignal): Promise<AudioWorkflowRevision>;
  listAudioWorkflowRevisions(workflowId: string, signal?: AbortSignal): Promise<AudioWorkflowRevision[]>;
  restoreAudioWorkflowRevision(workflowId: string, revision: number, expectedRevision: number): Promise<AudioWorkflowDraft>;

  listVoiceAgents(signal?: AbortSignal, options?: { includeSummary?: boolean }): Promise<VoiceAgentListItem[]>;
  createVoiceAgent(payload: Schemas["VoiceAgentCreate"]): Promise<VoiceAgent>;
  deleteVoiceAgent(profileId: string): Promise<void>;
  getVoiceAgentDraft(profileId: string, signal?: AbortSignal): Promise<VoiceAgentDraft>;
  saveVoiceAgentDraft(profileId: string, definition: VoiceAgentDefinition, expectedRevision: number): Promise<VoiceAgentDraft>;
  validateVoiceAgent(profileId: string): Promise<VoiceAgentValidation>;
  publishVoiceAgent(profileId: string, expectedRevision: number): Promise<VoiceAgentRevision>;
  listVoiceAgentRevisions(profileId: string, signal?: AbortSignal): Promise<VoiceAgentRevision[]>;
  restoreVoiceAgentRevision(profileId: string, revision: number, expectedRevision: number): Promise<VoiceAgentDraft>;

  listAgentBackends?(signal?: AbortSignal): Promise<AgentBackend[]>;
  getAgentBackend?(backendId: string, signal?: AbortSignal): Promise<AgentBackend>;
  createAgentBackend?(payload: AgentBackendCreate): Promise<AgentBackend>;
  updateAgentBackend?(backendId: string, payload: AgentBackendPatch): Promise<AgentBackend>;
  deleteAgentBackend?(backendId: string): Promise<void>;
  validateAgentBackend?(backendId: string): Promise<AgentBackendValidation>;
  getAgentBackendCapabilities?(backendId: string, signal?: AbortSignal): Promise<AgentBackendCapabilities>;
  getAgentBackendUsage?(backendId: string, signal?: AbortSignal): Promise<AgentBackendUsage>;

  getRuntimeOverview(signal?: AbortSignal): Promise<RuntimeOverview>;
  getWorkflowSettings(signal?: AbortSignal): Promise<WorkflowSettings>;
  updateWorkflowSettings(payload: WorkflowSettingsUpdate): Promise<WorkflowSettings>;
  getCapacitySettings(signal?: AbortSignal): Promise<CapacitySettings>;
  updateCapacitySettings(payload: CapacitySettingsUpdate): Promise<CapacitySettings>;
  getRuntimeStatus(signal?: AbortSignal): Promise<RuntimeStatus>;
  getVectorInfrastructure(signal?: AbortSignal): Promise<VectorInfrastructure>;
  listVectorSpaces(signal?: AbortSignal): Promise<VectorSpace[]>;
  createVectorSpace(payload: Record<string, unknown>): Promise<VectorSpace>;
  destroyVectorSpace(collectionName: string, confirmation: string): Promise<void>;
  registerVectorAudio(id: string, form: FormData): Promise<{ point_id: string }>;
  previewVectorSearchVad(id: string, form: FormData): Promise<VadAudioPreview>;
  searchVectorAudio(id: string, form: FormData): Promise<Schemas["AudioSpeakerSearchRead"]>;
  scrollVectorPoints(id: string, payload: Record<string, unknown>): Promise<{ items: VectorPoint[]; next_offset: string | null }>;
  replaceVectorPayload(id: string, pointId: string, payload: Record<string, unknown>): Promise<void>;
  deleteVectorPoint(id: string, pointId: string): Promise<void>;
}
