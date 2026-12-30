import { useCallback, useEffect, useRef, type RefObject } from "react";

export function isCompactWorkbench(): boolean {
  return typeof window.matchMedia === "function" && window.matchMedia("(max-width: 1100px)").matches;
}

export function useInspectorFocus(selectedId: string | null, offscreenFallback?: RefObject<HTMLElement | null>) {
  const previousSelection = useRef<string | null>(null);
  useEffect(() => {
    const focusOptions = offscreenFallback ? { preventScroll: true } : undefined;
    if (selectedId) {
      previousSelection.current = selectedId;
      document.querySelector<HTMLElement>(".audio-inspector > header button")?.focus(focusOptions);
    } else if (previousSelection.current) {
      const node = Array.from(document.querySelectorAll<HTMLElement>(".react-flow__node"))
        .find((item) => item.dataset.id === previousSelection.current);
      const pane = node?.closest(".react-flow")?.getBoundingClientRect();
      const bounds = node?.getBoundingClientRect();
      const visible = pane && bounds && pane.left < bounds.right && bounds.left < pane.right
        && pane.top < bounds.bottom && bounds.top < pane.bottom;
      const target = offscreenFallback && !visible ? offscreenFallback.current : node;
      target?.focus(focusOptions);
      previousSelection.current = null;
    }
  }, [offscreenFallback, selectedId]);
  return useCallback(() => {
    document.querySelector<HTMLElement>(".workbench-sidebar > header button")?.focus();
    previousSelection.current = null;
  }, []);
}
