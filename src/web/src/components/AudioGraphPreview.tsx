import { Button, IconButton, Toolbar, Tooltip } from "@eacsu/mina-ui";
import { useEffect, useState } from "react";
import { applyNodeChanges, ReactFlow, ReactFlowProvider, useNodesInitialized, useReactFlow } from "@xyflow/react";
import "@xyflow/react/dist/style.css";

import type { AudioNodeType, AudioWorkflowDocument } from "../api/types";
import { layoutAudioGraph, needsAutoLayout, routeAudioGraphPaths } from "./audioGraphLayout";
import { createAudioGraphEdges, createAudioGraphNodes, flowEdgeTypes, flowNodeTypes, type GraphEdge, type GraphNode } from "./audioGraphPresentation";
import { collectGraphPortOffsets } from "./graphLayout";
import "./workflowGraph.css";

interface Props {
  document: AudioWorkflowDocument;
  nodeTypes: AudioNodeType[];
}

export function AudioGraphPreview(props: Props) {
  return <ReactFlowProvider><PreviewCanvas {...props} /></ReactFlowProvider>;
}

const fitOptions = { padding: .16, minZoom: .01, maxZoom: 1 };

function PreviewCanvas({ document, nodeTypes }: Props) {
  const [initial] = useState(() => {
    const specs = new Map(nodeTypes.map((node) => [node.kind, node]));
    return {
      nodes: createAudioGraphNodes(document, specs),
      edges: createAudioGraphEdges(document, specs, true),
    };
  });
  const [drawing, setDrawing] = useState(initial);
  const [zoom, setZoom] = useState(1);
  const ready = useNodesInitialized();
  const { fitView, getInternalNode, zoomIn, zoomOut } = useReactFlow<GraphNode, GraphEdge>();

  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    const draw = async () => {
      const offsets = collectGraphPortOffsets(initial.nodes.map((node) => node.id), (id) => getInternalNode(id)?.internals.handleBounds);
      let nodes = initial.nodes.map((node) => ({ ...node, measured: getInternalNode(node.id)?.measured }));
      if (needsAutoLayout(nodes, document.nodes.map((node) => node.id), new Set(Object.keys(document.layout ?? {})))) {
        try {
          ({ nodes } = await layoutAudioGraph(nodes, initial.edges, offsets));
        } catch {
          // 较旧的图可能缺少可测量的端口，仍可用原始位置预览。
        }
      }
      if (cancelled) return;
      const paths = routeAudioGraphPaths(nodes, initial.edges, offsets);
      setDrawing({ nodes, edges: initial.edges.map((edge) => ({ ...edge, data: { ...edge.data, path: paths.get(edge.id) } })) });
      void fitView(fitOptions);
    };
    void draw();
    return () => { cancelled = true; };
  }, [ready, document, initial, getInternalNode, fitView]);

  return (
    <>
      <div className="workflow-overview-zoom">
        <Toolbar label="画布缩放">
          <Tooltip
            content="缩小画布"
            trigger={
              <IconButton type="button" label="缩小画布" onClick={() => void zoomOut()}>
                −
              </IconButton>
            }
          />
          <output aria-label="画布缩放比例">{Math.round(zoom * 100)}%</output>
          <Tooltip
            content="放大画布"
            trigger={
              <IconButton type="button" label="放大画布" onClick={() => void zoomIn()}>
                +
              </IconButton>
            }
          />
          <Button variant="ghost" type="button" onClick={() => void fitView({ ...fitOptions, duration: 180 })}>
            适应视图
          </Button>
        </Toolbar>
      </div>
      <div className="audio-canvas workflow-preview-canvas" role="region" aria-label="只读流程预览">
        <ReactFlow
          nodes={drawing.nodes}
          edges={drawing.edges}
          nodeTypes={flowNodeTypes}
          edgeTypes={flowEdgeTypes}
          onNodesChange={(changes) => {
            const dimensions = changes.filter((change) => change.type === "dimensions");
            if (dimensions.length) setDrawing((current) => ({ ...current, nodes: applyNodeChanges(dimensions, current.nodes) }));
          }}
          fitView
          fitViewOptions={fitOptions}
          minZoom={0.01}
          maxZoom={1.6}
          zoomOnScroll={false}
          preventScrolling={false}
          onMove={(_event, viewport) => setZoom(viewport.zoom)}
          nodesConnectable={false}
          nodesDraggable={false}
          elementsSelectable={false}
          edgesReconnectable={false}
          nodesFocusable={false}
          edgesFocusable={false}
          disableKeyboardA11y
          deleteKeyCode={null}
        />
      </div>
    </>
  );
}
