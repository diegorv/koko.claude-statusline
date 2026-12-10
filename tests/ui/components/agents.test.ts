import { describe, expect, test } from "bun:test"
import { renderAgents } from "../../../src/ui/components/agents.ts"

describe("renderAgents", () => {
  test("returns empty array for no agents", () => {
    expect(renderAgents([])).toEqual([])
  })

  test("renders running agent with spinner", () => {
    const result = renderAgents([{ type: "Explore", description: "search", running: true, elapsed: 5000 }])
    expect(result.length).toBe(1)
    expect(result[0]).toContain("Explore")
    expect(result[0]).toContain("5s")
  })

  test("renders completed agent with checkmark", () => {
    const result = renderAgents([{ type: "Plan", description: "design", running: false, elapsed: 120_000 }])
    expect(result[0]).toContain("✓")
    expect(result[0]).toContain("Plan")
    expect(result[0]).toContain("2m")
  })
})

const plain = (s: string) => s.replace(/\x1b\[[0-9;]*m/g, "")
const agent = (type: string, running: boolean) => ({ type, description: "", running, elapsed: null })

describe("renderAgents grouping", () => {
  test("collapses agents with the same name and state into one counted entry", () => {
    const agents = [
      ...Array.from({ length: 26 }, () => agent("image-generator", false)),
      ...Array.from({ length: 4 }, () => agent("image-generator", true)),
    ]
    const result = renderAgents(agents).map(plain)
    expect(result.length).toBe(2)
    expect(result[0]).toMatch(/^[◐◓◑◒] image-generator ×4$/)
    expect(result[1]).toBe("✓ image-generator ×26")
  })

  test("shows at most five groups, running first, and counts the hidden agents", () => {
    const agents = [
      agent("a", false), agent("b", false), agent("c", false), agent("c", false),
      agent("d", false), agent("e", false), agent("f", false), agent("g", true),
    ]
    const result = renderAgents(agents).map(plain)
    expect(result[0]).toMatch(/^[◐◓◑◒] g$/)
    expect(result.slice(1)).toEqual(["✓ a", "✓ b", "✓ c ×2", "✓ d", "+2"])
  })
})
