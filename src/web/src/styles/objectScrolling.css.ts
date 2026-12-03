import { globalStyle } from "@vanilla-extract/css";
import { vars } from "./theme.css";

const desktop = "screen and (min-width: 1101px)";

// 与推理引擎一致：视口固定，滚动只属于列表记录、对象内容或节点目录。
globalStyle(".object-list-page.workspace-page, .voice-agent-create-page.workspace-page", { "@media": { [desktop]: { height: "calc(100dvh - 64px)", minHeight: 0, display: "flex", flexDirection: "column", paddingBottom: 24, overflow: "hidden" } } });
globalStyle(".object-list-page > .page-heading, .object-list-page > .alert, .object-list-panel > .panel-heading, .object-list-panel .table-header, .voice-agent-create-page > .page-heading, .voice-agent-create-page > .alert, .voice-agent-create-card > .panel-heading, .voice-agent-create-card > .panel-actions", { flexShrink: 0 });
globalStyle(".object-list-page > .object-list-panel, .voice-agent-create-page > .voice-agent-create-card", { "@media": { [desktop]: { flex: 1, minHeight: 0, display: "flex", flexDirection: "column", overflow: "hidden" } } });
globalStyle(".object-list-page > .agent-onboarding", { "@media": { [desktop]: { minHeight: 0, overflowY: "auto", overscrollBehavior: "contain" } } });
globalStyle(".object-list-panel > .workflow-table", { "@media": { [desktop]: { flex: 1, minHeight: 0, display: "flex", flexDirection: "column", overflow: "hidden" } } });
globalStyle(".object-records", { "@media": { [desktop]: { flex: 1, minHeight: 0, overflowY: "auto", overscrollBehavior: "contain", scrollbarGutter: "stable" } } });
globalStyle(".object-list-panel .table-header", { "@media": { [desktop]: { overflowY: "hidden", scrollbarGutter: "stable" } } });
globalStyle(".object-list-page .object-list-panel .workflow-row", {
  paddingInline: vars.space.x3,
  "@media": { "screen and (max-width: 700px)": { gridTemplateColumns: "minmax(0, 1.35fr) minmax(0, 1fr) 32px" } },
});
globalStyle(".object-record-link", {
  gridColumn: "1 / -2", display: "grid", gridTemplateColumns: "subgrid", alignItems: "center", alignSelf: "stretch", textDecoration: "none",
});
globalStyle(".object-list-panel .workflow-row > span, .object-record-link > span", { minWidth: 0, overflowWrap: "anywhere" });
globalStyle(".object-record-link > span:nth-child(n+3)", { "@media": { "screen and (max-width: 700px)": { display: "none" } } });
globalStyle(".object-records > .workflow-row", { position: "relative" });
globalStyle(".object-record-link::after", { content: "''", position: "absolute", inset: 0 });
globalStyle(".object-records .row-delete-menu-trigger", { position: "relative" });
globalStyle(".object-records > .workflow-row:hover", { background: vars.color.hover });
globalStyle(".object-list-panel .object-records:focus-visible, .object-record-link:focus-visible", {
  outline: `2px solid ${vars.color.focus}`, outlineOffset: -2,
});
globalStyle(".object-operation-message", { flexShrink: 0, marginBottom: vars.space.x2, color: vars.color.text });
globalStyle(".voice-agent-create-card > .form-grid", { "@media": { [desktop]: { flex: 1, minHeight: 0, alignContent: "start", overflowY: "auto", overscrollBehavior: "contain" } } });

// 工作流非构建阶段也必须允许网格和内容主体缩小到视口内。
globalStyle(".workflow-sidebar-page:not(.workflow-building):not(.agent-workspace)", { "@media": { [desktop]: { height: "calc(100dvh - 64px)", minHeight: 0, overflow: "hidden" } } });
globalStyle(".workflow-sidebar-page:not(.workflow-building):not(.agent-workspace) > .workflow-detail-layout", { "@media": { [desktop]: { height: "100%", minHeight: 0 } } });
globalStyle(".workflow-sidebar-page:not(.workflow-building):not(.agent-workspace) .workbench-sidebar", { "@media": { [desktop]: { height: "100%", minHeight: 0 } } });
globalStyle(".workflow-sidebar-page:not(.workflow-building):not(.agent-workspace) .workbench-sidebar-body", { "@media": { [desktop]: { minHeight: 0, overscrollBehavior: "contain" } } });
globalStyle(".workflow-sidebar-page:not(.workflow-building):not(.agent-workspace) .workbench-sidebar-body > *", { "@media": { [desktop]: { flexShrink: 0 } } });
globalStyle(".workflow-sidebar-page:not(.workflow-building):not(.agent-workspace) .workflow-detail-content", { "@media": { [desktop]: { height: "100%", minHeight: 0, overflowY: "auto", overscrollBehavior: "contain" } } });
globalStyle(".workflow-detail-content.object-history-content", { "@media": { [desktop]: { display: "flex", flexDirection: "column", overflow: "hidden" } } });
globalStyle(".object-history-content > .object-history-panel", { "@media": { [desktop]: { flex: 1, minHeight: 0, display: "flex", flexDirection: "column" } } });
globalStyle(".object-history-panel > .panel-heading", { flexShrink: 0 });

const themedScrollers = ":is(html, .ec-table-scroll, .ec-console.ec-detail, .ec-service-scroll, .ec-drawer-body, .ec-confirm, .object-list-panel :is(.object-records, .table-header), .workflow-section-page :is(.workflow-overview-body, .workflow-access-flat, .workflow-detail-content, .workbench-sidebar-body, .object-records))";
const themedScrollbars = "screen and (forced-colors: none)";

// 支持滚动条伪元素时用它控制尺寸和箭头，其余浏览器用标准属性。
globalStyle(themedScrollers, {
  "@media": { [themedScrollbars]: {
    "@supports": { "not selector(::-webkit-scrollbar)": {
      scrollbarWidth: "thin",
      scrollbarColor: `${vars.color.textTertiary} transparent`,
    } },
  } },
});
globalStyle(`${themedScrollers}::-webkit-scrollbar`, {
  "@media": { [themedScrollbars]: { width: 8, height: 8 } },
});
globalStyle(`${themedScrollers}::-webkit-scrollbar-track, ${themedScrollers}::-webkit-scrollbar-corner`, {
  "@media": { [themedScrollbars]: { backgroundColor: "transparent" } },
});
globalStyle(`${themedScrollers}::-webkit-scrollbar-thumb`, {
  "@media": { [themedScrollbars]: {
    backgroundColor: vars.color.textTertiary, border: "1px solid transparent", backgroundClip: "padding-box", borderRadius: vars.radius.pill,
  } },
});
globalStyle(`${themedScrollers}::-webkit-scrollbar-thumb:hover, ${themedScrollers}::-webkit-scrollbar-thumb:active`, {
  "@media": { [themedScrollbars]: { backgroundColor: vars.color.textMuted } },
});
globalStyle(`${themedScrollers}::-webkit-scrollbar-button`, {
  "@media": { [themedScrollbars]: { display: "none" } },
});

globalStyle(".workflow-building .workflow-stage .workflow-canvas", { "@media": { [desktop]: { minHeight: 0 } } });
globalStyle(".workflow-toolbar, .workflow-stage > .workflow-canvas-summary, .workflow-stage > .workflow-type-legend", { flexShrink: 0 });

// 智能体对象信息与保存动作固定，目录单独承接滚动。
globalStyle(".agent-workbench .agent-sidebar-content", { "@media": { [desktop]: { display: "flex", flexDirection: "column", overflow: "hidden" } } });
globalStyle(".agent-object-context", { "@media": { [desktop]: { flexShrink: 0, maxHeight: "40dvh", overflowY: "auto", overscrollBehavior: "contain" } } });
globalStyle(".agent-sidebar-content > .agent-node-library", { "@media": { [desktop]: { flex: 1, minHeight: 0, display: "flex", flexDirection: "column" } } });
globalStyle(".agent-node-library > h2, .agent-node-library > p", { "@media": { [desktop]: { flexShrink: 0 } } });
globalStyle(".agent-library-scroll", { "@media": { [desktop]: { flex: 1, minHeight: 0, overflowY: "auto", overscrollBehavior: "contain", scrollbarGutter: "stable" } } });
globalStyle(".agent-stage > .workflow-detail-content", { "@media": { [desktop]: { overscrollBehavior: "contain" } } });

const shortDesktop = "screen and (min-width: 1101px) and (max-height: 650px)";
globalStyle(".object-list-page.workspace-page, .voice-agent-create-page.workspace-page", { "@media": { [shortDesktop]: { paddingTop: 24, paddingBottom: 16 } } });
globalStyle(".voice-agent-create-page .voice-agent-create-card > .panel-heading", { "@media": { [shortDesktop]: { paddingTop: 12 } } });
globalStyle(".voice-agent-create-page .voice-agent-create-card > .form-grid", { "@media": { [shortDesktop]: { padding: "16px 0" } } });
globalStyle(".agent-workbench .agent-sidebar-content", { "@media": { [shortDesktop]: { paddingTop: 16, paddingBottom: 12 } } });
globalStyle(".agent-workbench .agent-object-context", { "@media": { [shortDesktop]: { maxHeight: "min(40dvh, max(96px, calc(100dvh - 420px)))" } } });
globalStyle(".agent-workbench .builder-back-link", { "@media": { [shortDesktop]: { marginBottom: 16 } } });
globalStyle(".agent-sidebar-content > .agent-node-library", { "@media": { [shortDesktop]: { marginTop: 16 } } });
