import { ContextMenu, Dropdown, IconButton, type MenuAction } from "@eacsu/mina-ui";
import { useRef, useState, type ReactElement, type RefObject } from "react";
import { errorMessage } from "../api/client";

interface Props {
  name: string;
  disabled?: boolean;
  renderContextTrigger?: (dropdown: ReactElement) => ReactElement;
  actions?: MenuAction[];
  listHeading: RefObject<HTMLHeadingElement | null>;
  onDelete: () => Promise<void>;
  onError: (message: string) => void;
}

export function RowDeleteMenu({ name, disabled, renderContextTrigger, actions = [], listHeading, onDelete, onError }: Props) {
  const trigger = useRef<HTMLButtonElement>(null);
  const pending = useRef(false);
  const [deleting, setDeleting] = useState(false);
  const busy = disabled || deleting;

  const remove = async () => {
    if (disabled || pending.current) return;
    const origin = trigger.current;
    pending.current = true;
    setDeleting(true);
    try {
      await onDelete();
      window.requestAnimationFrame(() => {
        if (document.activeElement === document.body || document.activeElement === origin) {
          listHeading.current?.focus({ preventScroll: true });
        }
      });
    } catch (reason) {
      onError(`删除「${name}」失败。${errorMessage(reason, "请稍后重试。")}`);
    } finally {
      pending.current = false;
      setDeleting(false);
    }
  };

  const label = `${name}的操作`;
  const items: MenuAction[] = [
    ...actions.map(action => busy ? { ...action, disabled: true as const } : action),
    { id: "delete", label: "删除", separatorBefore: actions.length > 0, tone: "danger", disabled: busy, onSelect: () => void remove() },
  ];

  const dropdown = (
    <Dropdown
      label={label}
      surface="solid"
      trigger={
        <IconButton
          ref={trigger}
          label={`${name}的更多操作`}
          disabled={busy}
          onKeyDownCapture={(event) => {
            if (busy) event.stopPropagation();
          }}
          aria-disabled={busy || undefined}
          aria-busy={deleting || undefined}
        >
          <span aria-hidden="true">⋯</span>
        </IconButton>
      }
      items={items}
    />
  );
  return renderContextTrigger ? (
    <ContextMenu label={label} surface="solid" trigger={renderContextTrigger(dropdown)} items={items} />
  ) : dropdown;
}
