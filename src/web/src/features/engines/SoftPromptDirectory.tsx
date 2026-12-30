import {
  Button, CardGrid, ContextMenu, Dialog, Dropdown, Field, IconButton,
  Loading, ResourceCard, SearchInput, TextField, Toast, type MenuAction,
} from "@eacsu/mina-ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { errorMessage } from "../../api/client";
import type { AudioHarnessApi, EngineAsset, SoftPrompt } from "../../api/types";
import "../../components/resourceGallery.css";
import { canListPrompts, useSoftPrompts, validPromptId } from "./softPrompts";

type Action = { mode: "create"; prompt?: undefined } | { mode: "view" | "replace" | "delete"; prompt: SoftPrompt };
interface Props { api: AudioHarnessApi; engine: EngineAsset; blocked: boolean }

export function SoftPromptDirectory({ api, engine, blocked }: Props) {
  const directory = useSoftPrompts(api, engine);
  const [filter, setFilter] = useState("");
  const [action, setAction] = useState<Action>();
  const [message, setMessage] = useState("");
  const [readonly, setReadonly] = useState(false);
  if (!engine.enabled) return <p>引擎已停用，启用后可读取软提示词。</p>;
  if (!canListPrompts(engine)) return <p>请在「编辑配置」中填写同一 ASR 实例的软提示词管理地址。</p>;
  const results = directory.data?.filter(item =>
    [item.id, item.description].some(value => value?.toLowerCase().includes(filter.trim().toLowerCase()))
  );
  const disabled = blocked || readonly || directory.isError || directory.isFetching;
  return (
    <section className="resource-gallery" aria-label="软提示词目录">
      <div className="ec-directory-toolbar">
        <SearchInput aria-label="搜索软提示词" placeholder="搜索 ID 或描述" value={filter} onChange={event => setFilter(event.target.value)} />
        <span className="ec-directory-count">{directory.data && `${directory.data.length} 个软提示词`}</span>
        <Button disabled={directory.isFetching} onClick={() => { setReadonly(false); void directory.refetch(); }}>刷新目录</Button>
        <Button variant="primary" disabled={disabled} onClick={() => setAction({ mode: "create" })}>上传软提示词</Button>
      </div>
      {readonly && <p role="status">上游未启用写入，当前仅可查看。启用后请刷新目录。</p>}
      {directory.isError && <p role="alert" className="alert alert-error">{errorMessage(directory.error)}</p>}
      {directory.isLoading && <Loading label="正在读取软提示词…" />}
      {results?.length === 0 && <p>{directory.data?.length ? "没有匹配的软提示词。" : "此实例尚未加载软提示词。"}</p>}
      <CardGrid maxColumns={4} minCardWidth={296}>
        {results?.map(prompt => {
          const label = prompt.id + "的操作";
          const items: MenuAction[] = [
            { id: "view", label: "查看详情", onSelect: () => setAction({ mode: "view", prompt }) },
            { id: "replace", label: "替换", disabled, onSelect: () => setAction({ mode: "replace", prompt }) },
            { id: "delete", label: "删除", disabled, tone: "danger", onSelect: () => setAction({ mode: "delete", prompt }) },
          ];
          return <ContextMenu key={prompt.id} label={label} surface="solid" items={items} trigger={
            <ResourceCard role="group" aria-label={prompt.id} tabIndex={-1}
              title={prompt.id} description={prompt.description} onClick={() => setAction({ mode: "view", prompt })}
              footer={<><span className="resource-status" data-published="true">已加载</span>{prompt.config.num_virtual_tokens} 个虚拟令牌</>}
              actions={<Dropdown label={label} surface="solid" items={items}
                trigger={<IconButton label={prompt.id + "的更多操作"}>⋯</IconButton>} />}
            />
          } />;
        })}
      </CardGrid>
      {action && <PromptDialog api={api} engine={engine} blocked={blocked} action={action} onClose={() => setAction(undefined)}
        onReadonly={() => setReadonly(true)} onSuccess={text => { setMessage(text); setAction(undefined); setFilter(""); }} />}
      {message && <Toast open title={message} onOpenChange={open => { if (!open) setMessage(""); }} />}
    </section>
  );
}

function PromptDialog({ api, engine, blocked, action, onClose, onSuccess, onReadonly }: Props & {
  action: Action; onClose: () => void; onSuccess: (text: string) => void; onReadonly: () => void;
}) {
  const { mode, prompt } = action;
  const queryClient = useQueryClient();
  const fileInput = useRef<HTMLInputElement>(null);
  const [id, setId] = useState(prompt?.id ?? "");
  const [file, setFile] = useState<File>();
  const [description, setDescription] = useState(prompt?.description ?? "");
  const [details, setDetails] = useState(prompt?.details ?? "");
  const usage = useQuery({
    queryKey: ["prompt-usage", engine.id, engine.revision, id],
    queryFn: ({ signal }) => api.getSoftPromptUsage(engine.id, id, signal),
    enabled: mode === "view" || mode === "delete",
    retry: false, refetchOnMount: "always",
  });
  const save = useMutation({
    mutationFn: async () => {
      if (mode === "delete") return api.deleteSoftPrompt(engine.id, id);
      if (!file) throw new Error("请选择权重文件。");
      const data = new FormData();
      if (!prompt) data.set("id", id);
      data.set("file", file);
      if (description !== (prompt?.description ?? "")) data.set("description", description);
      if (details !== (prompt?.details ?? "")) data.set("details", details);
      await api.uploadSoftPrompt(engine.id, data, prompt?.id);
    },
    onSuccess: async () => {
      // UxSpeech 与 AHA 可能共享同一目录。
      await queryClient.invalidateQueries({ queryKey: ["soft-prompts"] });
      onSuccess(`已${mode === "delete" ? "删除" : mode === "replace" ? "替换" : "上传"}软提示词「${id}」`);
    },
    onError: error => { if ("status" in error && error.status === 405) onReadonly(); },
  });
  const busy = save.isPending;
  const invalid = !validPromptId(id);
  const invalidFile = file && (!file.name.toLowerCase().endsWith(".safetensors") || !file.size);
  const titles = { create: "上传软提示词", view: id, replace: "替换软提示词", delete: "删除软提示词？" };
  return (
    <Dialog open title={titles[mode]} busy={busy} onOpenChange={open => { if (!open && !busy) onClose(); }}>
      <div className="ec-prompt-form">
        {mode === "view" && prompt && <>
          <strong>{prompt.description || "暂无描述"}</strong>
          <span>{prompt.model} · {prompt.config.num_virtual_tokens} 个虚拟令牌</span>
          <div className="ec-prompt-details">{prompt.details || "暂无详情"}</div>
        </>}
        {mode === "delete" && <p>将从「{engine.name}」卸载「{id}」。同一实例上的所有调用方都会受影响，继续使用此 ID 的转写可能失败。以下引用不含客户端临时指定的提示词。</p>}
        {(mode === "view" || mode === "delete") ? <>
          <strong>默认引用</strong>
          {usage.isFetching ? <Loading label="正在检查引用…" /> : usage.isError ?
            <div role="alert">{errorMessage(usage.error)} <Button onClick={() => void usage.refetch()}>重试</Button></div> :
            usage.data?.references.length ? <ul>{usage.data.references.map((reference, i) => <li key={i}>{reference}</li>)}</ul> : <span>暂无已知引用</span>}
        </> : <>
          <TextField label="软提示词 ID" value={id} disabled={busy || !!prompt} placeholder="例如 h60-p064"
            error={id && invalid ? "ID 最长 256 字节，不可包含空白、斜杠或尖括号。" : undefined} onChange={event => setId(event.target.value)} />
          {prompt && <span>替换将保留 ID，所有引用此 ID 的调用方都会使用新权重。</span>}
          <div className="ec-catalog-file-picker">
            <input hidden type="file" accept=".safetensors" aria-label="权重文件" ref={fileInput}
              onChange={event => setFile(event.target.files?.[0])} />
            <Button disabled={busy} onClick={() => fileInput.current?.click()}>选择权重文件</Button>
            <span>{file?.name ?? "单张量 .safetensors"}</span>
          </div>
          {invalidFile && <span role="alert">请选择非空的 .safetensors 文件。</span>}
          <TextField label="描述" disabled={busy} value={description} onChange={event => setDescription(event.target.value)} />
          <Field label="详情" renderControl={control => <textarea {...control} disabled={busy} rows={4} value={details} onChange={event => setDetails(event.target.value)} />} />
        </>}
        {save.isError && <div role="alert" className="alert alert-error">{errorMessage(save.error)}</div>}
        <div className="panel-actions">
          <Button disabled={busy} onClick={onClose}>{mode === "view" ? "关闭" : "取消"}</Button>
          {mode !== "view" && <Button variant={mode === "delete" ? "ghost" : "primary"} data-tone={mode === "delete" ? "danger" : undefined}
            disabled={blocked || busy || (mode === "delete" ? usage.isFetching || usage.isError || !usage.data : invalid || !file || invalidFile)}
            onClick={() => save.mutate()}>{mode === "delete" ? "确认删除" : mode === "replace" ? "确认替换" : "确认上传"}</Button>}
        </div>
      </div>
    </Dialog>
  );
}
