import { globalStyle } from "@vanilla-extract/css";
import { vars } from "../styles/theme.css";

const buildPage = ".desktop-build-page";

globalStyle('[data-theme="vallum"] ' + buildPage + ', [data-theme="vallum"] .build-object-header', { background: vars.color.surfaceMuted });
globalStyle(".build-object-header", { flexShrink: 0, minHeight: 68, padding: "4px 32px 0", display: "grid", gridTemplateRows: "28px 32px", rowGap: 4, background: vars.color.canvas });
globalStyle('[data-theme="abyssus"] .build-object-header', { boxShadow: `inset 0 -1px ${vars.color.line}` });
globalStyle(".build-object-header.build-object-header-inline", {
  minHeight: 48, padding: "0 32px", gridTemplateColumns: "minmax(0, 1fr) auto",
  gridTemplateRows: "48px", alignItems: "center", gap: "0 16px", boxShadow: "none",
});
globalStyle(".build-object-identity, .build-object-phases, .build-object-status", { display: "flex", alignItems: "center", minWidth: 0 });
globalStyle(".build-object-identity", { gap: 14 });
globalStyle(".build-object-identity > a", { color: vars.color.textMuted, fontSize: 13, textDecoration: "none", whiteSpace: "nowrap", borderRight: "1px solid " + vars.color.line, paddingRight: 14, lineHeight: 1.1 });
globalStyle(".build-object-identity > a:hover", { textDecoration: "underline" });
globalStyle(".build-object-identity > h1, .build-object-identity > code", { margin: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" });
globalStyle(".build-object-identity > h1", { fontSize: 19, letterSpacing: 0 });
globalStyle(".build-object-identity h1 > a", { display: "block", overflow: "hidden", textOverflow: "ellipsis", textDecoration: "none" });
globalStyle(".build-object-identity h1 > a:hover", { textDecoration: "underline" });
globalStyle(".build-object-identity h1 > a:focus-visible", { outlineOffset: -2 });
globalStyle(".build-object-identity > code, .build-object-status", { color: vars.color.textMuted, fontSize: 12 });
globalStyle(".build-object-phases", { justifyContent: "space-between", gap: 16 });
globalStyle(".build-object-phases .builder-detail-navigation", { display: "flex", alignSelf: "stretch", gap: 44, padding: 0, border: 0 });
globalStyle(".build-object-phases .builder-detail-navigation a", { padding: 0, minHeight: 0, borderRadius: 0, borderBottom: "2px solid transparent", background: "transparent", fontSize: 14, fontWeight: 400, whiteSpace: "nowrap" });
globalStyle(".build-object-phases .builder-detail-navigation a.active", { borderBottomColor: vars.color.focus, background: "transparent", color: vars.color.text, fontWeight: 600 });
globalStyle(".build-object-status", { gap: 12, whiteSpace: "nowrap" });
globalStyle(".build-object-header-inline .build-object-status", { gap: 16, justifyContent: "flex-end" });
globalStyle(".build-object-header-inline .build-object-status > .primary-button", {
  width: 80, minHeight: 32, borderRadius: vars.radius.md, textDecoration: "none",
});
globalStyle(".build-object-header-inline .workflow-save-status:is(.save-idle, .save-saved) i", { display: "none" });
globalStyle(".build-object-header-inline .build-object-notices", { gridColumn: "1 / -1" });
globalStyle(".build-object-notices .builder-sidebar-alert", { margin: "0 0 8px" });

const workflowHeader = ".workflow-section-page > .build-object-header";
const narrowHeader = "screen and (max-width: 720px)";
globalStyle(".workflow-section-page", { background: vars.color.canvas });
globalStyle('[data-theme="vallum"] .workflow-section-page', { background: vars.color.surfaceMuted });
globalStyle(workflowHeader, {
  background: "inherit", boxShadow: "none",
  "@media": { [narrowHeader]: { paddingInline: 16, gridTemplateRows: "28px auto" } },
});
globalStyle(`[data-theme="abyssus"] ${workflowHeader}`, { boxShadow: "none" });
globalStyle(`${workflowHeader} .build-object-identity`, {
  "@media": { [narrowHeader]: { gap: 8 } },
});
globalStyle(`${workflowHeader} .build-object-identity > code`, {
  "@media": { [narrowHeader]: { maxWidth: "30%" } },
});
globalStyle(`${workflowHeader} .build-object-phases`, {
  "@media": { [narrowHeader]: { flexWrap: "wrap", gap: "4px 16px" } },
});
globalStyle(`${workflowHeader} .build-object-phases .builder-detail-navigation`, {
  "@media": { [narrowHeader]: { gap: 16, flexWrap: "wrap" } },
});
globalStyle(`${workflowHeader} .builder-detail-navigation a`, { minHeight: 32 });
globalStyle(`${workflowHeader} .builder-detail-navigation a:hover`, { background: "transparent" });
globalStyle(`${workflowHeader} .build-object-status`, {
  "@media": { [narrowHeader]: { whiteSpace: "normal", flexWrap: "wrap", paddingBlock: 4 } },
});
globalStyle(`${workflowHeader} .build-object-status > .primary-button`, { minHeight: 32, textDecoration: "none", whiteSpace: "nowrap" });
