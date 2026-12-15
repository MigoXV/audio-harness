import { Button, Dialog } from "@eacsu/mina-ui";
import { useCallback, useState } from "react";
import { useBeforeUnload, useBlocker, type Location } from "react-router-dom";

interface Props {
  when: boolean;
  saving: boolean;
  onSave: () => Promise<boolean>;
  onDiscard: () => void;
  allowDestination?: (location: Location) => boolean;
}

export function UnsavedChangesGuard({ when, saving, onSave, onDiscard, allowDestination }: Props) {
  const [saveFailed, setSaveFailed] = useState(false);
  const blocker = useBlocker(({ currentLocation, nextLocation }) =>
    when && !allowDestination?.(nextLocation) && (
      currentLocation.pathname !== nextLocation.pathname
      || currentLocation.search !== nextLocation.search
      || currentLocation.hash !== nextLocation.hash
    ),
  );

  useBeforeUnload(useCallback((event) => {
    if (!when) return;
    event.preventDefault();
    event.returnValue = "";
  }, [when]));

  const stay = () => {
    setSaveFailed(false);
    if (blocker.state === "blocked") blocker.reset();
  };
  const discard = () => {
    setSaveFailed(false);
    onDiscard();
    if (blocker.state === "blocked") blocker.proceed();
  };
  const saveAndLeave = async () => {
    setSaveFailed(false);
    const saved = await onSave();
    if (saved && blocker.state === "blocked") blocker.proceed();
    else if (!saved) setSaveFailed(true);
  };

  return (
    <Dialog
      open={blocker.state === "blocked"}
      onOpenChange={(open) => {
        if (!open) stay();
      }}
      busy={saving}
      title="还有未保存的修改"
      description="保存草稿后离开，或者明确放弃本次修改。"
    >
      {saveFailed && <div className="alert alert-error">保存失败，已留在当前页面，请处理错误后重试。</div>}
      <div className="panel-actions">
        <Button disabled={saving} onClick={stay}>
          继续编辑
        </Button>
        <Button variant="ghost" data-tone="danger" disabled={saving} onClick={discard}>
          放弃并离开
        </Button>
        <Button variant="primary" disabled={saving} onClick={() => void saveAndLeave()}>
          {saving ? "正在保存…" : "保存并离开"}
        </Button>
      </div>
    </Dialog>
  );
}
