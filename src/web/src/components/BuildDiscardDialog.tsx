import { ConfirmDialog } from "@eacsu/mina-ui";
import type { RefObject } from "react";
import { errorMessage } from "../api/client";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  reloadLatest: boolean;
  onConfirm: () => Promise<void>;
  trigger: RefObject<HTMLButtonElement | null>;
  status: RefObject<HTMLSpanElement | null>;
}

export function BuildDiscardDialog({ open, onOpenChange, reloadLatest, onConfirm, trigger, status }: Props) {
  return (
    <ConfirmDialog
      open={open}
      title="放弃未保存的更改？"
      tone="danger"
      description={
        reloadLatest
          ? "服务器上的草稿已有更新。确认后将放弃本次编辑，并载入服务器上的最新草稿。"
          : "确认后将恢复最近一次保存的草稿，并留在当前构建页。"
      }
      cancelLabel="继续编辑"
      confirmLabel="确认放弃"
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) requestAnimationFrame(() => (trigger.current ?? status.current)?.focus({ preventScroll: true }));
      }}
      onConfirm={async () => {
        try {
          await onConfirm();
        } catch (reason) {
          throw new Error(errorMessage(reason, "读取已保存的草稿失败，请重试。"), { cause: reason });
        }
      }}
    />
  );
}
