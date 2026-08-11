import { describe, expect, it, vi } from "vitest";

vi.mock("vscode", () => ({
  workspace: {},
  window: {},
  commands: {},
}));

import { randomContributionCount } from "../src/extension.js";

describe("randomContributionCount", () => {
  it("requests a random integer in the inclusive 5–10 range", () => {
    const randomInteger = vi.fn().mockReturnValue(8);

    expect(randomContributionCount(randomInteger)).toBe(8);
    expect(randomInteger).toHaveBeenCalledWith(5, 11);
  });
});
