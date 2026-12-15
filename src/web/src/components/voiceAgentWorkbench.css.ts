import { globalStyle } from "@vanilla-extract/css";
import { vars } from "../styles/theme.css";

const desktop = "screen and (min-width: 1101px)";

// 智能体详情的四个阶段共用对象栏与页签，避免切换阶段时入口跳位。
globalStyle(".agent-workspace.workspace-page", { "@media": { [desktop]: { width: "100%", margin: 0, padding: 0 } } });
globalStyle(".agent-workspace.workspace-page:not(.agent-section-page)", { "@media": { [desktop]: { height: "calc(100dvh - 64px)" } } });
globalStyle(".agent-workspace .agent-workbench", { gap: 0, "@media": { [desktop]: { minHeight: 0, gridTemplateColumns: "200px minmax(0, 1fr)" } } });
globalStyle(".agent-workspace > .audio-builder", { "@media": { [desktop]: { height: "100%" } } });
globalStyle(".agent-workspace .agent-workbench.palette-closed", { "@media": { [desktop]: { gridTemplateColumns: "52px minmax(0, 1fr)" } } });
globalStyle(".agent-workbench .workbench-sidebar", { background: vars.color.canvas, border: 0, borderRadius: 0, minHeight: 0, "@media": { [desktop]: { width: "100%", height: "100%", position: "static" } } });
globalStyle(".agent-workbench.palette-open .workbench-sidebar > header", { display: "none" });
globalStyle(".audio-builder.agent-workbench.palette-open .workbench-sidebar-body", { height: "100%", minHeight: 0, overflow: "hidden" });
globalStyle(".agent-sidebar-content", { flex: 1, minHeight: 0, padding: "28px 20px 24px" });
globalStyle(".audio-builder .agent-sidebar-content", { overflowY: "auto", overscrollBehavior: "contain" });
globalStyle(".agent-workbench .builder-workflow-summary", { padding: 0, border: 0 });
globalStyle(".agent-workbench .builder-back-link", { marginBottom: 28 });
globalStyle(".agent-workbench .builder-workflow-title", { flexDirection: "column", alignItems: "flex-start", gap: 4 });
globalStyle(".agent-workbench .builder-workflow-title h1", { fontSize: 18, fontWeight: 500, whiteSpace: "normal", overflowWrap: "anywhere" });
globalStyle(".agent-workbench .builder-workflow-title .status-chip", { padding: 0, minHeight: 24, background: "transparent", border: 0 });
globalStyle(".agent-workbench .builder-workflow-summary p", { fontSize: 11, overflowWrap: "anywhere" });
globalStyle(".agent-workbench .builder-sidebar-alert", { margin: "16px 0 0" });
globalStyle(".agent-workbench .workbench-sidebar-footer", { position: "static", flexShrink: 0, padding: "12px 20px 16px", border: 0, marginTop: 0, background: vars.color.canvas });
globalStyle(".agent-save-bar", { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, minHeight: 32 });
globalStyle(".agent-save-status", { display: "flex", alignItems: "center", gap: 6, color: vars.color.textMuted, fontSize: 12, fontWeight: 400 });
globalStyle(".agent-save-status i", { width: 6, height: 6, flexShrink: 0, borderRadius: "50%", background: vars.color.success });
globalStyle(".agent-save-status.save-dirty i, .agent-save-status.save-saving i", { background: vars.color.warning });
globalStyle(".agent-save-bar button", { minHeight: 32, padding: 0, flexShrink: 0, color: vars.color.text, fontSize: 12 });
globalStyle(".agent-stage", { minWidth: 0, minHeight: 0, display: "flex", flexDirection: "column" });
globalStyle(".agent-toolbar", { display: "flex", alignItems: "center", gap: 16, minHeight: 72, flexShrink: 0, padding: "16px 24px" });
globalStyle(".agent-canvas-summary", { flexShrink: 0, minHeight: 28, margin: 0, padding: "0 24px", color: vars.color.textMuted, fontSize: 11 });
globalStyle(".agent-stage .audio-canvas", { flex: 1, minHeight: 440, height: "auto", border: 0, borderRadius: 0, background: vars.color.canvas, "@media": { [desktop]: { minHeight: 0 } } });
globalStyle(".agent-stage .workflow-detail-content", { flex: 1, minHeight: 0, border: 0, borderRadius: 0, background: vars.color.canvas, padding: 24 });
globalStyle(".agent-workbench .audio-inspector", { display: "flex", flexDirection: "column", maxHeight: "90%", boxShadow: "none" });
globalStyle(".agent-workbench .audio-inspector > header", { flexShrink: 0 });
globalStyle(".agent-workbench .audio-inspector-body", { flex: 1, minHeight: 0, maxHeight: "none" });

// Figma 20 · 语音智能体：同一工作台的节点、目录与属性面板。
globalStyle(".agent-workspace .agent-workbench.agent-inspector-open.palette-open", { "@media": { [desktop]: { gridTemplateColumns: "200px minmax(0, 1fr) 280px" } } });
globalStyle(".agent-workspace .agent-workbench.agent-inspector-open.palette-closed", { "@media": { [desktop]: { gridTemplateColumns: "52px minmax(0, 1fr) 280px" } } });
globalStyle(".agent-workbench .workbench-sidebar", { borderRight: `1px solid ${vars.color.line}` });
globalStyle(".agent-toolbar", { minHeight: 64, padding: "12px 16px", gap: 16 });
globalStyle(".agent-canvas-summary", { padding: 0, minHeight: 0, fontSize: 12 });
globalStyle(".agent-node-library", { marginTop: 28 });
globalStyle(".agent-node-library h2", { fontSize: 16, fontWeight: 500, margin: 0 });
globalStyle(".agent-node-library p", { fontSize: 11, margin: "8px 0 16px" });
globalStyle(".agent-node-glyph", { display: "block", flex: "0 0 22px", width: 22, height: 22, background: vars.color.text, maskRepeat: "no-repeat", maskPosition: "center" });
globalStyle(".agent-node-glyph-small", { flexBasis: 17.6, width: 17.6, height: 17.6 });
globalStyle(".agent-type-legend", { display: "flex", gap: 24, alignItems: "center", flexShrink: 0, minHeight: 40, padding: "0 16px", flexWrap: "wrap" });
globalStyle(".agent-type-legend > span", { display: "flex", alignItems: "center", gap: 8, color: vars.color.textMuted, fontSize: 11 });
globalStyle(".agent-type-legend > span::before", { content: '\'\'', width: 20, height: 1.5, background: vars.color.portTranscript });
globalStyle(".agent-type-legend .agent-type-audio::before", { height: 3.5, background: vars.color.portAudio });
globalStyle(".agent-type-legend .agent-type-speech::before", { height: 2.5, background: vars.color.portSegment });
globalStyle(".agent-type-legend .agent-type-unknown::before", { background: vars.color.textMuted });
globalStyle(".agent-graph-node", { width: 232, padding: "12px 14px 10px", border: `1px solid ${vars.color.text}`, borderRadius: 3, background: vars.color.surface, color: vars.color.text });
globalStyle(".agent-graph-node:hover, .agent-graph-node.selected", { background: vars.color.quietSurface });
globalStyle(".agent-graph-node.selected", { boxShadow: `0 0 0 .5px ${vars.color.text}` });
globalStyle('[data-theme="abyssus"] .agent-graph-node', { background: vars.color.surface, borderColor: vars.color.accentSoft });
globalStyle('[data-theme="abyssus"] .agent-graph-node.selected', { background: vars.color.selected, borderColor: vars.color.focus, boxShadow: `0 0 0 .5px ${vars.color.focus}` });
globalStyle(".agent-graph-node.state-invalid", { borderColor: vars.color.danger });
globalStyle(".agent-node-header", { display: "flex", alignItems: "center", gap: 8, minHeight: 22, marginBottom: 6 });
globalStyle(".agent-node-header strong", { fontSize: 16, fontWeight: 500, lineHeight: "22px" });
globalStyle(".agent-node-header small", { marginLeft: "auto", fontSize: 10, color: vars.color.textMuted, flexShrink: 0 });
globalStyle(".agent-node-summary", { fontSize: 12, lineHeight: "18px", color: vars.color.textMuted, margin: "0 0 8px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" });
globalStyle(".agent-node-ports", { borderTop: `1px solid ${vars.color.line}`, paddingTop: 8 });
globalStyle(".agent-port-pair", { display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: 8, minHeight: 24 });
globalStyle(".agent-port-cell", { minWidth: 0, position: "relative", display: "flex", alignItems: "center", minHeight: 24, fontSize: 12, lineHeight: "18px" });
globalStyle(".agent-port-cell.outputs", { justifyContent: "flex-end", textAlign: "right" });
globalStyle(".agent-port-cell .react-flow__handle", { width: 20, height: 20, minWidth: 20, minHeight: 20, top: "50%", border: 0, background: "transparent", padding: 0, borderRadius: 0 });
globalStyle(".agent-port-cell .react-flow__handle-left", { left: -15 });
globalStyle(".agent-port-cell .react-flow__handle-right", { right: -15 });
globalStyle(".agent-port-asset", { position: "relative", display: "block", flex: "0 0 20px", width: 20, height: 20, pointerEvents: "none", maskRepeat: "no-repeat", maskPosition: "center" });
globalStyle(".agent-workbench > .audio-inspector", { borderLeft: `1px solid ${vars.color.line}`, padding: 0, borderRadius: 0, background: vars.color.surface, "@media": { [desktop]: { position: "static", width: 280, height: "100%", maxHeight: "none", minHeight: 0 } } });
globalStyle(".agent-workbench > .audio-inspector > header", { display: "flex", alignItems: "center", gap: 8, height: 72, minHeight: 72, padding: "0 12px 0 16px", border: 0 });
globalStyle(".agent-workbench .audio-inspector > header h2", { fontSize: 16, fontWeight: 500, margin: 0, flexShrink: 0 });
globalStyle(".agent-workbench .audio-inspector > header code", { fontSize: 10, color: vars.color.textMuted, flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" });
globalStyle(".agent-workbench .audio-inspector-body", { padding: "12px 16px 24px", overflowY: "auto", overscrollBehavior: "contain" });
globalStyle(".agent-workbench .audio-inspector-body .agent-node-fields", { gap: 20 });
globalStyle(".agent-workbench .engine-model-picker-controls, .agent-workbench .tag-editor", { flexWrap: "wrap" });
globalStyle(".agent-boundary-copy", { fontSize: 12, lineHeight: "20px", color: vars.color.textMuted });
globalStyle(".agent-inspector-ports h3", { fontSize: 12, color: vars.color.textMuted, fontWeight: 500, margin: "12px 0" });
globalStyle(".agent-inspector-ports ul", { margin: 0, padding: 0, listStyle: "none" });
globalStyle(".agent-inspector-ports li", { display: "flex", alignItems: "center", gap: 8, minHeight: 44 });
globalStyle(".agent-inspector-ports li > div", { display: "flex", flexDirection: "column", fontSize: 13, gap: 2 });
globalStyle(".agent-inspector-ports li small", { color: vars.color.textMuted, fontSize: 12 });

globalStyle(".agent-workbench .builder-workflow-title .status-chip", { fontWeight: 400 });

globalStyle(".agent-response-fields > .agent-response-note", { order: 5, color: vars.color.textMuted, fontSize: 12, lineHeight: "20px", margin: "4px 0 0" });

const desktopBuild = ".desktop-build-page.agent-workspace";
globalStyle(desktopBuild, { display: "flex", flexDirection: "column", minHeight: 0, overflow: "hidden" });
globalStyle(desktopBuild + " > .agent-workbench", { flex: 1, height: "auto", minHeight: 0 });
globalStyle(desktopBuild + " .agent-workbench > .workbench-sidebar, " + desktopBuild + " .agent-workbench > .audio-inspector", {
  position: "relative", inset: "auto", border: 0, background: vars.color.surfaceMuted,
});
globalStyle(desktopBuild + " .agent-workbench > .workbench-sidebar::after, " + desktopBuild + " .agent-workbench > .audio-inspector::before", {
  content: '""', position: "absolute", insetBlock: 28, width: 1, background: vars.color.line, pointerEvents: "none",
});
globalStyle(desktopBuild + " .workbench-sidebar::after", { right: 0 });
globalStyle(desktopBuild + " .audio-inspector::before", { left: 0 });
globalStyle(desktopBuild + " .agent-sidebar-content", { paddingTop: 76 });
globalStyle(desktopBuild + " .agent-node-library", { marginTop: 0 });
globalStyle(desktopBuild + " .agent-node-library h2", { fontSize: 18 });
globalStyle(desktopBuild + " .agent-node-library p", { fontSize: 12 });
globalStyle(desktopBuild + " .agent-toolbar", { paddingInline: 24 });
globalStyle(desktopBuild + " .agent-toolbar h2", { margin: 0, fontSize: 16, fontWeight: 500 });
globalStyle(desktopBuild + " .agent-fit-view", { marginLeft: "auto", paddingInline: 12, minHeight: 36, display: "inline-flex", alignItems: "center", gap: 12, color: vars.color.text, fontSize: 13, fontWeight: 500, whiteSpace: "nowrap" });
globalStyle(desktopBuild + " .agent-type-legend", { position: "absolute", bottom: 12, left: 0, right: 168, paddingInline: 24, pointerEvents: "none", zIndex: 5 });
globalStyle(desktopBuild + " .agent-type-legend > span", { fontSize: 12 });
globalStyle(desktopBuild + " .agent-graph-node:not(.state-invalid)", { borderColor: vars.color.line });
globalStyle(desktopBuild + " .agent-graph-node.selected:not(.state-invalid)", { borderColor: vars.color.focus, background: vars.color.selected, boxShadow: "none" });
globalStyle(".agent-node-library .mi-button", { width: "100%", justifyContent: "flex-start", paddingInline: vars.space.x2 });
globalStyle(".agent-node-library .mi-button[data-selected]", { fontWeight: vars.weight.heading });
globalStyle(".agent-response-fields > .agent-model-fields", { display: "grid", gap: vars.space.x2, minWidth: 0 });
globalStyle(".agent-model-fields .engine-model-picker", { gridRow: 1 });
globalStyle(".agent-model-fields .engine-detail-link", { justifySelf: "start" });
globalStyle(".agent-node-fields, .agent-node-fields > *", { minWidth: 0 });
