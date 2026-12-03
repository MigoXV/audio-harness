import { globalStyle } from "@vanilla-extract/css";
import { vars } from "../styles/theme.css";

globalStyle(".row-delete-menu-trigger", {
  display: "inline-grid", placeItems: "center", justifySelf: "end", flexShrink: 0,
  width: 32, height: 32, padding: 0, border: 0, borderRadius: vars.radius.sm,
  background: "transparent", color: vars.color.textMuted, fontSize: 22, lineHeight: 1,
});
globalStyle(".row-delete-menu-trigger:hover:not([aria-disabled]), .row-delete-menu-trigger[data-state=open]", { background: vars.color.hover, color: vars.color.text });
globalStyle(".row-delete-menu-trigger[aria-disabled=true]", { cursor: "default", opacity: .55 });
globalStyle(".row-delete-menu", {
  zIndex: 30, minWidth: 112, padding: 4, border: `1px solid ${vars.color.lineStrong}`,
  borderRadius: vars.radius.md, background: vars.color.surface,
});
globalStyle(".row-delete-menu-item", {
  display: "flex", alignItems: "center", minHeight: 36, paddingInline: 12, borderRadius: vars.radius.sm,
  color: vars.color.danger, cursor: "pointer", userSelect: "none",
});
globalStyle(".row-delete-menu-item[data-highlighted]", { background: vars.color.hover, outline: "none" });
globalStyle(".row-delete-menu-item[data-disabled]", { opacity: .55, cursor: "default" });
