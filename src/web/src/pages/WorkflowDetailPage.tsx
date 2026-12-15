import { Button, Loading, ScrollArea, Toolbar } from "@eacsu/mina-ui";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, Navigate, useLocation, useNavigate, useParams } from "react-router-dom";

import { ApiError, errorMessage } from "../api/client";
import type {
  AudioHarnessApi,
  AudioNodeType,
  AudioWorkflowDocument,
  AudioWorkflowDraft,
  AudioWorkflowRevision,
  AudioWorkflowValidation,
  EngineAsset,
  VectorSpace,
} from "../api/types";
import { AudioGraphEditor } from "../components/AudioGraphEditor";
import { BuildDiscardDialog } from "../components/BuildDiscardDialog";
import { BuildObjectHeader } from "../components/BuildObjectHeader";
import { DeploymentPanel } from "../components/DeploymentPanel";
import { RealtimeTestPanel } from "../components/RealtimeTestPanel";
import { UnsavedChangesGuard } from "../components/UnsavedChangesGuard";
import { WorkbenchSidebar } from "../components/WorkbenchSidebar";
import { WorkflowNavigation } from "../components/WorkflowNavigation";
import { useWorkbenchLayout } from "../components/useDesktopWorkbench";
import { readWorkflowTab, workflowHref, type WorkflowTab } from "../features/workflows/workflowLocation";
import { WorkflowOverview } from "./WorkflowOverviewPage";
import "../components/workflowWorkspace.css";

interface Props { api: AudioHarnessApi; refreshVersion: number; }
interface WorkflowWorkbench {
  nodeTypes: AudioNodeType[];
  engines: EngineAsset[];
  revisions: AudioWorkflowRevision[];
  validation: AudioWorkflowValidation;
  validationError?: string;
}
type SaveState = "idle" | "dirty" | "saving" | "saved" | "error" | "conflict";
const draftPhases: readonly WorkflowTab[] = ["build", "access", "test"];
const publishDraftId = "publish-draft";
const publishDraftHash = `#${publishDraftId}`;
const unvalidated: AudioWorkflowValidation = { valid: false, diagnostics: [], topological_order: [] };

export function WorkflowDetailPage(props: Props) {
  const { workflowId = "", legacyTab } = useParams();
  const { search, hash } = useLocation();
  const params = new URLSearchParams(search);
  if (legacyTab) {
    const tab = readWorkflowTab(legacyTab);
    if (tab === "overview") params.delete("tab");
    else params.set("tab", tab);
    return <Navigate replace to={{ pathname: workflowHref(workflowId), search: params.toString(), hash }} />;
  }
  return <WorkflowDetail key={workflowId} {...props} workflowId={workflowId} tab={readWorkflowTab(params.get("tab"))} />;
}

function WorkflowDetail({ api, refreshVersion, workflowId, tab }: Props & { workflowId: string; tab: WorkflowTab }) {
  const { desktop, sidebarOpen, setSidebarOpen } = useWorkbenchLayout();
  const desktopBuild = desktop && tab === "build";
  const sectionPage = tab !== "build";
  const phaseClass = tab === "access" ? " workflow-access-page" : tab === "test" ? " workflow-test-page" : "";
  const desktopPhasePalette = desktop && Boolean(phaseClass);
  const flatAccess = desktop && tab === "access";
  const flatTest = desktop && tab === "test";
  const overviewHref = workflowHref(workflowId);
  const navigate = useNavigate();
  const { hash, key: locationKey } = useLocation();
  const [workflow, setWorkflow] = useState<AudioWorkflowDraft | null>(null);
  const [document, setDocument] = useState<AudioWorkflowDocument | null>(null);
  const queryClient = useQueryClient();
  const workbenchKey = useMemo(() => ["workflow-workbench", workflowId, refreshVersion] as const, [workflowId, refreshVersion]);
  const workbenchQuery = useQuery({
    queryKey: workbenchKey,
    queryFn: async ({ signal }): Promise<WorkflowWorkbench> => {
      const [nodeTypes, engineList, revisions, validationResult] = await Promise.all([
        api.listAudioNodeTypes(signal), api.listEngines({ limit: 200 }, signal),
        api.listAudioWorkflowRevisions(workflowId, signal),
        api.validateAudioWorkflow(workflowId).then(
          (validation) => ({ validation }),
          (reason: unknown) => ({ validation: unvalidated, validationError: errorMessage(reason, "工作流校验失败。") }),
        ),
      ]);
      return { nodeTypes, engines: engineList.items, revisions, ...validationResult };
    },
    enabled: tab !== "overview" && workflow !== null,
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
  });
  const workbench = workbenchQuery.data;
  const workbenchReady = workbench !== undefined;
  const setValidation = useCallback((validation: AudioWorkflowValidation) => {
    queryClient.setQueryData<WorkflowWorkbench>(workbenchKey, (current) => current && { ...current, validation, validationError: undefined });
  }, [queryClient, workbenchKey]);
  const [vectorSpaces, setVectorSpaces] = useState<VectorSpace[]>([]);
  const [vectorWarning, setVectorWarning] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [discardOpen, setDiscardOpen] = useState(false);
  const [validating, setValidating] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [validationNotice, setValidationNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const draftRevision = workflow?.revision ?? 1;
  const changeVersion = useRef(0);
  const draftRequest = useRef<AbortController | null>(null);
  const publishHeadingRef = useRef<HTMLHeadingElement>(null);
  const discardTrigger = useRef<HTMLButtonElement>(null);
  const draftStatus = useRef<HTMLSpanElement>(null);

  const load = useCallback(async () => {
    draftRequest.current?.abort();
    const request = new AbortController();
    draftRequest.current = request;
    setError(null);
    try {
      const draft = await api.getAudioWorkflowDraft(workflowId, request.signal);
      if (request.signal.aborted) return;
      setWorkflow(draft);
      setDocument(draft.document);
      setSaveState("idle");
    } catch (reason) {
      if (!request.signal.aborted) {
        setError(reason instanceof ApiError && reason.status === 404 ? "工作流不存在或已删除。" : errorMessage(reason, "工作流读取失败。"));
      }
    } finally {
      if (!request.signal.aborted) setLoading(false);
    }
  }, [api, workflowId]);
  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => { window.clearTimeout(timer); draftRequest.current?.abort(); };
  }, [load, refreshVersion]);
  useEffect(() => {
    if (!workbenchReady) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setVectorSpaces([]); setVectorWarning(null);
      if (typeof api.listVectorSpaces !== "function") return;
      try {
        const infrastructure = await api.getVectorInfrastructure();
        if (cancelled) return;
        if (!infrastructure.configured) {
          setVectorWarning("尚未配置向量存储，向量检索相关功能暂不可用；仍可编辑和保存工作流。");
          return;
        }
        const spaces = await api.listVectorSpaces();
        if (!cancelled) setVectorSpaces(spaces);
      } catch (reason) {
        if (!cancelled) setVectorWarning(`向量空间读取失败：${errorMessage(reason, "向量存储不可用。")} 仍可编辑和保存工作流。`);
      }
    }, 0);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [api, workbenchReady, refreshVersion]);
  useLayoutEffect(() => {
    const page = window.document.scrollingElement ?? window.document.documentElement;
    page.scrollTop = 0;
  }, [tab]);
  useEffect(() => {
    if (!workbenchReady || tab !== "access" || hash !== publishDraftHash) return;
    const heading = publishHeadingRef.current;
    heading?.focus({ preventScroll: true });
    heading?.scrollIntoView?.({ block: "start" });
  }, [flatAccess, hash, locationKey, tab, workbenchReady]);

  const saveDraft = useCallback(async (): Promise<boolean> => {
    if (!document) return false;
    const version = changeVersion.current;
    setSaveState("saving"); setError(null);
    try {
      const saved = await api.saveAudioWorkflowDraft(workflowId, document, draftRevision);
      setWorkflow(saved);
      setValidation(await api.validateAudioWorkflow(workflowId));
      const unchanged = version === changeVersion.current;
      if (unchanged) setSaveState("saved"); else setSaveState("dirty");
      return unchanged;
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 409) setSaveState("conflict");
      else { setSaveState("error"); setError(errorMessage(reason, "草稿保存失败。")); }
      return false;
    }
  }, [api, document, draftRevision, setValidation, workflowId]);

  useEffect(() => {
    const handleSaveShortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        if (!discardOpen && (saveState === "dirty" || saveState === "error")) void saveDraft();
      }
    };
    window.addEventListener("keydown", handleSaveShortcut);
    return () => window.removeEventListener("keydown", handleSaveShortcut);
  }, [discardOpen, saveDraft, saveState]);

  const change = (next: AudioWorkflowDocument) => {
    changeVersion.current += 1;
    setDocument(next);
    setSaveState(current => current === "saving" || current === "conflict" ? current : "dirty");
    setValidationNotice(null);
  };
  const discardChanges = (baseline = workflow) => {
    if (baseline) setDocument(structuredClone(baseline.document));
    changeVersion.current += 1;
    setSaveState("saved");
    setError(null);
    setValidationNotice(null);
  };
  const confirmDiscard = async () => {
    if (saveState !== "conflict") {
      discardChanges();
      return;
    }
    const latest = await api.getAudioWorkflowDraft(workflowId);
    setWorkflow(latest);
    discardChanges(latest);
    setValidation(unvalidated);
    void workbenchQuery.refetch();
  };
  const validation = workbench?.validation;
  const publishBlocked = useMemo(() => {
    if (["dirty", "saving", "error", "conflict"].includes(saveState)) return "请先保存草稿";
    if (validating) return "正在校验草稿";
    if (!validation?.valid) return "先修复图校验错误";
    return null;
  }, [saveState, validating, validation?.valid]);
  const reloadWorkbench = async () => {
    await load();
    await workbenchQuery.refetch();
  };
  const publish = async () => {
    if (publishBlocked || publishing) return;
    setPublishing(true); setError(null);
    try { await api.publishAudioWorkflow(workflowId, draftRevision); await reloadWorkbench(); }
    catch (reason) { setError(`发布失败。${errorMessage(reason)}`); }
    finally { setPublishing(false); }
  };
  const restore = async (value: number) => {
    try {
      await api.restoreAudioWorkflowRevision(workflowId, value, draftRevision);
      await reloadWorkbench();
      navigate(workflowHref(workflowId, "build"));
    }
    catch (reason) { setError(errorMessage(reason, "恢复历史版本失败。")); }
  };

  if (!workflow || !document) return (
    <main className="workspace-page">
      <Link className="builder-back-link" to="/audio-workflows">
        ‹ 工作流列表
      </Link>
      {loading ? (
        <Loading label="正在加载工作流…" />
      ) : (
        <div className="alert alert-error" role="alert">
          {error ?? "工作流不存在"}{" "}
          <Button variant="ghost" type="button" onClick={() => void load()}>
            重试
          </Button>
        </div>
      )}
    </main>
  );
  const saveLabel = ({ idle: "草稿已同步", dirty: "有未保存修改", saving: "正在保存…", saved: "草稿已同步", error: "保存失败", conflict: "版本冲突" } as const)[saveState];
  const draftSaved = saveState === "idle" || saveState === "saved";
  const hasUnsavedChanges = ["dirty", "saving", "error", "conflict"].includes(saveState);
  const activeLabel = workflow.active_revision ? `活动版本 v${workflow.active_revision}` : "未发布";
  const canSave = saveState === "dirty" || saveState === "error";
  const testSaveAction = flatTest && (
    <Button className="test-save-draft" disabled={!canSave} onClick={() => void saveDraft()}>
      {saveState === "saving" ? "正在保存…" : "保存草稿"}
    </Button>
  );
  const workflowNavigation = <WorkflowNavigation workflowId={workflowId} activeTab={tab} />;
  const validateDraft = async () => {
    setValidating(true); setValidationNotice(null);
    try {
      const result = await api.validateAudioWorkflow(workflowId);
      setValidation(result);
      setValidationNotice(result.valid ? `已保存的草稿 r${draftRevision} 校验通过` : `校验未通过：${result.diagnostics.map((item) => item.message).join("；")}`);
    }
    catch (reason) { setError(errorMessage(reason, "工作流校验失败。")); }
    finally { setValidating(false); }
  };
  const noticeError = error ?? workbench?.validationError;
  const dismissError = () => {
    if (error) setError(null);
    else if (validation) setValidation(validation);
  };
  const notices = (
    <>
      {noticeError && (
        <div className="builder-sidebar-alert alert alert-error">
          {noticeError}
          <Button variant="ghost" onClick={dismissError}>
            关闭
          </Button>
        </div>
      )}
      {vectorWarning && !flatAccess && (
        <div className="builder-sidebar-alert alert alert-warning" role="status">
          {vectorWarning}
        </div>
      )}
      {saveState === "conflict" && (
        <div className="builder-sidebar-alert alert alert-warning">
          <strong>服务器草稿已更新</strong>
          <Button onClick={() => void reloadWorkbench()}>重新载入</Button>
        </div>
      )}
    </>
  );
  const sidebarContent = <>
    <section className="builder-workflow-summary">
      {sectionPage ? <dl className="workflow-context-facts">
        <div><dt>节点</dt><dd>{document.nodes.length}</dd></div>
      </dl> : <Link className="builder-back-link" to={overviewHref}>‹ 工作流详情</Link>}
    </section>
    {notices}
  </>;
  const sidebarFooter = tab === "build" ? (
    <div className="workflow-save-bar">
      <span
        ref={draftStatus}
        tabIndex={-1}
        className={`workflow-save-status save-${saveState}`}
        role="status"
        title={`草稿 r${draftRevision}`}
      >
        <i aria-hidden="true" />
        {draftSaved ? (desktopBuild ? "草稿已保存" : "已保存") : saveLabel}
      </span>
      {hasUnsavedChanges && (
        <div className="build-draft-actions">
          {saveState !== "conflict" && (
            <Button variant="ghost" aria-label="保存草稿" disabled={saveState === "saving"} onClick={() => void saveDraft()}>
              {saveState === "saving" ? "保存中" : "保存"}
            </Button>
          )}
          <Button
            variant="ghost"
            ref={discardTrigger}
            type="button"
            disabled={saveState === "saving"}
            onClick={(event) => {
              event.currentTarget.focus();
              setDiscardOpen(true);
            }}
          >
            放弃更改
          </Button>
        </div>
      )}
    </div>
  ) : (
    <div className="workflow-sidebar-footer">
      <div className={`builder-save-state save-${saveState}`}>
        <i />
        <div>
          <strong>{saveLabel}</strong>
          <small>草稿 r{draftRevision}</small>
        </div>
      </div>
      <Button disabled={!canSave} onClick={() => void saveDraft()}>
        {saveState === "saving" ? "正在保存…" : "保存草稿"}
      </Button>
    </div>
  );
  const publishDescription = "发布后可用资源 Slug 接入 Realtime。发布失败时保留当前活动版本。";
  const publishHeading = <h2 id={publishDraftId} ref={publishHeadingRef} tabIndex={-1}>发布当前草稿</h2>;
  const publishButton = (
    <Button variant="primary" disabled={Boolean(publishBlocked) || publishing} onClick={() => void publish()}>
      {publishing ? "正在发布…" : "编译并发布"}
    </Button>
  );
  const diagnostics = validation && validation.diagnostics.length > 0 && <div className="diagnostic-list">{validation.diagnostics.map((item, index) => <div key={`${item.code}-${index}`}><strong>{item.message}</strong><small>{item.code}</small></div>)}</div>;
  const publishReview = <section className="panel publish-review">
    <div className="panel-heading"><div>{publishHeading}<p>{publishDescription}</p></div></div>
    <dl className="workflow-release-facts"><div><dt>草稿修订</dt><dd>r{draftRevision}</dd></div><div><dt>当前活动</dt><dd>{workflow.active_revision ? `v${workflow.active_revision}` : "未发布"}</dd></div></dl>
    {diagnostics || (validation?.valid && <div className="success-block">结构校验通过，{document.nodes.length} 个节点、{document.edges.length} 条内部连线。</div>)}
    <div className="panel-actions">{publishButton}{publishBlocked && <span className="blocking-reason">{publishBlocked}</span>}</div>
  </section>;
  const overview = tab === "overview";
  const hasNotices = Boolean(noticeError || (!flatAccess && vectorWarning) || saveState === "conflict");
  const revisions = workbench?.revisions ?? [];

  return (
    <main
      className={`workspace-page workflow-detail-page workflow-sidebar-page${phaseClass}${sectionPage ? " workflow-section-page" : " workflow-building"}${desktopBuild ? " desktop-build-page" : ""}${desktopPhasePalette ? " workflow-phase-palette" : ""}${flatTest ? " flat-test-page" : ""}${overview ? " workflow-overview-page" : ""}`}
    >
      <UnsavedChangesGuard
        when={hasUnsavedChanges}
        saving={saveState === "saving"}
        onSave={saveDraft}
        onDiscard={discardChanges}
        allowDestination={(next) => {
          if (!desktop || next.pathname !== overviewHref || !draftPhases.includes(tab)) return false;
          const nextTab = readWorkflowTab(new URLSearchParams(next.search).get("tab"));
          return nextTab !== tab && draftPhases.includes(nextTab);
        }}
      />
      {tab === "build" && (
        <BuildDiscardDialog
          open={discardOpen}
          onOpenChange={setDiscardOpen}
          reloadLatest={saveState === "conflict"}
          onConfirm={confirmDiscard}
          trigger={discardTrigger}
          status={draftStatus}
        />
      )}
      {desktopBuild || sectionPage ? (
        <BuildObjectHeader
          name={workflow.name}
          slug={workflow.slug}
          backHref={desktopBuild ? overviewHref : "/audio-workflows"}
          backLabel={desktopBuild ? "工作流详情" : "工作流列表"}
          nameHref={desktopBuild ? overviewHref : undefined}
          navigation={desktopBuild ? undefined : workflowNavigation}
          status={
            desktopBuild ? (
              sidebarFooter
            ) : (
              <span role="status">
                {activeLabel} · 草稿修订 r{draftRevision} · {saveLabel}
              </span>
            )
          }
          action={
            desktopBuild ? (
              <Link className="mi-button mi-primary" to={workflowHref(workflowId, "access") + publishDraftHash}>
                发布
              </Link>
            ) : overview ? (
              <Link className="mi-button mi-primary" to={workflowHref(workflowId, "build")}>
                编辑工作流
              </Link>
            ) : undefined
          }
          notices={desktopBuild && hasNotices ? notices : undefined}
        />
      ) : (
        <header className="workflow-phase-header">
          <strong title={workflow.name}>{workflow.name}</strong>
          {workflowNavigation}
        </header>
      )}
      {overview ? (
        <WorkflowOverview api={api} draft={workflow} refreshVersion={refreshVersion} />
      ) : !workbench ? (
        <div className="workflow-detail-content">
          {workbenchQuery.isError ? (
            <div className="alert alert-error" role="alert">
              {errorMessage(workbenchQuery.error, "工作流配置读取失败。")}{" "}
              <Button variant="ghost" type="button" onClick={() => void workbenchQuery.refetch()}>
                重试
              </Button>
            </div>
          ) : (
            <Loading label="正在加载当前标签…" />
          )}
        </div>
      ) : tab === "build" ? (
        <>
          {!desktopBuild && !sidebarOpen && (
            <div className="build-draft-toolbar-status">
              <Toolbar label="草稿操作">{sidebarFooter}</Toolbar>
            </div>
          )}
          <AudioGraphEditor
            document={document}
            nodeTypes={workbench.nodeTypes}
            engines={workbench.engines}
            vectorSpaces={vectorSpaces}
            diagnostics={workbench.validation.diagnostics}
            desktopLayout={desktopBuild}
            sidebarOpen={sidebarOpen}
            sidebarContent={sidebarContent}
            sidebarFooter={sidebarOpen ? sidebarFooter : undefined}
            toolbarContent={<h2>流程画布</h2>}
            testHref={workflowHref(workflowId, "test")}
            onValidate={validateDraft}
            validating={validating}
            validationNotice={validationNotice}
            onDismissValidationNotice={() => setValidationNotice(null)}
            validationBlockedReason={hasUnsavedChanges ? "请先保存当前草稿，再校验已保存的版本" : undefined}
            onSidebarOpenChange={setSidebarOpen}
            onChange={change}
          />
        </>
      ) : flatAccess ? (
        <div className="workflow-access-flat">
          {hasNotices && notices}
          <section className="access-release">
            {publishHeading}
            <p>{publishDescription}</p>
            <div role="status" className={`access-validation${publishBlocked ? "" : " is-valid"}`}>
              {publishBlocked ?? `结构校验通过 · ${document.nodes.length} 个节点 · ${document.edges.length} 条内部连线`}
            </div>
            {draftSaved && diagnostics}
            <div className="access-release-actions">
              {publishButton}
              <Button variant="ghost" disabled={!canSave || publishing} onClick={() => void saveDraft()}>
                {saveState === "saving" ? "正在保存…" : "保存草稿"}
              </Button>
            </div>
          </section>
          <DeploymentPanel targetType="audio_workflow" slug={workflow.slug} activeRevision={workflow.active_revision} flat />
        </div>
      ) : (
        <div className={`workflow-detail-layout ${sidebarOpen ? "palette-open" : "palette-closed"}`}>
          {!flatTest && (
            <WorkbenchSidebar
              open={sidebarOpen}
              expandedTitle="工作流工具"
              collapsedTitle="工作流"
              ariaLabel="工作流侧栏"
              content={sidebarContent}
              footer={sidebarFooter}
              onOpenChange={setSidebarOpen}
            />
          )}
          <section key={tab} className={`workflow-detail-content ${tab === "history" ? "object-history-content" : ""}`}>
            {flatTest && hasNotices && notices}
            {tab === "access" && (
              <div className="workflow-access-content">
                {publishReview}
                <DeploymentPanel targetType="audio_workflow" slug={workflow.slug} activeRevision={workflow.active_revision} />
              </div>
            )}
            {tab === "test" && (
              <div className="workflow-test-content">
                {workflow.active_revision === null ? (
                  <section className="panel test-prerequisite">
                    <div className="test-prerequisite-heading">
                      <div>
                        <p className="eyebrow">REALTIME TEST</p>
                        <h2>发布后开始测试</h2>
                      </div>
                      {testSaveAction}
                    </div>
                    <p>请先在接入页编译并发布活动版本，发布后即可使用资源 Slug 开始测试。</p>
                    <Button onClick={() => navigate(workflowHref(workflowId, "access"))}>前往接入配置</Button>
                  </section>
                ) : (
                  <RealtimeTestPanel
                    api={api}
                    model={workflow.slug}
                    workflowKind="transcription"
                    canTest
                    desktopLayout={desktop}
                    nodeCount={flatTest ? document.nodes.length : undefined}
                    headerAction={testSaveAction}
                  />
                )}
              </div>
            )}
            {tab === "history" && (
              <section className="panel object-history-panel">
                <div className="panel-heading">
                  <div>
                    <h2>发布历史</h2>
                    <p>恢复版本会创建新草稿，不会替换活动会话。</p>
                  </div>
                </div>
                <ScrollArea className="object-records" label="发布记录">
                  <table className="workflow-history-table">
                    <thead>
                      <tr>
                        <th>版本</th>
                        <th>引擎快照</th>
                        <th>发布时间</th>
                        <th>操作</th>
                      </tr>
                    </thead>
                    <tbody>
                      {revisions.length === 0 ? (
                        <tr>
                          <td colSpan={4}>
                            <div className="workflow-history-empty">
                              <strong>尚无发布记录</strong>
                              <p>首次发布后，版本和发布时间会出现在这里。</p>
                            </div>
                          </td>
                        </tr>
                      ) : (
                        revisions.map((item) => (
                          <tr key={item.revision}>
                            <td>
                              <strong>v{item.revision}</strong>
                              <small>{item.document.nodes.length} 个节点</small>
                            </td>
                            <td>{Object.keys(item.engine_revisions).length} 个引擎快照</td>
                            <td>
                              {item.activated_at ? (
                                <time dateTime={item.activated_at}>{new Date(item.activated_at).toLocaleString()}</time>
                              ) : (
                                "—"
                              )}
                            </td>
                            <td>
                              <Button
                                disabled={hasUnsavedChanges}
                                title={hasUnsavedChanges ? "请先保存或放弃当前修改" : undefined}
                                onClick={() => void restore(item.revision)}
                              >
                                恢复为草稿
                              </Button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </ScrollArea>
              </section>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
