export const workflowTabs = [["overview", "概览"], ["build", "构建"], ["access", "接入"], ["test", "测试"], ["history", "历史"]] as const;

export type WorkflowTab = typeof workflowTabs[number][0];

export function readWorkflowTab(value: string | null): WorkflowTab {
  if (value === "publish") return "access";
  return workflowTabs.find(([tab]) => tab === value)?.[0] ?? "overview";
}

export function workflowHref(workflowId: string, tab: WorkflowTab = "overview") {
  const pathname = `/audio-workflows/${encodeURIComponent(workflowId)}`;
  return tab === "overview" ? pathname : `${pathname}?tab=${tab}`;
}
