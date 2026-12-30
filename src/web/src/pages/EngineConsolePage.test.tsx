import { WorkspaceTheme } from "../components/WorkspaceTheme";
import { choose, openChoices } from "../test/select";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import { ApiError } from "../api/client";
import type { AudioHarnessApi, EngineAsset, EngineKind, EngineTransferDocument, EngineWritePayload } from "../api/types";
import { EngineConsolePage } from "./EngineConsolePage";
import { kindMeta, kinds } from "../features/engines/model";

// Layout and safe-area CSS are verified in Chromium; jsdom cannot resolve dvh/env math.
vi.mock("../features/engines/console.css", () => ({}));

const asset: EngineAsset = {
  id: "asr-1", slug: "asr-main", name: "主 ASR", kind: "asr", api: "ux_speech", protocol: "grpc", target: "localhost:50051",
  connect_timeout_seconds: 10, request_timeout_seconds: null, credential_env: null, api_key: null, enabled: true, status: "healthy", image: null,
  description: null, status_basis: "人工连通性校验通过", status_observed_at: "2026-10-01T00:00:00Z", last_success_at: null, probe_latency_ms: 12,
  consecutive_failures: 0, next_probe_at: null, source: null, details: { opaque_extension: { preserved: true } }, revision: 1,
  created_at: "2026-10-01T00:00:00Z", updated_at: "2026-10-01T00:00:00Z",
};
const transferDocument: EngineTransferDocument = {
  format: "audio-harness.engine-catalog", version: 1,
  engines: [{ slug: "migrated-asr", name: "迁移的 ASR", kind: "asr", api: "ux_speech", protocol: "grpc", target: "asr.internal:50051", connect_timeout_seconds: 10, enabled: true }],
};
function fixture(initial: EngineAsset[] = [asset]) {
  let items = initial.map(item => structuredClone(item));
  const api = {
    listEngines: vi.fn(async (filters = { limit: 500, offset: 0 }) => ({ items: items.slice(filters.offset ?? 0, (filters.offset ?? 0) + (filters.limit ?? 500)), total: items.length, limit: filters.limit, offset: filters.offset })),
    getEngine: vi.fn(async (id: string) => { const item = items.find(value => value.id === id); if (!item) throw new ApiError(404, "missing", "不存在"); return structuredClone(item); }),
    createEngine: vi.fn(async (payload: EngineWritePayload) => { const item = { ...asset, ...payload, id: `new-${items.length}`, status: "unknown" as const }; items.push(item); return item; }),
    updateEngine: vi.fn(async (id: string, payload: Partial<EngineWritePayload>) => { items = items.map(item => item.id === id ? { ...item, ...payload } : item); return items.find(item => item.id === id)!; }),
    deleteEngine: vi.fn(async (id: string) => { items = items.filter(item => item.id !== id); }),
    exportEngineCatalog: vi.fn<(includeKeys: boolean) => Promise<Blob>>(async () => new Blob([JSON.stringify(transferDocument)])),
    importEngineCatalog: vi.fn(async (json: string) => {
      const { engines } = JSON.parse(json) as EngineTransferDocument;
      items.push(...engines.map(entry => ({ ...asset, ...entry, id: `imported-${entry.slug}`, status: "unknown" as const })));
      return { imported: engines.length };
    }),
    probeEngine: vi.fn(async (id: string) => ({ engine_id: id, name: asset.name, revision: 1, outcome: "passed", message: null as string | null, latency_ms: 12 })),
    validateEngines: vi.fn(async () => ({ results: items.filter(item => item.enabled).map(item => ({ engine_id: item.id, name: item.name, revision: 1, outcome: "passed" })) })),
    getEngineUsage: vi.fn(async (id: string) => ({ engine_id: id, references: [] as string[] })),
    listEngineModels: vi.fn(async () => ({ engine_id: asset.id, engine_revision: 1, items: ["model-a", "model-b"] })),
    listEnginePresetVoices: vi.fn(async () => ({ engine_id: asset.id, engine_revision: 1, serving_mode: "preset", items: [{ voice_id: "cherry", name: "Cherry", language: "zh", supports_synthesize: true, supports_duplex: false, available_on_instance: true }] })),
  };
  return { api, typed: api as unknown as AudioHarnessApi };
}
function setup(api: AudioHarnessApi, initialPath = "/engines") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  const router = createMemoryRouter([{ path: "/engines/:engineId?", element: <EngineConsolePage api={api} refreshVersion={0} /> }, { path: "/else", element: <h1>其他页面</h1> }], { initialEntries: [initialPath] });
  render(<WorkspaceTheme><QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider></WorkspaceTheme>);
  return { router, client };
}
async function cardAction(action: string, name = asset.name) {
  const trigger = await screen.findByRole("button", { name: name + "的更多操作" });
  fireEvent.keyDown(trigger, { key: "Enter" });
  return screen.findByRole("menuitem", { name: action });
}
async function edit(name = asset.name) {
  fireEvent.click(await cardAction("编辑", name));
  return screen.getByRole("dialog", { name: "编辑 " + name });
}
async function details(name = asset.name) {
  fireEvent.click(await screen.findByRole("link", { name }));
  const dialog = screen.getByRole("region", { name: "引擎详情" });
  await waitFor(() => expect(within(dialog).getByRole("button", { name: "编辑配置" })).toBeEnabled());
  return dialog;
}
function fill(dialog: HTMLElement, label: RegExp, value: string) { fireEvent.change(within(dialog).getByLabelText(label), { target: { value } }); }
function listAction(name: string) {
  const trigger = screen.getByRole("button", { name: "更多操作" });
  if (trigger.getAttribute("aria-expanded") === "false") fireEvent.keyDown(trigger, { key: "Enter" });
  return within(screen.getByRole("menu", { name: "更多操作" })).getByRole("menuitem", { name });
}

describe("engine management and diagnostics", () => {
  it("combines status, capability and search while preserving the capability totals", async () => {
    const items = Array.from({ length: 19 }, (_, i) => ({ ...asset, id: `engine-${i}`, name: `引擎 ${i}`, slug: `engine-${i}`, kind: i === 13 ? "tts" as const : "asr" as const, enabled: i < 16, status: i < 12 ? "healthy" as const : i < 16 ? "unhealthy" as const : "disabled" as const }));
    const { typed } = fixture(items); setup(typed);
    await screen.findByText("19 个引擎");
    const capabilities = within(screen.getByRole("group", { name: "引擎能力" }));
    const all = capabilities.getByRole("button", { name: /^全部/ });
    const asr = capabilities.getByRole("button", { name: /^语音识别/ });
    const status = screen.getByRole("combobox", { name: "引擎状态" });
    expect(all).toHaveTextContent("全部19");
    for (const kind of ["vad", "asr", "llm", "tts", "embedding", "diarization", "denoise"]) {
      expect(all.parentElement!.querySelector(`.ec-icon-${kind}`)).toHaveAttribute("aria-hidden", "true");
    }
    expect(asr).toHaveTextContent(/18$/);
    expect(openChoices(status).getAllByRole("option").map(option => option.textContent)).toEqual(["全部状态", "检测通过", "异常", "未探测", "已停用"]);
    fireEvent.keyDown(screen.getByRole("listbox"), { key: "Escape" });
    fireEvent.click(asr);
    choose(status, "异常");
    expect(screen.getByText("3 个引擎")).toBeVisible();
    expect(asr).toHaveTextContent(/18$/);
    fireEvent.change(screen.getByLabelText("搜索引擎"), { target: { value: "engine-12" } });
    expect(screen.getByText("1 个引擎")).toBeVisible();
    const card = screen.getByRole("group", { name: "引擎 12" });
    expect(card.querySelector(".ec-icon-asr")).toBeInTheDocument();
    expect(within(card).getByText("语音识别 · gRPC")).toBeVisible();
    expect(within(card).getByText(asset.target)).toBeVisible();
    expect(within(card).getByText("12 ms")).toBeVisible();
    expect(within(card).getByRole("button", { name: "引擎 12的更多操作" })).toBeEnabled();
    fireEvent.change(screen.getByLabelText("搜索引擎"), { target: { value: "missing" } });
    expect(screen.getByText("0 个引擎")).toBeVisible();
    expect(screen.getByText("没有符合条件的引擎")).toBeVisible();
    fireEvent.click(screen.getAllByRole("button", { name: "清空筛选" })[0]);
    expect(screen.getByText("19 个引擎")).toBeVisible();
    expect(all).toHaveAttribute("aria-pressed", "true");
    expect(status).toHaveTextContent("全部状态");
    choose(screen.getByRole("combobox", { name: "跳转页码" }), "3 / 3");
    expect(screen.getByRole("group", { name: "引擎 18" })).toHaveTextContent("已停用");

    fireEvent.click(asr);
    fireEvent.change(screen.getByLabelText("搜索引擎"), { target: { value: "engine-12" } });
    fireEvent.click(screen.getByRole("button", { name: "4 个异常引擎" }));
    expect(all).toHaveAttribute("aria-pressed", "true");
    expect(status).toHaveTextContent("异常");
    expect(screen.getByLabelText("搜索引擎")).toHaveValue("");
    expect(screen.getByText("4 个引擎")).toBeVisible();
  });
  it("groups both speaker diarization protocols under the same capability", async () => {
    const { typed } = fixture([
      asset,
      { ...asset, id: "speaker-1", name: "批式分离", kind: "diarization", api: "ux_speaker_diarization" },
      { ...asset, id: "speaker-2", name: "流式分离", kind: "diarization", api: "ux_speaker_diarization_duplex" },
    ]);
    setup(typed);
    await screen.findByText("3 个引擎");
    const capabilities = within(screen.getByRole("group", { name: "引擎能力" }));
    const speakers = capabilities.getByRole("button", { name: /^说话人分离/ });
    expect(speakers).toHaveTextContent(/2$/);
    fireEvent.click(speakers);
    expect(speakers).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("2 个引擎")).toBeVisible();
    expect(screen.getByRole("link", { name: "批式分离" })).toBeVisible();
    expect(screen.getByRole("link", { name: "流式分离" })).toBeVisible();
    expect(screen.queryByRole("link", { name: asset.name })).not.toBeInTheDocument();
  });
  it("edits directly and submits only the changed name, preserving runtime state and extensions", async () => {
    const { api, typed } = fixture(); setup(typed);
    const dialog = await edit(); fill(dialog, /^名称/, "新的名称");
    fireEvent.click(within(dialog).getByRole("button", { name: "保存引擎" }));
    await waitFor(() => expect(api.updateEngine).toHaveBeenCalledWith(asset.id, { name: "新的名称" }));
    expect(await screen.findByRole("link", { name: "新的名称" })).toBeVisible();
    expect(api.getEngineUsage).not.toHaveBeenCalled();
  });
  it.each(kinds)("registers %s with its existing API and protocol", async (kind: EngineKind) => {
    const { api, typed } = fixture(); setup(typed);
    await screen.findByRole("link", { name: asset.name });
    fireEvent.click(screen.getByRole("button", { name: "注册引擎" }));
    const dialog = screen.getByRole("dialog", { name: "接入推理服务" });
    choose(within(dialog).getByLabelText("处理能力"), kindMeta[kind as EngineKind].label);
    fill(dialog, /^显示名称/, "Primary Engine");
    fill(dialog, /^服务地址/, kind === "llm" ? "https://example.com/v1" : "localhost:50051");
    if (kind === "llm") {
      fireEvent.click(within(dialog).getByText("描述与高级参数"));
      fill(dialog, /^服务进程环境变量名/, "MODEL_API_KEY");
    }
    fireEvent.click(within(dialog).getByRole("button", { name: "仅保存" }));
    await waitFor(() => expect(api.createEngine).toHaveBeenCalledOnce());
    expect(api.createEngine.mock.calls[0][0]).toMatchObject({ name: "Primary Engine", slug: "primary-engine", kind, api: kindMeta[kind].api, protocol: kindMeta[kind].protocol });
    expect(api.createEngine.mock.calls[0][0]).not.toHaveProperty("label");
    expect(api.probeEngine).not.toHaveBeenCalled();
  });
  it("regenerates an empty registration slug and verifies after saving", async () => {
    const { api, typed } = fixture(); setup(typed);
    await screen.findByRole("link", { name: asset.name });
    fireEvent.click(screen.getByRole("button", { name: "注册引擎" }));
    const dialog = screen.getByRole("dialog", { name: "接入推理服务" });
    expect(within(dialog).getByRole("combobox", { name: "接入接口" })).toHaveTextContent("UxSpeech · gRPC");
    fill(dialog, /^显示名称/, "New ASR");
    fill(dialog, /^Slug/, "");
    fill(dialog, /^服务地址/, "localhost:50051");
    fireEvent.click(within(dialog).getByRole("button", { name: "保存并验证" }));
    await waitFor(() => expect(api.probeEngine).toHaveBeenCalledWith("new-1"));
    expect(api.createEngine).toHaveBeenCalledWith(expect.objectContaining({ slug: "new-asr" }));
    expect(api.createEngine.mock.invocationCallOrder[0]).toBeLessThan(api.probeEngine.mock.invocationCallOrder[0]);
  });
  it("shows required and numeric errors beside fields before sending a request", async () => {
    const { api, typed } = fixture(); setup(typed); const dialog = await edit();
    fill(dialog, /^名称/, "   "); fill(dialog, /^Slug/, "bad--slug");
    fireEvent.click(within(dialog).getByText("描述与高级参数")); fill(dialog, /^连接超时/, "0");
    fireEvent.click(within(dialog).getByRole("button", { name: "保存引擎" }));
    expect(api.updateEngine).not.toHaveBeenCalled();
    expect(within(dialog).getByText("请填写有效的名称。")).toBeVisible();
    expect(within(dialog).getByText("请输入大于 0 的秒数。")).toBeVisible();
    await waitFor(() => expect(within(dialog).getByLabelText(/^名称/)).toHaveFocus());
  });
  it("keeps failed saves in the editor and maps 422 errors to fields", async () => {
    const { api, typed } = fixture(); api.updateEngine.mockRejectedValue(new ApiError(422, "request_validation_failed", "请求参数不合法", [{ loc: ["body", "name"], msg: "名称有误" }]));
    setup(typed); const dialog = await edit(); fill(dialog, /^名称/, "保留输入");
    fireEvent.click(within(dialog).getByRole("button", { name: "保存引擎" }));
    expect(await within(dialog).findByText(/请求参数不合法/)).toHaveAttribute("role", "alert");
    expect(within(dialog).getByText("名称有误")).toBeVisible();
    expect(within(dialog).getByLabelText(/^名称/)).toHaveValue("保留输入");
  });
  it("protects dirty editor closes and route exits, with explicit discard", async () => {
    const { typed } = fixture(); const { router } = setup(typed); const dialog = await edit(); fill(dialog, /^名称/, "草稿");
    fireEvent.click(within(dialog).getByRole("button", { name: "取消" }));
    expect(screen.getByRole("dialog", { name: "还有未保存的修改" })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "继续编辑" }));
    expect(within(dialog).getByLabelText(/^名称/)).toHaveValue("草稿");
    void router.navigate("/else");
    expect(await screen.findByRole("dialog", { name: "还有未保存的修改" })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "放弃并离开" }));
    expect(await screen.findByRole("heading", { name: "其他页面" })).toBeVisible();
  });
  it("keeps a draft across a catalog refresh", async () => {
    const { typed } = fixture(); const { client } = setup(typed); const dialog = await edit(); fill(dialog, /^名称/, "未保存");
    await client.invalidateQueries({ queryKey: ["engine-console-list"] });
    expect(within(dialog).getByLabelText(/^名称/)).toHaveValue("未保存");
  });
  it("saves before probing and keeps the saved configuration after a failed probe", async () => {
    const { api, typed } = fixture(); api.probeEngine.mockRejectedValue(new Error("连接超时")); setup(typed);
    const dialog = await edit(); fill(dialog, /^名称/, "已保存名称");
    fireEvent.click(within(dialog).getByRole("button", { name: "保存并复检" }));
    expect(await screen.findByText("检测请求失败")).toBeVisible();
    expect(api.updateEngine).toHaveBeenCalledWith(asset.id, { name: "已保存名称" });
    expect(api.probeEngine).toHaveBeenCalledOnce();
    expect(screen.getByRole("link", { name: "已保存名称" })).toBeVisible();
    expect(screen.queryByText("连接超时")).not.toBeInTheDocument();
  });
  it.each(["passed", "failed", "stale"])("interprets a %s probe and reloads the latest asset", async outcome => {
    const { api, typed } = fixture([{ ...asset, status: "unknown" }]);
    const latestTime = outcome === "stale" ? asset.status_observed_at : "2026-12-03T12:13:45Z";
    api.probeEngine.mockResolvedValue({ engine_id: asset.id, name: asset.name, revision: 1, outcome, message: "诊断结果", latency_ms: 12 });
    api.getEngine.mockResolvedValueOnce({ ...asset, status: outcome === "failed" ? "unhealthy" : "healthy", status_observed_at: latestTime });
    setup(typed);
    const button = await screen.findByRole("button", { name: asset.name + "的更多操作" });
    fireEvent.click(await cardAction("复检"));
    expect(await within(button.closest<HTMLElement>('[role="group"]')!).findByText(outcome === "passed" ? "检测通过" : outcome === "failed" ? "检测未通过" : "配置已变更")).toBeVisible();
    expect(screen.getByRole("region", { name: "引擎目录" }).querySelector("time")).toHaveAttribute("datetime", latestTime);
    expect(screen.queryByText("诊断结果")).not.toBeInTheDocument();
    await waitFor(() => expect(api.getEngine).toHaveBeenCalledWith(asset.id));
    expect(api.listEngines).toHaveBeenCalledTimes(1);
  });
  it("locks only the probed engine and prevents repeated submissions", async () => {
    const second = { ...asset, id: "other", name: "其他引擎", slug: "other" };
    const { api, typed } = fixture([asset, second]); let finish!: (value: Awaited<ReturnType<typeof api.probeEngine>>) => void;
    api.probeEngine.mockImplementation(() => new Promise(resolve => { finish = resolve; })); setup(typed);
    const button = await screen.findByRole("button", { name: asset.name + "的更多操作" });
    fireEvent.click(await cardAction("复检")); fireEvent.keyDown(button, { key: "Enter" });
    await waitFor(() => expect(api.probeEngine).toHaveBeenCalledOnce());
    expect(within(button.closest<HTMLElement>('[role="group"]')!).getByText("检测中")).toBeVisible();
    const otherCard = screen.getByRole("group", { name: second.name });
    expect(within(otherCard).getByText("检测通过")).toBeVisible();
    expect(screen.getByRole("button", { name: asset.name + "的更多操作" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "其他引擎的更多操作" })).toBeEnabled();
    expect(listAction("复检全部已启用引擎")).toHaveAttribute("aria-disabled", "true");
    finish({ engine_id: asset.id, name: asset.name, revision: 1, outcome: "passed", message: null as string | null, latency_ms: 12 });
    await waitFor(() => expect(button).toBeEnabled());
  });
  it("labels old data when the post-probe reload fails", async () => {
    const { api, typed } = fixture(); api.getEngine.mockRejectedValue(new Error("读取超时")); setup(typed);
    fireEvent.click(await cardAction("复检"));
    expect(await screen.findByText("检测结果读取失败")).toBeVisible();
    expect(screen.getByRole("region", { name: "引擎目录" }).querySelector("time")).toHaveAttribute("datetime", asset.status_observed_at);
    expect(screen.getByRole("link", { name: asset.name })).toBeVisible();
  });
  it("writes batch outcomes into participating cards and prevents writes while checking", async () => {
    const failed = { ...asset, id: "failed", name: "失败引擎" };
    const stale = { ...asset, id: "stale", name: "变更引擎" };
    const disabled = { ...asset, id: "disabled", name: "停用引擎", enabled: false };
    const { api, typed } = fixture([asset, failed, stale, disabled]);
    let finish!: (value: Awaited<ReturnType<typeof api.validateEngines>>) => void;
    api.validateEngines.mockImplementation(() => new Promise(resolve => { finish = resolve; })); setup(typed);
    await screen.findByRole("link", { name: asset.name });
    fireEvent.click(listAction("复检全部已启用引擎"));
    await waitFor(() => expect(api.validateEngines).toHaveBeenCalledOnce());
    expect(screen.getByRole("button", { name: asset.name + "的更多操作" })).toBeDisabled();
    expect(screen.getAllByText("检测中")).toHaveLength(3);
    const cards = within(screen.getByRole("region", { name: "引擎目录" }));
    expect(cards.getByText("已停用")).toBeVisible();
    const latestTime = "2026-12-03T13:00:00Z";
    api.listEngines.mockResolvedValueOnce({
      items: [{ ...asset, status_observed_at: latestTime }, { ...failed, status: "unhealthy", status_observed_at: latestTime }, stale, { ...disabled, name: "外部更新" }],
      total: 4, limit: 500, offset: 0,
    });
    finish({ results: [[asset.id, "passed"], [failed.id, "failed"], [stale.id, "stale"]].map(([id, outcome]) => ({ engine_id: id, name: id, revision: 1, outcome })) });
    expect(await cards.findByText("检测未通过")).toBeVisible();
    expect(cards.getByText("检测通过")).toBeVisible();
    expect(cards.getByText("配置已变更")).toBeVisible();
    expect(screen.getByRole("link", { name: disabled.name })).toBeVisible();
    expect(screen.getByRole("link", { name: asset.name }).closest<HTMLElement>('[role="group"]')!.querySelector("time")).toHaveAttribute("datetime", latestTime);
    expect(screen.queryByText(/全部复检完成/)).not.toBeInTheDocument();
    expect(api.listEngines).toHaveBeenCalledTimes(2);
  });
  it("fits complete card rows and keeps the page when returning from details", async () => {
    const area = vi.spyOn(Element.prototype, "clientHeight", "get").mockReturnValue(340);
    const width = vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(932);
    const card = vi.spyOn(HTMLDivElement.prototype, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 300, 177));
    try {
      const items = Array.from({ length: 7 }, (_, i) => ({ ...asset, id: `engine-${i}`, name: `引擎 ${i}` }));
      const { typed } = fixture(items);
      const { router } = setup(typed);
      expect(await screen.findByText("1–3 / 7 个服务实例")).toBeVisible();
      fireEvent.click(screen.getByRole("button", { name: "下一页" }));
      expect(screen.getByText("4–6 / 7 个服务实例")).toBeVisible();
      await details("引擎 4");
      await router.navigate(-1);
      expect(await screen.findByText("4–6 / 7 个服务实例")).toBeVisible();
      expect(screen.getByRole("link", { name: "引擎 4" })).toHaveFocus();
    } finally {
      card.mockRestore();
      width.mockRestore();
      area.mockRestore();
    }
  });
  it("paginates the full catalog, jumps to a page and searches beyond 500 assets", async () => {
    const many = Array.from({ length: 501 }, (_, i) => ({ ...asset, id: `id-${i}`, slug: `engine-${i}`, name: `引擎 ${i}` }));
    const { api, typed } = fixture(many); setup(typed);
    await screen.findByText("501 个引擎");
    const pages = screen.getByRole("combobox", { name: "跳转页码" });
    expect(pages).toHaveTextContent("1 / 63");
    expect(screen.getByRole("button", { name: "上一页" })).toBeDisabled();
    expect(api.listEngines).toHaveBeenNthCalledWith(2, { limit: 500, offset: 500 }, expect.any(AbortSignal));
    expect(screen.getAllByRole("button", { name: /^引擎 .*的更多操作$/ })).toHaveLength(8);
    fireEvent.click(screen.getByRole("button", { name: "下一页" }));
    expect(pages).toHaveTextContent("2 / 63");
    expect(screen.getByText("9–16 / 501 个服务实例")).toBeVisible();
    choose(pages, "63 / 63");
    expect(screen.getByRole("link", { name: "引擎 500" })).toBeVisible();
    expect(screen.getByRole("button", { name: "下一页" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("搜索引擎"), { target: { value: "  engine-500  " } });
    expect(screen.getByRole("link", { name: "引擎 500" })).toBeVisible();
    expect(screen.queryByRole("link", { name: "引擎 0" })).not.toBeInTheDocument();
  });
  it("does not publish partial catalog statistics when a later page fails", async () => {
    const { api, typed } = fixture(); api.listEngines.mockResolvedValueOnce({ items: [asset], total: 2, limit: 500, offset: 0 }).mockRejectedValue(new Error("第二页读取失败")); setup(typed);
    expect(await screen.findByRole("alert")).toHaveTextContent("第二页读取失败");
    expect(screen.queryByRole("link", { name: asset.name })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^全部/ })).toHaveTextContent("全部—");
  });
  it("gives disabled status priority and disables its probe", async () => {
    const { typed } = fixture([{ ...asset, enabled: false, status: "healthy" }]); setup(typed);
    const card = await screen.findByRole("group", { name: asset.name });
    expect(within(card).getByText("已停用")).toBeVisible();
    expect(within(card).queryByText("12 ms")).not.toBeInTheDocument();
    const probe = await cardAction("复检");
    expect(probe).toHaveAttribute("aria-disabled", "true");
    fireEvent.keyDown(probe, { key: "Escape" });
    choose(screen.getByRole("combobox", { name: "引擎状态" }), "检测通过");
    expect(screen.getByText("0 个引擎")).toBeVisible();
  });
  it("distinguishes failed references from no references and retries", async () => {
    const { api, typed } = fixture(); api.getEngineUsage.mockRejectedValueOnce(new Error("引用读取失败")); setup(typed); const dialog = await details();
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("引用读取失败");
    expect(within(dialog).queryByText("当前没有工作流或智能体引用该引擎。")).not.toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "重试引用读取" }));
    expect(await within(dialog).findByText("当前没有工作流或智能体引用该引擎。")).toBeVisible();
  });
  it("blocks disable when references exist", async () => {
    const { api, typed } = fixture(); api.getEngineUsage.mockResolvedValue({ engine_id: asset.id, references: ["主语音图 草稿"] }); setup(typed); const dialog = await details();
    fireEvent.click(within(dialog).getByRole("button", { name: "停用" }));
    const confirm = await screen.findByRole("dialog", { name: "当前不能停用引擎" });
    expect(within(confirm).getByText("主语音图 草稿")).toBeVisible();
    expect(within(confirm).queryByRole("button", { name: /^确认/ })).not.toBeInTheDocument();
    expect(api.updateEngine).not.toHaveBeenCalled();
  });
  it("displays a reference rejection and allows retry from the same card", async () => {
    const { api, typed } = fixture();
    api.deleteEngine.mockRejectedValueOnce(new ApiError(409, "conflict", "语音智能体草稿正在引用引擎"));
    setup(typed);
    const trigger = await screen.findByRole("button", { name: `${asset.name}的更多操作` });
    fireEvent.keyDown(trigger, { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "删除" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("语音智能体草稿正在引用引擎");
    expect(api.getEngineUsage).not.toHaveBeenCalled();
    expect(screen.getByRole("link", { name: asset.name })).toBeVisible();
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    fireEvent.keyDown(trigger, { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "删除" }));
    expect(await screen.findByText("尚未注册引擎")).toBeVisible();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
  it("dismisses the card menu with Escape and deletes without navigating or losing filters", async () => {
    const { api, typed } = fixture();
    const { router } = setup(typed);
    const trigger = await screen.findByRole("button", { name: `${asset.name}的更多操作` });
    const search = screen.getByRole("searchbox", { name: "搜索引擎" });
    fireEvent.change(search, { target: { value: asset.slug } });
    fireEvent.keyDown(trigger, { key: "Enter" });
    fireEvent.keyDown(await screen.findByRole("menuitem", { name: "删除" }), { key: "Escape" });
    await waitFor(() => expect(trigger).toHaveFocus());
    expect(api.deleteEngine).not.toHaveBeenCalled();

    fireEvent.keyDown(trigger, { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "删除" }));
    expect(await screen.findByText(`已删除 ${asset.name}。`)).toBeVisible();
    expect(api.deleteEngine).toHaveBeenCalledWith(asset.id);
    expect(search).toHaveValue(asset.slug);
    expect(router.state.location.pathname).toBe("/engines");
    expect(screen.queryByRole("link", { name: asset.name })).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("heading", { name: "推理引擎" })).toHaveFocus());
  });
  it("moves to the preceding page after deleting the last card of a later page", async () => {
    const items = Array.from({ length: 9 }, (_, index) => ({ ...asset, id: `engine-${index}`, name: `引擎 ${index}` }));
    const { typed } = fixture(items);
    setup(typed);
    fireEvent.click(await screen.findByRole("button", { name: "下一页" }));
    fireEvent.keyDown(screen.getByRole("button", { name: "引擎 8的更多操作" }), { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "删除" }));
    expect(await screen.findByRole("link", { name: "引擎 0" })).toBeVisible();
    expect(screen.getByText("8 个引擎")).toBeVisible();
    expect(screen.queryByRole("navigation", { name: "引擎分页" })).not.toBeInTheDocument();
  });
  it("groups secondary actions behind the button and closes the menu on Escape and outside click", async () => {
    const { typed } = fixture();
    setup(typed);
    await screen.findByRole("link", { name: asset.name });
    const header = within(screen.getByRole("heading", { name: "推理引擎" }).closest("header")!);
    const trigger = header.getByRole("button", { name: "更多操作" });
    expect(header.getAllByRole("button")).toEqual([trigger, header.getByRole("button", { name: "注册引擎" })]);
    const imported = listAction("导入 JSON");
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("menu")).toHaveTextContent("导入 JSON导出 JSON刷新列表复检全部已启用引擎");
    imported.focus();
    fireEvent.keyDown(imported, { key: "Escape" });
    await waitFor(() => expect(trigger).toHaveFocus());
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    fireEvent.keyDown(trigger, { key: "Enter" });
    await new Promise(resolve => setTimeout(resolve, 0));
    fireEvent.pointerDown(screen.getByRole("searchbox", { name: "搜索引擎" }));
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });
  it("requires an explicit selection to export raw API keys and resets it on reopen", async () => {
    const { api, typed } = fixture();
    const createObjectURL = vi.fn(() => "blob:engines");
    const revokeObjectURL = vi.fn();
    vi.stubGlobal("URL", class extends URL { static createObjectURL = createObjectURL; static revokeObjectURL = revokeObjectURL; });
    const download = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    try {
      setup(typed);
      const trigger = screen.getByRole("button", { name: "更多操作" });
      for (const includeKeys of [true, false]) {
        fireEvent.click(listAction("导出 JSON"));
        const dialog = screen.getByRole("dialog", { name: "导出引擎目录" });
        const keys = within(dialog).getByRole("checkbox", { name: "包含明文 API Key" });
        expect(keys).not.toBeChecked();
        if (includeKeys) {
          fireEvent.click(keys);
          expect(within(dialog).getByRole("status")).toHaveTextContent("文件含有明文密钥");
          expect(api.exportEngineCatalog).not.toHaveBeenCalled();
        }
        fireEvent.click(within(dialog).getByRole("button", { name: "下载 JSON" }));
        await waitFor(() => expect(trigger).toHaveFocus());
        expect(api.exportEngineCatalog).toHaveBeenLastCalledWith(includeKeys);
        expect(download.mock.contexts.at(-1)).toHaveProperty("download", "audio-harness-engines.json");
      }
      expect(createObjectURL).toHaveBeenCalledTimes(2);
      expect(revokeObjectURL).toHaveBeenCalledWith("blob:engines");
    } finally {
      vi.unstubAllGlobals();
      download.mockRestore();
    }
  });
  it("shows import conflicts and field locations and refreshes the catalog after success", async () => {
    const { api, typed } = fixture();
    api.importEngineCatalog
      .mockRejectedValueOnce(new ApiError(409, "revision_conflict", "引擎 Slug 重复: migrated-asr"))
      .mockRejectedValueOnce(new ApiError(422, "engine_import_invalid", "引擎配置不合法", [{ loc: ["body", "engines", 1, "protocol"], msg: "必须使用 grpc 协议" }]));
    setup(typed);
    await screen.findByRole("link", { name: asset.name });
    const trigger = screen.getByRole("button", { name: "更多操作" });
    fireEvent.click(listAction("导入 JSON"));
    const dialog = screen.getByRole("dialog", { name: "导入引擎目录" });
    const picker = within(dialog).getByLabelText("JSON 文件");
    const submit = within(dialog).getByRole("button", { name: "确认导入" });
    expect(submit).toBeDisabled();
    fireEvent.change(picker, { target: { files: [Object.assign(new File([], "bad.json"), { text: async () => "{" })] } });
    fireEvent.click(submit);
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("无法读取 JSON 文件");
    expect(api.importEngineCatalog).not.toHaveBeenCalled();
    const file = Object.assign(new File([], "engines.json"), { text: async () => JSON.stringify(transferDocument) });
    fireEvent.change(picker, { target: { files: [file] } });
    expect(within(dialog).getByRole("status")).toHaveTextContent("engines.json");
    expect(api.importEngineCatalog).not.toHaveBeenCalled();
    fireEvent.click(submit);
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("引擎 Slug 重复: migrated-asr");
    fireEvent.click(submit);
    expect(await within(dialog).findByText("第 2 项 · protocol · 必须使用 grpc 协议")).toBeVisible();
    fireEvent.click(submit);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(api.importEngineCatalog).toHaveBeenLastCalledWith(JSON.stringify(transferDocument));
    expect(await screen.findByText("已导入 1 个引擎。")).toBeVisible();
    expect(await screen.findByRole("link", { name: "迁移的 ASR" })).toBeVisible();
    await waitFor(() => expect(trigger).toHaveFocus());
  });
  it("lazily reads and searches Responses models", async () => {
    const llm = { ...asset, kind: "llm" as const, api: "responses" as const, protocol: "https" as const, target: "https://example.com/v1", credential_env: "KEY" };
    const { api, typed } = fixture([llm]); setup(typed); const dialog = await details(); expect(api.listEngineModels).not.toHaveBeenCalled();
    fireEvent.mouseDown(within(dialog).getByRole("tab", { name: "模型资源" }), { button: 0, ctrlKey: false }); expect(await within(dialog).findByText("model-a")).toBeVisible();
    fireEvent.change(within(dialog).getByLabelText("搜索模型"), { target: { value: "model-b" } });
    expect(within(dialog).queryByText("model-a")).not.toBeInTheDocument(); expect(within(dialog).getByText("model-b")).toBeVisible();
  });
  it("shows TTS voice capabilities and instance availability", async () => {
    const { api, typed } = fixture([{ ...asset, kind: "tts", api: "qwen_tts_duplex" }]); setup(typed); const dialog = await details(); expect(api.listEnginePresetVoices).not.toHaveBeenCalled();
    fireEvent.mouseDown(within(dialog).getByRole("tab", { name: "音色资源" }), { button: 0, ctrlKey: false }); expect(await within(dialog).findByText("Cherry")).toBeVisible();
    expect(within(dialog).getByText("zh")).toBeVisible(); expect(within(dialog).getByText("支持合成 · 不支持双工")).toBeVisible(); expect(within(dialog).getByText("本实例可用")).toBeVisible();
  });
  it("does not read discovery catalogs for disabled engines", async () => {
    const { api, typed } = fixture([{ ...asset, kind: "llm", api: "responses", enabled: false }]); setup(typed); const dialog = await details();
    fireEvent.mouseDown(within(dialog).getByRole("tab", { name: "模型资源" }), { button: 0, ctrlKey: false }); expect(within(dialog).getByText("引擎已停用，启用后可读取模型目录。")).toBeVisible();
    expect(api.listEngineModels).not.toHaveBeenCalled();
  });
  it("restores the card trigger after closing details", async () => {
    const { typed } = fixture(); setup(typed); const trigger = await screen.findByRole("link", { name: asset.name }); trigger.focus();
    const dialog = await details(); fireEvent.click(within(dialog).getByRole("button", { name: "‹ 推理引擎" }));
    await waitFor(() => expect(screen.getByRole("link", { name: asset.name })).toHaveFocus());
  });
  it("restores the filtered list and page scroll after browser Back", async () => {
    const { typed } = fixture(); const { router } = setup(typed);
    const trigger = await screen.findByRole("link", { name: asset.name });
    fireEvent.click(screen.getByRole("button", { name: /^语音识别/ }));
    fireEvent.change(screen.getByRole("searchbox", { name: "搜索引擎" }), { target: { value: "asr-main" } });
    choose(screen.getByRole("combobox", { name: "引擎状态" }), "检测通过");
    choose(screen.getByRole("combobox", { name: "排序" }), "名称");
    const scroller = document.scrollingElement ?? document.documentElement;
    scroller.scrollTop = 96;
    fireEvent.click(trigger);
    expect(router.state.location.pathname).toBe("/engines/asr-1");
    await router.navigate(-1);
    const restored = await screen.findByRole("link", { name: asset.name });
    expect(restored).toHaveFocus();
    expect(scroller.scrollTop).toBe(96);
    scroller.scrollTop = 0;
    expect(screen.getByRole("button", { name: /^语音识别/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("searchbox", { name: "搜索引擎" })).toHaveValue("asr-main");
    expect(screen.getByRole("combobox", { name: "引擎状态" })).toHaveTextContent("检测通过");
    expect(screen.getByRole("combobox", { name: "排序" })).toHaveTextContent("名称");
  });
  it("loads a direct service URL without reading the catalog and can retry a failed read", async () => {
    const { api, typed } = fixture();
    api.getEngine.mockRejectedValueOnce(new Error("读取超时"));
    setup(typed, "/engines/asr-1");
    expect(await screen.findByRole("alert")).toHaveTextContent("读取超时");
    expect(api.listEngines).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "重新读取" }));
    expect(await screen.findByRole("heading", { name: asset.name })).toBeVisible();
    expect(screen.getByRole("tab", { name: "概览" })).toHaveAttribute("aria-selected", "true");
    fireEvent.click(screen.getByRole("button", { name: "‹ 推理引擎" }));
    expect(await screen.findByRole("link", { name: asset.name })).toBeVisible();
  });
  it("shows a missing service without displaying configuration actions", async () => {
    const { typed } = fixture(); setup(typed, "/engines/missing");
    expect(await screen.findByRole("alert")).toHaveTextContent("引擎不存在或已被删除");
    expect(screen.queryByRole("button", { name: "编辑配置" })).not.toBeInTheDocument();
  });
  it("preserves focus moved to the next action before close restoration runs", async () => {
    const { typed } = fixture(); setup(typed);
    const dialog = await details();
    fireEvent.click(within(dialog).getByRole("button", { name: "‹ 推理引擎" }));
    const next = screen.getByRole("button", { name: asset.name + "的更多操作" }); next.focus();
    await new Promise(resolve => requestAnimationFrame(resolve));
    expect(next).toHaveFocus();
  });
  it("registers the duplex diarization implementation", async () => {
    const { api, typed } = fixture(); setup(typed); await screen.findByRole("link", { name: asset.name });
    fireEvent.click(screen.getByRole("button", { name: "注册引擎" })); const dialog = screen.getByRole("dialog");
    choose(within(dialog).getByLabelText("处理能力"), "说话人分离");
    choose(within(dialog).getByLabelText("接入接口"), "Sortformer 双向流（Nemotron-3）");
    fill(dialog, /^显示名称/, "Sortformer"); fill(dialog, /^服务地址/, "localhost:50051");
    fireEvent.click(within(dialog).getByRole("button", { name: "仅保存" }));
    await waitFor(() => expect(api.createEngine).toHaveBeenCalledWith(expect.objectContaining({ api: "ux_speaker_diarization_duplex", protocol: "grpc", target: "localhost:50051" })));
  });
  it.each(["diarization", "embedding"])("keeps the %s registration form for external services", async (kind) => {
    const { typed } = fixture(); setup(typed); await screen.findByRole("link", { name: asset.name });
    fireEvent.click(screen.getByRole("button", { name: "注册引擎" })); const dialog = screen.getByRole("dialog");
    choose(within(dialog).getByLabelText("处理能力"), kindMeta[kind as EngineKind].label);
    expect(within(dialog).queryByRole("option", { name: /内置单说话人/ })).not.toBeInTheDocument();
    expect(within(dialog).getByRole("textbox", { name: /服务地址/ })).toBeEnabled();
  });
  it("validates VAD overrides and preserves unrelated extension data", async () => {
    const { api, typed } = fixture([{ ...asset, kind: "vad", api: "ux_vad" }]); setup(typed); const dialog = await edit();
    fireEvent.click(within(dialog).getByText("描述与高级参数")); fireEvent.click(within(dialog).getByLabelText("覆盖 VAD 服务端默认后处理"));
    fill(dialog, /^语音阈值/, "2"); fireEvent.click(within(dialog).getByRole("button", { name: "保存引擎" }));
    expect(within(dialog).getByText("请输入 0 到 1 之间的阈值。")).toBeVisible(); expect(api.updateEngine).not.toHaveBeenCalled();
    fill(dialog, /^语音阈值/, ".6"); fireEvent.click(within(dialog).getByRole("button", { name: "保存引擎" }));
    await waitFor(() => expect(api.updateEngine).toHaveBeenCalledWith(asset.id, { details: expect.objectContaining({ opaque_extension: { preserved: true }, vad_postprocessing: expect.objectContaining({ parameters: expect.objectContaining({ speech_threshold: .6 }) }) }) }));
  });
  it("prevents duplicate saves while preserving a failed editor for retry", async () => {
    const { api, typed } = fixture(); let fail!: (reason: Error) => void;
    api.updateEngine.mockImplementationOnce(() => new Promise((_, reject) => { fail = reject; })); setup(typed); const dialog = await edit(); fill(dialog, /^名称/, "保存一次");
    const button = within(dialog).getByRole("button", { name: "保存引擎" });
    fireEvent.click(button); fireEvent.click(button);
    await waitFor(() => expect(api.updateEngine).toHaveBeenCalledOnce());
    expect(within(dialog).getByRole("button", { name: "关闭编辑引擎" })).toBeDisabled();
    fail(new Error("临时失败")); expect(await within(dialog).findByRole("alert")).toHaveTextContent("临时失败");
    fireEvent.click(within(dialog).getByRole("button", { name: "保存引擎" }));
    expect(await screen.findByRole("link", { name: "保存一次" })).toBeVisible();
  });
  it("keeps the old catalog visible and hides counts when refresh fails", async () => {
    const { api, typed } = fixture(); setup(typed); await screen.findByRole("link", { name: asset.name });
    api.listEngines.mockRejectedValueOnce(new Error("刷新失败")); fireEvent.click(listAction("刷新列表"));
    expect(await screen.findByRole("alert")).toHaveTextContent("统计暂不可用");
    expect(screen.getByRole("link", { name: asset.name })).toBeVisible(); expect(screen.getByRole("button", { name: /^全部/ })).toHaveTextContent("全部—");
  });
  it("retries a model directory failure without pretending it is empty", async () => {
    const { api, typed } = fixture([{ ...asset, kind: "llm", api: "responses", protocol: "https", target: "https://example.com/v1", api_key: "key" }]);
    api.listEngineModels.mockRejectedValueOnce(new Error("模型目录超时")); setup(typed); const dialog = await details();
    fireEvent.mouseDown(within(dialog).getByRole("tab", { name: "模型资源" }), { button: 0, ctrlKey: false });
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("模型目录超时");
    expect(within(dialog).queryByText("引擎未报告可用模型。")).not.toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "刷新模型目录" })); expect(await within(dialog).findByText("model-a")).toBeVisible();
  });
  it("returns from an edited detail without duplicating the service page or losing its view", async () => {
    const { typed } = fixture(); setup(typed); const detail = await details();
    fireEvent.mouseDown(within(detail).getByRole("tab", { name: "引用关系" }), { button: 0, ctrlKey: false });
    fireEvent.click(within(detail).getByRole("button", { name: "编辑配置" }));
    const editor = screen.getByRole("dialog", { name: `编辑 ${asset.name}` });
    fireEvent.click(within(editor).getByRole("button", { name: "取消" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.getAllByRole("region", { name: "引擎详情" })).toHaveLength(1);
    expect(screen.getByRole("tab", { name: "引用关系" })).toHaveAttribute("data-state", "active");
    fireEvent.click(screen.getByRole("button", { name: "‹ 推理引擎" }));
    expect(await screen.findByRole("link", { name: asset.name })).toBeVisible();
  });
  it("shares engine actions between right click and overflow and confirms disable before changing state", async () => {
    const { api, typed } = fixture();
    setup(typed);
    const card = await screen.findByRole("group", { name: asset.name });
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    fireEvent.contextMenu(card);
    expect((await screen.findAllByRole("menuitem")).map(item => item.textContent))
      .toEqual(["编辑", "复检", "查看引用", "停用", "删除"]);
    fireEvent.click(screen.getByRole("menuitem", { name: "停用" }));
    const confirm = await screen.findByRole("button", { name: "确认停用" });
    await waitFor(() => expect(confirm).toBeEnabled());
    expect(api.updateEngine).not.toHaveBeenCalled();
    fireEvent.click(confirm);
    expect(await within(card).findByText("已停用")).toBeVisible();
    expect(within(card).queryByText("12 ms")).not.toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    fireEvent.click(await cardAction("启用"));
    await waitFor(() => expect(api.updateEngine).toHaveBeenLastCalledWith(asset.id, { enabled: true }));
    expect(await within(card).findByText("检测通过")).toBeVisible();
  });
  it("opens the reference view directly from its list action", async () => {
    const { typed } = fixture(); setup(typed);
    fireEvent.click(await cardAction("查看引用"));
    expect(screen.getByRole("tab", { name: "引用关系" })).toHaveAttribute("data-state", "active");
    expect(screen.queryByRole("dialog", { name: "引擎详情" })).not.toBeInTheDocument();
  });

});

it("管理关联的 ASR 软提示词，在展示已发布引用后确认删除", async () => {
  const { typed } = fixture([{ ...asset, details: { soft_prompt_base_url: "https://asr.local" } }]);
  const prompt = { id: "h60", type: "prompt_tuning", model: "qwen", config: { num_virtual_tokens: 64 }, description: "术语转写", details: "工程术语" };
  typed.listSoftPrompts = vi.fn().mockResolvedValue([prompt]);
  typed.getSoftPromptUsage = vi.fn().mockResolvedValue({ references: ["工作流「会议」v3"] });
  typed.deleteSoftPrompt = vi.fn().mockResolvedValue(undefined);
  typed.uploadSoftPrompt = vi.fn().mockResolvedValue(prompt);
  setup(typed);
  const panel = await details();
  fireEvent.mouseDown(within(panel).getByRole("tab", { name: "软提示词" }), { button: 0, ctrlKey: false });
  const group = await screen.findByRole("group", { name: "h60" });
  expect(within(group).getByText("术语转写")).toBeVisible();
  fireEvent.click(within(group).getByRole("button", { name: "h60" }));
  expect(await screen.findByText("工程术语")).toBeVisible();
  fireEvent.click(within(screen.getByRole("dialog")).getByText("关闭"));
  fireEvent.contextMenu(group);
  fireEvent.click(await screen.findByRole("menuitem", { name: "替换" }));
  const dialog = await screen.findByRole("dialog", { name: "替换软提示词" });
  expect(within(dialog).getByLabelText("软提示词 ID")).toBeDisabled();
  fill(dialog, /^描述$/, "");
  fireEvent.change(within(dialog).getByLabelText("权重文件"), { target: { files: [new File(["test"], "a.safetensors")] } });
  fireEvent.click(within(dialog).getByRole("button", { name: "确认替换" }));
  await waitFor(() => expect(typed.uploadSoftPrompt).toHaveBeenCalledWith(asset.id, expect.any(FormData), "h60"));
  const form = vi.mocked(typed.uploadSoftPrompt).mock.calls[0][1];
  expect(form.get("description")).toBe("");
  expect(form.has("details")).toBe(false);
  await waitFor(() => expect(dialog).not.toBeInTheDocument());
  fireEvent.contextMenu(group);
  fireEvent.click(await screen.findByRole("menuitem", { name: "删除" }));
  expect(await screen.findByText("工作流「会议」v3")).toBeVisible();
  expect(typed.deleteSoftPrompt).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "确认删除" }));
  await waitFor(() => expect(typed.deleteSoftPrompt).toHaveBeenCalledWith(asset.id, "h60"));
});
