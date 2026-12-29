import { globalStyle } from "@vanilla-extract/css";
import { vars } from "../../styles/theme.css";

const mobile = "screen and (max-width: 900px)";
const narrow = "screen and (max-width: 600px)";
const desktop = "screen and (min-width: 1101px)";
globalStyle(".ec-page-actions, .ec-inline-actions", { display: "flex", flexWrap: "wrap", gap: vars.space.x2, alignItems: "center" });
globalStyle(".ec-capabilities", { display: "flex", alignItems: "center", flexShrink: 0, gap: vars.space.x2 });
globalStyle(".ec-capability-tabs strong", { fontWeight: 600, fontVariantNumeric: "tabular-nums" });
globalStyle(".ec-capability-short", { display: "none", "@media": { [mobile]: { display: "inline" } } });
globalStyle(".ec-capability-long", { "@media": { [mobile]: { display: "none" } } });
globalStyle(".ec-unhealthy-shortcut", {
  flexShrink: 0, minHeight: 32, color: vars.color.danger, fontWeight: 400,
  "@media": { [mobile]: { display: "none" } },
});
globalStyle(".ec-filters", { display: "flex", flexWrap: "wrap", gap: vars.space.x2, alignItems: "center", margin: "16px 0", flexShrink: 0 });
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
globalStyle(".ec-operation-message", { padding: "12px 0", borderBottom: `1px solid ${vars.color.line}`, overflowWrap: "anywhere" });
globalStyle(".ec-pagination", { display: "flex", alignItems: "center", gap: vars.space.x2, marginInlineStart: "auto" });
globalStyle(".ec-pagination .mi-field", { width: 112 });
globalStyle(".ec-editor-form", { display: "flex", flexDirection: "column", minHeight: 0, flex: 1 });
globalStyle(".ec-editor-form footer", { display: "flex", flexWrap: "wrap", flexShrink: 0, gap: vars.space.x2, justifyContent: "flex-end", alignItems: "center", borderTop: `1px solid ${vars.color.line}`, padding: vars.space.x4, paddingBottom: `max(${vars.space.x4}, env(safe-area-inset-bottom))` });
globalStyle(".ec-save-state", { fontSize: 12, color: vars.color.textMuted, marginRight: "auto", "@media": { [narrow]: { width: "100%" } } });
globalStyle(".ec-fieldset", { border: 0, margin: "0 0 24px", padding: 0, minWidth: 0 });
globalStyle(".ec-fieldset legend", { fontWeight: 500, fontSize: 16, padding: "0 0 16px" });
globalStyle(".ec-form-grid", { display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: vars.space.x4, "@media": { [narrow]: { gridTemplateColumns: "minmax(0, 1fr)" } } });
globalStyle(".ec-form-grid .switch-control", { display: "flex" });
globalStyle(".ec-form-grid small", { fontSize: 12, color: vars.color.textMuted });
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
globalStyle(".ec-directory-toolbar", { display: "flex", gap: vars.space.x2, alignItems: "center", margin: "24px 0", "@media": { [narrow]: { flexWrap: "wrap" } } });
globalStyle(".ec-directory-toolbar input", { minWidth: 0 });
globalStyle(".ec-directory-list", { listStyle: "none", padding: 0 });
globalStyle(".ec-directory-list li", { display: "grid", gap: vars.space.x2, padding: "16px 0", borderBottom: `1px solid ${vars.color.line}` });
globalStyle(".ec-directory-list code", { overflowWrap: "anywhere" });
globalStyle(".ec-catalog-transfer form", { display: "grid", gap: vars.space.x2, marginTop: vars.space.x4 });
globalStyle(".ec-catalog-transfer .panel-actions", { justifyContent: "flex-end", borderTop: 0, padding: "8px 0 0" });
globalStyle(".ec-catalog-file", { display: "grid", gap: vars.space.x1, fontSize: 13 });
globalStyle(".ec-catalog-file-picker", { display: "flex", gap: vars.space.x2, alignItems: "center" });
globalStyle(".ec-catalog-file-picker button", { flexShrink: 0 });
globalStyle(".ec-catalog-file-picker span", { minWidth: 0, color: vars.color.text });
globalStyle(".ec-catalog-key-warning", { borderInlineStart: `2px solid ${vars.color.warning}`, paddingInlineStart: vars.space.x2 });
globalStyle(".ec-table, .ec-table tbody", { "@media": { [mobile]: { display: "block" } } });
globalStyle(".ec-table thead, .ec-table .ec-address, .ec-table .ec-row-references", { "@media": { [mobile]: { display: "none" } } });
globalStyle(".ec-table tbody tr", { "@media": { [mobile]: {
  display: "grid", minHeight: 132, gridTemplateColumns: "minmax(0, 1fr) auto", columnGap: vars.space.x4,
  padding: "8px 0", borderBottom: `1px solid ${vars.color.line}`,
} } });
globalStyle(".ec-table td", { "@media": { [mobile]: { border: 0, padding: "4px 0" } } });
globalStyle(".ec-table td:first-child", { "@media": { [mobile]: { gridColumn: "1", gridRow: "1 / 3", minWidth: 0 } } });
globalStyle(".ec-table .ec-kind", { "@media": { [mobile]: { gridColumn: "2", gridRow: "1", textAlign: "right" } } });
globalStyle(".ec-table .ec-status", { "@media": { [mobile]: { gridColumn: "2", gridRow: "2", textAlign: "right" } } });
globalStyle(".ec-table .ec-row-actions", { "@media": { [mobile]: { gridColumn: "1 / -1" } } });

// Figma 30 · 推理引擎：列表固定工具与表头，服务详情有独立任务区。
globalStyle(".workspace-page.ec-console", { display: "flex", flexDirection: "column", paddingBottom: vars.space.x6, minHeight: 0 });
globalStyle(".ec-detail h1", { fontSize: 24, fontWeight: 500, lineHeight: "34px" });
globalStyle(".ec-table", { borderTop: 0 });
globalStyle(".ec-table thead", { position: "sticky", top: "var(--app-topbar-height, 64px)", zIndex: 1, background: vars.color.canvas });
globalStyle(".ec-table th", { fontWeight: 400, height: 40 });
for (const [col, width] of [[1, "21%"], [2, "12%"], [3, "24%"], [4, "16%"], [5, "8%"], [6, "19%"]] as const) globalStyle(`.ec-table th:nth-child(${col})`, { width });
globalStyle(".ec-table tbody tr", { height: 72 });
globalStyle(".ec-name", { display: "flex", alignItems: "center", gap: 16 });
globalStyle(".ec-name strong", { fontWeight: 500 });
globalStyle(".ec-name small, .ec-address small, .ec-status small", { display: "block", fontFamily: vars.font.body, fontSize: 12, lineHeight: "18px", color: vars.color.textMuted, marginTop: 2 });
globalStyle(".ec-kind-icon", { flex: "0 0 16.5px", width: 16.5, height: 16.5, background: vars.color.textMuted, maskSize: "contain", maskRepeat: "no-repeat", maskPosition: "center" });
for (const [kind, name] of Object.entries({ asr: "imgGlyph", vad: "imgGlyph1", llm: "imgGlyph2", tts: "imgGlyph3", embedding: "imgGlyph4", denoise: "imgGlyph5" })) globalStyle(`.ec-icon-${kind}`, { maskImage: `url('/figma-sync/engine-list-${name}.svg')` });
globalStyle(".ec-icon-diarization", { maskImage: "url('/workflow-icons/people.svg')" });
globalStyle(".ec-status .status-chip", { background: "transparent", padding: 0, borderRadius: 0, fontWeight: 400 });
globalStyle(".ec-status .engine-unhealthy, .ec-status .engine-unavailable", { color: vars.color.danger });
globalStyle(".workspace-page.ec-console.ec-list", {
  height: "calc(100dvh - var(--app-topbar-height))", paddingBottom: vars.space.x4,
});
globalStyle(".workspace-page.ec-list > .page-heading", {
  flexShrink: 0, gridTemplateColumns: "minmax(0, 1fr) auto",
});
globalStyle(".ec-list .ec-table .ec-row-actions", { "@media": { [mobile]: { paddingBlock: 0 } } });
globalStyle(".ec-list .ec-table :is(.ec-kind, .ec-status)", { "@media": { [mobile]: { paddingBlock: 2 } } });
globalStyle(".ec-records", { flex: "1 0 0", minHeight: 114, "@media": { [mobile]: { minHeight: 134 } } });
globalStyle(".ec-table-footer", {
  display: "flex", alignItems: "center", flexShrink: 0, minHeight: 56, borderTop: `1px solid ${vars.color.line}`,
  color: vars.color.textMuted, fontSize: 13, fontVariantNumeric: "tabular-nums",
});
globalStyle(".ec-table-footer:has(.ec-pagination) > span", { "@media": { [narrow]: { display: "none" } } });
globalStyle(".ec-name > span:last-child", { minWidth: 0 });
globalStyle(".ec-name strong, .ec-name small, .ec-address small", {
  display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
});
globalStyle(".ec-list .ec-page-actions", { position: "relative", flexWrap: "nowrap", flexShrink: 0 });
globalStyle(".ec-list .ec-filters", { "@media": { [mobile]: { marginBottom: vars.space.x2 } } });
globalStyle(".ec-list .ec-table", { "@media": { [mobile]: { borderTop: `1px solid ${vars.color.lineStrong}` } } });
globalStyle(".ec-list .ec-name", { "@media": { [mobile]: { gap: vars.space.x2 } } });
globalStyle(".ec-list .ec-name strong", { "@media": { [mobile]: { fontWeight: 700 } } });
globalStyle(".ec-list .ec-name small", { "@media": { [mobile]: { fontFamily: vars.font.mono } } });
globalStyle(".ec-list .ec-status .status-chip", { "@media": { [mobile]: {
  minHeight: 24, padding: "0 8px", borderRadius: vars.radius.pill, background: vars.color.surfaceMuted, fontWeight: 600,
} } });
globalStyle(".ec-list .ec-status small", { "@media": { [mobile]: { lineHeight: "16px" } } });
globalStyle(".ec-service-detail", { flex: 1, minHeight: 0, display: "flex", flexDirection: "column" });
globalStyle(".ec-back", { alignSelf: "flex-start", marginBottom: 24, minHeight: 24, fontWeight: 400 });
globalStyle(".ec-service-heading", { display: "flex", alignItems: "center", gap: 16, marginBottom: 24, flexShrink: 0 });
globalStyle(".ec-service-heading h1", { margin: 0 });
globalStyle(".ec-service-heading p", { margin: "4px 0 0", fontSize: 12 });
globalStyle(".ec-service-heading .ec-page-actions", { marginLeft: "auto" });
globalStyle(".ec-service-icon", { flex: "0 0 32px", width: 32, height: 32, background: vars.color.textMuted, maskImage: "url('/figma-sync/engine-detail-img1.svg')", maskSize: "contain", maskRepeat: "no-repeat" });
globalStyle(".ec-service-views", { display: "flex", flexDirection: "column", flex: 1, minHeight: 0 });
globalStyle(".ec-service-content", { paddingTop: 16 });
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
globalStyle(".workspace-page.ec-console.ec-detail", {
  paddingTop: vars.space.x8,
  "@media": { [mobile]: { width: "calc(100% - 32px)", paddingTop: 12 } },
});
globalStyle(".ec-service-heading", { "@media": { [mobile]: { alignItems: "flex-start", flexDirection: "column", gap: 12, marginBottom: 12 } } });
globalStyle(".ec-service-heading .ec-page-actions", { "@media": { [mobile]: { marginLeft: 0 } } });

globalStyle(".ec-service-overview", { "@media": { [mobile]: { gridTemplateColumns: "minmax(0, 1fr)", gap: 16 } } });
globalStyle(".ec-service-management", { "@media": { [mobile]: { borderLeft: 0, padding: 0 } } });
globalStyle(".ec-service-detail h2", { "@media": { [mobile]: { fontSize: 14, marginBottom: 12, paddingBottom: 8, borderBottom: `1px solid ${vars.color.line}` } } });
globalStyle(".ec-service-detail .ec-diagnostics, .ec-service-detail .ec-fields", { "@media": { [mobile]: { gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 12 } } });
globalStyle(".ec-service-detail .ec-fields > div:nth-child(3), .ec-service-detail .ec-fields > div:nth-child(4)", { "@media": { [mobile]: { gridColumn: "auto" } } });
globalStyle(".ec-reference-view", { paddingTop: 8 });
globalStyle(".ec-detail-refresh", { alignSelf: "flex-start", minHeight: 32, marginTop: 12 });
globalStyle(".ec-editor-form .ec-drawer-body", { display: "flex", flexDirection: "column" });
globalStyle(".ec-editor-columns, .ec-drawer-body > .ec-advanced", { flexShrink: 0 });
globalStyle(".ec-editor-columns", {
  display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", columnGap: vars.space.x6,
  "@media": { [mobile]: { gridTemplateColumns: "minmax(0, 1fr)" } },
});
globalStyle(".ec-form-grid", { gridTemplateColumns: "minmax(0, 1fr)" });
globalStyle(".ec-form-grid label", { fontWeight: 400 });
globalStyle(".ec-fieldset legend", { fontSize: 14, fontWeight: 500 });

globalStyle(".ec-status small", { fontSize: 11, whiteSpace: "nowrap" });
globalStyle(".ec-row-actions button", { fontWeight: 400 });
globalStyle(".ec-directory-toolbar input", { maxWidth: 480 });
globalStyle(".ec-directory-toolbar button", { flexShrink: 0 });
globalStyle(".ec-editor-form .ec-form-grid", { gap: 16 });
globalStyle(".ec-editor-form .ec-fieldset", { marginBottom: 24 });
globalStyle(".ec-editor-register .ec-form-grid", { gap: 12 });
globalStyle(".ec-editor-register .ec-fieldset", { marginBottom: 16 });
globalStyle(".ec-editor-register .ec-fieldset legend", { fontSize: 18, lineHeight: "24px", paddingBottom: 12 });
globalStyle(".ec-editor-register .ec-connection-grid", {
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))", alignItems: "start",
  "@media": { [mobile]: { gridTemplateColumns: "minmax(0, 1fr)" } },
});
globalStyle(".ec-editor-register .ec-advanced", { borderTop: 0, paddingTop: 0 });
globalStyle(".ec-editor-register .ec-advanced > summary", { minHeight: 32 });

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

const desktopList = ".workspace-page.ec-console.ec-list";
globalStyle(`${desktopList} .ec-table th`, { "@media": { [desktop]: { width: "auto" } } });
[280, 136, 384, 224, 96, 224].forEach((width, index) => {
  globalStyle(`${desktopList} .ec-table col:nth-child(${index + 1})`, { "@media": { [desktop]: {
    width: `${width / 1344 * 100}%`,
  } } });
});

globalStyle(".ec-form-grid .switch-control", { minHeight: 48, gap: 12 });
globalStyle(".ec-capability-tabs", { minWidth: 0 });
globalStyle(".ec-capability-tabs .mi-tab-list", {
  flexWrap: "wrap", rowGap: 0,
  "@media": { [mobile]: { columnGap: vars.space.x3 } },
});
globalStyle(".ec-capability-tabs .ec-kind-icon", { order: -1, background: "currentColor" });
const shortScreen = "screen and (max-height: 700px)";
globalStyle(".workspace-page.ec-console.ec-list", {
  "@media": { [shortScreen]: { paddingTop: vars.space.x2, paddingBottom: 0 } },
});
globalStyle(".workspace-page.ec-list > .page-heading", { "@media": { [shortScreen]: { marginBottom: vars.space.x1 } } });
globalStyle(".ec-list .ec-filters", { "@media": { [shortScreen]: { marginBlock: vars.space.x1, rowGap: vars.space.x1 } } });
globalStyle(".ec-capability-tabs .mi-tab-item", { "@media": { [shortScreen]: { minHeight: 32, fontSize: 13 } } });
globalStyle(".ec-capability-tabs .mi-tab-label", { "@media": { [shortScreen]: { paddingBlock: vars.space.x1 } } });
globalStyle(".ec-filters .mi-search", { flex: "1 1 320px", maxWidth: 480 });
globalStyle(".ec-filters .mi-field", { width: 136, "@media": { [narrow]: { flex: "1 1 128px" } } });
globalStyle(".ec-editor-form footer", { gap: vars.space.x2, justifyContent: "flex-end", padding: "16px 0 0" });
