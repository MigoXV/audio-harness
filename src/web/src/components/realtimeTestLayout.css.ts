import { globalStyle } from "@vanilla-extract/css";
import { vars } from "../styles/theme.css";

const page = ".workflow-detail-page.vallum-test-page";
const agent = `${page}.agent-workspace`;
const workflow = `${page}:not(.agent-workspace)`;

globalStyle(`${page}.workspace-page`, {
  width: "100%", maxWidth: "none", height: "calc(100dvh - 64px)", minHeight: 0, margin: 0, padding: 0,
  display: "flex", flexDirection: "column", background: vars.color.surfaceMuted,
});
globalStyle(`${page} > .workflow-detail-layout`, { flex: 1, display: "flex", flexDirection: "column", height: "auto", minHeight: 0, gap: 0 });
globalStyle(`${page} > .workflow-detail-layout > .agent-stage`, { flex: 1 });
globalStyle(`${page} .workflow-detail-content`, {
  flex: 1, minHeight: 0, overflowY: "auto", padding: `18px ${vars.space.x12} ${vars.space.x12}`,
  border: 0, borderRadius: 0, background: vars.color.surfaceMuted,
});
globalStyle(`${page} .workflow-detail-content > .workflow-test-content`, { width: "100%", maxWidth: 1080, marginInline: 0 });
globalStyle(`${agent} .workflow-detail-content`, { paddingTop: 40 });
globalStyle(`${agent} .workflow-detail-content > .workflow-test-content`, { maxWidth: "none" });
globalStyle(`${page} .test-console`, { display: "flex", flexDirection: "column", gap: 0 });
globalStyle(`${page} .test-control-panel > .panel-heading`, { padding: 0, border: 0 });
globalStyle(`${page} .test-control-panel > .panel-heading p`, { margin: 0, fontSize: 13, lineHeight: "20px", color: vars.color.textMuted });
globalStyle(`${page} .test-connection-options`, { minHeight: 40, alignItems: "center" });
globalStyle(`${page} .protocol-tabs`, { margin: 0 });
globalStyle(`${page} .protocol-tabs button`, { fontSize: 13, fontWeight: 500 });
globalStyle(`${page} .aha-extension-toggle`, { padding: 0, fontSize: 13 });
globalStyle(`${page} .aha-extension-toggle input`, { margin: 0 });
globalStyle(`${page} .connection-indicator`, { fontSize: 13, flexShrink: 0 });
globalStyle(`${page} .connection-indicator::before`, { content: "none" });
globalStyle(`${page} .conversation-card`, { padding: 0, border: 0, background: "transparent" });
globalStyle(`${page} .conversation-label`, { fontSize: 16, fontWeight: 500, lineHeight: "25px", letterSpacing: 0, color: vars.color.text });
globalStyle(`${page} .conversation-card p`, { margin: 0, fontSize: 14, lineHeight: "22px", overflowWrap: "anywhere" });
globalStyle(`${page} [data-waiting], ${page} .event-log summary > span`, { color: vars.color.textMuted });
globalStyle(`${page} .event-log summary`, { display: "flex", alignItems: "center", fontWeight: 500 });
globalStyle(`${page} .event-log summary > span`, { fontSize: 13, fontWeight: 400 });

globalStyle(`${workflow} .test-control-panel > .panel-heading h2`, { margin: "6px 0 10px", lineHeight: "29px" });
globalStyle(`${workflow} .test-heading-actions, ${workflow} .test-prerequisite-heading`, { display: "flex", alignItems: "center", gap: 20 });
globalStyle(`${workflow} .test-prerequisite-heading`, { alignItems: "flex-start", justifyContent: "space-between" });
globalStyle(`${workflow} .test-prerequisite`, { maxWidth: "none", paddingTop: 0, borderTop: 0 });
globalStyle(`${workflow} .test-save-draft`, { minHeight: 36, minWidth: 100, borderRadius: 3, fontWeight: 400, borderColor: vars.color.line });
globalStyle(`${workflow} .test-save-draft:disabled`, { opacity: 1, color: vars.color.textMuted, background: vars.color.surfaceMuted });
globalStyle(`${workflow} .test-connection-options`, { marginTop: 15 });
globalStyle(`${workflow} .conversation-card`, { minHeight: 0 });
globalStyle(`${workflow} .latency-grid.transcription-only`, { maxWidth: 988, columnGap: 88 });
globalStyle(`${workflow} .metric-card`, { display: "grid", gridTemplateColumns: "minmax(0, 1fr) 100px", gap: 12 });
globalStyle(`${workflow} .metric-card span`, { color: vars.color.textMuted });
globalStyle(`${workflow} .metric-card strong`, { overflowWrap: "anywhere" });
globalStyle(`${workflow} .event-log summary`, { gap: 28 });

globalStyle(`${agent} .test-control-panel > .panel-heading`, { paddingBottom: 15 });
globalStyle(`${agent} .test-control-panel > .panel-heading h2`, { margin: "0 0 4px", fontSize: 26, lineHeight: "35px" });
globalStyle(`${agent} .test-connection-options`, { justifyContent: "flex-start", gap: 28, marginTop: 0, border: 0 });
globalStyle(`${agent} .protocol-tabs`, { gap: 18 });
globalStyle(`${agent} .protocol-tabs button`, { minWidth: 44, padding: 0, border: 0, textAlign: "left" });
globalStyle(`${agent} .protocol-tabs button:last-child`, { minWidth: 56 });
globalStyle(`${agent} .test-control-panel > .panel-actions`, { flexWrap: "wrap", gap: 14, padding: "10px 0 4px", border: 0 });
globalStyle(`${agent} .test-control-panel > .panel-actions > button`, { minHeight: 36 });
globalStyle(`${agent} .test-control-panel > .panel-actions > .secondary-button`, { borderColor: "transparent" });
globalStyle(`${agent} .test-control-panel .test-status`, {
  display: "flex", minHeight: 36, margin: 0, padding: "0 0 0 10px", border: 0, background: "transparent", color: vars.color.textMuted,
});
globalStyle(`${agent} .test-control-panel .test-status > strong`, { fontSize: 13, fontWeight: 400 });
globalStyle(`${agent} .test-status > .pulse-dot`, { width: 6, height: 6, flexShrink: 0 });
globalStyle(`${agent} .conversation-grid`, {
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: vars.space.x6, minHeight: 0, marginTop: 44, padding: 0, border: 0,
});
globalStyle(`${agent} .conversation-card`, { minWidth: 0, minHeight: 150 });
globalStyle(`${agent} .conversation-label`, { marginBottom: 6 });
globalStyle(`${agent} .agent-latency-heading`, { margin: "16px 0 12px", fontSize: 15, fontWeight: 500, lineHeight: "22px" });
globalStyle(`${agent} .latency-grid.agent-latencies`, { gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: vars.space.x6 });
globalStyle(`${agent} .metric-card`, { display: "grid", alignContent: "start", gap: 5, minHeight: 56, padding: 0, border: 0 });
globalStyle(`${agent} .metric-card span, ${agent} .metric-card strong`, { fontSize: 13, fontWeight: 400, lineHeight: "21px" });
globalStyle(`${agent} .agent-latencies .metric-card > span`, { color: vars.color.text });
globalStyle(`${agent} .event-log`, { marginTop: 22, paddingTop: 0, border: 0 });
globalStyle(`${agent} .event-log summary`, { gap: 8, minHeight: 36, padding: 0 });
