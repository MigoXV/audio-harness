import { useSyncExternalStore } from "react";

const desktopQuery = "(min-width: 1101px)";

function subscribeToDesktop(onChange: () => void) {
  const query = window.matchMedia?.(desktopQuery);
  query?.addEventListener?.("change", onChange);
  return () => query?.removeEventListener?.("change", onChange);
}

function isDesktop() {
  return window.matchMedia?.(desktopQuery).matches ?? false;
}

function subscribeToTheme(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

function isVallum() {
  return document.documentElement.dataset.theme !== "abyssus";
}

export function useDesktopWorkbench() {
  return useSyncExternalStore(subscribeToDesktop, isDesktop);
}

export function useVallumDesktopWorkbench() {
  const desktop = useDesktopWorkbench();
  const vallum = useSyncExternalStore(subscribeToTheme, isVallum);
  return desktop && vallum;
}
