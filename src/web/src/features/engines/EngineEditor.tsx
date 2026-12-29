import { Button, Checkbox, Dialog, Drawer, Field, TextField } from "@eacsu/mina-ui";
import { useId, useRef, useState } from "react";
import type { EngineAsset, EngineKind, EngineWritePayload } from "../../api/types";
import { ApiError, errorMessage } from "../../api/client";
import { UnsavedChangesGuard } from "../../components/UnsavedChangesGuard";
import { normalizeSlug } from "../forms/slug";
import { blank, changedConfig, configOf, defaultVad, formOf, kindMeta, kinds, vadOf, vadParameters, validateForm } from "./model";
import type { EngineForm, FieldErrors } from "./model";

import { ChoiceField } from "../../components/ChoiceField";

interface Props {
  engine: EngineAsset | null;
  initialKind: EngineKind;
  blocked: boolean;
  onSave: (payload: EngineWritePayload | Partial<EngineWritePayload>) => Promise<EngineAsset>;
  onSaved: (engine: EngineAsset, probe: boolean) => void;
  onClose: () => void;
}
export function EngineEditor({ engine, initialKind, blocked, onSave, onSaved, onClose }: Props) {
  const [baseline] = useState(() => engine ? configOf(engine) : blank(initialKind));
  const [form, setForm] = useState(() => formOf(baseline));
  const [slugEdited, setSlugEdited] = useState(Boolean(engine));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const [advanced, setAdvanced] = useState(false);
  const savingRef = useRef(false);
  const contentRef = useRef<HTMLDivElement>(null);
  const prefix = useId();
  const dirty = JSON.stringify(form) !== JSON.stringify(formOf(baseline));
  const vad = vadOf(form.details);
  const registering = !engine;
  const optionalSlug = registering && (!form.name.trim() || Boolean(normalizeSlug(form.name)));
  const websocket = form.protocol === "websocket";
  const addressLabel = websocket ? "WebSocket 地址" : form.kind === "llm" ? "API Base URL" : "gRPC 地址";
  const addressHint = websocket ? "填写 Qwen ASR 的 WebSocket 地址，使用 HTTP 服务端口。" : form.kind === "llm" ? "填写服务基础 URL，包含协议与版本路径。" : "填写服务实际监听的主机与端口。";
  const interfaceLabel = `${form.protocol === "grpc" ? "gRPC" : form.protocol.toUpperCase()} · ${form.api === "responses" ? "Responses" : form.api}`;
  const set = <K extends keyof EngineForm>(key: K, value: EngineForm[K]) => {
    setForm(current => ({ ...current, [key]: value }));
    setErrors(current => Object.fromEntries(Object.entries(current).filter(([field]) => field !== key && !(key === "details" && (field.startsWith("vad.") || field.startsWith("details."))) && !((key === "api_key" || key === "credential_env") && (field === "api_key" || field === "credential_env")))));
    setFailure(null);
  };
  const focusErrors = () => requestAnimationFrame(() => contentRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
  const save = async (probe = false): Promise<boolean> => {
    if (savingRef.current || blocked) return false;
    const submitted = registering && !form.slug.trim() ? { ...form, slug: normalizeSlug(form.name) } : form;
    const checked = validateForm(submitted);
    setErrors(checked.errors); setFailure(null);
    if (Object.keys(checked.errors).length) { setAdvanced(true); focusErrors(); return false; }
    savingRef.current = true; setSaving(true);
    try {
      const patch = changedConfig(baseline, checked.payload);
      const item = engine && !Object.keys(patch).length ? engine : await onSave(engine ? patch : checked.payload);
      onSaved(item, probe); return true;
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 422 && Array.isArray(reason.details)) {
        const fieldErrors: FieldErrors = {};
        for (const entry of reason.details) {
          if (entry && typeof entry === "object" && Array.isArray(entry.loc)) {
            const parts = entry.loc.filter((part: unknown) => part !== "body");
            const key = parts.includes("vad_postprocessing") ? `vad.${parts.at(-1)}` : parts.join(".");
            fieldErrors[key] = typeof entry.msg === "string" ? entry.msg : "请检查此字段。";
          }
        }
        setErrors(fieldErrors); setAdvanced(true); focusErrors();
      }
      setFailure(errorMessage(reason, "引擎保存失败，请检查配置后重试。")); return false;
    } finally { savingRef.current = false; setSaving(false); }
  };
  const close = () => { if (savingRef.current) return; if (dirty) setConfirmClose(true); else onClose(); };
  const changeKind = (kind: EngineKind) => {
    const meta = kindMeta[kind];
    setForm(current => ({ ...current, kind, api: meta.api, protocol: meta.protocol,
      api_key: kind === "llm" ? current.api_key : null, credential_env: kind === "llm" ? current.credential_env : null,
      request_timeout_seconds: kind === "llm" ? current.request_timeout_seconds || "180" : "" }));
    setErrors({}); setFailure(null);
  };
  const credentialEnvironment = (
    <TextField
      label="服务进程环境变量名"
      fieldClassName="ec-full"
      error={errors.credential_env}
      description="与 API Key 至少填写一项。同时存在时优先使用 API Key。"
      value={form.credential_env ?? ""}
      maxLength={200}
      onChange={(event) => set("credential_env", event.target.value || null)}
    />
  );
  return (
    <>
      <UnsavedChangesGuard when={dirty} saving={saving || blocked} onSave={() => save()} onDiscard={onClose} />
      <Drawer
        open
        onOpenChange={(open) => {
          if (!open) close();
        }}
        busy={saving}
        size="lg"
        closeLabel="关闭编辑引擎"
        title={engine ? `编辑 ${engine.name}` : "接入推理服务"}
        description={registering ? "填写连接信息，可在保存后验证连通性。" : "保存连接配置；健康状态由实际复检结果更新。"}
      >
        <div ref={contentRef} className={engine ? "ec-editor-edit" : "ec-editor-register"}>
          <form
            className="ec-editor-form"
            onSubmit={(event) => {
              event.preventDefault();
              void save(registering && form.enabled);
            }}
            noValidate
          >
            <div className="ec-drawer-body">
              {failure && (
                <div className="alert alert-error" role="alert">
                  {failure}
                </div>
              )}
              <div className="ec-editor-columns">
                <fieldset disabled={saving || blocked} className="ec-fieldset">
                  <legend>连接配置</legend>
                  <div className="ec-form-grid ec-connection-grid">
                    <ChoiceField
                      label={registering ? "处理能力" : "能力类型"}
                      id={`${prefix}-kind`}
                      disabled={Boolean(engine)}
                      value={form.kind}
                      options={kinds.map((kind) => ({ value: kind, label: kindMeta[kind].label }))}
                      onValueChange={(next) => changeKind(next as EngineKind)}
                    />
                    {form.kind === "asr" ? (
                      <ChoiceField
                        label="接入接口"
                        id={`${prefix}-implementation`}
                        value={form.api}
                        options={[
                          { value: "ux_speech", label: "UxSpeech · gRPC" },
                          { value: "aha_realtime_asr", label: "AHA Realtime · WebSocket" },
                        ]}
                        onValueChange={next => {
                          const aha = next === "aha_realtime_asr";
                          setForm(current => ({
                            ...current, api: aha ? "aha_realtime_asr" : "ux_speech",
                            protocol: aha ? "websocket" : "grpc",
                          }));
                          setErrors({});
                        }}
                      />
                    ) : form.kind === "diarization" ? (
                      <ChoiceField
                        label={registering ? "接入接口" : "实现"}
                        id={`${prefix}-implementation`}
                        value={form.api === "ux_speaker_diarization_duplex" ? "duplex" : "grpc"}
                        options={[
                          { value: "grpc", label: "外部 gRPC 引擎" },
                          { value: "duplex", label: "Sortformer 双向流（Nemotron-3）" },
                        ]}
                        onValueChange={(next) => {
                          set("api", next === "duplex" ? "ux_speaker_diarization_duplex" : "ux_speaker_diarization");
                        }}
                      />
                    ) : registering ? (
                      <TextField label="接入接口" id={`${prefix}-interface`} readOnly value={interfaceLabel} />
                    ) : (
                      <p className="ec-full muted">
                        接口：<code>{interfaceLabel}</code>
                      </p>
                    )}
                    <TextField
                      label={registering ? "服务地址" : addressLabel}
                      fieldClassName="ec-full"
                      error={errors.target}
                      description={(registering || websocket) && addressHint}
                      maxLength={500}
                      value={form.target}
                      onChange={(event) => set("target", event.target.value)}
                      placeholder={websocket ? "ws://127.0.0.1:50052" : form.kind === "llm" ? "https://api.example.com/v1" : "127.0.0.1:50051"}
                    />
                    {form.api === "ux_speech" && (
                      <TextField
                        label="软提示词管理地址（可选）"
                        fieldClassName="ec-full"
                        error={errors["details.soft_prompt_base_url"]}
                        description="填写同一实例的 HTTP(S) 服务地址。留空时仍可使用 gRPC 转写。"
                        placeholder="https://127.0.0.1:50052"
                        value={String(form.details?.soft_prompt_base_url ?? "")}
                        maxLength={500}
                        onChange={event => set("details", { ...form.details, soft_prompt_base_url: event.target.value })}
                      />
                    )}
                    {form.kind === "llm" && (
                      <>
                        <TextField
                          label={registering ? "API Key" : "模型 API Key"}
                          fieldClassName="ec-full"
                          error={errors.api_key}
                          description={registering ? "也可在高级参数中指定凭据环境变量。" : "沿用当前服务的明文存储方式。"}
                          type="password"
                          value={form.api_key ?? ""}
                          autoComplete="off"
                          maxLength={8192}
                          onChange={(event) => set("api_key", event.target.value || null)}
                        />
                        {!registering && credentialEnvironment}
                      </>
                    )}
                    {engine && <p className="ec-full muted">{engine.enabled ? "已启用" : "已停用"}；启用或停用请在详情中操作。</p>}
                  </div>
                </fieldset>
                <fieldset disabled={saving || blocked} className="ec-fieldset">
                  <legend>服务标识</legend>
                  <div className="ec-form-grid">
                    <TextField
                      label={registering ? "显示名称" : "名称"}
                      error={errors.name}
                      maxLength={200}
                      value={form.name}
                      placeholder={registering ? "请输入" : undefined}
                      onChange={(event) => {
                        const name = event.target.value;
                        set("name", name);
                        if (!engine && !slugEdited) set("slug", normalizeSlug(name));
                      }}
                    />
                    <TextField
                      label={optionalSlug ? "Slug（可选）" : "Slug"}
                      fieldClassName="ec-full"
                      error={errors.slug}
                      description={
                        optionalSlug
                          ? "留空时从名称生成，支持小写字母、数字和连字符。"
                          : "小写字母、数字和连字符；中文名称请手动填写 Slug。"
                      }
                      maxLength={100}
                      value={form.slug}
                      placeholder={optionalSlug ? "自动生成" : undefined}
                      onChange={(event) => {
                        setSlugEdited(true);
                        set("slug", event.target.value);
                      }}
                    />
                    {!engine && (
                      <label className="switch-control ec-full">
                        <Checkbox checked={form.enabled} onChange={(event) => set("enabled", event.target.checked)} />
                        <span>{form.enabled ? "启用服务并参与后台健康检查" : "暂不启用；保存后不参与健康检查"}</span>
                      </label>
                    )}
                  </div>
                </fieldset>
              </div>
              <details className="ec-advanced" open={advanced} onToggle={(event) => setAdvanced(event.currentTarget.open)}>
                <summary>描述与高级参数</summary>
                <fieldset disabled={saving || blocked} className="ec-fieldset">
                  <div className="ec-form-grid">
                    <Field
                      label="描述"
                      className="ec-full"
                      renderControl={(control) => (
                        <textarea
                          {...control}
                          rows={2}
                          value={form.description ?? ""}
                          onChange={(event) => set("description", event.target.value || null)}
                        />
                      )}
                    />
                    <TextField
                      label="连接超时（秒）"
                      error={errors.connect_timeout_seconds}
                      type="number"
                      min={0}
                      step="any"
                      value={form.connect_timeout_seconds}
                      onChange={(event) => set("connect_timeout_seconds", event.target.value)}
                    />
                    <TextField
                      label="请求超时（秒）"
                      error={errors.request_timeout_seconds}
                      description="留空使用服务默认值。"
                      type="number"
                      min={0}
                      step="any"
                      value={form.request_timeout_seconds}
                      onChange={(event) => set("request_timeout_seconds", event.target.value)}
                    />
                    {registering && form.kind === "llm" && credentialEnvironment}
                  </div>
                  {form.kind === "vad" && (
                    <section className="ec-vad">
                      <h3>FireRed 后处理参数</h3>
                      <label className="switch-control">
                        <Checkbox
                          checked={Boolean(vad)}
                          onChange={(event) => {
                            const details = { ...form.details };
                            delete details.vad_postprocessing;
                            set(
                              "details",
                              event.target.checked ? { ...details, vad_postprocessing: structuredClone(defaultVad) } : details,
                            );
                          }}
                        />
                        <span>覆盖 VAD 服务端默认后处理</span>
                      </label>
                      {vad && (
                        <div className="ec-form-grid">
                          {vadParameters.map(([key, label]) => (
                            <TextField
                              label={label}
                              key={key}
                              error={errors[`vad.${key}`]}
                              type="number"
                              min={key === "speech_threshold" ? 0 : 1}
                              max={key === "speech_threshold" ? 1 : undefined}
                              step={key === "speech_threshold" ? 0.01 : 1}
                              value={Number.isFinite(vad[key]) ? vad[key] : ""}
                              onChange={(event) =>
                                set("details", {
                                  ...form.details,
                                  vad_postprocessing: {
                                    ...(form.details?.vad_postprocessing as object),
                                    parameters: { ...vad, [key]: event.target.value === "" ? NaN : Number(event.target.value) },
                                  },
                                })
                              }
                            />
                          ))}
                        </div>
                      )}
                    </section>
                  )}
                </fieldset>
              </details>
            </div>
            <footer>
              <span className="ec-save-state" role="status">
                {saving ? "正在保存…" : dirty ? "有未保存的修改" : ""}
              </span>
              <Button type="button" disabled={saving} onClick={close}>
                取消
              </Button>
              {form.enabled && (
                <Button type="button" disabled={saving || blocked} onClick={() => void save(!registering)}>
                  {registering ? "仅保存" : "保存并复检"}
                </Button>
              )}
              <Button variant="primary" type="submit" disabled={saving || blocked || Boolean(engine && !dirty)}>
                {registering ? (form.enabled ? "保存并验证" : "仅保存") : saving ? "保存中…" : "保存引擎"}
              </Button>
            </footer>
          </form>
        </div>
      </Drawer>
      <Dialog
        open={confirmClose}
        onOpenChange={setConfirmClose}
        busy={saving}
        title="还有未保存的修改"
        description="保存配置，或放弃这次修改后关闭。"
      >
        <div className="panel-actions">
          <Button onClick={() => setConfirmClose(false)}>继续编辑</Button>
          <Button variant="ghost" data-tone="danger" disabled={saving} onClick={onClose}>
            放弃修改
          </Button>
          <Button
            variant="primary"
            disabled={saving || blocked}
            onClick={async () => {
              setConfirmClose(false);
              await save();
            }}
          >
            保存并关闭
          </Button>
        </div>
      </Dialog>
    </>
  );
}
