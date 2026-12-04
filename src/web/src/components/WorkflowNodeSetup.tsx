import { useRef, useState, type FormEvent } from "react";
import * as Dialog from "@radix-ui/react-dialog";

import type { AudioNode, AudioNodeType, EngineAsset, VectorSpace } from "../api/types";
import { validateWorkflowNodeDraft, WorkflowNodeEngine, WorkflowNodeParameters } from "./WorkflowNodeConfiguration";
import { WorkflowNodeIcon } from "./WorkflowNodeIcon";
import { WorkflowUiIcon } from "./WorkflowUiIcon";
import { workflowNodePresentation } from "./workflowNodePresentation";

interface Props {
  draft: AudioNode;
  spec: AudioNodeType;
  engines: readonly EngineAsset[];
  vectorSpaces: readonly VectorSpace[];
  desktop: boolean;
  onBack: () => void;
  onClose: () => void;
  onAdd: (node: AudioNode) => boolean;
}

export function WorkflowNodeSetup({ draft, spec, engines, vectorSpaces, desktop, onBack, onClose, onAdd }: Props) {
  const [node, setNode] = useState(draft);
  const [error, setError] = useState<string | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const presentation = workflowNodePresentation(node.kind, spec.display_name);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const elements = event.currentTarget.elements;
    const incomplete = Array.from(elements).find((control) => {
      if (control instanceof HTMLTextAreaElement) return control.validity.customError;
      return control instanceof HTMLInputElement && control.type === "number" && (
        control.validity.customError || control.validity.badInput || (control.required && !control.value)
      );
    });
    if (incomplete instanceof HTMLInputElement || incomplete instanceof HTMLTextAreaElement) {
      const label = incomplete.labels?.[0]?.querySelector("span")?.textContent;
      setError(incomplete.validity.customError && incomplete instanceof HTMLTextAreaElement
        ? incomplete.validationMessage
        : `请为「${label ?? "数值参数"}」输入有效数字。`);
      incomplete.focus();
      return;
    }
    const problem = validateWorkflowNodeDraft(node, spec, engines, vectorSpaces);
    if (problem) {
      const field = problem.field && elements.namedItem(problem.field);
      const label = field instanceof HTMLInputElement || field instanceof HTMLSelectElement || field instanceof HTMLTextAreaElement
        ? field.labels?.[0]?.querySelector("span")?.textContent
        : null;
      setError(label ? `「${label}」${problem.message}` : problem.message);
      if (field instanceof HTMLElement) field.focus();
      return;
    }
    if (!onAdd(node)) setError("当前视野没有足够空间。缩小或平移画布后重试。");
  };

  const content = <Dialog.Content className={`workflow-node-setup${desktop ? "" : " workflow-node-setup-modal"}`}
    aria-describedby={undefined}
    onOpenAutoFocus={(event) => {
      event.preventDefault();
      const firstField = form.current?.querySelector<HTMLElement>("input:not(:disabled), select:not(:disabled), textarea:not(:disabled)");
      (firstField ?? title.current)?.focus({ preventScroll: true });
    }}
    onCloseAutoFocus={(event) => event.preventDefault()}
    onEscapeKeyDown={(event) => event.stopPropagation()}
    onInteractOutside={(event) => event.preventDefault()}>
    <header>
      <WorkflowNodeIcon icon={presentation.icon} />
      <Dialog.Title ref={title} tabIndex={-1}>配置{presentation.title}</Dialog.Title>
      <Dialog.Close className="icon-button" aria-label="关闭节点初始化"><WorkflowUiIcon name="close" /></Dialog.Close>
    </header>
    <form ref={form} noValidate onSubmit={submit} onChange={() => setError(null)}>
      <div className="workflow-node-setup-body">
        {spec.required_api != null && <WorkflowNodeEngine node={node} spec={spec} engines={engines} onChange={setNode} initializing />}
        <WorkflowNodeParameters node={node} vectorSpaces={vectorSpaces} onChange={setNode} initializing />
      </div>
      {error && <p className="workflow-node-setup-error" role="alert">{error}</p>}
      <div className="panel-actions">
        <button type="button" className="text-button" onClick={onBack}>返回节点库</button>
        <Dialog.Close className="secondary-button">取消</Dialog.Close>
        <button type="submit" className="primary-button">添加到画布</button>
      </div>
    </form>
  </Dialog.Content>;

  return <Dialog.Root open modal={!desktop} onOpenChange={(open) => { if (!open) onClose(); }}>
    {desktop ? content : <Dialog.Portal><Dialog.Overlay className="drawer-backdrop" />{content}</Dialog.Portal>}
  </Dialog.Root>;
}
