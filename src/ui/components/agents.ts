// Component: agent execution status

import type { AgentInfo } from "../../core/model.ts"
import { c, dim, formatDuration } from "../format.ts"
import { spin } from "../constants.ts"

/**
 * Renders agent execution status with spinner (running) or checkmark (completed) and elapsed time.
 * Agents sharing a name and state collapse into one `×N` entry; hosts such as
 * Antigravity report every subagent of the session, so a fan-out would
 * otherwise fill several rows. Running groups come first, and groups beyond
 * `limit` are summarized as a dim `+N` agent count.
 * @param agents - Array of agent info objects.
 * @param limit - Maximum number of groups to display (default: 5).
 * @returns Array of formatted agent status strings.
 */
export function renderAgents(agents: AgentInfo[], limit = 5): string[] {
  const groups = new Map<string, AgentInfo[]>()
  for (const agent of agents) {
    const key = `${agent.running ? "running" : agent.outcome ?? "succeeded"}\0${agent.type}`
    const group = groups.get(key)
    if (group) group.push(agent)
    else groups.set(key, [agent])
  }
  const ordered = [...groups.values()].sort((a, b) => Number(b[0].running) - Number(a[0].running))
  const parts = ordered.slice(0, limit).map(group => {
    const agent = group[0]
    const icon = agent.running ? c("cyan", spin())
      : agent.outcome === "failed" ? c("red", "✗")
      : agent.outcome === "interrupted" ? c("yellow", "■")
      : agent.outcome === "unknown" ? dim("○") : c("green", "✓")
    if (group.length > 1) return `${icon} ${agent.type} ×${group.length}`
    const elapsed = agent.elapsed === null ? "" : " " + dim(`(${formatDuration(agent.elapsed)})`)
    return `${icon} ${agent.type}${elapsed}`
  })
  const hidden = ordered.slice(limit).reduce((n, group) => n + group.length, 0)
  if (hidden > 0) parts.push(dim(`+${hidden}`))
  return parts
}
