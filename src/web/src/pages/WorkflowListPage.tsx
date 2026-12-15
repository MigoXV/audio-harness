import { Button, Dialog, Loading, TextField, Toast } from "@eacsu/mina-ui";
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import { ChoiceField } from "../components/ChoiceField";

import { errorMessage } from "../api/client";
import type { AudioHarnessApi, AudioWorkflowListItem } from "../api/types";
import { applyAudioGraphTemplate, audioGraphTemplates } from "../components/audioGraphTemplates";
import { ResourceGallery } from "../components/ResourceGallery";
import { WorkflowThumbnail } from "../components/WorkflowThumbnail";
import { normalizeSlug } from "../features/forms/slug";
import { workflowHref } from "../features/workflows/workflowLocation";
import "../components/workflowWorkspace.css";

interface Props { api: AudioHarnessApi; refreshVersion: number; }

export function WorkflowListPage({ api, refreshVersion }: Props) {
  const navigate = useNavigate();
  const [items, setItems] = useState<AudioWorkflowListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteNotice, setDeleteNotice] = useState<string | null>(null);
  const deletedIds = useRef(new Set<string>());
  const heading = useRef<HTMLHeadingElement>(null);
  const [createTrigger, setCreateTrigger] = useState<HTMLButtonElement | null>(null);
  const [creating, setCreating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [slugOverride, setSlugOverride] = useState<string | null>(null);
  const [template, setTemplate] = useState<(typeof audioGraphTemplates)[number]>(audioGraphTemplates[0]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const workflows = await api.listAudioWorkflows(undefined, { includeSummary: true });
      setItems(workflows.filter(item => !deletedIds.current.has(item.id)));
      setError(null);
    }
    catch (reason) { setError(errorMessage(reason, "语音工作流读取失败。")); }
    finally { setLoading(false); }
  }, [api]);
  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load, refreshVersion]);

  const remove = async (item: AudioWorkflowListItem) => {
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

  return (
    <main className="workspace-page object-list-page workflow-list-page">
      <header className="page-heading">
        <h1 ref={heading} tabIndex={-1}>
          语音推理工作流
        </h1>
        <Button ref={setCreateTrigger} variant="primary" onClick={() => changeCreateOpen(true)}>
          新建语音工作流
        </Button>
      </header>
      <Dialog
        open={creating}
        returnFocusTo={createTrigger}
        onOpenChange={changeCreateOpen}
        busy={submitting}
        title="新建工作流"
        description={template.id === "physical_asr" ? "默认流程 · 物理 VAD → ASR" : template.description}
      >
        <form
          className="form-grid"
          onSubmit={(event) => {
            event.preventDefault();
            void create();
          }}
        >
          <TextField label="名称" autoFocus value={name} readOnly={submitting} onChange={(event) => setName(event.target.value)} />
          <TextField
            label="Slug"
            value={slug}
            readOnly={submitting}
            onChange={(event) => setSlugOverride(normalizeSlug(event.target.value))}
            description={
              slug || (name.trim() && slugOverride === null ? "名称无法生成英文 Slug，请手动填写" : "接入标识 · 小写字母、数字和连字符")
            }
          />
          <ChoiceField
            label="模板"
            disabled={submitting}
            value={template.id}
            options={audioGraphTemplates.map(({ id, name }) => ({
              value: id,
              label: name + (id === "physical_asr" ? "（默认）" : ""),
            }))}
            onValueChange={(next) => {
              const selected = audioGraphTemplates.find(({ id }) => id === next);
              if (selected) setTemplate(selected);
            }}
          />
          {createError && (
            <div className="alert alert-error" role="alert">
              {createError}
            </div>
          )}
          <footer className="panel-actions">
            <Button variant="ghost" disabled={submitting} onClick={() => changeCreateOpen(false)}>
              取消
            </Button>
            <Button variant="primary" type="submit" disabled={!canCreate || submitting}>
              创建并编辑
            </Button>
          </footer>
        </form>
      </Dialog>
      {error && (
        <div className="alert alert-error" role="alert">
          <span>{error}</span>
          <Button variant="ghost" disabled={loading} onClick={() => void load()}>
            重试
          </Button>
        </div>
      )}
      {deleteError && (
        <div className="alert alert-error" role="alert">
          <span>{deleteError}</span>
          <Button variant="ghost" onClick={() => setDeleteError(null)}>
            关闭
          </Button>
        </div>
      )}
      {deleteNotice && (
        <Toast
          open
          tone="success"
          title={deleteNotice}
          onOpenChange={(open) => {
            if (!open) setDeleteNotice(null);
          }}
        />
      )}
      {items.length ? (
        <ResourceGallery
          label="语音工作流"
          items={items}
          loading={loading}
          heading={heading}
          href={item => workflowHref(item.id)}
          preview={item => <WorkflowThumbnail summary={item.summary} />}
          versions={item => item.active_revision === null
            ? `草稿 r${item.draft_revision}`
            : `活动版本 v${item.active_revision} · 草稿 r${item.draft_revision}`}
          onDelete={remove}
          onError={setDeleteError}
        />
      ) : loading ? (
        <Loading label="正在加载…" />
      ) : !error && (
        <div className="empty-state">暂无语音工作流</div>
      )}
    </main>
  );
}
