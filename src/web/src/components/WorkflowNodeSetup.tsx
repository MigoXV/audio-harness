import { Button, Card, Dialog, IconButton } from "@eacsu/mina-ui";
import { useLayoutEffect, useRef, useState, type FormEvent } from "react";

import type { AudioHarnessApi, AudioNode, AudioNodeType, EngineAsset, VectorSpace } from "../api/types";
import { validateWorkflowNodeDraft, WorkflowNodeEngine, WorkflowNodeParameters } from "./WorkflowNodeConfiguration";
import { WorkflowNodeIcon } from "./WorkflowNodeIcon";
import { WorkflowUiIcon } from "./WorkflowUiIcon";
import { workflowNodePresentation } from "./workflowNodePresentation";

interface Props {
  api: AudioHarnessApi;
  draft: AudioNode;
  spec: AudioNodeType;
  engines: readonly EngineAsset[];
  vectorSpaces: readonly VectorSpace[];
  vectorError?: string;
  desktop: boolean;
  onBack: () => void;
  onClose: () => void;
  onAdd: (node: AudioNode) => boolean;
}

export function WorkflowNodeSetup({ api, draft, spec, engines, vectorSpaces, vectorError, desktop, onBack, onClose, onAdd }: Props) {
  const [node, setNode] = useState(draft);
  const [error, setError] = useState<string | null>(null);
  const form = useRef<HTMLFormElement>(null);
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
      const label = incomplete.labels?.[0]?.textContent;
      setError(incomplete.validity.customError && incomplete instanceof HTMLTextAreaElement
        ? incomplete.validationMessage
        : `请为「${label ?? "数值参数"}」输入有效数字。`);
      incomplete.focus();
      return;
    }
    const problem = validateWorkflowNodeDraft(node, spec, engines, vectorSpaces);
    if (problem) {
      const control = problem.field && elements.namedItem(problem.field);
      const field = control instanceof HTMLSelectElement
        ? control.closest(".mi-field")?.querySelector<HTMLElement>('[role="combobox"]') : control;
      const label = field instanceof HTMLElement ? field.closest(".mi-field")?.querySelector("label")?.textContent : null;
      setError(label ? `「${label}」${problem.message}` : problem.message);
      if (field instanceof HTMLElement) field.focus();
      return;
    }
    if (!onAdd(node)) setError("当前视野没有足够空间。缩小或平移画布后重试。");
  };

  useLayoutEffect(() => {
    const frame = requestAnimationFrame(() => {
      form.current?.querySelector<HTMLElement>('input:enabled:not([type="hidden"]), [role="combobox"]:enabled, textarea:enabled')?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [desktop]);

  const content = (
    <form ref={form} noValidate onSubmit={submit} onChange={() => setError(null)}>
      <div className="workflow-node-setup-body">
        {spec.required_api != null && (
          <WorkflowNodeEngine node={node} spec={spec} engines={engines} onChange={setNode} initializing />
        )}
        <WorkflowNodeParameters api={api} engines={engines} node={node} vectorSpaces={vectorSpaces} vectorError={vectorError} onChange={setNode} initializing />
      </div>
      {error && (
        <p className="workflow-node-setup-error" role="alert">
          {error}
        </p>
      )}
      <div className="panel-actions">
        <Button variant="ghost" type="button" onClick={onBack}>
          返回节点库
        </Button>
        <Button onClick={onClose}>取消</Button>
        <Button variant="primary" type="submit">
          添加到画布
        </Button>
      </div>
    </form>
  );

  const title = "配置" + presentation.title;
  if (!desktop) return (
    <Dialog
      open
      title={title}
      closeLabel="关闭节点初始化"
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      {content}
    </Dialog>
  );
  return (
    <Card
      outlined
      className="workflow-node-setup"
      role="dialog"
      aria-label={title}
      onKeyDown={(event) => {
        if (event.key === "Escape" && !event.defaultPrevented && event.currentTarget.contains(event.target as Node)) {
          event.stopPropagation();
          onClose();
        }
      }}
    >
      <header>
        <WorkflowNodeIcon icon={presentation.icon} />
        <h2>{title}</h2>
        <IconButton label="关闭节点初始化" onClick={onClose}>
          <WorkflowUiIcon name="close" />
        </IconButton>
      </header>
      {content}
    </Card>
  );
}
