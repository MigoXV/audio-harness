import {
  graphNodeDimensions,
  graphNodePorts,
  layoutGraph,
  routingPortKey,
  type LayoutEdge,
  type LayoutNode,
  type PortOffsets,
  type RoutePoint,
} from "./graphLayout";

const NODE_CLEARANCE = 32;
const PORT_STUB = 36;
const MIN_PORT_STUB = 24;
const BEND_PENALTY = 42;
const LANE_STEP = 12;
const MIN_TRACK_GAP = 8;
const OUTPUT_LANE_STEP = 18;
const CLEARANCES = [NODE_CLEARANCE, 16, 0];

export interface AudioGraphLayout<NodeType> { nodes: NodeType[]; outputOrder: string[] }

interface Rect { left: number; right: number; top: number; bottom: number }
interface Segment { a: RoutePoint; b: RoutePoint }
type CubicCurve = [RoutePoint, RoutePoint, RoutePoint, RoutePoint];

function interpolate(from: RoutePoint, to: RoutePoint, amount: number): RoutePoint {
  return { x: from.x + (to.x - from.x) * amount, y: from.y + (to.y - from.y) * amount };
}

function svgPoint(point: RoutePoint): string {
  return `${point.x} ${point.y}`;
}

function cubicCommand([, first, second, end]: CubicCurve): string {
  return `C ${svgPoint(first)} ${svgPoint(second)} ${svgPoint(end)}`;
}

export function orthogonalPath(points: RoutePoint[], radius = 14, cubic = false, obstacles: Rect[] = []): string {
  const unique = points.filter((point, index) => index === 0 || point.x !== points[index - 1].x || point.y !== points[index - 1].y);
  if (unique.length < 2) return "";
  let path = `M ${svgPoint(unique[0])}`;
  for (let index = 1; index < unique.length - 1; index += 1) {
    const previous = unique[index - 1]; const current = unique[index]; const next = unique[index + 1];
    const incoming = Math.abs(current.x - previous.x) + Math.abs(current.y - previous.y);
    const outgoing = Math.abs(next.x - current.x) + Math.abs(next.y - current.y);
    let corner = Math.min(radius, incoming / 2, outgoing / 2);
    if ((previous.x === current.x) === (current.x === next.x)) corner = 0;
    const tangent = cubic ? 0.55228475 : 2 / 3;
    let rounded = ` L ${svgPoint(current)}`;
    // 折线避开卡片后，圆弧仍可能切入内侧。沿两条切线一起缩短圆角。
    while (corner >= .25) {
      const before = interpolate(current, previous, corner / incoming);
      const after = interpolate(current, next, corner / outgoing);
      const curve: CubicCurve = [before, interpolate(before, current, tangent), interpolate(after, current, tangent), after];
      if (curveClear(curve, obstacles)) {
        const bend = cubic ? cubicCommand(curve) : `Q ${svgPoint(current)} ${svgPoint(after)}`;
        rounded = ` L ${svgPoint(before)} ${bend}`;
        break;
      }
      corner /= 2;
    }
    path += rounded;
  }
  return `${path} L ${svgPoint(unique[unique.length - 1])}`;
}

export async function layoutAudioGraph<NodeType extends LayoutNode>(
  nodes: NodeType[],
  edges: LayoutEdge[],
  offsets: PortOffsets,
): Promise<AudioGraphLayout<NodeType>> {
  const layoutOptions = { graphId: "audio-workflow", firstNodeIds: ["$input"], lastNodeIds: ["$outputs"] };
  const first = await layoutGraph(nodes, edges, offsets, layoutOptions);
  const sourceYByOutput = new Map<string, number>();
  edges.filter((edge) => edge.target === "$outputs" && edge.targetHandle).forEach((edge) => {
    const source = first.find((node) => node.id === edge.source);
    const sourceOffset = offsets.get(routingPortKey(edge.source, "output", edge.sourceHandle));
    if (source && sourceOffset) sourceYByOutput.set(edge.targetHandle!, source.position.y + sourceOffset.y);
  });
  const outputNode = nodes.find((node) => node.id === "$outputs");
  const outputOrder = outputNode ? orderOutputPorts(graphNodePorts(outputNode, "input", edges).map((name) => ({ name })), sourceYByOutput).map(({ name }) => name) : [];
  const outputSlots = outputNode
    ? graphNodePorts(outputNode, "input", edges).flatMap((handle) => {
      const offset = offsets.get(routingPortKey(outputNode.id, "input", handle));
      return offset ? [offset] : [];
    }).sort((left, right) => left.y - right.y)
    : [];
  const orderedOffsets = new Map(offsets);
  outputOrder.forEach((handle, index) => {
    const slot = outputSlots[index];
    if (slot) orderedOffsets.set(routingPortKey("$outputs", "input", handle), slot);
  });
  const layouted = await layoutGraph(nodes, edges, orderedOffsets, layoutOptions);
  return { nodes: layouted, outputOrder };
}

function rectFor(node: LayoutNode, clearance = NODE_CLEARANCE): Rect {
  const size = graphNodeDimensions(node);
  return { left: node.position.x - clearance, right: node.position.x + size.width + clearance, top: node.position.y - clearance, bottom: node.position.y + size.height + clearance };
}

function handleAnchor(node: LayoutNode, handle: string | null | undefined, direction: "input" | "output", offsets: PortOffsets): RoutePoint | undefined {
  const offset = offsets.get(routingPortKey(node.id, direction, handle));
  if (!offset) return undefined;
  return { x: node.position.x + offset.x, y: node.position.y + offset.y };
}

function inside(point: RoutePoint, rect: Rect): boolean {
  const epsilon = 0.01;
  return point.x > rect.left + epsilon && point.x < rect.right - epsilon && point.y > rect.top + epsilon && point.y < rect.bottom - epsilon;
}

function segmentBlocked(a: RoutePoint, b: RoutePoint, obstacles: Rect[]): boolean {
  const epsilon = 0.01;
  return obstacles.some((rect) => {
    if (Math.abs(a.y - b.y) < epsilon) {
      if (a.y <= rect.top + epsilon || a.y >= rect.bottom - epsilon) return false;
      return Math.max(Math.min(a.x, b.x), rect.left) < Math.min(Math.max(a.x, b.x), rect.right) - epsilon;
    }
    if (Math.abs(a.x - b.x) < epsilon) {
      if (a.x <= rect.left + epsilon || a.x >= rect.right - epsilon) return false;
      return Math.max(Math.min(a.y, b.y), rect.top) < Math.min(Math.max(a.y, b.y), rect.bottom) - epsilon;
    }
    return true;
  });
}

function overlapLength(left: Segment, right: Segment): number {
  const horizontal = left.a.y === left.b.y;
  if (horizontal !== (right.a.y === right.b.y)) return 0;
  const along = horizontal ? "x" : "y";
  const across = horizontal ? "y" : "x";
  const gap = Math.abs(left.a[across] - right.a[across]);
  if (gap >= MIN_TRACK_GAP) return 0;
  const start = Math.max(Math.min(left.a[along], left.b[along]), Math.min(right.a[along], right.b[along]));
  const end = Math.min(Math.max(left.a[along], left.b[along]), Math.max(right.a[along], right.b[along]));
  return Math.max(0, end - start) * (1 - gap / MIN_TRACK_GAP);
}

function segmentsCross(left: Segment, right: Segment): boolean {
  const leftHorizontal = left.a.y === left.b.y;
  const rightHorizontal = right.a.y === right.b.y;
  if (leftHorizontal === rightHorizontal) return false;
  const horizontal = leftHorizontal ? left : right;
  const vertical = leftHorizontal ? right : left;
  return vertical.a.x > Math.min(horizontal.a.x, horizontal.b.x) && vertical.a.x < Math.max(horizontal.a.x, horizontal.b.x)
    && horizontal.a.y > Math.min(vertical.a.y, vertical.b.y) && horizontal.a.y < Math.max(vertical.a.y, vertical.b.y);
}

function simplify(points: RoutePoint[]): RoutePoint[] {
  const unique = points.filter((point, index) => index === 0 || point.x !== points[index - 1].x || point.y !== points[index - 1].y);
  return unique.filter((point, index) => {
    if (index === 0 || index === unique.length - 1) return true;
    const previous = unique[index - 1]; const next = unique[index + 1];
    const continuesVertically = previous.x === point.x && point.x === next.x
      && (point.y - previous.y) * (next.y - point.y) > 0;
    const continuesHorizontally = previous.y === point.y && point.y === next.y
      && (point.x - previous.x) * (next.x - point.x) > 0;
    return !continuesVertically && !continuesHorizontally;
  });
}

function findRoute(start: RoutePoint, end: RoutePoint, obstacles: Rect[], occupied: Segment[], preferTargetLane: boolean): RoutePoint[] | undefined {
  const xs = new Set<number>([start.x, end.x]);
  const ys = new Set<number>([start.y, end.y]);
  obstacles.forEach((rect) => {
    [0, LANE_STEP, LANE_STEP * 2].forEach((offset) => {
      xs.add(rect.left - offset); xs.add(rect.right + offset); ys.add(rect.top - offset); ys.add(rect.bottom + offset);
    });
  });
  if (obstacles.length) {
    xs.add(Math.min(...obstacles.map((rect) => rect.left)) - 50); xs.add(Math.max(...obstacles.map((rect) => rect.right)) + 50);
    ys.add(Math.min(...obstacles.map((rect) => rect.top)) - 50); ys.add(Math.max(...obstacles.map((rect) => rect.bottom)) + 50);
  }
  // 命名出口的绕行线在分配好的通道左侧搜索，避免越过通道后再折回端口。
  const rightLimit = preferTargetLane && start.x <= end.x ? end.x : Infinity;
  const sortedX = [...xs].filter((x) => x <= rightLimit).sort((a, b) => a - b);
  const sortedY = [...ys].sort((a, b) => a - b);
  const points: RoutePoint[] = [];
  const pointIndex = new Map<string, number>();
  sortedX.forEach((x) => sortedY.forEach((y) => {
    const point = { x, y };
    if (obstacles.some((rect) => inside(point, rect))) return;
    pointIndex.set(`${x}:${y}`, points.length); points.push(point);
  }));
  const neighbors: Array<Array<{ index: number; direction: "h" | "v"; distance: number }>> = points.map(() => []);
  const connectLine = (indices: number[], direction: "h" | "v") => {
    for (let index = 1; index < indices.length; index += 1) {
      const left = indices[index - 1]; const right = indices[index]; const a = points[left]; const b = points[right];
      if (segmentBlocked(a, b, obstacles)) continue;
      const distance = Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
      neighbors[left].push({ index: right, direction, distance }); neighbors[right].push({ index: left, direction, distance });
    }
  };
  sortedY.forEach((y) => connectLine(sortedX.flatMap((x) => { const index = pointIndex.get(`${x}:${y}`); return index == null ? [] : [index]; }), "h"));
  sortedX.forEach((x) => connectLine(sortedY.flatMap((y) => { const index = pointIndex.get(`${x}:${y}`); return index == null ? [] : [index]; }), "v"));
  const startIndex = pointIndex.get(`${start.x}:${start.y}`); const endIndex = pointIndex.get(`${end.x}:${end.y}`);
  if (startIndex == null || endIndex == null) return undefined;
  type State = { point: number; direction: "h" | "v"; cost: number; previous?: string };
  const states = new Map<string, State>();
  const queue: State[] = [{ point: startIndex, direction: "h", cost: 0 }];
  states.set(`${startIndex}:h`, queue[0]);
  let winner: State | undefined;
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost || a.point - b.point);
    const current = queue.shift()!;
    if (states.get(`${current.point}:${current.direction}`)?.cost !== current.cost) continue;
    if (current.point === endIndex) { winner = current; break; }
    neighbors[current.point].forEach((next) => {
      const segment = { a: points[current.point], b: points[next.index] };
      // 两端的水平引线朝 +x，禁止在引线末端折回。
      if (next.index === startIndex || (current.point === startIndex && segment.b.x < start.x)
        || (next.index === endIndex && segment.a.x > end.x)) return;
      const overlap = occupied.reduce((sum, item) => sum + overlapLength(segment, item), 0);
      const crossings = occupied.filter((item) => segmentsCross(segment, item)).length;
      const bend = current.direction !== next.direction ? BEND_PENALTY : 0;
      const finalBend = next.index === endIndex
        ? next.direction === "v" ? BEND_PENALTY : Number(preferTargetLane)
        : 0;
      const cost = current.cost + next.distance + bend + finalBend + overlap * 24 + crossings * 120;
      const key = `${next.index}:${next.direction}`;
      if ((states.get(key)?.cost ?? Number.POSITIVE_INFINITY) <= cost) return;
      const state = { point: next.index, direction: next.direction, cost, previous: `${current.point}:${current.direction}` } satisfies State;
      states.set(key, state); queue.push(state);
    });
  }
  if (!winner) return undefined;
  const path: RoutePoint[] = [];
  let current: State | undefined = winner;
  while (current) { path.push(points[current.point]); current = current.previous ? states.get(current.previous) : undefined; }
  return simplify(path.reverse());
}

function horizontalSpace(anchor: RoutePoint, direction: "left" | "right", obstacles: Rect[]): number {
  let distance = Infinity;
  for (const rect of obstacles) {
    if (anchor.y <= rect.top + .01 || anchor.y >= rect.bottom - .01) continue;
    if (direction === "right" && rect.right > anchor.x) distance = Math.min(distance, Math.max(0, rect.left - anchor.x));
    if (direction === "left" && rect.left < anchor.x) distance = Math.min(distance, Math.max(0, anchor.x - rect.right));
  }
  return distance;
}

function routeAroundNodes(
  source: RoutePoint, target: RoutePoint, endpoints: Rect[], otherNodes: LayoutNode[], occupied: Segment[], targetLane?: number,
): RoutePoint[] | undefined {
  for (const clearance of CLEARANCES) {
    const obstacles = [...endpoints, ...otherNodes.map((node) => rectFor(node, clearance))];
    const sourceLead = Math.min(PORT_STUB, horizontalSpace(source, "right", obstacles));
    const targetLead = Math.min(targetLane ?? PORT_STUB, horizontalSpace(target, "left", obstacles));
    const minLead = clearance > 0 ? MIN_PORT_STUB : 1;
    if (sourceLead < minLead || targetLead < minLead) continue;
    const start = { x: source.x + sourceLead, y: source.y };
    const end = { x: target.x - targetLead, y: target.y };
    const middle = targetLane === undefined
      ? findRoute(start, end, obstacles, occupied, false)
      : findRoute(start, end, obstacles, occupied, true) ?? findRoute(start, end, obstacles, occupied, false);
    if (middle) return simplify([source, ...middle, target]);
  }
  return undefined;
}

function forwardCurve(start: RoutePoint, end: RoutePoint): CubicCurve {
  const middleX = (start.x + end.x) / 2;
  return [start, { x: middleX, y: start.y }, { x: middleX, y: end.y }, end];
}

function curveClear([start, first, second, end]: CubicCurve, obstacles: Rect[]): boolean {
  const pointAt = (t: number): RoutePoint => {
    const inverse = 1 - t;
    const leftWeight = 3 * inverse ** 2 * t;
    const rightWeight = 3 * inverse * t ** 2;
    return {
      x: inverse ** 3 * start.x + leftWeight * first.x + rightWeight * second.x + t ** 3 * end.x,
      y: inverse ** 3 * start.y + leftWeight * first.y + rightWeight * second.y + t ** 3 * end.y,
    };
  };
  // 前向曲线和圆角的两个坐标分别单调，分段端点即可给出准确包围盒。
  const intersects = (rect: Rect, a: RoutePoint, b: RoutePoint, startT: number, endT: number, depth: number): boolean => {
    if (Math.min(a.x, b.x) >= rect.right || Math.max(a.x, b.x) <= rect.left
      || Math.min(a.y, b.y) >= rect.bottom || Math.max(a.y, b.y) <= rect.top) return false;
    if (inside(a, rect) || inside(b, rect) || depth === 10) return true;
    const middleT = (startT + endT) / 2;
    const middle = pointAt(middleT);
    return intersects(rect, a, middle, startT, middleT, depth + 1) || intersects(rect, middle, b, middleT, endT, depth + 1);
  };
  return !obstacles.some((rect) => intersects(rect, start, end, 0, 1, 0));
}

export function routeAudioGraph(nodes: LayoutNode[], edges: LayoutEdge[], offsets: PortOffsets, preferBezier = false): Map<string, RoutePoint[]> {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const occupied: Segment[] = [];
  const routes = new Map<string, RoutePoint[]>();
  const detours = edges.flatMap((edge) => {
    const source = byId.get(edge.source); const target = byId.get(edge.target);
    if (!source || !target) return [];
    const sourcePoint = handleAnchor(source, edge.sourceHandle, "output", offsets);
    const targetPoint = handleAnchor(target, edge.targetHandle, "input", offsets);
    if (!sourcePoint || !targetPoint) return [];
    const otherNodes = nodes.filter((node) => node.id !== source.id && node.id !== target.id);
    const endpoints = [rectFor(source, 0), rectFor(target, 0)];
    const straight = sourcePoint.y === targetPoint.y;
    if ((preferBezier || straight) && sourcePoint.x < targetPoint.x
      && curveClear(forwardCurve(sourcePoint, targetPoint), [...endpoints, ...otherNodes.map((node) => rectFor(node, 12))])) {
      routes.set(edge.id, [sourcePoint, targetPoint]);
      if (straight) occupied.push({ a: sourcePoint, b: targetPoint });
      return [];
    }
    return [{ edge, sourcePoint, targetPoint, endpoints, otherNodes }];
  });
  const outputDetours = detours.filter(({ edge }) => edge.target === "$outputs")
    .sort((left, right) => left.targetPoint.y - right.targetPoint.y || left.edge.id.localeCompare(right.edge.id));
  const routeDetour = ({ edge, sourcePoint, targetPoint, endpoints, otherNodes }: (typeof detours)[number], targetLane?: number) => {
    const route = routeAroundNodes(sourcePoint, targetPoint, endpoints, otherNodes, occupied, targetLane);
    if (!route) return;
    routes.set(edge.id, route);
    for (let index = 1; index < route.length; index += 1) occupied.push({ a: route[index - 1], b: route[index] });
  };
  for (const detour of detours) {
    if (detour.edge.target !== "$outputs") routeDetour(detour);
  }
  const output = byId.get("$outputs");
  if (!output || !outputDetours.length) return routes;

  const outputRect = rectFor(output, 0);
  const portX = Math.min(...outputDetours.map(({ targetPoint }) => targetPoint.x));
  const leftCards = nodes.filter((node) => node.id !== output.id).map((node) => rectFor(node, 0))
    .filter((rect) => rect.right <= portX && rect.bottom >= outputRect.top && rect.top <= outputRect.bottom);
  const corridor = leftCards.length
    ? portX - Math.max(...leftCards.map((rect) => rect.right))
    : NODE_CLEARANCE + PORT_STUB + (outputDetours.length - 1) * OUTPUT_LANE_STEP;
  const outerLane = Math.max(MIN_PORT_STUB, corridor - Math.min(NODE_CLEARANCE, corridor / 2));
  const firstLane = Math.min(PORT_STUB, Math.max(MIN_PORT_STUB, outerLane / 2));
  const laneSpacing = Math.min(OUTPUT_LANE_STEP, (outerLane - firstLane) / Math.max(1, outputDetours.length - 1));
  outputDetours.forEach((detour, index) => {
    routeDetour(detour, firstLane + index * laneSpacing);
  });
  return routes;
}

export function routeAudioGraphPaths(nodes: LayoutNode[], edges: LayoutEdge[], offsets: PortOffsets, radius = 64): Map<string, string> {
  const obstacles = nodes.map((node) => rectFor(node, 0));
  return new Map([...routeAudioGraph(nodes, edges, offsets, true)].map(([id, points]) => {
    if (points.length === 2) {
      const [start, end] = points;
      return [id, `M ${svgPoint(start)} ${cubicCommand(forwardCurve(start, end))}`];
    }
    return [id, orthogonalPath(points, radius, true, obstacles)];
  }));
}

export function orderOutputPorts<Port extends { name: string }>(ports: readonly Port[], sourceYByOutput: ReadonlyMap<string, number>): Port[] {
  const originalOrder = new Map(ports.map((port, index) => [port.name, index]));
  return [...ports].sort((left, right) => {
    const leftY = sourceYByOutput.get(left.name); const rightY = sourceYByOutput.get(right.name);
    if (leftY == null && rightY == null) return (originalOrder.get(left.name) ?? 0) - (originalOrder.get(right.name) ?? 0);
    if (leftY == null) return 1;
    if (rightY == null) return -1;
    return leftY - rightY || (originalOrder.get(left.name) ?? 0) - (originalOrder.get(right.name) ?? 0);
  });
}

export function hasNodeCollisions(nodes: LayoutNode[], margin = 40): boolean {
  return nodes.some((node, index) => {
    const size = graphNodeDimensions(node);
    return nodes.slice(index + 1).some((other) => {
      const otherSize = graphNodeDimensions(other);
      return node.position.x < other.position.x + otherSize.width + margin && node.position.x + size.width + margin > other.position.x
        && node.position.y < other.position.y + otherSize.height + margin && node.position.y + size.height + margin > other.position.y;
    });
  });
}

export function needsAutoLayout(_nodes: LayoutNode[], requiredNodeIds: string[], positionedNodeIds: ReadonlySet<string>): boolean {
  return requiredNodeIds.some((nodeId) => !positionedNodeIds.has(nodeId));
}

export function routeIntersectsNode(route: RoutePoint[], node: LayoutNode, clearance = 0): boolean {
  const size = graphNodeDimensions(node);
  const rect = { left: node.position.x - clearance, right: node.position.x + size.width + clearance, top: node.position.y - clearance, bottom: node.position.y + size.height + clearance };
  return route.slice(1).some((point, index) => segmentBlocked(route[index], point, [rect]));
}
