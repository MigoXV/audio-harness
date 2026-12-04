import { useState, type RefObject } from "react";
import * as AlertDialog from "@radix-ui/react-alert-dialog";

import { errorMessage } from "../api/client";
import "./buildDiscardDialog.css";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  reloadLatest: boolean;
  onConfirm: () => Promise<void>;
  trigger: RefObject<HTMLButtonElement | null>;
  status: RefObject<HTMLSpanElement | null>;
}

export function BuildDiscardDialog({ open, onOpenChange, reloadLatest, onConfirm, trigger, status }: Props) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const close = () => {
    setError(null);
    onOpenChange(false);
  };

  const confirm = async () => {
    if (pending) return;
    setPending(true);
    setError(null);
    try {
      await onConfirm();
      close();
    } catch (reason) {
      setError(errorMessage(reason, "读取已保存的草稿失败，请重试。"));
    } finally {
      setPending(false);
    }
  };

  return <AlertDialog.Root open={open} onOpenChange={value => { if (!value && !pending) close(); }}>
    <AlertDialog.Portal>
      <AlertDialog.Overlay className="drawer-backdrop" />
      <AlertDialog.Content className="confirm-dialog build-discard-dialog" onCloseAutoFocus={event => {
        event.preventDefault();
        (trigger.current ?? status.current)?.focus({ preventScroll: true });
      }}>
        <AlertDialog.Title>放弃未保存的更改？</AlertDialog.Title>
        <AlertDialog.Description>{reloadLatest ? "服务器上的草稿已有更新。确认后将放弃本次编辑，并载入服务器上的最新草稿。" : "确认后将恢复最近一次保存的草稿，并留在当前构建页。"}</AlertDialog.Description>
        {error && <p className="alert alert-error" role="alert">{error}</p>}
        <div className="panel-actions">
          <AlertDialog.Cancel className="secondary-button" disabled={pending}>继续编辑</AlertDialog.Cancel>
          <button type="button" className="danger-button" disabled={pending} onClick={() => void confirm()}>{pending ? "正在恢复…" : "确认放弃"}</button>
        </div>
      </AlertDialog.Content>
    </AlertDialog.Portal>
  </AlertDialog.Root>;
}
