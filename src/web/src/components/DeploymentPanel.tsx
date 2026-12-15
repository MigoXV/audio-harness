import { Button } from "@eacsu/mina-ui";
import { useState } from "react";

interface Props {
  targetType: "audio_workflow" | "voice_agent";
  slug: string;
  activeRevision: number | null;
  flat?: boolean;
}

export function DeploymentPanel({ targetType, slug, activeRevision, flat = false }: Props) {
  const [copyResult, setCopyResult] = useState<{ label: string; value: string; revision: number; text: string }>();
  if (activeRevision === null) return <section className={flat ? "access-endpoints" : "panel deployment-empty"}>
    {flat ? <h2>尚不能接入</h2> : <strong>尚不能接入</strong>}<p>发布后将自动以资源 Slug 对外提供 Realtime model。</p>
  </section>;

  const workflow = targetType === "audio_workflow";
  const modelQuery = `model=${encodeURIComponent(slug)}`;
  const endpoints = [
    ["Model", slug],
    ["WebSocket (WSS)", `/v1/realtime?${workflow ? "intent=transcription" : modelQuery}`],
    ["WebRTC", `/v1/realtime/calls?${modelQuery}`],
  ];
  const description = workflow ? "使用以下模型标识和端点连接当前活动版本。" : "该资源的 Slug 即 Realtime model，无需额外配置路由。";
  const copy = async (label: string, value: string) => {
    let text = "已复制";
    try { await navigator.clipboard.writeText(value); }
    catch { text = "复制失败"; }
    setCopyResult({ label, value, revision: activeRevision, text });
  };

  if (flat) return (
    <section className="access-endpoints" aria-label="已公开接入">
      <h2>已公开接入</h2>
      <p>{description}</p>
      <dl>
        {endpoints.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>
              <code>{value}</code>
            </dd>
            <dd>
              <Button variant="ghost" type="button" aria-label={`复制 ${label}`} onClick={() => void copy(label, value)}>
                <span aria-live="polite">
                  {copyResult?.label === label && copyResult.value === value && copyResult.revision === activeRevision
                    ? copyResult.text
                    : "复制"}
                </span>
              </Button>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );

  return <section className="panel deployment-card">
    <div className="panel-heading"><div><p className="eyebrow">REALTIME MODEL</p><h2>已公开接入</h2><p>{description}</p></div><span className="status-chip status-published_healthy">已公开</span></div>
    <div className="endpoint-examples">{endpoints.map(([label, value]) => <label key={label}><span>{label}</span><code>{value}</code></label>)}</div>
  </section>;
}
