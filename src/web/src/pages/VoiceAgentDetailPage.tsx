import { Button, IconButton, ListRow, Loading, ScrollArea, TabNav, Toolbar } from "@eacsu/mina-ui";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { ApiError, errorMessage } from "../api/client";
import type {
  AgentBackend,
  AudioHarnessApi,
  AudioWorkflow,
  EngineAsset,
  VoiceAgent,
  VoiceAgentDefinition,
  VoiceAgentDraft,
  VoiceAgentRevision,
  VoiceAgentValidation,
} from "../api/types";
import { BuildObjectHeader } from "../components/BuildObjectHeader";
import { BuildDiscardDialog } from "../components/BuildDiscardDialog";
import { DeploymentPanel } from "../components/DeploymentPanel";
import { RealtimeTestPanel } from "../components/RealtimeTestPanel";
import { UnsavedChangesGuard } from "../components/UnsavedChangesGuard";
import { VoiceAgentGraphEditor } from "../components/VoiceAgentGraphEditor";
import { WorkbenchSidebar } from "../components/WorkbenchSidebar";
import { useWorkbenchLayout } from "../components/useDesktopWorkbench";
import "../components/voiceAgentWorkbench.css";

interface Props { api: AudioHarnessApi; refreshVersion: number; }
const tabs = [["build", "构建"], ["access", "接入"], ["test", "测试"], ["history", "历史"]] as const;

export function VoiceAgentDetailPage({ api, refreshVersion }: Props) {
  const { profileId = "", tab = "build" } = useParams();
  const { desktop, compact, sidebarOpen, setSidebarOpen } = useWorkbenchLayout();
  const desktopBuild = desktop && tab === "build";
  const flatTest = desktop && tab === "test";
  const navigate = useNavigate();
  const [summary, setSummary] = useState<VoiceAgent | null>(null);
  const [draft, setDraft] = useState<VoiceAgentDraft | null>(null);
  const [definition, setDefinition] = useState<VoiceAgentDefinition | null>(null);
  const [workflows, setWorkflows] = useState<AudioWorkflow[]>([]);
  const [engines, setEngines] = useState<EngineAsset[]>([]);
  const [backends, setBackends] = useState<AgentBackend[]>([]);
  const [history, setHistory] = useState<VoiceAgentRevision[]>([]);
  const [validation, setValidation] = useState<VoiceAgentValidation | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saveConflict, setSaveConflict] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const savedDefinition = useRef<VoiceAgentDefinition | null>(null);
  const changeVersion = useRef(0);
  const discardTrigger = useRef<HTMLButtonElement>(null);
  const draftStatus = useRef<HTMLSpanElement>(null);

  const load = useCallback(async () => {
    try {
      const [agents, nextDraft, nextWorkflows, engineList, backendList, revisions] = await Promise.all([
        api.listVoiceAgents(), api.getVoiceAgentDraft(profileId), api.listAudioWorkflows(),
        api.listEngines({ limit: 200 }), api.listAgentBackends ? api.listAgentBackends() : Promise.resolve([]), api.listVoiceAgentRevisions(profileId),
      ]);
      const found = agents.find((item) => item.id === profileId);
      if (!found) throw new Error("语音智能体不存在");
      setSummary(found); setDraft(nextDraft); setDefinition(nextDraft.definition); savedDefinition.current = structuredClone(nextDraft.definition); setWorkflows(nextWorkflows);
      setEngines(engineList.items); setBackends(backendList); setHistory(revisions); setDirty(false); setSaveConflict(false);
      setValidation(await api.validateVoiceAgent(profileId)); setError(null);
    } catch (reason) { setError(errorMessage(reason, "语音智能体读取失败。")); }
  }, [api, profileId]);
  useEffect(() => { const timer = window.setTimeout(() => void load(), 0); return () => window.clearTimeout(timer); }, [load, refreshVersion]);
  useLayoutEffect(() => {
    const page = window.document.scrollingElement ?? window.document.documentElement;
    page.scrollTop = 0;
  }, [profileId, tab]);
  useEffect(() => {
    if (tab === "overview" || tab === "configure") navigate(`/voice-agents/${encodeURIComponent(profileId)}/build`, { replace: true });
    if (tab === "publish") navigate(`/voice-agents/${encodeURIComponent(profileId)}/access`, { replace: true });
  }, [navigate, profileId, tab]);

  const change = (next: VoiceAgentDefinition) => {
    changeVersion.current += 1;
    setDefinition(next);
    setDirty(true);
  };
  const saveOnly = async (): Promise<boolean> => {
    if (!draft || !definition || busy || discardOpen) return false;
    if (!dirty) return true;
    const version = changeVersion.current;
    setBusy(true); setError(null);
    try {
      const saved = await api.saveVoiceAgentDraft(profileId, definition, draft.revision);
      savedDefinition.current = structuredClone(saved.definition);
      setDraft(saved);
      setSaveConflict(false);
      if (version === changeVersion.current) {
        setDefinition(saved.definition);
        setDirty(false);
      }
      setValidation(await api.validateVoiceAgent(profileId));
      return version === changeVersion.current;
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 409) setSaveConflict(true);
      setError(errorMessage(reason, "语音智能体草稿保存失败。"));
      return false;
    }
    finally { setBusy(false); }
  };
  useEffect(() => {
    const handleSaveShortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        if (dirty && !busy && !discardOpen) void saveOnly();
      }
    };
    window.addEventListener("keydown", handleSaveShortcut);
    return () => window.removeEventListener("keydown", handleSaveShortcut);
  });
  const publish = async () => {
    if (!draft || !definition || dirty) return;
    setBusy(true); setError(null);
    try {
      const checked = await api.validateVoiceAgent(profileId);
      setValidation(checked);
      if (!checked.valid) throw new Error(checked.diagnostics.map((item) => item.message).join("；"));
      await api.publishVoiceAgent(profileId, draft.revision);
      await load();
    } catch (reason) { setError(errorMessage(reason, "语音智能体发布失败，当前活动版本未改变。")); }
    finally { setBusy(false); }
  };
  const restore = async (revision: number) => {
    if (!draft) return;
    try { await api.restoreVoiceAgentRevision(profileId, revision, draft.revision); await load(); navigate(`/voice-agents/${profileId}/build`); }
    catch (reason) { setError(errorMessage(reason, "历史版本恢复失败。")); }
  };
  const discardChanges = () => {
    if (savedDefinition.current) setDefinition(structuredClone(savedDefinition.current));
    changeVersion.current += 1;
    setDirty(false);
    setSaveConflict(false);
    setError(null);
  };
  const confirmDiscard = async () => {
    if (saveConflict) {
      const latest = await api.getVoiceAgentDraft(profileId);
      setDraft(latest);
      savedDefinition.current = structuredClone(latest.definition);
      setValidation(null);
      void api.validateVoiceAgent(profileId).then(setValidation, () => {});
    }
    discardChanges();
  };

  if (!summary || !draft || !definition) return (
    <main className="workspace-page">
      {error ? <div className="alert alert-error">{error}</div> : <Loading label="正在读取语音智能体…" />}
    </main>
  );
  const saveLabel = busy ? "正在处理…" : saveConflict ? "版本冲突" : dirty ? "有未保存修改" : "已保存";
  const published = history.find(item => item.revision === summary.active_revision);
  const versionStatus = `${summary.active_revision ? `活动版本 v${summary.active_revision}` : "未发布"} · 草稿修订 r${draft.revision}`;
  const agentNavigation = (
    <TabNav
      label="语音智能体页面"
      value={tab}
      items={tabs.map(([value, label]) => ({
        value,
        label,
        asChild: true,
        children: <Link to={`/voice-agents/${encodeURIComponent(profileId)}/${value}`} preventScrollReset />,
      }))}
    />
  );
  const errorNotice = error && (
    <div className="builder-sidebar-alert alert alert-error">
      {error}
      <Button variant="ghost" onClick={() => setError(null)}>
        关闭
      </Button>
    </div>
  );
  const sidebarContent = <>
    {!desktopBuild && <section className="builder-workflow-summary">
      <Link className="builder-back-link" to="/voice-agents">← 语音智能体列表</Link>
      <div className="builder-workflow-title"><h1>{summary.name}</h1><span className={`status-chip ${summary.active_revision ? "status-published_healthy" : "status-unpublished"}`}>{summary.active_revision ? `活动 v${summary.active_revision}` : "未发布"}</span></div>
      <p><code>{summary.slug}</code><span>草稿 r{draft.revision}</span></p>
    </section>}
    {errorNotice}
  </>;
  const sidebarFooter = (
    <div className="agent-save-bar">
      <span
        ref={draftStatus}
        tabIndex={-1}
        className={`agent-save-status ${busy ? "save-saving" : dirty ? "save-dirty" : "save-saved"}`}
        role="status"
      >
        <i aria-hidden="true" />
        {saveLabel}
      </span>
      {dirty && (
        <div className="build-draft-actions">
          <Button variant="ghost" aria-label="保存草稿" disabled={busy} onClick={() => void saveOnly()}>
            {busy ? "保存中" : "保存"}
          </Button>
          {tab === "build" && (
            <Button
              variant="ghost"
              ref={discardTrigger}
              type="button"
              disabled={busy}
              onClick={(event) => {
                event.currentTarget.focus();
                setDiscardOpen(true);
              }}
            >
              放弃更改
            </Button>
          )}
        </div>
      )}
    </div>
  );
  const publishReview = (
    <section className="panel publish-review">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">ACTIVE VERSION</p>
          <h2>发布当前草稿</h2>
          <p>先明确保存草稿，再准备 Responses、TTS 与可选 Agent Backend 并发布不可变快照。</p>
        </div>
        <span className={`status-chip ${summary.active_revision ? "status-published_healthy" : "status-unpublished"}`}>
          {summary.active_revision ? `当前活动 v${summary.active_revision}` : "尚无活动版本"}
        </span>
      </div>
      <div className="draft-version-line">
        草稿修订 r{draft.revision}
        {dirty ? " · 包含未保存修改" : ""}
      </div>
      {validation?.diagnostics.length ? (
        <div className="diagnostic-list">
          {validation.diagnostics.map((item) => (
            <div key={item.code}>
              <strong>{item.message}</strong>
              <small>{item.code}</small>
            </div>
          ))}
        </div>
      ) : (
        <div className="success-block">静态配置完整，可以准备资源并发布。</div>
      )}
      {validation?.agent_backend_context_preview && (
        <section className="agent-backend-context-preview">
          <h3>将冻结的 Agent Backend 系统上下文</h3>
          <p>发布后，此安全摘要会随活动版本固定；运行时只补充会话状态。</p>
          <pre>{validation.agent_backend_context_preview}</pre>
        </section>
      )}
      {validation?.speaker_context_preview && (
        <section className="speaker-context-preview">
          <h3>将冻结的声纹提示词</h3>
          <p>只在说话人匹配成功的当前回合补充可信身份；此提示词随发布版本固定。</p>
          <pre>{validation.speaker_context_preview}</pre>
        </section>
      )}
      <div className="panel-actions">
        <Button variant="primary" disabled={busy || dirty} onClick={() => void publish()}>
          {busy ? "正在发布…" : "编译并发布"}
        </Button>
        {dirty && <span className="blocking-reason">请先保存草稿</span>}
      </div>
    </section>
  );

  return (
    <main
      className={`workspace-page workflow-detail-page workflow-sidebar-page agent-workspace${tab !== "build" ? " agent-section-page" : ""}${desktopBuild ? " desktop-build-page" : ""}${flatTest ? " flat-test-page" : ""}`}
    >
      <UnsavedChangesGuard when={dirty} saving={busy} onSave={saveOnly} onDiscard={discardChanges} />
      {tab === "build" && (
        <BuildDiscardDialog
          open={discardOpen}
          onOpenChange={setDiscardOpen}
          reloadLatest={saveConflict}
          onConfirm={confirmDiscard}
          trigger={discardTrigger}
          status={draftStatus}
        />
      )}
      {(desktopBuild || flatTest) && (
        <BuildObjectHeader
          name={summary.name}
          slug={summary.slug}
          backHref="/voice-agents"
          backLabel="智能体列表"
          navigation={agentNavigation}
          status={
            <span>
              {versionStatus}
              {flatTest && ` · ${saveLabel}`}
            </span>
          }
          notices={flatTest && errorNotice}
        />
      )}
      {tab === "build" ? (
        <>
          {!desktopBuild && !sidebarOpen && (
            <div className="build-draft-toolbar-status">
              <Toolbar label="草稿操作">{sidebarFooter}</Toolbar>
            </div>
          )}
          <VoiceAgentGraphEditor
            key={definition.audio_workflow_id || "empty-workflow"}
            api={api}
            definition={definition}
            workflows={workflows}
            engines={engines}
            backends={backends}
            diagnostics={validation?.diagnostics ?? []}
            agentBackendContextPreview={validation?.agent_backend_context_preview}
            agentBackendContextPreviewStale={dirty}
            speakerContextPreview={validation?.speaker_context_preview}
            speakerContextPreviewStale={dirty}
            desktopLayout={desktopBuild}
            sidebarOpen={desktopBuild || sidebarOpen}
            sidebarContent={sidebarContent}
            sidebarFooter={sidebarFooter}
            toolbarContent={desktopBuild ? undefined : agentNavigation}
            onSidebarOpenChange={setSidebarOpen}
            onChange={change}
          />
        </>
      ) : (
        <div className={`workflow-detail-layout agent-workbench ${sidebarOpen ? "palette-open" : "palette-closed"}`}>
          {!flatTest && (
            <WorkbenchSidebar
              open={sidebarOpen}
              expandedTitle="智能体工具"
              collapsedTitle="智能体"
              ariaLabel="语音智能体侧栏"
              content={
                <div className="agent-sidebar-content">
                  <div className="agent-object-context">{sidebarContent}</div>
                </div>
              }
              footer={sidebarFooter}
              onOpenChange={setSidebarOpen}
            />
          )}
          <section className="agent-stage">
            {!flatTest && (
              <header className="agent-toolbar">
                {!compact && sidebarOpen && (
                  <IconButton label="收起语音智能体侧栏" onClick={() => setSidebarOpen(false)}>
                    ‹
                  </IconButton>
                )}
                {agentNavigation}
              </header>
            )}
            <section className="workflow-detail-content">
              {tab === "access" && (
                <div className="workflow-access-content">
                  {publishReview}
                  <DeploymentPanel targetType="voice_agent" slug={summary.slug} activeRevision={summary.active_revision} />
                </div>
              )}
              {tab === "test" && (
                <div className="workflow-test-content">
                  {summary.active_revision === null ? (
                    <section className="panel test-prerequisite">
                      <p className="eyebrow">REALTIME TEST</p>
                      <h2>发布后开始测试</h2>
                      <p>请先在接入页保存并发布活动版本，发布后即可使用资源 Slug 开始测试。</p>
                      <Button onClick={() => navigate(`/voice-agents/${encodeURIComponent(profileId)}/access`)}>前往接入配置</Button>
                    </section>
                  ) : (
                    <RealtimeTestPanel api={api} binding={published && { workflowId: published.audio_workflow_id, revision: published.audio_workflow_revision }}
                      model={summary.slug} workflowKind="voice_agent" canTest desktopLayout={flatTest} />
                  )}
                </div>
              )}
              {tab === "history" && (
                <section className="panel object-history-panel">
                  <div className="panel-heading">
                    <div>
                      <h2>不可变发布历史</h2>
                      <p>恢复只创建新草稿，不改变活动会话。</p>
                    </div>
                  </div>
                  <ScrollArea className="object-records" label="发布记录">
                    {history.length === 0 ? (
                      <div className="empty-state">尚无发布记录</div>
                    ) : (
                      <div className="revision-list">
                        {history.map((item) => (
                          <ListRow className="revision-row" key={item.revision}>
                            <div>
                              <strong>v{item.revision}</strong>
                              <small>语音工作流 v{item.audio_workflow_revision}</small>
                            </div>
                            <span>
                              Responses / TTS{item.agent_backend_revision ? ` / Backend r${item.agent_backend_revision}` : ""} 已钉住
                            </span>
                            <Button onClick={() => void restore(item.revision)}>恢复为草稿</Button>
                          </ListRow>
                        ))}
                      </div>
                    )}
                  </ScrollArea>
                </section>
              )}
            </section>
          </section>
        </div>
      )}
    </main>
  );
}
