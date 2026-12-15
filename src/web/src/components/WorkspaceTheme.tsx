import { ThemeProvider, ToastProvider, useMinaTheme } from "@eacsu/mina-ui";
import { useLayoutEffect, type ReactNode } from "react";

import { applyTheme, THEME_STORAGE_KEY } from "../styles/themePreference";

function DocumentTheme() {
  const { theme } = useMinaTheme();
  useLayoutEffect(() => applyTheme(theme), [theme]);
  return null;
}

export function WorkspaceTheme({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider defaultPreference="vallum" storageKey={THEME_STORAGE_KEY}>
      <DocumentTheme />
      <ToastProvider>{children}</ToastProvider>
    </ThemeProvider>
  );
}
