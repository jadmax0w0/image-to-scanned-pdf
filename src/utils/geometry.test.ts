import { describe, expect, it } from "vitest";
import { deriveOutputSize, orderQuadPoints } from "@/utils/geometry";

describe("geometry helpers", () => {
  it("orders points into top-left, top-right, bottom-right, bottom-left", () => {
    const ordered = orderQuadPoints([
      { x: 230, y: 180 },
      { x: 32, y: 24 },
      { x: 248, y: 38 },
      { x: 18, y: 192 },
    ]);

    expect(ordered).toEqual([
      { x: 32, y: 24 },
      { x: 248, y: 38 },
      { x: 230, y: 180 },
      { x: 18, y: 192 },
    ]);
  });

  it("derives output size from the longest opposite edges", () => {
    const size = deriveOutputSize([
      { x: 20, y: 20 },
      { x: 180, y: 24 },
      { x: 172, y: 116 },
      { x: 12, y: 110 },
    ]);

    expect(size.width).toBe(160);
    expect(size.height).toBe(92);
  });
});
