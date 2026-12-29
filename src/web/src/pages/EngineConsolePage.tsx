import { Button, Dropdown, IconButton, Loading, SearchInput, Toast, ViewSwitcher } from "@eacsu/mina-ui";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import type { AudioHarnessApi, EngineAsset, EngineKind, EngineWritePayload } from "../api/types";
import { errorMessage } from "../api/client";
import { EngineEditor } from "../features/engines/EngineEditor";
import { EngineDetails, EngineDisableDialog } from "../features/engines/EngineDetails";
import { EngineCatalogTransfer } from "../features/engines/EngineCatalogTransfer";
import { RowDeleteMenu } from "../components/RowDeleteMenu";
import { engineDetailHref } from "../features/engines/engineLocation";
import { checkDateLabel, healthGroup, protocolLabel, healthLabels, kindMeta, readCatalog, statusLabel } from "../features/engines/model";
import type { HealthFilter, ProbeIssue } from "../features/engines/model";
import "../features/engines/console.css";

import { ChoiceField } from "../components/ChoiceField";

interface Props { api: AudioHarnessApi; refreshVersion: number; }
interface EngineListSnapshot {
  query: string;
  kind: EngineKind | "all";
  health: HealthFilter;
  sort: string;
  firstIndex: number;
  pageScrollTop: number;
  trigger?: string;
}
const EMPTY: EngineAsset[] = [];
const catalogKey = ["engine-console-list"];
type ProbeState = "checking" | ProbeIssue;
const probeReadFailure = { label: "检测结果读取失败", reason: "检测已结束，未能读取最新结果。" };
const capabilityTabs = ["all", "vad", "asr", "llm", "tts", "embedding", "diarization", "denoise"] as const;

function EngineKindIcon({ kind }: { kind: EngineKind }) {
  return <span className={`ec-kind-icon ec-icon-${kind}`} aria-hidden="true" />;
}

const compactKinds: Partial<Record<EngineKind, string>> = { asr: "ASR", vad: "VAD", llm: "Responses", tts: "TTS", embedding: "音频向量" };

function pageScroller() {
  return document.scrollingElement ?? document.documentElement;
}

export function EngineConsolePage({ api, refreshVersion }: Props) {
  const { engineId } = useParams();
  const { search, state } = useLocation();
  const listSnapshot = (state as { engineList?: EngineListSnapshot } | null)?.engineList;
  const navigate = useNavigate();
  const client = useQueryClient();
  const catalog = useQuery({ queryKey: catalogKey, queryFn: ({ signal }) => readCatalog(api, signal), enabled: !engineId, retry: false });
  const refetchCatalog = catalog.refetch;
  const previousRefresh = useRef(refreshVersion);
  useEffect(() => {
    if (previousRefresh.current === refreshVersion) return;
    previousRefresh.current = refreshVersion;
    if (engineId) void client.invalidateQueries({ queryKey: ["engine-console-detail", engineId] });
    else void refetchCatalog();
  }, [client, engineId, refreshVersion, refetchCatalog]);
  const items = catalog.data ?? EMPTY;
  const [query, setQuery] = useState(listSnapshot?.query ?? "");
  const [kind, setKind] = useState<EngineKind | "all">(listSnapshot?.kind ?? "all");
  const [health, setHealth] = useState<HealthFilter>(listSnapshot?.health ?? "all");
  const [sort, setSort] = useState(listSnapshot?.sort ?? "attention");
  const [firstIndex, setFirstIndex] = useState(listSnapshot?.firstIndex ?? 0);
  const [pageSize, setPageSize] = useState(8);
  const setPage = (page: number) => setFirstIndex((page - 1) * pageSize);
  const [editing, setEditing] = useState<EngineAsset | "new" | null>(null);
  const [disabling, setDisabling] = useState<EngineAsset | null>(null);
  const [transfer, setTransfer] = useState<"import" | "export" | null>(null);
  const [pending, setPending] = useState<Set<string>>(() => new Set());
  const locks = useRef(new Set<string>());
  const batchLock = useRef(false);
  const [batch, setBatch] = useState(false);
  const [probes, setProbes] = useState<Record<string, ProbeState>>({});
  const [messages, setMessages] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const editorOrigin = useRef<HTMLElement | null>(null);
  const lifecycleOrigin = useRef<HTMLElement | null>(null);
  const [actionsTrigger, setActionsTrigger] = useState<HTMLButtonElement | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const table = useRef<HTMLTableElement>(null);
  const restoreList = useRef<EngineListSnapshot | undefined>(undefined);
  useLayoutEffect(() => {
    if (engineId) restoreList.current = listSnapshot;
    pageScroller().scrollTop = 0;
  }, [engineId, listSnapshot]);
  useLayoutEffect(() => {
    const snapshot = restoreList.current;
    if (engineId || !snapshot || !catalog.data) return;
    restoreList.current = undefined;
    pageScroller().scrollTop = snapshot.pageScrollTop;
    const target = Array.from(table.current?.querySelectorAll("a") ?? []).find(link => link.getAttribute("href") === snapshot.trigger);
    (target ?? headingRef.current)?.focus({ preventScroll: true });
  }, [catalog.data, engineId, listSnapshot]);
  const upsert = useCallback((item: EngineAsset) => {
    client.setQueryData<EngineAsset[]>(catalogKey, previous => {
      return previous?.some(value => value.id === item.id) ? previous.map(value => value.id === item.id ? item : value) : previous && [...previous, item];
    });
  }, [client]);
  const openDetails = (href: string, trigger?: string) => {
    const snapshot: EngineListSnapshot = {
      query, kind, health, sort, firstIndex, pageScrollTop: pageScroller().scrollTop, trigger,
    };
    void navigate(href, { state: { engineList: snapshot } });
  };
  const followDetail = (event: MouseEvent<HTMLAnchorElement>, href: string) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.altKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    openDetails(href, href);
  };
  const returnToList = () => {
    if (listSnapshot) void navigate(-1);
    else void navigate("/engines", { replace: true });
  };
  const persist = (item: EngineAsset) => { upsert(item); client.setQueryData(["engine-console-detail", item.id], item); };
  const run = async <T,>(id: string, job: () => Promise<T>): Promise<T> => {
    if (batchLock.current || locks.current.has(id)) throw new Error("该引擎正在处理，请稍后再试。");
    locks.current.add(id); setPending(new Set(locks.current));
    try {
      await client.cancelQueries({ queryKey: catalogKey, exact: true });
      await client.cancelQueries({ queryKey: ["engine-console-detail", id], exact: true });
      return await job();
    }
    finally { locks.current.delete(id); setPending(new Set(locks.current)); }
  };
  const updateProbes = (ids: Iterable<string>, resolve: (id: string) => ProbeState | undefined) => {
    setProbes(current => {
      const next = { ...current };
      for (const id of ids) {
        const state = resolve(id);
        if (state) next[id] = state;
        else delete next[id];
      }
      return next;
    });
  };
  const probe = async (item: EngineAsset) => {
    if (batchLock.current || locks.current.has(item.id)) return;
    const ids = [item.id];
    let issue: ProbeIssue | undefined;
    updateProbes(ids, () => "checking");
    try {
      await run(item.id, async () => {
        const result = await api.probeEngine(item.id);
        if (result.outcome === "stale") issue = { label: "配置已变更", reason: result.message ?? "检测期间配置已变更，结果未写入。" };
        try {
          const latest = await api.getEngine(item.id);
          await Promise.all([
            client.cancelQueries({ queryKey: catalogKey, exact: true }),
            client.cancelQueries({ queryKey: ["engine-console-detail", item.id], exact: true }),
          ]);
          persist(latest);
        } catch (reason) {
          issue ??= { ...probeReadFailure, reason: errorMessage(reason, probeReadFailure.reason) };
        }
      });
    } catch (reason) {
      issue = { label: "检测请求失败", reason: errorMessage(reason, "引擎复检请求失败，请重试。") };
    } finally {
      updateProbes(ids, () => issue);
    }
  };
  const probeAll = async () => {
    if (batchLock.current || locks.current.size) return;
    const ids = new Set(items.filter(item => item.enabled).map(item => item.id));
    if (!ids.size) return;
    const issues = new Map<string, ProbeIssue>();
    batchLock.current = true; setBatch(true); setNotice(null);
    updateProbes(ids, () => "checking");
    try {
      await client.cancelQueries({ queryKey: catalogKey, exact: true });
      const { results } = await api.validateEngines();
      const resultIds = new Set(results.map(result => result.engine_id));
      for (const result of results) {
        ids.add(result.engine_id);
        if (result.outcome === "stale") issues.set(result.engine_id, { label: "配置已变更", reason: result.message ?? "检测期间配置已变更，结果未写入。" });
      }
      if (resultIds.size) {
        try {
          const latest = await readCatalog(api, new AbortController().signal);
          const updates = new Map(latest.filter(item => resultIds.has(item.id)).map(item => [item.id, item]));
          await Promise.all([
            client.cancelQueries({ queryKey: catalogKey, exact: true }),
            client.cancelQueries({ queryKey: ["engine-console-detail"] }),
          ]);
          client.setQueryData<EngineAsset[]>(catalogKey, previous => previous?.map(item => updates.get(item.id) ?? item));
          for (const [id, item] of updates) client.setQueryData(["engine-console-detail", id], item);
          for (const id of resultIds) if (!updates.has(id) && !issues.has(id)) issues.set(id, probeReadFailure);
        } catch (reason) {
          for (const id of resultIds) if (!issues.has(id)) issues.set(id, { ...probeReadFailure, reason: errorMessage(reason, probeReadFailure.reason) });
        }
      }
    } catch (reason) {
      for (const id of ids) issues.set(id, { label: "检测请求失败", reason: errorMessage(reason, "全部复检请求失败，请重试。") });
    } finally {
      updateProbes(ids, id => issues.get(id));
      batchLock.current = false;
      setBatch(false);
    }
  };
  const save = (payload: EngineWritePayload | Partial<EngineWritePayload>) => run(editing && editing !== "new" ? editing.id : "new", async () => {
    const item = editing && editing !== "new" ? await api.updateEngine(editing.id, payload) : await api.createEngine(payload as EngineWritePayload);
    persist(item);
    if (editing === "new") void client.invalidateQueries({ queryKey: catalogKey, exact: true });
    return item;
  });
  const restoreFocus = (target: HTMLElement | null) => {
    requestAnimationFrame(() => {
      // A quick follow-up action may already have moved focus or opened another drawer.
      const active = document.activeElement;
      if (active && active !== document.body && active !== document.documentElement && active !== target) return;
      if (target?.isConnected && !(target as HTMLButtonElement).disabled) target.focus();
      else if (target?.getAttribute("aria-label")) {
        const label = target.getAttribute("aria-label");
        const replacement = Array.from(document.querySelectorAll<HTMLButtonElement>(".ec-console button[aria-label]")).find(button => button.getAttribute("aria-label") === label);
        (replacement ?? headingRef.current)?.focus();
      } else headingRef.current?.focus();
    });
  };
  const openEdit = (item: EngineAsset) => { editorOrigin.current = document.activeElement as HTMLElement; setEditing(item); };
  const finishImport = (count: number, skippedBuiltin: number) => {
    setNotice(`已导入 ${count} 个引擎。${skippedBuiltin > 0 ? `已跳过 ${skippedBuiltin} 个旧 Dummy 条目，可在工作流节点中选择内置执行方式。` : ""}`);
    void client.invalidateQueries({ queryKey: catalogKey, exact: true });
    void client.invalidateQueries({ queryKey: ["workflow-workbench"] });
  };
  const changeLifecycle = async (item: EngineAsset, action: "enable" | "disable") => {
    if (action === "disable") {
      lifecycleOrigin.current = document.activeElement as HTMLElement | null;
      setDisabling(item);
      return;
    }
    try { await run(item.id, async () => { persist(await api.updateEngine(item.id, { enabled: true })); setMessages(current => ({ ...current, [item.id]: "引擎已启用，等待实际健康探测。" })); }); }
    catch (reason) { setMessages(current => ({ ...current, [item.id]: errorMessage(reason, "引擎启用失败。") })); }
  };
  const confirmDisable = async () => {
    if (!disabling) return;
    await run(disabling.id, async () => {
      persist(await api.updateEngine(disabling.id, { enabled: false }));
      setMessages(current => ({ ...current, [disabling.id]: "引擎已停用。" }));
      setDisabling(null);
    });
  };
  const remove = async (item: EngineAsset) => {
    setDeleteError(null);
    setNotice(null);
    await run(item.id, async () => {
      await api.deleteEngine(item.id);
      await client.cancelQueries({ queryKey: catalogKey, exact: true });
      client.setQueryData<EngineAsset[]>(catalogKey, previous => previous?.filter(value => value.id !== item.id));
      client.removeQueries({ queryKey: ["engine-console-detail", item.id], exact: true });
      client.removeQueries({ queryKey: ["engine-console-usage", item.id], exact: true });
      void client.invalidateQueries({ queryKey: catalogKey, exact: true });
      void client.invalidateQueries({ queryKey: ["workflow-workbench"] });
      if (currentPage > 1 && visible.length === 1) setPage(currentPage - 1);
      setNotice(`已删除 ${item.name}。`);
    });
  };
  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    const values = items.filter(item => (kind === "all" || item.kind === kind) && (health === "all" || healthGroup(item) === health) && `${item.name} ${item.slug} ${item.target}`.toLocaleLowerCase().includes(needle));
    if (sort === "attention") values.sort((a, b) => Number(healthGroup(b) === "unhealthy") - Number(healthGroup(a) === "unhealthy") || Number(a.enabled === false) - Number(b.enabled === false));
    if (sort === "name") values.sort((a, b) => a.name.localeCompare(b.name, "zh-CN") || a.id.localeCompare(b.id));
    if (sort === "updated") values.sort((a, b) => b.updated_at.localeCompare(a.updated_at) || a.id.localeCompare(b.id));
    return values;
  }, [items, kind, health, query, sort]);
  const showTable = !engineId && filtered.length > 0;
  useLayoutEffect(() => {
    const element = table.current;
    const area = element?.parentElement;
    if (!showTable || !element || !area) return;
    // 工具栏和页脚先参与布局，再按表格剩余空间容纳的完整行数分页。
    const measure = () => {
      const rowHeight = element.tBodies[0]?.rows[0]?.getBoundingClientRect().height;
      if (!rowHeight || !area.clientHeight) return;
      const available = area.clientHeight - (element.tHead?.offsetHeight ?? 0) - 1;
      setPageSize(Math.max(1, Math.floor(available / rowHeight)));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(area);
    observer.observe(element);
    return () => observer.disconnect();
  }, [showTable]);
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(Math.floor(firstIndex / pageSize) + 1, pages);
  const start = (currentPage - 1) * pageSize;
  const visible = filtered.slice(start, start + pageSize);
  const resetFilters = (status: HealthFilter) => {
    setQuery(""); setKind("all"); setHealth(status); setPage(1);
  };
  const clear = () => resetFilters("all");
  const counts = useMemo(() => {
    const byKind: Partial<Record<EngineKind, number>> = {};
    let unhealthy = 0;
    for (const item of items) {
      byKind[item.kind] = (byKind[item.kind] ?? 0) + 1;
      if (healthGroup(item) === "unhealthy") unhealthy += 1;
    }
    return { byKind, unhealthy };
  }, [items]);
  const countsReady = Boolean(catalog.data) && !catalog.isError && !catalog.isPlaceholderData;
  const initialTab = new URLSearchParams(search).get("tab") === "references" ? "references" : "diagnosis";
  const activeProbe = engineId ? probes[engineId] : undefined;
  return (
    <main className={`workspace-page ec-console${engineId ? " ec-detail" : " ec-list"}`}>
      {!engineId && (
        <>
          <header className="page-heading">
            <h1 ref={headingRef} tabIndex={-1}>
              推理引擎
            </h1>
            <div className="ec-page-actions">
              <Dropdown
                label="引擎列表操作"
                surface="solid"
                trigger={
                  <IconButton label="更多操作" ref={setActionsTrigger}>
                    ⋯
                  </IconButton>
                }
                items={[
                  { id: "import", label: "导入 JSON", disabled: batch || pending.size > 0, onSelect: () => setTransfer("import") },
                  { id: "export", label: "导出 JSON", onSelect: () => setTransfer("export") },
                  {
                    id: "refresh",
                    label: catalog.isFetching && catalog.data ? "刷新中…" : "刷新列表",
                    disabled: catalog.isFetching || batch || pending.size > 0,
                    onSelect: () => void catalog.refetch(),
                  },
                  {
                    id: "probe",
                    label: batch ? "全部复检中…" : "复检全部已启用引擎",
                    disabled: catalog.isFetching || batch || pending.size > 0 || !items.some((item) => item.enabled),
                    onSelect: () => void probeAll(),
                  },
                ]}
              />
              <Button
                variant="primary"
                disabled={batch || catalog.isFetching}
                onClick={() => {
                  editorOrigin.current = document.activeElement as HTMLElement;
                  setEditing("new");
                }}
              >
                注册引擎
              </Button>
            </div>
          </header>
          {catalog.isError && (
            <div className="alert alert-error" role="alert">
              {errorMessage(catalog.error, "引擎列表读取失败。")}
              {catalog.data && <p>当前显示上次读取的目录，统计暂不可用。</p>}
              <Button disabled={catalog.isFetching || batch || pending.size > 0} onClick={() => void catalog.refetch()}>
                重新加载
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
          {notice && (
            <Toast
              open
              title={notice}
              tone="success"
              onOpenChange={(open) => {
                if (!open) setNotice(null);
              }}
            />
          )}
          <div className="ec-capabilities">
            <div className="ec-capability-tabs">
              <ViewSwitcher
                label="引擎能力"
                value={kind}
                onValueChange={(value) => {
                  setKind(value as typeof kind);
                  setPage(1);
                }}
                items={capabilityTabs.map(value => ({
                  value,
                  label: value === "all" ? "全部" : kindMeta[value].label,
                  badge: (
                    <>
                      {value !== "all" && <EngineKindIcon kind={value} />}
                      <strong>{countsReady ? (value === "all" ? items.length : (counts.byKind[value] ?? 0)) : "—"}</strong>
                    </>
                  ),
                }))}
              />
            </div>
            {countsReady && counts.unhealthy > 0 && (
              <Button variant="ghost" type="button" className="ec-unhealthy-shortcut" onClick={() => resetFilters("unhealthy")}>
                {counts.unhealthy} 个异常引擎 <span aria-hidden="true">→</span>
              </Button>
            )}
          </div>
          <section className="ec-filters" aria-label="引擎筛选">
            <SearchInput
              aria-label="搜索引擎"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setPage(1);
              }}
              placeholder="搜索名称、Slug 或地址"
            />
            <ChoiceField
              label="引擎状态"
              hideLabel
              value={health}
              options={Object.entries(healthLabels).map(([value, label]) => ({ value, label }))}
              onValueChange={(next) => {
                setHealth(next as HealthFilter);
                setPage(1);
              }}
            />
            <ChoiceField
              label="排序"
              hideLabel
              value={sort}
              options={[
                { value: "attention", label: "异常优先" },
                { value: "created", label: "创建顺序" },
                { value: "name", label: "名称" },
                { value: "updated", label: "最近更新" },
              ]}
              onValueChange={(next) => {
                setSort(next);
                setPage(1);
              }}
            />
            {(query || kind !== "all" || health !== "all") && (
              <Button variant="ghost" className="ec-clear-filters" onClick={clear}>
                清空筛选
              </Button>
            )}
            {catalog.data && (
              <p className="ec-result-count" aria-live="polite">
                {countsReady
                  ? `${filtered.length} 个引擎`
                  : "上次读取的引擎目录"}
                {catalog.isFetching && " · 正在刷新"}
              </p>
            )}
          </section>
          {catalog.isPending ? (
            <Loading label="正在加载引擎…" />
          ) : !catalog.data ? (
            <div className="empty-state">引擎列表暂时无法读取，请重新加载。</div>
          ) : items.length === 0 ? (
            <div className="empty-state">
              <strong>尚未注册引擎</strong>
              <p>先注册连接地址，再复检实际连通性。</p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="empty-state">
              <strong>没有符合条件的引擎</strong>
              <Button onClick={clear}>清空筛选</Button>
            </div>
          ) : (
            <>
              <div className="ec-records">
                <table className="ec-table" aria-label="引擎列表" ref={table}>
                  <colgroup>
                    <col />
                    <col />
                    <col />
                    <col />
                    <col />
                    <col />
                  </colgroup>
                  <thead>
                    <tr>
                      <th scope="col">服务实例</th>
                      <th scope="col">处理能力</th>
                      <th scope="col" className="ec-address">
                        连接 / 接口
                      </th>
                      <th scope="col">最近检查结果</th>
                      <th scope="col">引用</th>
                      <th scope="col">操作</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((item) => {
                      const activity = probes[item.id];
                      const checking = activity === "checking";
                      const status = !item.enabled ? "disabled" : checking ? "checking" : activity ? "unhealthy" : item.status;
                      const label = !item.enabled ? statusLabel(item) : checking ? "检测中" : (activity?.label ?? statusLabel(item));
                      const compactKind = compactKinds[item.kind];
                      return (
                        <tr key={item.id}>
                          <td>
                            <Link
                              className="ec-name"
                              aria-label={item.name}
                              title={item.name}
                              to={engineDetailHref(item.id)}
                              onClick={(event) => followDetail(event, engineDetailHref(item.id))}
                            >
                              <EngineKindIcon kind={item.kind} />
                              <span>
                                <strong>{item.name}</strong>
                                <small title={item.slug}>{item.slug}</small>
                              </span>
                            </Link>
                          </td>
                          <td className="ec-kind">
                            {compactKind ? (
                              <>
                                <span className="ec-capability-long">{kindMeta[item.kind].label}</span>
                                <span className="ec-capability-short">{compactKind}</span>
                              </>
                            ) : (
                              kindMeta[item.kind].label
                            )}
                          </td>
                          <td className="ec-address">
                            <code title={item.target}>{item.target}</code>
                            <small>
                              {protocolLabel(item.protocol)} · {item.api}
                            </small>
                          </td>
                          <td className="ec-status" aria-busy={checking}>
                            <span className={`status-chip engine-${status}`}>{label}</span>
                            <small>
                              {!item.enabled ? (
                                "未参与检查"
                              ) : item.status_observed_at ? (
                                <time dateTime={item.status_observed_at}>{checkDateLabel(item.status_observed_at)}</time>
                              ) : (
                                checkDateLabel(null)
                              )}
                            </small>
                          </td>
                          <td className="ec-row-references">
                            <Link
                              className="mi-button mi-ghost"
                              aria-label={`查看 ${item.name} 引用`}
                              to={engineDetailHref(item.id, "references")}
                              onClick={(event) => followDetail(event, engineDetailHref(item.id, "references"))}
                            >
                              查看
                            </Link>
                          </td>
                          <td className="ec-row-actions">
                            <div className="ec-row-action-buttons">
                              <Button
                                variant="ghost"
                                aria-label={`编辑 ${item.name}`}
                                disabled={batch || pending.has(item.id)}
                                onClick={() => openEdit(item)}
                              >
                                编辑
                              </Button>
                              <Button
                                variant="ghost"
                                aria-label={`复检 ${item.name}`}
                                disabled={batch || pending.has(item.id) || !item.enabled}
                                title={!item.enabled ? "引擎已停用，无法复检" : undefined}
                                onClick={() => void probe(item)}
                              >
                                复检
                              </Button>
                              <RowDeleteMenu
                                name={item.name}
                                disabled={batch || pending.has(item.id)}
                                listHeading={headingRef}
                                onDelete={() => remove(item)}
                                onError={setDeleteError}
                              />
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <footer className="ec-table-footer">
                <span aria-live="polite">{start + 1}–{start + visible.length} / {filtered.length} 个服务实例</span>
                {pages > 1 && (
                  <nav className="ec-pagination" aria-label="引擎分页">
                    <Button variant="ghost" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>
                      上一页
                    </Button>
                    <ChoiceField
                      label="跳转页码"
                      hideLabel
                      value={String(currentPage)}
                      onValueChange={value => setPage(Number(value))}
                      options={Array.from({ length: pages }, (_, i) => ({ value: String(i + 1), label: `${i + 1} / ${pages}` }))}
                    />
                    <Button variant="ghost" disabled={currentPage === pages} onClick={() => setPage(currentPage + 1)}>
                      下一页
                    </Button>
                  </nav>
                )}
              </footer>
            </>
          )}
        </>
      )}
      {engineId && (
        <EngineDetails
          key={`detail:${engineId}:${initialTab}`}
          api={api}
          engineId={engineId}
          initial={items.find((item) => item.id === engineId)}
          initialTab={initialTab}
          busy={batch || pending.has(engineId)}
          probing={activeProbe === "checking"}
          probeIssue={typeof activeProbe === "object" ? activeProbe : undefined}
          message={messages[engineId]}
          onUpdated={upsert}
          onEdit={openEdit}
          onProbe={(item) => void probe(item)}
          onLifecycle={(item, action) => void changeLifecycle(item, action)}
          onClose={returnToList}
        />
      )}
      {editing && (
        <EngineEditor
          key={`editor:${editing === "new" ? "new" : editing.id}`}
          engine={editing === "new" ? null : editing}
          initialKind={kind === "all" ? "asr" : kind}
          blocked={batch}
          onSave={save}
          onSaved={(item, withProbe) => {
            setEditing(null);
            restoreFocus(editorOrigin.current);
            setNotice(`已保存 ${item.name}。`);
            if (withProbe) void probe(item);
          }}
          onClose={() => {
            setEditing(null);
            restoreFocus(editorOrigin.current);
          }}
        />
      )}
      {disabling && (
        <EngineDisableDialog
          key={disabling.id}
          api={api}
          engine={disabling}
          busy={pending.has(disabling.id)}
          onConfirm={confirmDisable}
          onClose={() => {
            setDisabling(null);
            restoreFocus(lifecycleOrigin.current);
          }}
        />
      )}
      {transfer && (
        <EngineCatalogTransfer
          mode={transfer}
          api={api}
          returnFocusTo={actionsTrigger}
          onClose={() => setTransfer(null)}
          onImported={finishImport}
        />
      )}
    </main>
  );
}
