export type Theme = "vallum" | "abyssus";

export const THEME_STORAGE_KEY = "audio-harness.theme";

export function applyTheme(theme: Theme): void {
  const dark = theme === "abyssus";
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = dark ? "dark" : "light";

  const favicon = document.head.querySelector<HTMLLinkElement>("link#app-favicon");
  const href = dark ? "/audio-harness-leap-light.svg" : "/audio-harness-leap.svg";
  if (favicon && favicon.getAttribute("href") !== href) favicon.setAttribute("href", href);
}
