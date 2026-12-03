import { BaseEdge, getBezierPath, Handle, Position, useNodeConnections, type Edge, type EdgeProps, type Node, type NodeProps } from "@xyflow/react";

import type { AudioNodeType, AudioWorkflowDocument, EngineAsset, GraphDiagnostic, NodePosition } from "../api/types";
import { orderOutputPorts } from "./audioGraphLayout";
import { WorkflowNodeIcon } from "./WorkflowNodeIcon";
import { WorkflowPortMarker } from "./WorkflowPortMarker";
import { hasConfiguredEngine } from "./WorkflowNodeConfiguration";
import { workflowNodePresentation, workflowNodeSummary } from "./workflowNodePresentation";
import { workflowPortPresentation as portMeta } from "./workflowPortPresentation";

interface GraphNodeData extends Record<string, unknown> {
  label: string;
  subtitle: string;
  kind: string;
  summary: Array<[string, string]>;
  inputs: Array<{ name: string; kind: string; accepted_kinds?: string[]; label?: string }>;
  outputs: Array<{ name: string; kind: string; label?: string }>;
  role: "input" | "processor" | "output";
  state: "boundary" | "configured" | "unconfigured" | "invalid";
  inspected?: boolean;
}

export type GraphNode = Node<GraphNodeData>;
interface GraphEdgeData extends Record<string, unknown> { path?: string }
export type GraphEdge = Edge<GraphEdgeData>;

export const OUTPUTS = [
  { name: "primary_transcript", kind: "transcription", label: "最终转写" },
  { name: "interim_transcript", kind: "transcription", label: "中间转写" },
  { name: "speech_started", kind: "speech_started", label: "语音开始" },
  { name: "speech_stopped", kind: "speech_stopped", label: "最终停顿" },
  { name: "turn_progress", kind: "transcription", label: "轮次进度" },
  { name: "vector_search", kind: "vector_search_result" },
  { name: "speaker_filter", kind: "speaker_filter_result" },
  { name: "diarization_local", kind: "diarization_local_result" },
  { name: "speaker_transcript", kind: "speaker_transcription" },
  { name: "diarization_cluster", kind: "diarization_cluster_result" },
];

export const GRAPH_NODE_WIDTH = 232;
export const GRAPH_NODE_BASE_HEIGHT = 89;
export const GRAPH_PORT_ROW_HEIGHT = 24;
const BOUNDARY_GAP = 120;
const ENGINE_DIAGNOSTIC_CODES = new Set([
  "missing_engine",
  "engine_not_found",
  "engine_disabled",
  "engine_api_mismatch",
  "engine_capability_mismatch",
]);

function horizontalAnchor(
  positions: NodePosition[],
  side: "left" | "right",
  fallback: NodePosition,
): NodePosition {
  if (!positions.length) return fallback;
  return positions.reduce((current, position) => {
    if (side === "left") return position.x < current.x ? position : current;
    return position.x > current.x ? position : current;
  });
}

function PortRow({ port, direction }: { port: { name: string; kind: string; label?: string }; direction: "input" | "output" }) {
  const meta = portMeta(port.kind);
  const connected = useNodeConnections({ handleType: direction === "input" ? "target" : "source", handleId: port.name }).length > 0;
  return <div className={`workflow-port-cell port-${direction}`} title={`${port.name}: ${port.kind}`}>
    <Handle id={port.name} type={direction === "input" ? "target" : "source"}
      position={direction === "input" ? Position.Left : Position.Right}
      className={`workflow-port-handle family-${meta.family}${connected ? " connected" : ""}`}
      style={{ top: "50%", background: "transparent", border: 0 }}
      title={`${port.name}: ${port.kind}${connected ? " · 已连接" : " · 未连接"}`}><WorkflowPortMarker family={meta.family} /></Handle>
    <span>{port.label ?? meta.label}</span>
  </div>;
}

function AudioGraphNode({ data, selected }: NodeProps<GraphNode>) {
  const presentation = workflowNodePresentation(data.kind, data.subtitle);
  const stateLabel = data.state === "invalid" ? "配置错误" : data.state === "unconfigured" ? "待绑定" : null;
  return <article aria-label={`节点 ${data.label}`} title={data.label}
    className={`workflow-graph-node state-${data.state} ${selected || data.inspected ? "selected" : ""}`}
    data-node-role={data.role} data-node-state={data.state}>
    <header className="workflow-node-header">
      <WorkflowNodeIcon icon={presentation.icon} />
      <strong className="workflow-node-title">{presentation.title}</strong>
      {stateLabel && <span className="workflow-node-status">{stateLabel}</span>}
    </header>
    <p className="workflow-node-summary" title={data.summary.map(([label, value]) => `${label}：${value}`).join(" · ")}>{data.summary.map(([, value]) => value).join(" · ")}</p>
    <div className="workflow-node-ports">
      {Array.from({ length: Math.max(data.inputs.length, data.outputs.length) }, (_, i) => <div className="workflow-port-pair" key={i}>
        {data.inputs[i] ? <PortRow port={data.inputs[i]} direction="input" /> : <div />}
        {data.outputs[i] ? <PortRow port={data.outputs[i]} direction="output" /> : <div />}
      </div>)}
    </div>
  </article>;
}

export const flowNodeTypes = { audio: AudioGraphNode };

function RoutedAudioEdge({ data, markerEnd, sourceX, sourceY, style, targetX, targetY }: EdgeProps<GraphEdge>) {
  const path = data?.path ?? getBezierPath({ sourceX, sourceY, sourcePosition: Position.Right, targetX, targetY, targetPosition: Position.Left })[0];
  return <>
    <BaseEdge path={path} className="audio-edge-casing" />
    <BaseEdge path={path} markerEnd={markerEnd} style={style} />
  </>;
}

export const flowEdgeTypes = { routed: RoutedAudioEdge };

export function createAudioGraphNodes(
  document: Pick<AudioWorkflowDocument, "edges" | "layout" | "nodes" | "outputs">,
  specs: ReadonlyMap<string, AudioNodeType>,
  engines?: EngineAsset[],
  diagnostics: GraphDiagnostic[] = [],
): GraphNode[] {
  const positions = document.nodes.flatMap((node) => {
    const position = document.layout?.[node.id];
    return position ? [position] : [];
  });
  const entryPositions = document.edges.flatMap((edge) => {
    if (edge.source.kind !== "input") return [];
    const position = document.layout?.[edge.target.node_id];
    return position ? [position] : [];
  });
  const outputPositions = document.outputs.flatMap((output) => {
    const position = document.layout?.[output.source.node_id];
    return position ? [position] : [];
  });
  const sourceYByOutput = new Map(document.outputs.flatMap((output) => {
    const position = document.layout?.[output.source.node_id];
    return position ? [[output.name, position.y] as const] : [];
  }));
  const outputPorts = orderOutputPorts(OUTPUTS, sourceYByOutput);
  const entryAnchor = entryPositions[0] ?? horizontalAnchor(positions, "left", { x: 384, y: 140 });
  const outputAnchor = horizontalAnchor(outputPositions.length ? outputPositions : positions, "right", { x: 196, y: 140 });
  const values: GraphNode[] = [
    {
      id: "$input",
      type: "audio",
      position: { x: entryAnchor.x - GRAPH_NODE_WIDTH - BOUNDARY_GAP, y: entryAnchor.y },
      deletable: false,
      draggable: false,
      data: {
        label: "PCM 输入",
        subtitle: "WORKFLOW INPUT",
        kind: "input", summary: [["格式", "PCM"]],
        inputs: [],
        outputs: [{ name: "audio", kind: "pcm_chunk" }],
        role: "input",
        state: "boundary",
      },
    },
    ...document.nodes.map((node, index) => {
      const spec = specs.get(node.kind);
      const configured = engines === undefined || hasConfiguredEngine(node, spec, engines);
      const invalid = diagnostics.some((item) =>
        item.node_id === node.id && !ENGINE_DIAGNOSTIC_CODES.has(item.code),
      );
      return {
        id: node.id,
        type: "audio",
        position: document.layout?.[node.id] ?? { x: 260 + index * 270, y: 140 },
        data: {
          label: node.id,
          subtitle: spec?.display_name ?? node.kind,
          kind: node.kind, summary: workflowNodeSummary(node, engines),
          inputs: (spec?.inputs ?? []).map((port) => ({
            ...port,
            label: node.kind === "physical_vad" && port.name === "audio"
              ? "主音频"
              : node.kind === "physical_vad" && port.name === "detection_audio"
                ? "检测音频"
                : undefined,
          })),
          outputs: (spec?.outputs ?? []).map((port) => ({
            ...port,
            label: node.kind === "physical_vad" && port.name === "speech_stopped"
              ? "物理停顿"
              : node.kind === "semantic_vad" && port.name === "speech_stopped"
                ? "最终停顿"
                : node.kind === "semantic_vad" && port.name === "turn_progress"
                  ? "轮次进度"
                  : undefined,
          })),
          role: "processor",
          state: invalid ? "invalid" : configured ? "configured" : "unconfigured",
        },
      } satisfies GraphNode;
    }),
    {
      id: "$outputs",
      type: "audio",
      position: {
        x: outputAnchor.x + GRAPH_NODE_WIDTH + BOUNDARY_GAP,
        y: outputAnchor.y,
      },
      deletable: false,
      draggable: false,
      data: {
        label: "命名出口",
        subtitle: "WORKFLOW OUTPUTS",
        kind: "output", summary: [["已连接", `${document.outputs.length} 个出口`]],
        inputs: outputPorts,
        outputs: [],
        role: "output",
        state: "boundary",
      },
    },
  ];
  return values;
}

export function createAudioGraphEdges(
  document: Pick<AudioWorkflowDocument, "edges" | "nodes" | "outputs">,
  specs: ReadonlyMap<string, AudioNodeType>,
  desktopLayout: boolean,
): GraphEdge[] {
  const outputKind = (nodeId: string, portName: string): string => {
    const node = document.nodes.find((item) => item.id === nodeId);
    return specs.get(node?.kind ?? "")?.outputs.find((port) => port.name === portName)?.kind ?? "unknown";
  };
  const edgeStyle = (kind: string) => {
    const color = portMeta(kind).color;
    return {
      type: "routed",
      className: `audio-edge edge-${kind}`,
      style: desktopLayout
        ? { stroke: color, strokeWidth: portMeta(kind).width, strokeLinecap: "round" as const }
        : { stroke: color, strokeWidth: 1.6, strokeLinecap: "round" as const },
    };
  };
  const outputEdges = document.outputs.map((output, index) => ({
    id: `output:${output.name}`,
    source: output.source.node_id,
    sourceHandle: output.source.port,
    target: "$outputs",
    targetHandle: output.name,
    ...edgeStyle(outputKind(output.source.node_id, output.source.port)),
    data: { routeOrder: index },
  }));
  return [
    ...document.edges.map((edge) => ({
      id: `edge:${edge.id}`,
      source: edge.source.kind === "input" ? "$input" : edge.source.node_id,
      sourceHandle: edge.source.kind === "input" ? edge.source.name : edge.source.port,
      target: edge.target.node_id,
      targetHandle: edge.target.port,
      ...edgeStyle(edge.source.kind === "input" ? "pcm_chunk" : outputKind(edge.source.node_id, edge.source.port)),
    })),
    ...outputEdges,
  ];
}
