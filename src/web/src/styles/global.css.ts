import { globalStyle } from "@vanilla-extract/css";
import { vars } from "./theme.css";
import "./objectScrolling.css";

globalStyle(":root", { fontFamily: vars.font.body, color: vars.color.text, background: vars.color.canvas, fontSynthesis: "none", textRendering: "optimizeLegibility" });
globalStyle("*", { boxSizing: "border-box" });
globalStyle("html, body, #root", { minHeight: "100%" });
globalStyle("html", { scrollbarGutter: "stable" });
globalStyle("body", { margin: 0, minWidth: "min(320px, 100%)", minHeight: "100vh", background: vars.color.canvas, color: vars.color.text, fontSize: 14, lineHeight: 1.5 });
globalStyle("button, input, select, textarea", { font: "inherit", color: "inherit" });
globalStyle("input::placeholder, textarea::placeholder", { color: vars.color.textMuted, opacity: 1 });
globalStyle("button, select", { cursor: "pointer" });
globalStyle("button:disabled, select:disabled, input:disabled", { cursor: "not-allowed", opacity: .55 });
globalStyle("button:focus-visible, a:focus-visible, input:focus-visible, select:focus-visible, textarea:focus-visible, summary:focus-visible", { outline: `2px solid ${vars.color.focus}`, outlineOffset: 2 });
globalStyle("a", { color: "inherit" });
globalStyle("code", { fontFamily: vars.font.mono, fontSize: 12, overflowWrap: "anywhere" });
globalStyle("h1, h2, h3, h4, p", { marginTop: 0 });
globalStyle("h1", { marginBottom: vars.space.x2, fontSize: 28, lineHeight: 1.25, letterSpacing: "-.025em", fontWeight: vars.weight.heading });
globalStyle("h2", { marginBottom: vars.space.x1, fontSize: 18, lineHeight: 1.35, fontWeight: vars.weight.heading });
globalStyle("h3", { marginBottom: vars.space.x1, fontSize: 15 });
globalStyle("p", { color: vars.color.textMuted });

const narrowTopbar = "screen and (max-width: 900px)";
globalStyle(".app-shell-new", {
  vars: {
    "--app-shell-background": vars.color.canvas, "--app-topbar-height": "64px", "--app-inline-padding": vars.space.x8,
  },
  minHeight: "100dvh", background: "var(--app-shell-background)",
  "@media": {
    "screen and (max-width: 1100px)": { vars: { "--app-inline-padding": vars.space.x4 } },
    [narrowTopbar]: { vars: { "--app-topbar-height": "56px" } },
    "screen and (max-width: 360px)": { vars: { "--app-inline-padding": vars.space.x2 } },
  },
});
globalStyle('[data-theme="vallum"]', { background: vars.color.surfaceMuted });
globalStyle('[data-theme="vallum"] .app-shell-new', { vars: { "--app-shell-background": vars.color.surfaceMuted } });
globalStyle(".sidebar", { display: "none" });
globalStyle(".topbar", {
  position: "sticky", top: 0, zIndex: 20, minHeight: "var(--app-topbar-height)", display: "flex", alignItems: "center", justifyContent: "space-between",
  gap: vars.space.x4, padding: "0 var(--app-inline-padding)", background: "inherit",
  "@media": {
    "screen and (max-width: 1100px)": { gap: vars.space.x2 },
    [narrowTopbar]: { display: "grid", gridTemplateColumns: "42px minmax(0, 1fr) max-content" },
    "screen and (max-width: 360px)": { gap: vars.space.x1 },
  },
});
globalStyle(".brand", { display: "flex", alignItems: "center", gap: vars.space.x3, color: vars.color.text, textDecoration: "none" });
globalStyle(".brand .brand-mark", {
  display: "block", width: 28, height: 32, flex: "0 0 28px", color: "inherit", background: "currentColor",
  maskImage: "url('/figma-sync/audio-harness-brand-leap.svg')", maskSize: "contain", maskRepeat: "no-repeat", maskPosition: "center",
  "@media": { [narrowTopbar]: { height: 28 } },
});
globalStyle(".topbar .brand strong", {
  fontSize: 16, fontWeight: 500, lineHeight: "24px", letterSpacing: "-.14px", whiteSpace: "nowrap",
  "@media": { [narrowTopbar]: { display: "none" } },
});
globalStyle(".topbar span", { color: vars.color.textMuted, fontSize: 12 });
globalStyle(".health-dot", { width: 6, height: 6, flex: "0 0 auto", borderRadius: vars.radius.pill, background: vars.color.warning });
globalStyle(".health-dot.healthy", { background: vars.color.success });
globalStyle(".health-dot.error", { background: vars.color.danger });
globalStyle(".status-link", { color: vars.color.textMuted, fontSize: 12, textDecoration: "none", whiteSpace: "nowrap" });
globalStyle(".status-link:hover", { color: vars.color.text, textDecoration: "underline", textUnderlineOffset: 3 });
globalStyle(".app-content", { minHeight: "calc(100dvh - var(--app-topbar-height))" });
globalStyle(".workspace-page", { width: "min(1120px, calc(100% - 48px))", margin: "0 auto", padding: "48px 0 96px" });
const listPage = ".workspace-page:is(.object-list-page, .ec-list)";
const listHeading = `${listPage} > .page-heading`;

globalStyle(listPage, {
  width: `min(1232px, calc(100% - 2 * ${vars.space.x6}))`,
  paddingTop: vars.space.x8,
  "@media": { "screen and (max-width: 900px)": { width: `calc(100% - 2 * ${vars.space.x4})`, paddingTop: vars.space.x6 } },
});
globalStyle(listHeading, {
  display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto", alignItems: "center", justifyItems: "end",
  minHeight: 40, gap: vars.space.x2, marginBottom: vars.space.x4, paddingBottom: 0,
  "@media": { "screen and (max-width: 360px)": { gridTemplateColumns: "minmax(0, 1fr)" } },
});
globalStyle(`${listHeading} > h1`, {
  justifySelf: "start", margin: 0, fontSize: 24, fontWeight: 500, lineHeight: "34px",
});
globalStyle(`${listHeading} .primary-button`, { inlineSize: 132 });
globalStyle(".page-heading, .workflow-heading", { display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: vars.space.x8, paddingBottom: 26, borderBottom: 0 });
globalStyle(".page-heading p:last-child, .workflow-heading p", { maxWidth: 650, marginBottom: 0, fontSize: 13, lineHeight: 1.6 });
globalStyle(".eyebrow", { marginBottom: vars.space.x1, color: vars.color.textFaint, fontSize: 12, fontWeight: 700, letterSpacing: ".09em" });

globalStyle(".panel", { border: 0, borderRadius: 0, background: "transparent", boxShadow: "none" });
globalStyle(".panel-heading", { display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: vars.space.x5, padding: "18px 0 14px", borderBottom: `1px solid ${vars.color.line}` });
globalStyle(".panel-heading p", { marginBottom: 0, fontSize: 13 });
globalStyle(".panel-actions", { display: "flex", alignItems: "center", gap: vars.space.x3, padding: "16px 0", borderTop: `1px solid ${vars.color.line}` });
globalStyle(".primary-button, .secondary-button, .text-button, .icon-button", { border: 0, cursor: "pointer", fontWeight: 620 });
globalStyle(".primary-button, .secondary-button", { minHeight: 40, display: "inline-flex", alignItems: "center", justifyContent: "center", padding: "8px 16px", border: "1px solid transparent", borderRadius: vars.radius.sm, fontSize: 12, lineHeight: 1 });
globalStyle(".primary-button", { borderColor: vars.color.primaryBg, background: vars.color.primaryBg, color: vars.color.primaryText });
globalStyle(".primary-button:hover:not(:disabled)", { background: vars.color.primaryBg });
globalStyle(".secondary-button", { borderColor: vars.color.lineStrong, background: "transparent", color: vars.color.text });
globalStyle(".secondary-button:hover:not(:disabled)", { background: vars.color.hover });
globalStyle(".text-button", { padding: 0, background: "transparent", color: vars.color.textMuted, fontSize: 12, textDecoration: "underline", textDecorationColor: "transparent", textUnderlineOffset: 3 });
globalStyle(".text-button:hover:not(:disabled)", { color: vars.color.text, textDecorationColor: "currentColor" });
globalStyle(".text-button.danger", { color: vars.color.text });
globalStyle(".icon-button", { width: 36, height: 36, borderRadius: vars.radius.sm, background: "transparent", fontSize: 24 });
globalStyle(".large-button", { minHeight: 40, paddingInline: vars.space.x4 });
globalStyle(".danger-text", { color: vars.color.text });
globalStyle(".danger-button", { minHeight: 40, padding: "8px 16px", border: `1px solid ${vars.color.danger}`, borderRadius: vars.radius.md, background: vars.color.dangerSoft, color: vars.color.text, fontSize: 12, fontWeight: 700 });
globalStyle(".inline-actions", { display: "flex", alignItems: "center", justifyContent: "flex-end", gap: vars.space.x2 });

globalStyle("label", { display: "grid", alignContent: "start", gap: 6, color: vars.color.text, fontWeight: 620 });
globalStyle("label > span", { fontSize: 13 });
globalStyle("label small", { color: vars.color.textMuted, fontSize: 12, fontWeight: 400 });
globalStyle("input, select, textarea", { width: "100%", border: `1px solid ${vars.color.lineStrong}`, borderRadius: vars.radius.sm, color: vars.color.text, background: vars.color.surface });
globalStyle("input, select", { minHeight: 40, padding: "0 16px" });
globalStyle("textarea", { padding: 10, resize: "vertical" });
globalStyle(".form-grid", { display: "grid", gap: vars.space.x4, padding: "18px 0" });
globalStyle(".two-columns", { gridTemplateColumns: "repeat(2, minmax(0, 1fr))" });
globalStyle(".three-columns", { gridTemplateColumns: "1fr 1.3fr .8fr" });
globalStyle(".full-span", { gridColumn: "1 / -1" });
globalStyle(".switch-control", { display: "flex", alignItems: "center", gap: vars.space.x2 });
globalStyle(".switch-control input", { width: 17, minHeight: 17 });

globalStyle(".alert", { display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: vars.space.x4, margin: "18px 0", padding: "11px 12px", borderLeft: `2px solid ${vars.color.danger}`, background: vars.color.dangerSoft, color: vars.color.text });
globalStyle(".alert strong, .alert p", { display: "block", margin: 0 });
globalStyle(".alert p", { marginTop: 3, color: "inherit", fontSize: 13 });
globalStyle(".alert-success", { borderLeftColor: vars.color.success, background: vars.color.successSoft, color: vars.color.text });
globalStyle(".alert-warning", { borderLeftColor: vars.color.warning, background: vars.color.warningSoft, color: vars.color.text });
globalStyle(".inline-error", { marginTop: vars.space.x3, padding: "9px 0", borderTop: `1px solid ${vars.color.danger}`, color: vars.color.text, fontSize: 13 });
globalStyle(".success-block", { margin: "18px 0", padding: "13px 0", borderTop: 0, color: vars.color.text, fontWeight: vars.weight.item });
globalStyle(".empty-state", { display: "grid", placeItems: "center", gap: vars.space.x1, minHeight: 180, padding: 28, color: vars.color.textMuted, textAlign: "center" });

globalStyle(".workflow-table", { borderTop: `1px solid ${vars.color.lineStrong}` });
globalStyle(".workflow-row", { width: "100%", minHeight: 68, display: "grid", gridTemplateColumns: "1.35fr .9fr .5fr .7fr 1fr 28px", alignItems: "center", gap: vars.space.x4, padding: "12px 0", border: 0, borderBottom: `1px solid ${vars.color.line}`, background: "transparent", color: vars.color.text, textAlign: "left" });
globalStyle("button.workflow-row:hover", { background: vars.color.hover });
globalStyle(".table-header", { minHeight: 38, color: vars.color.textMuted, fontSize: 12, fontWeight: 400, textTransform: "uppercase", letterSpacing: ".04em" });
globalStyle(".workflow-row strong, .workflow-row small, .engine-table strong, .engine-table small", { display: "block" });
globalStyle(".workflow-row strong, .engine-table strong", { fontWeight: vars.weight.item });
globalStyle(".workflow-row small, .engine-table small", { marginTop: 3, color: vars.color.textMuted, fontSize: 12 });
globalStyle(".status-chip", { display: "inline-flex", alignItems: "center", minHeight: 24, padding: "0 8px", borderRadius: vars.radius.pill, color: vars.color.textMuted, background: vars.color.quietSurface, fontSize: 12, fontWeight: vars.weight.item, whiteSpace: "nowrap" });
globalStyle(".status-published_healthy, .engine-healthy", { color: vars.color.text, background: vars.color.quietSurface });
globalStyle(".status-published_degraded, .engine-unhealthy", { color: vars.color.text, background: vars.color.quietSurface });
globalStyle(".status-incomplete, .status-unpublished_changes", { color: vars.color.text, background: vars.color.quietSurface });
globalStyle(".status-unpublished", { color: vars.color.textMuted, background: vars.color.quietSurface });
globalStyle(".exposure-badges", { display: "flex", alignItems: "center", flexWrap: "wrap", gap: vars.space.x1 });
globalStyle(".exposure-badges small, .exposure-badges code", { margin: 0, padding: "3px 6px", borderRadius: vars.radius.pill, background: vars.color.surfaceMuted, fontSize: 12 });

globalStyle(".detail-tabs", { display: "flex", gap: vars.space.x5, margin: "20px 0", borderBottom: `1px solid ${vars.color.line}` });
globalStyle(".detail-tabs a", { padding: "9px 1px", borderBottom: "2px solid transparent", color: vars.color.textMuted, textAlign: "center", textDecoration: "none", fontSize: 13, fontWeight: 620 });
globalStyle(".detail-tabs a.active", { borderBottomColor: vars.color.text, color: vars.color.text });
globalStyle(".overview-grid, .settings-columns", { display: "grid", gridTemplateColumns: "minmax(0, 1.5fr) minmax(300px, .8fr)", gap: vars.space.x8 });
globalStyle(".checklist, .revision-list", { padding: 0 });
globalStyle(".check-row, .revision-row", { display: "grid", gridTemplateColumns: "28px 1fr auto", alignItems: "center", gap: vars.space.x3, minHeight: 58, borderBottom: `1px solid ${vars.color.line}` });
globalStyle(".revision-row", { gridTemplateColumns: "1fr 180px auto" });
globalStyle(".check-row strong, .check-row small, .revision-row strong, .revision-row small", { display: "block" });
globalStyle(".check-row small, .revision-row small", { color: vars.color.textMuted, fontSize: 12 });
globalStyle(".check-ok, .check-missing", { display: "grid", placeItems: "center", width: 22, height: 22, borderRadius: vars.radius.pill, fontWeight: 800 });
globalStyle(".check-ok", { color: vars.color.text, background: vars.color.successSoft });
globalStyle(".check-missing", { color: vars.color.text, background: vars.color.warningSoft });
globalStyle(".access-card", { paddingTop: "18px", borderTop: `1px solid ${vars.color.lineStrong}` });
globalStyle(".access-card label", { marginBottom: vars.space.x4 });
globalStyle(".access-card code", { display: "block", padding: "8px 0", borderBottom: `1px solid ${vars.color.line}`, background: "transparent", fontWeight: 400 });
globalStyle(".publish-layout", { maxWidth: 900 });
globalStyle(".publish-layout > .panel + .panel", { marginTop: vars.space.x6 });
globalStyle(".publish-summary", { display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: vars.space.x4, margin: 0, padding: "18px 0", borderBottom: `1px solid ${vars.color.line}` });
globalStyle(".publish-summary div", { display: "grid", gap: vars.space.x1 });
globalStyle(".publish-summary dt, .publish-confirm-summary dt", { color: vars.color.textMuted, fontSize: 12 });
globalStyle(".publish-summary dd, .publish-confirm-summary dd", { margin: 0, color: vars.color.text, fontSize: 15, fontWeight: 650 });
globalStyle(".publish-stage-list", { borderTop: `1px solid ${vars.color.line}` });
globalStyle(".publish-stage-row", { display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(180px, .75fr)", gap: vars.space.x4, padding: "13px 0", borderBottom: `1px solid ${vars.color.line}` });
globalStyle(".publish-stage-row strong, .publish-stage-row small", { display: "block" });
globalStyle(".publish-stage-row small", { marginTop: 3, color: vars.color.textMuted, fontSize: 12 });
globalStyle(".publish-stage-row > div:last-child", { textAlign: "right" });
globalStyle(".health-text", { fontSize: 12, fontWeight: 700 });
globalStyle(".health-healthy", { color: vars.color.text });
globalStyle(".health-unhealthy, .health-disabled, .health-missing", { color: vars.color.text });
globalStyle(".health-unknown, .health-checking, .health-stale", { color: vars.color.text });
globalStyle(".diagnostic-list", { display: "grid", gap: vars.space.x2, padding: "16px 0" });
globalStyle(".diagnostic-list button", { display: "flex", alignItems: "center", justifyContent: "space-between", gap: vars.space.x4, padding: vars.space.x3, border: `1px solid ${vars.color.danger}`, borderRadius: vars.radius.sm, background: vars.color.dangerSoft, color: vars.color.text, textAlign: "left", cursor: "pointer" });
globalStyle(".diagnostic-list small", { color: "inherit" });
globalStyle(".publish-confirm-summary", { display: "grid", gridTemplateColumns: "1fr 1fr", gap: vars.space.x4, margin: "18px 0 0", paddingTop: vars.space.x4, borderTop: `1px solid ${vars.color.line}` });

globalStyle(".builder-layout, .test-console", { display: "grid", gap: vars.space.x6 });
globalStyle(".topology-panel, .stage-panel", { overflow: "hidden" });
globalStyle(".stage-topology", { display: "flex", alignItems: "center", overflowX: "auto", padding: "20px 0 14px" });
globalStyle(".topology-segment", { display: "flex", alignItems: "center" });
globalStyle(".topology-arrow", { width: 34, color: vars.color.textFaint, textAlign: "center" });
globalStyle(".topology-node", { minWidth: 142, padding: vars.space.x3, border: `1px solid ${vars.color.lineStrong}`, borderRadius: vars.radius.sm, background: vars.color.surface });
globalStyle(".boundary-node", { borderColor: vars.color.accent, background: vars.color.accentSoft });
globalStyle(".topology-node strong, .topology-node small", { display: "block" });
globalStyle(".topology-node small, .event-rail, .nested-heading p", { color: vars.color.textMuted, fontSize: 12 });
globalStyle(".event-rail", { display: "grid", gridTemplateColumns: "auto 1fr auto", alignItems: "center", gap: vars.space.x2, paddingBottom: vars.space.x5 });
globalStyle(".event-rail div", { height: 1, background: vars.color.lineStrong });
globalStyle(".stage-panel > .panel-heading, .stage-config-card", { marginBottom: vars.space.x4, padding: "18px 0", borderBottom: `1px solid ${vars.color.line}` });
globalStyle(".stage-card-heading", { display: "flex", alignItems: "flex-start", gap: vars.space.x3, marginBottom: vars.space.x4 });
globalStyle(".stage-card-heading > div", { flex: 1 });
globalStyle(".stage-index", { display: "grid", placeItems: "center", width: 28, height: 28, borderRadius: vars.radius.sm, color: vars.color.text, background: vars.color.selected, fontSize: 12, fontWeight: 800 });
globalStyle(".nested-config", { marginTop: vars.space.x5, paddingTop: vars.space.x4, borderTop: `1px solid ${vars.color.line}` });
globalStyle(".nested-heading", { display: "flex", alignItems: "center", justifyContent: "space-between", gap: vars.space.x4, marginBottom: vars.space.x3 });
globalStyle(".nested-heading h4", { margin: 0, fontSize: 14 });
globalStyle(".nested-empty", { padding: vars.space.x4, color: vars.color.textMuted, background: vars.color.surfaceMuted, textAlign: "center" });
globalStyle(".nested-row", { display: "grid", gridTemplateColumns: ".7fr 1.5fr .7fr 1fr auto", alignItems: "end", gap: vars.space.x2, marginTop: vars.space.x3, padding: vars.space.x3, borderTop: `1px solid ${vars.color.line}` });
globalStyle(".nested-remove", { minHeight: 40, border: 0, background: "transparent", cursor: "pointer", fontWeight: 700 });

globalStyle(".protocol-tabs, .filter-tabs", { display: "flex", gap: vars.space.x2, borderBottom: `1px solid ${vars.color.line}` });
globalStyle(".test-connection-options", { display: "flex", alignItems: "flex-end", justifyContent: "space-between", flexWrap: "wrap", gap: vars.space.x4, borderBottom: `1px solid ${vars.color.line}` });
globalStyle(".protocol-tabs", { margin: "10px 0 0", borderBottom: 0 });
globalStyle(".aha-extension-toggle", { minHeight: 40, paddingBottom: 7, color: vars.color.textMuted, fontSize: 12 });
globalStyle(".aha-extension-toggle input:disabled", { cursor: "not-allowed" });
globalStyle(".test-control-panel > .panel-heading", { paddingTop: 6 });
globalStyle(".protocol-tabs button, .filter-tabs button", { minHeight: 40, padding: "0 8px", border: 0, borderBottom: "2px solid transparent", background: "transparent", color: vars.color.textMuted, cursor: "pointer", fontSize: 12, fontWeight: 700 });
globalStyle(".protocol-tabs button.active, .filter-tabs button.active", { borderBottomColor: vars.color.text, color: vars.color.text });
globalStyle(".test-status", { display: "flex", alignItems: "center", gap: vars.space.x2, minHeight: 56, marginTop: vars.space.x3, padding: "0 12px", borderLeft: `2px solid ${vars.color.accent}`, background: vars.color.accentSoft });
globalStyle(".pulse-dot", { width: 8, height: 8, borderRadius: vars.radius.pill, background: vars.color.accent });
globalStyle(".test-control-panel > .alert", { margin: "14px 0 0" });
globalStyle(".remote-audio", { display: "none" });
globalStyle(".conversation-grid", { display: "grid", gridTemplateColumns: "1fr 1fr", gap: vars.space.x8 });
globalStyle(".conversation-grid.transcription-only", { gridTemplateColumns: "1fr" });
globalStyle(".conversation-card", { minHeight: 160, padding: "18px 0", borderTop: `1px solid ${vars.color.lineStrong}` });
globalStyle(".conversation-label", { marginBottom: vars.space.x4, color: vars.color.textMuted, fontSize: 12, fontWeight: 800, textTransform: "uppercase", letterSpacing: ".06em" });
globalStyle(".interim-badge", { marginLeft: vars.space.x2, padding: "2px 6px", borderRadius: vars.radius.pill, background: vars.color.accentSoft, color: vars.color.accent, fontSize: 12, letterSpacing: 0 });
globalStyle(".conversation-card p", { color: vars.color.text, fontSize: 16, lineHeight: 1.7 });
globalStyle(".conversation-card p.interim-transcript", { color: vars.color.textMuted, fontStyle: "italic" });
globalStyle(".assistant-card", { borderLeft: `2px solid ${vars.color.accent}`, paddingLeft: vars.space.x4 });
globalStyle(".latency-grid, .runtime-metrics", { display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: vars.space.x3 });
globalStyle(".latency-grid.transcription-only", { gridTemplateColumns: "minmax(260px, 1fr) 2fr" });
globalStyle(".metric-card", { padding: "14px 0", borderTop: `1px solid ${vars.color.line}` });
globalStyle(".metric-card span, .metric-card strong", { display: "block" });
globalStyle(".metric-card span", { color: vars.color.textMuted, fontSize: 12 });
globalStyle(".metric-card strong", { marginTop: vars.space.x2, fontSize: 20 });
globalStyle(".realtime-diagnostics-grid", { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: vars.space.x4 });
globalStyle(".realtime-vector-results, .realtime-speaker-filter", { minWidth: 0, padding: vars.space.x4, borderTop: `1px solid ${vars.color.lineStrong}` });
globalStyle(".realtime-vector-results > summary, .realtime-speaker-filter > header", { display: "flex", alignItems: "center", justifyContent: "space-between", gap: vars.space.x3, paddingBottom: vars.space.x3, borderBottom: `1px solid ${vars.color.line}`, fontSize: 13, fontWeight: 700 });
globalStyle(".realtime-vector-results > summary", { cursor: "pointer", listStyle: "none" });
globalStyle(".realtime-vector-results > summary::-webkit-details-marker", { display: "none" });
globalStyle(".realtime-vector-results > summary small", { marginLeft: "auto", color: vars.color.textMuted, fontWeight: 500 });
globalStyle(".realtime-vector-results > summary i", { color: vars.color.textMuted, fontSize: 16, fontStyle: "normal", transition: `transform ${vars.motion.fast} ease` });
globalStyle(".realtime-vector-results[open] > summary i", { transform: "rotate(180deg)" });
globalStyle(".realtime-vector-content", { paddingTop: vars.space.x2 });
globalStyle(".realtime-vector-matches", { display: "grid" });
globalStyle(".realtime-vector-matches > div", { display: "flex", alignItems: "center", justifyContent: "space-between", gap: vars.space.x3, padding: "11px 0", borderBottom: `1px solid ${vars.color.line}` });
globalStyle(".realtime-vector-matches b", { color: vars.color.text, fontSize: 12 });
globalStyle(".filter-status", { padding: "2px 7px", borderRadius: vars.radius.pill, fontSize: 12 });
globalStyle(".filter-status-matched", { color: vars.color.text, background: vars.color.successSoft });
globalStyle(".filter-status-rejected", { color: vars.color.text, background: vars.color.warningSoft });
globalStyle(".filter-status-failed", { color: vars.color.text, background: vars.color.dangerSoft });
globalStyle(".realtime-filter-result", { display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto", alignItems: "center", gap: vars.space.x3, paddingTop: vars.space.x3 });
globalStyle(".realtime-filter-result > strong", { overflowWrap: "anywhere", color: vars.color.text, fontSize: 13 });
globalStyle(".realtime-filter-result > small", { gridColumn: "1 / -1", color: vars.color.textMuted });
globalStyle(".stream-event-summaries", { padding: "16px 0", borderTop: `1px solid ${vars.color.lineStrong}` });
globalStyle(".stream-event-summaries details", { minWidth: 0 });
globalStyle(".stream-event-summaries summary, .backend-runtime-details summary", { display: "flex", alignItems: "center", justifyContent: "space-between", gap: vars.space.x3, cursor: "pointer", listStyle: "none" });
globalStyle(".stream-event-summaries summary::-webkit-details-marker, .backend-runtime-details summary::-webkit-details-marker", { display: "none" });
globalStyle(".stream-event-summaries summary", { paddingBottom: vars.space.x3, borderBottom: `1px solid ${vars.color.line}`, fontSize: 13, fontWeight: 700 });
globalStyle(".stream-event-summaries summary small", { marginLeft: "auto", color: vars.color.textMuted, fontSize: 12, fontWeight: 400 });
globalStyle(".stream-event-summaries summary i, .backend-runtime-details summary i", { color: vars.color.textMuted, fontStyle: "normal", transition: "transform .16s ease" });
globalStyle(".stream-event-summaries details[open] summary i, .backend-runtime-details[open] summary i", { transform: "rotate(180deg)" });
globalStyle(".stream-event-summaries details > div", { display: "grid" });
globalStyle(".stream-event-summaries article", { display: "grid", gridTemplateColumns: "minmax(180px, .8fr) auto auto minmax(0, 1fr)", alignItems: "center", gap: vars.space.x3, padding: "10px 0", borderBottom: `1px solid ${vars.color.line}`, fontSize: 12 });
globalStyle(".stream-event-summaries article > *", { minWidth: 0 });
globalStyle(".stream-event-summaries article code, .stream-event-summaries article span", { overflowWrap: "anywhere" });
globalStyle(".stream-event-summaries article small, .stream-event-summaries article span", { color: vars.color.textMuted });
globalStyle(".stream-event-status", { borderRadius: vars.radius.pill, fontSize: 12, padding: "1px 6px" });
globalStyle(".stream-event-status-streaming", { color: vars.color.text, background: vars.color.warningSoft });
globalStyle(".stream-event-status-completed", { color: vars.color.text, background: vars.color.successSoft });
globalStyle(".event-log", { minWidth: 0, borderTop: `1px solid ${vars.color.lineStrong}` });
globalStyle(".event-log summary", { padding: "16px 0", cursor: "pointer", fontWeight: 700 });
globalStyle(".event-log > div", { overflowX: "auto", borderTop: `1px solid ${vars.color.line}` });
globalStyle(".event-row", { display: "grid", gridTemplateColumns: "76px minmax(180px,.8fr) auto 1fr", gap: vars.space.x3, padding: "9px 0", borderBottom: `1px solid ${vars.color.line}`, fontSize: 12 });
globalStyle(".event-row > *", { minWidth: 0 });
globalStyle(".event-row code, .event-row span", { overflowWrap: "anywhere" });
globalStyle(".event-row time, .event-row span", { color: vars.color.textMuted });
globalStyle(".event-row b", { alignSelf: "start", borderRadius: vars.radius.pill, background: vars.color.accentSoft, color: vars.color.accent, fontSize: 12, padding: "1px 6px" });
globalStyle(".backend-runtime-panel, .backend-interaction-card", { padding: "18px 0", borderTop: `1px solid ${vars.color.lineStrong}` });
globalStyle(".backend-runtime-panel > .panel-heading, .backend-question-card > .panel-heading", { paddingTop: 0 });
globalStyle(".backend-runtime-details summary", { padding: "0 0 14px", borderBottom: `1px solid ${vars.color.line}` });
globalStyle(".backend-runtime-details summary > div", { display: "grid", gap: 2 });
globalStyle(".backend-runtime-details summary strong", { fontSize: 16 });
globalStyle(".backend-runtime-details summary small", { color: vars.color.textMuted, fontSize: 12 });
globalStyle(".backend-runtime-content", { display: "grid", paddingRight: 4 });
globalStyle(".backend-progress-text", { maxHeight: 180, marginTop: vars.space.x4, padding: vars.space.x3, overflowY: "auto", whiteSpace: "pre-wrap", background: vars.color.surfaceMuted, fontFamily: vars.font.mono, fontSize: 12 });
globalStyle(".backend-tool-list", { display: "grid", marginTop: vars.space.x4, borderTop: `1px solid ${vars.color.line}` });
globalStyle(".backend-tool-list article", { display: "grid", gridTemplateColumns: "70px minmax(120px,.5fr) 1fr", alignItems: "start", gap: vars.space.x3, padding: "10px 0", borderBottom: `1px solid ${vars.color.line}` });
globalStyle(".backend-tool-list code", { maxHeight: 72, overflow: "auto", color: vars.color.textMuted, whiteSpace: "pre-wrap" });
globalStyle(".backend-tool-state", { fontSize: 12, fontWeight: 700 });
globalStyle(".backend-tool-running, .backend-status-running, .backend-status-summarizing", { color: vars.color.text, background: vars.color.warningSoft });
globalStyle(".backend-tool-completed", { color: vars.color.text });
globalStyle(".backend-tool-failed, .backend-status-failed", { color: vars.color.text });
globalStyle(".backend-question-list", { display: "grid", gap: vars.space.x4, padding: "16px 0" });
globalStyle(".backend-question-list fieldset", { display: "grid", gap: vars.space.x2, margin: 0, padding: vars.space.x4, border: `1px solid ${vars.color.line}` });
globalStyle(".backend-question-list legend", { padding: "0 6px", fontWeight: 700 });
globalStyle(".backend-question-option", { display: "flex", alignItems: "flex-start", gap: vars.space.x2, padding: "8px", background: vars.color.surfaceMuted });
globalStyle(".backend-question-option input", { width: 16, minHeight: 16, marginTop: 2 });
globalStyle(".backend-question-option strong, .backend-question-option small", { display: "block" });
globalStyle(".backend-question-option small", { color: vars.color.textMuted, fontWeight: 400 });

globalStyle(".engine-toolbar", { display: "flex", alignItems: "center", justifyContent: "space-between", gap: vars.space.x4, margin: "14px 0", padding: "0 0 10px", borderBottom: `1px solid ${vars.color.line}` });
globalStyle(".engine-health-summary", { display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", gap: vars.space.x2, marginTop: vars.space.x5 });
globalStyle(".engine-health-summary button", { display: "flex", alignItems: "baseline", justifyContent: "space-between", padding: "12px", border: `1px solid ${vars.color.line}`, borderRadius: vars.radius.sm, background: "transparent", color: vars.color.textMuted, textAlign: "left" });
globalStyle(".engine-health-summary > div", { display: "flex", alignItems: "baseline", justifyContent: "space-between", padding: "12px", border: `1px solid ${vars.color.line}`, borderRadius: vars.radius.sm, color: vars.color.textMuted });
globalStyle(".engine-health-summary button.active", { borderColor: vars.color.accent, background: vars.color.accentSoft, color: vars.color.text });
globalStyle(".engine-health-summary strong", { color: vars.color.text, fontSize: 18 });
globalStyle(".search-input", { maxWidth: 320 });
globalStyle(".engine-model-picker", { display: "grid", alignContent: "start", gap: 6 });
globalStyle(".engine-model-picker > label", { fontSize: 13 });
globalStyle(".engine-model-picker > small", { color: vars.color.textMuted, fontSize: 12, fontWeight: 400 });
globalStyle(".engine-model-picker-controls", { display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto", gap: vars.space.x2 });
globalStyle(".engine-model-picker-controls > button", { whiteSpace: "nowrap" });
globalStyle(".engine-model-input-shell", { position: "relative" });
globalStyle(".engine-model-input-shell > input", { paddingRight: 36 });
globalStyle(".engine-model-toggle", { position: "absolute", top: 3, right: 3, width: 30, minHeight: 30, padding: 0, border: 0, borderRadius: vars.radius.sm, background: "transparent", color: vars.color.textMuted, cursor: "pointer", fontSize: 18, lineHeight: 1, transition: `background ${vars.motion.fast}, color ${vars.motion.fast}` });
globalStyle(".engine-model-toggle:hover:not(:disabled), .engine-model-toggle:focus-visible", { background: vars.color.surfaceMuted, color: vars.color.text });
globalStyle(".engine-model-toggle:disabled", { cursor: "default", opacity: .38 });
globalStyle(".engine-model-toggle[aria-expanded='true'] span", { display: "inline-block", transform: "rotate(180deg)" });
globalStyle(".engine-model-options", { position: "absolute", zIndex: 20, top: "calc(100% + 5px)", right: 0, left: 0, maxHeight: 224, margin: 0, padding: 4, overflowY: "auto", listStyle: "none", border: `1px solid ${vars.color.lineStrong}`, borderRadius: vars.radius.md, background: vars.color.surface, boxShadow: vars.shadow.floating });
globalStyle(".engine-model-options > li[role='option']", { display: "flex", alignItems: "center", justifyContent: "space-between", gap: vars.space.x3, minHeight: 40, padding: "7px 9px", borderRadius: vars.radius.sm, color: vars.color.text, cursor: "pointer", fontFamily: vars.font.mono, fontSize: 12 });
globalStyle(".engine-model-options > li[role='option'].active", { background: vars.color.surfaceMuted });
globalStyle(".engine-model-options > li[role='option'][aria-selected='true']", { color: vars.color.accent, fontWeight: 700 });
globalStyle(".engine-model-selected", { color: vars.color.accent, fontFamily: vars.font.body, fontWeight: 800 });
globalStyle(".engine-model-empty", { padding: "10px 9px", color: vars.color.textMuted, fontSize: 12 });
globalStyle(".engine-table", { display: "grid", gridTemplateColumns: "1.1fr 1.4fr .9fr .9fr 190px", alignItems: "center", gap: vars.space.x4, minHeight: 68, padding: "11px 0", borderBottom: `1px solid ${vars.color.line}` });
globalStyle(".engine-accordion-list", { borderTop: `1px solid ${vars.color.lineStrong}` });
globalStyle(".engine-card", { borderBottom: `1px solid ${vars.color.line}` });
globalStyle(".engine-card-summary", { display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto", alignItems: "center", gap: vars.space.x3, minHeight: 68 });
globalStyle(".engine-card-toggle", { minWidth: 0, display: "grid", gridTemplateColumns: "minmax(180px, 1fr) minmax(180px, 1.2fr) auto 24px", alignItems: "center", gap: vars.space.x4, padding: "11px 0", border: 0, background: "transparent", color: vars.color.text, textAlign: "left" });
globalStyle(".engine-card-toggle:hover", { background: vars.color.hover });
globalStyle(".engine-card-toggle strong, .engine-card-toggle small", { display: "block" });
globalStyle(".engine-card-toggle small", { marginTop: 3, color: vars.color.textMuted, fontSize: 12 });
globalStyle(".engine-card-toggle > code", { overflow: "hidden", color: vars.color.textMuted, textOverflow: "ellipsis", whiteSpace: "nowrap" });
globalStyle(".engine-card-toggle > i", { color: vars.color.textMuted, fontSize: 18, fontStyle: "normal", textAlign: "center", transition: `transform ${vars.motion.fast} ease` });
globalStyle(".engine-card.expanded .engine-card-toggle > i", { transform: "rotate(180deg)" });
globalStyle(".engine-lifecycle-button", { minWidth: 48, minHeight: 30, padding: "0 8px", border: 0, borderRadius: vars.radius.sm, background: vars.color.surfaceMuted, fontSize: 12, fontWeight: 700 });
globalStyle(".engine-card-details", { padding: "0 0 14px 0", borderTop: `1px solid ${vars.color.line}` });
globalStyle(".engine-card-details dl", { display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: vars.space.x4, margin: 0, padding: "14px 0" });
globalStyle(".engine-card-details dt", { color: vars.color.textMuted, fontSize: 12 });
globalStyle(".engine-card-details dd", { margin: "4px 0 0", fontSize: 13 });
globalStyle(".engine-status-reason, .engine-description", { margin: "0 0 10px", fontSize: 12 });
globalStyle(".engine-status-reason strong", { marginRight: vars.space.x2, color: vars.color.text });
globalStyle(".engine-card-details .row-actions", { justifyContent: "flex-start", paddingTop: 10, borderTop: `1px solid ${vars.color.line}` });
globalStyle(".backend-editor", { marginTop: vars.space.x8, borderTop: `1px solid ${vars.color.lineStrong}` });
globalStyle(".backend-capabilities", { padding: "14px 0", borderTop: `1px solid ${vars.color.line}` });
globalStyle(".backend-capabilities h3, .backend-capabilities p", { marginBottom: vars.space.x2 });
globalStyle(".backend-capabilities p, .backend-capability-summary", { color: vars.color.textMuted, fontSize: 12 });
globalStyle(".agent-backend-context-preview, .speaker-context-preview, .agent-speaker-context", { marginTop: vars.space.x4, paddingTop: vars.space.x4, borderTop: `1px solid ${vars.color.line}` });
globalStyle(".agent-backend-context-preview h3, .agent-backend-context-preview h4, .speaker-context-preview h3, .agent-speaker-context h3", { marginBottom: vars.space.x1, fontSize: 13 });
globalStyle(".agent-backend-context-preview p, .agent-backend-context-preview small, .speaker-context-preview p, .agent-speaker-context > p", { color: vars.color.textMuted, fontSize: 12 });
globalStyle(".agent-backend-context-preview pre, .speaker-context-preview pre", { margin: "10px 0", padding: vars.space.x3, overflow: "auto", border: `1px solid ${vars.color.line}`, borderRadius: vars.radius.sm, background: vars.color.surfaceMuted, color: vars.color.text, fontFamily: vars.font.mono, fontSize: 12, lineHeight: 1.55, whiteSpace: "pre-wrap" });
globalStyle(".agent-speaker-context", { display: "grid", gap: vars.space.x3 });
globalStyle(".agent-speaker-context > header", { display: "flex", alignItems: "center", justifyContent: "space-between" });
globalStyle(".agent-speaker-context > header span", { color: vars.color.textMuted, fontSize: 12, letterSpacing: ".08em", textTransform: "uppercase" });
globalStyle(".field-hint", { color: vars.color.textMuted, fontSize: 12 });
globalStyle(".field-hint.warning", { color: vars.color.text });
globalStyle(".inline-notice", { padding: vars.space.x2, borderRadius: vars.radius.sm, background: vars.color.surfaceMuted, color: vars.color.textMuted, fontSize: 12 });
globalStyle(".agent-backend-binding", { marginTop: vars.space.x4, paddingTop: vars.space.x5, borderTop: `1px solid ${vars.color.lineStrong}` });
globalStyle(".agent-backend-binding > .form-grid", { paddingBottom: 0 });
globalStyle(".agent-backend-binding .nested-heading p", { margin: 2 });
globalStyle(".engine-reference-list", { margin: "12px 0 0", paddingLeft: 20, color: vars.color.text, fontSize: 13 });
globalStyle(".health-reason", { maxWidth: 210, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" });
globalStyle(".row-actions", { display: "flex", justifyContent: "flex-end", gap: vars.space.x1 });
globalStyle(".row-actions button", { minHeight: 30, padding: "0 8px", border: 0, borderRadius: vars.radius.sm, background: vars.color.surfaceMuted, cursor: "pointer", fontSize: 12, fontWeight: 700 });
globalStyle(".drawer-backdrop", { position: "fixed", zIndex: 50, inset: 0, background: vars.color.overlay });
globalStyle(".control-drawer", { position: "fixed", zIndex: 51, top: 0, right: 0, width: "min(560px, 100vw)", height: "100%", display: "flex", flexDirection: "column", background: vars.color.surface, boxShadow: vars.shadow.floating });
globalStyle(".control-drawer > header, .control-drawer > footer", { display: "flex", alignItems: "center", justifyContent: "space-between", gap: vars.space.x3, padding: "18px 22px", borderBottom: `1px solid ${vars.color.line}` });
globalStyle(".control-drawer > footer", { justifyContent: "flex-end", borderTop: `1px solid ${vars.color.line}`, borderBottom: 0 });
globalStyle(".drawer-body", { flex: 1, overflow: "auto", padding: "20px 22px" });
globalStyle(".usage-box", { marginTop: vars.space.x5, paddingTop: vars.space.x4, borderTop: `1px solid ${vars.color.line}` });
globalStyle(".usage-box span", { display: "block", marginTop: 6 });
globalStyle(".confirm-dialog", { position: "fixed", zIndex: 51, top: "50%", left: "50%", width: "min(440px, calc(100vw - 32px))", transform: "translate(-50%, -50%)", padding: vars.space.x6, border: `1px solid ${vars.color.lineStrong}`, borderRadius: vars.radius.md, background: vars.color.surface, boxShadow: vars.shadow.floating });
globalStyle(".confirm-dialog h2", { marginBottom: vars.space.x2 });
globalStyle(".confirm-dialog p", { marginBottom: 0, fontSize: 13 });

globalStyle(".runtime-metrics", { gridTemplateColumns: "repeat(6, minmax(0, 1fr))", marginBottom: vars.space.x5 });
globalStyle(".runtime-metric > div:first-child", { display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: vars.space.x2 });
globalStyle(".runtime-metric strong", { fontSize: 16 });
globalStyle(".runtime-metric small", { color: vars.color.textMuted, fontSize: 12 });
globalStyle(".utilization-track", { height: 5, margin: "12px 0 7px", overflow: "hidden", borderRadius: vars.radius.pill, background: vars.color.surfaceMuted });
globalStyle(".utilization-track i", { display: "block", height: "100%", borderRadius: "inherit", background: vars.color.accent });
globalStyle(".settings-grid", { display: "grid", gridTemplateColumns: "repeat(2, minmax(0,1fr))", gap: vars.space.x4, padding: "18px 0" });
globalStyle(".sticky-save-bar", { position: "sticky", bottom: vars.space.x4, display: "flex", alignItems: "center", justifyContent: "space-between", gap: vars.space.x4, marginTop: vars.space.x5, padding: "14px 16px", border: `1px solid ${vars.color.lineStrong}`, borderRadius: vars.radius.md, background: vars.color.surface, boxShadow: vars.shadow.floating });
globalStyle(".sticky-save-bar strong, .sticky-save-bar span", { display: "block" });
globalStyle(".sticky-save-bar span", { color: vars.color.textMuted, fontSize: 12 });

globalStyle(".vector-layout", { display: "grid", gridTemplateColumns: "250px minmax(0,1fr)", gap: vars.space.x4 });
globalStyle(".vector-space-list, .vector-main", { padding: vars.space.x5 });
globalStyle(".vector-space-list h2", { marginBottom: vars.space.x4, fontSize: 15 });
globalStyle(".vector-space-list > button", { width: "100%", padding: "12px 8px", border: 0, borderTop: `1px solid ${vars.color.line}`, background: "transparent", color: vars.color.text, textAlign: "left", cursor: "pointer" });
globalStyle(".vector-space-list > button.active", { borderLeft: `2px solid ${vars.color.accent}`, background: vars.color.accentSoft });
globalStyle(".vector-space-list strong, .vector-space-list small", { display: "block" });
globalStyle(".vector-space-list small, .vector-space-header small, .vector-audio-input small", { color: vars.color.textMuted, fontSize: 12 });
const collectionDesktop = "screen and (min-width: 1101px)";
const vallumCollection = '[data-theme="vallum"] .vector-space-list > .vector-collection';
globalStyle(vallumCollection, { "@media": { [collectionDesktop]: {
  display: "block", marginTop: 8, padding: 0, border: 0, background: "transparent",
} } });
globalStyle(`${vallumCollection} .vector-collection-title`, { "@media": { [collectionDesktop]: {
  display: "flex", alignItems: "center", gap: vars.space.x2, height: 36, paddingInline: 4, borderRadius: 3,
} } });
globalStyle(`${vallumCollection} .vector-collection-title::before`, { "@media": { [collectionDesktop]: {
  content: '""', width: 16, height: 16, flexShrink: 0, background: vars.color.accent,
  maskImage: "url('/figma-sync/vector-collection.svg')", maskSize: "contain", maskRepeat: "no-repeat", maskPosition: "center",
} } });
globalStyle(`${vallumCollection} .vector-collection-title strong`, { "@media": { [collectionDesktop]: {
  minWidth: 0, fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
} } });
globalStyle(`${vallumCollection}:hover .vector-collection-title`, { "@media": { [collectionDesktop]: { background: vars.color.hover } } });
globalStyle(`${vallumCollection}[aria-pressed="true"] .vector-collection-title`, { "@media": { [collectionDesktop]: { background: vars.color.selected } } });
globalStyle(`${vallumCollection} .vector-collection-count`, { "@media": { [collectionDesktop]: { marginTop: 8, paddingInlineStart: 28, lineHeight: "20px" } } });
globalStyle(".vector-space-header", { display: "flex", justifyContent: "space-between", paddingBottom: vars.space.x5 });
globalStyle(".vector-space-header .panel-actions", { padding: 0, borderTop: 0 });
globalStyle(".vector-form", { display: "grid", gap: vars.space.x4, padding: "22px 0" });
globalStyle(".vector-form > .primary-button", { justifySelf: "start" });
globalStyle(".vector-audio-input", { display: "grid", gap: vars.space.x3 });
globalStyle(".vector-audio-source-tabs", { display: "flex", gap: vars.space.x1, borderBottom: `1px solid ${vars.color.line}` });
globalStyle(".vector-audio-source-tabs button", { padding: "8px 11px", border: 0, borderBottom: "2px solid transparent", background: "transparent", color: vars.color.textMuted, cursor: "pointer", fontSize: 13, fontWeight: 650 });
globalStyle(".vector-audio-source-tabs button:hover", { color: vars.color.text });
globalStyle(".vector-audio-source-tabs button.active", { borderBottomColor: vars.color.accent, color: vars.color.accent });
globalStyle(".vector-audio-source-tabs button:disabled", { cursor: "not-allowed", opacity: 0.55 });
globalStyle(".vector-audio-source-frame", { overflow: "hidden", border: `1px solid ${vars.color.line}`, borderRadius: vars.radius.md, background: vars.color.surfaceMuted });
globalStyle(".vector-audio-dropzone", { minHeight: 118, display: "flex", alignItems: "center", justifyContent: "space-between", gap: vars.space.x4, padding: vars.space.x4, cursor: "pointer", transition: `background ${vars.motion.fast}` });
globalStyle(".vector-audio-dropzone:hover, .vector-audio-dropzone.dragging", { background: vars.color.accentSoft });
globalStyle(".vector-audio-dropzone input", { position: "absolute", width: 1, height: 1, padding: 0, overflow: "hidden", clip: "rect(0, 0, 0, 0)", whiteSpace: "nowrap", border: 0 });
globalStyle(".vector-audio-dropzone > .secondary-button", { flex: "0 0 auto", pointerEvents: "none" });
globalStyle(".vector-audio-source-copy", { minWidth: 0, display: "flex", alignItems: "center", gap: vars.space.x3 });
globalStyle(".vector-audio-source-copy > span:last-child", { minWidth: 0 });
globalStyle(".vector-audio-source-copy strong, .vector-audio-source-copy small", { display: "block" });
globalStyle(".vector-audio-source-copy small", { marginTop: 4 });
globalStyle(".vector-audio-icon", { width: 40, height: 40, flex: "0 0 auto", display: "grid", placeItems: "center", border: `1px solid ${vars.color.lineStrong}`, borderRadius: "50%", background: vars.color.surface, color: vars.color.accent, fontSize: 18 });
globalStyle(".vector-audio-recorder", { minHeight: 118, display: "flex", alignItems: "center", justifyContent: "space-between", gap: vars.space.x4, padding: vars.space.x4 });
globalStyle(".vector-recorder-controls", { display: "flex", alignItems: "center", gap: vars.space.x3 });
globalStyle(".vector-audio-recorder .recording", { borderColor: vars.color.danger, color: vars.color.text });
globalStyle(".recording-time", { display: "flex", alignItems: "center", justifyContent: "center", gap: 7, color: vars.color.textMuted, fontFamily: vars.font.mono, fontSize: 13 });
globalStyle(".recording-time i", { width: 7, height: 7, borderRadius: "50%", background: vars.color.lineStrong });
globalStyle(".recording-time.active", { color: vars.color.text });
globalStyle(".recording-time.active i", { background: vars.color.danger, boxShadow: `0 0 0 4px ${vars.color.dangerSoft}` });
globalStyle(".vector-audio-selected, .vector-vad-audio", { display: "grid", gridTemplateColumns: "minmax(160px, .7fr) minmax(240px, 1fr)", alignItems: "center", gap: vars.space.x4, padding: vars.space.x3, border: `1px solid ${vars.color.line}`, borderRadius: vars.radius.sm, background: vars.color.surface });
globalStyle(".vector-audio-selected span, .vector-vad-audio span", { minWidth: 0 });
globalStyle(".vector-audio-selected strong, .vector-audio-selected small, .vector-vad-audio strong, .vector-vad-audio small", { display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" });
globalStyle(".vector-audio-selected audio, .vector-vad-audio audio", { width: "100%", height: 36 });
globalStyle(".vector-vad-settings", { display: "grid", gap: vars.space.x3, padding: vars.space.x4, borderTop: `1px solid ${vars.color.line}`, background: vars.color.surface });
globalStyle(".vector-vad-settings > label", { width: "min(360px, 100%)" });
globalStyle(".vector-vad-processing", { color: vars.color.textMuted, fontSize: 12 });
globalStyle(".vector-vad-preview", { display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto", alignItems: "center", gap: vars.space.x3, padding: vars.space.x3, border: `1px solid ${vars.color.line}`, borderRadius: vars.radius.sm, background: vars.color.surfaceMuted });
globalStyle(".vector-vad-preview > div:first-child strong, .vector-vad-preview > div:first-child small", { display: "block" });
globalStyle(".vector-vad-preview > div:first-child small", { marginTop: 4, color: vars.color.textMuted, fontSize: 12 });
globalStyle(".vector-vad-audio", { marginTop: vars.space.x1 });
globalStyle(".status-ok, .status-warning", { display: "block", marginTop: vars.space.x3, fontSize: 12 });
globalStyle(".status-ok", { color: vars.color.text });
globalStyle(".status-warning", { color: vars.color.text });
globalStyle(".vector-enrollment-list", { display: "grid", gap: vars.space.x2 });
globalStyle(".vector-enrollment-list > span", { color: vars.color.textMuted, fontSize: 12, fontWeight: 620 });
globalStyle(".vector-enrollment-row", { display: "grid", gridTemplateColumns: "minmax(130px,.65fr) minmax(150px,1fr) minmax(130px,1fr) 92px", alignItems: "center", gap: vars.space.x3, padding: "10px 0", borderTop: `1px solid ${vars.color.line}` });
globalStyle(".vector-enrollment-row label", { display: "flex", alignItems: "center", gap: vars.space.x2, fontSize: 12 });
globalStyle(".vector-enrollment-row input[type=checkbox]", { width: 16, minHeight: 16, padding: 0 });
globalStyle(".vector-enrollment-row small", { color: vars.color.textMuted, fontWeight: 400 });
globalStyle(".json-editor", { minHeight: 130, fontFamily: vars.font.mono, fontSize: 12 });
globalStyle(".vector-results", { borderTop: `1px solid ${vars.color.lineStrong}` });
globalStyle(".vector-results article", { padding: "16px 0", borderBottom: `1px solid ${vars.color.line}` });
globalStyle(".vector-results article > div", { display: "flex", justifyContent: "space-between", gap: vars.space.x3 });
globalStyle(".vector-results pre", { overflow: "auto", color: vars.color.textMuted, fontSize: 12 });
globalStyle(".vector-results .vector-speaker-result", { padding: "13px 0" });
globalStyle(".vector-speaker-result b", { color: vars.color.text, fontSize: 12 });
globalStyle(".vector-modal-backdrop", { position: "fixed", zIndex: 50, inset: 0, background: vars.color.overlay });
globalStyle(".vector-create-dialog", { display: "grid", gap: vars.space.x4 });
globalStyle(".template-note", { display: "grid", gap: vars.space.x1, padding: vars.space.x4, borderLeft: `2px solid ${vars.color.accent}`, background: vars.color.accentSoft });
globalStyle(".template-note span, .template-note small", { color: vars.color.textMuted, fontSize: 12 });
globalStyle(".feature-metadata", { padding: 0 });
globalStyle(".engine-vad-postprocessing", { display: "none" });
globalStyle(".engine-vad-postprocessing summary", { cursor: "pointer", fontSize: 13, fontWeight: 650 });
globalStyle(".engine-vad-postprocessing[open] summary", { marginBottom: vars.space.x2 });
globalStyle(".vector-layout", { "@media": { "screen and (max-width: 860px)": { gridTemplateColumns: "1fr" } } });
globalStyle(".vector-vad-preview", { "@media": { "screen and (max-width: 700px)": { gridTemplateColumns: "1fr" } } });
globalStyle(".vector-audio-selected, .vector-vad-audio", { "@media": { "screen and (max-width: 700px)": { gridTemplateColumns: "1fr" } } });
globalStyle(".vector-audio-recorder", { "@media": { "screen and (max-width: 700px)": { alignItems: "stretch", flexDirection: "column" } } });

globalStyle(".workflow-sidebar-page", { width: "calc(100% - 16px)", maxWidth: "none", padding: "8px 0" });
globalStyle(".audio-builder, .workflow-detail-layout", { position: "relative", display: "grid", gridTemplateColumns: "252px minmax(0, 1fr)", gap: vars.space.x3, minHeight: 620, transition: `grid-template-columns ${vars.motion.fast} ease` });
globalStyle(".audio-builder.palette-closed, .workflow-detail-layout.palette-closed", { gridTemplateColumns: "52px minmax(0, 1fr)" });
globalStyle(".workflow-detail-content", { minWidth: 0, minHeight: "max(620px, calc(100vh - 80px))", padding: "28px clamp(18px, 3vw, 44px) 48px", border: `1px solid ${vars.color.lineStrong}`, borderRadius: vars.radius.md, background: vars.color.surface });
globalStyle(".workflow-detail-content > *", { width: "min(1120px, 100%)", marginRight: "auto", marginLeft: "auto" });
globalStyle(".workbench-sidebar", { minWidth: 0, height: "max(620px, calc(100vh - 80px))", overflow: "hidden", border: `1px solid ${vars.color.lineStrong}`, borderRadius: vars.radius.md, background: vars.color.surface });
globalStyle(".workbench-sidebar > header", { height: 48, display: "flex", alignItems: "center", justifyContent: "space-between", gap: vars.space.x2, padding: "0 10px 0 14px", borderBottom: `1px solid ${vars.color.line}` });
globalStyle(".workbench-sidebar > header h2", { margin: 0, overflow: "hidden", fontSize: 15, whiteSpace: "nowrap" });
globalStyle(".workbench-sidebar > header .icon-button", { flex: "0 0 auto", width: 28, height: 28, color: vars.color.textMuted, fontSize: 20 });
globalStyle(".palette-closed .workbench-sidebar > header", { height: "100%", flexDirection: "column", justifyContent: "flex-start", padding: "12px 8px" });
globalStyle(".palette-closed .workbench-sidebar > header h2", { writingMode: "vertical-rl", color: vars.color.textMuted, fontSize: 12, letterSpacing: ".12em" });
globalStyle(".workbench-sidebar-body", { height: "calc(100% - 48px)", display: "flex", flexDirection: "column", overflowY: "auto" });
globalStyle(".builder-workflow-summary", { padding: "13px 14px 12px", borderBottom: `1px solid ${vars.color.line}` });
globalStyle(".builder-back-link", { display: "inline-block", marginBottom: 10, color: vars.color.textMuted, fontSize: 12, textDecoration: "none" });
globalStyle(".builder-back-link:hover", { color: vars.color.text, textDecoration: "underline", textUnderlineOffset: 3 });
globalStyle("button.builder-back-link", { padding: 0, border: 0, background: "transparent", textAlign: "left" });
globalStyle(".builder-workflow-title", { display: "flex", alignItems: "center", justifyContent: "space-between", gap: vars.space.x2 });
globalStyle(".builder-workflow-title h1", { minWidth: 0, margin: 0, overflow: "hidden", fontSize: 17, textOverflow: "ellipsis", whiteSpace: "nowrap" });
globalStyle(".builder-workflow-summary p", { display: "grid", gap: 2, margin: "7px 0 0", color: vars.color.textMuted, fontSize: 12 });
globalStyle(".builder-workflow-summary p span", { color: vars.color.textFaint });
globalStyle(".builder-detail-navigation", { display: "grid", padding: "7px 8px", borderBottom: `1px solid ${vars.color.line}` });
globalStyle(".builder-detail-navigation a", { minHeight: 31, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "4px 8px", borderRadius: vars.radius.sm, color: vars.color.textMuted, fontSize: 12, fontWeight: 620, textDecoration: "none" });
globalStyle(".builder-detail-navigation a:hover", { color: vars.color.text, background: vars.color.surfaceMuted });
globalStyle(".builder-detail-navigation a.active", { color: vars.color.text, background: vars.color.selected });
globalStyle(".builder-detail-navigation a span", { color: vars.color.textFaint, fontSize: 16 });
globalStyle(".builder-sidebar-alert", { margin: "8px", padding: "8px", fontSize: 12 });
globalStyle(".builder-sidebar-alert button", { marginTop: 6 });
globalStyle(".audio-node-catalog, .audio-template-catalog", { padding: "12px" });
globalStyle(".audio-template-catalog", { borderBottom: `1px solid ${vars.color.line}` });
globalStyle(".audio-node-catalog > summary, .audio-template-catalog > summary", { display: "grid", gridTemplateColumns: "1fr auto 18px", alignItems: "center", gap: vars.space.x2, cursor: "pointer", listStyle: "none" });
globalStyle(".audio-node-catalog > summary::-webkit-details-marker, .audio-template-catalog > summary::-webkit-details-marker", { display: "none" });
globalStyle(".audio-node-catalog > summary h2, .audio-template-catalog > summary h2", { margin: 0, fontSize: 13 });
globalStyle(".audio-node-catalog > summary span, .audio-template-catalog > summary span", { color: vars.color.textFaint, fontSize: 12 });
globalStyle(".audio-node-catalog > summary i, .audio-template-catalog > summary i", { color: vars.color.textMuted, fontSize: 16, fontStyle: "normal", textAlign: "center", transition: `transform ${vars.motion.fast} ease` });
globalStyle(".audio-node-catalog[open] > summary i, .audio-template-catalog[open] > summary i", { transform: "rotate(180deg)" });
globalStyle(".audio-catalog-content p", { margin: "5px 0 9px", fontSize: 12 });
globalStyle(".audio-catalog-content > button, .agent-list > button", { width: "100%", display: "grid", gap: 3, marginTop: 7, padding: "9px 10px", border: `1px solid ${vars.color.line}`, borderRadius: vars.radius.sm, background: "transparent", color: vars.color.text, textAlign: "left" });
globalStyle(".audio-catalog-content > button:hover, .agent-list > button:hover, .agent-list > button.active", { borderColor: vars.color.accent, background: vars.color.accentSoft });
globalStyle(".audio-catalog-content > .workflow-template-option", { gridTemplateColumns: "auto minmax(0, 1fr)", columnGap: 10 });
globalStyle(".workflow-template-option > .workflow-ui-icon", { gridRow: "1 / span 2", alignSelf: "center" });
globalStyle(".audio-node-catalog small, .audio-template-catalog small, .agent-list small", { color: vars.color.textMuted, fontSize: 12 });
globalStyle(".workbench-sidebar-footer", { position: "sticky", bottom: 0, marginTop: "auto", padding: "9px 12px", borderTop: `1px solid ${vars.color.line}`, background: vars.color.surface });
globalStyle(".builder-save-state", { display: "flex", alignItems: "center", gap: 8 });
globalStyle(".builder-save-state i", { width: 7, height: 7, flex: "0 0 auto", borderRadius: vars.radius.pill, background: vars.color.success });
globalStyle(".builder-save-state.save-dirty i, .builder-save-state.save-saving i", { background: vars.color.warning });
globalStyle(".builder-save-state.save-error i, .builder-save-state.save-conflict i", { background: vars.color.danger });
globalStyle(".builder-save-state strong, .builder-save-state small", { display: "block" });
globalStyle(".builder-save-state strong", { fontSize: 12 });
globalStyle(".builder-save-state small", { color: vars.color.textMuted, fontSize: 12 });
globalStyle(".agent-sidebar-footer", { display: "grid", gap: vars.space.x3 });
globalStyle(".workflow-sidebar-footer", { display: "grid", gap: vars.space.x3 });
globalStyle(".agent-sidebar-footer .secondary-button, .workflow-sidebar-footer .secondary-button", { width: "100%" });
globalStyle(".draft-version-line", { marginBottom: vars.space.x4, color: vars.color.textMuted, fontFamily: vars.font.mono, fontSize: 12 });
globalStyle(".audio-canvas", { position: "relative", height: "max(620px, calc(100vh - 80px))", minHeight: 620, overflow: "hidden", border: `1px solid ${vars.color.lineStrong}`, borderRadius: vars.radius.md, background: vars.color.canvas });
globalStyle(".audio-canvas .react-flow", { width: "100%", height: "100%", minHeight: 0 });
globalStyle(".audio-canvas .react-flow__pane", { cursor: "grab" });
globalStyle(".audio-canvas .react-flow__node", { borderRadius: vars.radius.md });
// React Flow 的端口位于卡片边缘之外；这里不能裁切溢出内容，
// 否则端口会不可见，也无法作为拖拽连线的起止点。
globalStyle(".audio-graph-node", { width: 244, overflow: "visible", border: `1px solid ${vars.color.line}`, borderRadius: vars.radius.md, background: vars.color.surface, boxShadow: "none" });
globalStyle(".audio-graph-node.role-input", { borderColor: vars.color.line });
globalStyle(".audio-graph-node.role-processor", { borderColor: vars.color.line });
globalStyle(".audio-graph-node.role-output", { borderColor: vars.color.line });
globalStyle(".audio-graph-node.state-unconfigured", { borderColor: vars.color.warning });
globalStyle(".audio-graph-node.state-invalid", { borderColor: vars.color.danger });
globalStyle(".audio-graph-node.state-optional", { borderColor: vars.color.lineStrong, borderStyle: "dashed" });
globalStyle(".audio-graph-node.selected", { boxShadow: `0 0 0 2px ${vars.color.focus}` });
globalStyle(".voice-agent-node .audio-node-header small", { display: "block", marginTop: 4, overflow: "hidden", color: vars.color.textMuted, fontSize: 12, fontWeight: 400, textOverflow: "ellipsis", whiteSpace: "nowrap" });
globalStyle(".voice-agent-builder .audio-canvas", { height: "max(620px, calc(100vh - 80px))" });
globalStyle(".voice-agent-graph-notice", { display: "flex", alignItems: "center", gap: vars.space.x2, padding: "7px 10px", border: `1px solid ${vars.color.line}`, borderRadius: vars.radius.sm, background: vars.color.surface, color: vars.color.textMuted, fontSize: 12 });
globalStyle(".voice-agent-graph-notice strong", { color: vars.color.text, fontSize: 12 });
globalStyle(".agent-node-fields", { display: "grid", gap: vars.space.x4 });
globalStyle(".agent-node-fields .prompt-template-picker", { margin: 0 });
globalStyle(".audio-inspector .agent-backend-binding", { display: "block", gridColumn: "auto" });
globalStyle(".audio-inspector .agent-backend-binding .two-columns", { gridTemplateColumns: "1fr" });
globalStyle(".audio-node-header", { display: "grid", gap: 4, padding: "12px 16px", border: "none" });
globalStyle(".audio-node-header > div", { display: "flex", alignItems: "center", justifyContent: "space-between", gap: vars.space.x2, minHeight: 20 });
globalStyle(".audio-node-id", { display: "block", color: vars.color.textMuted, fontFamily: vars.font.mono, fontSize: 12, lineHeight: "18px", fontWeight: 400, overflowWrap: "anywhere" });
globalStyle(".audio-node-kind", { color: vars.color.text, fontFamily: vars.font.body, fontSize: 14, lineHeight: "20px", fontWeight: 500, letterSpacing: "normal" });
globalStyle(".audio-node-state", { color: vars.color.textMuted, fontSize: 12, fontWeight: 400, whiteSpace: "nowrap" });
globalStyle(".state-invalid .audio-node-state", { color: vars.color.text });
globalStyle(".audio-node-port-groups", { display: "grid", gap: 12, padding: "12px 16px" });
globalStyle(".audio-port-group > span", { display: "block", marginBottom: 4, color: vars.color.textMuted, fontSize: 12, lineHeight: "20px", fontWeight: 400, letterSpacing: "normal" });
globalStyle(".output-ports > span", { textAlign: "right" });
globalStyle(".audio-port-group ul", { display: "grid", gap: 0, margin: 0, padding: 0, listStyle: "none" });
globalStyle(".audio-port-row", { position: "relative", minHeight: 28, display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto", alignItems: "center", gap: vars.space.x2, padding: 0, background: "transparent" });
globalStyle(".voice-agent-node .port-output code", { gridColumn: "1 / -1", textAlign: "right" });
globalStyle(".port-output", { gridTemplateColumns: "auto minmax(0, 1fr)", textAlign: "right" });
globalStyle(".port-output code", { gridColumn: 1, gridRow: 1 });
globalStyle(".port-output .audio-port-name", { gridColumn: 2, gridRow: 1 });
globalStyle(".audio-port-name", { overflow: "hidden", fontFamily: vars.font.mono, fontSize: 12, textOverflow: "ellipsis", whiteSpace: "nowrap" });
globalStyle(".audio-port-row code", { padding: 0, border: "none", color: vars.color.textMuted, fontFamily: vars.font.body, fontSize: 12, lineHeight: "20px", fontWeight: 400, whiteSpace: "nowrap" });
globalStyle(".audio-canvas .react-flow__handle", { width: 8, height: 8, minWidth: 8, minHeight: 8, border: `1.5px solid ${vars.color.accent}`, boxShadow: "none" });
globalStyle(".audio-port-row .react-flow__handle-left", { left: -18 });
globalStyle(".audio-port-row .react-flow__handle-right", { right: -18 });
globalStyle(".audio-canvas .react-flow__edge-path", { transition: `stroke-width ${vars.motion.fast} ease`, filter: "none" });
globalStyle(".audio-canvas .audio-edge-casing", { stroke: vars.color.canvas, strokeWidth: 5, fill: "none", filter: "none" });
globalStyle(".audio-canvas .react-flow__edge", { transition: `opacity ${vars.motion.fast} ease` });
globalStyle(".audio-canvas .react-flow__edge.edge-dimmed", { opacity: 0.14 });
globalStyle(".audio-canvas .react-flow__edge.edge-focused", { opacity: 1 });
globalStyle(".audio-canvas .react-flow__edge.selected .react-flow__edge-path", { strokeWidth: "3.5px !important" });
globalStyle(".audio-graph-legend", { display: "grid", gap: 5, padding: "7px 9px", border: `1px solid ${vars.color.lineStrong}`, borderRadius: vars.radius.md, background: vars.color.surface, boxShadow: "none", pointerEvents: "none" });
globalStyle(".audio-graph-legend > div", { display: "flex", alignItems: "center", justifyContent: "center", gap: 9 });
globalStyle(".audio-graph-legend span", { display: "inline-flex", alignItems: "center", gap: 4, color: vars.color.textMuted, fontSize: 12, whiteSpace: "nowrap" });
globalStyle(".audio-graph-legend i", { width: 7, height: 7, borderRadius: vars.radius.pill });
globalStyle(".type-legend", { paddingTop: 4, borderTop: `1px solid ${vars.color.line}` });
globalStyle(".audio-canvas .react-flow__minimap", { overflow: "hidden", border: `1px solid ${vars.color.line}`, borderRadius: vars.radius.sm, background: vars.color.surface });
globalStyle(".graph-toast", { position: "absolute", zIndex: 10, top: 12, left: "50%", transform: "translateX(-50%)", padding: "7px 10px", borderRadius: vars.radius.sm, background: vars.color.dangerSoft, color: vars.color.text, fontSize: 12 });
globalStyle(".audio-inspector", { position: "absolute", zIndex: 9, top: 12, right: 12, width: "min(340px, calc(100% - 88px))", maxHeight: "calc(100% - 24px)", overflow: "hidden", border: `1px solid ${vars.color.lineStrong}`, borderRadius: vars.radius.md, background: vars.color.surface, boxShadow: vars.shadow.floating });
globalStyle(".audio-inspector > header", { minHeight: 58, display: "flex", alignItems: "center", justifyContent: "space-between", gap: vars.space.x3, padding: "9px 12px 9px 14px", borderBottom: `1px solid ${vars.color.line}` });
globalStyle(".audio-inspector > header span", { color: vars.color.textMuted, fontSize: 12, fontWeight: 800, letterSpacing: ".08em" });
globalStyle(".audio-inspector > header h2", { maxWidth: 250, margin: 0, overflow: "hidden", fontFamily: vars.font.mono, fontSize: 14, textOverflow: "ellipsis", whiteSpace: "nowrap" });
globalStyle(".audio-inspector-body", { maxHeight: "calc(max(620px, calc(100vh - 80px)) - 60px)", overflowY: "auto", padding: "14px" });
globalStyle(".audio-inspector label", { marginTop: vars.space.x3 });
globalStyle(".vad-postprocessing-settings", { marginTop: vars.space.x4, paddingTop: vars.space.x3, borderTop: `1px solid ${vars.color.line}` });
globalStyle(".vad-postprocessing-settings .switch-control", { marginTop: 0 });
globalStyle(".vad-postprocessing-settings .inspector-state", { marginTop: vars.space.x3 });
globalStyle(".clustering-parameters-settings", { marginTop: vars.space.x4, paddingTop: vars.space.x3, borderTop: `1px solid ${vars.color.line}` });
globalStyle(".clustering-parameters-settings .inspector-state", { marginTop: vars.space.x3 });
globalStyle(".inspector-state", { display: "flex", alignItems: "center", justifyContent: "space-between", gap: vars.space.x3, padding: "9px 10px", borderLeft: `3px solid ${vars.color.warning}`, background: vars.color.warningSoft });
globalStyle(".inspector-state.configured", { borderLeftColor: vars.color.success, background: vars.color.successSoft });
globalStyle(".inspector-state span", { color: vars.color.textMuted, fontSize: 12 });
globalStyle(".inspector-delete", { width: "100%", marginTop: vars.space.x5, padding: "8px", border: `1px solid ${vars.color.danger}`, borderRadius: vars.radius.sm, background: "transparent" });
globalStyle(".agent-onboarding", { display: "grid", gridTemplateColumns: "1fr 1fr", alignItems: "start", gap: vars.space.x8, marginTop: vars.space.x5, padding: "28px 0", borderTop: `1px solid ${vars.color.lineStrong}` });
globalStyle(".agent-onboarding > .primary-button", { justifySelf: "start" });
globalStyle(".prerequisite-list", { display: "grid", gap: vars.space.x2, gridRow: "span 2" });
globalStyle(".prerequisite-list button", { display: "flex", alignItems: "center", gap: vars.space.x3, padding: "12px", border: `1px solid ${vars.color.line}`, borderRadius: vars.radius.sm, background: "transparent", textAlign: "left" });
globalStyle(".prerequisite-list strong, .prerequisite-list small", { display: "block" });
globalStyle(".prerequisite-list small", { color: vars.color.textMuted });
globalStyle(".check-mark", { width: 26, height: 26, display: "grid", placeItems: "center", borderRadius: vars.radius.pill, fontWeight: 800 });
globalStyle(".check-mark.ready", { color: vars.color.text, background: vars.color.successSoft });
globalStyle(".check-mark.missing", { color: vars.color.text, background: vars.color.warningSoft });
globalStyle(".agent-table", { overflowX: "auto", borderTop: `1px solid ${vars.color.lineStrong}` });
globalStyle(".agent-row", { width: "100%", minHeight: 68, display: "grid", gridTemplateColumns: "1.5fr .5fr .7fr 1.2fr 28px", alignItems: "center", gap: vars.space.x4, padding: "12px 0", border: 0, borderBottom: `1px solid ${vars.color.line}`, background: "transparent", color: vars.color.text, textAlign: "left" });
globalStyle("button.agent-row:hover", { background: vars.color.hover });
globalStyle(".agent-row strong, .agent-row small", { display: "block" });
globalStyle(".agent-row small", { color: vars.color.textMuted });
globalStyle(".voice-agent-row", { gridTemplateColumns: "1.5fr .5fr .7fr 1.2fr 28px" });

globalStyle(".deployment-stack", { display: "grid", gap: vars.space.x8 });
globalStyle(".workflow-access-content", { display: "grid", gap: vars.space.x8 });
globalStyle(".deployment-card", { borderTop: `1px solid ${vars.color.lineStrong}` });
globalStyle(".deployment-empty", { padding: "24px 0", borderTop: `1px solid ${vars.color.warning}` });
globalStyle(".route-list", { borderBottom: `1px solid ${vars.color.line}` });
globalStyle(".route-row", { display: "flex", alignItems: "center", justifyContent: "space-between", gap: vars.space.x4, padding: "12px 0", borderTop: `1px solid ${vars.color.line}` });
globalStyle(".route-row code, .route-row small", { display: "block" });
globalStyle(".route-row small", { marginTop: 3, color: vars.color.textMuted });
globalStyle(".route-form", { display: "grid", gridTemplateColumns: "1.2fr 1fr auto", alignItems: "start", gap: vars.space.x4, padding: "18px 0" });
globalStyle(".route-form > .primary-button", { marginTop: 22, "@media": { "screen and (max-width: 700px)": { marginTop: 0 } } });
globalStyle(".endpoint-examples", { display: "grid", gridTemplateColumns: "1fr 1fr", gap: vars.space.x4, padding: "14px 0", borderTop: `1px solid ${vars.color.line}` });
globalStyle(".endpoint-examples code", { padding: "8px", background: vars.color.surfaceMuted });
globalStyle(".test-prerequisite", { maxWidth: 720, padding: "28px 0", borderTop: `1px solid ${vars.color.warning}` });
globalStyle(".workflow-test-content", { display: "grid", gap: vars.space.x2 });
globalStyle(".workflow-test-content .test-prerequisite", { width: "100%", margin: 0 });

globalStyle(".wizard-page", { maxWidth: 900 });
globalStyle(".wizard-heading", { display: "grid", gap: vars.space.x4, paddingBottom: vars.space.x5, borderBottom: `1px solid ${vars.color.line}` });
globalStyle("button.back-link", { justifySelf: "start", padding: 0, border: 0, background: "transparent", textDecoration: "underline", textUnderlineOffset: 3 });
globalStyle(".wizard-steps", { display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 0, margin: "24px 0", padding: 0, listStyle: "none" });
globalStyle(".wizard-steps li", { display: "flex", alignItems: "center", gap: vars.space.x2, paddingBottom: vars.space.x3, borderBottom: `2px solid ${vars.color.line}`, color: vars.color.textMuted, fontSize: 12, fontWeight: 700 });
globalStyle(".wizard-steps li.active, .wizard-steps li.done", { borderBottomColor: vars.color.accent, color: vars.color.text });
globalStyle(".wizard-steps li span", { width: 24, height: 24, display: "grid", placeItems: "center", borderRadius: vars.radius.pill, background: vars.color.surfaceMuted });
globalStyle(".wizard-steps li.active span, .wizard-steps li.done span", { color: vars.color.text, background: vars.color.selected });
globalStyle(".wizard-card", { minHeight: 390, borderTop: `1px solid ${vars.color.lineStrong}` });
globalStyle(".wizard-actions", { display: "flex", justifyContent: "space-between", paddingTop: vars.space.x4, borderTop: `1px solid ${vars.color.line}` });
globalStyle(".wizard-detail-content", { display: "flex", flexDirection: "column" });
globalStyle(".wizard-detail-content .wizard-card", { width: "min(900px, 100%)" });
globalStyle(".wizard-detail-content .wizard-actions", { width: "min(900px, 100%)", marginTop: "auto" });
globalStyle(".wizard-sidebar-steps", { display: "grid", gap: 2, margin: 0, padding: "8px", borderBottom: `1px solid ${vars.color.line}`, listStyle: "none" });
globalStyle(".wizard-sidebar-steps button", { width: "100%", minHeight: 38, display: "flex", alignItems: "center", gap: vars.space.x2, padding: "5px 8px", border: 0, borderRadius: vars.radius.sm, background: "transparent", color: vars.color.textMuted, textAlign: "left" });
globalStyle(".wizard-sidebar-steps button:disabled", { cursor: "not-allowed", opacity: .52 });
globalStyle(".wizard-sidebar-steps li.active button", { color: vars.color.text, background: vars.color.selected });
globalStyle(".wizard-sidebar-steps li.done button", { color: vars.color.text });
globalStyle(".wizard-sidebar-steps button span", { width: 22, height: 22, display: "grid", flex: "0 0 auto", placeItems: "center", borderRadius: vars.radius.pill, background: vars.color.surfaceMuted, fontSize: 12, fontWeight: 800 });
globalStyle(".wizard-sidebar-steps li.active button span, .wizard-sidebar-steps li.done button span", { color: vars.color.text, background: vars.color.selected });
globalStyle(".wizard-sidebar-steps button strong", { fontSize: 12 });
globalStyle(".wizard-step-count", { display: "flex", alignItems: "baseline", justifyContent: "space-between", color: vars.color.textMuted });
globalStyle(".wizard-step-count strong", { color: vars.color.text, fontSize: 12 });
globalStyle(".wizard-step-count span", { fontSize: 12 });
globalStyle(".selection-cards", { display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: vars.space.x3, padding: "18px 0" });
globalStyle(".selection-cards button", { display: "flex", alignItems: "center", gap: vars.space.x3, padding: "14px", border: `1px solid ${vars.color.line}`, borderRadius: vars.radius.sm, background: "transparent", textAlign: "left" });
globalStyle(".selection-cards button.selected", { borderColor: vars.color.accent, background: vars.color.accentSoft });
globalStyle(".selection-cards strong, .selection-cards small", { display: "block" });
globalStyle(".selection-cards small", { color: vars.color.textMuted });
globalStyle(".radio-mark", { width: 14, height: 14, border: `1px solid ${vars.color.lineStrong}`, borderRadius: vars.radius.pill });
globalStyle(".selection-cards button.selected .radio-mark", { border: `4px solid ${vars.color.accent}` });
globalStyle(".tag-editor", { display: "grid", gridTemplateColumns: "1fr auto", gap: vars.space.x2 });
globalStyle(".tag-editor > div", { gridColumn: "1 / -1", display: "flex", flexWrap: "wrap", gap: vars.space.x1 });
globalStyle(".tag-editor > div button", { padding: "4px 8px", border: 0, borderRadius: vars.radius.pill, background: vars.color.accentSoft, color: vars.color.accent, fontSize: 12 });
globalStyle(".tag-editor > div button span", { marginLeft: 6 });
globalStyle(".preset-voice-input", { position: "relative" });
globalStyle(".preset-voice-input > input", { width: "100%" });
globalStyle(".preset-voice-input > ul", { position: "absolute", zIndex: 20, top: "calc(100% + 5px)", right: 0, left: 0, maxHeight: 224, margin: 0, padding: 4, overflowY: "auto", listStyle: "none", border: `1px solid ${vars.color.lineStrong}`, borderRadius: vars.radius.md, background: vars.color.surface, boxShadow: vars.shadow.floating });
globalStyle(".preset-voice-input > ul button", { display: "flex", width: "100%", alignItems: "center", justifyContent: "space-between", gap: vars.space.x3, minHeight: 40, padding: "7px 9px", border: 0, borderRadius: vars.radius.sm, background: "transparent", color: vars.color.text, cursor: "pointer", fontFamily: vars.font.mono, fontSize: 12, textAlign: "left" });
globalStyle(".preset-voice-input > ul button:hover", { background: vars.color.surfaceMuted });
globalStyle(".preset-voice-input > ul small", { color: vars.color.textMuted });
globalStyle(".review-grid", { display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: vars.space.x3, padding: "18px 0" });
globalStyle(".review-grid article", { display: "grid", gap: 4, padding: "12px", borderTop: `1px solid ${vars.color.line}` });
globalStyle(".review-grid span, .review-grid small", { color: vars.color.textMuted, fontSize: 12 });
globalStyle(".route-switch", { margin: "8px 0 16px" });
globalStyle(".agent-configure", { borderTop: `1px solid ${vars.color.lineStrong}` });
globalStyle(".voice-agent-create-page", { maxWidth: 900 });
globalStyle(".voice-agent-create-card", { marginTop: vars.space.x6, borderTop: `1px solid ${vars.color.lineStrong}` });
globalStyle(".voice-agent-create-card .panel-actions", { justifyContent: "flex-end" });

globalStyle(".access-overview", { display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: vars.space.x3, marginTop: vars.space.x5 });
globalStyle(".status-card", { padding: "16px", border: `1px solid ${vars.color.line}`, borderRadius: vars.radius.sm });
globalStyle(".status-card > div", { display: "flex", alignItems: "center", gap: vars.space.x2 });
globalStyle(".status-card h2", { margin: "12px 0 2px", fontSize: 20 });
globalStyle(".status-card p", { margin: 0, fontSize: 12 });
globalStyle(".issue-strip", { display: "grid", gap: vars.space.x1, margin: "14px 0 28px", padding: "12px", borderLeft: `2px solid ${vars.color.warning}`, background: vars.color.warningSoft });
globalStyle(".issue-strip div", { display: "flex", gap: vars.space.x3, fontSize: 12 });
globalStyle(".issue-strip strong", { minWidth: 72 });
globalStyle(".access-columns", { display: "grid", gridTemplateColumns: "1fr 1.15fr", gap: vars.space.x8 });
globalStyle(".access-columns > .panel, .route-manager", { borderTop: `1px solid ${vars.color.lineStrong}` });
globalStyle(".inline-setting", { display: "grid", gridTemplateColumns: "1fr auto", alignItems: "end", gap: vars.space.x3, padding: "18px 0" });
globalStyle(".route-manager-form", { display: "grid", gridTemplateColumns: ".8fr 1.2fr .7fr auto", alignItems: "end", gap: vars.space.x3, padding: "18px 0" });
globalStyle(".route-manager", { marginTop: vars.space.x8 });
globalStyle(".route-manager .empty-state", { minHeight: 110 });
globalStyle(".route-table-row", { display: "grid", gridTemplateColumns: ".8fr 1.4fr .5fr auto", alignItems: "center", gap: vars.space.x4, minHeight: 54, borderBottom: `1px solid ${vars.color.line}` });
globalStyle(".runtime-section", { marginTop: 48, paddingTop: 24, borderTop: `1px solid ${vars.color.lineStrong}` });
globalStyle(".section-heading", { display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: vars.space.x4, marginBottom: vars.space.x4 });
globalStyle(".section-heading h2", { margin: 0, fontSize: 22 });
globalStyle(".settings-grid.three-columns", { gridTemplateColumns: "repeat(3, minmax(0, 1fr))" });
globalStyle(".advanced-settings", { marginTop: vars.space.x8, borderTop: `1px solid ${vars.color.lineStrong}` });
globalStyle(".advanced-settings summary", { display: "flex", alignItems: "center", justifyContent: "space-between", padding: "16px 0", cursor: "pointer", listStyle: "none" });
globalStyle(".advanced-settings summary strong, .advanced-settings summary small", { display: "block" });
globalStyle(".advanced-settings summary small", { color: vars.color.textMuted, fontWeight: 400 });

globalStyle(".workspace-page", { "@media": { "screen and (max-width: 800px)": { width: "min(100% - 32px, 1040px)", padding: "28px 0 64px" } } });
globalStyle(".page-heading, .workflow-heading, .engine-toolbar, .sticky-save-bar", { "@media": { "screen and (max-width: 700px)": { flexDirection: "column", gap: vars.space.x3, alignItems: "stretch" } } });
globalStyle(".two-columns, .three-columns, .overview-grid, .settings-columns, .conversation-grid, .latency-grid, .runtime-metrics, .settings-grid, .agent-onboarding, .selection-cards, .review-grid, .access-overview, .access-columns, .route-form, .endpoint-examples, .route-manager-form", { "@media": { "screen and (max-width: 700px)": { gridTemplateColumns: "1fr" } } });
globalStyle(".engine-health-summary", { "@media": { "screen and (max-width: 700px)": { gridTemplateColumns: "repeat(2, minmax(0, 1fr))" } } });
globalStyle(".wizard-steps", { "@media": { "screen and (max-width: 700px)": { gridTemplateColumns: "1fr 1fr" } } });
globalStyle(".audio-builder, .audio-builder.palette-open, .audio-builder.palette-closed, .workflow-detail-layout, .workflow-detail-layout.palette-open, .workflow-detail-layout.palette-closed", { "@media": { "screen and (max-width: 1100px)": { gridTemplateColumns: "52px minmax(0, 1fr)", minHeight: 0 } } });
globalStyle(".palette-open .workbench-sidebar", { "@media": { "screen and (max-width: 1100px)": { position: "absolute", zIndex: 8, top: 0, left: 0, width: 260, boxShadow: vars.shadow.floating } } });
globalStyle(".audio-graph-legend .type-legend", { "@media": { "screen and (max-width: 760px)": { display: "none" } } });
globalStyle(".workflow-sidebar-page", { "@media": { "screen and (max-width: 800px)": { width: "calc(100% - 8px)", padding: "4px 0" } } });
globalStyle(".workflow-detail-content", { "@media": { "screen and (max-width: 700px)": { padding: "20px 14px 36px" } } });
globalStyle(".publish-summary, .publish-stage-row, .publish-confirm-summary", { "@media": { "screen and (max-width: 700px)": { gridTemplateColumns: "1fr" } } });
globalStyle(".publish-stage-row > div:last-child", { "@media": { "screen and (max-width: 700px)": { textAlign: "left" } } });
globalStyle(".workflow-row", { "@media": { "screen and (max-width: 700px)": { gridTemplateColumns: "minmax(160px, 1fr) minmax(120px, .8fr) auto", gap: vars.space.x2 } } });
globalStyle(".workflow-row > span:nth-child(3), .workflow-row > span:nth-child(4), .workflow-row > span:nth-child(5), .workflow-row.table-header > span:nth-child(3), .workflow-row.table-header > span:nth-child(4), .workflow-row.table-header > span:nth-child(5)", { "@media": { "screen and (max-width: 700px)": { display: "none" } } });
globalStyle(".voice-agent-row > span:nth-child(5), .voice-agent-row.table-header > span:nth-child(5)", { "@media": { "screen and (max-width: 700px)": { display: "block" } } });
globalStyle(".engine-card-toggle", { "@media": { "screen and (max-width: 700px)": { gridTemplateColumns: "minmax(0, 1fr) auto 24px", gap: vars.space.x2 } } });
globalStyle(".engine-card-toggle > code", { "@media": { "screen and (max-width: 700px)": { display: "none" } } });
globalStyle(".engine-card-details dl", { "@media": { "screen and (max-width: 700px)": { gridTemplateColumns: "repeat(2, minmax(0, 1fr))" } } });
globalStyle(".nested-row", { "@media": { "screen and (max-width: 700px)": { gridTemplateColumns: "1fr" } } });

// 苍渊·白垣：壳层、连续表面与任务密度。
globalStyle("::selection", { background: vars.color.selected, color: vars.color.text });
globalStyle("button, a, summary, input, select, textarea", { transition: `background ${vars.motion.fast}, color ${vars.motion.fast}, border-color ${vars.motion.fast}` });
globalStyle(".topbar-main", {
  display: "flex", alignItems: "center", gap: vars.space.x8, flexShrink: 0,
  "@media": { "screen and (max-width: 1100px)": { gap: vars.space.x4 } },
});
globalStyle(".brand", { flexShrink: 0 });
globalStyle(".topbar-meta", {
  display: "flex", alignItems: "center", gap: vars.space.x4, paddingLeft: vars.space.x4, marginLeft: "auto", flexShrink: 0,
  "@media": {
    [narrowTopbar]: { gridColumn: 3, gap: vars.space.x2, paddingLeft: 0 },
    "screen and (max-width: 360px)": { gap: vars.space.x1 },
  },
});
globalStyle(".topbar .status-link", {
  display: "inline-flex", alignItems: "center", gap: vars.space.x2, minHeight: 32,
  "@media": { [narrowTopbar]: { minWidth: 32, justifyContent: "center" } },
});
globalStyle(".topbar .status-link > span:last-child", { "@media": { [narrowTopbar]: { display: "none" } } });
globalStyle(".primary-navigation", {
  display: "grid", gridTemplateColumns: "100px 100px 85px 76px 42px", alignItems: "center",
  "@media": { [narrowTopbar]: { display: "none" } },
});
globalStyle(".navigation-group", { position: "relative" });
globalStyle(".navigation-group summary, .navigation-group-link", { display: "flex", alignItems: "center", justifySelf: "start", gap: vars.space.x1, minHeight: 40, padding: "8px 0", border: 0, color: vars.color.text, fontSize: 15, fontWeight: 400, lineHeight: "24px", textDecoration: "none", listStyle: "none", cursor: "pointer", whiteSpace: "nowrap" });
globalStyle(".topbar .navigation-label", { color: "inherit", fontSize: "inherit" });
globalStyle(".navigation-group summary .workflow-ui-icon", { flexShrink: 0, color: "inherit", backgroundColor: "currentColor" });
globalStyle(".navigation-group[open] summary .workflow-ui-icon", { transform: "rotate(180deg)" });
globalStyle(".mobile-current-link", {
  display: "none", justifySelf: "stretch", fontSize: 14, textAlign: "center", textOverflow: "ellipsis", overflow: "hidden", paddingInline: vars.space.x1,
  "@media": { [narrowTopbar]: { display: "block" } },
});
globalStyle(".navigation-group summary::-webkit-details-marker", { display: "none" });
globalStyle(".navigation-group summary:hover, .navigation-group[open] > summary, .navigation-group-link:hover, .navigation-popover a:hover, .mobile-navigation-dialog nav a:hover", { color: vars.color.accent });
globalStyle(".navigation-group.active > summary .navigation-label, .navigation-group-link.active .navigation-label, .mobile-current-link.active, .navigation-popover a.active, .mobile-navigation-dialog nav a.active", {
  fontWeight: 500, textDecoration: "underline", textUnderlineOffset: "6px", textDecorationThickness: "1px",
});
globalStyle(".navigation-popover", {
  position: "absolute", zIndex: 30, top: "calc(100% + 8px)", left: -12, minWidth: 176, display: "grid", padding: vars.space.x2,
});
globalStyle(".navigation-popover, .ec-actions-options", {
  border: `1px solid ${vars.color.lineStrong}`, borderRadius: vars.radius.md,
  background: "var(--app-shell-background)", boxShadow: `0 4px 12px color-mix(in srgb, ${vars.color.text} 10%, transparent)`,
});
globalStyle(".navigation-popover a", { minHeight: 40, padding: "8px 12px", color: vars.color.text, fontSize: 14, fontWeight: 400, textDecoration: "none" });
globalStyle(".mobile-navigation-trigger", {
  display: "none", minHeight: 32, padding: "4px 8px", border: 0,
  background: "transparent", color: vars.color.text, fontSize: 12, whiteSpace: "nowrap",
  "@media": { [narrowTopbar]: { display: "inline-flex", gap: vars.space.x2, alignItems: "center" } },
});
globalStyle(".theme-toggle", { display: "grid", placeItems: "center", width: 50, height: 32, padding: 0, border: 0, borderRadius: vars.radius.sm, background: "transparent" });
globalStyle(".theme-toggle-icon", {
  width: 15, height: 15, background: vars.color.textMuted,
  maskImage: "url('/figma-sync/theme-moon.svg')", maskSize: "contain", maskPosition: "center", maskRepeat: "no-repeat",
});
globalStyle('[data-theme="abyssus"] .theme-toggle-icon', { maskImage: "url('/figma-sync/theme-sun.svg')" });
globalStyle(".theme-toggle:hover", { background: vars.color.hover });
globalStyle(".mobile-navigation-trigger:hover", { color: vars.color.accent });
globalStyle(".mobile-navigation-dialog", { position: "fixed", zIndex: 51, top: 0, right: 0, bottom: 0, width: "min(360px, 100%)", overflowY: "auto", background: vars.color.surface, borderLeft: `1px solid ${vars.color.line}`, padding: vars.space.x6 });
globalStyle(".mobile-navigation-dialog > header, .mobile-navigation-dialog > footer", { display: "flex", alignItems: "center", justifyContent: "space-between", gap: vars.space.x4, paddingBottom: vars.space.x4, borderBottom: `1px solid ${vars.color.line}` });
globalStyle(".mobile-navigation-dialog h2", { fontSize: 18 });
globalStyle(".mobile-navigation-dialog p", { margin: 0, fontSize: 13 });
globalStyle(".mobile-navigation-dialog nav section", { paddingBlock: vars.space.x6, borderBottom: `1px solid ${vars.color.line}` });
globalStyle(".mobile-navigation-dialog nav h2", { fontSize: 12, color: vars.color.textMuted });
globalStyle(".mobile-navigation-dialog nav a", { display: "block", padding: "12px", textDecoration: "none" });
globalStyle(".mobile-navigation-dialog > footer", { paddingTop: vars.space.x6, borderBottom: 0, fontSize: 12 });
globalStyle(".engine-detail-link", { minHeight: 32, alignSelf: "flex-start", textAlign: "left" });
globalStyle(".primary-button:hover:not(:disabled)", { outline: `1px solid ${vars.color.primaryBg}`, outlineOffset: 2 });
globalStyle(".primary-button, .secondary-button, .danger-button", { fontSize: 14, fontWeight: 500 });
globalStyle(".icon-button", { width: 32, height: 32, color: vars.color.text });
globalStyle(".row-actions button", { minHeight: 32, color: vars.color.text });
globalStyle(".page-heading, .workflow-heading", { paddingBottom: vars.space.x6 });
globalStyle(".eyebrow", { fontSize: 12, fontWeight: 500, letterSpacing: ".06em" });
globalStyle(".workflow-table", { minWidth: 0 });
globalStyle(".workflow-row", { minHeight: 72 });
globalStyle(".table-header", { minHeight: 40, fontSize: 12 });
globalStyle(".workflow-detail-layout, .audio-builder", { gap: vars.space.x2 });
globalStyle(".palette-open .workbench-sidebar", { width: 248 });
globalStyle(".workflow-detail-layout.palette-open, .audio-builder.palette-open", { gridTemplateColumns: "248px minmax(0, 1fr)" });
globalStyle(".audio-canvas, .workbench-sidebar, .workflow-detail-content", { borderRadius: vars.radius.sm });
globalStyle(".workbench-sidebar > header", { height: 48, paddingInline: vars.space.x4 });
globalStyle(".workbench-sidebar > header .icon-button", { width: 32, height: 32 });
globalStyle(".builder-detail-navigation a", { minHeight: 32 });
globalStyle(".audio-catalog-content button", { padding: "12px 8px" });
globalStyle(".audio-canvas .react-flow__controls", { border: `1px solid ${vars.color.lineStrong}`, borderRadius: vars.radius.sm, overflow: "hidden", boxShadow: "none" });
globalStyle(".audio-canvas .react-flow__controls-button", { width: 32, height: 32, background: vars.color.surface, color: vars.color.text, fill: "currentColor", borderBottom: `1px solid ${vars.color.line}` });
globalStyle(".audio-canvas .react-flow__controls-button:hover", { background: vars.color.hover });
globalStyle(".audio-canvas .react-flow__controls-button svg", { fill: "currentColor" });
globalStyle(".audio-canvas .react-flow__node:focus-visible", { outline: `2px solid ${vars.color.focus}`, outlineOffset: 4, borderRadius: vars.radius.md });
globalStyle(".audio-canvas .react-flow__attribution", { background: vars.color.surface, color: vars.color.textMuted });
globalStyle(".audio-canvas .port-shape-square, .type-legend .port-shape-square", { borderRadius: 2 });
globalStyle(".audio-canvas .port-shape-diamond, .type-legend .port-shape-diamond", { borderRadius: 2, clipPath: "polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)" });
globalStyle(".vector-layout", { marginTop: vars.space.x6, gridTemplateColumns: "224px minmax(0, 1fr)", gap: vars.space.x6 });
globalStyle(".vector-space-list", { padding: "0 24px 0 0", borderRight: `1px solid ${vars.color.line}` });
globalStyle(".vector-main", { minWidth: 0, padding: 0 });
globalStyle(".vector-form, .vector-audio-input, .vector-audio-source-frame, .vector-vad-settings", { minWidth: 0, gridTemplateColumns: "minmax(0, 1fr)" });
globalStyle(".engine-health-summary button, .engine-health-summary > div", { border: 0, borderBottom: `1px solid ${vars.color.line}`, borderRadius: 0, padding: "12px 8px" });
globalStyle(".engine-health-summary button.active", { borderBottom: `2px solid ${vars.color.accent}`, background: vars.color.selected });
globalStyle(".engine-toolbar .filter-tabs", { "@media": { "screen and (max-width: 700px)": { flexWrap: "wrap" } } });

globalStyle(".workflow-detail-layout.palette-open, .audio-builder.palette-open", { "@media": { "screen and (max-width: 1100px)": { gridTemplateColumns: "52px minmax(0, 1fr)" } } });
globalStyle(".vector-layout", { "@media": { "screen and (max-width: 700px)": { gridTemplateColumns: "1fr", gap: vars.space.x4 } } });
globalStyle(".vector-space-list", { "@media": { "screen and (max-width: 700px)": { padding: 0, borderRight: 0, borderBottom: `1px solid ${vars.color.line}` } } });
globalStyle(".vector-audio-dropzone", { "@media": { "screen and (max-width: 700px)": { flexDirection: "column", alignItems: "stretch" } } });
globalStyle(".vector-enrollment-row", { "@media": { "screen and (max-width: 700px)": { gridTemplateColumns: "minmax(0, 1fr)" } } });
globalStyle(".audio-inspector", { "@media": { "screen and (max-width: 700px)": { top: 8, right: 8, width: "calc(100% - 72px)", maxHeight: "calc(100% - 16px)" } } });
globalStyle(".audio-canvas .react-flow__minimap", { "@media": { "screen and (max-width: 700px)": { display: "none" } } });
globalStyle(".voice-agent-node .audio-node-header small", { whiteSpace: "normal", overflowWrap: "anywhere" });
globalStyle(".audio-graph-legend .role-legend", { flexWrap: "wrap" });
globalStyle("*", { "@media": { "(prefers-reduced-motion: reduce)": { animation: "none !important", transition: "none !important", scrollBehavior: "auto" } } });
globalStyle(".runtime-section", { marginTop: vars.space.x6, paddingTop: 0, scrollMarginTop: 80 });
globalStyle(".runtime-capacity-table", { width: "100%", borderCollapse: "collapse", fontVariantNumeric: "tabular-nums" });
globalStyle(".runtime-capacity-table th, .runtime-capacity-table td", { padding: "16px 8px", borderBottom: `1px solid ${vars.color.line}`, textAlign: "left", fontWeight: 400 });
globalStyle(".runtime-capacity-table thead th", { fontSize: 12, color: vars.color.textMuted });
globalStyle(".runtime-capacity-table tbody th", { fontWeight: 500 });
globalStyle(".feature-metadata", { gridTemplateColumns: "minmax(160px, 240px) minmax(160px, 240px) minmax(160px, 240px) 112px", "@media": { "screen and (max-width: 1100px)": { gridTemplateColumns: "1fr 1fr" }, "screen and (max-width: 700px)": { gridTemplateColumns: "1fr" } } });

// 六个桌面模块的正式稿共用轻量正文和章节层级。
globalStyle(".workspace-page h1", { fontWeight: 500, lineHeight: "1.5", letterSpacing: "normal" });
globalStyle(".workspace-page .panel-heading h2", { fontWeight: 500 });
globalStyle(".workspace-page .page-heading > div > p", { marginBottom: 0 });
globalStyle(".workspace-page .primary-button, .workspace-page .secondary-button", { fontWeight: 400 });
globalStyle(".voice-agent-create-page .voice-agent-create-card", { marginTop: 0 });
globalStyle(".voice-agent-create-page .panel-heading", { borderBottom: 0, paddingTop: 24 });
globalStyle(".voice-agent-create-page .form-grid", { padding: "32px 0" });
globalStyle(".voice-agent-create-page label, .voice-agent-create-page input", { fontWeight: 400 });
globalStyle(".voice-agent-create-page .panel-actions", { borderTop: 0, paddingTop: 0 });
globalStyle(".agent-backend-page .engine-health-summary", { gridTemplateColumns: "repeat(4, minmax(0, 1fr))", marginTop: 48, gap: 0 });
globalStyle(".agent-backend-page .engine-health-summary strong", { fontSize: 18, fontWeight: 500 });
globalStyle(".runtime-page .runtime-section", { borderTop: 0, marginTop: 24 });
globalStyle(".runtime-page .runtime-section .panel-heading", { borderBottom: 0, padding: "0 0 24px" });
globalStyle(".runtime-page .runtime-section + .runtime-section", { paddingTop: 24, borderTop: `1px solid ${vars.color.line}` });
globalStyle(".runtime-page .runtime-capacity-table thead th", { paddingTop: 0 });

globalStyle("input[type=checkbox], input[type=radio]", { accentColor: vars.color.accent });
