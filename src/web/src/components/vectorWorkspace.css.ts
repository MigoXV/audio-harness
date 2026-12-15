import { globalStyle } from "@vanilla-extract/css";
import { vars } from "../styles/theme.css";

// Figma 50 · 向量检索：连续表面的结构化登记工作区。
globalStyle(".vector-workspace.workspace-page", { paddingTop: 24, paddingBottom: 24 });
globalStyle(".vector-workspace .page-heading", { paddingBottom: 0 });
globalStyle(".vector-workspace h1", { fontSize: 28, fontWeight: 500 });
globalStyle(".vector-workspace .page-heading p", { fontSize: 14 });
globalStyle(".vector-space-list > button strong", { fontWeight: 500 });
globalStyle(".vector-space-header", { paddingBottom: 16 });
globalStyle(".vector-space-header h2", { fontSize: 18, fontWeight: 500 });
globalStyle(".vector-workspace .vector-form", { gap: 24, padding: "16px 0 0" });
globalStyle(".vector-workspace .vector-audio-input", { gap: 12 });
globalStyle(".vector-workspace .vector-audio-source-frame", { border: 0, background: "transparent", borderRadius: 0 });
globalStyle(".vector-workspace .vector-audio-dropzone", { minHeight: 64, padding: "12px 16px", border: `1px dashed ${vars.color.line}`, borderRadius: 0 });
globalStyle(".vector-workspace .vector-audio-source-copy strong", { fontSize: 14, fontWeight: 500 });
globalStyle(".vector-workspace .vector-audio-source-copy small", { fontSize: 12, marginTop: 2 });
globalStyle(".vector-workspace .vector-vad-settings", { padding: "16px 0 0", border: 0, background: "transparent", display: "flex", alignItems: "start", gap: 24, flexWrap: "wrap" });
globalStyle(".vector-vad-postprocessing", { flex: "1 1 180px", margin: 0 });
globalStyle(".vector-vad-postprocessing summary", { fontSize: 12, minHeight: 32, display: "list-item", alignContent: "center" });
globalStyle(".vector-workspace .vector-vad-audio", { flexBasis: "100%" });
globalStyle(".vector-enrollment-list", { overflowX: "auto" });
globalStyle(".vector-config-table", { width: "100%", borderCollapse: "collapse", tableLayout: "fixed", fontSize: 12 });
globalStyle(".vector-config-table th, .vector-config-table td", { textAlign: "left", borderBottom: `1px solid ${vars.color.line}`, padding: "6px 8px", fontWeight: 400, height: 44 });
globalStyle(".vector-config-table thead th", { height: 32, fontSize: 12, color: vars.color.textMuted });
globalStyle(".vector-config-table th:first-child", { width: 36, paddingLeft: 0 });
globalStyle(".vector-config-table th:nth-child(2)", { width: "26%" });
globalStyle(".vector-config-table th:nth-child(3)", { width: "30%" });
globalStyle(".vector-config-table th:last-child", { width: 76 });
globalStyle(".vector-config-table strong", { fontWeight: 400, overflowWrap: "anywhere" });
globalStyle(".vector-config-table small", { marginLeft: 8, color: vars.color.textMuted });
globalStyle(".vector-workspace .feature-metadata", { margin: 0, padding: 0, border: 0, minWidth: 0, gridTemplateColumns: "repeat(2, minmax(0, 1fr))", columnGap: 32, rowGap: 24 });
globalStyle(".feature-metadata legend", { padding: "0 0 16px", fontSize: 12, fontWeight: 500 });
globalStyle(".vector-workspace .json-editor", { minHeight: 48, height: 48, border: 0, borderBottom: `1px solid ${vars.color.line}`, borderRadius: 0, background: "transparent", padding: "4px 8px", fontSize: 12 });
globalStyle(".vector-form-actions", { display: "flex", justifyContent: "flex-end", borderTop: `1px solid ${vars.color.line}`, paddingTop: 12 });
globalStyle(".vector-workspace .vector-layout", {
  gridTemplateColumns: "224px minmax(0, 1fr)", gap: vars.space.x6,
  "@media": { "screen and (max-width: 860px)": { gridTemplateColumns: "minmax(0, 1fr)" } },
});
globalStyle(".vector-workspace .vector-space-list", {
  display: "grid", gap: vars.space.x2, alignContent: "start", minWidth: 0,
  "@media": { "screen and (max-width: 860px)": { padding: "0 0 16px", borderRight: 0 } },
});
globalStyle(".vector-space-list .vector-collection", { display: "grid", textAlign: "start", justifyContent: "stretch", overflowWrap: "anywhere" });
globalStyle(".vector-main, .vector-form, .vector-form > *, .vector-audio-input, .vector-vad-settings > *", { minWidth: 0 });
globalStyle(".vector-enrollment-list .vector-config-table", { minWidth: 630 });
globalStyle(".vector-workspace .vector-vad-settings", { flexWrap: "wrap" });
globalStyle(".vector-workspace .vector-vad-settings > .mi-field", { flex: "1 1 220px" });
globalStyle(".vector-workspace .feature-metadata", {
  "@media": { "screen and (max-width: 600px)": { gridTemplateColumns: "minmax(0, 1fr)" } },
});
globalStyle(".vector-space-list .mi-button[data-selected] .vector-collection-count", { color: "inherit" });
globalStyle(".vector-space-list .mi-button[data-selected] strong", { fontWeight: vars.weight.heading });
