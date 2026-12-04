import type { Rect, XYPosition } from "@xyflow/react";

export const WORKFLOW_INSPECTOR_WIDTH = 280;

export function findWorkflowNodePosition(
  area: Rect,
  occupied: Rect[],
  { width, height }: Pick<Rect, "width" | "height">,
): XYPosition | null {
  const gap = 16;
  const left = area.x + gap;
  const right = area.x + area.width - gap - width;
  const top = area.y + gap;
  const bottom = area.y + area.height - gap - height;
  if (left > right || top > bottom) return null;

  const center = { x: (left + right) / 2, y: (top + bottom) / 2 };
  const obstacles = occupied.filter((node) => node.x < area.x + area.width && node.x + node.width > area.x
    && node.y < area.y + area.height && node.y + node.height > area.y);
  // 候选空位取视野中心或已有节点的外缘，再选择最靠近中心的位置。
  const xs = [center.x, ...obstacles.flatMap((node) => [node.x - gap - width, node.x + node.width + gap])]
    .filter((x) => x >= left && x <= right).sort((a, b) => Math.abs(a - center.x) - Math.abs(b - center.x));
  const ys = [center.y, ...obstacles.flatMap((node) => [node.y - gap - height, node.y + node.height + gap])]
    .filter((y) => y >= top && y <= bottom).sort((a, b) => Math.abs(a - center.y) - Math.abs(b - center.y));

  let nearest: XYPosition | null = null;
  let distance = Infinity;
  for (const x of xs) {
    const dx = (x - center.x) ** 2;
    if (dx >= distance) break;
    for (const y of ys) {
      const candidateDistance = dx + (y - center.y) ** 2;
      if (candidateDistance >= distance) break;
      const intersects = obstacles.some((node) => x < node.x + node.width + gap && x + width + gap > node.x
        && y < node.y + node.height + gap && y + height + gap > node.y);
      if (!intersects) {
        nearest = { x, y };
        distance = candidateDistance;
        break;
      }
    }
  }
  return nearest;
}
