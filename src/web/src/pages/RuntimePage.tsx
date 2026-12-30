import { ColumnTable } from "@eacsu/mina-charts";
import { Button, Loading } from "@eacsu/mina-ui";
import { useQuery } from "@tanstack/react-query";

import { errorMessage } from "../api/client";
import type { AudioHarnessApi } from "../api/types";

interface Props { api: AudioHarnessApi; refreshVersion: number; }

export function RuntimePage({ api, refreshVersion }: Props) {
  const query = useQuery({
    queryKey: ["runtime-page", refreshVersion],
    queryFn: async () => {
      const [runtime, overview] = await Promise.all([api.getRuntimeStatus(), api.getRuntimeOverview()]);
      return { runtime, overview };
    },
  });
  if (query.isPending) return <main className="workspace-page runtime-page"><Loading label="正在读取运行状态…" /></main>;
  const overview = query.data?.overview;
  const runtime = query.data?.runtime;
  return (
    <main className="workspace-page runtime-page">
      <header className="page-heading">
        <div>
          <h1>接入与运行</h1>
          <p>已发布的工作流和智能体会自动以 Slug 公开为 Realtime model。</p>
        </div>
        <Button disabled={query.isFetching} onClick={() => void query.refetch()}>
          {query.isFetching ? "正在刷新…" : "刷新"}
        </Button>
      </header>
      {query.isError && (
        <div className="alert alert-error" role="alert">
          {errorMessage(query.error, "运行状态读取失败。请重试。")}
        </div>
      )}
      {overview && (
        <section className="panel runtime-section" id="access">
          <div className="panel-heading">
            <div>
              <h2>Realtime 模型</h2>
              <p>当前已公开 {overview.realtime.public_routes} 个已发布资源。</p>
            </div>
            <span className="status-chip">
              {overview.status === "ready" ? "服务在线" : overview.status === "unavailable" ? "管理服务不可用" : "待配置"}
            </span>
          </div>
          {overview.issues.map((issue) => (
            <div className={`alert alert-${issue.severity}`} key={`${issue.code}-${issue.resource_id ?? issue.scope}`}>
              <strong>{issue.message}</strong>
            </div>
          ))}
        </section>
      )}
      {runtime && (
        <section className="panel runtime-section">
          <div className="panel-heading">
            <div>
              <h2>运行容量</h2>
              <p>当前活动数量、容量与本次运行的累计拒绝次数。</p>
            </div>
          </div>
          <ColumnTable
            label="运行容量"
            rows={([
              ["realtime", "Realtime"], ["webrtc", "WebRTC"], ["asr", "语音识别"],
              ["responses", "Responses"], ["tts", "语音合成"],
            ] as const).map(([key, label]) => ({ key, label, ...runtime[key] }))}
            rowKey={row => row.key}
            columns={[
              { id: "channel", label: "通道", value: row => row.label, pinned: true },
              { id: "capacity", label: "活动 / 容量", value: row => row.active, render: row => `${row.active} / ${row.capacity}` },
              { id: "rejected", label: "拒绝记录", value: row => row.rejected, render: row => `累计拒绝 ${row.rejected}` },
            ]}
          />
        </section>
      )}
    </main>
  );
}
