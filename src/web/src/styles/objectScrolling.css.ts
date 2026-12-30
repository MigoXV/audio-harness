import { globalStyle } from "@vanilla-extract/css";
import { vars } from "./theme.css";

const desktop = "screen and (min-width: 1101px)";

globalStyle(".object-list-page.workspace-page, .voice-agent-create-page.workspace-page", {
  "@media": { [desktop]: { paddingBottom: vars.space.x6 } },
});
globalStyle(".object-operation-message", { flexShrink: 0, marginBottom: vars.space.x2, color: vars.color.text });
const sectionPage = ":is(.workflow-section-page, .agent-section-page)";
globalStyle(`.workspace-page.workflow-detail-page${sectionPage}`, {
  minHeight: "calc(100dvh - var(--app-topbar-height))", display: "flex", flexDirection: "column",
});
globalStyle(`${sectionPage} > .workflow-detail-layout`, { flex: 1, minHeight: 0 });
globalStyle(`${sectionPage} .workflow-detail-layout > .workbench-sidebar`, {
  height: "auto", display: "flex", flexDirection: "column",
});
globalStyle(`${sectionPage} .workbench-sidebar-body`, { flex: 1, height: "auto", overflow: "visible" });

const themedScrollers = ":is(html, .workflow-section-page .object-history-content .object-records)";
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
globalStyle(".audio-builder.agent-workbench .agent-sidebar-content", { "@media": { [desktop]: { display: "flex", flexDirection: "column", overflow: "hidden" } } });
globalStyle(".audio-builder .agent-object-context", { "@media": { [desktop]: { flexShrink: 0, maxHeight: "40dvh", overflowY: "auto", overscrollBehavior: "contain" } } });
globalStyle(".agent-sidebar-content > .agent-node-library", { "@media": { [desktop]: { flex: 1, minHeight: 0, display: "flex", flexDirection: "column" } } });
globalStyle(".agent-node-library > h2, .agent-node-library > p", { "@media": { [desktop]: { flexShrink: 0 } } });
globalStyle(".agent-library-scroll", { "@media": { [desktop]: { flex: 1, minHeight: 0, overflowY: "auto", overscrollBehavior: "contain", scrollbarGutter: "stable" } } });

const shortDesktop = "screen and (min-width: 1101px) and (max-height: 650px)";
globalStyle(".object-list-page.workspace-page, .voice-agent-create-page.workspace-page", { "@media": { [shortDesktop]: { paddingBottom: 16 } } });
globalStyle(".voice-agent-create-page.workspace-page", { "@media": { [shortDesktop]: { paddingTop: 24 } } });
globalStyle(".voice-agent-create-page .voice-agent-create-card > .panel-heading", { "@media": { [shortDesktop]: { paddingTop: 12 } } });
globalStyle(".voice-agent-create-page .voice-agent-create-card > .form-grid", { "@media": { [shortDesktop]: { padding: "16px 0" } } });
globalStyle(".agent-workbench .agent-sidebar-content", { "@media": { [shortDesktop]: { paddingTop: 16, paddingBottom: 12 } } });
globalStyle(".audio-builder .agent-object-context", { "@media": { [shortDesktop]: { maxHeight: "min(40dvh, max(96px, calc(100dvh - 420px)))" } } });
globalStyle(".agent-workbench .builder-back-link", { "@media": { [shortDesktop]: { marginBottom: 16 } } });
globalStyle(".agent-sidebar-content > .agent-node-library", { "@media": { [shortDesktop]: { marginTop: 16 } } });
globalStyle(".object-records .revision-row", {
  "@media": { "screen and (max-width: 700px)": { gridTemplateColumns: "minmax(0, 1fr)", alignItems: "start", justifyItems: "start" } },
});
