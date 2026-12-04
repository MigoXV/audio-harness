export function engineDetailHref(engineId: string, tab?: "references") {
  const path = `/engines/${encodeURIComponent(engineId)}`;
  return tab ? `${path}?tab=${tab}` : path;
}
