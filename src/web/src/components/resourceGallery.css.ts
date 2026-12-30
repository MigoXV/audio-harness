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
  // 与 Mina 组件库中 ResourceCard 的设计尺寸同一比例。
  width: "100%", aspectRatio: "332 / 196",
});
globalStyle(".resource-status", {
  display: "inline-flex", alignItems: "center", gap: 6, whiteSpace: "nowrap",
  marginInlineEnd: "auto",
});
globalStyle(".resource-status::before", {
  content: "''", width: 6, height: 6, borderRadius: "50%", background: vars.color.textTertiary,
});
globalStyle('.resource-status[data-published="true"]::before', { background: vars.color.success });
