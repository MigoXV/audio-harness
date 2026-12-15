import { Button, Checkbox, Dialog } from "@eacsu/mina-ui";
import { useRef, useState, type SubmitEvent } from "react";
import { ApiError, errorMessage } from "../../api/client";
import type { AudioHarnessApi } from "../../api/types";

interface Props {
  returnFocusTo: HTMLElement | null;
  mode: "import" | "export";
  api: AudioHarnessApi;
  onClose: () => void;
  onImported: (count: number, skippedBuiltin: number) => void;
}

function downloadCatalog(catalog: Blob) {
  const url = URL.createObjectURL(catalog);
  const link = document.createElement("a");
  link.href = url;
  link.download = "audio-harness-engines.json";
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

function importDiagnostics(reason: unknown): string[] {
  if (!(reason instanceof ApiError) || reason.status !== 422 || !Array.isArray(reason.details)) return [];
  return reason.details.flatMap((detail: unknown) => {
    if (!detail || typeof detail !== "object" || !("loc" in detail) || !Array.isArray(detail.loc) || !("msg" in detail) || typeof detail.msg !== "string") return [];
    const [, section, index, ...fields] = detail.loc;
    if (section === "format") return ["文件格式不受支持。请选择 Audio Harness 导出的引擎目录。"];
    if (section === "version") return ["文件版本不受支持。当前支持版本 1。"];
    if (section === "engines" && typeof index === "number") {
      const label = [`第 ${index + 1} 项`, ...fields].join(" · ");
      return [`${label} · ${detail.msg}`];
    }
    return [detail.msg];
  });
}

export function EngineCatalogTransfer({ mode, api, onClose, onImported, returnFocusTo }: Props) {
  const importing = mode === "import";
  const fileInput = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [includeKeys, setIncludeKeys] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<{ message: string; diagnostics: string[] } | null>(null);

  const submit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy || (importing && !file)) return;
    setFailure(null);
    setBusy(true);
    try {
      if (file) {
        let catalog: string;
        try {
          catalog = await file.text();
          JSON.parse(catalog);
        }
        catch { throw new Error("无法读取 JSON 文件。请选择有效的 JSON 文件后重试。"); }
        const result = await api.importEngineCatalog(catalog);
        onImported(result.imported, result.skipped_builtin ?? 0);
      } else {
        downloadCatalog(await api.exportEngineCatalog(includeKeys));
      }
      onClose();
    } catch (reason) {
      setFailure({ message: errorMessage(reason, "引擎目录操作失败，请重试。"), diagnostics: importDiagnostics(reason) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open
      returnFocusTo={returnFocusTo}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      busy={busy}
      title={importing ? "导入引擎目录" : "导出引擎目录"}
      description={
        importing
          ? "选择 Audio Harness 引擎目录 JSON。遇到重复 Slug 时会取消整批导入。"
          : "导出全部引擎的部署配置，包括已停用的引擎。默认在目标环境通过变量配置 API Key。"
      }
    >
      <form className="ec-catalog-transfer" onSubmit={(event) => void submit(event)}>
        {importing ? (
          <div className="ec-catalog-file">
            <span>JSON 文件</span>
            <div className="ec-catalog-file-picker">
              <input
                ref={fileInput}
                type="file"
                aria-label="JSON 文件"
                accept=".json,application/json"
                hidden
                disabled={busy}
                onChange={(event) => {
                  const selected = event.currentTarget.files?.[0];
                  if (!selected) return;
                  setFile(selected);
                  setFailure(null);
                  event.currentTarget.value = "";
                }}
              />
              <Button type="button" aria-label="选择 JSON 文件" disabled={busy} onClick={() => fileInput.current?.click()}>
                选择文件
              </Button>
              <span role="status">{file?.name ?? "尚未选择文件"}</span>
            </div>
          </div>
        ) : (
          <>
            <label className="switch-control">
              <Checkbox checked={includeKeys} disabled={busy} onChange={(event) => setIncludeKeys(event.target.checked)} />
              包含明文 API Key
            </label>
            {includeKeys && (
              <p className="ec-catalog-key-warning" role="status">
                导出的文件含有明文密钥。请仅在受控环境中保存和传输。
              </p>
            )}
          </>
        )}
        {failure && (
          <div className="alert alert-error" role="alert">
            <p>{failure.message}</p>
            {failure.diagnostics.length > 0 && (
              <ul>
                {failure.diagnostics.map((detail, index) => (
                  <li key={index}>{detail}</li>
                ))}
              </ul>
            )}
          </div>
        )}
        <div className="panel-actions">
          <Button disabled={busy} onClick={onClose}>
            取消
          </Button>
          <Button variant="primary" type="submit" disabled={busy || (importing && !file)}>
            {importing ? (busy ? "导入中…" : "确认导入") : busy ? "导出中…" : "下载 JSON"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
