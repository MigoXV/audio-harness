import { useState } from "react";
import { z } from "zod";

import type { AudioNode, AudioNodeType, EngineAsset, VectorSpace } from "../api/types";
import { DUMMY_SPEAKER_EXECUTION_LABEL, supportsDummySpeakerExecution } from "./workflowNodePresentation";

const physicalVadDefaults = {
  min_segment_seconds: 0.5,
  max_segment_seconds: 60,
  audio_buffer_seconds: 120,
  speech_pre_roll_seconds: 0.3,
  speech_chunk_seconds: 1,
  speech_chunk_holdback_seconds: 1,
  progress_interval_seconds: 0.2,
  postprocessing: null,
};

const fireRedDefaults = {
  processor: "firered.stream_vad" as const,
  version: 1 as const,
  parameters: {
    smooth_window_size: 5,
    speech_threshold: 0.5,
    pad_start_frame: 5,
    min_speech_frame: 8,
    max_speech_frame: 2000,
    min_silence_frame: 20,
  },
};

const fireRedFields = [
  ["smooth_window_size", "概率平滑窗口", "帧", 1],
  ["speech_threshold", "语音判定阈值", "0–1", 0.01],
  ["pad_start_frame", "语音起点前补", "帧", 1],
  ["min_speech_frame", "最短连续语音", "帧", 1],
  ["max_speech_frame", "单段最长语音", "帧", 1],
  ["min_silence_frame", "结束所需静音", "帧", 1],
] as const;

const agcDefaults = {
  attack_seconds: 0,
  decay_seconds: 2.5,
  soft_knee_db: 6,
  initial_level_db: -12,
  output_gain_db: 4.5,
};

const embeddingDefaults = { algorithm: "eres2netv2", expected_dimension: 192, normalize: true };

const diarizationDefaults = {
  min_batch_seconds: 60,
  max_batch_seconds: 120,
  min_asr_segment_seconds: 0.5,
  postprocessing: { processor: "audio_harness.diarization.vad_coverage" as const, version: 1 as const },
};

const streamingDefaults = {
  input_buffer_latency_ms: 320 as const,
  min_asr_segment_seconds: 0.5,
  max_pending_audio_seconds: 120,
  max_segments: 10000,
};

const hdbscanFields = [
  ["min_cluster_size", "最小簇大小", "至少需要形成一个簇的向量数", 2, 1],
  ["min_samples", "最小样本数", "数值越高，噪声判定越保守", 1, 1],
  ["cluster_selection_epsilon", "簇选择距离容差", "增大可能合并距离较近的簇", 0, 0.01],
] as const;

const clusteringDefaults = {
  embedding_algorithm: "eres2netv2",
  expected_dimension: 192,
  normalize: true,
  max_embedding_seconds: 60,
  clustering_algorithm: "hdbscan" as const,
  parameters: { min_cluster_size: 2, min_samples: 2, cluster_selection_epsilon: 0, allow_single_cluster: false },
  postprocessing: {
    processor: "audio_harness.speaker_clustering.complete_link_merge" as const,
    version: 1 as const,
    high_similarity_threshold: 0.70,
    low_similarity_threshold: 0.50,
  },
  max_vectors: 10000,
};

export function createWorkflowNodeDraft(kind: string): AudioNode | null {
  const draft = { id: "", engine_id: null };
  switch (kind) {
    case "automatic_gain_control":
      return { ...draft, kind, config: { ...agcDefaults } };
    case "streaming_denoise":
      return { ...draft, kind, config: { denoised_weight: null }, failure_policy: "fail_open" };
    case "physical_vad":
      return { ...draft, kind, config: { ...physicalVadDefaults } };
    case "semantic_vad":
      return { ...draft, kind, config: { max_buffer_seconds: 60 }, failure_policy: "fail_open" };
    case "asr":
      return { ...draft, kind, config: { remove_punctuation: false } };
    case "audio_embedding":
      return { ...draft, kind, config: { ...embeddingDefaults } };
    case "speaker_diarization":
      return { ...draft, kind, execution: "engine", config: structuredClone(diarizationDefaults) };
    case "streaming_speaker_diarization":
      return { ...draft, kind, config: { ...streamingDefaults } };
    case "speaker_clustering":
      return { ...draft, kind, execution: "engine", config: structuredClone(clusteringDefaults), failure_policy: "fail_open" };
    case "vector_search":
      return {
        ...draft, kind, config: {
          collection_name: "", vector_name: "", top_k: 10, score_threshold: null, filter: {}, include_embedding: false,
        },
      };
    case "speaker_filter":
      return { ...draft, kind, config: { allowed_speaker_ids: [], min_score: 0.75 } };
    default:
      return null;
  }
}

function matchesEngine(engine: EngineAsset, spec: AudioNodeType): boolean {
  const capabilities = engine.details?.capabilities;
  return engine.enabled && engine.api === spec.required_api && (
    !spec.required_capability || (Array.isArray(capabilities) && capabilities.includes(spec.required_capability))
  );
}

export function hasConfiguredEngine(node: AudioNode, spec: AudioNodeType | undefined, engines: readonly EngineAsset[]): boolean {
  return spec?.required_api == null
    || (supportsDummySpeakerExecution(node) && node.execution === "dummy")
    || engines.some((engine) => engine.id === node.engine_id && matchesEngine(engine, spec));
}

interface ConfigurationProblem {
  field?: string;
  message: string;
}

export function validateWorkflowNodeDraft(
  node: AudioNode,
  spec: AudioNodeType,
  engines: readonly EngineAsset[],
  vectorSpaces: readonly VectorSpace[],
): ConfigurationProblem | undefined {
  if (!hasConfiguredEngine(node, spec, engines)) {
    return { field: "engine_id", message: "请选择可用且兼容的执行引擎。" };
  }
  if (node.kind === "vector_search") {
    const space = vectorSpaces.find((item) => item.template === "voiceprint" && item.collection_name === node.config.collection_name);
    if (!space) return { field: "collection_name", message: "请选择可用的声纹集合。" };
    if (!space.vectors.some((vector) => vector.name === node.config.vector_name)) {
      return { field: "vector_name", message: "请选择该集合中的向量字段。" };
    }
  }
  if (node.kind === "speaker_filter") {
    const ids = node.config.allowed_speaker_ids;
    if (!ids.length || ids.length > 100 || ids.some((id) => !id.trim() || id.length > 128) || new Set(ids).size !== ids.length) {
      return { field: "allowed_speaker_ids", message: "请输入 1 至 100 个不同的 Speaker ID，每个最多 128 个字符。" };
    }
  }
  let result: ReturnType<z.ZodType["safeParse"]>;
  try {
    const schema = z.fromJSONSchema(spec.config_schema);
    result = schema.safeParse(node.config);
  } catch {
    return { message: "无法读取节点配置规则。请重新加载页面后重试。" };
  }
  if (!result.success) {
    const issue = result.error.issues[0];
    return { field: issue?.path.join("."), message: "请检查字段的格式和取值范围。" };
  }

  if (node.kind === "physical_vad") {
    const config = { ...physicalVadDefaults, ...node.config };
    if (config.audio_buffer_seconds < config.max_segment_seconds + config.speech_pre_roll_seconds) {
      return { field: "audio_buffer_seconds", message: "音频缓冲时长须覆盖最大片段与语音前滚时长之和。" };
    }
  }
  if (node.kind === "speaker_diarization") {
    const config = { ...diarizationDefaults, ...node.config };
    if (config.min_batch_seconds > config.max_batch_seconds) {
      return { field: "min_batch_seconds", message: "最短批次时长不能大于最长批次时长。" };
    }
  }
  if (node.kind === "speaker_clustering" && node.config?.postprocessing) {
    const { low_similarity_threshold, high_similarity_threshold } = {
      ...clusteringDefaults.postprocessing, ...node.config.postprocessing,
    };
    if (low_similarity_threshold > high_similarity_threshold) {
      return { field: "postprocessing.low_similarity_threshold", message: "组内约束低阈值不能高于触发合并高阈值。" };
    }
  }
}

interface SettingsProps {
  node: AudioNode;
  onChange: (node: AudioNode) => void;
  initializing?: boolean;
}

export function WorkflowNodeEngine({
  node, onChange, spec, engines, initializing = false,
}: SettingsProps & { spec: AudioNodeType; engines: readonly EngineAsset[] }) {
  if (spec.required_api == null) {
    return <p className="workflow-binding-notice">此节点使用内置处理，无需绑定执行引擎。</p>;
  }
  const implementation = supportsDummySpeakerExecution(node) && <label>
    <span>执行方式</span>
    <select name="execution" value={node.execution ?? "engine"} onChange={(event) => {
      const execution = event.target.value === "dummy" ? "dummy" : "engine";
      onChange({ ...node, execution, engine_id: null });
    }}>
      <option value="engine">外部推理引擎</option>
      <option value="dummy">{DUMMY_SPEAKER_EXECUTION_LABEL}</option>
    </select>
  </label>;
  if (supportsDummySpeakerExecution(node) && node.execution === "dummy") {
    return <>{implementation}<p className="workflow-binding-notice">将所有片段归为同一位说话人（ID 0）。</p></>;
  }
  const compatible = engines.filter((engine) => matchesEngine(engine, spec));
  const engineId = node.engine_id;
  const unavailable = engineId && !compatible.some((engine) => engine.id === engineId);
  return <>
    {implementation}
    {unavailable && <p className="workflow-binding-notice">所选引擎不可用</p>}
    {!initializing && !engineId && <p className="workflow-binding-notice">待绑定执行引擎</p>}
    <label>
      <span>执行引擎</span>
      <select name="engine_id" required={initializing} value={engineId ?? ""}
        onChange={(event) => onChange({ ...node, engine_id: event.target.value || null } as AudioNode)}>
        <option value="">{initializing ? "请选择执行引擎" : "未绑定"}</option>
        {unavailable && <option value={engineId} disabled>{engines.find((engine) => engine.id === engineId)?.name ?? engineId} · 当前不可用</option>}
        {compatible.map((engine) => <option key={engine.id} value={engine.id}>{engine.name} · {engine.status}</option>)}
      </select>
      <small>{compatible.length || !initializing ? "需要" : "暂无兼容引擎，需要"} {spec.required_api}{spec.required_capability ? ` / ${spec.required_capability}` : ""} 能力</small>
    </label>
  </>;
}

interface NumberSettingProps {
  name: string;
  label: string;
  value: number | null;
  onValue: (value: number) => void;
  onClear?: () => void;
  initializing?: boolean;
  min?: number;
  max?: number;
  step?: number;
  help?: string;
}

function NumberSetting({ label, value, onValue, onClear, initializing, help, step, ...input }: NumberSettingProps) {
  const [incomplete, setIncomplete] = useState(false);
  return <label className="workflow-number-setting">
    <span>{label}</span>
    <input {...input} type="number" step={step ?? "any"} required={initializing && !onClear}
      value={incomplete ? "" : value ?? ""}
      onChange={({ currentTarget }) => {
        const next = currentTarget.valueAsNumber;
        if (Number.isFinite(next)) {
          currentTarget.setCustomValidity("");
          setIncomplete(false);
          onValue(next);
        } else if (onClear && !currentTarget.validity.badInput) {
          currentTarget.setCustomValidity("");
          setIncomplete(false);
          onClear();
        } else {
          currentTarget.setCustomValidity("请输入有效数字。");
          setIncomplete(true);
        }
      }}
      onBlur={initializing ? undefined : ({ currentTarget }) => {
        currentTarget.setCustomValidity("");
        setIncomplete(false);
      }} />
    {help && <small>{help}</small>}
  </label>;
}

function ToggleSetting({ label, checked, onToggle, help }: {
  label: string; checked: boolean; onToggle: (checked: boolean) => void; help?: string;
}) {
  return <label className="switch-control">
    <input type="checkbox" checked={checked} onChange={(event) => onToggle(event.target.checked)} />
    <span>{label}</span>
    {help && <small>{help}</small>}
  </label>;
}

type FailurePolicy = "fail_open" | "fail_pipeline";

function FailurePolicySetting({ value, onChange, denoise }: {
  value: FailurePolicy | undefined; onChange: (value: FailurePolicy) => void; denoise?: boolean;
}) {
  return <label>
    <span>失败策略</span>
    <select name="failure_policy" value={value ?? "fail_open"}
      onChange={(event) => onChange(event.target.value as FailurePolicy)}>
      <option value="fail_open">{denoise ? "fail_open（旁路原音）" : "fail_open"}</option>
      <option value="fail_pipeline">{denoise ? "fail_pipeline（终止会话）" : "fail_pipeline"}</option>
    </select>
  </label>;
}

function FilterSetting({ value, onChange, initializing }: {
  value: Record<string, unknown>; onChange: (value: Record<string, unknown>) => void; initializing?: boolean;
}) {
  const [text, setText] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);
  return <label>
    <span>Filter JSON</span>
    <textarea name="filter" rows={3} aria-invalid={invalid || undefined}
      value={text ?? JSON.stringify(value, null, 2)}
      onChange={({ currentTarget }) => {
        const raw = currentTarget.value;
        setText(raw);
        let parsed: unknown;
        try {
          parsed = JSON.parse(raw);
        } catch {
          parsed = null;
        }
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          setInvalid(false);
          currentTarget.setCustomValidity("");
          onChange(parsed as Record<string, unknown>);
        } else {
          setInvalid(true);
          currentTarget.setCustomValidity("Filter JSON 必须是有效的 JSON 对象。");
        }
      }}
      onBlur={initializing ? undefined : ({ currentTarget }) => {
        if (currentTarget.validity.customError) return;
        setText(null);
      }} />
    {invalid && <small>请输入有效的 JSON 对象。</small>}
  </label>;
}

function SpeakerIdsSetting({ value, onChange, initializing }: {
  value: string[]; onChange: (value: string[]) => void; initializing?: boolean;
}) {
  const [text, setText] = useState<string | null>(null);
  return <label>
    <span>允许的 Speaker ID</span>
    <textarea name="allowed_speaker_ids" rows={3} value={text ?? value.join("\n")}
      onChange={(event) => {
        const raw = event.target.value;
        setText(raw);
        onChange(raw.split("\n").map((id) => id.trim()).filter(Boolean));
      }}
      onBlur={initializing ? undefined : () => setText(null)} />
    <small>每行一个，精确且区分大小写。</small>
  </label>;
}

export function WorkflowNodeParameters({
  node, onChange, vectorSpaces, initializing,
}: SettingsProps & { vectorSpaces: readonly VectorSpace[] }) {
  switch (node.kind) {
    case "asr":
      return <ToggleSetting label="移除转写标点" checked={node.config?.remove_punctuation ?? false}
        onToggle={(remove_punctuation) => onChange({ ...node, config: { remove_punctuation } })} />;
    case "automatic_gain_control": {
      const config = { ...agcDefaults, ...node.config };
      const update = (patch: Partial<typeof config>) => onChange({ ...node, config: { ...config, ...patch } });
      return <section className="vad-postprocessing-settings">
        <div className="inspector-state configured"><strong>无前瞻实时 AGC</strong><span>处理后的 PCM 供全部下游使用</span></div>
        <NumberSetting name="attack_seconds" label="压制响应（秒）" min={0} max={10} step={.01} initializing={initializing}
          value={config.attack_seconds} onValue={(attack_seconds) => update({ attack_seconds })}
          help="默认 0，声音突然变大时立即压低增益。" />
        <NumberSetting name="decay_seconds" label="增益恢复（秒）" min={.01} max={60} step={.1} initializing={initializing}
          value={config.decay_seconds} onValue={(decay_seconds) => update({ decay_seconds })} help="默认 2.5 秒。" />
        <NumberSetting name="soft_knee_db" label="软拐点宽度（dB）" min={.01} max={10} step={.5} initializing={initializing}
          value={config.soft_knee_db} onValue={(soft_knee_db) => update({ soft_knee_db })} />
        <NumberSetting name="initial_level_db" label="初始检测电平（dBFS）" min={-80} max={0} step={1} initializing={initializing}
          value={config.initial_level_db} onValue={(initial_level_db) => update({ initial_level_db })}
          help="默认 -12 dBFS，降低流启动时的增益突变。" />
        <NumberSetting name="output_gain_db" label="末级补偿（dB）" min={-24} max={24} step={.5} initializing={initializing}
          value={config.output_gain_db} onValue={(output_gain_db) => update({ output_gain_db })}
          help="固定曲线：-80/-80 | -55/-42 | -40/-28 | -30/-18 | -20/-13 | -10/-9 | 0/-6" />
      </section>;
    }
    case "streaming_denoise": {
      const weight = node.config?.denoised_weight ?? null;
      const setWeight = (denoised_weight: number | null) => onChange({ ...node, config: { denoised_weight } });
      return <>
        <section className="vad-postprocessing-settings">
          <ToggleSetting label="混合原音与降噪音频" checked={weight != null}
            onToggle={(enabled) => setWeight(enabled ? 0.5 : null)}
            help="关闭时物理 VAD 使用纯降噪音频；下游始终使用原音。" />
          {weight != null && <NumberSetting name="denoised_weight" label="降噪音频权重" min={0} max={1} step={.05}
            initializing={initializing} value={weight} onValue={setWeight} help="输出 = (1-w) × 原音 + w × 降噪音频" />}
        </section>
        <FailurePolicySetting value={node.failure_policy} onChange={(failure_policy) => onChange({ ...node, failure_policy })} denoise />
      </>;
    }
    case "physical_vad": {
      const config = { ...physicalVadDefaults, ...node.config };
      const update = (patch: Partial<typeof config>) => onChange({ ...node, config: { ...config, ...patch } });
      const postprocessing = config.postprocessing && {
        ...config.postprocessing,
        parameters: { ...fireRedDefaults.parameters, ...config.postprocessing.parameters },
      };
      return <>
        <NumberSetting name="min_segment_seconds" label="最短片段（秒）" min={0} step={.1} initializing={initializing}
          value={config.min_segment_seconds} onValue={(min_segment_seconds) => update({ min_segment_seconds })} />
        <NumberSetting name="max_segment_seconds" label="最大片段（秒）" min={0} step={.1} initializing={initializing}
          value={config.max_segment_seconds} onValue={(max_segment_seconds) => update({ max_segment_seconds })} />
        <NumberSetting name="audio_buffer_seconds" label="音频缓冲（秒）" min={0} step={.1} initializing={initializing}
          value={config.audio_buffer_seconds} onValue={(audio_buffer_seconds) => update({ audio_buffer_seconds })} />
        <NumberSetting name="speech_pre_roll_seconds" label="语音前滚（秒）" min={0} step={.1} initializing={initializing}
          value={config.speech_pre_roll_seconds} onValue={(speech_pre_roll_seconds) => update({ speech_pre_roll_seconds })} />
        <section className="vad-postprocessing-settings">
          <NumberSetting name="speech_chunk_seconds" label="流式语音块时长（秒）" min={.01} step={.1}
            initializing={initializing} value={config.speech_chunk_seconds}
            onValue={(speech_chunk_seconds) => update({ speech_chunk_seconds })}
            help="语音块出口在讲话过程中持续输出；整段出口仍等待分段结束。" />
          <NumberSetting name="speech_chunk_holdback_seconds" label="语音尾部保留（秒）" min={0} step={.1}
            initializing={initializing} value={config.speech_chunk_holdback_seconds}
            onValue={(speech_chunk_holdback_seconds) => update({ speech_chunk_holdback_seconds })}
            help="为晚到的停顿边界保留尾部音频。应覆盖 VAD 的结束边界回溯时间。" />
          <NumberSetting name="progress_interval_seconds" label="进度发送间隔（秒）" min={0} step={.1}
            initializing={initializing} value={config.progress_interval_seconds}
            onValue={(progress_interval_seconds) => update({ progress_interval_seconds })}
            help="默认 0.2 秒；设置为 0 时关闭进度事件。" />
          <ToggleSetting label="自定义 FireRed 后处理" checked={postprocessing != null}
            onToggle={(enabled) => update({ postprocessing: enabled ? structuredClone(fireRedDefaults) : null })} />
          {postprocessing && <>
            <div className="inspector-state configured"><strong>firered.stream_vad</strong><span>协议版本 v1 · 1 帧 = 10 ms</span></div>
            {fireRedFields.map(([key, label, unit, step]) => <NumberSetting key={key}
              name={`postprocessing.parameters.${key}`} label={label}
              min={key === "speech_threshold" ? 0 : 1} max={key === "speech_threshold" ? 1 : undefined}
              help={unit} step={step} initializing={initializing} value={postprocessing.parameters[key]}
              onValue={(value) => update({ postprocessing: { ...postprocessing, parameters: { ...postprocessing.parameters, [key]: value } } })} />)}
          </>}
        </section>
      </>;
    }
    case "semantic_vad":
      return <>
        <NumberSetting name="max_buffer_seconds" label="最大缓冲时长（秒）" min={0} step={.1} initializing={initializing}
          value={node.config?.max_buffer_seconds ?? 60} onValue={(max_buffer_seconds) => onChange({ ...node, config: { max_buffer_seconds } })} />
        <FailurePolicySetting value={node.failure_policy} onChange={(failure_policy) => onChange({ ...node, failure_policy })} />
      </>;
    case "audio_embedding": {
      const config = { ...embeddingDefaults, ...node.config };
      const update = (patch: Partial<typeof config>) => onChange({ ...node, config: { ...config, ...patch } });
      return <>
        <label><span>嵌入算法</span><input name="algorithm" value={config.algorithm} onChange={(event) => update({ algorithm: event.target.value })} /></label>
        <NumberSetting name="expected_dimension" label="向量维度" min={1} max={65536} step={1} initializing={initializing}
          value={config.expected_dimension} onValue={(expected_dimension) => update({ expected_dimension })} />
        <ToggleSetting label="L2 归一化" checked={config.normalize} onToggle={(normalize) => update({ normalize })} />
      </>;
    }
    case "speaker_diarization": {
      const config = { ...diarizationDefaults, ...node.config };
      const update = (patch: Partial<typeof config>) => onChange({ ...node, config: { ...config, ...patch } });
      return <>
        <NumberSetting name="min_batch_seconds" label="最短批次（秒）" min={0} step={.1} initializing={initializing}
          value={config.min_batch_seconds} onValue={(min_batch_seconds) => update({ min_batch_seconds })} />
        <NumberSetting name="max_batch_seconds" label="最长批次（秒）" min={0} step={.1} initializing={initializing}
          value={config.max_batch_seconds} onValue={(max_batch_seconds) => update({ max_batch_seconds })} />
        <NumberSetting name="min_asr_segment_seconds" label="最短分角色转写（秒）" min={0} step={.1} initializing={initializing}
          value={config.min_asr_segment_seconds} onValue={(min_asr_segment_seconds) => update({ min_asr_segment_seconds })} />
        <section className="diarization-postprocessing-settings">
          <ToggleSetting label="启用 VAD 覆盖后处理" checked={config.postprocessing != null}
            onToggle={(enabled) => update({ postprocessing: enabled ? { ...diarizationDefaults.postprocessing } : null })}
            help="填充有效语音头尾与空洞，合并相邻同说话人片段，并在说话人切换后立即送入 ASR。" />
          {config.postprocessing && <div className="inspector-state configured">
            <strong>audio_harness.diarization.vad_coverage</strong><span>协议版本 v1 · 稳定片段流式提交</span>
          </div>}
        </section>
      </>;
    }
    case "streaming_speaker_diarization": {
      const config = { ...streamingDefaults, ...node.config };
      const update = (patch: Partial<typeof config>) => onChange({ ...node, config: { ...config, ...patch } });
      return <section>
        <h3>流式分离参数</h3>
        <p className="muted">连接完整音频与 VAD／语义轮次两个输入；需要 Nemotron-3、16 kHz 单声道。</p>
        <label><span>输入缓冲（毫秒）</span>
          <select name="input_buffer_latency_ms" value={config.input_buffer_latency_ms}
            onChange={(event) => update({ input_buffer_latency_ms: Number(event.target.value) as 320 | 640 | 1040 })}>
            {[320, 640, 1040].map((value) => <option key={value}>{value}</option>)}
          </select>
        </label>
        <NumberSetting name="min_asr_segment_seconds" label="最短分角色转写（秒）" min={0} step={.1} initializing={initializing}
          value={config.min_asr_segment_seconds} onValue={(min_asr_segment_seconds) => update({ min_asr_segment_seconds })} />
        <NumberSetting name="max_pending_audio_seconds" label="轮次缓冲与历史保留（秒）" min={1} initializing={initializing}
          value={config.max_pending_audio_seconds} onValue={(max_pending_audio_seconds) => update({ max_pending_audio_seconds })} />
        <NumberSetting name="max_segments" label="最大片段数" min={1} max={1000000} step={1} initializing={initializing}
          value={config.max_segments} onValue={(max_segments) => update({ max_segments })} />
      </section>;
    }
    case "speaker_clustering": {
      const config = {
        ...clusteringDefaults, ...node.config,
        parameters: { ...clusteringDefaults.parameters, ...node.config?.parameters },
      };
      const update = (patch: Partial<NonNullable<typeof node.config>>) => onChange({ ...node, config: { ...config, ...patch } });
      const postprocessing = config.postprocessing && { ...clusteringDefaults.postprocessing, ...config.postprocessing };
      return <>
        {node.execution !== "dummy" && <>
          <label><span>嵌入算法</span><input name="embedding_algorithm" value={config.embedding_algorithm}
            onChange={(event) => update({ embedding_algorithm: event.target.value })} /></label>
          <NumberSetting name="expected_dimension" label="向量维度" min={1} max={65536} step={1} initializing={initializing}
            value={config.expected_dimension} onValue={(expected_dimension) => update({ expected_dimension })} />
          <ToggleSetting label="L2 归一化" checked={config.normalize} onToggle={(normalize) => update({ normalize })} />
        </>}
        <NumberSetting name="max_embedding_seconds" label="最大嵌入时长（秒）" min={0} max={600} step={.1} initializing={initializing}
          value={config.max_embedding_seconds} onValue={(max_embedding_seconds) => update({ max_embedding_seconds })} />
        <NumberSetting name="max_vectors" label="最大向量数" min={1} max={1000000} step={1} initializing={initializing}
          value={config.max_vectors} onValue={(max_vectors) => update({ max_vectors })} />
        {node.execution !== "dummy" && <section className="clustering-parameters-settings">
          <label><span>聚类算法</span><select name="clustering_algorithm" value={config.clustering_algorithm}
            onChange={() => update({ clustering_algorithm: "hdbscan" })}><option value="hdbscan">HDBSCAN</option></select></label>
          <div className="inspector-state configured"><strong>HDBSCAN 参数模板</strong><span>固定字段 · 严格校验</span></div>
          {hdbscanFields.map(([key, label, help, min, step]) => <NumberSetting key={key} name={`parameters.${key}`}
            label={label} help={help} min={min} step={step} initializing={initializing} value={config.parameters[key]}
            onValue={(value) => update({ parameters: { ...config.parameters, [key]: value } })} />)}
          <ToggleSetting label="允许所有向量形成单一簇" checked={config.parameters.allow_single_cluster}
            onToggle={(allow_single_cluster) => update({ parameters: { ...config.parameters, allow_single_cluster } })}
            help="开启后更容易把不同说话人融合到同一个簇。" />
          <ToggleSetting label="启用声纹合并后处理" checked={postprocessing != null}
            onToggle={(enabled) => update({ postprocessing: enabled ? { ...clusteringDefaults.postprocessing } : null })}
            help="聚合每个全局说话人的前 20 秒音频，通过双阈值约束合并碎片化身份。" />
          {postprocessing && <>
            <div className="inspector-state configured"><strong>完整链接声纹合并</strong><span>每次成功全量快照执行 · 会话内缓存相似度矩阵</span></div>
            <NumberSetting name="postprocessing.high_similarity_threshold" label="触发合并高阈值"
              min={0} max={1} step={.01} initializing={initializing} value={postprocessing.high_similarity_threshold}
              onValue={(high_similarity_threshold) => update({ postprocessing: { ...postprocessing, high_similarity_threshold } })}
              help="默认 0.70；达到该相似度的关系才会尝试合并。" />
            <NumberSetting name="postprocessing.low_similarity_threshold" label="组内约束低阈值"
              min={0} max={1} step={.01} initializing={initializing} value={postprocessing.low_similarity_threshold}
              onValue={(low_similarity_threshold) => update({ postprocessing: { ...postprocessing, low_similarity_threshold } })}
              help="默认 0.50；合并组内任意两人都不得低于该值。" />
          </>}
        </section>}
        <FailurePolicySetting value={node.failure_policy} onChange={(failure_policy) => onChange({ ...node, failure_policy })} />
      </>;
    }
    case "vector_search": {
      const config = node.config;
      const update = (patch: Partial<typeof config>) => onChange({ ...node, config: { ...config, ...patch } });
      const spaces = vectorSpaces.filter((space) => space.template === "voiceprint");
      const selectedSpace = vectorSpaces.find((space) => space.collection_name === config.collection_name);
      return <>
        <label><span>Voiceprint Collection</span>
          <select name="collection_name" value={config.collection_name} onChange={(event) => {
            const space = spaces.find((item) => item.collection_name === event.target.value);
            if (space || initializing) update({ collection_name: space?.collection_name ?? "", vector_name: space?.vectors[0]?.name ?? "" });
          }}>
            <option value="">请选择声纹集合</option>
            {config.collection_name && !spaces.some((space) => space.collection_name === config.collection_name)
              && <option disabled>{config.collection_name}</option>}
            {spaces.map((space) => <option key={space.collection_name}>{space.collection_name}</option>)}
          </select>
          {initializing && !spaces.length && <small>暂无可用的声纹集合。</small>}
        </label>
        <label><span>Named Vector</span>
          <select name="vector_name" disabled={initializing && !selectedSpace?.vectors.length} value={config.vector_name}
            onChange={(event) => update({ vector_name: event.target.value })}>
            <option value="">请选择向量字段</option>
            {config.vector_name && !selectedSpace?.vectors.some((vector) => vector.name === config.vector_name)
              && <option disabled>{config.vector_name}</option>}
            {selectedSpace?.vectors.map((vector) => <option key={vector.name}>{vector.name}</option>)}
          </select>
        </label>
        <NumberSetting name="top_k" label="Top K" min={1} max={100} step={1} initializing={initializing}
          value={config.top_k ?? 10} onValue={(top_k) => update({ top_k })} />
        <NumberSetting name="score_threshold" label="检索分数阈值" initializing={initializing}
          value={config.score_threshold ?? null} onValue={(score_threshold) => update({ score_threshold })}
          onClear={() => update({ score_threshold: null })} help="留空时使用检索服务的默认行为。" />
        <FilterSetting initializing={initializing} value={config.filter ?? {}} onChange={(filter) => update({ filter })} />
        <ToggleSetting label="在 AHA 事件中返回查询向量" checked={config.include_embedding ?? false}
          onToggle={(include_embedding) => update({ include_embedding })} />
      </>;
    }
    case "speaker_filter": {
      const config = node.config;
      const update = (patch: Partial<typeof config>) => onChange({ ...node, config: { ...config, ...patch } });
      return <>
        <SpeakerIdsSetting initializing={initializing} value={config.allowed_speaker_ids}
          onChange={(allowed_speaker_ids) => update({ allowed_speaker_ids })} />
        <NumberSetting name="min_score" label="最低匹配分数" step={.01} initializing={initializing}
          value={config.min_score ?? .75} onValue={(min_score) => update({ min_score })}
          help="低于该分数、未命中或检索失败时均静默拒绝。" />
      </>;
    }
  }
}
