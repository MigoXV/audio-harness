import { Link } from "react-router-dom";
import { workflowHref, workflowTabs, type WorkflowTab } from "../features/workflows/workflowLocation";

export function WorkflowNavigation({ workflowId, activeTab }: { workflowId: string; activeTab: WorkflowTab }) {
  return <nav className="builder-detail-navigation" aria-label="工作流页面">
    {workflowTabs.map(([tab, label]) => <Link key={tab} to={workflowHref(workflowId, tab)}
      className={tab === activeTab ? "active" : undefined} aria-current={tab === activeTab ? "page" : undefined}
      preventScrollReset>{label}</Link>)}
  </nav>;
}
