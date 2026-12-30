import { Button, Dialog, Loading, SearchInput, Tabs, Toast } from "@eacsu/mina-ui";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import type { AudioHarnessApi, EngineAsset } from "../../api/types";
import { ApiError, errorMessage } from "../../api/client";
import { SoftPromptDirectory } from "./SoftPromptDirectory";
import { dateLabel, healthGroup, protocolLabel, kindMeta, statusLabel, type ProbeIssue } from "./model";

interface Props {
  api: AudioHarnessApi;
  engineId: string;
  initial?: EngineAsset;
  initialTab?: "diagnosis" | "references";
  busy: boolean;
  probing: boolean;
  probeIssue?: ProbeIssue;
  message?: string;
  onUpdated: (item: EngineAsset) => void;
  onEdit: (item: EngineAsset) => void;
  onProbe: (item: EngineAsset) => void;
  onLifecycle: (item: EngineAsset, action: "enable" | "disable") => void;
  onClose: () => void;
}
export function EngineDetails({ api, engineId, initial, initialTab = "diagnosis", busy, probing, probeIssue, message, onUpdated, onEdit, onProbe, onLifecycle, onClose }: Props) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { const frame = requestAnimationFrame(() => heading.current?.focus()); return () => cancelAnimationFrame(frame); }, []);
  const [tab, setTab] = useState<string>(initialTab);
  const [query, setQuery] = useState("");
  const engine = useQuery({ queryKey: ["engine-console-detail", engineId], queryFn: ({ signal }) => api.getEngine(engineId, signal), placeholderData: initial, retry: false, refetchOnMount: "always" });
  const item = engine.data ?? initial;
  const missing = engine.error instanceof ApiError && engine.error.status === 404;
  const usage = useQuery({ queryKey: ["engine-console-usage", engineId], queryFn: ({ signal }) => api.getEngineUsage(engineId, signal), enabled: Boolean(item) && !missing, retry: false, refetchOnMount: "always" });
  const models = useQuery({ queryKey: ["engine-models", engineId, item?.revision], queryFn: ({ signal }) => api.listEngineModels(engineId, signal), enabled: tab === "models" && item?.enabled && item.api === "responses" && !engine.isError, retry: false, refetchOnMount: "always" });
  const voices = useQuery({ queryKey: ["engine-console-voices", engineId, item?.revision], queryFn: ({ signal }) => api.listEnginePresetVoices(engineId, signal), enabled: tab === "voices" && item?.enabled && item.api === "qwen_tts_duplex" && !engine.isError, retry: false, refetchOnMount: "always" });
  useEffect(() => { if (engine.data && !engine.isPlaceholderData) onUpdated(engine.data); }, [engine.data, engine.isPlaceholderData, onUpdated]);
  const [copyState, setCopyState] = useState("");
  const back = <Button variant="ghost" className="ec-back" onClick={onClose}>‹ 推理引擎</Button>;
  const readError = engine.isError && (
    <div className="alert alert-error" role="alert">
      <strong>{missing ? "引擎不存在或已被删除" : "引擎信息读取失败"}</strong>
      <p>{errorMessage(engine.error)}</p>
      {item && !missing && <p>以下为上次读取的信息。</p>}
      <Button disabled={engine.isFetching || busy} onClick={() => void engine.refetch()}>
        重新读取
      </Button>
    </div>
  );
  if (!item || missing) return (
    <section className="ec-service-detail" aria-label="引擎详情">
      {back}
      <h1 ref={heading} tabIndex={-1}>
        服务详情
      </h1>
      {readError || <Loading label="正在读取引擎信息…" />}
    </section>
  );
  const copyId = async (id: string) => {
    try { await navigator.clipboard.writeText(id); setCopyState(`已复制 ${id}`); }
    catch { setCopyState(`复制失败，请手动复制 ${id}。`); }
  };
  const needle = query.trim().toLocaleLowerCase();
  const matchingVoices = voices.data?.items.filter(voice => `${voice.name} ${voice.voice_id} ${voice.language}`.toLocaleLowerCase().includes(needle));
  const blocked = busy || engine.isFetching || engine.isError || missing;
  const latestStatus = !item.enabled ? statusLabel(item) : probing ? "检测中" : probeIssue?.label ?? statusLabel(item);
  const refresh = () => { void engine.refetch(); void usage.refetch(); };
  const fields = [
    ["处理能力", kindMeta[item.kind].label], ["接入接口", `${protocolLabel(item.protocol)} · ${item.api}`],
    ["服务地址", item.target], ["Slug", item.slug], ["配置修订", `r${item.revision}`], ["最近更新", dateLabel(item.updated_at)],
  ];
  const references = (
    <>
      {usage.isFetching && <Loading label="正在读取引用…" />}
      {usage.isError && (
        <div className="alert alert-error" role="alert">
          <p>引用读取失败：{errorMessage(usage.error)}</p>
          <Button onClick={() => void usage.refetch()} disabled={usage.isFetching}>
            重试引用读取
          </Button>
        </div>
      )}
      {!usage.isFetching &&
        !usage.isError &&
        usage.data &&
        ((usage.data.references ?? []).length ? (
          <ul>
            {(usage.data.references ?? []).map((reference) => (
              <li key={reference}>{reference}</li>
            ))}
          </ul>
        ) : (
          <p>当前没有工作流或智能体引用该引擎。</p>
        ))}
    </>
  );
  return (
    <section className="ec-service-detail" aria-label="引擎详情">
      {back}
      <header className="ec-service-heading">
        <span
          className={`ec-service-icon ${item.api === "responses" ? "ec-service-llm" : item.api === "qwen_tts_duplex" ? "ec-service-tts" : ""}`}
          aria-hidden="true"
        />
        <div>
          <h1 ref={heading} tabIndex={-1}>
            {item.name}
          </h1>
          <p>
            {kindMeta[item.kind].label}
            {["responses", "qwen_tts_duplex"].includes(item.api)
              ? ` · ${item.slug} · ${protocolLabel(item.protocol)} / ${item.api}`
              : ""}
          </p>
        </div>
        <div className="ec-page-actions">
          <Button disabled={blocked || !item.enabled} onClick={() => onProbe(item)}>
            {busy ? "正在处理…" : "复检"}
          </Button>
          <Button variant="primary" disabled={blocked} onClick={() => onEdit(item)}>
            编辑配置
          </Button>
        </div>
      </header>
      {engine.isFetching && <Loading label="正在读取最新引擎信息…" />}
      {readError}
      {message && (
        <p className="ec-operation-message" role="status">
          {message}
        </p>
      )}
      <div className="ec-service-views">
        <Tabs
          label="引擎详情内容"
          value={tab}
          onValueChange={(next) => {
            setTab(next);
            setQuery("");
          }}
          items={[
            {
              value: "diagnosis",
              label: "概览",
              content: (
                <div className="ec-service-overview">
                  <div className="ec-service-information">
                    <section>
                      <h2>最近检查结果</h2>
                      <strong className="ec-availability" aria-live="polite">
                        {latestStatus}
                      </strong>
                      <p className="ec-history-label">
                        检测时间{" "}
                        {item.status_observed_at ? (
                          <time dateTime={item.status_observed_at}>{dateLabel(item.status_observed_at)}</time>
                        ) : (
                          "尚未检测"
                        )}
                      </p>
                      <dl className="ec-diagnostics">
                        <div>
                          <dt>健康检查耗时</dt>
                          <dd>{item.probe_latency_ms == null ? "—" : `${Math.round(item.probe_latency_ms)} ms`}</dd>
                        </div>
                        <div>
                          <dt>连续失败次数</dt>
                          <dd>{item.consecutive_failures}</dd>
                        </div>
                        <div>
                          <dt>最近成功</dt>
                          <dd>{dateLabel(item.last_success_at)}</dd>
                        </div>
                      </dl>
                      {probeIssue && <p>{probeIssue.reason}</p>}
                      {item.status_basis && (
                        <p>
                          {healthGroup(item) === "unhealthy" ? "失败原因：" : ""}
                          {item.status_basis}
                        </p>
                      )}
                    </section>
                    <section>
                      <h2>连接信息</h2>
                      <dl className="ec-fields">
                        {fields.map(([label, value]) => (
                          <div key={label}>
                            <dt>{label}</dt>
                            <dd>{["服务地址", "Slug", "接入接口"].includes(label) ? <code>{value}</code> : value}</dd>
                          </div>
                        ))}
                      </dl>
                      {item.description && <p>{item.description}</p>}
                    </section>
                  </div>
                  <aside className="ec-service-management">
                    <section>
                      <h2>引用关系</h2>
                      {usage.data && !usage.isError && <strong>{(usage.data.references ?? []).length} 个引用</strong>}
                      {references}
                      <Button variant="ghost" onClick={() => setTab("references")}>
                        查看引用关系
                      </Button>
                    </section>
                    <section>
                      <h2>服务管理</h2>
                      <p>{item.enabled ? "已启用" : "已停用"}</p>
                      <p className="muted">停用会停止健康探测并阻止新配置绑定；有引用时不能停用或删除。</p>
                      <div className="ec-inline-actions">
                        <Button disabled={blocked} onClick={() => onLifecycle(item, item.enabled ? "disable" : "enable")}>
                          {item.enabled ? "停用" : "启用"}
                        </Button>
                      </div>
                    </section>
                  </aside>
                </div>
              ),
            },
            ...(item.api === "responses"
              ? [
                  {
                    value: "models",
                    label: "模型资源",
                    content: (
                      <>
                        {!item.enabled ? (
                          <p>引擎已停用，启用后可读取模型目录。</p>
                        ) : (
                          <>
                            <div className="ec-directory-toolbar">
                              <SearchInput
                                aria-label="搜索模型"
                                placeholder="搜索模型名称"
                                value={query}
                                onChange={(event) => setQuery(event.target.value)}
                              />
                              <span className="ec-directory-count">{models.data ? `${models.data.items.length} 个模型` : ""}</span>
                              <Button disabled={models.isFetching || engine.isError} onClick={() => void models.refetch()}>
                                刷新模型目录
                              </Button>
                            </div>
                            {models.isFetching && <Loading label="正在读取模型目录…" />}
                            {models.isError && (
                              <div className="alert alert-error" role="alert">
                                {errorMessage(models.error, "模型目录读取失败。")}
                                {models.data && <p>以下为上次读取的目录。</p>}
                              </div>
                            )}
                            {models.data && (
                              <>
                                {models.data.items.length === 0 ? (
                                  <p>引擎未报告可用模型。</p>
                                ) : (
                                  <table className="ec-resource-table" aria-label="模型资源">
                                    <thead>
                                      <tr>
                                        <th scope="col">模型 ID</th>
                                        <th scope="col">报告状态</th>
                                        <th scope="col">操作</th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {models.data.items
                                        .filter((model) => model.toLocaleLowerCase().includes(needle))
                                        .map((model) => (
                                          <tr key={model}>
                                            <td>
                                              <code>{model}</code>
                                            </td>
                                            <td>服务已报告</td>
                                            <td>
                                              <Button variant="ghost" onClick={() => void copyId(model)}>
                                                复制 ID
                                              </Button>
                                            </td>
                                          </tr>
                                        ))}
                                    </tbody>
                                  </table>
                                )}
                                {models.data.items.length > 0 &&
                                  !models.data.items.some((model) => model.toLocaleLowerCase().includes(needle)) && (
                                    <p>没有符合条件的模型。</p>
                                  )}
                              </>
                            )}
                          </>
                        )}
                      </>
                    ),
                  },
                ]
              : []),
            ...(item.api === "qwen_tts_duplex"
              ? [
                  {
                    value: "voices",
                    label: "音色资源",
                    content: (
                      <>
                        {!item.enabled ? (
                          <p>引擎已停用，启用后可读取音色目录。</p>
                        ) : (
                          <>
                            <div className="ec-directory-toolbar">
                              <SearchInput
                                aria-label="搜索音色"
                                placeholder="搜索名称、ID 或语言"
                                value={query}
                                onChange={(event) => setQuery(event.target.value)}
                              />
                              <span className="ec-directory-count">
                                {voices.data ? `${voices.data.items.length} 个音色 · ${voices.data.serving_mode}` : ""}
                              </span>
                              <Button disabled={voices.isFetching || engine.isError} onClick={() => void voices.refetch()}>
                                刷新音色目录
                              </Button>
                            </div>
                            {voices.isFetching && <Loading label="正在读取音色目录…" />}
                            {voices.isError && (
                              <div className="alert alert-error" role="alert">
                                {errorMessage(voices.error, "音色目录读取失败。")}
                                {voices.data && <p>以下为上次读取的目录。</p>}
                              </div>
                            )}
                            {matchingVoices &&
                              (matchingVoices.length > 0 ? (
                                <table className="ec-resource-table ec-voice-table" role="table" aria-label="音色资源">
                                  <thead>
                                    <tr>
                                      <th scope="col">音色</th>
                                      <th scope="col">语言</th>
                                      <th scope="col">能力</th>
                                      <th scope="col">实例可用性</th>
                                      <th scope="col">操作</th>
                                    </tr>
                                  </thead>
                                  <tbody role="rowgroup">
                                    {matchingVoices.map((voice) => (
                                      <tr key={voice.voice_id} role="row">
                                        <td className="ec-voice-name" role="cell">
                                          <strong>{voice.name}</strong>
                                          <code>{voice.voice_id}</code>
                                        </td>
                                        <td className="ec-voice-language" role="cell">
                                          {voice.language || "未提供语言"}
                                        </td>
                                        <td className="ec-voice-capabilities" role="cell">
                                          {voice.supports_synthesize ? "支持合成" : "不支持合成"} ·{" "}
                                          {voice.supports_duplex ? "支持双工" : "不支持双工"}
                                        </td>
                                        <td className="ec-voice-availability" role="cell">
                                          {voice.available_on_instance ? "本实例可用" : "本实例不可用"}
                                        </td>
                                        <td className="ec-voice-actions" role="cell">
                                          <Button variant="ghost" onClick={() => void copyId(voice.voice_id)}>
                                            复制 ID
                                          </Button>
                                          <Button variant="ghost" className="ec-voice-preview" disabled title="当前不支持音色试听">
                                            试听
                                          </Button>
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              ) : (
                                <p>{voices.data?.items.length ? "没有符合条件的音色。" : "引擎未报告预设音色。"}</p>
                              ))}
                          </>
                        )}
                      </>
                    ),
                  },
                ]
              : []),
            ...(item.kind === "asr" ? [{
              value: "soft-prompts",
              label: "软提示词",
              content: <SoftPromptDirectory key={item.id + ":" + item.revision} api={api} engine={item} blocked={blocked} />,
            }] : []),
            {
              value: "references",
              label: "引用关系",
              content: (
                <section className="ec-reference-view">
                  <header>
                    {usage.data && !usage.isError && <span>{(usage.data.references ?? []).length} 个引用</span>}
                    <Button disabled={usage.isFetching} onClick={() => void usage.refetch()}>
                      刷新引用
                    </Button>
                  </header>
                  <div className="ec-reference-content">
                    {references}
                    <p>工作流与智能体的引用会显示在此处；管理操作会先检查引用。</p>
                  </div>
                </section>
              ),
            },
          ]}
        />
        {copyState && (
          <Toast
            open
            title={copyState}
            onOpenChange={(open) => {
              if (!open) setCopyState("");
            }}
          />
        )}
      </div>
      <Button variant="ghost" className="ec-detail-refresh" disabled={busy || engine.isFetching || missing} onClick={refresh}>
        刷新详情
      </Button>
    </section>
  );
}

interface DisableProps { api: AudioHarnessApi; engine: EngineAsset; busy: boolean; onConfirm: () => Promise<void>; onClose: () => void; }
export function EngineDisableDialog({ api, engine, busy, onConfirm, onClose }: DisableProps) {
  const usage = useQuery({ queryKey: ["engine-console-lifecycle-usage", engine.id, "disable"], queryFn: ({ signal }) => api.getEngineUsage(engine.id, signal), retry: false, refetchOnMount: "always" });
  const [failure, setFailure] = useState<string | null>(null);
  const referenced = Boolean(usage.data?.references?.length);
  const blocked = busy || usage.isFetching || usage.isError || !usage.data || referenced;
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      busy={busy}
      title={referenced ? "当前不能停用引擎" : "停用引擎？"}
      description={
        referenced
          ? `“${engine.name}”仍被以下处理链引用，请先解除引用。`
          : `停用“${engine.name}”后将停止健康探测，也不能再绑定到新配置。`
      }
    >
      {usage.isFetching && <Loading label="正在检查引用…" />}
      {usage.isError && (
        <div className="alert alert-error" role="alert">
          <p>引用读取失败：{errorMessage(usage.error)}</p>
          <Button disabled={usage.isFetching} onClick={() => void usage.refetch()}>
            重试引用读取
          </Button>
        </div>
      )}
      {referenced && (
        <ul>
          {usage.data?.references?.map((reference) => (
            <li key={reference}>{reference}</li>
          ))}
        </ul>
      )}
      {failure && (
        <p className="alert alert-error" role="alert">
          {failure}
        </p>
      )}
      <div className="panel-actions">
        <Button onClick={onClose} disabled={busy}>
          {referenced ? "知道了" : "取消"}
        </Button>
        {!referenced && (
          <Button
            variant="ghost"
            data-tone="danger"
            disabled={blocked}
            onClick={async () => {
              setFailure(null);
              try {
                await onConfirm();
              } catch (reason) {
                setFailure(errorMessage(reason, "引擎停用失败，请重试。"));
              }
            }}
          >
            {busy ? "正在处理…" : "确认停用"}
          </Button>
        )}
      </div>
    </Dialog>
  );
}
