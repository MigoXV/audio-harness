import { globalKeyframes, globalStyle } from "@vanilla-extract/css";
import { vars } from "../styles/theme.css";

globalKeyframes("audio-home-flow", {
  "0%, 100%": { transform: "translateY(0) scaleY(1)" },
  "38%": { transform: "translateY(-4px) scaleY(.955)" },
  "72%": { transform: "translateY(3px) scaleY(1.035)" },
});

globalStyle(".app-shell-new:has(.app-content .audio-home)", { vars: { "--app-shell-background": vars.color.canvas } });
globalStyle(".audio-home", {
  display: "grid", gridTemplateRows: "minmax(min-content, 1fr) auto .85fr", placeItems: "center", gap: vars.space.x2,
  minHeight: "calc(100dvh - var(--app-topbar-height))",
  padding: `${vars.space.x6} var(--app-inline-padding)`,
});
globalStyle(".audio-home-title", {
  position: "absolute", width: 1, height: 1, margin: 0, overflow: "hidden", clipPath: "inset(50%)", whiteSpace: "nowrap",
});
globalStyle(".audio-home-art", {
  display: "block", width: "min(1200px, 100%)", height: "auto", color: vars.color.accent, opacity: .72, pointerEvents: "none",
});
globalStyle(".audio-home-caption", {
  justifySelf: "start", margin: `${vars.space.x4} 0 0`, marginInlineStart: "6em",
  color: vars.color.text, fontSize: "clamp(16px, 2vw, 22px)", lineHeight: 1.5,
});
globalStyle(".audio-home-return-color", { color: vars.color.accentMuted });
globalStyle(".audio-home-wave", {
  strokeWidth: 1.2, transformOrigin: "center",
  "@media": { "(prefers-reduced-motion: no-preference)": { animation: "audio-home-flow 24s ease-in-out infinite" } },
});
globalStyle(".audio-home-wave-return", {
  "@media": { "(prefers-reduced-motion: no-preference)": { animationDelay: "-12s" } },
});
