import { Tabs } from "@eacsu/mina-ui";
import type { ReactNode } from "react";
import { WorkflowNodeIcon } from "./WorkflowNodeIcon";
import { WorkflowPortMarker } from "./WorkflowPortMarker";
import { workflowPortPresentation } from "./workflowPortPresentation";
import { NodeInspector } from "./NodeInspector";

export interface InspectorPort {
  name: string;
  kind: string;
  label?: string;
  connections: string[];
}

interface Props {
  title: string;
  icon: string;
  nodeId: string;
  basic?: ReactNode;
  advanced?: ReactNode;
  inputs: InspectorPort[];
  outputs: InspectorPort[];
  diagnostics: ReactNode;
  portsActions?: ReactNode;
  onClose: () => void;
}

export function WorkflowInspector({ title, icon, nodeId, basic, advanced, inputs, outputs, diagnostics, portsActions, onClose }: Props) {
  return (
    <NodeInspector
      label="节点配置面板"
      className="workflow-inspector"
      title={title}
      identifier={nodeId.startsWith("$") ? undefined : nodeId}
      icon={<WorkflowNodeIcon icon={icon} />}
      onClose={onClose}
    >
      <Tabs
        label="节点属性"
        keepMounted
        items={[
          ...(basic
            ? [
                {
                  value: "basic",
                  label: "基础配置",
                  content: (
                    <div className="audio-inspector-body">
                      {basic}
                      {diagnostics}
                    </div>
                  ),
                },
              ]
            : []),
          {
            value: "ports",
            label: "输入与输出",
            content: (
              <div className="audio-inspector-body workflow-inspector-ports">
                {(
                  [
                    ["输入", inputs],
                    ["输出", outputs],
                  ] as const
                )
                  .filter(([, ports]) => ports.length > 0)
                  .map(([direction, ports]) => (
                    <section key={direction} aria-label={`节点${direction}`}>
                      <h3>{direction}</h3>
                      <ul>
                        {ports.map((port) => (
                          <li key={port.name} title={`${port.name}: ${port.kind}`}>
                            <WorkflowPortMarker family={workflowPortPresentation(port.kind).family} />
                            <div>
                              <span>{port.label ?? workflowPortPresentation(port.kind).label}</span>
                              <small>
                                {port.connections.length
                                  ? `${direction === "输入" ? "来自" : "连接至"} ${port.connections.join("、")}`
                                  : "未连接"}
                              </small>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </section>
                  ))}
                {inputs.length + outputs.length === 0 && <p>此节点没有已声明的端口。</p>}
                {portsActions}
                {diagnostics}
              </div>
            ),
          },
          ...(advanced
            ? [
                {
                  value: "advanced",
                  label: "高级设置",
                  content: (
                    <div className="audio-inspector-body">
                      {advanced}
                      {diagnostics}
                    </div>
                  ),
                },
              ]
            : []),
        ]}
      />
    </NodeInspector>
  );
}
