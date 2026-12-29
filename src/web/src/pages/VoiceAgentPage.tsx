import { Button, Loading, Toast } from "@eacsu/mina-ui";
import { useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import { errorMessage } from "../api/client";
import type { AudioHarnessApi, VoiceAgentListItem } from "../api/types";
import { ResourceGallery } from "../components/ResourceGallery";

interface Props { api: AudioHarnessApi; refreshVersion: number; }

export function VoiceAgentPage({ api, refreshVersion }: Props) {
  const navigate = useNavigate();
  const [agents, setAgents] = useState<VoiceAgentListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteNotice, setDeleteNotice] = useState<string | null>(null);
  const deletedIds = useRef(new Set<string>());
  const heading = useRef<HTMLHeadingElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const nextAgents = await api.listVoiceAgents();
      setAgents(nextAgents.filter(agent => !deletedIds.current.has(agent.id)));
      setError(null);
    } catch (reason) { setError(errorMessage(reason, "语音智能体读取失败。")); }
    finally { setLoading(false); }
  }, [api]);
  useEffect(() => { const timer = window.setTimeout(() => void load(), 0); return () => window.clearTimeout(timer); }, [load, refreshVersion]);

  const remove = async (agent: VoiceAgentListItem) => {
    setDeleteError(null);
    setDeleteNotice(null);
    await api.deleteVoiceAgent(agent.id);
    deletedIds.current.add(agent.id);
    setAgents(current => current.filter(item => item.id !== agent.id));
    setDeleteNotice(`已删除「${agent.name}」。`);
  };

  return (
    <main className="workspace-page object-list-page">
      <header className="page-heading">
        <h1 ref={heading} tabIndex={-1}>
          语音智能体
        </h1>
        <Button variant="primary" onClick={() => navigate("/voice-agents/new")}>
          新建语音智能体
        </Button>
      </header>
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
      {loading && agents.length === 0 ? (
        <Loading label="正在加载…" />
      ) : agents.length === 0 ? (
        !error && <AgentOnboarding api={api} refreshVersion={refreshVersion} />
      ) : (
        <ResourceGallery
          label="语音智能体"
          items={agents}
          loading={loading}
          heading={heading}
          href={agent => `/voice-agents/${encodeURIComponent(agent.id)}/build`}
          onDelete={remove}
          onError={setDeleteError}
        />
      )}
    </main>
  );
}

function AgentOnboarding({ api, refreshVersion }: Props) {
  const navigate = useNavigate();
  const checks = useQuery({
    queryKey: ["voice-agent-prerequisites", refreshVersion],
    queryFn: async ({ signal }) => Promise.all([
      api.listAudioWorkflows(signal), api.listEngines({ limit: 200 }, signal),
    ]),
    retry: false,
  });
  if (checks.isError) {
    return (
      <div className="alert alert-error" role="alert">
        {errorMessage(checks.error, "发布条件读取失败。")}
        <Button variant="ghost" onClick={() => void checks.refetch()}>重试</Button>
      </div>
    );
  }
  if (!checks.data) return <Loading label="正在加载…" />;
  const [workflows, { items: engines }] = checks.data;
  const prerequisites = [
    { label: "已发布语音工作流", ready: workflows.some((item) => item.active_revision !== null), action: "/audio-workflows" },
    { label: "可用 Responses 引擎", ready: engines.some((item) => item.enabled && item.api === "responses"), action: "/engines" },
    { label: "可用 TTS 引擎", ready: engines.some((item) => item.enabled && item.api === "qwen_tts_duplex"), action: "/engines" },
  ];
  return (
    <section className="panel agent-onboarding">
      <div>
        <p className="eyebrow">GET STARTED</p>
        <h2>创建第一个语音智能体</h2>
        <p>可以先创建空白草稿，再在构建画布中逐项补齐资源；发布前会执行完整校验。</p>
        <Button variant="primary" onClick={() => navigate("/voice-agents/new")}>
          创建空白草稿
        </Button>
      </div>
      <div className="prerequisite-list">
        {prerequisites.map((item) => (
          <Button variant="ghost" key={item.label} onClick={() => navigate(item.action)}>
            <span className={`check-mark ${item.ready ? "ready" : "missing"}`}>{item.ready ? "✓" : "→"}</span>
            <div>
              <strong>{item.label}</strong>
              <small>{item.ready ? "已满足" : "发布前需要配置"}</small>
            </div>
          </Button>
        ))}
      </div>
    </section>
  );
}
