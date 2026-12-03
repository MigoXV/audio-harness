import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { useRef, useState, type RefObject } from "react";
import { errorMessage } from "../api/client";
import "./rowDeleteMenu.css";

interface Props {
  name: string;
  disabled?: boolean;
  listHeading: RefObject<HTMLHeadingElement | null>;
  onDelete: () => Promise<void>;
  onError: (message: string) => void;
}

export function RowDeleteMenu({ name, disabled, listHeading, onDelete, onError }: Props) {
  const trigger = useRef<HTMLButtonElement>(null);
  const pending = useRef(false);
  const [deleting, setDeleting] = useState(false);
  const [open, setOpen] = useState(false);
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

  return <DropdownMenu.Root modal={false} open={open} onOpenChange={next => setOpen(next && !busy)}>
    <DropdownMenu.Trigger ref={trigger} className="row-delete-menu-trigger" aria-label={`${name}的更多操作`}
      aria-disabled={busy || undefined} aria-busy={deleting || undefined}>
      <span aria-hidden="true">⋯</span>
    </DropdownMenu.Trigger>
    <DropdownMenu.Portal>
      <DropdownMenu.Content className="row-delete-menu" align="end" sideOffset={4} collisionPadding={8} hideWhenDetached>
        <DropdownMenu.Item className="row-delete-menu-item" disabled={busy} onSelect={() => void remove()}>删除</DropdownMenu.Item>
      </DropdownMenu.Content>
    </DropdownMenu.Portal>
  </DropdownMenu.Root>;
}
