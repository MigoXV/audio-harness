import { Button, Loading, TextField } from "@eacsu/mina-ui";
import { useQuery } from "@tanstack/react-query";
import type { AudioHarnessApi, EngineAsset } from "../api/types";
import { errorMessage } from "../api/client";
import { canListPrompts, useSoftPrompts, validPromptId } from "../features/engines/softPrompts";
import { ChoiceField } from "./ChoiceField";

interface Props {
  api: AudioHarnessApi;
  value: string;
  onChange: (next: string) => void;
  disabled?: boolean;
}

export function SoftPromptField({ api, engine, value, onChange, disabled, session }: Props & {
  engine?: EngineAsset; session?: boolean;
}) {
  const directory = useSoftPrompts(api, engine);
  const label = session ? "软提示词名称" : "默认软提示词";
  if (!canListPrompts(engine) && (session || engine?.api === "ux_speech")) {
    return <TextField name="soft_prompt" label={label} placeholder="例如 h60-p064" value={value}
      disabled={disabled || engine?.enabled === false} description="未关联目录，请填写上游已加载的 ID。"
      error={value && !validPromptId(value) ? "请输入有效的软提示词 ID。" : undefined}
      onChange={event => onChange(event.target.value)} />;
  }
  const selected = directory.data?.find(item => item.id === value);
  return <ChoiceField
    name="soft_prompt" label={label} value={value} onValueChange={onChange}
    disabled={disabled || !engine?.enabled || directory.isLoading}
    placeholder="选择软提示词" emptyLabel={session ? undefined : "无默认值"}
    description={!engine ? "请先绑定 ASR 引擎。" : !engine.enabled ? "引擎已停用。" :
      directory.isError ? <>{errorMessage(directory.error)} <Button type="button" variant="ghost" onClick={() => void directory.refetch()}>重试</Button></> :
      directory.isLoading ? "正在读取软提示词…" :
      !directory.data?.length ? "请在引擎详情中上传软提示词。" :
      value && !selected ? "此提示词已不可用，请重新选择。" : selected?.description && <span className="prompt-summary">{selected.description}</span>}
    options={(directory.data ?? []).map(item => ({ value: item.id, label: item.id }))}
  />;
}

export interface TestBinding { workflowId: string; revision: number }

export function SessionPromptField({ binding, ...props }: Props & { binding?: TestBinding }) {
  const { api } = props;
  // 智能体可能固定在较早的工作流及引擎修订，不能用草稿或最新活动版本替代。
  const bound = useQuery({
    queryKey: ["test-asr-binding", binding?.workflowId, binding?.revision],
    enabled: Boolean(binding), retry: false,
    queryFn: async ({ signal }) => {
      if (!binding) return null;
      const history = await api.listAudioWorkflowRevisions(binding.workflowId, signal);
      const revision = history.find(item => item.revision === binding.revision);
      const source = revision?.document.outputs.find(output => output.name === "primary_transcript")?.source;
      const node = revision?.document.nodes.find(item => item.id === source?.node_id);
      if (!revision || node?.kind !== "asr" || !node.engine_id) return null;
      const engine = await api.getEngine(node.engine_id, signal);
      return engine.revision === revision.engine_revisions[node.id] ? engine : null;
    },
  });
  if (bound.isLoading) return <Loading label="正在读取已发布的转写配置…" />;
  if (bound.isError) return <span role="alert">{errorMessage(bound.error)} <Button onClick={() => void bound.refetch()}>重试</Button></span>;
  return <SoftPromptField {...props} session engine={bound.data ?? undefined} />;
}
