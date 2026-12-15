import { IconButton, Inspector } from "@eacsu/mina-ui";
import type { ReactNode } from "react";

import { isCompactWorkbench } from "./useInspectorFocus";
import { WorkflowUiIcon } from "./WorkflowUiIcon";

interface Props {
  label: string;
  title: string;
  icon: ReactNode;
  identifier?: string;
  className?: string;
  onClose: () => void;
  children: ReactNode;
}

export function NodeInspector({ label, title, icon, identifier, className = "", onClose, children }: Props) {
  const meta = identifier && <code title={identifier}>{identifier}</code>;
  // 桌面保持可同时操作画布的停靠面板。窄屏使用模态检查器。
  if (isCompactWorkbench())
    return (
      <Inspector
        open
        title={title}
        description={meta}
        surface="solid"
        closeLabel="关闭节点配置"
        onOpenChange={(open) => {
          if (!open) onClose();
        }}
      >
        <div aria-label={label} role="region">
          {children}
        </div>
      </Inspector>
    );

  return (
    <aside
      className={`audio-inspector panel ${className}`}
      aria-label={label}
      onKeyDown={(event) => {
        if (event.key === "Escape" && !event.defaultPrevented && event.currentTarget.contains(event.target as Node)) {
          event.stopPropagation();
          onClose();
        }
      }}
    >
      <header>
        {icon}
        <h2>{title}</h2>
        {meta}
        <IconButton label="关闭节点配置" onClick={onClose}>
          <WorkflowUiIcon name="close" />
        </IconButton>
      </header>
      {children}
    </aside>
  );
}
