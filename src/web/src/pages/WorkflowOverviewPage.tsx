import { Button, Loading } from "@eacsu/mina-ui";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { errorMessage } from "../api/client";
import type { AudioHarnessApi, AudioWorkflowDraft } from "../api/types";
import { AudioGraphPreview } from "../components/AudioGraphPreview";
import "./workflowOverview.css";

export function WorkflowOverview({ api, draft, refreshVersion }: { api: AudioHarnessApi; draft: AudioWorkflowDraft; refreshVersion: number }) {
  const activeRevision = draft.active_revision;
  const activeQuery = useQuery({
    queryKey: ["workflow-overview-active", draft.id, activeRevision, refreshVersion],
    queryFn: ({ signal }) => api.getActiveAudioWorkflow(draft.id, signal),
    enabled: activeRevision !== null,
    retry: false,
    staleTime: Infinity,
  });
  const version = activeRevision === null ? draft : activeQuery.data;
  const graph = version?.document;
  const typesQuery = useQuery({
    queryKey: ["workflow-overview-node-types", refreshVersion],
    queryFn: ({ signal }) => api.listAudioNodeTypes(signal),
    enabled: Boolean(graph?.nodes.length),
    retry: false,
    staleTime: Infinity,
  });
  const [copyFeedback, setCopyFeedback] = useState<{ slug: string; label: string }>();
  const versionLabel = activeRevision === null ? `草稿 r${draft.revision}` : `活动版本 v${activeQuery.data?.revision ?? activeRevision}`;
  const previewError = activeQuery.error ?? typesQuery.error;
  const retryPreview = () => {
    if (activeQuery.isError) void activeQuery.refetch();
    if (typesQuery.isError) void typesQuery.refetch();
  };
  const copySlug = async (slug: string) => {
    let label = "已复制";
    try { await navigator.clipboard.writeText(slug); }
    catch { label = "复制失败"; }
    setCopyFeedback({ slug, label });
  };

  return (
    <div className="workflow-overview-body">
      <div className="workflow-overview-content">
        {draft.description && <p>{draft.description}</p>}
        <dl className="workflow-overview-facts">
          <div>
            <dt>Slug</dt>
            <dd>
              <code>{draft.slug}</code>
              <Button variant="ghost" type="button" aria-label="复制 Slug" onClick={() => void copySlug(draft.slug)}>
                复制
              </Button>
              <span aria-live="polite">{copyFeedback?.slug === draft.slug ? copyFeedback.label : ""}</span>
            </dd>
          </div>
          <div>
            <dt>发布状态</dt>
            <dd>
              <span className={`status-chip ${activeRevision === null ? "status-unpublished" : "status-published_healthy"}`}>
                {activeRevision === null ? "未发布" : "已发布"}
              </span>
            </dd>
          </div>
          <div>
            <dt>草稿修订</dt>
            <dd>r{draft.revision}</dd>
          </div>
          <div>
            <dt>活动版本</dt>
            <dd>{activeRevision === null ? "—" : `v${activeQuery.data?.revision ?? activeRevision}`}</dd>
          </div>
        </dl>
        <section className="workflow-overview-preview" aria-labelledby="workflow-overview-preview-title">
          <header>
            <h2 id="workflow-overview-preview-title">流程预览</h2>
            <span>{versionLabel}</span>
          </header>
          {previewError ? (
            <div className="alert alert-error" role="alert">
              {errorMessage(previewError, "流程预览读取失败。")}
              <Button variant="ghost" type="button" onClick={retryPreview}>
                重试
              </Button>
            </div>
          ) : !graph || (graph.nodes.length > 0 && !typesQuery.data) ? (
            <Loading label="正在加载流程预览…" />
          ) : graph.nodes.length === 0 ? (
            <div className="empty-state">此版本暂无处理节点。</div>
          ) : (
            typesQuery.data && (
              <AudioGraphPreview key={`${versionLabel}:${refreshVersion}`} document={graph} nodeTypes={typesQuery.data} />
            )
          )}
        </section>
      </div>
    </div>
  );
}
