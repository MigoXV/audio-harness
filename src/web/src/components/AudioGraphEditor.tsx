import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import * as Dialog from "@radix-ui/react-dialog";
import * as AlertDialog from "@radix-ui/react-alert-dialog";
import {
  addEdge,
  applyEdgeChanges,
  applyNodeChanges,
  ConnectionLineType,
  getViewportForBounds,
  Panel,
  ReactFlow,
  ReactFlowProvider,
  useNodesInitialized,
  useReactFlow,
  useUpdateNodeInternals,
  type Connection,
  type Edge,
  type EdgeChange,
  type NodeChange,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";

import type {
  AudioNode,
  AudioNodeType,
  AudioWorkflowDocument,
  EngineAsset,
  GraphDiagnostic,
  NodePosition,
  VectorSpace,
} from "../api/types";
import { layoutAudioGraph, needsAutoLayout, routeAudioGraphPaths } from "./audioGraphLayout";
import { workflowPortPresentation as portMeta, WORKFLOW_PORT_FAMILIES, type WorkflowPortFamily } from "./workflowPortPresentation";
import { WorkflowUiIcon } from "./WorkflowUiIcon";
import { WorkflowInspector } from "./WorkflowInspector";
import { createWorkflowNodeDraft, WorkflowNodeEngine, WorkflowNodeParameters } from "./WorkflowNodeConfiguration";
import { WorkflowNodeSetup } from "./WorkflowNodeSetup";
import { collectGraphPortOffsets, type PortOffsets } from "./graphLayout";
import { applyAudioGraphTemplate, audioGraphTemplates, type AudioGraphTemplateId } from "./audioGraphTemplates";
import { EngineDetailLink } from "../features/engines/EngineDetailLink";
import { WorkbenchSidebar } from "./WorkbenchSidebar";
import { WorkflowNodeIcon } from "./WorkflowNodeIcon";
import { workflowNodePresentation } from "./workflowNodePresentation";
import { findWorkflowNodePosition, WORKFLOW_INSPECTOR_WIDTH } from "./workflowCanvasGeometry";
import {
  createAudioGraphEdges, createAudioGraphNodes, flowEdgeTypes, flowNodeTypes,
  GRAPH_NODE_BASE_HEIGHT, GRAPH_NODE_WIDTH, GRAPH_PORT_ROW_HEIGHT, OUTPUTS, type GraphEdge, type GraphNode,
} from "./audioGraphPresentation";
import "./workflowGraph.css";
import { isCompactWorkbench, useInspectorFocus } from "./useInspectorFocus";

interface Props {
  document: AudioWorkflowDocument;
  nodeTypes: AudioNodeType[];
  engines: EngineAsset[];
  vectorSpaces?: VectorSpace[];
  diagnostics: GraphDiagnostic[];
  desktopLayout: boolean;
  sidebarOpen: boolean;
  sidebarContent?: ReactNode;
  sidebarFooter?: ReactNode;
  toolbarContent?: ReactNode;
  testHref: string;
  onValidate: () => Promise<void>;
  validating: boolean;
  validationBlockedReason?: string;
  validationNotice?: string | null;
  onDismissValidationNotice: () => void;
  onSidebarOpenChange: (open: boolean) => void;
  onChange: (document: AudioWorkflowDocument) => void;
}

function edgeId(connection: Connection): string {
  const raw = `${connection.source}-${connection.sourceHandle}-${connection.target}-${connection.targetHandle}`;
  return raw.replace(/[^A-Za-z0-9_-]/g, "-");
}

export function AudioGraphEditor({
  ...props
}: Props) {
  return <ReactFlowProvider><AudioGraphEditorInner {...props} /></ReactFlowProvider>;
}

function AudioGraphEditorInner({
  document,
  nodeTypes,
  engines,
  vectorSpaces = [],
  diagnostics,
  desktopLayout,
  sidebarOpen,
  sidebarContent,
  sidebarFooter,
  toolbarContent, testHref, onValidate, validating, validationBlockedReason, validationNotice, onDismissValidationNotice,
  onSidebarOpenChange,
  onChange,
}: Props) {
  const specs = useMemo(
    () => new Map(nodeTypes.map((item) => [item.kind, item])),
    [nodeTypes],
  );
  const { edges, layout, nodes, outputs } = document;
  const initialNodes = useMemo(() => createAudioGraphNodes({ edges, layout, nodes, outputs }, specs, engines, diagnostics), [edges, layout, nodes, outputs, specs, engines, diagnostics]);
  const initialEdges = useMemo(() => createAudioGraphEdges({ edges, nodes, outputs }, specs, desktopLayout), [edges, nodes, outputs, specs, desktopLayout]);
  const [flowNodes, setFlowNodes] = useState(initialNodes);
  const [flowEdges, setFlowEdges] = useState<GraphEdge[]>(initialEdges);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const fitButton = useRef<HTMLButtonElement>(null);
  const validateButton = useRef<HTMLButtonElement>(null);
  const focusSidebar = useInspectorFocus(selectedId, desktopLayout ? fitButton : undefined);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [connectingKind, setConnectingKind] = useState<string | null>(null);
  const [pendingTemplate, setPendingTemplate] = useState<AudioGraphTemplateId | null>(null);
  const usesMeetingSystemDefaults = pendingTemplate === "meeting_complete" || pendingTemplate === "meeting_system_diarization";
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const templateTrigger = useRef<HTMLButtonElement>(null);
  const confirmingTemplate = useRef(false);
  const [outputDialogOpen, setOutputDialogOpen] = useState(false);
  const [outputName, setOutputName] = useState("");
  const [outputSource, setOutputSource] = useState("");
  const addOutputButton = useRef<HTMLButtonElement>(null);
  const [nodeSearch, setNodeSearch] = useState("");
  const nodeSearchInput = useRef<HTMLInputElement>(null);
  const [nodePickerOpen, setNodePickerOpen] = useState(false);
  const [nodeDraft, setNodeDraft] = useState<AudioNode | null>(null);
  const returnToKind = useRef<string | null>(null);
  const catalogButtons = useRef(new Map<string, HTMLButtonElement>());
  const pickerTrigger = useRef<HTMLButtonElement>(null);
  const restorePickerFocus = useRef(true);
  const canvas = useRef<HTMLElement>(null);
  const usableCanvas = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [minimumZoom, setMinimumZoom] = useState(.15);
  const layoutRequest = useRef(0);
  useLayoutEffect(() => () => { layoutRequest.current += 1; }, [document]);
  const toggleNodePicker = useCallback((open: boolean) => {
    if (open) {
      restorePickerFocus.current = true;
      returnToKind.current = null;
      setNodeSearch("");
    }
    setNodePickerOpen(open);
  }, []);
  const selectGraphNode = useCallback((id: string) => {
    setSelectedEdgeId(null);
    setSelectedId(id);
    if (isCompactWorkbench()) onSidebarOpenChange(false);
  }, [onSidebarOpenChange]);
  useEffect(() => {
    const searchShortcut = (event: KeyboardEvent) => {
      const target = event.target;
      if (nodeDraft || event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey || (target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)))) return;
      event.preventDefault();
      if (desktopLayout) {
        if (nodePickerOpen) nodeSearchInput.current?.focus({ preventScroll: true });
        else toggleNodePicker(true);
      }
      else {
        onSidebarOpenChange(true);
        window.requestAnimationFrame(() => nodeSearchInput.current?.focus());
      }
    };
    window.addEventListener("keydown", searchShortcut);
    return () => window.removeEventListener("keydown", searchShortcut);
  }, [desktopLayout, nodeDraft, nodePickerOpen, onSidebarOpenChange, toggleNodePicker]);
  const nodesInitialized = useNodesInitialized();
  const { fitView, getEdges, getInternalNode, getNodes, getNodesBounds, screenToFlowPosition, setViewport, viewportInitialized, zoomIn, zoomOut } = useReactFlow<GraphNode, GraphEdge>();
  const updateNodeInternals = useUpdateNodeInternals();
  const checkedInitialLayout = useRef(false);
  const routingVersion = useRef(0);
  const fitAfterGraphChange = useRef(false);

  const fitCanvas = useCallback((padding = .12, duration = 0, ids?: string[]) => {
    if (!desktopLayout) {
      void fitView({ padding, duration, minZoom: .15, maxZoom: 1, nodes: ids?.map((id) => ({ id })) });
      return;
    }
    const area = usableCanvas.current;
    const visibleIds = ids ?? getNodes().filter((node) => !node.hidden).map((node) => node.id);
    if (!area?.clientWidth || !area.clientHeight || !visibleIds.length) return;
    const bounds = getNodesBounds(visibleIds);
    if (!bounds.width || !bounds.height) return;
    const viewport = getViewportForBounds(bounds, area.clientWidth, area.clientHeight, 0, 1, padding);
    setMinimumZoom((current) => Math.min(current, viewport.zoom));
    void setViewport(viewport, { duration });
  }, [desktopLayout, fitView, getNodes, getNodesBounds, setViewport]);

  const readPortOffsets = useCallback((nodes: GraphNode[]): PortOffsets => {
    return collectGraphPortOffsets(
      nodes.map((node) => node.id),
      (nodeId) => getInternalNode(nodeId)?.internals.handleBounds,
    );
  }, [getInternalNode]);

  const applyRoutes = useCallback((nodes: GraphNode[], edges: GraphEdge[]) => {
    const routedNodes = nodes.map((node) => ({ ...node, measured: getInternalNode(node.id)?.measured ?? node.measured }));
    const paths = routeAudioGraphPaths(routedNodes, edges, readPortOffsets(nodes), desktopLayout ? 64 : 32);
    return {
      complete: paths.size === edges.length,
      edges: edges.map((edge) => ({ ...edge, data: { ...edge.data, path: paths.get(edge.id) } })),
    };
  }, [desktopLayout, getInternalNode, readPortOffsets]);

  const rerouteAfterRender = useCallback((
    nodes: GraphNode[],
    edges: GraphEdge[],
    remeasure = false,
    onComplete?: () => void,
  ) => {
    const version = ++routingVersion.current;
    const route = (attempt: number) => {
      window.requestAnimationFrame(() => {
        if (version !== routingVersion.current) return;
        if (remeasure && typeof window.DOMMatrixReadOnly === "function") {
          updateNodeInternals(nodes.map((node) => node.id));
        }
        window.requestAnimationFrame(() => {
          if (version !== routingVersion.current) return;
          const result = applyRoutes(nodes, edges);
          setFlowEdges(result.edges);
          if (!result.complete && attempt < 4) {
            route(attempt + 1);
            return;
          }
          if (onComplete) window.requestAnimationFrame(onComplete);
        });
      });
    };
    route(0);
  }, [applyRoutes, updateNodeInternals]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setFlowNodes(initialNodes);
      setFlowEdges(initialEdges);
      setSelectedId(current => initialNodes.some(node => node.id === current) ? current : null);
      setSelectedEdgeId(current => initialEdges.some(edge => edge.id === current) ? current : null);
      const shouldFitView = fitAfterGraphChange.current;
      fitAfterGraphChange.current = false;
      rerouteAfterRender(
        initialNodes,
        initialEdges,
        true,
        shouldFitView
          ? () => fitCanvas(.18, 260)
          : undefined,
      );
    }, 0);
    return () => {
      window.clearTimeout(timer);
      routingVersion.current += 1;
    };
  }, [fitCanvas, initialEdges, initialNodes, rerouteAfterRender]);

  const selected = document.nodes.find((node) => node.id === selectedId) ?? null;
  const selectedSpec = selected ? specs.get(selected.kind) : undefined;
  const selectedGraphNode = flowNodes.find((node) => node.id === selectedId) ?? initialNodes.find((node) => node.id === selectedId);
  const inspectorOpen = selectedGraphNode != null;
  useEffect(() => {
    if (desktopLayout) return;
    const frame = window.requestAnimationFrame(() => {
      void fitView({ padding: .12, minZoom: .15, maxZoom: 1 });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [desktopLayout, fitView, inspectorOpen, sidebarOpen]);
  const arrangeGraph = useCallback(async () => {
    const request = ++layoutRequest.current;
    try {
      const offsets = readPortOffsets(flowNodes);
      const { nodes: rawLayoutedNodes, outputOrder } = await layoutAudioGraph(flowNodes, flowEdges, offsets);
      if (request !== layoutRequest.current) return;
      const outputByName = new Map(OUTPUTS.map((port) => [port.name, port]));
      const orderedOutputPorts = [
        ...outputOrder.flatMap((name) => {
          const port = outputByName.get(name);
          return port ? [port] : [];
        }),
        ...OUTPUTS.filter((port) => !outputOrder.includes(port.name)),
      ];
      const layoutedNodes = rawLayoutedNodes.map((node) => node.id === "$outputs"
        ? { ...node, data: { ...node.data, inputs: orderedOutputPorts } }
        : node);
      const layout = Object.fromEntries(
        layoutedNodes
          .filter((node) => node.data.role === "processor")
          .map((node) => [node.id, node.position]),
      );
      setFlowNodes(layoutedNodes);
      const unroutedEdges = flowEdges.map((edge) => ({ ...edge, data: { ...edge.data, path: undefined } }));
      setFlowEdges(unroutedEdges);
      rerouteAfterRender(layoutedNodes, unroutedEdges, true);
      setConnectionError(null);
      onChange({ ...document, layout });
      window.requestAnimationFrame(() => fitCanvas(.18, 260));
    } catch (reason) {
      if (request === layoutRequest.current) setConnectionError(reason instanceof Error ? `自动排列失败：${reason.message}` : "自动排列失败，请稍后重试。");
    }
  }, [document, fitCanvas, flowEdges, flowNodes, onChange, readPortOffsets, rerouteAfterRender]);

  useEffect(() => {
    if (!nodesInitialized || checkedInitialLayout.current || (desktopLayout && !viewportInitialized)) return;
    const expectedIds = new Set(["$input", "$outputs", ...document.nodes.map((node) => node.id)]);
    if (flowNodes.length !== expectedIds.size || flowNodes.some((node) => !expectedIds.has(node.id))) return;
    const positionedNodeIds = new Set(Object.keys(document.layout ?? {}));
    if (needsAutoLayout(flowNodes, document.nodes.map((node) => node.id), positionedNodeIds)) {
      const portCount = flowNodes.reduce((count, node) => count + node.data.inputs.length + node.data.outputs.length, 0);
      if (readPortOffsets(flowNodes).size < portCount) return;
      const frame = window.requestAnimationFrame(() => {
        checkedInitialLayout.current = true;
        void arrangeGraph();
      });
      return () => window.cancelAnimationFrame(frame);
    }
    checkedInitialLayout.current = true;
    if (desktopLayout && !fitAfterGraphChange.current) fitCanvas(.18);
  }, [arrangeGraph, desktopLayout, document.layout, document.nodes, fitCanvas, flowNodes, nodesInitialized, readPortOffsets, viewportInitialized]);

  const portKind = (nodeId: string, handle: string | null, direction: "in" | "out") => {
    if (!handle) return undefined;
    if (nodeId === "$input") return handle === "audio" ? "pcm_chunk" : undefined;
    if (nodeId === "$outputs") return OUTPUTS.find((port) => port.name === handle)?.kind;
    const node = document.nodes.find((item) => item.id === nodeId);
    const spec = node ? specs.get(node.kind) : undefined;
    return (direction === "in" ? spec?.inputs : spec?.outputs)?.find((port) => port.name === handle)?.kind;
  };

  const validConnection = (connection: Connection | Edge): boolean => {
    if (connection.source === "$outputs" || connection.target === "$input") return false;
    const source = portKind(connection.source, connection.sourceHandle ?? null, "out");
    const target = portKind(connection.target, connection.targetHandle ?? null, "in");
    if (!source || !target) return false;
    if (connection.target !== "$outputs") {
      const targetNode = document.nodes.find((item) => item.id === connection.target);
      const targetSpec = targetNode ? specs.get(targetNode.kind) : undefined;
      const targetPort = targetSpec?.inputs.find((port) => port.name === connection.targetHandle);
      if (source !== target && !targetPort?.accepted_kinds?.includes(source)) return false;
      const inputGroup = targetSpec?.input_groups?.find((group) =>
        group.ports.includes(connection.targetHandle ?? ""),
      );
      if (inputGroup) {
        const connected = document.edges.filter((edge) =>
          edge.target.node_id === connection.target && inputGroup.ports.includes(edge.target.port),
        ).length;
        if (connected >= inputGroup.maximum) return false;
      }
    } else if (source !== target) return false;
    return connection.target === "$outputs" || !document.edges.some(
      (edge) => edge.target.node_id === connection.target && edge.target.port === connection.targetHandle,
    );
  };

  const connect = (connection: Connection) => {
    if (!validConnection(connection) || !connection.sourceHandle || !connection.targetHandle) {
      setConnectionError("端口类型不兼容，或目标输入已经被占用。");
      return;
    }
    setConnectionError(null);
    setFlowEdges((current) => addEdge(connection, current));
    if (connection.target === "$outputs") {
      const outputs = document.outputs.filter((item) => item.name !== connection.targetHandle);
      outputs.push({
        name: connection.targetHandle,
        source: { kind: "node", node_id: connection.source, port: connection.sourceHandle },
      });
      onChange({ ...document, outputs });
      return;
    }
    onChange({
      ...document,
      edges: [
        ...document.edges,
        {
          id: edgeId(connection),
          source: connection.source === "$input"
            ? { kind: "input", name: "audio" }
            : { kind: "node", node_id: connection.source, port: connection.sourceHandle },
          target: { node_id: connection.target, port: connection.targetHandle },
        },
      ],
    });
  };

  const unboundOutputs = OUTPUTS.filter((port) => !document.outputs.some((output) => output.name === port.name));
  const outputSources = document.nodes.flatMap((node) => (specs.get(node.kind)?.outputs ?? [])
    .filter((port) => port.kind === OUTPUTS.find((output) => output.name === outputName)?.kind)
    .map((port) => ({ nodeId: node.id, port: port.name, label: `${workflowNodePresentation(node.kind, node.kind).title} · ${node.id} / ${port.name}` })));

  const deleteGraphElements = useCallback((nodeIds: string[], edgeIds: string[] = []) => {
    const requestedNodes = new Set(nodeIds);
    const removedNodes = new Set(document.nodes.filter((node) => requestedNodes.has(node.id)).map((node) => node.id));
    const requestedEdges = new Set(edgeIds);
    const edges = document.edges.filter((edge) =>
      !requestedEdges.has(`edge:${edge.id}`) && !removedNodes.has(edge.target.node_id)
      && (edge.source.kind === "input" || !removedNodes.has(edge.source.node_id)),
    );
    const outputs = document.outputs.filter((output) =>
      !requestedEdges.has(`output:${output.name}`) && !removedNodes.has(output.source.node_id),
    );
    if (!removedNodes.size && edges.length === document.edges.length && outputs.length === document.outputs.length) return;

    const layout = { ...document.layout };
    for (const id of removedNodes) delete layout[id];
    onChange({
      ...document,
      nodes: document.nodes.filter((node) => !removedNodes.has(node.id)),
      edges,
      outputs,
      ...(removedNodes.size ? { layout } : {}),
    });
    setSelectedId((id) => id && removedNodes.has(id) ? null : id);
    setSelectedEdgeId((id) => edges.some((edge) => `edge:${edge.id}` === id)
      || outputs.some((output) => `output:${output.name}` === id) ? id : null);
    setConnectionError(null);
  }, [document, onChange]);

  useEffect(() => {
    const deleteShortcut = (event: KeyboardEvent) => {
      if (event.key !== "Backspace" && event.key !== "Delete") return;
      if (event.defaultPrevented || event.repeat || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target;
      if (!(target instanceof Element) || target.closest("input, textarea, select, [contenteditable]:not([contenteditable='false']), .nokey")) return;
      if (target !== window.document.body && !canvas.current?.contains(target) && !target.closest(".workflow-builder > .workflow-inspector")) return;
      if (window.document.querySelector('[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]')) return;

      const nodes = getNodes().filter((node) => node.selected).map((node) => node.id);
      const edges = getEdges().filter((edge) => edge.selected).map((edge) => edge.id);
      if (!nodes.length && !edges.length) {
        // 新建节点和重绘后的检查器选中态可能先于 React Flow 的选中集合。
        if (selectedId) nodes.push(selectedId);
        if (selectedEdgeId) edges.push(selectedEdgeId);
      }
      if (!nodes.length && !edges.length) return;
      event.preventDefault();
      deleteGraphElements(nodes, edges);
    };
    window.addEventListener("keydown", deleteShortcut);
    return () => window.removeEventListener("keydown", deleteShortcut);
  }, [deleteGraphElements, getEdges, getNodes, selectedEdgeId, selectedId]);

  const beginNodeSetup = (kind: string) => {
    const draft = createWorkflowNodeDraft(kind);
    if (!draft) return;
    if (desktopLayout) {
      restorePickerFocus.current = false;
      setNodePickerOpen(false);
    }
    setNodeDraft(draft);
  };

  const returnToNodePicker = () => {
    if (!nodeDraft) return;
    const kind = nodeDraft.kind;
    setNodeDraft(null);
    if (desktopLayout) {
      returnToKind.current = kind;
      restorePickerFocus.current = true;
      setNodePickerOpen(true);
    } else {
      window.requestAnimationFrame(() => (catalogButtons.current.get(kind) ?? nodeSearchInput.current)?.focus());
    }
  };

  const closeNodeSetup = () => {
    setNodeDraft(null);
    window.requestAnimationFrame(() => pickerTrigger.current?.focus({ preventScroll: true }));
  };

  const addNode = (draft: AudioNode): boolean => {
    let position: NodePosition | null = null;
    if (desktopLayout) {
      const area = usableCanvas.current?.getBoundingClientRect();
      const pane = canvas.current?.getBoundingClientRect();
      if (area && pane && nodesInitialized) {
        // 新节点会打开检查器，因此放置时预留检查器覆盖的空间。
        const start = screenToFlowPosition({ x: area.left, y: area.top });
        const end = screenToFlowPosition({ x: Math.min(area.right, pane.right - WORKFLOW_INSPECTOR_WIDTH), y: area.bottom });
        const spec = specs.get(draft.kind);
        const rows = Math.max(spec?.inputs.length ?? 0, spec?.outputs.length ?? 0);
        const occupied = getNodes().filter((item) => !item.hidden).map((item) => getNodesBounds([item.id]));
        position = findWorkflowNodePosition(
          { ...start, width: end.x - start.x, height: end.y - start.y },
          occupied,
          { width: GRAPH_NODE_WIDTH, height: GRAPH_NODE_BASE_HEIGHT + GRAPH_PORT_ROW_HEIGHT * rows },
        );
      }
    } else {
      const positions = Object.values(document.layout ?? {});
      position = {
        x: positions.length ? Math.min(...positions.map((item) => item.x)) : 300,
        y: positions.length ? Math.max(...positions.map((item) => item.y)) + 320 : 100,
      };
    }
    if (!position) return false;
    const prefix = draft.kind.replaceAll("_", "-");
    let id: string;
    do {
      const [random] = crypto.getRandomValues(new Uint32Array(1));
      id = `${prefix}-${random.toString(16).padStart(8, "0")}`;
    } while (document.nodes.some((node) => node.id === id));
    const node = { ...draft, id };
    onChange({
      ...document,
      nodes: [...document.nodes, node],
      layout: { ...document.layout, [node.id]: position },
    });
    setNodeDraft(null);
    selectGraphNode(node.id);
    return true;
  };

  const updateNode = (next: AudioNode) => {
    onChange({ ...document, nodes: document.nodes.map((node) => node.id === next.id ? next : node) });
  };

  const chooseTemplate = (template: AudioGraphTemplateId) => {
    confirmingTemplate.current = true;
    setTemplatesOpen(false);
    setPendingTemplate(template);
  };

  const confirmTemplate = () => {
    if (!pendingTemplate) return;
    const next = applyAudioGraphTemplate(document, pendingTemplate, vectorSpaces, engines);
    // 其余模板的旧坐标需要按新版节点高度重新排列。
    if (!usesMeetingSystemDefaults) next.layout = {};
    checkedInitialLayout.current = false;
    setSelectedId(null);
    setConnectionError(null);
    setPendingTemplate(null);
    fitAfterGraphChange.current = true;
    onChange(next);
  };

  const onNodesChange = (changes: NodeChange<GraphNode>[]) =>
    setFlowNodes((current) => applyNodeChanges(changes, current));
  const onEdgesChange = (changes: EdgeChange<GraphEdge>[]) =>
    setFlowEdges((current) => applyEdgeChanges(changes, current));

  const focusedEdges = useMemo(() => {
    const hasFocus = Boolean(selectedEdgeId);
    const dragging = new Set(flowNodes.filter((node) => node.dragging).map((node) => node.id));
    return flowEdges.map((edge) => {
      const related = selectedEdgeId === edge.id || (selectedId != null && (edge.source === selectedId || edge.target === selectedId));
      const data = dragging.has(edge.source) || dragging.has(edge.target) ? { ...edge.data, path: undefined } : edge.data;
      return { ...edge, data, className: `${edge.className ?? ""} ${hasFocus ? related ? "edge-focused" : "edge-dimmed" : ""}`.trim() };
    });
  }, [flowEdges, flowNodes, selectedEdgeId, selectedId]);

  const inspectedNodes = useMemo(() => desktopLayout && selectedId ? flowNodes.map((node) => node.id === selectedId
    ? { ...node, data: { ...node.data, inspected: true } }
    : node) : flowNodes, [desktopLayout, flowNodes, selectedId]);

  const templatesDialog = (
    <Dialog.Root open={templatesOpen} onOpenChange={(open) => {
      if (open && nodePickerOpen) {
        restorePickerFocus.current = false;
        toggleNodePicker(false);
      }
      setTemplatesOpen(open);
    }}>
      <Dialog.Trigger ref={templateTrigger} className={desktopLayout ? "text-button" : "workflow-template-trigger"} aria-label="快速模板">
        <WorkflowUiIcon name="template" />模板
      </Dialog.Trigger>
      <Dialog.Portal><Dialog.Overlay className="drawer-backdrop" />
        <Dialog.Content className="confirm-dialog workflow-template-dialog" onCloseAutoFocus={(event) => {
          if (confirmingTemplate.current) event.preventDefault();
        }}>
          <header><Dialog.Title>快速模板</Dialog.Title><Dialog.Close className="icon-button" aria-label="关闭快速模板">×</Dialog.Close></header>
          <Dialog.Description>选择处理链，确认后替换当前草稿。</Dialog.Description>
          <div className="audio-catalog-content">
            {audioGraphTemplates.map(({ id, name, description }) => <button className="workflow-template-option" type="button" key={id} aria-label={name} aria-describedby={`workflow-template-${id}`} onClick={() => chooseTemplate(id)}>
              <WorkflowUiIcon name="template" />
              <strong>{name}</strong><small id={`workflow-template-${id}`}>{description}</small>
            </button>)}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
  const search = <label className="workflow-library-search">
    <span className="sr-only">搜索节点</span><WorkflowUiIcon name="search" />
    <input aria-label="搜索节点" ref={nodeSearchInput} value={nodeSearch} onChange={(event) => setNodeSearch(event.target.value)} placeholder="搜索节点" />
    {!desktopLayout && <kbd>/</kbd>}
  </label>;
  const query = nodeSearch.trim().toLowerCase();
  const catalog = [
    { kind: "input", name: "PCM 输入", boundaryId: "$input" },
    ...nodeTypes.map((type) => ({ kind: type.kind, name: type.display_name, boundaryId: undefined })),
    { kind: "output", name: "命名出口", boundaryId: "$outputs" },
  ].map((entry) => ({ ...entry, presentation: workflowNodePresentation(entry.kind, entry.name) }))
    .filter((entry) => [entry.name, entry.kind, entry.presentation.title].some((name) => name.toLowerCase().includes(query)));
  const catalogGroups = <div className="workflow-library-scroll">
    {["输入与前处理", "转写与轮次", "说话人与声纹", "其他节点", "输出"].map((group) => {
      const entries = catalog.filter((entry) => entry.presentation.group === group);
      if (!entries.length) return null;
      return <section key={group}><h3>{group}</h3><div className="workflow-library-options">
        {entries.map(({ kind, name, boundaryId, presentation }) => <button type="button" key={kind} title={boundaryId ? undefined : name} ref={(button) => {
          if (button) catalogButtons.current.set(kind, button);
          else catalogButtons.current.delete(kind);
        }} onClick={() => {
          if (boundaryId) {
            fitCanvas(.5, 0, [boundaryId]);
            if (desktopLayout) toggleNodePicker(false);
          } else beginNodeSetup(kind);
        }}><WorkflowNodeIcon icon={presentation.icon} small /><span>{presentation.title}</span></button>)}
      </div></section>;
    })}
    {!catalog.length && <p role="status">没有匹配的节点</p>}
  </div>;
  const zoomControls = <>
    <button type="button" aria-label="缩小画布" onClick={() => void zoomOut()}>−</button><span>{Math.round(zoom * 100)}%</span>
    <button type="button" aria-label="放大画布" onClick={() => void zoomIn()}>＋</button>
    {!desktopLayout && <button type="button" aria-label="适配画布" onClick={() => fitCanvas()}>⛶</button>}
    <button type="button" aria-label="自动排列" title="自动排列" onClick={() => void arrangeGraph()}>↔</button>
  </>;

  const draftSpec = nodeDraft && specs.get(nodeDraft.kind);
  const nodeSetup = nodeDraft && draftSpec && <WorkflowNodeSetup
    key={nodeDraft.kind} draft={nodeDraft} spec={draftSpec} engines={engines} vectorSpaces={vectorSpaces}
    desktop={desktopLayout} onBack={returnToNodePicker} onClose={closeNodeSetup} onAdd={addNode}
  />;

  return <Dialog.Root modal={false} open={desktopLayout && nodePickerOpen} onOpenChange={toggleNodePicker}>
    <div className={["audio-builder", "workflow-builder", sidebarOpen ? "palette-open" : "palette-closed", inspectorOpen ? "inspector-open" : ""].join(" ")}>
      {!desktopLayout && (
        <WorkbenchSidebar
          open={sidebarOpen}
          layout="library"
          expandedTitle="工作流工具"
          collapsedTitle="工作流"
          ariaLabel="工作流侧栏"
          content={sidebarContent}
          footer={sidebarFooter}
          onOpenChange={(open) => { if (open && isCompactWorkbench()) { setSelectedId(null); focusSidebar(); } onSidebarOpenChange(open); }}
        >
          <section className="workflow-node-library" aria-label="节点库">
            <header><h2>节点库</h2><span>{nodeTypes.length + 2}</span>{templatesDialog}</header>
            {search}
            {catalogGroups}
          </section>
        </WorkbenchSidebar>
      )}

      <section className="workflow-stage">
        <header className="workflow-toolbar">
          {!desktopLayout && sidebarOpen && <button className="icon-button" aria-label="收起工作流侧栏" onClick={() => onSidebarOpenChange(false)}>‹</button>}
          {toolbarContent}
          {desktopLayout && <div className="workflow-view-controls" role="group" aria-label="画布缩放与排列">{zoomControls}</div>}
          <div className="workflow-toolbar-actions">
            {desktopLayout ? <>
              <button type="button" className="text-button workflow-fit-action" ref={fitButton} onClick={() => fitCanvas()}><WorkflowUiIcon name="fit-view" />适应视图</button>
              <Dialog.Trigger asChild><button type="button" className="text-button workflow-add-action" ref={pickerTrigger} disabled={!!nodeDraft}><WorkflowUiIcon name="plus" />添加节点</button></Dialog.Trigger>
              {templatesDialog}
            </> : <>
              <button type="button" className="text-button" ref={pickerTrigger} onClick={() => { onSidebarOpenChange(true); window.requestAnimationFrame(() => nodeSearchInput.current?.focus()); }}><WorkflowUiIcon name="plus" />添加节点</button>
              <button type="button" className="text-button" onClick={() => fitCanvas()}><WorkflowUiIcon name="sliders" />完整画布</button>
            </>}
            <button ref={validateButton} type="button" className="text-button" disabled={validating || Boolean(validationBlockedReason)} title={validationBlockedReason} onClick={() => void onValidate()}><WorkflowUiIcon name="check" />{validating ? "校验中…" : "校验"}</button>
            {!desktopLayout && <Link className="primary-button" to={testHref}>测试</Link>}
          </div>
        </header>
        {!desktopLayout && <div className="workflow-chain-heading"><strong>主链路</strong><span>输入、检测、转写与输出</span></div>}
        <section ref={canvas} className="audio-canvas panel workflow-canvas" aria-label="语音工作流画布" onKeyDownCapture={(event) => {
          const target = event.target;
          if (desktopLayout && !nodeDraft && (event.key === "Enter" || event.key === " ") && target instanceof HTMLElement
            && target.matches(".react-flow__node") && target.dataset.id) {
            event.preventDefault();
            selectGraphNode(target.dataset.id);
          }
        }}>
        {validationNotice && <div className="workflow-validation-notice">
          <span role="status">{validationNotice}</span>
          <button type="button" className="icon-button" aria-label="关闭校验提示" onClick={() => {
            onDismissValidationNotice();
            validateButton.current?.focus({ preventScroll: true });
          }}><WorkflowUiIcon name="close" /></button>
        </div>}
        {connectionError && <div className="graph-toast">{connectionError}</div>}
        <ReactFlow
          nodes={inspectedNodes}
          onMove={(_event, viewport) => setZoom(viewport.zoom)}
          edges={focusedEdges}
          nodeTypes={flowNodeTypes}
          edgeTypes={flowEdgeTypes}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={connect}
          onConnectStart={(_event, params) => setConnectingKind(portKind(params.nodeId ?? "", params.handleId, "out") ?? null)}
          onConnectEnd={() => setConnectingKind(null)}
          connectionLineType={ConnectionLineType.Bezier}
          connectionLineStyle={{ stroke: portMeta(connectingKind ?? "").color, strokeWidth: desktopLayout ? portMeta(connectingKind ?? "").width : 1.5, strokeLinecap: "round" }}
          isValidConnection={validConnection}
          nodesConnectable={!nodeDraft}
          nodesDraggable={!nodeDraft}
          elementsSelectable={!nodeDraft}
          onPaneClick={() => {
            if (nodeDraft) return;
            if (desktopLayout && nodePickerOpen) toggleNodePicker(false);
            else { setSelectedId(null); setSelectedEdgeId(null); }
          }}
          onNodeClick={(_event, node) => { if (!nodeDraft) selectGraphNode(node.id); }}
          onEdgeClick={(_event, edge) => { if (!nodeDraft) { setSelectedId(null); setSelectedEdgeId(edge.id); } }}
          onNodeDragStop={(_event, node) => {
            if (node.id.startsWith("$")) return;
            const nextNodes = flowNodes.map((item) => item.id === node.id ? { ...item, position: node.position } : item);
            rerouteAfterRender(nextNodes, flowEdges);
            onChange({ ...document, layout: { ...document.layout, [node.id]: node.position } });
          }}
          fitView={!desktopLayout}
          fitViewOptions={{ padding: 0.18, minZoom: 0.15, maxZoom: 1 }}
          minZoom={desktopLayout ? minimumZoom : .15}
          maxZoom={1.6}
          deleteKeyCode={null}
        >
          {!desktopLayout && <Panel position="bottom-left" className="workflow-view-controls">{zoomControls}</Panel>}
        </ReactFlow>
        {desktopLayout && <div className="workflow-usable-canvas" ref={usableCanvas}>
          <Dialog.Content className="workflow-node-picker workflow-node-library" aria-describedby={undefined}
            onInteractOutside={(event) => event.preventDefault()}
            onEscapeKeyDown={(event) => { event.preventDefault(); event.stopPropagation(); toggleNodePicker(false); }}
            onOpenAutoFocus={(event) => {
              event.preventDefault();
              const button = returnToKind.current && catalogButtons.current.get(returnToKind.current);
              (button || nodeSearchInput.current)?.focus({ preventScroll: true });
              returnToKind.current = null;
            }}
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              if (restorePickerFocus.current) pickerTrigger.current?.focus({ preventScroll: true });
            }}>
            <Dialog.Title className="sr-only">添加节点</Dialog.Title>
            <div className="workflow-picker-header">
              {search}
              <Dialog.Close className="icon-button workflow-picker-close" aria-label="关闭添加节点"><WorkflowUiIcon name="picker-close" /></Dialog.Close>
            </div>
            {catalogGroups}
          </Dialog.Content>
          {nodeSetup}
        </div>}
        </section>
        <footer className="workflow-canvas-footer">
          <div className="workflow-type-legend" aria-label="连线类型图例"><span>类型</span>{(Object.keys(WORKFLOW_PORT_FAMILIES) as WorkflowPortFamily[]).map((family) => <span key={family} style={{ color: WORKFLOW_PORT_FAMILIES[family].color }}><i style={desktopLayout ? { height: WORKFLOW_PORT_FAMILIES[family].width } : undefined} /><span>{WORKFLOW_PORT_FAMILIES[family].label}</span></span>)}</div>
          {!desktopLayout && <p>当前显示 {flowNodes.length} 个节点。查看全部连接可使用「完整画布」。</p>}
        </footer>
      </section>
      {!desktopLayout && nodeSetup}

      {selectedGraphNode && <WorkflowInspector
        key={selectedGraphNode.id}
        title={workflowNodePresentation(selectedGraphNode.data.kind, selectedGraphNode.data.subtitle).title}
        icon={workflowNodePresentation(selectedGraphNode.data.kind, selectedGraphNode.data.subtitle).icon}
        nodeId={selectedGraphNode.id}
        onClose={() => setSelectedId(null)}
        inputs={selectedGraphNode.data.inputs.map((port) => ({ ...port, connections: flowEdges.filter((edge) => edge.target === selectedGraphNode.id && edge.targetHandle === port.name).map((edge) => {
          const peer = flowNodes.find((node) => node.id === edge.source);
          return peer ? workflowNodePresentation(peer.data.kind, peer.data.subtitle).title + (peer.id.startsWith("$") ? "" : ` · ${peer.id}`) : edge.source;
        }) }))}
        outputs={selectedGraphNode.data.outputs.map((port) => ({ ...port, connections: flowEdges.filter((edge) => edge.source === selectedGraphNode.id && edge.sourceHandle === port.name).map((edge) => {
          const peer = flowNodes.find((node) => node.id === edge.target);
          return peer ? workflowNodePresentation(peer.data.kind, peer.data.subtitle).title + (peer.id.startsWith("$") ? "" : ` · ${peer.id}`) : edge.target;
        }) }))}
        basic={selected && selectedSpec ? <WorkflowNodeEngine
          node={selected} spec={selectedSpec} engines={engines} onChange={updateNode}
        /> : undefined}
        advanced={selected && selectedSpec ? <>
          <label><span>节点 ID</span><input value={selected.id} disabled /></label>
          <WorkflowNodeParameters node={selected} vectorSpaces={vectorSpaces} onChange={updateNode} />
          {selectedSpec.required_api != null && <EngineDetailLink engineId={selected.engine_id} />}
          <button className="danger-text inspector-delete" onClick={() => deleteGraphElements([selected.id])}>删除节点</button>
        </> : undefined}
        diagnostics={diagnostics.filter((item) => item.node_id === selectedGraphNode.id).map((item, index) => <div className="inline-error" key={`${item.message}-${index}`}>{item.message}</div>)}
        portsActions={selectedGraphNode.id === "$outputs" ? <button ref={addOutputButton} className="text-button workflow-add-output" disabled={!unboundOutputs.length} title={unboundOutputs.length ? undefined : "所有命名出口均已连接"} onClick={() => { setOutputName(""); setOutputSource(""); setOutputDialogOpen(true); }}><WorkflowUiIcon name="plus" />添加出口</button> : undefined}
      />}
      <Dialog.Root open={outputDialogOpen} onOpenChange={setOutputDialogOpen}>
        <Dialog.Portal><Dialog.Overlay className="drawer-backdrop" /><Dialog.Content className="confirm-dialog" onEscapeKeyDown={(event) => event.stopPropagation()} onCloseAutoFocus={(event) => {
          event.preventDefault();
          if (addOutputButton.current && !addOutputButton.current.disabled) addOutputButton.current.focus();
          else window.document.querySelector<HTMLElement>(".workflow-inspector > header .icon-button")?.focus();
        }}>
          <Dialog.Title>添加命名出口</Dialog.Title>
          <Dialog.Description>选择未连接的出口及类型兼容的来源端口，连接后保存草稿。</Dialog.Description>
          <label><span>命名出口</span><select value={outputName} onChange={(event) => { setOutputName(event.target.value); setOutputSource(""); }}><option value="">请选择出口</option>{unboundOutputs.map((port) => <option key={port.name} value={port.name}>{port.label ?? portMeta(port.kind).label} · {port.name}</option>)}</select></label>
          <label><span>来源端口</span><select value={outputSource} disabled={!outputName || !outputSources.length} onChange={(event) => setOutputSource(event.target.value)}><option value="">{outputName && !outputSources.length ? "没有类型兼容的来源端口" : "请选择来源端口"}</option>{outputSources.map((source) => <option key={JSON.stringify(source)} value={JSON.stringify(source)}>{source.label}</option>)}</select></label>
          <div className="panel-actions"><Dialog.Close className="secondary-button">取消</Dialog.Close><button className="primary-button" disabled={!outputName || !outputSources.some((source) => JSON.stringify(source) === outputSource)} onClick={() => {
            const source = outputSources.find((item) => JSON.stringify(item) === outputSource);
            if (!source) return;
            connect({ source: source.nodeId, sourceHandle: source.port, target: "$outputs", targetHandle: outputName });
            setOutputDialogOpen(false);
          }}>连接出口</button></div>
        </Dialog.Content></Dialog.Portal>
      </Dialog.Root>
      <AlertDialog.Root open={pendingTemplate !== null} onOpenChange={(open) => { if (!open) setPendingTemplate(null); }}>
        <AlertDialog.Portal>
          <AlertDialog.Overlay className="drawer-backdrop" />
          <AlertDialog.Content className="confirm-dialog" onCloseAutoFocus={(event) => {
            event.preventDefault();
            confirmingTemplate.current = false;
            templateTrigger.current?.focus({ preventScroll: true });
          }}>
            <AlertDialog.Title>应用快速模板？</AlertDialog.Title>
            <AlertDialog.Description>{usesMeetingSystemDefaults
              ? "当前草稿将替换为所选会议模板的节点、连线、出口和默认参数。外部引擎在构建页绑定。"
              : "当前草稿的节点、连线、出口和布局会替换为标准模板。同类型节点已选择的引擎和配置会保留。"}</AlertDialog.Description>
            <div className="panel-actions">
              <AlertDialog.Cancel className="secondary-button">取消</AlertDialog.Cancel>
              <AlertDialog.Action className="primary-button" onClick={confirmTemplate}>确认应用</AlertDialog.Action>
            </div>
          </AlertDialog.Content>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    </div>
  </Dialog.Root>;
}
