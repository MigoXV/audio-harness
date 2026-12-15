import { useState, useSyncExternalStore } from "react";
import { isCompactWorkbench } from "./useInspectorFocus";

const desktopQuery = "(min-width: 1101px)";

function subscribeToDesktop(onChange: () => void) {
  const query = window.matchMedia?.(desktopQuery);
  query?.addEventListener?.("change", onChange);
  return () => query?.removeEventListener?.("change", onChange);
}

function isDesktop() {
  return window.matchMedia?.(desktopQuery).matches ?? false;
}

export function useWorkbenchLayout() {
  const desktop = useSyncExternalStore(subscribeToDesktop, isDesktop);
  const compact = isCompactWorkbench();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  return {
    desktop, compact,
    sidebarOpen: compact ? drawerOpen : sidebarOpen,
    setSidebarOpen: compact ? setDrawerOpen : setSidebarOpen,
  };
}
