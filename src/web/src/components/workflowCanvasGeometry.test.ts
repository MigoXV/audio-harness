import { describe, expect, it } from "vitest";

import { findWorkflowNodePosition } from "./workflowCanvasGeometry";

const area = { x: 0, y: 0, width: 600, height: 400 };
const size = { width: 200, height: 100 };

describe("workflow node placement", () => {
  it("centers a node in the usable region when there is room", () => {
    expect(findWorkflowNodePosition({ ...area, x: -300, y: 40 }, [], size)).toEqual({ x: -100, y: 190 });
  });

  it("chooses the closest position that clears an occupied center", () => {
    expect(findWorkflowNodePosition(area, [{ x: 200, y: 150, ...size }], size)).toEqual({ x: 200, y: 34 });
  });

  it("reports when the visible space cannot fit the node", () => {
    expect(findWorkflowNodePosition({ ...area, width: 200 }, [], size)).toBeNull();
    expect(findWorkflowNodePosition(area, [area], size)).toBeNull();
  });
});
