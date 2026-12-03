import { globalStyle } from "@vanilla-extract/css";
import { vars } from "../../styles/theme.css";
import tokens from "../../styles/av.tokens.json";

const mobile = "screen and (max-width: 900px)";
const narrow = "screen and (max-width: 600px)";
const desktop = "screen and (min-width: 1101px)";
globalStyle(".ec-page-actions, .ec-inline-actions", { display: "flex", flexWrap: "wrap", gap: vars.space.x2, alignItems: "center" });
globalStyle(".workspace-page.ec-console", { paddingTop: vars.space.x6, paddingBottom: vars.space.x4 });
globalStyle(".ec-console .page-heading", { paddingBottom: 0, borderBottom: 0 });
globalStyle(".ec-visually-hidden", { position: "absolute", width: 1, height: 1, padding: 0, margin: -1, overflow: "hidden", clipPath: "inset(50%)", whiteSpace: "nowrap", border: 0 });
globalStyle(".ec-capabilities", { display: "flex", alignItems: "center", flexShrink: 0, gap: vars.space.x2 });
globalStyle(".ec-capability-tabs", {
  display: "flex", minWidth: 0, gap: vars.space.x2, overflowX: "auto", scrollbarWidth: "none",
  "@media": { [mobile]: { gap: vars.space.x1 } },
});
globalStyle(".ec-capability-tabs button", {
  flexShrink: 0, display: "inline-flex", alignItems: "center", gap: 5, height: 32, padding: "0 8px", border: 0,
  borderRadius: "3px 3px 0 0", background: "transparent", color: vars.color.text, fontSize: 13, whiteSpace: "nowrap",
});
globalStyle(".ec-capability-tabs button:hover", { background: vars.color.hover });
globalStyle(".ec-capability-tabs button:focus-visible", { outlineOffset: -2 });
globalStyle('.ec-capability-tabs button[aria-pressed="true"]', { background: vars.color.selected, boxShadow: `inset 0 -2px ${vars.color.accent}` });
globalStyle(".ec-capability-tabs strong", { fontWeight: 600, fontVariantNumeric: "tabular-nums" });
globalStyle(".ec-capability-short", { display: "none", "@media": { [mobile]: { display: "inline" } } });
globalStyle(".ec-capability-long", { "@media": { [mobile]: { display: "none" } } });
globalStyle(".ec-unhealthy-shortcut", {
  flexShrink: 0, minHeight: 32, color: vars.color.danger, fontWeight: 400,
  "@media": { [mobile]: { display: "none" } },
});
globalStyle(".ec-filters", { display: "flex", flexWrap: "wrap", gap: vars.space.x2, alignItems: "center", margin: "16px 0", flexShrink: 0 });
globalStyle(".ec-filters label", { position: "relative", display: "block", minWidth: 0 });
globalStyle(".ec-filters label:first-child", { flex: "1 1 320px", maxWidth: 480, "@media": { [narrow]: { flexBasis: "100%", maxWidth: "none" } } });
globalStyle(".ec-filters select", { width: 136, "@media": { [narrow]: { width: 128 } } });
globalStyle(".ec-clear-filters", { minHeight: 32, paddingInline: vars.space.x2 });
globalStyle(".ec-result-count", { color: vars.color.textMuted, fontSize: 13, margin: "0 0 0 auto", lineHeight: "20px" });
globalStyle(".ec-table", { width: "100%", borderCollapse: "collapse", tableLayout: "fixed", borderTop: `1px solid ${vars.color.lineStrong}` });
globalStyle(".ec-table th", { height: 32, textAlign: "left", fontSize: 12, fontWeight: 500, color: vars.color.textMuted, padding: "4px 8px" });
for (const [col, width] of [[1, "24%"], [2, "96px"], [4, "96px"], [5, "176px"], [6, "120px"]] as const) globalStyle(`.ec-table th:nth-child(${col})`, { width });
globalStyle(".ec-table tbody tr", { height: 64, "@media": { [mobile]: { height: "auto" } } });
globalStyle(".ec-table td", { padding: "8px", verticalAlign: "middle", borderTop: `1px solid ${vars.color.line}`, overflowWrap: "anywhere", fontSize: 13 });
globalStyle(".ec-name", { border: 0, background: "transparent", color: vars.color.text, padding: 0, textAlign: "left", display: "grid", alignContent: "center", gap: 2, width: "100%", minHeight: 40 });
globalStyle(".ec-name:hover", { textDecoration: "underline" });
globalStyle(".ec-name", { textDecoration: "none" });
globalStyle(".ec-name strong", { fontSize: 14, lineHeight: "20px" });
globalStyle(".ec-name small", { fontFamily: vars.font.mono, fontSize: 12, lineHeight: "18px", color: vars.color.textMuted, overflowWrap: "anywhere" });
globalStyle(".ec-address code", { display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: vars.color.textMuted, fontSize: 12 });
globalStyle(".ec-row-actions", { whiteSpace: "nowrap" });
globalStyle(".ec-row-action-buttons", { display: "flex", alignItems: "center", gap: vars.space.x2 });
globalStyle(".ec-row-action-buttons > .text-button", { display: "inline-flex", alignItems: "center", justifyContent: "center", height: 32, minHeight: 32, borderRadius: vars.radius.sm, padding: "0 8px", fontSize: 13, color: vars.color.text, "@media": { [mobile]: { minHeight: 40, height: 40, padding: "8px 12px" } } });
globalStyle(".ec-row-action-buttons > .text-button:hover:not(:disabled)", { background: vars.color.hover });
globalStyle(".ec-row-action-buttons > .row-delete-menu-trigger", { marginInlineStart: "auto" });
globalStyle(".ec-operation-message", { padding: "12px 0", borderBottom: `1px solid ${vars.color.line}`, overflowWrap: "anywhere" });
globalStyle(".ec-pagination", { display: "flex", justifyContent: "flex-end", alignItems: "center", gap: vars.space.x4, marginTop: vars.space.x4 });
globalStyle(".ec-drawer", {
  position: "fixed", zIndex: 51, inset: "50% auto auto 50%", transform: "translate(-50%, -50%)",
  maxWidth: "calc(100vw - 32px)", display: "flex", flexDirection: "column", overflow: "hidden",
});
globalStyle(".ec-drawer > header", { display: "flex", alignItems: "start", justifyContent: "space-between", flexShrink: 0, padding: vars.space.x6, gap: vars.space.x4, borderBottom: `1px solid ${vars.color.line}`, "@media": { [narrow]: { padding: vars.space.x4 } } });
globalStyle(".ec-drawer > header h2", { margin: 0, fontSize: 20 });
globalStyle(".ec-drawer > header p", { color: vars.color.textMuted, margin: "8px 0 0", fontSize: 13 });
globalStyle(".ec-drawer-body", { flex: 1, minHeight: 0, overflow: "auto", padding: vars.space.x6, overflowWrap: "anywhere", "@media": { [narrow]: { padding: vars.space.x4 } } });
globalStyle(".ec-editor-form", { display: "flex", flexDirection: "column", minHeight: 0, flex: 1 });
globalStyle(".ec-drawer footer", { display: "flex", flexWrap: "wrap", flexShrink: 0, gap: vars.space.x2, justifyContent: "flex-end", alignItems: "center", borderTop: `1px solid ${vars.color.line}`, padding: vars.space.x4, paddingBottom: `max(${vars.space.x4}, env(safe-area-inset-bottom))` });
globalStyle(".ec-save-state", { fontSize: 12, color: vars.color.textMuted, marginRight: "auto", "@media": { [narrow]: { width: "100%" } } });
globalStyle(".ec-fieldset", { border: 0, margin: "0 0 24px", padding: 0, minWidth: 0 });
globalStyle(".ec-fieldset legend", { fontWeight: 500, fontSize: 16, padding: "0 0 16px" });
globalStyle(".ec-form-grid", { display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: vars.space.x4, "@media": { [narrow]: { gridTemplateColumns: "minmax(0, 1fr)" } } });
globalStyle(".ec-form-grid label", { display: "grid", gap: vars.space.x2, fontSize: 13, minWidth: 0 });
globalStyle(".ec-form-grid .switch-control", { display: "flex" });
globalStyle(".ec-form-grid small", { fontSize: 12, color: vars.color.textMuted });
globalStyle(".ec-form-grid .ec-field-error", { color: vars.color.text, borderLeft: `2px solid ${vars.color.danger}`, paddingLeft: vars.space.x2 });
globalStyle(".ec-full", { gridColumn: "1 / -1" });
globalStyle(".ec-form-grid textarea", { resize: "vertical", minHeight: 72 });
globalStyle(".ec-advanced", { borderTop: `1px solid ${vars.color.line}`, paddingTop: vars.space.x4 });
globalStyle(".ec-advanced > summary", { cursor: "pointer", minHeight: 40, fontWeight: 500 });
globalStyle(".ec-vad", { marginTop: vars.space.x6 });
globalStyle(".ec-vad .ec-form-grid", { marginTop: vars.space.x4 });
globalStyle(".ec-fields", { display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: vars.space.x4, margin: "24px 0", "@media": { [narrow]: { gridTemplateColumns: "minmax(0, 1fr)" } } });
globalStyle(".ec-fields dt", { fontSize: 12, color: vars.color.textMuted });
globalStyle(".ec-fields dd", { margin: "8px 0 0", fontSize: 14 });
globalStyle(".ec-fields code", { whiteSpace: "normal", overflowWrap: "anywhere", fontSize: 13 });
globalStyle(".ec-fields > div:nth-child(4), .ec-fields > div:nth-child(7)", { gridColumn: "1 / -1" });
globalStyle(".ec-detail-section", { borderTop: `1px solid ${vars.color.line}`, marginTop: vars.space.x6, paddingTop: vars.space.x4 });
globalStyle(".ec-detail-tabs", { display: "flex", flexWrap: "wrap", gap: vars.space.x2, borderBottom: `1px solid ${vars.color.line}` });
globalStyle(".ec-detail-tabs button", { border: 0, borderRadius: 0, background: "transparent", color: vars.color.textMuted, minHeight: 40, padding: "8px 12px" });
globalStyle('.ec-detail-tabs button[data-state="active"]', { borderBottom: `2px solid ${vars.color.accent}`, color: vars.color.text });
globalStyle(".ec-directory-toolbar", { display: "flex", gap: vars.space.x2, alignItems: "center", margin: "24px 0", "@media": { [narrow]: { flexWrap: "wrap" } } });
globalStyle(".ec-directory-toolbar input", { minWidth: 0 });
globalStyle(".ec-directory-list", { listStyle: "none", padding: 0 });
globalStyle(".ec-directory-list li", { display: "grid", gap: vars.space.x2, padding: "16px 0", borderBottom: `1px solid ${vars.color.line}` });
globalStyle(".ec-directory-list code", { overflowWrap: "anywhere" });
globalStyle(".ec-confirm-overlay", { zIndex: 52 });
globalStyle(".ec-confirm", { zIndex: 53, maxHeight: "calc(100dvh - 32px)", overflow: "auto", overflowWrap: "anywhere" });
globalStyle(".ec-confirm .panel-actions", { flexWrap: "wrap" });
globalStyle(".ec-catalog-transfer form", { display: "grid", gap: vars.space.x2, marginTop: vars.space.x4 });
globalStyle(".ec-catalog-transfer .panel-actions", { justifyContent: "flex-end", borderTop: 0, padding: "8px 0 0" });
globalStyle(".ec-catalog-file", { display: "grid", gap: vars.space.x1, fontSize: 13 });
globalStyle(".ec-catalog-file-picker", { display: "flex", gap: vars.space.x2, alignItems: "center" });
globalStyle(".ec-catalog-file-picker button", { flexShrink: 0 });
globalStyle(".ec-catalog-file-picker span", { minWidth: 0, color: vars.color.text });
globalStyle(".ec-catalog-transfer .switch-control input", { accentColor: vars.color.primaryBg });
globalStyle(".ec-catalog-key-warning", { borderInlineStart: `2px solid ${vars.color.warning}`, paddingInlineStart: vars.space.x2 });
const overlayPanel = ":is(.ec-drawer, .confirm-dialog).ec-overlay-panel";
globalStyle(overlayPanel, {
  background: vars.color.canvas, border: `1px solid color-mix(in srgb, ${vars.color.accentMuted} 25%, transparent)`,
  borderRadius: 9, boxShadow: "none",
});
globalStyle(`[data-theme="vallum"] ${overlayPanel}`, {
  background: vars.color.surfaceMuted,
  borderColor: `color-mix(in srgb, ${vars.color.textTertiary} 25%, transparent)`,
});
globalStyle(".ec-console .page-heading", { "@media": { "screen and (max-width: 1100px)": { alignItems: "flex-start", flexDirection: "column", gap: vars.space.x4 } } });
globalStyle(".ec-table, .ec-table tbody", { "@media": { [mobile]: { display: "block" } } });
globalStyle(".ec-table thead, .ec-table .ec-address, .ec-table .ec-row-references", { "@media": { [mobile]: { display: "none" } } });
globalStyle(".ec-table tbody tr", { "@media": { [mobile]: {
  display: "grid", minHeight: 158, gridTemplateColumns: "minmax(0, 1fr) auto", columnGap: vars.space.x4,
  padding: "16px 0", borderBottom: `1px solid ${vars.color.line}`,
} } });
globalStyle(".ec-table td", { "@media": { [mobile]: { border: 0, padding: "4px 0" } } });
globalStyle(".ec-table td:first-child", { "@media": { [mobile]: { gridColumn: "1", gridRow: "1 / 3", minWidth: 0 } } });
globalStyle(".ec-table .ec-kind", { "@media": { [mobile]: { gridColumn: "2", gridRow: "1", textAlign: "right" } } });
globalStyle(".ec-table .ec-status", { "@media": { [mobile]: { gridColumn: "2", gridRow: "2", textAlign: "right" } } });
globalStyle(".ec-table .ec-row-actions", { "@media": { [mobile]: { gridColumn: "1 / -1", marginTop: vars.space.x2 } } });

// Figma 30 · 推理引擎：列表固定工具与表头，服务详情有独立任务区。
globalStyle(".workspace-page.ec-console", { height: "calc(100dvh - 64px)", display: "flex", flexDirection: "column", padding: "32px 0 24px", minHeight: 0 });
globalStyle(".ec-console h1", { fontSize: 24, fontWeight: 500, lineHeight: "34px" });
globalStyle(".ec-console .page-heading", { flexShrink: 0, marginBottom: 16 });
globalStyle(".ec-console .page-heading p", { fontSize: 12 });
globalStyle(".ec-console .ec-page-actions button", { fontWeight: 400, fontSize: 14 });
globalStyle(".ec-filters input, .ec-filters select", {
  height: 40, minHeight: 40, padding: "0 10px", fontSize: 13, fontWeight: 400, background: vars.color.surface, borderRadius: 3,
  "@media": { [mobile]: { borderRadius: vars.radius.sm } },
});
globalStyle(".ec-table-scroll", { flex: 1, minHeight: 0, overflow: "auto" });
globalStyle(".ec-table", { borderTop: 0 });
globalStyle(".ec-table thead", { position: "sticky", top: 0, zIndex: 1, background: vars.color.canvas });
globalStyle(".ec-table th", { fontWeight: 400, height: 40 });
for (const [col, width] of [[1, "21%"], [2, "12%"], [3, "24%"], [4, "16%"], [5, "8%"], [6, "19%"]] as const) globalStyle(`.ec-table th:nth-child(${col})`, { width });
globalStyle(".ec-table tbody tr", { height: 72 });
globalStyle(".ec-name", { display: "flex", alignItems: "center", gap: 16 });
globalStyle(".ec-name strong", { fontWeight: 500 });
globalStyle(".ec-name small, .ec-address small, .ec-status small", { display: "block", fontFamily: vars.font.body, fontSize: 12, lineHeight: "18px", color: vars.color.textMuted, marginTop: 2 });
globalStyle(".ec-kind-icon", { flex: "0 0 16.5px", width: 16.5, height: 16.5, background: vars.color.textMuted, maskSize: "contain", maskRepeat: "no-repeat", maskPosition: "center" });
for (const [kind, name] of Object.entries({ asr: "imgGlyph", vad: "imgGlyph1", llm: "imgGlyph2", tts: "imgGlyph3", embedding: "imgGlyph4", denoise: "imgGlyph5", diarization: "imgGlyph3" })) globalStyle(`.ec-icon-${kind}`, { maskImage: `url('/figma-sync/engine-list-${name}.svg')` });
globalStyle(".ec-status .status-chip", { background: "transparent", padding: 0, borderRadius: 0, fontWeight: 400 });
globalStyle(".ec-status .engine-unhealthy, .ec-status .engine-unavailable", { color: vars.color.danger });
globalStyle(".ec-table-footer", { display: "flex", justifyContent: "space-between", color: vars.color.textMuted, fontSize: 12, padding: "12px 8px 0", flexShrink: 0 });
globalStyle(".workspace-page.ec-console.ec-list", { "@media": { [mobile]: { width: "calc(100% - 32px)", height: "calc(100dvh - 56px)", paddingTop: 24 } } });
globalStyle(".ec-list .page-heading h1", { "@media": { [mobile]: { margin: 0, fontSize: 28, lineHeight: "35px", fontWeight: 700 } } });
globalStyle(".ec-console.ec-list .page-heading", { flexDirection: "row", alignItems: "center", gap: vars.space.x2 });
globalStyle(".ec-list .ec-page-actions", { flexWrap: "nowrap", flexShrink: 0 });
globalStyle(".ec-actions-menu", { position: "relative" });
globalStyle(".ec-list button.ec-actions-trigger", { width: 40, padding: 0, border: 0, fontSize: 22, lineHeight: 1 });
globalStyle('.ec-actions-trigger[aria-expanded="true"]', { background: vars.color.hover });
globalStyle(".ec-actions-options", {
  position: "absolute", insetInlineEnd: 0, top: `calc(100% + ${vars.space.x1})`, zIndex: 4, width: "max-content", minWidth: 168,
  display: "grid", gap: 2, padding: 4, border: `1px solid ${vars.color.lineStrong}`, borderRadius: vars.radius.md, background: vars.color.surface,
});
globalStyle(".ec-actions-options button", {
  minHeight: 36, textAlign: "start", whiteSpace: "nowrap", color: vars.color.text, background: "transparent", border: 0,
  padding: "0 12px", borderRadius: vars.radius.sm, cursor: "pointer",
});
globalStyle(".ec-actions-options button:hover:not(:disabled), .ec-actions-options button:focus-visible", { background: vars.color.hover });
globalStyle(".ec-actions-options button:focus-visible", { outlineOffset: -2 });
globalStyle(".ec-list .ec-filters", { "@media": { [mobile]: { marginBottom: vars.space.x2 } } });
globalStyle(".ec-list .ec-table", { "@media": { [mobile]: { borderTop: `1px solid ${vars.color.lineStrong}` } } });
globalStyle(".ec-list .ec-name .ec-kind-icon", { "@media": { [mobile]: { display: "none" } } });
globalStyle(".ec-list .ec-name strong", { "@media": { [mobile]: { fontWeight: 700 } } });
globalStyle(".ec-list .ec-name small", { "@media": { [mobile]: { fontFamily: vars.font.mono } } });
globalStyle(".ec-list .ec-status .status-chip", { "@media": { [mobile]: {
  minHeight: 24, padding: "0 8px", borderRadius: vars.radius.pill, background: vars.color.surfaceMuted, fontWeight: 600,
} } });
globalStyle('[data-theme="vallum"] .ec-list .ec-status .status-chip', { "@media": { [mobile]: { background: tokens.color.vallum.ivory.$value } } });
globalStyle(".ec-list .ec-status small", { "@media": { [mobile]: { lineHeight: "16px" } } });
globalStyle(".ec-service-detail", { flex: 1, minHeight: 0, display: "flex", flexDirection: "column" });
globalStyle(".ec-back", { alignSelf: "flex-start", marginBottom: 24, minHeight: 24, fontWeight: 400 });
globalStyle(".ec-service-heading", { display: "flex", alignItems: "center", gap: 16, marginBottom: 24, flexShrink: 0 });
globalStyle(".ec-service-heading h1", { margin: 0 });
globalStyle(".ec-service-heading p", { margin: "4px 0 0", fontSize: 12 });
globalStyle(".ec-service-heading .ec-page-actions", { marginLeft: "auto" });
globalStyle(".ec-service-icon", { flex: "0 0 32px", width: 32, height: 32, background: vars.color.textMuted, maskImage: "url('/figma-sync/engine-detail-img1.svg')", maskSize: "contain", maskRepeat: "no-repeat" });
globalStyle(".ec-service-views", { display: "flex", flexDirection: "column", flex: 1, minHeight: 0 });
globalStyle(".ec-service-scroll", { flex: 1, minHeight: 0, overflowY: "auto", paddingTop: 16 });
globalStyle(".ec-service-overview", { display: "grid", gridTemplateColumns: "minmax(0, 728fr) minmax(240px, 360fr)", gap: 32, alignItems: "start" });
globalStyle('.ec-service-overview[data-state="inactive"]', { display: "none" });
globalStyle(".ec-service-detail h2", { fontSize: 18, fontWeight: 500, margin: "0 0 24px" });
globalStyle(".ec-service-information > section + section", { marginTop: 24 });
globalStyle(".ec-availability", { display: "block", fontSize: 18, fontWeight: 500, marginBottom: 24 });
globalStyle(".ec-history-label", { fontSize: 12, marginBottom: 24 });
globalStyle(".ec-diagnostics", { display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 24 });
globalStyle(".ec-service-detail dt", { fontSize: 12, color: vars.color.textMuted });
globalStyle(".ec-service-detail dd", { margin: "8px 0 0", fontSize: 14, overflowWrap: "anywhere" });
globalStyle(".ec-service-detail .ec-fields", { margin: 0, gap: 24 });
globalStyle(".ec-service-detail .ec-fields > div", { gridColumn: "auto" });
globalStyle(".ec-service-detail .ec-fields > div:nth-child(3), .ec-service-detail .ec-fields > div:nth-child(4)", { gridColumn: "1 / -1" });
globalStyle(".ec-service-management", { borderLeft: `1px solid ${vars.color.line}`, padding: "24px 0 24px 24px" });
globalStyle(".ec-service-management section + section", { marginTop: 32 });
globalStyle(".ec-service-management strong", { fontWeight: 400 });
globalStyle(".ec-service-management p", { fontSize: 12, marginTop: 24 });
globalStyle(".ec-service-detail .ec-detail-tabs", { gap: 24, flexShrink: 0 });
globalStyle(".ec-service-detail .ec-detail-tabs button", { minWidth: 96, textAlign: "left", padding: "8px 0", fontSize: 14, fontWeight: 400 });
globalStyle(".workspace-page.ec-console.ec-detail", { "@media": { [mobile]: {
  width: "calc(100% - 32px)", height: "calc(100dvh - 56px)", paddingTop: 12, overflowY: "auto",
} } });
globalStyle(".ec-detail .ec-service-detail, .ec-detail .ec-service-scroll", { "@media": { [mobile]: { flex: "none", overflowY: "visible" } } });
globalStyle(".ec-service-heading", { "@media": { [mobile]: { alignItems: "flex-start", flexDirection: "column", gap: 12, marginBottom: 12 } } });
globalStyle(".ec-service-heading .ec-page-actions", { "@media": { [mobile]: { marginLeft: 0 } } });
globalStyle(".ec-service-heading .ec-service-icon", { "@media": { [mobile]: { display: "none" } } });
globalStyle(".ec-service-overview", { "@media": { [mobile]: { gridTemplateColumns: "minmax(0, 1fr)", gap: 16 } } });
globalStyle(".ec-service-management", { "@media": { [mobile]: { borderLeft: 0, padding: 0 } } });
globalStyle(".ec-service-detail h2", { "@media": { [mobile]: { fontSize: 14, marginBottom: 12, paddingBottom: 8, borderBottom: `1px solid ${vars.color.line}` } } });
globalStyle(".ec-service-detail .ec-detail-tabs button", { "@media": { [mobile]: { minWidth: 0 } } });
globalStyle(".ec-service-detail .ec-diagnostics, .ec-service-detail .ec-fields", { "@media": { [mobile]: { gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 12 } } });
globalStyle(".ec-service-detail .ec-fields > div:nth-child(3), .ec-service-detail .ec-fields > div:nth-child(4)", { "@media": { [mobile]: { gridColumn: "auto" } } });
globalStyle(".ec-reference-view", { paddingTop: 8 });
globalStyle(".ec-detail-refresh", { alignSelf: "flex-start", minHeight: 32, marginTop: 12 });
globalStyle(".drawer-backdrop.ec-editor-backdrop", { width: "100vw" });
globalStyle(".ec-editor-register", {
  left: "50vw", width: "75vw", height: "min(540px, 100dvh - 32px)",
  "@media": { [mobile]: { width: "calc(100vw - 32px)", height: "auto", maxHeight: "min(840px, 100dvh - 32px)" } },
});
globalStyle(".ec-editor-edit", { width: 560, height: "min(760px, 100dvh - 32px)" });
globalStyle(".ec-editor-form .ec-drawer-body", { display: "flex", flexDirection: "column" });
globalStyle(".ec-editor-columns, .ec-drawer-body > .ec-advanced", { flexShrink: 0 });
globalStyle(".ec-editor-register .ec-editor-columns", {
  display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", columnGap: vars.space.x6,
  "@media": { [mobile]: { gridTemplateColumns: "minmax(0, 1fr)" } },
});
globalStyle(".ec-form-grid", { gridTemplateColumns: "minmax(0, 1fr)" });
globalStyle(".ec-form-grid label", { fontWeight: 400 });
globalStyle(".ec-fieldset legend", { fontSize: 14, fontWeight: 500 });
globalStyle(".ec-form-grid input, .ec-form-grid select, .ec-form-grid textarea", { background: "transparent", fontWeight: 400, fontSize: 14 });

globalStyle(".ec-status small", { fontSize: 11, whiteSpace: "nowrap" });
globalStyle(".ec-row-actions button", { fontWeight: 400 });
globalStyle(".ec-directory-toolbar input", { maxWidth: 480 });
globalStyle(".ec-directory-toolbar button", { flexShrink: 0 });
globalStyle(".ec-editor-form .ec-form-grid", { gap: 16 });
globalStyle(".ec-editor-form .ec-fieldset", { marginBottom: 24 });
globalStyle(".ec-editor-register .ec-form-grid", { gap: 12 });
globalStyle(".ec-editor-register > header", {
  alignItems: "center", padding: "16px 20px",
  "@media": { [mobile]: { paddingBlock: 20 } },
});
globalStyle(".ec-editor-register > header h2", { fontSize: 18, lineHeight: "22px", fontWeight: 500 });
globalStyle(".ec-editor-register > header p", { fontSize: 12, lineHeight: "18px" });
globalStyle(".ec-editor-register .ec-drawer-body", { "@media": { [mobile]: { padding: 20 } } });
globalStyle(".ec-editor-register .ec-fieldset", { marginBottom: 16 });
globalStyle(".ec-editor-register .ec-fieldset legend", { fontSize: 18, lineHeight: "24px", paddingBottom: 12 });
globalStyle(".ec-editor-register .ec-form-grid label", { fontSize: 14, lineHeight: "22px", gap: vars.space.x1 });
globalStyle(".ec-editor-register .ec-form-grid label.switch-control", { gap: vars.space.x3 });
globalStyle(".ec-editor-register .ec-connection-grid", {
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))", alignItems: "start",
  "@media": { [mobile]: { gridTemplateColumns: "minmax(0, 1fr)" } },
});
globalStyle(".ec-editor-register .ec-form-grid :is(input:not([type='checkbox']), select, textarea)", {
  background: vars.color.surface, borderRadius: 2, paddingInline: 10,
});
globalStyle(".ec-editor-register .ec-form-grid :is(input:not([type='checkbox']), select)", { height: 32, minHeight: 32 });
globalStyle(".ec-editor-register .ec-advanced", { borderTop: 0, paddingTop: 0 });
globalStyle(".ec-editor-register .ec-advanced > summary", { minHeight: 32 });
globalStyle(".ec-editor-register footer", {
  padding: "20px",
  paddingBottom: "max(20px, env(safe-area-inset-bottom))",
  "@media": { [mobile]: { paddingBlock: "23px max(23px, env(safe-area-inset-bottom))" } },
});
globalStyle(".ec-editor-register footer button", { minHeight: 32, padding: "0 10px", borderRadius: 2, fontSize: 14, fontWeight: 400 });
globalStyle(".ec-editor-register footer .ec-save-state:empty", { display: "none" });
globalStyle(".ec-editor-register footer .ec-register-cancel", { minWidth: 64, color: vars.color.text });
globalStyle(".ec-editor-register footer .secondary-button", { minWidth: 88 });
globalStyle(".ec-editor-register footer .primary-button", { minWidth: 128 });
globalStyle(".ec-editor-register footer :is(.ec-register-cancel, .secondary-button, .primary-button)", {
  "@media": { "screen and (max-width: 360px)": { minWidth: 0, paddingInline: 6 } },
});

globalStyle(".ec-service-llm, .ec-service-tts", { width: 22, height: 22, flexBasis: 22 });
globalStyle(".ec-service-llm", { maskImage: "url('/figma-sync/engine-models-imgGlyph.svg')" });
globalStyle(".ec-service-tts", { maskImage: "url('/figma-sync/engine-voices-imgGlyph.svg')" });
globalStyle(".ec-directory-toolbar", { margin: "0 0 16px", gap: 16 });
globalStyle(".ec-directory-count", { marginLeft: "auto", fontSize: 12, color: vars.color.textMuted, whiteSpace: "nowrap" });
globalStyle(".ec-resource-table", { width: "100%", borderCollapse: "collapse", tableLayout: "fixed" });
globalStyle(".ec-resource-table th", { fontSize: 12, color: vars.color.textMuted, fontWeight: 400, textAlign: "left", height: 40, borderBottom: `1px solid ${vars.color.line}`, padding: 8 });
globalStyle(".ec-resource-table td", { fontSize: 14, fontWeight: 400, height: 72, borderBottom: `1px solid ${vars.color.line}`, padding: 8, overflowWrap: "anywhere" });
globalStyle(".ec-resource-table th:first-child", { width: "57%" });
globalStyle(".ec-resource-table th:last-child", { width: 160 });
globalStyle(".ec-resource-table .text-button", { minHeight: 32, fontWeight: 400, color: vars.color.text, fontSize: 14 });
globalStyle(".ec-resource-table .text-button + .text-button", { marginLeft: 16 });
globalStyle(".ec-voice-table th:first-child", { width: "24%" });
globalStyle(".ec-voice-table td", { height: 88 });
globalStyle(".ec-voice-table strong, .ec-voice-table code", { display: "block", fontWeight: 500 });
globalStyle(".ec-voice-table code", { color: vars.color.textMuted, fontSize: 12, fontWeight: 400, marginTop: 4 });
globalStyle(".ec-voice-directory .ec-directory-count", { "@media": { [mobile]: { marginLeft: 0, marginRight: "auto" } } });
globalStyle(".ec-voice-table, .ec-voice-table tbody", { "@media": { [mobile]: { display: "block" } } });
globalStyle(".ec-voice-table", { "@media": { [mobile]: { borderTop: `1px solid ${vars.color.line}` } } });
globalStyle(".ec-voice-table thead, .ec-voice-table .ec-voice-name code", { "@media": { [mobile]: { display: "none" } } });
globalStyle(".ec-voice-table tbody tr", { "@media": { [mobile]: {
  display: "grid", gridTemplateColumns: "fit-content(36%) minmax(0, 1fr) auto",
  gridTemplateAreas: '"name name actions" "language capabilities capabilities" "availability availability availability"',
  alignItems: "center", columnGap: vars.space.x2, rowGap: vars.space.x1,
  padding: "16px 0", borderBottom: `1px solid ${vars.color.line}`,
} } });
globalStyle(".ec-voice-table tbody td", { "@media": { [mobile]: { display: "block", height: "auto", padding: 0, border: 0, minWidth: 0 } } });
globalStyle(".ec-voice-table .ec-voice-name", { "@media": { [mobile]: { gridArea: "name" } } });
globalStyle(".ec-voice-table .ec-voice-name strong", { "@media": { [mobile]: { fontWeight: 600 } } });
globalStyle(".ec-voice-table .ec-voice-language", { "@media": { [mobile]: { gridArea: "language" } } });
globalStyle(".ec-voice-table .ec-voice-capabilities", { "@media": { [mobile]: { gridArea: "capabilities" } } });
globalStyle(".ec-voice-table .ec-voice-availability", { "@media": { [mobile]: { gridArea: "availability" } } });
globalStyle(".ec-voice-table :is(.ec-voice-language, .ec-voice-capabilities, .ec-voice-availability)", { "@media": { [mobile]: { fontSize: 12, color: vars.color.textMuted } } });
globalStyle(".ec-voice-table .ec-voice-capabilities::before", { "@media": { [mobile]: { content: '"· "' } } });
globalStyle(".ec-voice-table .ec-voice-actions", { "@media": { [mobile]: { gridArea: "actions", display: "flex", alignItems: "center", gap: vars.space.x2 } } });
globalStyle(".ec-voice-table .ec-voice-actions button", { "@media": { [mobile]: { fontSize: 13 } } });
globalStyle(".ec-voice-table .ec-voice-actions .ec-voice-preview", { "@media": { [mobile]: {
  minWidth: 70, minHeight: 36, marginLeft: 0, border: `1px solid ${vars.color.lineStrong}`, borderRadius: vars.radius.md, background: "transparent",
} } });
globalStyle(".ec-reference-view > header", { display: "flex", justifyContent: "space-between", alignItems: "center" });
globalStyle(".ec-reference-content", { padding: "48px 32px", fontSize: 14 });
globalStyle(".ec-reference-content > p:last-child", { fontSize: 12, marginTop: 24 });

globalStyle(".ec-filters label:has(select)::after", { content: "''", position: "absolute", right: 8, top: 12, width: 16, height: 16, background: vars.color.textMuted, maskImage: "url('/figma-sync/engine-list-img16.svg')", maskRepeat: "no-repeat", pointerEvents: "none" });
globalStyle(".ec-filters select", { appearance: "none", paddingRight: 32 });

const desktopList = ".workspace-page.ec-console.ec-list";
globalStyle(desktopList, { "@media": { [desktop]: {
  width: `calc(100% - 2 * ${vars.space.x12})`, maxWidth: "none", containerType: "inline-size",
} } });
// 滚动条使用右侧留白，表头和记录始终按页面内容宽度计算列宽。
globalStyle(`${desktopList} .ec-table-scroll`, { "@media": { [desktop]: { marginInlineEnd: -16, overflowX: "hidden" } } });
globalStyle(`${desktopList} .ec-table`, { "@media": { [desktop]: { width: "100cqi" } } });
globalStyle(`${desktopList} .ec-table th`, { "@media": { [desktop]: { width: "auto" } } });
[280, 136, 384, 224, 96, 224].forEach((width, index) => {
  const proportion = width / 1344 * 100;
  globalStyle(`${desktopList} .ec-table col:nth-child(${index + 1})`, { "@media": { [desktop]: {
    width: [`${proportion}%`, `round(nearest, ${proportion}cqi, 1px)`],
  } } });
});

globalStyle(".ec-form-grid .switch-control", { minHeight: 48, gap: 12 });
globalStyle(".ec-form-grid .switch-control input", { width: 20, height: 20, minHeight: 20, margin: 0, accentColor: vars.color.primaryBg });
