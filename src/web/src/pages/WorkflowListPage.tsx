import { useCallback, useEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Link, useNavigate } from "react-router-dom";

import { errorMessage } from "../api/client";
import type { AudioHarnessApi, AudioWorkflow } from "../api/types";
import { applyAudioGraphTemplate, audioGraphTemplates } from "../components/audioGraphTemplates";
import { RowDeleteMenu } from "../components/RowDeleteMenu";
import { normalizeSlug } from "../features/forms/slug";
import { workflowHref } from "../features/workflows/workflowLocation";
import "../components/workflowWorkspace.css";
import "./workflowList.css";

interface Props { api: AudioHarnessApi; refreshVersion: number; }

export function WorkflowListPage({ api, refreshVersion }: Props) {
  const navigate = useNavigate();
  const [items, setItems] = useState<AudioWorkflow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteNotice, setDeleteNotice] = useState<string | null>(null);
  const deletedIds = useRef(new Set<string>());
  const heading = useRef<HTMLHeadingElement>(null);
  const [creating, setCreating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [slugOverride, setSlugOverride] = useState<string | null>(null);
  const [template, setTemplate] = useState<(typeof audioGraphTemplates)[number]>(audioGraphTemplates[0]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const workflows = await api.listAudioWorkflows();
      setItems(workflows.filter(item => !deletedIds.current.has(item.id)));
    }
    catch (reason) { setError(errorMessage(reason, "语音工作流读取失败。")); }
    finally { setLoading(false); }
  }, [api]);
  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load, refreshVersion]);

  const remove = async (item: AudioWorkflow) => {
    setDeleteError(null);
    setDeleteNotice(null);
    await api.deleteAudioWorkflow(item.id);
    deletedIds.current.add(item.id);
    setItems(current => current.filter(workflow => workflow.id !== item.id));
    setDeleteNotice(`已删除「${item.name}」。`);
  };

  const slug = slugOverride ?? ("defaultSlug" in template ? template.defaultSlug : normalizeSlug(name));
  const canCreate = Boolean(name.trim() && slug);
  const changeCreateOpen = (open: boolean) => {
    if (submitting) return;
    if (open) {
      setName("");
      setSlugOverride(null);
      setTemplate(audioGraphTemplates[0]);
      setCreateError(null);
    }
    setCreating(open);
  };
  const create = async () => {
    if (!canCreate || submitting) return;
    setSubmitting(true);
    setCreateError(null);
    try {
      const workflow = await api.createAudioWorkflow({
        name: name.trim(), slug, description: null,
        document: template.id === "physical_asr" ? null : applyAudioGraphTemplate(
          { schema_version: 1, nodes: [], edges: [], outputs: [], layout: {} }, template.id,
        ),
      });
      setCreating(false);
      navigate(workflowHref(workflow.id, "build"));
    } catch (reason) {
      setCreateError(errorMessage(reason, "语音工作流创建失败。"));
    } finally {
      setSubmitting(false);
    }
  };

  return <main className="workspace-page object-list-page workflow-list-page">
    <Dialog.Root open={creating} onOpenChange={changeCreateOpen}>
      <header className="page-heading">
        <div><h1 ref={heading} tabIndex={-1}>语音推理工作流</h1><p>{items.length} 个工作流</p></div>
        <Dialog.Trigger className="primary-button">新建语音工作流</Dialog.Trigger>
      </header>
      <Dialog.Portal>
        <Dialog.Overlay className="drawer-backdrop" />
        <Dialog.Content className="workflow-create-dialog">
          <header>
            <Dialog.Title>新建工作流</Dialog.Title>
            <Dialog.Description>{template.id === "physical_asr" ? "默认流程 · 物理 VAD → ASR" : template.description}</Dialog.Description>
          </header>
          <form onSubmit={(event) => { event.preventDefault(); void create(); }}>
            <label className="workflow-create-field">
              <span>名称</span>
              <input value={name} readOnly={submitting} onChange={(event) => setName(event.target.value)} />
            </label>
            <div className="workflow-create-field">
              <label htmlFor="workflow-create-slug">Slug <small>接入标识</small></label>
              <input id="workflow-create-slug" aria-describedby="workflow-create-slug-hint" value={slug} readOnly={submitting} onChange={(event) => setSlugOverride(normalizeSlug(event.target.value))} />
              <small id="workflow-create-slug-hint">{slug || (name.trim() && slugOverride === null ? "名称无法生成英文 Slug，请手动填写" : "小写字母、数字和连字符")}</small>
            </div>
            <label className="workflow-create-field">
              <span>模板</span>
              <select value={template.id} disabled={submitting} onChange={(event) => {
                const selected = audioGraphTemplates.find(({ id }) => id === event.target.value);
                if (selected) setTemplate(selected);
              }}>
                {audioGraphTemplates.map(({ id, name }) => <option key={id} value={id}>{name}{id === "physical_asr" && "（默认）"}</option>)}
              </select>
            </label>
            {createError && <div className="alert alert-error" role="alert">{createError}</div>}
            <footer>
              <Dialog.Close className="text-button" disabled={submitting}>取消</Dialog.Close>
              <button type="submit" className="primary-button" disabled={!canCreate || submitting}>创建并编辑</button>
            </footer>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
    {error && <div className="alert alert-error">{error}</div>}
    {deleteError && <div className="alert alert-error" role="alert"><span>{deleteError}</span><button className="text-button" onClick={() => setDeleteError(null)}>关闭</button></div>}
    {deleteNotice && <p className="object-operation-message" role="status">{deleteNotice}</p>}
    <section className="panel object-list-panel"><div className="panel-heading"><h2 className="sr-only">工作流列表</h2><button className="secondary-button" onClick={() => void load()}>刷新</button></div>
      {loading && items.length === 0 ? <div className="empty-state">正在加载…</div> : <div className="workflow-table" aria-busy={loading}>
        <div className="workflow-row table-header"><span>工作流</span><span>Slug</span><span>草稿</span><span>活动版本</span><span>接入</span><span /></div>
        <div className="object-records" tabIndex={0} role="region" aria-label="工作流记录">{items.map(item => <div className="workflow-row" key={item.id}>
          <Link className="object-record-link" to={workflowHref(item.id)}>
            <span><strong>{item.name}</strong><small>{item.description ?? "类型化语音 DAG"}</small></span>
            <span><code>{item.slug}</code></span>
            <span>r{item.draft_revision}</span>
            <span><span className={`status-chip ${item.active_revision ? "status-published_healthy" : "status-unpublished"}`}>{item.active_revision ? `v${item.active_revision}` : "未发布"}</span></span>
            <span className="exposure-badges">{item.active_revision ? <code>{item.slug}</code> : <small className="muted">待发布</small>}</span>
          </Link>
          <RowDeleteMenu name={item.name} listHeading={heading} onDelete={() => remove(item)} onError={setDeleteError} />
        </div>)}
        </div>
      </div>}
    </section>
  </main>;
}
