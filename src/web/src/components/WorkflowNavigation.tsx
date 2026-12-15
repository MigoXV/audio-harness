import { TabNav } from "@eacsu/mina-ui";
import { Link } from "react-router-dom";
import { workflowHref, workflowTabs, type WorkflowTab } from "../features/workflows/workflowLocation";

export function WorkflowNavigation({ workflowId, activeTab }: { workflowId: string; activeTab: WorkflowTab }) {
  return (
    <TabNav
      label="工作流页面"
      value={activeTab}
      items={workflowTabs.map(([value, label]) => ({
        value,
        label,
        asChild: true,
        children: <Link to={workflowHref(workflowId, value)} preventScrollReset />,
      }))}
    />
  );
}
