import { globalStyle } from "@vanilla-extract/css";
import { vars } from "../styles/theme.css";

const dialog = ".workflow-create-dialog";

globalStyle(".workflow-list-page a.workflow-row", { textDecoration: "none" });
globalStyle(".workflow-list-page a.workflow-row:hover", { background: vars.color.hover });

globalStyle(dialog, {
  position: "fixed", zIndex: 51, top: "50%", left: "50%", transform: "translate(-50%, -50%)",
  width: "92%", maxWidth: 480, maxHeight: "94dvh", overflowY: "auto",
  padding: "22px 27px 25px", border: `1px solid ${vars.color.line}`, borderRadius: vars.radius.sm,
  background: vars.color.surface, color: vars.color.text,
  "@media": { "screen and (max-width: 420px)": { paddingInline: 16 } },
});
globalStyle(dialog + " h2", { margin: "0 0 8px", fontSize: 22, lineHeight: "30px", fontWeight: 500 });
globalStyle(dialog + " header p", { margin: 0, fontSize: 14, lineHeight: "22px" });
globalStyle(dialog + " form", { display: "grid", gap: 15, marginTop: 20 });
globalStyle(".workflow-create-field", { display: "grid", gap: 4, fontSize: 14, lineHeight: "20px" });
globalStyle(".workflow-create-field > span, .workflow-create-field > label", { fontWeight: 500, marginBottom: 2 });
globalStyle(".workflow-create-field small", { color: vars.color.textMuted, fontSize: 12, lineHeight: "18px", fontWeight: 400 });
globalStyle(".workflow-create-field > label", { display: "flex", alignItems: "center", gap: 14 });
globalStyle(".workflow-create-field input", {
  width: "100%", minWidth: 0, height: 40, padding: "0 16px", border: `1px solid ${vars.color.lineStrong}`,
  borderRadius: vars.radius.sm, background: vars.color.surface,
});
globalStyle(".workflow-create-field input:focus", { borderColor: vars.color.focus, outline: "none" });
globalStyle(dialog + " .alert", { margin: 0, overflowWrap: "anywhere" });
globalStyle(dialog + " footer", { display: "flex", justifyContent: "flex-end", gap: 14, marginTop: 11 });
globalStyle(dialog + " footer .text-button", { minWidth: 60, minHeight: 40, fontWeight: 500 });
globalStyle(dialog + " footer .primary-button", { minWidth: 104, borderRadius: vars.radius.md, fontWeight: 400 });
