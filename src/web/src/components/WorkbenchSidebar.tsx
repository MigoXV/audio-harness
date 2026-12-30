import { Drawer, IconButton } from "@eacsu/mina-ui";
import type { ReactNode } from "react";
import { isCompactWorkbench } from "./useInspectorFocus";

interface Props {
  open: boolean;
  expandedTitle: string;
  collapsedTitle: string;
  ariaLabel: string;
  content: ReactNode;
  footer?: ReactNode;
  children?: ReactNode;
  layout?: "stacked" | "library";
  onOpenChange: (open: boolean) => void;
}

export function WorkbenchSidebar({
  open,
  expandedTitle,
  collapsedTitle,
  ariaLabel,
  content,
  footer,
  children,
  layout = "stacked",
  onOpenChange,
}: Props) {
  if (isCompactWorkbench()) return (
    <>
      <aside className="workbench-sidebar panel" aria-label={ariaLabel}>
        <header>
          <h2>{collapsedTitle}</h2>
          <IconButton label={"展开" + ariaLabel} onClick={() => onOpenChange(true)}>
            ›
          </IconButton>
        </header>
      </aside>
      <Drawer open={open} onOpenChange={onOpenChange} title={expandedTitle} closeLabel={"收起" + ariaLabel} side="left" footer={footer}>
        <div className="workbench-drawer-content">
          {content}
          {children}
        </div>
      </Drawer>
    </>
  );
  return (
    <aside className="workbench-sidebar panel" aria-label={ariaLabel}>
      <header>
        <h2>{open ? expandedTitle : collapsedTitle}</h2>
        <IconButton label={open ? `收起${ariaLabel}` : `展开${ariaLabel}`} onClick={() => onOpenChange(!open)}>
          {open ? "‹" : "›"}
        </IconButton>
      </header>
      {open && (
        <div className={`workbench-sidebar-body${layout === "library" ? " workbench-library-body" : ""}`}>
          {layout === "library" ? (
            <>
              <div className="workbench-library-context">{content}</div>
              <div className="workbench-library-content">{children}</div>
            </>
          ) : (
            <>
              {content}
              {children}
            </>
          )}
          {footer && <footer className="workbench-sidebar-footer">{footer}</footer>}
        </div>
      )}
    </aside>
  );
}
