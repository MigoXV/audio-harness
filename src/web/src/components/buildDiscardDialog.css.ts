import { globalStyle } from "@vanilla-extract/css";
import { vars } from "../styles/theme.css";

globalStyle(".build-discard-dialog .panel-actions", { justifyContent: "flex-end", flexWrap: "wrap" });
globalStyle(".build-draft-actions", { display: "flex", flexShrink: 0, gap: vars.space.x2, alignItems: "center", whiteSpace: "nowrap" });
globalStyle(".build-draft-toolbar-status", { display: "flex", justifyContent: "flex-end", flexShrink: 0, minWidth: 0, paddingInline: vars.space.x2 });
globalStyle(".workbench-sidebar-footer :is(.workflow-save-bar, .agent-save-bar)", { flexWrap: "wrap" });
