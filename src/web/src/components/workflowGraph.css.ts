import { createVar, globalStyle } from "@vanilla-extract/css";
import { vars } from "../styles/theme.css";

// 新版工作流节点与智能体图的独立展示边界。
globalStyle(".workflow-graph-node", { width: 232, padding: "12px 14px 10px", borderRadius: 3, border: `1px solid ${vars.color.text}`, background: vars.color.surface, color: vars.color.text, overflow: "visible" });
globalStyle(".workflow-graph-node:hover", { background: vars.color.quietSurface });
globalStyle(".workflow-graph-node.selected", { borderColor: vars.color.text, boxShadow: `0 0 0 .5px ${vars.color.text}`, background: vars.color.quietSurface });
globalStyle('[data-theme="abyssus"] .workflow-graph-node', { borderColor: vars.color.accentSoft });
globalStyle('[data-theme="abyssus"] .workflow-graph-node.selected', { borderColor: vars.color.focus, boxShadow: `0 0 0 .5px ${vars.color.focus}`, background: vars.color.selected });
globalStyle(".workflow-graph-node.state-invalid", { borderColor: vars.color.danger });

const canvasBackground = createVar();
const nodeBorder = createVar();
const nodeHoverBorder = createVar();
const workCanvas = ".workflow-stage .workflow-canvas";
const workNode = ".workflow-builder .workflow-canvas .workflow-graph-node";
globalStyle('[data-theme="vallum"] .workflow-building.desktop-build-page ' + workCanvas, { vars: { [canvasBackground]: vars.color.surfaceMuted } });
globalStyle('[data-theme="abyssus"] ' + workCanvas, { vars: { [nodeBorder]: vars.color.accentMuted, [nodeHoverBorder]: vars.color.textTertiary } });
globalStyle(workNode, { background: canvasBackground, borderColor: nodeBorder, borderRadius: 9, boxShadow: "none" });
globalStyle(workNode + ":hover", { borderColor: nodeHoverBorder });
globalStyle(workNode + ".selected", { borderColor: vars.color.focus, boxShadow: `inset 0 0 0 1px ${vars.color.focus}` });
globalStyle(".workflow-node-header", { display: "flex", alignItems: "center", gap: 8, minHeight: 22, marginBottom: 6 });
globalStyle(".workflow-node-title", { minWidth: 0, flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: 16, lineHeight: "22px", fontWeight: 500 });
globalStyle(".workflow-node-icon", { width: 20, height: 20, flexShrink: 0, display: "inline-flex", alignItems: "center", justifyContent: "center", background: "transparent" });
globalStyle(".workflow-node-glyph", { display: "block", width: 22, height: 22, flexShrink: 0, maskRepeat: "no-repeat", maskPosition: "center", background: vars.color.text });
globalStyle(".workflow-node-icon-small", { width: 16, height: 16, background: "transparent", borderRadius: 0 });
globalStyle(".workflow-node-summary", { margin: "0 0 10px", fontSize: 12, lineHeight: "18px", minHeight: 18, color: vars.color.textMuted, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" });
globalStyle(".workflow-node-ports", { paddingTop: 8, borderTop: `1px solid ${vars.color.line}` });
globalStyle(".workflow-port-pair", { display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: 8, minHeight: 24 });
globalStyle(".workflow-port-cell", { position: "relative", minWidth: 0, display: "flex", alignItems: "center", minHeight: 24, fontSize: 12, lineHeight: "18px" });
globalStyle(".workflow-port-cell.port-output", { justifyContent: "flex-end", textAlign: "right" });
globalStyle(".workflow-port-cell > span", { overflowWrap: "anywhere" });
globalStyle(".workflow-port-cell .react-flow__handle-left", { left: -19 });
globalStyle(".workflow-port-cell .react-flow__handle-right", { right: -19 });
globalStyle(".workflow-port-cell .react-flow__handle::after", { content: '""', position: "absolute", inset: -6 });
globalStyle(".workflow-port-marker", { display: "block", flexShrink: 0, width: 8, height: 8, maskRepeat: "no-repeat", maskPosition: "center" });
globalStyle(".workflow-node-status", { color: vars.color.textMuted, fontSize: 11, fontWeight: 400, whiteSpace: "nowrap" });
globalStyle(".state-invalid .workflow-node-status", { color: vars.color.danger });

const desktop = "screen and (min-width: 1101px)";
globalStyle(".workflow-building.workspace-page", { "@media": { [desktop]: { width: "100%", margin: 0, padding: 0, height: "calc(100dvh - 64px)" } } });
globalStyle(".workflow-builder.audio-builder", { gap: 0, "@media": { [desktop]: { height: "100%", minHeight: 0, gridTemplateColumns: "200px minmax(0, 1fr)" } } });
globalStyle(".workflow-builder.audio-builder.inspector-open", { "@media": { [desktop]: { gridTemplateColumns: "200px minmax(0, 1fr) 280px" } } });
globalStyle(".workflow-builder.audio-builder.palette-closed", { "@media": { [desktop]: { gridTemplateColumns: "52px minmax(0, 1fr)" } } });
globalStyle(".workflow-builder.audio-builder.palette-closed.inspector-open", { "@media": { [desktop]: { gridTemplateColumns: "52px minmax(0, 1fr) 280px" } } });
globalStyle(".workflow-builder .workbench-sidebar", { background: vars.color.canvas, border: 0, borderRadius: 0, minHeight: 0, "@media": { [desktop]: { width: "100%", height: "100%", position: "static" } } });
globalStyle(".workflow-builder.palette-open .workbench-sidebar > header", { display: "none" });
globalStyle(".workflow-builder.palette-open .workbench-sidebar-body", { height: "100%", display: "grid", gridTemplateRows: "auto minmax(0, 1fr) auto", minHeight: 0, padding: 0, gap: 0, overflow: "hidden" });
globalStyle(".workflow-builder .builder-workflow-summary", { padding: 0, border: 0 });
globalStyle(".workflow-builder .builder-back-link", { marginBottom: 28 });
globalStyle(".workflow-builder .builder-workflow-title", { flexWrap: "wrap", gap: 4 });
globalStyle(".workflow-builder .builder-workflow-title h1", { fontSize: 18, fontWeight: 500, whiteSpace: "normal", overflowWrap: "anywhere" });
globalStyle(".workflow-builder .builder-workflow-summary p", { fontSize: 11 });
globalStyle(".workflow-builder .workbench-sidebar-footer", { position: "static", padding: "12px 20px 16px", border: 0, marginTop: 0, background: vars.color.canvas });
globalStyle(".workflow-node-library > header", { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, margin: "0 20px 12px" });
globalStyle(".workflow-node-library > header h2", { margin: 0, fontSize: 16, fontWeight: 500 });
globalStyle(".workflow-node-library > header span", { fontSize: 11, color: vars.color.textMuted, marginLeft: "auto" });
globalStyle(".workflow-library-search", { position: "relative", margin: "0 20px 16px" });
globalStyle(".workflow-library-search input", { minHeight: 36, fontSize: 13, padding: "0 28px 0 10px", borderColor: "transparent" });
globalStyle(".workflow-library-search kbd", { position: "absolute", right: 8, top: 8, color: vars.color.textMuted, fontSize: 11 });
globalStyle(".workflow-library-search .sr-only", { position: "absolute", width: 1, height: 1, overflow: "hidden", clipPath: "inset(50%)", whiteSpace: "nowrap" });
globalStyle(".workflow-node-library section + section", { marginTop: 20 });
globalStyle(".workflow-node-library h3", { fontSize: 11, fontWeight: 400, color: vars.color.textMuted, marginBottom: 8 });
globalStyle(".workflow-node-library button", { display: "flex", alignItems: "center", gap: 8, width: "100%", minHeight: 32, padding: 0, border: 0, background: "transparent", color: vars.color.text, textAlign: "left", fontSize: 13 });
globalStyle(".workflow-node-library button:hover", { color: vars.color.accent, background: vars.color.hover });
globalStyle(".workflow-stage", { minWidth: 0, minHeight: 0, display: "flex", flexDirection: "column" });
globalStyle(".workflow-toolbar", { display: "flex", alignItems: "center", gap: 8, minHeight: 72, padding: "16px 24px", flexWrap: "wrap" });
globalStyle(".workflow-toolbar .builder-detail-navigation", { display: "flex", gap: 24, padding: 0, border: 0 });
globalStyle(".workflow-toolbar .builder-detail-navigation a", { display: "flex", justifyContent: "center", minWidth: 40, minHeight: 40, padding: 0, fontSize: 14, fontWeight: 400, borderRadius: 0, borderBottom: "2px solid transparent", background: "transparent" });
globalStyle(".workflow-toolbar .builder-detail-navigation a.active", { color: vars.color.text, borderBottomColor: vars.color.accent, background: "transparent", fontWeight: 500 });
globalStyle(".workflow-toolbar .builder-detail-navigation a span", { display: "none" });
globalStyle(".workflow-toolbar-actions", { marginLeft: "auto", display: "flex", gap: 16, alignItems: "center" });
globalStyle(".workflow-toolbar-actions .text-button", { minHeight: 36, whiteSpace: "nowrap", fontSize: 13, color: vars.color.text, textDecoration: "none", fontWeight: 400 });
globalStyle(".workflow-toolbar-actions .primary-button", { textDecoration: "none", minHeight: 40 });
globalStyle(workCanvas, {
  flex: 1, minHeight: 440, height: "auto", border: 0, borderRadius: 0, background: canvasBackground,
  vars: { [canvasBackground]: vars.color.canvas, [nodeBorder]: vars.color.textTertiary, [nodeHoverBorder]: vars.color.textMuted },
});
globalStyle(".workflow-canvas-summary", { color: vars.color.textMuted, fontSize: 11, margin: "0 24px" });
globalStyle(".workflow-view-controls", { display: "flex", alignItems: "center", gap: 12, padding: "4px 8px", background: vars.color.surface, borderRadius: vars.radius.sm, margin: 24 });
globalStyle(".workflow-view-controls span", { color: vars.color.textMuted, fontSize: 11, minWidth: 32, textAlign: "center" });
globalStyle(".workflow-view-controls button", { width: 24, height: 28, padding: 0, border: 0, background: "transparent", color: vars.color.text });
globalStyle(".workflow-builder .audio-inspector", { "@media": { [desktop]: { display: "flex", flexDirection: "column", position: "static", width: 280, minHeight: 0, height: "100%", maxHeight: "none", border: 0, borderRadius: 0, background: vars.color.canvas, boxShadow: "none", padding: "24px" } } });
globalStyle(".workflow-builder .audio-inspector > header", { padding: 0, border: 0, minHeight: 48, alignItems: "flex-start" });
globalStyle(".workflow-builder .audio-inspector > header h2", { fontFamily: vars.font.body, fontSize: 17, fontWeight: 500 });
globalStyle(".workflow-builder .audio-inspector > header span", { fontFamily: vars.font.mono, fontSize: 11, fontWeight: 400, letterSpacing: "normal" });
globalStyle(".workflow-builder .audio-inspector-body", { maxHeight: "none", minHeight: 0, flex: 1, padding: 0, marginTop: 20 });
globalStyle(".workflow-builder .inspector-state", { display: "grid", gap: 4, padding: 0, border: 0, background: "transparent", fontSize: 12 });
globalStyle(".workflow-builder .inspector-state strong", { fontWeight: 500 });
globalStyle(".workflow-builder .audio-inspector label", { marginTop: 20, fontWeight: 400 });
globalStyle(".workflow-builder .audio-inspector label small", { fontSize: 11 });
globalStyle(".workflow-builder .audio-inspector input, .workflow-builder .audio-inspector select", { minHeight: 32, paddingInline: 8, fontSize: 12 });
globalStyle(".workflow-advanced-settings", { marginTop: 28 });
globalStyle(".workflow-advanced-settings > summary", { cursor: "pointer", minHeight: 36, fontSize: 13 });
globalStyle(".workflow-validation-notice", {
  position: "absolute", zIndex: 8, top: 32, left: 24, right: 24, padding: "3px 6px 3px 12px",
  display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8,
  borderLeft: `2px solid ${vars.color.accent}`, background: vars.color.surface, color: vars.color.text, fontSize: 12,
});
globalStyle(".workflow-validation-notice > span", { minWidth: 0, overflowWrap: "anywhere" });
globalStyle(".workflow-validation-notice .icon-button", { display: "grid", placeItems: "center", padding: 0, flexShrink: 0, width: 28, height: 28, color: vars.color.textMuted });
globalStyle(".workflow-validation-notice .icon-button:hover", { background: vars.color.hover, color: vars.color.text });

globalStyle(".workflow-node-icon-small .workflow-node-glyph", { width: 16, height: 16, background: vars.color.textMuted });
globalStyle(".workbench-library-context", { padding: "28px 20px 24px", minHeight: 0, maxHeight: "40vh", overflowY: "auto" });
globalStyle(".workbench-library-content", { minHeight: 0, overflow: "hidden" });
globalStyle(".workflow-node-library", { height: "100%", minHeight: 0, display: "flex", flexDirection: "column" });
globalStyle(".workflow-library-scroll", { flex: 1, minHeight: 0, overflowY: "auto", overscrollBehavior: "contain", padding: "4px 20px 20px", scrollbarGutter: "stable" });
globalStyle(".workflow-template-trigger", { border: 0, background: "transparent", color: vars.color.textMuted, padding: "4px 0 4px 4px", minHeight: 32, fontSize: 12 });
globalStyle(".workflow-template-dialog", { maxHeight: "85dvh", overflowY: "auto" });
globalStyle(".workflow-template-dialog > header", { display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 });
globalStyle(".workflow-template-dialog > header h2", { marginBottom: 0 });
globalStyle(".workflow-template-dialog .audio-catalog-content", { marginTop: 16 });
globalStyle(".workflow-template-dialog .audio-catalog-content > button", { padding: "12px 0", margin: 0, border: 0, borderBottom: `1px solid ${vars.color.line}`, borderRadius: 0 });
globalStyle(".workflow-template-dialog .audio-catalog-content strong", { fontWeight: 500 });

globalStyle(".workflow-node-setup", {
  display: "flex",
  flexDirection: "column",
  width: "90%",
  maxWidth: 560,
  maxHeight: "94%",
  minHeight: 0,
  padding: vars.space.x6,
  border: `1px solid ${vars.color.lineStrong}`,
  borderRadius: vars.radius.md,
  color: vars.color.text,
  background: vars.color.surface,
  boxShadow: vars.shadow.floating,
  pointerEvents: "auto",
});
globalStyle(".workflow-node-setup-modal", {
  position: "fixed", zIndex: 51, top: "50%", left: "50%", transform: "translate(-50%, -50%)",
  width: "calc(100vw - 32px)", maxHeight: "90dvh", padding: vars.space.x4,
});
globalStyle(".workflow-node-setup > header", {
  display: "flex", alignItems: "center", gap: vars.space.x3, flexShrink: 0,
  paddingBottom: vars.space.x4, borderBottom: `1px solid ${vars.color.line}`,
});
globalStyle(".workflow-node-setup > header h2", {
  flex: 1, minWidth: 0, margin: 0, fontSize: 18, fontWeight: vars.weight.heading, overflowWrap: "anywhere",
});
globalStyle(".workflow-node-setup > header .icon-button", { flexShrink: 0, display: "grid", placeItems: "center" });
globalStyle(".workflow-node-setup form", { display: "flex", flexDirection: "column", minHeight: 0 });
globalStyle(".workflow-node-setup-body", {
  display: "grid", alignContent: "start", gap: vars.space.x4, padding: "16px 4px", minHeight: 0,
  marginInline: -4, overflowY: "auto", overscrollBehaviorY: "contain", scrollbarGutter: "stable",
});
globalStyle(".workflow-node-setup-body section", { display: "grid", gap: vars.space.x4 });
globalStyle(".workflow-node-setup:not(.workflow-node-setup-modal) .workflow-node-setup-body, .workflow-node-setup:not(.workflow-node-setup-modal) .workflow-node-setup-body section", {
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))", columnGap: vars.space.x6,
});
globalStyle(".workflow-node-setup-body > :not(.workflow-number-setting), .workflow-node-setup-body section > :not(.workflow-number-setting)", {
  gridColumn: "1 / -1",
});
globalStyle(".workflow-node-setup-body h3", { margin: 0, fontSize: 14 });
globalStyle(".workflow-node-setup-body p", { margin: 0, fontSize: 13 });
globalStyle(".workflow-node-setup-body .inspector-state", { display: "grid", gap: 4, overflowWrap: "anywhere" });
globalStyle(".workflow-node-setup-body label", { fontWeight: 500 });
globalStyle(".workflow-node-setup-body input[type='number']", { maxWidth: 176 });
globalStyle(".workflow-node-setup-body .switch-control", {
  display: "grid", gridTemplateColumns: "17px minmax(0, 1fr)", alignItems: "center",
});
globalStyle(".workflow-node-setup-body .switch-control small", { gridColumn: 2 });
globalStyle(".workflow-node-setup-error", {
  flexShrink: 0, borderLeft: `2px solid ${vars.color.danger}`, paddingInlineStart: vars.space.x2,
  margin: "4px 0 12px", fontSize: 13,
});
globalStyle(".workflow-node-setup .panel-actions", {
  flexShrink: 0, justifyContent: "flex-end", flexWrap: "wrap", gap: vars.space.x2,
  padding: "12px 0 0",
});
globalStyle(".workflow-node-setup .panel-actions .text-button", { minHeight: 40, marginInlineEnd: "auto" });

globalStyle(".workflow-save-bar", { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, minHeight: 32 });
globalStyle(".workflow-save-status", { display: "flex", alignItems: "center", gap: 6, color: vars.color.textMuted, fontSize: 12, fontWeight: 400 });
globalStyle(".workflow-save-status i", { width: 6, height: 6, flexShrink: 0, borderRadius: "50%", background: vars.color.success });
globalStyle(".workflow-save-status.save-dirty i, .workflow-save-status.save-saving i", { background: vars.color.warning });
globalStyle(".workflow-save-status.save-error i, .workflow-save-status.save-conflict i", { background: vars.color.danger });
globalStyle(".workflow-save-bar button", { minHeight: 32, flexShrink: 0, color: vars.color.text, fontSize: 12 });
globalStyle(".workflow-builder .builder-workflow-summary small", { fontSize: "inherit" });
globalStyle(".workflow-node-library .workflow-template-trigger", { width: "auto", flexShrink: 0, gap: 4, padding: "4px 0 4px 4px", fontSize: 12, color: vars.color.textMuted });
globalStyle(".workflow-node-library > header, .workflow-library-search", { flexShrink: 0 });
globalStyle(".workflow-library-search > .workflow-ui-icon", { position: "absolute", left: 10, top: 10, color: vars.color.textMuted, pointerEvents: "none" });
globalStyle(".workflow-library-search input", { paddingLeft: 34 });
globalStyle(".workflow-library-search kbd", { display: "flex", alignItems: "center", justifyContent: "center", width: 18, height: 20, right: 8, top: 8, background: vars.color.surfaceMuted, borderRadius: 4 });
globalStyle(".workflow-toolbar-actions .text-button", { display: "inline-flex", alignItems: "center", gap: 8 });
globalStyle(".workflow-type-legend", { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px 20px", padding: 0, margin: "12px 24px", pointerEvents: "none" });
globalStyle(".workflow-type-legend > span", { display: "inline-flex", alignItems: "center", gap: 10 });
globalStyle(".workflow-type-legend > span > i", { display: "block", width: 24, height: 1.5, background: "currentColor" });
globalStyle(".workflow-type-legend > span > span:last-child", { color: vars.color.text, fontSize: 11, whiteSpace: "nowrap" });
globalStyle(".workflow-port-handle .workflow-port-marker", { position: "absolute", left: "50%", top: "50%", transform: "translate(-50%, -50%)", pointerEvents: "none" });
globalStyle(".workflow-builder .audio-inspector.workflow-inspector", { padding: 0, borderLeft: `1px solid ${vars.color.line}`, background: vars.color.surface });
globalStyle(".workflow-builder .workflow-inspector > header", { flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "flex-start", gap: 8, height: 72, minHeight: 72, padding: "0 12px 0 16px" });
globalStyle(".workflow-builder .workflow-inspector > header h2", { flexShrink: 0, fontSize: 16, lineHeight: "24px", fontWeight: 500 });
globalStyle(".workflow-inspector > header code", { minWidth: 0, flex: 1, color: vars.color.textMuted, fontSize: 11, fontWeight: 400, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" });
globalStyle(".workflow-inspector > header .icon-button", { display: "flex", alignItems: "center", justifyContent: "center", marginLeft: "auto", flexShrink: 0, width: 28, height: 28, padding: 0, color: vars.color.textMuted });
globalStyle(".workflow-inspector-tabs", { display: "flex", flexDirection: "column", minHeight: 0, flex: 1 });
globalStyle(".workflow-inspector-tab-list", { flexShrink: 0, display: "flex", gap: 16, minHeight: 36, padding: "0 16px" });
globalStyle(".workflow-inspector-tab-list button", { padding: 0, border: 0, borderBottom: "1px solid transparent", borderRadius: 0, background: "transparent", fontSize: 12, fontWeight: 500, lineHeight: "18px", color: vars.color.textMuted, minHeight: 36, whiteSpace: "nowrap" });
globalStyle('.workflow-inspector-tab-list button[data-state="active"]', { color: vars.color.text, borderBottomColor: vars.color.text });
globalStyle(".workflow-builder .audio-inspector.workflow-inspector .audio-inspector-body", { margin: 0, padding: "8px 16px 24px", minHeight: 0, flex: 1, overflowY: "auto", overscrollBehavior: "contain" });
globalStyle(".workflow-builder .workflow-inspector label", { position: "relative", display: "grid", gridTemplateColumns: "76px minmax(0, 1fr)", gap: "0 8px", alignItems: "center", minHeight: 36, margin: 0, fontSize: 12, fontWeight: 400 });
globalStyle(".workflow-builder .workflow-inspector label > span", { color: vars.color.textMuted, fontWeight: 400, lineHeight: "18px" });
globalStyle(".workflow-builder .workflow-inspector label > input, .workflow-builder .workflow-inspector label > select, .workflow-builder .workflow-inspector label > textarea", { width: "100%", minWidth: 0, minHeight: 30, height: 30, padding: "4px 8px", borderRadius: 3, fontSize: 13, fontWeight: 400, lineHeight: "20px", borderColor: vars.color.line, background: vars.color.surface });
globalStyle(".workflow-builder .workflow-inspector label > textarea", { minHeight: 80, height: "auto" });
globalStyle(".workflow-builder .workflow-inspector label > select", { appearance: "none", paddingRight: 26 });
globalStyle(".workflow-builder .workflow-inspector label:has(> select)::after", { content: '""', position: "absolute", right: 8, top: 12, width: 12, height: 12, pointerEvents: "none", background: vars.color.textMuted, maskImage: 'url("/workflow-ui/chevron.svg")', maskRepeat: "no-repeat" });
globalStyle(".workflow-builder .workflow-inspector label > small", { gridColumn: 2, fontSize: 11, lineHeight: "18px", marginBottom: 6 });
globalStyle(".workflow-builder .workflow-inspector .switch-control > input", { gridColumn: 2, gridRow: 1, width: 16, height: 16, minHeight: 16, margin: 0, justifySelf: "start" });
globalStyle(".workflow-builder .workflow-inspector .switch-control > span", { gridColumn: 1, gridRow: 1 });
globalStyle(".workflow-builder .workflow-inspector label > input:disabled", { background: "transparent", borderColor: "transparent", color: vars.color.textMuted, opacity: 1 });
globalStyle(".workflow-binding-notice", { color: vars.color.textMuted, fontSize: 12, lineHeight: "18px", margin: "4px 0 12px" });
globalStyle(".workflow-inspector-ports section h3", { margin: 0, display: "flex", alignItems: "center", minHeight: 28, color: vars.color.textMuted, fontSize: 12, fontWeight: 500 });
globalStyle(".workflow-inspector-ports ul", { listStyle: "none", margin: 0, padding: 0 });
globalStyle(".workflow-inspector-ports li", { display: "flex", alignItems: "center", gap: 10, minHeight: 44 });
globalStyle(".workflow-inspector-ports li > div", { minWidth: 0, padding: "2px 0", display: "flex", flexDirection: "column", gap: 1 });
globalStyle(".workflow-inspector-ports li span:not(.workflow-port-marker)", { fontSize: 13, lineHeight: "20px" });
globalStyle(".workflow-inspector-ports li small", { color: vars.color.textMuted, fontSize: 12, lineHeight: "18px", overflowWrap: "anywhere" });
globalStyle(".workflow-builder .workflow-inspector .inspector-delete", { marginTop: 24, fontSize: 12, color: vars.color.danger });
globalStyle(".workflow-inspector .engine-detail-link", { display: "block", marginTop: 12, fontSize: 12 });
globalStyle(".workflow-add-output", { display: "inline-flex", alignItems: "center", gap: 8, marginTop: 8, minHeight: 32, fontSize: 12 });
