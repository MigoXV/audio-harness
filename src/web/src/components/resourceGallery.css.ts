import { globalStyle } from "@vanilla-extract/css";
import { vars } from "../styles/theme.css";

const gallery = ".resource-gallery";
globalStyle(".resource-filters", {
  display: "grid", gridTemplateColumns: "minmax(0, 400px) 144px", justifyContent: "space-between",
  gap: vars.space.x3, marginBottom: vars.space.x6,
  "@media": {
    "screen and (max-width: 600px)": {
      gridTemplateColumns: "minmax(0, 1fr) 116px", gap: vars.space.x2, marginBottom: vars.space.x4,
    },
    "screen and (max-width: 380px)": { gridTemplateColumns: "minmax(0, 1fr)" },
  },
});
globalStyle(".resource-filters .mi-search, .resource-filters input", { minWidth: 0, width: "100%" });
globalStyle(`${gallery} .mi-resource-card`, {
  padding: vars.space.x4, borderRadius: vars.radius.md, background: vars.color.canvas,
  transition: `border-color ${vars.motion.fast}`,
});
globalStyle(`${gallery} .mi-card-title`, {
  flex: 1, minBlockSize: "0 !important", WebkitLineClamp: "1 !important",
});
globalStyle(`${gallery} .mi-card-action`, { alignItems: "flex-start" });
globalStyle(".resource-status", {
  display: "inline-flex", alignItems: "center", gap: 6, whiteSpace: "nowrap",
  color: vars.color.textMuted, fontSize: 12, lineHeight: "24px", fontWeight: 400,
});
globalStyle(".resource-status::before", {
  content: "''", width: 6, height: 6, borderRadius: "50%", background: vars.color.textTertiary,
});
globalStyle('.resource-status[data-published="true"]::before', { background: vars.color.success });
globalStyle(`${gallery} .mi-card-description`, { fontSize: 12, color: vars.color.textMuted });
globalStyle(`${gallery} .mi-card-footer`, {
  flexDirection: "column", alignItems: "stretch", gap: vars.space.x3, paddingTop: vars.space.x2,
});
globalStyle(".resource-details", {
  display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap",
  columnGap: vars.space.x2, color: vars.color.textMuted, fontSize: 12,
});
globalStyle(".workflow-thumbnail", {
  display: "grid", placeItems: "center", height: 112, padding: "6px 12px",
  background: vars.color.surfaceMuted, borderRadius: vars.radius.sm, color: vars.color.textMuted,
});
globalStyle(".workflow-thumbnail svg", { width: "100%", height: 100, color: vars.color.roleProcessor });
globalStyle(".workflow-thumbnail rect", { fill: vars.color.canvas, stroke: "currentColor" });
globalStyle(".workflow-thumbnail [data-kind=input]", { color: vars.color.roleInput });
globalStyle(".workflow-thumbnail [data-kind=output]", { color: vars.color.roleOutput });
globalStyle(".workflow-thumbnail text", { fill: vars.color.text, fontFamily: vars.font.mono, fontSize: 12, fontWeight: 500 });

globalStyle(".agent-bindings", {
  display: "grid", gridTemplateColumns: "auto minmax(0, 1fr)", alignContent: "center",
  gap: "10px 16px", margin: 0, padding: vars.space.x4, minHeight: 112,
  background: vars.color.surfaceMuted, borderRadius: vars.radius.sm, color: vars.color.textMuted,
});
globalStyle(".agent-bindings dd", {
  margin: 0, textAlign: "end", overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis",
  color: vars.color.text,
});
