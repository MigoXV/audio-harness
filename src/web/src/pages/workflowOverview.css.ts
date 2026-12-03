import { globalStyle } from "@vanilla-extract/css";
import { vars } from "../styles/theme.css";

const overview = ".workflow-overview-page";

globalStyle(".workflow-overview-body", {
  flex: 1, minHeight: 0, overflowY: "auto", padding: "24px 32px 48px",
  "@media": { "screen and (max-width: 720px)": { paddingInline: 16 } },
});
globalStyle(".workflow-overview-content", { maxWidth: 1120, marginInline: "auto" });
globalStyle(".workflow-overview-facts", {
  display: "grid", gridTemplateColumns: "minmax(0, 2fr) repeat(3, minmax(0, 1fr))", gap: 20, borderBlock: `1px solid ${vars.color.line}`,
  margin: "16px 0 28px", padding: "16px 0",
  "@media": { "screen and (max-width: 650px)": { gridTemplateColumns: "repeat(2, minmax(0, 1fr))" } },
});
globalStyle(".workflow-overview-facts dt", { color: vars.color.textMuted, fontSize: 12, marginBottom: 6 });
globalStyle(".workflow-overview-facts dd", { display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, margin: 0, minHeight: 24 });
globalStyle(".workflow-overview-facts dd code", { minWidth: 0 });
globalStyle(".workflow-overview-facts dd > span[aria-live]", { color: vars.color.textMuted, fontSize: 12 });
globalStyle(".workflow-overview-preview", { display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto", alignItems: "center", gap: "12px 8px" });
globalStyle(".workflow-overview-preview > header", { display: "flex", alignItems: "baseline", flexWrap: "wrap", gap: "3px 12px" });
globalStyle(".workflow-overview-preview > header h2", { margin: 0 });
globalStyle(".workflow-overview-preview > header span", { color: vars.color.textMuted, fontSize: 12 });
globalStyle(".workflow-overview-preview > .alert, .workflow-overview-preview > .empty-state, " + overview + " .workflow-preview-canvas", { gridColumn: "1 / -1" });
globalStyle(overview + " .workflow-preview-canvas", {
  height: "53vh", minHeight: 350, maxHeight: 580, background: vars.color.canvas, border: `1px solid ${vars.color.line}`,
});
globalStyle(".workflow-overview-zoom", { display: "flex", alignItems: "center", gap: 6 });
globalStyle(".workflow-overview-zoom .icon-button", { width: 30, height: 32 });
globalStyle(".workflow-overview-zoom output", { color: vars.color.textMuted, fontSize: 12, minWidth: 34, textAlign: "center" });
globalStyle(".workflow-overview-zoom .text-button", { minHeight: 32, paddingInline: 4, whiteSpace: "nowrap" });
globalStyle(overview + " .alert .text-button", { marginInlineStart: 16 });
