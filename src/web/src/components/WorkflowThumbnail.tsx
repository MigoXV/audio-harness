import { memo } from "react";
import type { AudioWorkflowListItem } from "../api/types";
import { workflowNodePresentation } from "./workflowNodePresentation";

type Topology = NonNullable<AudioWorkflowListItem["summary"]>;

// 按最长依赖路径分列。多个端口连接同一对节点时，缩略图只画一条线。
function layout({ nodes, edges }: Topology) {
  const vertices = [{ id: "$input", kind: "input" }, ...nodes, { id: "$output", kind: "output" }];
  const graph = new Map(vertices.map(({ id, kind }) => {
    const { code, title } = workflowNodePresentation(kind, kind);
    const width = Math.max(36, code.length * 7.2 + 12);
    return [id, { id, kind, code, title, width, next: new Set<string>(), incoming: 0, column: 0, x: 0, y: 0 }];
  }));
  for (const { source, target } of edges) {
    const from = graph.get(source);
    const to = graph.get(target);
    if (!from || !to || from.next.has(target)) continue;
    from.next.add(target);
    to.incoming++;
  }
  const queue = [...graph.values()].filter(node => node.incoming === 0);
  for (const node of queue) {
    for (const id of node.next) {
      const target = graph.get(id)!;
      target.column = Math.max(target.column, node.column + 1);
      if (--target.incoming === 0) queue.push(target);
    }
  }
  // 草稿允许未接线或成环，保留所有节点并把未排序节点放到单独一列。
  const columns = new Map<number, typeof queue>();
  const last = Math.max(0, ...queue.map(node => node.column));
  for (const node of graph.values()) {
    if (node.id === "$input") node.column = -1;
    if (node.incoming > 0) node.column = last + 1;
    if (node.id === "$output") node.column = last + 2;
    const column = columns.get(node.column) ?? [];
    column.push(node);
    columns.set(node.column, column);
  }
  const layers = [...columns.entries()].sort(([a], [b]) => a - b);
  const height = Math.max(80, ...layers.map(([, layer]) => layer.length * 34 + 24));
  const gap = layers.length < 6 ? 24 : 16;
  let width = 2;
  layers.forEach(([, layer], index) => {
    const columnWidth = Math.max(...layer.map(node => node.width));
    layer.forEach((node, row) => {
      node.column = index;
      node.x = width + columnWidth / 2;
      node.y = height / 2 + (row - (layer.length - 1) / 2) * 34;
    });
    width += columnWidth + gap;
  });
  return { graph, height, width: width - gap + 2 };
}

export const WorkflowThumbnail = memo(function WorkflowThumbnail({ summary }: Pick<AudioWorkflowListItem, "summary">) {
  if (!summary?.nodes.length) {
    return <div className="workflow-thumbnail">{summary ? "暂无处理节点" : "暂无流程预览"}</div>;
  }
  const { graph, height, width } = layout(summary);
  const nodes = [...graph.values()];
  const titles = summary.nodes.map(({ kind }) => workflowNodePresentation(kind, kind).title);
  return (
    <div className="workflow-thumbnail">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`流程拓扑，${titles.join("、")}`}>
        <g fill="none" stroke="currentColor" strokeWidth="1.4">
          {nodes.map(node => [...node.next].map(id => {
            const target = graph.get(id)!;
            const x = node.x + node.width / 2;
            const end = target.x - target.width / 2;
            const mid = (x + end) / 2;
            const path = target.column === node.column + 1
              ? `M${x} ${node.y} C${mid} ${node.y} ${mid} ${target.y} ${end} ${target.y}`
              : `M${x} ${node.y} C${x + 18} ${node.y} ${x + 2} 4 ${x + 20} 4 H${end - 20} C${end - 2} 4 ${end - 18} ${target.y} ${end} ${target.y}`;
            return <path key={node.id + ":" + id} d={path} />;
          }))}
        </g>
        {nodes.map(({ id, kind, x, y, code, title, width }) => {
          return (
            <g key={id} transform={`translate(${x},${y})`} data-kind={kind}>
              <title>{title}</title>
              <rect x={-width / 2} y="-12" width={width} height="24" rx="5" />
              <text textAnchor="middle" dy=".35em">{code}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
});
